// ================================================================ mission mode b504: The Tap on the Wall
// Kade alone under occupied Port Helios. Four places, guards with torches on fixed rounds, and the Ochrai's wall-tapping.
// Loaded into crew.html only for this walk. Being seen never hurts anybody: a guard sends Kade back to the last safe spot.
LOOKS.calder = look('#7c7c8c', '#a8a8b4', '#b47857', '#93593f', '#6a4428', '#4a2e1a', '#8a5e38', '#c02030', '#2a2420', '#1a1614');   // the player is Kade here
LOOKS.guard = look('#2c1a10', '#4a2e1a', '#d9a07f', '#b8775c', '#263a72', '#18244e', '#3a5498', '#ffcc66');
LOOKS.guard2 = look('#e0c070', '#f4e0a0', '#f0c4a2', '#d9a07f', '#263a72', '#18244e', '#3a5498', '#ffcc66');
LOOKS.rhea = look('#a03c20', '#c85a34', '#d8583a', '#a03a24', '#8a4a20', '#5e2e12', '#a8622e', '#e0c070', '#3a2214', '#24140c');
LOOKS.castellan = look('#b0b0ba', '#dcdce4', '#d9a07f', '#b8775c', '#dcd4c8', '#a89e90', '#f4f0e8', '#a04a20', '#5a4a3a', '#3a2e24');
LOOKS.oldm = look('#7a2a18', '#a03c20', '#c85038', '#96341f', '#5a4a3a', '#3e3228', '#76624c', '#c08040', '#3a2a1e', '#241a12');
LOOKS.youngm = look('#a03c20', '#c85a34', '#e06a48', '#b04630', '#7a5a34', '#5a4024', '#96744a', '#b080f0', '#3a2a1e', '#241a12');
LOOKS.miner = look('#2c1a10', '#4a2e1a', '#b47857', '#93593f', '#6a5236', '#4a3824', '#86694a', '#c08040', '#3a2a1e', '#241a12');
LOOKS.gran = look('#8a4030', '#b06048', '#c05a44', '#8e3c2a', '#7a3a4a', '#562634', '#965468', '#e0c070', '#4a2a34', '#2e1a22');
sprCache.clear();
Object.assign(WHO, {
  kade: { name: 'Kade Renn', title: 'Marauder\'s Blade', port: 'portrait_kade' }, note: { name: 'Kade', title: 'thinking', port: 'portrait_kade' },
  oldm: { name: 'Old miner', title: 'through the grille', static: 'IN THE WALL' }, guard: { name: 'UESC guard', title: 'Port Helios garrison', static: 'UESC' },
  guard2: { name: 'Second guard', title: 'Port Helios garrison', static: 'UESC' }, youngm: { name: 'Young miner', title: 'day shift', static: 'OMU' }, gran: { name: 'The grandmother', title: 'she says nothing', static: '. . .' },
  miner: { name: 'Miner', title: 'asleep, or pretending', static: 'OMU' },
  rhea: { name: 'Commodore Rhea Vantor', title: 'Ochrai-Martian Union', port: 'portrait_vantor' }, castellan: { name: 'First Speaker Castellan', title: 'Ochrai-Martian Union', port: 'portrait_castellan' },
  rec: { name: 'The recording', title: 'Ganymede Vault, nine days ago', static: 'SOLACE' }, radio: { name: 'Guard', title: 'above, on the radio', static: 'UESC' },
});
WHO.calder = WHO.kade;

