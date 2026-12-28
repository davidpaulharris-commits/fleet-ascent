// Campaign screens and overlays: animated comms portraits, the in-mission comms box, objectives, tutorial prompts,
// cinema bars, visual-novel story scenes and the debrief. Plain DOM over the game, styled in campaign.css.
import { BACKDROPS5, drawFive, type Backdrop5 } from './backdrops5';
import { prefs } from '../game/prefs';
import { ASSETS, META } from '../assets';
import { audio, type MusicKind } from '../audio/audio';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// ------------------------------------------------------------------ the cast
export interface Speaker { name: string; title: string; port?: string; tone: 'uesc' | 'raider' | 'unknown' | 'civil' | 'mars'; static?: string }
export const CAST: Record<string, Speaker> = {
  calder: { name: 'Cdr Ash Calder', title: 'UESC Resolute', port: 'portrait_calder', tone: 'uesc' },
  hale: { name: 'Fleet Admiral Hale', title: 'UESC Command', port: 'portrait_hale', tone: 'uesc' },
  korrath: { name: 'Thane Korrath', title: 'Kharr Dominion', port: 'portrait_korrath', tone: 'raider' },
  kade: { name: 'Kade Renn', title: '', port: 'portrait_kade', tone: 'civil' },
  lyra: { name: 'Lyra Voss', title: '', port: 'portrait_lyra', tone: 'civil' },
  talon: { name: 'Talon Raithe', title: '', port: 'portrait_talon', tone: 'civil' },
  hearthlight: { name: 'Hearthlight', title: 'colony freighter', tone: 'civil', static: 'AUDIO ONLY' },
  raider: { name: 'Raider', title: 'Black Fang gunboat', tone: 'raider', static: 'NO ID' },
  foreman: { name: 'Foreman Dace', title: 'Kessler Deep', tone: 'civil', static: 'AUDIO ONLY' },
  lifeline: { name: 'UESC Lifeline', title: 'medical transport', tone: 'uesc', static: 'AUDIO ONLY' },
  lantern: { name: 'UESC Lantern', title: 'ship\'s computer', tone: 'uesc', static: 'TELEMETRY' },
  engineer: { name: 'Engineering', title: 'UESC Resolute', tone: 'uesc', static: 'INTERNAL' },
  olympus: { name: 'Olympus Control', title: 'Earth orbit', tone: 'uesc', static: 'OLYMPUS' },
  convoy: { name: 'Convoy lead', title: 'Lumen freighter Dawnward', tone: 'civil', static: 'AUDIO ONLY' },
  unknown: { name: '??????', title: 'unknown contact', tone: 'unknown', static: '- - -' },
  osei: { name: 'Ambassador Osei', title: 'UESC Concord', port: 'portrait_osei', tone: 'uesc' },
  cyrene: { name: 'Cyrene Joo Joo Jamoon', title: 'SNN · Solar News Network', port: 'portrait_cyrene', tone: 'civil' },
  liner: { name: 'Starlit Meridian', title: 'cruise liner', tone: 'civil', static: 'MAYDAY' },
  pirate: { name: 'Black Fang pirates', title: 'no registry', tone: 'raider', static: 'NO ID' },
  kofficer: { name: 'Kharr first officer', title: 'Thane Korrath\'s fleet', tone: 'raider', static: 'KHARR' },
  kharr: { name: 'Kharr patrol', title: 'Kharr Dominion', tone: 'raider', static: 'KHARR' },
  governor: { name: 'Governor', title: 'Proteus Colony', tone: 'civil', static: 'AUDIO ONLY' },
  cantor: { name: 'The Cantor', title: 'the Solancy', port: 'portrait_cantor', tone: 'unknown' },
  vessa: { name: 'Arkh Vessa', title: "first officer · Ancestor's Oath", port: 'portrait_vessa', tone: 'raider' },
  keeper: { name: 'The Eldest Keeper', title: 'Keepers of the Heart', port: 'portrait_keeper', tone: 'raider' },
  pilgrim: { name: 'Pilgrim hauler', title: 'Keepers of the Heart', tone: 'raider', static: 'KHARR' },
  kwar: { name: 'Kharr warband', title: "Thane Korrath's fleet", tone: 'raider', static: 'KHARR' },
  patrol: { name: 'UESC patrol', title: 'Nyx Point picket', tone: 'uesc', static: 'UESC' },
  convoyk: { name: 'Lumen convoy', title: 'UESC freight, Kuiper lane', tone: 'civil', static: 'AUDIO ONLY' },
  sovereign: { name: 'UESC Sovereign', title: 'Fleet Admiral Hale\'s flagship', tone: 'uesc', static: 'UESC' },
  archive: { name: 'UESC survey file', title: 'recovered from a Lumen freighter', tone: 'unknown', static: 'FILE 2234' },
  helm: { name: 'Helm', title: 'UESC Wildfire', tone: 'uesc', static: 'INTERNAL' },
  steng: { name: 'Engineering', title: 'UESC Wildfire', tone: 'uesc', static: 'INTERNAL' },
  wildfire: { name: 'UESC Wildfire', title: 'ship\'s computer', tone: 'uesc', static: 'TELEMETRY' },
  deepwatch: { name: 'Station computer', title: 'Deepwatch Station', tone: 'uesc', static: 'TELEMETRY' },
  log: { name: 'Weapons log', title: 'UESC Wildfire', tone: 'unknown', static: 'LOG' },
  cadet: { name: 'Cadet Ash Calder', title: 'Fleet Academy', port: 'portrait_cadet', tone: 'uesc' },
  okafor: { name: 'Chief Instructor Okafor', title: 'Fleet Academy', port: 'portrait_okafor', tone: 'uesc' },
  reyes: { name: 'Cadet Tamsin Reyes', title: 'UESC Merlin', port: 'portrait_reyes', tone: 'uesc' },
  xo: { name: 'Lt Cdr Tamsin Reyes', title: 'First Officer · UESC Resolute', port: 'portrait_reyes', tone: 'uesc' },
  quill: { name: 'UESC Quill', title: 'ship\'s computer', tone: 'uesc', static: 'TELEMETRY' },
  broadcast: { name: 'SNN', title: 'Solar News Network · all channels', tone: 'civil', static: 'SNN LIVE' },
  // chapter 4 (v0.23): the Ochrai-Martian Union
  vantor: { name: 'Commodore Rhea Vantor', title: 'OMU Valles', port: 'portrait_vantor', tone: 'mars' },
  castellan: { name: 'First Speaker Castellan', title: 'Ochrai-Martian Union', port: 'portrait_castellan', tone: 'mars' },
  xenk: { name: 'Daro Xenk', title: 'Port Helios', port: 'portrait_xenk', tone: 'civil' },
  sensors: { name: 'Sensors', title: 'OMU Valles', tone: 'mars', static: 'INTERNAL' },
  picket: { name: 'UESC blockade', title: 'Mars picket line', tone: 'uesc', static: 'UESC' },
  officer: { name: 'Young officer', title: 'UESC transport crew', tone: 'uesc', static: 'NO CAMERA' },
  // chapter 5 (v1.04): the Black Fang, the Solancy's Mother and the mind in the Lumen
  nico: { name: 'Nico Ferras', title: 'Marauder\'s Blade', port: 'portrait_nico', tone: 'raider' },
  virell: { name: 'Dr Isolde Virell', title: '', port: 'portrait_virell', tone: 'civil' },
  solace: { name: 'Solace', title: '', port: 'portrait_solace', tone: 'unknown' },
  hob: { name: 'Hob Dennick', title: 'the Ceres Strays', tone: 'raider', static: 'AUDIO ONLY' },
  josie: { name: 'Josie Dennick', title: 'the Magpie', tone: 'raider', static: 'AUDIO ONLY' },
  lane: { name: 'Convoy lead', title: 'UESC Lumen convoy', tone: 'civil', static: 'AUDIO ONLY' },
  inter: { name: 'UESC interceptor', title: 'convoy escort', tone: 'uesc', static: 'UESC' },
  lancer: { name: 'UESC cruiser', title: 'convoy escort', tone: 'uesc', static: 'UESC' },
  crowd: { name: 'Many voices', title: '', tone: 'unknown', static: '- - -' },
  colony: { name: 'Vesta Rock', title: 'Belt colony', tone: 'civil', static: 'AUDIO ONLY' },
  helix: { name: 'Helix Control', title: 'Helix Station', tone: 'civil', static: 'HELIX' },
  belt: { name: 'Speaker Anwen Tal', title: 'Belt Trade Alliance', tone: 'civil', static: 'BELT' },
  choir: { name: 'The Red Choir', title: 'unregistered hermit ship', tone: 'unknown', static: '- - -' },
  dark: { name: 'UESC command signal', title: 'no crew aboard', tone: 'unknown', static: 'NO LIFE' },
  marsdock: { name: 'Tharsis Dock', title: 'Port Helios', tone: 'mars', static: 'DOCK' },
};

/** Calder's speaker box names the ship he commands in the mission being played (data-driven: MissionDef.ship). */
export function setCommandShip(ship?: string) { CAST.calder.title = ship ?? 'UESC Resolute'; }

/** An animated portrait (64x64 sheet with 4 frames: idle, blink, talk, open), drawn as a CSS sprite. */
export class Portrait {
  el: HTMLElement;
  talking = false;
  private t = 0; private nextBlink = 2; private blinkT = 0; private mouthT = 0; private frame = 0;
  constructor(el: HTMLElement) { this.el = el; }
  set(key: string | null) {
    const sp = key ? CAST[key] : null;
    this.el.classList.toggle('static', !sp?.port);
    this.el.style.backgroundImage = sp?.port ? `url(${ASSETS[sp.port]})` : '';
    this.el.textContent = sp?.port ? '' : sp?.static ?? '';
    this.frame = -1; this.show(0);
  }
  private show(f: number) { if (f === this.frame) return; this.frame = f; this.el.style.backgroundPosition = `${f * 100 / 3}% 0`; }
  tick(dt: number) {
    this.t += dt;
    if (this.blinkT > 0) { this.blinkT -= dt; }
    else if (this.t > this.nextBlink) { this.blinkT = 0.13; this.nextBlink = this.t + 2 + Math.random() * 3; }
    if (this.talking) {
      this.mouthT -= dt;
      if (this.mouthT <= 0) { this.mouthT = 0.09 + Math.random() * 0.1; this.mouthFrame = this.mouthFrame === 3 ? (Math.random() < 0.5 ? 2 : 0) : Math.random() < 0.6 ? 3 : 2; }
      this.show(this.mouthFrame);
    } else this.show(this.blinkT > 0 ? 1 : 0);
  }
  private mouthFrame = 0;
}

