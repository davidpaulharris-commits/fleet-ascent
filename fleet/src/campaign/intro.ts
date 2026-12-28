// The episode opening, in the style of a classic TV space drama: a cold open with the commander's log,
// the theme and main titles with the hero ship sweeping past, the cast credits, then the episode card.
// Drawn on a small canvas (270 px tall) and scaled up with chunky pixels. Skippable at any point.
import { ASSETS, META } from '../assets';
import { audio } from '../audio/audio';
import { DEFS } from '../game/data';
import { drawBackdrop, type Backdrop } from './ui';
import type { MusicKind } from '../audio/audio';

const H = 270;
const img = (k: string) => { const i = new Image(); i.src = ASSETS[k]; return i; };
// An image is safe to draw only once it has decoded with a real size; a broken one reports complete too.
const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

interface Shot { name: string; dur: number }

/** One chapter's opening titles: the cold open, the title sweep, the cast and ships, the episode card. */
interface Credit { port: string; role: string; name: string; line: string; starring?: boolean }
interface ShipCredit { key: string; name: string; sub: string; rows: string[]; tag: string }
interface Titles {
  n: number; word: string; mission: string; chapter: string; episode: string;
  place: string; log: string[]; fleet: [string, number][]; hero: string;
  cast: Credit[]; ships: ShipCredit[];
  // a chapter told from another side gets its own look: log heading, narrator, badge, theme, colours and cold-open backdrop
  logLabel?: string; lead?: string; badge?: string; theme?: MusicKind; accent?: string; gold?: string; frame?: string; bg?: Backdrop; station?: [number, number];
}
export const TITLES: Record<number, Titles> = {
  1: {
    n: 1, word: 'O N E', mission: '1.01', chapter: 'SHINING FLEET', episode: 'FIRST COMMAND',
    place: 'UESC RESOLUTE · DEPARTING OLYMPUS STATION',
    log: [
      'Commander\'s log, Solar date 2240.112.',
      'Thirty years after the Solace crisis, the lanes between the worlds are busy again. Helite fuels every one of them. Lumen is the promise.',
      'Today I take command of the UESC Resolute. A Lancer-class cruiser, a hundred and twenty crew, and a name to live up to.',
    ],
    station: [74, 84],
    fleet: [['c_cruiser', 2], ['c_escort', 1.4], ['c_escort', 1.4]], hero: 'hero_resolute',
    cast: [
      { port: 'portrait_calder', role: 'COMMANDER', name: 'ASH CALDER', line: 'Captain of the Resolute. Top of his class.', starring: true },
      { port: 'portrait_hale', role: 'FLEET ADMIRAL', name: 'CORWEN HALE', line: 'Commander of the UESC. Architect of Lumen.' },
    ],
    ships: [{ key: 'c_cruiser', name: 'UESC RESOLUTE', sub: 'LANCER-CLASS CRUISER · HULL NUMBER UC-114', rows: [], tag: 'The pride of the fleet' }],
  },
  2: {
    n: 2, word: 'T W O', mission: '2.01', chapter: 'FIRST CONTACT', episode: 'ENVOY',
    place: 'UESC RESOLUTE · OUTBOUND FOR NYX POINT', bg: 'outbound',
    log: [
      'Commander\'s log, Solar date 2240.201.',
      'Beyond Neptune, past the last beacon, someone has been waiting for us. They call themselves the Kharr.',
      'The Council wants a handshake. The Admiral wants the Lumen. I want to bring everyone home.',
    ],
    fleet: [['c_cruiser', 2], ['c_aurora', 1.6], ['c_escort', 1.4]], hero: 'c_aurora',
    cast: [
      { port: 'portrait_calder', role: 'COMMANDER', name: 'ASH CALDER', line: 'Captain of the Resolute. Sent to make first contact.', starring: true },
      { port: 'portrait_hale', role: 'FLEET ADMIRAL', name: 'CORWEN HALE', line: 'He hears something in the Lumen.' },
      { port: 'portrait_korrath', role: 'THANE OF THE KHARR', name: 'KORRATH', line: 'Keeper of the Heart. He remembers.' },
      { port: 'portrait_osei', role: 'AMBASSADOR', name: 'AMARA OSEI', line: 'Solar Council envoy. Words before weapons.' },
      { port: 'portrait_cyrene', role: 'SNN REPORTER', name: 'CYRENE JOO JOO JAMOON', line: 'Solar News Network. Always first on the scene.' },
    ],
    ships: [
      { key: 'c_cruiser', name: 'UESC RESOLUTE', sub: 'LANCER-CLASS CRUISER · HULL NUMBER UC-114', rows: [], tag: 'The pride of the fleet' },
      { key: 'c_aurora', name: 'UESC WILDFIRE', sub: 'AURORA-CLASS PROTOTYPE · LUMEN DRIVE', rows: ['The first ship with a Lumen core', 'Faster than any ship has ever flown', 'Her core sings'], tag: 'The future of the fleet' },
    ],
  },
};
TITLES[3] = {
  n: 3, word: 'T H R E E', mission: '3.01', chapter: 'GRAVE-ROBBERS', episode: 'THE KEEPER\'S WATCH',
  place: 'ANCESTOR\'S OATH · HIGH ORBIT OF KHAR\'TUUN · VHAROS SYSTEM',
  logLabel: 'THANE\'S LOG', lead: 'portrait_korrath', badge: 'badge_kharr', theme: 'cine_kharr',
  accent: '#e8c060', gold: '#ff6a4a', frame: '#c84a3a', bg: 'khartuun', station: [62, 84],
  log: [
    'Thane\'s log. The forty-first winter of my watch.',
    'The humans call us raiders. Through the gate at Nyx they come with drills, to dig at the bones of our ancestors.',
    'I took their envoy\'s hand. Their new ship fired on mine. Now I will show them what the Kharr remember.',
  ],
  fleet: [['k_dread', 2], ['k_warbird', 1.4], ['k_raider', 1.3]], hero: 'k_dread',
  cast: [
    { port: 'portrait_korrath', role: 'THANE OF THE KHARR', name: 'KORRATH', line: 'Keeper of the Heart. He remembers.', starring: true },
    { port: 'portrait_vessa', role: 'FIRST OFFICER', name: 'ARKH VESSA', line: 'His blade, his conscience, his friend.' },
    { port: 'portrait_keeper', role: 'KEEPERS OF THE HEART', name: 'THE ELDEST KEEPER', line: 'Older than the stones. She hears the Heart.' },
    { port: 'portrait_hale', role: 'FLEET ADMIRAL', name: 'CORWEN HALE', line: 'He wants the Heart. He has always wanted it.' },
    { port: 'portrait_cantor', role: 'THE SOLANCY', name: 'THE CANTOR', line: 'Something else is listening.' },
  ],
  ships: [
    { key: 'k_dread', name: 'ANCESTOR\'S OATH', sub: 'VORKHAN-CLASS DREADNOUGHT · FLAGSHIP OF THE THANE', rows: ['Forged on Ossa, the bone-white moon', 'Carries the War Cry', 'Never once retreated'], tag: 'The pride of the Dominion' },
    { key: 's_litany', name: 'UNKNOWN CONTACT', sub: 'SOLANCY · CLASS UNKNOWN', rows: ['No crew', 'No registry', 'Seen where the Lumen is'], tag: 'Something is harvesting the shards' },
  ],
};
TITLES[4] = {
  n: 4, word: 'F O U R', mission: '4.01', chapter: 'FREE MARS', episode: 'RUNNING RED',
  place: 'OMU VALLES · HIGH ORBIT OF MARS · PORT HELIOS',
  logLabel: 'COMMODORE\'S LOG', lead: 'portrait_vantor', badge: 'badge_mars', theme: 'martian',
  accent: '#ff9e5e', gold: '#f0c868', frame: '#e8703a', bg: 'helios', station: [62, 84],
  log: [
    'Commodore\'s log, OMU Valles. Solar date 2240.390.',
    'Earth and the Kharr are at war, and Earth has drawn a blockade round the inner worlds. The Belt is going hungry.',
    'My people dug Earth\'s ore in chains for a hundred years. Mars will not choose a side in this war. We will choose who eats.',
  ],
  fleet: [['m_cruiser', 2], ['m_escort', 1.4], ['m_freighter', 1.3]], hero: 'm_cruiser',
  cast: [
    { port: 'portrait_vantor', role: 'COMMODORE · OCHRAI', name: 'RHEA VANTOR', line: 'Mars does not shoot first. Neither does she.', starring: true },
    { port: 'portrait_castellan', role: 'FIRST SPEAKER', name: 'IONE CASTELLAN', line: 'Mars-born. He speaks for both peoples.' },
    { port: 'portrait_xenk', role: 'PORT HELIOS', name: 'DARO XENK', line: 'Fixer, smuggler, creditor. Mostly creditor.' },
    { port: 'portrait_vessa', role: 'KHARR ENVOY', name: 'ARKH VESSA', line: 'She came to take back the dead.' },
    { port: 'portrait_osei', role: 'AMBASSADOR', name: 'AMARA OSEI', line: 'Words first. Always words first.' },
    { port: 'portrait_lyra', role: 'AN OLD COMRADE', name: 'LYRA VOSS', line: 'She fought for Mars once. She remembers.' },
  ],
  ships: [
    { key: 'm_cruiser', name: 'OMU VALLES', sub: 'THARSIS-CLASS RAILCRUISER · OCHRAI-MARTIAN UNION NAVY', rows: ['Built at Tharsis Dock', 'Crewed by Ochrai and Mars-born', 'Railguns that punch through shields'], tag: 'The pride of Free Mars' },
    { key: 'c_aurora', name: 'UESC EXPERIMENTAL SHIP', sub: 'EXPERIMENTAL CRUISER · LUMEN CORE', rows: ['A hundred crew', 'Or none at all'], tag: 'Something answers when they call' },
  ],
};
TITLES[5] = {
  n: 5, word: 'F I V E', mission: '5.01', chapter: 'ECHOES REMAIN', episode: 'FALSE COLOURS',
  place: 'THE MARAUDER\'S BLADE · SOMEWHERE IN THE BELT',
  logLabel: 'PILOT\'S LOG', lead: 'portrait_kade', badge: 'badge_fang', theme: 'cine_fang',
  accent: '#e87a5a', gold: '#f0c878', frame: '#a8302a', bg: 'alongside',
  log: [
    'Pilot\'s log, the Marauder\'s Blade. Solar date 2240.520. I don\'t keep a log. Logs get people arrested. Nico says every ship should have one, so here it is.',
    'Thirty years ago I helped burn a god. Ten years ago I helped burn it again. I was hoping to spend this decade losing at cards.',
    'Then Daro Xenk called. When Daro says you\'ll want to hear something, it always costs you.',
  ],
  fleet: [['f_blade', 2], ['f_turncoat', 1.4], ['f_picker', 1.3]], hero: 'f_blade',
  cast: [
    { port: 'portrait_kade', role: 'PILOT', name: 'KADE RENN', line: 'Retired twice. It didn\'t take.', starring: true },
    { port: 'portrait_nico', role: 'BELT ROGUE', name: 'NICO FERRAS', line: 'He can open anything except a conversation about Ceres.' },
    { port: 'portrait_talon', role: 'SURVIVOR', name: 'TALON RAITHE', line: 'He still hears it.' },
    { port: 'portrait_virell', role: 'SCIENTIST', name: 'DR ISOLDE VIRELL', line: 'She only wants to make things right.' },
    { port: 'portrait_lyra', role: 'AI HUNTER', name: 'LYRA VOSS', line: 'She has never once taken the long way round.' },
    { port: 'portrait_cantor', role: 'THE SOLANCY', name: 'THE CANTOR', line: 'He is very patient.' },
  ],
  ships: [
    { key: 'f_blade', name: 'MARAUDER\'S BLADE', sub: 'STEALTH INTERCEPTOR · STOLEN IN 2210', rows: ['Rebuilt ever since', 'Three engine cores, none of them matching', '"Still Flying" sprayed on her nose'], tag: 'Still flying' },
  ],
};
const shotsFor = (T: Titles): Shot[] => [
  { name: 'cold', dur: 14 },
  { name: 'title', dur: 12 },
  { name: 'cast', dur: 4.5 * (T.cast.length + T.ships.length) },
  { name: 'card', dur: 6 },
];

