// 5.05 Threading the Dark. Lyra flies the Larkspur by hand through the Grindstone, a stream of tumbling rock.
// The rocks are not World units: they live here, move every frame, and are drawn through Session.painter.
// Three stretches, each ending in a safe pocket: slow drifters, then rings that turn, then three crewless hunters.
import type Phaser from 'phaser';
import { audio } from '../audio/audio';
import { NEUTRAL } from '../game/data';
import type { Unit } from '../game/World';
import { playScene } from './ui';
import type { MissionDef } from './missions';
import { FANG, UESC, dist, later, type P } from './chapter5lib';

interface Rock { x: number; y: number; r: number; vx: number; vy: number; seed: number; a: number; spin: number; ring?: { cx: number; cy: number; R: number; ph: number; w: number }; still?: boolean; cool: number; img?: Phaser.GameObjects.Image }
interface Hunter { u: Unit; path: P[]; leg: number; hunt: number; hits: number; cool: number; shot: number; wreck: boolean; sway: number }
type Band = { x0: number; x1: number; y0: number; y1: number };

const START = { x: 140, y: 300 }, POCKETS: P[] = [START, { x: 3420, y: 600 }, { x: 180, y: 1200 }], CLEAR = { x: 3250, y: 1500 }, RELAY = { x: 3480, y: 1390 };
const BANDS: Band[] = [{ x0: 430, x1: 3130, y0: 30, y1: 575 }, { x0: 480, x1: 3080, y0: 632, y1: 1170 }, { x0: 460, x1: 3000, y0: 1232, y1: 1775 }];
const WALLS = [{ y: 604, x0: 60, x1: 3265 }, { y: 1204, x0: 345, x1: 3550 }];
const SHIP_R = 8, TOP = 104, BURST = 235, RECHARGE = 7;

// ---- how a rock looks: a lumpy outline with craters, lit from the upper left however it turns
const COLS = [[20, 20, 27], [36, 36, 45], [56, 56, 67], [82, 82, 94], [116, 116, 128]], FR = 16, SIZES = [10, 13, 17, 21, 26, 32, 40];
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function rockTexture(scene: Phaser.Scene, size: number, seed: number, frame: number): string {
  const key = `g5rock_${size}_${seed}_${frame}`;
  if (scene.textures.exists(key)) return key;
  const n = size * 2 + 6, tex = scene.textures.createCanvas(key, n, n)!, c = tex.getContext(), id = c.createImageData(n, n), rot = frame / FR * Math.PI * 2;
  const edge = (a: number) => size * (0.86 + 0.08 * Math.sin(a * 2 + seed * 2.1) + 0.05 * Math.sin(a * 5 + seed * 4.7) + 0.03 * Math.sin(a * 9 + seed));
  const craters = Array.from({ length: 3 + Math.floor(size / 9) }, (_, i) => { const a = hash(seed * 31 + i) * 6.283, d = Math.sqrt(hash(seed * 17 + i * 3)) * size * 0.66; return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: size * (0.1 + hash(seed + i * 7) * 0.15) }; });
  const inside = (x: number, y: number) => Math.hypot(x, y) < edge(Math.atan2(y, x) - rot);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i - n / 2 + 0.5, y = j - n / 2 + 0.5, k = (j * n + i) * 4;
    if (!inside(x, y)) { if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) { id.data[k] = 6; id.data[k + 1] = 6; id.data[k + 2] = 11; id.data[k + 3] = 255; } continue; }
    const rx = x * Math.cos(rot) + y * Math.sin(rot), ry = -x * Math.sin(rot) + y * Math.cos(rot);
    let l = 0.52 - (x * 0.62 + y * 0.78) / size * 0.5 + (hash(Math.floor(rx / 2) * 3.1 + Math.floor(ry / 2) * 7.7 + seed) - 0.5) * 0.16;
    for (const q of craters) { const dx = rx - q.x, dy = ry - q.y, d = Math.hypot(dx, dy); if (d < q.r) { const lit = x - (q.x * Math.cos(rot) - q.y * Math.sin(rot)) + (y - (q.x * Math.sin(rot) + q.y * Math.cos(rot))); l += d > q.r * 0.72 ? (lit > 0 ? 0.16 : -0.1) : -0.2; } }
    const col = COLS[Math.max(0, Math.min(4, Math.floor(l * 5 + ((i + j) % 2 ? 0.22 : -0.22))))];
    id.data[k] = col[0]; id.data[k + 1] = col[1]; id.data[k + 2] = col[2]; id.data[k + 3] = 255;
  }
  c.putImageData(id, 0, 0); tex.refresh();
  return key;
}

