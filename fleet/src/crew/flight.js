// ================================================================ Crew Mode, stage 2: flying the Resolute
// Loaded by hud.ts and dropped into crew.html (at the FLIGHT marker), so it shares everything declared there.
// This file: the ship's state, choice cards, comms, the navigation map, travel, and flight with combat. The jobs are in jobs.js.
const CREW = MODE === 'crew';
S.ship = Object.assign({ loc: 'olympus', docked: true, to: null, prog: 0, resume: null, sh: 100, hull: 100 }, S.ship);
S.rep = Object.assign({ uesc: 0, mars: 0, col: 0 }, S.rep);
S.up = Object.assign({ shield: 0, beam: 0, torp: 0, hull: 0 }, S.up);
S.helite = S.helite || 0; S.jobsDone = S.jobsDone || 0; S.job = S.job || null; S.board = S.board || [];
if (S.calls === undefined) S.calls = true;
if (S.callT === undefined) S.callT = 75;
const cleared = () => CREW && !!S.done.hale;   // Hale has cleared the Resolute to sail
const away = () => CREW && !S.ship.docked;
/** Where she is, to follow "we're": docked at a port, off a world, under way, or stopped between them. */
const whereNow = () => S.ship.docked ? 'docked at Olympus Station' : S.ship.to ? 'under way to ' + LOCS[S.ship.to].name : S.ship.loc === 'lane' ? 'in open space, between worlds' : (S.ship.berth ? 'docked at ' : 'off ') + LOCS[S.ship.loc].name;
const chance = p => Math.random() < p;
const pickOf = a => a[Math.random() * a.length | 0];
const between = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// the game plays the recorded effects and the music, so the player's own volume settings apply
function sfx(n, v = 1) { if (inGame) parent.postMessage({ fa: 'crew-sfx', n, v }, '*'); else audio(/beam|bolt|torp/.test(n) ? 'zap' : 'blip'); }
// sounds that hold for as long as you do something: fed every tick, and stopped by the timer below the moment the feeding stops,
// whether that's the job done, the ship out of range or the captain out of the chair
const HOLD = {};
function hold(n) { const h = HOLD[n] || (HOLD[n] = { on: false, t: 0 }); h.t = performance.now(); if (!h.on) { h.on = true; if (inGame) parent.postMessage({ fa: 'crew-loop', n, on: true }, '*'); } }
setInterval(() => { const now = performance.now(); for (const n in HOLD) if (HOLD[n].on && now - HOLD[n].t > 250) { HOLD[n].on = false; if (inGame) parent.postMessage({ fa: 'crew-loop', n, on: false }, '*'); } }, 100);
let tune = 'crew';
// 'crew' means calm: each place has its own background sound. The Captain's Chair music plays out flying her
const ROOMTUNE = { bridge: 'crew_bridge', eng: 'crew_eng', lance: 'crew_lance', bar: 'crew_bar', half: 'crew_bar', club: 'crew_club', prom: 'crew_mall', snn: 'crew_office', adm: 'crew_office', fc: 'crew_command', sick: 'crew_command', hydro: 'crew_command' };
const calmTune = () => MODE !== 'crew' || FL.on ? 'crew' : ROOMTUNE[S.area] || (S.area === 'qtrs' && S.flags.record ? 'crew_classical' : '') || (AREAS[S.area].ship ? 'crew_ship' : 'crew_station');
function music(k) { if (k === 'crew') k = calmTune(); if (k === tune) return; tune = k; if (inGame) parent.postMessage({ fa: 'crew-music', k }, '*'); }

