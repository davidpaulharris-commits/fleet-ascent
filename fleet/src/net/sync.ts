// Snapshots for online games. The host builds one per remote seat, holding only what that seat can see
// (its team's ships in full; enemies only while its sensors see them), and the client copies it into its own
// World, which it never simulates: it just smooths movement between snapshots and works out its own fog of war.
import { World, Unit, type Order, type Projectile, type Shock, type LogEntry, type Condition } from '../game/World';
import { solState } from '../game/solancy';
import { DEFS, SHOCK, NEUTRAL, type Side, type PowerMode, type Stance, type PatrolShape, type Formation } from '../game/data';

const r1 = (n: number) => Math.round(n * 10) / 10;
const r0 = Math.round;

type URec = {
  i: number; k: string; s: Side; x: number; y: number; a: number; h: number; sh: number; c: number; n?: string;
  fz?: number; cap?: [Side, number]; tg?: number;
  // own team only
  e?: number; tp?: number; bu?: number; mi?: number; tu?: number; o?: string; ps?: PatrolShape; cg?: [string, number];
  st?: Stance; pw?: PowerMode; scd?: number; au?: 0 | 1; tcd?: number; mk?: string; rp?: number; pa?: number; cz?: number; kl?: number; fm?: Formation; lv?: number;
};
type PRec = { a: number; l: number; c: number; q: [string, number][]; r: string[]; rq: [string, number] | null; sc: number; wc: number;
  st: { built: number; lost: number; destroyed: number; mined: number }; ra: { x: number; y: number; attack: boolean } | null; em: 0 | 1 };
export interface Snap {
  t: number; win: number | null; cond: Condition;
  d: (0 | 1)[];                           // defeated, per player
  p: (PRec | null)[];                      // full player data for our own team
  pl: [Side, Side, number][];              // planet owner, capture side (-1), capture time
  u: URec[];
  pr: [string, Side, number, number, number, number, number][];
  sh: [number, number, number, number, number, string, Side, number][];
  sk: [number, number, number, Side, number][];
  fx: { b: unknown[]; sh: unknown[]; bo: unknown[]; sp: unknown[]; m: unknown[]; f: unknown[]; tr: unknown[]; bl: unknown[] };
  so?: { c: [number, number, number][]; t: [number, number, number][]; s: [number, number[], number, 0 | 1, 0 | 1][]; r: [number, number, number][] };   // Solancy powers under way
  ar?: [number, number, number, Side][];   // raiders about to jump in
  sfx: [string, number, number, Side][];
  log: LogEntry[];
}

