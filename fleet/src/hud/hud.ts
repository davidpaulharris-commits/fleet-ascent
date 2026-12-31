// HTML overlay in the Bridge Console style: menus, top bar, build sidebar, selected-ship card, minimap, log, in-game menu.
import { isNav, type Session } from '../game/Session';
import type { Unit, World } from '../game/World';
import {
  RES, DEFS, RESEARCH, POWER_MODES, SPECIALS, WORLD, DIFFICULTY, STANCES, SPECIES, SPECIES_ORDER, PLAYER_COLOURS, MAPS, SKIRMISH_MAPS, NEUTRAL, NEUTRAL_COLOUR, VERSION, FORMATIONS,
  type Difficulty, type PowerMode, type Stance, type PatrolShape, type Formation, type GameSetup, type SpeciesId, type ResearchDef, missing,
} from '../game/data';
import { TICKER_COLS, tickerRun } from './ticker';
import { ASSETS } from '../assets';
import { MenuBg, type MenuTheme } from './menuScene';
import { LogoIntro } from './logoIntro';
import { audio } from '../audio/audio';
import CREW_HTML from '../crew/crew.html?raw';
import CREW_FLIGHT from '../crew/flight.js?raw';
import CREW_JOBS from '../crew/jobs.js?raw';
import CREW_TAP from '../crew/tap.js?raw';
import { prefs } from '../game/prefs';
import QRCode from 'qrcode';
import { HostLobby, ClientLobby, HostNet, ClientNet, newCode, joinLink, myPid, type LobbyState, type Seat } from '../net/online';
import { onlineReady } from '../net/transport';
import type { NetLink } from '../game/Session';

export interface LaunchOpts { me?: number; net?: (s: Session) => NetLink }

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const fmt = (n: number) => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : Math.floor(n).toLocaleString('en-GB');
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const shortName = (key: string) => DEFS[key].short ?? DEFS[key].name;

/** What the skirmish setup screen remembers between games. */
interface SetupState {
  map: string; difficulty: Difficulty;
  players: { species: SpeciesId; colour: string }[];   // [you, bot 1, bot 2]
  ally: 0 | 1 | 2 | 3;                                   // 3-player maps: 0 free-for-all, 1 you+bot 1, 2 you+bot 2, 3 bot 1+bot 2
}
const DEFAULT_SETUP: SetupState = {
  map: 'jovian', difficulty: 'captain', ally: 0,
  players: [{ species: 'uesc', colour: '#9db6ff' }, { species: 'kharr', colour: '#7dff7a' }, { species: 'mars', colour: '#ff9e5e' }],
};
const TEAMS: Record<number, number[]> = { 0: [0, 1, 2], 1: [0, 0, 1], 2: [0, 1, 0], 3: [0, 1, 1] };

export class Hud {
  s: Session | null = null;
  get me() { return this.s?.me ?? 0; }
  tab: 'ships' | 'research' = 'ships';
  resSig = '';
  logFilter: 'all' | 'alert' | 'bad' | 'good' | 'info' | 'comms' = 'all';
  logSig = '';
  flashRs = '';
  selKey = '';
  moreOpen = false;
  formOpen = false;   // the formation picker above a multi-ship selection
  openSecs = new Set<string>(); // research sections start collapsed
  timer = 0;
  onHome: () => void = () => {};
  private launch: (g: GameSetup, o?: LaunchOpts) => void;
  private quit: () => void;
  private bg: MenuBg;
  private intro: LogoIntro | null = null;
  private setup: SetupState;
  private menuOpen = false;
  private wasPaused = false;
  private ended = false;
  lastGame: GameSetup | null = null;
  /** Campaign hooks: the Campaign button, and where Quit goes from a mission. */
  onCampaign: () => void = () => {};
  onHistory: () => void = () => {};
  onArchives: () => void = () => {};
  afterQuit: (() => void) | null = null;
  private colourRe: { re: RegExp; map: Map<string, string> } | null = null;