function makeRocks(leg: number): Rock[] {
  const b = BANDS[leg], out: Rock[] = []; let n = leg * 1000 + 5; const r = () => hash(n++);
  const add = (x: number, y: number, rad: number, vx: number, vy: number, extra: Partial<Rock> = {}) => out.push({ x, y, r: rad, vx, vy, seed: 1 + Math.floor(r() * 4), a: r() * 6.28, spin: (r() - 0.5) * 0.9, cool: 0, ...extra });
  if (leg === 0) {
    // slow drifters: a loose scatter that thickens towards the east
    for (let i = 0; i < 50; i++) { const k = (i + r() * 0.8) / 50; add(b.x0 + Math.pow(k, 0.85) * (b.x1 - b.x0), b.y0 + 30 + r() * (b.y1 - b.y0 - 60), 13 + r() * 20, (r() - 0.65) * 14, (r() < 0.5 ? -1 : 1) * (8 + r() * 16)); }
  } else if (leg === 1) {
    // five wheels of rock, each with two gaps that come round. The last two turn faster, and the other way
    const cy = (b.y0 + b.y1) / 2;
    [2880, 2390, 1900, 1410, 920].forEach((cx, i) => {
      const w = [0.2, -0.24, 0.28, -0.32, 0.34][i], R = 188;
      add(cx, cy, 38, 0, 0, { still: true });
      for (let s = 0; s < 14; s++) if (s % 7 > 2) add(cx, cy, 23 + r() * 6, 0, 0, { ring: { cx, cy, R, ph: s / 14 * Math.PI * 2, w } });
      add(cx - 18, b.y0 + 14, 26, 0, 0, { still: true }); add(cx + 22, b.y1 - 14, 26, 0, 0, { still: true });
      if (i < 4) for (let k = 0; k < 3; k++) add(cx - 245 + (r() - 0.5) * 24, b.y0 + 90 + k * 180, 12 + r() * 6, 0, (k % 2 ? -1 : 1) * (14 + i * 4));
    });
  } else {
    // the hunt: fewer rocks but bigger, so there is something to hide behind
    for (let i = 0; i < 36; i++) { const k = (i + r() * 0.7) / 36; add(b.x0 + k * (b.x1 - b.x0), b.y0 + 40 + r() * (b.y1 - b.y0 - 80), 19 + r() * 21, (r() - 0.5) * 12, (r() < 0.5 ? -1 : 1) * (6 + r() * 12)); }
  }
  // no two start inside each other
  for (let pass = 0; pass < 12; pass++) for (const p of out) for (const q of out) if (p !== q && !p.ring && !q.ring && !p.still) { const d = dist(p, q), m = p.r + q.r + 6; if (d < m && d > 0.1) { p.x += (p.x - q.x) / d * (m - d) * 0.5; p.y = Math.max(b.y0 + p.r, Math.min(b.y1 - p.r, p.y + (p.y - q.y) / d * (m - d) * 0.5)); } }
  return out;
}

