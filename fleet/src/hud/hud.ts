// HTML overlay in the Bridge Console style: top bar, build sidebar, selected-ship panel, minimap, log, menus.
import type { Session } from '../game/Session';
import type { Unit } from '../game/World';
import { DEFS, BUILDABLE, RESEARCH, POWER_MODES, SPECIALS, WORLD, DIFFICULTY, STANCES, type Difficulty, type PowerMode, type Stance, type PatrolShape } from '../game/data';
import { ASSETS } from '../assets';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const fmt = (n: number) => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : Math.floor(n).toLocaleString('en-GB');
const SHORT: Record<string, string> = { c_minelayer: 'Minelayer', c_escort: 'Interceptor', c_cruiser: 'Cruiser', c_carrier: 'Carrier', c_hospital: 'Hospital', c_colony: 'Colony', c_freighter: 'Freighter', c_science: 'Science' };

export interface StartOpts { difficulty: Difficulty; pulse: boolean; autoPause: boolean }

export class Hud {
  s: Session | null = null;
  tab: 'ships' | 'research' = 'ships';
  resCount = -1;
  logOpen = false;
  logFilter: 'all' | 'alert' | 'bad' | 'good' | 'info' = 'all';
  logSig = '';
  flashRs = '';
  selKey = '';
  timer = 0;
  miniBase: HTMLCanvasElement | null = null;
  onStart: (o: StartOpts) => void;
  onHome: () => void = () => {};
  private start: StartOpts = { difficulty: 'captain', pulse: false, autoPause: true };

