// The simulation. Pure TypeScript, no Phaser: the scene only draws what's here.
// Side 0 is always the human player; sides 1.. are bots. NEUTRAL owns trading posts and unsettled planets.
import {
  DEFS, RESEARCH, CMD, ECON, EMERGENCY, FLEE, SPECIALS, SHOCK, POWER_MODES, FLEET_TRAIT, DIFFICULTY, WORLD, FOG, STATION, SPECIES, MAPS, NEUTRAL, setMap,
  STANCES, SENSOR_STEP, LITTLE_NAMES, LITTLE_SHIPS, type Side, type UnitDef, type PowerMode, type Difficulty, type Stance, type PatrolShape, type Formation, type SpeciesId, type SpeciesDef,
  type GameSetup, type MapDef, RES, missing,
} from './data';
import { solancy, echoHit, caged, SOL } from './solancy';

export type Order =
  | { t: 'idle' }
  | { t: 'move'; x: number; y: number }
  | { t: 'amove'; x: number; y: number }
  | { t: 'attack'; id: number }
  | { t: 'colonize'; planet: number }
  | { t: 'mine' }
  | { t: 'seize'; id: number }
  | { t: 'transfer'; id: number }
  | { t: 'patrol'; pts: { x: number; y: number }[]; i: number; shape: PatrolShape };

/** Everything a player can tell their fleet to do. In an online game these travel from each player's screen to the host. */
export type Command =
  | { c: 'issue'; ids: number[]; order: Order }
  | { c: 'patrol'; ids: number[]; shape: PatrolShape; x: number; y: number }
  | { c: 'super'; x: number; y: number }
  | { c: 'stasis'; ids: number[]; target: number }
  | { c: 'build' | 'cancel' | 'research'; key: string }
  | { c: 'rally'; x: number; y: number; attack: boolean }
  | { c: 'unrally' }
  | { c: 'power'; ids: number[]; mode: PowerMode }
  | { c: 'stance'; ids: number[]; stance: Stance }
  | { c: 'formation'; ids: number[]; f: Formation }
  | { c: 'auto'; ids: number[]; on: boolean }
  | { c: 'repair' | 'buoy' | 'mine' | 'turret' | 'rearm' | 'stop' | 'recover'; ids: number[] }
  | { c: 'haul'; ids: number[]; kind: 'alloy' | 'lumen' };

const FANG_NAMES = ['Light Fingers', 'Thin Ice', 'Borrowed Time', 'Last Orders', 'Bent Copper', 'No Refunds', 'Odd Sock', 'Petty Cash', 'Fair Cop', 'Short Straw', 'Rusty Nail', 'Cold Supper',
  'Loose Change', 'Wrong Turn', 'Hard Bargain', 'Empty Promise', 'Second Hand', 'Dead Letter', 'Bad Penny', 'Long Odds', 'Small Mercy', 'Last Laugh', 'Sharp Practice', 'Finders Keepers'];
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
  parent = -1;            // fighters: carrier id. Laser buoys: the station that launched them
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
  fleeUntil = -1;        // freighters: sheltering under a station until this time
  stance: Stance = 'defensive';
  formation: Formation = 'none';
  fOrder: Order | null = null;   // the formation move/attack this ship was given; any other order ends it
  fMates: Unit[] = [];           // ships sharing that order, so the group keeps together
  fSpd = 0;                      // the group's slowest speed
  ringA = 0;                     // circle attack: this ship's bearing round the target
  armAt = 0;
  transferCd = 0;
  repairUntil = -1;
  buoyCd = 0;            // stations: laser-buoy screen reload
  wasDerelict = false;
  immortal = false;      // campaign: can be beaten down but never destroyed
  leaves = -1;           // a hired raider: jumps out at this time, and uses no Command
  hired = -1;            // ...and who hired it
  noTarget = false;      // campaign: guns never pick it by themselves (3.01's fleeing miners)
  hitBy = -1;            // side that last hit it
  killedBy = -1;         // side that destroyed it
  constructor(id: number, def: UnitDef, side: Side, x: number, y: number, angle: number, name: string) {
    this.id = id; this.def = def; this.side = side; this.x = x; this.y = y; this.angle = angle;
    this.hull = def.hull; this.shield = def.shield; this.crew = def.crew; this.name = name;
    this.wcd = def.weapons.map(() => Math.random() * 0.8);
    this.anchorX = x; this.anchorY = y;
    this.energy = def.energy ?? 0; this.torps = def.torps ?? 0; this.buoys = def.buoys ?? 0; this.mines = def.mines ?? 0; this.turrets = def.turrets ?? 0;
  }
  get alive() { return !this.dead; }
  /** No crew left: a derelict that drifts, can't fight, and can be rescued or captured by relaying crew aboard. */
  get disabled() { return this.crew <= 0.5 && this.def.role !== 'station' && !this.def.crewless; }
  get ship() { return this.def.role === 'warship' || this.def.role === 'support'; }
}

export interface Planet { name: string; x: number; y: number; r: number; owner: Side; capture: { side: Side; t: number } | null }
export interface Node { kind: 'alloy' | 'lumen'; x: number; y: number }
export interface Projectile { kind: 'torp' | 'bolt' | 'blast' | 'rail'; side: Side; x: number; y: number; target: number; dmg: number; speed: number; from: number; life: number; pierce: number; ang: number }
export interface Player {
  side: Side; species: SpeciesId; sp: SpeciesDef; colour: string; team: number; human: boolean; defeated: boolean;
  alloy: number; lumen: number; crew: number;
  queue: { key: string; prog: number }[];
  research: Set<string>;
  rq: { key: string; prog: number } | null;
  superCd: number; warcryUntil: number;
  fallen?: { key: string; x: number; y: number; a: number; t: number; name: string }[];   // Solancy: ships lost lately, for Reprise
  stats: { built: number; lost: number; destroyed: number; mined: number; lumen: number };
  incomeMult: number;
  rally: { x: number; y: number; attack: boolean } | null;
  nameIdx: number;
  /** emergency footing: the fleet is (nearly) gone, so Alloy income rises and the yard rushes out free light ships */
  emergency: boolean; guardTimer: number;
  alias?: string;           // campaign: a name for this side other than its species ("Belt raiders", "Unknown")
}
export interface Shock { x: number; y: number; r: number; max: number; dmg: number; side: Side; t: number; kind: 'core' | 'blast'; size: number; hit: Set<number> }
export interface Strike { x: number; y: number; at: number; side: Side; r: number }
export interface LogEntry { t: number; text: string; kind: 'info' | 'good' | 'bad' | 'alert' | 'note' | 'comms'; at?: { x: number; y: number } }
export type Condition = 'green' | 'yellow' | 'red';

/** Everything that depends on who is looking: one per human seat (fog of war, alerts, the captain's log). */
export class View {
  side: Side;
  explored: Uint8Array;
  exploredVersion = 0;
  liveCircles: { x: number; y: number; r: number }[] = [];
  knownSide = new Map<number, Side>();   // last owner seen for each station
  logs: LogEntry[] = [];
  condition: Condition = 'green';
  condTimer = 0; yellowUntil = -99; engagedAt = -99;
  engagedPos: { x: number; y: number } | null = null;
  yellowPos: { x: number; y: number } | null = null;
  yellowText = '';
  lastAlert = -99; lastMineLog = -99; lastFleeLog = -99;
  seenSides = new Set<Side>(); seenKinds = new Set<string>();
  /** online: a seat on another screen. Its log entries are collected here and sent with the next snapshot. */
  remote = false;
  outbox: LogEntry[] = [];
  constructor(side: Side, cells: number) { this.side = side; this.explored = new Uint8Array(cells); }
}