// ---------------------------------------------------------------- choice cards: a line, then two to five answers
const ASK = { on: false, opts: [], sel: 0 };
function ask(who, text, opts) {
  const w = WHO[who] || {}, p = $('askport');
  ASK.on = true; ASK.opts = opts; ASK.sel = 0; keys.clear();
  $('askwho').textContent = w.name.toUpperCase(); const sp = document.createElement('span'); sp.textContent = w.title; $('askwho').append(sp);
  if (w.port) { p.className = 'port'; p.textContent = ''; p.style.backgroundImage = `url(${PORTS[w.port]})`; } else { p.className = 'port static'; p.style.backgroundImage = ''; p.textContent = w.static || 'INTERNAL'; }
  $('asktxt').textContent = text;
  const ul = $('askopts'); ul.innerHTML = '';
  opts.forEach(([label], i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<b>${i + 1}</b>`; b.append(label); b.onclick = () => choose(i); b.onmouseenter = () => askSel(i); ul.append(b); });
  $('ask').classList.add('show'); askSel(0); audio('blip');
}
function askSel(i) { ASK.sel = (i + ASK.opts.length) % ASK.opts.length; [...$('askopts').children].forEach((b, k) => b.classList.toggle('on', k === ASK.sel)); }
function choose(i) {
  const o = ASK.opts[i]; if (!ASK.on || !o) return;
  ASK.on = false; $('ask').classList.remove('show'); audio('blip'); if (!FL.on) cv.focus();
  o[1] && o[1](); renderObj(); save();
}
function askKey(k) {
  if (k >= '1' && k <= '9') choose(+k - 1);
  else if (k === 'w' || k === 'arrowup' || k === 'a' || k === 'arrowleft') askSel(ASK.sel - 1);
  else if (k === 's' || k === 'arrowdown' || k === 'd' || k === 'arrowright') askSel(ASK.sel + 1);
  else if (k === 'e' || k === 'enter') choose(ASK.sel);
  else if (k === 'escape') { const i = ASK.opts.findIndex(o => o[2] || !o[1]); if (i >= 0) choose(i); }   // the "no thanks" answer, if there is one
}

// ---------------------------------------------------------------- comms: lines that come up without stopping the action
const COM = { q: [], t: 0 };
function comm(who, ...lines) { for (const t of lines) COM.q.push({ who, t }); if (COM.t <= 0) nextComm(); }
function nextComm() {
  const l = COM.q.shift(); if (!l) { COM.t = 0; $('comm').classList.remove('show'); return; }
  const w = WHO[l.who] || {}, p = $('commport');
  if (w.port) { p.className = 'port'; p.textContent = ''; p.style.backgroundImage = `url(${PORTS[w.port]})`; } else { p.className = 'port static'; p.style.backgroundImage = ''; p.textContent = 'AUDIO'; }
  $('commwho').textContent = w.name.toUpperCase(); $('commtxt').textContent = l.t;
  $('comm').classList.add('show'); COM.t = 2 + l.t.length * 0.055; audio('blip');
}

// ---------------------------------------------------------------- the places you can go
// map: where it sits on the navigation map. planet: [kind, radius, x, y, seed]. port: the station you can dock with.
const LOCS = {
  olympus: { name: 'Olympus Station', sub: 'Earth orbit', tag: 'DOCK', col: '#5ac8ff', map: [94, 122], at: 'EARTH ORBIT', planet: ['earth', 190, 330, 640, 5], port: ['c_starbase', 940, 600, 'OLYMPUS'], ctl: 'traffic' },
  luna: { name: 'Tycho Yards', sub: 'the Moon', tag: 'DOCK', col: '#b0b0ba', map: [114, 106], at: 'LUNA', planet: ['moon', 140, 420, 420, 11], port: ['d_relay', 980, 640, 'TYCHO YARDS'], ctl: 'tycho' },
  mars: { name: 'Port Helios', sub: 'Mars orbit', tag: 'DOCK', col: '#ff8a4a', map: [149, 58], at: 'MARS ORBIT', planet: ['mars', 170, 380, 700, 23], port: ['m_starbase', 960, 560, 'THARSIS DOCK'], ctl: 'helios', rocks: 5 },
  ceres: { name: 'Ceres Waystation', sub: 'the Belt', tag: 'DOCK', col: '#c8b89a', map: [206, 114], at: 'CERES', planet: ['rock', 90, 500, 380, 31], port: ['n_post', 930, 640, 'WAYSTATION'], ctl: 'ceres', rocks: 14 },
  vesta: { name: 'Vesta Rock', sub: 'mining post, the Belt', tag: 'DOCK', col: '#c8b89a', map: [214, 92], at: 'VESTA', planet: ['rock', 110, 460, 780, 47], port: ['n_post', 900, 500, 'VESTA ROCK'], ctl: 'vesta', rocks: 20 },
  europa: { name: 'Europa', sub: 'Jupiter', tag: 'DOCK', col: '#96d2ff', map: [252, 34], at: 'EUROPA', planet: ['jupiter', 210, 300, 300, 3], moon: ['ice', 60, 760, 860, 9], port: ['c_habdome', 940, 620, 'ICE STATION'], ctl: 'europa' },
  saturn: { name: 'Kessler Deep', sub: 'Saturn\'s rings', tag: 'DOCK', col: '#e0c890', map: [292, 142], at: 'SATURN', planet: ['saturn', 150, 420, 420, 17], port: ['n_post', 980, 700, 'KESSLER DEEP'], ctl: 'kessler', rocks: 9 },
  lane: { name: 'Open space', sub: 'between worlds', at: 'DEEP SPACE', rocks: 4, col: '#9db6ff' },
};
const PLACES = Object.keys(LOCS).filter(k => k !== 'lane');
Object.assign(WHO, {
  traffic: { name: 'Olympus Traffic', title: 'Olympus Station', static: 'AUDIO ONLY' }, tycho: { name: 'Tycho Control', title: 'Luna', static: 'AUDIO ONLY', tone: 'civil' },
  helios: { name: 'Tharsis Dockmaster', title: 'Ochrai-Martian Union', static: 'AUDIO ONLY', tone: 'civil' }, ceres: { name: 'Ceres Waystation', title: 'The Belt', static: 'AUDIO ONLY', tone: 'civil' },
  vesta: { name: 'Vesta Rock', title: 'Belt colony', static: 'AUDIO ONLY', tone: 'civil' }, europa: { name: 'Europa Ice Station', title: 'Jupiter', static: 'AUDIO ONLY', tone: 'civil' },
  kessler: { name: 'Kessler Deep', title: 'Saturn\'s rings', static: 'AUDIO ONLY', tone: 'civil' },
  pass: { name: 'Passing ship', title: 'Open channel', static: 'AUDIO ONLY', tone: 'civil' }, fang: { name: 'Black Fang', title: 'Open channel', static: 'NO IMAGE', tone: 'eng' },
});

// ---------------------------------------------------------------- pictures: ship strips from the game's art, and planets drawn here
const IMG = {};
for (const k of Object.keys(PORTS)) if (!k.startsWith('portrait_') && k !== 'hero_resolute') { IMG[k] = new Image(); IMG[k].src = PORTS[k]; }
const tints = new Map();
function strip(k, tint) {   // the strip, or a tinted copy (Black Fang ships are the game's red-tinted gunboats)
  const im = IMG[k]; if (!im || !im.complete || !im.naturalWidth) return null;
  if (!tint) return im;
  const key = k + tint; if (tints.has(key)) return tints.get(key);
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); tints.set(key, c); return c;
}
const PAL = {   // ramps from dark to light, picked by surface noise
  earth: ['#123a78', '#164080', '#1a4a8a', '#2a6ab4', '#c0a870', '#3a7a3a', '#2e6a34', '#7a8a4a'],
  moon: ['#5a5a62', '#6a6a72', '#7c7c86', '#8a8a94', '#9a9aa4', '#b0b0ba'],
  mars: ['#7a3018', '#93401e', '#a84a22', '#c05a2a', '#d07038', '#dc9458'],
  rock: ['#3e3a38', '#4c4642', '#5c544e', '#6a625a', '#7c7268', '#94887a'],
  ice: ['#86a8c8', '#a8c8e0', '#c8dcec', '#dce8f4', '#eef4fa', '#ffffff'],
  jupiter: ['#a86838', '#c88850', '#e8b078', '#f0d8a8', '#d89860', '#b87840'],
  saturn: ['#a88850', '#c0a068', '#d8b880', '#e8d098', '#d0b070', '#b89860'],
};
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), s = v => v * v * (3 - 2 * v), u = s(x - xi), v = s(y - yi), w = s(z - zi), l = (a, b, t) => a + (b - a) * t;
  const f = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  return l(l(l(f(0, 0, 0), f(1, 0, 0), u), l(f(0, 1, 0), f(1, 1, 0), u), v), l(l(f(0, 0, 1), f(1, 0, 1), u), l(f(0, 1, 1), f(1, 1, 1), u), v), w);
}
const fbm = (x, y, z, n = 4) => { let a = 0, k = 0.5, q = 0; for (let i = 0; i < n; i++) { a += noise3(x, y, z) * k; q += k; k *= 0.5; x *= 2.1; y *= 2.1; z *= 2.1; } return a / q; };
const globes = new Map();
function globe(kind, R, seed) {   // a lit, dithered pixel planet, light from the upper left like the game's own
  const key = kind + R; if (globes.has(key)) return globes.get(key);
  const ring = kind === 'saturn', W = ring ? Math.ceil(R * 4.6) : R * 2 + 6, H = R * 2 + 6, c = document.createElement('canvas'); c.width = W; c.height = H;
  const id = new ImageData(W, H), d = id.data, cx = W / 2, cy = H / 2, pal = PAL[kind].map(hex), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const put = (x, y, col, k) => { const i = (y * W + x) * 4; d[i] = col[0] * k; d[i + 1] = col[1] * k; d[i + 2] = col[2] * k; d[i + 3] = 255; };
  const cloud = hex('#dcdce4');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = (x - cx) / R, ny = (y - cy) / R, r2 = nx * nx + ny * ny, by = B[(x & 3) + (y & 3) * 4] / 16;
    const rr = ring ? Math.hypot(nx, ny / 0.24) : 0, inRing = ring && rr > 1.32 && rr < 2.24 && !(rr > 1.86 && rr < 1.94);
    if (r2 < 1 && !(inRing && ny > 0)) {
      const nz = Math.sqrt(1 - r2), sx = nx * 2.1 + seed, sy = ny * 2.1 + seed * 0.7, sz = nz * 2.1;
      let v;
      if (kind === 'jupiter' || ring) v = (Math.sin(ny * (ring ? 13 : 17) + fbm(sx * 1.4, sy * 3, sz, 3) * 2.6) * 0.5 + 0.5) * 0.98;
      else v = clamp((fbm(sx, sy, sz, 5) - 0.27) / 0.46, 0, 0.999);
      let col = pal[Math.min(pal.length - 1, (v * pal.length + (by - 0.5) * 0.7) | 0)] || pal[0];
      if (kind === 'earth') { const cl = fbm(sx * 1.3 + 9, sy * 3.1, sz * 1.3, 4); if (cl > 0.56 + by * 0.05 || Math.abs(ny) > 0.9 + by * 0.05) col = cloud; }
      if (kind === 'mars' && ny > 0.86 + by * 0.06) col = cloud;
      if ((kind === 'moon' || kind === 'rock') && fbm(sx * 3.2, sy * 3.2, sz * 3.2, 2) < 0.3) col = pal[0];
      if (kind === 'ice' && Math.abs(Math.sin(fbm(sx, sy, sz, 3) * 22)) < 0.12) col = hex('#b07860');
      const L = -nx * 0.55 - ny * 0.5 + nz * 0.67, k = [0.16, 0.34, 0.56, 0.78, 1][clamp((L * 5.4 + by - 0.1) | 0, 0, 4)];
      put(x, y, col, L < 0 ? 0.12 : k);
    } else if (inRing) put(x, y, pal[(rr * 9 + by) % pal.length | 0], 0.8 * (0.7 + 0.3 * ((rr * 23 | 0) % 2)));
    else if (r2 < 1.035 && (x + y) % 2 && (kind === 'earth' || kind === 'mars') && nx + ny < 0.5) put(x, y, hex(kind === 'earth' ? '#5ab4f0' : '#c08060'), 0.6);
  }
  c.getContext('2d').putImageData(id, 0, 0); globes.set(key, c); return c;
}

// ---------------------------------------------------------------- the flight view
const FW = 384, FH = 270, AW = 1800, AH = 1200;   // the view, and the size of an area
const fcv = $('fly'), fg = fcv.getContext('2d'); fg.imageSmoothingEnabled = false;
const rcv = $('radar'), rg = rcv.getContext('2d'); rg.imageSmoothingEnabled = false;
const FL = { on: false, loc: null, ents: [], shots: [], fx: [], t: 0, engaged: false, shake: 0, flash: 0, aim: null };
const P = { x: 700, y: 600, vx: 0, vy: 0, a: 0, en: 100, torp: 0, hitT: 9, auto: null, beam: null, bump: 0, r: 15 };
const maxSh = () => 100 + S.up.shield * 25, maxHull = () => 100 + S.up.hull * 25;
const foes = () => FL.ents.filter(e => e.side === 'foe' && !e.dead);
const ftext = (s, x, y, c, ctx = fg) => { ctx.fillStyle = c; let cx = Math.round(x); y = Math.round(y); for (const ch of String(s).toUpperCase()) { const gl = GL[ch] || GL['?']; if (ch !== ' ') for (let i = 0; i < 35; i++) if (gl[i] === '1') ctx.fillRect(cx + i % 5, y + (i / 5 | 0), 1, 1); cx += 6; } };
const FSTARS = (() => { const r = rnd(4242); return [0.12, 0.3, 0.55].map((p, L) => ({ p, s: Array.from({ length: [130, 70, 26][L] }, () => [r() * 512 | 0, r() * 384 | 0, ['#3a4058', '#6a7090', '#dcdce4'][L], r() < 0.14 ? '#5ac8ff' : null]) })); })();

function addEnt(o) { const e = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, a: 0, side: 'neutral', r: 12, t: Math.random() * 10, cool: 1 + Math.random() }, o); if (e.hp) e.max = e.max || e.hp; FL.ents.push(e); return e; }
function boom(x, y, big) { FL.fx.push({ k: 'boom', x, y, t: 0 }); if (big) { for (let i = 0; i < 5; i++) FL.fx.push({ k: 'boom', x: x + between(-14, 14), y: y + between(-14, 14), t: -0.12 * i }); FL.fx.push({ k: 'ring', x, y, t: 0 }); } sfx(big ? 'boom_l' : 'boom_s', big ? 0.8 : 0.6); }

/** Fill the area for a place: planet, station, rocks and passing ships, then whatever the current job puts there. */
/** A job in the place you're already in: the ship, station, rocks and traffic stay put, and the job is set out around them. */
function jobHere(j) {
  FL.ents = FL.ents.filter(e => !e.dead && (e.kind === 'port' || e.drift || e.run || (e.kind === 'rock' && !e.job))); for (const e of FL.ents) e.goal = false;
  FL.engaged = false; FL.aim = null; P.auto = null; for (const k of Object.keys(RT)) delete RT[k];
  const had = new Set(FL.ents); JOBS[j.type].arrive(j);
  for (const e of FL.ents) if (!had.has(e) && e.kind === 'rock') { e.job = true; if (Math.hypot(e.x - P.x, e.y - P.y) < 50) e.dead = true; }   // never drop a rock on the ship
  renderObj();
}
function buildScene(loc, from) {
  const L = LOCS[loc]; FL.loc = loc; FL.ents = []; FL.shots = []; FL.fx = []; FL.engaged = false; FL.aim = null; P.auto = null; P.beam = null; for (const k of Object.keys(RT)) delete RT[k];
  if (from === 'dock' && L.port) { P.x = L.port[1] + 70; P.y = L.port[2] + 40; P.a = 0.5; P.vx = 24; P.vy = 14; }
  else { P.x = 260; P.y = between(480, 720); P.a = 0; P.vx = 120; P.vy = 0; }
  P.en = 100; P.torp = 0;
  if (S.ship.berth && L.port) { P.x = L.port[1] + LIE[0]; P.y = L.port[2] + LIE[1]; P.a = 0; P.vx = P.vy = 0; }   // still tied up from before
  if (L.port) addEnt({ kind: 'port', spr: L.port[0], x: L.port[1], y: L.port[2], label: L.port[3], r: 44, use: { label: 'DOCK', r: 78, pri: 40, run: () => dockAt(loc) } });
  for (let i = 0; i < (L.rocks || 0); i++) { const x = between(150, AW - 150), y = between(100, AH - 100); if (Math.hypot(x - P.x, y - P.y) > 120 && (!L.port || Math.hypot(x - L.port[1], y - L.port[2]) > 130)) addEnt({ kind: 'rock', big: chance(0.5), seed: i, x, y, vx: between(-4, 4), vy: between(-4, 4), r: 7 }); }
  if (loc !== 'lane') for (let i = 0; i < 3; i++) traffic(loc);
  if (S.job && S.job.loc === loc) JOBS[S.job.type].arrive(S.job);
  if (loc === 'olympus' && !L.greet) { L.greet = 1; }
  $('locs').textContent = 'UESC RESOLUTE'; $('locw').textContent = L.at; $('locr').textContent = 'AT THE CONN'; if (S.ship.berth) connLabel(); renderObj();
}
const PASSING = ['Good day to you, Resolute. Nothing to see here. Honestly.', 'Resolute, you make the lanes feel safer. Slower, but safer.', 'You\'re blocking my view, Resolute. It\'s a very nice view.', 'Morning, Resolute. Got any decent coffee over there?', 'Oh, it\'s the navy. I\'ve paid that docking fee, before you ask.', 'My kids are at the window, Resolute. Could you waggle your nacelles?', 'We\'re three days late already. Lovely talking to you.'];
function traffic(loc) {
  const mars = loc === 'mars' || (loc !== 'olympus' && chance(0.4)), dir = chance(0.5) ? 1 : -1;
  addEnt({ kind: 'ship', spr: mars ? pickOf(['m_freighter', 'm_colony']) : pickOf(['c_freighter', 'c_colony', 'c_science', 'c_hospital']), side: 'civil', name: 'TRAFFIC', x: between(200, AW - 200), y: between(120, AH - 120), a: dir > 0 ? 0 : Math.PI, vx: dir * between(14, 26), vy: between(-4, 4), drift: true, use: { label: 'HAIL', r: 46, run() { comm('pass', pickOf(PASSING)); } } });
}

/** Take the conn: the flight view opens in place of the bridge. */
function takeConn(from) {
  S.stand = { x: BR.seats[0].x, y: BR.seats[0].y - 14 };
  FL.on = true; if (tune !== 'drums') music('crew'); S.seated = 'chair'; S.x = BR.seats[0].x; S.y = BR.seats[0].y; S.face = 'n'; S.red = false; S.flags.sailed = 1;
  $('fly').hidden = false; $('ship').hidden = false; $('keys').classList.add('fly'); $('keys').innerHTML = FLYKEYS; keys.clear(); shipPanel(true);
  if (!S.ship.to && FL.loc !== S.ship.loc) buildScene(S.ship.loc, from);
  if (S.ship.to) cruiseLabel();
  else connLabel();
  renderObj(); save();
}
const WALKKEYS = $('keys').innerHTML;
const FLYKEYS = '<div><b>WASD</b>fly</div><div><b>CLICK</b>go there</div><div><b>SPACE</b>beams</div><div><b>F</b>torpedo</div><div><b>SHIFT</b>full burn</div><div><b>E</b>dock, hail</div><div><b>M</b>nav map</div><div><b>C</b>leave chair</div>';
function closeFlight() { FL.on = false; $('fly').hidden = true; $('ship').hidden = true; $('keys').classList.remove('fly'); $('keys').innerHTML = WALKKEYS; keys.clear(); cv.focus(); }
function leaveConn() {
  if (foes().length) { comm('reyes', 'With respect, sir, not while they\'re shooting at us.'); return; }
  if (FL.engaged) { comm('reyes', 'They still need us out here, sir. The coffee can wait.'); return; }
  closeFlight(); S.area = 'bridge'; S.stand = { x: BR.seats[0].x, y: BR.seats[0].y - 14 }; standUp(); S.seated = false;
  showLoc(); renderObj(); save(); toast(S.ship.to ? 'Reyes has the conn. We\'re still under way' : S.ship.berth ? 'Docked at ' + LOCS[S.ship.loc].name + '. Reyes has the conn' : 'Reyes has the conn');
}

// ---------------------------------------------------------------- docking
function repairShip() { S.ship.sh = maxSh(); S.ship.hull = maxHull(); P.en = 100; }
function dockAt(loc) {
  if (foes().length) { comm(LOCS[loc].ctl, 'Negative, Resolute, not with hostiles on your tail. Clear them first.'); return; }
  const j = S.job, own = j && JOBS[j.type].dock && JOBS[j.type].dock(j, loc); if (own) return;   // the job has business here
  if (FL.engaged) { comm('reyes', 'We\'re in the middle of something, sir.'); return; }
  if (loc === 'olympus') { dockOlympus(); return; }
  portMenu(loc);
}
function dockOlympus(lines) {
  repairShip(); S.ship.docked = true; S.ship.berth = false; S.ship.loc = 'olympus'; S.ship.to = null; S.ship.resume = null; FL.loc = null; FL.ents = [];
  closeFlight(); S.area = 'bridge'; S.stand = { x: BR.seats[0].x, y: BR.seats[0].y - 14 }; S.seated = 'chair'; S.x = BR.seats[0].x; S.y = BR.seats[0].y; S.face = 'n'; COM.q = []; nextComm(); fade = 1; showLoc(); renderObj(); save(); music('crew'); audio('door');
  toast('Docked at Olympus Station, Berth 1 · E to stand up'); talk(lines || say('okonjo', pickOf(['Docking clamps on, sir. Home again.', 'Berth 1, all clamps green. Shore power\'s connected.', 'We\'re in, sir. Didn\'t scratch a thing.'])), () => { S.hold = performance.now() + 600; });
}
const PORTLINE = {
  luna: 'Tycho Yards. Mind the cranes, Resolute, they don\'t mind you. Repairs, or a chat?', mars: 'Tharsis Dock. A UESC cruiser. How lovely for us. Papers, please, and keep your guns to yourself.',
  ceres: 'Ceres Waystation. If you want something fixed, we\'ll fix it. If you want something clean, try Olympus.', vesta: 'Vesta Rock. Good to see a friendly hull, Resolute. What can we do for you?',
  europa: 'Europa Ice Station. You\'re our first visitors since Tuesday. Please stay. We\'ve run out of things to say to each other.', saturn: 'Kessler Deep. We\'re quieter these days, and we like it. What do you need, Resolute?',
};
function portMenu(loc) {
  const L = LOCS[loc];
  const hurt = S.ship.hull < maxHull();
  ask(L.ctl, loc === 'mars' && S.rep.mars >= 4 ? 'Tharsis Dock. Resolute! You\'re all right, for Earthers. What do you need?' : loc === 'mars' && S.rep.mars <= -4 ? 'Tharsis Dock. You again. Make it quick, and touch nothing.' : PORTLINE[loc], [
    [hurt ? 'Repairs, please' : 'Top us up, please', () => { repairShip(); sfx('repair'); comm(L.ctl, 'All done, Resolute. Hull patched, shields full.'); }],
    ['Any work going?', () => { if (S.job) comm('reyes', 'We\'ve a job on already, sir. One at a time.'); else offer(makeJob({ near: loc })); }],
    ['Just passing through. We\'ll dock for a while', () => tieUp(loc)],
    ['Nothing today, thanks', () => comm(L.ctl, 'Safe flying, Resolute.'), true],
  ]);
}
// tied up at a port away from home (S.ship.berth): engines off, crew at ease, until E, a course or a job lets her go
const TIEDLINE = {
  luna: 'Clamps on, Resolute. Stay as long as you like. If the lights flicker, that\'s normal.', mars: 'You may stay, Resolute. Berth nine. It\'s the one with the draught.',
  ceres: 'You\'re tied up, Resolute. Bar\'s open. Bar\'s always open. It\'s most of what we do.', vesta: 'Got you, Resolute. Put your feet up. We\'ll shout if anything explodes.',
  europa: 'You\'re staying? They\'re staying! Somebody put the kettle on!', saturn: 'Clamps on, Resolute. Best view in the system, and nobody to spoil it.',
};
const portEnt = () => FL.ents.find(e => e.kind === 'port');
const LIE = [56, 6];   // where she lies, from the middle of the station
function tieUp(loc) {
  S.ship.berth = true; P.auto = null; keys.clear(); audio('door'); connLabel(); toast('Docked at ' + LOCS[loc].name + ' · E to undock');
  comm(LOCS[loc].ctl, TIEDLINE[loc]); renderObj(); save();
}
function undock(quiet) {
  if (!S.ship.berth) return; S.ship.berth = false; P.vx = 34; P.vy = 4; audio('door'); if (FL.on) connLabel();
  if (!quiet) comm(LOCS[S.ship.loc].ctl, pickOf(['Clamps released, Resolute. Come back soon.', 'You\'re clear, Resolute. Safe flying.', 'Off you go, Resolute. Mind the paintwork.']));
  renderObj(); save();
}
function connLabel() { $('locs').textContent = 'UESC RESOLUTE'; $('locw').textContent = LOCS[S.ship.loc].at; $('locr').textContent = S.ship.berth ? 'DOCKED · ' + LOCS[S.ship.loc].port[3] : 'AT THE CONN'; }
/** Lying at the station: ease into the berth and stay there. Trouble outside lets her go at once. */
function berthTick(dt) {
  const o = portEnt(); if (!o) { S.ship.berth = false; return; }
  if (foes().length) { undock(true); comm('okonjo', 'Raiders, sir! Clamps off, we\'re loose!'); return; }
  const k = 1 - Math.exp(-dt * 3); P.x += (o.x + LIE[0] - P.x) * k; P.y += (o.y + LIE[1] - P.y) * k; P.a += angDiff(P.a, 0) * k; P.vx = P.vy = 0; P.auto = null;
  FL.hint = Math.max(0, (FL.hint || 0) - dt); if (!FL.hint && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(x => keys.has(x))) { FL.hint = 4; toast('Docked · Press E to undock'); }
}

// ---------------------------------------------------------------- the navigation map
const NAV = { on: false, sel: 0, t: 0 };
const ncv = $('navcv'), ng = ncv.getContext('2d'); ng.imageSmoothingEnabled = false;
const NSTARS = (() => { const r = rnd(31), a = []; for (let i = 0; i < 160; i++) a.push([r() * 320 | 0, r() * 180 | 0, pickOf(['#262a38', '#4a4a52', '#2a4a8a', '#6a7090'])]); return a; })();
const NBELT = (() => { const r = rnd(8), a = []; for (let i = 0; i < 230; i++) { const an = -0.62 + r() * 1.24, R = 214 + r() * 20; a.push([-10 + Math.cos(an) * R | 0, 96 + Math.sin(an) * R | 0, r() < 0.3 ? '#8a7a5a' : '#4a4030']); } return a; })();
function openNav(sel) {
  if (!cleared()) { toast('Not cleared to sail yet'); return null; }
  if (S.ship.to) { toast('Under way to ' + LOCS[S.ship.to].name); return null; }
  NAV.on = true; keys.clear(); const goal = sel || (S.job && S.job.loc) || S.ship.loc;
  NAV.sel = Math.max(0, PLACES.indexOf(goal)); $('nav').classList.add('show'); navInfo(); audio('blip'); return null;
}
function closeNav() { NAV.on = false; $('nav').classList.remove('show'); if (!FL.on) cv.focus(); }
const legTime = (a, b) => { const A = LOCS[a].map, B = LOCS[b].map; return A && B ? 7 + Math.hypot(A[0] - B[0], A[1] - B[1]) * 0.085 : 9; };
function navInfo() {
  const here = S.ship.loc, sel = PLACES[NAV.sel], L = LOCS[sel], job = S.job && S.job.loc;
  $('navl').innerHTML = PLACES.map((k, i) => `<li data-i="${i}" class="${i === NAV.sel ? 'on' : ''}"><b>${i + 1}</b><span style="color:${LOCS[k].col}">${LOCS[k].name}</span><i>${LOCS[k].sub}</i><em class="${k === job ? 'job' : ''}">${k === job ? 'JOB' : k === here ? 'HERE' : 'DOCK'}</em></li>`).join('');
  [...$('navl').children].forEach(li => { li.onclick = () => { const i = +li.dataset.i; if (i === NAV.sel) navGo(); else { NAV.sel = i; audio('blip'); navInfo(); } }; });
  const hours = Math.max(1, Math.round((legTime(here === 'lane' ? 'olympus' : here, sel) - 6) * 2));
  $('navs').textContent = sel === here ? `We're already at ${L.name}, sir.` : sel === job ? `${L.name}, sir. That's the job: ${S.job.title}. ${hours} hours at full burn.` : `Course laid in for ${L.name}, sir. ${hours} hours at full burn.`;
  $('navgo').disabled = sel === here && !S.ship.docked; $('navgo').textContent = sel === here ? (S.ship.docked ? 'CAST OFF' : 'WE\'RE HERE') : 'SET COURSE';
}
function navGo() {
  const to = PLACES[NAV.sel];
  if (to === S.ship.loc) { if (S.ship.docked) { closeNav(); castOff(); } return; }
  closeNav(); engage(to);
}
function navKey(k) {
  if (k === 'escape' || k === 'm' || k === 'q') closeNav();
  else if (k === 'w' || k === 'arrowup') { NAV.sel = (NAV.sel + PLACES.length - 1) % PLACES.length; audio('blip'); navInfo(); }
  else if (k === 's' || k === 'arrowdown') { NAV.sel = (NAV.sel + 1) % PLACES.length; audio('blip'); navInfo(); }
  else if (k === 'e' || k === 'enter' || k === ' ') navGo();
  else if (k >= '1' && k <= String(PLACES.length)) { NAV.sel = +k - 1; audio('blip'); navInfo(); }
}
$('navgo').onclick = navGo; $('navx').onclick = closeNav;
ncv.addEventListener('click', e => {
  const r = ncv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = (e.clientY - r.top) / r.height * 180;
  let b = -1, bd = 16; PLACES.forEach((k, i) => { const [mx, my] = LOCS[k].map, d = Math.hypot(mx - x, my - y); if (d < bd) { bd = d; b = i; } });
  if (b >= 0) { NAV.sel = b; audio('blip'); navInfo(); }
});
function drawNavMap(t) {
  ng.fillStyle = '#02030a'; ng.fillRect(0, 0, 320, 180);
  const dot = (x, y, c, s = 1) => { ng.fillStyle = c; ng.fillRect(x | 0, y | 0, s, s); };
  for (const [x, y, c] of NSTARS) dot(x, y, c);
  for (const R of [46, 74, 113, 164, 270, 306]) for (let a = -1.2; a < 1.2; a += 3 / R) dot(-10 + Math.cos(a) * R, 96 + Math.sin(a) * R, '#1c2f66');
  for (const [x, y, c] of NBELT) dot(x, y, c);
  const ball = (x, y, r, c, c2) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) dot(x + i, y + j, i + j > r * 0.4 ? c2 : c); };
  ball(-10, 96, 17, '#ffcc66', '#e09030'); ball(35, 112, 3, '#d8b880', '#93784a');
  ball(94, 122, 6, '#2a6ab4', '#164080'); ball(114, 106, 2, '#b0b0ba', '#6a6a72'); ball(149, 58, 5, '#dc7038', '#93401e');
  ball(206, 114, 2, '#a89a86', '#5c544e'); ball(214, 92, 2, '#a89a86', '#5c544e'); ball(240, 22, 10, '#e0a868', '#a86838'); ball(252, 34, 2, '#eef4fa', '#86a8c8');
  ball(292, 142, 6, '#e0c890', '#a88850'); for (let i = -11; i <= 11; i++) dot(292 + i, 142 + Math.round(i * 0.25), Math.abs(i) > 7 || i % 2 ? '#c0a068' : '#e8d098');
  const names = { olympus: ['EARTH', 80, 131], luna: ['LUNA', 119, 101], mars: ['MARS', 138, 66], ceres: ['CERES', 192, 119], vesta: ['VESTA', 219, 88], europa: ['EUROPA', 257, 31], saturn: ['SATURN', 275, 153] };
  for (const [k, [n, x, y]] of Object.entries(names)) ftext(n, x, y, PLACES[NAV.sel] === k ? '#ffffff' : LOCS[k].col, ng);
  const mark = (x, y, c) => { dot(x - 1, y - 2, c, 3); dot(x - 2, y - 1, c); dot(x + 2, y - 1, c); dot(x, y + 1, c); };
  const here = LOCS[S.ship.loc].map || [150, 90], sel = LOCS[PLACES[NAV.sel]].map;
  if (S.job && LOCS[S.job.loc].map && (t * 2 | 0) % 2) { const [x, y] = LOCS[S.job.loc].map; mark(x, y - 12, '#ff5a50'); }
  if (sel !== here) {   // the plotted course, a curve that draws itself
    const mx = (here[0] + sel[0]) / 2 - (sel[1] - here[1]) * 0.22, my = (here[1] + sel[1]) / 2 + (sel[0] - here[0]) * 0.22 * (sel[1] < here[1] ? -1 : 1);
    const n = Math.max(12, Math.hypot(sel[0] - here[0], sel[1] - here[1]) | 0);
    for (let i = 0; i < n; i++) { const f = i / n; if ((i + (t * 10 | 0)) % 6 > 3) continue; const u = 1 - f; dot(u * u * here[0] + 2 * u * f * mx + f * f * sel[0], u * u * here[1] + 2 * u * f * my + f * f * sel[1], '#ffcc66'); }
  }
  mark(here[0], here[1] - 11, '#7dff7a');
  const [sx, sy] = sel, p = 9 + Math.sin(t * 5); ng.fillStyle = '#ffcc66'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const qx = Math.round(sx + a * p), qy = Math.round(sy + b * p); ng.fillRect(a < 0 ? qx : qx - 2, qy, 3, 1); ng.fillRect(qx, b < 0 ? qy : qy - 2, 1, 3); }
  ftext('NAVIGATION', 160 - textW('NAVIGATION') / 2 + 20, 5, '#e0b048', ng);
}

// ---------------------------------------------------------------- travel between places
function castOff() { S.ship.docked = false; S.ship.loc = 'olympus'; FL.loc = null; takeConn('dock'); comm('traffic', 'Resolute, clamps released. You\'re clear to manoeuvre. Bring her back in one piece.'); }
function engage(to) {
  if (FL.on && foes().length) { comm('okonjo', 'Can\'t line up the jump with those raiders on us, sir!'); return; }
  if (FL.on && FL.engaged) {
    ask('reyes', 'If we leave now, sir, we\'re walking out on the job. Are you sure?', [['Stay and finish it', null], ['Leave them', () => { failJob('We left before the job was done. Word gets round, sir.'); engage(to); }]]); return;
  }
  const was = S.ship.docked || S.ship.berth; S.ship.docked = S.ship.berth = false; S.ship.to = to; S.ship.prog = 0; S.ship.dur = legTime(S.ship.loc, to); FL.loc = null; FL.ents = []; FL.shots = []; FL.flash = 1; sfx('shock', 0.5);
  if (!FL.on) takeConn(); else cruiseLabel();
  if (was) comm('traffic', 'Clamps released, Resolute. Good hunting.');
  comm('okonjo', `Course laid in for ${LOCS[to].name}. Engaging.`); renderObj(); save();
}
function cruiseLabel() { $('locs').textContent = 'UESC RESOLUTE'; $('locw').textContent = 'UNDER WAY'; $('locr').textContent = 'To ' + LOCS[S.ship.to].name; }
function cruiseTick(dt) {   // runs whether you're in the chair or walking the ship
  const s = S.ship; if (!s.to) return;
  s.prog += dt / (s.dur || 10);
  s.hull = Math.min(maxHull(), s.hull + dt * 1.2); s.sh = maxSh();   // the Chief patches as we go
  const j = S.job;
  if (j && j.ambush && s.prog > 0.5) {   // stopped on the way
    j.ambush = false; s.resume = s.to; s.to = null; s.loc = 'lane'; FL.loc = null; j.back = j.loc; j.loc = 'lane'; FL.flash = 1; sfx('shock', 0.5);
    if (FL.on) buildScene('lane'); else { S.red = AREAS[S.area].ship; sfx('red'); comm('reyes', 'Captain to the bridge! Black Fang ships across our path!'); toast('BATTLE STATIONS · Get to the captain\'s chair'); }
    renderObj(); save(); return;
  }
  if (s.prog >= 1) {
    s.loc = s.to; s.to = null; FL.loc = null; FL.flash = 1; sfx('shock', 0.5);
    if (FL.on) buildScene(s.loc);
    else { comm('okonjo', `We've arrived, sir. ${LOCS[s.loc].name}, dead ahead.`); toast('Arrived: ' + LOCS[s.loc].name + ' · Take the captain\'s chair'); }
    renderObj(); save();
  }
}

