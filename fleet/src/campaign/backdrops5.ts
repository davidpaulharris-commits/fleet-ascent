// Chapter 5's story backdrops, drawn by hand on the 320x180 stage: Helmet Hole, the Marauder's Blade, the Ganymede Vault,
// the lights going up across the system, the Solancy ramp, and the end of Chapter 4 ("The Order").
import { drawPic, drawShip, drawStars, COLD, WARM, SPIN } from './ui';

export type Backdrop5 = 'helmet' | 'docks' | 'blade' | 'vaultlab' | 'occupied' | 'boarding' | 'alongside' | 'offair' | 'flare' | 'ramp' | 'wake';
export const BACKDROPS5 = new Set<string>(['helmet', 'docks', 'blade', 'vaultlab', 'occupied', 'boarding', 'alongside', 'offair', 'flare', 'ramp', 'wake']);

export function drawFive(g: CanvasRenderingContext2D, bg: Backdrop5, t: number, cue = -1, bare = false) {
  const px = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const poly = (c: string, pts: number[]) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  const glow = (x: number, y: number, r: number, rgb: string, a: number) => {
    const k = g.createRadialGradient(x, y, 1, x, y, r); k.addColorStop(0, `rgba(${rgb},${a})`); k.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  /** A Lumen crystal, `k` from asleep (0) to blazing (1). */
  const crystal = (x: number, y: number, s: number, k: number) => {
    glow(x, y, s * (2.4 + k * 3), '200,150,255', 0.2 + k * 0.6);
    poly(k > 0.45 ? '#e8d0ff' : '#7a58ac', [x, y - s, x + s * 0.45, y, x, y + s, x - s * 0.45, y]);
    poly(k > 0.45 ? '#b080f0' : '#46306c', [x, y - s, x, y + s, x - s * 0.45, y]);
  };
  /** A standing figure in silhouette with a rim of light. */
  const person = (x: number, y: number, h: number, body: string, rim: string) => {
    px(body, x - 2, y - h, 5, 5); px(body, x - 3, y - h + 5, 7, h - 5); px(rim, x + 3, y - h + 1, 1, h - 2);
  };
  px('#000', 0, 0, 320, 180);
  if (bg === 'helmet' || bg === 'docks') {
    // Helmet Hole: a smugglers' den cut into an asteroid, lit by whatever they could steal
    px('#0e0a08', 0, 0, 320, 180);
    for (let y = 0; y < 130; y += 7) for (let x = (y % 14) - 6; x < 320; x += 13) px(['#17100c', '#1c1410', '#140e0b'][(x * 7 + y * 3) % 3 | 0] ?? '#17100c', x, y, 12, 6);
    poly('#080605', [0, 0, 320, 0, 320, 18, 268, 30, 214, 16, 150, 28, 92, 14, 40, 32, 0, 20]);
    for (let i = 0; i < 9; i++) {   // a string of mismatched lamps
      const x = 18 + i * 36, y = 30 + Math.sin(i * 1.1) * 5, on = Math.floor(t * 3 + i * 5) % 23 !== 0;
      const c = ['255,150,70', '255,90,70', '255,205,120'][i % 3];
      px('#2c2018', x - 18, y - 4, 36, 1); if (on) glow(x, y, 26, c, 0.32); px(on ? `rgb(${c})` : '#3a2a20', x - 1, y - 2, 3, 3);
    }
    if (bg === 'helmet') {
      // the back room: a porthole made from a helmet visor, a card table, bottles
      g.fillStyle = '#05060c'; g.beginPath(); g.arc(160, 74, 27, 0, 7); g.fill();
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = (i * 7) % 25; px(COLD[i % 3], 160 + Math.cos(a) * r, 74 + Math.sin(a) * r); }
      g.strokeStyle = '#8a7a68'; g.lineWidth = 3; g.beginPath(); g.arc(160, 74, 28, 0, 7); g.stroke();
      g.strokeStyle = '#4a4038'; g.lineWidth = 1; g.beginPath(); g.arc(160, 74, 31, 0, 7); g.stroke();
      for (let i = 0; i < 14; i++) px(['#5a8a4a', '#a8602c', '#7a9ab8', '#c8a040'][i % 4], 108 + i * 8, 116 - (i % 3), 3, 9);
      px('#3a281c', 100, 125, 120, 4); px('#5a3e2a', 100, 125, 120, 1);
      drawPic(g, 'badge_fang', 252, 72, 0, 0.35);
    } else {
      // the lower docks: cargo racks with families asleep between them
      for (let r = 0; r < 6; r++) {
        const x = 6 + r * 54; px('#2a2420', x, 52, 3, 80); px('#2a2420', x + 43, 52, 3, 80);
        for (let s = 0; s < 3; s++) { const y = 74 + s * 22; px('#3c342c', x, y, 46, 2);
          if ((r + s) % 3) { px(['#4a5a4a', '#5a4638', '#46505e'][(r + s) % 3], x + 6, y - 11, 17, 11); px('#2c2620', x + 26, y - 8, 14, 8); }
          else { const br = Math.sin(t * 1.4 + r + s) > 0.2 ? 1 : 0; px(['#6a4a3a', '#4e5a70', '#6a6240'][(r * 2 + s) % 3], x + 7, y - 5 - br, 30, 5 + br); px('#c89878', x + 5, y - 6, 5, 4); } }   // someone under a blanket, breathing
      }
    }
    px('#0a0705', 0, 132, 320, 48);
    return;
  }
  if (bg === 'blade') {
    // the cockpit of the Marauder's Blade: patched plates, a cracked window, charms on a string
    drawStars(g, 120, COLD, t * 6);
    poly('#120d0b', [0, 0, 320, 0, 320, 22, 252, 30, 160, 24, 68, 30, 0, 22]);
    for (const x of [72, 160, 248]) poly('#1c1512', [x - 5, 20, x + 5, 20, x + (x - 160) * 0.12 + 7, 128, x + (x - 160) * 0.12 - 7, 128]);
    g.strokeStyle = 'rgba(190,210,230,.35)'; g.beginPath(); g.moveTo(196, 44); g.lineTo(210, 58); g.lineTo(206, 70); g.lineTo(222, 82); g.moveTo(210, 58); g.lineTo(224, 54); g.stroke();
    px('#1c1512', 0, 116, 320, 64); px('#3a2a22', 0, 116, 320, 2);
    for (let i = 0; i < 40; i++) { const on = Math.floor(t * 2.2 + i * 1.9) % 5 !== 0; px(on ? ['#ff5a48', '#f0c878', '#ff9a5a', '#8ac8a0'][i % 4] : '#2c201a', 8 + (i % 20) * 16, 121 + Math.floor(i / 20) * 5, i % 3 ? 3 : 6, 2); }
    for (const [x, y] of [[20, 126], [150, 126], [290, 126]]) px('#5a4236', x, y, 26, 1);
    const sw = Math.sin(t * 1.2) * 3; px('#6a5a48', 160 + sw * 0.4, 24, 1, 14); px('#e8d8a8', 159 + sw, 38, 3, 3); px('#ff5a48', 158 + sw, 42, 5, 4);
    return;
  }
  if (bg === 'vaultlab') {
    // the Ganymede Vault: UE-Space marble-white gone grey, frost, a broken Core cradle, and the crystal in its clamps
    px('#0a0e16', 0, 0, 320, 180);
    for (let i = 0; i < 8; i++) { px(i % 2 ? '#111826' : '#0e1420', i * 40, 0, 40, 126); px('#1c2636', i * 40, 0, 1, 126); }
    px('#04060c', 20, 18, 76, 58); for (let i = 0; i < 22; i++) px(COLD[i % 3], 22 + (i * 31) % 72, 20 + (i * 17) % 40);
    poly('#a8bccc', [20, 76, 20, 62, 44, 55, 66, 60, 96, 52, 96, 76]); poly('#6a7f94', [20, 76, 20, 69, 50, 64, 96, 66, 96, 76]);   // Ganymede's ice
    px('#33445a', 18, 16, 80, 2); px('#33445a', 18, 76, 80, 2); px('#33445a', 57, 16, 2, 62);
    for (let i = 0; i < 5; i++) { const on = Math.floor(t * 4 + i * 7) % (9 + i) !== 0; px(on ? '#9fc4e8' : '#1c2636', 214 + i * 18, 22, 12, 2); }
    for (let i = 0; i < 5; i++) { px('#182232', 208 + i * 20, 54, 14, 62); px(Math.floor(t * 1.7 + i) % 4 ? '#39506c' : '#8ad0e8', 211 + i * 20, 60 + (i * 9) % 30, 8, 2); }
    const k = cue >= 0 ? Math.min(1, cue / 2) : 0.25 + 0.2 * Math.sin(t * 1.6);
    px('#26344a', 138, 108, 44, 18); px('#4a6484', 138, 108, 44, 2);
    poly('#26344a', [142, 46, 150, 46, 154, 62, 148, 62]); poly('#26344a', [178, 46, 170, 46, 166, 62, 172, 62]);
    crystal(160, 84, 17, k);
    if (cue >= 0) { g.fillStyle = `rgba(150,80,230,${0.28 * k})`; g.fillRect(0, 0, 320, 180); }
    for (let i = 0; i < 30; i++) px('#c8dcea', (i * 47 + t * 2) % 320, 118 + (i * 13) % 8, 2, 1);   // frost on the floor
    px('#070a10', 0, 126, 320, 54);
    return;
  }
  if (bg === 'occupied') {
    // Port Helios from orbit, with the UESC fleet sitting over it
    px('#060304', 0, 0, 320, 180); drawStars(g, 120, WARM);
    drawPic(g, 'menu_mars', 176, 206); drawPic(g, 'menu_phobos', 236, 40);
    const bob = Math.sin(t * 0.6) * 0.8; drawPic(g, 'm_starbase', 160, 50, t * SPIN);
    if (!bare) {
      drawShip(g, 'c_carrier', 8, 214, 34 + bob, 1.3); drawShip(g, 'c_cruiser', 6, 106, 32 - bob, 1.1); drawShip(g, 'c_cruiser', 10, 246, 76 - bob, 1.1);
      drawShip(g, 'c_escort', 4, 82, 66 + bob, 1); drawShip(g, 'c_escort', 12, 194, 84, 1); drawShip(g, 'c_escort', 2, 130, 88 - bob, 1);
      for (const [x, d] of [[106, 1], [246, -1]]) poly('rgba(200,220,255,0.07)', [x, 40, x + 20 * d + 14, 120, x + 20 * d - 26, 120]);   // searchlights on the port
      for (let i = 0; i < 3; i++) { const q = (t * 0.045 + i / 3) % 1; drawShip(g, 'm_freighter', 12, 160 + q * 60, 58 - q * 40, 0.7); }
    }
    return;
  }
  if (bg === 'boarding') {
    // a line of Ochrai miners walks up the ramp of a UESC transport
    px('#170a07', 0, 0, 320, 180);
    for (let y = 0; y < 116; y += 6) for (let x = (y / 6) % 2 * 6; x < 320; x += 12) px(y % 12 ? '#22100b' : '#29140d', x, y, 11, 5);
    glow(236, 62, 96, '190,215,255', 0.4);
    poly('#2c3448', [196, 0, 320, 0, 320, 122, 212, 122, 196, 100]); px('#d8e6ff', 216, 38, 58, 72); px('#8fa6cc', 216, 38, 58, 3); px('#ff9e5e', 200, 16, 110, 3); px('#46526e', 200, 24, 110, 2);
    poly('#5a6680', [214, 110, 274, 110, 206, 132, 120, 132]); poly('#7a88a6', [214, 110, 274, 110, 270, 112, 210, 112]);
    for (let i = 0; i < 8; i++) {
      const k = ((t * 0.028 + i / 8) % 1), x = -10 + k * 252, up = x > 130 ? (x - 130) * 0.2 : 0, st = Math.sin(t * 5 + i * 2) > 0 ? 1 : 0;
      person(x, 132 - up - st, i === 3 ? 21 : 25, '#3a1610', '#d07a4a'); px('#e8c060', x, 132 - up - st - (i === 3 ? 22 : 26), 2, 1);   // helmet lamps
    }
    person(190, 124, 27, '#1c2a4a', '#cfe0ff'); px('#ff9e5e', 187, 104, 7, 1);   // the young officer
    px('#0a0504', 0, 132, 320, 48);
    return;
  }
  if (bg === 'alongside') {
    // the Larkspur drawn up beside the Marauder's Blade, on the near edge of the Grindstone
    px('#05050a', 0, 0, 320, 180); drawStars(g, 120, COLD, t);
    for (let i = 0; i < 34; i++) { const z = 1 + i % 3, x = 210 + ((i * 53 + t * 3 * z) % 130), y = (i * 41 + t * 2) % 170; drawPic(g, i % 2 ? 'moonlet_a' : 'moonlet_b', x, y, i + t * 0.1 * z, 0.6 + (i % 4) * 0.45); }
    const b = Math.sin(t * 0.8) * 1.2;
    if (!bare) { drawShip(g, 'f_blade', 0, 126, 82 + b, 2); drawShip(g, 'l_larkspur', 0, 162, 44 - b, 2); }
    return;
  }
  if (bg === 'offair') {
    // SNN is cut off: their card, and a lot of static
    for (let i = 0; i < 700; i++) { const h = Math.sin((i + Math.floor(t * 14)) * 91.7) * 43758.5; const r = h - Math.floor(h); px(['#1a1c26', '#2c3040', '#3e4458'][i % 3], r * 320, (i * 37) % 180, 3, 1); }
    px('#101a3c', 74, 44, 172, 58); px('#c83c3c', 74, 44, 172, 4); px('#c83c3c', 74, 98, 172, 4);
    g.fillStyle = '#fff'; g.font = '40px "Jersey 10", monospace'; g.textAlign = 'center'; g.fillText('SNN', 160, 80);
    g.font = '12px "Jersey 10", monospace'; g.fillStyle = '#c8d0e8'; g.fillText('WE WILL BE RIGHT BACK', 160, 93); g.textAlign = 'left';
    return;
  }
  if (bg === 'flare') {
    // for one second every Lumen light in the system burns brighter: Earth, Mars, a colony and a warship, side by side
    const k = Math.max(0, Math.sin(Math.min(Math.PI, Math.max(0, t - 1.2) * 1.5))), W = 80;
    const cols = ['#050a18', '#150806', '#080c10', '#06060c'];
    for (let i = 0; i < 4; i++) { px(cols[i], i * W, 0, W, 180); for (let s = 0; s < 18; s++) px(COLD[s % 3], i * W + (s * 29 + i * 11) % W, (s * 23) % 90); }
    g.save(); g.beginPath(); g.rect(0, 0, W, 180); g.clip(); drawPic(g, 'menu_earth', 40, 176); g.restore();
    g.save(); g.beginPath(); g.rect(W, 0, W, 180); g.clip(); drawPic(g, 'menu_mars', 122, 196); drawPic(g, 'm_starbase', 120, 60, t * SPIN); g.restore();
    drawPic(g, 'c_habdome', 200, 84, 0, 1.6); drawShip(g, 'c_cruiser', 0, 280, 76, 1.8);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) {
      const x = i * W + 10 + (j * 23 + i * 5) % 62, y = 50 + (j * 31 + i * 13) % 66;
      if (k > 0) glow(x, y, 5 + k * 16, '215,170,255', k * 0.7); px(k > 0.3 ? '#fff' : '#b080f0', x, y, 1, 1);
    }
    for (let i = 1; i < 4; i++) px('#000', i * W - 1, 0, 3, 180);
    return;
  }
  if (bg === 'ramp') {
    // a Solancy ship: a dark ramp between rows of kneeling figures, and a woman walking up it with a light in her arms
    px('#07060c', 0, 0, 320, 180);
    for (let i = 0; i < 7; i++) { const s = 1 - i * 0.12; g.strokeStyle = `rgba(120,90,170,${0.12 + i * 0.05})`; g.beginPath(); g.moveTo(160 - 150 * s, 132); g.lineTo(160 - 96 * s, 66 - 60 * s); g.lineTo(160, 60 - 72 * s); g.lineTo(160 + 96 * s, 66 - 60 * s); g.lineTo(160 + 150 * s, 132); g.stroke(); }
    glow(160, 40, 80, '95,212,224', 0.2 + 0.06 * Math.sin(t * 1.3)); px('#0c2026', 140, 30, 40, 40); px('#5fd4e0', 158, 24, 4, 46);
    poly('#15121f', [136, 70, 184, 70, 246, 134, 74, 134]); for (let i = 0; i < 6; i++) { const y = 74 + i * i * 1.9 + i * 2; px('#251f36', 160 - (24 + i * 7), y, 48 + i * 14, 1); }
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 7; i++) { const x = 160 + s * (40 + i * 12), y = 92 + i * 6; px('#0b0912', x - 4, y - 9, 9, 10); px('#0b0912', x - 2, y - 14, 5, 6); px('#5fd4e0', x - (s > 0 ? 2 : -2), y - 12, 1, 1); }   // they kneel
    const walk = Math.min(1, t / 14), y = 126 - walk * 32, h = 34 - walk * 9;
    glow(160, y - h * 0.55, 30, '200,150,255', 0.55 + 0.15 * Math.sin(t * 2)); person(160, y, h, '#d8d4e0', '#fff'); px('#8a84a0', 157, y - h + 5, 2, h - 5); crystal(160, y - h * 0.5, 5, 1);
    px('#040308', 0, 134, 320, 46);
    return;
  }
  // 'wake': a dead ship, drifting. One light comes on, then a hundred
  px('#020205', 0, 0, 320, 180); drawStars(g, 60, ['#14161f', '#1c2030', '#2a3044'], t * 0.5);
  const x0 = 38 + t * 0.4, y0 = 74;
  poly('#0b0d15', [x0, y0, x0 + 40, y0 - 17, x0 + 168, y0 - 22, x0 + 214, y0 - 7, x0 + 236, y0 + 3, x0 + 206, y0 + 17, x0 + 84, y0 + 25, x0 + 28, y0 + 15]);
  poly('#121622', [x0 + 40, y0 - 17, x0 + 168, y0 - 22, x0 + 214, y0 - 7, x0 + 60, y0 - 3]);
  poly('#020205', [x0 + 104, y0 - 24, x0 + 116, y0 - 24, x0 + 124, y0 - 2, x0 + 108, y0 + 4]);   // the wound that killed her
  const lit = t < 1.6 ? 0 : t < 3.6 ? 1 : Math.min(100, 1 + Math.floor((t - 3.6) ** 2 * 9));
  for (let i = 0; i < lit; i++) {
    const a = (i * 0.618) % 1, x = x0 + 26 + a * 186, yy = y0 - 11 + ((i * 7) % 23) * (1 - Math.abs(a - 0.45) * 0.9);
    if (x > x0 + 102 && x < x0 + 125 && yy < y0 + 4) continue;
    if (i === 0 || i % 9 === 0) glow(x, yy, 12, '190,140,255', 0.5); px(i % 4 ? '#c8a0ff' : '#f0e0ff', x, yy, 1, 1);
  }
}
