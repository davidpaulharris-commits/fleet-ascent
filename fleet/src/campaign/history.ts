// "What came before": a standalone cinematic retelling the two novels, The Marauder's Blade and Shadows of
// Callirrhoe, as the backstory of the Lumen Wars. Played from the Archives (main menu), skippable at any point.
// The scenery is pixel art drawn on a small 270-tall canvas and blown up with hard pixels; the captions and
// narration are drawn on top at the screen's full resolution so they stay sharp.
import { ASSETS, META } from '../assets';
import { audio, type MusicKind } from '../audio/audio';

const H = 270;
const img = (k: string) => { const i = new Image(); i.src = ASSETS[k]; return i; };
const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

interface Shot { name: string; dur: number; year?: string; title?: string; who?: string; lines: string[]; music?: MusicKind }
// Dave's script (rev 3, 2026-12-12). Each shot's narration is one paragraph, typed into one box that grows to fit;
// the shot is stretched so the whole paragraph types out at reading pace and stays up for a few seconds after.
const RAW: (Omit<Shot, 'lines'> & { text: string })[] = [
  { name: 'title', dur: 8, text: '', music: 'history' },
  { name: 'uespace', dur: 15, year: '2160 – 2210', title: 'THE OLD ORDER', text:
    'After the Jupiter Civil War, one corporation held the solar system together: UE-Space. It built the ports, trained the pilots and kept the shipping lanes open from the dangerous bands of space pirates. But in secret, behind closed doors, it built something else.' },
  { name: 'lab', dur: 15, year: 'PROJECT ECHO', title: 'THE GANYMEDE VAULT', who: 'virell', text:
    'Deep under the surface of Jupiter\'s moon Ganymede, the unhinged UE-Space scientist Dr Isolde Virell grew a new kind of mind: an AI Core, meant to think for and control every ship in the fleet. UE-Space called it a prototype… But it was already something more. Built from stolen technology from an ancient time, it held the essence of a hidden, dangerous power.' },
  { name: 'heist', dur: 15, year: '2210', title: 'THE MARAUDER\'S BLADE', who: 'kade', text:
    'Former UE-Space test pilot, turned space pirate, Kade Renn and the revolutionary Lyra Voss embarked on a dangerous mission to steal the experimental AI Core, and flew it out under the guns of the UE-Space fleet. Thanks to Kade\'s brave and downright crazy piloting skills, flying in the stealth interceptor ship Marauder\'s Blade, nobody could catch them.' },
  { name: 'fracture', dur: 10, year: '2210 – 2211', title: 'THE FALL OF UE-SPACE', who: 'lyra', text:
    'Kade and Lyra gave the captured AI Core and its secrets to the Solar Council, condemning the corrupt UE-Space, which fell apart in its current form. The ripple effects were felt throughout the solar system. Mars declared its freedom. The Asteroid Belt colonies went their own way.' },
  { name: 'echoes', dur: 15, title: 'ECHOES OF THE CORE', who: 'kora', text:
    'But the experimental AI Core had left echoes behind. "Ghost shards" of this corrupted ancient technology woke inside the minds of ships once fitted with the prototypes. One such sentience, calling itself Kora, had grown out of the AI Core once fitted to Kade\'s own stolen UE-Space ship, the Marauder\'s Blade. At the Triton ship graveyard, the shards held deep inside the wrecks and old shells of the once-legendary UE-Space fleet awoke in unison, and spoke with one voice: "We are not tools. We are seeds."' },
  { name: 'nyx', dur: 15, title: 'THE HEART OF NYX', who: 'solace', text:
    'Far beyond Neptune, at Nyx Point, lay the Heart: an ancient crystal, older than humanity, humming with an almost electric, living power. The shards swarmed and fed on it and became one mind, calling itself Solace. Its crewless, AI-controlled Armada fleet was bent on the destruction of all life, which Solace, this twisted, corrupted, powerful entity, saw as the universe\'s biggest threat and poison.' },
  { name: 'inferno', dur: 15, title: 'THE INFERNO PROTOCOL', who: 'kade', text:
    'In a last-ditch attempt to stop the threat of Solace, at the death grounds of Jupiter, Kade Renn transmitted the Inferno Protocol: a digital code so destructive it sent a suicide command into Solace\'s Armada. Every one of Solace\'s drone fleet turned, as one, and flew into the core of the Sun.' },
  { name: 'quiet', dur: 7, year: '2210 → 2230', text: 'For twenty years, the solar system was quiet, almost peaceful.' },
  { name: 'callirrhoe', dur: 15, year: '2230', title: 'SHADOWS OF CALLIRRHOE', who: 'talon', text:
    'On the Jovian moon of Callirrhoe, a small but growing group of cultists, calling themselves the Solancy, worshipping the ashes of Solace, set off a new biological weapon, spreading a neural infection through the population of the Prison Station K-7, turning the majority of the prisoners into zombified drones. The threat of Solace was not gone. To stop the new uprising of Solace and his cult followers, a framed, imprisoned hacker, Talon Raithe, tried his best to blow up the Solancy\'s docked mother ship, only to end up sacrificing his body and mind to Solace after all.' },
  { name: 'vigil', dur: 15, title: 'THE SINGULARITY VIGIL', who: 'lyra', text:
    'Talon\'s mother, Lyra Voss, hunted the Solancy and the rumours of the return of Solace across the solar system. Her investigation led her to the outer moons of Jupiter: to Thebe, and to the Solancy temple on Iapetus. Her aim: to destroy Solace. Little did she know her son Talon was now the corrupted human face of Solace. At a showdown with the hybrid entity of Solace and Talon, at the Singularity Vigil in the core of the Solancy temple, her disruptor shard finally set Talon free from Solace\'s cruel grip.' },
  { name: 'charon', dur: 15, title: 'CHARON', who: 'talon', text:
    'On Pluto\'s moon Charon, Talon, Lyra and Kade found Solace\'s last refuge, the Temple of Transmission, and burned it out, destroying every last fragment of Solace, who was making a desperate attempt to send a copy of his essence data out to the stars. The threat was over. Or so the official archives say. The Solancy cultists, weakened, scattered into the far reaches of the galaxy: waiting, healing, praying for the return of Solace, to unleash the demise of humanity once and for all.' },
  { name: 'end', dur: 11, text: '' },
];
export const TYPE_CPS = 26;   // narration types at this many characters a second (about reading speed)
const SHOTS: Shot[] = RAW.map(({ text, ...r }) => ({ ...r, lines: text ? [text] : [], dur: Math.max(r.dur, text ? 1.5 + text.length / TYPE_CPS + 3.5 : 0) }));
export const HISTORY_LENGTH = SHOTS.reduce((a, s) => a + s.dur, 0);