// ---------------------------------------------------------------- the fighting
const FANGTINT = '#c05050', BANDS = ['Ceres Strays', 'Greyhulls', 'Red Teeth'];
/** A pack of Black Fang raiders comes in from one side. */
function spawnFoes(n, o = {}) {
  const a = o.a ?? Math.random() * 6.283, cx = o.x ?? P.x, cy = o.y ?? P.y, D = o.d || 330, lvl = Math.min(4, S.jobsDone / 4 | 0), out = [];
  for (let i = 0; i < n; i++) {
    const x = clamp(cx + Math.cos(a) * D + between(-50, 50), 30, AW - 30), y = clamp(cy + Math.sin(a) * D + between(-50, 50), 30, AH - 30);
    out.push(addEnt({ kind: 'ship', side: 'foe', spr: 'm_escort', tint: i % 2 ? '#a8a29a' : FANGTINT, name: 'RAIDER', hp: 34 + lvl * 5, x, y, a: a + Math.PI, r: 12, spd: between(50, 62), dmg: 7 + lvl, orbit: chance(0.5) ? 1 : -1, prey: o.prey, ...o.as }));
    FL.fx.push({ k: 'ring', x, y, t: 0 });
  }
  sfx('red', 0.8); music('drums'); return out;
}
function hurt(e, dmg, by) {
  if (e.dead || e.immortal) return; e.hp -= dmg; e.hitT = 0.12;
  if (e.onHurt) e.onHurt(e);
  if (e.hp <= 0) { e.dead = true; boom(e.x, e.y, e.max > 60 || e.side !== 'foe'); e.onDead && e.onDead(e, by); }
}
function hurtShip(dmg) {
  const s = S.ship; P.hitT = 0;
  const soak = Math.min(s.sh, dmg); if (s.sh > 0 && s.sh - soak <= 0) { sfx('shieldsdown'); comm('kim', 'Shields are down!'); }
  s.sh -= soak; const rest = dmg - soak;
  if (soak > 0) { FL.fx.push({ k: 'shield', t: 0 }); sfx('shield', 1.6); }
  if (rest > 0) { s.hull -= rest; FL.shake = 0.3; sfx('hull', 0.6); if (s.hull < 30 && s.hull + rest >= 30) comm('chief', 'Hull\'s giving way down here, Captain! Get us out or get them off us!'); }
  if (s.hull <= 0) { s.hull = 1; crippled(); }
}
function crippled() {
  boom(P.x, P.y, true); FL.ents = []; FL.shots = []; FL.engaged = false; COM.q = []; nextComm();
  if (S.job) failJob(null);
  dockOlympus(chat(['reyes', 'Easy, sir. We took a pounding and lost main power. The Blades drove them off and towed us home.'], ['chief', 'She\'ll fly again, Captain. I\'ve had words with her. I\'d like some with you, too.'], ['reyes', 'Everyone\'s alive. That\'s the bit that matters. We\'ll go again when you\'re ready.']));
}
const muzzle = (e, d = 14) => [e.x + Math.cos(e.a) * d, e.y + Math.sin(e.a) * d];
function shoot(e, tx, ty, o) { const [x, y] = muzzle(e), a = Math.atan2(ty - y, tx - x) + between(-0.07, 0.07), v = o.v || 150; FL.shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.7, ...o }); }
function aimFoe(R, arc) {   // the nearest hostile the guns can bear on
  let b = null, bd = R; for (const e of FL.ents) if (e.side === 'foe' && !e.dead) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd && Math.abs(angDiff(P.a, Math.atan2(e.y - P.y, e.x - P.x))) < arc) { bd = d; b = e; } } return b;
}
function torpedo() {
  if (P.torp > 0) return; const e = aimFoe(340, 2.6);
  if (!e) { if (foes().length) toast('No target ahead'); return; }
  P.torp = 4 - S.up.torp * 0.7; const [x, y] = muzzle(P, 18);
  FL.shots.push({ x, y, vx: Math.cos(P.a) * 120, vy: Math.sin(P.a) * 120, t: 0, life: 4, mine: true, torp: true, target: e, dmg: 30 + S.up.torp * 6 }); sfx('torp_uesc', 0.8);
}
/** One foe's flying: close in, circle its target and shoot; run when badly hurt. */
function foeTick(e, dt) {
  let tx = P.x, ty = P.y, prey = null;
  if (e.prey) { prey = FL.ents.filter(o => o.side === 'ally' && !o.dead).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (prey && Math.hypot(P.x - e.x, P.y - e.y) > 70 + (prey ? 40 : 0)) { tx = prey.x; ty = prey.y; } else prey = null; }
  const d = Math.hypot(tx - e.x, ty - e.y), to = Math.atan2(ty - e.y, tx - e.x);
  if (!e.boss && e.hp < e.max * 0.25 && !e.run) { e.run = true; if (chance(0.4)) comm('fang', pickOf(['Forget this! Not worth it!', 'She\'s navy! Nobody said navy!', 'I\'m hit, I\'m hit, I\'m going home!'])); }
  let want = d > 105 ? to : to + e.orbit * (d < 60 ? 2.1 : 1.45), v = e.spd;
  if (e.run) { want = Math.atan2(e.y - P.y, e.x - P.x); v = e.spd * 1.15; if (Math.hypot(P.x - e.x, P.y - e.y) > 360 || e.x < 20 || e.y < 20 || e.x > AW - 20 || e.y > AH - 20) { e.dead = true; e.gone = true; e.onDead && e.onDead(e, 'fled'); return; } }
  e.a += clamp(angDiff(e.a, want), -2.6 * dt, 2.6 * dt);
  e.vx += (Math.cos(e.a) * v - e.vx) * dt * 2.2; e.vy += (Math.sin(e.a) * v - e.vy) * dt * 2.2;
  if (!e.run && (e.cool -= dt) <= 0 && d < 170) { e.cool = between(1.3, 2.3); shoot(e, tx + (prey ? 0 : P.vx * d / 170), ty + (prey ? 0 : P.vy * d / 170), { dmg: e.dmg, foe: true, v: 160 }); sfx('rail_mars', 0.35); }
}
function flightTick(dt) {
  FL.t += dt; const s = S.ship; P.beam = null;
  if (s.to) { P.a += angDiff(P.a, 0) * dt * 2; return; }
  if (s.berth) berthTick(dt);
  // the helm
  const K = (...k) => !s.berth && k.some(x => keys.has(x));
  let turn = 0, thr = 0; const burn = K('shift') && P.en > 4;
  if (K('a', 'arrowleft')) turn--; if (K('d', 'arrowright')) turn++; if (K('w', 'arrowup')) thr = 1; if (K('s', 'arrowdown')) thr = -1;
  if (turn || thr) P.auto = null;
  if (burn && thr > 0) { if (!P.burnt) sfx('boost', 0.9); P.burnt = 0.35; } else P.burnt = Math.max(0, (P.burnt || 0) - dt);   // the kick as she opens up
  if (P.auto) {
    const o = P.auto.ent && !P.auto.ent.dead ? P.auto.ent : P.auto, d = Math.hypot(o.x - P.x, o.y - P.y), stop = P.auto.ent ? P.auto.ent.r + 24 : 14, da = angDiff(P.a, Math.atan2(o.y - P.y, o.x - P.x));
    if (d < stop) { P.auto = null; thr = -1; } else { turn = clamp(da * 3, -1, 1); thr = Math.abs(da) < 0.9 ? (d < 50 ? 0.45 : 1) : 0; }
  }
  P.a += turn * 2.3 * dt; const top = burn && thr > 0 ? 150 : 82;
  if (thr > 0) { P.vx += (Math.cos(P.a) * top * thr - P.vx) * dt * 1.9; P.vy += (Math.sin(P.a) * top * thr - P.vy) * dt * 1.9; }
  else { const k = Math.exp(-dt * (thr < 0 ? 2.6 : 0.55)); P.vx *= k; P.vy *= k; }
  P.x += P.vx * dt; P.y += P.vy * dt;
  if (P.x < 20 || P.x > AW - 20 || P.y < 20 || P.y > AH - 20) { P.x = clamp(P.x, 20, AW - 20); P.y = clamp(P.y, 20, AH - 20); P.auto = null; if (!FL.edge) { FL.edge = 6; toast('Edge of the area · M for the navigation map'); } }
  FL.edge = Math.max(0, (FL.edge || 0) - dt);
  // guns, energy, shields
  // one tap fires a full burst (0.4 s), so a quick press is never wasted; holding the key keeps firing
  if (K(' ')) P.burst = 0.4; else P.burst = Math.max(0, (P.burst || 0) - dt);
  const REACH = 185, e = P.burst > 0 && P.en > 2 ? aimFoe(REACH, 2.1) : null;
  if (e) { P.beam = e; P.en -= dt * 20; hurt(e, dt * (17 + S.up.beam * 4), 'us'); if ((P.bs = (P.bs || 0) - dt) <= 0) { P.bs = 0.42; sfx('beam_uesc', 0.55); } }
  else if (K(' ') && foes().length && !FL.far) {
    FL.far = 3; const near = Math.min(...foes().map(f => Math.hypot(f.x - P.x, f.y - P.y)));
    toast(P.en <= 2 ? 'Beams are recharging' : near > REACH ? 'Out of range: get closer' : 'They are behind you: turn to face them');
  }
  FL.far = Math.max(0, (FL.far || 0) - dt);
  P.en = clamp(P.en + dt * (burn && thr > 0 ? -9 : 13), 0, 100); P.torp = Math.max(0, P.torp - dt); P.hitT += dt; P.bump -= dt;
  if (P.hitT > 3.5) s.sh = Math.min(maxSh(), s.sh + dt * 7);
  // everything else out there
  for (const o of FL.ents) {
    if (o.dead) continue; o.t += dt; if (o.hitT) o.hitT = Math.max(0, o.hitT - dt);
    if (o.side === 'foe') foeTick(o, dt);
    if (o.tick) o.tick(o, dt);
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (o.drift) { if (o.x < -40) o.x = AW + 30; if (o.x > AW + 40) o.x = -30; if (o.y < 40 || o.y > AH - 40) o.vy *= -1; o.a = Math.atan2(o.vy, o.vx); }
    if (o.kind === 'rock' || o.kind === 'port') {
      const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy) || 1, R = o.r + (o.kind === 'rock' ? 10 : -4);
      if (d < R) { P.x = o.x + dx / d * R; P.y = o.y + dy / d * R; const sp = Math.hypot(P.vx, P.vy); P.vx = dx / d * 24; P.vy = dy / d * 24; if (sp > 60 && P.bump <= 0) { P.bump = 1.5; FL.shake = 0.2; if (o.kind === 'rock') hurtShip(6); else sfx('hull', 0.35); if (chance(0.4)) comm('okonjo', o.kind === 'rock' ? 'Rock! Sorry, sir. It came out of nowhere. Slowly.' : 'That was the station, sir. I\'ll send flowers.'); } }
    }
    if (o.scan && !o.scan.over) {
      const near = Math.hypot(P.x - o.x, P.y - o.y) < o.scan.r; o.scan.on = near && !(o.scan.calm && foes().length);
      if (o.scan.on) { o.scan.t += dt; if (!o.scan.relay) hold('scan'); else if ((FL.ss = (FL.ss || 0) - dt) <= 0) { FL.ss = 1.4; sfx('transfer_soft'); } if (o.scan.t >= o.scan.need) { o.scan.over = true; o.scan.done(o); } } else o.scan.t = Math.max(0, o.scan.t - dt * 0.5);
    }
  }
  for (const b of FL.shots) {
    b.t += dt; if (b.torp && b.target && !b.target.dead) { const a = Math.atan2(b.target.y - b.y, b.target.x - b.x); const v = Math.min(210, 120 + b.t * 90); b.vx += (Math.cos(a) * v - b.vx) * dt * 5; b.vy += (Math.sin(a) * v - b.vy) * dt * 5; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.foe) {
      if (Math.hypot(b.x - P.x, b.y - P.y) < P.r + 2) { b.t = 99; hurtShip(b.dmg); }
      else for (const o of FL.ents) if (o.side === 'ally' && !o.dead && Math.hypot(b.x - o.x, b.y - o.y) < o.r) { b.t = 99; hurt(o, b.dmg, 'foe'); break; }
    } else for (const o of FL.ents) if (o.side === 'foe' && !o.dead && Math.hypot(b.x - o.x, b.y - o.y) < o.r + 3) { b.t = 99; hurt(o, b.dmg, 'us'); boom(b.x, b.y); break; }
  }
  FL.shots = FL.shots.filter(b => b.t < b.life); FL.ents = FL.ents.filter(o => !o.dead || o.keep);
  for (const f of FL.fx) f.t += dt; FL.fx = FL.fx.filter(f => f.t < 0.8); FL.shake = Math.max(0, FL.shake - dt);
  if (S.job && S.job.loc === FL.loc && JOBS[S.job.type].tick) JOBS[S.job.type].tick(S.job, dt);
  if (tune === 'drums' && !foes().length) { if ((FL.calm = (FL.calm || 0) + dt) > 4) music('crew'); } else FL.calm = 0;
}
function flightUse() {   // the nearest thing E can work on
  if (S.ship.berth) { const o = portEnt(); return o ? { x: o.x, y: o.y, r: o.r, kind: 'berth', use: { label: 'UNDOCK', r: 99, run: () => undock() } } : null; }
  let b = null, bd = 1e9; for (const e of FL.ents) if (e.use && !e.dead) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < e.use.r && d - (e.use.pri || 0) < bd) { bd = d - (e.use.pri || 0); b = e; } } return b;
}

