// Animated menu background: Olympus Station traffic. Ships undock and dock, shuttles run to the planet,
// and now and then a carrier group flies past. Plain 2D canvas, drawn at a chunky pixel scale.
import { ASSETS } from '../assets';

const TAU = Math.PI * 2, SPIN = TAU / 240;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const ART: Record<string, string> = {
  nebula: 'menu_nebula', planet: 'menu_earth', moon: 'menu_luna', station: 'menu_olympus', carrier: 'c_carrier', cruiser: 'c_cruiser',
  escort: 'c_escort', fighter: 'c_fighter', freighter: 'c_freighter', colony: 'c_colony', hospital: 'c_hospital', science: 'c_science',
  kraider: 'k_raider', mfreighter: 'm_freighter', mescort: 'm_escort',
};

/** Everything that changes with the menu theme: the art behind the menus, who flies past, and the colours of their lights. */
interface Sky {
  art: Record<string, string>; fill: string; sx: number; sy: number; ports: { n: number; a0: number; r: number; out: number };
  out: string[]; in: string[]; run: string[]; back: string; big: string; mate: string;
  port: string; portOff: string; beam: string; trail: [string, string]; far: string[]; stars: [string, string, string];
}
export type MenuTheme = 'uesc' | 'kharr' | 'mars';
const SKIES: Record<MenuTheme, Sky> = {
  // Earth and the Moon, with Olympus Station in high orbit
  uesc: {
    art: ART, fill: '#05030c', sx: 0.47, sy: 0.47, ports: { n: 4, a0: TAU / 8, r: 65, out: 84 },
    out: ['escort', 'escort', 'cruiser', 'science', 'hospital'], in: ['escort', 'cruiser', 'freighter', 'colony', 'mfreighter'], run: ['freighter', 'colony'], back: 'freighter', big: 'carrier', mate: 'cruiser',
    port: '#9db6ff', portOff: '#2a2040', beam: '#c99cf2', trail: ['#9de8ff', '#3d6be0'], far: ['#9de8ff', '#ffd27a', '#c99cf2', '#7dff7a', '#ff9e5e'], stars: ['#34345e', '#8a8ab8', '#ffffff'],
  },
  // Khar'Tuun under the red star Vharos, its moons Ossa and Rhel, and a Dominion starbase
  kharr: {
    art: { nebula: 'menu_embers', planet: 'menu_khartuun', moon: 'menu_ossa', moon2: 'menu_rhel', sun: 'menu_vharos', station: 'k_starbase', carrier: 'k_carrier', dread: 'k_dread', cruiser: 'k_warbird', escort: 'k_raider', fighter: 'k_fighter', freighter: 'k_freighter', colony: 'k_colony' },
    fill: '#060304', sx: 0.36, sy: 0.7, ports: { n: 3, a0: -TAU / 4 - 0.12, r: 40, out: 62 },
    out: ['escort', 'escort', 'escort', 'cruiser', 'cruiser'], in: ['escort', 'cruiser', 'freighter', 'colony'], run: ['freighter', 'colony'], back: 'freighter', big: 'dread|carrier', mate: 'cruiser',
    port: '#8dff6a', portOff: '#16301a', beam: '#7dff5a', trail: ['#b6ff8a', '#2f9a2c'], far: ['#8dff6a', '#7dff5a', '#ff9e5e', '#e6c48a'], stars: ['#4a2a2a', '#a88078', '#ffeede'],
  },
  // Mars and the Valles Rift, its moons Phobos and Deimos, a small far sun with Earth beside it, and Tharsis Dock
  mars: {
    art: { nebula: 'menu_dust', planet: 'menu_mars', moon: 'menu_phobos', moon2: 'menu_deimos', sun: 'menu_sol', station: 'm_starbase', carrier: 'm_carrier', cruiser: 'm_cruiser', frigate: 'm_frigate', escort: 'm_escort', fighter: 'm_fighter', freighter: 'm_freighter', colony: 'm_colony', hospital: 'm_hospital' },
    fill: '#070406', sx: 0.38, sy: 0.7, ports: { n: 4, a0: 0, r: 46, out: 64 },
    out: ['escort', 'escort', 'cruiser', 'frigate', 'hospital'], in: ['escort', 'cruiser', 'freighter', 'freighter', 'colony'], run: ['freighter', 'colony'], back: 'freighter', big: 'carrier', mate: 'frigate',
    port: '#ffd27a', portOff: '#4a2010', beam: '#ffb868', trail: ['#ffd9a0', '#d9622a'], far: ['#ffb868', '#ffd27a', '#9de8ff', '#ff8a4a'], stars: ['#46302a', '#a88c78', '#fff2e0'],
  },
};