  constructor(root: HTMLElement, onStart: (o: StartOpts) => void) {
    this.onStart = onStart;
    root.innerHTML = TEMPLATE;
    this.wireStart();
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 266; c.height = 171;
      const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, 266, 171);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 266, 171);
      this.miniBase = c;
    };
    img.src = ASSETS.world;
  }

  // ---------------------------------------------------------------- start / end
  private wireStart() {
    const sync = () => {
      document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach(b => b.classList.toggle('on', b.dataset.diff === this.start.difficulty));
      document.querySelectorAll<HTMLButtonElement>('[data-pace]').forEach(b => b.classList.toggle('on', (b.dataset.pace === 'pulse') === this.start.pulse));
      document.querySelectorAll<HTMLButtonElement>('[data-ap]').forEach(b => b.classList.toggle('on', (b.dataset.ap === 'on') === this.start.autoPause));
    };
    document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach(b => b.onclick = () => { this.start.difficulty = b.dataset.diff as Difficulty; sync(); });
    document.querySelectorAll<HTMLButtonElement>('[data-pace]').forEach(b => b.onclick = () => { this.start.pulse = b.dataset.pace === 'pulse'; sync(); });
    document.querySelectorAll<HTMLButtonElement>('[data-ap]').forEach(b => b.onclick = () => { this.start.autoPause = b.dataset.ap === 'on'; sync(); });
    sync();
    $('#launch').onclick = () => { $('#start').classList.remove('show'); this.onStart({ ...this.start }); };
    $('#again').onclick = () => { $('#end').classList.remove('show'); $('#start').classList.add('show'); };
    $('#helpClose').onclick = () => { $('#helpScreen').classList.remove('show'); if (this.s) this.s.setPaused(this.wasPaused); };
  }
  private wasPaused = false;
  showHelp() {
    this.wasPaused = this.s?.world.paused ?? false;
    this.s?.setPaused(true);
    $('#helpScreen').classList.add('show');
  }

  showEnd(win: boolean) {
    const w = this.s!.world, p = w.players[0];
    $('#endTitle').textContent = win ? 'Victory' : 'Defeat';
    $('#endTitle').style.color = win ? 'var(--green)' : 'var(--red)';
    $('#endSub').textContent = win ? 'The Kharr fortress has fallen. The Jovian Reach is safe.' : 'Olympus Station is lost. The Kharr hold the Jovian Reach.';
    const mins = Math.floor(w.time / 60), secs = Math.floor(w.time % 60);
    $('#endStats').innerHTML = `<div><span>Battle time</span> ${mins}m ${secs.toString().padStart(2, '0')}s</div><div><span>Starcycle</span> ${w.starcycle()}</div>
      <div><span>Ships built</span> ${p.stats.built}</div><div><span>Ships lost</span> ${p.stats.lost}</div>
      <div><span>Enemies destroyed</span> ${p.stats.destroyed}</div><div><span>Resources mined</span> ${fmt(p.stats.mined)}</div>
      <div><span>Planets held</span> ${w.planets.filter(x => x.owner === 0).length}</div><div><span>Difficulty</span> ${DIFFICULTY[this.s!.difficulty].label}</div>`;
    setTimeout(() => $('#end').classList.add('show'), 1600);
  }

  // ---------------------------------------------------------------- attach a running game
  attach(s: Session) {
    this.s = s;
    this.selKey = '';
    $('#log').innerHTML = '';
    s.world.onLog = (e) => this.addLog(e.text, e.kind);
    // captain's log sidebar
    const setLog = (open: boolean) => {
      this.logOpen = open; ($('#clog') as HTMLElement).hidden = !open; $('#view').classList.toggle('logopen', open);
      $('#tLog').setAttribute('aria-expanded', String(open)); $('#tLog').classList.toggle('on', open);
      this.logSig = ''; this.renderLog();
    };
    $('#tLog').onclick = () => setLog(!this.logOpen);
    $('#clogX').onclick = () => setLog(false);
    document.querySelectorAll<HTMLButtonElement>('[data-lf]').forEach(b => b.onclick = () => { this.logFilter = b.dataset.lf as Hud['logFilter']; this.logSig = ''; this.renderLog(); });
    $('#clogList').onclick = (ev) => {
      const b = (ev.target as HTMLElement).closest('[data-at]') as HTMLElement | null; if (!b) return;
      const [x, y] = b.dataset.at!.split(',').map(Number); s.requestCamera = { x, y };
      if (window.matchMedia('(max-width: 760px)').matches) setLog(false);
    };
    document.onkeydown = (ev) => {
      if (ev.key.toLowerCase() === 'c' && !ev.ctrlKey && !ev.metaKey && !(ev.target instanceof HTMLInputElement)) setLog(!this.logOpen);
      if (ev.key === 'Escape' && this.logOpen) setLog(false);
    };
    setLog(false);
    for (const e of s.world.logs.slice(-3)) this.addLog(e.text, e.kind);
    s.on(() => this.refresh());
    // top bar
    $('#spdPause').onclick = () => s.togglePause();
    document.querySelectorAll<HTMLButtonElement>('[data-spd]').forEach(b => b.onclick = () => s.setSpeed(+b.dataset.spd!));
    $('#pulseBtn').onclick = () => s.togglePulse();
    $('#helpBtn').onclick = () => this.showHelp();
    $('#resume').onclick = () => s.setPaused(false);
    $('#pulseStop').onclick = () => { if (s.pulse) s.togglePulse(); };
    // side
    document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab as 'ships' | 'research'; this.buildTiles(); });
    $('#snare').onclick = () => { if (s.world.players[0].snareCd <= 0) s.setMode('snare'); };
    document.querySelectorAll<HTMLButtonElement>('[data-grp]').forEach(b => {
      const n = +b.dataset.grp!;
      let lp = 0, fired = false;
      b.onclick = (e) => { if (fired) { fired = false; return; } if (e.shiftKey || e.ctrlKey) s.assignGroup(n); else s.recallGroup(n); };
      b.oncontextmenu = (e) => { e.preventDefault(); s.assignGroup(n); };
      b.onpointerdown = (e) => { if (e.pointerType === 'touch') lp = window.setTimeout(() => { fired = true; s.assignGroup(n); navigator.vibrate?.(20); }, 550); };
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
        .map(k => opt(k, (SHORT[k] ?? DEFS[k].name) + 's', byKey.get(k)!, ASSETS[DEFS[k].icon])).join('');
      menu.innerHTML = `<div class="mh">Quick picks</div>${opt('war', 'All warships · Q', n.war)}${opt('all', 'Whole fleet', n.all)}${opt('screen', 'Everything on screen', n.screen)}${opt('idle', 'Idle ships', n.idle)}${opt('damaged', 'Damaged ships', n.damaged)}<div class="mh">By class</div>${classes || '<div class="note">No ships yet</div>'}`;
      menu.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(b => b.onclick = () => { s.selectPreset(b.dataset.pick!); closeMenu(); });
      menu.hidden = false; selBtn.setAttribute('aria-expanded', 'true');
      (menu.querySelector('[data-pick]:not([disabled])') as HTMLButtonElement | null)?.focus();
    };
    selBtn.onclick = (e) => { e.stopPropagation(); if (menu.hidden) openMenu(); else closeMenu(); };
    menu.addEventListener('pointerdown', e => e.stopPropagation());
    document.addEventListener('pointerdown', () => { if (!menu.hidden) closeMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) closeMenu(); });
    $('#tAmove').onclick = () => { if (s.ownSelected().length) s.setMode('amove'); };
    $('#tStop').onclick = () => s.stop();
    $('#tNone').onclick = () => s.clearSelection();
    $('#tZin').onclick = () => { s.requestZoom = 1; };
    $('#tZout').onclick = () => { s.requestZoom = -1; };
    $('#tHome').onclick = () => this.onHome();
    // minimap
    const mini = $('#mini') as HTMLCanvasElement;
    const go = (ev: PointerEvent) => {
      const r = mini.getBoundingClientRect();
      s.requestCamera = { x: (ev.clientX - r.left) / r.width * WORLD.w, y: (ev.clientY - r.top) / r.height * WORLD.h };
    };
    let dragging = false;
    mini.onpointerdown = (ev) => { dragging = true; mini.setPointerCapture(ev.pointerId); go(ev); };
    mini.onpointermove = (ev) => { if (dragging) go(ev); };
    mini.onpointerup = () => { dragging = false; };
    this.buildTiles();
    this.refresh();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.update(), 100);
  }

  renderLog() {
    const s = this.s; if (!s || !this.logOpen) return;
    const logs = s.world.logs, last = logs[logs.length - 1];
    const sig = `${logs.length}|${last?.t}|${this.logFilter}`;
    if (sig === this.logSig) return;
    this.logSig = sig;
    document.querySelectorAll<HTMLButtonElement>('[data-lf]').forEach(b => b.classList.toggle('on', b.dataset.lf === this.logFilter));
    const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    const rows = logs.filter(e => e.kind !== 'note' && (this.logFilter === 'all' || e.kind === this.logFilter)).slice().reverse();
    $('#clogList').innerHTML = rows.length ? rows.map(e => {
      const inner = `<span class="sc">${s.world.starcycle(e.t)}</span><span class="tx">${esc(e.text)}</span>`;
      return e.at ? `<li class="k-${e.kind}"><button class="ce" data-at="${Math.round(e.at.x)},${Math.round(e.at.y)}" title="Show on the map">${inner}</button></li>` : `<li class="k-${e.kind}"><div class="ce">${inner}</div></li>`;
    }).join('') : '<li class="empty">Nothing logged yet.</li>';
  }

  addLog(text: string, kind: string) {
    const box = $('#log');
    const d = document.createElement('div');
    d.className = kind; d.textContent = text;
    box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild!);
    setTimeout(() => d.classList.add('old'), kind === 'alert' ? 9000 : 6500);
    setTimeout(() => d.remove(), 10000);
  }

  // ---------------------------------------------------------------- build tiles
  buildTiles() {
    const s = this.s!; const box = $('#tiles');
    document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    box.innerHTML = '';
    if (this.tab === 'ships') {
      for (const key of BUILDABLE[0]) {
        const d = DEFS[key];
        const b = document.createElement('button');
        const lock = !s.world.unlocked(0, key) ? s.world.unlockFor(0, key)! : null;
        b.className = 'tile' + (lock ? ' locked' : ''); b.dataset.key = key;
        b.title = lock ? `${d.name}: locked\nResearch ${lock.name} to build it.` : `${d.name} · ${d.cmd ? `uses ${d.cmd} Command` : "uses no Command"}\n${d.blurb}\nRight-click (or long-press) to cancel one.`;
        b.innerHTML = `<img src="${ASSETS[d.icon]}" alt=""><span class="nm">${SHORT[key]}</span>
          <span class="cost">${lock ? '<span class="lk">Research</span>' : `${d.cost.alloy}${d.cost.lumen ? ` · <span class="l">${d.cost.lumen}</span>` : ''}`}</span>
          <span class="badge"></span><span class="prog"><b></b></span>`;
        b.setAttribute('aria-label', lock ? `${d.name}, locked: research ${lock.name}` : `Build ${d.name}`);
        b.onclick = () => {
          if (lock) { this.tab = 'research'; this.flashRs = lock.key; this.buildTiles(); return; }
          s.world.queueBuild(0, key); this.update();
        };
        b.oncontextmenu = (e) => { e.preventDefault(); s.world.cancelBuild(0, key); this.update(); };
        let lp = 0;
        b.onpointerdown = (e) => { if (e.pointerType === 'touch') lp = window.setTimeout(() => { s.world.cancelBuild(0, key); lp = -1; this.update(); }, 550); };
        b.onpointerup = (e) => { if (lp > 0) clearTimeout(lp); if (lp === -1) { e.preventDefault(); } };
        b.onpointerleave = () => { if (lp > 0) clearTimeout(lp); };
        box.appendChild(b);
      }
    } else {
      const list = s.world.researchFor(0);
      const head = (t: string) => { const h = document.createElement('div'); h.className = 'tilehead'; h.textContent = t; box.appendChild(h); };
      let lastKind = '';
      const p0 = s.world.players[0];
      for (const r of list) {
        // academy ranks: show only the next rank (or the last one once all are done)
        const rank = r.key.match(/^academy(\d)$/);
        if (rank) {
          const n = +rank[1], done = [1, 2, 3, 4, 5].filter(i => p0.research.has(`academy${i}`)).length;
          if (n !== Math.min(done + 1, 5)) continue;
        }
        const kind = r.unlocks ? 'New ship classes' : 'Upgrades';
        if (kind !== lastKind) { head(kind); lastKind = kind; }
        const un = r.unlocks?.[0];
        const b = document.createElement('button');
        b.className = 'tile rs' + (un ? ' un' : '') + (this.flashRs === r.key ? ' flash' : ''); b.dataset.rs = r.key;
        b.innerHTML = `${un ? `<img class="ri" src="${ASSETS[DEFS[un].icon]}" alt="">` : ''}<span class="nm">${r.name}</span><span class="cost">${r.alloy ? r.alloy + ' · ' : ''}<span class="l">${r.lumen}</span> · ${r.time}s</span><span class="bl">${r.blurb}</span><span class="prog" style="top:auto;bottom:4px"><b></b></span>`;
        b.onclick = () => { s.world.startResearch(0, r.key); this.update(); };
        box.appendChild(b);
        if (this.flashRs === r.key) requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      }
      this.flashRs = '';
    }
    this.update();
  }

  // ---------------------------------------------------------------- refresh on events, update on a timer
  refresh() {
    const s = this.s; if (!s) return;
    const key = [...s.selected].join(',') + '|' + s.mode;
    if (key !== this.selKey) { this.selKey = key; this.renderSel(); }
    this.update();
  }

  update() {
    const s = this.s; if (!s) return;
    const w = s.world, p = w.players[0];
    if (!document.body.classList.contains('cond-' + w.condition)) {
      document.body.classList.remove('cond-green', 'cond-yellow', 'cond-red'); document.body.classList.add('cond-' + w.condition);
      $('#cond span').textContent = { green: 'Condition green', yellow: 'Yellow alert', red: 'Red alert' }[w.condition];
    }
    this.renderLog();
    if (p.research.size !== this.resCount) { this.resCount = p.research.size; this.buildTiles(); return; }
    const setRes = (id: string, v: string, low = false) => { const e = $('#' + id); e.querySelector('.val')!.textContent = v; e.classList.toggle('low', low); };
    setRes('rAlloy', fmt(p.alloy), p.alloy < 100);
    setRes('rLumen', fmt(p.lumen), p.lumen < 30);
    setRes('rCrew', fmt(p.crew), p.crew < 40);
    const used = w.cmdUsed(0), cap = w.cmdCap(0);
    setRes('rCmd', `${used}/${cap}`, used >= cap);
    $('#clock').innerHTML = `Starcycle <b>${w.starcycle()}</b>`;
    $('#spdPause').classList.toggle('on', w.paused);
    document.querySelectorAll<HTMLButtonElement>('[data-spd]').forEach(b => b.classList.toggle('on', !w.paused && +b.dataset.spd! === s.speed));
    $('#pulseBtn').classList.toggle('on', s.pulse);
    $('#pulseBtn').textContent = s.pulse ? `Pulse on · ${Math.max(0, Math.ceil(10 - w.pulseAcc))}s` : 'Pulse off';
    $('#pulseStop').style.display = s.pulseWaiting ? '' : 'none';
    // pause box
    const pb = $('#pausebox');
    const showPause = w.paused && w.winner === null && !$('#helpScreen').classList.contains('show');
    pb.style.display = showPause ? 'flex' : 'none';
    if (showPause) {
      $('#pauseTitle').textContent = s.pulseWaiting ? 'Pulse complete' : 'Paused';
      $('#resume').textContent = s.pulseWaiting ? 'Next pulse' : 'Resume';
    }
    // mode banner
    const bn = $('#banner');
    const msg = s.mode.startsWith('patrol-') ? `Patrol (${s.mode === 'patrol-eight' ? 'figure 8' : s.mode.slice(7)}): choose the centre of the route` : s.mode === 'snare' ? 'Temporal Snare: choose a spot to freeze enemy ships' : s.mode === 'stasis' ? 'Stasis Lance: choose an enemy ship' : s.mode === 'amove' ? 'Attack-move: choose a destination' : '';
    bn.style.display = msg ? 'block' : 'none'; bn.textContent = msg + (msg ? '  ·  Esc cancels' : '');
    // tiles
    const q = p.queue;
    document.querySelectorAll<HTMLElement>('.tile[data-key]').forEach(t => {
      const key = t.dataset.key!, d = DEFS[key];
      const n = q.filter(x => x.key === key).length;
      t.querySelector('.badge')!.textContent = n ? `x${n}` : '';
      const prog = q.filter(x => x.key === key).reduce((m, x) => Math.max(m, x.prog), 0);
      t.classList.toggle('busy', prog > 0);
      if (prog > 0) (t.querySelector('.prog b') as HTMLElement).style.width = `${Math.round(prog * 100)}%`;
      t.classList.toggle('poor', p.alloy < d.cost.alloy * 0.25 || p.lumen < d.cost.lumen * 0.25);
      t.classList.toggle('blocked', !t.classList.contains('locked') && !!w.canQueue(0, key) && n === 0);
    });
    document.querySelectorAll<HTMLElement>('.tile[data-rs]').forEach(t => {
      const k = t.dataset.rs!;
      const done = p.research.has(k), cur = p.rq?.key === k;
      t.classList.toggle('done', done);
      t.classList.toggle('busy', cur);
      const r = RESEARCH.find(x => x.key === k)!, needs = !done && !!r.needs && !p.research.has(r.needs);
      t.classList.toggle('blocked', !done && !cur && (!!p.rq || needs));
      if (needs) t.querySelector('.cost')!.textContent = `Needs ${RESEARCH.find(x => x.key === r.needs)!.name}`;
      if (cur) (t.querySelector('.prog b') as HTMLElement).style.width = `${Math.round(p.rq!.prog * 100)}%`;
      if (done) t.querySelector('.cost')!.textContent = 'Complete';
    });
    document.querySelectorAll<HTMLButtonElement>('[data-grp]').forEach(b => {
      const n = +b.dataset.grp!, c = s.groupUnits(n).length;
      b.textContent = c ? `${n}·${c}` : `${n}`;
      b.classList.toggle('ghost', !c);
    });
    const sn = $('#snare') as HTMLButtonElement;
    sn.disabled = p.snareCd > 0;
    sn.classList.toggle('on', s.mode === 'snare');
    sn.textContent = p.snareCd > 0 ? `Temporal Snare ${Math.ceil(p.snareCd)}s` : 'Temporal Snare  (T)';
    ($('#cmdBar') as HTMLElement).style.width = `${Math.min(100, used / cap * 100)}%`;
    $('#cmdTxt').textContent = `${used}/${cap}`;
    this.updateSel();
    this.drawMini();
    if (w.winner !== null && !(this as any)._ended) { (this as any)._ended = true; this.showEnd(w.winner === 0); }
    if (w.winner === null) (this as any)._ended = false;
  }

  // ---------------------------------------------------------------- selection panel
  private renderSel() {
    const s = this.s!, w = s.world;
    const box = $('#sel');
    const us = s.selectedUnits();
    if (!us.length) { box.classList.remove('show'); box.innerHTML = ''; return; }
    box.classList.add('show');
    const orders = (cur: Stance | null) => `<div class="col"><span class="lab">Stance · Patrol</span><div class="row">${(Object.keys(STANCES) as Stance[]).map(st =>
      `<button class="pill ${st === cur ? 'on' : st === 'aggressive' ? 'peach' : st === 'defensive' ? 'blue' : 'tan'}" data-stance="${st}" title="${st === 'aggressive' ? 'Chase enemies well beyond their post' : st === 'defensive' ? 'Fight near their post, then return' : 'Never move to chase; fire only at what comes in range'}">${STANCES[st].label}</button>`).join('')}</div>
      <div class="row">${(['circle', 'square', 'eight'] as PatrolShape[]).map(p => `<button class="pill ghost ${s.mode === 'patrol-' + p ? 'on' : ''}" data-patrol="${p}" title="Patrol: then choose the centre point">${p === 'eight' ? 'Figure 8' : p === 'circle' ? 'Circle' : 'Square'}</button>`).join('')}</div></div>`;
    const power = (cur: PowerMode | null) => `<div class="col"><span class="lab">Power</span><div class="row">${(Object.keys(POWER_MODES) as PowerMode[]).map(m =>
      `<button class="pill ${m === cur ? 'on' : m === 'attack' ? 'peach' : m === 'defend' ? 'blue' : m === 'speed' ? 'tan' : ''}" data-pow="${m}" title="${POWER_MODES[m].label}"><span class="lg">${POWER_MODES[m].label}</span><span class="sh">${({ balanced: 'Bal', attack: 'Wpn', defend: 'Shd', speed: 'Eng' } as Record<string, string>)[m]}</span></button>`).join('')}</div></div>`;
    if (us.length === 1) {
      const u = us[0];
      const own = u.side === 0;
      let extra = '';
      if (own && u.def.special === 'stasis') extra = `<div class="col"><span class="lab">Stasis Lance</span><div class="row"><button class="pill blue" data-act="stasis" data-k="stasisBtn" title="Stasis Lance (L)">Fire</button><button class="pill ghost" data-act="auto" data-k="autoBtn"></button></div></div>`;
      else if (own && u.def.cargo) extra = `<div class="col"><span class="lab">Mining</span><div class="row"><button class="pill tan" data-mine="alloy">Alloy</button><button class="pill blue" data-mine="lumen">Lumen</button></div><span class="note" data-k="cargo"></span></div>`;
      else if (own && u.def.colonist) extra = `<div class="note">Tap or right-click a free moon (Europa or Callirrhoe) to settle it.</div>`;
      else if (own && u.def.fighters) extra = `<div class="note" data-k="fighters"></div>`;
      else if (own && (u.def.mines || u.def.turrets)) extra = `<div class="col"><span class="lab">Minelayer</span><div class="row"><button class="pill peach" data-act="mine" data-k="mineBtn" title="Lay a magnetic proximity mine (M)">Lay mine</button><button class="pill blue" data-act="turret" data-k="turBtn" title="Deploy a laser buoy turret (K)">Laser buoy</button></div><span class="note">Restock at a starbase or captured station.</span></div>`;
      else if (own && u.def.buoys) extra = `<div class="col"><span class="lab">Sensor buoys</span><div class="row"><button class="pill blue" data-act="buoy" data-k="buoyBtn" title="Drop a sensor buoy here (B)">Drop buoy</button></div><span class="note">Buoys give a live view of charted space. Restock at Olympus Station or Helix Station.</span></div>`;
      else if (own && u.def.heal) extra = `<div class="note">Restores crew and patches hulls of ships within close range.</div>`;
      else if (u.def.role === 'station') extra = `<div class="note">${u.def.blurb}${u.def.key === 'n_post' ? ' Park warships beside it (with its shields low) to seize it.' : ''}</div>`;
      else if (!own) extra = `<div class="note">${u.def.blurb}</div>`;
      const showPower = own && u.def.role !== 'station' && u.def.role !== 'fighter' && u.def.role !== 'buoy';
      if (own && (u.def.energy || u.def.torps) && u.def.role === 'warship') extra += `<div class="col"><span class="lab">Supply</span><div class="row"><button class="pill tan" data-act="rearm" title="Go to the nearest station or carrier to recharge and rearm (R)">Rearm</button></div></div>`;
      box.innerHTML = `<div class="port"><img src="${ASSETS[u.def.icon]}" alt=""></div>
        <div class="info"><span class="nm">${u.name}</span><span class="cls" data-k="cls"></span>
        <div class="br"><span>Shields</span><span class="bar"><b data-k="sh" style="background:var(--blue)"></b></span><span class="v" data-k="shv"></span></div>
        <div class="br"><span>Hull</span><span class="bar"><b data-k="hu" style="background:var(--peach)"></b></span><span class="v" data-k="huv"></span></div>
        ${u.def.role !== 'station' && u.def.role !== 'buoy' ? `<div class="br"><span>Crew</span><span class="bar"><b data-k="cr" style="background:var(--lilac)"></b></span><span class="v" data-k="crv"></span></div>` : ''}
        ${u.def.energy ? `<div class="br"><span>Energy</span><span class="bar"><b data-k="en" style="background:#ffdd55"></b></span><span class="v" data-k="env"></span></div>` : ''}
        ${u.def.torps ? `<div class="br"><span>Torps</span><span class="pips" data-k="tp"></span></div>` : ''}
        </div>${showPower ? power(u.power) + orders(u.stance) : ''}${extra}`;
    } else {
      const groups = new Map<string, Unit[]>();
      for (const u of us) { const a = groups.get(u.def.key) ?? []; a.push(u); groups.set(u.def.key, a); }
      const chips = [...groups.entries()].map(([k, a]) => `<button class="chip pill ghost" data-only="${k}" title="Select only these"><img src="${ASSETS[DEFS[k].icon]}" alt="">x${a.length}</button>`).join('');
      const pm = us.every(u => u.power === us[0].power) ? us[0].power : null;
      const hasStasis = us.some(u => u.def.special === 'stasis');
      const sm = us.every(u => u.stance === us[0].stance) ? us[0].stance : null;
      box.innerHTML = `<div class="col"><span class="lab">${us.length} ships selected</span><div class="chips">${chips}</div></div>${power(pm)}${orders(sm)}
        <div class="col"><span class="lab">Orders</span><div class="row"><button class="pill peach" data-act="amove">Attack-move</button><button class="pill" data-act="stop">Stop</button><button class="pill tan" data-act="rearm">Rearm</button>
        ${us.some(u => u.def.buoys) ? `<button class="pill blue" data-act="buoy">Buoy</button>` : ''}${us.some(u => u.def.mines) ? `<button class="pill peach" data-act="mine">Mines</button><button class="pill blue" data-act="turret">Laser buoys</button>` : ''}
        ${hasStasis ? `<button class="pill blue" data-act="stasis" data-k="stasisBtn">Stasis</button>` : ''}</div></div>`;
    }
    box.querySelectorAll<HTMLButtonElement>('[data-stance]').forEach(b => b.onclick = () => { s.setStance(b.dataset.stance as Stance); this.selKey = ''; this.refresh(); });
    box.querySelectorAll<HTMLButtonElement>('[data-patrol]').forEach(b => b.onclick = () => s.startPatrol(b.dataset.patrol as PatrolShape));
    box.querySelectorAll<HTMLButtonElement>('[data-pow]').forEach(b => b.onclick = () => { s.setPower(b.dataset.pow as PowerMode); this.selKey = ''; this.refresh(); });
    box.querySelectorAll<HTMLButtonElement>('[data-only]').forEach(b => b.onclick = () => s.select(s.selectedUnits().filter(u => u.def.key === b.dataset.only).map(u => u.id)));
    box.querySelectorAll<HTMLButtonElement>('[data-mine]').forEach(b => b.onclick = () => { for (const u of s.ownSelected()) if (u.def.cargo) { u.mineKind = b.dataset.mine as 'alloy' | 'lumen'; u.cargo = null; u.order = { t: 'mine' }; } });
    box.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'stasis') s.setMode('stasis');
      if (a === 'amove') s.setMode('amove');
      if (a === 'stop') s.stop();
      if (a === 'rearm') s.rearm();
      if (a === 'buoy') s.dropBuoys();
      if (a === 'mine') s.layMines();
      if (a === 'turret') s.deployTurrets();
      if (a === 'auto') { for (const u of s.ownSelected()) u.autoSpecial = !u.autoSpecial; this.update(); }
    });
    void w;
  }

  private updateSel() {
    const s = this.s!, w = s.world;
    const box = $('#sel');
    const us = s.selectedUnits();
    if (!us.length) { if (box.classList.contains('show')) { this.selKey = ''; this.refresh(); } return; }
    const k = (n: string) => box.querySelector<HTMLElement>(`[data-k="${n}"]`);
    if (us.length === 1) {
      const u = us[0];
      if (u.dead) return;
      const vis = w.visibleTo(0, u);
      const ms = w.maxShield(u);
      const set = (bar: string, val: string, frac: number, txt: string) => { const b = k(bar); if (b) b.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; const v = k(val); if (v) v.textContent = txt; };
      set('sh', 'shv', vis ? u.shield / Math.max(1, ms) : 0, vis ? `${Math.round(u.shield)}` : '?');
      set('hu', 'huv', vis ? u.hull / u.def.hull : 0, vis ? `${Math.round(u.hull)}` : '?');
      set('cr', 'crv', vis ? u.crew / u.def.crew : 0, vis ? `${Math.round(u.crew)}/${u.def.crew}` : '?');
      if (u.def.energy) set('en', 'env', vis ? u.energy / u.def.energy : 0, vis ? `${Math.round(u.energy)}` : '?');
      const tp = k('tp');
      if (tp && u.def.torps) tp.innerHTML = vis ? Array.from({ length: u.def.torps }, (_, i) => `<i class="${i < u.torps ? 'on' : ''}"></i>`).join('') : '?';
      const bb = k('buoyBtn') as HTMLButtonElement | null;
      if (bb) { bb.textContent = `Drop buoy (${u.buoys} left)`; bb.disabled = u.buoys <= 0; }
      const mb = k('mineBtn') as HTMLButtonElement | null; if (mb) { mb.textContent = `Lay mine (${u.mines})`; mb.disabled = u.mines <= 0; }
      const tb = k('turBtn') as HTMLButtonElement | null; if (tb) { tb.textContent = `Laser buoy (${u.turrets})`; tb.disabled = u.turrets <= 0; }
      const cls = k('cls');
      if (cls) {
        let st = u.def.name;
        if (w.isFrozen(u)) st += ' · FROZEN';
        else if (u.disabled) st += ' · NO CREW';
        else if (w.inIon(u.x, u.y)) st += ' · ion storm: shields down';
        else if (u.side === 0 && w.isDry(u)) st += ' · OUT OF AMMO: rearm';
        else if (u.side === 0 && u.def.energy && u.energy < u.def.energy * 0.25) st += ' · low energy';
        else if (u.side === 0) st += ' · ' + orderText(u);
        if (u.def.role === 'station') st = u.def.name + (u.side === 2 ? ' · neutral' : u.side === 0 ? ' · ours' : ' · Kharr');
        cls.textContent = st;
      }
      const sb = k('stasisBtn') as HTMLButtonElement | null;
      if (sb) { sb.disabled = u.specialCd > 0; sb.textContent = u.specialCd > 0 ? `${Math.ceil(u.specialCd)}s` : 'Fire'; sb.classList.toggle('on', s.mode === 'stasis'); }
      const ab = k('autoBtn'); if (ab) ab.textContent = u.autoSpecial ? 'Auto on' : 'Auto off';
      const cg = k('cargo'); if (cg) cg.textContent = u.cargo ? `Carrying ${Math.round(u.cargo.amt)} ${u.cargo.kind}` : `Heading out for ${u.mineKind}`;
      const fi = k('fighters'); if (fi) fi.textContent = `Fighters: ${w.units.filter(x => x.parent === u.id).length}/${u.def.fighters!.max}. They launch and attack on their own.`;
    } else {
      const sb = k('stasisBtn') as HTMLButtonElement | null;
      if (sb) { const ready = us.filter(u => u.def.special === 'stasis' && u.specialCd <= 0).length; sb.disabled = !ready; sb.textContent = `Stasis (${ready})`; }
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
    else if (this.miniBase) g.drawImage(this.miniBase, 0, 0);
    for (const p of w.planets) {
      if (!w.isExplored(p.x, p.y)) continue;
      g.strokeStyle = p.owner === 0 ? '#9db6ff' : p.owner === 1 ? '#7dff7a' : '#555';
      g.lineWidth = 1.5; g.beginPath(); g.arc(p.x * sx, p.y * sy, p.r * sx + 3, 0, Math.PI * 2); g.stroke();
    }
    for (const u of w.units) {
      if (u.def.role === 'fighter') continue;
      const live = u.side === 0 || (u.def.role === 'station' ? w.isLive(u.x, u.y) : w.visibleTo(0, u));
      const ghost = !live && u.def.role === 'station' && w.isExplored(u.x, u.y);
      if (!live && !ghost) continue;
      g.globalAlpha = ghost ? 0.55 : 1;
      g.fillStyle = u.side === 0 ? '#9db6ff' : u.side === 1 ? '#ff6a5a' : '#f5c77e';
      const sz = u.def.role === 'station' ? 5 : u.def.radius > 14 ? 3 : 2;
      g.fillRect(Math.round(u.x * sx - sz / 2), Math.round(u.y * sy - sz / 2), sz, sz);
    }
    g.globalAlpha = 1;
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
    case 'patrol': return `patrolling (${u.order.shape === 'eight' ? 'figure 8' : u.order.shape})`;
  }
}

