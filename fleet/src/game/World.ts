// The simulation. Pure TypeScript, no Phaser: the scene only draws what's here.
import {
  DEFS, BUILDABLE, RESEARCH, STARTER, CMD, ECON, SPECIALS, SHOCK, POWER_MODES, DIFFICULTY, MAPDATA, WORLD, FOG,
  STANCES, type Side, type UnitDef, type PowerMode, type Difficulty, type Stance, type PatrolShape,
} from './data';

export type Order =
  | { t: 'idle' }
  | { t: 'move'; x: number; y: number }
  | { t: 'amove'; x: number; y: number }
  | { t: 'attack'; id: number }
  | { t: 'colonize'; planet: number }
  | { t: 'mine' }
  | { t: 'patrol'; pts: { x: number; y: number }[]; i: number; shape: PatrolShape };

export class Unit {
  id: number;
  def: UnitDef;
  side: Side;
  x: number; y: number; angle: number;
  hull: number; shield: number; crew: number;
  order: Order = { t: 'idle' };
  wcd: number[];
  lastHit = -99;
  shieldDownAt = -99;
  frozenUntil = -1;
  power: PowerMode = 'balanced';
  specialCd = 0;
  autoSpecial = true;
  parent = -1;            // fighters: carrier id
  launchTimer = 0;
  cargo: { kind: 'alloy' | 'lumen'; amt: number } | null = null;
  mineKind: 'alloy' | 'lumen' = 'alloy';
  mineTimer = 0;
  colonizeTimer = 0;
  dead = false;
  moving = false;
  target = -1;           // current fire target (for drawing/HUD)
  capture: { side: Side; t: number } | null = null; // stations being captured
  kills = 0;
  name: string;
  anchorX: number; anchorY: number;
  retreating = false;
  energy: number; torps: number; buoys: number; mines: number; turrets: number;
  supplyTimer = 0; buoyTimer = 0; mineTimer2 = 0; turretTimer = 0; warnedDry = false;
  stance: Stance = 'defensive';
  armAt = 0;
  constructor(id: number, def: UnitDef, side: Side, x: number, y: number, angle: number, name: string) {
    this.id = id; this.def = def; this.side = side; this.x = x; this.y = y; this.angle = angle;
    this.hull = def.hull; this.shield = def.shield; this.crew = def.crew; this.name = name;
    this.wcd = def.weapons.map(() => Math.random() * 0.8);
    this.anchorX = x; this.anchorY = y;
    this.energy = def.energy ?? 0; this.torps = def.torps ?? 0; this.buoys = def.buoys ?? 0; this.mines = def.mines ?? 0; this.turrets = def.turrets ?? 0;
  }
  get alive() { return !this.dead; }
  get disabled() { return this.crew <= 0.5 && this.def.role !== 'station'; }
}

export interface Planet { name: string; x: number; y: number; r: number; owner: Side; capture: { side: Side; t: number } | null }
export interface Node { kind: 'alloy' | 'lumen'; x: number; y: number }
export interface Projectile { kind: 'torp' | 'bolt' | 'blast'; side: Side; x: number; y: number; target: number; dmg: number; speed: number; from: number; life: number }
export interface Player {
  side: Side; alloy: number; lumen: number; crew: number;
  queue: { key: string; prog: number }[];
  research: Set<string>;
  rq: { key: string; prog: number } | null;
  snareCd: number; warcryUntil: number; warcryCd: number;
  stats: { built: number; lost: number; destroyed: number; mined: number };
  incomeMult: number;
}
export interface Shock { x: number; y: number; r: number; max: number; dmg: number; side: Side; t: number; kind: 'core' | 'blast'; size: number; hit: Set<number> }
export interface LogEntry { t: number; text: string; kind: 'info' | 'good' | 'bad' | 'alert' | 'note'; at?: { x: number; y: number } }
export type Condition = 'green' | 'yellow' | 'red';

export interface FX {
  beams: { x1: number; y1: number; x2: number; y2: number; side: Side; t: number }[];
  shieldHits: { id: number; ang: number; t: number; amt: number; down?: boolean }[];
  booms: { x: number; y: number; size: number; t: number }[];
  sparks: { x: number; y: number; t: number }[];
  markers: { x: number; y: number; t: number; kind: 'move' | 'attack' | 'snare' }[];
  floaters: { x: number; y: number; t: number; text: string; color: string }[];
}

// UESC hulls are named after the places of the Solar Council's frontier
const CONCORD_NAMES = ['Olympus', 'Ganymede', 'Lagrange', 'Valles', 'Helios', 'Callisto', 'Titan', 'Ceres', 'Phobos', 'Thebe', 'Enceladus', 'Iapetus', 'Triton', 'Charon', 'Amalthea', 'Mercury', 'Vesta', 'Nyx'];
const KHARR_NAMES = ["Gor'vash", "Krell'ak", "T'ruuk", "Vor'kel", "Drak'tar", "Mog'hai", "Zhar'ok", "Kuul'ra", "Bresh'na", "Tor'gal"];

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const angDiff = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export interface WorldOpts { difficulty: Difficulty; pulse: boolean; autoPauseOnAttack: boolean }