// ---------------------------------------------------------------- rooms cut out of the rock
const ROCKF = 24;
function cave(W, H, rects, seed, { metal = false } = {}) {
  const b = new PB(W, H), M = new Uint8Array(W * H), rr = rnd(seed), at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && M[y * W + x] === 1;
  for (const [x0, y0, x1, y1] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) M[y * W + x] = 1;
  if (!metal) for (const [x0, y0, x1, y1] of rects) {   // chipped edges
    for (let x = x0; x <= x1; x += 3) { const n = rr() * 3 | 0; for (let k = 1; k <= n; k++) for (let i = 0; i < 3; i++) if (y1 + k < H - 2) M[(y1 + k) * W + x + i] = 1; }
    for (let y = y0; y <= y1; y += 3) { const n = rr() * 3 | 0; for (let k = 1; k <= n; k++) for (let i = 0; i < 3 && y + i <= y1; i++) { if (x0 - k > 2) M[(y + i) * W + x0 - k] = 1; if (x1 + k < W - 3) M[(y + i) * W + x1 + k] = 1; } }
  }
  const nz = (x, y) => { const v = Math.sin(x * 12.99 + y * 78.23 + seed) * 43758.5; return v - Math.floor(v); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (M[i]) {
      b.solid[i] = 0; let c;
      if (metal) c = x % 4 === 0 || y % 4 === 0 ? '#3a2c28' : (x + y) % 2 ? '#1c1412' : '#241a17';
      else { const n = nz(x >> 1, y >> 1); c = n > 0.93 ? '#5e3628' : n < 0.08 ? '#2a1410' : (x + y) % 2 ? '#43241b' : '#3c2018'; if (nz(x >> 4, y >> 3) > 0.72 && (x + y) % 2) c = '#4c2a1f'; }
      if (!at(x, y - 2)) c = '#24110d'; b.px(x, y, c); continue;
    }
    let k = 0; for (let d = 1; d <= ROCKF; d++) if (at(x, y + d)) { k = d; break; }
    if (k) {   // the rock face: bands of old sediment, with pick marks
      const band = Math.sin((y + Math.sin(x * 0.05) * 3) * 0.55); let c = band > 0.5 ? '#7a402c' : band > -0.3 ? '#693524' : '#58291c';
      if ((x + y) % 2 && band > 0.1 && band < 0.5) c = '#7a402c'; if (nz(x, y) > 0.955) c = '#a06042'; if ((x * 7 + (y >> 2) * 13) % 37 === 0) c = '#42201a';
      if (k === ROCKF) c = '#a06042'; if (k <= 2) c = '#2c1510'; if (k === 1) c = OUT; b.px(x, y, c); continue;
    }
    let near = false; for (let d = 1; d <= 6 && !near; d++) near = at(x - d, y) || at(x + d, y) || at(x, y - d) || (y + d + ROCKF < H && at(x, y + d + ROCKF));
    b.px(x, y, near ? ((x + y) % 2 ? '#1c0c09' : '#160907') : '#070304');
  }
  return { W, H, b, at };
}
const lampOn = (b, x, y, on = true) => { b.rect(x - 3, y - 5, x + 3, y - 1, OUT); b.rect(x - 2, y - 4, x + 2, y - 2, on ? '#ffd890' : '#2a2420'); b.px(x, y - 6, '#6a5a4a'); };
const plate = (b, x, y) => { b.rect(x - 7, y - 18, x + 7, y - 6, OUT); b.rect(x - 6, y - 17, x + 6, y - 7, '#8a5a3c'); b.rect(x - 6, y - 17, x + 6, y - 17, '#c08a5e'); b.rect(x - 3, y - 13, x - 3, y - 11, '#3a1a12'); b.rect(x, y - 13, x, y - 11, '#3a1a12'); b.rect(x + 3, y - 13, x + 3, y - 11, '#3a1a12'); };
const slab = (b, x, y) => { b.rect(x - 9, y - 22, x + 9, y - 1, OUT); b.rect(x - 8, y - 21, x + 8, y - 1, '#4a2a1e'); b.rect(x - 8, y - 21, x - 7, y - 1, '#7a4a34'); b.rect(x - 1, y - 21, x, y - 1, '#2a1410'); };
const rail = (b, x0, x1, y) => { for (let x = x0; x <= x1; x++) { if (x % 8 < 3) { b.px(x, y - 1, '#2a1a14'); b.px(x, y + 5, '#2a1a14'); b.px(x, y + 2, '#2a1a14'); } b.px(x, y, '#6a6470'); b.px(x, y + 4, '#6a6470'); } };
const crate = (b, x, y, w = 18, h = 12, c = '#5a4636') => { b.rect(x, y - h, x + w, y, OUT, 40 + (x % 40)); b.rect(x + 1, y - h + 1, x + w - 1, y - 1, c, 40 + (x % 40)); b.rect(x + 1, y - h + 1, x + w - 1, y - h + 1, '#8a705a', 40 + (x % 40)); b.rect(x + 1, y - h / 2 | 0, x + w - 1, y - h / 2 | 0, '#3a2c22', 40 + (x % 40)); b.walk(x - 1, y - 7, x + w + 1, y, 1); };