export interface FX {
  beams: { x1: number; y1: number; x2: number; y2: number; side: Side; t: number; stasis?: boolean }[];
  shieldHits: { id: number; ang: number; t: number; amt: number; down?: boolean }[];
  booms: { x: number; y: number; size: number; t: number }[];
  sparks: { x: number; y: number; t: number }[];
  markers: { x: number; y: number; t: number; kind: 'move' | 'attack' | 'snare' | 'seize' | 'transfer'; side: Side }[];
  floaters: { x: number; y: number; t: number; text: string; color: string }[];
  transfers: { from: number; to: number; t: number; side: Side }[];
  buoyLaunch: { x: number; y: number; t: number }[];
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const angDiff = (a: number, b: number) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class World {
  time = 0;
  units: Unit[] = [];
  byId = new Map<number, Unit>();
  map: MapDef;
  setup: GameSetup;
  planets: Planet[];
  nodes: Node[];
  ion: { x: number; y: number; r: number }[];
  projectiles: Projectile[] = [];
  shocks: Shock[] = [];
  strikes: Strike[] = [];
  players: Player[];
  fx: FX = { beams: [], shieldHits: [], booms: [], sparks: [], markers: [], floaters: [], transfers: [], buoyLaunch: [] };
  /** Winning team, once decided. */
  winner: number | null = null;
  /** Campaign: the play area polygon (null = the whole rectangle). */
  bounds: number[][] | null = null;
  /** Campaign: limit the build menu / research list (null = everything). */
  buildLimit: string[] | null = null;
  researchLimit: string[] | null = null;
  /** Solar date shown on the clock: epoch + seconds * rate (campaign missions run on the real calendar, 2240...). */
  epoch = 2240.2; epochRate = 0.00002;
  paused = false;
  difficulty: Difficulty;
  /** A log entry for one viewer (human seat). */
  onLog: ((e: LogEntry, viewer: Side) => void) | null = null;
  onResearch?: (side: Side, key: string) => void;
  /** Sound hook: an effect name, where it happened, and who caused it. */
  onSfx?: (name: string, x: number, y: number, side: Side) => void;
  /** online host: sound events are also collected for the other players' screens */
  sfxOut: [string, number, number, Side][] | null = null;
  sfx(name: string, x: number, y: number, side: Side) { this.onSfx?.(name, x, y, side); this.sfxOut?.push([name, Math.round(x), Math.round(y), side]); }
  /** online client: a unit copied from the host's snapshot */
  adopt(u: Unit) { this.units.push(u); this.byId.set(u.id, u); }
  /** Alert condition changes for one viewer. */
  onCondition?: (c: Condition, viewer: Side) => void;
  private nextId = 1;
  private visCache: Set<number>[] = [];
  private visTimer = 0;
  // ---- per human seat: fog of war, alerts, log. `me` is whose view the getters below show (the seat on this screen).
  exW: number; exH: number;
  humans: Side[];
  views = new Map<Side, View>();
  me: Side = 0;
  get v() { return this.views.get(this.me) ?? this.views.values().next().value!; }
  get explored() { return this.v.explored; }
  get exploredVersion() { return this.v.exploredVersion; }
  get liveCircles() { return this.v.liveCircles; }
  get knownSide() { return this.v.knownSide; }
  get logs() { return this.v.logs; }
  get condition() { return this.v.condition; }
  isHuman(side: Side) { return this.views.has(side); }

  constructor(setup: GameSetup) {
    this.setup = setup;
    this.map = MAPS.find(m => m.id === setup.map) ?? MAPS[0];
    setMap(this.map);
    this.difficulty = setup.difficulty;
    this.exW = Math.ceil(WORLD.w / FOG.cell); this.exH = Math.ceil(WORLD.h / FOG.cell);
    this.humans = setup.players.map((p, i) => p.human ? i : -1).filter(i => i >= 0);
    if (!this.humans.length) this.humans = [0];
    for (const h of this.humans) this.views.set(h, new View(h, this.exW * this.exH));
    this.me = this.humans[0];
    this.ion = this.map.ion;
    this.planets = this.map.planets.map(p => ({ name: p.name, x: p.x, y: p.y, r: p.r, owner: NEUTRAL, capture: null }));
    this.nodes = this.map.nodes.map(n => ({ kind: n.kind as 'alloy' | 'lumen', x: n.x, y: n.y }));
    this.players = setup.players.map((sp, side): Player => ({
      side, species: sp.species, sp: SPECIES[sp.species], colour: sp.colour, team: sp.team, human: sp.human, defeated: false,
      alloy: ECON.start.alloy, lumen: ECON.start.lumen, crew: ECON.start.crew, queue: [], research: new Set(), rq: null,
      superCd: SPECIALS.snare.firstCd, warcryUntil: -1, stats: { built: 0, lost: 0, destroyed: 0, mined: 0, lumen: 0 },
      incomeMult: sp.human ? 1 : DIFFICULTY[setup.difficulty].income, rally: null, nameIdx: 0, emergency: false, guardTimer: 0,
    }));
    this.visCache = this.players.map(() => new Set<number>());
    this.bounds = this.map.bounds && this.map.bounds.length > 2 ? this.map.bounds : null;
    for (const p of this.players) p.alias = setup.players[p.side].name;
    if (setup.mission) {
      // a campaign mission: the mission script spawns every ship, sets the resources and decides who wins
      for (const V of this.humans) { const st0 = this.map.starts[V]; this.explore(st0.x, st0.y, FOG.startRadius, V); }
      this.computeVis();
      return;
    }
    const cx = WORLD.w / 2, cy = WORLD.h / 2;
    this.players.forEach((p, side) => {
      const st = this.map.starts[side];
      const face = Math.atan2(cy - st.y, cx - st.x);
      const base = this.spawn(p.sp.keys.starbase, side, st.x, st.y, face);
      base.name = cap(p.sp.station.replace(/^the /, ''));
      const k = p.sp.keys;
      const start: [string, number, number][] = [[k.freighter, 50, -40], [k.freighter, 50, 40], [k.line, 75, 0], [k.light, 60, -70], [k.light, 60, 70]];
      for (const [key, dx, dy] of start) {
        const x = st.x + dx * Math.cos(face) - dy * Math.sin(face), y = st.y + dx * Math.sin(face) + dy * Math.cos(face);
        this.spawn(key, side, x, y, face);
      }
      const fr = this.units.filter(u => u.side === side && u.def.cargo);
      for (const u of fr) u.order = { t: 'mine' };
      if (fr[1]) fr[1].mineKind = 'lumen';
      if (p.sp.superweapon === 'warcry') p.superCd = 60;
      if (p.sp.superweapon === 'bands' || p.sp.superweapon === 'reprise') p.superCd = SPECIALS[p.sp.superweapon].firstCd;
    });
    for (const post of this.map.posts) { const u = this.spawn('n_post', NEUTRAL, post.x, post.y, 0); u.name = post.name; }
    for (const V of this.humans) {
      const me = this.players[V], st0 = this.map.starts[V];
      this.explore(st0.x, st0.y, FOG.startRadius, V);
      const foes = this.players.filter(p => this.hostile(V, p.side)).map(p => p.sp.name);
      const friends = this.players.filter(p => p.side !== V && this.allied(V, p.side)).map(p => p.sp.name);
      this.tell(V, `Captain's log: ${this.map.name}. ${foes.join(' and ')} ${foes.length > 1 ? 'fleets have' : 'has a fleet'} in the system. ${me.sp.short} command orders us to hold the line.`, 'info');
      if (friends.length) this.tell(V, `The ${friends.join(' and ')} fight alongside us. Allies share sensor readings.`, 'good');
      this.tell(V, 'Tip: you start with freighters, a light ship and a line ship. Unlock other ships in the Research tab.', 'info');
      this.tell(V, `Tip: order warships to seize ${this.map.posts[0]?.name ?? 'a trading post'} (select ships, then right-click the station) for extra income and a place to rearm.`, 'info');
    }
    this.computeVis();
  }

  // ------------------------------------------------------------ helpers
  /** Add an entry to one viewer's captain's log (ignored if that side has no human on it). */
  tell(viewer: Side, text: string, kind: LogEntry['kind'] = 'info', at?: { x: number; y: number }) {
    const vw = this.views.get(viewer);
    if (!vw) return;
    const e: LogEntry = { t: this.time, text, kind, at: at ? { x: Math.round(at.x), y: Math.round(at.y) } : undefined };
    vw.logs.push(e); if (vw.logs.length > 400) vw.logs.shift();
    if (vw.remote) vw.outbox.push(e);
    this.onLog?.(e, viewer);
  }
  /** Log for this screen's seat (bots and notes from the HUD). */
  log(text: string, kind: LogEntry['kind'] = 'info', at?: { x: number; y: number }) { this.tell(this.me, text, kind, at); }
  /** Log for every human seat that has to hear about it. */
  logAll(text: string, kind: LogEntry['kind'] = 'info', at?: { x: number; y: number }) { for (const V of this.humans) this.tell(V, text, kind, at); }
  team(side: Side) { return side === NEUTRAL ? -1 : this.players[side]?.team ?? -1; }
  hostile(a: Side, b: Side) { return a !== b && a !== NEUTRAL && b !== NEUTRAL && this.team(a) !== this.team(b); }
  allied(a: Side, b: Side) { return a !== NEUTRAL && b !== NEUTRAL && this.team(a) === this.team(b); }
  /** @deprecated use hostile */
  enemyOf(a: Side, b: Side) { return this.hostile(a, b); }
  adj(side: Side) { return side === NEUTRAL ? 'Belt Trade Alliance' : this.players[side].alias ?? this.players[side].sp.adj; }
  starbase(side: Side) { return this.units.find(u => u.side === side && u.def.key.endsWith('starbase') && !u.dead); }
  get(id: number) { const u = this.byId.get(id); return u && !u.dead ? u : undefined; }
  cmdUsed(side: Side) {
    let c = 0;
    for (const u of this.units) if (!u.dead && u.side === side && u.leaves < 0) c += u.def.cmd;
    return c;
  }
  cmdQueued(side: Side) { return this.players[side].queue.reduce((a, q) => a + DEFS[q.key].cmd, 0); }
  cmdCap(side: Side) { const r = this.players[side].research; let n = 0; for (let i = 1; i <= CMD.ranks; i++) if (r.has(`academy${i}`)) n++; return CMD.start + n * CMD.perRank; }
  maxShield(u: Unit) {
    if (u.side === NEUTRAL) return u.def.shield;
    return u.def.shield * (this.players[u.side].research.has('shields') ? 1.25 : 1);
  }
  inIon(x: number, y: number) { return this.ion.some(c => dist(x, y, c.x, c.y) < c.r * 0.85); }
  isFrozen(u: Unit) { return u.frozenUntil > this.time; }
  visibleTo(side: Side, u: Unit) {
    if (u.side === side || this.allied(side, u.side)) return true;
    if (u.def.role === 'station') return !this.views.has(side) || this.isExplored(u.x, u.y, side);
    return this.visCache[side]?.has(u.id) ?? false;
  }
  /** live = inside the current sensor range of one of our (or an ally's) ships, stations, buoys or colonies */
  isLive(x: number, y: number, viewer = this.me) {
    const vw = this.views.get(viewer); if (!vw) return true;
    if (this.fullSensors(viewer) && this.isExplored(x, y, viewer)) return true;
    for (const c of vw.liveCircles) { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy <= c.r * c.r) return true; }
    return false;
  }
  isExplored(x: number, y: number, viewer = this.me) {
    const vw = this.views.get(viewer); if (!vw) return true;
    const cx = Math.floor(x / FOG.cell), cy = Math.floor(y / FOG.cell);
    if (cx < 0 || cy < 0 || cx >= this.exW || cy >= this.exH) return false;
    return vw.explored[cy * this.exW + cx] === 1;
  }
  explore(x: number, y: number, r: number, viewer = this.me) {
    const vw = this.views.get(viewer); if (!vw) return;
    const ex = vw.explored;
    const c = FOG.cell, x0 = Math.max(0, Math.floor((x - r) / c)), x1 = Math.min(this.exW - 1, Math.floor((x + r) / c));
    const y0 = Math.max(0, Math.floor((y - r) / c)), y1 = Math.min(this.exH - 1, Math.floor((y + r) / c));
    let changed = false;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + 0.5) * c - x, dy = (cy + 0.5) * c - y;
      if (dx * dx + dy * dy <= r * r) { const i = cy * this.exW + cx; if (!ex[i]) { ex[i] = 1; changed = true; } }
    }
    if (changed) vw.exploredVersion++;
  }
  /** Nearest named place, for log entries. */
  placeName(x: number, y: number) {
    const places: { n: string; x: number; y: number }[] = [
      ...this.planets.map(p => ({ n: p.name, x: p.x, y: p.y })),
      ...this.units.filter(u => u.def.role === 'station' && !u.dead).map(u => ({ n: u.def.key.endsWith('_starbase') ? this.players[u.side]?.sp.station ?? u.name : u.name || u.def.name, x: u.x, y: u.y })),
    ];
    let best = places[0], bd = Infinity;
    for (const p of places) { const d = dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; } }
    return best && bd < 260 ? `near ${best.n}` : 'in open space';
  }
  /** nearest place this ship can recharge energy, reload torpedoes and restock buoys */
  supplyPoints(side: Side) {
    const pts: { x: number; y: number; r: number; kind: 'station' | 'carrier'; id: number }[] = [];
    for (const s of this.units) {
      if (s.dead || s.side !== side) continue;
      if (s.def.key.endsWith('starbase')) pts.push({ x: s.x, y: s.y, r: ECON.supply.station, kind: 'station', id: s.id });
      else if (s.def.key === 'n_post') pts.push({ x: s.x, y: s.y, r: ECON.supply.post, kind: 'station', id: s.id });
      else if (s.def.fighters && !s.disabled) pts.push({ x: s.x, y: s.y, r: ECON.supply.carrier, kind: 'carrier', id: s.id });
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
      const u = this.get(id); if (!u || u.def.role === 'station' || u.disabled) continue;
      let best: { x: number; y: number; r: number } | undefined, bd = Infinity;
      for (const p of this.supplyPoints(u.side)) { if (p.id === u.id) continue; const d = dist(u.x, u.y, p.x, p.y); if (d < bd) { bd = d; best = p; } }
      if (best) { const a = Math.atan2(u.y - best.y, u.x - best.x); u.order = { t: 'move', x: best.x + Math.cos(a) * best.r * 0.45, y: best.y + Math.sin(a) * best.r * 0.45 }; }
    }
  }
  activeOf(side: Side, role: string) { return this.units.filter(u => !u.dead && u.side === side && u.def.role === role && u.parent < 0).length; }
  /** AP-11: a minelayer takes its nearest mine or laser buoy back aboard, to lay it again somewhere better. */
  recover(u: Unit) {
    const R = 90;
    let best: Unit | null = null, bd = R;
    for (const m of this.units) {
      if (m.dead || m.side !== u.side || (m.def.key !== 'c_mine' && m.def.key !== 'c_laserbuoy')) continue;
      if (m.def.key === 'c_mine' && (!u.def.mines || u.mines >= u.def.mines)) continue;
      if (m.def.key === 'c_laserbuoy' && (!u.def.turrets || u.turrets >= u.def.turrets)) continue;
      const d = dist(u.x, u.y, m.x, m.y); if (d < bd) { bd = d; best = m; }
    }
    if (!best) { this.tell(u.side, `Nothing of ${u.name}'s close enough to take back aboard. Fly right up to a mine or laser buoy first.`, 'note'); return false; }
    best.dead = true;   // quietly: no explosion
    if (best.def.key === 'c_mine') u.mines++; else u.turrets++;
    this.fx.transfers.push({ from: best.id, to: u.id, t: this.time, side: u.side });
    this.fx.floaters.push({ x: best.x, y: best.y - 10, t: this.time, text: 'RECOVERED', color: '#9dffb0' });
    this.tell(u.side, `${best.def.key === 'c_mine' ? 'Mine' : 'Laser buoy'} recovered. ${u.name} has ${u.mines} mines and ${u.turrets} laser buoys aboard.`, 'note');
    return true;
  }
  layMine(u: Unit) {
    if (u.mines <= 0) { this.tell(u.side, `${u.name} is out of mines. Restock at a starbase or a held trading post.`, 'note'); return false; }
    if (this.activeOf(u.side, 'mine') >= SPECIALS.mine.maxActive) { this.tell(u.side, `Minefield limit reached (${SPECIALS.mine.maxActive}).`, 'note'); return false; }
    u.mines--;
    const m = this.spawn('c_mine', u.side, u.x - Math.cos(u.angle) * 12, u.y - Math.sin(u.angle) * 12, 0);
    m.armAt = this.time + SPECIALS.mine.arm;
    return true;
  }
  deployTurret(u: Unit) {
    if (u.turrets <= 0) { this.tell(u.side, `${u.name} has no laser buoys left.`, 'note'); return false; }
    if (this.activeOf(u.side, 'turret') >= SPECIALS.turret.maxActive) { this.tell(u.side, `Laser buoy limit reached (${SPECIALS.turret.maxActive}).`, 'note'); return false; }
    u.turrets--;
    this.spawn('c_laserbuoy', u.side, u.x - Math.cos(u.angle) * 12, u.y - Math.sin(u.angle) * 12, 0);
    this.tell(u.side, `Laser buoy deployed. ${u.turrets} left aboard ${u.name}.`, 'note');
    return true;
  }
  /** Patrol loops, centred on a point. Ships share one loop, spaced out along it. */
  patrol(ids: number[], shape: PatrolShape, cx: number, cy: number, by: Side = NEUTRAL) {
    const pts: { x: number; y: number }[] = [];
    const clampP = (x: number, y: number) => ({ x: Math.max(12, Math.min(WORLD.w - 12, x)), y: Math.max(12, Math.min(WORLD.h - 12, y)) });
    if (shape === 'circle') for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(clampP(cx + Math.cos(a) * 95, cy + Math.sin(a) * 95)); }
    else if (shape === 'square') { const h = 95; for (const [dx, dy] of [[-h, -h], [h, -h], [h, h], [-h, h]]) pts.push(clampP(cx + dx, cy + dy)); }
    else for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, d = 1 + Math.sin(t) ** 2; pts.push(clampP(cx + 150 * Math.cos(t) / d, cy + 150 * Math.sin(t) * Math.cos(t) / d)); }
    const us = ids.map(i => this.get(i)).filter((u): u is Unit => !!u && u.ship && !u.disabled);
    us.forEach((u, n) => { u.order = { t: 'patrol', pts, i: Math.floor(n * pts.length / Math.max(1, us.length)) % pts.length, shape }; u.retreating = false; });
    this.fx.markers.push({ x: cx, y: cy, t: this.time, kind: 'move', side: by });
  }
  activeBuoys(side: Side) { return this.units.filter(u => !u.dead && u.side === side && u.def.role === 'buoy').length; }
  dropBuoy(u: Unit) {
    if (u.buoys <= 0) { this.tell(u.side, `${u.name} has no buoys left. Restock at your starbase or a held trading post.`, 'note'); return false; }
    if (this.activeBuoys(u.side) >= SPECIALS.buoy.maxActive) { this.tell(u.side, `Buoy limit reached (${SPECIALS.buoy.maxActive}).`, 'note'); return false; }
    u.buoys--;
    this.spawn('c_buoy', u.side, u.x - Math.cos(u.angle) * 10, u.y - Math.sin(u.angle) * 10, 0);
    this.tell(u.side, `Sensor buoy deployed. ${u.buoys} left aboard ${u.name}.`, 'note');
    return true;
  }
  owned(side: Side) { return this.units.filter(u => u.side === side && !u.dead); }

  spawn(key: string, side: Side, x: number, y: number, angle: number) {
    const def = DEFS[key];
    let name = def.name;
    if ((def.role === 'warship' || def.role === 'support') && side !== NEUTRAL) {
      const p = this.players[side];
      const fang = /^[rpf]_/.test(key);   // Black Fang ships name themselves, whoever's rules the band flies under (v1.04: raiders used to come out as "OMU Tharsis")
      const pool = fang ? FANG_NAMES : p.sp.names.length ? p.sp.names : ['Unit'];
      // now and then a little UESC ship is called Matilda or Evie (Dave, v0.30), never two of the same name at once
      const little = p.species === 'uesc' && LITTLE_SHIPS.has(key) && Math.random() < 0.2
        ? LITTLE_NAMES.map(n => p.sp.prefix + n).filter(n => !this.units.some(u => !u.dead && u.name === n)) : [];
      if (little.length) name = little[Math.floor(Math.random() * little.length)];
      else {
        const i = p.nameIdx++;
        name = (fang ? '' : p.sp.prefix) + pool[i % pool.length] + (i >= pool.length ? ' ' + (Math.floor(i / pool.length) + 1) : '');
      }
    }
    const u = new Unit(this.nextId++, def, side, x, y, angle, name);
    if (side !== NEUTRAL) u.shield = this.maxShield(u);
    this.units.push(u); this.byId.set(u.id, u);
    return u;
  }

  // ------------------------------------------------------------ commands from a player's screen (only their own ships obey)
  apply(side: Side, cmd: Command) {
    const own = (ids: number[]) => ids.map(i => this.get(i)).filter((u): u is Unit => !!u && u.side === side);
    const ids = (ids: number[]) => own(ids).map(u => u.id);
    switch (cmd.c) {
      case 'issue': this.issue(ids(cmd.ids), cmd.order, true, side); break;
      case 'patrol': this.patrol(ids(cmd.ids), cmd.shape, cmd.x, cmd.y, side); break;
      case 'super': this.castSuper(side, cmd.x, cmd.y); break;
      case 'stasis': {
        const t = this.get(cmd.target); if (!t) break;
        const casters = own(cmd.ids).filter(u => u.def.special === 'stasis' && u.specialCd <= 0).sort((a, b) => dist(a.x, a.y, t.x, t.y) - dist(b.x, b.y, t.x, t.y));
        const c = casters[0];
        if (c && !this.castStasis(c, t)) { this.issue([c.id], { t: 'attack', id: t.id }, true, side); this.tell(side, 'Stasis Lance: closing to range…', 'note'); }
        break;
      }
      case 'build': this.queueBuild(side, cmd.key); break;
      case 'cancel': this.cancelBuild(side, cmd.key); break;
      case 'research': this.startResearch(side, cmd.key); break;
      case 'rally': this.setRally(side, cmd.x, cmd.y, cmd.attack); break;
      case 'unrally': this.players[side].rally = null; break;
      case 'power': for (const u of own(cmd.ids)) u.power = cmd.mode; break;
      case 'stance': for (const u of own(cmd.ids)) u.stance = cmd.stance; break;
      case 'formation': this.setFormation(own(cmd.ids), cmd.f, side); break;
      case 'auto': for (const u of own(cmd.ids)) u.autoSpecial = cmd.on; break;
      case 'repair': for (const u of own(cmd.ids)) if (u.def.special === 'repair') this.castRepair(u); break;
      case 'buoy': for (const u of own(cmd.ids)) if (u.def.buoys) this.dropBuoy(u); break;
      case 'mine': for (const u of own(cmd.ids)) if (u.def.mines) this.layMine(u); break;
      case 'recover': for (const u of own(cmd.ids)) if (u.def.mines || u.def.turrets) this.recover(u); break;
      case 'turret': for (const u of own(cmd.ids)) if (u.def.turrets) this.deployTurret(u); break;
      case 'rearm': this.resupply(ids(cmd.ids)); break;
      case 'stop': for (const u of own(cmd.ids)) { if (u.def.role === 'station') continue; u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; } break;
      case 'haul': for (const u of own(cmd.ids)) if (u.def.cargo) { u.mineKind = cmd.kind; u.cargo = null; u.order = { t: 'mine' }; } break;
    }
  }

  // ------------------------------------------------------------ commands (player + bot)
  issue(ids: number[], order: Order, marker = true, by: Side = NEUTRAL) {
    const us = ids.map(i => this.get(i)).filter((u): u is Unit => !!u && u.ship && !u.disabled);
    if (!us.length) return;
    for (const u of us) { u.fOrder = null; u.fMates = []; u.fSpd = 0; }
    const f = this.formationOf(us);
    if (f !== 'none' && us.length > 1 && (order.t === 'move' || order.t === 'amove')) {
      this.formUp(us, f, order.t, order.x, order.y);
      if (marker) this.fx.markers.push({ x: order.x, y: order.y, t: this.time, kind: order.t === 'amove' ? 'attack' : 'move', side: by });
    } else if (order.t === 'move' || order.t === 'amove') {
      // spread into a loose formation around the point, big ships in the middle
      us.sort((a, b) => b.def.radius - a.def.radius);
      const cols = Math.ceil(Math.sqrt(us.length));
      const sp = 26;
      us.forEach((u, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const ox = (c - (cols - 1) / 2) * sp, oy = (r - (Math.ceil(us.length / cols) - 1) / 2) * sp;
        const cl = this.inside(Math.max(10, Math.min(WORLD.w - 10, order.x + ox)), Math.max(10, Math.min(WORLD.h - 10, order.y + oy)));
        u.order = { t: order.t, x: cl.x, y: cl.y } as Order;
        u.retreating = false;
      });
      if (marker) this.fx.markers.push({ x: order.x, y: order.y, t: this.time, kind: order.t === 'amove' ? 'attack' : 'move', side: by });
    } else if (order.t === 'colonize') {
      for (const u of us) if (u.def.colonist) u.order = order; else u.order = { t: 'move', x: this.planets[order.planet].x + (Math.random() - 0.5) * 60, y: this.planets[order.planet].y + this.planets[order.planet].r + 30 };
      if (marker) this.fx.markers.push({ x: this.planets[order.planet].x, y: this.planets[order.planet].y, t: this.time, kind: 'move', side: by });
    } else if (order.t === 'seize') {
      const post = this.get(order.id);
      for (const u of us) if (u.def.role === 'warship') { u.order = order; u.retreating = false; } else if (post) u.order = { t: 'move', x: post.x + (Math.random() - 0.5) * 80, y: post.y + 70 };
      if (post && marker) this.fx.markers.push({ x: post.x, y: post.y, t: this.time, kind: 'seize', side: by });
    } else if (order.t === 'transfer') {
      const t = this.get(order.id);
      const u = us.filter(x => x.id !== order.id).sort((a, b) => b.crew - a.crew)[0];   // the best-crewed ship goes
      if (u && t) { u.order = order; u.retreating = false; if (marker) this.fx.markers.push({ x: t.x, y: t.y, t: this.time, kind: 'transfer', side: by }); }
    } else {
      for (const u of us) { u.order = order; u.retreating = false; }
      if (order.t === 'attack' && f === 'circle' && us.length > 1) { const t = this.get(order.id); if (t) this.surround(us, t, order); }
      if (order.t === 'attack' && marker) { const t = this.get(order.id); if (t) this.fx.markers.push({ x: t.x, y: t.y, t: this.time, kind: 'attack', side: by }); }
    }
  }
  // ------------------------------------------------------------ formations
  /** The formation a group flies in: the one most of its ships are set to. */
  private formationOf(us: Unit[]): Formation {
    const n = new Map<Formation, number>();
    for (const u of us) n.set(u.formation, (n.get(u.formation) ?? 0) + 1);
    let best: Formation = 'none', bn = 0;
    for (const [f, c] of n) if (c > bn) { best = f; bn = c; }
    return best;
  }
  /** Slot offsets for n ships, facing +x (the way the group travels), best slots first: the tip, the centre. */
  static formationSlots(f: Formation, n: number, sp: number) {
    const pts: { x: number; y: number }[] = [];
    if (f === 'line') {
      for (let k = 0; k < n; k++) pts.push({ x: 0, y: (k - (n - 1) / 2) * sp });
      pts.sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
    } else if (f === 'triangle') {
      for (let r = 0; pts.length < n; r++) {
        const k = Math.min(r + 1, n - pts.length);   // a short last row sits centred behind the rest
        const row: { x: number; y: number }[] = [];
        for (let j = 0; j < k; j++) row.push({ x: -r * sp * 0.87, y: (j - (k - 1) / 2) * sp });
        row.sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
        pts.push(...row);
      }
      const mx = pts.reduce((a, p) => a + p.x, 0) / n;
      for (const p of pts) p.x -= mx;
    } else {
      const centre = f === 'circle' && n >= 5;
      if (centre) pts.push({ x: 0, y: 0 });
      const m = n - pts.length, R = Math.max(sp * 0.9, m * sp / (Math.PI * 2));
      for (let k = 0; k < m; k++) { const a = k / m * Math.PI * 2; pts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R }); }
    }
    return pts;
  }
  /** Send a group to (x, y) in formation, facing the way it travels. The heaviest ships take the best slots; the group keeps to its slowest ship. */
  private formUp(us: Unit[], f: Formation, t: 'move' | 'amove', x: number, y: number) {
    const cx = us.reduce((a, u) => a + u.x, 0) / us.length, cy = us.reduce((a, u) => a + u.y, 0) / us.length;
    const dir = Math.hypot(x - cx, y - cy) > 40 ? Math.atan2(y - cy, x - cx)
      : Math.atan2(us.reduce((a, u) => a + Math.sin(u.angle), 0), us.reduce((a, u) => a + Math.cos(u.angle), 0));
    const sp = Math.max(30, Math.max(...us.map(u => u.def.radius)) * 2 + 10);
    const slots = World.formationSlots(f, us.length, sp);
    const c = Math.cos(dir), s = Math.sin(dir);
    const world = slots.map(p => this.inside(Math.max(10, Math.min(WORLD.w - 10, x + p.x * c - p.y * s)), Math.max(10, Math.min(WORLD.h - 10, y + p.x * s + p.y * c))));
    // heaviest first; each takes the nearest free slot among the best few, so paths don't cross much
    const order = [...us].sort((a, b) => b.def.radius - a.def.radius || b.def.hull - a.def.hull);
    const free = world.map((_, i) => i);
    const fSpd = Math.min(...us.map(u => u.def.speed * POWER_MODES[u.power].spd));
    const mates: Unit[] = [];
    for (const u of order) {
      const look = mates.length ? free.slice(0, Math.max(1, Math.ceil(free.length / 3))) : [free[0]];   // the flagship takes the tip / centre
      const pick = look.reduce((b, i) => dist(u.x, u.y, world[i].x, world[i].y) < dist(u.x, u.y, world[b].x, world[b].y) ? i : b, look[0]);
      free.splice(free.indexOf(pick), 1);
      u.order = { t, x: world[pick].x, y: world[pick].y } as Order;
      u.retreating = false; u.fOrder = u.order; u.fSpd = fSpd; u.fMates = mates; mates.push(u);
    }
  }
  /** Circle on an attack: spread the group evenly round the target, each keeping roughly the side it comes from. */
  private surround(us: Unit[], t: Unit, order: Order) {
    const cA = Math.atan2(us.reduce((a, u) => a + (u.y - t.y), 0), us.reduce((a, u) => a + (u.x - t.x), 0));
    const rel = (u: Unit) => angDiff(cA, Math.atan2(u.y - t.y, u.x - t.x));
    const sorted = [...us].sort((a, b) => rel(a) - rel(b));
    const n = sorted.length;
    sorted.forEach((u, k) => { u.ringA = cA + (k - (n - 1) / 2) * Math.PI * 2 / n; u.fOrder = order; u.fMates = []; u.fSpd = 0; });
  }
  /** Picked on the bottom bar: set the ships' formation, and form up at once where they are going (or where they are). */
  setFormation(us: Unit[], f: Formation, by: Side = NEUTRAL) {
    const ships = us.filter(u => u.ship && !u.disabled);
    for (const u of ships) u.formation = f;
    if (ships.length < 2) return;
    const o = ships[0].order;
    if (o.t === 'attack' && ships.every(u => u.order.t === 'attack' && u.order.id === o.id)) { this.issue(ships.map(u => u.id), o, false, by); return; }
    if (f === 'none') return;
    const moving = ships.filter(u => u.order.t === 'move' || u.order.t === 'amove');
    const pts = moving.length ? moving.map(u => u.order as { x: number; y: number }) : ships;
    const x = pts.reduce((a, p) => a + p.x, 0) / pts.length, y = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    if (ships.every(u => u.order.t === 'idle' || u.order.t === 'move' || u.order.t === 'amove'))
      this.formUp(ships, f, ships.some(u => u.order.t === 'amove') ? 'amove' : 'move', x, y);
  }

  setRally(side: Side, x: number, y: number, attack: boolean) {
    this.players[side].rally = { x, y, attack };
  }

  /** Research a species can see: every upgrade, plus the unlocks that exist for it. */
  researchFor(side: Side) { const s = this.players[side].species; return RESEARCH.filter(r => (!r.unlocks || r.unlocks[s]) && (!this.researchLimit || this.researchLimit.includes(r.key))); }
  unlockFor(side: Side, key: string) { const s = this.players[side].species; return RESEARCH.find(r => r.unlocks?.[s] === key); }
  unlockOf(side: Side, research: string) { const p = this.players[side]; return this.researchFor(side).find(r => r.key === research)?.unlocks?.[p.species]; }
  buildable(side: Side) { return this.buildLimit && this.isHuman(side) ? this.buildLimit : this.players[side].sp.buildable; }
  unlocked(side: Side, key: string) {
    if (this.players[side].sp.starter.includes(key)) return true;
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
    if (why) { this.tell(side, why + ' to build ' + DEFS[key].name + '.', 'note'); return false; }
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
    const miss = missing(r, p.research);
    if (miss) { this.tell(side, `${r.name} needs ${RESEARCH.find(x => x.key === miss)!.name} first.`, 'note'); return false; }
    if (p.alloy < r.alloy || p.lumen < r.lumen) { this.tell(side, `Need ${r.alloy ? r.alloy + ' Alloy and ' : ''}${r.lumen} ${RES.name} for ${r.name}.`, 'note'); return false; }
    p.alloy -= r.alloy; p.lumen -= r.lumen;
    p.rq = { key, prog: 0 };
    return true;
  }

  // ------------------------------------------------------------ superweapons (one per species, fired from the starbase)
  superReady(side: Side) { const p = this.players[side]; return !!p.sp.superweapon && !this.noSuper && p.superCd <= 0 && !!this.starbase(side); }
  /** Temporal Snare (UESC) and Rail Barrage (Mars) need a point; War Cry (Kharr) doesn't. */
  superNeedsTarget(side: Side) { const k = this.players[side].sp.superweapon; return k !== 'warcry' && k !== 'reprise'; }
  arrivals: { x: number; y: number; at: number; side: Side }[] = [];
  /** Hired raiders (Call the Bands): they jump in together, and leave together when their time is up. */
  private bandsThink() {
    this.arrivals = this.arrivals.filter(a => {
      if (this.time < a.at) return true;
      SPECIALS.bands.ships.forEach((k, i, all) => {
        const t = i / all.length * Math.PI * 2, u = this.spawn(k, a.side, a.x + Math.cos(t) * 34, a.y + Math.sin(t) * 34, t);
        u.leaves = this.time + SPECIALS.bands.stay; u.hired = a.side; u.stance = 'aggressive';
        this.fx.markers.push({ x: u.x, y: u.y, t: this.time, kind: 'transfer', side: NEUTRAL });
      });
      this.sfx('bandsin', a.x, a.y, a.side); return false;
    });
    for (const u of this.units) if (!u.dead && u.leaves > 0) {
      if (u.side !== u.hired) { u.leaves = -1; continue; }   // somebody boarded her: she stays
      if (this.time > u.leaves && !u.disabled) { u.dead = true; this.fx.floaters.push({ x: u.x, y: u.y - 14, t: this.time, text: 'GONE', color: '#ff9a9a' }); }
    }
  }
  castSuper(side: Side, x = 0, y = 0) {
    const p = this.players[side];
    if (!this.superReady(side)) return false;
    switch (p.sp.superweapon) {
      case 'snare': {
        p.superCd = SPECIALS.snare.cd;
        let n = 0;
        for (const u of this.units) {
          if (u.dead || !this.hostile(side, u.side) || u.def.role === 'station') continue;
          if (dist(u.x, u.y, x, y) <= SPECIALS.snare.radius) { u.frozenUntil = this.time + SPECIALS.snare.dur; n++; }
        }
        this.fx.markers.push({ x, y, t: this.time, kind: 'snare', side: NEUTRAL });
        this.sfx('snare', x, y, side);
        this.tell(side, `Temporal Snare fired: ${n} enemy ship${n === 1 ? '' : 's'} frozen.`, 'good');
        for (const V of this.humans) if (V !== side && this.hostile(V, side) && this.units.some(u => u.side === V && dist(u.x, u.y, x, y) <= SPECIALS.snare.radius)) this.tell(V, 'Our ships are caught in a UESC Temporal Snare!', 'bad', { x, y });
        return true;
      }
      case 'warcry': {
        p.superCd = SPECIALS.warcry.cd; p.warcryUntil = this.time + SPECIALS.warcry.dur;
        const sb = this.starbase(side)!;
        this.sfx('warcry', sb.x, sb.y, side);
        for (const V of this.humans) this.tell(V, V === side ? 'War Cry! Every Kharr weapon burns hotter.' : this.allied(V, side) ? 'Our Kharr allies sound a war cry.' : 'The Kharr sound a war cry: their weapons burn hotter.', V === side ? 'good' : 'alert');
        return true;
      }
      case 'bands': {
        if (!this.isLive(x, y, side) && this.isHuman(side)) { this.tell(side, 'The bands will only jump to somewhere we can see.', 'note'); return false; }
        const B = SPECIALS.bands; p.superCd = B.cd;
        this.arrivals.push({ x, y, at: this.time + B.delay, side });
        this.sfx('bands', x, y, side);
        this.tell(side, 'The bands have heard you. Raiders inbound.', 'good');
        for (const V of this.humans) if (V !== side && this.isLive(x, y, V)) this.tell(V, 'Black Fang raiders are jumping in!', 'alert', { x, y });
        return true;
      }
      case 'reprise': {
        const R = SPECIALS.reprise; let room = R.cmd, n = 0;
        const list = (p.fallen ?? []).filter(f => this.time - f.t < R.back).sort((a, b) => DEFS[b.key].cmd - DEFS[a.key].cmd);
        for (const f of list) {
          const c = DEFS[f.key].cmd; if (c > room || this.cmdUsed(side) + c > this.cmdCap(side)) continue;
          room -= c; n++;
          const u = this.spawn(f.key, side, f.x, f.y, f.a); u.name = f.name; u.hull = u.def.hull * R.hull; u.shield = 0; u.stance = 'aggressive';
          this.fx.floaters.push({ x: f.x, y: f.y - 18, t: this.time, text: 'AGAIN', color: '#d8b8ff' }); this.fx.markers.push({ x: f.x, y: f.y, t: this.time, kind: 'snare', side: NEUTRAL });
          this.sfx('reprise', f.x, f.y, side);
        }
        if (!n) { this.tell(side, 'No voice is missing. Reprise brings back ships lost in the last 40 seconds.', 'note'); return false; }
        p.fallen = []; p.superCd = R.cd;
        for (const V of this.humans) this.tell(V, V === side ? `Reprise: ${n} ship${n > 1 ? 's' : ''} sing again.` : 'The Solancy dead are flying again!', V === side ? 'good' : 'alert');
        return true;
      }
      case 'barrage': {
        p.superCd = SPECIALS.barrage.cd;
        this.strikes.push({ x, y, at: this.time + SPECIALS.barrage.delay, side, r: SPECIALS.barrage.radius });
        this.sfx('barrage', x, y, side);
        this.tell(side, 'Rail Barrage incoming. Clear our own ships from the target area.', 'good');
        for (const V of this.humans) if (V !== side && this.isLive(x, y, V)) this.tell(V, 'Incoming Martian rail barrage!', 'alert', { x, y });
        return true;
      }
    }
    return false;
  }
  castStasis(u: Unit, target: Unit) {
    if (u.def.special !== 'stasis' || u.specialCd > 0 || this.isFrozen(u) || u.disabled) return false;
    if (dist(u.x, u.y, target.x, target.y) > SPECIALS.stasis.range + target.def.radius) return false;
    u.specialCd = SPECIALS.stasis.cd;
    target.frozenUntil = this.time + SPECIALS.stasis.dur;
    this.fx.beams.push({ x1: u.x, y1: u.y, x2: target.x, y2: target.y, side: u.side, t: this.time, stasis: true });
    this.sfx('stasis', u.x, u.y, u.side);
    this.fx.floaters.push({ x: target.x, y: target.y - 14, t: this.time, text: 'STASIS', color: '#9db6ff' });
    return true;
  }
  castRepair(u: Unit) {
    if (u.def.special !== 'repair' || u.specialCd > 0 || u.disabled || u.hull >= u.def.hull * 0.98) return false;
    u.specialCd = SPECIALS.repair.cd;
    u.repairUntil = this.time + SPECIALS.repair.dur;
    this.sfx('repair', u.x, u.y, u.side);
    this.fx.floaters.push({ x: u.x, y: u.y - u.def.radius - 8, t: this.time, text: 'REPAIRS', color: '#ffcf8a' });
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
    solancy(this, dt);
    this.bandsThink();
    this.keepOut();
    this.separate(dt);
    if (this.bounds) this.keepInside();
    this.moveProjectiles(dt);
    this.moveShocks(dt);
    this.resolveStrikes();
    this.updateCondition(dt);
    this.captures(dt);
    this.cleanup();
  }

  private updateCondition(dt: number) {
    for (const vw of this.views.values()) this.conditionFor(vw, dt);
  }
  private conditionFor(vw: View, dt: number) {
    const V = vw.side;
    vw.condTimer -= dt;
    if (vw.condTimer > 0) return;
    vw.condTimer = 0.5;
    const enemies = this.units.filter(u => this.hostile(V, u.side) && u.def.role === 'warship' && !u.dead && !u.disabled && this.visibleTo(V, u));
    const assets: { x: number; y: number; n: string }[] = [];
    const base = this.starbase(V); if (base) assets.push({ x: base.x, y: base.y, n: this.players[V].sp.station });
    for (const p of this.planets) if (p.owner === V) assets.push({ x: p.x, y: p.y, n: p.name });
    for (const u of this.units) if (u.def.key === 'n_post' && u.side === V) assets.push({ x: u.x, y: u.y, n: u.name });
    const strength = enemies.reduce((a, u) => a + u.def.cmd, 0);
    let near: string | null = null;
    for (const e of enemies) { const a = assets.find(a => dist(a.x, a.y, e.x, e.y) < 380); if (a) { near = a.n; break; } }
    if (strength >= 6 || near) {
      vw.yellowUntil = this.time + 12;
      const cx = enemies.reduce((a, u) => a + u.x, 0) / enemies.length, cy = enemies.reduce((a, u) => a + u.y, 0) / enemies.length;
      vw.yellowPos = { x: cx, y: cy };
      const who = this.adj(enemies[0].side);
      vw.yellowText = near ? `${enemies.length} ${who} warship${enemies.length === 1 ? '' : 's'} closing on ${near}` : `a ${who} fleet of ${enemies.length} warships is on the move ${this.placeName(cx, cy)}`;
    }
    const c: Condition = this.time - vw.engagedAt < 8 ? 'red' : this.time < vw.yellowUntil ? 'yellow' : 'green';
    if (c === vw.condition) return;
    const was = vw.condition;
    vw.condition = c;
    if (c === 'red') this.tell(V, `Battle stations! We are engaging the enemy ${vw.engagedPos ? this.placeName(vw.engagedPos.x, vw.engagedPos.y) : ''}.`, 'alert', vw.engagedPos ?? undefined);
    else if (c === 'yellow') this.tell(V, was === 'red' ? 'Engagement over. Holding on guard.' : `On guard: ${vw.yellowText}.`, was === 'red' ? 'info' : 'alert', vw.yellowPos ?? undefined);
    else this.tell(V, 'All clear. Sensors show no immediate threat.', 'good');
    this.onCondition?.(c, V);
  }

  /** Campaign missions: the ships whose fights sound red alert (hero and key ships). Null = any ship (skirmish). */
  alertKeys: Set<number> | null = null;
  /** Temporary sight lines, e.g. a campaign cutscene showing the player where enemies are. */
  peeks: { x: number; y: number; r: number; side: Side }[] = [];
  /** Campaign difficulty: how hard enemy fire hits the player's ships (Cadet 0.7, Captain 1, Admiral 1.3). */
  hurtMult = 1;
  /** Campaign: no superweapon in this mission (the Fleet Academy's simulator). */
  noSuper = false;
  /** Campaign (4.04): sides whose ships carry friendly recognition codes, so mines neither drift to them nor go off. */
  mineIgnore = new Set<Side>();
  /** Ships a crew may relay across to although they aren't ours (the Academy's training ships). */
  beamTo = new Set<number>();
  /** Sensor upgrade levels researched (0 to 4), and the range they give. */
  sensorLevel(side: Side) { const r = this.players[side]?.research; let n = 0; if (r) for (let i = 1; i <= 4; i++) if (r.has(`scan${i}`)) n = i; return n; }
  sensorMult(side: Side) { return (1 + SENSOR_STEP * this.sensorLevel(side)) * (this.isHuman(side) ? this.sensorScale : 1); }
  /** Settings: map vision for the players on this screen; campaign difficulty scales their sensor range. */
  vision: 'full' | 'fog' | 'open' = 'full';
  sensorScale = 1;
  setVision(v: 'full' | 'fog' | 'open') {
    this.vision = v;
    if (v === 'open') for (const vw of this.views.values()) { vw.explored.fill(1); vw.exploredVersion++; }
  }
  /** Sensor upgrade IV: everything this player has charted stays live. */
  fullSensors(side: Side) { return this.sensorLevel(side) >= 4 || (this.vision !== 'full' && this.isHuman(side)); }
  computeVis(quiet = false) {
    const teams = new Map<number, { x: number; y: number; r: number }[]>();
    for (const u of this.units) {
      if (u.dead || u.side === NEUTRAL) continue;
      const t = this.team(u.side);
      if (!teams.has(t)) teams.set(t, []);
      teams.get(t)!.push({ x: u.x, y: u.y, r: u.disabled ? Math.min(60, u.def.sensor) : u.def.sensor * this.sensorMult(u.side) });
    }
    for (const p of this.planets) if (p.owner !== NEUTRAL) { const t = this.team(p.owner); if (!teams.has(t)) teams.set(t, []); teams.get(t)!.push({ x: p.x, y: p.y, r: 170 }); }
    for (const k of this.peeks) { const t = this.team(k.side); if (!teams.has(t)) teams.set(t, []); teams.get(t)!.push({ x: k.x, y: k.y, r: k.r }); }
    const sets = new Map<number, Set<number>>();
    for (const [t, eyes] of teams) {
      const set = new Set<number>();
      for (const u of this.units) {
        if (u.dead || this.team(u.side) === t) continue;
        const mine = u.def.role === 'mine';
        for (const e of eyes) if (dist(u.x, u.y, e.x, e.y) <= (mine ? Math.min(e.r, 60) : e.r)) { set.add(u.id); break; }
      }
      sets.set(t, set);
    }
    this.players.forEach((p, side) => { this.visCache[side] = sets.get(p.team) ?? new Set(); });
    // Sensor upgrade IV: enemies anywhere in charted space are seen
    for (const vw of this.views.values()) {
      if (!this.fullSensors(vw.side)) continue;
      const set = new Set(this.visCache[vw.side]);
      for (const u of this.units) if (!u.dead && this.team(u.side) !== this.players[vw.side].team && u.def.role !== 'mine' && this.isExplored(u.x, u.y, vw.side)) set.add(u.id);
      this.visCache[vw.side] = set;
    }
    for (const vw of this.views.values()) {
      const V = vw.side;
      vw.liveCircles = teams.get(this.players[V].team) ?? [];
      for (const e of vw.liveCircles) this.explore(e.x, e.y, e.r, V);
      for (const u of this.units) if (!u.dead && u.def.role === 'station' && this.isLive(u.x, u.y, V)) vw.knownSide.set(u.id, u.side);
      for (const id of this.visCache[V]) {
        const u = this.byId.get(id);
        if (!u || u.dead || !this.hostile(V, u.side)) continue;
        if (quiet) continue;
        if (!vw.seenSides.has(u.side) && u.def.role !== 'station') {
          vw.seenSides.add(u.side);
          this.tell(V, `Contact: ${this.adj(u.side)} ${u.def.name} sighted ${this.placeName(u.x, u.y)}.`, 'alert', u);
        }
        if (u.def.cmd >= 4 && !vw.seenKinds.has(u.def.key)) {
          vw.seenKinds.add(u.def.key);
          this.tell(V, `Sensors: a ${this.adj(u.side)} ${u.def.name} is in the system!`, 'alert', u);
        }
      }
    }
  }

  private economy(dt: number) {
    const cx = WORLD.w / 2, cy = WORLD.h / 2;
    for (const p of this.players) {
      if (p.defeated) continue;
      const side = p.side;
      const sb = this.starbase(side);
      const m = p.incomeMult;
      if (!this.setup.mission) this.emergencyCheck(p, sb, dt);   // campaign missions script their own fleets
      if (sb) { p.alloy += ECON.baseIncome.alloy * dt * m * (p.emergency ? EMERGENCY.alloyMult : 1); p.lumen += ECON.baseIncome.lumen * dt * m; p.crew += ECON.baseIncome.crew * dt * m; }
      for (const pl of this.planets) if (pl.owner === side) { p.alloy += ECON.colonyIncome.alloy * dt * m; p.lumen += ECON.colonyIncome.lumen * dt * m; p.crew += ECON.colonyIncome.crew * dt * m; }
      for (const u of this.units) if (!u.dead && u.side === side && u.def.key === 'n_post') { p.alloy += ECON.postIncome.alloy * dt * m; p.lumen += ECON.postIncome.lumen * dt * m; }
      if (p.superCd > 0) p.superCd -= dt;
      // build queue (pay as you go, like Command & Conquer). The first item that can afford its next slice
      // progresses, so a ship waiting on Helite doesn't block cheaper ships behind it.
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
            // launch clear of the station, on the side that faces the middle of the map
            const face = Math.atan2(cy - sb.y, cx - sb.x);
            const a = face + (Math.random() - 0.5) * 1.4;
            const u = this.spawn(q.key, side, sb.x + Math.cos(a) * (sb.def.radius + 24), sb.y + Math.sin(a) * (sb.def.radius + 24), face);
            p.stats.built++;
            if (u.def.cargo) { u.order = { t: 'mine' }; u.mineKind = p.lumen < p.alloy / 4 ? 'lumen' : 'alloy'; }
            else if (p.rally) {
              const rp = p.rally, jx = (Math.random() - 0.5) * 30, jy = (Math.random() - 0.5) * 30;
              u.order = rp.attack ? { t: 'amove', x: rp.x + jx, y: rp.y + jy } : { t: 'move', x: rp.x + jx, y: rp.y + jy };
            }
            if (this.isHuman(side)) { this.tell(side, `${u.def.name} ${u.name} ready.`, 'good'); this.sfx('ready', -1, -1, side); }
          }
        }
      }
      if (p.rq) {
        const r = RESEARCH.find(r => r.key === p.rq!.key)!;
        p.rq.prog += dt / r.time;
        if (p.rq.prog >= 1) {
          p.research.add(r.key);
          if (r.key === 'shields') for (const u of this.units) if (u.side === side && !u.dead) u.shield = Math.min(u.shield * 1.25, this.maxShield(u));
          const un = r.unlocks?.[p.species];
          this.tell(side, un ? `Research complete: ${r.name}. ${DEFS[un].name}s can now be built.` : `Research complete: ${r.name}. ${r.blurb}`, 'good');
          this.onResearch?.(side, r.key);
          if (this.isHuman(side)) this.sfx('research', -1, -1, side);
          p.rq = null;
        }
      }
    }
  }

  /** With (almost) no warships left you're not out: base Alloy income rises and the yard rushes out a free light ship now and then. */
  private emergencyCheck(p: Player, sb: Unit | undefined, dt: number) {
    if (!sb) { p.emergency = false; return; }
    let cmd = 0;
    for (const u of this.units) if (!u.dead && u.side === p.side && u.def.role === 'warship' && !u.disabled) cmd += u.def.cmd;
    const want = cmd < EMERGENCY.belowCmd && this.time > 60;
    if (want && !p.emergency) {
      p.emergency = true; p.guardTimer = EMERGENCY.firstGuard;
      this.tell(p.side, `Emergency footing! With the fleet nearly gone, ${p.sp.station} doubles Alloy output and rushes out free ${DEFS[p.sp.keys.light].short}s. Keep freighters close to the starbase.`, 'alert', sb);
    } else if (!want && p.emergency) {
      p.emergency = false;
      this.tell(p.side, 'The fleet is rebuilt. Emergency footing stood down.', 'good');
    }
    if (!p.emergency) return;
    p.guardTimer -= dt;
    if (p.guardTimer > 0) return;
    p.guardTimer = EMERGENCY.guardEvery;
    const cx = WORLD.w / 2, cy = WORLD.h / 2, face = Math.atan2(cy - sb.y, cx - sb.x), a = face + (Math.random() - 0.5) * 1.2;
    const g = this.spawn(p.sp.keys.light, p.side, sb.x + Math.cos(a) * (sb.def.radius + 24), sb.y + Math.sin(a) * (sb.def.radius + 24), face);
    g.anchorX = sb.x + Math.cos(face) * 70; g.anchorY = sb.y + Math.sin(face) * 70;
    g.order = { t: 'move', x: g.anchorX, y: g.anchorY };
    if (this.isHuman(p.side)) { this.tell(p.side, `Emergency yard: ${g.def.name} ${g.name} rushed out at no cost.`, 'good', g); this.sfx('ready', -1, -1, p.side); }
  }

  private weaponMult(u: Unit) {
    let m = POWER_MODES[u.power].wpn;
    if (u.side === NEUTRAL) return m;
    const p = this.players[u.side];
    if (p.research.has('weapons')) m *= 1.2;
    if (u.def.special === 'bloodoath') m *= 1 + 0.6 * (1 - u.hull / u.def.hull);
    if (u.def.species === 'kharr' && u.ship) m *= FLEET_TRAIT.kharrDamage;
    if (p.warcryUntil > this.time) m *= SPECIALS.warcry.mult;
    return m;
  }
  private rateMult(u: Unit) { return 0.35 + 0.65 * Math.max(0, Math.min(1, u.crew / u.def.crew)); }
  maxRange(u: Unit) { return u.def.weapons.reduce((a, w) => Math.max(a, w.range), 0); }

  private findTarget(u: Unit, range: number) {
    let best: Unit | undefined, bd = Infinity;
    for (const e of this.units) {
      if (e.dead || e.noTarget || !this.hostile(u.side, e.side) || !this.visibleTo(u.side, e)) continue;
      let d = dist(u.x, u.y, e.x, e.y) - e.def.radius;
      if (d > range) continue;
      // prefer threats: armed ships first, stations last, fighters only for light ships and fighters
      if (e.def.role === 'fighter' && u.def.role !== 'fighter' && u.def.cmd > 1) d += 60;
      if (e.def.role === 'station') d += 80;
      if (e.def.role === 'buoy') d += 50;
      if (e.def.role === 'mine') { if (d > 50) continue; d += 30; }
      if (e.disabled) d += 120;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** P7-1: a keep-out ring round every station. Ships stop at its edge instead of flying into the station and piling up there. */
  private ringOf(st: Unit, u: Unit) { return st.def.radius + u.def.radius + 8; }
  private keepOut() {
    const sts = this.units.filter(s => !s.dead && s.def.role === 'station');
    if (!sts.length) return;
    for (const u of this.units) {
      if (u.dead || u.def.speed === 0 || u.def.role === 'station' || u.def.role === 'fighter' || u.def.role === 'buoy' || u.def.role === 'mine' || u.def.role === 'turret') continue;
      for (const st of sts) {
        const r = this.ringOf(st, u), dx = u.x - st.x, dy = u.y - st.y, d = Math.hypot(dx, dy);
        if (d >= r) continue;
        const a = d > 0.5 ? Math.atan2(dy, dx) : (u.id * 2.39996) % (Math.PI * 2);   // a ship right on top spreads out by its id
        u.x = st.x + Math.cos(a) * r; u.y = st.y + Math.sin(a) * r;
      }
    }
  }
  /** A move ordered into a station's keep-out ring ends at the ring's edge. */
  private ringStop(u: Unit, tx: number, ty: number, stop: number) {
    for (const st of this.units) {
      if (st.dead || st.def.role !== 'station') continue;
      const r = this.ringOf(st, u), dt = dist(tx, ty, st.x, st.y);
      if (dt < r) return Math.max(stop, r - dt + 4);
    }
    return stop;
  }
  private steer(u: Unit, tx: number, ty: number, dt: number, stop: number) {
    if (u.def.role !== 'station' && u.def.role !== 'fighter') stop = this.ringStop(u, tx, ty, stop);
    const d = dist(u.x, u.y, tx, ty);
    if (d <= stop) { u.moving = false; return true; }
    const want = Math.atan2(ty - u.y, tx - u.x);
    const diff = angDiff(u.angle, want);
    const turn = u.def.turn * dt;
    u.angle += Math.max(-turn, Math.min(turn, diff));
    let spd = u.def.speed * POWER_MODES[u.power].spd * (caged(this, u.id) ? SOL.split.slow : 1);
    if (u.fSpd > 0 && u.fOrder === u.order) {
      // in formation: ships ahead of the group ease to the slowest ship's speed, so the shape holds
      const left = (m: Unit) => m.order === m.fOrder && !m.dead && (m.order.t === 'move' || m.order.t === 'amove') ? dist(m.x, m.y, m.order.x, m.order.y) : 0;
      const most = u.fMates.reduce((a, m) => Math.max(a, left(m)), 0);
      if (d < most - 15) spd = Math.min(spd, u.fSpd);
    }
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
    if (u.def.role === 'mine') { this.mineThink2(u, dt); return; }
    if (u.def.role === 'turret') {
      for (let i = 0; i < u.wcd.length; i++) if (u.wcd[i] > 0) u.wcd[i] -= dt;
      if (this.time - u.lastHit > 4 && u.shield < u.def.shield) u.shield = Math.min(u.def.shield, u.shield + u.def.shield * 0.05 * dt);
      if (this.isFrozen(u)) return;
      const t = this.findTarget(u, this.maxRange(u)); u.target = t ? t.id : -1; this.fireAt(u, t); return;
    }
    if (u.specialCd > 0) u.specialCd -= dt;
    if (u.transferCd > 0) u.transferCd -= dt;
    if (u.buoyCd > 0) u.buoyCd -= dt;
    const derelict = u.disabled;
    if (u.def.role !== 'station' && u.side !== NEUTRAL && u.def.role !== 'fighter' && !derelict) this.supply(u, dt);
    for (let i = 0; i < u.wcd.length; i++) if (u.wcd[i] > 0) u.wcd[i] -= dt;
    const frozen = this.isFrozen(u);
    // shields & repairs
    const ion = this.inIon(u.x, u.y);
    const ms = this.maxShield(u);
    if (ion) u.shield = Math.max(0, u.shield - ms * 0.5 * dt);
    else if (u.def.role === 'station') {
      // stations recover slowly, and only once the shooting stops, so a determined siege works
      if (!frozen && this.time - u.lastHit > STATION.shieldDelay && u.shield < ms) u.shield = Math.min(ms, u.shield + ms * STATION.shieldRegen * dt);
    } else if (!frozen && !derelict && this.time - u.lastHit > 3 && u.shield < ms) u.shield = Math.min(ms, u.shield + ms * 0.06 * POWER_MODES[u.power].shd * dt);
    if (u.repairUntil > this.time) u.hull = Math.min(u.def.hull, u.hull + u.def.hull * SPECIALS.repair.amount / SPECIALS.repair.dur * dt);
    if (u.def.role !== 'station' && u.side !== NEUTRAL) {
      for (const s of this.units) {
        if (s.dead || s.side !== u.side || s.def.role !== 'station') continue;
        if (dist(u.x, u.y, s.x, s.y) < 150) {
          u.hull = Math.min(u.def.hull, u.hull + u.def.hull * 0.02 * dt);
          u.crew = Math.min(u.def.crew, u.crew + u.def.crew * 0.04 * dt);
          break;
        }
      }
    }
    if (u.def.heal && !frozen && !derelict) {
      for (const a of this.units) {
        if (a.dead || a.side !== u.side || a === u || a.def.role === 'station') continue;
        if (dist(u.x, u.y, a.x, a.y) < 95) {
          if (a.crew < a.def.crew) a.crew = Math.min(a.def.crew, a.crew + 7 * dt);
          if (a.hull < a.def.hull) a.hull = Math.min(a.def.hull, a.hull + 3.5 * dt);
        }
      }
    }
    if (u.def.role === 'station') { this.stationThink(u, dt, frozen); return; }
    if (derelict) { this.derelictThink(u, dt); return; }
    if (u.wasDerelict) {
      u.wasDerelict = false; u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y;
      this.tell(u.side, `${u.name} has a crew again and is back under our command.`, 'good', u);
    }
    if (frozen) { u.moving = false; return; }
    if (u.def.role === 'fighter') { this.fighterThink(u, dt); return; }
    if (u.def.fighters) this.launchFighters(u, dt);
    if (u.def.cargo && u.order.t === 'mine') { this.mineThink(u, dt); this.fireAt(u, this.findTarget(u, this.maxRange(u))); return; }

    const o = u.order;
    let target: Unit | undefined;
    const mr = this.maxRange(u);
    if (o.t === 'attack') {
      target = this.get(o.id);
      if (!target || !this.visibleTo(u.side, target) || !this.hostile(u.side, target.side)) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; target = undefined; }
    }
    if (!target && mr > 0) {
      const look = o.t === 'move' || o.t === 'transfer' ? mr : o.t === 'idle' ? mr + STANCES[u.stance].look : mr + 70;
      target = this.findTarget(u, look);
    }
    // Hold fire: never shoot, even when fired on, unless the captain names a target
    const holdFire = u.stance === 'holdfire' && o.t !== 'attack';
    if (holdFire) target = undefined;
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
      case 'seize': {
        const post = this.get(u.order.id);
        if (!post || post.def.key !== 'n_post' || this.allied(u.side, post.side)) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; break; }
        const hostilePost = this.hostile(u.side, post.side);
        if (hostilePost && post.shield >= post.def.shield * 0.25) { target = post; u.target = post.id; this.engage(u, post, dt); }
        else {
          if (hostilePost) { target = this.findTarget(u, mr); u.target = target ? target.id : -1; }
          // hold position beside the station while the boarding teams work
          const a = Math.atan2(u.y - post.y, u.x - post.x);
          if (!this.steer(u, post.x + Math.cos(a) * 60, post.y + Math.sin(a) * 60, dt, 14) && target) this.face(u, target.x, target.y, dt);
        }
        break;
      }
      case 'transfer': {
        this.transferThink(u, dt);
        break;
      }
      case 'colonize': {
        const pl = this.planets[u.order.planet];
        if (pl.owner !== NEUTRAL) { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; this.tell(u.side, `${pl.name} is already settled.`, 'note'); break; }
        if (this.steer(u, pl.x, pl.y + pl.r + 10, dt, 10) || dist(u.x, u.y, pl.x, pl.y) < pl.r + 22) {
          u.colonizeTimer += dt;
          if (u.colonizeTimer > 4) {
            pl.owner = u.side; u.dead = true;
            this.sfx('capture', pl.x, pl.y, u.side);
            for (const V of this.humans) this.tell(V, u.side === V ? `${pl.name} colonised! +Alloy, +${RES.name} and +Crew every cycle.` : `${this.adj(u.side)} settlers have claimed ${pl.name}.`, u.side === V ? 'good' : this.allied(V, u.side) ? 'info' : 'alert', pl);
          }
        }
        break;
      }
    }
    if (target && this.hostile(u.side, target.side)) this.fireAt(u, target);
    if (!holdFire) this.autoSpecials(u, target);
  }

  /** A ship with no crew drifts on its last heading and can do nothing until crew is relayed aboard. */
  private derelictThink(u: Unit, dt: number) {
    if (!u.wasDerelict) {
      u.wasDerelict = true; u.order = { t: 'idle' }; u.target = -1; u.cargo = null;
      this.fx.floaters.push({ x: u.x, y: u.y - u.def.radius - 8, t: this.time, text: 'DERELICT', color: '#c0c0c0' });
      this.tell(u.side, `${u.name} has lost all crew and is adrift ${this.placeName(u.x, u.y)}. Relay crew across from another ship to save it.`, 'bad', u);
      for (const V of this.humans) if (this.hostile(V, u.side) && this.visibleTo(V, u)) this.tell(V, `The ${this.adj(u.side)} ${u.def.name} ${u.name} is a drifting derelict. Relay a crew aboard to capture it.`, 'good', u);
    }
    u.moving = false; u.target = -1;
    const sp = 5;
    u.angle += 0.05 * dt * (u.id % 2 ? 1 : -1);
    u.x = Math.max(4, Math.min(WORLD.w - 4, u.x + Math.cos(u.angle) * sp * dt));
    u.y = Math.max(4, Math.min(WORLD.h - 4, u.y + Math.sin(u.angle) * sp * dt));
  }

  /** Relay crew to a friendly ship, rescue one of our derelicts, or board an enemy derelict once its shields are down. */
  private transferThink(u: Unit, dt: number) {
    const o = u.order as { t: 'transfer'; id: number };
    const t = this.get(o.id);
    const done = () => { u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; };
    if (!t || !t.ship || t === u) { done(); return; }
    const own = this.allied(u.side, t.side) || this.beamTo.has(t.id);
    if (!own && !t.disabled) { this.tell(u.side, `${t.name} still has a crew. Only derelicts can be boarded this way.`, 'note'); done(); return; }
    if (own && t.crew >= t.def.crew - 1) { done(); return; }
    const S = SPECIALS.transfer;
    if (dist(u.x, u.y, t.x, t.y) > S.range * 0.85) { this.steer(u, t.x, t.y, dt, S.range * 0.7); return; }
    u.moving = false; this.face(u, t.x, t.y, dt);
    if (u.transferCd > 0) return;
    if (!own && t.shield > this.maxShield(t) * 0.1) {
      this.tell(u.side, `${t.name}'s shields are still up. Knock them down before relaying a crew across.`, 'note');
      done(); return;
    }
    const amt = Math.min(S.crew, Math.floor(u.crew - S.keep), own ? Math.ceil(t.def.crew - t.crew) : S.crew);
    if (amt <= 0) { this.tell(u.side, `${u.name} can't spare any more crew.`, 'note'); done(); return; }
    u.crew -= amt; u.transferCd = S.cd;
    this.fx.transfers.push({ from: u.id, to: t.id, t: this.time, side: u.side });
    this.sfx(own ? 'transfer' : 'board', t.x, t.y, u.side);   // the relay, whether crew go to a friend or board a derelict
    if (own) {
      const was = t.disabled;
      t.crew = Math.min(t.def.crew, t.crew + amt);
      this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 8, t: this.time, text: `+${amt} CREW`, color: '#9dffb0' });
      if (was) this.tell(u.side, `${u.name} relayed ${amt} crew aboard ${t.name}. She's back under power.`, 'good', t);
    } else {
      const from = t.side;
      t.side = u.side; t.crew = amt; t.order = { t: 'idle' }; t.anchorX = t.x; t.anchorY = t.y; t.wasDerelict = false; t.stance = 'defensive';
      for (const f of this.units) if (f.parent === t.id && f.def.role === 'fighter') f.parent = -1;
      this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 8, t: this.time, text: 'CAPTURED', color: '#ffe066' });
      this.tell(u.side, `Boarding party aboard! We have captured the ${this.adj(from)} ${t.def.name} ${t.name}.`, 'good', t);
      this.tell(from, `The ${this.adj(u.side)} have boarded and captured our derelict ${t.name}.`, 'bad', t);
    }
    done();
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
    if (this.isHuman(u.side) && !u.warnedDry && u.def.role === 'warship' && this.isDry(u)) {
      u.warnedDry = true;
      this.tell(u.side, `${u.name} is out of ${u.def.torps ? 'torpedoes and ' : ''}weapon energy. Send it to ${this.players[u.side].sp.station}, a held trading post or a carrier to rearm.`, 'alert');
    }
  }

  private mineThink2(m: Unit, dt: number) {
    if (this.time < m.armAt) return;
    // AP-10: magnetic. An armed mine drifts towards the nearest enemy ship close by.
    let pull: Unit | null = null, pd = SPECIALS.mine.pull;
    for (const e of this.units) {
      if (e.dead || !e.ship || !this.hostile(m.side, e.side) || this.mineIgnore.has(e.side)) continue;
      const d = dist(m.x, m.y, e.x, e.y); if (d < pd) { pd = d; pull = e; }
    }
    if (pull && pd > 1) { const s = Math.min(pd, SPECIALS.mine.drift * dt); m.x += (pull.x - m.x) / pd * s; m.y += (pull.y - m.y) / pd * s; }
    let hit = false;
    for (const e of this.units) {
      if (e.dead || !this.hostile(m.side, e.side) || this.mineIgnore.has(e.side) || e.def.role === 'station' || e.def.role === 'mine' || e.def.role === 'buoy' || e.def.role === 'turret') continue;
      if (dist(m.x, m.y, e.x, e.y) < SPECIALS.mine.trigger + e.def.radius * 0.5) { hit = true; break; }
    }
    if (!hit) return;
    const S = SPECIALS.mine;
    for (const e of this.units) {
      if (e.dead || !this.hostile(m.side, e.side) || e.def.role === 'mine') continue;
      const d = dist(m.x, m.y, e.x, e.y);
      if (d < S.blast + e.def.radius * 0.5) this.damage(e, S.dmg * (1 - 0.5 * Math.min(1, d / S.blast)), m);
    }
    m.dead = true;
    this.sfx('mine', m.x, m.y, m.side);
    this.fx.booms.push({ x: m.x, y: m.y, size: 14, t: this.time });
    this.fx.floaters.push({ x: m.x, y: m.y - 12, t: this.time, text: 'MINE', color: '#ff9e5e' });
    const mv = this.views.get(m.side);
    if (mv && this.time - mv.lastMineLog > 8) { mv.lastMineLog = this.time; this.tell(m.side, 'Magnetic mines have detonated on enemy ships.', 'good'); }
  }

  private engage(u: Unit, t: Unit, dt: number) {
    const d = dist(u.x, u.y, t.x, t.y) - t.def.radius;
    // stand off at the range of the longest gun that still has ammunition, so siege ships stay back
    const ranges = u.def.weapons.map(w => w.range);
    const want = (u.def.key === 'm_frigate' ? Math.max(...ranges) : Math.min(...ranges)) * 0.85;
    if (u.fOrder === u.order && u.order.t === 'attack' && u.order.id === t.id) {
      // circle attack: take up this ship's place in the ring round the target, then turn to fire
      const r = t.def.radius + want * 0.9;
      const px = Math.max(10, Math.min(WORLD.w - 10, t.x + Math.cos(u.ringA) * r)), py = Math.max(10, Math.min(WORLD.h - 10, t.y + Math.sin(u.ringA) * r));
      if (dist(u.x, u.y, px, py) > 16 && !this.steer(u, px, py, dt, 10)) return;
      u.moving = false; this.face(u, t.x, t.y, dt); return;
    }
    if (d > want) this.steer(u, t.x, t.y, dt, 0);
    else { u.moving = false; this.face(u, t.x, t.y, dt); }
  }

  /** Campaign no-fire zones: weapons stay offline inside them. */
  noFire: { x: number; y: number; r: number }[] = [];
  inNoFire(x: number, y: number) { return this.noFire.some(z => dist(x, y, z.x, z.y) < z.r); }
  private fireAt(u: Unit, t: Unit | undefined) {
    if (!t || u.disabled) return;
    if (this.noFire.length && this.inNoFire(u.x, u.y)) return;
    const d = dist(u.x, u.y, t.x, t.y) - t.def.radius;
    const unlimited = u.def.role === 'station' || u.def.role === 'turret';
    const beams = u.def.weapons.filter(w => w.kind === 'beam').length;
    u.def.weapons.forEach((w, i) => {
      if (u.wcd[i] > 0 || d > w.range) return;
      if (!unlimited) {
        if (w.kind === 'torp') { if (u.torps <= 0) return; u.torps--; }
        else { if (u.energy < w.cost) return; u.energy -= w.cost; }
      }
      u.wcd[i] = w.cd / this.rateMult(u) * (0.9 + Math.random() * 0.2);
      const dmg = w.dmg * this.weaponMult(u);
      const sp = u.def.species === 'solace' ? 'solace' : u.side === NEUTRAL ? 'neutral' : this.players[u.side].species;
      this.sfx(u.def.role === 'fighter' ? 'fshot' : w.kind === 'torp' ? (sp === 'kharr' ? 'torp_kharr' : sp === 'solace' ? 'torp_alien' : 'torp_uesc') : w.kind === 'blast' ? 'blast' : w.kind === 'rail' ? (w.dmg >= 50 ? 'rail_heavy' : 'rail_mars')
        : sp === 'kharr' || w.kind === 'bolt' ? 'bolt_kharr' : sp === 'mars' ? 'rail_mars' : sp === 'solace' ? 'beam_alien' : sp === 'neutral' ? 'beam_neutral' : 'beam_uesc', u.x, u.y, u.side);
      if (w.kind === 'beam') {
        const off = beams > 1 ? (i - (beams - 1) / 2) * u.def.radius * 0.45 : 0;   // the Trident: one beam from each prong
        this.fx.beams.push({ x1: u.x - Math.sin(u.angle) * off, y1: u.y + Math.cos(u.angle) * off, x2: t.x + (Math.random() - 0.5) * t.def.radius, y2: t.y + (Math.random() - 0.5) * t.def.radius, side: u.side, t: this.time });
        this.damage(t, dmg, u);
      } else {
        const sp = w.kind === 'torp' ? 150 : w.kind === 'blast' ? 105 : w.kind === 'rail' ? 520 : 250;
        const ox = u.x + Math.cos(u.angle) * u.def.radius * 0.8, oy = u.y + Math.sin(u.angle) * u.def.radius * 0.8;
        this.projectiles.push({ kind: w.kind, side: u.side, x: ox, y: oy, target: t.id, dmg, speed: sp, from: u.id, life: w.kind === 'blast' ? 5 : 4,
          pierce: w.kind === 'rail' ? SPECIALS.rail.pierce : 0, ang: Math.atan2(t.y - oy, t.x - ox) });
      }
    });
  }

  private autoSpecials(u: Unit, target: Unit | undefined) {
    if (u.def.special === 'stasis' && u.autoSpecial && u.specialCd <= 0) {
      let best: Unit | undefined;
      for (const e of this.units) {
        if (e.dead || e.noTarget || !this.hostile(u.side, e.side) || e.def.role !== 'warship' || e.disabled || this.isFrozen(e) || !this.visibleTo(u.side, e)) continue;
        if (dist(u.x, u.y, e.x, e.y) > SPECIALS.stasis.range + e.def.radius) continue;
        if (!best || e.def.hull > best.def.hull) best = e;
      }
      if (best) this.castStasis(u, best);
    }
    if (u.def.special === 'repair' && u.autoSpecial && u.specialCd <= 0 && u.hull < u.def.hull * SPECIALS.repair.below) this.castRepair(u);
    if (u.def.special === 'boarding' && u.specialCd <= 0 && target && target.def.role !== 'station' && !target.disabled) {
      if (dist(u.x, u.y, target.x, target.y) < SPECIALS.boarding.range + target.def.radius && target.shield < this.maxShield(target) * 0.05) {
        u.specialCd = SPECIALS.boarding.cd;
        target.crew = Math.max(0, target.crew - SPECIALS.boarding.crewDmg);
        this.fx.floaters.push({ x: target.x, y: target.y - 12, t: this.time, text: 'BOARDED', color: '#7dff7a' });
      }
    }
  }

  private stationThink(u: Unit, dt: number, frozen: boolean) {
    if (u.side === NEUTRAL || frozen) return;
    if (this.time - u.lastHit > STATION.hullDelay && u.hull < u.def.hull) u.hull = Math.min(u.def.hull, u.hull + u.def.hull * STATION.hullRegen * dt);
    const t = this.findTarget(u, this.maxRange(u));
    u.target = t ? t.id : -1;
    this.fireAt(u, t);
    // under attack: throw a ring of laser buoys around the station
    if (t && !u.def.noBuoys && this.time - u.lastHit < 1.5 && u.buoyCd <= 0) {
      const alive = this.units.filter(x => !x.dead && x.parent === u.id && x.def.role === 'turret').length;
      const n = Math.min(STATION.buoys, STATION.buoyMax - alive);
      if (n > 0) {
        u.buoyCd = STATION.buoyCd;
        const a0 = Math.atan2(t.y - u.y, t.x - u.x);
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * (Math.PI * 2 / STATION.buoys) * 0.55;
          const b = this.spawn('c_laserbuoy', u.side, u.x + Math.cos(a) * (u.def.radius + STATION.buoyRing - 30), u.y + Math.sin(a) * (u.def.radius + STATION.buoyRing - 30), a);
          b.parent = u.id;
          this.fx.buoyLaunch.push({ x: b.x, y: b.y, t: this.time });
        }
        this.sfx('buoys', u.x, u.y, u.side);
        this.tell(u.side, `${u.name} is launching laser buoys.`, 'note', u);
      }
    }
  }

  private fighterThink(u: Unit, dt: number) {
    const carrier = this.get(u.parent);
    if (!carrier || carrier.disabled || carrier.side !== u.side) { u.hull -= 6 * dt; if (u.hull <= 0) { this.kill(u, undefined); return; } }
    const home = carrier && carrier.side === u.side && !carrier.disabled ? carrier : undefined;
    let t: Unit | undefined;
    const ct = home ? this.get(home.target) : undefined;
    if (ct && this.visibleTo(u.side, ct) && this.hostile(u.side, ct.side)) t = ct;
    if (!t) {
      const c = home ?? u;
      let bd = 200;
      for (const e of this.units) {
        if (e.dead || e.noTarget || !this.hostile(u.side, e.side) || !this.visibleTo(u.side, e)) continue;
        const d = dist(c.x, c.y, e.x, e.y);
        if (d < bd) { bd = d; t = e; }
      }
    }
    if (home && u.energy < 2) {
      // out of energy: fly home to rearm
      if (this.steer(u, home.x, home.y, dt, 8) || dist(u.x, u.y, home.x, home.y) < 26) u.energy = u.def.energy ?? 24;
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
      u.x = Math.max(4, Math.min(WORLD.w - 4, u.x)); u.y = Math.max(4, Math.min(WORLD.h - 4, u.y));
      u.moving = true;
      this.fireAt(u, t);
    } else if (home) {
      const a = this.time * 1.4 + u.id;
      this.steer(u, home.x + Math.cos(a) * 34, home.y + Math.sin(a) * 34, dt, 2);
    }
  }

  private launchFighters(u: Unit, dt: number) {
    const f = u.def.fighters!;
    u.launchTimer -= dt;
    if (u.launchTimer > 0) return;
    u.launchTimer = f.every;
    let n = 0;
    for (const x of this.units) if (!x.dead && x.parent === u.id && x.def.role === 'fighter') n++;
    if (n >= f.max) return;
    // a captured carrier launches its new owner's fighters
    const key = u.side !== NEUTRAL && DEFS[u.def.key].species !== this.players[u.side].species ? (DEFS[this.players[u.side].sp.keys.carrier]?.fighters?.key ?? f.key) : f.key;
    const fi = this.spawn(key, u.side, u.x + Math.cos(u.angle + Math.PI) * 14, u.y + Math.sin(u.angle + Math.PI) * 14, u.angle + Math.PI);
    fi.parent = u.id;
  }

  private mineThink(u: Unit, dt: number) {
    const p = this.players[u.side];
    // take cover: enemy warships close by send freighters under the guns of the nearest friendly station
    const threat = (r: number) => this.units.some(e => !e.dead && this.hostile(u.side, e.side) && e.def.role === 'warship' && !e.disabled && dist(u.x, u.y, e.x, e.y) < r && this.visibleTo(u.side, e));
    if (threat(FLEE.threat)) {
      const fv = this.views.get(u.side);
      if (u.fleeUntil < this.time && fv && this.time - fv.lastFleeLog > 20) { fv.lastFleeLog = this.time; this.tell(u.side, `${u.name} is running for cover under our station guns.`, 'note', u); }
      u.fleeUntil = this.time + FLEE.wait;
    }
    if (u.fleeUntil > this.time) {
      let home: Unit | undefined, bd = Infinity;
      for (const s of this.units) if (!s.dead && s.side === u.side && s.def.role === 'station') { const d = dist(u.x, u.y, s.x, s.y); if (d < bd) { bd = d; home = s; } }
      if (home) {
        if (this.steer(u, home.x, home.y, dt, home.def.radius + 14) && u.cargo) {
          if (u.cargo.kind === 'alloy') p.alloy += u.cargo.amt * p.incomeMult; else p.lumen += u.cargo.amt * p.incomeMult;
          p.stats.mined += u.cargo.amt; if (u.cargo.kind === 'lumen') p.stats.lumen += u.cargo.amt; u.cargo = null;
        }
        if (threat(FLEE.clear)) u.fleeUntil = this.time + FLEE.wait;
        return;
      }
    }
    if (!u.cargo) {
      // head to the nearest node of our kind that isn't too dangerous
      let best: Node | undefined, bd = Infinity;
      for (const n of this.nodes) {
        if (n.kind !== u.mineKind) continue;
        let d = dist(u.x, u.y, n.x, n.y);
        for (const e of this.units) if (!e.dead && this.hostile(u.side, e.side) && e.def.role === 'warship' && !e.disabled && dist(n.x, n.y, e.x, e.y) < 160 && this.visibleTo(u.side, e)) d += 700;
        if (d < bd) { bd = d; best = n; }
      }
      if (!best) return;
      if (this.steer(u, best.x + ((u.id * 7) % 20) - 10, best.y + ((u.id * 13) % 20) - 10, dt, 10)) {
        u.mineTimer += dt;
        if (u.mineTimer > ECON.mineTime) {
          u.mineTimer = 0;
          const bonus = (p.research.has('mining') ? 1.4 : 1) * (p.species === 'mars' ? FLEET_TRAIT.marsLoad : p.species === 'solace' && u.mineKind === 'lumen' ? FLEET_TRAIT.gleaner : 1);
          u.cargo = { kind: u.mineKind, amt: ECON.cargo[u.mineKind] * bonus };
        }
      }
    } else {
      let drop: Unit | undefined, bd = Infinity;
      for (const s of this.units) if (!s.dead && s.side === u.side && s.def.role === 'station') { const d = dist(u.x, u.y, s.x, s.y); if (d < bd) { bd = d; drop = s; } }
      if (!drop) return;
      if (this.steer(u, drop.x, drop.y, dt, drop.def.radius + 8)) {
        if (u.cargo.kind === 'alloy') p.alloy += u.cargo.amt * p.incomeMult; else p.lumen += u.cargo.amt * p.incomeMult;
        p.stats.mined += u.cargo.amt; if (u.cargo.kind === 'lumen') p.stats.lumen += u.cargo.amt;
        u.cargo = null;
        // rebalance: keep roughly 1 lumen hauler for every 2 alloy haulers
        const mine = this.units.filter(x => !x.dead && x.side === u.side && x.def.cargo);
        const nl = mine.filter(x => x.mineKind === 'lumen').length;
        const want = Math.max(1, Math.round(mine.length / 3));
        u.mineKind = nl < want ? 'lumen' : nl > want ? 'alloy' : u.mineKind;
      }
    }
  }

  private separate(dt: number) {
    const us = this.units.filter(u => !u.dead && u.ship);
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
      let t = this.get(p.target);
      p.life -= dt;
      if (!t) {
        // the target blew up: guided rounds lock on to the nearest enemy close by instead of being wasted
        let bd = 90;
        for (const o of this.units) {
          if (o.dead || !this.hostile(p.side, o.side) || o.def.role === 'mine' || o.def.role === 'buoy') continue;
          const d = dist(p.x, p.y, o.x, o.y);
          if (d < bd) { bd = d; t = o; }
        }
        if (!t) { p.life = 0; continue; }
        p.target = t.id;
      }
      const d = dist(p.x, p.y, t.x, t.y);
      const step = p.speed * dt;
      p.ang = Math.atan2(t.y - p.y, t.x - p.x);
      if (d <= step + t.def.radius * 0.5) {
        const src = this.byId.get(p.from);
        this.damage(t, p.dmg * (p.kind === 'rail' && p.side !== NEUTRAL && this.players[p.side].species === 'mars' && t.def.species === 'solace' ? FLEET_TRAIT.marsCrystal : 1), src, p, p.pierce);
        if (p.kind === 'blast') {
          for (const o of this.units) {
            if (o === t || o.dead || !this.hostile(p.side, o.side) || o.def.role === 'mine') continue;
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

  private resolveStrikes() {
    if (!this.strikes.length) return;
    const B = SPECIALS.barrage;
    for (const s of this.strikes) {
      if (this.time < s.at) continue;
      let n = 0;
      for (const u of this.units) {
        if (u.dead || !this.hostile(s.side, u.side) || u.def.role === 'mine') continue;
        const d = dist(u.x, u.y, s.x, s.y);
        if (d > s.r + u.def.radius * 0.5) continue;
        this.damage(u, B.dmg * (1 - 0.5 * Math.min(1, d / s.r)), undefined, s, 0.3);
        n++;
      }
      this.sfx('barrageboom', s.x, s.y, s.side);
      for (let i = 0; i < 7; i++) this.fx.booms.push({ x: s.x + (Math.random() - 0.5) * s.r * 1.4, y: s.y + (Math.random() - 0.5) * s.r * 1.4, size: 8 + Math.random() * 6, t: this.time + Math.random() * 0.4 });
      this.shocks.push({ x: s.x, y: s.y, r: 6, max: s.r, dmg: 0, side: s.side, t: this.time, kind: 'blast', size: 16, hit: new Set() });
      this.tell(s.side, `Rail Barrage struck ${n} enemy target${n === 1 ? '' : 's'}.`, n ? 'good' : 'note');
      s.at = -1;
    }
    this.strikes = this.strikes.filter(s => s.at >= 0);
  }

  damage(t: Unit, amt: number, src?: Unit, from?: { x: number; y: number }, pierce = 0) {
    if (t.dead) return;
    if (this.hurtMult !== 1 && src && this.isHuman(t.side) && !this.isHuman(src.side)) amt *= this.hurtMult;
    t.lastHit = this.time;
    if (src) t.hitBy = src.side;
    if (src && t.def.key === 's_echo') echoHit(this, t, src);
    const o = from ?? src;
    const ang = o ? Math.atan2(o.y - t.y, o.x - t.x) : Math.random() * Math.PI * 2;
    const hullWas = t.hull;
    // red alert: in a mission, only when a hero or key ship (or a station) is in the fight; never for buoys, mines or fighters
    const alerting = !!src && t.def.role !== 'buoy' && t.def.role !== 'mine' && t.def.role !== 'fighter'
      && (!this.alertKeys || this.alertKeys.has(t.id) || this.alertKeys.has(src.id) || t.def.role === 'station');
    if (src && alerting) for (const vw of this.views.values()) {
      const V = vw.side;
      if ((t.side === V && this.hostile(V, src.side)) || (src.side === V && this.hostile(V, t.side))) { vw.engagedAt = this.time; vw.engagedPos = { x: t.x, y: t.y }; }
    }
    // a ship locked in stasis is half out of normal time: hits on it land at half strength
    if (this.isFrozen(t) && t.def.role !== 'station') amt *= 0.8;
    // kinetic slugs: part of the hit ignores shields
    let rest = amt * (1 - pierce);
    const through = amt * pierce;
    if (!this.inIon(t.x, t.y) && t.shield > 0) {
      const ab = Math.min(t.shield, rest);
      t.shield -= ab; rest -= ab;
      const down = t.shield <= 0.01;
      this.fx.shieldHits.push({ id: t.id, ang, t: this.time, amt: ab, down });
      if (!down) this.sfx('shield', t.x, t.y, t.side);
      if (down && t.def.role !== 'fighter' && t.def.role !== 'mine' && this.time - t.shieldDownAt > 6) {
        t.shieldDownAt = this.time;
        this.sfx('shieldsdown', t.x, t.y, t.side);
        this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 8, t: this.time, text: 'SHIELDS DOWN', color: '#9db6ff' });
      }
    }
    rest += through;
    if (rest > 0) {
      t.hull -= rest;
      if (rest > 2) this.sfx('hull', t.x, t.y, t.side);
      if (t.def.role !== 'station' && !t.def.crewless) t.crew = Math.max(0, t.crew - rest * (t.def.crew / t.def.hull) * 0.55);
    }
    const av = this.views.get(t.side);
    if (av && (t.def.role === 'station' || t.def.fighters) && this.time - av.lastAlert > 20) {
      av.lastAlert = this.time;
      this.sfx('underattack', t.x, t.y, t.side);
      this.tell(t.side, t.def.role === 'station' ? `Battle stations: ${t.name} under attack!` : `${t.name} is under fire!`, 'alert', t);
    }
    const crit = t.def.hull * 0.2;
    if (hullWas >= crit && t.hull < crit && t.hull > 0 && (t.ship || t.def.role === 'station'))
      this.fx.floaters.push({ x: t.x, y: t.y - t.def.radius - 20, t: this.time, text: t.def.role === 'station' ? 'HULL CRITICAL' : 'CORE CRITICAL', color: '#ff6a4a' });
    if (t.hull <= 0) {
      if (t.def.key === 'n_post' || t.immortal) { t.hull = 1; return; }
      this.kill(t, src);
    }
  }

  private kill(u: Unit, src?: Unit) {
    if (u.dead) return;
    u.dead = true;
    u.killedBy = src ? src.side : -1;
    this.fx.booms.push({ x: u.x, y: u.y, size: u.def.radius, t: this.time });
    this.sfx(u.def.role === 'station' ? 'stationboom' : u.def.role === 'fighter' || u.def.role === 'buoy' || u.def.role === 'turret' ? 'pop'
      : u.def.role === 'mine' ? 'mine' : u.def.radius >= 22 ? 'boom_l' : u.def.radius >= 13 ? 'boom_m' : 'boom_s', u.x, u.y, u.side);
    if (u.ship && u.def.radius >= 13) this.sfx('shock', u.x, u.y, u.side);
    if (u.def.radius > 12) for (let i = 0; i < Math.floor(u.def.radius / 5); i++)
      this.fx.booms.push({ x: u.x + (Math.random() - 0.5) * u.def.radius * 1.6, y: u.y + (Math.random() - 0.5) * u.def.radius * 1.6, size: 6, t: this.time + Math.random() * 0.6 });
    if (u.ship || u.def.role === 'station') {
      const r = u.def.radius * (u.def.role === 'station' ? 1.3 : 1);
      const soft = u.def.softBlast;   // a show of an explosion: a wider ring that hurts nobody
      if (soft) {
        for (let i = 0; i < 6; i++) this.fx.booms.push({ x: u.x + (Math.random() - 0.5) * 34, y: u.y + (Math.random() - 0.5) * 34, size: 8 + Math.random() * 8, t: this.time + 0.05 + Math.random() * 0.5 });
        this.sfx('shock', u.x, u.y, u.side);
      }
      this.shocks.push({ x: u.x, y: u.y, r: u.def.radius * 0.5, max: soft ? 95 : SHOCK.reach(r), dmg: soft ? 0 : SHOCK.dmg(r), side: u.side, t: this.time, kind: 'core', size: u.def.radius, hit: new Set([u.id]) });
    }
    if (u.def.role === 'buoy') { this.tell(u.side, 'A sensor buoy has gone dark.', 'bad', u); return; }
    if (u.def.role === 'mine') return;
    if (u.def.role === 'turret') { if (u.parent < 0) this.tell(u.side, 'A laser buoy has been destroyed.', 'bad'); return; }
    if (u.side !== NEUTRAL && u.def.role !== 'fighter') this.players[u.side].stats.lost++;
    if (src && src.side !== NEUTRAL && u.def.role !== 'fighter') { this.players[src.side].stats.destroyed++; src.kills++; }
    if (u.ship && u.side !== NEUTRAL) {
      const own = this.players[u.side], by = src && src.side !== NEUTRAL ? this.players[src.side] : null;
      const key = u.def.key === 's_heart' ? 's_triptych' : u.def.key;
      if (own.sp.superweapon === 'reprise' && own.sp.buildable.includes(key) && u.def.role === 'warship') (own.fallen = (own.fallen ?? []).filter(f => this.time - f.t < SPECIALS.reprise.back)).push({ key, x: u.x, y: u.y, a: u.angle, t: this.time, name: u.name });
      if (by && by.species === 'fang' && this.hostile(by.side, u.side) && this.starbase(by.side)) {   // no den, no plunder: story missions are unchanged
        const al = Math.round(u.def.cost.alloy * FLEET_TRAIT.plunder), lu = Math.round(u.def.cost.lumen * FLEET_TRAIT.plunder);
        by.alloy += al; by.lumen += lu; if (al) this.fx.floaters.push({ x: u.x, y: u.y - 10, t: this.time, text: `+${al} PLUNDER`, color: '#ffd23f' });
      }
    }
    if (u.def.role !== 'fighter' && u.def.role !== 'station') {
      for (const V of this.humans) {
        if (u.side === V) this.tell(V, `${u.name} (${u.def.name}) destroyed ${this.placeName(u.x, u.y)}.`, 'bad', u);
        else if (this.hostile(V, u.side) && (this.visibleTo(V, u) || src?.side === V)) this.tell(V, `${this.adj(u.side)} ${u.def.name} destroyed ${this.placeName(u.x, u.y)}${src && src.side === V ? ` by ${src.name}` : ''}.`, 'good', u);
        else if (this.allied(V, u.side)) this.tell(V, `Allied ${this.adj(u.side)} ${u.def.name} lost ${this.placeName(u.x, u.y)}.`, 'info', u);
      }
    }
    if (u.def.key.endsWith('starbase')) this.defeat(u.side, u);
  }

  /** A player whose starbase falls is out: the fleet loses its command and drifts, free for anyone to board. */
  private defeat(side: Side, base: Unit) {
    const p = this.players[side];
    if (p.defeated) return;
    p.defeated = true; p.queue = []; p.rq = null;
    for (const u of this.units) if (!u.dead && u.side === side) {
      if (u.ship) { u.crew = 0; }
      else if (u.def.role === 'station') { u.side = NEUTRAL; u.shield = u.def.shield * 0.5; }
      else if (u.def.role !== 'fighter') u.dead = true;
    }
    for (const pl of this.planets) if (pl.owner === side) { pl.owner = NEUTRAL; pl.capture = null; }
    for (const V of this.humans) {
      if (V === side) this.tell(V, `${base.name} is lost. Our fleet is without command.`, 'bad', base);
      else this.tell(V, this.hostile(V, side) ? `${base.name} is destroyed! The ${p.sp.name} is out of the war. Its fleet drifts, leaderless: board the derelicts to take them.` : `Our allies have lost ${base.name}. The ${p.sp.name} is out of the war.`, this.hostile(V, side) ? 'good' : 'bad', base);
    }
    if (this.setup.mission) return;   // the mission script decides
    // last team standing wins. When every human seat has lost its starbase, the game is over too (the bots won).
    const alive = new Set(this.players.filter(x => !x.defeated).map(x => x.team));
    if (alive.size <= 1) this.winner = [...alive][0] ?? -1;
    else if (this.humans.every(h => this.players[h].defeated)) this.winner = [...alive][0];
    if (this.winner !== null) for (const V of this.humans) this.tell(V, this.winner === this.players[V].team ? 'Every enemy starbase is destroyed. Victory!' : 'The war is lost.', this.winner === this.players[V].team ? 'good' : 'bad');
  }
  /** Did this seat (default: this screen's) win? */
  wonBy(side = this.me) { return this.winner !== null && this.winner === this.players[side].team; }
  get victory() { return this.wonBy(this.me); }

  private captures(dt: number) {
    const warships = (x: number, y: number, r: number, f: (u: Unit) => boolean) => {
      const s: Unit[] = [];
      for (const u of this.units) if (!u.dead && u.side !== NEUTRAL && u.def.role === 'warship' && !u.disabled && dist(u.x, u.y, x, y) < r && f(u)) s.push(u);
      return s;
    };
    const decay = (obj: { capture: { side: Side; t: number } | null }) => {
      if (obj.capture) { obj.capture.t = Math.max(0, obj.capture.t - dt * 0.5); if (obj.capture.t <= 0) obj.capture = null; }
    };
    const tick = (obj: { capture: { side: Side; t: number } | null }, s: Side, need: number, onStart: () => void, onCapture: (s: Side) => void) => {
      if (!obj.capture || this.team(obj.capture.side) !== this.team(s)) {
        if (obj.capture && obj.capture.t > 0) { obj.capture.t -= dt; return; }
        obj.capture = { side: s, t: 0 };
        onStart();
      }
      obj.capture.t += dt;
      if (obj.capture.t >= need) { obj.capture = null; onCapture(s); }
    };
    // trading posts: only ships ordered to seize them take them (no accidental captures while flying past)
    for (const u of this.units) {
      if (u.dead || u.def.key !== 'n_post') continue;
      const seizers = warships(u.x, u.y, 95, s => s.order.t === 'seize' && s.order.id === u.id);
      const defenders = u.side === NEUTRAL ? [] : warships(u.x, u.y, 95, s => this.allied(s.side, u.side));
      const teams = new Set(seizers.map(s => this.team(s.side)));
      const allowed = u.side === NEUTRAL || u.shield < u.def.shield * 0.25;
      if (teams.size !== 1 || defenders.length || !allowed) { decay(u); continue; }
      tick(u, seizers[0].side, 12, () => {
        this.tell(u.side, `${this.adj(seizers[0].side)} ships are seizing ${u.name}!`, 'alert', u);
      }, (s) => {
        const was = u.side;
        this.sfx('capture', u.x, u.y, s);
        u.side = s; u.shield = u.def.shield * 0.5; u.hull = Math.max(u.hull, u.def.hull * 0.5); u.crew = u.def.crew;
        for (const x of seizers) { x.order = { t: 'idle' }; x.anchorX = x.x; x.anchorY = x.y; }
        for (const V of this.humans) {
          if (s === V) this.tell(V, `${u.name} seized! +Alloy and +${RES.name} income, a closer freighter drop-off and a rearming point.`, 'good', u);
          else if (was === V) this.tell(V, `The ${this.adj(s)} have taken ${u.name} from us.`, 'bad', u);
          else if (this.allied(V, s)) this.tell(V, `Our ${this.adj(s)} allies have seized ${u.name}.`, 'info', u);
          else if (this.isExplored(u.x, u.y, V)) this.tell(V, `The ${this.adj(s)} have taken ${u.name}.`, 'alert', u);
        }
      });
    }
    // settled planets fall to a blockade by an enemy fleet with no defenders present
    for (const p of this.planets) {
      if (p.owner === NEUTRAL) { p.capture = null; continue; }
      const near = warships(p.x, p.y, p.r + 70, () => true);
      const attackers = near.filter(s => this.hostile(s.side, p.owner));
      const defenders = near.filter(s => this.allied(s.side, p.owner));
      const teams = new Set(attackers.map(s => this.team(s.side)));
      if (teams.size !== 1 || defenders.length) { decay(p); continue; }
      tick(p, attackers[0].side, 20, () => {
        this.tell(p.owner, `${this.adj(attackers[0].side)} warships are blockading ${p.name}!`, 'alert', p);
      }, (s) => {
        const was = p.owner;
        p.owner = s;
        for (const V of this.humans) {
          if (s === V) this.tell(V, `${p.name} taken from the ${this.adj(was)}! It now flies ${this.players[V].sp.short} colours.`, 'good', p);
          else if (was === V) this.tell(V, `${p.name} has fallen to a ${this.adj(s)} blockade.`, 'bad', p);
          else if (this.isExplored(p.x, p.y, V)) this.tell(V, `${p.name} now flies ${this.adj(s)} colours.`, this.allied(V, s) ? 'info' : 'alert', p);
        }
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

  cleanup() {
    if (this.units.some(u => u.dead)) {
      for (const u of this.units) if (u.dead) this.byId.delete(u.id);
      this.units = this.units.filter(u => !u.dead);
    }
    const t = this.time;
    const f = this.fx;
    f.beams = f.beams.filter(b => t - b.t < (b.stasis ? 0.9 : 0.18));
    f.shieldHits = f.shieldHits.filter(b => t - b.t < (b.down ? 0.6 : 0.35));
    f.booms = f.booms.filter(b => t - b.t < 0.9);
    f.sparks = f.sparks.filter(b => t - b.t < 0.35);
    f.markers = f.markers.filter(b => t - b.t < 0.8);
    f.floaters = f.floaters.filter(b => t - b.t < 1.4);
    f.transfers = f.transfers.filter(b => t - b.t < 1.2);
    f.buoyLaunch = f.buoyLaunch.filter(b => t - b.t < 0.8);
  }

  starcycle(t = this.time) { return (this.epoch + t * this.epochRate).toFixed(this.epochRate < 0.001 ? 3 : 1); }

  // ------------------------------------------------------------ campaign maps: an irregular play area
  /** Is this point inside the play area? */
  inBounds(x: number, y: number) {
    const b = this.bounds; if (!b) return x >= 0 && y >= 0 && x <= WORLD.w && y <= WORLD.h;
    let inside = false;
    for (let i = 0, j = b.length - 1; i < b.length; j = i++) {
      const [xi, yi] = b[i], [xj, yj] = b[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  /** The nearest point inside the play area (a little in from the edge). */
  inside(x: number, y: number, pad = 14) {
    const b = this.bounds;
    if (!b || this.inBounds(x, y)) return { x, y };
    let best = { x, y }, bd = Infinity;
    for (let i = 0, j = b.length - 1; i < b.length; j = i++) {
      const [ax, ay] = b[j], [bx, by] = b[i];
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
      const px = ax + dx * k, py = ay + dy * k, d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    // step inward: toward the middle of the map until we are inside
    const cx = WORLD.w / 2, cy = WORLD.h / 2;
    for (let s = 0; s < 12; s++) {
      const a = Math.atan2(cy - best.y, cx - best.x);
      const p = { x: best.x + Math.cos(a) * pad * (s + 1) * 0.5, y: best.y + Math.sin(a) * pad * (s + 1) * 0.5 };
      if (this.inBounds(p.x, p.y)) return p;
    }
    return best;
  }
  private keepInside() {
    for (const u of this.units) {
      if (u.dead || u.def.speed === 0 || this.inBounds(u.x, u.y)) continue;
      const p = this.inside(u.x, u.y, 6);
      u.x += (p.x - u.x) * 0.5; u.y += (p.y - u.y) * 0.5;
    }
  }
}