// ---------------------------------------------------------------- drawing the flight view
function pline(x0, y0, x1, y1, c, gap = 0) { fg.fillStyle = c; const n = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0); for (let i = 0; i <= n; i++) if (!gap || i % gap === 0) fg.fillRect(x0 + (x1 - x0) * i / n | 0, y0 + (y1 - y0) * i / n | 0, 1, 1); }
function pring(x, y, r, c, step = 3) { fg.fillStyle = c; const n = Math.max(8, r * 6.28 / step | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283; fg.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); } }
function drawShip(spr, x, y, a, tint, flash) {
  const im = strip(spr, tint); if (!im) return; const f = im.height, n = (im.width / f) | 0, i = ((Math.round(a / (Math.PI * 2 / n)) % n) + n) % n;
  fg.drawImage(im, i * f, 0, f, f, Math.round(x - f / 2), Math.round(y - f / 2), f, f);
  if (flash) { fg.globalAlpha = 0.6; fg.globalCompositeOperation = 'lighter'; fg.drawImage(im, i * f, 0, f, f, Math.round(x - f / 2), Math.round(y - f / 2), f, f); fg.globalCompositeOperation = 'source-over'; fg.globalAlpha = 1; }
}
function drawFlight(t) {
  const s = S.ship; fg.setTransform(1, 0, 0, 1, 0, 0); fg.fillStyle = '#000004'; fg.fillRect(0, 0, FW, FH);
  if (s.to) { drawCruise(t); }
  else {
    const L = LOCS[FL.loc] || LOCS.lane, look = 26, sh = FL.shake ? (Math.random() * 4 - 2) * FL.shake * 4 : 0;
    const camx = Math.round(clamp(P.x + Math.cos(P.a) * look - FW / 2, -30, AW - FW + 30) + sh), camy = Math.round(clamp(P.y + Math.sin(P.a) * look - FH / 2, -30, AH - FH + 30) + sh);
    FL.cam = [camx, camy];
    for (const st of FSTARS) for (const [x, y, c, c2] of st.s) { const sx = ((x - camx * st.p) % 512 + 512) % 512, sy = ((y - camy * st.p) % 384 + 384) % 384; if (sx < FW && sy < FH) { fg.fillStyle = c2 || c; fg.fillRect(sx | 0, sy | 0, 1, 1); } }
    for (const [p, k] of [[L.planet, 0.45], [L.moon, 0.6]]) if (p) { const im = globe(p[0], p[1], p[4]); fg.drawImage(im, Math.round(p[2] - im.width / 2 - camx * k), Math.round(p[3] * 0.62 - im.height / 2 - camy * k)); }
    const X = e => Math.round(e.x - camx), Y = e => Math.round(e.y - camy);
    for (const e of FL.ents) {
      if (e.dead) continue; const x = X(e), y = Y(e); if (x < -120 || y < -120 || x > FW + 120 || y > FH + 120) continue;
      if (e.zone) { pring(x, y, e.zone, e.zcol || '#ffcc66', 6); }
      if (e.scan && !e.scan.over) { pring(x, y, e.scan.r, e.scan.on ? '#5ac8ff' : 'rgba(90,200,255,.45)', e.scan.on ? 3 : 7); if (e.scan.t > 0) { fg.fillStyle = '#5ac8ff'; const n = 40 * e.scan.t / e.scan.need | 0; for (let i = 0; i < n; i++) { const a = -1.57 + i / 40 * 6.283; fg.fillRect(Math.round(x + Math.cos(a) * 20), Math.round(y + Math.sin(a) * 20), 2, 2); } } }
      if (e.kind === 'port') {
        const im = strip(e.spr + '_rot') || strip(e.spr); if (im) { const f = im.height, n = im.width / f | 0; fg.drawImage(im, ((t / 1.4 | 0) % n) * f, 0, f, f, x - (f >> 1), y - (f >> 1), f, f); }
        ftext(e.label, x - textW(e.label) / 2, y + 48, L.col);
      } else if (e.kind === 'rock') { const im = strip(e.big ? 'moonlet_a' : 'moonlet_b'); if (im) fg.drawImage(im, x - 7, y - 7, e.big ? 16 : 13, e.big ? 16 : 13); }
      else if (e.kind === 'static') { const im = strip(e.spr, e.tint); if (im) fg.drawImage(im, x - (im.width >> 1), y - (im.height >> 1)); if (e.spr === 'c_buoy' && (t * 2 + e.t | 0) % 2) { fg.fillStyle = '#8ce0ff'; fg.fillRect(x, y - 9, 1, 3); fg.fillRect(x - 1, y - 8, 3, 1); } }
      else if (e.spr) drawShip(e.spr, x, y, e.a, e.tint, e.hitT);
      if (e.tow) pline(X(P), Y(P), x, y, '#5ac8ff', 4);
      if (e.max && e.hp < e.max && !e.dead) { const w = 22; fg.fillStyle = '#000'; fg.fillRect(x - 12, y - e.r - 8, w + 2, 4); fg.fillStyle = e.side === 'foe' ? '#ff5a50' : '#7dff7a'; fg.fillRect(x - 11, y - e.r - 7, Math.max(1, w * e.hp / e.max) | 0, 2); }
      if (e.label && e.kind !== 'port') ftext(e.label, x - textW(e.label) / 2, y + e.r + 6, e.side === 'foe' ? '#ff8a7a' : '#ffcc66');
      if (e.side === 'foe' && P.beam === e) pring(x, y, e.r + 5, '#ff5a50', 4);
    }
    // the Resolute: engine glow, beams, shield flare
    const px = X(P), py = Y(P), sp = Math.hypot(P.vx, P.vy);
    if (sp > 8) for (let i = 1; i < sp / 9; i++) for (const o of [-8, 8]) { const bx = px - Math.cos(P.a) * (16 + i * 2) - Math.sin(P.a) * o, by = py - Math.sin(P.a) * (16 + i * 2) + Math.cos(P.a) * o; fg.fillStyle = `rgba(90,170,255,${0.55 - i * 0.03})`; fg.fillRect(Math.round(bx), Math.round(by), i < 4 ? 2 : 1, 1); }
    if (P.auto) { const o = P.auto.ent || P.auto; pline(px, py, X(o), Y(o), 'rgba(255,204,102,.6)', 6); }
    if (P.beam) { const ex = X(P.beam) + (Math.random() * 4 - 2), ey = Y(P.beam) + (Math.random() * 4 - 2), [mx, my] = muzzle(P, 12); for (const [o, c] of [[-1, '#2f8cff'], [2, '#2f8cff'], [0, '#ffffff'], [1, '#bfe6ff']]) pline(mx - camx, my - camy + o, ex, ey + o, c); fg.fillStyle = '#fff'; fg.fillRect(ex - 1 | 0, ey - 1 | 0, 3, 3); }
    if (s.berth) { const o = portEnt(); if (o) {   // the docking tube, with its lights
      const x0 = X(o) + 19, x1 = px - 15; for (const [dy, c] of [[-3, '#3a4a6a'], [-2, '#8a94ac'], [-1, '#6a7490'], [0, '#6a7490'], [1, '#5a647e'], [2, '#3a4a6a']]) { fg.fillStyle = c; fg.fillRect(x0, py + dy, Math.max(0, x1 - x0), 1); }
      for (let x = x0 + 2, i = 0; x < x1 - 1; x += 4, i++) { fg.fillStyle = (t * 2 + i | 0) % 3 ? '#7dff7a' : '#ffcc66'; fg.fillRect(x, py - 1, 1, 1); } } }
    drawShip('c_cruiser', px, py, P.a);
    for (const b of FL.shots) {
      const x = X(b), y = Y(b); if (b.torp) { fg.fillStyle = '#ff9e5e'; fg.fillRect(x - 1, y - 1, 3, 3); fg.fillStyle = '#ffffff'; fg.fillRect(x, y, 1, 1); for (let i = 1; i < 6; i++) { fg.fillStyle = `rgba(255,158,94,${0.6 - i * 0.1})`; fg.fillRect(x - b.vx * i * 0.012 | 0, y - b.vy * i * 0.012 | 0, 1, 1); } }
      else { const v = Math.hypot(b.vx, b.vy); pline(x, y, x - b.vx / v * 6, y - b.vy / v * 6, '#ff6a5a'); }
    }
    for (const f of FL.fx) {
      if (f.t < 0) continue;
      if (f.k === 'boom') { const im = strip('boom'); if (im) { const i = Math.min(6, f.t / 0.08 | 0); if (f.t < 0.56) fg.drawImage(im, i * 26, 0, 26, 26, X(f) - 13, Y(f) - 13, 26, 26); } }
      else if (f.k === 'ring') { if (f.t < 0.6) pring(X(f), Y(f), 4 + f.t * 60, `rgba(255,220,170,${1 - f.t / 0.6})`, 2); }
      else if (f.k === 'shield' && f.t < 0.3) pring(px, py, 22, `rgba(120,200,255,${1 - f.t / 0.3})`, 2);
    }
    pointers(X, Y);
    const u = flightUse(); if (u && !busy()) fbubble(X(u), Y(u) - Math.min(u.r, 30) - 6, u.use.label);
    if (foes().length && (t * 2 | 0) % 2) { fg.fillStyle = 'rgba(255,60,50,.55)'; fg.fillRect(0, 0, FW, 2); fg.fillRect(0, FH - 2, FW, 2); fg.fillRect(0, 0, 2, FH); fg.fillRect(FW - 2, 0, 2, FH); }
  }
  if (FL.flash > 0) { fg.fillStyle = `rgba(200,225,255,${Math.min(1, FL.flash)})`; fg.fillRect(0, 0, FW, FH); FL.flash -= 0.03; }
}
function fbubble(x, y, txt) {
  const w = textW(txt) + 15, x0 = Math.round(clamp(x - w / 2, 2, FW - w - 2)); y = clamp(y, 14, FH - 6);
  fg.fillStyle = '#ffcc66'; fg.fillRect(x0, y - 12, w, 12); fg.fillStyle = '#000'; fg.fillRect(x0 + 1, y - 11, w - 2, 10); fg.fillStyle = '#ffcc66'; fg.fillRect(x0 + 2, y - 10, 8, 8); ftext('E', x0 + 3, y - 10, '#000'); ftext(txt, x0 + 12, y - 10, '#ffcc66');
}
/** Arrows at the edge of the view for raiders, the job and the station. */
function pointers(X, Y) {
  for (const e of FL.ents) {
    const c = e.side === 'foe' ? '#ff5a50' : e.goal ? '#ffcc66' : e.kind === 'port' ? '#5ac8ff' : null; if (!c || e.dead) continue;
    const x = X(e), y = Y(e); if (x > 4 && y > 4 && x < FW - 4 && y < FH - 4) { if (e.goal && !e.scan) { const b = Math.round(Math.sin(FL.t * 5) * 2), yy = y - e.r - 14 + b; fg.fillStyle = c; for (let i = 0; i < 4; i++) fg.fillRect(x - 3 + i, yy + i, 7 - i * 2, 1); } continue; }
    const a = Math.atan2(y - FH / 2, x - FW / 2), k = Math.min((FW / 2 - 14) / Math.abs(Math.cos(a) || 1e-6), (FH / 2 - 14) / Math.abs(Math.sin(a) || 1e-6)), ex = FW / 2 + Math.cos(a) * k, ey = FH / 2 + Math.sin(a) * k;
    fg.fillStyle = c; for (let i = 0; i < 6; i++) for (let j = -i; j <= i; j++) fg.fillRect(Math.round(ex + Math.cos(a) * (5 - i) - Math.sin(a) * j * 0.7), Math.round(ey + Math.sin(a) * (5 - i) + Math.cos(a) * j * 0.7), 1, 1);
    const lb = e.side === 'foe' ? '' : (e.label || e.name || 'JOB'); if (lb) ftext(lb, clamp(ex - textW(lb) / 2, 4, FW - textW(lb) - 4), clamp(ey + (ey > FH / 2 ? -16 : 10), 4, FH - 12), c);
  }
}
const CST = Array.from({ length: 90 }, () => [Math.random() * FW, Math.random() * FH, 0.4 + Math.random() * 1.6]);
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
// The travel screen's shot plays once and fills the trip, however long: a third from above, a third side on, a third close alongside.
const SHOT = { side: 0.33, close: 0.66 }, ROLLS = 1.2, ZOOMS = 1.2, CUT = 0.3;   // seconds to roll to her side, to zoom in, and for the rush of stars either side of the cut
const FAR = 0.5, NEAR = 1.55;   // her size on screen from above and through the roll, and at the end of the zoom
const ROLL = { w: 208, h: 96, n: 14 };   // the c_cruiser_roll strip: frame 0 from above, the last from the side
function cruiseShot(p, dur) {   // p: how far through the trip, 0 to 1
  if (CALM.matches) return { close: false, frame: 0, size: 1, rush: 0, into: 0 };
  const el = p * dur, cut = SHOT.close * dur, k = clamp((el - SHOT.side * dur) / ROLLS + 0.5, 0, 1), near = Math.min(Math.abs(el - cut), Math.max(0, dur - el));
  const zoom = clamp((el - cut) / ZOOMS + 1, 0, 1);
  return { close: el >= cut, frame: Math.round(k * (ROLL.n - 1)), size: FAR + zoom * zoom * (NEAR - FAR), rush: Math.max(0, 1 - near / CUT), into: clamp((p - SHOT.close) / (1 - SHOT.close), 0, 1) };
}
function drawCruise(t) {
  const s = S.ship, { close, frame, size: z, rush, into } = cruiseShot(s.prog, s.dur || 10), quick = close ? 1.5 : 1;
  for (const [x0, y, z] of CST) { const x = FW - ((x0 + t * 420 * z * quick) % (FW + 60)), l = (10 + z * 22) * quick; fg.fillStyle = z > 1.4 ? '#dcdce4' : z > 0.9 ? '#5ac8ff' : '#263a72'; fg.fillRect(x | 0, y | 0, l | 0, 1); }
  if (close) {   // alongside her: the Keel profile at full size, sliding slowly forward through the shot
    const x = Math.round(26 + into * 12 + Math.sin(t * 0.7) * 2), y = Math.round(-19 + Math.sin(t * 1.1) * 2);
    for (const [ey, o] of [[97, 0], [107, 2], [117, 1], [127, 3]]) for (let i = 0; i < 60; i++) { const a = (0.85 - i * 0.015) * (0.8 + 0.2 * Math.sin(t * 22 + o * 2 + i * 0.3)); if (a <= 0) break; fg.fillStyle = `rgba(90,170,255,${a})`; fg.fillRect(x - i, y + ey + 3, 1, i < 24 ? 4 : 2); if (i < 14) { fg.fillStyle = `rgba(223,244,255,${a})`; fg.fillRect(x - i, y + ey + 4, 1, 2); } }
    fg.drawImage(shipCanvas(-1, t, true), x, y);
    ftext('UESC RESOLUTE', x + 28, y + 126, '#7a2414'); ftext('UESC RESOLUTE', x + 27, y + 125, '#c83a24');
    for (let i = 0; i < 5; i++) { const w = 90 + i * 14, sx = FW - ((i * 173 + t * (1500 + i * 130)) % (FW + 900)); fg.fillStyle = 'rgba(220,235,255,.55)'; fg.fillRect(sx | 0, [30, 62, 101, 148, 176][i], w, 1); }   // dust between us and the hull
  } else {
    const im = strip('c_cruiser_roll'), w = ROLL.w * z, h = ROLL.h * z, k = frame / (ROLL.n - 1);
    const x = Math.round(FW / 2 + 6 + Math.sin(t * 0.7) * 4 - w / 2), y = Math.round(98 + Math.sin(t * 1.1) * 3 - h / 2);
    for (let e = 0; e < 4; e++) {   // her four engines, which close up as she turns
      const ey = Math.round(y + (45 - k * 3 + (e - 1.5) * (12 - k * 5.5)) * z);
      const f = Math.min(1, z), thick = z < 0.8 ? 2 : 3;   // the flames shrink with her
      for (let i = 0; i < 46 * f; i++) { const a = (0.8 - i / f * 0.017) * (0.8 + 0.2 * Math.sin(t * 22 + e * 2 + i * 0.3)); fg.fillStyle = `rgba(90,170,255,${a})`; fg.fillRect(x + 4 * z - i | 0, ey, 1, i < 18 * f ? thick : 1); if (i < 9 * f) { fg.fillStyle = `rgba(223,244,255,${a})`; fg.fillRect(x + 4 * z - i | 0, ey + 1, 1, 1); } }
    }
    if (im) fg.drawImage(im, frame * ROLL.w, 0, ROLL.w, ROLL.h, x, y, Math.round(w), Math.round(h));
  }
  if (rush > 0) for (let y = 0; y < FH; y++) {   // the cut: stars rush past and cover the change
    const k = (Math.imul(y + 7, 2654435761) >>> 0) / 4294967296; if (k > rush * 1.15) continue;
    const w = FW * (0.35 + rush * 0.9), x = FW - ((k * 977 + t * 2600) % (FW + w)); fg.fillStyle = k < 0.08 ? '#dcdce4' : k < 0.22 ? '#5ac8ff' : k < 0.6 ? '#263a72' : '#0a1024'; fg.fillRect(rush > 0.8 ? 0 : x | 0, y, rush > 0.8 ? FW : w | 0, 1);
  }
  const from = LOCS[s.loc].name, to = LOCS[s.to].name, bx = 62, bw = 260, by = 214;
  fg.fillStyle = 'rgba(0,0,0,.7)'; fg.fillRect(bx - 12, by - 20, bw + 24, 48);
  ftext('UNDER WAY', FW / 2 - textW('UNDER WAY') / 2, by - 14, '#ffcc66'); fg.fillStyle = '#263a72'; fg.fillRect(bx, by, bw, 3); fg.fillStyle = '#ffcc66'; fg.fillRect(bx, by, bw * s.prog | 0, 3); fg.fillStyle = '#7dff7a'; fg.fillRect(bx + bw * s.prog - 2 | 0, by - 2, 5, 7);
  ftext(from, bx, by + 10, '#9db6ff'); ftext(to, bx + bw - textW(to), by + 10, '#ffffff');
}
function drawRadar() {
  const k = rcv.width / AW; rg.fillStyle = '#04060e'; rg.fillRect(0, 0, rcv.width, rcv.height); if (S.ship.to) return;
  const d = (x, y, c, z = 2) => { rg.fillStyle = c; rg.fillRect(Math.round(x * k - z / 2), Math.round(y * k - z / 2), z, z); };
  for (const e of FL.ents) if (!e.dead) d(e.x, e.y, e.side === 'foe' ? '#ff5a50' : e.goal ? '#ffcc66' : e.kind === 'port' ? '#5ac8ff' : e.side === 'ally' ? '#7dff7a' : e.kind === 'rock' ? '#3a3a46' : '#6a7090', e.kind === 'rock' ? 1 : e.goal || e.kind === 'port' ? 4 : 2);
  if (FL.cam) { rg.strokeStyle = 'rgba(157,182,255,.35)'; rg.strokeRect(Math.round(FL.cam[0] * k) + 0.5, Math.round(FL.cam[1] * k) + 0.5, FW * k | 0, FH * k | 0); }
  d(P.x, P.y, '#ffffff', 3);
}
let panelT = 0;
function shipPanel(now) {
  if (!now && (panelT -= 1) > 0) return; panelT = 6;
  const bar = (id, v, m) => { $(id).style.width = Math.max(0, v / m * 100) + '%'; };
  bar('bSh', S.ship.sh, maxSh()); bar('bHu', S.ship.hull, maxHull()); bar('bEn', P.en, 100); bar('bTo', 1 - P.torp / (4 - S.up.torp * 0.7), 1);
  $('bHu').parentNode.parentNode.classList.toggle('low', S.ship.hull < maxHull() * 0.35); $('helite').textContent = `${S.helite} Helite`; drawRadar();
}