/** Type text out a few letters at a time. */
class Typer {
  text = ''; shown = 0; done = true;
  constructor(private el: HTMLElement, private cps = 42) {}
  start(text: string) { this.text = text; this.shown = 0; this.done = false; this.el.textContent = ''; }
  finish() { this.shown = this.text.length; this.el.textContent = this.text; this.done = true; }
  tick(dt: number) {
    if (this.done) return;
    this.shown = Math.min(this.text.length, this.shown + dt * this.cps * prefs.get().textSpeed);
    const now = Math.floor(this.shown);
    this.el.textContent = this.text.slice(0, now);
    if (this.shown >= this.text.length) this.done = true;
  }
}

// ------------------------------------------------------------------ in-mission overlay
export interface ObjView { id: string; text: string; state: 'active' | 'done' | 'failed'; optional?: boolean; count?: string; fresh?: boolean; seq?: number }
interface Line { who: string; text: string; hold: number; res: () => void }

export class MissionUI {
  root: HTMLElement;
  private comms: HTMLElement; private cWho: HTMLElement; private cTxt: HTMLElement; private cMore: HTMLElement;
  private port: Portrait; private typer: Typer;
  private queue: Line[] = []; private cur: Line | null = null; private holdLeft = 0;
  private objEl: HTMLElement; private promptEl: HTMLElement; private caption: HTMLElement; private skip: HTMLButtonElement;
  private hl: HTMLElement | null = null;
  onSkip: (() => void) | null = null;
  timerText = '';

  constructor() {
    document.getElementById('mission')?.remove();
    document.querySelectorAll('.m-bar,.m-caption,.m-skip').forEach(e => e.remove());
    const r = document.createElement('div');
    r.id = 'mission';
    r.innerHTML = `<div class="m-obj" id="mObj"></div>
      <div class="m-prompt" id="mPrompt"><div class="k">ORDERS</div><div class="t"></div></div>
      <div class="m-comms" id="mComms"><div class="cport"></div><div style="flex:1;min-width:0"><div class="who"></div><div class="txt"></div><div class="more"></div></div></div>`;
    document.getElementById('app')!.appendChild(r);
    for (const c of ['top', 'bot']) { const b = document.createElement('div'); b.className = 'm-bar ' + c; document.body.appendChild(b); }
    this.caption = document.createElement('div'); this.caption.className = 'm-caption'; document.body.appendChild(this.caption);
    this.skip = document.createElement('button'); this.skip.className = 'pill ghost m-skip'; this.skip.textContent = 'Skip scene'; document.body.appendChild(this.skip);
    this.skip.onclick = () => this.onSkip?.();
    this.root = r;
    this.comms = $('#mComms', r); this.cWho = $('.who', this.comms); this.cTxt = $('.txt', this.comms); this.cMore = $('.more', this.comms);
    this.port = new Portrait($('.cport', this.comms));
    this.typer = new Typer(this.cTxt);
    this.comms.onclick = () => { if (!this.typer.done) this.typer.finish(); else this.holdLeft = 0; };
    this.objEl = $('#mObj', r); this.promptEl = $('#mPrompt', r);
    this.objEl.style.display = 'none';
    this.objEl.onclick = () => this.objEl.classList.toggle('min');
    this.dock();
  }
  /** Layout B (v0.19.2): orders and objectives sit in the side pane under the minimap. */
  private dock() {
    const slot = document.getElementById('feedSlot');
    if (!slot) return;
    if (this.promptEl.parentElement !== slot) slot.append(this.promptEl, this.objEl);   // comms stay over the view: one line, top centre (Dave 22:11, option F)
  }
  /** A line that has been read goes into the side pane's comms log, newest first. */
  private logged(who: string, text: string) {
    const ol = document.getElementById('feedLog'); if (!ol) return;
    const sp = CAST[who];
    const li = document.createElement('li'); li.className = 'k-comms';
    li.innerHTML = `${who ? `<span class="who">${esc(sp ? sp.name : who.toUpperCase())}:</span> ` : ''}${esc(text)}`;
    ol.prepend(li);
    while (ol.children.length > 40) ol.lastChild!.remove();
  }
  destroy() {
    this.actEl?.remove(); this.actEl = null; this.chClose(); this.chEl?.remove(); this.panel(null);
    this.promptEl.remove(); this.objEl.remove(); this.comms.remove();
    this.root.remove(); this.caption.remove(); this.skip.remove();
    document.querySelectorAll('.m-bar').forEach(e => e.remove());
    document.body.classList.remove('cine');
    this.highlight(null);
    for (const l of this.queue) l.res();
    if (this.cur) this.cur.res();
    this.queue = []; this.cur = null;
  }

  /** Queue a comms line; resolves once it has been read (typed, then held, or tapped through). */
  say(who: string, text: string, hold?: number) {
    return new Promise<void>(res => { this.queue.push({ who, text, hold: hold ?? Math.max(2.2, text.length / 22), res }); });
  }
  get talking() { return !!this.cur || this.queue.length > 0; }
  clearComms() { for (const l of this.queue) l.res(); this.queue = []; if (this.cur) { this.cur.res(); this.cur = null; } this.comms.classList.remove('show'); }

  tick(dt: number) {
    // keep the overlay over the battle view (it moves when the window resizes)
    const v = document.getElementById('view');
    if (v) { const r = v.getBoundingClientRect(); const st = this.root.style; st.left = r.left + 'px'; st.top = r.top + 'px'; st.width = r.width + 'px'; st.height = r.height + 'px'; }
    if (!this.cur && this.queue.length) {
      this.cur = this.queue.shift()!;
      const sp = CAST[this.cur.who] ?? { name: this.cur.who, title: '', tone: 'uesc' as const, static: 'AUDIO' };
      this.comms.className = 'm-comms show ' + sp.tone;
      this.cWho.textContent = sp.title ? `${sp.name.toUpperCase()} · ${sp.title}` : sp.name.toUpperCase();
      this.port.set(CAST[this.cur.who] ? this.cur.who : null);
      this.typer.start(this.cur.text);
      this.holdLeft = this.cur.hold;
      audio.play('ready', 0.35);
      if (prefs.get().duckComms) audio.duck(true, 0.6);
    }
    if (this.cur) {
      this.typer.tick(dt);
      this.port.talking = !this.typer.done;
      this.cMore.textContent = this.typer.done ? 'click to continue' : '';
      if (this.typer.done) {
        this.holdLeft -= dt;
        if (this.holdLeft <= 0) {
          const l = this.cur; this.cur = null; this.logged(l.who, l.text); l.res();
          if (!this.queue.length) { this.comms.classList.remove('show'); if (prefs.get().duckComms) audio.duck(false); }
        }
      }
    }
    this.port.tick(dt);
    this.hlBuild();
  }

  objectives(list: ObjView[], title = 'OBJECTIVES') {
    // F7 (v0.24): the newest unfinished objective on top, marked CURRENT; other open ones next (newest first, required
    // before optional); then completed ones (green, struck through); failed ones (red, struck through) last
    const newest = (a: ObjView, b: ObjView) => (b.seq ?? 0) - (a.seq ?? 0);
    const open = list.filter(o => o.state === 'active').sort((a, b) => Number(!!a.optional) - Number(!!b.optional) || newest(a, b));
    const vis = [...open, ...list.filter(o => o.state === 'done').sort(newest), ...list.filter(o => o.state === 'failed').sort(newest)];
    const cur = open[0];
    const done = vis.filter(o => !o.optional && o.state === 'done').length, req = vis.filter(o => !o.optional).length;
    this.objEl.innerHTML = `<div class="h"><span>${esc(title)}</span><b>${done}/${req}</b></div><ul>${vis.map(o =>
      `<li class="${o.state}${o.optional ? ' opt' : ''}${o === cur ? ' cur' : ''}${o.fresh ? ' new' : ''}">${o === cur ? '<span class="curk">CURRENT</span>' : ''}${o.optional ? 'Optional: ' : ''}${esc(o.text)}${o.count ? `<span class="c">${esc(o.count)}</span>` : ''}</li>`).join('')}</ul>${this.timerText ? `<div class="m-timer${/^0:[0-5]/.test(this.timerText) ? ' low' : ''}">${esc(this.timerText)}</div>` : ''}`;
    for (const o of list) o.fresh = false;
    this.objEl.style.display = list.length ? '' : 'none';
  }

