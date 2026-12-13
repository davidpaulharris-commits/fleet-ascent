// Title screen intro, shown once when the game first opens: out of the dark, the logo's three ships
// fly up into the badge, then the logo fades in around them and PRESS START appears (the trailer's ending).
// Drawn on a canvas over the title screen, lined up with the real logo image. A click or key skips it.
import { ASSETS, META } from '../assets';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const eout = (k: number) => 1 - Math.pow(1 - clamp(k), 3);
const UP = 12;   // sprite frame facing up
// the three ships, in the logo's own pixels (390 x 160): sprite, centre x, centre y, final scale (x logo scale), delay
const FLEET: [string, number, number, number, number][] = [
  ['c_cruiser', 195, 34, 0.61, 0], ['c_escort', 176, 54, 0.72, 0.25], ['c_escort', 212, 54, 0.72, 0.25],
];
const FLY = 2.7, LOGO_IN = 2.5, LOGO_LEN = 0.9, PRESS_IN = 3.5, END = 4.1;

export class LogoIntro {
  playing = false;
  private cv: HTMLCanvasElement; private g: CanvasRenderingContext2D;
  private logo: HTMLElement; private press: HTMLElement; private screen: HTMLElement;
  private img: Record<string, HTMLImageElement> = {};
  private stars: { x: number; y: number; b: number }[] = [];
  private t0 = 0; private raf = 0;
  private done: () => void = () => {};

  constructor(screen: HTMLElement) {
    this.screen = screen;
    this.cv = document.createElement('canvas');
    this.cv.className = 'introCv';
    this.cv.setAttribute('aria-hidden', 'true');
    screen.appendChild(this.cv);
    this.g = this.cv.getContext('2d')!;
    this.logo = screen.querySelector('.biglogo')!;
    this.press = screen.querySelector('.press')!;
  }

  /** Plays the intro; resolves when it ends or is skipped. */
  play(): Promise<void> {
    return new Promise(res => {
      this.done = res;
      this.playing = true;
      this.screen.classList.add('intro');
      this.logo.style.opacity = '0'; this.press.style.opacity = '0';
      let left = 2;
      for (const k of ['c_cruiser', 'c_escort']) {
        const im = new Image(); im.onload = im.onerror = () => { if (--left === 0) this.begin(); }; im.src = ASSETS[k]; this.img[k] = im;
      }
    });
  }

  /** Jump to the finished title screen. */
  skip() { if (this.playing) this.finish(); }

  private begin() {
    if (!this.playing) return;
    this.t0 = performance.now();
    const loop = () => {
      if (!this.playing) return;
      const t = (performance.now() - this.t0) / 1000;
      this.draw(t);
      if (t >= END) { this.finish(); return; }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private finish() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.cv.remove();
    this.screen.classList.remove('intro');
    this.logo.style.opacity = ''; this.press.style.opacity = '';
    this.done();
  }

  private size() {
    const W = window.innerWidth, H = window.innerHeight;
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W; this.cv.height = H;
      this.stars = Array.from({ length: Math.round(W * H / 2600) }, () => ({ x: Math.random() * W, y: Math.random() * H, b: Math.random() }));
    }
    return { W, H };
  }

  private draw(t: number) {
    const { W, H } = this.size(), g = this.g;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    const logoA = clamp((t - LOGO_IN) / LOGO_LEN);
    // the dark: deep space and its stars, lifting as the logo arrives to show the station behind
    const veil = 1 - clamp((t - LOGO_IN) / 1.2);
    g.fillStyle = `rgba(3,4,10,${veil})`; g.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      g.fillStyle = s.b > 0.85 ? '#ffffff' : s.b > 0.5 ? '#8a8ab8' : '#34345e';
      g.globalAlpha = veil * clamp(t / 0.8);
      const y = (s.y + t * (8 + s.b * 30)) % H;   // drifting down: the fleet is climbing
      g.fillRect(Math.round(s.x), Math.round(y), s.b > 0.85 ? 2 : 1, s.b > 0.85 ? 2 : 1);
    }
    g.globalAlpha = 1;
    this.logo.style.opacity = String(logoA);
    this.press.style.opacity = String(clamp((t - PRESS_IN) / 0.4));
    // where the real logo sits on screen
    const r = this.logo.getBoundingClientRect();
    const sc = r.width / 390, lx = r.left, ly = r.top;
    for (const [key, bx, by, s1, lag] of FLEET) {
      const im = this.img[key]; if (!im?.width) continue;
      const f = META.ships[key].frame;
      const q = eout((t - lag) / FLY);
      const tx = lx + bx * sc, ty = ly + by * sc;
      const x = W / 2 + (tx - W / 2) * (0.35 + 0.65 * q), y = H + 0.24 * H + (ty - H - 0.24 * H) * q;
      const end = s1 * sc, start = end * 3.2, scl = start + (end - start) * q;
      const a = 1 - logoA;
      // engine trail
      const len = 0.3 * H * (1 - q * 0.6), tw = f * scl * 0.25;
      const gr = g.createLinearGradient(x, y, x, y + len);
      gr.addColorStop(0, 'rgba(140,200,255,0.9)'); gr.addColorStop(1, 'rgba(140,200,255,0)');
      g.globalAlpha = 0.5 * a; g.fillStyle = gr; g.fillRect(x - tw / 2, y + f * scl * 0.3, tw, len);
      g.globalAlpha = a;
      const sz = Math.round(f * scl);
      g.drawImage(im, UP * f, 0, f, f, Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
    }
    // a soft flash as the ships lock into the badge
    const fl = clamp(0.14 - Math.abs(t - 2.85) * 0.35);
    if (fl > 0) { g.globalAlpha = fl; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
    g.globalAlpha = 1;
  }
}