// ---------------------------------------------------------------- input and the loop, called from crew.html
const busy = () => !!(talkQ || ASK.on || NAV.on || S.paused);
/** Keys for the stage 2 screens. True means the walking code should ignore the key. */
function shipKey(k, e) {
  if (ASK.on) { e.preventDefault(); askKey(k); return true; }
  if (NAV.on) { e.preventDefault(); navKey(k); return true; }
  if (!FL.on) { if (k === 'm' && started && cleared() && S.area === 'bridge' && !talkQ && !S.menu && !fade) { openNav(); return true; } return false; }
  if (talkQ) return false;
  e.preventDefault();
  if (k === 'escape') setPause(true);
  else if (k === 'm') openNav();
  else if (k === 'c') leaveConn();
  else if (k === 'f') { if (!S.ship.to) torpedo(); }
  else if (k === 'e' || k === 'enter') { if (!S.ship.to) { const u = flightUse(); if (u) u.use.run(u); } }
  else keys.add(k);
  return true;
}
function flyTo(e) {
  const r = fcv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * FW + FL.cam[0], y = (e.clientY - r.top) / r.height * FH + FL.cam[1];
  const ent = FL.ents.find(o => (o.use || o.goal) && Math.hypot(o.x - x, o.y - y) < o.r + 6); P.auto = ent ? { ent } : { x: clamp(x, 25, AW - 25), y: clamp(y, 25, AH - 25) };
}
let drag = false;
fcv.addEventListener('contextmenu', e => e.preventDefault());
fcv.addEventListener('pointerdown', e => { if (busy() || S.ship.to || !FL.cam) return; drag = true; flyTo(e); });
fcv.addEventListener('pointermove', e => { if (drag && !busy() && !S.ship.to && FL.cam) flyTo(e); });
addEventListener('pointerup', () => { drag = false; });
$('leave').addEventListener('click', () => { if (!busy()) leaveConn(); });
$('navb').addEventListener('click', () => { if (!busy()) openNav(); });
/** Each frame, after the walking code: travel, the flight, Reyes's calls, comms. */
function shipFrame(dt, t) {
  if (!CREW) return;
  if (!S.paused && COM.t > 0 && (COM.t -= dt) <= 0) nextComm();
  if (started && !busy() && !fade) { cruiseTick(dt); if (FL.on) flightTick(dt); callTick(dt); }
  if (FL.on) { drawFlight(t); shipPanel(); }
  if (NAV.on) drawNavMap(t);
}

