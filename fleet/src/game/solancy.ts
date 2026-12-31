// What the Solancy ships can do (v1.05): the Siren's Calling, the Triptych's cage, the Echo, the Reliquary and the Vessel.
// Called once per world step, after every ship has had its think. Online games don't send this state to the other
// computer yet, so add it to net/sync.ts before the Solancy can be picked in an online battle.
import { DEFS, type UnitDef, type Weapon } from './data';
import type { Unit, World } from './World';
const D = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const TAU = Math.PI * 2;
export const SOL = {
  call: { range: 175, slip: 215, warn: 3, dur: 15, cd: 26 },            // Siren: sing, then turn
  split: { range: 260, dur: 16, cd: 22, ring: 46, slow: 0.4, drain: 14 }, // Triptych: break, ring, re-form
  remake: { range: 150, time: 7, hull: 0.6 },                            // Reliquary: draw a dead ship in and remake it
  echo: { keep: 12 },
  chorus: { range: 190, heal: 5 },                                       // the Vessel mends the fleet round it
};
interface Call { from: number; to: number; t: number; }
interface Turned { id: number; by: number; home: number; until: number; stance: Unit['stance']; quiet: boolean; }
interface Split { heart: number; shards: number[]; target: number; until: number; back: boolean; a: number; n: number; caged: boolean; share: number; hx: number; hy: number; }
interface Remake { from: number; to: number; t: number; }
export interface SolState { calls: Call[]; turned: Turned[]; splits: Split[]; remakes: Remake[]; cd: Map<number, number>; echo: Map<number, number>; }
const S = new WeakMap<World, SolState>();
export const solState = (w: World) => { let s = S.get(w); if (!s) S.set(w, s = { calls: [], turned: [], splits: [], remakes: [], cd: new Map(), echo: new Map() }); return s; };
/** The cruiser a dead ship comes back as. Ships smaller than a cruiser are left alone. */
const REMADE: Record<string, string> = { uesc: 's_rlancer', kharr: 's_rvashti', mars: 's_rtharsis', fang: 's_rlancer' };
const say = (w: World, u: { x: number; y: number }, text: string, color: string, dy = 18) => w.fx.floaters.push({ x: u.x, y: u.y - dy, t: w.time, text, color });
const foes = (w: World, u: Unit, r: number) => w.units.filter(e => !e.dead && w.hostile(u.side, e.side) && e.def.role === 'warship' && !e.disabled && D(u, e) < r).sort((a, b) => D(u, a) - D(u, b));
const setSide = (w: World, u: Unit, side: number) => { u.side = side; u.order = { t: 'idle' }; u.target = -1; u.capture = null; u.anchorX = u.x; u.anchorY = u.y; for (const o of w.units) { if (o.target === u.id) o.target = -1; if (o.parent === u.id && o.def.role === 'fighter') o.side = side; } };
const go = (u: Unit, x: number, y: number, v: number, dt: number) => { const d = Math.hypot(x - u.x, y - u.y), k = Math.min(1, v * dt / Math.max(d, 0.01)); u.x += (x - u.x) * k; u.y += (y - u.y) * k; return d; };

/** An Echo answers with the weapon that last hit her. */
export function echoHit(w: World, t: Unit, src: Unit) {
  const k = src.def.weapons.find(x => x.kind !== 'torp')?.kind; if (!k) return;
  const s = solState(w), base = DEFS.s_echo.weapons[0];
  if (t.def.weapons[0].kind !== k) {
    const map: Partial<Record<Weapon['kind'], Weapon>> = { beam: base, bolt: { ...base, kind: 'bolt', dmg: 16, cd: 1.2 }, rail: { ...base, kind: 'rail', dmg: 21, cd: 1.6 }, blast: { ...base, kind: 'blast', dmg: 45, cd: 4 } };
    t.def = { ...t.def, weapons: [map[k] ?? base] }; say(w, t, 'ECHO', '#8cf4ff');
  }
  s.echo.set(t.id, w.time);
}

