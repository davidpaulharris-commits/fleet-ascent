// The shrine at Nyx Point (map c201, missions 2.01 and 3.01): a great rock with violet Lumen growing out of it, and a
// ring of rocks in slow orbit round it: twelve big clumps on the outer ring, loose rocks inside that, a few small ones
// close in. The centre is painted over the map art when the battle starts; the orbiting rocks are drawn by the game as
// it runs (drawRocks). Everything is made here, so it adds nothing to the art file.
export const SHRINE = { x: 1700, y: 750, r: 330, rock: 46 };

const RAMP = ['#0b0910', '#1b1721', '#312b36', '#4d4550', '#6f6569', '#978a83', '#c4b6a2'];
const LUMEN = ['#2a0f4e', '#4c1f8a', '#7b3fd0', '#a970f2', '#d3a8ff', '#f6e8ff'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const TAU = Math.PI * 2;
const rng = (seed: number) => () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

/** Crystals on the centre rock: base offset, lean, length and half-width. */
const CRYSTALS = [
  { x: -19, y: -12, a: -0.62, l: 30, w: 5 }, { x: 20, y: -14, a: 0.58, l: 32, w: 5 }, { x: -9, y: -18, a: -0.26, l: 45, w: 6 }, { x: 11, y: -18, a: 0.24, l: 41, w: 6 },
  { x: 1, y: -10, a: 0.02, l: 60, w: 8 }, { x: -28, y: 6, a: -1.02, l: 21, w: 4 }, { x: 29, y: 4, a: 1.0, l: 23, w: 4 }, { x: -13, y: 6, a: -0.4, l: 25, w: 5 }, { x: 15, y: 8, a: 0.42, l: 22, w: 5 }, { x: 2, y: 13, a: 0.08, l: 17, w: 4 },
];

const px = (g: CanvasRenderingContext2D, x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
const shade = (l: number, x: number, y: number) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor((l + BAYER[(y & 3) * 4 + (x & 3)] * 0.12) * RAMP.length)))];

/** A lumpy boulder lit from the upper left. */
function boulder(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number) {
  const r = rng(seed), a1 = r() * TAU, a2 = r() * TAU, a3 = r() * TAU;
  const pits = Array.from({ length: Math.round(rx / 4) }, () => { const a = r() * TAU, q = Math.sqrt(r()) * 0.8; return { x: Math.cos(a) * q, y: Math.sin(a) * q, r: 0.07 + r() * 0.12 }; });
  for (let y = Math.floor(cy - ry * 1.2); y <= cy + ry * 1.2; y++) for (let x = Math.floor(cx - rx * 1.2); x <= cx + rx * 1.2; x++) {
    const u = (x - cx) / rx, v = (y - cy) / ry, a = Math.atan2(v, u), d = Math.hypot(u, v);
    const e = 0.93 + 0.07 * Math.sin(a * 3 + a1) + 0.05 * Math.sin(a * 5 + a2) + 0.03 * Math.sin(a * 9 + a3);
    if (d > e) continue;
    const k = d / e, z = Math.sqrt(1 - k * k);
    let l = Math.max(0, -u * 0.5 - v * 0.5 + z * 0.5) + 0.06;
    for (const p of pits) { const q = Math.hypot(u - p.x, v - p.y) / p.r; if (q < 1) l += (u - p.x + v - p.y) / p.r * 0.12 - 0.07; }   // craters: shadowed near rim, lit far rim
    px(g, x, y, shade(l * 0.92, x, y));
  }
}