  private actEl: HTMLButtonElement | null = null;
  action(label: string | null, note: string, onClick: () => void) {
    this.actEl?.remove(); this.actEl = null;
    if (!label) return;
    const b = document.createElement('button'); b.id = 'mAction';
    b.innerHTML = `<b>${esc(label)}</b>${note ? `<span>${esc(note)}</span>` : ''}`;
    b.onclick = () => { this.action(null, '', onClick); audio.play('click'); onClick(); };
    (document.getElementById('view') ?? this.root).appendChild(b); this.actEl = b;
  }
  /** Chapter 5: a question with a few answers and a short clock (5.01's code checks). Resolves with the answer's index, or -1 when time runs out. */
  private chEl: HTMLElement | null = null;
  choice(from: string, question: string, opts: string[]): { done: Promise<number>; clock: (k: number) => void; close: (i: number) => void } {
    this.chEl?.remove();
    const el = document.createElement('div'); el.id = 'mChoice'; this.chEl = el;
    el.innerHTML = `<div class="q"><b>${esc(from)}</b><span>${esc(question)}</span></div><div class="clk"><i></i></div><div class="os">${opts.map((o, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join('')}</div>`;
    let res: (i: number) => void = () => {};
    const done = new Promise<number>(r => { res = r; });
    const key = (e: KeyboardEvent) => { const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= opts.length) { e.preventDefault(); e.stopImmediatePropagation(); close(+m[1] - 1); } };
    const close = (i: number) => { removeEventListener('keydown', key, true); if (this.chEl === el) this.chEl = null; el.remove(); if (i >= 0) audio.play('click'); res(i); };
    addEventListener('keydown', key, true);
    el.querySelectorAll<HTMLButtonElement>('[data-i]').forEach(b => b.onclick = () => close(+b.dataset.i!));
    (document.getElementById('view') ?? this.root).appendChild(el);
    this.chClose = () => close(-1);
    const bar = $('.clk i', el);
    return { done, close, clock: k => { bar.style.width = Math.max(0, Math.min(1, k)) * 100 + '%'; } };
  }
  private chClose: () => void = () => {};
  /** Chapter 5: a small panel of the mission's own, pinned to the left of the view (5.01's papers, 5.03's power board, 5.05's flight gauges). */
  private paEl: HTMLElement | null = null;
  panel(html: string | null): HTMLElement | null {
    this.paEl?.remove(); this.paEl = null;
    if (html === null) return null;
    const el = document.createElement('div'); el.id = 'mPanel'; el.innerHTML = html;
    (document.getElementById('view') ?? this.root).appendChild(el); this.paEl = el;
    return el;
  }
  /** The prompt box's label: ORDERS in the story, TRAINING at the Fleet Academy (review: no TUTORIAL label after the Academy). */
  promptLabel(t: string) { $('.k', this.promptEl).textContent = t; }
  /** A tutorial prompt at the top of the view. Text may use <kbd>…</kbd>. Optionally highlight a HUD element. */
  prompt(html: string | null, hlSelector?: string) {
    if (!html || !prefs.get().prompts) { this.promptEl.classList.remove('show'); this.highlight(null); return; }
    $('.t', this.promptEl).innerHTML = html;
    this.promptEl.classList.remove('show'); void this.promptEl.offsetWidth; this.promptEl.classList.add('show');
    this.highlight(hlSelector ?? null);
    audio.play('research', 0.4);
  }
  private hlSel: string | null = null;
  highlight(sel: string | null) {
    this.hl?.classList.remove('tut-hl'); this.hl = null; this.hlSel = sel;
    document.getElementById('tBuild')?.classList.remove('tut-hl');
    if (sel) { this.hl = document.querySelector(sel); this.hl?.classList.add('tut-hl'); }
  }
  /** A highlight inside the build panel lights the Build button while the panel is shut. */
  private hlBuild() {
    if (!this.hlSel) return;
    const el = document.querySelector(this.hlSel);
    if (el !== this.hl) { this.hl?.classList.remove('tut-hl'); this.hl = el as HTMLElement | null; this.hl?.classList.add('tut-hl'); }
    const shut = !!el?.closest('#buildPop') && !document.body.classList.contains('buildopen');
    document.getElementById('tBuild')?.classList.toggle('tut-hl', shut);
  }

  cinema(on: boolean) {
    if (document.body.classList.contains('cine') !== on) {
      document.body.classList.toggle('cine', on);
      // the side panel leaves the layout, so let the game canvas take the full width straight away
      requestAnimationFrame(() => dispatchEvent(new Event('resize')));
    }
    this.dock();
    if (!on) this.captionText(null);
  }
  captionText(t: string | null) { if (t) this.caption.textContent = t; this.caption.classList.toggle('show', !!t); }
}

// ------------------------------------------------------------------ story scenes
export interface StoryLine { who: string; text: string; cue?: boolean; sfx?: string }   // sfx: a sound effect as the line starts   // cue: the backdrop's action starts on this line (the shuttle launches, say)
export type Backdrop = 'classroom' | 'bridge' | 'orbit' | 'mining' | 'hold' | 'stars' | 'hollow' | 'k7' | 'charon' | 'ssn' | 'neptune' | 'shuttle' | 'council' | 'khartuun' | 'vault' | 'assembly' | 'helios' | 'summit' | 'cabin' | 'outbound' | 'proteus' | 'valles' | 'helix' | 'courier' | Backdrop5;
/** What is outside the Resolute's bridge windows. */
export type View = 'earth' | 'nyx' | 'jupiter' | 'sun' | 'stars';
export interface Scene { bg: Backdrop; loc: string; left?: string; right?: string; lines: StoryLine[]; music?: MusicKind; chyron?: string; view?: View }   // chyron: the SNN ticker text
const CHYRON = 'OLYMPUS STATION · CONVOY WATCH · LUMEN: LIGHT FOR EVERY WORLD · KHARR TALKS AT NYX POINT';
let chyron = CHYRON;

let bgImgs: Record<string, HTMLImageElement> = {};
function bgImage(k: string) {
  if (!bgImgs[k]) { const im = new Image(); im.src = ASSETS['bg_' + k]; bgImgs[k] = im; }
  return bgImgs[k];
}

/** Draw a 320x180 backdrop, with a little life in it. */
export function drawBackdrop(g: CanvasRenderingContext2D, bg: Scene['bg'], t: number, cue = -1, o: { bare?: boolean; view?: View; station?: [number, number] } = {}) {
  // bare: leave the hero ships out (the opening titles fly their own); station: where the station sits, if not in the middle
  g.imageSmoothingEnabled = false;
  if (BACKDROPS5.has(bg)) { drawFive(g, bg as Backdrop5, t, cue, o.bare); return; }
  if (bg === 'hollow' || bg === 'k7' || bg === 'charon') { drawSolancy(g, bg, t); return; }
  if (bg === 'ssn' || bg === 'neptune' || bg === 'shuttle' || bg === 'outbound' || bg === 'proteus') { drawNews(g, bg, t, cue); return; }
  if (bg === 'cabin') { drawCabin(g, t); return; }
  if (bg === 'valles' || bg === 'helix' || bg === 'courier') { drawTransit(g, bg, t); return; }
  if (bg === 'orbit') { drawOrbit(g, t, ...(o.station ?? [160, 60]), 236, 206); return; }
  if (bg === 'council' || bg === 'khartuun' || bg === 'vault') { drawKharr(g, bg, t, cue, o.bare, o.station); return; }
  if (bg === 'assembly' || bg === 'helios' || bg === 'summit') { drawMars(g, bg, t, cue, o.bare, o.station); return; }
  if (bg === 'classroom') { drawClassroom(g, t); return; }
  if (bg === 'hold' || bg === 'stars') {
    g.fillStyle = '#030308'; g.fillRect(0, 0, 320, 180);
    for (let i = 0; i < 90; i++) {
      const x = (i * 97 + 13) % 320, y = (i * 61 + 7) % 180, b = (i * 37) % 3;
      g.fillStyle = ['#2a2d3a', '#4a5060', '#8890a8'][b]; if (bg === 'stars' || i % 4 === 0) g.fillRect(x, y, 1, 1);
    }
    if (bg === 'hold') {
      // a dark cargo hold: crates in silhouette, and one crystal that pulses
      g.fillStyle = '#0b0c12';
      for (let i = 0; i < 6; i++) { g.fillRect(20 + i * 50, 110 - (i % 2) * 14, 40, 70 + (i % 2) * 14); }
      g.fillStyle = '#14161f'; g.fillRect(0, 150, 320, 30);
      const p = Math.max(0, Math.sin(t * 1.3)) ** 6;
      const grd = g.createRadialGradient(160, 118, 1, 160, 118, 10 + p * 60);
      grd.addColorStop(0, `rgba(200,150,255,${0.25 + p * 0.6})`); grd.addColorStop(1, 'rgba(120,60,200,0)');
      g.fillStyle = grd; g.fillRect(80, 40, 160, 160);
      g.fillStyle = p > 0.3 ? '#e8d0ff' : '#6a4a9a';
      g.beginPath(); g.moveTo(160, 104); g.lineTo(166, 118); g.lineTo(160, 132); g.lineTo(154, 118); g.closePath(); g.fill();
      g.fillStyle = p > 0.3 ? '#b080f0' : '#3a2a5a'; g.fillRect(157, 114, 2, 8);
    }
    return;
  }
  g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);   // nothing of the last scene shows while the picture loads
  if (bg === 'bridge') drawView(g, o.view ?? 'stars', t);   // behind the glass
  const im = bgImage(bg);
  if (im.complete) g.drawImage(im, 0, 0);
  if (bg === 'bridge') {
    // console lights blink
    for (let i = 0; i < 14; i++) if (Math.floor(t * 2 + i * 1.7) % 3 === 0) { g.fillStyle = ['#ff9e5e', '#9db6ff', '#ffcc66', '#7dff7a'][i % 4]; g.fillRect(30 + i * 19, 150 + (i % 3) * 5, 2, 1); }
  } else if (bg === 'mining') {
    for (let i = 0; i < 5; i++) if (Math.floor(t * 1.5 + i) % 2 === 0) { g.fillStyle = '#ff4040'; g.fillRect(60 + i * 48, 70 + (i % 2) * 22, 1, 1); }
  }
}

/** A whole picture (a world, a station), centred on x, y and turned by a. */
export function drawPic(g: CanvasRenderingContext2D, key: string, x: number, y: number, a = 0, sc = 1) {
  const im = sprite(key);
  if (!im.complete || !im.naturalWidth) return;
  g.save(); g.translate(Math.round(x), Math.round(y)); if (a) g.rotate(a); if (sc !== 1) g.scale(sc, sc);
  g.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2); g.restore();
}
export function drawStars(g: CanvasRenderingContext2D, n: number, cols: string[], drift = 0) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[(i * 37) % cols.length]; g.fillRect(Math.round((((i * 97 + 13 - drift * (1 + i % 3)) % 320) + 320) % 320), (i * 61 + 7) % 180, 1, 1); }
}
export const COLD = ['#2a2d3a', '#4a5060', '#9db6ff'], WARM = ['#2a2024', '#4a383a', '#d8c0b0'];
export const SPIN = Math.PI * 2 / 240;   // stations turn as slowly as they do behind the main menu

