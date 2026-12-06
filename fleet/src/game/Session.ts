// Shared state between the Phaser scene and the HTML HUD.
import { World } from './World';
import { BotAI } from './ai';
import type { Difficulty, PowerMode, Stance, PatrolShape } from './data';

export type Mode = 'none' | 'snare' | 'stasis' | 'amove' | 'patrol-circle' | 'patrol-square' | 'patrol-eight';

export class Session {
  world: World;
  bots: BotAI[] = [];
  speed = 1;               // 1, 2 or 4 (pause is world.paused)
  selected = new Set<number>();
  mode: Mode = 'none';
  pulse: boolean;
  autoPause: boolean;
  difficulty: Difficulty;
  view = { x: 0, y: 0, w: 1, h: 1, zoom: 2 };  // camera rect in world px (written by the scene)
  requestCamera: { x: number; y: number } | null = null;
  requestZoom: number | null = null;
  fogCanvas: HTMLCanvasElement | null = null;   // composited map (live / charted / uncharted), shared with the minimap
  pulseWaiting = false;
  groups = new Map<number, number[]>();
  private lastRecall = { n: -1, t: 0 };
  private listeners: (() => void)[] = [];

  constructor(opts: { difficulty: Difficulty; pulse: boolean; autoPause: boolean; autoplay?: boolean }) {
    this.difficulty = opts.difficulty; this.pulse = opts.pulse; this.autoPause = opts.autoPause;
    this.world = new World({ difficulty: opts.difficulty, pulse: opts.pulse, autoPauseOnAttack: opts.autoPause });
    this.bots.push(new BotAI(1, opts.difficulty));
    if (opts.autoplay) this.bots.push(new BotAI(0, 'captain'));
    this.world.onPulse = () => { this.pulseWaiting = true; this.emit(); };
    this.world.onAlert = () => { if (this.autoPause && !this.world.paused) { this.world.paused = true; this.emit(); } };
  }

  on(fn: () => void) { this.listeners.push(fn); }
  emit() { for (const f of this.listeners) f(); }

  tick(realDt: number) {
    const w = this.world;
    if (w.paused || w.winner !== null) return;
    const dt = Math.min(realDt, 0.1) * this.speed;
    w.update(dt);
    for (const b of this.bots) b.think(w, dt);
  }

  setPaused(p: boolean) { this.world.paused = p; if (!p) this.pulseWaiting = false; this.emit(); }
  togglePause() { this.setPaused(!this.world.paused); }
  setSpeed(s: number) { this.speed = s; this.setPaused(false); }
  togglePulse() {
    this.pulse = !this.pulse;
    this.world.opts.pulse = this.pulse;
    this.world.pulseAcc = 0;
    // switching Pulse off while waiting at the end of a pulse resumes normal play
    if (!this.pulse && this.pulseWaiting) { this.pulseWaiting = false; this.world.paused = false; }
    this.world.log(this.pulse ? 'Pulse mode on: the battle pauses every 10 seconds for orders.' : 'Pulse mode off: back to real time.', 'note');
    this.emit();
  }

  select(ids: number[], add = false) {
    if (!add) this.selected.clear();
    for (const id of ids) this.selected.add(id);
    this.mode = 'none';
    this.emit();
  }
  toggleSelect(id: number) { if (this.selected.has(id)) this.selected.delete(id); else this.selected.add(id); this.emit(); }
  clearSelection() { this.selected.clear(); this.mode = 'none'; this.emit(); }
  selectedUnits() {
    const out = [];
    for (const id of this.selected) { const u = this.world.get(id); if (u) out.push(u); else this.selected.delete(id); }
    return out;
  }
  ownSelected() { return this.selectedUnits().filter(u => u.side === 0); }
  setPower(m: PowerMode) { for (const u of this.ownSelected()) u.power = m; this.emit(); }
  selectArmy() {
    this.select(this.world.units.filter(u => u.side === 0 && u.def.role === 'warship').map(u => u.id));
  }
  /** The ships the Select menu can pick from: everything that flies, minus fighters. */
  fleet() { return this.world.units.filter(u => u.side === 0 && (u.def.role === 'warship' || u.def.role === 'support')); }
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
  stop() { for (const u of this.ownSelected()) { if (u.def.role === 'station') continue; u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; } }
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
  setStance(st: Stance) { for (const u of this.ownSelected()) u.stance = st; this.emit(); }
  startPatrol(shape: PatrolShape) { if (this.ownSelected().length) this.setMode(('patrol-' + shape) as Mode); }
  layMines() { for (const u of this.ownSelected()) if (u.def.mines) this.world.layMine(u); this.emit(); }
  deployTurrets() { for (const u of this.ownSelected()) if (u.def.turrets) this.world.deployTurret(u); this.emit(); }
  dropBuoys() { let n = 0; for (const u of this.ownSelected()) if (u.def.buoys && this.world.dropBuoy(u)) n++; this.emit(); return n; }
  rearm() { this.world.resupply(this.ownSelected().map(u => u.id)); this.world.log('Heading to the nearest supply point to recharge and rearm.', 'note'); }
  setMode(m: Mode) { this.mode = this.mode === m ? 'none' : m; this.emit(); }
}