// ---------------------------------------------------------------- the bridge, now that she can sail
// the deck windows show it too: [area, x0, x1, floor line, gap between bars, has a view of the world outside]
const PANES = [['corridor', 334, 426, 46, 31, 1], ['corridor', 186, 234, 70, 40], ['corridor', 452, 512, 70, 40], ['corridor', 186, 230, 300, 40], ['corridor', 298, 346, 300, 40], ['corridor', 525, 580, 262, 28],
  ['d3', 178, 262, 70, 42], ['d3', 430, 496, 70, 33], ['d4', 186, 240, 70, 40], ['d5', 304, 416, 46, 38, 1]];
function paneView(x0, y0, x1, y1, t, world) {   // the glass itself, corners included
  const w = x1 - x0 + 1, h = y1 - y0 + 1, to = S.ship.to;
  if (!to && !world) return;
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#02030a'; g.fillRect(x0, y0, w, h);
  if (to) STARS.forEach((s, i) => { const l = 6 + s.z * 12, x = x1 + l - ((s.x * 3 + t * 130 * s.z) % (w + l * 2)); g.fillStyle = s.z > 1.2 ? '#e1e8f5' : s.z > 0.8 ? '#5ac8ff' : '#263a72'; if (i % 2) g.fillRect(x | 0, y0 + (s.y * h / 30 | 0), l | 0, 1); });
  else {
    for (const s of STARS) { g.fillStyle = s.z > 1.2 ? '#e1e8f5' : s.z > 0.7 ? '#96d2ff' : '#585a60'; g.fillRect(x0 + (s.x * 1.7 % w | 0), y0 + (s.y * h / 30 | 0), 1, 1); }
    const L = LOCS[S.ship.loc], c = (x0 + x1) / 2; if (L.planet) { const im = globe(L.planet[0], L.planet[0] === 'saturn' ? 17 : 44, L.planet[4]); g.drawImage(im, Math.round(c + 8 - im.width / 2), L.planet[0] === 'saturn' ? Math.round(y0 + h / 2 - im.height / 2) : y0 + 3); }
    if (L.moon) { const im = globe('ice', 5, 9); g.drawImage(im, x0 + 9, y0 + 2); }
  }
  g.restore();
}
function drawPanes(t) {
  if (!CREW || !AREAS[S.area].ship) return;
  for (const [a, x0, x1, fl, mull, world] of PANES) if (a === S.area) { const y0 = fl - 20, y1 = fl - 7; paneView(x0 + 2, y0, x1 - 2, y1, t, world); if (S.ship.to || world) { g.fillStyle = '#b07e26'; for (let x = x0 + mull; x < x1 - 8; x += mull) g.fillRect(x, y0 - 1, 2, y1 - y0 + 3); } }
  if (S.area === 'qtrs') paneView(66, QT_GLASS[0], 134, QT_GLASS[1], t, 1);
}
const QT_GLASS = [23, 33];
const VIEW = { olympus: ['#1a4a8a', '#164080', '#7ab4e8'], luna: ['#8a8a94', '#7c7c86', '#dcdce4'], mars: ['#b85628', '#a04a22', '#e8a070'], ceres: ['#6a625a', '#5c544e', '#94887a'], vesta: ['#6a625a', '#4c4642', '#94887a'], europa: ['#dce8f4', '#c8dcec', '#ffffff'], saturn: ['#d8b880', '#c0a068', '#f0e0b0'] };
/** The viewscreen when we're not in dock: star streaks under way, or the world we're at. Returns false to use the docked view. */
function awayScreen(t) {
  if (!away()) return false; const [x0, y0, x1, y1] = BR.sbox, w = x1 - x0, h = y1 - y0;
  sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, BR.W, BR.H); sg.fillStyle = '#02030a'; sg.fillRect(x0, y0, w + 1, h + 1);
  const cx = (x0 + x1) / 2, cy = y0 + h * 0.45;
  if (S.ship.to) STARS.forEach((s, i) => { const a = i * 2.4, d = ((s.x * 1.3 + t * 90 * s.z) % 130), l = 2 + d * 0.12; sg.fillStyle = s.z > 1.1 ? '#e1e8f5' : '#5ac8ff'; for (let k = 0; k < l; k++) sg.fillRect(cx + Math.cos(a) * (d + k) | 0, cy + Math.sin(a) * (d + k) * 0.4 | 0, 1, 1); });
  else {
    for (const s of STARS) { sg.fillStyle = s.z > 1.2 ? '#e1e8f5' : s.z > 0.7 ? '#96d2ff' : '#585a60'; sg.fillRect(x0 + ((s.x * 1.8 + t * 0.4 * s.z) % w) | 0, y0 + s.y * h / 30 | 0, 1, 1); }
    const v = VIEW[S.ship.loc];
    if (v) { const R = 60, gx = cx + 78, gy = y1 + 42; for (let y = y0; y <= y1; y++) for (let x = Math.max(x0, gx - R | 0); x <= Math.min(x1, gx + R); x++) { const d = Math.hypot(x - gx, y - gy); if (d > R) continue; sg.fillStyle = R - d < 2 ? v[2] : (Math.sin(y * 0.5 + Math.sin(x * 0.09) * 3) + (x + y) % 2 * 0.6) > 0.6 ? v[0] : v[1]; sg.fillRect(x, y, 1, 1); } }
  }
  BR.bend(sg); return true;
}
