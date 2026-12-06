// Bot commander. Generic over side so it can also play the UESC (used for autoplay testing).
import { World, Unit } from './World';
import { DEFS, DIFFICULTY, MAPDATA, RESEARCH, type Side, type Difficulty } from './data';

const KEYS = {
  0: { light: 'c_escort', line: 'c_cruiser', carrier: 'c_carrier', colony: 'c_colony', freighter: 'c_freighter', support: 'c_hospital', heavy: '' },
  1: { light: 'k_raider', line: 'k_warbird', carrier: 'k_carrier', colony: 'k_colony', freighter: 'k_freighter', support: '', heavy: 'k_dread' },
} as const;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class BotAI {
  side: Side;
  diff: (typeof DIFFICULTY)[Difficulty];
  timer = 1;
  waves = 0;
  mission: { kind: 'attack' | 'defend' | 'capture'; x: number; y: number; ids: Set<number> } | null = null;
  squad: Set<number> = new Set(); // post-capture squad
  private enemy: Side;
  constructor(side: Side, difficulty: Difficulty) {
    this.side = side; this.diff = DIFFICULTY[difficulty]; this.enemy = side === 0 ? 1 : 0;
  }

  private q(w: World, key: string) { if (!w.canQueue(this.side, key)) w.queueBuild(this.side, key); }

  think(w: World, dt: number) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = this.diff.think;
    const side = this.side, K = KEYS[side as 0 | 1];
    const p = w.players[side];
    const home = w.starbase(side);
    if (!home) return;
    const mine = w.owned(side);
    const war = mine.filter(u => u.def.role === 'warship');
    const queued = (k: string) => p.queue.filter(q => q.key === k).length;
    const count = (k: string) => mine.filter(u => u.def.key === k).length + queued(k);

    // ---------------- economy
    const wantFreighters = this.diff.income > 1.2 ? 4 : 3;
    if (count(K.freighter) < wantFreighters && queued(K.freighter) === 0) this.q(w, K.freighter);
    // never let the economy die: an urgent freighter jumps the queue
    const liveFreighters = mine.filter(u => u.def.key === K.freighter).length;
    const fi = p.queue.findIndex(q => q.key === K.freighter);
    if (liveFreighters < 2 && fi > 0) { const [f] = p.queue.splice(fi, 1); p.queue.unshift(f); }
    const freePlanets = w.planets.map((pl, i) => ({ pl, i })).filter(o => o.pl.owner === 2);
    if (freePlanets.length && w.time > 50 && count(K.colony) === 0 && p.alloy > 600) this.q(w, K.colony);
    for (const c of mine.filter(u => u.def.colonist && u.order.t !== 'colonize')) {
      const best = freePlanets.sort((a, b) => dist(a.pl, c) - dist(b.pl, c))[0];
      if (best) w.issue([c.id], { t: 'colonize', planet: best.i }, false);
    }
    if (!p.rq) {
      const order = side === 1 ? ['colony', 'weapons', 'carrier', 'shields', 'mining', 'dread', 'academy1', 'academy2', 'academy3'] : ['colony', 'medical', 'weapons', 'carrier', 'shields', 'mining', 'academy1', 'academy2', 'academy3'];
      const avail = w.researchFor(side);
      const r = order.map(k => avail.find(x => x.key === k)).find(r => r && !p.research.has(r.key) && (!r.needs || p.research.has(r.needs)));
      if (r && p.lumen > r.lumen + 150 && p.alloy > r.alloy + 300) w.startResearch(side, r.key);
    }

    // ---------------- production
    const militaryQueued = p.queue.filter(q => DEFS[q.key].role === 'warship').length;
    if (militaryQueued < 2) {
      const lights = count(K.light), lines = count(K.line), carriers = count(K.carrier);
      let pick: string = K.light;
      const heavies = K.heavy ? count(K.heavy) : 9;
      if (K.heavy && w.time > 330 && heavies < 1 + Math.floor(w.time / 900) && lines >= 2 && p.alloy > 500 && p.lumen > 150) pick = K.heavy;
      else if (w.time > 280 && carriers < 1 + Math.floor(w.time / 900) && p.alloy > 1300 && p.lumen > 280) pick = K.carrier;
      else if (p.lumen >= 100 && lines < lights * 0.8 + 1) pick = K.line;
      if (K.support && count(K.support) < Math.floor(war.length / 5)) pick = K.support;
      if (!w.unlocked(side, pick)) pick = p.lumen >= 100 && w.unlocked(side, K.line) ? K.line : K.light;
      this.q(w, pick);
    }

    // ---------------- military
    // retreat badly damaged ships
    for (const u of war) {
      if (!u.retreating && (u.hull < u.def.hull * 0.25 || w.isDry(u)) && dist(u, home) > 220) {
        u.retreating = true;
        w.issue([u.id], { t: 'move', x: home.x + (side === 0 ? 60 : -60), y: home.y + (Math.random() - 0.5) * 80 }, false);
      }
    }
    const healthy = war.filter(u => !u.retreating);
    // threats to our assets
    const assets: { x: number; y: number }[] = [home, ...w.planets.filter(pl => pl.owner === side), ...mine.filter(u => u.def.key === 'n_post')];
    let threat: Unit | undefined;
    for (const e of w.units) {
      if (e.side !== this.enemy || e.def.role === 'fighter' || !w.visibleTo(side, e)) continue;
      if (assets.some(a => dist(a, e) < 300)) { threat = e; break; }
    }
    if (threat && (!this.mission || this.mission.kind !== 'defend')) {
      const near = healthy.filter(u => dist(u, threat!) < 700);
      if (near.length) {
        this.mission = { kind: 'defend', x: threat.x, y: threat.y, ids: new Set(near.map(u => u.id)) };
        w.issue(near.map(u => u.id), { t: 'amove', x: threat.x, y: threat.y }, false);
      }
    }
    if (this.mission?.kind === 'defend' && !threat) this.mission = null;

    // early post grab
    const post = w.units.find(u => u.def.key === 'n_post');
    if (post && post.side !== side && w.time > 15) {
      this.squad = new Set([...this.squad].filter(id => w.get(id)));
      if (this.squad.size < 2 && (!this.mission || this.mission.kind !== 'attack')) {
        const pool = healthy.filter(u => !this.squad.has(u.id) && u.def.key === K.light && (!this.mission || !this.mission.ids.has(u.id)));
        for (const u of pool.slice(0, 2 - this.squad.size)) this.squad.add(u.id);
      }
      if (this.squad.size) w.issue([...this.squad], { t: 'amove', x: post.x + (side === 0 ? -30 : 30), y: post.y }, false);
    } else this.squad.clear();

    // attack waves
    const value = healthy.reduce((a, u) => a + u.def.cost.alloy, 0);
    const threshold = 1100 * Math.pow(this.diff.grow, this.waves);
    if (!this.mission && w.time > this.diff.firstAttack && value >= threshold) {
      const ePost = w.units.find(u => u.def.key === 'n_post' && u.side === this.enemy);
      const ePlanets = w.planets.filter(pl => pl.owner === this.enemy);
      const eHome = w.starbase(this.enemy)!;
      let tgt: { x: number; y: number } = eHome;
      if (this.waves < 3) {
        if (ePost) tgt = ePost;
        else if (ePlanets.length) tgt = ePlanets.sort((a, b) => dist(a, home) - dist(b, home))[0];
      }
      const ids = healthy.filter(u => !this.squad.has(u.id)).map(u => u.id);
      this.mission = { kind: 'attack', x: tgt.x, y: tgt.y, ids: new Set(ids) };
      w.issue(ids, { t: 'amove', x: tgt.x, y: tgt.y }, false);
      this.waves++;
      if (side === 1) w.log(this.waves === 1 ? 'Long-range sensors: a Kharr strike group is moving out!' : 'Another Kharr attack wave is inbound.', 'alert');
    }
    if (this.mission?.kind === 'attack') {
      const alive = [...this.mission.ids].map(id => w.get(id)).filter((u): u is Unit => !!u && !u.retreating);
      if (alive.length === 0) this.mission = null;
      else {
        // keep pushing; once the objective area is clear, go for the next target
        const idle = alive.filter(u => u.order.t === 'idle');
        if (idle.length === alive.length) {
          const eHome = w.starbase(this.enemy)!;
          this.mission.x = eHome.x; this.mission.y = eHome.y;
          w.issue(alive.map(u => u.id), { t: 'amove', x: eHome.x, y: eHome.y }, false);
        }
        if (side === 1) {
          const engaged = alive.filter(u => u.target >= 0).length;
          if (engaged >= 4) w.warCry(side);
        }
        if (alive.length <= 1 && this.waves > 0) { w.issue(alive.map(u => u.id), { t: 'move', x: home.x, y: home.y }, false); this.mission = null; }
      }
    }
    // gather idle ships at a rally point in front of the base
    const rally = { x: home.x + (side === 0 ? 140 : -140), y: home.y };
    const busy = new Set<number>([...(this.mission?.ids ?? []), ...this.squad]);
    const loiter = healthy.filter(u => !busy.has(u.id) && u.order.t === 'idle' && dist(u, rally) > 90);
    if (loiter.length) w.issue(loiter.map(u => u.id), { t: 'move', x: rally.x, y: rally.y }, false);
    void MAPDATA;
  }
}
