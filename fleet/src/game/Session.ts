// Shared state between the Phaser scene and the HTML HUD.
import { World, type Command } from './World';
import { BotAI } from './ai';
import { prefs } from './prefs';
import { FORMATIONS, type PowerMode, type Stance, type PatrolShape, type GameSetup, type Side, type Formation } from './data';

/** An online game: the host runs the battle; other players send commands and receive what they can see. */
export interface NetLink {
  role: 'host' | 'client';
  sendCommand(cmd: Command): void;
  tick(dt: number): void;     // host: send snapshots; client: smooth the picture between snapshots
  leave(): void;
}

/** A campaign mission running alongside the battle (see src/campaign). */
export interface Director { tick(realDt: number): void }
/** Something the mission wants drawn on the map: a beacon, a scan ring, a highlight round a ship... */
export interface Mark {
  id: string; kind: 'beacon' | 'ring' | 'scan' | 'detect' | 'unit' | 'lane' | 'warp' | 'barrier' | 'ripple';
  /** barrier: half-width of the field band */
  w?: number;
  x: number; y: number; r: number; col?: number; label?: string; unit?: number; prog?: number; pts?: { x: number; y: number }[]; t0?: number;
  /** warp: a jump OUT (the ship leaves along `ang`, radius `size`), not a warp-in */
  out?: boolean; ang?: number; size?: number;
  /** scan: a science sensor scan (F6): a sensor wave from the scanning ship and the scan sound while it climbs */
  sensor?: boolean;
  /** a place the player is asked to fly to (v0.29): the fly-over, ship compass, edge hint and minimap use it.
   *  Beacons are places to fly to unless nav is false; rings only when nav is true. */
  nav?: boolean;
  /** a place just shown in a cutscene: no fly-over to it straight afterwards */
  noFly?: boolean;
  /** where the label sits, in map units below (x, y), when the usual spot is taken */
  labelY?: number;
}
/** Is this mark a place the player should fly to? */
export const isNav = (m: Mark) => m.nav ?? (m.kind === 'beacon' && m.unit === undefined);

export type Mode = 'none' | 'super' | 'stasis' | 'amove' | 'transfer' | 'rally' | 'patrol-circle' | 'patrol-square' | 'patrol-eight';

export class Session {
  world: World;
  setup: GameSetup;
  bots: BotAI[] = [];
  speed = 1;               // 1, 2 or 4 (pause is world.paused)
  selected = new Set<number>();
  mode: Mode = 'none';
  view = { x: 0, y: 0, w: 1, h: 1, zoom: 2 };
  /** campaign: the nav mark whose screen-edge hint arrow is showing (v0.29), or null */
  navHint: string | null = null;  // camera rect in world px (written by the scene)
  requestCamera: { x: number; y: number } | null = null;
  requestZoom: number | null = null;
  /** Zoom presses (wheel, keys, buttons), counted even at the zoom limit: the 1.01 tutorial waits on these. */
  zoomPresses = { in: 0, out: 0 };
  fogCanvas: HTMLCanvasElement | null = null;   // composited map (live / charted / uncharted), shared with the minimap
  groups = new Map<number, number[]>();
  private lastRecall = { n: -1, t: 0 };
  private listeners: (() => void)[] = [];

  net: NetLink | null = null;
  /** Campaign mission: script, markers, camera moves, and an input lock for cutscenes. */
  director: Director | null = null;
  marks: Mark[] = [];
  /** Chapter 5: a ship steered by hand (5.05). While set, the battle scene leaves the keys and the camera to the mission. */
  helm: number | null = null;
  /** Chapter 5: a mission's own drawing on the battle view (moving rocks, searchlights), called every frame. */
  painter: ((scene: import('phaser').Scene, under: import('phaser').GameObjects.Graphics, over: import('phaser').GameObjects.Graphics, now: number) => void) | null = null;
  locked = false;
  glide: { x: number; y: number; dur: number; zoom?: number } | null = null;
  /** The seat on this screen. */
  me: Side;