function crystal(g: CanvasRenderingContext2D, bx: number, by: number, a: number, len: number, w: number) {
  const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx;   // along the crystal, and across it (to the right)
  const R = len + w;
  for (let y = Math.floor(by - R); y <= by + R; y++) for (let x = Math.floor(bx - R); x <= bx + R; x++) {
    const u = (x - bx) * dx + (y - by) * dy, v = (x - bx) * nx + (y - by) * ny;
    if (u < 0 || u > len) continue;
    const half = u > len * 0.72 ? w * (1 - (u - len * 0.72) / (len * 0.28)) : w * (0.72 + 0.28 * Math.min(1, u / (len * 0.4)));
    if (Math.abs(v) > half) continue;
    const q = v / Math.max(0.01, half);
    let c = q < -0.72 ? 5 : q < -0.1 ? 4 : q < 0.42 ? 3 : 2;
    if (Math.abs(q + 0.1) < 0.14 && u < len * 0.75) c = 5;   // the bright edge between two faces
    if (u < len * 0.22) c = Math.max(1, c - 1);
    px(g, x, y, LUMEN[c]);
  }
}

/** Paint the shrine's centre over the real-space map art. */
export function paintShrine(g: CanvasRenderingContext2D) {
  const { x, y, rock } = SHRINE;
  // violet light round the centre rock, dithered in steps
  const G = 150;
  for (let j = -G; j <= G; j++) for (let i = -G; i <= G; i++) {
    const d = Math.hypot(i, j * 1.1) / G; if (d > 1) continue;
    const v = (1 - d) ** 2 + BAYER[(j & 3) * 4 + (i & 3)] * 0.16;
    if (v < 0.08) continue;
    g.fillStyle = `rgba(123, 63, 208, ${(Math.floor(v * 7) / 7 * 0.5).toFixed(3)})`; g.fillRect(x + i, y + j, 1, 1);
  }
  boulder(g, x, y + 8, rock, rock * 0.8, 77);
  const r = rng(4242);   // veins of Lumen running through the rock
  for (let k = 0; k < 9; k++) {
    let a = r() * TAU, vx = x + Math.cos(a) * 8, vy = y + 6 + Math.sin(a) * 6;
    for (let i = 0; i < 24; i++) { a += (r() - 0.5) * 0.9; vx += Math.cos(a); vy += Math.sin(a) * 0.8; if (Math.hypot((vx - x) / rock, (vy - y - 8) / (rock * 0.8)) > 0.86) break; px(g, Math.round(vx), Math.round(vy), LUMEN[i % 5 ? 2 : 4]); }
  }
  for (const c of CRYSTALS) crystal(g, x + c.x, y + c.y, c.a, c.l, c.w);
}

/** The centre rock as the sensor grid draws it: outlines only. */
export function paintShrineGrid(g: CanvasRenderingContext2D, lit: string) {
  g.save(); g.lineWidth = 1;
  g.strokeStyle = lit; g.beginPath(); g.ellipse(SHRINE.x, SHRINE.y + 8, SHRINE.rock, SHRINE.rock * 0.8, 0, 0, TAU); g.stroke();
  for (const c of CRYSTALS) { g.beginPath(); g.moveTo(SHRINE.x + c.x, SHRINE.y + c.y); g.lineTo(SHRINE.x + c.x + Math.sin(c.a) * c.l, SHRINE.y + c.y - Math.cos(c.a) * c.l); g.stroke(); }
  g.restore();
}

/** Where the crystal tips are, for the glints the game draws on them. */
export const TIPS = CRYSTALS.map(c => ({ x: SHRINE.x + c.x + Math.sin(c.a) * c.l * 0.86, y: SHRINE.y + c.y - Math.cos(c.a) * c.l * 0.86 }));

// ---------------------------------------------------------------- the orbiting rocks
/** A rock drawn turning on the spot: one canvas per step of the turn, always lit from the upper left. */
interface Kind { r: number; frames: HTMLCanvasElement[] }
/** What a rock circles the shrine with. A clump's small rocks also circle its big one (d, b, turn). */
interface Rock { a: number; r: number; w: number; size: number; kind: number; spin: number; ph: number; d: number; b: number; turn: number }
interface Pebble { a: number; r: number; w: number; c: string; big: boolean }