export function playIntro(chapter = 1): Promise<void> {
  const T = TITLES[chapter] ?? TITLES[1], SHOTS = shotsFor(T), LOG = T.log;
  return new Promise(res => {
    let el = document.getElementById('intro');
    if (!el) {
      el = document.createElement('div'); el.id = 'intro';
      el.innerHTML = `<canvas></canvas><button class="pill ghost skip">Skip intro</button><div class="tap">click to skip ahead</div><div class="start"><button class="pill play">▶ Play episode</button><div class="sub"></div></div>`;
      document.body.appendChild(el);
    }
    (el.querySelector('.start .sub') as HTMLElement).textContent = `Chapter ${T.n} Opening Titles · then Mission ${T.mission}`;
    const root = el;
    const cv = root.querySelector('canvas') as HTMLCanvasElement, g = cv.getContext('2d')!;
    const A = { hero: img(T.hero), logo: img('logo_insignia'), badge: img(T.badge ?? 'badge_uesc'), calder: img(T.lead ?? 'portrait_calder') };
    const AC = T.accent ?? '#9db6ff', GO = T.gold ?? '#ffcc66', FR = T.frame ?? '#ff9e5e', THEME: MusicKind = T.theme ?? 'menu';
    // the backdrop is drawn into its own 320x180 canvas, without its own ships: the fleet below flies across it
    const bgCv = document.createElement('canvas'); bgCv.width = 320; bgCv.height = 180;
    const backdrop = (tt: number): CanvasImageSource => {
      drawBackdrop(bgCv.getContext('2d')!, T.bg ?? 'orbit', tt, -1, { bare: true, station: T.station }); return bgCv;
    };
    const IM: Record<string, HTMLImageElement> = {};
    const im = (k: string) => IM[k] ??= img(k);
    for (const c of T.cast) im(c.port);
    for (const [k] of T.fleet) im(k);
    for (const sh of T.ships) im(sh.key);
    let W = 480;
    // laid out on a 270-tall logical stage, but drawn at the screen's real resolution so text and edges stay sharp
    let K = 1;
    const fit = () => {
      W = Math.max(360, Math.round(H * innerWidth / Math.max(1, innerHeight)));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      K = Math.max(1, Math.round(Math.min(innerHeight, innerWidth * H / W) * dpr / H * 4) / 4);   // fits the screen; tall screens get letterboxed
      cv.width = Math.round(W * K); cv.height = Math.round(H * K); g.imageSmoothingEnabled = false;
    };
    fit();
    addEventListener('resize', fit);
    const stars = Array.from({ length: 220 }, (_, i) => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), c: ['#ffffff', '#9db6ff', '#ffe0b0'][i % 3] }));
    let shot = 0, t = 0, total = 0, last = performance.now(), raf = 0, done = false, themeOn = false;
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf); clearInterval(timer); root.classList.remove('show');
      removeEventListener('resize', fit); document.removeEventListener('keydown', key);
      if (!themeOn) { audio.music('none'); audio.music('menu'); }
      res();
    };
    const nextShot = () => { shot++; t = 0; if (shot >= SHOTS.length) finish(); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); finish(); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (started) nextShot(); else begin(); } };
    document.addEventListener('keydown', key);
    (root.querySelector('.skip') as HTMLButtonElement).onclick = (e) => { e.stopPropagation(); finish(); };
    cv.onclick = () => { if (started) nextShot(); else begin(); };
    audio.music('none');

    const text = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center', alpha = 1) => {
      g.globalAlpha = alpha; g.font = `${size}px "Jersey 10", monospace`; g.textAlign = align; g.textBaseline = 'alphabetic';
      g.fillStyle = '#000'; g.fillText(s, x + 1, y + 1); g.fillStyle = col; g.fillText(s, x, y); g.globalAlpha = 1;
    };
    const wrap = (s: string, x: number, y: number, maxW: number, size: number, col: string, chars: number) => {
      g.font = `${size}px "Jersey 10", monospace`;
      const words = s.slice(0, chars).split(' '); let line = '', yy = y;
      for (const w of words) { const tl = line ? line + ' ' + w : w; if (g.measureText(tl).width > maxW && line) { text(line, x, yy, size, col, 'left'); line = w; yy += size + 2; } else line = tl; }
      if (line) text(line, x, yy, size, col, 'left');
    };
    const ship = (im: HTMLImageElement, key: string, frame: number, x: number, y: number, sc: number) => {
      const m = META.ships[key]; if (!m || !ok(im)) return;
      const f = m.frame;
      g.drawImage(im, (frame % 16) * f, 0, f, f, Math.round(x - f * sc / 2), Math.round(y - f * sc / 2), Math.round(f * sc), Math.round(f * sc));
    };
    const portrait = (im: HTMLImageElement, frame: number, x: number, y: number, size: number) => {
      if (!ok(im)) return;
      g.fillStyle = '#05070c'; g.fillRect(x - 2, y - 2, size + 4, size + 4);
      g.strokeStyle = AC; g.lineWidth = 2; g.strokeRect(x - 2, y - 2, size + 4, size + 4);
      g.drawImage(im, frame * 64, 0, 64, 64, x, y, size, size);
    };
    const mouth = (talk: boolean, tt: number) => talk ? [2, 3, 0, 3, 2][Math.floor(tt * 9) % 5] : (tt % 3.1 < 0.12 ? 1 : 0);
    const starfield = (speed: number, warp: number) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (const s of stars) {
        s.z -= speed * 0.004; if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
        const px = W / 2 + s.x / s.z * W * 0.3, py = H / 2 + s.y / s.z * H * 0.3;
        if (px < 0 || px > W || py < 0 || py > H) continue;
        g.fillStyle = s.c;
        if (warp > 0) {
          const pz = s.z + warp * 0.04, qx = W / 2 + s.x / pz * W * 0.3, qy = H / 2 + s.y / pz * H * 0.3;
          g.strokeStyle = s.c; g.globalAlpha = Math.min(1, 1.2 - s.z); g.lineWidth = 1; g.beginPath(); g.moveTo(qx, qy); g.lineTo(px, py); g.stroke(); g.globalAlpha = 1;
        } else g.fillRect(Math.round(px), Math.round(py), s.z < 0.3 ? 2 : 1, s.z < 0.3 ? 2 : 1);
      }
    };
    const fade = (a: number) => { if (a <= 0) return; g.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; g.fillRect(0, 0, W, H); };
    const flash = (a: number) => { if (a <= 0) return; g.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`; g.fillRect(0, 0, W, H); };
    const bars = () => { g.fillStyle = '#000'; g.fillRect(0, 0, W, 22); g.fillRect(0, H - 22, W, 22); };

    const draw = (dt: number) => {
      const s = SHOTS[shot]; if (!s) return;
      g.imageSmoothingEnabled = false;
      if (s.name === 'cold') {
        // Earth orbit; Olympus Station; the Resolute slips her moorings and heads out
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        const sc = Math.max(W / 320, H / 180) * (1.08 - t * 0.004), ox = (W - 320 * sc) / 2 - t * 2, oy = (H - 180 * sc) / 2;
        g.drawImage(backdrop(t), ox, oy, 320 * sc, 180 * sc);
        const k = Math.min(1, t / 13);
        const sx = W * 0.12 + k * W * 0.95, sy = H * 0.46;   // level, nose along her course
        // engine glow trail
        for (let i = 1; i < 8; i++) { g.fillStyle = `rgba(157,182,255,${0.12 - i * 0.012})`; g.fillRect(Math.round(sx - 20 - i * 6), Math.round(sy - 1), 6, 3); }
        const off = [[0, 0], [-70 + k * 10, 34], [-60 + k * 6, -38]];
        T.fleet.forEach(([key, sc2], i) => ship(im(key), key, 0, sx + off[i % 3][0], sy + off[i % 3][1], sc2));
        bars();
        // the log, typed over the bottom
        const li = Math.min(LOG.length - 1, Math.floor(t / 4.4)), lt = t - li * 4.4;
        const talking = lt < LOG[li].length / 30;
        g.fillStyle = 'rgba(0,0,0,0.78)'; g.fillRect(8, H - 74, W - 16, 52);
        g.strokeStyle = FR; g.lineWidth = 2; g.strokeRect(8, H - 74, W - 16, 52);
        portrait(A.calder, mouth(talking, t), 14, H - 70, 44);
        text(T.logLabel ?? 'COMMANDER\'S LOG', 66, H - 60, 12, GO, 'left');
        wrap(LOG[li], 66, H - 47, W - 84, 12, '#f5e6d0', Math.floor(lt * 30));
        text(T.place, 12, 16, 12, AC, 'left', Math.min(1, t / 2));
        fade(1 - t / 1.5);
        fade((t - (s.dur - 0.8)) / 0.8);
      } else if (s.name === 'title') {
        if (!themeOn) { themeOn = true; audio.music(THEME); }
        // warp streaks, and the Resolute comes out of the deep towards us and sweeps past
        // P7-5: the ship is in warp: long streaks rushing past, a blue tunnel glow, and a trail of after-images,
        // until she drops out of warp with a flash at about 6.6 s
        const inWarp = t < 6.6;
        starfield(inWarp ? 7 : 1, inWarp ? 3.2 : 0);
        if (inWarp) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 9);
          const tun = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7);
          tun.addColorStop(0, 'rgba(120,170,255,0)'); tun.addColorStop(0.6, `rgba(70,120,255,${0.05 + pulse * 0.04})`); tun.addColorStop(1, `rgba(150,190,255,${0.22 + pulse * 0.08})`);
          g.fillStyle = tun; g.fillRect(0, 0, W, H);
        }
        const k = Math.min(1, t / 6.5), e = k * k;
        // F2 (v0.24): no bubble or ring. The hero flies top-down, nose along her path out of the vanishing point,
        // so she moves in line with the star streaks, with an engine trail pointing back where she came from.
        const dirA = Math.atan2(H * 0.2, W * 0.6), hFrame = ((Math.round(dirA / (Math.PI / 8)) % 16) + 16) % 16;
        const drawHero = (ee: number, alpha: number) => {
          const sc = 0.04 + ee * 0.85, x = W / 2 + ee * W * 0.6, y = H / 2 + ee * H * 0.2;
          const sz = 228 * sc;   // the in-game cruiser sprite, never blown past ~5x so it stays readable
          g.save(); g.globalAlpha = alpha; g.translate(x, y);
          const hm = META.ships[T.hero];
          if (hm) { g.rotate(dirA - hFrame * Math.PI / 8); g.drawImage(A.hero, hFrame * hm.frame, 0, hm.frame, hm.frame, -sz / 2, -sz / 2, sz, sz); }   // a ship sheet: the heading along her path
          else { g.rotate(dirA); g.drawImage(A.hero, -sz / 2, -sz / 2, sz, sz); }
          g.restore(); g.globalAlpha = 1;
          return { x, y, sz };
        };
        if (ok(A.hero) && t < 7.2) {
          if (inWarp) for (let i = 5; i >= 1; i--) { const kk = Math.max(0, Math.min(1, (t - i * 0.07) / 6.5)); drawHero(kk * kk, 0.09 * (6 - i)); }   // after-images streaming behind her
          if (inWarp) {   // engine trail: a streak back along her path, like the stars rushing by
            const hx = W / 2 + e * W * 0.6, hy = H / 2 + e * H * 0.2, sz = 228 * (0.04 + e * 0.85), len = sz * 0.4 + 30 * e;
            const tx = hx - Math.cos(dirA) * (sz * 0.25 + len), ty = hy - Math.sin(dirA) * (sz * 0.25 + len);
            const tr = g.createLinearGradient(tx, ty, hx, hy);
            tr.addColorStop(0, 'rgba(150,190,255,0)'); tr.addColorStop(1, 'rgba(200,225,255,0.55)');
            g.strokeStyle = tr; g.lineWidth = Math.max(1, sz * 0.06); g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx - Math.cos(dirA) * sz * 0.2, hy - Math.sin(dirA) * sz * 0.2); g.stroke();
          }
          drawHero(e, 1);
        }
        flash(1 - Math.abs(t - 6.65) / 0.25);   // dropping out of warp
        if (t > 5.6) {
          const a = Math.min(1, (t - 5.6) / 1.4);
          if (ok(A.logo)) { g.globalAlpha = a; const lw = Math.min(W - 20, 390); g.drawImage(A.logo, Math.round(W / 2 - lw / 2), Math.round(H / 2 - lw * 160 / 390 / 2 - 8), lw, Math.round(lw * 160 / 390)); g.globalAlpha = 1; }
        }
        if (t > 8.4) text(`C H A P T E R   ${T.word}`, W / 2, H - 34, 14, FR, 'center', Math.min(1, (t - 8.4) / 1));
        flash(1 - t / 0.5);
        fade((t - (s.dur - 0.8)) / 0.8);
      } else if (s.name === 'cast') {
        starfield(0.3, 0);
        const nCards = T.cast.length + T.ships.length;
        const card = Math.min(nCards - 1, Math.floor(t / 4.5)), ct = t - card * 4.5;
        const a = Math.min(1, ct / 0.6) * Math.min(1, (4.5 - ct) / 0.5);
        g.globalAlpha = Math.max(0, a);
        if (card < T.cast.length) {
          const c = T.cast[card];
          text(c.starring ? 'STARRING' : card === T.cast.length - 1 && card > 1 ? 'WITH' : '', W / 2, 40, 12, AC);
          portrait(im(c.port), mouth(false, t + card), Math.round(W / 2 - 150), 70, 112);
          text(c.role, W / 2 - 22, 112, 16, AC, 'left');
          text(c.name, W / 2 - 22, 140, c.name.length > 14 ? 22 : 30, GO, 'left');
          text(c.line, W / 2 - 22, 160, 12, '#f5e6d0', 'left');
        } else {
          const sh = T.ships[card - T.cast.length], d = DEFS[sh.key];
          text(card === T.cast.length ? 'AND THE' : 'AND INTRODUCING THE', W / 2, 36, 12, AC);
          ship(im(sh.key), sh.key, Math.floor(t * 4) % 16, W / 2 - 110, 128, sh.key === 'c_aurora' ? 2.6 : Math.min(3.4, 130 / (META.ships[sh.key]?.frame ?? 38)));
          text(sh.name, W / 2 - 30, 98, 30, GO, 'left');
          text(sh.sub, W / 2 - 30, 116, 11, AC, 'left');
          const rows = sh.rows.length ? sh.rows : [`Crew ${d.crew}`, `Hull ${d.hull} · Shields ${d.shield}`, 'Beam banks · torpedo tubes', 'Stasis Lance: freezes a ship in its tracks'];
          rows.forEach((r, i) => text(r, W / 2 - 30, 136 + i * 14, 12, '#f5e6d0', 'left'));
          text(sh.tag, W / 2 - 30, 200, 12, FR, 'left');
        }
        g.globalAlpha = 1;
        fade((t - (s.dur - 0.6)) / 0.6);
      } else if (s.name === 'card') {
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        const sc = Math.max(W / 320, H / 180);
        g.globalAlpha = 0.35; g.drawImage(backdrop(t), (W - 320 * sc) / 2, (H - 180 * sc) / 2, 320 * sc, 180 * sc); g.globalAlpha = 1;
        const a = Math.min(1, t / 0.8);
        if (ok(A.badge)) { g.globalAlpha = a; g.drawImage(A.badge, W / 2 - 35, 46, 70, 70); g.globalAlpha = 1; }
        text(`CHAPTER ${T.n}: ${T.chapter}`, W / 2, 142, 16, AC, 'center', a);
        text(T.episode, W / 2, 176, 40, GO, 'center', Math.min(1, Math.max(0, (t - 0.6) / 0.8)));
        text(`Episode 1 · Mission ${T.mission}`, W / 2, 200, 13, '#f5e6d0', 'center', Math.min(1, Math.max(0, (t - 1.6) / 0.8)));
        fade(1 - t / 0.6);
        fade((t - (s.dur - 1)) / 1);
      }
      void dt;
    };
    // Advance by real time. requestAnimationFrame drives it, with a timer as a back-up in case frames
    // stall (some browsers hold rAF back on a new overlay); a drawing error never stops the episode.
    let warned = false;
    const step = (now: number) => {
      if (done || !started) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; t += dt; total += dt;
      if (t >= SHOTS[shot].dur) nextShot();
      if (done) return;
      try { g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; draw(dt); }
      catch (err) { if (!warned) { warned = true; console.warn('intro draw', err); } }
    };
    const loop = (now: number) => { step(performance.now()); void now; if (!done) raf = requestAnimationFrame(loop); };
    let started = false, timer = 0;
    const begin = () => {
      if (started) return; started = true; root.classList.add('running'); if (!themeOn) { themeOn = true; audio.music(THEME); }   // the theme starts the moment Play is pressed
      last = performance.now();
      raf = requestAnimationFrame(loop);
      timer = window.setInterval(() => { if (performance.now() - last > 120) step(performance.now()); }, 50);
    };
    const playBtn = root.querySelector('.play') as HTMLButtonElement;
    playBtn.onclick = (e) => { e.stopPropagation(); begin(); };
    root.classList.remove('running');
    root.classList.add('show');
    try { g.setTransform(K, 0, 0, K, 0, 0); draw(0); } catch { /* first frame is decoration only */ }
  });
}