/** High orbit of Earth: the same Earth, Moon and Olympus Station as the main menu. */
function drawOrbit(g: CanvasRenderingContext2D, t: number, sx: number, sy: number, ex: number, ey: number) {
  g.fillStyle = '#05030c'; g.fillRect(0, 0, 320, 180);
  drawStars(g, 130, COLD);
  drawPic(g, 'menu_luna', 286, 30);
  drawPic(g, 'menu_earth', ex, ey);
  drawPic(g, 'menu_olympus', sx, sy, t * SPIN);
  for (let i = 0; i < 4; i++) {   // the docking lights on the ring
    const a = i * Math.PI / 2 + Math.PI / 4 + t * SPIN;
    g.fillStyle = Math.floor(t * 1.6 + i * 0.5) % 2 ? '#2a2040' : '#9db6ff'; g.fillRect(Math.round(sx + Math.cos(a) * 65), Math.round(sy + Math.sin(a) * 65), 1, 1);
  }
}

/** The view through the two clear panes on the right of the Resolute's bridge. */
function drawView(g: CanvasRenderingContext2D, v: View, t: number) {
  g.fillStyle = '#050712'; g.fillRect(200, 0, 120, 110);
  g.save(); g.beginPath(); g.rect(200, 0, 120, 110); g.clip();
  for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? '#8aa8dc' : '#ffffff'; g.fillRect(204 + (i * 41) % 114, 14 + (i * 29) % 86, 1, 1); }
  if (v === 'earth') drawPic(g, 'menu_earth', 292, 172);
  else if (v === 'jupiter') drawPic(g, 'menu_jupiter', 300, 160);
  else if (v === 'nyx') {   // the drifting rocks of Nyx Point, lit violet by the Lumen at their heart
    const p = 0.6 + 0.4 * Math.sin(t * 1.4), gl = g.createRadialGradient(256, 36, 1, 256, 36, 46);
    gl.addColorStop(0, `rgba(214,170,255,${0.85 * p})`); gl.addColorStop(0.3, `rgba(150,90,220,${0.4 * p})`); gl.addColorStop(1, 'rgba(60,20,100,0)');
    g.fillStyle = gl; g.fillRect(200, 0, 120, 100);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + t * 0.05, x = Math.round(256 + Math.cos(a) * (18 + (i * 7) % 22)), y = Math.round(36 + Math.sin(a) * (10 + (i * 5) % 14)), w = 3 + (i * 3) % 5;
      g.fillStyle = '#2a2236'; g.fillRect(x - w, y - w + 2, w * 2, w * 2 - 3); g.fillStyle = '#5a4a72'; g.fillRect(x - w + 1, y - w + 1, w * 2 - 2, 2);
    }
    g.fillStyle = '#f0e0ff'; g.fillRect(255, 32, 2, 8); g.fillRect(254, 34, 4, 4);
  } else if (v === 'sun') {
    const gl = g.createRadialGradient(296, 46, 3, 296, 46, 70);
    gl.addColorStop(0, 'rgba(255,246,220,1)'); gl.addColorStop(0.14, 'rgba(255,220,140,0.75)'); gl.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = gl; g.fillRect(200, 0, 120, 110);
  }
  g.restore();
}

/** The ambassador's cabin aboard the Concord: panelled walls, a window on the stars, a lamp, a desk and the Council's blue banner. */
function drawCabin(g: CanvasRenderingContext2D, t: number) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  px('#141a28', 0, 0, 320, 180);
  for (let i = 0; i < 9; i++) { px(i % 2 ? '#232c40' : '#1f273a', i * 36, 10, 35, 108); px('#2e3950', i * 36, 10, 1, 108); }
  px('#0c101a', 0, 0, 320, 10); px('#c8a050', 0, 10, 320, 1); px('#39465e', 0, 116, 320, 3);
  px('#5a6884', 112, 22, 104, 62); px('#02040c', 115, 25, 98, 56);   // the window
  for (let i = 0; i < 40; i++) px(COLD[i % 3], 115 + (((i * 37 - t * (1 + i % 3)) % 98) + 98) % 98, 26 + (i * 23) % 54);
  px('#5a6884', 163, 25, 2, 56);
  px('#1c3f7a', 238, 20, 30, 62); px('#28559c', 238, 20, 3, 62); px('#c8a050', 238, 20, 30, 2); px('#c8a050', 238, 80, 30, 2);   // the Solar Council's banner
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; px('#e8d28a', 252.5 + Math.cos(a) * 9, 50 + Math.sin(a) * 9, 2, 2); }
  px('#e8d28a', 251, 48, 5, 5);
  px('#0f131d', 0, 119, 320, 61);
  px('#4a3524', 96, 104, 134, 5); px('#6a4c32', 96, 103, 134, 2); px('#33241a', 100, 109, 126, 24);   // the desk, with papers and a lamp
  px('#d8d4c4', 128, 100, 16, 3); px('#b8b4a4', 150, 101, 12, 2); px('#3fa8ff', 176, 96, 14, 7); px('#9ad8ff', 178, 98, 8, 1);
  px('#c8a050', 210, 88, 2, 15); px('#e8c878', 204, 84, 14, 5);
  const gl = g.createRadialGradient(211, 92, 2, 211, 92, 60); gl.addColorStop(0, 'rgba(255,214,140,0.38)'); gl.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = gl; g.fillRect(150, 30, 120, 120);
}

/** Ships between worlds: the Valles on her way through the Belt, the Valles lying off Helix Station, and a lone courier far out. */
function drawTransit(g: CanvasRenderingContext2D, bg: 'valles' | 'helix' | 'courier', t: number) {
  g.fillStyle = '#04040a'; g.fillRect(0, 0, 320, 180);
  const under = bg !== 'helix', bob = Math.sin(t * 0.8) * 1.2;
  drawStars(g, 130, bg === 'courier' ? COLD : WARM, under ? t * 5 : 0);
  if (bg !== 'courier') for (let i = 0; i < 16; i++) {   // the rocks of the Belt
    const z = 1 + i % 3, x = (((i * 71 - (under ? t * 9 * z : 0)) % 360) + 360) % 360 - 20, y = 12 + (i * 43) % 150;
    if (bg === 'helix' && Math.hypot(x - 160, (y - 56) * 1.4) < 64) continue;
    drawPic(g, i % 2 ? 'moonlet_a' : 'moonlet_b', x, y, i);
  }
  const trail = (x: number, y: number, n: number, c: string) => { for (let i = 0; i < n; i++) { g.fillStyle = c; g.globalAlpha = (1 - i / n) * (0.55 + 0.25 * Math.sin(t * 20 + i)); g.fillRect(Math.round(x - i * 2), Math.round(y), 2, 1); } g.globalAlpha = 1; };
  if (bg === 'valles') {
    trail(128, 70 + bob, 22, '#ffb868'); drawShip(g, 'm_cruiser', 0, 160, 70 + bob, 2);
    trail(120, 30 - bob, 12, '#ffb868'); drawShip(g, 'm_escort', 0, 132, 30 - bob, 1);
    trail(120, 110 - bob, 12, '#ffb868'); drawShip(g, 'm_escort', 0, 132, 110 - bob, 1);
  } else if (bg === 'helix') {
    drawPic(g, 'n_post', 160, 52, t * SPIN * 2, 1.6);
    drawShip(g, 'm_cruiser', 0, 158, 106 + bob, 1.4);
    drawShip(g, 'm_escort', 4, 112, 78, 1); drawShip(g, 'm_freighter', 12, 208, 76, 1);
  } else {
    trail(150, 72 + bob, 26, '#9de8ff'); drawShip(g, 'c_freighter', 0, 168, 72 + bob, 1.6);
  }
}