const KINDS: { r: number; n: number; seed: number }[] = [
  { r: 32, n: 64, seed: 311 }, { r: 28, n: 64, seed: 547 }, { r: 25, n: 64, seed: 823 }, { r: 29, n: 64, seed: 1201 },   // the twelve
  { r: 13, n: 32, seed: 91 }, { r: 10, n: 32, seed: 173 }, { r: 8, n: 24, seed: 257 },
  { r: 5, n: 16, seed: 37 }, { r: 4, n: 16, seed: 59 },
];
/** Radians a second at a distance from the centre: closer rocks go round faster. The outer ring takes about six minutes. */
const pace = (r: number) => (TAU / 360) * (SHRINE.r / r) ** 1.2;
const ROCKS: Rock[] = [], PEBBLES: Pebble[] = [];
{
  const r = rng(20240), add = (a: number, R: number, kind: number, d = 0, b = 0, turn = 0) =>
    ROCKS.push({ a, r: R, w: pace(d ? SHRINE.r : R), size: KINDS[kind].r, kind, spin: (0.03 + r() * 0.03) * (r() < 0.5 ? -1 : 1) * (kind < 4 ? 1 : 3), ph: r() * TAU, d, b, turn });
  for (let i = 0; i < 12; i++) {   // the big ones come first: outerAngle counts on it
    const a = i / 12 * TAU + (r() - 0.5) * 0.12;
    add(a, SHRINE.r, i % 4);
  }
  for (let i = 0; i < 12; i++) for (let k = 0, n = 4 + Math.floor(r() * 3), b0 = r() * TAU; k < n; k++)
    add(ROCKS[i].a, SHRINE.r, k < 2 ? 4 + Math.floor(r() * 3) : 6 + Math.floor(r() * 3), ROCKS[i].size + 9 + r() * 15, b0 + k / n * TAU + r() * 0.5, 0.02 + (i % 3) * 0.006);
  for (let i = 0; i < 18; i++) add(i / 18 * TAU + r() * 0.25, 212 + r() * 58, 4 + Math.floor(r() * 5));
  for (let i = 0; i < 11; i++) add(i / 11 * TAU + r() * 0.35, 80 + r() * 26, 6 + Math.floor(r() * 3));
  for (let i = 0; i < 150; i++) { const R = i < 105 ? 296 + r() * 70 : 205 + r() * 80; PEBBLES.push({ a: r() * TAU, r: R, w: pace(R < 296 ? R : SHRINE.r), c: RAMP[2 + Math.floor(r() * 4)], big: r() < 0.3 }); }
}

/** The clock the rocks move by: real time, so they keep going through a pause or a story beat. */
export const shrineClock = () => performance.now() / 1000;
const place = (o: Rock, t: number) => {
  const a = o.a + o.w * t, b = o.b + o.turn * t;
  return { x: SHRINE.x + Math.cos(a) * o.r + Math.cos(b) * o.d, y: SHRINE.y + Math.sin(a) * o.r + Math.sin(b) * o.d };
};
/** The angle of one of the twelve big outer rocks now. */
export const outerAngle = (i: number) => ROCKS[i].a + ROCKS[i].w * shrineClock();
/** Which of the twelve is nearest to an angle now. */
export const outerNear = (a: number) => {
  let best = 0, gap = 9;
  for (let i = 0; i < 12; i++) { const q = Math.abs(Math.atan2(Math.sin(outerAngle(i) - a), Math.cos(outerAngle(i) - a))); if (q < gap) { gap = q; best = i; } }
  return best;
};