interface Way { x: number; y: number; r?: number; stop?: boolean; fade?: number }
interface Ship {
  im: HTMLImageElement; S: number; x: number; y: number; vx: number; vy: number; ang: number; route: Way[]; alpha: number; fadeIn: number; fadeOut: number;
  trail: { x: number; y: number }[]; tt: number; maxv: number; acc: number; big?: boolean; dead?: boolean; beam?: { x: number; y: number };
  wing?: { ph: number; r: number; w: number }[];
}

export class MenuBg {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private img: Record<string, HTMLImageElement> = {};
  private W = 0; private H = 0; private px = 3;
  private st = { x: 0, y: 0 }; private pl = { x: 0, y: 0, r: 120 };
  private stars: { x: number; y: number; v: number; c: string }[] = [];
  private ships: Ship[] = []; private far: { x: number; y: number; v: number; c: string }[] = [];
  private rot = 0;   // the station turns slowly, once in about four minutes
  private t = 0; private next = 1; private nextFly = 2; private nextFar = 1;
  private raf = 0; private running = false; private ready = false; private last = 0;

  private sky: Sky = SKIES.uesc;

  constructor(cv: HTMLCanvasElement, theme: MenuTheme = 'uesc') {
    this.cv = cv;
    this.g = cv.getContext('2d')!;
    this.setTheme(theme);
    window.addEventListener('resize', () => { if (this.ready) this.layout(); });
  }

  /** Swap the whole backdrop. The old one stays up until the new pictures are in, so there is no blank frame. */
  setTheme(theme: MenuTheme) {
    const sky = SKIES[theme], img: Record<string, HTMLImageElement> = {};
    if (this.want === theme) return;
    this.want = theme;
    let left = Object.keys(sky.art).length;
    for (const [k, a] of Object.entries(sky.art)) {
      const im = new Image();
      im.onload = im.onerror = () => { if (--left === 0 && this.want === theme) { this.sky = sky; this.img = img; this.ready = true; this.layout(); } };
      im.src = ASSETS[a];
      img[k] = im;
    }
  }
  private want: MenuTheme | '' = '';