/** Chapter 2's Solancy backdrops, drawn by hand: the hollow under the spire, Prison Station K-7, and the Charon temple burning. */
function drawSolancy(g: CanvasRenderingContext2D, bg: 'hollow' | 'k7' | 'charon', t: number) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  if (bg === 'hollow') {
    // inside a hollowed asteroid: rock walls, a cyan-lit spire, the Choir standing in rows
    g.fillStyle = '#04080a'; g.fillRect(0, 0, 320, 180);
    for (let i = 0; i < 60; i++) px(['#0c1a1e', '#12262c'][i % 2], (i * 53) % 320, (i * 29) % 70, 2, 1);
    g.fillStyle = '#0a1316'; g.beginPath(); g.moveTo(0, 0); g.lineTo(70, 0); g.lineTo(40, 70); g.lineTo(55, 180); g.lineTo(0, 180); g.fill();
    g.beginPath(); g.moveTo(320, 0); g.lineTo(250, 0); g.lineTo(285, 80); g.lineTo(262, 180); g.lineTo(320, 180); g.fill();
    const p = 0.6 + 0.4 * Math.sin(t * 1.7);
    const grd = g.createRadialGradient(160, 70, 2, 160, 70, 90);
    grd.addColorStop(0, `rgba(120,240,255,${0.35 * p})`); grd.addColorStop(1, 'rgba(20,80,100,0)');
    g.fillStyle = grd; g.fillRect(60, 0, 200, 180);
    g.fillStyle = '#1a3a42'; g.beginPath(); g.moveTo(160, 8); g.lineTo(171, 126); g.lineTo(149, 126); g.closePath(); g.fill();
    g.fillStyle = '#2c6470'; g.fillRect(159, 20, 2, 104);
    px(p > 0.8 ? '#e8ffff' : '#7fe8f5', 158, 40, 4, 4); px('#5fd4e0', 159, 70, 2, 3); px('#5fd4e0', 159, 100, 2, 3);
    g.fillStyle = '#0e1b1e'; g.fillRect(0, 124, 320, 56);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) {
      const x = 22 + i * 16 + (r % 2) * 8, y = 112 + r * 7;
      if (Math.abs(x - 160) < 18) continue;
      px('#081013', x, y - 5, 3, 6); px(Math.floor(t * 2 + i + r) % 7 === 0 ? '#9ff6ff' : '#3fa8b8', x + 1, y - 6, 1, 1);
    }
    return;
  }
  if (bg === 'k7') {
    // Prison Station K-7: a dark wheel of cells in the cold, most of the lights out
    g.fillStyle = '#030308'; g.fillRect(0, 0, 320, 180);
    for (let i = 0; i < 90; i++) px(['#2a2d3a', '#4a5060', '#8890a8'][(i * 37) % 3], (i * 97 + 13) % 320, (i * 61 + 7) % 180);
    g.strokeStyle = '#2a2e3a'; g.lineWidth = 9; g.beginPath(); g.ellipse(160, 92, 96, 40, -0.12, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#3c4252'; g.lineWidth = 2; g.beginPath(); g.ellipse(160, 92, 96, 40, -0.12, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#1c2028'; g.fillRect(150, 52, 20, 80); g.fillStyle = '#2e3442'; g.fillRect(146, 84, 28, 16);
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2, x = 160 + Math.cos(a) * 96, y = 92 + Math.sin(a) * 40 - Math.cos(a) * 11;
      const lit = (i * 7) % 11 === 0 || (i === 5 && Math.floor(t * 1.3) % 2 === 0);
      px(lit ? '#ffd890' : '#141820', x - 1, y - 1, 2, 2);
    }
    px('#ff4040', 160, 50, 1, 1);
    g.fillStyle = 'rgba(200,210,255,0.06)'; g.fillRect(0, 0, 320, 180);
    return;
  }
  // Charon, 2230: the temple burning, seen from below, ash falling
  g.fillStyle = '#0a0404'; g.fillRect(0, 0, 320, 180);
  const fl = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
  const grd = g.createRadialGradient(160, 120, 4, 160, 120, 150);
  grd.addColorStop(0, `rgba(255,150,60,${0.55 * fl})`); grd.addColorStop(0.5, 'rgba(160,50,20,0.25)'); grd.addColorStop(1, 'rgba(40,8,4,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 320, 180);
  g.fillStyle = '#140808';
  g.beginPath(); g.moveTo(90, 150); g.lineTo(110, 70); g.lineTo(130, 150); g.fill();
  g.beginPath(); g.moveTo(190, 150); g.lineTo(210, 70); g.lineTo(230, 150); g.fill();
  g.fillRect(120, 90, 80, 60); g.beginPath(); g.moveTo(115, 92); g.lineTo(160, 40); g.lineTo(205, 92); g.fill();
  for (let i = 0; i < 26; i++) {
    const x = 100 + ((i * 41) % 120), h = 10 + ((i * 13) % 26) * fl, y = 150 - h - ((i * 7) % 30);
    px(i % 3 ? '#ff8a30' : '#ffd070', x, y + Math.sin(t * 6 + i) * 2, 2, h * 0.4);
  }
  g.fillStyle = '#1a0c08'; g.fillRect(0, 150, 320, 30);
  for (let i = 0; i < 40; i++) px('#6a5a50', (i * 83 + t * 6 * (1 + i % 3)) % 320, (i * 47 + t * 14) % 180);
}

// ------------------------------------------------------------------ a crisp 5x7 pixel font for signs drawn on the 320x180 backdrops
// (a canvas font at 8 px turns to mush when the backdrop is scaled up; these are drawn pixel by pixel)
const GLYPHS: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100', ' ': '00000000000000000000000000000000000', '.': '00000000000000000000000000110001100',
  ',': '00000000000000000000001100010001000', ':': '00000011000110000000011000110000000', '-': '00000000000000011111000000000000000',
  '·': '00000000000000000100000000000000000', "'": '00100001000100000000000000000000000', '!': '00100001000010000100001000000000100',
  '?': '01110100010000100010001000000000100', '&': '01100100101010001000101011001001101', '/': '00001000010001000100010001000010000',
  '(': '00010001000100001000010000010000010', ')': '01000001000001000010000100010001000', '%': '11001110010001000100010001001110011',
};
/** Width in backdrop pixels of a pixel-font string at a scale. */
export const pixW = (str: string, sc = 1) => Math.max(0, str.length * 6 * sc - sc);
/** Draw text in the 5x7 pixel font, top-left at x, y (whole pixels, so it stays sharp when scaled up). */
export function pixText(g: CanvasRenderingContext2D, str: string, x: number, y: number, col: string, sc = 1, shadow?: string) {
  const draw = (ox: number, oy: number, c: string) => {
    g.fillStyle = c;
    let cx = Math.round(ox);
    for (const ch of str.toUpperCase()) {
      const gl = GLYPHS[ch] ?? GLYPHS['?'];
      for (let i = 0; i < 35; i++) if (gl.charCodeAt(i) === 49) g.fillRect(cx + (i % 5) * sc, Math.round(oy) + Math.floor(i / 5) * sc, sc, sc);
      cx += 6 * sc;
    }
  };
  if (shadow) draw(x + sc, y + sc, shadow);
  draw(x, y, col);
}

/** Backdrops: the SNN studio aboard Olympus Station, and Neptune orbit (with the Wildfire, and Calder transporting across to her). */
const sprImgs: Record<string, HTMLImageElement> = {};
function sprite(k: string) { if (!sprImgs[k]) { const im = new Image(); im.src = ASSETS[k]; sprImgs[k] = im; } return sprImgs[k]; }
export function drawShip(g: CanvasRenderingContext2D, key: string, frame: number, x: number, y: number, sc = 1) {
  const im = sprite(key), m = META.ships[key];
  if (!m || !im.complete || !im.naturalWidth) return;
  const f = m.frame; g.drawImage(im, (frame % 16) * f, 0, f, f, Math.round(x - f * sc / 2), Math.round(y - f * sc / 2), Math.round(f * sc), Math.round(f * sc));
}
/** AP-8: the Fleet Academy lecture hall. A holo-board turning a trainer, Earth through the window, rows of cadet desks.
 *  Laid out round the two big portraits (left x 22-98, right x 220-300) and the text box (y 128 down). */
function drawClassroom(g: CanvasRenderingContext2D, t: number) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  // walls: navy panels with light strips that pulse in turn
  px('#0a1226', 0, 0, 320, 180);
  for (let i = 0; i < 8; i++) px(i % 2 ? '#0d1730' : '#0b142a', i * 40, 0, 40, 118);
  for (let i = 0; i < 9; i++) px(Math.floor(t * 1.5) % 9 === i ? '#3a5a9a' : '#14203e', i * 40, 0, 1, 118);
  px('#22325a', 0, 116, 320, 2);
  // window, top right: stars drifting and the curve of the Earth
  const wx = 232, wy = 6, ww = 80, wh = 36;
  px('#02040c', wx, wy, ww, wh);
  for (let i = 0; i < 18; i++) px(['#5a6480', '#a8b0c8'][i % 2], wx + ((i * 37 + t * 2) % ww), wy + (i * 23) % 22);
  g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip();
  drawPic(g, 'menu_earth', wx + 46, wy + 130);
  g.restore();
  for (const [x0, y0, w, h] of [[wx - 2, wy - 2, ww + 4, 2], [wx - 2, wy + wh, ww + 4, 2], [wx - 2, wy, 2, wh], [wx + ww, wy, 2, wh], [wx + ww / 2, wy, 2, wh]]) px('#8a94ac', x0, y0, w, h);
  // the Academy name over the board
  px('#1a2850', 100, 10, 120, 13); px('#ffcc66', 100, 10, 120, 1); px('#ffcc66', 100, 22, 120, 1);
  pixText(g, 'FLEET ACADEMY', 160 - pixW('FLEET ACADEMY') / 2, 13, '#ffe08a', 1, '#2a1a08');
  // holo-board: a trainer turning, a scan line sweeping, readouts ticking over
  const bx = 102, by = 28, bw = 116, bh = 80;
  px('#06101c', bx, by, bw, bh);
  for (const [x0, y0, w, h] of [[bx, by, bw, 1], [bx, by + bh - 1, bw, 1], [bx, by, 1, bh], [bx + bw - 1, by, 1, bh]]) px('#3fa8ff', x0, y0, w, h);
  for (let y = by + 4; y < by + bh - 2; y += 6) px('#0c1a2c', bx + 2, y, bw - 4, 1);
  drawShip(g, 'c_escort', Math.floor(t * 4) % 16, bx + 32, by + 38, 1.6);
  px('#2a4a6a', bx + 8, by + 64, 48, 1);
  const sy = by + 2 + ((t * 26) % (bh - 6)); px('rgba(120,220,255,0.35)', bx + 1, sy, bw - 2, 2);
  const lab = ['KESTREL', 'SHD 140', 'HULL 220', 'ENGINES'];
  for (let i = 0; i < 4; i++) pixText(g, lab[i], bx + 61, by + 8 + i * 11, i === Math.floor(t / 1.5) % 4 ? '#ffffff' : '#7fd3ff');
  for (let i = 0; i < 4; i++) { const h = 3 + ((i * 7 + Math.floor(t * 3)) % 9); px(Math.floor(t * 2 + i) % 3 ? '#3fa8ff' : '#9dffb0', bx + 61 + i * 11, by + 72 - h, 7, h); }
  // cadets at their desks, seen from behind, screens glowing
  px('#060a16', 0, 118, 320, 62);
  for (let r = 0; r < 3; r++) {
    const y = 124 + r * 16, sc = 1 + r * 0.15;
    px('#1c2848', 0, y + 7, 320, 3); px('#2c3c66', 0, y + 7, 320, 1);
    for (let i = 0; i < 9; i++) {
      const x = 12 + i * 36 + (r % 2) * 18 - r * 4;
      const bob = Math.floor(t * 1.3 + i * 0.7 + r) % 9 === 0 ? 1 : 0;
      px('#141a2a', x, y - 2 * sc + bob, Math.round(8 * sc), Math.round(9 * sc));
      px(['#2a1e16', '#3a2a1c', '#141012', '#4a3220'][(i + r) % 4], x + 2, y - 8 * sc + bob, Math.round(5 * sc), Math.round(6 * sc));
      px(Math.floor(t * 2.2 + i * 1.3 + r) % 5 === 0 ? '#9dffb0' : '#3f7ac8', x + 10 * sc, y + 3, 5, 3);
    }
  }
}