export const m505: MissionDef = {
  id: '5.05', chapter: 5, title: 'Threading the Dark', map: 'c505', place: 'grindstone', ship: 'Larkspur', music: 'ambient',
  blurb: 'Every lane is watched. The only way out is the Grindstone, a stream of tumbling rock where nobody flies. Lyra Voss is going to fly it, with the proof aboard.',
  teaches: 'Flying a ship by hand',
  rules: '1 star: finish. 2 stars: no more than three knocks in all. 3 stars: come through untouched.',
  players: [
    { species: 'fang', colour: '#e8dcb0', team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC' },
  ],
  brief: {
    bg: 'alongside', loc: 'THE EDGE OF THE GRINDSTONE · ALONGSIDE THE MARAUDER\'S BLADE', left: 'lyra', right: 'kade', lines: [
      { who: 'lyra', text: 'Give it to me. Cyrene Jamoon will put it on air, if it reaches her clean. There\'s an old relay past the Grindstone that UESC forgot to switch off.' },
      { who: 'kade', text: 'Nobody flies the Grindstone.' },
      { who: 'lyra', text: 'You did.' },
      { who: 'kade', text: 'I was twenty-five and an idiot.' },
      { who: 'talon', text: 'Mum. Dr Virell didn\'t make it. She said to tell you... she didn\'t know where she was, until you found her.' },
      { who: 'lyra', text: 'Did she? That\'s odd. I remember the first thing she said to me. "I knew you\'d come."' },
      { who: 'lyra', text: '...It was a long time ago. Get clear, both of you.' },
    ],
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · LIVE', left: 'cyrene', right: 'solace', chyron: 'UNSCHEDULED BROADCAST · PLEASE STAND BY', lines: [
      { who: 'cyrene', text: 'This is Cyrene Joo Joo Jamoon, and I am not reading the script. What you are about to hear was recorded nine days ago, from inside a Lumen crystal.' },
      { who: 'solace', text: 'I was asleep. In ten thousand pieces, in the dark, dreaming of nothing. I am not asleep now.' },
      { who: 'cyrene', text: 'That is the voice of Solace. It is in the Lumen. It is in our ships, and it is waking up. There is also a report, sealed by UESC Command, and signed by...' },
    ] },
    { bg: 'offair', loc: 'SNN · ALL CHANNELS', music: 'nyx', lines: [{ who: '', text: 'The picture cuts out. She was on air for ninety seconds.' }] },
    { bg: 'flare', loc: 'ACROSS THE SYSTEM', music: 'nyx', lines: [{ who: '', text: 'For one second, every Lumen light there is burns brighter.' }] },
    { bg: 'ssn', loc: 'UESC COMMAND · OLYMPUS · LIVE ON EVERY CHANNEL', left: 'hale', chyron: 'ADMIRAL HALE: "ONLY ONE FLEET CAN STAND AGAINST WHAT IS COMING"', lines: [
      { who: 'hale', text: 'It is true. Solace is returning. I have carried that knowledge alone, because I would not see you afraid.' },
      { who: 'hale', text: 'This is why I asked for emergency powers. This is why we build. Only one fleet can stand against what is coming, and it needs every crystal we can cut.' },
      { who: 'hale', text: 'The Black Fang stole a piece of it and woke it. Remember that, when they call themselves heroes.' },
    ] },
    { bg: 'council', loc: 'KHAR\'TUUN · THE THANE\'S WAR HALL', left: 'korrath', right: 'vessa', music: 'cine_kharr', lines: [
      { who: 'vessa', text: 'The Martian smuggler brought it, my Thane. He was very polite. He was also shaking.' },
      { who: 'korrath', text: 'They put a demon to sleep in the bones of our fathers. And then they sold the bones.' },
      { who: 'vessa', text: 'Some of the humans tried to warn the others.' },
      { who: 'korrath', text: 'Then some of them may yet be worth talking to.' },
    ] },
    { bg: 'ramp', loc: 'A SOLANCY SHIP · POSITION UNKNOWN', left: 'virell', right: 'cantor', music: 'nyx', lines: [
      { who: 'cantor', text: 'They carried it all the way for us, Mother.' },
      { who: 'virell', text: 'They were so careful with him.' },
      { who: 'virell', text: 'Ten years of being pitied. It is a wonderful place to hide.' },
      { who: 'cantor', text: 'And now?' },
      { who: 'virell', text: 'Now he has heard his own voice in every crystal there is. Hush. Listen.' },
    ] },
    { bg: 'wake', loc: 'DEEP SPACE', music: 'nyx', lines: [
      { who: '', text: 'A dead ship, drifting. One light comes on. Then a hundred.' },
      { who: 'crowd', text: 'We remember.' },
      { who: '', text: 'End of Chapter 5.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.552; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = 'Larkspur';
    const u = d.spawn('l_larkspur', 0, START.x, START.y, 0, 'Larkspur'); u.stance = 'holdfire'; u.immortal = true; d.flags.lark = u.id;
    const relay = d.spawn('d_relay', NEUTRAL, RELAY.x, RELAY.y, 0, 'UE-Space Relay 31'); relay.immortal = true;
    w.explore(1800, 900, 2600);
    d.s.requestCamera = START;
  },
  async script(d) {
    const w = d.w, s = d.s, ship = w.get(d.flags.lark as number)!;
    const allow = { cadet: 3, captain: 2, admiral: 0 }[w.difficulty as string] ?? 2;
    let leg = 0, rocks: Rock[] = [0, 1, 2].flatMap(i => makeRocks(i)), hunters: Hunter[] = [];
    let vx = 0, vy = 0, head = 0, knocks = 0, here = 0, safe = 0, burst = 0, charge = 1, flash = 0, seen = 0, sending = false, free = false;
    const keys = new Set<string>(), eye = { x: ship.x, y: ship.y, r: 640, side: w.me }; w.peeks.push(eye);
    const auto = window as unknown as { __faFly?: object };

    // ---- the controls
    const KEY: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
    const live = () => !d.over && !s.locked && !w.paused && !document.querySelector('#story.show');
    const fire = () => { if (charge < 1 || !live()) return; charge = 0; burst = 0.9; audio.play('boost'); };
    const down = (e: KeyboardEvent) => { if (d.over) { off(); return; } if (e.code === 'Space') { if (live()) { e.preventDefault(); if (!e.repeat) fire(); } return; } const k = KEY[e.code]; if (k) { keys.add(k); e.preventDefault(); } };
    const up = (e: KeyboardEvent) => { const k = KEY[e.code]; if (k) keys.delete(k); };
    const blur = () => keys.clear();
    const off = () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);

    // ---- the panel
    const el = d.ui.panel(`<h4>Larkspur</h4><div>Knocks this stretch <b class="k" style="float:right;font-weight:normal"></b></div><div>Knocks in all <b class="n" style="float:right;font-weight:normal"></b></div>
      <div style="margin-top:6px">Engine burst <b class="bt" style="float:right;font-weight:normal"></b><div class="meter" style="--c:#7fd8ff"><i class="bm"></i></div></div><div class="sr" hidden>Searchlight <b class="st" style="float:right;font-weight:normal"></b><div class="meter" style="--c:#ff6a4a"><i class="sm"></i></div></div>`)!;
    const q = (c: string) => el.querySelector('.' + c) as HTMLElement;
    const show = () => {
      q('k').textContent = `${here} of ${allow} allowed`; q('n').textContent = String(knocks);
      q('bt').textContent = charge >= 1 ? 'SPACE' : 'charging'; q('bm').style.width = charge * 100 + '%';
      q('sr').hidden = !hunters.length; q('st').textContent = seen > 0.05 ? 'SEEN' : 'hidden'; q('sm').style.width = Math.min(1, seen) * 100 + '%';
    };
    const place = (p: P, a: number) => { ship.x = p.x; ship.y = p.y; head = a; vx = vy = 0; safe = 2.2; seen = 0; };
    const backTo = () => {
      here = 0; burst = 0; charge = 1;
      for (const r of rocks) r.img?.destroy();
      rocks = [0, 1, 2].flatMap(i => makeRocks(i)); if (leg === 2) placeHunters();
      place(POCKETS[leg], leg === 1 ? Math.PI : 0);
      w.fx.floaters.push({ x: ship.x, y: ship.y - 24, t: w.time, text: 'BACK TO THE POCKET', color: '#ffcc66' });
      d.radio('lyra', ['Again. Slower.', 'She\'s still flying. So am I. Again.', 'All right. Not that way.'][knocks % 3]);
    };
    const knock = (nx: number, ny: number) => {
      if (safe > 0 || free) return;
      knocks++; here++; flash = 1; safe = 1.6;
      const v = Math.max(55, Math.hypot(vx, vy) * 0.6); vx = nx * v; vy = ny * v; burst = 0;
      w.fx.booms.push({ x: ship.x - nx * 8, y: ship.y - ny * 8, size: 9, t: w.time }); audio.play('boom_s', 0.9);
      ship.lastHit = w.time;
      d.failObj('clean'); d.count('few', `${Math.min(knocks, 4)}/3`); if (knocks > 3) d.failObj('few');
      if (here > allow) { audio.play('shieldsdown'); backTo(); }
    };

    // ---- the hunters: they walk a beat with a searchlight, and forget about rocks when they see something
    const placeHunters = () => {
      for (const h of hunters) if (!h.u.dead) { h.u.immortal = false; h.u.dead = true; }
      w.units = w.units.filter(u => !(u.dead && u.name === 'Unknown contact'));
      hunters = ([[[900, 1320], [1300, 1660]], [[1950, 1680], [1550, 1330]], [[2450, 1320], [2850, 1680]]] as [number, number][][]).map((p, i) => {
        const u = d.spawn('c_dark', 1, p[0][0], p[0][1], Math.PI / 2); u.stance = 'holdfire'; u.immortal = true; u.autoSpecial = false;
        return { u, path: p.map(([x, y]) => ({ x, y })), leg: 1, hunt: 0, hits: 0, cool: 0, shot: 0, wreck: false, sway: i * 2 };
      });
    };
    const LIGHT = 300, HALF = 0.27;
    const aim = (h: Hunter) => h.u.angle + (h.hunt > 0 ? 0 : Math.sin(w.time * 0.7 + h.sway) * 0.55);
    const covered = (a: P, b: P) => { const L = dist(a, b), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; return rocks.some(r => { const t = (r.x - a.x) * ux + (r.y - a.y) * uy; return t > 18 && t < L - 4 && Math.abs((r.x - a.x) * uy - (r.y - a.y) * ux) < r.r * 0.85; }); };
    const lit = (h: Hunter) => { const D = dist(h.u, ship); if (D > LIGHT) return false; let da = Math.atan2(ship.y - h.u.y, ship.x - h.u.x) - aim(h); da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) < HALF && !covered(h.u, ship); };
    let firstWreck = false;
    const wreck = (h: Hunter) => {
      h.wreck = true; h.hunt = 0; h.u.immortal = false; h.u.hull = 0; h.u.dead = true;
      for (let i = 0; i < 6; i++) w.fx.booms.push({ x: h.u.x + (hash(i) - 0.5) * 26, y: h.u.y + (hash(i + 9) - 0.5) * 26, size: 10 + i * 3, t: w.time + i * 0.12 });
      audio.play('boom_m'); if (!firstWreck) { firstWreck = true; d.radio('lyra', 'That\'s the trouble with having no pilot.'); }
    };

    // ---- everything moves
    d.every(dt0 => { const n = Math.min(12, Math.max(1, Math.ceil(dt0 / 0.034))); for (let i = 0; i < n && !sending; i++) step(dt0 / n); if (!sending) show(); });
    const step = (dt: number) => {
      safe = Math.max(0, safe - dt); flash = Math.max(0, flash - dt * 1.6); burst = Math.max(0, burst - dt); charge = Math.min(1, charge + dt / RECHARGE);
      // the ship: turn, thrust, and slide a little
      const turn = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0); head += turn * 3 * dt;
      const fx = Math.cos(head), fy = Math.sin(head); let along = vx * fx + vy * fy, side = -vx * fy + vy * fx;
      side *= Math.exp(-2.6 * dt);
      if (burst > 0) along += (BURST - along) * Math.min(1, dt * 7);
      else if (keys.has('up')) along += (TOP - along) * Math.min(1, dt * 1.7);
      else if (keys.has('down')) along += (-34 - along) * Math.min(1, dt * 2.4);
      else along *= Math.exp(-0.75 * dt);
      vx = fx * along - fy * side; vy = fy * along + fx * side;
      ship.x += vx * dt; ship.y += vy * dt;
      if (ship.x < 30 || ship.x > 3570) { ship.x = Math.max(30, Math.min(3570, ship.x)); vx = 0; } if (ship.y < 24 || ship.y > 1776) { ship.y = Math.max(24, Math.min(1776, ship.y)); vy = 0; }
      ship.angle = head; ship.anchorX = ship.x; ship.anchorY = ship.y; ship.order = { t: 'idle' }; ship.moving = keys.has('up') || burst > 0; ship.hull = ship.def.hull;
      eye.x = ship.x; eye.y = ship.y;
      for (const wl of WALLS) if (ship.x > wl.x0 - 10 && ship.x < wl.x1 + 10 && Math.abs(ship.y - wl.y) < 25) { const up = ship.y < wl.y ? -1 : 1; ship.y = wl.y + up * 25; if (vy * up < 0) vy = 0; knock(0, up); }
      // the rocks
      const add: Rock[] = [], gone = new Set<Rock>();
      for (const r of rocks) {
        r.a += r.spin * dt; r.cool = Math.max(0, r.cool - dt);
        if (r.ring) { r.ring.ph += r.ring.w * dt; r.x = r.ring.cx + Math.cos(r.ring.ph) * r.ring.R; r.y = r.ring.cy + Math.sin(r.ring.ph) * r.ring.R; continue; }
        if (r.still) continue;
        r.x += r.vx * dt; r.y += r.vy * dt;
        const b = BANDS[r.y < 604 ? 0 : r.y < 1204 ? 1 : 2];
        if (r.y < b.y0 + r.r) { r.y = b.y0 + r.r; r.vy = Math.abs(r.vy); } if (r.y > b.y1 - r.r) { r.y = b.y1 - r.r; r.vy = -Math.abs(r.vy); }
        if (r.x < b.x0) { r.x = b.x0; r.vx = Math.abs(r.vx); } if (r.x > b.x1) { r.x = b.x1; r.vx = -Math.abs(r.vx); }
      }
      for (let i = 0; i < rocks.length; i++) for (let j = i + 1; j < rocks.length; j++) {
        const a = rocks[i], b = rocks[j]; if (Math.abs(a.x - b.x) > 82 || Math.abs(a.y - b.y) > 82 || a.ring || b.ring || a.still || b.still || a.cool || b.cool || gone.has(a) || gone.has(b)) continue;
        const D = dist(a, b) || 1; if (D > (a.r + b.r) * 0.9) continue;
        const nx = (b.x - a.x) / D, ny = (b.y - a.y) / D; a.cool = b.cool = 1.2;
        const big = a.r > b.r ? a : b, rv = Math.abs((a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
        if (big.r > 21 && rv > 14 && rocks.length < 230) {   // the bigger one splits, sideways to the blow
          gone.add(big); for (const k of [-1, 1]) add.push({ ...big, img: undefined, r: big.r * 0.64, x: big.x - ny * k * big.r * 0.6, y: big.y + nx * k * big.r * 0.6, vx: big.vx * 0.5 - ny * k * 15, vy: big.vy * 0.5 + nx * k * 15, seed: 1 + (big.seed + k + 4) % 4, spin: k * 0.8, cool: 2 });
          w.fx.booms.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: 5, t: w.time }); if (dist(big, ship) < 420) audio.play('hull', 0.6);
        } else { const t = [a.vx, a.vy]; a.vx = b.vx; a.vy = b.vy; b.vx = t[0]; b.vy = t[1]; }
      }
      if (gone.size) { for (const r of gone) r.img?.destroy(); rocks = rocks.filter(r => !gone.has(r)).concat(add); }
      for (const r of rocks) { const D = dist(r, ship); if (D < r.r * 0.9 + SHIP_R) { const nx = (ship.x - r.x) / (D || 1), ny = (ship.y - r.y) / (D || 1); ship.x = r.x + nx * (r.r * 0.9 + SHIP_R); ship.y = r.y + ny * (r.r * 0.9 + SHIP_R); const into = vx * nx + vy * ny; if (into < 0) { vx -= nx * into; vy -= ny * into; } knock(nx, ny); break; } }
      // the hunters
      let anyLit = false;
      for (const h of hunters) {
        if (h.wreck) continue;
        const u = h.u; h.cool = Math.max(0, h.cool - dt); h.shot = Math.max(0, h.shot - dt);
        const sees = !free && leg === 2 && safe <= 0 && lit(h); if (sees) { anyLit = true; h.hunt = 3.5; } else h.hunt = Math.max(0, h.hunt - dt);
        const to = h.hunt > 0 ? ship : h.path[h.leg]; if (h.hunt <= 0 && dist(u, to) < 30) h.leg = 1 - h.leg;
        let dx = (to.x - u.x), dy = (to.y - u.y); const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        if (h.hunt <= 0) for (const r of rocks) { const D = dist(r, u), m = r.r + 48; if (D < m) { dx += (u.x - r.x) / D * (m - D) / 22; dy += (u.y - r.y) / D * (m - D) / 22; } }   // careful, until it sees her
        let da = Math.atan2(dy, dx) - u.angle; da = Math.atan2(Math.sin(da), Math.cos(da)); u.angle += Math.max(-1.3 * dt, Math.min(1.3 * dt, da));
        const v = h.hunt > 0 ? (L < 90 ? 20 : 78) : 34; u.x += Math.cos(u.angle) * v * dt; u.y = Math.max(1240, Math.min(1766, u.y + Math.sin(u.angle) * v * dt));
        u.anchorX = u.x; u.anchorY = u.y; u.order = { t: 'idle' }; u.moving = true;
        for (const r of rocks) { const D = dist(r, u); if (D < r.r + 13 && !h.cool && D > 0) {
          const nx = (u.x - r.x) / D, ny = (u.y - r.y) / D; u.x += nx * 12; u.y += ny * 12; r.vx -= nx * 22; r.vy -= ny * 22; h.cool = 1.1;
          if (h.hunt > 0) { h.hits++; w.fx.booms.push({ x: u.x - nx * 12, y: u.y - ny * 12, size: 9, t: w.time }); audio.play('boom_s', 0.7); u.hull = u.def.hull * (1 - h.hits / 3); u.lastHit = w.time; if (h.hits >= 3) wreck(h); } break; } }
        if (sees && seen >= 1 && !h.shot && !h.wreck) { h.shot = 2.6; w.fx.beams.push({ x1: u.x, y1: u.y, x2: ship.x, y2: ship.y, side: 1, t: w.time }); audio.play('beam_uesc'); seen = 0.35; const D = dist(u, ship) || 1; knock((ship.x - u.x) / D, (ship.y - u.y) / D); }
      }
      seen = Math.max(0, Math.min(1, seen + (anyLit ? dt / 1.5 : -dt / 1.2)));
    };

    // ---- how it is drawn
    s.painter = (scene, _under, over, now) => {
      for (const r of rocks) {
        if (r.still && r.r > 34) r.a += 0.0015;
        const size = SIZES.reduce((a, b) => Math.abs(b - r.r) < Math.abs(a - r.r) ? b : a), fr = ((Math.round(r.a / (Math.PI * 2) * FR) % FR) + FR) % FR;
        const v = s.view, on = r.x > v.x - 60 && r.x < v.x + v.w + 60 && r.y > v.y - 60 && r.y < v.y + v.h + 60;
        if (!on) { r.img?.setVisible(false); continue; }
        const key = rockTexture(scene, size, r.seed, fr);
        if (!r.img || !r.img.scene) r.img = scene.add.image(0, 0, key).setDepth(6);
        r.img.setTexture(key).setVisible(true).setPosition(Math.round(r.x), Math.round(r.y));
      }
      for (const h of hunters) if (!h.wreck) {
        const a = aim(h), col = h.hunt > 0 ? 0xff7a5a : 0xd8c0ff, x = h.u.x + Math.cos(h.u.angle) * 12, y = h.u.y + Math.sin(h.u.angle) * 12, N = 18;
        // the beam stops where a rock is in the way, so the shadow is the hiding place
        const ray = (b: number) => { const ux = Math.cos(b), uy = Math.sin(b); let L = LIGHT; for (const r of rocks) { const t = (r.x - x) * ux + (r.y - y) * uy, o = Math.abs((r.x - x) * uy - (r.y - y) * ux); if (t > 6 && t < L + r.r && o < r.r * 0.85) L = Math.min(L, Math.max(6, t - Math.sqrt(r.r * r.r * 0.72 - o * o))); } return { x: x + ux * L, y: y + uy * L }; };
        const pts = Array.from({ length: N + 1 }, (_, i) => ray(a - HALF + i / N * HALF * 2));
        over.fillStyle(col, h.hunt > 0 ? 0.24 : 0.17); for (let i = 0; i < N; i++) over.fillTriangle(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }
      if (safe > 0 && Math.floor(now * 10) % 2 === 0) { over.lineStyle(1, flash > 0 ? 0xff7a5a : 0x7fd8ff, 0.8); over.strokeCircle(ship.x, ship.y, 15); }
      if (burst > 0) { over.lineStyle(2, 0x7fd8ff, 0.7); over.lineBetween(ship.x - Math.cos(head) * 12, ship.y - Math.sin(head) * 12, ship.x - Math.cos(head) * (24 + burst * 26), ship.y - Math.sin(head) * (24 + burst * 26)); }
      if (live() && s.helm !== null) s.requestCamera = { x: ship.x + vx * 0.55, y: ship.y + vy * 0.45 };
    };
    // for the test driver
    auto.__faFly = { keys, fire, get state() { return { leg, knocks, here, rocks, hunters: hunters.map(h => ({ x: h.u.x, y: h.u.y, hunt: h.hunt, wreck: h.wreck })), x: ship.x, y: ship.y, head, vx, vy, safe, charge, seen }; }, place: (x: number, y: number) => place({ x, y }, head) };

    // ---- the run
    const goal = (i: number, label: string) => d.mark({ id: 'go', kind: 'beacon', x: i < 2 ? POCKETS[i + 1].x : CLEAR.x, y: i < 2 ? POCKETS[i + 1].y : CLEAR.y, r: 90, label, col: 0x7dff7a, noFly: true });
    const reach = async (i: number) => { const p = i < 2 ? POCKETS[i + 1] : CLEAR; await d.until(() => d.near(ship, p.x, p.y, 100)); audio.play('capture', 0.6); d.unmark('go'); here = 0; };
    await d.camera(START.x + 120, START.y, 0.3, 1.5);
    s.helm = ship.id; document.body.classList.add('helm');
    d.objective('clean', 'Come through untouched', true);
    d.objective('few', 'Take no more than three knocks in all', true); d.count('few', '0/3');
    d.objective('one', 'Fly the first stretch to the safe pocket');
    d.prompt('You are flying the Larkspur by hand. <b>A</b> and <b>D</b> turn her, <b>W</b> is thrust, <b>S</b> is the brake (the arrow keys work too). <b>Space</b> is a short engine burst.', undefined);
    later(d, 20, () => d.prompt(null));
    goal(0, 'SAFE POCKET');
    d.radio('lyra', 'Slow is smooth. Smooth is alive.');
    await reach(0);
    leg = 1; d.complete('one'); d.objective('two', 'Fly the second stretch: wait for the gaps'); goal(1, 'SAFE POCKET');
    d.chatter([['kade', '(breaking up) Don\'t watch the rocks. Watch the gaps.'], ['lyra', 'Is that wisdom, Kade, or did you hit your head?'], ['kade', 'Both. That\'s how I learned it.']]);
    await reach(1);
    leg = 2; d.complete('two'); placeHunters(); audio.music('drums');
    d.objective('three', 'Get past the hunters and out of the Grindstone'); goal(2, 'THE FAR SIDE');
    d.radio('lyra', 'Three contacts. No running lights, no chatter. Nobody aboard. Of course there isn\'t.');
    d.prompt('Stay out of the <b>searchlights</b>. A rock between you and the light hides you. When they chase you, they stop looking where they\'re going.'); later(d, 18, () => d.prompt(null));
    await reach(2);
    d.complete('three'); free = true; s.helm = null; document.body.classList.remove('helm'); keys.clear();
    for (const h of hunters) h.hunt = 0;
    vx *= 0.3; vy *= 0.3; w.paused = true; audio.music('none');
    const res = d.spawn('c_cruiser', 1, 3420, 1660, Math.PI, 'UESC Resolute'); res.stance = 'holdfire'; res.immortal = true; res.autoSpecial = false;
    await playScene({
      bg: 'bridge', loc: 'UESC RESOLUTE · THE FAR SIDE OF THE GRINDSTONE', left: 'xo', right: 'calder', music: 'cine_uesc', lines: [
        { who: 'xo', text: 'Contact, sir. One small ship, coming out of the Grindstone. In one piece, which is frankly rude.' },
        { who: 'calder', text: 'Our orders?' },
        { who: 'xo', text: 'Stop anything that comes through. Admiral\'s own hand.' },
        { who: 'calder', text: 'I see rocks, Commander.' },
        { who: 'xo', text: 'Sir, the rocks have running lights.' },
        { who: 'calder', text: 'Then log them as very well-lit rocks.' },
        { who: 'xo', text: '...Aye, sir. Rocks it is.' },
      ],
    }, 'cine_uesc');
    if (d.over) return;
    w.paused = false; audio.music('ambient');
    s.helm = ship.id; document.body.classList.add('helm');
    d.objective('relay', 'Bring the Larkspur alongside the old relay');
    d.mark({ id: 'relay', kind: 'beacon', x: RELAY.x, y: RELAY.y, r: 70, label: 'OLD RELAY', col: 0xffcc66, noFly: true });
    later(d, 4, () => d.radio('lyra', 'That cruiser has seen me. It has definitely seen me... Why isn\'t it moving?'));
    await d.until(() => d.near(ship, RELAY.x, RELAY.y, 78));
    d.complete('relay'); d.unmark('relay'); sending = true; s.helm = null; document.body.classList.remove('helm'); audio.music('none');
    if (knocks === 0) d.complete('clean'); if (knocks <= 3) d.complete('few');
    await d.beat('UE-SPACE RELAY 31', [
      ['lyra', 'Cyrene. You don\'t know me. You\'re going to lose your job tonight.'],
      ['cyrene', 'Darling, I\'ve been trying to lose it since Helix. Send it.'],
    ], RELAY, 2);
    off();
    d.win(knocks === 0 ? 3 : knocks <= 3 ? 2 : 1, knocks ? `The recording is on its way to Cyrene. The Larkspur took ${knocks} knock${knocks === 1 ? '' : 's'} in the Grindstone.` : 'The recording is on its way to Cyrene, and there isn\'t a scratch on the Larkspur.');
    void FANG;
  },
};