export function solancy(w: World, dt: number) {
  if (!S.has(w) && !w.units.some(u => u.def.species === 'solace')) return;   // no Solancy here: nothing to do
  const s = solState(w), T = w.time;
  for (const [k, v] of s.cd) s.cd.set(k, v - dt);
  const ready = (u: Unit) => (s.cd.get(u.id) ?? 0) <= 0;
  for (const u of [...w.units]) {
    if (u.def.key === 's_vessel') u.frozenUntil = -1;   // too big a mind to stop
    if (u.dead || w.isFrozen(u)) continue;
    // ---- the Calling
    if ((u.def.key === 's_siren' || u.def.key === 's_vessel') && ready(u) && !s.calls.some(c => c.from === u.id)) {
      const many = u.def.key === 's_vessel' ? 3 : 1;
      const picks = foes(w, u, SOL.call.range).filter(e => !e.def.crewless && e.shield < w.maxShield(e) * 0.65 && !s.calls.some(c => c.to === e.id) && !s.turned.some(q => q.id === e.id))
        .sort((a, b) => b.def.hull - a.def.hull).slice(0, many);
      for (const e of picks) { s.calls.push({ from: u.id, to: e.id, t: 0 }); say(w, e, 'SHE IS BEING CALLED', '#ffa0e4', 26); w.sfx('calling', e.x, e.y, e.side); w.tell(e.side, `A Siren is calling ${e.name}. Get her out of reach, or stop the Siren.`, 'alert', e); }
      if (picks.length) s.cd.set(u.id, SOL.call.cd);
    }
    // ---- the Triptych
    if (u.def.key === 's_triptych' && ready(u)) {
      const e = foes(w, u, SOL.split.range).sort((a, b) => b.def.hull - a.def.hull)[0];
      if (e) {
        const sp: Split = { heart: u.id, shards: [], target: e.id, until: T + SOL.split.dur, back: false, a: Math.atan2(u.y - e.y, u.x - e.x), n: 3, caged: false, share: u.shield / 4, hx: u.x, hy: u.y };
        const f = u.hull / u.def.hull, whole: UnitDef = u.def;
        for (let i = 0; i < 3; i++) {
          const a = u.angle + [0, 2.5, -2.5][i], c = w.spawn('s_shard', u.side, u.x + Math.cos(a) * 11, u.y + Math.sin(a) * 11, a);
          c.name = `${u.name}: shard ${i + 1}`; c.stance = 'hold'; c.hull = Math.min(c.def.hull, whole.hull * f / 4); c.shield = Math.min(c.def.shield, sp.share); sp.shards.push(c.id);
        }
        u.def = DEFS.s_heart; u.hull = whole.hull * f / 4; u.shield = sp.share; u.stance = 'hold'; u.order = { t: 'idle' }; u.wcd = [];
        s.splits.push(sp); say(w, u, 'SHE BREAKS', '#d8b8ff'); w.sfx('triptych', u.x, u.y, u.side);
      }
    }
    // ---- the Reliquary
    if (u.def.key === 's_reliquary' && !s.remakes.some(r => r.from === u.id)) {
      const e = w.units.filter(x => !x.dead && x.disabled && x.def.role === 'warship' && x.def.radius >= 13 && !x.immortal && REMADE[x.def.species] && !s.remakes.some(r => r.to === x.id) && D(u, x) < SOL.remake.range).sort((a, b) => D(u, a) - D(u, b))[0];
      if (e) { e.noTarget = true; s.remakes.push({ from: u.id, to: e.id, t: 0 }); }
    }
    if (u.def.key === 's_vessel') for (const a of w.units) if (!a.dead && a.side === u.side && a !== u && a.def.role === 'warship' && D(a, u) < SOL.chorus.range) a.hull = Math.min(a.def.hull, a.hull + SOL.chorus.heal * dt);
    if (u.def.key === 's_echo' && u.def !== DEFS.s_echo && T - (s.echo.get(u.id) ?? 0) > SOL.echo.keep) u.def = DEFS.s_echo;
  }
  // calls under way: get out of reach, freeze the Siren or kill her, and it breaks
  s.calls = s.calls.filter(c => {
    const a = w.get(c.from), b = w.get(c.to);
    if (!a || !b || b.disabled) return false;
    if (w.isFrozen(a) || D(a, b) > SOL.call.slip) { say(w, b, 'THE CALL IS BROKEN', '#9dffb0', 26); return false; }
    c.t += dt; if (c.t < SOL.call.warn) return true;
    s.turned.push({ id: b.id, by: a.id, home: b.side, until: T + SOL.call.dur, stance: b.stance, quiet: b.noTarget });
    w.tell(b.side, `${b.name} has been turned against us! Destroy the Siren to free her.`, 'bad', b);
    setSide(w, b, a.side); b.noTarget = true; b.stance = 'aggressive'; say(w, b, 'TURNED', '#ff82dc', 26); w.sfx('turned', b.x, b.y, a.side); return false;
  });
  s.turned = s.turned.filter(q => {
    const b = w.get(q.id); if (!b) return false;
    if (T < q.until && w.get(q.by) && !b.disabled) return true;
    setSide(w, b, q.home); b.noTarget = q.quiet; b.stance = q.stance; say(w, b, 'FREE AGAIN', '#9dffb0', 26); w.tell(q.home, `${b.name} is ours again.`, 'good', b); return false;
  });
  s.splits = s.splits.filter(p => {
    const h = w.get(p.heart), live = p.shards.map(i => w.get(i));
    if (!h) { for (const c of live) if (c) w.damage(c, 9999); return false; }   // break the heart and the shards go dark
    h.x = p.hx; h.y = p.hy;   // she keeps her place while the shards are out
    const t = w.get(p.target), L = live.filter((c): c is Unit => !!c);
    if (!p.back && (!t || t.disabled || T > p.until || L.length < 2)) p.back = true;
    p.caged = false;
    if (!p.back && t) {
      p.a += dt * 0.55; let inplace = 0;
      live.forEach((c, i) => {
        if (!c || w.isFrozen(c)) return; const a = p.a + i * TAU / 3, r = t.def.radius + SOL.split.ring;
        const d = go(c, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 150, dt); if (d < 12) inplace++;
        c.angle = Math.atan2(t.y - c.y, t.x - c.x); c.anchorX = c.x; c.anchorY = c.y;
      });
      if (inplace === 3) { p.caged = true; t.shield = Math.max(0, t.shield - SOL.split.drain * dt); t.lastHit = Math.max(t.lastHit, T - 1); }
    } else {
      let home = 0;
      live.forEach((c, i) => { if (!c || w.isFrozen(c)) return; const a = h.angle + [0, 2.5, -2.5][i]; if (go(c, h.x + Math.cos(a) * 11, h.y + Math.sin(a) * 11, 130, dt) < 3) home++; c.angle = a; });
      if (home === L.length) {
        const hull = h.hull + L.reduce((a, c) => a + c.hull, 0), sh = h.shield + L.reduce((a, c) => a + c.shield, 0);
        for (const c of L) c.dead = true;
        h.def = DEFS.s_triptych; h.hull = Math.min(h.def.hull, hull); h.shield = Math.min(h.def.shield, sh); h.wcd = h.def.weapons.map(() => 0.5); h.stance = 'aggressive';
        s.cd.set(h.id, SOL.split.cd); say(w, h, L.length === 3 ? 'WHOLE AGAIN' : 'WHOLE, BUT WEAKER', '#d8b8ff'); return false;
      }
    }
    return true;
  });
  s.remakes = s.remakes.filter(r => {
    const a = w.get(r.from), b = w.get(r.to); if (!b) return false;
    if (!a || !b.disabled || w.isFrozen(a)) { b.noTarget = false; return false; }
    r.t += dt; const mx = a.x + Math.cos(a.angle) * 5, my = a.y + Math.sin(a.angle) * 5;
    a.moving = false; if (go(b, mx, my, 40, dt) > 30) { r.t = Math.min(r.t, 2); return true; }
    if (r.t < SOL.remake.time) return true;
    const n = w.spawn(REMADE[b.def.species], a.side, a.x + Math.cos(a.angle) * 46, a.y + Math.sin(a.angle) * 46, a.angle);
    n.name = b.name; n.hull = n.def.hull * SOL.remake.hull; n.stance = 'aggressive'; b.dead = true; say(w, n, 'REMADE', '#ff82dc', 24); w.sfx('remade', n.x, n.y, n.side); return false;
  });
}
/** Inside a full cage a ship can barely move. */
export const caged = (w: World, id: number) => { const s = S.get(w); return !!s && s.splits.some(p => p.caged && p.target === id); };
export const turned = (w: World, id: number) => { const s = S.get(w); return s?.turned.find(q => q.id === id); };