function drawNews(g: CanvasRenderingContext2D, bg: 'ssn' | 'neptune' | 'shuttle' | 'outbound' | 'proteus', t: number, cue = -1) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  if (bg === 'ssn') {
    // the studio: a wide window onto Earth, the anchor desk, the SNN wall and a scrolling chyron
    g.fillStyle = '#0a0612'; g.fillRect(0, 0, 320, 180);
    g.save(); g.beginPath(); g.rect(96, 18, 210, 104); g.clip();
    // the studio is aboard Olympus Station, so the window looks out on Earth, the Moon and the traffic, not on the station
    g.fillStyle = '#05030c'; g.fillRect(96, 18, 210, 104);
    drawStars(g, 130, COLD);
    drawPic(g, 'menu_luna', 132, 40); drawPic(g, 'menu_earth', 206, 162);
    for (let i = 0; i < 3; i++) { const k = (t * 0.02 + i / 3) % 1; drawShip(g, ['c_freighter', 'c_escort', 'c_carrier'][i], 0, 60 + k * 290, 34 + i * 17, 1); }
    g.restore();
    g.strokeStyle = '#3a2a4a'; g.lineWidth = 3; g.strokeRect(96, 18, 210, 104);
    for (let x = 166; x < 306; x += 70) px('#3a2a4a', x, 18, 2, 104);
    // SNN wall panel: the logo and the name in a crisp pixel font
    g.fillStyle = '#2a0c1a'; g.fillRect(10, 16, 76, 106);
    g.fillStyle = '#c04a80'; g.fillRect(14, 22, 68, 26);
    pixText(g, 'SNN', 48 - pixW('SNN', 3) / 2, 25, '#ffcc66', 3, '#581838');
    pixText(g, 'SOLAR NEWS', 48 - pixW('SOLAR NEWS') / 2, 53, '#f5e6d0');
    pixText(g, 'NETWORK', 48 - pixW('NETWORK') / 2, 63, '#f5e6d0');
    for (let i = 0; i < 5; i++) px(i % 2 ? '#8a2a58' : '#581838', 16, 76 + i * 9, 64, 5);
    // LIVE light
    if (Math.floor(t * 1.6) % 2 === 0) { px('#ff3030', 268, 25, 5, 5); }
    pixText(g, 'LIVE', 276, 24, '#ffdede');
    // desk
    g.fillStyle = '#1a1024'; g.fillRect(0, 128, 320, 52);
    g.fillStyle = '#3a2048'; g.fillRect(0, 126, 320, 4);
    for (let i = 0; i < 10; i++) if (Math.floor(t * 2 + i * 1.3) % 4 === 0) px(['#ffcc66', '#9db6ff', '#c99cf2'][i % 3], 20 + i * 30, 140, 2, 1);
    // chyron
    g.fillStyle = '#c04a80'; g.fillRect(0, 163, 320, 13); g.fillStyle = '#ffcc66'; g.fillRect(0, 163, 50, 13);
    pixText(g, 'SNN LIVE', 2, 166, '#1a0a14');
    g.save(); g.beginPath(); g.rect(52, 163, 268, 13); g.clip();
    const msg = chyron + ' · ', mw = msg.length * 6, off = Math.floor((t * 24) % mw);
    pixText(g, msg + msg + msg, 54 - off, 166, '#fff4f8');
    g.restore();
    return;
  }
  // Neptune orbit: the deep-blue ice giant, the Wildfire on the shakedown line, the Resolute standing off
  g.fillStyle = '#01020a'; g.fillRect(0, 0, 320, 180);
  for (let i = 0; i < 120; i++) px(['#2a2d3a', '#4a5060', '#9db6ff'][(i * 37) % 3], (i * 97 + 13) % 320, (i * 61 + 7) % 180);
  const cx = 250, cy = 150, r = 120;
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  const bands = ['#0c1a50', '#143078', '#1e4aa0', '#163a8c', '#2a5cb8', '#1a3e94', '#2e66c4', '#143078'];
  for (let y = cy - r; y < cy + r; y += 6) { g.fillStyle = bands[Math.floor((y - cy + r) / 6 + Math.sin(y * 0.3) * 0.6 + 8) % bands.length]; g.fillRect(cx - r, y, r * 2, 6); }
  const sh = g.createRadialGradient(cx - 60, cy - 60, 10, cx, cy, r * 1.05); sh.addColorStop(0, 'rgba(160,200,255,0.25)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,10,0.75)');
  g.fillStyle = sh; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (let i = 0; i < 9; i++) px('#d8e8ff', cx - 70 + i * 11 + Math.sin(t * 0.2 + i) * 2, cy - 64 + (i % 3) * 2, 5, 1);
  g.restore();
  g.strokeStyle = 'rgba(110,130,170,0.5)'; g.lineWidth = 1; g.beginPath(); g.ellipse(cx, cy, r * 1.5, r * 0.26, -0.2, Math.PI * 0.95, Math.PI * 1.9); g.stroke();
  const bob = Math.sin(t * 0.9) * 1.5;
  if (bg === 'outbound') return;
  if (bg === 'proteus') {   // the Resolute and the Valiant on watch over the colony, a fat grey moon of ice
    drawPic(g, 'menu_europa', 206, 30); drawPic(g, 'c_starbase', 116, 36, t * SPIN);
    drawShip(g, 'c_cruiser', 0, 178, 60 + bob * 0.5, 1.6); drawShip(g, 'c_cruiser', 0, 150, 104 + bob, 1.2);
    return;
  }
  const RX = 160, RY = 42;   // the Resolute stands off between the two portraits
  drawShip(g, 'c_cruiser', 0, RX, RY + bob * 0.5, 1.4);
  drawShip(g, 'c_aurora', 0, 150, 98 + bob, 2.2);
  // the Wildfire's Lumen spine pulses violet
  const p = 0.5 + 0.5 * Math.sin(t * 2.2); g.fillStyle = `rgba(200,150,255,${0.15 + p * 0.25})`; g.fillRect(122, 97 + bob, 58, 3);
  if (bg === 'shuttle') {
    // Calder transports across from the Resolute to the Wildfire (the same green beam as the Lantern crossing in 1.03),
    // starting on the line that clears him to go
    const A = { x: RX, y: RY + bob * 0.5 }, B = { x: 150, y: 98 + bob };
    if (cue >= 0) {
      const sparkle = (c: { x: number; y: number }, a: number) => {
        if (a <= 0) return;
        for (let i = 0; i < 14; i++) {
          const yy = c.y - 9 + ((i * 7 + t * 40) % 18), xx = c.x - 3 + ((i * 5) % 7) + Math.sin(t * 20 + i) * 1.2;
          px(i % 3 ? `rgba(157,255,176,${a})` : `rgba(255,255,255,${a})`, xx, yy, 1, 1);
        }
        g.strokeStyle = `rgba(157,255,176,${a * 0.6})`; g.lineWidth = 1; g.strokeRect(c.x - 4.5, c.y - 10.5, 9, 21);
      };
      // 0-1.4 s dissolve at the Resolute, 1.0-2.6 s the beam crosses, 2.2-3.8 s he forms on the Wildfire
      sparkle(A, cue < 1.4 ? Math.min(1, cue / 0.4) * (cue > 1.0 ? (1.4 - cue) / 0.4 : 1) : 0);
      const k = (cue - 1.0) / 1.6;
      if (k > 0 && k < 1) for (let i = 0; i < 9; i++) {
        const q = (k * 1.6 + i / 9) % 1, x = A.x + (B.x - A.x) * q + Math.sin(i * 2.3 + t * 9) * 2, y = A.y + (B.y - A.y) * q + Math.cos(i * 1.7 + t * 9) * 2;
        px(i % 3 ? `rgba(157,255,176,${(1 - k) * 0.9})` : `rgba(255,255,255,${1 - k})`, x, y, 1, 1);
      }
      sparkle(B, cue > 2.2 && cue < 3.8 ? Math.min(1, (cue - 2.2) / 0.4) * Math.min(1, (3.8 - cue) / 0.6) : 0);
      if (cue >= 3.8 && Math.floor(t * 3) % 2 === 0) px('#7dff7a', 142, 92 + bob, 2, 2);
    }
  }
}

/** Chapter 3's Kharr backdrops, drawn by hand: the Thane's war hall on Khar'Tuun, Khar'Tuun from orbit with its two moons,
 *  and the vault at Nyx Point with the Heart on its dais (from the cue line on, the Heart is torn away in violet light). */