const UNDER = (() => {   // the underhangs: catwalks bolted to the cliff beneath the hanging city
  const R = cave(560, 200, [[24, 88, 536, 122], [176, 122, 200, 134], [330, 122, 354, 134]], 5, { metal: true }), b = R.b;
  for (let y = 140; y < 200; y++) for (let x = 0; x < 560; x++) { const k = (y - 140) / 60, n = Math.sin(x * 0.03) * 0.12 + Math.sin(x * 0.11) * 0.05; if ((x + y) % 2 === 0 || k + n > 0.5) b.px(x, y, k + n > 0.75 ? '#5a2416' : k + n > 0.45 ? '#3a160f' : '#200c0a'); }
  for (let i = 0; i < 60; i++) b.px((i * 97) % 560, 170 + (i * 31) % 28, i % 3 ? '#e0a050' : '#ffe0a0');   // lights on the canyon floor, a long way down
  for (let x = 40; x < 540; x += 56) { b.rect(x, 135, x + 2, 146, '#2a1c18'); b.rect(x, 24, x + 3, 62, '#241613'); }
  for (let y = 0; y < 30; y++) for (let x = 0; x < 560; x++) if ((x >> 3) % 9 < 6 && y < 10 + ((x >> 4) * 7) % 18) b.px(x, y, (x % 8 === 3 && y % 6 === 2) ? '#5674b8' : '#120a0b');   // the city, upside down, with the garrison's blue lights in it
  lampOn(b, 470, 76); lampOn(b, 250, 76); lampOn(b, 90, 76, false); plate(b, 400, 88); slab(b, 60, 88);
  crate(b, 300, 98); crate(b, 220, 98); return R;
})();
const TUN = (() => {   // the first colonists' tunnels: rails, props, and lamps on a wire
  const R = cave(640, 400, [[20, 64, 300, 94], [130, 94, 158, 200], [60, 200, 460, 232], [206, 232, 230, 246], [356, 232, 380, 246], [432, 232, 460, 330], [40, 330, 616, 362], [500, 362, 524, 377], [330, 362, 354, 377]], 9), b = R.b;
  rail(b, 24, 296, 78); rail(b, 64, 456, 214); rail(b, 44, 612, 344);
  for (const [x, y] of [[80, 64], [240, 64], [90, 200], [270, 200], [420, 200], [250, 330], [420, 330], [580, 330]]) { b.rect(x - 12, y - 24, x - 10, y - 1, '#5a3a22'); b.rect(x + 10, y - 24, x + 12, y - 1, '#5a3a22'); b.rect(x - 14, y - 24, x + 14, y - 22, '#76502e'); }
  for (const [x, y] of [[60, 64], [200, 64], [300, 200], [100, 200], [440, 330], [220, 330]]) lampOn(b, x, y - 8);
  plate(b, 600, 330); plate(b, 120, 330); slab(b, 64, 330); b.text('CLAIM 7 - 2071', 176, 186, '#8a5a3c'); return R;
})();
const DORM = (() => {   // a miners' dormitory: bunks three high, one stove
  const R = cave(420, 250, [[30, 60, 390, 216]], 21), b = R.b;
  for (const y of [100, 148, 196]) for (const x of [92, 192, 292]) {
    b.rect(x, y - 20, x + 58, y, OUT, 10 + x + y & 255); b.rect(x + 1, y - 19, x + 57, y - 12, '#4a4a52', 10 + x + y & 255); b.rect(x + 1, y - 11, x + 57, y - 1, '#3a3a42', 10 + x + y & 255);
    for (let i = 0; i < 2; i++) { const c = ['#6a3a2a', '#3a4a5a', '#5a5232'][(x + y + i) % 3], q = x + 2 + i * 28; b.rect(q, y - 18, q + 26, y - 13, c, 10 + x + y & 255); b.rect(q + 1, y - 18, q + 6, y - 14, '#a89a88', 10 + x + y & 255); b.rect(q, y - 9, q + 26, y - 4, c, 10 + x + y & 255); b.rect(q + 1, y - 9, q + 6, y - 5, '#a89a88', 10 + x + y & 255); }
    b.walk(x - 1, y - 12, x + 59, y, 1);
  }
  lampOn(b, 60, 52); lampOn(b, 210, 52); plate(b, 350, 60); slab(b, 310, 60);
  b.rect(112, 40, 150, 56, OUT); b.rect(113, 41, 149, 55, '#2a3a52'); b.text('LUMEN', 116, 44, '#b080f0'); b.rect(116, 52, 146, 52, '#9db6ff'); return R;   // a UESC poster
})();
const NINE = (() => {   // Section Nine: the hall with the covered Ledger wall
  const R = cave(340, 220, [[30, 92, 310, 190], [150, 190, 180, 212]], 33), b = R.b;
  b.rect(70, 30, 270, 90, OUT); for (let y = 31; y < 90; y++) for (let x = 71; x < 270; x++) { const f = Math.sin(x * 0.21 + Math.sin(y * 0.09)) ; b.px(x, y, f > 0.55 ? '#4e5a70' : f > -0.2 ? '#414c61' : (x + y) % 2 ? '#353e50' : '#414c61'); }   // UESC sheeting over the wall
  for (let x = 74; x < 268; x += 24) b.rect(x, 31, x + 2, 33, '#a8b0c0'); b.text('AREA CLOSED', 138, 52, '#1a2030');
  for (let y = 62; y < 89; y++) for (let x = 236; x < 268; x++) if (x - 236 > (88 - y) * 1.1) b.px(x, y, y % 5 === 0 && x % 7 < 5 ? '#e0c070' : '#6a3524');   // one torn corner: the Ledger shows
  b.rect(262, 72, 262, 84, '#fff0c0'); crate(b, 252, 130, 26, 14, '#4a4458'); lampOn(b, 50, 84); lampOn(b, 290, 84);
  crate(b, 44, 122); crate(b, 46, 176, 22, 12); return R;
})();

const guard = (id, x, y, path, o = {}) => ({ id, x, y, path0: path, li: 0, dir: o.dir ?? 0, face: 'e', r: -1, lw: true, sp: 24, home2: [x, y], talk: () => null, ...o, path: undefined });
AREAS.under = { label: 'PORT HELIOS · THE UNDERHANGS · CATWALK C', ...UNDER, lamps: [[470, 88, 52], [250, 88, 52]], hides: [[176, 122, 200, 134], [330, 122, 354, 134]], safes: [[500, 106], [390, 106], [190, 128]],
  npcs: [guard('guard', 280, 106, [[280, 106], [120, 106]], { wait2: 2.2 })],
  uses: [
    { x: 400, y: 92, r: 22, label: 'TAP', get off() { return !!S.done.hello; }, run: () => tapStart({ pat: '... ...', who: 'wall', then: hello }) },
    { x: 60, y: 90, r: 18, label: 'OPEN', get off() { return !S.done.hello; }, run: () => travel('tun', 34, 80, 'e') },
    { x: 516, y: 92, r: 18, label: 'LOOK', run: () => say('note', 'The rope I came down on. The Blade is a long way up, and Nico is counting.') },
  ] };