/** Host side: everything one seat is allowed to know, this instant. */
export class SnapWriter {
  private sent = new WeakSet<object>();
  constructor(private w: World) {}
  /** fx entries not yet sent to anyone (each tick takes the new ones once, and shares them out by visibility) */
  takeFx() {
    const f = this.w.fx, fresh = <T extends object>(a: T[]) => a.filter(x => !this.sent.has(x) && (this.sent.add(x), true));
    return { b: fresh(f.beams), sh: fresh(f.shieldHits), bo: fresh(f.booms), sp: fresh(f.sparks), m: fresh(f.markers), f: fresh(f.floaters), tr: fresh(f.transfers), bl: fresh(f.buoyLaunch) };
  }
  build(V: Side, fx: ReturnType<SnapWriter['takeFx']>, sfx: [string, number, number, Side][]): Snap {
    const w = this.w, vw = w.views.get(V)!;
    const live = (x: number, y: number) => w.isLive(x, y, V);
    const team = (s: Side) => s !== NEUTRAL && w.allied(V, s);
    const u: URec[] = [];
    for (const x of w.units) {
      if (x.dead || !w.visibleTo(V, x)) continue;
      const rec: URec = { i: x.id, k: x.def.key, s: x.side, x: r1(x.x), y: r1(x.y), a: r1(x.angle * 10) / 10, h: r0(x.hull), sh: r0(x.shield), c: r1(x.crew) };
      if (x.ship || x.def.role === 'station') rec.n = x.name;
      if (x.frozenUntil > w.time) rec.fz = r1(x.frozenUntil - w.time);
      if (x.capture) rec.cap = [x.capture.side, r1(x.capture.t)];
      if (x.target >= 0) rec.tg = x.target;
      if (team(x.side)) {
        Object.assign(rec, { e: r0(x.energy), tp: x.torps, bu: x.buoys, mi: x.mines, tu: x.turrets, o: x.order.t, st: x.stance, pw: x.power, scd: r1(x.specialCd),
          au: x.autoSpecial ? 1 : 0, tcd: r1(x.transferCd), mk: x.mineKind, pa: x.parent, cz: r1(x.colonizeTimer), kl: x.kills });
        if (x.leaves > 0) rec.lv = r1(x.leaves - w.time);
        if (x.formation !== 'none') rec.fm = x.formation;
        if (x.order.t === 'patrol') rec.ps = x.order.shape;
        if (x.cargo) rec.cg = [x.cargo.kind, r0(x.cargo.amt)];
        if (x.repairUntil > w.time) rec.rp = r1(x.repairUntil - w.time);
      } else if (x.def.role === 'fighter') rec.pa = x.parent;
      u.push(rec);
    }
    const p = w.players.map(pp => !team(pp.side) ? null : {
      a: r0(pp.alloy), l: r0(pp.lumen), c: r0(pp.crew), q: pp.queue.map(q => [q.key, Math.round(q.prog * 1000) / 1000] as [string, number]), r: [...pp.research],
      rq: pp.rq ? [pp.rq.key, Math.round(pp.rq.prog * 1000) / 1000] as [string, number] : null, sc: r1(pp.superCd), wc: r1(pp.warcryUntil - w.time),
      st: pp.stats, ra: pp.rally, em: pp.emergency ? 1 as const : 0 as const,
    });
    const vis = (o: { x: number; y: number }) => live(o.x, o.y);
    const out: Snap = {
      t: Math.round(w.time * 1000) / 1000, win: w.winner, cond: vw.condition, d: w.players.map(pp => pp.defeated ? 1 : 0), p,
      pl: w.planets.map(pl => [pl.owner, pl.capture ? pl.capture.side : -1, pl.capture ? r1(pl.capture.t) : 0]),
      u,
      pr: w.projectiles.filter(q => team(q.side) || live(q.x, q.y)).map(q => [q.kind, q.side, r0(q.x), r0(q.y), q.target, q.speed, Math.round(q.life * 10) / 10]),
      sh: w.shocks.filter(q => team(q.side) || live(q.x, q.y)).map(q => [r0(q.x), r0(q.y), r0(q.r), r0(q.max), r1(q.t), q.kind, q.side, q.size]),
      sk: w.strikes.filter(q => team(q.side) || live(q.x, q.y)).map(q => [r0(q.x), r0(q.y), q.at, q.side, q.r]),
      fx: {
        b: fx.b.filter(b => live((b as any).x1, (b as any).y1) || live((b as any).x2, (b as any).y2)),
        sh: fx.sh.filter(h => { const t = w.get((h as any).id); return !!t && w.visibleTo(V, t); }),
        bo: fx.bo.filter(o => vis(o as any)), sp: fx.sp.filter(o => vis(o as any)),
        m: fx.m.filter(m => (m as any).side === V || (m as any).side === NEUTRAL),
        f: fx.f.filter(o => vis(o as any)), tr: fx.tr.filter(o => { const t = w.get((o as any).to); return !!t && w.visibleTo(V, t); }), bl: fx.bl.filter(o => vis(o as any)),
      },
      sfx: sfx.filter(([, x, y, s]) => x < 0 ? s === V : (team(s) || live(x, y))),
      log: vw.outbox.splice(0),
    };
    const S = solState(w), see = (id: number) => { const q = w.get(id); return !!q && w.visibleTo(V, q); };
    if (S.calls.length || S.turned.length || S.splits.length || S.remakes.length) out.so = {
      c: S.calls.filter(c => see(c.from) || see(c.to)).map(c => [c.from, c.to, r1(c.t)]), t: S.turned.filter(q => see(q.id)).map(q => [q.id, q.by, r1(q.until)]),
      s: S.splits.filter(q => see(q.heart) || see(q.target)).map(q => [q.heart, q.shards, q.target, q.caged ? 1 : 0, q.back ? 1 : 0]), r: S.remakes.filter(q => see(q.from)).map(q => [q.from, q.to, r1(q.t)]) };
    const ar = w.arrivals.filter(a => team(a.side) || live(a.x, a.y)); if (ar.length) out.ar = ar.map(a => [r0(a.x), r0(a.y), a.at, a.side]);
    return out;
  }
}