function drawKharr(g: CanvasRenderingContext2D, bg: 'council' | 'khartuun' | 'vault', t: number, cue = -1, bare = false, station: [number, number] = [206, 28]) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  if (bg === 'council') {
    // red stone hall, pillars, gold banners, a fire pit throwing light, a war table showing the Wildfire footage
    g.fillStyle = '#120605'; g.fillRect(0, 0, 320, 180);
    for (let y = 0; y < 130; y += 8) for (let x = (y / 8) % 2 * 10; x < 320; x += 20) px(y % 16 ? '#1e0b08' : '#240e0a', x, y, 19, 7);
    for (const x of [30, 90, 230, 290]) { px('#3a1610', x - 9, 0, 18, 140); px('#5a2418', x - 9, 0, 3, 140); px('#200a06', x + 6, 0, 3, 140); px('#7a5418', x - 11, 18, 22, 4); px('#7a5418', x - 11, 120, 22, 4); }
    for (const x of [60, 260]) {   // banners: gold with the Dominion's red horn sigil
      const sway = Math.sin(t * 1.2 + x) * 1.5;
      g.fillStyle = '#a87a20'; g.beginPath(); g.moveTo(x - 12, 10); g.lineTo(x + 12, 10); g.lineTo(x + 12 + sway, 72); g.lineTo(x + sway, 64); g.lineTo(x - 12 + sway, 72); g.fill();
      const bx = x + sway * 0.5;   // the Dominion sigil: two horns sweeping up from a crest
      for (let i = 0; i < 12; i++) { const dx = Math.round(i * 0.55 + (i * i) * 0.03); px('#6a1818', bx - 2 - dx, 46 - i * 2, 2, 2); px('#6a1818', bx + 1 + dx, 46 - i * 2, 2, 2); }
      px('#6a1818', bx - 3, 44, 7, 6); px('#e8c060', bx, 46, 1, 2);
    }
    const fl = 0.7 + 0.3 * Math.sin(t * 8) * Math.sin(t * 5.1);
    const grd = g.createRadialGradient(160, 150, 4, 160, 150, 140); grd.addColorStop(0, `rgba(255,140,50,${0.4 * fl})`); grd.addColorStop(1, 'rgba(60,10,0,0)');
    g.fillStyle = grd; g.fillRect(0, 40, 320, 140);
    g.fillStyle = '#1a0806'; g.fillRect(0, 138, 320, 42);
    px('#3a1a10', 100, 118, 120, 22); px('#5a2a18', 100, 118, 120, 3);   // the war table
    // the table's projection: the Wildfire's violet strike, looping
    const k = (t * 0.5) % 1;
    g.fillStyle = 'rgba(120,200,255,0.18)'; g.fillRect(118, 70, 84, 46);
    px('#9db6ff', 130, 92, 6, 2); px('#e8c060', 186, 92, 6, 3);
    if (k > 0.3 && k < 0.6) { const q = (k - 0.3) / 0.3; px('#d8b4ff', 136 + q * 50, 92, 4, 1); }
    if (k >= 0.6 && k < 0.75 && Math.floor(t * 12) % 2) px('#ffffff', 184, 89, 10, 8);
    for (let i = 0; i < 7; i++) { const y = 150 - ((t * 30 + i * 9) % 30); px(i % 2 ? '#ffcc66' : '#ff7a2a', 156 + (i * 5) % 9 + Math.sin(t * 7 + i) * 2, y, 2, 2); }
    px('#2a0c08', 140, 150, 40, 8);
    return;
  }
  if (bg === 'khartuun') {
    // Khar'Tuun from orbit: red continents and ember seas under a red sun, Ossa and Rhel, the Thane's fleet at anchor
    g.fillStyle = '#05020a'; g.fillRect(0, 0, 320, 180);
    for (let i = 0; i < 110; i++) px(['#2a1d24', '#4a3038', '#c8a0a0'][(i * 37) % 3], (i * 97 + 13) % 320, (i * 61 + 7) % 180);
    const sun = g.createRadialGradient(18, 20, 2, 18, 20, 60); sun.addColorStop(0, 'rgba(255,200,160,0.9)'); sun.addColorStop(0.2, 'rgba(240,90,50,0.5)'); sun.addColorStop(1, 'rgba(120,20,10,0)');
    g.fillStyle = sun; g.fillRect(0, 0, 100, 90);
    // the same world and moons as the Kharr main menu
    drawPic(g, 'menu_khartuun', 200, 196);
    drawPic(g, 'menu_ossa', 112, 24); drawPic(g, 'menu_rhel', 292, 22);
    drawPic(g, 'k_starbase', ...station, t * SPIN);
    if (bare) return;
    const bob = Math.sin(t * 0.8) * 1.2;
    drawShip(g, 'k_dread', 0, 156, 70 + bob, 1.6);
    drawShip(g, 'k_warbird', 0, 122, 104 - bob, 1.1); drawShip(g, 'k_warbird', 0, 184, 108 + bob, 1.1);
    drawShip(g, 'k_raider', 0, 212, 90 - bob, 1); drawShip(g, 'k_raider', 0, 112, 56 + bob, 1);
    return;
  }
  // the vault at Nyx Point: a vast carved chamber, the Heart of Nyx pulsing on its dais, the Keepers kneeling
  g.fillStyle = '#07040c'; g.fillRect(0, 0, 320, 180);
  for (let i = 0; i < 12; i++) { const x = 10 + i * 28; px('#140c1e', x, 0, 14, 180); px('#1c1228', x, 0, 2, 180); for (let y = 12; y < 170; y += 22) px('#2a1c3a', x + 4, y, 6, 2); }
  const taken = cue >= 0, k = taken ? Math.min(1, cue / 3) : 0;
  const pulse = 0.55 + 0.45 * Math.sin(t * (taken ? 6 : 1.4));
  const lit = taken ? 1 - k * 0.85 : 1;
  const grd = g.createRadialGradient(160, 92, 2, 160, 92, 110); grd.addColorStop(0, `rgba(210,160,255,${0.5 * pulse * lit})`); grd.addColorStop(1, 'rgba(60,20,100,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 320, 180);
  px('#241632', 120, 120, 80, 10); px('#30203f', 110, 130, 100, 12); px('#3a2850', 120, 120, 80, 2);
  if (k < 1) {
    const hy = 98 - k * 110;
    g.fillStyle = pulse > 0.75 ? '#f0e0ff' : '#b080f0';
    g.beginPath(); g.moveTo(160, hy - 16); g.lineTo(170, hy); g.lineTo(160, hy + 16); g.lineTo(150, hy); g.closePath(); g.fill();
    px('#ffffff', 158, hy - 6, 3, 10);
    if (taken) { g.strokeStyle = `rgba(157,182,255,${0.8 - k * 0.5})`; g.lineWidth = 1; g.beginPath(); g.moveTo(160, hy); g.lineTo(160, 0); g.stroke(); }
  }
  for (let i = 0; i < 6; i++) { const x = 48 + i * 46 + (i > 2 ? 20 : 0); if (Math.abs(x - 160) < 30) continue; px('#d0c8b0', x, 140, 10, 14); px('#a49a84', x + 2, 134, 6, 6); px('#8a6ac0', x + 4, 136, 2, 1); }
  g.fillStyle = '#0c0814'; g.fillRect(0, 156, 320, 24);
}

/** Chapter 4's Mars backdrops, drawn by hand: the Assembly hall on Port Helios, Port Helios from orbit over the Martian
 *  equator, and the summit hall on Helix Station (from the cue line on, the windows flash violet as the dark ships fire). */
function drawMars(g: CanvasRenderingContext2D, bg: 'assembly' | 'helios' | 'summit', t: number, cue = -1, bare = false, station: [number, number] = [160, 46]) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  if (bg === 'helios') {
    // the same Mars and Tharsis Dock as the OMU main menu, traffic streaming out to the Belt
    g.fillStyle = '#060304'; g.fillRect(0, 0, 320, 180);
    drawStars(g, 120, WARM);
    drawPic(g, 'menu_sol', 296, 18);
    drawPic(g, 'menu_mars', 176, 206); drawPic(g, 'menu_phobos', 236, 40); drawPic(g, 'menu_deimos', 86, 30);
    const [sx, sy] = station, bob = Math.sin(t * 0.6) * 0.8;
    drawPic(g, 'm_starbase', sx, sy, t * SPIN);
    for (let i = 0; i < 4; i++) { const k = (t * 0.05 + i * 0.25) % 1; drawShip(g, 'm_freighter', 0, sx + 48 + k * (300 - sx), sy + 10 - k * 40 + bob, 0.7); }
    if (!bare) drawShip(g, 'm_cruiser', 0, 150, 106 - bob, 1.4);
    return;
  }
  if (bg === 'assembly') {
    // the Assembly of the Ochrai-Martian Union: a carved Ochrai rock chamber with human steel galleries, the red dome above
    g.fillStyle = '#140806'; g.fillRect(0, 0, 320, 180);
    const dome = g.createRadialGradient(160, -40, 10, 160, -40, 220); dome.addColorStop(0, 'rgba(255,140,80,0.55)'); dome.addColorStop(1, 'rgba(60,10,0,0)');
    g.fillStyle = dome; g.fillRect(0, 0, 320, 120);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + i * 0.1); g.strokeStyle = 'rgba(255,170,110,0.25)'; g.beginPath(); g.moveTo(160, -20); g.lineTo(160 + Math.cos(a) * 260, -20 + Math.sin(a) * 140); g.stroke(); }
    for (let y = 60; y < 150; y += 6) for (let x = (y / 6) % 2 * 6; x < 320; x += 12) px(y % 12 ? '#2a120c' : '#32160e', x, y, 11, 5);   // carved rock
    for (const y of [70, 96, 122]) { px('#4a4a52', 0, y, 320, 3); px('#7a7a84', 0, y, 320, 1); for (let x = 6; x < 320; x += 14) px(Math.floor(t * 1.5 + x) % 5 ? '#e8a060' : '#ffe0a0', x, y - 4, 2, 3); }   // steel galleries, delegates' lamps
    px('#5a2a18', 130, 128, 60, 30); px('#8a4a24', 130, 128, 60, 3); px('#d09a34', 157, 134, 6, 6);   // the lectern and the OMU seal
    g.fillStyle = '#0c0504'; g.fillRect(0, 158, 320, 22);
    return;
  }
  // the summit hall on Helix Station: a long table, four flags (Earth, Mars, the Belt, the Kharr), big windows on the dark
  g.fillStyle = '#05060a'; g.fillRect(0, 0, 320, 180);
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 76; px('#0a0c14', x, 14, 66, 74); px('#1c2030', x, 14, 66, 2); px('#1c2030', x, 86, 66, 2);
    for (let k = 0; k < 14; k++) px(['#3a4050', '#7a8098', '#c8d0e8'][(k * 7 + i) % 3], x + (k * 23 + i * 11) % 64 + 1, 18 + (k * 17) % 66);
  }
  const fl = cue >= 0 ? Math.max(0, Math.sin(cue * 9)) * Math.max(0, 1 - cue / 6) : 0;
  if (fl > 0) { g.fillStyle = `rgba(200,150,255,${0.55 * fl})`; for (let i = 0; i < 4; i++) g.fillRect(20 + i * 76, 14, 66, 74); }
  const cols = ['#5a9ae8', '#e0703a', '#e0c890', '#c4a06a'];
  for (let i = 0; i < 4; i++) { const x = 52 + i * 72, sway = Math.sin(t * 1.3 + i) * 1.2; px('#6a6a70', x, 96, 1, 34); g.fillStyle = cols[i]; g.beginPath(); g.moveTo(x + 1, 96); g.lineTo(x + 19 + sway, 98); g.lineTo(x + 18 + sway, 110); g.lineTo(x + 1, 108); g.fill(); }
  px('#2a2420', 40, 140, 240, 10); px('#4a4038', 40, 140, 240, 2);   // the table
  for (let i = 0; i < 8; i++) px(i % 2 ? '#9a8a7a' : '#c8b8a0', 56 + i * 28, 132, 6, 8);   // delegates' chairs
  g.fillStyle = '#0a0a0e'; g.fillRect(0, 158, 320, 22);
}

