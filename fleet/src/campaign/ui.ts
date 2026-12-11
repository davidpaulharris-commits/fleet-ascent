// Campaign screens and overlays: animated comms portraits, the in-mission comms box, objectives, tutorial prompts,
// cinema bars, visual-novel story scenes and the debrief. Plain DOM over the game, styled in campaign.css.
import { ASSETS } from '../assets';
import { audio, type MusicKind } from '../audio/audio';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

// ------------------------------------------------------------------ the cast
export interface Speaker { name: string; title: string; port?: string; tone: 'uesc' | 'raider' | 'unknown' | 'civil'; static?: string }
export const CAST: Record<string, Speaker> = {
  calder: { name: 'Cdr Ash Calder', title: 'UESC Resolute', port: 'portrait_calder', tone: 'uesc' },
  hale: { name: 'Fleet Admiral Hale', title: 'UESC Command', port: 'portrait_hale', tone: 'uesc' },
  korrath: { name: 'Thane Korrath', title: 'Kharr Dominion', port: 'portrait_korrath', tone: 'raider' },
  kade: { name: 'Kade Renn', title: '', port: 'portrait_kade', tone: 'civil' },
  lyra: { name: 'Lyra Voss', title: '', port: 'portrait_lyra', tone: 'civil' },
  talon: { name: 'Talon Raithe', title: '', port: 'portrait_talon', tone: 'civil' },
  hearthlight: { name: 'Hearthlight', title: 'colony freighter', tone: 'civil', static: 'AUDIO ONLY' },
  raider: { name: 'Raider', title: 'unregistered gunboat', tone: 'raider', static: 'NO ID' },
  foreman: { name: 'Foreman Dace', title: 'Kessler Deep', tone: 'civil', static: 'AUDIO ONLY' },
  lifeline: { name: 'Lifeline', title: 'evacuation transport', tone: 'uesc', static: 'AUDIO ONLY' },
  lantern: { name: 'UESC Lantern', title: 'ship\'s computer', tone: 'uesc', static: 'TELEMETRY' },
  engineer: { name: 'Engineering', title: 'UESC Resolute', tone: 'uesc', static: 'INTERNAL' },
  olympus: { name: 'Olympus Control', title: 'Earth orbit', tone: 'uesc', static: 'OLYMPUS' },
  convoy: { name: 'Convoy lead', title: 'Lumen freighter Dawnward', tone: 'civil', static: 'AUDIO ONLY' },
  unknown: { name: '??????', title: 'unknown contact', tone: 'unknown', static: '- - -' },
};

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
    this.shown = Math.min(this.text.length, this.shown + dt * this.cps);
    this.el.textContent = this.text.slice(0, Math.floor(this.shown));
    if (this.shown >= this.text.length) this.done = true;
  }
}

// ------------------------------------------------------------------ in-mission overlay
export interface ObjView { id: string; text: string; state: 'active' | 'done' | 'failed'; optional?: boolean; count?: string; fresh?: boolean }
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
      <div class="m-prompt" id="mPrompt"><div class="k">TUTORIAL</div><div class="t"></div></div>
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
  }
  destroy() {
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
    }
    if (this.cur) {
      this.typer.tick(dt);
      this.port.talking = !this.typer.done;
      this.cMore.textContent = this.typer.done ? 'tap to continue' : '';
      if (this.typer.done) {
        this.holdLeft -= dt;
        if (this.holdLeft <= 0) {
          const l = this.cur; this.cur = null; l.res();
          if (!this.queue.length) this.comms.classList.remove('show');
        }
      }
    }
    this.port.tick(dt);
  }

  objectives(list: ObjView[], title = 'OBJECTIVES') {
    const vis = list;
    const done = vis.filter(o => !o.optional && o.state === 'done').length, req = vis.filter(o => !o.optional).length;
    this.objEl.innerHTML = `<div class="h"><span>${esc(title)}</span><b>${done}/${req}</b></div><ul>${vis.map(o =>
      `<li class="${o.state}${o.optional ? ' opt' : ''}${o.fresh ? ' new' : ''}">${o.optional ? 'Optional: ' : ''}${esc(o.text)}${o.count ? `<span class="c">${esc(o.count)}</span>` : ''}</li>`).join('')}</ul>${this.timerText ? `<div class="m-timer${/^0:[0-5]/.test(this.timerText) ? ' low' : ''}">${esc(this.timerText)}</div>` : ''}`;
    for (const o of list) o.fresh = false;
    this.objEl.style.display = list.length ? '' : 'none';
  }

  /** A tutorial prompt at the top of the view. Text may use <kbd>…</kbd>. Optionally highlight a HUD element. */
  prompt(html: string | null, hlSelector?: string) {
    if (!html) { this.promptEl.classList.remove('show'); this.highlight(null); return; }
    $('.t', this.promptEl).innerHTML = html;
    this.promptEl.classList.remove('show'); void this.promptEl.offsetWidth; this.promptEl.classList.add('show');
    this.highlight(hlSelector ?? null);
    audio.play('research', 0.4);
  }
  highlight(sel: string | null) {
    this.hl?.classList.remove('tut-hl'); this.hl = null;
    if (sel) { this.hl = document.querySelector(sel); this.hl?.classList.add('tut-hl'); }
  }

  cinema(on: boolean) {
    if (document.body.classList.contains('cine') !== on) {
      document.body.classList.toggle('cine', on);
      // the side panel leaves the layout, so let the game canvas take the full width straight away
      requestAnimationFrame(() => dispatchEvent(new Event('resize')));
    }
    if (!on) this.captionText(null);
  }
  captionText(t: string | null) { if (t) this.caption.textContent = t; this.caption.classList.toggle('show', !!t); }
}

