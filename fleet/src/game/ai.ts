// Bot commander. Works for any species and any side, so bots can be enemies or allies (and can play side 0 for autoplay tests).
import { World, Unit } from './World';
import { DEFS, missing, DIFFICULTY, NEUTRAL, SPECIALS, WORLD, type Side, type Difficulty } from './data';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class BotAI {
  side: Side;
  diff: (typeof DIFFICULTY)[Difficulty];
  timer = 1;
  waves = 0;
  mission: { kind: 'attack' | 'defend'; x: number; y: number; ids: Set<number>; enemy: Side; siegeFrom?: number; ehp0?: number } | null = null;
  nextWave = 0;
  private pick = { wave: -1, side: -1 as Side }; // who this wave is for, when two enemies are equally near
  squad: Set<number> = new Set(); // trading-post squad
  constructor(side: Side, difficulty: Difficulty) {
    this.side = side; this.diff = DIFFICULTY[difficulty];
    this.timer = 0.5 + side * 0.37;
  }

  private q(w: World, key: string) {
    const sp = w.players[this.side].sp, mix = key === sp.keys.light ? sp.lights : key === sp.keys.line ? sp.lines : undefined;
    if (mix) { const m = mix.filter(k => w.unlocked(this.side, k)); key = m[Math.floor(Math.random() * m.length)] ?? key; }
    if (key && !w.canQueue(this.side, key)) w.queueBuild(this.side, key); }

  /** The enemy we fight next: the nearest live hostile starbase. When two are about as near as each other (three-way maps),
   *  pick one by chance for each wave, so that the other fleets don't always pile on to the same one. */
  private enemyBase(w: World, home: Unit) {
    const near = w.players.filter(p => !p.defeated && w.hostile(this.side, p.side)).map(p => w.starbase(p.side)).filter((b): b is Unit => !!b).sort((a, b) => dist(a, home) - dist(b, home));
    const even = near.filter(b => dist(b, home) < dist(near[0], home) * 1.4);
    if (even.length < 2) return near[0];
    if (this.pick.wave !== this.waves || !even.some(b => b.side === this.pick.side)) this.pick = { wave: this.waves, side: even[Math.floor(Math.random() * even.length)].side };
    return even.find(b => b.side === this.pick.side);
  }

  think(w: World, dt: number) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = this.diff.think * (0.7 + Math.random() * 0.6);
    const side = this.side;
    const p = w.players[side];
    if (p.defeated) return;
    const K = p.sp.keys;
    const home = w.starbase(side);
    if (!home) return;
    const mine = w.owned(side);
    const war = mine.filter(u => u.def.role === 'warship' && !u.disabled);
    const queued = (k: string) => p.queue.filter(q => q.key === k).length;
    const count = (k: string) => mine.filter(u => u.def.key === k).length + queued(k);
    const toMid = Math.atan2(WORLD.h / 2 - home.y, WORLD.w / 2 - home.x);

    // ---------------- economy
    const wantFreighters = this.diff.income > 1.2 ? 4 : 3;
    if (count(K.freighter) < wantFreighters && queued(K.freighter) === 0) this.q(w, K.freighter);
    // never let the economy die: an urgent freighter jumps the queue
    const liveFreighters = mine.filter(u => u.def.cargo && !u.disabled).length;
    const fi = p.queue.findIndex(q => q.key === K.freighter);
    if (liveFreighters < 2 && fi > 0) { const [f] = p.queue.splice(fi, 1); p.queue.unshift(f); }
    const freePlanets = w.planets.map((pl, i) => ({ pl, i })).filter(o => o.pl.owner === NEUTRAL);
    if (freePlanets.length && w.time > 50 && count(K.colony) === 0 && p.alloy > 600 && w.unlocked(side, K.colony)) this.q(w, K.colony);
    for (const c of mine.filter(u => u.def.colonist && u.order.t !== 'colonize')) {
      const best = freePlanets.sort((a, b) => dist(a.pl, c) - dist(b.pl, c))[0];
      if (best) w.issue([c.id], { t: 'colonize', planet: best.i }, false);
    }
    if (!p.rq) {
      const order = ['colony', 'weapons', 'medical', 'carrier', 'rail', 'calling', 'shields', 'mining', 'dread', 'proto', 'academy1', 'academy2', 'heavy', 'academy3'];
      const avail = w.researchFor(side);
      const r = order.map(k => avail.find(x => x.key === k)).find(r => r && !p.research.has(r.key) && !missing(r, p.research));
      if (r && p.lumen > r.lumen + 150 && (r.alloy === 0 ? p.alloy >= 0 : p.alloy > r.alloy + 300)) w.startResearch(side, r.key);
      // flush with Lumen but short of Alloy: spend it on an upgrade that needs no Alloy
      else if (p.lumen > 600 && p.alloy < 200) { const up = avail.find(x => !x.alloy && !p.research.has(x.key) && !missing(x, p.research) && p.lumen >= x.lumen); if (up) w.startResearch(side, up.key); }
    }

    // ---------------- production
    const militaryQueued = p.queue.filter(q => DEFS[q.key].role === 'warship').length;
    if (militaryQueued < 2) {
      const many = (ks: string[]) => ks.reduce((a, k) => a + count(k), 0), lights = many(p.sp.lights ?? [K.light]), [line2, line3] = ['proto', 'heavy'].map(k => w.unlockOf(side, k)), lines = many(p.sp.lines ?? [K.line]) + (line2 ? count(line2) : 0) + (line3 ? count(line3) : 0), carriers = count(K.carrier);
      let pick: string = K.light;
      const heavies = K.heavy ? count(K.heavy) : 9;
      if (K.heavy && w.unlocked(side, K.heavy) && w.time > 300 && heavies < 1 + Math.floor(w.time / 800) && lines >= 2 && p.alloy > 500 && p.lumen > 150) pick = K.heavy;
      else if (w.unlocked(side, K.carrier) && w.time > 280 && carriers < 1 + Math.floor(w.time / 900) && p.alloy > 1300 && p.lumen > 280) pick = K.carrier;
      else if (p.lumen >= 100 && lines < lights * 0.8 + 1) pick = K.line;
      // the best cruiser class the bot has researched and can comfortably pay for
      if (pick === K.line) { if (line3 && w.unlocked(side, line3) && p.lumen > 380 && p.alloy > 700) pick = line3; else if (line2 && w.unlocked(side, line2) && p.lumen > 240 && p.alloy > 500) pick = line2; }
      if (K.support && w.unlocked(side, K.support) && count(K.support) < Math.floor(war.length / 5)) pick = K.support;
      if (!w.unlocked(side, pick)) pick = p.lumen >= 100 && w.unlocked(side, K.line) ? K.line : K.light;
      this.q(w, pick);
    }

    // ---------------- military
    // retreat badly damaged ships
    for (const u of war) {
      if (!u.retreating && (u.hull < u.def.hull * 0.25 || w.isDry(u)) && dist(u, home) > 220) {
        u.retreating = true;
        w.issue([u.id], { t: 'move', x: home.x + Math.cos(toMid) * 60, y: home.y + Math.sin(toMid) * 60 + (Math.random() - 0.5) * 80 }, false);
      }
    }
    const healthy = war.filter(u => !u.retreating);
    // threats to our assets
    const assets: { x: number; y: number }[] = [home, ...w.planets.filter(pl => pl.owner === side), ...mine.filter(u => u.def.key === 'n_post')];
    let threat: Unit | undefined, td = 300;   // the one closest to something of ours, not just the first in the list
    for (const e of w.units) {
      if (!w.hostile(side, e.side) || e.def.role !== 'warship' || e.disabled || !w.visibleTo(side, e)) continue;
      for (const a of assets) { const d = dist(a, e); if (d < td) { td = d; threat = e; } }
    }
    if (threat && (!this.mission || this.mission.kind !== 'defend')) {
      const near = healthy.filter(u => dist(u, threat!) < 700);
      if (near.length) {
        this.mission = { kind: 'defend', x: threat.x, y: threat.y, ids: new Set(near.map(u => u.id)), enemy: threat.side };
        w.issue(near.map(u => u.id), { t: 'amove', x: threat.x, y: threat.y }, false);
      }
    }
    if (this.mission?.kind === 'defend' && !threat) this.mission = null;

    // ---------------- superweapon
    if (w.superReady(side)) {
      if (!w.superNeedsTarget(side)) {
        if (p.sp.superweapon === 'reprise') { if ((p.fallen ?? []).filter(f => w.time - f.t < SPECIALS.reprise.back).reduce((a, f) => a + DEFS[f.key].cmd, 0) >= 6) w.castSuper(side); }
        else if (healthy.filter(u => u.target >= 0).length >= 4) w.castSuper(side);
      } else {
        // the densest visible clump of enemy warships, ideally near our assets or our fleet
        let best: Unit | undefined, bestN = 0;
        const R = p.sp.superweapon === 'barrage' ? SPECIALS.barrage.radius : SPECIALS.snare.radius;
        for (const e of w.units) {
          if (!w.hostile(side, e.side) || e.def.role !== 'warship' || e.disabled || !w.visibleTo(side, e)) continue;
          let n = 0;
          for (const o of w.units) if (w.hostile(side, o.side) && o.def.role === 'warship' && dist(o, e) < R) n += o.def.cmd;
          // don't shell our own ships
          if (p.sp.superweapon === 'barrage' && w.units.some(o => w.allied(side, o.side) && o.ship && dist(o, e) < R)) n = 0;
          if (n > bestN) { bestN = n; best = e; }
        }
        if (best && bestN >= 5) w.castSuper(side, best.x, best.y);
      }
    }

    // ---------------- crews: rescue our derelicts, board the enemy's
    for (const d of w.units) {
      if (!d.disabled || !d.ship || d.def.cmd < 1) continue;
      const own = w.allied(side, d.side) && d.side === side;
      const theirs = w.hostile(side, d.side);
      if (!own && !theirs) continue;
      if (theirs && d.shield > w.maxShield(d) * 0.1) continue;
      if (w.units.some(u => u.side === side && u.order.t === 'transfer' && u.order.id === d.id)) continue;
      const helper = war.filter(u => u.crew > 50 && u.transferCd <= 0 && dist(u, d) < 400 && u.order.t !== 'transfer').sort((a, b) => dist(a, d) - dist(b, d))[0];
      if (helper) w.issue([helper.id], { t: 'transfer', id: d.id }, false);
    }

    // ---------------- grab the nearest trading post we don't hold
    const post = w.units.filter(u => u.def.key === 'n_post' && !w.allied(side, u.side)).sort((a, b) => dist(a, home) - dist(b, home))[0];
    if (post && w.time > 15 && dist(post, home) < Math.max(WORLD.w, WORLD.h) * 0.75) {
      this.squad = new Set([...this.squad].filter(id => w.get(id) && !w.get(id)!.disabled));
      const want = post.side === NEUTRAL ? 2 : 4;
      if (this.squad.size < want && (!this.mission || this.mission.kind !== 'attack')) {
        const pool = healthy.filter(u => !this.squad.has(u.id) && ((p.sp.lights ?? [K.light]).includes(u.def.key) || this.squad.size >= 2) && (!this.mission || !this.mission.ids.has(u.id)));
        for (const u of pool.slice(0, want - this.squad.size)) this.squad.add(u.id);
      }
      const idle = [...this.squad].filter(id => { const u = w.get(id)!; return !(u.order.t === 'seize' && u.order.id === post.id); });
      if (idle.length) w.issue(idle, { t: 'seize', id: post.id }, false);
    } else this.squad.clear();

    // attack waves
    const value = healthy.reduce((a, u) => a + u.def.cost.alloy, 0);
    const threshold = 1100 * Math.pow(this.diff.grow, this.waves);
    const eHome = this.enemyBase(w, home);
    if (!this.mission && eHome && w.time > this.diff.firstAttack && w.time > this.nextWave && value >= threshold) {
      const ePost = w.units.find(u => u.def.key === 'n_post' && u.side === eHome.side);
      const ePlanets = w.planets.filter(pl => pl.owner === eHome.side);
      let tgt: { x: number; y: number } = eHome;
      if (this.waves < 3) {
        if (ePost) tgt = ePost;
        else if (ePlanets.length) tgt = ePlanets.sort((a, b) => dist(a, home) - dist(b, home))[0];
      }
      const ids = healthy.filter(u => !this.squad.has(u.id)).map(u => u.id);
      this.mission = { kind: 'attack', x: tgt.x, y: tgt.y, ids: new Set(ids), enemy: eHome.side };
      w.issue(ids, { t: 'amove', x: tgt.x, y: tgt.y }, false);
      this.waves++;
      w.tell(eHome.side, this.waves === 1 ? `Long-range sensors: a ${p.sp.adj} strike group is moving out!` : `Another ${p.sp.adj} attack wave is inbound.`, 'alert');
      for (const V of w.humans) if (V !== side && w.allied(V, side)) w.tell(V, `Our ${p.sp.adj} allies are launching an attack on the ${w.adj(eHome.side)}.`, 'info');
    }
    if (this.mission?.kind === 'attack') {
      const alive = [...this.mission.ids].map(id => w.get(id)).filter((u): u is Unit => !!u && !u.retreating && !u.disabled && u.side === side);
      if (alive.length === 0) this.mission = null;
      else {
        // keep pushing; once the objective area is clear, go for the enemy starbase (or the next one)
        const idle = alive.filter(u => u.order.t === 'idle');
        if (idle.length === alive.length) {
          const next = w.starbase(this.mission.enemy) ?? eHome;
          if (next) {
            this.mission.x = next.x; this.mission.y = next.y; this.mission.enemy = next.side;
            w.issue(alive.map(u => u.id), { t: 'amove', x: next.x, y: next.y }, false);
          } else this.mission = null;
        }
        if (this.mission && alive.length <= 1 && this.waves > 0) { w.issue(alive.map(u => u.id), { t: 'move', x: home.x, y: home.y }, false); this.mission = null; }
        // a siege that isn't working (no carrier to rearm, or the starbase holds) is called off, so the fleet doesn't camp at the gates
        const base = this.mission ? w.starbase(this.mission.enemy) : undefined;
        if (this.mission && base) {
          const atGates = alive.filter(u => Math.hypot(u.x - base.x, u.y - base.y) < 340).length;
          const ehp = base.hull + base.shield;
          if (atGates >= Math.ceil(alive.length / 2)) { if (this.mission.siegeFrom === undefined) { this.mission.siegeFrom = w.time; this.mission.ehp0 = ehp; } }
          else this.mission.siegeFrom = undefined;
          const since = this.mission.siegeFrom !== undefined ? w.time - this.mission.siegeFrom : 0;
          const done = (this.mission.ehp0 ?? ehp) - ehp;
          const eta = done > 1 ? since * ehp / done : Infinity;   // seconds left to break the starbase at this rate
          const dry = alive.filter(u => w.isDry(u)).length >= alive.length / 2;
          if ((since > 60 && eta > 150) || (since > 30 && dry && eta > 60)) {
            w.issue(alive.map(u => u.id), { t: 'move', x: home.x + Math.cos(toMid) * 140, y: home.y + Math.sin(toMid) * 140 }, false);
            w.tell(this.mission.enemy, `The ${p.sp.adj} fleet is pulling back from ${base.name} to regroup.`, 'good', base);
            this.mission = null;
            this.nextWave = w.time + 75;
          }
        }
      }
    }
    // gather idle ships at a rally point in front of the base
    const rally = { x: home.x + Math.cos(toMid) * 140, y: home.y + Math.sin(toMid) * 140 };
    const busy = new Set<number>([...(this.mission?.ids ?? []), ...this.squad]);
    const loiter = healthy.filter(u => !busy.has(u.id) && u.order.t === 'idle' && dist(u, rally) > 90);
    if (loiter.length) w.issue(loiter.map(u => u.id), { t: 'move', x: rally.x, y: rally.y }, false);
  }
}