  constructor(root: HTMLElement, launch: (g: GameSetup, o?: LaunchOpts) => void, quit: () => void) {
    this.launch = launch; this.quit = quit;
    root.innerHTML = TEMPLATE;
    this.bg = new MenuBg($('#menuBg') as HTMLCanvasElement);
    let saved: SetupState | null = null;
    try { saved = JSON.parse(localStorage.getItem('fa-setup') || 'null'); } catch { saved = null; }
    this.setup = saved && saved.players?.length === 3 && SKIRMISH_MAPS.some(m => m.id === saved!.map) ? saved : structuredClone(DEFAULT_SETUP);
    this.wireMenus();
    this.wireSound(root);
    // first time the title screen opens: the logo's ships fly in and build it (skip with a click or key).
    // The title music waits until the logo is formed (or the intro is skipped).
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.intro = new LogoIntro($('#opening'));
      void this.intro.play().then(() => { this.intro = null; if ($('#opening').classList.contains('show')) audio.music('menu'); });
    }
    this.show('opening');
  }

  // ================================================================ menus
  /** Show one full-screen panel (or none, to reveal the game). Menu screens get the animated traffic behind them. */
  show(id: string | null) {
    if (id !== 'opening') this.intro?.skip();
    $$('.screen').forEach(e => e.classList.toggle('show', e.id === id));
    const menu = !!id && $('#' + id).classList.contains('menu');
    $('#menuBg').style.display = menu ? 'block' : 'none';
    if (menu) this.bg.setFront(id === 'opening');
    if (menu) this.bg.start(); else this.bg.stop();
    if (menu && !this.intro?.playing) audio.music('menu');
    if (menu) this.applyTheme();
    if (id === 'mainMenu') { this.renderCampPanel(); this.renderLocks(); }
    if (id === 'saveSlots') { this.naming = 0; this.renderSlots(); }
  }

  // ================================================================ bridge console: campaign panel, save slots, settings
  /** Filled in by the campaign: what the active save (or a given slot) holds. */
  campInfo: (slot?: number) => CampInfo | null = () => null;
  onContinue: () => void = () => {};
  onSkipAcademy: () => void = () => {};
  /** Skirmish and the Captain's Chair stay locked until the Academy or 1.01 is done. Online is open to everyone from the start (Dave, 2026-12-31). */
  modesOpen: () => boolean = () => true;
  /** The Solancy are the reward for finishing Chapter 8, in Skirmish only. Online, every fleet is open to everyone. */
  solancyOpen: () => boolean = () => true;
  private fleetOpen(id: SpeciesId) { return SPECIES[id].playable && (id !== 'solace' || this.hosting || this.solancyOpen()); }
  /** The Feedback pop-up. It writes an email in the player's own mail app, so nothing is sent unless they send it. */
  private wireFeedback() {
    const wrap = $('#fbWrap'), box = $('#fbText') as HTMLTextAreaElement, note = $('#fbNote');
    let kind = 'Idea';
    const pickKind = (k: string) => { kind = k; wrap.querySelectorAll<HTMLElement>('[data-fb]').forEach(b => { b.className = b.dataset.fb === k ? 'go' : 'alt'; b.setAttribute('aria-pressed', String(b.dataset.fb === k)); }); };
    const where = () => { const c = this.campInfo(); return `Fleet Ascent ${VERSION}${c && !c.empty ? `, up to mission ${c.mission}` : ''}`; };
    const body = () => `${box.value.trim()}\n\n(${where()})`;
    const close = () => { wrap.hidden = true; $('#mmFeedback').focus(); };
    const empty = () => { if (box.value.trim()) return false; note.textContent = 'Write a few words first.'; box.focus(); return true; };
    $('#mmFeedback').onclick = () => { pickKind(kind); note.textContent = ''; $('#fbInfo').textContent = `Added to your message: ${where()}`; wrap.hidden = false; box.focus(); };
    wrap.querySelectorAll<HTMLElement>('[data-fb]').forEach(b => b.onclick = () => pickKind(b.dataset.fb!));
    $('#fbSend').onclick = () => {
      if (empty()) return;
      const a = document.createElement('a');
      a.href = `mailto:${FEEDBACK_MAIL}?subject=${encodeURIComponent(`Fleet Ascent feedback: ${kind}`)}&body=${encodeURIComponent(body().replace(/\n/g, '\r\n'))}`;
      a.click();
      note.textContent = 'Your email app should open: press Send there. If nothing opens, use Copy message.';
    };
    $('#fbCopy').onclick = () => {
      if (empty()) return;
      const bad = () => { box.select(); note.textContent = 'Could not copy. Select the text and press Ctrl+C.'; };
      void copyText(body()).then(ok => { if (ok) note.textContent = `Copied. Paste it into an email to ${FEEDBACK_MAIL}`; else bad(); });
    };
    $('#fbClose').onclick = close;
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
    wrap.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key !== 'Tab') return;
      const f = [...wrap.querySelectorAll<HTMLElement>('button, textarea, a')], i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    };
  }

  /** Which menu themes are open. Each appears with its chapter, so none gives anything away before then. */
  menuThemes: () => MenuTheme[] = () => ['uesc'];
  applyTheme() {
    const open = this.menuThemes(), want = prefs.get().menuTheme, th: MenuTheme = open.includes(want) ? want : 'uesc';
    for (const k of ['kharr', 'mars']) document.body.classList.toggle('menu-' + k, th === k);
    this.bg.setTheme(th);
    audio.menuTheme(({ uesc: 'menu', kharr: 'menu_kharr', mars: 'cine_mars' } as const)[th]);
    $('#mmTheme').hidden = open.length < 2;
    $$<HTMLButtonElement>('[data-theme]').forEach(b => {
      const k = b.dataset.theme as MenuTheme, on = k === th;
      b.hidden = !open.includes(k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
  }
  private renderLocks() {
    const open = this.modesOpen();
    for (const id of ['#mmSkirmish', '#mmCrew']) {
      const b = $(id); b.classList.toggle('locked', !open);
      b.title = open ? '' : 'Locked: finish the Fleet Academy (or Mission 1.01) to unlock';
      b.querySelector('i.lk')?.remove();
      if (!open) b.insertAdjacentHTML('beforeend', '<i class="lk">LOCKED</i>');
    }
  }
  /** The Resolute: Captain's Chair (called crew mode in the code): walk the Resolute and Olympus Station on foot. It runs in its own frame, over the main menu. */
  openCrew() {
    if (document.getElementById('crewFrame')) return;
    audio.music('crew');
    void openCrewFrame('crew').then(() => { audio.music('menu'); this.renderCampPanel(); });
  }
  private lockedNote() {
    audio.play('click');
    const el = $('#mmCamp'); const n = document.createElement('div'); n.className = 'locknote';
    n.textContent = 'This unlocks when you finish the Fleet Academy (or Mission 1.01) in the campaign. Online is open now.';
    el.querySelector('.locknote')?.remove(); el.prepend(n); setTimeout(() => { n.remove(); if (!el.textContent?.trim()) el.innerHTML = ''; }, 4000);
  }
  onSlot: (n: number, act: 'play' | 'restart' | 'delete' | 'new') => void = () => {};
  onSlotName: (n: number, name: string) => void = () => {};
  private naming = 0;   // the slot whose nickname is being edited
  private confirmSlot = 0;
  /** Which panel shows in the middle of the main menu: none until CAMPAIGN or THE RESOLUTE is clicked. */
  private menuPane: '' | 'camp' | 'crew' = '';
  private crewConfirm = false;
  private setMenuPane(p: '' | 'camp' | 'crew') { this.menuPane = this.menuPane === p ? '' : p; if (this.menuPane) this.foldMulti(false); this.crewConfirm = false; audio.play('click'); this.renderCampPanel(); }
  private foldMulti(open: boolean) {
    $('#mmMultiSub').classList.toggle('open', open); $('#mmMulti').setAttribute('aria-expanded', String(open)); $('#mmMulti .caret').textContent = open ? '▼' : '▶';
    this.markNav();
  }
  /** Gold marks the menu choice whose panel is open, and only that one. */
  private markNav() {
    const multi = $('#mmMultiSub').classList.contains('open');
    for (const [id, on] of [['mmCampaign', this.menuPane === 'camp'], ['mmCrew', this.menuPane === 'crew'], ['mmMulti', multi && !this.menuPane]] as const) {
      const b = $('#' + id); b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
  }
  private renderCrewPanel() {
    const el = $('#mmCamp'); el.classList.add('crew');
    let d: { area?: string; where?: string; label?: string; done?: { hale?: boolean }; ship?: { docked?: boolean }; job?: { title?: string } | null } | null = null;
    try { d = JSON.parse(localStorage.getItem('fa-crew-1') || 'null'); } catch { d = null; }
    const where = d?.label ? d.label.split(' · ').map(w => esc(w)).join(' · ') : '';
    const open = this.modesOpen();
    el.innerHTML = `<div class="k1">FREE ROAM</div>
      <div class="k2">${d?.ship?.docked === false ? `The Resolute is ${esc(d.where || 'out among the planets')}` : 'The Resolute is docked at Olympus Station'}</div>
      <h1>The Resolute: Captain's Chair</h1>
      <p>Leave the battle map and walk your ship and Olympus Station on foot. Meet the crew, try the firing range, and report to the Fleet Admiral. Then take the captain's chair, fly the Resolute from Earth to Saturn, and answer whatever Reyes calls you to the bridge for.</p>
      ${open ? `<p class="dim">${d ? `Last time: ${where || 'shore leave in progress'}${d.job?.title ? `. On a job: ${esc(d.job.title)}` : ''}` : 'No shore leave yet. You start on the bridge.'}</p>` : '<p class="dim">Unlocks when you finish the Fleet Academy (or Mission 1.01) in the campaign.</p>'}
      ${open ? `<div class="bcbtns"><button class="go" id="mmCrewGo">${d ? 'CONTINUE' : 'BEGIN'}</button>${d ? `<button class="alt" id="mmCrewNew">${this.crewConfirm ? 'CONFIRM?' : 'START AFRESH'}</button>` : ''}</div>` : ''}`;
    if (!open) return;
    $('#mmCrewGo').onclick = () => { audio.unlock(); this.openCrew(); };
    const nb = document.getElementById('mmCrewNew');
    if (nb) nb.onclick = () => {
      if (!this.crewConfirm) { this.crewConfirm = true; audio.play('click'); this.renderCampPanel(); return; }
      try { localStorage.removeItem('fa-crew-1'); } catch { /* storage may be unavailable */ }
      this.crewConfirm = false; audio.unlock(); this.openCrew();
    };
  }
  private renderCampPanel() {
    const c = this.campInfo(), el = $('#mmCamp');
    el.classList.remove('crew');
    this.markNav();
    if (this.menuPane === 'crew') return this.renderCrewPanel();
    if (!c || this.menuPane !== 'camp') { el.innerHTML = ''; return; }
    if (c.suggestHistory) {
      // a new player: suggest the history cinematic before Mission 1.01
      el.innerHTML = `<div class="k1">CAMPAIGN · SAVE ${c.slot}${c.nick ? ' · ' + esc(c.nick.toUpperCase()) : ''} · NEW RECRUIT</div>
        <div class="k2">Before you begin</div>
        <h1>Watch "What came before"</h1>
        <p>New to Fleet Ascent? We suggest you watch this first. In about ${c.historyMins ?? 8} minutes it tells the story so far, from the Jupiter Civil War to the eve of the Lumen Wars, and gives you a sense of the universe you're about to fight in.</p>
        <p class="dim">You can watch it any time from Archives → Cinematics.</p>
        <div class="bcbtns"><button class="go" id="mmHistory">WATCH FIRST</button><button class="alt" id="mmSkipHist">SKIP · BEGIN</button></div>`;
      $('#mmHistory').onclick = () => { audio.unlock(); this.onHistory(); };
      $('#mmSkipHist').onclick = () => { audio.unlock(); this.onContinue(); };
      return;
    }
    if (c.academy) {
      // a new player (or one part-way through training): the Fleet Academy comes first; old hands can skip it
      el.innerHTML = `<div class="k1">CAMPAIGN · SAVE ${c.slot}${c.nick ? ' · ' + esc(c.nick.toUpperCase()) : ''} · CADET ASH CALDER</div>
        <div class="k2">${esc(c.label ?? 'Fleet Academy')}</div>
        <h1>Fleet Academy · ${esc(c.missionTitle)}</h1>
        <p>${esc(c.blurb)}</p>
        <p class="dim">Three short training missions, then the story. New to Fleet Ascent? Start here.</p>
        <div class="bcbtns three"><button class="go" id="mmContinue">${c.fresh ? 'BEGIN' : 'CONTINUE'}</button>${c.canSkip ? '<button class="alt" id="mmSkipAcad">SKIP ACADEMY</button>' : ''}<button class="alt" id="mmSlots">SAVE SLOTS</button></div>`;
      $('#mmContinue').onclick = () => { audio.unlock(); this.onContinue(); };
      const sk = document.getElementById('mmSkipAcad'); if (sk) sk.onclick = () => { audio.unlock(); this.onSkipAcademy(); };
      $('#mmSlots').onclick = () => this.show('saveSlots');
      return;
    }
    el.innerHTML = `<div class="k1">CAMPAIGN · SAVE ${c.slot}${c.nick ? ' · ' + esc(c.nick.toUpperCase()) : ''} · ${esc((c.lead ?? 'Cdr Ash Calder').toUpperCase())}</div>
      <div class="k2">Chapter ${c.chapter} · ${esc(c.chapterTitle)}</div>
      <h1>Mission ${c.mission} · ${esc(c.missionTitle)}</h1>
      <p>${esc(c.blurb)}</p>
      ${c.chapters.map(ch => `<div class="pips"><span class="pl">CHAPTER ${ch.n}</span>${Array.from({ length: ch.total }, (_, i) => `<i class="${i < ch.done ? 'done' : i === ch.done && ch.n === c.chapter ? 'cur blink' : ''}"></i>`).join('')}${ch.n === c.chapter ? `<span class="sum">${c.done} of ${c.planned} missions${c.time ? ' · ' + hm(c.time) : ''}</span>` : ''}</div>`).join('')}
      <div class="bcbtns three"><button class="go" id="mmContinue">BEGIN MISSION</button><button class="alt" id="mmGalaxy">GALAXY MAP</button><button class="alt" id="mmSlots">SAVE SLOTS</button></div>`;
    $('#mmContinue').onclick = () => { audio.unlock(); this.onContinue(); };
    $('#mmGalaxy').onclick = () => { audio.unlock(); this.onCampaign(); };
    $('#mmSlots').onclick = () => this.show('saveSlots');
  }
  private renderSlots() {
    const el = $('#slotList'), cols = ['#e0a63c', '#6f86a6', '#9a8352'];
    el.innerHTML = [1, 2, 3].map(n => {
      const c = this.campInfo(n), conf = this.confirmSlot === n;
      const nick = c?.nick ?? '';
      const nameBox = this.naming === n ? `<span class="nick"><input id="nickIn" maxlength="20" placeholder="Nickname, e.g. Dad" value="${esc(nick)}"><button class="go" data-nick="${n}">SAVE NAME</button></span>` : '';
      const nameBtn = `<button class="el nickb" data-nick-edit="${n}" title="Give this save a nickname">${nick ? 'RENAME' : 'NAME'}</button>`;
      if (!c || c.empty) return `<div class="slot empty"><span class="tab" style="background:${cols[n - 1]}">SAVE ${n}</span><div class="info">${nameBox || `<b>${nick ? `<span class="nk">${esc(nick)}</span> · ` : ''}Empty slot</b>`}<span>Start the campaign at the Fleet Academy</span></div><div class="acts">${nameBtn}<button class="go" data-slot="${n}" data-sa="new">NEW CAMPAIGN</button></div></div>`;
      const when = c.saved ? new Date(c.saved) : null;
      const ago = when ? (when.toDateString() === new Date().toDateString() ? `today ${when.toTimeString().slice(0, 5)}` : when.toLocaleDateString()) : '';
      return `<div class="slot ${c.active ? 'active' : ''}"><span class="tab" style="background:${cols[n - 1]}">SAVE ${n}</span>
        <div class="info">${nameBox || `<b>${nick ? `<span class="nk">${esc(nick)}</span> · ` : ''}${esc(c.lead ?? 'Cdr Ash Calder')}${c.active ? ' · <em>playing</em>' : ''}</b>`}<span>${c.academy ? 'Fleet Academy' : `Chapter ${c.chapter} · ${esc(c.chapterTitle)}`} · Next: ${c.mission} ${esc(c.missionTitle)}</span><span class="dim">${c.done} of ${c.planned} missions${c.time ? ' · ' + hm(c.time) : ''}${ago ? ' · ' + ago : ''}</span></div>
        <div class="acts">${nameBtn}<button class="go" data-slot="${n}" data-sa="play">CONTINUE</button><button class="red" data-slot="${n}" data-sa="restart">${conf ? 'CONFIRM?' : 'RESTART'}</button><button class="blue" data-slot="${n}" data-sa="delete">${this.confirmSlot === -n ? 'CONFIRM?' : 'DELETE'}</button></div></div>`;
    }).join('');
    el.querySelectorAll<HTMLButtonElement>('[data-nick-edit]').forEach(b => b.onclick = () => {
      const n = +b.dataset.nickEdit!; this.naming = this.naming === n ? 0 : n; this.confirmSlot = 0; audio.play('click'); this.renderSlots();
      const i = el.querySelector<HTMLInputElement>('#nickIn'); if (i) { i.focus(); i.select(); }
    });
    const saveNick = () => {
      const i = el.querySelector<HTMLInputElement>('#nickIn'); if (!i || !this.naming) return;
      this.onSlotName(this.naming, i.value); this.naming = 0; audio.play('click'); this.renderSlots();
    };
    el.querySelectorAll<HTMLButtonElement>('[data-nick]').forEach(b => b.onclick = saveNick);
    const ni = el.querySelector<HTMLInputElement>('#nickIn');
    if (ni) ni.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') saveNick(); if (e.key === 'Escape') { this.naming = 0; this.renderSlots(); } };
    el.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b => b.onclick = () => {
      const n = +b.dataset.slot!, a = b.dataset.sa as 'play' | 'restart' | 'delete' | 'new';
      if (a === 'restart' && this.confirmSlot !== n) { this.confirmSlot = n; this.renderSlots(); return; }
      if (a === 'delete' && this.confirmSlot !== -n) { this.confirmSlot = -n; this.renderSlots(); return; }
      this.confirmSlot = 0;
      audio.unlock(); this.onSlot(n, a);
      if (a === 'delete') this.renderSlots();
    });
  }
  private renderSettings() {
    const p = prefs.get();
    $$<HTMLInputElement>('[data-pref]').forEach(i => { i.checked = !!(p as unknown as Record<string, unknown>)[i.dataset.pref!]; });
    $$<HTMLButtonElement>('[data-speed]').forEach(b => { const on = Math.abs(+b.dataset.speed! - p.textSpeed) < 0.01; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $$<HTMLButtonElement>('[data-vision]').forEach(b => { const on = b.dataset.vision === p.vision; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $$<HTMLButtonElement>('[data-compass]').forEach(b => { const on = b.dataset.compass === p.compass; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $$<HTMLInputElement>('[data-full]').forEach(i => { i.checked = !!document.fullscreenElement; });
  }

  private wireMenus() {
    const toMain = () => {
      audio.unlock(); audio.play('start');
      // opened from a friend's invite link: straight to joining their game
      const code = new URLSearchParams(location.search).get('join');
      if (code && !this.usedJoinLink) { this.usedJoinLink = true; this.showOnline(code); return; }
      this.show('mainMenu');
    };
    const skipIntro = () => { if (!this.intro?.playing) return false; this.intro.skip(); this.soundWasOff = false; return true; };
    $('#pressStart').onclick = () => { if (!skipIntro()) toMain(); };
    // if the browser held the title music back, the first tap or key just turns the sound on and stays on the title screen
    // a click or key during the intro just skips to the finished title screen (and lets the music start)
    $('#opening').onclick = (e) => { if (skipIntro()) return; if ((e.target as HTMLElement).id === 'pressStart') return; if (this.soundWasOff) { this.soundWasOff = false; return; } toMain(); };
    document.addEventListener('keydown', (e) => {
      if ($('#helpScreen').classList.contains('show')) {
        const cur = +($('#helpScreen [data-htab].on') as HTMLElement).dataset.htab!;
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); this.helpTab(cur + (e.code === 'ArrowDown' ? 1 : -1)); }
        else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); ($('#helpClose') as HTMLElement).click(); }
        return;
      }
      if ($('#opening').classList.contains('show') && !e.repeat) {
        e.preventDefault();
        if (skipIntro()) return;
        if (this.soundWasOff && e.code !== 'Enter' && e.code !== 'Space') { this.soundWasOff = false; return; }
        toMain(); return;
      }
      if (this.s && !this.ended && !$('.screen.show')) {
        if (e.code === 'KeyJ' || (e.code === 'Escape' && this.menuOpen)) { e.preventDefault(); this.toggleGameMenu(); }
        else if (!this.menuOpen && !(e.target instanceof HTMLInputElement)) {
          if (e.code === 'KeyN' && !e.repeat) this.toggleBuild();
          else if (e.code === 'Escape' && this.buildOpen && this.s.mode === 'none' && !this.s.selected.size) this.toggleBuild(false);
        }
      }
    });
    $('#mmCampaign').onclick = () => { audio.unlock(); this.setMenuPane('camp'); };
    $('#mmSkirmish').onclick = () => { if (!this.modesOpen()) return this.lockedNote(); this.hosting = false; this.renderSkirmish(); this.show('skirmish'); };
    $('#mmOnline').onclick = () => this.showOnline();
    // Multiplayer folds Skirmish and Online under one main-menu entry
    $('#mmMulti').onclick = () => { const open = !$('#mmMultiSub').classList.contains('open'); this.menuPane = ''; this.foldMulti(open); this.renderCampPanel(); audio.play('click'); };
    $('#mmCrew').onclick = () => { audio.unlock(); this.setMenuPane('crew'); };
    $('#olHost').onclick = () => { this.saveName(); this.hosting = true; this.renderSkirmish(); this.show('skirmish'); };
    $('#olJoin').onclick = () => this.join();
    ($('#olCode') as HTMLInputElement).onkeydown = (e) => { if (e.key === 'Enter') this.join(); };
    $('#lbStart').onclick = () => this.hostStart();
    $('#lbLeave').onclick = () => this.leaveLobby();
    $('#lbCopy').onclick = () => { void copyText(this.lobbyLink).then(ok => { $('#lbCopy').textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { $('#lbCopy').textContent = 'Copy link'; }, 1500); }); };
    $('#mmCodex').onclick = () => { audio.unlock(); this.onArchives(); };
    $$<HTMLButtonElement>('[data-theme]').forEach(b => b.onclick = () => { prefs.set({ menuTheme: b.dataset.theme as MenuTheme }); this.applyTheme(); });
    this.wireFeedback();
    $('#mmHelp').onclick = () => this.openHelp('mainMenu');
    $('#mmSettings').onclick = () => { this.renderSettings(); this.show('settings'); };
    $$<HTMLButtonElement>('[data-stab]').forEach(b => b.onclick = () => {
      $$('[data-stab]').forEach(x => x.classList.toggle('on', x === b));
      $$('[data-spage]').forEach(pg => { pg.hidden = pg.dataset.spage !== b.dataset.stab; });
    });
    $$<HTMLInputElement>('[data-pref]').forEach(i => i.onchange = () => prefs.set({ [i.dataset.pref!]: i.checked }));
    $$<HTMLButtonElement>('[data-speed]').forEach(b => b.onclick = () => { prefs.set({ textSpeed: +b.dataset.speed! }); this.renderSettings(); });
    $$<HTMLButtonElement>('[data-vision]').forEach(b => b.onclick = () => { prefs.set({ vision: b.dataset.vision as 'full' | 'fog' | 'open' }); this.renderSettings(); });
    $$<HTMLButtonElement>('[data-compass]').forEach(b => b.onclick = () => { prefs.set({ compass: b.dataset.compass as 'auto' | 'on' | 'off' }); this.renderSettings(); });
    $$<HTMLInputElement>('[data-full]').forEach(i => i.onchange = () => {
      if (i.checked) document.documentElement.requestFullscreen?.().catch(() => { i.checked = false; });
      else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    });
    // the bridge-console screens are laid out at 1280 x 720 and scaled to fit the window
    const fitStage = () => document.body.style.setProperty('--bcs', String(Math.min(innerWidth / 1280, innerHeight / 720)));
    addEventListener('resize', fitStage); fitStage();
    $$('[data-back]').forEach(b => b.onclick = () => this.show(b.dataset.back!));
    $('#skLaunch').onclick = () => this.go();
    const helpTab = (i: number) => {
      const n = HELP.length; i = (i + n) % n;
      $$('[data-htab]').forEach(x => x.classList.toggle('on', x.dataset.htab === String(i)));
      $$('[data-hpage]').forEach(pg => { pg.hidden = pg.dataset.hpage !== String(i); });
    };
    this.helpTab = helpTab;
    $$<HTMLButtonElement>('[data-htab]').forEach(b => b.onclick = () => { audio.play('click'); helpTab(+b.dataset.htab!); });
    $('#helpClose').onclick = () => {
      if (this.helpBack === 'game') { this.show(null); this.openGameMenu(); }
      else this.show(this.helpBack);
    };
    $('#again').onclick = () => { 
      if (this.rematchCode) { const code = this.rematchCode; this.rematchCode = ''; this.quit(); this.showOnline(code); this.join(); return; }
      if (this.online) { this.offerRematch(); return; }
      if (this.lastGame) { this.ended = false; this.show(null); this.launch(structuredClone(this.lastGame)); }
    };
    new MutationObserver(() => { this.endButtons(); }).observe($('#end'), { attributes: true, attributeFilter: ['class'] });
    $('#endMenu').onclick = () => { this.ended = false; this.quit(); this.show('mainMenu'); };
  }
  private helpBack = 'mainMenu';
  private helpTab: (i: number) => void = () => {};
  /** From the main menu How to play sits on the menu backdrop; in a battle it covers the paused game with a dark veil (no menu music). */
  private openHelp(from: string) {
    this.helpBack = from;
    $('#helpScreen').classList.toggle('menu', from !== 'game');
    this.show('helpScreen');
  }
  private usedJoinLink = false;
  // online play
  private hosting = false;
  private friends = [false, true, true];   // per seat: a friend (true) or a bot (false); seat 0 is the host
  private hostLobby: HostLobby | null = null;
  private clientLobby: ClientLobby | null = null;
  private lobbyLink = '';
  private online = false;
  private soundWasOff = false;

  /** Volume sliders and mute buttons (main menu, game menu, top bar), plus a soft click on every button. */
  private wireSound(root: HTMLElement) {
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b && !(b as HTMLButtonElement).disabled && b.id !== 'pressStart') audio.play('click'); });
    const sync = () => {
      const st = audio.settings;
      const lv: Record<string, number> = { master: prefs.get().master, music: st.music, sfx: st.sfx };
      $$('.vbar').forEach(v => {
        const x = lv[v.dataset.vol!] ?? 0, n = Math.round(x * 12);
        (v.querySelector('.vv') as HTMLElement).textContent = String(Math.round(x * 100));
        v.querySelectorAll('i').forEach((seg, i) => seg.classList.toggle('on', 11 - i < n));
        v.classList.toggle('muted', st.muted);
      });
      $$<HTMLInputElement>('[data-snd-mute]').forEach(i => { i.checked = st.muted; });
      $$('[data-snd="mute"]').forEach(b => { b.textContent = st.muted ? 'Sound off' : 'Sound on'; b.classList.toggle('on', !st.muted); b.setAttribute('aria-pressed', String(!st.muted)); });
      const t = $('#sndBtn'); t.innerHTML = speakerIcon(st.muted); t.classList.toggle('ghost', st.muted); t.title = st.muted ? 'Sound is off (click to turn on)' : 'Sound is on (click to mute)';
    };
    // vertical volume bars like the HUD side bars: click or drag up and down a bar; arrow keys when focused
    const setVol = (k: string, x: number) => {
      x = Math.max(0, Math.min(1, Math.round(x * 12) / 12));
      if (k === 'master') { prefs.set({ master: x }); if (x > 0 && audio.settings.muted) audio.set({ muted: false }); }
      else audio.set({ [k]: x, muted: false } as Partial<typeof audio.settings>);
      sync();
    };
    $$('.vbar').forEach(v => {
      const box = v.querySelector('.vbox') as HTMLElement, k = v.dataset.vol!;
      v.tabIndex = 0; v.setAttribute('role', 'slider'); v.setAttribute('aria-label', `${k} volume`);
      const at = (e: PointerEvent) => { const r = box.getBoundingClientRect(); setVol(k, 1 - (e.clientY - r.top) / r.height); };
      box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); at(e); box.onpointermove = (m) => at(m); };
      box.onpointerup = () => { box.onpointermove = null; audio.play('ready'); };
      v.onkeydown = (e) => {
        const cur = k === 'master' ? prefs.get().master : (audio.settings as unknown as Record<string, number>)[k];
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setVol(k, cur + 1 / 12); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setVol(k, cur - 1 / 12); }
      };
    });
    $$<HTMLInputElement>('[data-snd-mute]').forEach(i => i.onchange = () => audio.set({ muted: i.checked }));
    $$('[data-snd="mute"]').forEach(b => b.onclick = () => audio.set({ muted: !audio.settings.muted }));
    $('#sndBtn').onclick = () => audio.set({ muted: !audio.settings.muted });
    // title screen hint while the browser is holding the music back
    const hint = () => {
      const off = !audio.running && !audio.settings.muted;
      $('#soundHint').hidden = !off;
      if (off) this.soundWasOff = true;
    };
    root.addEventListener('pointerdown', () => { this.soundWasOff = !audio.running && !audio.settings.muted; }, { capture: true });
    audio.onChange(() => { sync(); hint(); });
    sync();
    setTimeout(hint, 600);
  }

  private saveSetup() { try { localStorage.setItem('fa-setup', JSON.stringify(this.setup)); } catch { /* storage may be unavailable */ } }

  /** The maps on offer: some open with the campaign chapter that first visits them, so nothing is spoiled. */
  private skMaps() { const open = this.menuThemes(); return SKIRMISH_MAPS.filter(m => !m.opens || open.includes(m.opens === 3 ? 'kharr' : 'mars')); }
  private renderSkirmish() {
    const st = this.setup, map = this.skMaps().find(m => m.id === st.map) ?? SKIRMISH_MAPS[0];
    st.map = map.id;
    const n = map.players;
    // a fleet picked for an online battle may still be locked in Skirmish
    for (const p of st.players) if (!this.fleetOpen(p.species)) { const id = SPECIES_ORDER.find(k => this.fleetOpen(k) && !st.players.some(q => q.species === k)) ?? 'uesc'; p.species = id; if (!st.players.some(q => q.colour === SPECIES[id].colour)) p.colour = SPECIES[id].colour; }
    const teams = n === 3 ? TEAMS[st.ally] : [0, 1];
    // map cards
    // every preview sits in the same-shaped frame (so the card text lines up), with the map letterboxed inside it
    const FR = 14 / 9;
    const sizeOf = (m: typeof map) => m.xl ? 'XL' : m.world.w > 1600 ? 'Large' : m.world.w > 1400 ? 'Long' : 'Standard';
    $('#skMaps').innerHTML = this.skMaps().map(m => { const r = m.world.w / m.world.h, iw = r >= FR ? 100 : r / FR * 100, ih = r >= FR ? FR / r * 100 : 100; return `<button class="mapcard ${m.id === st.map ? 'on' : ''}" data-map="${m.id}" aria-pressed="${m.id === st.map}">
      <span class="mpf"><span class="mp" style="width:${iw}%;height:${ih}%"><img src="${ASSETS['world_' + m.id]}" alt="">
      ${m.starts.map((s, i) => `<i style="left:${s.x / m.world.w * 100}%;top:${s.y / m.world.h * 100}%;background:${st.players[i].colour}"></i>`).join('')}
      ${m.posts.map(p => `<i class="post" style="left:${p.x / m.world.w * 100}%;top:${p.y / m.world.h * 100}%"></i>`).join('')}</span></span>
      <span class="mn">${m.name.replace(' (XL)', '')}</span><span class="mi">${sizeOf(m)} · ${m.players} players</span></button>`; }).join('');
    $('#skBlurb').innerHTML = `<b>${map.name.replace(' (XL)', '')}</b>${map.blurb}`;
    // commanders
    const rows = [];
    for (let i = 0; i < n; i++) {
      const p = st.players[i];
      const species = SPECIES_ORDER.map(id => {
        const sp = SPECIES[id], open = this.fleetOpen(id);
        return `<button class="spb ${p.species === id ? 'on' : ''} ${open ? '' : 'locked'}" data-pl="${i}" data-sp="${id}" ${open ? '' : 'disabled'}
          title="${open ? `${sp.name} · ${sp.tagline}` : `Locked. ${sp.lockNote}`}" aria-label="${sp.name}${open ? '' : ' (locked)'}"><img src="${ASSETS[sp.badge]}" alt=""></button>`;
      }).join('');
      const cols = PLAYER_COLOURS.map(c => `<button class="sw ${p.colour === c ? 'on' : ''}" data-pl="${i}" data-col="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('');
      const sp = SPECIES[p.species];
      rows.push(`<div class="cmdr" style="--pc:${p.colour}">
        <div class="who"><img src="${ASSETS[sp.badge]}" alt=""><span><b>${this.seatLabel(i)}</b><em style="color:${p.colour}">${sp.name}</em>${n === 3 ? `<small>Team ${teams[i] + 1}</small>` : ''}${i === 0 ? `<small class="rec">${recordLine(p.species, this.hosting)}</small>` : ''}</span></div>
        <div class="pick">${this.hosting && i > 0 ? `<div class="fb"><button class="pill ${this.friends[i] ? 'on' : 'ghost'}" data-fb="${i}" data-v="1">Friend</button><button class="pill ${this.friends[i] ? 'ghost' : 'on'}" data-fb="${i}" data-v="0">Bot</button>${this.friends[i] ? '<span class="trait">Your friend picks their own species and colour in the lobby.</span>' : ''}</div>` : ''}
        ${this.hosting && i > 0 && this.friends[i] ? '' : `<div class="sps">${species}</div><div class="sws">${cols}</div><div class="trait">${sp.tagline}</div>`}</div>${this.hosting && i > 0 && this.friends[i] ? "" : `<img class="flag" src="${ASSETS[SHIPPIC[p.species] ?? "icon_cruiser"]}" alt="">`}</div>`);
    }
    $('#skPlayers').innerHTML = rows.join('') + (this.fleetOpen('solace') ? '' : `<p class="sklock"><img src="${ASSETS[SPECIES.solace.badge]}" alt=""><span>${SPECIES.solace.lockNote}.</span></p>`);
    const allyOpts: [number, string][] = [[0, 'Free for all'], [1, `You + ${this.seatLabel(1)}`], [2, `You + ${this.seatLabel(2)}`], [3, `${this.seatLabel(1)} + ${this.seatLabel(2)}`]];
    $('#skTitle').textContent = this.hosting ? 'HOST AN ONLINE BATTLE' : 'SKIRMISH SETUP';
    $('#skLaunch').textContent = this.hosting ? 'OPEN LOBBY' : 'LAUNCH';
    $('#skBack').dataset.back = this.hosting ? 'online' : 'mainMenu';
    $('#skirmish').classList.toggle('three', n === 3);
    $('#skAlly').style.display = n === 3 ? '' : 'none';
    $('#skAllyBtns').innerHTML = allyOpts.map(([v, l]) => `<button class="pill ${st.ally === v ? 'on' : 'ghost'}" data-ally="${v}">${l}</button>`).join('');
    $('#skDiffBtns').innerHTML = (Object.keys(DIFFICULTY) as Difficulty[]).map(d => `<button class="pill ${st.difficulty === d ? 'on' : 'ghost'}" data-diff="${d}">${DIFFICULTY[d].label}</button>`).join('');
    // wiring
    $$('[data-map]').forEach(b => b.onclick = () => { st.map = b.dataset.map!; this.saveSetup(); this.renderSkirmish(); });
    $$('.spb[data-sp]').forEach(b => b.onclick = () => {
      const i = +b.dataset.pl!, id = b.dataset.sp as SpeciesId;
      const p = st.players[i];
      // keep the species' own colour if it is free
      const want = SPECIES[id].colour, taken = st.players.some((q, j) => j !== i && j < n && q.colour === want);
      p.species = id; if (!taken) p.colour = want;
      this.saveSetup(); this.renderSkirmish();
    });
    $$('.sw[data-col]').forEach(b => b.onclick = () => {
      const i = +b.dataset.pl!, c = b.dataset.col!;
      const other = st.players.findIndex((q, j) => j !== i && q.colour === c);
      if (other >= 0) st.players[other].colour = st.players[i].colour;   // swap, so colours stay unique
      st.players[i].colour = c;
      this.saveSetup(); this.renderSkirmish();
    });
    $$('[data-ally]').forEach(b => b.onclick = () => { st.ally = +b.dataset.ally! as SetupState['ally']; this.saveSetup(); this.renderSkirmish(); });
    $$('[data-diff]').forEach(b => b.onclick = () => { st.difficulty = b.dataset.diff as Difficulty; this.saveSetup(); this.renderSkirmish(); });
    $$('[data-fb]').forEach(b => b.onclick = () => { this.friends[+b.dataset.fb!] = b.dataset.v === '1'; this.renderSkirmish(); });
    $('#skSummary').innerHTML = this.summary();
  }
  private summary() {
    const st = this.setup, map = MAPS.find(m => m.id === st.map)!, n = map.players, teams = n === 3 ? TEAMS[st.ally] : [0, 1];
    const name = (i: number) => `<span style="color:${st.players[i].colour}">${this.seatLabel(i)}${this.hosting && i > 0 && this.friends[i] ? '' : ` (${SPECIES[st.players[i].species].short})`}</span>`;
    const groups = new Map<number, number[]>();
    for (let i = 0; i < n; i++) { const g = groups.get(teams[i]) ?? []; g.push(i); groups.set(teams[i], g); }
    return `${map.name}: ${[...groups.values()].map(g => g.map(name).join(' + ')).join(' <b>vs</b> ')} · ${DIFFICULTY[st.difficulty].label}`;
  }
  private seatLabel(i: number) { return i === 0 ? 'You' : this.hosting && this.friends[i] ? `Friend ${i}` : `Bot ${i}`; }
  private go() {
    if (this.hosting) { this.openLobby(); return; }
    this.online = false; this.hostNet = null; this.rematchCode = '';
    const st = this.setup, map = MAPS.find(m => m.id === st.map)!, n = map.players;
    const teams = n === 3 ? TEAMS[st.ally] : [0, 1];
    const g: GameSetup = { map: map.id, difficulty: st.difficulty, players: st.players.slice(0, n).map((p, i) => ({ species: p.species, colour: p.colour, team: teams[i], human: i === 0 })) };
    this.lastGame = structuredClone(g);
    this.ended = false;
    this.show(null);
    this.launch(g);
  }

  // ================================================================ online: host or join with a room code
  private myName() { try { return localStorage.getItem('fa-name') || ''; } catch { return ''; } }
  private saveName() { const v = ($('#olName') as HTMLInputElement).value.trim().slice(0, 16); try { localStorage.setItem('fa-name', v); } catch { /* ignore */ } return v || 'Commander'; }
  private showOnline(code = '') {
    ($('#olName') as HTMLInputElement).value = this.myName();
    ($('#olCode') as HTMLInputElement).value = code;
    $('#olRec').textContent = SPECIES_ORDER.filter(k => SPECIES[k].playable).map(k => `${SPECIES[k].short}: ${recordLine(k, true)}`).join('   ·   ');
    $('#olMsg').textContent = '';
    $('#olNote').innerHTML = onlineReady() ? 'One player hosts: their device runs the battle. Friends join with the room code, the link or the QR code. Laptops and desktops can play together.'
      : '<b>Online play isn\'t connected to a game server yet</b>, so for now it only links tabs open on this same device (handy for testing).';
    this.show('online');
    if (code) ($('#olJoin') as HTMLButtonElement).focus();
  }
  private openLobby() {
    const st = this.setup, map = MAPS.find(m => m.id === st.map)!, n = map.players;
    const teams = n === 3 ? TEAMS[st.ally] : [0, 1];
    const seats: Seat[] = st.players.slice(0, n).map((p, i) => ({ kind: i === 0 ? 'host' : this.friends[i] ? 'open' : 'bot', species: p.species, colour: p.colour, team: teams[i],
      name: i === 0 ? this.myName() || 'Host' : undefined, pid: i === 0 ? myPid : undefined }));
    this.enterLobby({ code: newCode(), map: map.id, difficulty: st.difficulty, seats });
  }
  private enterLobby(state: LobbyState) {
    this.hostLobby = new HostLobby(state);
    this.hostLobby.onChange = () => this.renderLobby();
    this.lobbyLink = joinLink(state.code);
    QRCode.toDataURL(this.lobbyLink, { margin: 1, width: 220, color: { dark: '#000000', light: '#ffffff' } }).then(url => { ($('#lbQr') as HTMLImageElement).src = url; }).catch(() => {});
    this.renderLobby();
    this.show('lobby');
  }
  private join() {
    const code = ($('#olCode') as HTMLInputElement).value.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) { $('#olMsg').textContent = 'Enter the 4-letter room code from the host.'; return; }
    const name = this.saveName();
    $('#olMsg').textContent = `Looking for game ${code}…`;
    const cl = new ClientLobby(code, name);
    this.clientLobby = cl;
    this.lobbyLink = joinLink(code);
    cl.onChange = () => { if (!$('#lobby').classList.contains('show')) this.show('lobby'); this.renderLobby(); };
    cl.onClosed = (why) => { this.clientLobby = null; this.showOnline(code); $('#olMsg').textContent = why; };
    cl.onStart = (setup, seat) => {
      cl.onClosed = () => {};
      this.clientLobby = null;
      this.online = true; this.hostNet = null; this.rematchCode = ''; this.lastGame = null; this.ended = false;
      this.show(null);
      this.launch(setup, { me: seat, net: (s) => { const n = new ClientNet(s, cl.ch, code, seat); n.onHostGone = (why) => this.netGone(why); n.onRematch = (c) => this.rematchOffered(c); return n; } });
    };
  }
  private renderLobby() {
    const host = this.hostLobby, cl = this.clientLobby;
    const st = host?.state ?? cl?.state;
    if (!st) return;
    const map = MAPS.find(m => m.id === st.map)!;
    const mine = host ? 0 : cl!.seat;
    $('#lbCode').textContent = st.code;
    $('#lbLink').textContent = this.lobbyLink;
    $('#lbShare').style.display = host ? '' : 'none';
    const VIS = { full: 'Full', fog: 'Fog only', open: 'Open map' } as const, vis = st.vision ?? 'full';
    $('#lbMap').setAttribute('src', ASSETS['world_' + map.id]);
    $('#lbInfo').innerHTML = `${esc(map.name)} · ${map.players} players · bots on ${DIFFICULTY[st.difficulty].label}`
      + (host ? `<span class="lbvis">Vision: ${(Object.keys(VIS) as (keyof typeof VIS)[]).map(v => `<button class="pill sm ${v === vis ? 'on' : 'ghost'}" data-lvis="${v}">${VIS[v]}</button>`).join('')}</span>` : ` · vision: ${VIS[vis]}`);
    $$('[data-lvis]').forEach(b => b.onclick = () => this.hostLobby?.update(s2 => { s2.vision = b.dataset.lvis as keyof typeof VIS; }));
    const teamsOn = new Set(st.seats.map(x => x.team)).size < st.seats.length;
    $('#lbSeats').innerHTML = st.seats.map((x, i) => {
      const sp = SPECIES[x.species];
      const who = x.kind === 'host' ? `${esc(x.name || 'Host')} <small>(host)</small>` : x.kind === 'friend' ? esc(x.name || 'Friend') : x.kind === 'bot' ? `Bot · ${DIFFICULTY[st.difficulty].label}` : '<i>Waiting for a friend to join…</i>';
      const me = i === mine;
      const picker = me && x.kind !== 'bot' ? `<div class="sps">${SPECIES_ORDER.map(id => { const s2 = SPECIES[id]; return `<button class="spb ${x.species === id ? 'on' : ''} ${s2.playable ? '' : 'locked'}" data-lsp="${id}" ${s2.playable ? '' : 'disabled'} title="${s2.name}${s2.playable ? "" : " (locked)"}">${s2.playable ? `<img src="${ASSETS[s2.badge]}" alt="">` : "<b>?</b>"}</button>`; }).join('')}</div>
        <div class="sws">${PLAYER_COLOURS.map(c => { const taken = st.seats.some((o, j) => j !== i && o.colour === c); return `<button class="sw ${x.colour === c ? 'on' : ''}" data-lcol="${c}" style="background:${c};${taken ? 'opacity:.25' : ''}" ${taken ? 'disabled' : ''} aria-label="Colour ${c}"></button>`; }).join('')}</div>` : '';
      return `<div class="cmdr ${x.kind === 'open' ? 'open' : ''}" style="--pc:${x.kind === 'open' ? '#3a3048' : x.colour}"><div class="who"><img src="${ASSETS[sp.badge]}" alt="" ${x.kind === 'open' ? 'style="filter:brightness(0.25)"' : ''}><span><b>${who}</b><em style="color:${x.colour}">${x.kind === 'open' ? '' : sp.name}</em>${teamsOn ? `<small>Team ${x.team + 1}</small>` : ''}</span></div><div class="pick">${me ? '<span class="you">This is you</span>' : ''}${picker}</div>${x.kind === 'open' ? '' : `<img class="flag" src="${ASSETS[SHIPPIC[x.species] ?? 'icon_cruiser']}" alt="">`}</div>`;
    }).join('');
    $$('[data-lsp]').forEach(b => b.onclick = () => this.lobbyPick(b.dataset.lsp as SpeciesId, undefined));
    $$('[data-lcol]').forEach(b => b.onclick = () => this.lobbyPick(undefined, b.dataset.lcol!));
    const start = $('#lbStart') as HTMLButtonElement;
    start.style.display = host ? '' : 'none';
    if (host) {
      const wait = host.waiting;
      start.classList.toggle('long', !!wait); start.textContent = wait ? `START (${wait} empty seat${wait > 1 ? 's' : ''} become${wait > 1 ? '' : 's'} a bot)` : 'START THE BATTLE';
    }
    $('#lbStatus').textContent = host ? (host.waiting ? 'Share the code, link or QR code. Friends appear here as they join.' : 'Everyone is here.') : cl!.seat < 0 ? 'Joining…' : 'Pick your species and colour. Waiting for the host to start.';
    $('#lbLeave').textContent = host ? 'CLOSE LOBBY' : 'LEAVE';
  }
  private lobbyPick(species?: SpeciesId, colour?: string) {
    if (this.hostLobby) {
      this.hostLobby.update(st => { const x = st.seats[0]; if (species) { x.species = species; const want = SPECIES[species].colour; if (!st.seats.some((o, j) => j && o.colour === want)) x.colour = want; } if (colour) x.colour = colour; });
      this.setup.players[0].species = this.hostLobby.state.seats[0].species; this.setup.players[0].colour = this.hostLobby.state.seats[0].colour; this.saveSetup();
    } else if (this.clientLobby?.state && this.clientLobby.seat >= 0) {
      const x = this.clientLobby.state.seats[this.clientLobby.seat];
      const sp = species ?? x.species;
      let col = colour ?? x.colour;
      if (species && !colour) { const want = SPECIES[species].colour; if (!this.clientLobby.state.seats.some((o, j) => j !== this.clientLobby!.seat && o.colour === want)) col = want; }
      this.clientLobby.pick(sp, col);
    }
  }
  private hostStart() {
    const lb = this.hostLobby; if (!lb) return;
    const pids = lb.state.seats.map(x => x.kind === 'host' || x.kind === 'friend' ? x.pid ?? null : null);
    const setup = lb.start();
    this.lastLobby = structuredClone(lb.state);
    const code = lb.state.code;
    this.hostLobby = null;
    this.online = pids.some((p, i) => i > 0 && !!p); this.hostNet = null; this.rematchCode = '';
    this.lastGame = this.online ? null : structuredClone(setup);
    this.ended = false;
    this.show(null);
    if (!this.online) { lb.close(); this.launch(setup); return; }
    this.launch(setup, { me: 0, net: (s) => this.hostNet = new HostNet(s, lb.ch, code, pids, myPid) });
  }
  // ---------------------------------------------------------------- online rematch: the same map and seats, no new code to type
  private lastLobby: LobbyState | null = null;
  private hostNet: HostNet | null = null;
  private rematchCode = '';
  /** Host: open a lobby with the same seats held for the same friends, and tell them where it is. */
  private offerRematch() {
    const old = this.lastLobby, net = this.hostNet; if (!old || !net) return;
    const seats: Seat[] = old.seats.map(x => x.kind === 'friend' ? { ...x, kind: 'open', pid: undefined, was: x.pid } : { ...x });
    const state: LobbyState = { ...old, code: newCode(), seats };
    net.rematch(state.code);
    this.hostNet = null;
    this.quit();
    this.enterLobby(state);
  }
  /** Friend: the host has offered another battle. */
  private rematchOffered(code: string) {
    this.rematchCode = code;
    if (!this.ended) { this.ended = true; if (this.menuOpen) this.closeGameMenu(); this.showEnd(false, false); }
    this.endButtons();
    audio.play('ready');
  }
  private endButtons() {
    const again = $('#again') as HTMLElement, host = this.online && !!this.hostNet;
    again.style.display = this.lastGame || host || this.rematchCode ? '' : 'none';
    again.textContent = this.rematchCode ? 'Accept rematch' : host ? 'Offer a rematch' : 'Rematch';
    $('#endNote').textContent = this.rematchCode ? 'The host has offered another battle on the same map.' : this.online && !host && $('#endTitle').textContent !== 'Connection lost' ? 'If the host offers a rematch, it will appear here.' : '';
  }
  private leaveLobby() {
    if (this.hostLobby) { this.hostLobby.close(); this.hostLobby = null; this.renderSkirmish(); this.show('skirmish'); return; }
    if (this.clientLobby) { this.clientLobby.leave(); this.clientLobby = null; }
    this.showOnline();
  }
  /** Online: the host has gone, or we lost contact. */
  private netGone(why: string) {
    if (this.ended) return;
    this.ended = true;
    if (this.menuOpen) this.closeGameMenu();
    $('#endTitle').textContent = 'Connection lost';
    $('#endTitle').style.color = 'var(--gold)';
    $('#endSub').textContent = why;
    $('#endStats').innerHTML = '';
    this.dressEnd();
    this.endButtons();
    audio.music('none');
    this.show('end');
  }

  // ================================================================ in-game menu (the logo button)
  toggleGameMenu() { if (this.menuOpen) this.closeGameMenu(); else this.openGameMenu(); }
  openGameMenu() {
    $('#gmQuit').textContent = this.s?.setup.mission ? 'Quit to galaxy map' : 'Quit to main menu';   // campaign quits go back to the galaxy map (P5-7)
    const s = this.s; if (!s) return;
    if (!this.menuOpen) this.wasPaused = s.world.paused;
    this.menuOpen = true;
    s.setPaused(true);
    audio.duck(true);
    $('#gmenu').hidden = false;
    this.logSig = ''; this.renderLog();
  }
  closeGameMenu() {
    this.menuOpen = false;
    $('#gmenu').hidden = true;
    audio.duck(false);
    this.s?.setPaused(this.wasPaused);
  }

  /** The end screen wears the colours of the fleet you commanded, with its flagship across the top. */
  private dressEnd() {
    const sp = this.s?.world.players[this.me]?.species ?? 'uesc', el = $('#end');
    el.dataset.sp = sp;
    $('#endBadge').setAttribute('src', ASSETS[SPECIES[sp].badge]);
    $('#endShip').setAttribute('src', ASSETS[ENDSHIP[sp] ?? 'fl_res_side']);
  }
  showEnd(win: boolean, count = true) {
    const w = this.s!.world, p = w.players[this.me];
    const foes = w.players.filter(x => w.hostile(this.me, x.side));
    const foeNames = foes.map(f => `<span style="color:${f.colour}">${f.species === p.species ? 'rival ' : ''}${f.sp.name}</span>`).join(' and ');
    $('#endTitle').textContent = win ? 'Victory' : 'Defeat';
    $('#endTitle').style.color = win ? 'var(--green)' : 'var(--red)';
    this.dressEnd();
    if (count) addRecord(p.species, !!this.s!.online, win);
    this.endButtons();
    $('#endSub').innerHTML = win ? `The ${foeNames} ${foes.length > 1 ? 'are' : 'is'} broken. ${esc(w.map.name)} belongs to the ${esc(p.sp.name)}.` : `${esc(p.sp.station[0].toUpperCase() + p.sp.station.slice(1))} is lost. The ${foeNames} hold${foes.length > 1 ? '' : 's'} ${esc(w.map.name)}.`;
    const mins = Math.floor(w.time / 60), secs = Math.floor(w.time % 60);
    $('#endStats').innerHTML = `<div><span>Battle time</span> ${mins}m ${secs.toString().padStart(2, '0')}s</div><div><span>Solar date</span> ${w.starcycle()}</div>
      <div><span>Ships built</span> ${p.stats.built}</div><div><span>Ships lost</span> ${p.stats.lost}</div>
      <div><span>Enemies destroyed</span> ${p.stats.destroyed}</div><div><span>Resources mined</span> ${fmt(p.stats.mined)}</div>
      <div><span>Planets held</span> ${w.planets.filter(x => x.owner === this.me).length}</div><div><span>Difficulty</span> ${DIFFICULTY[w.difficulty].label}</div>
      <div class="wide"><span>${esc(p.sp.short)} record, ${this.s!.online ? 'online' : 'skirmish'}</span> ${recordLine(p.species, !!this.s!.online)}</div>`;
    audio.music('none');
    setTimeout(() => audio.play(win ? 'victory' : 'defeat'), 900);
    setTimeout(() => { if (this.ended) this.show('end'); }, 1600);
  }

  /** The battle HUD takes the look of the fleet you command. UESC keeps the Gunmetal one. */
  private skin(sp: SpeciesId | null) {
    const of = { uesc: '', kharr: 'sp-kharr', mars: 'sp-mars', fang: 'sp-fang', solace: 'sp-solancy' } as const;
    for (const c of Object.values(of)) if (c) document.body.classList.toggle(c, !!sp && of[sp] === c);
  }

  // ================================================================ attach a running game
  attach(s: Session) {
    this.s = s;
    this.selKey = ''; this.resSig = ''; this.ended = false; this.menuOpen = false; this.openSecs.clear();
    this.buildOpen = false; document.body.classList.remove('buildopen');
    const w = s.world, me = w.players[this.me];
    this.skin(me.species);
    this.buildColourRe(w);
    $('#log').innerHTML = '';
    $('#gmenu').hidden = true;
    document.documentElement.style.setProperty('--me', me.colour);
    $('#myBadge').setAttribute('src', ASSETS[me.sp.badge]);
    $('#myBadge').title = me.sp.name;
    $('#gmTitle').textContent = `${w.map.name} · ${me.sp.short}`;
    // online battles can't be paused, sped up or restarted
    document.body.classList.toggle('online', s.online);
    $('#gmPaused').textContent = s.online ? 'Online battle: the fight carries on while this menu is open' : 'Game paused';
    w.onLog = (e) => this.addLog(e.text, e.kind);
    // in-game menu with the captain's log down the side
    $('#capBtn').onclick = () => this.toggleGameMenu();
    $('#gmResume').onclick = () => this.closeGameMenu();
    $('#gmHelp').onclick = () => { $('#gmenu').hidden = true; this.openHelp('game'); };
    $('#gmRestart').onclick = () => { if (this.lastGame) { this.menuOpen = false; audio.duck(false); this.launch(structuredClone(this.lastGame)); } };
    $('#gmQuit').onclick = () => { this.menuOpen = false; $('#gmenu').hidden = true; audio.duck(false); this.quit(); if (s.setup.mission && this.afterQuit) this.afterQuit(); else this.show('mainMenu'); };
    $('#gmRestart').textContent = s.setup.mission ? 'Restart mission' : 'Restart skirmish';
    $$('[data-lf]').forEach(b => b.onclick = () => { this.logFilter = b.dataset.lf as Hud['logFilter']; this.logSig = ''; this.renderLog(); });
    $('#clogList').onclick = (ev) => {
      const b = (ev.target as HTMLElement).closest('[data-at]') as HTMLElement | null; if (!b) return;
      const [x, y] = b.dataset.at!.split(',').map(Number); s.requestCamera = { x, y };
      this.closeGameMenu();
    };
    for (const e of w.logs.slice(-3)) this.addLog(e.text, e.kind);
    s.on(() => this.refresh());
    // top bar
    $('#spdPause').onclick = () => s.togglePause();
    $$('[data-spd]').forEach(b => b.onclick = () => s.setSpeed(+b.dataset.spd!));
    $('#resume').onclick = () => s.setPaused(false);
    // side
    $$('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab as 'ships' | 'research'; this.buildTiles(); });
    $('#super').onclick = () => this.fireSuper();
    $('#tBuild').onclick = () => this.toggleBuild();
    $('#bpClose').onclick = () => this.toggleBuild(false);
    $$('[data-grp]').forEach(b => {
      const n = +b.dataset.grp!;
      let lp = 0, fired = false;
      b.onclick = (e) => { if (fired) { fired = false; return; } if (e.shiftKey || e.ctrlKey) s.assignGroup(n); else s.recallGroup(n); };
      b.oncontextmenu = (e) => { e.preventDefault(); s.assignGroup(n); };
      b.onpointerdown = () => {};
      b.onpointerup = () => clearTimeout(lp);
      b.onpointerleave = () => clearTimeout(lp);
    });
    // tools
    const menu = $('#selMenu') as HTMLElement, selBtn = $('#tSel') as HTMLButtonElement;
    const closeMenu = () => { menu.hidden = true; selBtn.setAttribute('aria-expanded', 'false'); };
    const openMenu = () => {
      const f = s.fleet(), byKey = new Map<string, number>();
      for (const u of f) byKey.set(u.def.key, (byKey.get(u.def.key) ?? 0) + 1);
      const v = s.view;
      const n = {
        war: f.filter(u => u.def.role === 'warship').length,
        all: f.filter(u => !u.def.cargo).length,
        idle: f.filter(u => !u.def.cargo && u.order.t === 'idle').length,
        damaged: f.filter(u => u.hull < u.def.hull * 0.6).length,
        screen: f.filter(u => u.x > v.x && u.x < v.x + v.w && u.y > v.y && u.y < v.y + v.h).length,
      };
      const opt = (id: string, label: string, c: number, icon = '') =>
        `<button class="opt" role="menuitem" data-pick="${id}" ${c ? '' : 'disabled'}>${icon ? `<img src="${icon}" alt="">` : '<span class="ico"></span>'}<span class="lb">${label}</span><b>${c}</b></button>`;
      const classes = [...byKey.keys()].sort((a, b) => DEFS[b].hull - DEFS[a].hull)
        .map(k => opt(k, shortName(k) + 's', byKey.get(k)!, ASSETS[DEFS[k].icon])).join('');
      menu.innerHTML = `<div class="mh">Quick picks</div>${opt('war', 'All warships · Q', n.war)}${opt('all', 'Whole fleet', n.all)}${opt('screen', 'Everything on screen', n.screen)}${opt('idle', 'Idle ships', n.idle)}${opt('damaged', 'Damaged ships', n.damaged)}<div class="mh">By class</div>${classes || '<div class="note">No ships yet</div>'}`;
      menu.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(b => b.onclick = () => { s.selectPreset(b.dataset.pick!); closeMenu(); });
      menu.hidden = false; selBtn.setAttribute('aria-expanded', 'true');
      (menu.querySelector('[data-pick]:not([disabled])') as HTMLButtonElement | null)?.focus();
    };
    selBtn.onclick = (e) => { e.stopPropagation(); if (menu.hidden) openMenu(); else closeMenu(); };
    menu.onpointerdown = e => e.stopPropagation();
    document.addEventListener('pointerdown', () => { if (!menu.hidden) closeMenu(); });
    $('#tAmove').onclick = () => { if (s.ownSelected().length) s.setMode('amove'); };
    $('#tStop').onclick = () => s.stop();
    $('#tNone').onclick = () => s.clearSelection();
    $('#tZin').onclick = () => { s.requestZoom = 1; };
    $('#tZout').onclick = () => { s.requestZoom = -1; };
    $('#tHome').onclick = () => this.onHome();
    // minimap: same shape as the map
    const mini = $('#mini') as HTMLCanvasElement;
    mini.width = 266; mini.height = Math.round(266 * WORLD.h / WORLD.w);
    mini.style.aspectRatio = `${WORLD.w} / ${WORLD.h}`;
    const go = (ev: PointerEvent) => {
      const r = mini.getBoundingClientRect();
      s.requestCamera = { x: (ev.clientX - r.left) / r.width * WORLD.w, y: (ev.clientY - r.top) / r.height * WORLD.h };
    };
    let dragging = false;
    mini.onpointerdown = (ev) => { dragging = true; mini.setPointerCapture(ev.pointerId); go(ev); };
    mini.onpointermove = (ev) => { if (dragging) go(ev); };
    mini.onpointerup = () => { dragging = false; };
    this.tab = 'ships';
    this.buildTiles();
    this.refresh();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.update(), 100);
  }
  detach() { clearInterval(this.timer); this.s = null; this.skin(null); }

  private fireSuper() {
    const s = this.s!, w = s.world;
    if (!w.superReady(s.me)) return;
    if (w.superNeedsTarget(s.me)) s.setMode('super'); else { s.send({ c: 'super', x: 0, y: 0 }); this.update(); }
  }

  // ---------------------------------------------------------------- log
  /** Species names, ship prefixes and station names in log text are drawn in that player's colour. */
  private buildColourRe(w: World) {
    const map = new Map<string, string>();
    for (const p of w.players) {
      for (const t of [p.sp.name, p.sp.adj, p.sp.short, p.sp.station.replace(/^the /, ''), p.sp.prefix.trim()]) if (t && !map.has(t)) map.set(t, p.colour);
    }
    for (const post of w.map.posts) map.set(post.name, NEUTRAL_COLOUR);
    map.set('Belt Trade Alliance', NEUTRAL_COLOUR);
    const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(k => esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    this.colourRe = { re: new RegExp(`(${keys.join('|')})`, 'g'), map: new Map([...map].map(([k, v]) => [esc(k), v])) };
  }
  private colourise(text: string) {
    const t = esc(text);
    if (!this.colourRe) return t;
    return t.replace(this.colourRe.re, m => `<span style="color:${this.colourRe!.map.get(m)}">${m}</span>`);
  }

  renderLog() {
    const s = this.s; if (!s || !this.menuOpen) return;
    const logs = s.world.logs, last = logs[logs.length - 1];
    const sig = `${logs.length}|${last?.t}|${this.logFilter}`;
    if (sig === this.logSig) return;
    this.logSig = sig;
    $$('[data-lf]').forEach(b => b.classList.toggle('on', b.dataset.lf === this.logFilter));
    const rows = logs.filter(e => e.kind !== 'note' && (this.logFilter === 'all' || e.kind === this.logFilter)).slice().reverse();
    $('#clogList').innerHTML = rows.length ? rows.map(e => {
      const inner = `<span class="sc">${s.world.starcycle(e.t)}</span><span class="tx">${this.colourise(e.text)}</span>`;
      return e.at ? `<li class="k-${e.kind}"><button class="ce" data-at="${Math.round(e.at.x)},${Math.round(e.at.y)}" title="Show on the map">${inner}</button></li>` : `<li class="k-${e.kind}"><div class="ce">${inner}</div></li>`;
    }).join('') : '<li class="empty">Nothing logged yet.</li>';
  }

  /** Layout B (Dave 2026-12-15): the build panel pops up above the ship card, bottom left (Build button, the starbase card, or N). */
  buildOpen = false;
  toggleBuild(on = !this.buildOpen) {
    const s = this.s; if (!s) return;
    if (on && (!s.world.starbase(this.me) || document.body.classList.contains('noeco'))) on = false;
    this.buildOpen = on; this.selKey = '';
    if (on) this.formOpen = false;
    if (on && this.moreOpen) { this.moreOpen = false; document.body.classList.remove('moreopen'); queueMicrotask(() => this.refresh()); }   // the build pop-up and the More strip never share the space
    document.body.classList.toggle('buildopen', on);
    if (on) { audio.play('click', 0.4); this.buildTiles(); }
  }
  /** A line in the side pane's comms log, newest at the top. */
  feed(text: string, kind: string) {
    const ol = document.getElementById('feedLog'); if (!ol) return;
    const li = document.createElement('li'); li.className = 'k-' + kind; li.innerHTML = this.colourise(text);
    ol.prepend(li);
    while (ol.children.length > 40) ol.lastChild!.remove();
  }
  addLog(text: string, kind: string) {
    if (kind !== 'comms' && kind !== 'note') this.feed(text, kind);
    if (kind === 'comms') return;   // comms lines go to the side feed from the mission UI once read, and to the captain's log
    const box = $('#log');
    const d = document.createElement('div');
    d.className = kind; d.innerHTML = this.colourise(text);
    box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild!);
    setTimeout(() => d.classList.add('old'), kind === 'alert' ? 9000 : 6500);
    setTimeout(() => d.remove(), 10000);
  }

  // ---------------------------------------------------------------- build tiles and research
  buildTiles() {
    const s = this.s!; const box = $('#tiles'), w = s.world, p0 = w.players[this.me];
    $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    box.innerHTML = '';
    box.classList.toggle('research', this.tab === 'research');
    const fly = $('#rsFly'); fly.innerHTML = ''; fly.classList.remove('show');   // research items fly out to the right, one row
    if (this.tab === 'ships') {
      for (const key of w.buildable(this.me)) {
        const d = DEFS[key];
        const b = document.createElement('button');
        const lock = !w.unlocked(this.me, key) ? w.unlockFor(this.me, key)! : null;
        b.className = 'tile' + (lock ? ' locked' : ''); b.dataset.key = key;
        b.title = lock ? `${d.name}: locked\nResearch ${lock.name} to build it.` : `${d.name} · ${d.cmd ? `uses ${d.cmd} Command` : 'uses no Command'}\n${d.blurb}\nRight-click to cancel one.`;
        b.innerHTML = `<img src="${ASSETS[d.icon]}" alt=""><span class="nm">${shortName(key)}</span>
          <span class="cost">${lock ? '<span class="lk">Research</span>' : `${d.cost.alloy}${d.cost.lumen ? ` · <span class="l">${d.cost.lumen}</span>` : ''}`}</span>
          <span class="badge"></span><span class="prog"><b></b></span>`;
        b.setAttribute('aria-label', lock ? `${d.name}, locked: research ${lock.name}` : `Build ${d.name}`);
        b.onclick = () => {
          if (lock) { this.tab = 'research'; this.flashRs = lock.key; this.openSecs = new Set([lock.key === 'proto' || lock.key === 'heavy' ? 'cruisers' : 'ships']); this.buildTiles(); return; }
          s.send({ c: 'build', key }); this.update();
        };
        b.oncontextmenu = (e) => { e.preventDefault(); s.send({ c: 'cancel', key }); this.update(); };
        let lp = 0;
        b.onpointerdown = () => {};
        b.onpointerup = (e) => { if (lp > 0) clearTimeout(lp); if (lp === -1) { e.preventDefault(); } };
        b.onpointerleave = () => { if (lp > 0) clearTimeout(lp); };
        box.appendChild(b);
      }
    } else {
      // collapsible sections, each with a done count and a progress bar
      const list = w.researchFor(this.me);
      const secs: { id: string; name: string; items: ResearchDef[] }[] = [
        { id: 'ships', name: 'New ship classes', items: list.filter(r => r.unlocks && r.key !== 'proto' && r.key !== 'heavy') },
        { id: 'cruisers', name: 'Cruiser classes', items: list.filter(r => r.key === 'proto' || r.key === 'heavy') },
        { id: 'upgrades', name: 'Upgrades', items: list.filter(r => !r.unlocks && !r.key.startsWith('academy') && !r.key.startsWith('scan')) },
        { id: 'scan', name: 'Sensor upgrade', items: list.filter(r => r.key.startsWith('scan')) },
        { id: 'academy', name: 'Officer academy', items: list.filter(r => r.key.startsWith('academy')) },
      ];
      for (const sec of secs) {
        const done = sec.items.filter(r => p0.research.has(r.key)).length;
        const open = this.openSecs.has(sec.id);
        const busy = sec.items.some(r => p0.rq?.key === r.key);
        const h = document.createElement('button');
        h.className = 'rhead' + (open ? ' open' : '') + (busy ? ' busy' : '');
        h.setAttribute('aria-expanded', String(open));
        h.innerHTML = `<span class="ar">${open ? '▾' : '▸'}</span><span class="hn">${sec.name}</span><span class="hc">${done}/${sec.items.length}</span><span class="hb"><b style="width:${sec.items.length ? done / sec.items.length * 100 : 0}%"></b></span>`;
        h.onclick = () => {
          const was = open; this.openSecs.clear();
          if (!was) this.openSecs.add(sec.id);
          this.buildTiles();
        };
        box.appendChild(h);
        if (!open) continue;
        fly.classList.add('show');
        requestAnimationFrame(() => { fly.style.top = `${Math.max(0, h.offsetTop - box.scrollTop - 11)}px`; });
        for (const r of sec.items) {
          // academy ranks: show only the next rank (or the last one once all are done)
          const rank = r.key.match(/^academy(\d)$/);
          if (rank) {
            const n = +rank[1], dn = [1, 2, 3, 4, 5].filter(i => p0.research.has(`academy${i}`)).length;
            if (n !== Math.min(dn + 1, 5)) continue;
          }
          const un = r.unlocks?.[p0.species];
          const b = document.createElement('button');
          b.className = 'tile rs' + (un ? ' un' : '') + (this.flashRs === r.key ? ' flash' : ''); b.dataset.rs = r.key;
          b.innerHTML = `${un ? `<img class="ri" src="${ASSETS[DEFS[un].icon]}" alt="">` : ''}<span class="nm">${r.name}</span><span class="cost">${r.alloy ? r.alloy + ' · ' : ''}<span class="l">${r.lumen}</span> · ${r.time}s</span><span class="bl">${r.blurb}</span><span class="prog" style="top:auto;bottom:4px"><b></b></span>`;
          b.onclick = () => { s.send({ c: 'research', key: r.key }); this.update(); };
          fly.appendChild(b);
          if (this.flashRs === r.key) requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
        }
      }
      this.flashRs = '';
    }
    this.update();
  }

  // ---------------------------------------------------------------- refresh on events, update on a timer
  refresh() {
    const s = this.s; if (!s) return;
    const key = [...s.selected].join(',') + '|' + s.mode + '|' + this.moreOpen + this.formOpen + '|' + s.selectedUnits().map(u => u.stance + ':' + u.power + ':' + u.formation).join('');
    if (key !== this.selKey) { this.selKey = key; this.renderSel(); }
    this.update();
  }

  update() {
    const s = this.s; if (!s) return;
    const w = s.world, p = w.players[this.me];
    if (!document.body.classList.contains('cond-' + w.condition)) {
      document.body.classList.remove('cond-green', 'cond-yellow', 'cond-red'); document.body.classList.add('cond-' + w.condition);
      $('#cond span').textContent = { green: 'All clear', yellow: 'On guard', red: 'Battle stations' }[w.condition];
    }
    this.renderLog();
    const rsig = `${p.research.size}|${p.rq?.key ?? ''}`;
    if (rsig !== this.resSig) { this.resSig = rsig; this.buildTiles(); return; }
    const setRes = (id: string, v: string, low = false) => { const e = $('#' + id); e.querySelector('.val')!.textContent = v; e.classList.toggle('low', low); };
    setRes('rAlloy', fmt(p.alloy), p.alloy < 100);
    setRes('rLumen', fmt(p.lumen), p.lumen < 30);
    { const el = document.querySelector('#rLumen .lab'); if (el && el.textContent !== RES.name) { el.textContent = RES.name; (el.parentElement as HTMLElement).title = RES.lumen ? 'Lumen crystal: big ships and research' : 'Helite, helium-3 ice ore: big ships and research'; } }
    setRes('rCrew', fmt(p.crew), p.crew < 40);
    const used = w.cmdUsed(this.me), cap = w.cmdCap(this.me);
    setRes('rCmd', `${used}/${cap}`, used >= cap);
    $('#clock').innerHTML = `Solar date <b>${w.starcycle()}</b>`;
    $('#spdPause').classList.toggle('on', w.paused);
    $$('[data-spd]').forEach(b => b.classList.toggle('on', !w.paused && +b.dataset.spd! === s.speed));
    // pause box
    const showPause = w.paused && !s.locked && w.winner === null && !this.menuOpen && !$('.screen.show');
    $('#pausebox').style.display = showPause ? 'flex' : 'none';
    // mode banner
    const sp = p.sp;
    const bn = $('#banner');
    const msg = s.mode.startsWith('patrol-') ? `Patrol (${s.mode === 'patrol-eight' ? 'figure 8' : s.mode.slice(7)}): choose the centre of the route`
      : s.mode === 'super' ? `${sp.superName}: choose the target area`
      : s.mode === 'stasis' ? 'Stasis Lance: choose an enemy ship'
      : s.mode === 'amove' ? 'Attack-move: choose a destination'
      : s.mode === 'transfer' ? 'Relay crew: click one of our ships, or a derelict to board it'
      : s.mode === 'rally' ? 'Rally point: right-click the map (or an enemy to attack-move there)' : '';
    bn.style.display = msg ? 'block' : 'none'; bn.textContent = msg + (msg ? '  ·  Esc cancels' : '');
    // tiles
    const q = p.queue;
    $$('.tile[data-key]').forEach(t => {
      const key = t.dataset.key!, d = DEFS[key];
      const n = q.filter(x => x.key === key).length;
      t.querySelector('.badge')!.textContent = n ? `x${n}` : '';
      const prog = q.filter(x => x.key === key).reduce((m, x) => Math.max(m, x.prog), 0);
      t.classList.toggle('busy', prog > 0);
      if (prog > 0) (t.querySelector('.prog b') as HTMLElement).style.width = `${Math.round(prog * 100)}%`;
      t.classList.toggle('poor', p.alloy < d.cost.alloy * 0.25 || p.lumen < d.cost.lumen * 0.25);
      t.classList.toggle('blocked', !t.classList.contains('locked') && !!w.canQueue(this.me, key) && n === 0);
    });
    $$('.tile[data-rs]').forEach(t => {
      const k = t.dataset.rs!;
      const done = p.research.has(k), cur = p.rq?.key === k;
      t.classList.toggle('done', done);
      t.classList.toggle('busy', cur);
      const r = RESEARCH.find(x => x.key === k)!, needs = done ? undefined : missing(r, p.research);
      t.classList.toggle('blocked', !done && !cur && (!!p.rq || !!needs));
      if (needs) t.querySelector('.cost')!.textContent = `Needs ${RESEARCH.find(x => x.key === needs)!.name}`;
      if (cur) (t.querySelector('.prog b') as HTMLElement).style.width = `${Math.round(p.rq!.prog * 100)}%`;
      if (done) t.querySelector('.cost')!.textContent = 'Complete';
    });
    $$('[data-grp]').forEach(b => {
      const n = +b.dataset.grp!, c = s.groupUnits(n).length;
      b.textContent = c ? `${n}·${c}` : `${n}`;
      b.classList.toggle('ghost', !c);
    });
    const sb = w.starbase(this.me), base = !!sb;
    document.body.classList.toggle('hasbase', base);
    if (sb) { const img = $('#tBuildImg') as HTMLImageElement, src = ASSETS[sb.def.sprite] ?? ASSETS[sb.def.icon]; if (img.getAttribute('src') !== src) img.src = src; }
    {   // the BUILD button doubles as a progress ring: green for the ship being built, purple along the bottom for research
      const tb = $('#tBuild') as HTMLElement, cur = q.filter(x => x.prog < 1 - 1e-6).reduce((m, x) => Math.max(m, x.prog), 0);
      tb.classList.toggle('building', q.length > 0);
      tb.style.setProperty('--bp', `${Math.round(cur * 1000) / 10}%`);
      (tb.querySelector('.qn') as HTMLElement).textContent = q.length > 1 ? `x${q.length}` : '';
      tb.classList.toggle('researching', !!p.rq);
      tb.style.setProperty('--rp', `${p.rq ? Math.round(p.rq.prog * 1000) / 10 : 0}%`);
    }
    if (!base && this.buildOpen) this.toggleBuild(false);
    const sn = $('#super') as HTMLButtonElement;
    document.body.classList.toggle('superok', !!w.starbase(this.me) && !!sp.superweapon && !w.noSuper);   // campaign: shown only where it can fire
    const ready = w.superReady(this.me);
    sn.disabled = !ready;
    sn.classList.toggle('on', s.mode === 'super');
    sn.textContent = !w.starbase(this.me) ? `${sp.superName}: offline` : p.superCd > 0 ? `${sp.superName} ${Math.ceil(p.superCd)}s` : `${sp.superName}  (T)`;
    sn.title = sp.superBlurb;
    ($('#cmdBar') as HTMLElement).style.width = `${Math.min(100, used / cap * 100)}%`;
    $('#cmdTxt').textContent = `${used}/${cap}`;
    this.updateSel();
    this.drawMini();
    if (!s.director && (w.winner !== null || w.players[this.me].defeated) && !this.ended) { this.ended = true; if (this.menuOpen) this.closeGameMenu(); this.showEnd(w.winner !== null && w.victory); }
  }

  // ---------------------------------------------------------------- selected-ship card (compact, with a More fold)
  private renderSel() {
    const s = this.s!, w = s.world;
    const box = $('#sel');
    const us = s.selectedUnits();
    if (!us.length) { box.classList.remove('show'); box.innerHTML = ''; document.body.classList.remove('moreopen'); return; }
    box.classList.add('show');
    const orders = (cur: Stance | null) => `<div class="col"><span class="lab">Stance</span><div class="row">${(Object.keys(STANCES) as Stance[]).filter(st => st !== 'holdfire').map((st: Stance) =>
      `<button class="pill ${st === cur ? 'on' : st === 'aggressive' ? 'peach' : st === 'defensive' ? 'blue' : st === 'holdfire' ? 'ghost' : 'tan'}" data-stance="${st}" title="${st === 'aggressive' ? 'Chase enemies well beyond their post' : st === 'defensive' ? 'Fight near their post, then return' : st === 'holdfire' ? 'Weapons hold: never shoot, even when fired on. Only fire at a target you order them to attack' : 'Never move to chase; fire only at what comes in range'}">${STANCES[st].label}</button>`).join('')}</div>
      <span class="lab">Patrol</span><div class="row">${(['circle', 'square', 'eight'] as PatrolShape[]).map(p => `<button class="pill ghost ${s.mode === 'patrol-' + p ? 'on' : ''}" data-patrol="${p}" title="Patrol: then choose the centre point">${p === 'eight' ? 'Figure 8' : p === 'circle' ? 'Circle' : 'Square'}</button>`).join('')}</div></div>`;
    const power = (cur: PowerMode | null) => `<div class="col"><span class="lab">Power</span><div class="row">${(Object.keys(POWER_MODES) as PowerMode[]).map(m =>
      `<button class="pill ${m === cur ? 'on' : m === 'attack' ? 'peach' : m === 'defend' ? 'blue' : m === 'speed' ? 'tan' : ''}" data-pow="${m}" title="${POWER_MODES[m].label}">${({ balanced: 'Balanced', attack: 'Weapons', defend: 'Shields', speed: 'Engines' } as Record<string, string>)[m]}</button>`).join('')}</div></div>`;
    const moreBtn = `<button class="more pill ghost" data-act="more" aria-expanded="${this.moreOpen}">${this.moreOpen ? 'Less ▼' : 'More ▲'}</button>`;   // the panel opens upwards
    const act = (a: string, label: string, cls = '', k = '', title = '') => `<button class="pill ${cls}" data-act="${a}" ${k ? `data-k="${k}"` : ''} ${title ? `title="${title}"` : ''}>${label}</button>`;
    if (us.length === 1) {
      const u = us[0];
      const own = u.side === this.me;
      const owner = u.side === NEUTRAL ? null : w.players[u.side];
      const acts: string[] = [];
      let note = '';
      if (own && u.disabled) note = 'Adrift with no crew. Select another ship, then right-click this one to relay crew across.';
      else if (own && u.ship) {
        if (u.def.special === 'stasis') acts.push(act('stasis', 'Stasis', 'blue', 'spBtn', 'Stasis Lance (L)'), act('auto', 'Auto', 'ghost', 'autoBtn', 'Fires on its own when switched on'));
        if (u.def.special === 'repair') acts.push(act('repair', 'Repairs', 'tan', 'spBtn', 'Emergency Repairs: patch the hull'), act('auto', 'Auto', 'ghost', 'autoBtn', 'Fires on its own when switched on'));
        if (u.def.mines) acts.push(act('mine', 'Mine', 'peach', 'mineBtn', 'Lay a magnetic proximity mine (M)'));
        if (u.def.turrets) acts.push(act('turret', 'Laser buoy', 'blue', 'turBtn', 'Deploy a laser buoy turret (K)'));
        if (u.def.mines || u.def.turrets) acts.push(act('recover', 'Recover', 'ghost', 'recBtn', 'Take the nearest of your mines or laser buoys back aboard, to lay it again (G)'));
        if (u.def.buoys) acts.push(act('buoy', 'Buoy', 'blue', 'buoyBtn', 'Drop a sensor buoy (B)'));
        if (u.def.cargo) acts.push(`<button class="pill tan" data-mine="alloy">Alloy</button><button class="pill gold" data-mine="lumen">${RES.name}</button>`);
        acts.push(act('transfer', 'Relay crew', 'lilac', 'trBtn', `Relay ${SPECIALS.transfer.crew} crew to one of our ships, or board a derelict (C)`));
        if (u.def.role === 'warship') acts.push(u.stance === 'holdfire' ? act('hold', 'Hold fire', 'ghost on', 'holdBtn', 'Hold fire is ON: click (or F) to go back to Defend and fire at enemies in range') : act('hold', 'Hold fire', 'ghost', 'holdBtn', 'Weapons hold: never shoot, even when fired on, unless you order an attack (F)'));
        if (u.def.role === 'warship' && (u.def.energy || u.def.torps)) acts.push(act('rearm', 'Rearm', 'tan', '', 'Go to the nearest station or carrier to recharge and rearm (R)'));
        if (u.def.colonist) note = 'Right-click a neutral planet to settle it.';
        else if (u.def.fighters) note = '<span data-k="fighters"></span>';
        else if (u.def.cargo) note = '<span data-k="cargo"></span>';
        else if (u.def.heal) note = 'Restores crew and patches hulls of ships close by.';
      } else if (own && u.def.key.endsWith('starbase')) {

        acts.push(act('rally', 'Set rally point', 'peach', '', 'Then right-click the map. New warships gather there; set it on an enemy to attack-move'));
        if (w.players[this.me].rally) acts.push(act('clearRally', 'Clear rally', 'ghost'));
        note = 'Right-click to set the rally point. Launches laser buoys when attacked.';
      } else if (u.def.key === 'n_post') {
        note = u.side === this.me ? 'Ours: income, a freighter drop-off and a rearming point.' : `${u.side === NEUTRAL ? 'Neutral Belt Trade Alliance port.' : 'Enemy held: knock its shields below 25% first.'} Select warships, then right-click it to seize it.`;
      } else if (!own && u.disabled && w.hostile(this.me, u.side)) note = 'A derelict. Select a ship with spare crew, then right-click it to board and capture it (shields must be down).';
      else note = u.def.blurb;
      const ownerLine = owner ? `<img class="ob" src="${ASSETS[owner.sp.badge]}" alt="" title="${owner.sp.name}">` : '';
      const ship = u.def.role !== 'station' && u.def.role !== 'buoy' && u.def.role !== 'turret' && u.def.role !== 'mine';
      const showMore = own && u.ship && !u.disabled;
      box.innerHTML = `<div class="card" style="--oc:${owner ? owner.colour : NEUTRAL_COLOUR}">
        <div class="hd"><span class="port"><img src="${ASSETS[u.def.icon]}" alt=""></span><span class="id"><span class="nm">${esc(u.name)}</span><span class="cls" data-k="cls"></span></span>${ownerLine}</div>
        <div class="bars">
        <div class="br"><span>Shd</span><span class="bar"><b data-k="sh" style="background:var(--blue)"></b></span><span class="v" data-k="shv"></span></div>
        <div class="br"><span>Hull</span><span class="bar"><b data-k="hu" style="background:var(--peach)"></b></span><span class="v" data-k="huv"></span></div>
        ${ship ? `<div class="br"><span>Crew</span><span class="bar"><b data-k="cr" style="background:var(--lilac)"></b></span><span class="v" data-k="crv"></span></div>` : ''}
        ${u.def.energy && own ? `<div class="br"><span>Enrg</span><span class="bar"><b data-k="en" style="background:#ffdd55"></b></span><span class="v" data-k="env"></span></div>` : ''}
        ${u.def.torps && own ? `<div class="br"><span>Torp</span><span class="pips" data-k="tp"></span></div>` : ''}
        </div>
        ${acts.length || showMore ? `<div class="acts">${acts.join('')}${showMore ? moreBtn : ''}</div>` : ''}
        ${note ? `<div class="note">${note}</div>` : ''}
        ${showMore && this.moreOpen ? `<div class="morebox">${power(u.power)}${orders(u.stance)}</div>` : ''}
      </div>`;
    } else {
      const groups = new Map<string, Unit[]>();
      for (const u of us) { const a = groups.get(u.def.key) ?? []; a.push(u); groups.set(u.def.key, a); }
      const chips = [...groups.entries()].map(([k, a]) => `<button class="chip" data-only="${k}" title="Select only these: ${shortName(k)}"><img src="${ASSETS[DEFS[k].icon]}" alt="">x${a.length}</button>`).join('');
      const pm = us.every(u => u.power === us[0].power) ? us[0].power : null;
      const sm = us.every(u => u.stance === us[0].stance) ? us[0].stance : null;
      const acts = [act('amove', 'A-move', 'peach'), act('stop', 'Stop'), act('rearm', 'Rearm', 'tan')];
      const wsel = us.filter(u => u.def.role === 'warship' && u.side === this.me);
      if (wsel.length) acts.push(wsel.every(u => u.stance === 'holdfire') ? act('hold', 'Hold fire', 'ghost on', 'holdBtn', 'Hold fire is ON: click (or F) to go back to Defend') : act('hold', 'Hold fire', 'ghost', 'holdBtn', 'Weapons hold: never shoot, even when fired on, unless you order an attack (F)'));
      if (us.some(u => u.def.special === 'stasis')) acts.push(act('stasis', 'Stasis', 'blue', 'spBtn'));
      if (us.some(u => u.def.special === 'repair')) acts.push(act('repair', 'Repairs', 'tan', 'spBtn'));
      if (us.some(u => u.def.special === 'stasis' || u.def.special === 'repair')) acts.push(act('auto', 'Auto', 'ghost', 'autoBtn'));
      if (us.some(u => u.def.buoys)) acts.push(act('buoy', 'Buoy', 'blue'));
      if (us.some(u => u.def.mines)) acts.push(act('mine', 'Mines', 'peach'), act('turret', 'Laser buoys', 'blue'));
      acts.push(act('transfer', 'Relay crew', 'lilac'));
      // formation: one button showing the current shape; it opens a picker above the bar
      const fsel = us.filter(u => u.ship && u.side === this.me);
      const fm: Formation | null = fsel.length && fsel.every(u => u.formation === fsel[0].formation) ? fsel[0].formation : null;
      if (fsel.length > 1) acts.unshift(`<button class="pill gold fbtn" data-act="form" aria-expanded="${this.formOpen}" title="Formation (V): how the group flies when you send it somewhere">${fm && fm !== 'none' ? `<i class="fg">${FORMATIONS[fm].glyph}</i> ${FORMATIONS[fm].short}` : 'Formation'}</button>`);
      const fbox = `<div class="morebox fbox"><div class="col"><span class="lab">Formation</span><div class="row">${(Object.keys(FORMATIONS) as Formation[]).map(f =>
        `<button class="pill ${f === fm ? 'on' : f === 'none' ? 'ghost' : 'gold'}" data-form="${f}" title="${FORMATIONS[f].tip}">${FORMATIONS[f].glyph ? `<i class="fg">${FORMATIONS[f].glyph}</i> ` : ''}${FORMATIONS[f].label}</button>`).join('')}</div></div></div>`;
      const pop = this.formOpen && fsel.length > 1 ? fbox : this.moreOpen ? `<div class="morebox">${power(pm)}${orders(sm)}</div>` : '';
      box.innerHTML = `<div class="card multi"><div class="hd"><span class="id"><span class="nm">${us.length} ships</span></span></div><div class="chips">${chips}</div>
        <div class="acts">${acts.join('')}${moreBtn}</div>${pop}</div>`;
    }
    document.body.classList.toggle('moreopen', !!box.querySelector('.morebox'));
    box.querySelectorAll<HTMLButtonElement>('[data-stance]').forEach(b => b.onclick = () => { s.setStance(b.dataset.stance as Stance); this.selKey = ''; this.refresh(); });
    box.querySelectorAll<HTMLButtonElement>('[data-patrol]').forEach(b => b.onclick = () => s.startPatrol(b.dataset.patrol as PatrolShape));
    box.querySelectorAll<HTMLButtonElement>('[data-form]').forEach(b => b.onclick = () => { s.setFormation(b.dataset.form as Formation); this.formOpen = false; this.selKey = ''; this.refresh(); });
    box.querySelectorAll<HTMLButtonElement>('[data-pow]').forEach(b => b.onclick = () => { s.setPower(b.dataset.pow as PowerMode); this.selKey = ''; this.refresh(); });
    box.querySelectorAll<HTMLButtonElement>('[data-only]').forEach(b => b.onclick = () => s.select(s.selectedUnits().filter(u => u.def.key === b.dataset.only).map(u => u.id)));
    box.querySelectorAll<HTMLButtonElement>('[data-mine]').forEach(b => b.onclick = () => s.send({ c: 'haul', ids: s.ownSelected().filter(u => u.def.cargo).map(u => u.id), kind: b.dataset.mine as 'alloy' | 'lumen' }));
    box.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'form') { this.formOpen = !this.formOpen; if (this.formOpen) { this.moreOpen = false; this.toggleBuild(false); } this.selKey = ''; this.refresh(); return; }
      if (a === 'more') { this.moreOpen = !this.moreOpen; if (this.moreOpen) this.formOpen = false; if (this.moreOpen) this.toggleBuild(false); document.body.classList.toggle('moreopen', this.moreOpen); this.refresh(); return; }
      if (a === 'build') { this.toggleBuild(); this.selKey = ''; this.refresh(); return; }
      if (a === 'stasis') s.setMode('stasis');
      if (a === 'repair') s.repair();
      if (a === 'amove') s.setMode('amove');
      if (a === 'stop') s.stop();
      if (a === 'recover') s.recover();
      if (a === 'hold') { s.toggleHoldFire(); this.selKey = ''; setTimeout(() => this.refresh(), 50); }
      if (a === 'rearm') s.rearm();
      if (a === 'buoy') s.dropBuoys();
      if (a === 'mine') s.layMines();
      if (a === 'turret') s.deployTurrets();
      if (a === 'transfer') s.setMode('transfer');
      if (a === 'rally') s.setMode('rally');
      if (a === 'clearRally') { s.send({ c: 'unrally' }); w.players[s.me].rally = null; w.log('Rally point cleared. New ships wait by the starbase.', 'note'); this.selKey = ''; this.refresh(); }
      if (a === 'auto') s.toggleAuto();
      this.update();
    });
  }

  private updateSel() {
    const s = this.s!, w = s.world;
    const box = $('#sel');
    const us = s.selectedUnits();
    if (!us.length) { if (box.classList.contains('show')) { this.selKey = ''; this.refresh(); } return; }
    const k = (n: string) => box.querySelector<HTMLElement>(`[data-k="${n}"]`);
    const auto = k('autoBtn');
    const specials = us.filter(u => u.side === this.me && (u.def.special === 'stasis' || u.def.special === 'repair'));
    if (auto) { const on = specials.every(u => u.autoSpecial); auto.textContent = on ? 'Auto: on' : 'Auto: off'; auto.classList.toggle('on', on); }
    if (us.length === 1) {
      const u = us[0];
      if (u.dead) return;
      const vis = w.visibleTo(this.me, u);
      const ms = w.maxShield(u);
      const set = (bar: string, val: string, frac: number, txt: string) => { const b = k(bar); if (b) b.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; const v = k(val); if (v) v.textContent = txt; };
      set('sh', 'shv', vis ? u.shield / Math.max(1, ms) : 0, vis ? `${Math.round(u.shield)}` : '?');
      set('hu', 'huv', vis ? u.hull / u.def.hull : 0, vis ? `${Math.round(u.hull)}` : '?');
      set('cr', 'crv', vis ? u.crew / u.def.crew : 0, vis ? `${Math.round(u.crew)}/${u.def.crew}` : '?');
      if (u.def.energy) set('en', 'env', vis ? u.energy / u.def.energy : 0, vis ? `${Math.round(u.energy)}` : '?');
      const tp = k('tp');
      if (tp && u.def.torps) tp.innerHTML = vis ? Array.from({ length: u.def.torps }, (_, i) => `<i class="${i < u.torps ? 'on' : ''}"></i>`).join('') : '?';
      const bb = k('buoyBtn') as HTMLButtonElement | null; if (bb) { bb.textContent = `Buoy (${u.buoys})`; bb.disabled = u.buoys <= 0; }
      const mb = k('mineBtn') as HTMLButtonElement | null; if (mb) { mb.textContent = `Mine (${u.mines})`; mb.disabled = u.mines <= 0; }
      const tb = k('turBtn') as HTMLButtonElement | null; if (tb) { tb.textContent = `Laser buoy (${u.turrets})`; tb.disabled = u.turrets <= 0; }
      const tr = k('trBtn') as HTMLButtonElement | null;
      if (tr) { tr.disabled = u.transferCd > 0 || u.crew < SPECIALS.transfer.keep + 5; tr.textContent = u.transferCd > 0 ? `Relay crew ${Math.ceil(u.transferCd)}s` : 'Relay crew'; tr.classList.toggle('on', s.mode === 'transfer'); }
      const cls = k('cls');
      if (cls) {
        let st = u.def.name;
        if (u.def.role === 'station') st += u.side === NEUTRAL ? ' · neutral' : u.side === this.me ? ' · ours' : ` · ${w.players[u.side].sp.short}${w.allied(this.me, u.side) ? ' (ally)' : ''}`;
        else if (w.isFrozen(u)) st += ' · FROZEN';
        else if (u.disabled) st += ' · DERELICT';
        else if (w.inIon(u.x, u.y)) st += ' · ion storm: shields down';
        else if (u.side === this.me && w.isDry(u)) st += ' · OUT OF AMMO: rearm';
        else if (u.side === this.me && u.def.energy && u.energy < u.def.energy * 0.25) st += ' · low energy';
        else if (u.side === this.me) st += ' · ' + orderText(u);
        else if (u.side !== NEUTRAL) st += ` · ${w.players[u.side].sp.short}${w.allied(this.me, u.side) ? ' (ally)' : ''}`;
        cls.textContent = st;
      }
      const sb = k('spBtn') as HTMLButtonElement | null;
      if (sb) {
        const name = u.def.special === 'stasis' ? 'Stasis' : 'Repairs';
        sb.disabled = u.specialCd > 0; sb.textContent = u.specialCd > 0 ? `${name} ${Math.ceil(u.specialCd)}s` : name; sb.classList.toggle('on', s.mode === 'stasis');
      }
      const cg = k('cargo'); if (cg) cg.textContent = u.cargo ? `Carrying ${Math.round(u.cargo.amt)} ${u.cargo.kind}` : `Heading out for ${u.mineKind}`;
      const fi = k('fighters'); if (fi) fi.textContent = `Fighters: ${w.units.filter(x => x.parent === u.id && x.def.role === 'fighter').length}/${u.def.fighters!.max}. They launch and attack on their own.`;
    } else {
      const sb = k('spBtn') as HTMLButtonElement | null;
      if (sb) { const ready = specials.filter(u => u.specialCd <= 0).length; sb.disabled = !ready; sb.textContent = `${sb.dataset.act === 'stasis' ? 'Stasis' : 'Repairs'} (${ready})`; }
    }
  }

  // ---------------------------------------------------------------- minimap
  private drawMini() {
    const s = this.s!, w = s.world;
    const c = $('#mini') as HTMLCanvasElement;
    const g = c.getContext('2d')!;
    const W = c.width, H = c.height, sx = W / WORLD.w, sy = H / WORLD.h;
    g.clearRect(0, 0, W, H);
    if (s.fogCanvas) { g.imageSmoothingEnabled = true; g.drawImage(s.fogCanvas, 0, 0, W, H); }
    const col = (side: number) => side === NEUTRAL ? NEUTRAL_COLOUR : w.players[side].colour;
    for (const p of w.planets) {
      if (!w.isExplored(p.x, p.y)) continue;
      g.strokeStyle = p.owner === NEUTRAL ? '#555' : col(p.owner);
      g.lineWidth = 1.5; g.beginPath(); g.arc(p.x * sx, p.y * sy, p.r * sx + 3, 0, Math.PI * 2); g.stroke();
    }
    for (const u of w.units) {
      if (u.def.role === 'fighter' || u.def.role === 'mine') continue;
      const live = u.side === this.me || (u.def.role === 'station' ? w.isLive(u.x, u.y) : w.visibleTo(this.me, u));
      const ghost = !live && u.def.role === 'station' && w.isExplored(u.x, u.y);
      if (!live && !ghost) continue;
      g.globalAlpha = ghost ? 0.55 : u.disabled ? 0.45 : 1;
      g.fillStyle = col(ghost ? (w.knownSide.get(u.id) ?? u.side) : u.side);
      const sz = u.def.role === 'station' ? 5 : u.def.radius > 14 ? 3 : 2;
      g.fillRect(Math.round(u.x * sx - sz / 2), Math.round(u.y * sy - sz / 2), sz, sz);
    }
    g.globalAlpha = 1;
    // places to fly to (v0.29): a ring and a dot, so the minimap shows where to go
    for (const m of s.marks) {
      if (!isNav(m)) continue;
      const c = '#' + (m.col ?? 0xffcc66).toString(16).padStart(6, '0');
      g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.arc(m.x * sx, m.y * sy, Math.max(4, m.r * sx), 0, Math.PI * 2); g.stroke();
      g.fillStyle = c; g.fillRect(Math.round(m.x * sx) - 1, Math.round(m.y * sy) - 1, 3, 3);
    }
    const rp = w.players[this.me].rally;
    if (rp) { g.fillStyle = rp.attack ? '#e8636a' : '#ffcc66'; g.fillRect(Math.round(rp.x * sx), Math.round(rp.y * sy) - 4, 1, 5); g.fillRect(Math.round(rp.x * sx) + 1, Math.round(rp.y * sy) - 4, 3, 2); }
    const v = s.view;
    g.strokeStyle = '#ffcc66'; g.lineWidth = 1;
    g.strokeRect(Math.round(v.x * sx) + 0.5, Math.round(v.y * sy) + 0.5, Math.round(v.w * sx), Math.round(v.h * sy));
  }
}

function orderText(u: Unit) {
  switch (u.order.t) {
    case 'idle': return u.target >= 0 ? 'engaging' : 'holding';
    case 'move': return u.retreating ? 'retreating' : 'moving';
    case 'amove': return 'attack-moving';
    case 'attack': return 'attacking';
    case 'colonize': return 'colonising';
    case 'mine': return u.cargo ? 'returning cargo' : 'mining';
    case 'seize': return 'seizing station';
    case 'transfer': return 'relaying crew';
    case 'patrol': return `patrolling (${u.order.shape === 'eight' ? 'figure 8' : u.order.shape})`;
  }
}

const STRIP = `<div class="strip"><span class="sl"></span><span class="sm">© 2027 Harvak Systems</span><span class="sm dim">Created by David Novak</span><span class="sm ver">${VERSION}</span><span class="sr"></span></div>`;

/** The flagship shown on the end screen. */
const ENDSHIP: Partial<Record<SpeciesId, string>> = { uesc: 'fl_res_side', kharr: 'fl_oath_side', mars: 'fl_val_side', fang: 'fl_queen_side', solace: 'fl_rel_side' };
/** Battles won and lost with each fleet, kept in this browser: { uesc: { s: [won, lost], o: [won, lost] } }, s = skirmish, o = online. */
type Records = Partial<Record<SpeciesId, { s: [number, number]; o: [number, number] }>>;
/** Copies text, with the older method as a fallback: inside another site's frame (itch.io) the browser can refuse the clipboard. */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here: try the older way */ }
  const t = document.createElement('textarea'), was = document.activeElement as HTMLElement | null;
  t.value = text; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ }
  t.remove(); was?.focus(); return ok;
}
const readRecords = (): Records => { try { const r = JSON.parse(localStorage.getItem('fa-record') || '{}'); return r && typeof r === 'object' ? r : {}; } catch { return {}; } };
function addRecord(sp: SpeciesId, online: boolean, win: boolean) {
  const all = readRecords(), r = all[sp] ?? { s: [0, 0], o: [0, 0] };
  r[online ? 'o' : 's'][win ? 0 : 1]++;
  all[sp] = r;
  try { localStorage.setItem('fa-record', JSON.stringify(all)); } catch { /* storage may be unavailable */ }
}
function recordLine(sp: SpeciesId, online: boolean) { const [w, l] = readRecords()[sp]?.[online ? 'o' : 's'] ?? [0, 0]; return w + l ? `${w} won, ${l} lost` : 'no battles yet'; }
const SHIPPIC: Partial<Record<SpeciesId, string>> = { uesc: 'sk_uesc', kharr: 'sk_kharr', mars: 'sk_mars', fang: 'sk_fang', solace: 'sk_solace' };
const FEEDBACK_MAIL = 'harvaksystems@gmail.com';

export interface CampInfo { lead?: string; nick?: string; suggestHistory?: boolean; historyMins?: number; academy?: boolean; canSkip?: boolean; label?: string;
  slot: number; active: boolean; empty: boolean; fresh: boolean; chapter: number; chapterTitle: string; mission: string; missionTitle: string; blurb: string;
  chapters: { n: number; done: number; total: number }[]; done: number; planned: number; time: number; saved?: number;
}
const hm = (t: number) => `${Math.floor(t / 3600)} h ${String(Math.floor(t / 60) % 60).padStart(2, '0')} m`;
const SEGS = Array.from({ length: 12 }, () => '<i></i>').join('');
const TICKERBAR = `<div class="bcfoot"><span class="cap"></span><span class="tkr"><i class="dot blink"></i><b class="lbl">SOLAR NEWS NETWORK (SNN)</b><span class="tkw"><span class="tk">${(() => { const run = tickerRun(); const one = run.map(h => `<span class="it"><b style="background:${TICKER_COLS[h.tag]}">${h.tag}</b><span>${h.text}</span></span>`).join(''); return one + one; })()}</span></span></span><span class="ver">${VERSION}</span><span class="cap end"></span></div>`;
const KEYS: [string, string][] = [
  ['Left click', 'Select a ship · drag a box to select several'], ['Right click', 'Move · attack · seize · settle · mine'], ['Right drag', 'Scroll the map (or the arrow keys)'],
  ['Wheel / + −', 'Zoom'], ['Space', 'Pause'], [', .', 'Slower · faster'], ['A', 'Attack-move'], ['S', 'Stop'], ['Q', 'Select all warships'], ['F', 'Hold fire / weapons free'], ['V', 'Formation (several ships)'],
  ['L', 'Stasis Lance'], ['T', 'Superweapon'], ['C', 'Relay crew'], ['R', 'Rearm'], ['B', 'Sensor buoy'], ['M', 'Mine'], ['K', 'Laser buoy'], ['H', 'Home (camera to base)'],
  ['Shift+1–5', 'Save a control group'], ['1–5', 'Call up a group (twice: jump to it)'], ['J / Esc', 'Game menu and captain\'s log'],
];

/** How to play: one page per section, picked from the list on the left. Tips are [title, text]; Keys has none and shows KEYS instead. */
const HELP: { name: string; title: string; col: string; lead: string; tips: [string, string][] }[] = [
  { name: 'BASICS', title: 'First steps', col: '#ffcc66', lead: 'Built for a mouse or trackpad and a keyboard.', tips: [
    ['Select', 'Click a ship, or drag a box to select several. Q selects all your warships'],
    ['Move and attack', 'Right-click empty space to move, an enemy to attack. A attack-moves: ships fight anything on the way'],
    ['Pause and speed', 'Space pauses the battle. , and . slow it down or speed it up'],
    ['Camera', 'Right-drag or the arrow keys scroll the map. The wheel or + and − zoom. H jumps home to your starbase'],
    ['Menu and log', 'The insignia at the top left, or J, opens the game menu and the captain\'s log'],
    ['Stop', 'S stops the selected ships. F switches between hold fire and weapons free'],
  ] },
  { name: 'ECONOMY', title: 'Economy', col: '#f5c77e', lead: 'Two resources to gather: Alloy and Helite.', tips: [
    ['Mining', 'Freighters mine Alloy from asteroids and Helite (pale gold ice ore) on their own. At Nyx Point the fields are Lumen crystal instead'],
    ['Colonies', 'Settle a neutral planet with a colony ship for extra income'],
    ['Trade stations', 'Seize a Belt Trade Alliance station: select warships, then right-click it. Ships flying past never take one by accident'],
    ['Safe freighters', 'Freighters run for cover under your station guns when enemy warships come close'],
    ['Emergency footing', 'Lost your fleet? You get more Alloy and free light ships from the yard until you rebuild'],
  ] },
  { name: 'FLEET', title: 'Building your fleet', col: '#ff9e5e', lead: 'Your starbase builds ships and runs research.', tips: [
    ['Build panel', 'N, the BUILD button or the starbase card opens it, with tabs for Ships and Research'],
    ['Research', 'Unlocks the rest of your species\' fleet'],
    ['Command', 'Limits fleet size. You start with 30 and each Officer academy rank adds 15, up to 105. Freighters use none'],
    ['Rally point', 'Select your starbase and right-click the map: new ships fly there'],
    ['Control groups', 'Shift+number saves a group, the number calls it up (twice jumps to it). Buttons 1–5 sit under the minimap'],
    ['Stance, power, patrol', 'Under More on the ship card. Patrol flies a circle, square or figure 8 around a point'],
  ] },
  { name: 'COMBAT', title: 'Combat', col: '#e8636a', lead: 'Shields, then hull, then crew.', tips: [
    ['Shields', 'Soak damage first. Martian railguns punch partly through. Blue ion storms knock shields out'],
    ['Crew', 'Low crew means slower guns. A ship with no crew is a derelict and drifts'],
    ['Relay crew (C)', 'Send 20 crew to one of our ships, rescue our derelicts, or board an enemy derelict once its shields are down'],
    ['Formations (V)', 'With several ships selected, pick Triangle, Circle or Line on the bottom bar. Circle plus an attack order surrounds the target'],
    ['Rearm (R)', 'Beams use energy and torpedoes run out. Rearm at your starbase, a held station or a carrier'],
    ['Starbases', 'Recover slowly and launch laser buoys when attacked. A determined siege still wins'],
    ['Warp cores', 'A destroyed ship\'s core blasts out a shockwave that hurts every ship nearby'],
  ] },
  { name: 'SPECIALS', title: 'Specials', col: '#c99cf2', lead: 'Each species fights its own way.', tips: [
    ['Ship specials', 'Fire on their own. Switch Auto off on the ship card to fire them yourself'],
    ['Superweapon (T)', 'UESC Temporal Snare, Kharr War Cry, OMU Rail Barrage, Black Fang Call the Bands, and one the Solancy keep to themselves. Only while you hold a starbase'],
    ['The Kharr', 'Hit harder as they\'re damaged. Finish them!'],
    ['Deployables', 'B drops a sensor buoy, K a laser buoy, M a mine. L fires the Stasis Lance'],
  ] },
  { name: 'THE RESOLUTE', title: 'The Resolute: Captain\'s Chair', col: '#7dff7a', lead: 'Walk the Resolute and Olympus Station on foot, then fly her and take on jobs. Unlocks with Skirmish.', tips: [
    ['Walking', 'WASD or the arrow keys move you. Walk into an open door to go through it'],
    ['Talk and use', 'E talks to people and uses things: lifts, locked doors, consoles and the firing range'],
    ['Sit down', 'Walk up to an empty seat and press E to sit, E again to stand. The captain\'s chair too'],
    ['Lifts', 'E at a lift opens the deck panel. Pick a deck or level with UP and DOWN, or click it'],
    ['Going ashore', 'The Deck 2 airlock leads to Olympus Station at Berth 1. The station lift reaches every level, the Academy included'],
    ['Flying', 'Report to the Admiral, then sit in the captain\'s chair. WASD or a click flies the ship, Shift burns hard, M opens the navigation map, C stands you up'],
    ['Fighting', 'Hold Space for beams at the nearest raider ahead, F fires a homing torpedo. Shields come back if you stay out of trouble'],
    ['Jobs', 'Reyes calls when something comes up. Or ask her, a port, or the Tasking Board in Fleet Command. Eight kinds, never quite the same twice'],
    ['Helite and refits', 'Jobs pay Helite. Rhian Vega at Berth 1 spends it on better shields, hull, beams and torpedoes. Any port mends the ship for free'],
    ['Who\'s who', 'U shows the uniform key: ship crew, station crew, Fleet Command, cadets, station staff and civilians'],
    ['Objectives', 'The side bar shows where you are and what to do next. Esc pauses or goes back to the menu. Progress saves'],
    ['In the campaign', 'Some missions stop the battle for an on-foot part, like the walk to the Relay Room in 1.01. Esc there lets you skip it'],
  ] },
  { name: 'ONLINE', title: 'Playing online', col: '#9db6ff', lead: 'Main menu, Multiplayer, then Online. Play with friends, bots or both.', tips: [
    ['Every fleet', 'All five fleets are open online, whatever you have finished in the campaign'],
    ['Hosting', 'One player hosts and picks the map. Empty seats can be friends or bots'],
    ['Joining', 'Friends join with the 4-letter room code, the invite link or the QR code, then pick their species and colour'],
    ['Keep it open', 'The host\'s computer runs the battle, so the host should keep the game open on screen'],
    ['No pausing', 'Online battles can\'t be paused or sped up. If a player drops out, a bot takes over their fleet'],
  ] },
  { name: 'ALL KEYS', title: 'All keys', col: '#7fd4ff', lead: 'Also under Settings, Controls.', tips: [] },
];

/** A pixel speaker for the top bar: sound waves when on, a red cross when muted. */
function speakerIcon(muted: boolean) {
  const px = (x: number, y: number, w: number, h: number, c = 'currentColor') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const body = px(1, 5, 3, 4) + px(4, 4, 1, 6) + px(5, 3, 1, 8) + px(6, 2, 1, 10);
  const extra = muted
    ? [0, 1, 2, 3, 4].map(i => px(8 + i, 5 + i, 1, 1, '#ff5a5a') + px(12 - i, 5 + i, 1, 1, '#ff5a5a')).join('')
    : px(8, 6, 1, 3) + px(9, 5, 1, 1) + px(9, 9, 1, 1) + px(10, 4, 1, 7) + px(11, 2, 1, 2) + px(11, 11, 1, 2) + px(12, 4, 1, 7);
  return `<svg class="spk" viewBox="0 0 14 14" width="22" height="22" shape-rendering="crispEdges" aria-hidden="true">${body}${extra}</svg>`;
}

const TEMPLATE = `
<canvas id="menuBg" aria-hidden="true"></canvas>
<header id="top">
  <button class="cap" id="capBtn" title="Menu and captain's log (J)" aria-label="Open the menu and captain's log"><img src="${ASSETS.insignia_small}" alt=""></button>
  <img class="fbadge" id="myBadge" src="${ASSETS.badge_uesc}" alt="">
  <div class="cond" id="cond" role="status" aria-live="polite"><i></i><span>All clear</span></div>
  <div class="res" id="rAlloy" title="Alloy: hulls and stations"><i style="background:#f5c77e"></i><span class="lab">Alloy</span><span class="val">0</span></div>
  <div class="res" id="rLumen" title="Helite: big ships and research"><i style="background:var(--res2, #e8b84a)"></i><span class="lab">Helite</span><span class="val">0</span></div>
  <div class="res" id="rCrew" title="Crew: needed to man new ships"><i style="background:#c99cf2"></i><span class="lab">Crew</span><span class="val">0</span></div>
  <div class="res" id="rCmd" title="Command: fleet size limit"><i style="background:#ff9e5e"></i><span class="lab">Command</span><span class="val">0</span></div>
  <div class="spacer"></div>
  <span class="clock" id="clock"></span>
  <div class="grp">
    <button class="pill peach" id="spdPause" aria-label="Pause">II</button>
    <button class="pill" data-spd="1" aria-label="Normal speed">1x</button>
    <button class="pill hideN" data-spd="2" aria-label="Double speed">2x</button>
    <button class="pill hideN" data-spd="4" aria-label="Quadruple speed">4x</button>
    <button class="pill tan icon" id="sndBtn" aria-label="Sound on or off">${speakerIcon(false)}</button>
  </div>
</header>
<div id="body">
  <div id="view">
    <div id="game"></div>
    <div id="log"></div>
    <div id="banner"></div>
    <div id="selMenu" role="menu" aria-label="Select ships" hidden></div>
    <div id="tools">
      <button class="pill peach" id="tSel" aria-haspopup="menu" aria-expanded="false" title="Select ships by type (Q = all warships)">Select</button>
      <button class="pill" id="tAmove" title="Attack-move (A)">A-move</button>
      <button class="pill tan" id="tStop" title="Stop (S)">Stop</button>
      <button class="pill ghost" id="tNone" title="Deselect (Esc)">Clear</button>
      <button class="pill blue" id="tZin" aria-label="Zoom in">+</button>
      <button class="pill blue" id="tZout" aria-label="Zoom out">-</button>
      <button class="pill ghost" id="tHome" title="Centre on starbase (H)">Base</button>
    </div>
    <div id="buildPop" aria-label="Starbase: build and research">
      <div class="bph"><span>STARBASE</span><button class="pill ghost" id="bpClose" title="Close (N or Esc)">N · Close</button></div>
      <div class="tabs"><button class="pill" data-tab="ships">Ships</button><button class="pill" data-tab="research">Research</button></div>
      <div id="tiles"></div>
      <div id="rsFly"></div>
      <div class="meter"><span style="color:var(--dim)">Command</span><span class="bar"><b id="cmdBar"></b></span><span id="cmdTxt"></span></div>
    </div>
    <div id="pausebox"><span class="big">Paused</span><span class="sm">Orders and builds still work</span><button class="pill peach" id="resume">Resume</button></div>
    <div id="sel"></div>
    <button id="tBuild" title="Build ships and research (N)"><span class="t">BUILD</span><span class="i"><img id="tBuildImg" alt=""><span class="qn"></span></span></button>
  </div>
  <aside id="side">
    <canvas id="mini" width="266" height="171"></canvas>
    <div class="groups" title="Control groups: Shift+number (or right-click a button) assigns the selected ships; number (or click) calls them up; press twice to jump the camera">${[1, 2, 3, 4, 5].map(n => `<button class="pill ghost" data-grp="${n}">${n}</button>`).join('')}</div>
    <div id="feed"><div id="feedSlot"></div></div>
    <div class="sidefoot">
      <button class="pill blue" id="super">Superweapon</button>
    </div>
  </aside>
</div>

<div id="gmenu" hidden>
  <aside id="clog" aria-label="Captain's log">
    <div class="ch"><span class="cbar"></span><h2>Captain's log</h2></div>
    <div class="cf">${(['all', 'comms', 'alert', 'bad', 'good', 'info'] as const).map(f => `<button class="pill ghost" data-lf="${f}">${{ all: 'All', comms: 'Comms', alert: 'Alerts', bad: 'Losses', good: 'Victories', info: 'Fleet' }[f]}</button>`).join('')}</div>
    <ol class="cl" id="clogList" reversed></ol>
  </aside>
  <div class="gm">
    <div class="gmbar"><span class="l"></span><span class="t" id="gmTitle">Paused</span><span class="r"></span></div>
    <div class="gmk" id="gmPaused">Game paused</div>
    <button class="pill peach big" id="gmResume">Resume</button>
    <button class="pill blue big" id="gmHelp">How to play</button>
    <button class="pill tan big" id="gmRestart">Restart skirmish</button>
    <button class="pill red big" id="gmQuit">Quit to main menu</button>
    <div class="vbars small"><div class="vbar" data-vol="master"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">MASTER</span></div><div class="vbar" data-vol="music"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">MUSIC</span></div><div class="vbar" data-vol="sfx"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">EFFECTS</span></div></div>
    <button class="pill ghost" data-snd="mute">Sound on</button>
    <div class="gmn">Click a log entry to jump to it on the map.</div>
  </div>
</div>

<div class="screen menu" id="opening">
  <div class="openc">
    <img class="biglogo" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
    <button class="press" id="pressStart">PRESS START</button>
    <div class="shint" id="soundHint" hidden>♪ Click anywhere for sound</div>
  </div>
  ${STRIP}
</div>

<div class="screen menu bc" id="mainMenu">
  <div class="bcstage">
    <img class="bclogo" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
    <nav class="bcnav">
      <div class="bchdr"><span></span><span>MAIN MENU</span></div>
      <button class="el" id="mmCampaign"><span>CAMPAIGN</span><i>▶</i></button>
      <button class="el" id="mmMulti" aria-expanded="false"><span>MULTIPLAYER</span><i class="caret">▶</i></button>
      <div class="mpsub" id="mmMultiSub">
        <button class="el sub" id="mmSkirmish"><span>SKIRMISH</span></button>
        <button class="el sub" id="mmOnline"><span>ONLINE</span></button>
      </div>
      <button class="el" id="mmCrew"><span class="two">THE RESOLUTE<small>CAPTAIN'S CHAIR</small></span><i>▶</i></button>
      <button class="el" id="mmCodex"><span>ARCHIVES</span></button>
      <button class="el" id="mmHelp"><span>HOW TO PLAY</span></button>
      <button class="el" id="mmSettings"><span>SETTINGS</span></button>
      <button class="el" id="mmFeedback"><span>FEEDBACK</span></button>
    </nav>
    <section class="bcpanel" id="mmCamp"></section>
    <div class="mtheme" id="mmTheme" role="group" aria-label="Menu theme" hidden>
      <span>MENU THEME</span>
      <button data-theme="uesc"><img src="${ASSETS.badge_uesc}" alt="">UESC</button>
      <button data-theme="kharr"><img src="${ASSETS.badge_kharr}" alt="">KHARR</button>
      <button data-theme="mars" title="Ochrai-Martian Union"><img src="${ASSETS.badge_mars}" alt="">OMU</button>
    </div>
    <div class="fbwrap" id="fbWrap" hidden>
      <div class="setpanel fbox" role="dialog" aria-modal="true" aria-labelledby="fbTitle">
        <h3 id="fbTitle">SEND FEEDBACK</h3>
        <p>Tell Harvak Systems what you think of Fleet Ascent. What did you enjoy? What should change?</p>
        <div class="fbkind" role="group" aria-label="Kind of feedback"><button class="alt" data-fb="Idea">IDEA</button><button class="alt" data-fb="Problem">PROBLEM</button><button class="alt" data-fb="Praise">PRAISE</button></div>
        <textarea id="fbText" maxlength="1200" aria-label="Your feedback" placeholder="Write your feedback here..."></textarea>
        <p class="fbinfo" id="fbInfo"></p>
        <div class="fbbtns"><button class="go" id="fbSend">SEND BY EMAIL</button><button class="alt" id="fbCopy">COPY MESSAGE</button><button class="alt" id="fbClose">CLOSE</button></div>
        <p class="fbmail">Or write to <a href="mailto:${FEEDBACK_MAIL}">${FEEDBACK_MAIL}</a></p>
        <p class="fbnote" id="fbNote" role="status"></p>
      </div>
    </div>
  </div>
  ${TICKERBAR}
</div>

<div class="screen menu bc" id="saveSlots">
  <div class="bcstage">
    <img class="bclogo" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
    <div class="bctitle"><span class="cap"></span><span class="t">CAMPAIGN · SAVE SLOTS</span><button class="el back" data-back="mainMenu">BACK</button></div>
    <div class="slots" id="slotList"></div>
    <p class="slotnote">Restart wipes that slot back to 1.01 First Command. Asks you to confirm first.</p>
  </div>
  ${TICKERBAR}
</div>

<div class="screen menu bc" id="settings">
  <div class="bcstage">
    <img class="bclogo" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
    <div class="bctitle"><span class="cap tan"></span><span class="t">SETTINGS</span><button class="el back" data-back="mainMenu">BACK</button></div>
    <section class="setpanel">
      <div class="stabs">${['audio', 'display', 'gameplay', 'controls', 'credits'].map((t, i) => `<button class="el ${i ? '' : 'on'}" data-stab="${t}">${t.toUpperCase()}</button>`).join('')}</div>
      <div class="spage" data-spage="credits" hidden>
        <img class="midlogo sm" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
        <div class="cred" tabindex="0" aria-label="Credits"><p><span>Created by</span> David Novak</p><p><span>Published by</span> Harvak Systems</p><p><span>Version</span> ${VERSION}</p>
      <p class="mus"><span>Music</span> "Starfleet Command" by Geoff Harvey · "Space" by Luceris · "Space" by Leberch · "Space" by Sub_Clair<br><span class="dim">Royalty-free tracks</span></p>
      <p class="mus"><span>Sound effects</span> "Level Up/Mission Complete (Divine Radiance) 2" by Dylan Kelk / SilverIllusionist (Freesound)</p><p class="mus"><span>Ambience</span> "Spaceship Ambience" by nick121087, "Weird Spaceship Ambience" by ilmari_freesound, "Space Station Drone" by db3005, "Ambience Bar" by dokuta_gerovv, Stasis Lance hum by chungus43a, "Archi Soundscape Electric" by elanhickler, "Control Room" by Diboz (Freesound)</p><p class="mus"><span>Olympus Station</span> nIGHT dRFITER2.wav by Xcreenplay -- https://freesound.org/s/658095/ -- License: Attribution NonCommercial 4.0. Mall Ambience.wav by Tats14 -- https://freesound.org/s/408846/ -- License: Attribution NonCommercial 3.0. Both trimmed and their volume changed for the game. headmasterOffice.wav by Vivi_Jack -- https://freesound.org/s/444728/ -- License: Attribution 4.0. Its volume was changed for the game.</p><p class="mus"><span>Audiobooks</span> Read by computer voices made with Kokoro-82M by hexgrad (Apache License 2.0)</p><p class="mus"><span>Music</span> "Rise from Ashes" by birdsdiealone, "Classical Music" by starostin, "Space Ambient" by PlayStarz Music, "Space" by Electroanimals, "Deep Space" by The Mountain, "Star Child" by tokyorifft, "Martian" by beatwaves</p><p class="dim">© 2027 Harvak Systems. All rights reserved.</p></div>
      </div>
      <div class="spage" data-spage="audio">
        <div class="vbars"><div class="vbar" data-vol="master"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">MASTER</span></div><div class="vbar" data-vol="music"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">MUSIC</span></div><div class="vbar" data-vol="sfx"><span class="vv">0</span><div class="vbox">${SEGS}</div><span class="vl">EFFECTS</span></div></div>
        <div class="toggles">
          <label class="tg"><input type="checkbox" data-snd-mute><span class="sw"></span>Mute all sound</label>
          <label class="tg"><input type="checkbox" data-pref="duckComms"><span class="sw"></span>Quieter music under comms</label>
          <label class="tg"><input type="checkbox" data-pref="klaxon"><span class="sw"></span>Battle stations klaxon</label>
        </div>
      </div>
      <div class="spage" data-spage="display" hidden>
        <div class="toggles">
          <label class="tg"><input type="checkbox" data-full><span class="sw"></span>Full screen</label>
          <label class="tg"><input type="checkbox" data-pref="reduceMotion"><span class="sw"></span>Reduce motion (stop tickers and blinking)</label>
        </div>
        <p class="snote">Fleet Ascent is built for laptops and desktops: a mouse or trackpad and a keyboard. Wider than 1280 × 720 looks best.</p>
      </div>
      <div class="spage" data-spage="gameplay" hidden>
        <div class="sgrp">
          <div class="srow"><span class="k">Comms text speed</span>${[['Slow', 0.6], ['Normal', 1], ['Fast', 1.8]].map(([l, v]) => `<button class="el sm" data-speed="${v}">${String(l).toUpperCase()}</button>`).join('')}</div>
        </div>
        <div class="sgrp">
          <div class="toggles">
          <label class="tg"><input type="checkbox" data-pref="prompts"><span class="sw"></span>Tutorial prompts in missions</label>
        </div>
        </div>
        <div class="sgrp">
          <div class="srow"><span class="k">Map vision</span>${[['full', 'Full'], ['fog', 'Fog only'], ['open', 'Open map']].map(([v, l]) => `<button class="el sm" data-vision="${v}">${l.toUpperCase()}</button>`).join('')}</div>
          <p class="snote">Full: uncharted space is black, plus the sensor layer. Fog only: charted space stays live. Open map: the whole map, always. Campaign only, from the next battle (the Academy uses Full, Skirmish Fog only, online the host chooses).</p>
        </div>
        <div class="sgrp">
          <div class="srow"><span class="k">Ship compass</span>${[['auto', 'Cadet only'], ['on', 'On'], ['off', 'Off']].map(([v, l]) => `<button class="el sm" data-compass="${v}">${l.toUpperCase()}</button>`).join('')}</div>
          <p class="snote">An arrow by your selected ship, or a ring round a selected group, points to the next place to fly to in missions. Cadet only: on at Cadet and in the Academy. Off: an arrow shows on the screen edge if you take a while to find it.</p>
        </div>
        <p class="snote">Campaign saves live in three slots on this computer: Main menu → Campaign panel → Save slots.</p>
      </div>
      <div class="spage" data-spage="controls" hidden>
        <div class="keys">${KEYS.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div>
      </div>
    </section>
  </div>
  ${TICKERBAR}
</div>

<div class="screen menu bc" id="skirmish">
  <div class="bcstage">
    <div class="bctitle"><span class="cap"></span><span class="t" id="skTitle">SKIRMISH SETUP</span><button class="el back" data-back="mainMenu" id="skBack">BACK</button></div>
    <section class="setpanel sk2" id="skLeft">
      <div class="sk-h">Battlefield</div>
      <div class="maps" id="skMaps"></div>
      <div class="sk-blurb" id="skBlurb"></div>
    </section>
    <section class="setpanel sk2" id="skRight">
      <div class="sk-h">Commanders</div>
      <div id="skPlayers"></div>
      <div class="optrow" id="skAlly"><span class="k">Alliance</span><span id="skAllyBtns" class="btns"></span></div>
      <div class="optrow" id="skBots"><span class="k">Bots</span><span id="skDiffBtns" class="btns"></span></div>
      <div class="sumline" id="skSummary"></div>
      <button class="go" id="skLaunch">LAUNCH</button>
    </section>
  </div>
  ${TICKERBAR}
</div>

<div class="screen menu bc" id="online">
  <div class="bcstage">
    <div class="bctitle"><span class="cap"></span><span class="t">ONLINE BATTLE</span><button class="el back" data-back="mainMenu">BACK</button></div>
    <section class="setpanel sk2 olhalf" id="olLeft">
      <div class="sk-h">Host a game</div>
      <img class="olship" src="${ASSETS.fl_res_side}" alt="">
      <p>Choose the map and the seats, then share the room code. Your computer runs the battle.</p>
      <button class="go" id="olHost">HOST</button>
    </section>
    <section class="setpanel sk2 olhalf" id="olRight">
      <div class="sk-h">Join a game</div>
      <label class="olf"><span>Your name</span><input id="olName" maxlength="16" placeholder="Commander" autocomplete="nickname"></label>
      <p>Type the 4-letter room code from the host.</p>
      <input id="olCode" class="code" maxlength="4" placeholder="ABCD" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Room code">
      <p class="olmsg" id="olMsg" role="status"></p>
      <button class="go" id="olJoin">JOIN</button>
    </section>
    <section class="setpanel sk2" id="olFoot"><p class="olnote" id="olNote"></p><p class="olrec" id="olRec"></p></section>
  </div>
  ${TICKERBAR}
</div>

<div class="screen menu bc" id="lobby">
  <div class="bcstage">
    <div class="bctitle"><span class="cap"></span><span class="t">LOBBY</span><button class="el back" id="lbLeave">LEAVE</button></div>
    <section class="setpanel sk2" id="lbLeft">
      <div class="sk-h">Room code</div>
      <span class="v" id="lbCode">----</span>
      <div class="lbshare" id="lbShare"><img id="lbQr" alt="QR code to join this game"><div><span class="k">Or send this link</span><span class="lnk" id="lbLink"></span><button class="pill ghost" id="lbCopy">Copy link</button></div></div>
      <div class="lbmap"><img id="lbMap" alt=""><div id="lbInfo"></div></div>
    </section>
    <section class="setpanel sk2" id="lbRight">
      <div class="sk-h">Commanders</div>
      <div id="lbSeats"></div>
      <p class="olmsg" id="lbStatus" role="status"></p>
      <button class="go" id="lbStart">START THE BATTLE</button>
    </section>
  </div>
  ${TICKERBAR}
</div>

<div class="screen" id="end">
  <div class="panel">
    <img class="endship" id="endShip" alt="">
    <div class="endh"><img id="endBadge" src="${ASSETS.badge_uesc}" alt=""><div><div class="title" id="endTitle">Victory</div><div class="subtitle" id="endSub"></div></div></div>
    <div class="stats" id="endStats"></div>
    <p class="endnote" id="endNote" role="status"></p>
    <div class="btnrow"><button class="pill tan big" id="again">Rematch</button><button class="pill peach launch" id="endMenu">Main menu</button></div>
  </div>
</div>

<div class="screen bc" id="helpScreen">
  <div class="bcstage">
    <img class="bclogo" src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars">
    <div class="bctitle"><span class="cap blue"></span><span class="t">HOW TO PLAY</span><button class="el back" id="helpClose">BACK</button></div>
    <nav class="bcnav hnav">
      <div class="bchdr"><span></span><span>SECTIONS</span></div>
      ${HELP.map((h, i) => `<button class="el${i ? '' : ' on'}" style="--hc:${h.col}" data-htab="${i}"><span>${h.name}</span><i>▶</i></button>`).join('')}
    </nav>
    ${HELP.map((h, i) => `<section class="hpanel" style="--hc:${h.col}" data-hpage="${i}"${i ? ' hidden' : ''}>
      <div class="hhead"><h2>${h.title}</h2><p>${h.lead}</p></div>
      ${h.tips.length ? `<div class="htips">${h.tips.map(([t, d]) => `<div class="tip"><b>${t}</b><span>${d}</span></div>`).join('')}</div>`
        : `<div class="keys hkeys">${KEYS.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div>`}
    </section>`).join('')}
    <p class="hfoot">↑ ↓ change section · Esc goes back</p>
  </div>
  ${TICKERBAR}
</div>`;

void MAPS;

/** The ships, stations and bits Crew Mode needs for flying. */
const CREW_ART = ['c_cruiser', 'c_cruiser_roll', 'c_escort', 'c_freighter', 'c_colony', 'c_science', 'c_hospital', 'm_escort', 'm_cruiser', 'm_freighter', 'm_colony', 'c_starbase_rot', 'm_starbase_rot', 'n_post_rot', 'd_relay_rot', 'c_habdome', 'c_buoy', 'moonlet_a', 'moonlet_b', 'boom'];
const CREW_MUSIC = ['crew', 'crew_ship', 'crew_bridge', 'crew_bar', 'crew_station', 'crew_lance', 'crew_eng', 'crew_club', 'crew_mall', 'crew_classical', 'crew_office', 'crew_command', 'drums', 'cine_mars', 'nyx'] as const;

/** The on-foot page (Crew Mode, or a mission's walk such as 'b101') in a full-screen frame. Resolves when it closes. */
export function openCrewFrame(mode: 'crew' | 'b101' | 'b504' = 'crew'): Promise<{ done: boolean; seen: number }> {
  return new Promise(resolve => {
    document.getElementById('crewFrame')?.remove();
    const ports: Record<string, string> = {};
    for (const k of ['portrait_reyes', 'portrait_calder', 'portrait_hale', 'portrait_okafor', 'portrait_cyrene', 'portrait_cadet', 'hero_resolute', ...(mode === 'crew' ? CREW_ART : mode === 'b504' ? ['portrait_kade', 'portrait_vantor', 'portrait_castellan'] : [])]) ports[k] = (ASSETS as Record<string, string>)[k];
    let fonts = '';   // hand the game's own pixel font to the frame
    for (const sh of Array.from(document.styleSheets)) {
      let rules: CSSRuleList; try { rules = sh.cssRules; } catch { continue; }
      for (const r of Array.from(rules)) if (r instanceof CSSFontFaceRule && r.cssText.includes('Jersey')) fonts += r.cssText.replace(/url\((['"]?)([^'")]+)\1\)/g, (_m, _q, u) => `url("${new URL(u, sh.href || location.href).href}")`);
    }
    const html = CREW_HTML.replace('/*__FLIGHT__*/', () => CREW_FLIGHT + '\n' + CREW_JOBS + (mode === 'b504' ? '\n' + CREW_TAP : '')).replace('__PORTS__', () => JSON.stringify(ports)).split('__MODE__').join(mode).replace('<style>', `<style>${fonts}`).replace(/<link[^>]*fonts\.(googleapis|gstatic)[^>]*>\n?/g, '');
    const f = document.createElement('iframe');
    f.id = 'crewFrame'; f.title = mode === 'crew' ? 'The Resolute: Captain\'s Chair' : 'On foot';
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9000;background:#000';
    f.srcdoc = html;
    const done = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || !e.data) return;
      if (e.data.fa === 'crew-sfx') { audio.play(String(e.data.n), Number(e.data.v) || 1); return; }
      if (e.data.fa === 'crew-loop') { if (e.data.n === 'scan') audio.loop('scan', !!e.data.on); return; }
      if (e.data.fa === 'crew-music') { const k = CREW_MUSIC.find(m => m === e.data.k); if (k) audio.music(k); else if (e.data.k === 'hush') audio.music('none'); return; }
      if (e.data.fa !== 'crew-exit') return;
      removeEventListener('message', done); audio.loop('scan', false); gone = true; f.remove(); window.focus(); resolve({ done: !!e.data.done, seen: Number(e.data.seen) || 0 });
    };
    addEventListener('message', done);
    // the page's own small sounds (doors, beeps) follow the player's effects volume and mute; 1 is the level at the default settings
    let gone = false;
    const vol = () => { if (!gone) f.contentWindow?.postMessage({ fa: 'crew-vol', v: audio.settings.muted ? 0 : audio.settings.sfx / 0.75 * prefs.get().master }, '*'); };
    audio.onChange(vol); prefs.on(vol);
    document.body.append(f);
    f.onload = () => { vol(); f.contentWindow?.focus(); };
  });
}