/** Client side: copy a snapshot into the local World and remember where things are heading, for smooth movement. */
export class SnapReader {
  private aim = new Map<number, { x: number; y: number; a: number }>();
  private lastVision = 0;
  constructor(private w: World, private me: Side) {}

  apply(sn: Snap) {
    const w = this.w;
    w.time = sn.t;
    w.winner = sn.win;
    sn.d.forEach((d, i) => { if (w.players[i]) w.players[i].defeated = !!d; });
    sn.p.forEach((pr, i) => {
      if (!pr) return;
      const pp = w.players[i];
      pp.alloy = pr.a; pp.lumen = pr.l; pp.crew = pr.c;
      pp.queue = pr.q.map(([key, prog]) => ({ key, prog }));
      pp.research = new Set(pr.r);
      pp.rq = pr.rq ? { key: pr.rq[0], prog: pr.rq[1] } : null;
      pp.superCd = pr.sc; pp.warcryUntil = sn.t + pr.wc; pp.stats = { lumen: 0, ...pr.st }; pp.rally = pr.ra; pp.emergency = !!pr.em;
    });
    sn.pl.forEach(([o, cs, ct], i) => { const pl = w.planets[i]; pl.owner = o; pl.capture = cs >= 0 ? { side: cs, t: ct } : null; });
    // units: create, update, and drop whatever is no longer in sight (or gone)
    const seen = new Set<number>();
    for (const r of sn.u) {
      seen.add(r.i);
      let u = w.byId.get(r.i);
      if (u && !u.dead && u.def.key !== r.k) u.def = DEFS[r.k];   // a Triptych breaking apart, or whole again: same ship, new shape
      if (!u || u.dead) {
        u = new Unit(r.i, DEFS[r.k], r.s, r.x, r.y, r.a, r.n ?? DEFS[r.k].name);
        w.adopt(u);
      }
      u.side = r.s; u.hull = r.h; u.shield = r.sh; u.crew = r.c;
      if (r.n) u.name = r.n;
      u.frozenUntil = r.fz ? sn.t + r.fz : -1;
      u.capture = r.cap ? { side: r.cap[0], t: r.cap[1] } : null;
      u.target = r.tg ?? -1;
      if (r.pa !== undefined) u.parent = r.pa;
      if (r.e !== undefined) {
        u.energy = r.e; u.torps = r.tp!; u.buoys = r.bu!; u.mines = r.mi!; u.turrets = r.tu!;
        u.stance = r.st!; u.power = r.pw!; u.specialCd = r.scd!; u.autoSpecial = !!r.au; u.transferCd = r.tcd!; u.mineKind = r.mk as 'alloy' | 'lumen';
        u.colonizeTimer = r.cz!; u.kills = r.kl!; u.formation = r.fm ?? 'none';
        u.order = (r.o === 'patrol' ? { t: 'patrol', pts: [], i: 0, shape: r.ps ?? 'circle' } : { t: r.o ?? 'idle' }) as Order;
        u.cargo = r.cg ? { kind: r.cg[0] as 'alloy' | 'lumen', amt: r.cg[1] } : null;
        u.leaves = r.lv ? sn.t + r.lv : -1;
        u.repairUntil = r.rp ? sn.t + r.rp : -1;
      }
      const first = !this.aim.has(r.i);
      this.aim.set(r.i, { x: r.x, y: r.y, a: r.a });
      if (first) { u.x = r.x; u.y = r.y; u.angle = r.a; }
    }
    for (const u of w.units) if (!seen.has(u.id)) { u.dead = true; this.aim.delete(u.id); }
    w.cleanup();
    w.projectiles = sn.pr.map(([kind, side, x, y, target, speed, life]) => ({ kind, side, x, y, target, speed, life, dmg: 0, from: -1, pierce: 0, ang: 0 } as Projectile));
    w.shocks = sn.sh.map(([x, y, r, max, t, kind, side, size]) => ({ x, y, r, max, t, kind, side, size, dmg: 0, hit: new Set<number>() } as Shock));
    w.strikes = sn.sk.map(([x, y, at, side, r]) => ({ x, y, at, side, r }));
    const S = solState(w), so = sn.so;
    S.calls = so ? so.c.map(([from, to, t]) => ({ from, to, t })) : [];
    S.turned = so ? so.t.map(([id, by, until]) => ({ id, by, until, home: -1, stance: 'defensive' as Stance, quiet: false })) : [];
    S.splits = so ? so.s.map(([heart, shards, target, cg, bk]) => ({ heart, shards, target, caged: !!cg, back: !!bk, until: 0, a: 0, n: 3, share: 0, hx: 0, hy: 0 })) : [];
    S.remakes = so ? so.r.map(([from, to, t]) => ({ from, to, t })) : [];
    w.arrivals = (sn.ar ?? []).map(([x, y, at, side]) => ({ x, y, at, side }));
    const f = w.fx as any;
    f.beams.push(...sn.fx.b); f.shieldHits.push(...sn.fx.sh); f.booms.push(...sn.fx.bo); f.sparks.push(...sn.fx.sp);
    f.markers.push(...sn.fx.m); f.floaters.push(...sn.fx.f); f.transfers.push(...sn.fx.tr); f.buoyLaunch.push(...sn.fx.bl);
    for (const [n, x, y, s] of sn.sfx) w.onSfx?.(n, x, y, s);
    const vw = w.views.get(this.me)!;
    for (const e of sn.log) { vw.logs.push(e); if (vw.logs.length > 400) vw.logs.shift(); w.onLog?.(e, this.me); }
    if (sn.cond !== vw.condition) { vw.condition = sn.cond; w.onCondition?.(sn.cond, this.me); }
    w.computeVis(true);
  }

  /** Between snapshots: glide ships toward where the host last put them; move shots and shockwaves on. */
  tick(dt: number) {
    const w = this.w;
    w.time += dt;
    const k = Math.min(1, dt * 9);
    for (const u of w.units) {
      const a = this.aim.get(u.id); if (!a) continue;
      u.x += (a.x - u.x) * k; u.y += (a.y - u.y) * k;
      let d = a.a - u.angle; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      u.angle += d * k;
      u.moving = Math.abs(a.x - u.x) + Math.abs(a.y - u.y) > 0.5;
    }
    for (const p of w.projectiles) {
      const t = w.get(p.target); if (!t) continue;
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), st = Math.min(d, p.speed * dt);
      p.ang = Math.atan2(dy, dx);
      if (d > 0.1) { p.x += dx / d * st; p.y += dy / d * st; }
    }
    for (const s of w.shocks) s.r = Math.min(s.max, s.r + SHOCK.speed * dt);
    w.shocks = w.shocks.filter(s => s.r < s.max);
    w.cleanup();
    this.lastVision -= dt;
    if (this.lastVision <= 0) { this.lastVision = 0.25; w.computeVis(true); }
  }
}
