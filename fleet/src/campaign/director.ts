// The mission runtime. A mission is an async script that awaits game events ("until the Resolute reaches the
// beacon"), talks over comms, sets objectives and moves the camera. The Director runs it beside the battle.
import { isNav, type Session, type Mark } from '../game/Session';
import type { World, Unit } from '../game/World';
import { DEFS, type Side } from '../game/data';
import { MissionUI, CAST, type ObjView } from './ui';
import { audio, type MusicKind } from '../audio/audio';
import { openCrewFrame } from '../hud/hud';

export interface Objective extends ObjView { }
export interface EndResult { win: boolean; reason: string; stars: number; objectives: Objective[] }

/** Thrown into a waiting script when the mission is over, so it stops quietly. */
class Over extends Error { }

export class Director {
  s: Session; w: World; ui: MissionUI;
  over = false;
  flags: Record<string, number | boolean | string> = {};
  objs: Objective[] = [];
  private objSeq = 0;
  private waits: { pred: () => boolean; res: () => void; rej: (e: Error) => void }[] = [];
  private watches: { pred: () => boolean; reason: string }[] = [];
  private everys: ((dt: number) => void)[] = [];
  private lastT = 0;
  realTime = 0;
  timer: { end: number; label: string } | null = null;
  private skipping = false;
  onEnd: (r: EndResult) => void = () => {};

  constructor(s: Session) {
    this.s = s; this.w = s.world;
    this.ui = new MissionUI();
    this.ui.onSkip = () => { this.skipping = true; this.ui.clearComms(); (document.querySelector('#story.show .skip') as HTMLElement | null)?.click(); };   // a story scene played mid-mission sits under the Skip scene button
    s.director = this;
    document.body.classList.add('mission');
  }
  destroy() {
    this.over = true;
    for (const w of this.waits) w.rej(new Over());
    this.waits = [];
    this.ui.destroy();
    audio.loop('scan', false);
    this.s.locked = false; this.s.helm = null; this.s.painter = null;
    document.body.classList.remove('mission', 'simview', 'helm');
  }
  /** The Academy's command simulator: a SIMULATION tag and holographic tint (body.simview). */
  simView(on: boolean) { document.body.classList.toggle('simview', on); }