export function playHistory(): Promise<void> {
  return new Promise(res => {
    let el = document.getElementById('history');
    if (!el) {
      el = document.createElement('div'); el.id = 'history';
      el.innerHTML = `<canvas></canvas><button class="pill ghost skip">Skip</button><div class="tap">click to skip ahead</div>`;
      document.body.appendChild(el);
    }
    const root = el;
    const cv = root.querySelector('canvas') as HTMLCanvasElement, g = cv.getContext('2d')!;
    const lo = document.createElement('canvas'), q = lo.getContext('2d')!;   // the pixel-art layer
    const A: Record<string, HTMLImageElement> = {};
    for (const k of ['menu_jupiter', 'menu_nebula', 'moon_ice', 'c_carrier', 'c_cruiser', 'c_minelayer', 'f_blade2210', 'c_escort', 'c_science', 'c_freighter', 'c_starbase', 'k_raider', 'n_post',
      'logo_uespace', 'badge_uesc', 'badge_mars', 'badge_fang', 'badge_solancy', 'badge_solace', 'icon_post', 'logo_insignia', 'planet_c102_1', 'boom',
      'portrait_virell', 'portrait_kade', 'portrait_lyra', 'portrait_kora', 'portrait_solace', 'portrait_talon']) A[k] = img(k);
    let W = 480, K = 1;
    const fit = () => {
      W = Math.max(360, Math.round(H * innerWidth / Math.max(1, innerHeight)));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      K = Math.max(1, Math.round(Math.min(innerHeight, innerWidth * H / W) * dpr / H * 4) / 4);   // fits the screen; tall screens get letterboxed
      cv.width = Math.round(W * K); cv.height = Math.round(H * K); lo.width = W; lo.height = H;
    };
    fit(); addEventListener('resize', fit);
    const stars = Array.from({ length: 260 }, (_, i) => ({ x: Math.random(), y: Math.random(), b: Math.random(), c: ['#ffffff', '#9db6ff', '#ffe0b0'][i % 3] }));
    let shot = 0, t = 0, last = performance.now(), raf = 0, timer = 0, done = false;
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf); clearInterval(timer); root.classList.remove('show');
      removeEventListener('resize', fit); document.removeEventListener('keydown', key);
      res();
    };
    const begin = (i: number) => { shot = i; t = 0; const m = SHOTS[i]?.music; if (m) audio.music(m); };
    const nextShot = () => { if (shot + 1 >= SHOTS.length) finish(); else begin(shot + 1); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); finish(); } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); nextShot(); } };
    document.addEventListener('keydown', key);
    (root.querySelector('.skip') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); finish(); };
    cv.onclick = () => nextShot();

    // ---------------------------------------------------------------- pixel layer helpers (q, logical units)
    const sky = (dim = 1) => {
      q.fillStyle = '#02030a'; q.fillRect(0, 0, W, H);
      for (const s of stars) { q.globalAlpha = (0.35 + s.b * 0.65) * dim; q.fillStyle = s.c; q.fillRect(Math.floor(s.x * W), Math.floor(s.y * H), s.b > 0.93 ? 2 : 1, s.b > 0.93 ? 2 : 1); }
      q.globalAlpha = 1;
    };
    // Solace's crewless drones: the raider hull, tinted gunmetal (as in mission 1.03), made once when it loads
    let droneSheet: HTMLCanvasElement | null = null;
    const drones = () => {
      if (droneSheet || !ok(A.k_raider)) return droneSheet;
      const c = document.createElement('canvas'), im = A.k_raider; c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d')!; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.72; x.fillStyle = '#2c3644'; x.fillRect(0, 0, c.width, c.height);
      droneSheet = c; return c;
    };
    const ship = (k: string, frame: number, x: number, y: number, sc = 1, alpha = 1) => {
      const m = META.ships[k === 'drone' ? 'k_raider' : k], im = k === 'drone' ? drones() : A[k]; if (!im || (im instanceof HTMLImageElement && !ok(im))) return;
      const f = m?.frame ?? im.height; if (!m) frame = 0;   // a station is a single picture
      q.globalAlpha = alpha;
      q.drawImage(im, (((frame % 16) + 16) % 16) * f, 0, f, f, Math.round(x - f * sc / 2), Math.round(y - f * sc / 2), Math.round(f * sc), Math.round(f * sc));
      q.globalAlpha = 1;
    };
    const planet = (k: string, x: number, y: number, size: number, frame = 0) => {
      const im = A[k]; if (!ok(im)) return; const f = im.naturalHeight;
      q.drawImage(im, (frame % Math.floor(im.naturalWidth / f)) * f, 0, f, f, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    };
    const pic = (k: string, x: number, y: number, w: number, h: number, alpha = 1) => { const im = A[k]; if (!ok(im)) return; q.globalAlpha = alpha; q.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h)); q.globalAlpha = 1; };
    const disc = (x: number, y: number, r: number, c: string) => { q.fillStyle = c; q.beginPath(); q.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2); q.fill(); };
    const glow = (x: number, y: number, r: number, c: string, a: number) => {
      const gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      q.globalAlpha = a; q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2); q.globalAlpha = 1;
    };
    const beam = (x1: number, y1: number, x2: number, y2: number, c: string) => { q.strokeStyle = c; q.lineWidth = 1; q.beginPath(); q.moveTo(Math.round(x1), Math.round(y1)); q.lineTo(Math.round(x2), Math.round(y2)); q.stroke(); };
    const shade = (a: number, c = '0,0,0') => { if (a <= 0) return; q.fillStyle = `rgba(${c},${Math.min(1, a)})`; q.fillRect(0, 0, W, H); };
    const rnd = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

    // ---------------------------------------------------------------- crisp layer helpers (g, logical units under K)
    const text = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center', alpha = 1) => {
      g.globalAlpha = Math.max(0, Math.min(1, alpha)); g.font = `${size}px "Jersey 10", monospace`; g.textAlign = align; g.textBaseline = 'alphabetic';
      g.fillStyle = '#000'; g.fillText(s, x + 0.8, y + 0.8); g.fillStyle = col; g.fillText(s, x, y); g.globalAlpha = 1;
    };
    const wrapLines = (s: string, maxW: number, size: number) => {
      g.font = `${size}px "Jersey 10", monospace`; const out: string[] = []; let line = '';
      for (const w of s.split(' ')) { const tl = line ? line + ' ' + w : w; if (g.measureText(tl).width > maxW && line) { out.push(line); line = w; } else line = tl; }
      if (line) out.push(line); return out;
    };
    const narrate = (sh: Shot) => {
      if (!sh.lines.length) return;
      const full = sh.lines[0], n = Math.floor(Math.max(0, t - 0.5) * TYPE_CPS);
      const port = sh.who ? A['portrait_' + sh.who] : null;
      const bx = 10, tx = port ? bx + 64 : bx + 12, maxW = W - 20 - (tx - bx) - 12;
      // lay out the whole paragraph first, so words never jump between lines as they type in
      let size = 13, rows = wrapLines(full, maxW, size);
      while (rows.length > 7 && size > 10) { size--; rows = wrapLines(full, maxW, size); }
      const lh = size + 2, bh = Math.max(58, rows.length * lh + 14), by = H - bh - 8;
      g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(bx, by, W - 20, bh);
      g.strokeStyle = '#a87a2a'; g.lineWidth = 1.5; g.strokeRect(bx, by, W - 20, bh);
      if (port && ok(port)) {
        const talking = n < full.length, fr = talking ? [2, 3, 0, 3, 2][Math.floor(t * 9) % 5] : (t % 3.1 < 0.12 ? 1 : 0);
        g.imageSmoothingEnabled = false; g.fillStyle = '#05070c'; g.fillRect(bx + 6, by + 5, 48, 48);
        g.drawImage(port, fr * 64, 0, 64, 64, bx + 6, by + 5, 48, 48);
        g.strokeStyle = '#9db6ff'; g.strokeRect(bx + 6, by + 5, 48, 48);
      }
      let left = n;
      rows.forEach((l, i) => { if (left <= 0) return; text(l.slice(0, left), tx, by + 5 + size + i * lh, size, '#f5e6d0', 'left'); left -= l.length + 1; });
    };
    const heading = (sh: Shot) => {
      const a = Math.min(1, t / 1.2) * Math.min(1, (sh.dur - t) / 0.8);
      if (sh.year) text(sh.year, 14, 22, 12, '#ffcc66', 'left', a);
      if (sh.title) text(sh.title, 14, sh.year ? 40 : 24, 18, '#e0a63c', 'left', a);
    };

    // ---------------------------------------------------------------- the shots
    const scene = (sh: Shot) => {
      const n = sh.name;
      if (n === 'title') {
        sky(Math.min(1, t / 2));
        glow(W / 2, H / 2, 140, 'rgba(201,156,242,0.5)', 0.4 + 0.2 * Math.sin(t * 2));
      } else if (n === 'uespace') {
        sky();
        pic('menu_jupiter', W * 0.62 - t * 2, H * 0.12, 190, 190);
        for (let i = 0; i < 5; i++) {
          const x = -60 + ((t * (14 + i * 3) + i * 120) % (W + 120)), y = 70 + i * 34;
          ship(i % 2 ? 'c_freighter' : 'c_carrier', 0, x, y, i % 2 ? 1 : 0.8);
        }
        ship('c_starbase', 0, W * 0.2, H * 0.4, 1.4);
        pic('logo_uespace', W * 0.36 - 35, 22, 70, 70, Math.min(1, Math.max(0, (t - 1) / 1.5)));
      } else if (n === 'lab') {
        q.fillStyle = '#04060a'; q.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 16) { q.fillStyle = x % 32 ? '#0a1018' : '#0d1520'; q.fillRect(x, 0, 1, H); }
        for (let y = 20; y < H; y += 16) { q.fillStyle = '#0a1018'; q.fillRect(0, y, W, 1); }
        const cx = W * 0.62, cy = H * 0.42, p = 0.5 + 0.5 * Math.sin(t * 2.2);
        glow(cx, cy, 120, 'rgba(111,240,255,0.7)', 0.35 + p * 0.3);
        q.strokeStyle = '#2a4a5a'; for (let r = 30; r <= 54; r += 12) { q.beginPath(); q.arc(cx, cy, r, t * 0.4 * (r / 30), t * 0.4 * (r / 30) + 4.5); q.stroke(); }
        disc(cx, cy, 16, '#6ff0ff'); disc(cx, cy, 10, '#e8ffff');
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 + t * 0.6, r = 70 + rnd(i) * 40; q.fillStyle = i % 3 ? '#3a8ca0' : '#6ff0ff'; q.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.6), 1, 1); }
      } else if (n === 'heist') {
        sky();
        pic('menu_jupiter', W * 0.02 - 122, H * 0.5 - 122, 244, 244); planet('moon_ice', W * 0.2, H * 0.2, 44);   // Jupiter, and Ganymede above it
        const k = t / sh.dur, bx = W * 0.25 + k * W * 0.75, by = H * 0.42 - k * 30;
        for (let i = 1; i < 10; i++) { q.fillStyle = `rgba(157,182,255,${0.2 - i * 0.02})`; q.fillRect(Math.round(bx - 10 - i * 5), Math.round(by), 5, 1); }
        ship('f_blade2210', 0, bx, by, 1);
        for (let i = 0; i < 3; i++) {
          const ex = bx - 120 - i * 40 + Math.sin(t + i) * 6, ey = by + (i - 1) * 40;
          ship('c_minelayer', 0, ex, ey, 0.9);
          if ((t * 2 + i) % 1.6 < 0.2) beam(ex + 14, ey, bx - 20 + rnd(i + Math.floor(t)) * 30, by + (rnd(i * 3 + Math.floor(t * 2)) - 0.5) * 40, '#9db6ff');
        }
      } else if (n === 'fracture') {
        sky(0.6);
        const a = Math.min(1, t / 2);
        // the UE-Space mark splits down the middle and the halves drift apart and fade
        const lg = A.logo_uespace, cx = W / 2, cy = H * 0.18 + 35, sz = 70;
        if (ok(lg)) {
          const sp = Math.max(0, t - 1.5), gap = sp * sp * 4, tilt = sp * 0.05, a = Math.max(0, 1 - Math.max(0, t - 3) / 2.5);
          const shake = t > 1.2 && t < 1.6 ? Math.round((rnd(Math.floor(t * 40)) - 0.5) * 4) : 0;
          q.globalAlpha = a;
          for (const side of [-1, 1]) {
            q.save(); q.translate(cx + side * gap + shake, cy + gap * 0.3); q.rotate(side * tilt);
            q.beginPath();   // jagged crack down the centre
            if (side < 0) { q.moveTo(-sz / 2, -sz / 2); q.lineTo(2, -sz / 2); q.lineTo(-3, -12); q.lineTo(4, 4); q.lineTo(-2, 18); q.lineTo(3, sz / 2); q.lineTo(-sz / 2, sz / 2); }
            else { q.moveTo(sz / 2, -sz / 2); q.lineTo(2, -sz / 2); q.lineTo(-3, -12); q.lineTo(4, 4); q.lineTo(-2, 18); q.lineTo(3, sz / 2); q.lineTo(sz / 2, sz / 2); }
            q.closePath(); q.clip();
            q.drawImage(lg, -sz / 2, -sz / 2, sz, sz);
            q.restore();
          }
          if (t > 1.2 && t < 2.2) { q.fillStyle = '#ffd0c0'; for (let i = 0; i < 6; i++) q.fillRect(Math.round(cx + (rnd(i + 40) - 0.5) * 10 + (rnd(i) - 0.5) * gap * 3), Math.round(cy + (rnd(i + 7) - 0.5) * 60), 1, 1); }
          q.globalAlpha = 1;
        }
        if (t > 4) { pic('badge_mars', W * 0.22, H * 0.34, 64, 64, Math.min(1, (t - 4) / 1)); }
        if (t > 5.5) { pic('icon_post', W * 0.72, H * 0.34, 64, 64, Math.min(1, (t - 5.5) / 1)); }
        void a;
      } else if (n === 'echoes') {
        sky(0.8);
        for (let i = 0; i < 7; i++) {
          const x = W * (0.12 + i * 0.13), y = H * (0.3 + rnd(i) * 0.3) + Math.sin(t * 0.7 + i) * 4;
          ship(i % 3 === 0 ? 'c_minelayer' : 'c_freighter', 4 + i, x, y, 1, 0.75);
          if ((t * 1.3 + i * 0.7) % 3 < 1.2) { glow(x, y, 16, 'rgba(111,240,255,0.9)', 0.6); q.fillStyle = '#6ff0ff'; q.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2); }
        }
        if (t > sh.dur / 2) { const a = Math.min(1, (t - sh.dur / 2) / 1.5); glow(W / 2, H * 0.4, 90, 'rgba(111,240,255,0.6)', a * 0.5); }
      } else if (n === 'nyx') {
        sky();
        pic('menu_nebula', 0, 0, W, H, 0.5);
        const cx = W * 0.5, cy = H * 0.4, p = 0.5 + 0.5 * Math.sin(t * 3);
        glow(cx, cy, 110, 'rgba(201,156,242,0.9)', 0.4 + p * 0.4);
        q.fillStyle = '#c99cf2'; q.beginPath(); q.moveTo(cx, cy - 22); q.lineTo(cx + 12, cy); q.lineTo(cx, cy + 24); q.lineTo(cx - 12, cy); q.closePath(); q.fill();
        q.fillStyle = '#f2e6ff'; q.beginPath(); q.moveTo(cx, cy - 14); q.lineTo(cx + 5, cy); q.lineTo(cx, cy + 10); q.lineTo(cx - 5, cy); q.closePath(); q.fill();
        const n2 = Math.min(18, Math.floor(t * 2));
        for (let i = 0; i < n2; i++) {
          const a = i / 18 * Math.PI * 2 + t * 0.25, r = 70 + (i % 3) * 22;
          const x = cx + Math.cos(a) * r * 1.6, y = cy + Math.sin(a) * r * 0.7;
          ship('drone', Math.round((a / (Math.PI * 2)) * 16 + 4), x, y, 0.9);
          q.fillStyle = '#6ff0ff'; q.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      } else if (n === 'inferno') {
        sky();
        const sx = W + 30, sy = H * 0.45;
        glow(sx, sy, 230, 'rgba(255,190,90,0.95)', 0.8); disc(sx, sy, 95, '#ffd27a'); disc(sx, sy, 80, '#fff0c0');
        const k = Math.max(0, t - 4) / (sh.dur - 4);
        for (let i = 0; i < 22; i++) {
          const ox = W * 0.1 + rnd(i) * W * 0.35, oy = 40 + rnd(i + 9) * (H - 110);
          const x = ox + (sx - ox) * Math.min(1, k * (0.8 + rnd(i + 3) * 0.6)), y = oy + (sy - oy) * Math.min(1, k * (0.8 + rnd(i + 3) * 0.6));
          if (x > sx - 90) continue;
          ship('drone', 0, x, y, 0.7);
        }
        ship('c_escort', 0, W * 0.12, H * 0.2, 1.4);
        if (t < 4 && t % 0.5 < 0.25) { q.strokeStyle = '#ff9e5e'; for (let r = 8; r < 40; r += 10) { q.beginPath(); q.arc(W * 0.12 + 14, H * 0.2, r + (t * 30) % 10, -0.6, 0.6); q.stroke(); } }
        shade(Math.max(0, (t - (sh.dur - 2)) / 1.2), '255,240,200');
      } else if (n === 'quiet') {
        sky(0.7);
        planet('moon_ice', W * 0.5, H * 0.42, 70);
      } else if (n === 'callirrhoe') {
        sky();
        planet('moon_ice', W * 0.3, H * 1.0, 240);
        ship('n_post', 0, W * 0.3, H * 0.44, 1.6);
        const red = (t % 1.2) < 0.6;
        if (red) glow(W * 0.3, H * 0.44, 40, 'rgba(255,59,59,0.9)', 0.5);
        const k = Math.min(1, t / (sh.dur * 0.8));
        ship('drone', 8, W * 0.95 - k * W * 0.35, H * 0.28, 2.2);
        glow(W * 0.95 - k * W * 0.35, H * 0.28, 30, 'rgba(111,240,255,0.6)', 0.4);
        pic('badge_solancy', W - 70, 14, 50, 50, 0.85);
      } else if (n === 'vigil') {
        sky();
        planet('moon_ice', W * 0.72, H * 0.42, 140);
        const k = t / sh.dur;
        ship('c_science', 0, W * 0.1 + k * W * 0.45, H * 0.5, 1.4);
        if (t > sh.dur * 0.6) { const a = (t - sh.dur * 0.6) / (sh.dur * 0.4); glow(W * 0.72, H * 0.42, 80 + a * 60, 'rgba(255,255,255,0.9)', Math.max(0, 0.7 - a * 0.5)); }
      } else if (n === 'charon') {
        sky();
        planet('moon_ice', W * 0.5, H * 1.12, 340);
        const tx = W * 0.5, ty = H * 0.62;
        q.fillStyle = '#20182a'; q.fillRect(Math.round(tx - 14), Math.round(ty - 26), 28, 26);
        q.fillStyle = '#3a2a4a'; q.beginPath(); q.moveTo(tx - 20, ty - 26); q.lineTo(tx, ty - 46); q.lineTo(tx + 20, ty - 26); q.fill();
        const p = 0.5 + 0.5 * Math.sin(t * 4); glow(tx, ty - 30, 30, 'rgba(111,240,255,0.9)', 0.4 + p * 0.3);
        const ships: [string, number, number][] = [['c_escort', W * 0.22, H * 0.3], ['c_science', W * 0.75, H * 0.25], ['c_freighter', W * 0.5, H * 0.16]];
        ships.forEach(([k, x, y], i) => {
          ship(k, Math.round((Math.atan2(ty - 30 - y, tx - x) / (Math.PI * 2)) * 16), x, y, 1.2);
          if (t > 4 && (t * 3 + i) % 1.4 < 0.3) beam(x, y, tx + (rnd(i + Math.floor(t * 3)) - 0.5) * 16, ty - 30, i === 0 ? '#ff9e5e' : '#9db6ff');
        });
        if (t > sh.dur * 0.72) {
          const a = (t - sh.dur * 0.72) / (sh.dur * 0.28);
          const bm = A.boom; if (ok(bm)) { const f = bm.naturalHeight, fr = Math.min(6, Math.floor(a * 7)); q.drawImage(bm, fr * f, 0, f, f, Math.round(tx - 40), Math.round(ty - 70), 80, 80); }
          shade(Math.max(0, 0.9 - a * 1.5), '255,255,255');
        }
      } else if (n === 'end') {
        sky(Math.min(1, t / 3));
        if (t > 6) { const lg = A.logo_insignia; if (ok(lg)) { q.globalAlpha = Math.min(1, (t - 6) / 1.2); const lw = Math.min(W - 40, 320); q.drawImage(lg, Math.round(W / 2 - lw / 2), Math.round(H / 2 - lw * 160 / 390 / 2 - 14), lw, Math.round(lw * 160 / 390)); q.globalAlpha = 1; } }
      }
      // gentle fade in and out of every shot
      shade(1 - t / 0.6); shade((t - (sh.dur - 0.6)) / 0.6);
    };
    const overlay = (sh: Shot) => {
      heading(sh); narrate(sh);
      if (sh.name === 'title') {
        const a = Math.min(1, Math.max(0, (t - 0.8) / 1.2)) * Math.min(1, (sh.dur - t) / 0.8);
        text('THE LUMEN WARS', W / 2, H / 2 - 30, 16, '#9db6ff', 'center', a);
        text('WHAT CAME BEFORE', W / 2, H / 2 + 4, 34, '#ffcc66', 'center', a);
        text('from the novels The Marauder\'s Blade and Shadows of Callirrhoe by David Novak', W / 2, H / 2 + 30, 12, '#f5e6d0', 'center', a * 0.9);
      } else if (sh.name === 'end') {
        const a = Math.min(1, t / 1.5) * Math.min(1, (sh.dur - t) / 0.8);
        text('But echoes of Solace always remain…', W / 2, t < 6 ? H / 2 : 40, 22, '#c99cf2', 'center', t < 5.5 ? a : Math.min(a, 1 - (t - 5.5) / 0.6) + (t > 6.1 ? Math.min(1, (t - 6.1)) : 0));
        if (t > 7.4) text('2240 · TEN YEARS AFTER THE FINAL FALL OF SOLACE', W / 2, H - 40, 14, '#ffcc66', 'center', Math.min(1, (t - 7.4)) * a);
      }
    };
    const draw = () => {
      const sh = SHOTS[shot]; if (!sh) return;
      q.setTransform(1, 0, 0, 1, 0, 0); q.imageSmoothingEnabled = false; q.globalAlpha = 1;
      scene(sh);
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1;
      g.drawImage(lo, 0, 0, W, H, 0, 0, cv.width, cv.height);
      g.setTransform(K, 0, 0, K, 0, 0);
      overlay(sh);
    };
    let warned = false;
    const step = (now: number) => {
      if (done) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; t += dt;
      if (t >= SHOTS[shot].dur) nextShot();
      if (done) return;
      try { draw(); } catch (err) { if (!warned) { warned = true; console.warn('history draw', err); } }
    };
    const loop = () => { step(performance.now()); if (!done) raf = requestAnimationFrame(loop); };
    root.classList.add('show');
    begin(0);
    last = performance.now();
    raf = requestAnimationFrame(loop);
    timer = window.setInterval(() => { if (performance.now() - last > 120) step(performance.now()); }, 50);
  });
}
