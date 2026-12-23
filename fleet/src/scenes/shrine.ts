// The shrine at Nyx Point (map c201, missions 2.01 and 3.01): a giant Stonehenge in space. Twelve tall standing stones
// on the outer ring, trilithons and lone stones inside it, and a great rock at the centre with violet Lumen growing out
// of it: rock and Lumen together, which is why the place has always been sacred (Dave, v0.30). It is painted in 16-bit
// style over the map art when the battle starts, so it adds nothing to the art file.
export const SHRINE = { x: 1700, y: 750, r: 330, rock: 46 };

const RAMP = ['#0b0910', '#1b1721', '#312b36', '#4d4550', '#6f6569', '#978a83', '#c4b6a2'];
const LUMEN = ['#2a0f4e', '#4c1f8a', '#7b3fd0', '#a970f2', '#d3a8ff', '#f6e8ff'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const TAU = Math.PI * 2;

type P = { x: number; y: number };
const at = (deg: number, r: number): P => ({ x: SHRINE.x + Math.cos(deg * Math.PI / 180) * r, y: SHRINE.y + Math.sin(deg * Math.PI / 180) * r });
const rng = (seed: number) => () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const OUTER = Array.from({ length: 12 }, (_, i) => ({ ...at(i * 30, SHRINE.r), h: 50 + (i * 7) % 11, w: 19 + (i * 5) % 5, lean: ((i * 37) % 9 - 4) / 40, seed: 900 + i * 17 }));
/** Two uprights and a lintel, facing the centre. */
const GATES = [0, 90, 180, 270].map((a, i) => ({ ...at(a, 208), seed: 1300 + i * 31 }));
const LONE = [24, 66, 114, 156, 204, 246, 294, 336].map((a, i) => ({ ...at(a, 212), h: 30 + (i * 5) % 9, w: 12 + i % 3, lean: ((i * 29) % 9 - 4) / 34, seed: 1700 + i * 13 }));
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

/** A standing stone: a tall slab with a lit left face, a dark right face and carved violet signs. (x, y) is its foot. */
function slab(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, lean: number, seed: number, glyphs = true) {
  const r = rng(seed), n1 = r() * 9, n2 = r() * 9, tilt = (r() - 0.5) * 0.5, ridge = 0.55 + r() * 0.15;
  x0 = Math.round(x0); y0 = Math.round(y0);
  for (let j = 0; j <= h; j++) {
    const k = j / h, half = w / 2 * (1 - 0.26 * k) + Math.sin(j * 0.33 + n1) * 0.8, mid = x0 + lean * j;
    for (let i = Math.ceil(mid - half); i <= mid + half; i++) {
      const q = (i - mid + half) / (2 * half);
      if (j > h - 5 + (q - 0.5) * tilt * 14 + Math.abs(q - 0.5) * 3) continue;   // a worn, uneven top
      let l = q < 0.09 ? 0.9 : q < ridge ? 0.66 - q * 0.22 : 0.27;
      l += Math.sin(j * 0.45 + i * 0.7 + n2) * 0.05 + (k - 0.5) * 0.14;
      if (j > h - 8) l += 0.14;
      px(g, i, y0 - j, shade(l, i, y0 - j));
    }
  }
  if (!glyphs) return;
  for (let s = 0, j = Math.round(h * 0.26); j < h * 0.76; j += 7, s++) {   // carved signs, faintly lit from inside by the Heart
    const gx = Math.round(x0 + lean * j - w * 0.14), gy = y0 - j, c = LUMEN[3], f = Math.floor(r() * 4);
    const pts = [[[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]], [[1, 0], [0, 1], [2, 1], [1, 2]], [[0, 0], [1, 1], [2, 2], [2, 0]]][f];
    for (const [a, b] of pts) px(g, gx + a, gy + b, c);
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

/** Paint the shrine over the real-space map art. */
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
  const parts: { y: number; draw: () => void }[] = [];   // painted from the back (north) to the front (south)
  for (const s of OUTER) {
    const r = rng(s.seed + 5), b = [-1, 1].map(k => ({ x: s.x + k * (s.w * 0.62 + r() * 5), y: s.y + 23 + r() * 5, r: 6 + r() * 4 }));
    parts.push({ y: s.y, draw: () => { slab(g, s.x, s.y + 26, s.w, s.h, s.lean, s.seed); b.forEach((q, i) => boulder(g, q.x, q.y, q.r, q.r * 0.75, s.seed + i)); boulder(g, s.x - 2, s.y + 28, s.w * 0.5, 5, s.seed + 9); } });
  }
  for (const s of GATES) parts.push({ y: s.y, draw: () => {
    slab(g, s.x - 17, s.y + 22, 13, 42, 0.02, s.seed); slab(g, s.x + 17, s.y + 22, 13, 42, -0.02, s.seed + 3);
    for (let j = 0; j < 11; j++) for (let i = -29; i <= 29; i++) {   // the lintel
      if ((j === 0 || j === 10) && Math.abs(i) > 27) continue;
      const X = Math.round(s.x) + i, Y = Math.round(s.y) - 27 + j;
      px(g, X, Y, shade(j < 3 ? 0.84 - Math.abs(i) * 0.002 : 0.5 - j * 0.025 + Math.sin(i * 0.6 + j) * 0.04, X, Y));
    }
    for (let i = -20; i <= 20; i += 8) { px(g, Math.round(s.x) + i, Math.round(s.y) - 21, LUMEN[3]); px(g, Math.round(s.x) + i + 1, Math.round(s.y) - 20, LUMEN[3]); }
  } });
  for (const s of LONE) parts.push({ y: s.y, draw: () => { slab(g, s.x, s.y + 16, s.w, s.h, s.lean, s.seed); boulder(g, s.x + 3, s.y + 17, s.w * 0.55, 4, s.seed + 2); } });
  parts.push({ y, draw: () => {
    boulder(g, x, y + 8, rock, rock * 0.8, 77);
    const r = rng(4242);   // veins of Lumen running through the rock
    for (let k = 0; k < 9; k++) {
      let a = r() * TAU, vx = x + Math.cos(a) * 8, vy = y + 6 + Math.sin(a) * 6;
      for (let i = 0; i < 24; i++) { a += (r() - 0.5) * 0.9; vx += Math.cos(a); vy += Math.sin(a) * 0.8; if (Math.hypot((vx - x) / rock, (vy - y - 8) / (rock * 0.8)) > 0.86) break; px(g, Math.round(vx), Math.round(vy), LUMEN[i % 5 ? 2 : 4]); }
    }
    for (const c of CRYSTALS) crystal(g, x + c.x, y + c.y, c.a, c.l, c.w);
  } });
  parts.sort((a, b) => a.y - b.y).forEach(p => p.draw());
}

/** The same shrine as the sensor grid draws it: outlines only. */
export function paintShrineGrid(g: CanvasRenderingContext2D, line: string, lit: string) {
  g.save(); g.lineWidth = 1; g.strokeStyle = line;
  const box = (x: number, y: number, w: number, h: number) => g.strokeRect(Math.round(x - w / 2) + 0.5, Math.round(y - h) + 0.5, Math.round(w), Math.round(h));
  for (const s of OUTER) box(s.x, s.y + 26, s.w, s.h);
  for (const s of LONE) box(s.x, s.y + 16, s.w, s.h);
  for (const s of GATES) { box(s.x - 17, s.y + 22, 13, 38); box(s.x + 17, s.y + 22, 13, 38); box(s.x, s.y - 16, 58, 11); }
  g.strokeStyle = lit; g.beginPath(); g.ellipse(SHRINE.x, SHRINE.y + 8, SHRINE.rock, SHRINE.rock * 0.8, 0, 0, TAU); g.stroke();
  for (const c of CRYSTALS) { g.beginPath(); g.moveTo(SHRINE.x + c.x, SHRINE.y + c.y); g.lineTo(SHRINE.x + c.x + Math.sin(c.a) * c.l, SHRINE.y + c.y - Math.cos(c.a) * c.l); g.stroke(); }
  g.restore();
}

/** Where the crystal tips are, for the glints the game draws on them. */
export const TIPS = CRYSTALS.map(c => ({ x: SHRINE.x + c.x + Math.sin(c.a) * c.l * 0.86, y: SHRINE.y + c.y - Math.cos(c.a) * c.l * 0.86 }));