export class World {
  time = 0;
  units: Unit[] = [];
  byId = new Map<number, Unit>();
  planets: Planet[];
  nodes: Node[];
  ion = MAPDATA.ion;
  projectiles: Projectile[] = [];
  shocks: Shock[] = [];
  players: Player[];
  fx: FX = { beams: [], shieldHits: [], booms: [], sparks: [], markers: [], floaters: [] };
  logs: LogEntry[] = [];
  winner: Side | null = null;
  paused = false;
  opts: WorldOpts;
  pulseAcc = 0;
  pulseSnap = { lost: 0, destroyed: 0, alloy: 0, lumen: 0 };
  onLog: ((e: LogEntry) => void) | null = null;
  onPulse: (() => void) | null = null;
  onAlert: ((text: string) => void) | null = null;
  onResearch?: (side: Side, key: string) => void;
  // ---- alert condition for the player: yellow = big enemy movement or enemies near our assets; red = we are fighting
  condition: Condition = 'green';
  onCondition?: (c: Condition) => void;
  private condTimer = 0;
  private yellowUntil = -99;
  private engagedAt = -99;
  private engagedPos: { x: number; y: number } | null = null;
  private yellowPos: { x: number; y: number } | null = null;
  private yellowText = '';
  /** Nearest named place, for log entries. */
  placeName(x: number, y: number) {
    const places: { n: string; x: number; y: number }[] = [
      ...this.planets.map(p => ({ n: p.name, x: p.x, y: p.y })),
      ...this.units.filter(u => u.def.role === 'station' && !u.dead).map(u => ({ n: u.def.key === 'n_post' ? 'Helix Station' : u.side === 0 ? 'Olympus Station' : 'the Kharr fortress', x: u.x, y: u.y })),
    ];
    let best = places[0], bd = Infinity;
    for (const p of places) { const d = dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; } }
    return bd < 260 ? `near ${best.n}` : 'in open space';
  }
  private updateCondition(dt: number) {
    this.condTimer -= dt;
    if (this.condTimer > 0) return;
    this.condTimer = 0.5;
    const enemies = this.units.filter(u => u.side === 1 && u.def.role === 'warship' && !u.dead && this.visibleTo(0, u));
    const assets: { x: number; y: number; n: string }[] = [];
    const base = this.starbase(0); if (base) assets.push({ x: base.x, y: base.y, n: 'Olympus Station' });
    for (const p of this.planets) if (p.owner === 0) assets.push({ x: p.x, y: p.y, n: p.name });
    for (const u of this.units) if (u.def.key === 'n_post' && u.side === 0) assets.push({ x: u.x, y: u.y, n: 'Helix Station' });
    const strength = enemies.reduce((a, u) => a + u.def.cmd, 0);
    let near: string | null = null;
    for (const e of enemies) { const a = assets.find(a => dist(a.x, a.y, e.x, e.y) < 380); if (a) { near = a.n; break; } }
    if (strength >= 6 || near) {
      this.yellowUntil = this.time + 12;
      const cx = enemies.reduce((a, u) => a + u.x, 0) / enemies.length, cy = enemies.reduce((a, u) => a + u.y, 0) / enemies.length;
      this.yellowPos = { x: cx, y: cy };
      this.yellowText = near ? `${enemies.length} Kharr warship${enemies.length === 1 ? '' : 's'} closing on ${near}` : `a Kharr fleet of ${enemies.length} warships is on the move ${this.placeName(cx, cy)}`;
    }
    const c: Condition = this.time - this.engagedAt < 8 ? 'red' : this.time < this.yellowUntil ? 'yellow' : 'green';
    if (c === this.condition) return;
    const was = this.condition;
    this.condition = c;
    if (c === 'red') this.log(`Red alert! We are engaging the Kharr ${this.engagedPos ? this.placeName(this.engagedPos.x, this.engagedPos.y) : ''}.`, 'alert', this.engagedPos ?? undefined);
    else if (c === 'yellow') this.log(was === 'red' ? 'Engagement over. Holding at yellow alert.' : `Yellow alert: ${this.yellowText}.`, was === 'red' ? 'info' : 'alert', this.yellowPos ?? undefined);
    else this.log('Condition green. Sensors show no immediate threat.', 'good');
    this.onCondition?.(c);
  }
  private nextId = 1;
  private nameIdx = [0, 0];
  private visCache: Set<number>[] = [new Set(), new Set()];
  private visTimer = 0;
  private lastAlert = -99;
  private lastMineLog = -99;
  private seenEnemy = false;
  private seenKinds = new Set<string>();
  // ---- fog of war (player side only): explored cells + live sensor circles
  exW = Math.ceil(WORLD.w / FOG.cell); exH = Math.ceil(WORLD.h / FOG.cell);
  explored = new Uint8Array(this.exW * this.exH);
  exploredVersion = 0;
  liveCircles: { x: number; y: number; r: number }[] = [];
  knownSide = new Map<number, Side>();   // last side seen for each station

  constructor(opts: WorldOpts) {
    this.opts = opts;
    this.planets = MAPDATA.planets.map(p => ({ name: p.name, x: p.x, y: p.y, r: p.r, owner: 2 as Side, capture: null }));
    this.nodes = MAPDATA.nodes.map(n => ({ kind: n.kind as 'alloy' | 'lumen', x: n.x, y: n.y }));
    const mk = (side: Side): Player => ({
      side, alloy: ECON.start.alloy, lumen: ECON.start.lumen, crew: ECON.start.crew, queue: [], research: new Set(), rq: null,
      snareCd: SPECIALS.snare.firstCd, warcryUntil: -1, warcryCd: 60, stats: { built: 0, lost: 0, destroyed: 0, mined: 0 },
      incomeMult: side === 1 ? DIFFICULTY[opts.difficulty].income : 1,
    });
    this.players = [mk(0), mk(1)];
    const b0 = MAPDATA.bases.concord, b1 = MAPDATA.bases.kharr;
    this.spawn('c_starbase', 0, b0.x, b0.y, 0);
    this.spawn('k_starbase', 1, b1.x, b1.y, Math.PI);
    this.spawn('n_post', 2, MAPDATA.post.x, MAPDATA.post.y, 0);
    // starting fleets
    const start: [string, number, number][] = [['c_freighter', 50, -40], ['c_freighter', 50, 40], ['c_cruiser', 75, 0], ['c_escort', 60, -70], ['c_escort', 60, 70]];
    for (const [k, dx, dy] of start) this.spawn(k, 0, b0.x + dx, b0.y + dy, 0);
    const kstart: [string, number, number][] = [['k_freighter', -50, -40], ['k_freighter', -50, 40], ['k_warbird', -75, 0], ['k_raider', -60, -70], ['k_raider', -60, 70]];
    for (const [k, dx, dy] of kstart) this.spawn(k, 1, b1.x + dx, b1.y + dy, Math.PI);
    for (const u of this.units) if (u.def.cargo) u.order = { t: 'mine' };
    this.units.filter(u => u.def.cargo && u.side === 0)[1].mineKind = 'lumen';
    this.units.filter(u => u.def.cargo && u.side === 1)[1].mineKind = 'lumen';
    this.explore(b0.x, b0.y, FOG.startRadius);
    this.computeVis();
    this.log('Captain\'s log: a Kharr war fleet has crossed into the Jovian Reach. The Solar Council orders us to hold the line.', 'info');
    this.log('Tip: you start with freighters, interceptors and cruisers. Unlock other ships in the Research tab.', 'info');
    this.log('Tip: seize Helix Station, the Black Fang port at the centre, for extra income and a place to rearm.', 'info');
  }

  // ------------------------------------------------------------ helpers
  log(text: string, kind: LogEntry['kind'] = 'info', at?: { x: number; y: number }) {
    const e: LogEntry = { t: this.time, text, kind, at: at ? { x: at.x, y: at.y } : undefined };
    this.logs.push(e); if (this.logs.length > 400) this.logs.shift();
    this.onLog?.(e);
  }
  starbase(side: Side) { return this.units.find(u => u.side === side && u.def.key.endsWith('starbase') && !u.dead); }
  get(id: number) { const u = this.byId.get(id); return u && !u.dead ? u : undefined; }
  cmdUsed(side: Side) {
    let c = 0;
    for (const u of this.units) if (!u.dead && u.side === side) c += u.def.cmd;
    return c;
  }
  cmdQueued(side: Side) { return this.players[side].queue.reduce((a, q) => a + DEFS[q.key].cmd, 0); }
  cmdCap(side: Side) { const r = this.players[side].research; let n = 0; for (let i = 1; i <= CMD.ranks; i++) if (r.has(`academy${i}`)) n++; return CMD.start + n * CMD.perRank; }
  maxShield(u: Unit) {
    if (u.side === 2) return u.def.shield;
    return u.def.shield * (this.players[u.side].research.has('shields') ? 1.25 : 1);
  }
  inIon(x: number, y: number) { return this.ion.some(c => dist(x, y, c.x, c.y) < c.r * 0.85); }
  isFrozen(u: Unit) { return u.frozenUntil > this.time; }
  enemyOf(a: Side, b: Side) { return a !== b && a !== 2 && b !== 2; }
  visibleTo(side: Side, u: Unit) {
    if (u.side === side) return true;
    if (u.def.role === 'station') return side === 1 || this.isExplored(u.x, u.y);
    return this.visCache[side].has(u.id);
  }
  /** live = inside the current sensor range of a player ship, station, buoy or colony */
  isLive(x: number, y: number) {
    for (const c of this.liveCircles) { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy <= c.r * c.r) return true; }
    return false;
  }
  isExplored(x: number, y: number) {
    const cx = Math.floor(x / FOG.cell), cy = Math.floor(y / FOG.cell);
    if (cx < 0 || cy < 0 || cx >= this.exW || cy >= this.exH) return false;
    return this.explored[cy * this.exW + cx] === 1;
  }
  explore(x: number, y: number, r: number) {
    const c = FOG.cell, x0 = Math.max(0, Math.floor((x - r) / c)), x1 = Math.min(this.exW - 1, Math.floor((x + r) / c));
    const y0 = Math.max(0, Math.floor((y - r) / c)), y1 = Math.min(this.exH - 1, Math.floor((y + r) / c));
    let changed = false;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + 0.5) * c - x, dy = (cy + 0.5) * c - y;
      if (dx * dx + dy * dy <= r * r) { const i = cy * this.exW + cx; if (!this.explored[i]) { this.explored[i] = 1; changed = true; } }
    }
    if (changed) this.exploredVersion++;
  }
  /** nearest place this ship can recharge energy, reload torpedoes and restock buoys */
  supplyPoints(side: Side) {
    const pts: { x: number; y: number; r: number; kind: 'station' | 'carrier'; id: number }[] = [];
    for (const s of this.units) {
      if (s.dead || s.side !== side) continue;
      if (s.def.key.endsWith('starbase')) pts.push({ x: s.x, y: s.y, r: ECON.supply.station, kind: 'station', id: s.id });
      else if (s.def.key === 'n_post') pts.push({ x: s.x, y: s.y, r: ECON.supply.post, kind: 'station', id: s.id });
      else if (s.def.fighters) pts.push({ x: s.x, y: s.y, r: ECON.supply.carrier, kind: 'carrier', id: s.id });
    }
    return pts;
  }
  needsSupply(u: Unit) {
    return (!!u.def.torps && u.torps < u.def.torps) || (!!u.def.energy && u.energy < u.def.energy * 0.99) || (!!u.def.buoys && u.buoys < u.def.buoys)
      || (!!u.def.mines && u.mines < u.def.mines) || (!!u.def.turrets && u.turrets < u.def.turrets);
  }
  isDry(u: Unit) {
    if (!u.def.energy) return false;
    const torpOut = !!u.def.torps && u.torps === 0;
    return u.energy < u.def.energy * 0.15 && (torpOut || !u.def.torps);
  }
  resupply(ids: number[]) {
    for (const id of ids) {
      const u = this.get(id); if (!u || u.def.role === 'station') continue;
      let best: { x: number; y: number; r: number } | undefined, bd = Infinity;
      for (const p of this.supplyPoints(u.side)) { if (p.id === u.id) continue; const d = dist(u.x, u.y, p.x, p.y); if (d < bd) { bd = d; best = p; } }
      if (best) { const a = Math.atan2(u.y - best.y, u.x - best.x); u.order = { t: 'move', x: best.x + Math.cos(a) * best.r * 0.45, y: best.y + Math.sin(a) * best.r * 0.45 }; }
    }
  }
  activeOf(side: Side, role: string) { return this.units.filter(u => !u.dead && u.side === side && u.def.role === role).length; }
  layMine(u: Unit) {
    if (u.mines <= 0) { if (u.side === 0) this.log(`${u.name} is out of mines. Restock at a starbase or captured station.`, 'note'); return false; }
    if (this.activeOf(u.side, 'mine') >= SPECIALS.mine.maxActive) { if (u.side === 0) this.log(`Minefield limit reached (${SPECIALS.mine.maxActive}).`, 'note'); return false; }
    u.mines--;
    const m = this.spawn('c_mine', u.side, u.x - Math.cos(u.angle) * 12, u.y - Math.sin(u.angle) * 12, 0);
    m.armAt = this.time + SPECIALS.mine.arm;
    return true;
  }
  deployTurret(u: Unit) {
    if (u.turrets <= 0) { if (u.side === 0) this.log(`${u.name} has no laser buoys left.`, 'note'); return false; }
    if (this.activeOf(u.side, 'turret') >= SPECIALS.turret.maxActive) { if (u.side === 0) this.log(`Laser buoy limit reached (${SPECIALS.turret.maxActive}).`, 'note'); return false; }
    u.turrets--;
    this.spawn('c_laserbuoy', u.side, u.x - Math.cos(u.angle) * 12, u.y - Math.sin(u.angle) * 12, 0);
    if (u.side === 0) this.log(`Laser buoy deployed. ${u.turrets} left aboard ${u.name}.`, 'note');
    return true;
  }
  /** Patrol loops, centred on a point. Ships share one loop, spaced out along it. */
  patrol(ids: number[], shape: PatrolShape, cx: number, cy: number) {
    const pts: { x: number; y: number }[] = [];
    const clampP = (x: number, y: number) => ({ x: Math.max(12, Math.min(WORLD.w - 12, x)), y: Math.max(12, Math.min(WORLD.h - 12, y)) });
    if (shape === 'circle') for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(clampP(cx + Math.cos(a) * 95, cy + Math.sin(a) * 95)); }
    else if (shape === 'square') { const h = 95; for (const [dx, dy] of [[-h, -h], [h, -h], [h, h], [-h, h]]) pts.push(clampP(cx + dx, cy + dy)); }
    else for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, d = 1 + Math.sin(t) ** 2; pts.push(clampP(cx + 150 * Math.cos(t) / d, cy + 150 * Math.sin(t) * Math.cos(t) / d)); }
    const us = ids.map(i => this.get(i)).filter((u): u is Unit => !!u && (u.def.role === 'warship' || u.def.role === 'support'));
    us.forEach((u, n) => { u.order = { t: 'patrol', pts, i: Math.floor(n * pts.length / Math.max(1, us.length)) % pts.length, shape }; u.retreating = false; });
    this.fx.markers.push({ x: cx, y: cy, t: this.time, kind: 'move' });
  }
  activeBuoys(side: Side) { return this.units.filter(u => !u.dead && u.side === side && u.def.role === 'buoy').length; }
  dropBuoy(u: Unit) {
    if (u.buoys <= 0) { if (u.side === 0) this.log(`${u.name} has no buoys left. Restock at Olympus Station or Helix Station.`, 'note'); return false; }
    if (this.activeBuoys(u.side) >= SPECIALS.buoy.maxActive) { if (u.side === 0) this.log(`Buoy limit reached (${SPECIALS.buoy.maxActive}).`, 'note'); return false; }
    u.buoys--;
    this.spawn('c_buoy', u.side, u.x - Math.cos(u.angle) * 10, u.y - Math.sin(u.angle) * 10, 0);
    if (u.side === 0) this.log(`Sensor buoy deployed. ${u.buoys} left aboard ${u.name}.`, 'note');
    return true;
  }
  owned(side: Side) { return this.units.filter(u => u.side === side && !u.dead); }

  spawn(key: string, side: Side, x: number, y: number, angle: number) {
    const def = DEFS[key];
    let name = def.name;
    if (def.role === 'warship' || def.role === 'support') {
      const pool = side === 0 ? CONCORD_NAMES : KHARR_NAMES;
      const i = this.nameIdx[side]++;
      name = (side === 0 ? 'UESC ' : 'IKV ') + pool[i % pool.length] + (i >= pool.length ? ' ' + (Math.floor(i / pool.length) + 1) : '');
    }
    const u = new Unit(this.nextId++, def, side, x, y, angle, name);
    if (side !== 2) u.shield = this.maxShield(u);
    this.units.push(u); this.byId.set(u.id, u);
    return u;
  }

  // ------------------------------------------------------------ commands (player + bot)
  issue(ids: number[], order: Order, marker = true) {
    const us = ids.map(i => this.get(i)).filter((u): u is Unit => !!u && (u.def.role === 'warship' || u.def.role === 'support'));
    if (!us.length) return;
    if (order.t === 'move' || order.t === 'amove') {
      // spread into a loose formation around the point, big ships in the middle
      us.sort((a, b) => b.def.radius - a.def.radius);
      const cols = Math.ceil(Math.sqrt(us.length));
      const sp = 26;
      us.forEach((u, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const ox = (c - (cols - 1) / 2) * sp, oy = (r - (Math.ceil(us.length / cols) - 1) / 2) * sp;
        const x = Math.max(10, Math.min(WORLD.w - 10, order.x + ox)), y = Math.max(10, Math.min(WORLD.h - 10, order.y + oy));
        u.order = { t: order.t, x, y } as Order;
        u.retreating = false;
      });
      if (marker) this.fx.markers.push({ x: order.x, y: order.y, t: this.time, kind: order.t === 'amove' ? 'attack' : 'move' });
    } else if (order.t === 'colonize') {
      for (const u of us) if (u.def.colonist) u.order = order; else u.order = { t: 'move', x: this.planets[order.planet].x + (Math.random() - 0.5) * 60, y: this.planets[order.planet].y + this.planets[order.planet].r + 30 };
      if (marker) this.fx.markers.push({ x: this.planets[order.planet].x, y: this.planets[order.planet].y, t: this.time, kind: 'move' });
    } else {
      for (const u of us) { u.order = order; u.retreating = false; }
      if (order.t === 'attack' && marker) { const t = this.get(order.id); if (t) this.fx.markers.push({ x: t.x, y: t.y, t: this.time, kind: 'attack' }); }
    }
  }

  /** Research a species can see: every upgrade, plus the unlocks that exist for it. */
  researchFor(side: Side) { return RESEARCH.filter(r => !r.unlocks || r.unlocks[side]); }
  unlockFor(side: Side, key: string) { return RESEARCH.find(r => r.unlocks?.[side] === key); }
  unlocked(side: Side, key: string) {
    if (STARTER[side]?.includes(key)) return true;
    const r = this.unlockFor(side, key);
    return !r || this.players[side].research.has(r.key);
  }
  canQueue(side: Side, key: string): string | null {
    const p = this.players[side];
    if (!this.unlocked(side, key)) return `Research ${this.unlockFor(side, key)!.name} first`;
    if (p.queue.length >= ECON.maxQueue) return 'Queue full';
    const d = DEFS[key];
    if (this.cmdUsed(side) + this.cmdQueued(side) + d.cmd > this.cmdCap(side)) return 'Not enough Command';
    return null;
  }
  queueBuild(side: Side, key: string) {
    const why = this.canQueue(side, key);
    if (why) { if (side === 0) this.log(why + ' to build ' + DEFS[key].name + '.', 'note'); return false; }
    this.players[side].queue.push({ key, prog: 0 });
    return true;
  }
  cancelBuild(side: Side, key: string) {
    const p = this.players[side];
    for (let i = p.queue.length - 1; i >= 0; i--) {
      if (p.queue[i].key === key) {
        const q = p.queue[i], d = DEFS[key];
        p.alloy += d.cost.alloy * q.prog; p.lumen += d.cost.lumen * q.prog; p.crew += d.cost.crew * q.prog;
        p.queue.splice(i, 1); return true;
      }
    }
    return false;
  }
  startResearch(side: Side, key: string) {
    const p = this.players[side];
    const r = RESEARCH.find(r => r.key === key)!;
    if (p.rq || p.research.has(key)) return false;
    if (r.needs && !p.research.has(r.needs)) { if (side === 0) this.log(`${r.name} needs ${RESEARCH.find(x => x.key === r.needs)!.name} first.`, 'note'); return false; }
    if (p.alloy < r.alloy || p.lumen < r.lumen) { if (side === 0) this.log(`Need ${r.alloy ? r.alloy + ' Alloy and ' : ''}${r.lumen} Lumen for ${r.name}.`, 'note'); return false; }
    p.alloy -= r.alloy; p.lumen -= r.lumen;
    p.rq = { key, prog: 0 };
    return true;
  }
  castSnare(side: Side, x: number, y: number) {
    const p = this.players[side];
    if (p.snareCd > 0) return false;
    p.snareCd = SPECIALS.snare.cd;
    let n = 0;
    for (const u of this.units) {
      if (u.dead || !this.enemyOf(side, u.side) || u.def.role === 'station') continue;
      if (dist(u.x, u.y, x, y) <= SPECIALS.snare.radius) { u.frozenUntil = this.time + SPECIALS.snare.dur; n++; }
    }
    this.fx.markers.push({ x, y, t: this.time, kind: 'snare' });
    if (side === 0) this.log(`Temporal Snare fired: ${n} enemy ship${n === 1 ? '' : 's'} frozen.`, 'good');
    return true;
  }
  castStasis(u: Unit, target: Unit) {
    if (u.def.special !== 'stasis' || u.specialCd > 0 || this.isFrozen(u) || u.disabled) return false;
    if (dist(u.x, u.y, target.x, target.y) > SPECIALS.stasis.range + target.def.radius) return false;
    u.specialCd = SPECIALS.stasis.cd;
    target.frozenUntil = this.time + SPECIALS.stasis.dur;
    this.fx.beams.push({ x1: u.x, y1: u.y, x2: target.x, y2: target.y, side: 2, t: this.time });
    this.fx.floaters.push({ x: target.x, y: target.y - 14, t: this.time, text: 'STASIS', color: '#9db6ff' });
    return true;
  }
  warCry(side: Side) {
    const p = this.players[side];
    if (p.warcryCd > 0) return false;
    p.warcryCd = SPECIALS.warcry.cd; p.warcryUntil = this.time + SPECIALS.warcry.dur;
    this.log('The Kharr sound a war cry: their weapons burn hotter.', 'alert');
    return true;
  }

  // ------------------------------------------------------------ main update
  update(dt: number) {
    if (this.winner !== null) return;
    let left = dt;
    while (left > 1e-6) {
      const st = Math.min(0.05, left);
      this.step(st);
      left -= st;
      if (this.winner !== null) break;
      if (this.paused) break;
    }
  }

  private step(dt: number) {
    this.time += dt;
    this.visTimer -= dt;
    if (this.visTimer <= 0) { this.visTimer = 0.25; this.computeVis(); }
    this.economy(dt);
    for (const u of this.units) if (!u.dead) this.think(u, dt);
    this.separate(dt);
    this.moveProjectiles(dt);
    this.moveShocks(dt);
    this.updateCondition(dt);
    this.captures(dt);
    this.cleanup();
    if (this.opts.pulse) {
      this.pulseAcc += dt;
      if (this.pulseAcc >= 10) { this.pulseAcc = 0; this.pulseSummary(); this.paused = true; this.onPulse?.(); }
    }
  }

  private pulseSummary() {
    const p = this.players[0];
    const lost = p.stats.lost - this.pulseSnap.lost, killed = p.stats.destroyed - this.pulseSnap.destroyed;
    const parts = [`Pulse report: ${killed} enemy destroyed, ${lost} lost`];
    this.log(parts.join(''), 'info');
    this.pulseSnap = { lost: p.stats.lost, destroyed: p.stats.destroyed, alloy: p.alloy, lumen: p.lumen };
  }

  private computeVis() {
    for (const side of [0, 1] as Side[]) {
      const eyes: { x: number; y: number; r: number }[] = [];
      for (const u of this.units) if (!u.dead && u.side === side) eyes.push({ x: u.x, y: u.y, r: u.def.sensor });
      for (const p of this.planets) if (p.owner === side) eyes.push({ x: p.x, y: p.y, r: 170 });
      if (side === 0) {
        this.liveCircles = eyes;
        for (const e of eyes) this.explore(e.x, e.y, e.r);
      }
      const set = new Set<number>();
      for (const u of this.units) {
        if (u.dead || u.side === side) continue;
        const mine = u.def.role === 'mine';
        for (const e of eyes) if (dist(u.x, u.y, e.x, e.y) <= (mine ? Math.min(e.r, 60) : e.r)) { set.add(u.id); break; }
      }
      this.visCache[side] = set;
    }
    for (const u of this.units) if (!u.dead && u.def.role === 'station' && this.isLive(u.x, u.y)) this.knownSide.set(u.id, u.side);
    if (!this.seenEnemy) {
      for (const id of this.visCache[0]) {
        const u = this.byId.get(id);
        if (u && u.side === 1 && u.def.role !== 'station') { this.seenEnemy = true; this.log(`Contact: Kharr ${u.def.name} sighted ${this.placeName(u.x, u.y)}.`, 'alert', u); break; }
      }
    }
    for (const id of this.visCache[0]) {
      const u = this.byId.get(id);
      if (u && u.side === 1 && !this.seenKinds.has(u.def.key) && (u.def.key === 'k_carrier')) {
        this.seenKinds.add(u.def.key); this.log('Sensors: a Kharr Dreadwing carrier is in the system!', 'alert');
      }
    }
  }

  private economy(dt: number) {
    for (const p of this.players) {
      const side = p.side;
      const sb = this.starbase(side);
      const m = p.incomeMult;
      if (sb) { p.alloy += ECON.baseIncome.alloy * dt * m; p.lumen += ECON.baseIncome.lumen * dt * m; p.crew += ECON.baseIncome.crew * dt * m; }
      for (const pl of this.planets) if (pl.owner === side) { p.alloy += ECON.colonyIncome.alloy * dt * m; p.lumen += ECON.colonyIncome.lumen * dt * m; p.crew += ECON.colonyIncome.crew * dt * m; }
      for (const u of this.units) if (!u.dead && u.side === side && u.def.key === 'n_post') { p.alloy += ECON.postIncome.alloy * dt * m; p.lumen += ECON.postIncome.lumen * dt * m; }
      if (p.snareCd > 0) p.snareCd -= dt;
      if (p.warcryCd > 0) p.warcryCd -= dt;
      // build queue (pay as you go, like Command & Conquer). The first item that can afford its next slice
      // progresses, so a ship waiting on Lumen doesn't block cheaper ships behind it.
      if (sb && p.queue.length) {
        for (const q of p.queue) {
          if (q.prog >= 1 - 1e-6) continue;
          const d = DEFS[q.key];
          const r = Math.min(dt / d.build, 1 - q.prog);
          const ca = d.cost.alloy * r, cl = d.cost.lumen * r, cc = d.cost.crew * r;
          if (p.alloy >= ca && p.lumen >= cl && p.crew >= cc) { p.alloy -= ca; p.lumen -= cl; p.crew -= cc; q.prog += r; break; }
        }
        const idx = p.queue.findIndex(q => q.prog >= 1 - 1e-6);
        const q = idx >= 0 ? p.queue[idx] : undefined;
        if (q) {
          const d = DEFS[q.key];
          if (this.cmdUsed(side) + d.cmd <= this.cmdCap(side)) {
            p.queue.splice(idx, 1);
            const toward = side === 0 ? 1 : -1;
            const a = (Math.random() - 0.5) * 1.4;
            const u = this.spawn(q.key, side, sb.x + toward * 52 * Math.cos(a), sb.y + 52 * Math.sin(a), side === 0 ? 0 : Math.PI);
            p.stats.built++;
            if (u.def.cargo) { u.order = { t: 'mine' }; u.mineKind = p.lumen < p.alloy / 4 ? 'lumen' : 'alloy'; }
            else if (side === 0) { const rp = this.rally[0]; if (rp) u.order = { t: 'move', x: rp.x + (Math.random() - 0.5) * 30, y: rp.y + (Math.random() - 0.5) * 30 }; }
            if (side === 0) this.log(`${u.def.name} ${u.name.startsWith('CSV') ? u.name + ' ' : ''}ready.`, 'good');
          }
        }
      }
      if (p.rq) {
        const r = RESEARCH.find(r => r.key === p.rq!.key)!;
        p.rq.prog += dt / r.time;
        if (p.rq.prog >= 1) {
          p.research.add(r.key);
          if (r.key === 'shields') for (const u of this.units) if (u.side === side && !u.dead) u.shield = Math.min(u.shield * 1.25, this.maxShield(u));
          const un = r.unlocks?.[side];
          if (side === 0) this.log(un ? `Research complete: ${r.name}. ${DEFS[un].name}s can now be built.` : `Research complete: ${r.name}. ${r.blurb}`, 'good');
          this.onResearch?.(side, r.key);
          p.rq = null;
        }
      }
    }
  }
  rally: ({ x: number; y: number } | null)[] = [null, null];

  private weaponMult(u: Unit) {
    let m = POWER_MODES[u.power].wpn;
    if (u.side !== 2 && this.players[u.side].research.has('weapons')) m *= 1.2;
    if (u.def.special === 'bloodoath') m *= 1 + 0.6 * (1 - u.hull / u.def.hull);
    if (u.side === 1 && this.players[1].warcryUntil > this.time) m *= SPECIALS.warcry.mult;
    return m;
  }
  private rateMult(u: Unit) { return 0.35 + 0.65 * Math.max(0, Math.min(1, u.crew / u.def.crew)); }
  maxRange(u: Unit) { return u.def.weapons.reduce((a, w) => Math.max(a, w.range), 0); }

  private findTarget(u: Unit, range: number) {
    let best: Unit | undefined, bd = Infinity;
    for (const e of this.units) {
      if (e.dead || !this.enemyOf(u.side, e.side) || !this.visibleTo(u.side, e)) continue;
      let d = dist(u.x, u.y, e.x, e.y) - e.def.radius;
      if (d > range) continue;
      // prefer threats: armed ships first, stations last, fighters only for escorts/fighters
      if (e.def.role === 'fighter' && u.def.role !== 'fighter' && u.def.key !== 'c_escort' && u.def.key !== 'k_raider') d += 60;
      if (e.def.role === 'station') d += 80;
      if (e.def.role === 'buoy') d += 50;
      if (e.def.role === 'mine') { if (d > 50) continue; d += 30; }
      if (e.disabled) d += 120;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private steer(u: Unit, tx: number, ty: number, dt: number, stop: number) {
    const d = dist(u.x, u.y, tx, ty);
    if (d <= stop) { u.moving = false; return true; }
    const want = Math.atan2(ty - u.y, tx - u.x);
    const diff = angDiff(u.angle, want);
    const turn = u.def.turn * dt;
    u.angle += Math.max(-turn, Math.min(turn, diff));
    const spd = u.def.speed * POWER_MODES[u.power].spd * (u.disabled ? 0.15 : 1);
    const f = Math.max(0.2, Math.cos(diff));
    const step = Math.min(spd * f * dt, d);
    u.x += Math.cos(u.angle) * step; u.y += Math.sin(u.angle) * step;
    u.x = Math.max(4, Math.min(WORLD.w - 4, u.x)); u.y = Math.max(4, Math.min(WORLD.h - 4, u.y));
    u.moving = true;
    return false;
  }
  private face(u: Unit, tx: number, ty: number, dt: number) {
    const diff = angDiff(u.angle, Math.atan2(ty - u.y, tx - u.x));
    const turn = u.def.turn * dt * 0.6;
    u.angle += Math.max(-turn, Math.min(turn, diff));
  }

  private think(u: Unit, dt: number) {
    if (u.def.role === 'buoy') return;
    if (u.def.role === 'mine') { this.mineThink2(u); return; }
    if (u.def.role === 'turret') {
      for (let i = 0; i < u.wcd.length; i++) if (u.wcd[i] > 0) u.wcd[i] -= dt;
      if (this.time - u.lastHit > 4 && u.shield < u.def.shield) u.shield = Math.min(u.def.shield, u.shield + u.def.shield * 0.05 * dt);
      if (this.isFrozen(u)) return;
      const t = this.findTarget(u, this.maxRange(u)); u.target = t ? t.id : -1; this.fireAt(u, t); return;
    }
    if (u.specialCd > 0) u.specialCd -= dt;
    if (u.def.role !== 'station' && u.side !== 2 && u.def.role !== 'fighter') this.supply(u, dt);
    for (let i = 0; i < u.wcd.length; i++) if (u.wcd[i] > 0) u.wcd[i] -= dt;
    const frozen = this.isFrozen(u);
    // shields & repairs
    const ion = this.inIon(u.x, u.y);
    const ms = this.maxShield(u);
    if (ion) u.shield = Math.max(0, u.shield - ms * 0.5 * dt);
    else if (!frozen && this.time - u.lastHit > 3 && u.shield < ms) u.shield = Math.min(ms, u.shield + ms * 0.06 * POWER_MODES[u.power].shd * dt);
    if (u.def.role !== 'station' && u.side !== 2) {
      for (const s of this.units) {
        if (s.dead || s.side !== u.side || s.def.role !== 'station') continue;
        if (dist(u.x, u.y, s.x, s.y) < 150) {
          u.hull = Math.min(u.def.hull, u.hull + u.def.hull * 0.02 * dt);
          u.crew = Math.min(u.def.crew, u.crew + u.def.crew * 0.04 * dt);
          break;
        }
      }
    }
    if (u.def.heal && !frozen && !u.disabled) {
      for (const a of this.units) {
        if (a.dead || a.side !== u.side || a === u || a.def.role === 'station') continue;
        if (dist(u.x, u.y, a.x, a.y) < 95) {
          if (a.crew < a.def.crew) a.crew = Math.min(a.def.crew, a.crew + 7 * dt);
          if (a.hull < a.def.hull) a.hull = Math.min(a.def.hull, a.hull + 3.5 * dt);
        }
      }
    }
    if (u.def.role === 'station') { this.stationThink(u, dt, frozen); return; }
    if (frozen) { u.moving = false; return; }
    if (u.def.role === 'fighter') { this.fighterThink(u, dt); return; }
    if (u.def.fighters) this.launchFighters(u, dt);
    if (u.def.cargo && u.order.t === 'mine') { this.mineThink(u, dt); this.fireAt(u, this.findTarget(u, this.maxRange(u))); return; }

    const o = u.order;
    let target: Unit | undefined;
    const mr = this.maxRange(u);
    if (o.t === 'attack') {
      target = this.get(o.id);
      if (!target || !this.visibleTo(u.side, target)) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; target = undefined; }
    }
    if (!target && mr > 0) {
      const look = o.t === 'move' ? mr : o.t === 'idle' ? mr + STANCES[u.stance].look : mr + 70;
      target = this.findTarget(u, look);
    }
    u.target = target ? target.id : -1;

    switch (u.order.t) {
      case 'idle': {
        const st = STANCES[u.stance];
        if (target && u.def.role === 'warship' && u.stance !== 'hold' && dist(u.anchorX, u.anchorY, target.x, target.y) < st.chase) this.engage(u, target, dt);
        else if (target && u.stance === 'hold') { u.moving = false; this.face(u, target.x, target.y, dt); }
        else if (dist(u.x, u.y, u.anchorX, u.anchorY) > 12) this.steer(u, u.anchorX, u.anchorY, dt, 8);
        else u.moving = false;
        break;
      }
      case 'patrol': {
        const o2 = u.order;
        const wp = o2.pts[o2.i];
        const near = o2.pts.reduce((m, p) => Math.min(m, dist(p.x, p.y, u.x, u.y)), Infinity);
        if (target && u.def.role === 'warship' && near < 260 && u.stance !== 'hold') this.engage(u, target, dt);
        else if (this.steer(u, wp.x, wp.y, dt, 10)) o2.i = (o2.i + 1) % o2.pts.length;
        break;
      }
      case 'move': {
        if (this.steer(u, u.order.x, u.order.y, dt, 6)) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; u.retreating = false; }
        break;
      }
      case 'amove': {
        if (target) this.engage(u, target, dt);
        else if (this.steer(u, u.order.x, u.order.y, dt, 8)) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; }
        break;
      }
      case 'attack': {
        if (target) this.engage(u, target, dt);
        break;
      }
      case 'colonize': {
        const pl = this.planets[u.order.planet];
        if (pl.owner !== 2) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; if (u.side === 0) this.log(`${pl.name} is already settled.`, 'note'); break; }
        if (this.steer(u, pl.x, pl.y + pl.r + 10, dt, 10) || dist(u.x, u.y, pl.x, pl.y) < pl.r + 22) {
          u.colonizeTimer += dt;
          if (u.colonizeTimer > 4) {
            pl.owner = u.side; u.dead = true;
            this.log(u.side === 0 ? `${pl.name} colonised! +Alloy, +Lumen and +Crew every cycle.` : `The Kharr have settled ${pl.name}.`, u.side === 0 ? 'good' : 'alert');
          }
        }
        break;
      }
    }
    if (target) this.fireAt(u, target);
    this.autoSpecials(u, target);
  }

  private supply(u: Unit, dt: number) {
    let near: 'station' | 'carrier' | null = null;
    for (const p of this.supplyPoints(u.side)) {
      if (p.id === u.id) continue;
      if (dist(u.x, u.y, p.x, p.y) < p.r) { near = p.kind; if (p.kind === 'station') break; }
    }
    const maxE = u.def.energy ?? 0;
    if (maxE) {
      const regen = near ? ECON.supply.energy : (u.def.eRegen ?? 0) * (u.power === 'attack' ? 1.4 : 1);
      u.energy = Math.min(maxE, u.energy + regen * dt);
    }
    if (near) {
      u.supplyTimer += dt;
      if (u.supplyTimer >= ECON.supply.torpEvery) { u.supplyTimer = 0; if (u.def.torps && u.torps < u.def.torps) u.torps++; }
      if (near === 'station' && u.def.buoys && u.buoys < u.def.buoys) { u.buoyTimer += dt; if (u.buoyTimer >= ECON.supply.buoyEvery) { u.buoyTimer = 0; u.buoys++; } }
      if (near === 'station' && u.def.mines && u.mines < u.def.mines) { u.mineTimer2 += dt; if (u.mineTimer2 >= ECON.supply.mineEvery) { u.mineTimer2 = 0; u.mines++; } }
      if (near === 'station' && u.def.turrets && u.turrets < u.def.turrets) { u.turretTimer += dt; if (u.turretTimer >= ECON.supply.turretEvery) { u.turretTimer = 0; u.turrets++; } }
      if (u.warnedDry && !this.isDry(u)) u.warnedDry = false;
    }
    if (u.side === 0 && !u.warnedDry && u.def.role === 'warship' && this.isDry(u)) {
      u.warnedDry = true;
      this.log(`${u.name} is out of ${u.def.torps ? 'torpedoes and ' : ''}weapon energy. Send it to Olympus Station, Helix Station (if held) or a carrier to rearm.`, 'alert');
    }
  }

  private mineThink2(m: Unit) {
    if (this.time < m.armAt) return;
    let hit = false;
    for (const e of this.units) {
      if (e.dead || !this.enemyOf(m.side, e.side) || e.def.role === 'station' || e.def.role === 'mine' || e.def.role === 'buoy' || e.def.role === 'turret') continue;
      if (dist(m.x, m.y, e.x, e.y) < SPECIALS.mine.trigger + e.def.radius * 0.5) { hit = true; break; }
    }
    if (!hit) return;
    const S = SPECIALS.mine;
    for (const e of this.units) {
      if (e.dead || !this.enemyOf(m.side, e.side) || e.def.role === 'mine') continue;
      const d = dist(m.x, m.y, e.x, e.y);
      if (d < S.blast + e.def.radius * 0.5) this.damage(e, S.dmg * (1 - 0.5 * Math.min(1, d / S.blast)), m);
    }
    m.dead = true;
    this.fx.booms.push({ x: m.x, y: m.y, size: 14, t: this.time });
    this.fx.floaters.push({ x: m.x, y: m.y - 12, t: this.time, text: 'MINE', color: '#ff9e5e' });
    if (m.side === 0 && this.time - this.lastMineLog > 8) { this.lastMineLog = this.time; this.log('Magnetic mines have detonated on Kharr ships.', 'good'); }
  }

  private engage(u: Unit, t: Unit, dt: number) {
    const d = dist(u.x, u.y, t.x, t.y) - t.def.radius;
    const want = u.def.weapons.reduce((a, w) => Math.min(a, w.range), 9999) * 0.85;
    if (d > want) this.steer(u, t.x, t.y, dt, 0);
    else { u.moving = false; this.face(u, t.x, t.y, dt); }
  }

  private fireAt(u: Unit, t: Unit | undefined) {
    if (!t || u.disabled) return;
    const d = dist(u.x, u.y, t.x, t.y) - t.def.radius;
    const unlimited = u.def.role === 'station';
    u.def.weapons.forEach((w, i) => {
      if (u.wcd[i] > 0 || d > w.range) return;
      if (!unlimited) {
        if (w.kind === 'torp') { if (u.torps <= 0) return; u.torps--; }
        else { if (u.energy < w.cost) return; u.energy -= w.cost; }
      }
      u.wcd[i] = w.cd / this.rateMult(u) * (0.9 + Math.random() * 0.2);
      const dmg = w.dmg * this.weaponMult(u);
      if (w.kind === 'beam') {
        this.fx.beams.push({ x1: u.x, y1: u.y, x2: t.x + (Math.random() - 0.5) * t.def.radius, y2: t.y + (Math.random() - 0.5) * t.def.radius, side: u.side, t: this.time });
        this.damage(t, dmg, u);
      } else {
        const sp = w.kind === 'torp' ? 150 : w.kind === 'blast' ? 105 : 250;
        this.projectiles.push({ kind: w.kind, side: u.side, x: u.x + Math.cos(u.angle) * u.def.radius * 0.8, y: u.y + Math.sin(u.angle) * u.def.radius * 0.8, target: t.id, dmg, speed: sp, from: u.id, life: w.kind === 'blast' ? 5 : 4 });
      }
    });
  }

  private autoSpecials(u: Unit, target: Unit | undefined) {
    if (u.def.special === 'stasis' && u.autoSpecial && u.specialCd <= 0) {
      let best: Unit | undefined;
      for (const e of this.units) {
        if (e.dead || !this.enemyOf(u.side, e.side) || e.def.role !== 'warship' || this.isFrozen(e) || !this.visibleTo(u.side, e)) continue;
        if (dist(u.x, u.y, e.x, e.y) > SPECIALS.stasis.range + e.def.radius) continue;
        if (!best || e.def.hull > best.def.hull) best = e;
      }
      if (best) this.castStasis(u, best);
    }
    if (u.def.special === 'boarding' && u.specialCd <= 0 && target && target.def.role !== 'station') {
      if (dist(u.x, u.y, target.x, target.y) < SPECIALS.boarding.range + target.def.radius && target.shield < this.maxShield(target) * 0.05) {
        u.specialCd = SPECIALS.boarding.cd;
        target.crew = Math.max(0, target.crew - SPECIALS.boarding.crewDmg);
        this.fx.floaters.push({ x: target.x, y: target.y - 12, t: this.time, text: 'BOARDED', color: '#7dff7a' });
        if (target.side === 0 && target.disabled) this.log(`${target.name} has lost its crew to Kharr boarders!`, 'bad');
      }
    }
  }

  private stationThink(u: Unit, dt: number, frozen: boolean) {
    if (u.side === 2 || frozen) return;
    if (u.hull < u.def.hull) u.hull = Math.min(u.def.hull, u.hull + u.def.hull * 0.004 * dt);
    const t = this.findTarget(u, this.maxRange(u));
    u.target = t ? t.id : -1;
    this.fireAt(u, t);
  }

  private fighterThink(u: Unit, dt: number) {
    const carrier = this.get(u.parent);
    if (!carrier) { u.hull -= 6 * dt; if (u.hull <= 0) this.kill(u, undefined); }
    let t: Unit | undefined;
    const ct = carrier ? this.get(carrier.target) : undefined;
    if (ct && this.visibleTo(u.side, ct)) t = ct;
    if (!t) {
      const c = carrier ?? u;
      let bd = 200;
      for (const e of this.units) {
        if (e.dead || !this.enemyOf(u.side, e.side) || !this.visibleTo(u.side, e)) continue;
        const d = dist(c.x, c.y, e.x, e.y);
        if (d < bd) { bd = d; t = e; }
      }
    }
    if (carrier && u.energy < 2) {
      // out of energy: fly home to rearm
      if (this.steer(u, carrier.x, carrier.y, dt, 8) || dist(u.x, u.y, carrier.x, carrier.y) < 26) u.energy = u.def.energy ?? 24;
      u.target = -1;
      return;
    }
    u.target = t ? t.id : -1;
    if (t) {
      // strafing run: keep flying, turn toward the target
      const want = Math.atan2(t.y - u.y, t.x - u.x);
      const d = dist(u.x, u.y, t.x, t.y);
      const diff = angDiff(u.angle, want);
      const turn = u.def.turn * dt * (d < 30 ? 0.35 : 1);
      u.angle += Math.max(-turn, Math.min(turn, diff));
      u.x += Math.cos(u.angle) * u.def.speed * dt; u.y += Math.sin(u.angle) * u.def.speed * dt;
      u.moving = true;
      this.fireAt(u, t);
    } else if (carrier) {
      const a = this.time * 1.4 + u.id;
      this.steer(u, carrier.x + Math.cos(a) * 34, carrier.y + Math.sin(a) * 34, dt, 2);
    }
  }

  private launchFighters(u: Unit, dt: number) {
    const f = u.def.fighters!;
    u.launchTimer -= dt;
    if (u.launchTimer > 0) return;
    u.launchTimer = f.every;
    let n = 0;
    for (const x of this.units) if (!x.dead && x.parent === u.id) n++;
    if (n >= f.max) return;
    const fi = this.spawn(f.key, u.side, u.x + Math.cos(u.angle + Math.PI) * 14, u.y + Math.sin(u.angle + Math.PI) * 14, u.angle + Math.PI);
    fi.parent = u.id;
  }

  private mineThink(u: Unit, dt: number) {
    const p = this.players[u.side];
    if (!u.cargo) {
      // head to the nearest node of our kind that isn't too dangerous
      let best: Node | undefined, bd = Infinity;
      for (const n of this.nodes) {
        if (n.kind !== u.mineKind) continue;
        let d = dist(u.x, u.y, n.x, n.y);
        for (const e of this.units) if (!e.dead && this.enemyOf(u.side, e.side) && e.def.role !== 'support' && dist(n.x, n.y, e.x, e.y) < 160 && this.visibleTo(u.side, e)) d += 700;
        if (d < bd) { bd = d; best = n; }
      }
      if (!best) return;
      if (this.steer(u, best.x + ((u.id * 7) % 20) - 10, best.y + ((u.id * 13) % 20) - 10, dt, 10)) {
        u.mineTimer += dt;
        if (u.mineTimer > ECON.mineTime) {
          u.mineTimer = 0;
          const bonus = p.research.has('mining') ? 1.4 : 1;
          u.cargo = { kind: u.mineKind, amt: ECON.cargo[u.mineKind] * bonus };
        }
      }
    } else {
      let drop: Unit | undefined, bd = Infinity;
      for (const s of this.units) if (!s.dead && s.side === u.side && s.def.role === 'station') { const d = dist(u.x, u.y, s.x, s.y); if (d < bd) { bd = d; drop = s; } }
      if (!drop) return;
      if (this.steer(u, drop.x, drop.y, dt, drop.def.radius + 8)) {
        if (u.cargo.kind === 'alloy') p.alloy += u.cargo.amt * p.incomeMult; else p.lumen += u.cargo.amt * p.incomeMult;
        p.stats.mined += u.cargo.amt;
        u.cargo = null;
        // rebalance: keep roughly 1 lumen hauler for every 2 alloy haulers
        const mine = this.units.filter(x => !x.dead && x.side === u.side && x.def.cargo);
        const nl = mine.filter(x => x.mineKind === 'lumen').length;
        u.mineKind = nl < Math.max(1, Math.round(mine.length / 3)) ? 'lumen' : (nl > Math.ceil(mine.length / 2) ? 'alloy' : u.mineKind);
      }
    }
  }

  private separate(dt: number) {
    const us = this.units.filter(u => !u.dead && (u.def.role === 'warship' || u.def.role === 'support'));
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j];
        const min = (a.def.radius + b.def.radius) * 0.85;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > min * min || d2 < 1e-4) continue;
        const d = Math.sqrt(d2), push = (min - d) * 0.5 * Math.min(1, dt * 6);
        const nx = dx / d, ny = dy / d;
        const wa = this.isFrozen(a) ? 0 : (a.def.radius < b.def.radius ? 0.7 : 0.3), wb = this.isFrozen(b) ? 0 : 1 - wa;
        a.x -= nx * push * wa * 2; a.y -= ny * push * wa * 2;
        b.x += nx * push * wb * 2; b.y += ny * push * wb * 2;
      }
      // keep ships off stations
      for (const s of this.units) {
        if (s.dead || s.def.role !== 'station') continue;
        const min = s.def.radius + a.def.radius * 0.6;
        const dx = a.x - s.x, dy = a.y - s.y, d = Math.hypot(dx, dy);
        if (d < min && d > 0.01) { a.x = s.x + dx / d * min; a.y = s.y + dy / d * min; }
      }
    }
  }

  private moveProjectiles(dt: number) {
    for (const p of this.projectiles) {
      const t = this.get(p.target);
      p.life -= dt;
      if (!t) { p.life = 0; continue; }
      const d = dist(p.x, p.y, t.x, t.y);
      const step = p.speed * dt;
      if (d <= step + t.def.radius * 0.5) {
        const src = this.byId.get(p.from);
        this.damage(t, p.dmg, src, p);
        if (p.kind === 'blast') {
          for (const o of this.units) {
            if (o === t || o.dead || o.side === p.side || o.def.role === 'mine') continue;
            const dd = dist(o.x, o.y, t.x, t.y) - o.def.radius * 0.5;
            if (dd < SHOCK.blastSplash) this.damage(o, p.dmg * 0.55 * (1 - 0.6 * Math.max(0, dd) / SHOCK.blastSplash), src, t);
          }
          this.shocks.push({ x: t.x, y: t.y, r: 4, max: SHOCK.blastSplash, dmg: 0, side: p.side, t: this.time, kind: 'blast', size: 10, hit: new Set() });
          this.fx.booms.push({ x: t.x, y: t.y, size: 12, t: this.time });
        }
        this.fx.sparks.push({ x: t.x + (Math.random() - 0.5) * t.def.radius, y: t.y + (Math.random() - 0.5) * t.def.radius, t: this.time });
        p.life = 0;
      } else { p.x += (t.x - p.x) / d * step; p.y += (t.y - p.y) / d * step; }
    }
    this.projectiles = this.projectiles.filter(p => p.life > 0);
  }

  damage(t: Unit, amt: number, src?: Unit, from?: { x: number; y: number }) {
    if (t.dead) return;
    t.lastHit = this.time;
    let rest = amt;
    const o = from ?? src;
    const ang = o ? Math.atan2(o.y - t.y, o.x - t.x) : Math.random() * Math.PI * 2;
    const hullWas = t.hull;
    if (src && ((t.side === 0 && src.side === 1) || (t.side === 1 && src.side === 0))) { this.engagedAt = this.time; this.engagedPos = { x: t.x, y: t.y }; }
    if (!this.inIon(t.x, t.y) && t.shield > 0) {
      const ab = Math.min(t.shield, rest);
      t.shield -= ab; rest -= ab;
      const down = t.shield <= 0.01;
      this.fx.shieldHits.push({ id: t.id, ang, t: this.time, amt: ab, down });
      if (down && t.def.role !== 'fighter' && t.def.role !== 'mine' && this.time - t.shieldDownAt > 6) {
        t.shieldDownAt = this.time;
        this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 8, t: this.time, text: 'SHIELDS DOWN', color: '#9db6ff' });
      }
    }
    if (rest > 0) {
      t.hull -= rest;
      if (t.def.role !== 'station') t.crew = Math.max(0, t.crew - rest * (t.def.crew / t.def.hull) * 0.55);
    }
    if (t.side === 0 && (t.def.role === 'station' || t.def.key === 'c_carrier') && this.time - this.lastAlert > 20) {
      this.lastAlert = this.time;
      const txt = t.def.role === 'station' ? `Red alert: ${t.def.name} under attack!` : `${t.name} is under fire!`;
      this.log(txt, 'alert', t);
      if (t.def.role === 'station') this.onAlert?.(txt);
    }
    const crit = t.def.hull * 0.2;
    if (hullWas >= crit && t.hull < crit && t.hull > 0 && (t.def.role === 'warship' || t.def.role === 'support' || t.def.role === 'station'))
      this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 20, t: this.time, text: t.def.role === 'station' ? 'HULL CRITICAL' : 'CORE CRITICAL', color: '#ff6a4a' });
    if (t.hull <= 0) {
      if (t.def.key === 'n_post') { t.hull = 1; return; }
      this.kill(t, src);
    }
  }

  private kill(u: Unit, src?: Unit) {
    if (u.dead) return;
    u.dead = true;
    this.fx.booms.push({ x: u.x, y: u.y, size: u.def.radius, t: this.time });
    if (u.def.radius > 12) for (let i = 0; i < Math.floor(u.def.radius / 5); i++)
      this.fx.booms.push({ x: u.x + (Math.random() - 0.5) * u.def.radius * 1.6, y: u.y + (Math.random() - 0.5) * u.def.radius * 1.6, size: 6, t: this.time + Math.random() * 0.6 });
    if (u.def.role === 'warship' || u.def.role === 'support' || u.def.role === 'station') {
      const r = u.def.radius * (u.def.role === 'station' ? 1.3 : 1);
      this.shocks.push({ x: u.x, y: u.y, r: u.def.radius * 0.5, max: SHOCK.reach(r), dmg: SHOCK.dmg(r), side: u.side, t: this.time, kind: 'core', size: u.def.radius, hit: new Set([u.id]) });
    }
    if (u.def.role === 'buoy') { if (u.side === 0) this.log('A sensor buoy has gone dark.', 'bad', u); return; }
    if (u.def.role === 'mine') return;
    if (u.def.role === 'turret') { if (u.side === 0) this.log('A laser buoy has been destroyed.', 'bad'); return; }
    if (u.side !== 2 && u.def.role !== 'fighter') this.players[u.side].stats.lost++;
    if (src && src.side !== 2 && u.def.role !== 'fighter') { this.players[src.side].stats.destroyed++; src.kills++; }
    if (u.side === 0 && u.def.role !== 'fighter') this.log(`${u.name} (${u.def.name}) destroyed ${this.placeName(u.x, u.y)}.`, 'bad', u);
    if (u.side === 1 && u.def.role !== 'fighter' && u.def.role !== 'station') this.log(`Kharr ${u.def.name} destroyed ${this.placeName(u.x, u.y)}${src && src.side === 0 ? ` by ${src.name}` : ''}.`, 'good', u);
    if (u.def.key.endsWith('starbase')) {
      this.winner = u.side === 0 ? 1 : 0;
      this.log(this.winner === 0 ? 'The Kharr fortress is destroyed. Victory!' : 'Olympus Station is lost.', this.winner === 0 ? 'good' : 'bad');
    }
  }

  private captures(dt: number) {
    const presence = (x: number, y: number, r: number) => {
      const s = new Set<Side>();
      for (const u of this.units) if (!u.dead && u.side !== 2 && u.def.role === 'warship' && !u.disabled && dist(u.x, u.y, x, y) < r) s.add(u.side);
      return s;
    };
    const tick = (obj: { capture: { side: Side; t: number } | null }, owner: Side, sides: Set<Side>, need: number, allowed: boolean, name: string, onCapture: (s: Side) => void) => {
      if (sides.size !== 1 || !allowed) { if (obj.capture) obj.capture.t = Math.max(0, obj.capture.t - dt * 0.5); if (obj.capture && obj.capture.t <= 0) obj.capture = null; return; }
      const s = [...sides][0];
      if (s === owner) { if (obj.capture) { obj.capture.t -= dt; if (obj.capture.t <= 0) obj.capture = null; } return; }
      if (!obj.capture || obj.capture.side !== s) {
        if (obj.capture && obj.capture.t > 0) { obj.capture.t -= dt; return; }
        obj.capture = { side: s, t: 0 };
        if (owner === 0 && s === 1) this.log(`Kharr ships are seizing ${name}!`, 'alert', 'x' in obj ? obj as unknown as { x: number; y: number } : undefined);
      }
      obj.capture.t += dt;
      if (obj.capture.t >= need) { obj.capture = null; onCapture(s); }
    };
    for (const u of this.units) {
      if (u.dead || u.def.key !== 'n_post') continue;
      const allowed = u.side === 2 || u.shield < u.def.shield * 0.25;
      tick(u, u.side, presence(u.x, u.y, 95), 12, allowed, 'Helix Station', (s) => {
        u.side = s; u.shield = u.def.shield * 0.5; u.hull = Math.max(u.hull, u.def.hull * 0.5); u.crew = u.def.crew;
        this.log(s === 0 ? 'Helix Station seized! +Alloy and +Lumen income, a closer freighter drop-off and a rearming point.' : 'The Kharr have taken Helix Station.', s === 0 ? 'good' : 'bad');
      });
    }
    for (const p of this.planets) {
      if (p.owner === 2) { p.capture = null; continue; }
      tick(p, p.owner, presence(p.x, p.y, p.r + 70), 20, true, p.name, (s) => {
        const was = p.owner;
        p.owner = s;
        this.log(s === 0 ? `${p.name} liberated from the Kharr! It now flies UESC colours.` : `${p.name} has fallen to a Kharr blockade.`, s === 0 ? 'good' : 'bad');
        void was;
      });
    }
  }

  private moveShocks(dt: number) {
    for (const sh of this.shocks) {
      sh.r += SHOCK.speed * dt;
      if (sh.dmg <= 0) continue;
      for (const u of this.units) {
        if (u.dead || sh.hit.has(u.id) || u.def.role === 'buoy') continue;
        const d = dist(u.x, u.y, sh.x, sh.y);
        if (d - u.def.radius > sh.r) continue;
        sh.hit.add(u.id);
        if (d > sh.max + u.def.radius) continue;
        this.damage(u, sh.dmg * (1 - 0.6 * Math.min(1, d / sh.max)), undefined, sh);
      }
    }
    this.shocks = this.shocks.filter(sh => sh.r < sh.max);
  }

  private cleanup() {
    if (this.units.some(u => u.dead)) {
      for (const u of this.units) if (u.dead) this.byId.delete(u.id);
      this.units = this.units.filter(u => !u.dead);
    }
    const t = this.time;
    const f = this.fx;
    f.beams = f.beams.filter(b => t - b.t < 0.18);
    f.shieldHits = f.shieldHits.filter(b => t - b.t < (b.down ? 0.6 : 0.35));
    f.booms = f.booms.filter(b => t - b.t < 0.9);
    f.sparks = f.sparks.filter(b => t - b.t < 0.35);
    f.markers = f.markers.filter(b => t - b.t < 0.8);
    f.floaters = f.floaters.filter(b => t - b.t < 1.4);
  }

  starcycle(t = this.time) { return (2417 + t / 100).toFixed(1); }
}