AREAS.tun = { label: 'PORT HELIOS · THE FIRST TUNNELS · CLAIM 7', ...TUN, lamps: [[60, 64, 44], [200, 64, 44], [300, 200, 48], [100, 200, 44], [440, 330, 46], [220, 330, 46]], hides: [[206, 232, 230, 246], [356, 232, 380, 246], [330, 362, 354, 377], [500, 362, 524, 377]],
  safes: [[34, 80], [218, 238], [368, 238], [446, 300], [512, 370], [342, 370], [90, 346]],
  npcs: [
    guard('guard', 246, 74, null, { dir: 0, face: 'e', chatty: true }), guard('guard2', 264, 74, null, { dir: Math.PI, face: 'w', chatty: true, blind: true }),
    guard('guard', 90, 216, [[90, 216], [440, 216]], { wait2: 1.6 }),
    guard('guard2', 160, 346, null, { dir: 0, post: true, lure: [590, 346] }),
  ],
  uses: [
    { x: 600, y: 334, r: 22, label: 'KNOCK', get off() { return !!S.done.gate; }, run: () => tapStart({ pat: '...', who: 'me', then: () => { lureTo('tun'); toast('He heard that. Hide!'); } }) },
    { x: 120, y: 334, r: 22, label: 'TAP', get off() { return !!S.done.gate; }, run: () => tapStart({ pat: '.-.', who: 'wall', then: () => { S.done.gate = true; renderObj(); openSlab('tun', 64, 330); talk(say('oldm', 'Better. That one means "friend". Mind your head.')); } }) },
    { x: 64, y: 332, r: 18, label: 'OPEN', get off() { return !S.done.gate; }, run: () => travel('dorm', 44, 200, 'e') },
  ] };
AREAS.dorm = { label: 'PORT HELIOS · MINERS\' DORMITORY · SHIFT TWO', ...DORM, lamps: [[60, 60, 50], [210, 60, 46]], hides: [], safes: [[44, 200], [156, 210], [320, 210], [372, 76]],
  npcs: [
    guard('guard', 60, 116, [[60, 116], [370, 116], [370, 164], [60, 164]], { wait2: 0.8, sp: 27 }),
    { id: 'youngm', x: 172, y: 204, face: 's', talk: () => { S.flags.young = 1; return chat(['youngm', 'We cut the violet stone twelve hours a day. My grandmother won\'t touch it. She says it\'s somebody.'], ['kade', 'Your grandmother\'s ahead of most of Earth.']); } },
    { id: 'gran', x: 376, y: 70, face: 's', talk: () => chat(['gran', '(She looks at Kade for a long time. Then she taps the wall beside her, long, long, short, and folds her hands.)']) },
    { id: 'miner', x: 272, y: 204, face: 's', talk: () => say('miner', 'I\'m asleep. So I never saw you. Wait till his back\'s turned.') },
  ],
  uses: [
    { x: 350, y: 64, r: 22, label: 'TAP', get off() { return !!S.done.nine; }, run: () => tapStart({ pat: '--.', who: 'wall', then: () => { S.done.nine = true; renderObj(); openSlab('dorm', 310, 60); toast('The wall opens'); } }) },
    { x: 310, y: 62, r: 18, label: 'OPEN', get off() { return !S.done.nine; }, run: () => travel('nine', 165, 204, 'n') },
  ] };
AREAS.nine = { label: 'PORT HELIOS · SECTION NINE · THE COVERED WALL', ...NINE, lamps: [[50, 92, 60], [290, 92, 60], [165, 130, 80]], hides: [], safes: [[165, 204]],
  npcs: [
    { id: 'rhea', x: 166, y: 116, face: 's', r: 30, talk: () => null, after: () => meeting() }, { id: 'castellan', x: 196, y: 112, face: 's', talk: () => say('castellan', 'Talk to her, not to me. I only make the speeches.') },
    { id: 'oldm', x: 96, y: 120, face: 'e', talk: () => say('oldm', 'You still tap like a man falling downstairs.') }, { id: 'miner', x: 236, y: 150, face: 'w', talk: () => say('miner', 'Two hundred metres of rock over us, and every bit of it listening.') },
  ],
  uses: [{ x: 262, y: 100, r: 20, label: 'LOOK', run: () => say('note', 'They hung a sheet over a wall of names. Somebody has torn one corner loose, and there\'s a line cut there, deeper than the rest.') }] };
for (const k of ['under', 'tun', 'dorm', 'nine']) { const A = AREAS[k]; A.bg = A.b.canvas(i => true); A.over = A.b.overlays(); }

function openSlab(k, x, y) { const A = AREAS[k], c = A.bg.getContext('2d'); c.fillStyle = '#050203'; c.fillRect(x - 7, y - 20, 15, 20); c.fillStyle = '#ffcc66'; c.fillRect(x - 8, y - 21, 17, 1); sfx('board', 0.6); }
function hello() {
  S.done.hello = true; renderObj(); openSlab('under', 60, 88);
  talk(chat(['kade', 'Hello to you too.'], ['oldm', 'You tap like a man falling downstairs. But you tapped. Go left, where the lamp is out.']));
}