/** An SNN segment: the studio, or any scene broadcast live on SNN. */
export const isSnn = (sc: Scene) => sc.bg === 'ssn' || /\bSNN\b/.test(sc.loc);

/** Play a visual-novel scene. Resolves when the last line has been read or the scene is skipped. */
export function playScene(sc: Scene, music?: MusicKind): Promise<void> {
  return new Promise(res => {
    let el = document.getElementById('story');
    if (!el) {
      el = document.createElement('div'); el.id = 'story';
      el.innerHTML = `<canvas class="bg" width="320" height="180"></canvas>
        <div class="top"><span class="loc"></span><button class="pill ghost skip">Skip</button></div>
        <div class="actors"><div class="cport actor l"></div><div class="cport actor r"></div></div>
        <div class="box"><div class="who"></div><div class="txt"></div><div class="more">▼</div></div>`;
      document.body.appendChild(el);
    }
    const root = el;
    const cv = $('canvas', root) as HTMLCanvasElement, g = cv.getContext('2d')!;
    const L = new Portrait($('.actor.l', root)), R = new Portrait($('.actor.r', root));
    const who = $('.who', root), txt = $('.txt', root), more = $('.more', root);
    const typer = new Typer(txt, 38);
    $('.loc', root).textContent = sc.loc;
    chyron = sc.chyron ?? CHYRON;
    // the side's story theme, or a scene's own (the Nyx theme when the crystal stirs); every SNN segment gets the SNN news theme
    const mu: MusicKind | undefined = isSnn(sc) ? 'snn' : sc.music ?? music; if (mu) audio.music(mu);
    let left = sc.left ?? null, right = sc.right ?? null;
    const setActors = () => {
      L.set(left); R.set(right);
      $('.actor.l', root).classList.toggle('on', !!left); $('.actor.r', root).classList.toggle('on', !!right);
    };
    setActors();
    let i = -1, raf = 0, last = performance.now(), t = 0, done = false, cueT = -1;
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf); root.classList.remove('show');
      document.removeEventListener('keydown', key); res();
    };
    const next = () => {
      i++;
      if (i >= sc.lines.length) { finish(); return; }
      const ln = sc.lines[i], sp = CAST[ln.who];
      // a speaker who isn't on stage steps in on the side that suits them
      if (sp?.port && ln.who !== left && ln.who !== right) { if (ln.who === 'calder' || !left) left = ln.who; else right = ln.who; setActors(); }
      who.textContent = sp ? (sp.title ? `${sp.name} · ${sp.title}` : sp.name) : ln.who;
      $('.actor.l', root).classList.toggle('dim', ln.who !== left);
      $('.actor.r', root).classList.toggle('dim', ln.who !== right);
      if (ln.cue && cueT < 0) cueT = t;
      if (ln.sfx) audio.play(ln.sfx);
      typer.start(ln.text);
      audio.play('click', 0.5);
    };
    const advance = () => { if (!typer.done) typer.finish(); else next(); };
    const key = (e: KeyboardEvent) => {
      if (!root.classList.contains('show')) return;
      if (e.code === 'Escape') { e.preventDefault(); finish(); }
      else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); }
    };
    document.addEventListener('keydown', key);
    $('.box', root).onclick = advance;
    ($('.skip', root) as HTMLButtonElement).onclick = finish;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
      drawBackdrop(g, sc.bg, t, cueT < 0 ? -1 : t - cueT, { view: sc.view });
      typer.tick(dt);
      const speaking = typer.done ? null : sc.lines[i]?.who;
      L.talking = !!speaking && speaking === left; R.talking = !!speaking && speaking === right;
      L.tick(dt); R.tick(dt);
      more.style.visibility = typer.done ? 'visible' : 'hidden';
      raf = requestAnimationFrame(loop);
    };
    root.classList.add('show');
    next();
    raf = requestAnimationFrame(loop);
  });
}

// ------------------------------------------------------------------ debrief
export interface DebriefInfo {
  win: boolean; title: string; reason: string; stars: number; rules: string;
  lines: { text: string; state: 'done' | 'failed' | 'miss' }[];
  onRetry: () => void; onContinue: () => void; continueLabel: string;
  skip?: { label: string; note: string; onClick: () => void };   // A.1: fast-track to Chapter 1
}
/** Between the Fleet Academy and Chapter 1: choose the campaign difficulty, then watch "What came before" or go straight
 *  to Mission 1.01. One small screen, two clicks (review 2026-12-14: no long text before play). */
export function chooseAfterAcademy(historySeen: boolean, cur: 'cadet' | 'captain' | 'admiral'): Promise<{ difficulty: 'cadet' | 'captain' | 'admiral'; watch: boolean }> {
  return new Promise(res => {
    const el = document.createElement('div'); el.id = 'postAcad';
    let diff = cur;
    const DIFFS = [['cadet', 'Cadet', 'Enemy fire hits softer. For the story.'], ['captain', 'Captain', 'As the game was made to be played.'], ['admiral', 'Admiral', 'Enemy fire hits harder. For veterans.']] as const;
    const draw = () => {
      el.innerHTML = `<div class="panel">
        <div class="endh"><img src="${ASSETS.badge_uesc}" alt=""><div><div class="title">Your posting, Commander</div><div class="subtitle">Choose the campaign difficulty. You can change it on the galaxy map.</div></div></div>
        <div class="diffs">${DIFFS.map(([k, n, t]) => `<button class="pill ${k === diff ? 'on peach' : 'ghost'}" data-d="${k}"><b>${n}</b><span>${t}</span></button>`).join('')}</div>
        <p class="hist">${historySeen ? 'Want a reminder of the story so far before Chapter 1?' : 'New to the story? "What came before" tells it in about four minutes, from the Jupiter Civil War to 2240.'}</p>
        <div class="btnrow"><button class="pill tan big" id="paWatch">Watch "What came before"</button><button class="pill peach launch" id="paGo">Begin Chapter 1</button></div></div>`;
      el.querySelectorAll<HTMLButtonElement>('[data-d]').forEach(b => b.onclick = () => { diff = b.dataset.d as typeof diff; audio.play('click'); draw(); });
      ($('#paWatch', el) as HTMLButtonElement).onclick = () => { el.remove(); res({ difficulty: diff, watch: true }); };
      ($('#paGo', el) as HTMLButtonElement).onclick = () => { el.remove(); res({ difficulty: diff, watch: false }); };
    };
    draw();
    document.getElementById('app')!.appendChild(el);
  });
}

export function showDebrief(d: DebriefInfo) {
  let el = document.getElementById('debrief');
  if (!el) {
    el = document.createElement('div'); el.id = 'debrief'; el.className = 'screen';
    document.getElementById('app')!.appendChild(el);
  }
  el.innerHTML = `<div class="panel">
    <div class="endh"><img src="${ASSETS[document.body.classList.contains('sp-kharr') ? 'badge_kharr' : document.body.classList.contains('sp-mars') ? 'badge_mars' : document.body.classList.contains('sp-fang') ? 'badge_fang' : 'badge_uesc']}" alt=""><div class="endt"><div class="title" style="color:${d.win ? 'var(--green)' : 'var(--red)'}">${d.win ? 'Mission complete' : 'Mission failed'}</div><div class="subtitle">${esc(d.title)}</div></div>
    ${d.win ? `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < d.stars ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.35}s"></i>`).join('')}</div>` : ''}</div>
    <div class="why">${esc(d.reason)}</div>
    <ul class="dl${d.lines.length > 4 ? ' two' : ''}">${d.lines.map(l => `<li class="${l.state}">${l.state === 'done' ? '✓' : l.state === 'failed' ? '✗' : '·'} ${esc(l.text)}</li>`).join('')}</ul>
    ${d.win ? `<div class="rule">${esc(d.rules)}</div>` : ''}
    <div class="btnrow"><button class="pill tan big" id="dbRetry">${d.win ? 'Replay' : 'Try again'}</button><button class="pill peach launch" id="dbGo">${esc(d.continueLabel)}</button></div>
    ${d.skip ? `<div class="dbskip"><span>${esc(d.skip.note)}</span><button class="pill blue big" id="dbSkip">${esc(d.skip.label)}</button></div>` : ''}
  </div>`;
  if (d.skip) ($('#dbSkip', el) as HTMLButtonElement).onclick = d.skip.onClick;
  ($('#dbRetry', el) as HTMLButtonElement).onclick = d.onRetry;
  ($('#dbGo', el) as HTMLButtonElement).onclick = d.onContinue;
  return el;
}