  /** On the start screen the station waits low on the left, clear of the logo; it glides to its place when the menu opens. */
  setFront(on: boolean) {
    if (this.front === on) return;
    this.front = on;
    if (this.ready) this.goal = this.spot();
  }
  private front = false; private goal = { x: 0, y: 0 };
  private spot() {
    const W = this.W, H = this.H, tall = H > W, f = this.front && !tall;
    return { x: Math.round(W * (tall ? 0.36 : f ? 0.16 : this.sky.sx)), y: Math.round(H * (tall ? 0.62 : f ? 0.67 : this.sky.sy)) };
  }

  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.ready && this.W) { this.update(dt); this.draw(); }
    this.raf = requestAnimationFrame(this.loop);
  };

  private layout() {
    const c = this.cv;
    this.px = window.innerWidth < 700 ? 2 : 3;
    const W = Math.max(80, Math.round(window.innerWidth / this.px)), H = Math.max(80, Math.round(window.innerHeight / this.px));
    c.width = W; c.height = H; this.W = W; this.H = H;
    this.g.imageSmoothingEnabled = false;
    const tall = H > W;
    this.goal = this.spot(); this.st = { ...this.goal };
    this.pl = { x: Math.round(W * (tall ? 0.95 : 0.88)), y: Math.round(H * (tall ? 0.98 : 1.0)), r: 120 };
    this.stars = [];
    for (const [per, v, c2] of [[260, 1.5, this.sky.stars[0]], [700, 3.5, this.sky.stars[1]], [2400, 7, this.sky.stars[2]]] as [number, number, string][]) {
      const n = Math.round(W * H / per);
      for (let j = 0; j < n; j++) this.stars.push({ x: rnd(0, W), y: rnd(0, H), v, c: c2 });
    }
    this.ships = []; this.far = [];
    this.spawn('undock'); this.spawn('dock'); this.spawn('shuttle');
  }

  private port(i: number) { const o = this.sky.ports, a = i * TAU / o.n + o.a0 + this.rot; return { x: this.st.x + Math.cos(a) * o.r, y: this.st.y + Math.sin(a) * o.r, a }; }
  private edge(): Way {
    const W = this.W, H = this.H, s = Math.floor(rnd(0, 3));
    if (s === 0) return { x: -30, y: rnd(H * 0.1, H * 0.7) };
    if (s === 1) return { x: rnd(W * 0.05, W * 0.6), y: -30 };
    return { x: W + 30, y: rnd(H * 0.05, H * 0.45) };
  }
  private make(kind: string, x: number, y: number, route: Way[], o: Partial<Ship>) {
    const im = this.img[kind];
    const s: Ship = { im, S: im.height || 24, x, y, vx: 0, vy: 0, ang: 0, route, alpha: 1, fadeIn: 0, fadeOut: 0, trail: [], tt: 0, maxv: 14, acc: 8, ...o };
    this.ships.push(s);
    return s;
  }
  private spawn(ev: string) {
    const sky = this.sky, far = sky.ports.out, any = () => this.port(Math.floor(rnd(0, sky.ports.n)));
    if (ev === 'undock') {
      const p = any();
      const e = Math.random() < 0.35 ? { x: this.pl.x - rnd(40, 90), y: this.pl.y - this.pl.r * 0.82, fade: 1.6 } : this.edge();
      this.make(pick(sky.out), p.x, p.y, [{ x: this.st.x + Math.cos(p.a) * far, y: this.st.y + Math.sin(p.a) * far, r: 6 }, e],
        { alpha: 0, fadeIn: 1.2, vx: Math.cos(p.a) * 3, vy: Math.sin(p.a) * 3, maxv: rnd(12, 20), acc: rnd(5, 9) });
    } else if (ev === 'dock') {
      const p = any(), e = this.edge();
      const s = this.make(pick(sky.in), e.x, e.y,
        [{ x: this.st.x + Math.cos(p.a) * (far + 2), y: this.st.y + Math.sin(p.a) * (far + 2), r: 6 }, { x: p.x, y: p.y, stop: true, fade: 1.0, r: 3 }],
        { maxv: rnd(12, 18), acc: rnd(5, 8), beam: p });
      const a0 = Math.atan2(this.st.y - e.y, this.st.x - e.x); s.vx = Math.cos(a0) * 12; s.vy = Math.sin(a0) * 12;
    } else if (ev === 'shuttle') {
      const p = this.port(Math.random() < 0.5 ? 0 : sky.ports.n - 1);
      const limb = { x: this.pl.x - rnd(50, 100), y: this.pl.y - this.pl.r * 0.78 };
      if (Math.random() < 0.5) this.make(pick(sky.run), p.x, p.y, [{ x: this.st.x + Math.cos(p.a) * (far - 2), y: this.st.y + Math.sin(p.a) * (far - 2), r: 6 }, { x: limb.x, y: limb.y, fade: 1.8, r: 8 }], { alpha: 0, fadeIn: 1.2, maxv: 10, acc: 4 });
      else this.make(sky.back, limb.x, limb.y, [{ x: this.st.x + Math.cos(p.a) * (far - 2), y: this.st.y + Math.sin(p.a) * (far - 2), r: 6 }, { x: p.x, y: p.y, stop: true, fade: 1.0, r: 3 }], { alpha: 0, fadeIn: 2, maxv: 10, acc: 4, beam: p, vx: -2, vy: -3 });
    } else if (ev === 'flypast') {
      const ltr = Math.random() < 0.5, y = rnd(this.H * 0.16, this.H * 0.4);
      const s = this.make(pick(sky.big.split('|')), ltr ? -60 : this.W + 60, y, [{ x: ltr ? this.W + 90 : -90, y: y + rnd(-14, 14) }], { maxv: 5, acc: 2, vx: ltr ? 5 : -5, big: true });
      s.wing = [];
      for (let i = 0; i < 4; i++) s.wing.push({ ph: i * TAU / 4, r: rnd(24, 34), w: rnd(0.9, 1.3) * (i % 2 ? 1 : -1) });
      this.make(sky.mate, s.x + (ltr ? -46 : 46), y + 16, [{ x: ltr ? this.W + 60 : -60, y: y + 16 }], { maxv: 5, acc: 2, vx: ltr ? 5 : -5 });
    }
  }
  private update(dt: number) {
    const W = this.W, H = this.H;
    this.t += dt;
    const turn = dt * SPIN, ct = Math.cos(turn), sn = Math.sin(turn);
    this.rot = (this.rot + turn) % TAU;
    for (const s of this.ships) if (s.beam) for (const p of [s.beam, ...s.route]) {   // ships on their way in follow their port round
      const dx = p.x - this.st.x, dy = p.y - this.st.y;
      p.x = this.st.x + dx * ct - dy * sn; p.y = this.st.y + dx * sn + dy * ct;
    }
    const mx = this.goal.x - this.st.x, my = this.goal.y - this.st.y;
    if (mx || my) {   // the station glides, and the ships around it keep their places
      const k = Math.hypot(mx, my) < 0.5 ? 1 : Math.min(1, dt * 2.4), ox = mx * k, oy = my * k;
      this.st.x += ox; this.st.y += oy;
      for (const s of this.ships) {
        s.x += ox; s.y += oy;
        for (const w of s.route) { w.x += ox; w.y += oy; }
        for (const q of s.trail) { q.x += ox; q.y += oy; }
        if (s.beam) { s.beam.x += ox; s.beam.y += oy; }
      }
    }
    for (const st of this.stars) { st.x -= st.v * dt; if (st.x < 0) { st.x += W; st.y = rnd(0, H); } }
    this.next -= dt; this.nextFly -= dt; this.nextFar -= dt;
    if (this.next <= 0 && this.ships.length < 9) { this.spawn(pick(['undock', 'undock', 'dock', 'dock', 'shuttle'])); this.next = rnd(2.5, 5); }
    if (this.nextFly <= 0 && !this.ships.some(s => s.big)) { this.spawn('flypast'); this.nextFly = rnd(25, 45); }
    if (this.nextFar <= 0) {
      const ltr = Math.random() < 0.5;
      this.far.push({ x: ltr ? -10 : W + 10, y: rnd(H * 0.05, H * 0.55), v: (ltr ? 1 : -1) * rnd(25, 45), c: pick(this.sky.far) });
      this.nextFar = rnd(1.5, 4);
    }
    this.far = this.far.filter(f => { f.x += f.v * dt; return f.x > -30 && f.x < W + 30; });
    for (const s of this.ships) {
      if (s.fadeIn > 0) { s.alpha = Math.min(1, s.alpha + dt / s.fadeIn); if (s.alpha >= 1) s.fadeIn = 0; }
      if (s.route.length) {
        const wp = s.route[0], dx = wp.x - s.x, dy = wp.y - s.y, d = Math.hypot(dx, dy) || 1;
        const want = wp.stop ? Math.min(s.maxv, d * 0.5 + 1.5) : s.maxv;
        let ax = dx / d * want - s.vx, ay = dy / d * want - s.vy;
        const al = Math.hypot(ax, ay), lim = s.acc * dt;
        if (al > lim) { ax *= lim / al; ay *= lim / al; }
        s.vx += ax; s.vy += ay;
        if (d < (wp.r || 6)) { s.route.shift(); if (wp.fade) s.fadeOut = wp.fade; }
      }
      if (s.fadeOut) { s.alpha -= dt / s.fadeOut; s.vx *= 0.97; s.vy *= 0.97; if (s.alpha <= 0) s.dead = true; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (Math.hypot(s.vx, s.vy) > 0.6) s.ang = Math.atan2(s.vy, s.vx);
      s.tt += dt;
      if (s.tt > 0.12) { s.tt = 0; s.trail.unshift({ x: s.x - Math.cos(s.ang) * s.S * 0.36, y: s.y - Math.sin(s.ang) * s.S * 0.36 }); if (s.trail.length > (s.big ? 14 : 9)) s.trail.pop(); }
      if (s.x < -140 || s.x > W + 140 || s.y < -140 || s.y > H + 140) s.dead = true;
    }
    this.ships = this.ships.filter(s => !s.dead);
  }
  private frame(ang: number) { return ((Math.round(ang / (TAU / 16)) % 16) + 16) % 16; }
  private sprite(im: HTMLImageElement, f: number, x: number, y: number) {
    const S = im.height;
    if (S) this.g.drawImage(im, f * S, 0, S, S, Math.round(x - S / 2), Math.round(y - S / 2), S, S);
  }
  private draw() {
    const g = this.g, W = this.W, H = this.H, im = this.img, t = this.t;
    const nb = im.nebula, sc = Math.max((W + 14) / (nb.width || 1), H / (nb.height || 1));
    g.globalAlpha = 1;
    g.fillStyle = this.sky.fill; g.fillRect(0, 0, W, H);
    if (nb.width) g.drawImage(nb, Math.round((W - nb.width * sc) / 2 + Math.sin(t * 0.03) * 6), Math.round((H - nb.height * sc) / 2), Math.round(nb.width * sc), Math.round(nb.height * sc));
    for (const st of this.stars) { g.fillStyle = st.c; g.fillRect(Math.round(st.x), Math.round(st.y), 1, 1); }
    for (const q of this.far) {
      g.fillStyle = '#ffffff'; g.fillRect(Math.round(q.x), Math.round(q.y), 1, 1);
      g.fillStyle = q.c;
      for (let k = 1; k < 8; k++) if ((k + Math.round(q.x)) % 2 === 0 || k < 3) g.fillRect(Math.round(q.x - Math.sign(q.v) * k), Math.round(q.y), 1, 1);
    }
    // a sun, where the theme has one: it breathes slowly
    const sun = im.sun;
    if (sun?.width) {
      const sx = Math.round(W * 0.62), sy = Math.round(H * 0.15);
      g.globalAlpha = 0.86 + Math.sin(t * 0.9) * 0.14;
      g.drawImage(sun, sx - sun.width / 2, sy - sun.height / 2);
      g.globalAlpha = 1;
    }
    const rh = im.moon2, ra = t * -0.04 + 2;
    if (rh?.width) g.drawImage(rh, Math.round(W * 0.93 + Math.cos(ra) * 12 - rh.width / 2), Math.round(H * 0.3 + Math.sin(ra) * 5 - rh.height / 2));
    const eu = im.moon, ea = t * 0.025;
    if (eu.width) g.drawImage(eu, Math.round(W * (sun ? 0.78 : 0.66) + Math.cos(ea) * 18 - eu.width / 2), Math.round(H * (sun ? 0.36 : 0.2) + Math.sin(ea) * 6 - eu.height / 2));
    const jp = im.planet;
    if (jp.width) g.drawImage(jp, Math.round(this.pl.x - jp.width / 2), Math.round(this.pl.y - jp.height / 2));
    const sb = im.station;
    if (sb.width) {
      g.save();
      g.translate(Math.round(this.st.x), Math.round(this.st.y)); g.rotate(this.rot);
      g.drawImage(sb, -sb.width / 2, -sb.height / 2);
      g.restore();
    }
    for (let p = 0; p < this.sky.ports.n; p++) {
      const pt = this.port(p), on = Math.floor(t * 1.6 + p * 0.5) % 2 === 0;
      g.fillStyle = on ? this.sky.port : this.sky.portOff;
      g.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 1);
    }
    for (const s of this.ships) {
      g.globalAlpha = Math.max(0, Math.min(1, s.alpha));
      if (s.beam && s.route.length && s.route[s.route.length - 1].stop) {
        const bx = s.beam.x, by = s.beam.y, dx = s.x - bx, dy = s.y - by, L = Math.hypot(dx, dy);
        if (L < 70) { g.fillStyle = this.sky.beam; for (let b = 2; b < L; b += 3) g.fillRect(Math.round(bx + dx * b / L), Math.round(by + dy * b / L), 1, 1); }
      }
      s.trail.forEach((p, j) => {
        if ((j + Math.floor(t * 8)) % 3 === 2 && j > 1) return;
        g.fillStyle = this.sky.trail[j < 3 ? 0 : 1];
        g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      });
      this.sprite(s.im, this.frame(s.ang), s.x, s.y);
      if (s.wing) for (const wg of s.wing) {
        const a = t * wg.w + wg.ph, fx = s.x + Math.cos(a) * wg.r, fy = s.y + Math.sin(a) * wg.r * 0.55;
        const ta = a + (wg.w > 0 ? TAU / 4 : -TAU / 4);
        this.sprite(im.fighter, this.frame(Math.atan2(Math.sin(ta) * 0.55, Math.cos(ta))), fx, fy);
      }
    }
    g.globalAlpha = 1;
  }
}