// ---------------------------------------------------------------- tapping: short and long, heard and seen
const TAP = { on: false, st: '', pat: [], got: [], i: 0, t: 0, down: 0, spec: null, msg: '' };
const LONG = 0.3;
function knock(kind, soft) {
  try {
    audio(''); const t = AC.currentTime;   // a knuckle on rock: a low thump, and a scrape for the long one
    const o = AC.createOscillator(), v = AC.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(soft ? 150 : 210, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.08);
    v.gain.setValueAtTime(soft ? 0.12 : 0.26, t); v.gain.exponentialRampToValueAtTime(0.001, t + (kind === '-' ? 0.5 : 0.13)); o.connect(v); v.connect(VBUS); o.start(t); o.stop(t + 0.55);
  } catch { /* no audio */ }
}
function tapStart(spec) { Object.assign(TAP, { on: true, spec, pat: [...spec.pat], got: [], i: 0, t: -0.35, down: 0, st: spec.who === 'me' ? 'reply' : 'listen', msg: '' }); S.cut = true; S.face = 'n'; keys.clear(); return null; }
function tapEnd(ok) { TAP.on = false; S.cut = false; S.hold = performance.now() + 350; if (ok) { sfx('ready', 0.6); TAP.spec.then(); } }
function tapPress() { if (TAP.st === 'reply' && !TAP.down) { TAP.down = performance.now(); knock('.'); } }
function tapRelease() {
  if (TAP.st !== 'reply' || !TAP.down) return;
  const len = (performance.now() - TAP.down) / 1000, k = len >= LONG ? '-' : '.', want = TAP.pat.filter(c => c !== ' '); TAP.down = 0; if (k === '-') knock('-');
  TAP.got.push(k);
  if (want[TAP.got.length - 1] !== k) { TAP.st = 'wrong'; TAP.t = 0; return; }
  if (TAP.got.length === want.length) { TAP.st = 'right'; TAP.t = 0; }
}
addEventListener('keydown', e => {
  if (!TAP.on || S.paused) return; const k = e.key.toLowerCase(); e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return;
  if (k === 'escape') { tapEnd(false); return; } if (k === 'e' || k === ' ' || k === 'enter') tapPress(); if (k === 'r' && TAP.spec.who !== 'me') { TAP.st = 'listen'; TAP.i = 0; TAP.t = 0; TAP.got = []; }
}, true);
addEventListener('keyup', e => { if (TAP.on && ['e', ' ', 'enter'].includes(e.key.toLowerCase())) tapRelease(); }, true);
cv.addEventListener('pointerdown', () => { if (TAP.on) tapPress(); }); addEventListener('pointerup', () => { if (TAP.on) tapRelease(); });
function tapTick(dt) {
  TAP.t += dt;
  if (TAP.st === 'listen') {
    if (TAP.t < 0) return; const c = TAP.pat[TAP.i];
    if (TAP.last !== TAP.i) { TAP.last = TAP.i; if (c && c !== ' ') knock(c, true); }
    if (TAP.t > (c === '-' ? 0.75 : c === ' ' ? 0.45 : 0.38)) { TAP.t = 0; TAP.i++; if (TAP.i >= TAP.pat.length) { TAP.st = 'reply'; TAP.last = -1; TAP.got = []; } }
  } else if (TAP.st === 'wrong' && TAP.t > 0.9) { TAP.got = []; TAP.t = -0.2; TAP.i = 0; TAP.last = -1; TAP.st = TAP.spec.who === 'me' ? 'reply' : 'listen'; }
  else if (TAP.st === 'right' && TAP.t > 0.5) tapEnd(true);
}
function tapDraw() {
  const w = 190, x0 = (VW - w) / 2 | 0, y0 = VH - 62; g.fillStyle = '#000'; g.fillRect(x0 - 2, y0 - 2, w + 4, 58); g.fillStyle = '#c08a5e'; g.fillRect(x0 - 1, y0 - 1, w + 2, 56); g.fillStyle = '#1a0c09'; g.fillRect(x0, y0, w, 54);
  const mine = TAP.spec.who === 'me', head = TAP.st === 'listen' ? 'LISTEN' : TAP.st === 'wrong' ? 'NOT QUITE - AGAIN' : TAP.st === 'right' ? 'THE WALL ANSWERS' : mine ? 'TAP THREE TIMES' : 'NOW TAP IT BACK';
  pix(head, VW / 2 - textW(head) / 2, y0 + 5, TAP.st === 'wrong' ? '#ff7a5a' : TAP.st === 'right' ? '#7dff7a' : '#ffcc66');
  const len = TAP.pat.reduce((a, c) => a + (c === '-' ? 22 : c === ' ' ? 8 : 13), 0); let x = VW / 2 - len / 2 | 0, n = 0;
  TAP.pat.forEach((c, i) => {
    if (c === ' ') { x += 8; return; } const lw = c === '-' ? 16 : 7, done = n < TAP.got.length, bad = TAP.st === 'wrong' && n === TAP.got.length - 1, lit = TAP.st === 'listen' && i === TAP.i && TAP.t >= 0; n++;
    g.fillStyle = OUT; g.fillRect(x - 1, y0 + 19, lw + 2, 9); g.fillStyle = bad ? '#ff5a50' : lit ? '#fff0c0' : done && TAP.st !== 'listen' ? '#7dff7a' : '#6a4a38'; g.fillRect(x, y0 + 20, lw, 7); x += lw + 6;
  });
  if (TAP.down) { const k = Math.min(1, (performance.now() - TAP.down) / 1000 / LONG); g.fillStyle = '#3a2018'; g.fillRect(x0 + 60, y0 + 31, 70, 3); g.fillStyle = k >= 1 ? '#ffcc66' : '#c08a5e'; g.fillRect(x0 + 60, y0 + 31, 70 * k, 3); }
  const h1 = 'E  TAP SHORT OR HOLD LONG', h2 = mine ? 'ESC  STOP' : 'R  HEAR IT AGAIN   ESC  STOP'; pix(h1, VW / 2 - textW(h1) / 2, y0 + 36, '#d8c0a8'); pix(h2, VW / 2 - textW(h2) / 2, y0 + 45, '#8a705a');
}