  constructor(setup: GameSetup, autoplay = false, me = 0) {
    this.setup = setup;
    this.world = new World(setup);
    this.world.me = me;
    this.me = me;
    if (!setup.mission) setup.players.forEach((p, side) => { if (!p.human) this.bots.push(new BotAI(side, setup.difficulty)); });
    if (autoplay) this.bots.push(new BotAI(me, 'captain'));
  }
  get online() { return !!this.net; }
  /** Every order from this screen goes through here: straight into the battle, or to the host in an online game. */
  send(cmd: Command) {
    if (this.net?.role === 'client') this.net.sendCommand(cmd);
    else this.world.apply(this.me, cmd);
    this.emit();
  }
  private ids() { return this.ownSelected().map(u => u.id); }

  on(fn: () => void) { this.listeners.push(fn); }
  emit() { for (const f of this.listeners) f(); }

  private lastTick = 0;
  /** Advance the battle by the real time since the last call (so a slow device still plays at true speed). */
  tick(realDt?: number) {
    const w = this.world;
    if (realDt === undefined) {
      const now = performance.now();
      realDt = this.lastTick ? (now - this.lastTick) / 1000 : 1 / 60;
      this.lastTick = now;
    }
    realDt = Math.min(realDt, 1);   // a stalled frame catches up (in small steps) rather than slowing the battle
    if (this.net?.role === 'client') { this.net.tick(realDt); return; }
    if (w.winner === null && !w.paused) {
      let left = realDt * this.speed;
      while (left > 1e-4) { const dt = Math.min(0.1, left); w.update(dt); for (const b of this.bots) b.think(w, dt); left -= dt; }
    }
    this.director?.tick(realDt);
    this.net?.tick(realDt);
  }