let kinds: Kind[] | null = null;
const rgb = RAMP.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
function makeKind(R: number, n: number, seed: number): Kind {
  const r = rng(seed), H = Math.ceil(R * 1.25), S = H * 2 + 1, wide = 1.02 + r() * 0.08, tall = 0.74 + r() * 0.14, a1 = r() * TAU, a2 = r() * TAU, a3 = r() * TAU;
  const pits = Array.from({ length: Math.min(9, Math.round(R / 3)) }, () => { const a = r() * TAU, q = Math.sqrt(r()) * 0.75; return { x: Math.cos(a) * q, y: Math.sin(a) * q, r: 0.1 + r() * 0.17 }; });
  const frames = Array.from({ length: n }, (_, f) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d')!, im = g.createImageData(S, S), c = Math.cos(f / n * TAU), s = Math.sin(f / n * TAU);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = (x - H) / R, Y = (y - H) / R, u = (X * c + Y * s) / wide, v = (Y * c - X * s) / tall, d = Math.hypot(u, v);   // u, v turn with the rock
      if (d > 1.2) continue;
      const a = Math.atan2(v, u), e = 0.93 + 0.1 * Math.sin(a * 2 + a1) + 0.07 * Math.sin(a * 3 + a2) + 0.045 * Math.sin(a * 7 + a3);
      if (d > e) continue;
      const k = d / e, z = Math.sqrt(1 - k * k), m = k / Math.max(0.01, Math.hypot(X, Y));
      let l = Math.max(0, -(X + Y) * m * 0.52 + z * 0.5) + 0.07 + Math.sin(u * 7 + a2) * Math.sin(v * 8 + a3) * 0.06;
      for (const p of pits) {   // craters: shadowed near rim, lit far rim
        const pu = u - p.x, pv = v - p.y, q = Math.hypot(pu, pv) / p.r;
        if (q < 1) l += ((pu * c - pv * s) + (pu * s + pv * c)) / p.r * 0.13 - 0.08;
      }
      const col = rgb[Math.max(0, Math.min(6, Math.floor((l * 0.95 + BAYER[(y & 3) * 4 + (x & 3)] * 0.1) * 7)))], i = (y * S + x) * 4;
      im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return cv;
  });
  return { r: H, frames };
}

/** The rocks where they are now, over the real-space view. */
export function drawRocks(g: CanvasRenderingContext2D) {
  kinds ??= KINDS.map(k => makeKind(k.r, k.n, k.seed));
  const t = shrineClock();
  for (const p of PEBBLES) { const a = p.a + p.w * t; g.fillStyle = p.c; g.fillRect(Math.round(SHRINE.x + Math.cos(a) * p.r), Math.round(SHRINE.y + Math.sin(a) * p.r), p.big ? 2 : 1, p.big ? 2 : 1); }
  for (const o of ROCKS) {
    const { x, y } = place(o, t), k = kinds[o.kind], n = k.frames.length, f = ((Math.floor((o.ph + o.spin * t) / TAU * n) % n) + n) % n;
    g.drawImage(k.frames[f], Math.round(x) - k.r, Math.round(y) - k.r);
  }
}
/** The same rocks as the sensor grid sees them: outlines only. */
export function drawRocksGrid(g: CanvasRenderingContext2D, line: string) {
  const t = shrineClock();
  g.save(); g.lineWidth = 1; g.strokeStyle = line; g.beginPath();
  for (const o of ROCKS) { const { x, y } = place(o, t), q = o.size * 0.9, X = Math.round(x) + 0.5, Y = Math.round(y) + 0.5; g.moveTo(X + q, Y); g.arc(X, Y, q, 0, TAU); }
  g.stroke();
  g.restore();
}

/** The map art has small still rocks painted where the outer ring runs: take them out, so only the moving ones are left. */
export function clearOldRocks(g: CanvasRenderingContext2D, sensor: boolean) {
  const R = 385, x0 = SHRINE.x - R, y0 = SHRINE.y - R, S = R * 2, im = g.getImageData(x0, y0, S, S), src = im.data.slice();
  const old = (i: number) => src[i] > src[i + 2] + (sensor ? 30 : 0);   // warm pixels: rock, or the sensor grid's yellow rings
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, d = Math.hypot(x - R, y - R);
    if (d < 280 || !old(i)) continue;
    let q = x; const step = sensor ? 64 : 1;   // the grid repeats every 64
    do q -= step; while (q >= 0 && old((y * S + q) * 4));
    if (q < 0) { q = x; do q += step; while (q < S && old((y * S + q) * 4)); }
    if (q >= S) continue;
    const j = (y * S + q) * 4;
    im.data[i] = src[j]; im.data[i + 1] = src[j + 1]; im.data[i + 2] = src[j + 2];
  }
  g.putImageData(im, x0, y0);
}