// ------------------------------------------------------------------ story scenes
export interface StoryLine { who: string; text: string }
export interface Scene { bg: 'bridge' | 'orbit' | 'mining' | 'hold' | 'stars'; loc: string; left?: string; right?: string; lines: StoryLine[]; music?: MusicKind }

let bgImgs: Record<string, HTMLImageElement> = {};
function bgImage(k: string) {
  if (!bgImgs[k]) { const im = new Image(); im.src = ASSETS['bg_' + k]; bgImgs[k] = im; }
  return bgImgs[k];
}

/** Draw a 320x180 backdrop, with a little life in it. */
export function drawBackdrop(g: CanvasRenderingContext2D, bg: Scene['bg'], t: number) {
  g.imageSmoothingEnabled = false;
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
  const im = bgImage(bg);
  if (im.complete) g.drawImage(im, 0, 0);
  if (bg === 'bridge') {
    // console lights blink
    for (let i = 0; i < 14; i++) if (Math.floor(t * 2 + i * 1.7) % 3 === 0) { g.fillStyle = ['#ff9e5e', '#9db6ff', '#ffcc66', '#7dff7a'][i % 4]; g.fillRect(30 + i * 19, 150 + (i % 3) * 5, 2, 1); }
  } else if (bg === 'mining') {
    for (let i = 0; i < 5; i++) if (Math.floor(t * 1.5 + i) % 2 === 0) { g.fillStyle = '#ff4040'; g.fillRect(60 + i * 48, 70 + (i % 2) * 22, 1, 1); }
  } else if (bg === 'orbit') {
    for (let i = 0; i < 24; i++) if (Math.floor(t * 1.2 + i * 0.7) % 4 === 0) { g.fillStyle = '#fff0b8'; g.fillRect((i * 53) % 320, 160 + (i * 7) % 18, 1, 1); }
  }
}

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
    const mu = sc.music ?? music; if (mu) audio.music(mu);   // the side's story theme, or a scene's own (the Nyx theme when the crystal stirs)
    let left = sc.left ?? null, right = sc.right ?? null;
    const setActors = () => {
      L.set(left); R.set(right);
      $('.actor.l', root).classList.toggle('on', !!left); $('.actor.r', root).classList.toggle('on', !!right);
    };
    setActors();
    let i = -1, raf = 0, last = performance.now(), t = 0, done = false;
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
      drawBackdrop(g, sc.bg, t);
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
}
export function showDebrief(d: DebriefInfo) {
  let el = document.getElementById('debrief');
  if (!el) {
    el = document.createElement('div'); el.id = 'debrief'; el.className = 'screen';
    document.getElementById('app')!.appendChild(el);
  }
  el.innerHTML = `<div class="panel">
    <div class="endh"><img src="${ASSETS.badge_uesc}" alt=""><div><div class="title" style="color:${d.win ? 'var(--green)' : 'var(--red)'}">${d.win ? 'Mission complete' : 'Mission failed'}</div><div class="subtitle">${esc(d.title)}</div></div></div>
    ${d.win ? `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < d.stars ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.35}s"></i>`).join('')}</div>` : ''}
    <div class="why">${esc(d.reason)}</div>
    <ul class="dl">${d.lines.map(l => `<li class="${l.state}">${l.state === 'done' ? '✓' : l.state === 'failed' ? '✗' : '·'} ${esc(l.text)}</li>`).join('')}</ul>
    ${d.win ? `<div class="rule">${esc(d.rules)}</div>` : ''}
    <div class="btnrow"><button class="pill tan big" id="dbRetry">${d.win ? 'Replay' : 'Try again'}</button><button class="pill peach launch" id="dbGo">${esc(d.continueLabel)}</button></div>
  </div>`;
  ($('#dbRetry', el) as HTMLButtonElement).onclick = d.onRetry;
  ($('#dbGo', el) as HTMLButtonElement).onclick = d.onContinue;
  return el;
}