  tick(realDt: number) {
    if (this.over) { this.ui.tick(realDt); return; }
    this.realTime += realDt;
    const dt = Math.max(0, this.w.time - this.lastT); this.lastT = this.w.time;
    if (dt > 0) for (const f of this.everys) f(dt);
    // a mission that starts with no economy gets one when it gains a starbase mid-mission (2.02: capturing Deepwatch)
    if (document.body.classList.contains('noeco') && this.w.starbase(this.s.me)) document.body.classList.remove('noeco');
    for (const wt of this.watches) if (wt.pred()) { this.fail(wt.reason); return; }
    if (this.timer) {
      const left = Math.max(0, this.timer.end - this.w.time);
      this.ui.timerText = `${this.timer.label} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      if (Math.floor(left * 10) % 10 === 0) this.refreshObjectives();
    } else if (this.ui.timerText) { this.ui.timerText = ''; this.refreshObjectives(); }
    const ready = this.waits.filter(x => x.pred());
    if (ready.length) { this.waits = this.waits.filter(x => !ready.includes(x)); for (const r of ready) r.res(); }
    this.ui.tick(realDt);
  }

  // ---------------------------------------------------------------- waiting
  until(pred: () => boolean): Promise<void> {
    if (this.over) return Promise.reject(new Over());
    if (pred()) return Promise.resolve();
    return new Promise((res, rej) => this.waits.push({ pred, res, rej }));
  }
  /** Wait this many seconds of battle time (pauses with the game). */
  wait(sec: number) { const t = this.w.time + sec; return this.until(() => this.w.time >= t); }
  /** Wait real seconds (cutscenes keep moving even if the battle is slowed). */
  waitReal(sec: number) { const t = this.realTime + sec; return this.until(() => this.realTime >= t || (this.skipping && this.s.locked)); }
  every(fn: (dt: number) => void) { this.everys.push(fn); }
  /** Fail the mission the moment this becomes true. */
  failIf(pred: () => boolean, reason: string) { this.watches.push({ pred, reason }); }
  /** A named ship the mission can't do without. */
  hero(u: Unit, label = u.name, reason?: string) { const id = u.id; this.keyShip(u); this.failIf(() => { if (this.released.has(id)) return false; const x = this.w.get(id); return !x || x.disabled; }, reason ?? `${label} has been lost.`); }
  /** A ship whose fights sound red alert (heroes are key ships too). */
  keyShip(u: Unit) { (this.w.alertKeys ??= new Set()).add(u.id); }
  /** Ships that left the battle on purpose (docked, jumped out): no longer a reason to fail. */
  released = new Set<number>();

  // ---------------------------------------------------------------- talking
  /** A comms line; resolves once it has been read. In a skipped cutscene, lines are dropped. */
  say(who: string, text: string, hold?: number): Promise<void> {
    if (this.over) return Promise.reject(new Over());
    if (this.skipping && document.body.classList.contains('cine')) return Promise.resolve();
    this.logComms(who, text);
    return this.ui.say(who, text, hold).then(() => { if (this.over) throw new Over(); });
  }
  /** Every comms line is kept in the captain's log (J), so a missed line can be read again (review 2026-12-14). */
  private logComms(who: string, text: string) { const sp = CAST[who]; const name = sp ? sp.name : who ? who.toUpperCase() : ''; this.w.log(name ? `${name}: ${text}` : text, 'comms'); }
  async talk(lines: [string, string][]) { for (const [w, t] of lines) await this.say(w, t); }
  /** Comms that don't hold the script up. */
  radio(who: string, text: string) { this.say(who, text).catch(() => {}); }
  chatter(lines: [string, string][]) { this.talk(lines).catch(() => {}); }
  prompt(html: string | null, hl?: string) { this.ui.prompt(html, hl); }

  /** A big button at the bottom centre of the view, for a moment the player chooses (3.01's Strike). Null takes it away. */
  action(label: string | null, note = '', onClick: () => void = () => {}) { this.ui.action(label, note, onClick); }

  /** Ask the player something, with a clock in battle seconds. -1: no answer in time. */
  async ask(from: string, question: string, opts: string[], sec: number): Promise<number> {
    if (this.over) throw new Over();
    const c = this.ui.choice(from, question, opts), t0 = this.w.time;
    let ans: number | null = null;
    void c.done.then(i => { ans = i; });
    this.until(() => { const k = 1 - (this.w.time - t0) / sec; if (ans === null) c.clock(k); return ans !== null || k <= 0; }).then(() => { if (ans === null) c.close(-1); }).catch(() => c.close(-1));
    const i = await c.done;
    if (this.over) throw new Over();
    return i;
  }

  // ---------------------------------------------------------------- objectives
  objective(id: string, text: string, optional = false) {
    if (this.over) return;
    const o = this.objs.find(x => x.id === id);
    const seq = ++this.objSeq;
    if (o) { o.text = text; o.state = 'active'; o.seq = seq; } else this.objs.push({ id, text, state: 'active', optional, fresh: true, seq });
    this.refreshObjectives();
  }
  complete(id: string) { if (this.over) return; const o = this.objs.find(x => x.id === id); if (o && o.state === 'active') { o.state = 'done'; o.fresh = true; this.w.log(`Objective complete: ${o.text}`, 'good'); } this.refreshObjectives(); }
  failObj(id: string) { const o = this.objs.find(x => x.id === id); if (o && o.state === 'active') { o.state = 'failed'; o.fresh = true; } this.refreshObjectives(); }
  count(id: string, c: string) { const o = this.objs.find(x => x.id === id); if (o && o.count !== c) { o.count = c; this.refreshObjectives(); } }
  isDone(id: string) { return this.objs.find(x => x.id === id)?.state === 'done'; }
  refreshObjectives() { this.ui.objectives(this.objs); }

  // ---------------------------------------------------------------- map
  mark(m: Mark) { this.unmark(m.id); this.s.marks.push(m); return m; }
  unmark(id: string) { this.s.marks = this.s.marks.filter(m => m.id !== id); }
  getMark(id: string) { return this.s.marks.find(m => m.id === id); }
  spawn(key: string, side: Side, x: number, y: number, angle = 0, name?: string, warp = false) {
    const u = this.w.spawn(key, side, x, y, angle);
    if (name) u.name = name;
    else if (DEFS[key].crewless) u.name = 'Unknown contact';
    u.anchorX = x; u.anchorY = y;
    if (warp) { this.mark({ id: 'warp' + u.id, kind: 'warp', x, y, r: 0, t0: this.w.time, unit: u.id }); this.w.onSfx?.('ready', x, y, side); }
    return u;
  }
  near(u: Unit | undefined, x: number, y: number, r: number) { return !!u && !u.dead && Math.hypot(u.x - x, u.y - y) <= r; }
  alive(ids: number[]) { return ids.map(i => this.w.get(i)).filter((u): u is Unit => !!u); }
  order(ids: number[], o: Parameters<World['issue']>[1]) { this.w.issue(ids, o, false); }

  // ---------------------------------------------------------------- camera and cutscenes
  camera(x: number, y: number, dur = 1.5, zoom?: number) { if (this.skipping && this.s.locked) dur = 0.05; this.s.glide = { x, y, dur, zoom }; return this.waitReal(dur); }
  cinema(on: boolean, caption?: string) {
    this.ui.cinema(on);
    this.s.locked = on;
    this.skipping = false;
    if (on) { this.s.clearSelection(); this.s.mode = 'none'; this.prompt(null); }
    this.ui.captionText(caption ?? null);
  }
  get skipped() { return this.skipping; }
  private beatChain: Promise<void> = Promise.resolve();
  /** A story beat as a short cutscene: the battle pauses, the bars come down, the camera visits `at`,
   *  the lines play, and the camera comes back to where the player was. Beats queue, never overlap. */
  beat(caption: string, lines: [string, string][], at?: { x: number; y: number } | null, zoom?: number): Promise<void> {
    const run = async () => {
      if (this.over) return;
      const back = { x: this.s.view.x + this.s.view.w / 2, y: this.s.view.y + this.s.view.h / 2, z: this.s.view.zoom };
      const was = this.w.paused, sel = [...this.s.selected]; this.w.paused = true;
      this.cinema(true, caption);
      const peek = at ? { x: at.x, y: at.y, r: 440, side: this.w.me } : null;
      if (peek) { this.w.peeks.push(peek); this.w.computeVis(true); }
      try {
        if (at) await this.camera(at.x, at.y, 1.4, zoom);
        for (const [who, text] of lines) await this.say(who, text);
        await this.waitReal(0.3);
        if (at) await this.camera(back.x, back.y, 1.2, zoom ? back.z : undefined);
      } finally {
        if (peek) { this.w.peeks = this.w.peeks.filter(k => k !== peek); this.w.computeVis(true); }
        if (!this.over) { this.cinema(false); if (!was) this.w.paused = false; this.s.select(sel.filter(id => this.w.get(id))); }
      }
    };
    const p = this.beatChain.then(run);
    this.beatChain = p.catch(() => {});
    return p;
  }
  /** Fire-and-forget beat, for use inside every() callbacks. */
  /** An on-foot section (v0.26.12): the world waits while the captain walks the ship, then the battle goes on. */
  async walk(mode: 'b101' | 'b504'): Promise<{ done: boolean; seen: number }> {
    if (this.over) throw new Over();
    const was = this.w.paused; this.w.paused = true;
    const prev: MusicKind = audio.musicKind;
    audio.music(mode === 'b504' ? 'cine_mars' : 'crew');
    try { return await openCrewFrame(mode); } finally {
      if (!this.over) { if (!was) this.w.paused = false; if (prev !== 'none') audio.music(prev); }
    }
  }
  beatLater(caption: string, lines: [string, string][], at?: { x: number; y: number } | null, zoom?: number) { this.beat(caption, lines, at, zoom).catch(() => {}); }

  // ---------------------------------------------------------------- the end
  win(stars: number, reason: string) { this.end({ win: true, reason, stars, objectives: this.objs }); }
  fail(reason: string) {
    if (this.over) return;
    for (const o of this.objs) if (o.state === 'active' && !o.optional) o.state = 'failed';
    this.end({ win: false, reason, stars: 0, objectives: this.objs });
  }
  private end(r: EndResult) {
    if (this.over) return;
    this.over = true;
    this.timer = null;
    this.prompt(null);
    this.ui.cinema(false); this.ui.panel(null);
    this.s.locked = false; this.s.helm = null;
    this.w.winner = r.win ? this.w.players[this.s.me].team : -2;
    for (const w of this.waits) w.rej(new Over());
    this.waits = [];
    this.w.log(r.win ? 'Mission complete.' : `Mission failed: ${r.reason}`, r.win ? 'good' : 'bad');
    this.onEnd(r);
  }
  /** Run a script; a finished mission stops it quietly. */
  run(script: (d: Director) => Promise<void>) {
    script(this).catch(e => { if (!(e instanceof Over)) console.error('mission script', e); });
    this.superBeat().catch(() => {});
    this.xoAdvice();
    this.navGuide();
  }
  /** Navigation help (Dave, v0.29), for places the player must fly to (nav marks):
   *  - fly-over (everyone): a new place to fly to that is off screen gets a 2 s camera glide there and back;
   *  - edge hint (when the ship compass is off): if the fleet makes no headway for 45 s while the place is off
   *    screen, an arrow on the screen edge points to it and the first officer says where it is. */
  private navGuide() {
    const s = this.s, w = this.w, me = s.me;
    const key = (m: Mark) => m.unit !== undefined ? `${m.id}#${m.unit}` : `${m.id}@${Math.round(m.x)},${Math.round(m.y)}`;
    const onScreen = (m: Mark, pad = 0) => { const v = s.view; return m.x > v.x - pad && m.x < v.x + v.w + pad && m.y > v.y - pad && m.y < v.y + v.h + pad; };
    const fleet = () => w.units.filter(u => !u.dead && u.side === me && u.ship && (u.def.role === 'warship' || u.def.role === 'support'));
    const centre = (us: Unit[]) => us.length ? { x: us.reduce((a, u) => a + u.x, 0) / us.length, y: us.reduce((a, u) => a + u.y, 0) / us.length } : { x: s.view.x + s.view.w / 2, y: s.view.y + s.view.h / 2 };
    const navs = () => s.marks.filter(isNav);
    const busy = () => this.over || s.locked || document.body.classList.contains('cine') || !!document.querySelector('#story.show');
    const seen = new Set<string>();
    let pending: Mark | null = null, flying = false;
    let track: { key: string; best: number; since: number; hinted: boolean } | null = null;
    const DIRS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    const voice = () => {
      const sp = w.players[me].sp.id;
      return sp === 'kharr' ? 'vessa' : sp === 'mars' ? 'sensors' : sp === 'fang' ? 'nico' : s.setup.mission?.startsWith('A.') ? 'okafor' : 'xo';
    };
    const fly = async (m: Mark) => {
      flying = true;
      let skip = false;
      const stop = (e: Event) => { if (e instanceof KeyboardEvent && e.code !== 'Space' && e.code !== 'Escape') return; skip = true; };
      addEventListener('pointerdown', stop, true); addEventListener('keydown', stop, true);
      try {
        const back = { x: s.view.x + s.view.w / 2, y: s.view.y + s.view.h / 2 };
        this.ui.captionText(`NEW OBJECTIVE · ${(m.label ?? 'NAV POINT').toUpperCase()}`);
        s.glide = { x: m.x, y: m.y, dur: 0.8 };
        const t0 = this.realTime;
        await this.until(() => this.realTime >= t0 + 2.4 || skip || busy());
        if (!busy()) { this.ui.captionText(null); s.glide = { x: back.x, y: back.y, dur: skip ? 0.25 : 0.7 }; }
      } finally {
        removeEventListener('pointerdown', stop, true); removeEventListener('keydown', stop, true);
        if (!s.locked) this.ui.captionText(null);
        flying = false;
      }
    };
    this.every(() => {
      if (this.over) return;
      const ns = navs(), us = fleet(), c = centre(us);
      // 1. fly-over to a new place that is off screen
      const isNew = ns.filter(m => !seen.has(key(m))), fresh = isNew.filter(m => !m.noFly);
      for (const m of isNew) seen.add(key(m));
      if (fresh.length && !fresh.some(m => onScreen(m, -40))) pending = fresh.reduce((a, b) => Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? b : a);
      if (pending && !flying && !busy() && w.time > 1.5) {
        const m = pending; pending = null;
        if (s.marks.includes(m) && !onScreen(m, -40)) fly(m).catch(() => {});
      }
      // 2. edge hint when the player is slow to get there (compass off only)
      if (s.compassOn() || !ns.length || !us.length) { s.navHint = null; track = null; return; }
      const tgt = ns.reduce((a, b) => Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? b : a);
      const d = Math.min(...us.map(u => Math.hypot(u.x - tgt.x, u.y - tgt.y))) - tgt.r;
      if (!track || track.key !== key(tgt)) track = { key: key(tgt), best: d, since: w.time, hinted: false };
      if (d < track.best - 80) { track.best = d; track.since = w.time; }
      if (d <= 0) { s.navHint = null; return; }
      if (!track.hinted && !onScreen(tgt) && w.time - track.since > 45 && !busy()) {
        track.hinted = true;
        const a = Math.atan2(tgt.y - c.y, tgt.x - c.x), dir = DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
        const what = !tgt.label ? 'the nav point' : /HERE/.test(tgt.label) ? 'the rally point' : tgt.label.split('·')[0].trim().toLowerCase();
        this.radio(voice(), `${voice() === 'okafor' ? 'Cadet' : voice() === 'nico' ? 'Kade' : 'Commander'}, ${what} is off to the ${dir} of us. I've put a marker on the edge of your screen.`);
      }
      s.navHint = track.hinted && !onScreen(tgt) ? tgt.id : null;
    });
  }
  /** Reyes, the Resolute's First Officer, now and then suggests a power mode when the Resolute is in a hard fight
   *  (Dave, v0.25). Only while the Resolute is ours; at most one tip every 70 s of battle and five a mission. */
  private xoAdvice() {
    const w = this.w, me = this.s.me;
    let next = 30, given = 0;
    const used: Record<string, number> = {};
    const LINES: Record<string, string[]> = {
      shields: ['Shields are buckling, Commander. Shall we divert power to shields?', 'We\'re taking a beating, sir. Recommend Shields mode until they come back up.', 'Shields at {s} percent. Divert power to shields, Commander?'],
      hull: ['Hull at {h} percent, Commander. I\'d pull us back out of their guns.', 'She can\'t take much more of this, sir. Fall back and let the shields recover.'],
      weapons: ['Shields are holding fine, Commander. Increase power to weapons?', 'We\'ve shields to spare, sir. Divert to Weapons and finish this?'],
      balance: ['Shields are back up, Commander. Return to balanced power?'],
    };
    this.every(() => {
      if (this.over || given >= 5 || w.time < next || this.s.locked || this.ui.talking || document.body.classList.contains('cine')) return;
      const r = w.units.find(u => !u.dead && u.side === me && u.name === 'UESC Resolute');
      if (!r || r.disabled) return;
      const ms = w.maxShield(r) || 1, sh = r.shield / ms, hu = r.hull / r.def.hull, hit = w.time - r.lastHit;
      const foes = w.units.some(u => !u.dead && u.ship && w.hostile(me, u.side) && Math.hypot(u.x - r.x, u.y - r.y) < 520);
      let k = '';
      if (hit < 3 && hu < 0.4) k = 'hull';
      else if (hit < 2 && sh < 0.2 && hu < 0.85 && r.power !== 'defend') k = 'shields';
      else if (foes && hit < 3 && sh > 0.8 && hu > 0.6 && r.power !== 'attack' && r.target >= 0) k = 'weapons';
      else if (!foes && hit > 10 && sh > 0.9 && r.power === 'defend') k = 'balance';
      if (!k || (used[k] ?? 0) >= 2) return;
      const opts = LINES[k], line = opts[(used[k] ?? 0) % opts.length].replace('{s}', String(Math.round(sh * 100))).replace('{h}', String(Math.round(hu * 100)));
      used[k] = (used[k] ?? 0) + 1; given++; next = w.time + 70;
      this.radio('xo', given === 1 && k !== 'hull' ? line + ' (Power is under More on the ship card.)' : line);
    });
  }
  /** The superweapon fires from the starbase, so it only exists in missions where we hold one (P4-12).
   *  The first time it can be used in a mission, it comes online as a small story beat. */
  private async superBeat() {
    const me = this.s.me, w = this.w;
    await this.until(() => w.time > 25 && !!w.starbase(me) && !this.s.locked && !document.body.classList.contains('cine'));
    const sp = w.players[me].sp, base = w.starbase(me);
    if (!sp.superweapon || !base || w.noSuper) return;
    w.log(`${sp.superName} online at ${base.name}. ${sp.superBlurb} Press T or the ${sp.superName} button.`, 'good');
    if (sp.superweapon === 'warcry') this.radio('vessa', `Thane, ${base.name} stands ready to sound the War Cry. On your word every Kharr gun burns hotter. Press T when the moment comes.`);
    else if (sp.superweapon === 'barrage') this.radio('marsdock', `Commodore, ${base.name}'s rail batteries are yours. Press T, then pick a spot: two seconds later, everything there gets shelled.`);
    else if (sp.superweapon === 'snare') this.radio('hale', `Commander, ${base.name}'s Temporal Snare is yours to call. It freezes every enemy ship in an area for a few seconds. Press T, then pick the spot.`);
  }
}