  // online games can't be paused or sped up
  setPaused(p: boolean) { if (this.online && p) return; this.world.paused = p; this.emit(); }
  togglePause() { this.setPaused(!this.world.paused); }
  setSpeed(s: number) { if (this.online) return; this.speed = s; this.setPaused(false); }
  select(ids: number[], add = false) {
    if (!add) this.selected.clear();
    for (const id of ids) this.selected.add(id);
    this.mode = 'none';
    this.emit();
  }
  /** Ship compass (v0.29, Dave): a pointer by the selected ship or group to the next place to fly to.
   *  Settings: auto (on at Cadet and in the Fleet Academy), on, or off. Campaign missions only. */
  compassOn() {
    const c = prefs.get().compass, m = this.setup.mission;
    if (!m || c === 'off') return false;
    return c === 'on' || this.setup.difficulty === 'cadet' || m.startsWith('A.');
  }
  toggleSelect(id: number) { if (this.selected.has(id)) this.selected.delete(id); else this.selected.add(id); this.emit(); }
  clearSelection() { this.selected.clear(); this.mode = 'none'; this.emit(); }
  selectedUnits() {
    const out = [];
    for (const id of this.selected) { const u = this.world.get(id); if (u) out.push(u); else this.selected.delete(id); }
    return out;
  }
  ownSelected() { return this.selectedUnits().filter(u => u.side === this.me); }
  setPower(m: PowerMode) { this.send({ c: 'power', ids: this.ids(), mode: m }); }
  selectArmy() {
    this.select(this.world.units.filter(u => u.side === this.me && u.def.role === 'warship').map(u => u.id));
  }
  /** The ships the Select menu can pick from: everything that flies, minus fighters. */
  fleet() { return this.world.units.filter(u => u.side === this.me && (u.def.role === 'warship' || u.def.role === 'support')); }
  selectPreset(kind: string) {
    const f = this.fleet();
    const pick = kind === 'war' ? f.filter(u => u.def.role === 'warship')
      : kind === 'all' ? f.filter(u => !u.def.cargo)
      : kind === 'idle' ? f.filter(u => !u.def.cargo && u.order.t === 'idle')
      : kind === 'damaged' ? f.filter(u => u.hull < u.def.hull * 0.6)
      : kind === 'screen' ? f.filter(u => { const v = this.view; return u.x > v.x && u.x < v.x + v.w && u.y > v.y && u.y < v.y + v.h; })
      : f.filter(u => u.def.key === kind);
    this.select(pick.map(u => u.id));
    if (!pick.length) this.world.log('No ships match that selection.', 'note');
  }
  stop() { this.send({ c: 'stop', ids: this.ids() }); }
  /** Age of Empires-style control groups */
  assignGroup(n: number) {
    const ids = this.ownSelected().filter(u => u.def.role === 'warship' || u.def.role === 'support').map(u => u.id);
    if (!ids.length) { this.world.log(`Select some ships first, then assign them to group ${n}.`, 'note'); return; }
    for (const [k, v] of this.groups) if (k !== n) this.groups.set(k, v.filter(id => !ids.includes(id)));
    this.groups.set(n, ids);
    this.world.log(`Group ${n}: ${ids.length} ship${ids.length === 1 ? '' : 's'} assigned. Press ${n} to call them up.`, 'note');
    this.emit();
  }
  groupUnits(n: number) { return (this.groups.get(n) ?? []).map(id => this.world.get(id)).filter((u): u is NonNullable<typeof u> => !!u); }
  recallGroup(n: number) {
    const us = this.groupUnits(n);
    if (!us.length) return;
    this.groups.set(n, us.map(u => u.id));
    const now = performance.now();
    if (this.lastRecall.n === n && now - this.lastRecall.t < 400) {
      this.requestCamera = { x: us.reduce((a, u) => a + u.x, 0) / us.length, y: us.reduce((a, u) => a + u.y, 0) / us.length };
    }
    this.lastRecall = { n, t: now };
    this.select(us.map(u => u.id));
  }
  setStance(st: Stance) { this.send({ c: 'stance', ids: this.ids(), stance: st }); }
  /** Weapons hold on, or weapons free (back to Defend) if every selected warship already holds fire. */
  toggleHoldFire() {
    const ws = this.ownSelected().filter(u => u.def.role === 'warship'); if (!ws.length) return;
    const st: Stance = ws.every(u => u.stance === 'holdfire') ? 'defensive' : 'holdfire';
    this.send({ c: 'stance', ids: ws.map(u => u.id), stance: st });
  }
  /** Fly the selected ships in a formation (shown at once; the host confirms). */
  setFormation(f: Formation) {
    const us = this.ownSelected().filter(u => u.ship);
    if (us.length < 2) return;
    for (const u of us) u.formation = f;
    this.send({ c: 'formation', ids: us.map(u => u.id), f });
  }
  /** V: the next formation for the selected group. */
  cycleFormation() {
    const us = this.ownSelected().filter(u => u.ship); if (us.length < 2) return;
    const all = Object.keys(FORMATIONS) as Formation[];
    const f = all[(all.indexOf(us[0].formation) + 1) % all.length];
    this.setFormation(f);
    this.world.log(`Formation: ${FORMATIONS[f].label}.`, 'note');
    this.emit();
  }
  startPatrol(shape: PatrolShape) { if (this.ownSelected().length) this.setMode(('patrol-' + shape) as Mode); }
  layMines() { this.send({ c: 'mine', ids: this.ids() }); }
  deployTurrets() { this.send({ c: 'turret', ids: this.ids() }); }
  recover() { this.send({ c: 'recover', ids: this.ids() }); }
  dropBuoys() { this.send({ c: 'buoy', ids: this.ids() }); }
  rearm() { this.send({ c: 'rearm', ids: this.ids() }); this.world.log('Heading to the nearest supply point to recharge and rearm.', 'note'); }
  setMode(m: Mode) { this.mode = this.mode === m ? 'none' : m; this.emit(); }
  /** Special abilities fire on their own by default; this switches it per ship. */
  toggleAuto() {
    const us = this.ownSelected().filter(u => u.def.special === 'stasis' || u.def.special === 'repair');
    const on = !us.every(u => u.autoSpecial);
    for (const u of us) u.autoSpecial = on;   // show it at once; the host confirms
    this.send({ c: 'auto', ids: us.map(u => u.id), on });
  }
  repair() { this.send({ c: 'repair', ids: this.ids() }); }
  /** Selected ship(s) whose crew can be relayed across (any ship with spare crew). */
  canTransfer() { return this.ownSelected().some(u => u.ship && !u.disabled && u.crew > 30); }
  stationSelected() { return this.ownSelected().find(u => u.def.role === 'station'); }
}