const TEMPLATE = `
<header id="top">
  <div class="cap">FA</div>
  <div class="cond" id="cond" role="status" aria-live="polite"><i></i><span>Condition green</span></div>
  <div class="res" id="rAlloy" title="Alloy: hulls and stations"><i style="background:#f5c77e"></i><span class="lab">Alloy</span><span class="val">0</span></div>
  <div class="res" id="rLumen" title="Lumen crystal: big ships and research"><i style="background:#8ce0ff"></i><span class="lab">Lumen</span><span class="val">0</span></div>
  <div class="res" id="rCrew" title="Crew: needed to man new ships"><i style="background:#c99cf2"></i><span class="lab">Crew</span><span class="val">0</span></div>
  <div class="res" id="rCmd" title="Command: fleet size limit"><i style="background:#ff9e5e"></i><span class="lab">Command</span><span class="val">0</span></div>
  <div class="spacer"></div>
  <span class="clock" id="clock"></span>
  <div class="grp">
    <button class="pill peach" id="spdPause" aria-label="Pause">II</button>
    <button class="pill" data-spd="1" aria-label="Normal speed">1x</button>
    <button class="pill hideN" data-spd="2" aria-label="Double speed">2x</button>
    <button class="pill hideN" data-spd="4" aria-label="Quadruple speed">4x</button>
    <button class="pill tan" id="pulseBtn" title="Pulse mode: plays 10 seconds, then pauses for your orders (P). Click again to switch it off.">Pulse off</button>
    <button class="pill blue" id="helpBtn" aria-label="Help">?</button>
  </div>
</header>
<div id="body">
  <div id="view">
    <div id="game"></div>
    <div id="log"></div>
    <div id="banner"></div>
    <div id="selMenu" role="menu" aria-label="Select ships" hidden></div>
    <aside id="clog" aria-label="Captain's log" hidden>
      <div class="ch"><span class="cbar"></span><h2>Captain's log</h2><button class="pill ghost" id="clogX" aria-label="Close captain's log">Close</button></div>
      <div class="cf">${(['all', 'alert', 'bad', 'good', 'info'] as const).map(f => `<button class="pill ghost" data-lf="${f}">${{ all: 'All', alert: 'Alerts', bad: 'Losses', good: 'Victories', info: 'Fleet' }[f]}</button>`).join('')}</div>
      <ol class="cl" id="clogList" reversed></ol>
    </aside>
    <div id="tools">
      <button class="pill lilac" id="tLog" aria-expanded="false" title="Captain's log: every event so far (C)">Log</button>
      <button class="pill peach" id="tSel" aria-haspopup="menu" aria-expanded="false" title="Select ships by type (Q = all warships)">Select</button>
      <button class="pill" id="tAmove" title="Attack-move (A)">A-move</button>
      <button class="pill tan" id="tStop" title="Stop (S)">Stop</button>
      <button class="pill ghost" id="tNone" title="Deselect (Esc)">Clear</button>
      <button class="pill blue" id="tZin" aria-label="Zoom in">+</button>
      <button class="pill blue" id="tZout" aria-label="Zoom out">-</button>
      <button class="pill ghost" id="tHome" title="Centre on starbase (H)">Base</button>
    </div>
    <div id="pausebox"><span class="big" id="pauseTitle">Paused</span><span class="sm">Orders and builds still work</span><button class="pill peach" id="resume">Resume</button><button class="pill tan" id="pulseStop" style="display:none">Pulse off</button></div>
    <div id="sel"></div>
  </div>
  <aside id="side">
    <canvas id="mini" width="266" height="171"></canvas>
    <div class="tabs"><button class="pill" data-tab="ships">Ships</button><button class="pill" data-tab="research">Research</button></div>
    <div class="groups" title="Control groups: Shift+number (or right-click / long-press a button) assigns the selected ships; number (or tap) calls them up; press twice to jump the camera">${[1, 2, 3, 4, 5].map(n => `<button class="pill ghost" data-grp="${n}">${n}</button>`).join('')}</div>
    <div id="tiles"></div>
    <div class="sidefoot">
      <button class="pill blue" id="snare" title="Starbase superweapon: freezes enemy ships in an area for 8 seconds">Temporal Snare</button>
      <div class="meter"><span style="color:var(--dim)">Command</span><span class="bar"><b id="cmdBar"></b></span><span id="cmdTxt"></span></div>
    </div>
  </aside>
</div>

<div class="screen show" id="start">
  <div class="panel">
    <h1 class="logo"><img src="${ASSETS.logo_insignia}" alt="Fleet Ascent: The Lumen Wars"></h1>
    <div class="hero"><div class="vs">You command the <span style="color:var(--blue)">UESC</span>, the United Earth Space Council fleet at Olympus Station.<br>A <span style="color:var(--green)">Kharr Dominion</span> war fleet has crossed into the Jovian Reach.<br>Destroy their fortress before they destroy Olympus Station.</div></div>
    <div class="optrow"><span class="k">Opponent</span><button class="pill" data-diff="cadet">Cadet</button><button class="pill" data-diff="captain">Captain</button><button class="pill" data-diff="admiral">Admiral</button></div>
    <div class="optrow"><span class="k">Pace</span><button class="pill" data-pace="real">Real time</button><button class="pill" data-pace="pulse">Pulse (10s turns)</button></div>
    <div class="optrow"><span class="k">Auto-pause</span><button class="pill" data-ap="on">When attacked</button><button class="pill" data-ap="off">Never</button></div>
    <div class="help">
      <div><h4>Laptop</h4><ul><li>Click or drag a box to select ships</li><li>Right-click to move, attack or settle a planet</li><li>Space pauses · , and . change speed · P Pulse · C captain's log</li><li>Shift+1–9 makes a group · 1–9 calls it (twice jumps there)</li><li>A attack-move · S stop · Q all warships · T Snare · L Stasis · R rearm · B buoy · M mine · K laser buoy</li><li>Wheel zooms · right-drag or arrow keys pan</li></ul></div>
      <div><h4>Phone</h4><ul><li>Tap a ship to select it, then tap where to go or what to attack</li><li>Long-press then drag to box-select</li><li>Drag to pan · pinch to zoom</li><li>Build from the tray at the bottom; long-press a tile to cancel</li><li>Group buttons 1–5: long-press to assign, tap to call up</li></ul></div>
    </div>
    <button class="pill peach launch" id="launch">Launch</button>
  </div>
</div>
<div class="screen" id="end">
  <div class="panel">
    <div class="title" id="endTitle">Victory</div><div class="subtitle" id="endSub"></div>
    <div class="stats" id="endStats"></div>
    <button class="pill peach launch" id="again">Play again</button>
  </div>
</div>
<div class="screen" id="helpScreen">
  <div class="panel">
    <div class="subtitle">How to play</div>
    <div class="help">
      <div><h4>Economy</h4><ul><li>Freighters mine Alloy (asteroids) and Lumen (crystal moons) on their own</li><li>Settle Europa and Callirrhoe with a colony ship for extra income</li><li>Seize Helix Station, the Black Fang port: park warships next to it</li><li>Command limits fleet size: you start with 30; each Officer academy rank adds 15 (5 ranks, up to 105). Freighters use no Command</li><li>You start with freighters, interceptors and cruisers: research unlocks colony ships, hospitals, scouts, minelayers and carriers</li></ul></div>
      <div><h4>Combat</h4><ul><li>Shields soak damage first, then hull and crew</li><li>Low crew means slower guns; a ship with no crew drifts</li><li>Hospital ships restore crew; your starbase repairs nearby ships</li><li>Blue ion storms knock shields out</li><li>Beams use energy and torpedoes run out: rearm at Olympus Station, a captured Helix Station or a carrier (R)</li><li>Power: Weapons, Shields or Engines changes how a ship fights</li><li>Yellow alert: sensors see a big Kharr fleet moving, or enemies near your stations and planets. Red alert: your ships are fighting</li><li>Log (C) opens the captain's log: every event so far; tap an entry to jump there</li><li>Shields flash when hit; damaged ships smoke, and a critical core pulses red</li><li>A destroyed ship's warp core blasts out a shockwave that hurts every ship nearby, friend or foe</li><li>Each species has its own unique ship: UESC minelayers, the Kharr blast-cannon dreadnought</li></ul></div>
      <div><h4>Command</h4><ul><li>Groups: Shift+number assigns, number recalls (buttons 1–5 under the tabs)</li><li>Stance: Attack chases, Defend fights near its post, Hold never moves</li><li>Patrol: circle, square or figure 8 around a point; patrols engage what they meet</li><li>Minelayers lay proximity mines (M) and laser buoy turrets (K)</li></ul></div>
      <div><h4>Specials</h4><ul><li>Cruisers fire a Stasis Lance on their own (or press L)</li><li>Carriers launch fighters automatically</li><li>Temporal Snare (T) freezes everything in an area</li><li>The Kharr hit harder as they're damaged. Finish them!</li></ul></div>
      <div><h4>Sensors</h4><ul><li>Real space: what your ships, stations, colonies and buoys can see right now</li><li>Sensor grid: charted space you can't currently see. Enemy bases show as last-known outlines</li><li>Black: uncharted. Explore it!</li><li>Science vessels drop sensor buoys (B) for a live view</li></ul></div>
      <div><h4>Time</h4><ul><li>Pause any time; orders still work</li><li>Pulse mode plays 10 seconds, then pauses for orders. Click Pulse again to switch it off</li></ul></div>
    </div>
    <button class="pill peach launch" id="helpClose">Back to the bridge</button>
  </div>
</div>`;

void SPECIALS;