// ---------------------------------------------------------------- the guards
let torch = false, seenN = 0, expo = 0, chatT = 0;
const inHide = () => { const A = AREAS[S.area]; return !torch && (A.hides || []).some(([x0, y0, x1, y1]) => S.x >= x0 - 1 && S.x <= x1 + 1 && S.y >= y0 + 2 && S.y <= y1 + 2); };
const REACH = () => (torch ? 128 : 96) * (seenN >= 5 ? 0.8 : 1), WIDE = 0.45;
function los(A, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); for (let i = 1; i < n; i++) if (solidAt(A, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
function sees(A, n) {
  if (n.blind) return false; const dx = S.x - n.x, dy = S.y - n.y, D = Math.hypot(dx, dy);
  if (inHide()) return D < 9; if (D < 13) return los(A, n.x, n.y, S.x, S.y); if (D > REACH()) return false;
  const a = Math.atan2(dy, dx) - n.look; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < WIDE && los(A, n.x, n.y, S.x, S.y);
}
function lureTo(k) { for (const n of AREAS[k].npcs) if (n.lure) { n.goLure = 1; n.lt = 0; } }
function walkTo(n, tx, ty, dt) {
  const dx = tx - n.x, dy = ty - n.y, D = Math.hypot(dx, dy); if (D < 1.5) return true;
  n.x += dx / D * n.sp * dt; n.y += dy / D * n.sp * dt; n.st = (n.st || 0) + dt; n.wait = 0; n.want = Math.atan2(dy, dx); return false;
}
function guardTick(A, dt) {
  let spotted = null; const t = performance.now() / 1000;
  for (const n of A.npcs) if (n.path0 !== undefined) {
    if (n.want === undefined) n.want = n.dir;
    let still = true;
    if (n.goLure) { still = false; if (n.goLure === 1 && walkTo(n, n.lure[0], n.lure[1], dt * 1.25)) { still = true; n.want = -Math.PI / 2; if ((n.lt += dt) > 8) n.goLure = 2; } else if (n.goLure === 2 && walkTo(n, n.home2[0], n.home2[1], dt)) { n.goLure = 0; n.want = n.dir; still = true; } }
    else if (n.path0) { const [tx, ty] = n.path0[n.li]; if (walkTo(n, tx, ty, dt)) { n.wt = (n.wt || 0) + dt; if (n.wt > (n.wait2 || 1)) { n.wt = 0; n.li = (n.li + 1) % n.path0.length; } } else still = false; }
    n.wait = still ? 1 : 0;
    const w = n.want + (still && !n.chatty ? Math.sin(t * 0.9) * 0.5 : 0); let d = w - (n.look ?? w); d = Math.atan2(Math.sin(d), Math.cos(d)); n.look = (n.look ?? w) + Math.max(-2.6 * dt, Math.min(2.6 * dt, d));
    const c = Math.cos(n.look), s = Math.sin(n.look); n.face = Math.abs(c) > Math.abs(s) ? (c > 0 ? 'e' : 'w') : s > 0 ? 's' : 'n';
    if (sees(A, n)) spotted = n;
  }
  expo = spotted ? expo + dt : Math.max(0, expo - dt * 0.8);
  if (spotted && expo > 0.5) caught(spotted);
}
const CALLS = ['You there! Tunnel\'s closed. Back to your bunk, please.', 'Hey. It\'s past curfew. Come on, back the way you came.', 'Not this way, mate. It isn\'t safe down here. Off you go.', 'You again? Bed. Please. I\'ve got a form for this and I hate the form.'];
function caught(n) {
  seenN++; expo = 0; S.cut = true; sfx('hull', 0.5); torch = false; renderObj();
  n.want = n.look = Math.atan2(S.y - n.y, S.x - n.x);
  talk(say(n.id, CALLS[(seenN - 1) % CALLS.length]), () => {
    const [x, y] = S.safe || AREAS[S.area].safes[0]; for (const m of AREAS[S.area].npcs) if (m.path0 !== undefined) { m.x = m.home2[0]; m.y = m.home2[1]; m.li = 0; m.goLure = 0; m.wt = 0; m.want = m.dir; }
    pending = { area: S.area, x, y, face: 's', then: () => { S.cut = false; toast(seenN === 1 ? 'Seen once. Back to the last safe spot' : `Seen ${seenN} times. Back to the last safe spot`); } }; fade = 0.001;
  });
}
const TALKED = chat(['guard', 'My sister\'s colony gets Lumen heat next month. First warm winter they\'ve had.'], ['guard2', 'See? That\'s why we\'re here.'], ['guard', 'So why do none of them look at us?']);
const life0 = lifeTick;
lifeTick = function (dt) {
  if (!AREAS[S.area].safes) { life0(dt); return; }
  if (!started || S.paused) return; if (TAP.on) tapTick(dt); if (talkQ || fade) return;
  const A = AREAS[S.area];
  if (!S.cut || TAP.on) guardTick(A, dt);
  if (S.cut) return;
  for (const p of A.safes) if (Math.hypot(S.x - p[0], S.y - p[1]) < 13 && S.safe !== p) S.safe = p;
  if (S.area === 'tun' && !S.flags.sister && S.x > 122 && S.y < 100) { S.flags.sister = 1; talk(TALKED); }
  if (S.area === 'tun' && !S.flags.post && S.y > 326) { S.flags.post = 1; talk(say('note', 'One guard on the gate, and he isn\'t going anywhere. Unless somebody knocks at the far end of the tunnel, to the right.')); }
  if (S.area === 'dorm' && !S.flags.dorm) { S.flags.dorm = 1; talk(say('note', 'Bunks. Keep them between me and his torch. There\'s another tapping plate, top right.')); }
};
addEventListener('keydown', e => { if (!e.repeat && e.key.toLowerCase() === 'f' && started && !S.paused && !talkQ && !TAP.on) { torch = !torch; audio('blip'); } });

// ---------------------------------------------------------------- the dark
const DK = document.createElement('canvas'); DK.width = VW; DK.height = VH; const dk = DK.getContext('2d');
let shake = 0, glowT = 0;
const draw0 = draw;
draw = function (t) {
  draw0(t); const A = AREAS[S.area]; if (!A.safes) return;
  let cx = Math.round(S.x - VW / 2), cy = Math.round(S.y - 8 - VH / 2);
  cx = A.W <= VW ? Math.round((A.W - VW) / 2) : Math.max(0, Math.min(A.W - VW, cx)); cy = A.H <= VH ? Math.round((A.H - VH) / 2) : Math.max(0, Math.min(A.H - VH, cy));
  dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, 0, VW, VH); dk.fillStyle = S.area === 'nine' ? 'rgba(8,3,8,.42)' : S.area === 'under' ? 'rgba(6,3,10,.6)' : 'rgba(6,2,6,.66)'; dk.fillRect(0, 0, VW, VH);
  dk.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => { for (const k of [1, 0.72, 0.45]) { dk.fillStyle = `rgba(0,0,0,${a * 0.42})`; dk.beginPath(); dk.arc(Math.round(x - cx), Math.round(y - cy), r * k, 0, 7); dk.fill(); } };
  for (const [x, y, r] of A.lamps) hole(x, y - 4, r * (1 + Math.sin(t * 7 + x) * 0.015), 1);
  hole(S.x, S.y - 8, inHide() ? 18 : 32, inHide() ? 0.5 : 0.9); if (torch) hole(S.x, S.y - 8, 72, 1.1);
  for (const u of A.uses) if (!u.off) hole(u.x, u.y - 12, 16, 0.8);
  for (const n of A.npcs) if (n.path0 === undefined) hole(n.x, n.y - 8, 16, 0.6);
  // the guards' torches: rays that stop at the rock
  const cones = []; for (const n of A.npcs) if (n.path0 !== undefined && !n.blind && n.look !== undefined) {
    const R = REACH(), pts = [[n.x, n.y - 5]]; for (let i = 0; i <= 14; i++) { const a = n.look - WIDE + WIDE * 2 * i / 14; let L = 4; while (L < R && !solidAt(A, n.x + Math.cos(a) * L, n.y + Math.sin(a) * L)) L += 3; pts.push([n.x + Math.cos(a) * L, n.y - (i === 0 || i === 14 ? 0 : 0) + Math.sin(a) * L]); }
    const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(Math.round(x - cx), Math.round(y - cy)) : p.moveTo(Math.round(x - cx), Math.round(y - cy))); p.closePath(); cones.push(p); dk.fillStyle = 'rgba(0,0,0,.75)'; dk.fill(p); hole(n.x, n.y - 8, 16, 0.9);
  }
  g.drawImage(DK, 0, 0);
  g.fillStyle = expo > 0 ? 'rgba(255,120,80,.34)' : 'rgba(255,226,150,.2)'; for (const p of cones) g.fill(p);
  // where to hide: a faint edge, brighter when it is working
  for (const [x0, y0, x1, y1] of A.hides || []) { g.fillStyle = inHide() && S.x >= x0 - 1 && S.x <= x1 + 1 ? '#7dff7a' : '#4a6a8a'; for (let x = x0; x <= x1; x += 4) g.fillRect(x - cx, y1 + 3 - cy, 2, 1); }
  if (glowT > 0 && S.area === 'nine') { const k = Math.min(1, glowT / 14); g.globalCompositeOperation = 'lighter'; for (const r of [34, 22, 11]) { g.fillStyle = `rgba(170,110,255,${0.16 * k})`; g.beginPath(); g.arc(265 - cx, 120 - cy, r * (0.6 + k * 0.6), 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; g.fillStyle = '#e8d0ff'; if (k > 0.25) for (let i = 0; i < 5; i++) g.fillRect(256 + i * 4 - cx, 121 - (i % 2) - cy, 1, 1); }
  if (shake > 0) { const o = (Math.random() * 3 | 0) - 1; g.drawImage(cv, o, (Math.random() * 3 | 0) - 1); g.fillStyle = '#c08a5e'; for (let i = 0; i < 26; i++) g.fillRect((i * 37 + t * 9) % VW | 0, (i * 53 + t * 70 * (1 + i % 3)) % VH | 0, 1, 1); }
  if (expo > 0) { const x = Math.round(S.x - cx), y = Math.round(S.y - 27 - cy); g.fillStyle = OUT; g.fillRect(x - 9, y - 1, 18, 4); g.fillStyle = '#ff7a5a'; g.fillRect(x - 8, y, 16 * Math.min(1, expo / 0.5), 2); }
  if (TAP.on) { tapDraw(); return; }
  if (started && !talkQ && !fade && !S.cut && !S.menu && !busy()) { const n = near(); if (n && !(n.kind === 'use' && n.u.walk)) bubble(Math.round(n.x) - cx, Math.round(n.y + Math.sin(t * 4)) - cy, n.label); }
};
setInterval(() => { if (S.flags.playing && !S.paused) glowT += 0.1; }, 100);

// ---------------------------------------------------------------- Section Nine
function meeting() {
  if (S.done.rhea) return; S.cut = true; S.done.rhea = true; renderObj(); S.flags.playing = 0;
  talk(chat(['rhea', 'Kade Renn. Lyra said you were taller.'], ['kade', 'Lyra says a lot of things. You\'ll want to hear this, Commodore. Then you\'ll wish you hadn\'t.']), () => {
    S.flags.playing = 1; music('nyx');
    talk(chat(['rec', 'I was asleep. In ten thousand pieces, in the dark, dreaming of nothing.'], ['rec', 'Then they began to drill. I am not asleep now.'], ['rhea', 'We have been digging him out. With our own hands.'], ['kade', 'You weren\'t given a choice.'],
      ['rhea', 'My mother cut a line in this wall, in front of the overseer. She said they could not cover it up for ever.'], ['castellan', 'Can we fight them, Rhea?'], ['rhea', 'Not today. Today we make sure everybody knows.']), () => {
      const rh = AREAS.nine.npcs.find(n => n.id === 'rhea'); rh.face = 'n'; S.flags.playing = 0; music('hush');
      setTimeout(() => knock('.'), 900); setTimeout(() => knock('.', true), 2600);
      for (let i = 0; i < 90; i++) setTimeout(() => knock('.', i % 3 > 0), 4000 + 3600 * Math.pow(i / 90, 0.6) + (i % 7) * 23);
      setTimeout(() => { shake = 1; sfx('boom_l', 0.5); }, 6000); setTimeout(() => sfx('boom_l', 0.6), 7600);
      setTimeout(() => talk(say('radio', 'Command, we\'re getting some kind of... earthquake?'), () => { shake = 0; S.done.out = true; renderObj(); setTimeout(() => leave(true), 900); }), 8600);
    });
  });
}
function leave(done) { if (inGame) parent.postMessage({ fa: 'crew-exit', walk: 'b504', done, seen: seenN }, '*'); else { $('endp').textContent = done ? `Rhea has the proof. Seen: ${seenN}.` : 'Kade turned back.'; $('end').hidden = false; } }

// ---------------------------------------------------------------- setting up
music = function (k) { if (k === 'crew') k = 'cine_mars'; if (k === tune) return; tune = k; if (inGame) parent.postMessage({ fa: 'crew-music', k }, '*'); };
save = function () {}; quit = function () { leave(false); };
OBJ.length = 0;
OBJ.push({ id: 'hello', text: 'Find the tapping plate on the wall and answer it' }, { id: 'gate', text: 'Get through the first tunnels to the old gate' }, { id: 'nine', text: 'Cross the dormitory and open the way to Section Nine' }, { id: 'rhea', text: 'Bring the proof to Rhea Vantor' });
renderObj = function () {
  const cur = OBJ.find(o => !S.done[o.id]);
  $('objl').innerHTML = OBJ.map(o => `<li class="${S.done[o.id] ? 'done' : o === cur ? 'cur' : ''}">${o === cur ? '<span class="k">NOW</span>' : ''}${o.text}</li>`).join('') + `<li class="opt">Seen: ${seenN}${seenN === 0 ? '. Never seen earns 3 stars' : seenN <= 2 ? '. Two or fewer earns 2 stars' : ''}</li>`;
  $('objn').textContent = `${OBJ.filter(o => S.done[o.id]).length}/4`;
};
REY.gone = true; REY.area = 'none';
Object.assign(S, { area: 'under', x: 500, y: 106, face: 'w', seated: false, safe: AREAS.under.safes[0] });
$('keys').innerHTML = '<div><b>WASD</b>move</div><div><b>E</b>tap, talk</div><div><b>F</b>torch</div>';
$('quit').textContent = 'Leave the mission';
$('start').querySelector('h1').textContent = 'The Tap on the Wall';
$('start').querySelector('p').textContent = 'You are Kade Renn, alone under Port Helios with the proof in your coat. Stay out of the guards\' torchlight. The dashed corners are dark enough to hide in. When the wall taps to you, tap back.';
$('start').querySelector('p.s').textContent = 'WASD or arrow keys to move, E to tap and talk (hold it for a long tap), F for your torch, Esc to pause';
$('go').textContent = 'Go in'; $('tag').textContent = 'MISSION 5.04 · ECHOES REMAIN';
$('pause').querySelector('p.s').textContent = 'Leaving ends the mission. You can start it again from the campaign screen.';
window.__tap = { TAP, S, AREAS, REACH, get seen() { return seenN; }, get expo() { return expo; }, inHide, travel, talk: () => !!talkQ, meeting };
