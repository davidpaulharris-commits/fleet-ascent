// The galaxy map (Sol and, from Chapter 3, the Kharr home system Vharos, joined through Nyx Point) and the Archive briefing.
import { ASSETS } from '../assets';
import { audio } from '../audio/audio';
import { MISSIONS, CHAPTERS, type MissionDef } from './missions';
import { esc } from './ui';

// ------------------------------------------------------------------ places
export interface Place { id: string; name: string; orbit: number; ang: number; r: number; col: string; ring?: boolean; belt?: boolean; note: string; moon?: string; mo?: [number, number]; known?: string; gate?: boolean; reveal?: string; yard?: boolean;
  facts?: string[] }   // facts: what the pop-up says when you point at the place; known: nameless on the chart until this mission is finished
export interface StarSystem { flip?: boolean; id: string; name: string; charted: boolean; places: Place[]; sun?: number[][]; chapter?: number; opens?: string; dark?: boolean; note?: string }
export const SYSTEMS: StarSystem[] = [
  { id: 'sol', name: 'Sol', charted: true, places: [
    { id: 'mercury', name: 'Mercury', orbit: 0.07, ang: -0.6, r: 3, col: '#b0a090', note: 'Forge worlds.',
      facts: ['Forge worlds: sunlight here is so fierce that the smelters need no fuel.', 'The towns ride on rails, keeping just ahead of the dawn.', 'Most of the UESC\'s armour plate starts out here.'] },
    { id: 'venus', name: 'Venus', orbit: 0.11, ang: 0.5, r: 4, col: '#e8c890', note: 'Cloud cities.',
      facts: ['Nobody lives on the ground. The cities float where the air is mild.', 'From below, the clouds rain acid. From above, they are said to be the best sunset in the system.'] },
    { id: 'earth', name: 'Earth', orbit: 0.16, ang: -0.25, r: 5, col: '#5a9ae8', note: 'Home of the UESC. Olympus Station.',
      facts: ['Seat of the Solar Council, and home of the UESC since 2231.', 'Olympus Station turns above it: shipyards, the Fleet Academy and Berth 1, where the Resolute docks.'] },
    { id: 'mars', name: 'Mars', orbit: 0.215, ang: 0.42, r: 4, col: '#e0703a', note: 'The Ochrai-Martian Union, home of the Ochrai and the Mars-born. Port Helios hangs over the equator.',
      facts: ['Home of the Ochrai, who lived for some 300,000 years in the caves under Tharsis.', 'Humans first landed in 2038. The two peoples won their freedom together in 2211.', 'Many Mars-born families now have red eyes.'] },
    { id: 'helix', name: 'Helix Station', orbit: 0.255, ang: 0.62, r: 2, col: '#e0c890', note: 'A Belt Trade Alliance port in the inner Belt. Neutral ground.', reveal: '4.03',
      facts: ['A trading port in the inner Belt that belongs to no great power.', 'By custom, all guns are cold inside its marker lights.'] },
    { id: 'ceres', name: 'Ceres', orbit: 0.285, ang: -0.12, r: 3, col: '#c8b898', belt: true, note: 'The Belt. Free colonies and the colony run.',
      facts: ['The biggest world in the Belt, and the last stop for colony ships heading out.', 'Ceres Waystation will mend anybody\'s ship and ask no questions.', 'Raiders flying the Black Fang flag work the lanes nearby.'] },
    { id: 'grindstone', name: 'The Grindstone', orbit: 0.315, ang: 0.22, r: 2, col: '#a8a29a', belt: true, reveal: '5.05', note: 'A stream of tumbling rock where nobody flies.',
      facts: ['A river of broken rock in the outer Belt, always moving.', 'An old UE-Space relay still runs on the far side of it.', 'Pilots who have flown it once do not talk about flying it twice.'] },
    { id: 'jupiter', name: 'Jupiter', orbit: 0.40, ang: 0.28, r: 11, col: '#d8a870', note: 'The great moons. Callirrhoe.',
      facts: ['Heart of the Jupiter Civil War, which let UE-Space take charge of the system.', 'The quarantined Callirrhoe site lies among its outer moons. The official record of 2230 is very short.', 'Pilots still call one stretch of orbit the Jovian Grave.'] },
    { id: 'saturn', name: 'Saturn', orbit: 0.52, ang: -0.3, r: 9, col: '#e8d098', ring: true, note: 'The rings. Helite mining.',
      facts: ['Helite is mined from the ice of the rings. It has fuelled every world since the Civil War.', 'Kessler Deep, one of the oldest posts, sits inside a storm that never quite stops.'] },
    { id: 'uranus', name: 'Uranus', orbit: 0.63, ang: 0.22, r: 6, col: '#9ae0e8', note: '',
      facts: ['It rolls round the sun on its side, so each pole has a night that lasts decades.', 'A few gas skimmers, one refuelling buoy, and nobody for a very long way.'] },
    { id: 'neptune', name: 'Neptune', orbit: 0.73, ang: -0.18, r: 6, col: '#5a78e8', note: '',
      facts: ['The edge of the patrolled system. Beyond it, help is days away.', 'UESC tests new engines here, far from busy lanes and curious eyes.'] },
    { id: 'charon', name: 'Charon', orbit: 0.81, ang: 0.36, r: 3, col: '#a09890', note: 'Where Solace burned in 2230.',
      facts: ['Pluto\'s great moon, and the place where Solace burned in 2230.', 'Wreckage still drifts here. Salvage is forbidden, and still goes on.'] },
    { id: 'proteus', name: 'Proteus', orbit: 0.73, ang: -0.18, r: 2, col: '#b8a898', moon: 'neptune', note: 'UESC mining colony on Neptune\'s moon.',
      facts: ['A UESC mining colony under glass domes, on a moon as dark as soot.', 'Around six hundred families call it home. Proteus Yard can build a warship.'] },
    { id: 'nyx', name: 'Nyx Point', orbit: 0.92, ang: -0.05, r: 4, col: '#c99cf2', note: 'The Kharr stones. The source of Lumen, and the gateway to Vharos.',
      facts: ['The only place where Lumen has ever been found.', 'The Kharr have guarded its shrine for longer than humans have had ships.', 'A gateway beside the stones leads to Vharos, about seven light years away.'] },
  ] },
  // the Kharr home system, about seven light years out: a red star, reached through the gateway at Nyx Point (Dave, 2026-12-12)
  { id: 'vharos', name: 'Vharos', flip: true, charted: false, chapter: 3, sun: [[255, 220, 190], [255, 150, 90], [235, 90, 50], [190, 50, 30], [110, 20, 20]],
    note: 'A red star about seven light years from Sol. Home of the Kharr Dominion.', places: [
    { id: 'ember', name: 'Ember Belt', orbit: 0.2, ang: 0.35, r: 3, col: '#c87a4a', belt: true, note: 'Molten rock and ore. The Kharr forges.',
      facts: ['Molten rock, held apart by the pull of the red star.', 'Kharr smiths take their metal here while it still glows. They say cold ore has forgotten what it is for.'] },
    { id: 'khartuun', name: "Khar'Tuun", orbit: 0.34, ang: -0.22, r: 7, col: '#c2563a', note: 'Kharr homeworld. Red stone, ember seas, the Thane\'s halls.',
      facts: ['Homeworld of the Kharr: red stone, ember seas, and nights lit from below.', 'The Thane\'s halls are cut into a cliff. Each new Thane adds one step to the stair, and no more.', 'A Kharr child learns the names of the ancestors before learning to count.'] },
    { id: 'ossa', name: 'Ossa', orbit: 0.34, ang: -0.22, r: 2, col: '#d8d0c0', moon: 'khartuun', mo: [12, -9], note: 'The bone-white moon. Kharr shipyards.',
      facts: ['The bone-white moon, where every Dominion warship begins.', 'The Ancestor\'s Oath was forged here. Each plate of her shell carries a family name.'] },
    { id: 'rhel', name: 'Rhel', orbit: 0.34, ang: -0.22, r: 2, col: '#7a6a8a', moon: 'khartuun', mo: [-11, 11], note: 'The dark moon. The Keepers\' first shrine.',
      facts: ['The dark moon. It gives back so little light that ships find it by the stars it hides.', 'The Keepers of the Heart built their first shrine here, and still send their novices to it.'] },
    { id: 'agica', name: 'Agica Shipyards', orbit: 0.45, ang: 0.04, r: 9, col: '#a87848', yard: true, note: 'The great shipyard of the Kharr, built ring upon ring until it was the size of a small planet.',
      facts: ['A shipyard built ring upon ring, until it was the size of a small planet.', 'No one alive remembers it being started. The Kharr say it will be finished when the Dominion is.', 'Hulls forged on Ossa are towed here to be fitted out.'] },
    { id: 'gethra', name: 'Gethra', orbit: 0.54, ang: 0.3, r: 10, col: '#b0784a', ring: true, note: 'Gas giant. Kharr fuel skimmers.',
      facts: ['A gas giant whose storms are named after defeated enemies.', 'Kharr skimmers dive for fuel in its upper clouds. Young pilots do it for a dare.'] },
    { id: 'vosk', name: 'Vosk', orbit: 0.7, ang: -0.3, r: 5, col: '#a8d0e0', note: 'Ice world. Exile and penance.',
      facts: ['Kharr who break an oath are sent here to live without a name.', 'A penance can be ended by one honourable deed. Few leave, and those who do are never asked about it.'] },
    { id: 'drift', name: 'Shard Drift', orbit: 0.68, ang: 0.2, r: 2, col: '#b48ad8', note: 'Lumen shards blown through the gateway. Ion storms.',
      facts: ['Slivers of Lumen, blown through the gateway over thousands of years.', 'Ion storms cross it without warning and blind a ship\'s sensors.', 'Smugglers love it. It does not love them back.'] },
    { id: 'gate', name: 'Nyx Gate', orbit: 0.93, ang: -0.04, r: 4, col: '#c99cf2', gate: true, note: 'The far side of Nyx Point. The road to Sol.',
      facts: ['The far side of Nyx Point, and the only known road to Sol.', 'The Kharr have kept a watch here for generations. Thane Korrath has held it for forty-one winters.'] },
  ] },
  // off every official chart: no sun, only dust and drifting Lumen. Opens with 2.03 (Dave, 2026-12-27)
  { id: 'uncharted', name: 'Uncharted', charted: false, opens: '2.03', dark: true, note: 'Places on no official chart.', places: [
    { id: 'erebus', name: 'Erebus Hollow', orbit: 0.54, ang: -0.06, r: 42, col: '#5fd4e0', known: '2.03', note: 'Beyond the charts. The Solancy\'s stronghold.',
      facts: ['A hollowed-out asteroid, on no official chart.', 'The Solancy came here after Charon, and built a cathedral at its heart.', 'Their crewless Choir drones sing to each other in the dark.'] },
  ] },
];


/** Where a mission shows on a star map. The Nyx Gate is the far side of Nyx Point, so what happens there is on both maps (Dave, 2026-12-26);
 *  so is 3.02, where the Kharr come out through it to take the convoy. */
const siteOf = (sys: StarSystem, m: MissionDef): Place | undefined =>
  sys.places.find(p => p.id === m.place) ?? (m.place === 'nyx' ? sys.places.find(p => p.gate) : undefined);

export const placeOf = (id: string): Place => { for (const s of SYSTEMS) { const p = s.places.find(x => x.id === id); if (p) return p; } return SYSTEMS[0].places[0]; };

// ------------------------------------------------------------------ 16-bit pixel planets
// Each place is drawn once into a tiny canvas (1.5 pixels per map unit), shaded with a 4-step palette and
// ordered dithering, then scaled up without smoothing: chunky pixels at any zoom, crisp labels on top.
const PX = 1.5;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.5);
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const hash = (x: number, y: number, s: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const vnoise = (x: number, y: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const sprites = new Map<string, HTMLCanvasElement>();
/** Erebus Hollow: a great asteroid broken open, with the Solancy's spire alight inside it. */
function hollowSprite(p: Place): HTMLCanvasElement {
  const R = Math.round(p.r * PX), W = R * 2 + 4, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const g = cv.getContext('2d')!, img = g.createImageData(W, W), d = img.data, c0 = W / 2;
  const edge = (a: number, seed: number, sc: number) => vnoise(Math.cos(a) * sc + 9, Math.sin(a) * sc + 9, seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const nx = (x + 0.5 - c0) / R, ny = (y + 0.5 - c0) / R, a = Math.atan2(ny, nx), rr = Math.hypot(nx, ny * 1.12);
    if (rr > 0.74 + edge(a, 31, 2.4) * 0.26) continue;
    const hx = nx - 0.06, hy = ny - 0.02, h = Math.hypot(hx * 1.25, hy) / (0.3 + edge(a + 1, 32, 2) * 0.26);   // the hollow
    let c: number[];
    if (h < 1) { const v = Math.max(0, 1 - h) + ((x + y) % 2) * 0.05; c = mix([22, 14, 44], [120, 90, 200], Math.min(1, Math.floor(v * 6) / 5)); }
    else {
      const n = vnoise(nx * 5 + 4, ny * 5 + 4, 33) * 0.6 + vnoise(nx * 13, ny * 13 + 5, 34) * 0.4, l = -nx * 0.5 - ny * 0.5 + n * 0.9 + ((x + y) % 2) * 0.05;
      c = [[24, 26, 40], [42, 44, 62], [66, 66, 84], [96, 94, 108]][Math.max(0, Math.min(3, Math.floor(l * 3.4)))];
      if (h < 1.16) c = mix(c, [150, 120, 230], 0.55);   // the rim catches the light
    }
    const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const cx = Math.round(c0 + R * 0.06), base = Math.round(c0 + R * 0.26);
  for (const [dx, h, w] of [[-0.13, 0.26, 0.05], [0.13, 0.26, 0.05], [0, 0.52, 0.07]]) {   // three spires, the tallest in the middle
    const x = cx + dx * R, hh = h * R, ww = w * R;
    g.fillStyle = '#d8c890'; g.beginPath(); g.moveTo(x - ww, base); g.lineTo(x, base - hh); g.lineTo(x + ww, base); g.closePath(); g.fill();
    g.fillStyle = '#8ff0f4'; g.fillRect(Math.round(x - ww * 0.3), Math.round(base - hh * 0.55), Math.max(1, Math.round(ww * 0.6)), Math.round(hh * 0.45));
  }
  sprites.set(p.id, cv); return cv;
}
function planetSprite(p: Place): HTMLCanvasElement {
  const have = sprites.get(p.id); if (have) return have;
  if (p.yard) return yardSprite(p);
  if (p.id === 'erebus') return hollowSprite(p);
  const R = Math.max(3, Math.round(p.r * PX)), ringW = p.ring || p.id === 'neptune' ? Math.round(R * 2.1) : R + 1;
  const W = ringW * 2 + 2, H = R * 2 + 4;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, img = g.createImageData(W, H), d = img.data;
  const cx = W / 2, cy = H / 2, base = hex(p.col), dark = mix(base, [4, 6, 18], 0.72), lite = mix(base, [255, 255, 240], 0.35);
  const ramp = [mix(dark, [0, 0, 0], 0.3), dark, base, lite];
  const put = (x: number, y: number, c: number[], a = 255) => { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; };
  const ringPx = (front: boolean) => {
    if (!(p.ring || p.id === 'neptune')) return;
    const rc = p.id === 'neptune' ? [120, 160, 220] : [200, 180, 120];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 3.2 + dx * 0.55, rr = Math.hypot(dx, dy) / R;
      if (rr < 1.35 || rr > (p.id === 'neptune' ? 1.55 : 2.0)) continue;
      const behind = dy < 0, onDisc = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < R;
      if (front === behind || (behind && onDisc)) continue;
      if (p.id === 'neptune' && (x + y) % 2) continue;   // a faint, dithered ring
      put(x, y, rr > 1.7 ? mix(rc, [0, 0, 0], 0.35) : rc, p.id === 'neptune' ? 150 : 230);
    }
  };
  ringPx(false);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, r2 = nx * nx + ny * ny;
    if (r2 > 1) continue;
    const nz = Math.sqrt(1 - r2);
    let l = Math.max(0, -nx * 0.78 - ny * 0.18 + nz * 0.6) * 1.05 + 0.05;   // the sun is off to the left
    let c = base;
    const lat = ny, lon = nx / (nz + 0.4);
    if (p.id === 'earth') {
      const n = vnoise(lon * 2.2 + 3, lat * 2.6, 7) * 0.7 + vnoise(lon * 5, lat * 5, 9) * 0.3;
      c = Math.abs(lat) > 0.82 ? [235, 240, 250] : n > 0.56 ? [80, 150, 70] : [40, 90, 200];
      if (vnoise(lon * 4 + 9, lat * 7, 4) > 0.72) c = [240, 244, 250];
    } else if (p.id === 'mars') {
      c = vnoise(lon * 3, lat * 3, 5) > 0.55 ? [150, 60, 30] : base;
      if (Math.abs(lat) > 0.85) c = [240, 225, 215];
    } else if (p.id === 'khartuun') {
      // red stone continents, dark ember seas with glowing cracks
      const n = vnoise(lon * 2.6 + 5, lat * 2.6, 11) * 0.7 + vnoise(lon * 6, lat * 6, 2) * 0.3;
      c = n > 0.52 ? [176, 74, 46] : [70, 22, 20];
      if (n <= 0.52 && vnoise(lon * 9, lat * 9, 8) > 0.7) c = [255, 150, 60];
      if (Math.abs(lat) > 0.86) c = [220, 190, 170];
    } else if (p.id === 'vosk') {
      c = vnoise(lon * 5, lat * 5, 6) > 0.62 ? [110, 160, 190] : base;
    } else if (p.id === 'jupiter' || p.id === 'saturn' || p.id === 'venus' || p.id === 'uranus' || p.id === 'neptune' || p.id === 'gethra') {
      const amp = p.id === 'jupiter' ? 0.35 : p.id === 'venus' ? 0.12 : 0.2;
      const band = Math.sin(lat * (p.id === 'jupiter' ? 11 : 8) + vnoise(lon * 2, lat * 4, 3) * 1.4);
      c = band > 0 ? mix(base, [255, 245, 225], amp * band) : mix(base, [40, 20, 10], -amp * band);
      if (p.id === 'neptune') c = band > 0 ? mix([40, 70, 190], [120, 160, 240], band * 0.5) : mix([40, 70, 190], [10, 20, 80], -band * 0.6);
      if (p.id === 'jupiter' && Math.hypot(nx - 0.25, (ny - 0.3) * 2) < 0.22) c = [200, 90, 60];
    } else {
      c = vnoise(lon * 4, lat * 4, p.r) > 0.6 ? mix(base, [0, 0, 0], 0.25) : base;
    }
    l += BAYER[(y % 4) * 4 + (x % 4)] * 0.35;
    const step = Math.max(0, Math.min(3, Math.floor(l * 3.2)));
    const shade = [mix(c, [2, 3, 12], 0.78), mix(c, [2, 3, 12], 0.45), c, mix(c, [255, 255, 240], 0.25)][step];
    put(x, y, r2 > 0.86 && step > 1 ? mix(shade, ramp[1], 0.3) : shade);
  }
  ringPx(true);
  g.putImageData(img, 0, 0);
  sprites.set(p.id, cv);
  return cv;
}
/** Agica Shipyards: not a planet but a shipyard as big as one. A forge core, two girder rings on spokes, and hulls on the slips. */
function yardSprite(p: Place): HTMLCanvasElement {
  const R = Math.round(p.r * PX), S = R * 2 + 5, c = S / 2, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d')!, IRON = ['#1c120e', '#43291c', '#7a5030', '#b98a54', '#ecd09a'];
  const iron = (v: number, max: number) => IRON[Math.max(1, Math.min(max, Math.floor(v)))];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy) / R, a = Math.atan2(dy, dx), th = BAYER[(y % 4) * 4 + (x % 4)];
    const lit = 0.55 - (dx * 0.75 + dy * 0.35) / R * 0.5 + th * 0.3;
    let col = '';
    if (r < 0.34) col = r < 0.13 ? '#fff0b0' : r < 0.21 ? '#ffa040' : iron(lit * 4.2, 4);
    else if (r > 0.86 && r < 1.05) col = Math.floor((a + Math.PI) / (Math.PI / 12)) % 6 === 5 ? '' : iron(lit * 4.6, 4);   // the outer ring, with open slips
    else if (r > 0.56 && r < 0.66) col = iron(lit * 3.6, 3);
    else if (r < 0.9 && Math.abs(Math.sin(a * 2 + 0.6)) * r * R < 1.1) col = iron(lit * 3.4, 3);   // four spokes
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  for (const k of [0.35, 1.9, 3.4, 5.0]) {   // hulls on the slips, with welding light
    const x = Math.round(c + Math.cos(k) * R * 0.77), y = Math.round(c + Math.sin(k) * R * 0.77);
    g.fillStyle = '#d8c090'; g.fillRect(x - 1, y, 3, 1); g.fillStyle = '#7dff7a'; g.fillRect(x + 1, y, 1, 1);
  }
  sprites.set(p.id, cv); return cv;
}
function sunSprite(R: number, ramp0?: number[][]): HTMLCanvasElement {
  const key = 'sun' + R + (ramp0 ? 'v' : ''), have = sprites.get(key); if (have) return have;
  const G = R * 3, W = G * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = W;
  const g = cv.getContext('2d')!, img = g.createImageData(W, W), d = img.data;
  const ramp = ramp0 ?? [[255, 250, 210], [255, 220, 120], [255, 170, 60], [230, 110, 30], [150, 50, 20]];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const r = Math.hypot(x + 0.5 - G, y + 0.5 - G) / R, th = BAYER[(y % 4) * 4 + (x % 4)];
    let c: number[] | null = null, a = 255;
    if (r < 1) c = ramp[Math.min(2, Math.floor((r + th * 0.3) * 2.6))];
    else if (r < 3) { const k = (r - 1) / 2 + th * 0.25; if (k < 0.85) { c = ramp[Math.min(4, 2 + Math.floor(k * 3))]; a = Math.round(200 * (1 - k)); if ((x + y) % 2 && k > 0.4) continue; } }
    if (!c) continue;
    const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a;
  }
  g.putImageData(img, 0, 0); sprites.set(key, cv); return cv;
}

// ------------------------------------------------------------------ progress
export interface Progress { stars: Record<string, number>; intro: boolean; archive: boolean; last?: string; seen?: string[]; name?: string; time?: number; saved?: number;
  skipAcademy?: boolean;                       // the player chose Skip Academy (or this save started before the Academy existed)
  difficulty?: 'cadet' | 'captain' | 'admiral' }   // campaign difficulty (review 2026-12-14): how hard enemy fire hits
/** The Fleet Academy (chapter 0) is done or skipped: the story is open. A save that has played any story mission counts. */
export const academyDone = (p: Progress) => !!p.skipAcademy || (p.stars['A.3'] ?? 0) > 0 || MISSIONS.some(m => m.chapter > 0 && (p.stars[m.id] ?? 0) > 0);
// Three save slots: 'fa-campaign-1..3', with the active one in 'fa-slot'. A save from before slots becomes slot 1.
export const SLOTS = 3;
const slotKey = (n: number) => `fa-campaign-${n}`;
export function activeSlot(): number {
  try {
    const old = localStorage.getItem('fa-campaign');
    if (old && !localStorage.getItem(slotKey(1))) { localStorage.setItem(slotKey(1), old); localStorage.removeItem('fa-campaign'); }
    const n = Number(localStorage.getItem('fa-slot') || 1); return n >= 1 && n <= SLOTS ? n : 1;
  } catch { return 1; }
}
export function setSlot(n: number) { try { localStorage.setItem('fa-slot', String(n)); } catch { /* no storage */ } }
export function readSlot(n: number): Progress | null {
  activeSlot();
  try { const p = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); if (p && p.stars) return p; } catch { /* no storage */ }
  return null;
}
/** Skirmish opens once any save has finished the Fleet Academy or Mission 1.01 (review 2026-12-14; was all of Chapter 1). */
export function modesUnlocked(): boolean {
  for (let n = 1; n <= SLOTS; n++) { const p = readSlot(n); if (p && ((p.stars['A.3'] ?? 0) > 0 || (p.stars['1.01'] ?? 0) > 0)) return true; }
  try { if (localStorage.getItem('fa-unlock-all') === '1') return true; } catch { /* no storage */ }
  return false;
}
/** The Solancy can be commanded in Skirmish once any save has finished every mission of Chapter 8 (Dave, 2026-12-31). Until Chapter 8 is built nobody can.
 *  If Chapter 8 ever ships in parts, hold this back until the last part is in. */
export function solancyUnlocked(): boolean {
  try { if (localStorage.getItem('fa-unlock-all') === '1') return true; } catch { /* no storage */ }
  const ch8 = MISSIONS.filter(m => m.chapter === 8); if (!ch8.length) return false;
  for (let n = 1; n <= SLOTS; n++) { const p = readSlot(n); if (p && ch8.every(m => (p.stars[m.id] ?? 0) > 0)) return true; }
  return false;
}
/** The other main menus are rewards: the Kharr one for reaching Chapter 3 (2.05 finished in any save), the Ochrai-Martian one for Chapter 4 (3.05). */
export function menuThemesOpen(): ('uesc' | 'kharr' | 'mars')[] {
  let all = false;
  try { all = localStorage.getItem('fa-unlock-all') === '1'; } catch { /* no storage */ }
  const done = (id: string) => { for (let n = 1; n <= SLOTS; n++) if ((readSlot(n)?.stars[id] ?? 0) > 0) return true; return all; };
  return ['uesc', ...(done('2.05') ? ['kharr' as const] : []), ...(done('3.05') ? ['mars' as const] : [])];
}
export function clearSlot(n: number) { try { localStorage.removeItem(slotKey(n)); } catch { /* no storage */ } }
/** A save slot's nickname (P4-4), e.g. a family member's name. Kept apart from the save, so Restart keeps it; Delete clears it. */
export function slotName(n: number): string { try { return localStorage.getItem(`fa-slotname-${n}`) ?? ''; } catch { return ''; } }
export function setSlotName(n: number, name: string) {
  const v = name.replace(/\s+/g, ' ').trim().slice(0, 20);
  try { if (v) localStorage.setItem(`fa-slotname-${n}`, v); else localStorage.removeItem(`fa-slotname-${n}`); } catch { /* no storage */ }
}
/** Remember a cinematic as seen, so the Archives gallery unlocks it. */
export function markSeen(id: string) { const p = loadProgress(); p.seen = [...new Set([...(p.seen ?? []), id])]; saveProgress(p); }
export function loadProgress(): Progress {
  return readSlot(activeSlot()) ?? { stars: {}, intro: false, archive: false };
}
export function saveProgress(p: Progress) { p.saved = Date.now(); try { localStorage.setItem(slotKey(activeSlot()), JSON.stringify(p)); } catch { /* no storage */ } }
/** The next mission to play in a save: the first unlocked one without stars. */
export function nextMission(p: Progress): MissionDef {
  const done = academyDone(p);
  return MISSIONS.find(m => unlocked(p, m) && !p.stars[m.id] && !(done && m.chapter === 0)) ?? MISSIONS.find(m => m.id === p.last) ?? MISSIONS.find(m => m.chapter > 0)!;
}
export const unlocked = (p: Progress, m: MissionDef) => {
  const i = MISSIONS.indexOf(m);
  if (i <= 0) return true;
  if (academyDone(p) && (m.chapter === 0 || MISSIONS[i - 1].chapter === 0)) return true;   // the Academy can be replayed; skipping it opens 1.01
  return (p.stars[MISSIONS[i - 1].id] ?? 0) > 0;
};
/** How a mission is labelled: "Fleet Academy · Part 2" or "Chapter 1 · Episode 3". */
export const missionLabel = (m: MissionDef) => m.chapter === 0 ? `FLEET ACADEMY · PART ${MISSIONS.filter(x => x.chapter === 0).indexOf(m) + 1}` : `CHAPTER ${m.chapter} · EPISODE ${MISSIONS.filter(x => x.chapter === m.chapter).indexOf(m) + 1}`;

// ------------------------------------------------------------------ galaxy map screen
export class GalaxyMap {
  el: HTMLElement;
  private cv: HTMLCanvasElement; private g: CanvasRenderingContext2D;
  private raf = 0; private t = 0; private last = 0;
  sel: MissionDef | null = null;
  prog: Progress = loadProgress();
  private nodes: { m: MissionDef; x: number; y: number }[] = [];
  private bh = 360; private bw = 640;
  private stars: { x: number; y: number; b: number }[] = [];
  onLaunch: (m: MissionDef) => void = () => {};
  onBack: () => void = () => {};
  onArchive: () => void = () => {};
  onIntro: (chapter: number) => void = () => {};
  private spots: { p: Place; x: number; y: number }[] = [];   // the places drawn this frame, for the pop-up
  private tip: Place | null = null; private pinned = false;
  private openChs = new Set<number>();
  private sys = 0;   // the star system on show
  /** A place with `reveal` appears once that mission is open in this save. */
  private revealed = (p: Place) => !p.reveal || MISSIONS.some(m => m.id === p.reveal && unlocked(this.prog, m));
  private sysOpen = (i: number) => SYSTEMS[i].charted || (SYSTEMS[i].chapter !== undefined && MISSIONS.some(m => m.chapter === SYSTEMS[i].chapter && unlocked(this.prog, m))) || MISSIONS.some(m => m.id === SYSTEMS[i].opens && unlocked(this.prog, m));
  private known = (p: Place) => !p.known || (this.prog.stars[p.known] ?? 0) > 0;

  constructor() {
    const el = document.createElement('div');
    el.id = 'campMap'; el.className = 'screen';
    el.innerHTML = `<div class="gm"><canvas></canvas>
      <div class="gzoom"><button class="pill ghost" id="gmIn" title="Zoom in">+</button><button class="pill ghost" id="gmOut" title="Zoom out">−</button><button class="pill ghost" id="gmFit" title="Whole system">Fit</button></div>
      <div class="ghead"><span class="gt">GALAXY MAP · SOL SYSTEM · 2240</span><span class="sys"></span></div>
      <div class="gtip" hidden></div>
      <div class="side"><div id="gmCard"></div><div id="gmChapters"></div>
      <div class="foot"><button class="pill tan big" id="gmBack">Main menu</button></div></div></div>`;
    document.getElementById('app')!.appendChild(el);
    this.el = el;
    this.cv = el.querySelector('canvas')!; this.g = this.cv.getContext('2d')!;
    for (let i = 0; i < 260; i++) this.stars.push({ x: Math.random(), y: Math.random(), b: Math.random() });
    this.renderTabs();
    (el.querySelector('#gmBack') as HTMLButtonElement).onclick = () => this.onBack();
    // the Archive briefing and the Opening Titles live in the Archives now (Dave, playtest 4)
    // click a mission marker to select it; wheel or pinch to zoom, drag to pan, double-click to zoom in there
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0, pinch = 0;
    this.cv.onpointerdown = (e) => { this.cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } };
    this.cv.onpointermove = (e) => {
      const p = pts.get(e.pointerId); if (!p) { if (!this.pinned) this.setTip(this.placeAt(e)); return; }
      const r = this.cv.getBoundingClientRect(), sc = this.bw / r.width;
      if (pts.size === 1) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
        this.cx -= dx * sc / this.z; this.cy -= dy * sc / this.z; this.clampView();
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) { const w = this.toWorld({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }); this.zoomAt(d / pinch, w.lx, w.ly); }
        pinch = d; moved = 99;
      }
    };
    const up = (e: PointerEvent) => {
      const had = pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
      if (!had || moved > 6 || pts.size) return;
      const w = this.toWorld(e);
      const hit = this.nodes.find(n => Math.hypot(n.x - w.x, n.y - w.y) < 14 / this.z);
      if (hit) { this.setTip(null); this.select(hit.m); audio.play('click'); return; }
      const at = this.placeAt(e), same = this.pinned && at === this.tip;   // a click keeps the pop-up open; a second click, or one on empty space, closes it
      this.setTip(same ? null : at, !same);
      if (at) audio.play('click');
    };
    this.cv.onpointerleave = () => { if (!this.pinned) this.setTip(null); };
    this.cv.onpointerup = up; this.cv.onpointercancel = (e) => { pts.delete(e.pointerId); pinch = 0; };
    this.cv.onwheel = (e) => { e.preventDefault(); const w = this.toWorld(e); this.zoomAt(Math.exp(-e.deltaY * 0.0015), w.lx, w.ly); };
    this.cv.ondblclick = (e) => { const w = this.toWorld(e); this.zoomAt(2, w.lx, w.ly); };
    (el.querySelector('#gmIn') as HTMLButtonElement).onclick = () => {
      // zoom in towards the selected mission, so its planet stays in view
      const n = this.nodes.find(x => x.m === this.sel);
      if (n) this.zoomAt(1.6, (n.x - this.cx) * this.z + this.bw / 2, (n.y - this.cy) * this.z + this.bh / 2); else this.zoomAt(1.6);
    };
    (el.querySelector('#gmOut') as HTMLButtonElement).onclick = () => this.zoomAt(1 / 1.6);
    (el.querySelector('#gmFit') as HTMLButtonElement).onclick = () => { this.z = 1; this.cx = this.bw / 2; this.cy = this.bh / 2; };
  }
  /** The star-system tabs: Sol, then Vharos (Chapter 3) and Uncharted (2.03), both nameless until they open. */
  private renderTabs() {
    const head = this.el.querySelector('.ghead .gt')!, box = this.el.querySelector('.ghead .sys')!;
    head.textContent = `GALAXY MAP · ${SYSTEMS[this.sys].dark ? 'UNCHARTED SPACE' : SYSTEMS[this.sys].name.toUpperCase() + ' SYSTEM'} · 2240`;
    box.innerHTML = SYSTEMS.map((s, i) => { const o = this.sysOpen(i); return `<button class="pill ${i === this.sys ? 'on' : 'ghost'}" data-sys="${i}" ${o ? '' : 'disabled'} title="${o ? esc(s.note ?? '') : 'Not yet discovered'}">${o ? s.name.toUpperCase() : '???'}</button>`; }).join('');
    box.querySelectorAll<HTMLButtonElement>('[data-sys]').forEach(b => b.onclick = () => this.showSystem(+b.dataset.sys!));
  }
  /** The planet, moon or station under the pointer. */
  private placeAt(e: { clientX: number; clientY: number }): Place | null {
    const w = this.toWorld(e); let best: Place | null = null, bd = Infinity;
    for (const s of this.spots) { const d = Math.hypot(s.x - w.x, s.y - w.y); if (d < Math.max(s.p.r + 3 / this.z, 9 / this.z) && d < bd) { best = s.p; bd = d; } }
    return best;
  }
  private setTip(p: Place | null, pin = false) {
    this.pinned = !!p && pin;
    this.cv.style.cursor = p ? 'pointer' : '';
    if (p === this.tip) return;
    this.tip = p;
    const el = this.el.querySelector<HTMLElement>('.gtip')!; el.hidden = !p; if (!p) return;
    const unknown = p.id === 'nyx' && !MISSIONS.some(m => m.chapter === 2 && unlocked(this.prog, m));   // before Chapter 2, nobody can say what is out there
    if (!this.known(p)) { el.innerHTML = '<h4>Unknown</h4><p>On no official chart. Nobody has come back to say what is here.</p>'; return; }
    el.innerHTML = `<h4>${esc(unknown ? 'Nyx Point ?' : p.name)}</h4>` + (unknown ? '<p>Far beyond Neptune. The UESC found Lumen here in 2236, and has said very little since.</p>'
      : `<p>${esc(p.note)}</p><ul>${(p.facts ?? []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>`);
  }
  /** Keep the pop-up beside its planet, inside the map. */
  private placeTip() {
    const s = this.tip && this.spots.find(q => q.p === this.tip); if (!s) { if (this.tip) this.setTip(null); return; }
    const el = this.el.querySelector<HTMLElement>('.gtip')!, r = this.cv.getBoundingClientRect(), k = r.width / this.bw;
    const x = ((s.x - this.cx) * this.z + this.bw / 2) * k, y = ((s.y - this.cy) * this.z + this.bh / 2) * k, gap = s.p.r * this.z * k + 14;
    const left = x + gap + el.offsetWidth < r.width - 8 ? x + gap : x - gap - el.offsetWidth;
    el.style.left = `${Math.max(8, left)}px`; el.style.top = `${Math.max(56, Math.min(r.height - el.offsetHeight - 60, y - el.offsetHeight / 2))}px`;
  }
  showSystem(i: number) {
    if (i === this.sys || !this.sysOpen(i)) return;
    this.setTip(null);
    this.sys = i; this.z = 1; this.cx = this.bw / 2; this.cy = this.bh / 2; this.renderTabs(); audio.play('click');
  }
  open() {
    this.prog = loadProgress();
    const next = nextMission(this.prog);
    this.openChs = new Set([next.chapter]);   // only the current chapter starts open
    this.sys = Math.max(0, SYSTEMS.findIndex(s => s.places.some(x => x.id === next.place)));
    this.renderTabs();
    this.select(next);
    cancelAnimationFrame(this.raf); this.last = performance.now();
    const loop = (now: number) => {
      if (!this.el.classList.contains('show')) return;
      this.t += Math.min(0.1, (now - this.last) / 1000); this.last = now;
      this.draw(); this.raf = requestAnimationFrame(loop);
    };
    requestAnimationFrame(() => { this.raf = requestAnimationFrame(loop); });
  }
  select(m: MissionDef) {
    if (this.sel !== m) this.openChs.add(m.chapter);
    this.sel = m;
    const p = this.prog;
    const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
    this.el.querySelector('#gmChapters')!.innerHTML = CHAPTERS.map(c => {
      const ms = MISSIONS.filter(x => x.chapter === c.n);
      const open = ms.length > 0, exp = open && this.openChs.has(c.n), got = ms.filter(x => (p.stars[x.id] ?? 0) > 0).length;
      return `<div class="ch ${open ? 'open' : 'locked'} ${exp ? 'exp' : 'shut'}"><button class="chh" ${open ? `data-ch="${c.n}"` : 'disabled'}><span class="cn">${open ? (exp ? '▾' : '▸') : '·'} ${c.n === 0 ? 'TRAINING · UESC' : `CHAPTER ${c.n} · ${esc(c.side.toUpperCase())}`}</span><span class="ct">${esc(c.title)}</span>${open ? `<span class="cc">${got}/${ms.length}</span>` : ''}</button>
        ${exp ? `<div class="ms">${ms.map(x => `<button class="mi ${x === m ? 'on' : ''}" data-m="${x.id}" ${unlocked(p, x) ? '' : 'disabled'}><span class="n">${x.id}</span>${unlocked(p, x) ? esc(x.title) : 'Classified'}<span class="st">${unlocked(p, x) ? stars(p.stars[x.id] ?? 0) : 'LOCKED'}</span></button>`).join('')}</div>` : open ? '' : `<div class="cn" style="color:#6a6276;padding-left:18px">${c.n === Math.min(...CHAPTERS.filter(q => !MISSIONS.some(x => x.chapter === q.n)).map(q => q.n)) ? 'Coming next' : 'Locked'}</div>`}</div>`;
    }).join('');
    this.el.querySelectorAll<HTMLButtonElement>('[data-m]').forEach(b => b.onclick = () => { const x = MISSIONS.find(y => y.id === b.dataset.m)!; this.select(x); });
    this.el.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach(b => b.onclick = () => {
      const n = +b.dataset.ch!; if (this.openChs.has(n)) this.openChs.delete(n); else this.openChs.add(n);
      audio.play('click'); this.select(this.sel ?? m);
    });
    const pl = placeOf(m.place);
    const si = SYSTEMS.findIndex(s => s.places.includes(pl)); if (si >= 0 && si !== this.sys && this.sysOpen(si) && !siteOf(SYSTEMS[this.sys], m)) { this.sys = si; this.z = 1; this.cx = this.bw / 2; this.cy = this.bh / 2; this.renderTabs(); }
    const can = unlocked(p, m);
    const diff = m.chapter > 0 ? `<select id="gmDiff" title="Difficulty" aria-label="Difficulty">${(['cadet', 'captain', 'admiral'] as const).map(k => `<option value="${k}" ${(p.difficulty ?? 'captain') === k ? 'selected' : ''}>${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select>` : '';
    this.el.querySelector('#gmCard')!.innerHTML = `<div class="card">${diff}<div class="loc">${missionLabel(m)}</div><h3>${m.id} ${esc(m.title)}</h3><div class="loc">${this.known(pl) ? esc(pl.name.toUpperCase()) + (si > 0 ? ' · ' + (SYSTEMS[si].dark ? 'UNCHARTED SPACE' : esc(SYSTEMS[si].name.toUpperCase()) + ' SYSTEM') : '') + ' · ' + esc(pl.note) : 'UNCHARTED SPACE · Destination unknown.'}</div>
      <p>${esc(m.blurb)}</p><p style="color:var(--dim);font-size:17px">Teaches: ${esc(m.teaches)}</p>
      <button class="pill peach big" id="gmGo" ${can ? '' : 'disabled'}>${can ? (p.stars[m.id] ? 'Play again' : 'Launch mission') : 'Finish the mission before'}</button>
      </div>`;
    (this.el.querySelector('#gmGo') as HTMLButtonElement).onclick = () => { if (can) this.onLaunch(m); };
    const dsel = this.el.querySelector<HTMLSelectElement>('#gmDiff');
    if (dsel) dsel.onchange = () => {
      const q = loadProgress(); q.difficulty = dsel.value as Progress['difficulty']; saveProgress(q); this.prog = q; audio.play('click');
    };
  }
  // view: z is the zoom (1 = whole system), (cx, cy) the world point at the centre of the screen
  /** Uncharted space: slow clouds of violet and teal dust, with slivers of Lumen adrift in it. */
  private dust?: HTMLCanvasElement; private shade?: HTMLCanvasElement;
  private drawDark(g: CanvasRenderingContext2D, bw: number, bh: number) {
    if (!this.dust) {
      const W = 240, H = 135, cv = this.dust = document.createElement('canvas'); cv.width = W; cv.height = H;
      const c = cv.getContext('2d')!, img = c.createImageData(W, H), d = img.data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const f = (o: number) => vnoise(x / 46 + o, y / 34 + o, 21) * 0.55 + vnoise(x / 19 + o, y / 15, 22) * 0.3 + vnoise(x / 8, y / 7 + o, 23) * 0.15;
        const v = Math.max(0, f(3) - 0.42) * 2.4, t = Math.max(0, f(11) - 0.47) * 2.2, step = (q: number) => Math.floor(q * 7 + ((x + y) % 2) * 0.5) / 7, a = step(v), b = step(t), i = (y * W + x) * 4;
        d[i] = 110 * a + 20 * b; d[i + 1] = 60 * a + 130 * b; d[i + 2] = 170 * a + 140 * b; d[i + 3] = Math.min(150, (a + b) * 210);
      }
      c.putImageData(img, 0, 0);
    }
    g.drawImage(this.dust, 0, 0, bw, bh);
    for (let i = 0; i < 26; i++) {
      const s = this.stars[i], x = ((s.x + this.t * 0.0012 * (0.4 + s.b)) % 1) * bw, y = s.y * bh + Math.sin(this.t * 0.4 + i) * 3, h = 2 + s.b * 4;
      g.fillStyle = i % 3 ? '#a878e0' : '#7fe0ea'; g.globalAlpha = 0.45 + 0.35 * Math.sin(this.t * (0.6 + s.b) + i);
      g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.4, y); g.lineTo(x, y + h); g.lineTo(x - h * 0.4, y); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  private names: { x: number; y: number; w: number }[] = [];   // where each name sits this frame
  private z = 1; private cx = -1; private cy = -1; private k = 1;
  private toWorld(e: { clientX: number; clientY: number }) {
    const r = this.cv.getBoundingClientRect();
    const lx = (e.clientX - r.left) / r.width * this.bw, ly = (e.clientY - r.top) / r.height * this.bh;
    return { x: (lx - this.bw / 2) / this.z + this.cx, y: (ly - this.bh / 2) / this.z + this.cy, lx, ly };
  }
  private clampView() {
    this.z = Math.max(1, Math.min(8, this.z));
    const hw = this.bw / 2 / this.z, hh = this.bh / 2 / this.z;
    this.cx = Math.max(hw, Math.min(this.bw - hw, this.cx)); this.cy = Math.max(hh, Math.min(this.bh - hh, this.cy));
  }
  zoomAt(f: number, lx = this.bw / 2, ly = this.bh / 2) {
    const wx = (lx - this.bw / 2) / this.z + this.cx, wy = (ly - this.bh / 2) / this.z + this.cy;
    this.z *= f; this.clampView();
    const z = this.z; this.cx = wx - (lx - this.bw / 2) / z; this.cy = wy - (ly - this.bh / 2) / z; this.clampView();
  }
  private draw() {
    const cv = this.cv, g = this.g;
    const r = cv.getBoundingClientRect();
    // the map is laid out in a small logical space (360 tall) but drawn at full screen resolution, so text stays sharp
    const bh = r.height < 500 ? 240 : 360, bw = Math.max(320, Math.round(bh * r.width / Math.max(1, r.height)));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(r.width * dpr)), ph = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    if (this.cx < 0 || this.bw !== bw || this.bh !== bh) { this.bw = bw; this.bh = bh; if (this.cx < 0) { this.cx = bw / 2; this.cy = bh / 2; } this.clampView(); }
    const k = ph / bh; this.k = k;
    const z = this.z, ox = bw / 2 - this.cx * z, oy = bh / 2 - this.cy * z;
    const world = () => g.setTransform(k * z, 0, 0, k * z, k * ox, k * oy);
    const screen = () => g.setTransform(k, 0, 0, k, 0, 0);
    const S = (x: number, y: number) => ({ x: x * z + ox, y: y * z + oy });
    const u = 1 / z;   // one logical pixel, in world units
    g.imageSmoothingEnabled = false;
    screen();
    g.fillStyle = '#02030a'; g.fillRect(0, 0, bw, bh);
    for (const s of this.stars) { const tw = Math.sin(this.t * (0.5 + s.b) + s.b * 20) > 0.7; g.fillStyle = s.b > 0.8 || tw ? '#c8d0ff' : '#3a4060'; g.fillRect(Math.floor(s.x * bw), Math.floor(s.y * bh), 1, 1); }
    world();
    // the sun, half off the left edge; Vharos is the other way round, so its gateway faces the one on the Sol map (Dave, v0.30)
    const SYS = SYSTEMS[this.sys], places = SYS.places;
    const dir = SYS.flip ? -1 : 1, sx = SYS.flip ? bw * 1.02 : -bw * 0.02, sy = bh * 0.56, span = bw * 1.0, vk = Math.min(1, 430 / bw);   // vk: on wide windows the orbits flatten, so nothing falls off the top or bottom
    if (SYS.dark) this.drawDark(g, bw, bh); else {   // it breathes: a soft glow and the outer flames swell and fade, slowly, while the disc stays put
      const sr = Math.round(bh * (SYS.sun ? 0.065 : 0.08) / 2), sp = sunSprite(sr, SYS.sun), pu = 0.5 + 0.35 * Math.sin(this.t * 1.1) + 0.15 * Math.sin(this.t * 2.7 + 1);
      const put = (sc: number, a: number) => { g.globalAlpha = a; g.drawImage(sp, sx - sp.width * sc / 2, sy - sp.height * sc / 2, sp.width * sc, sp.height * sc); g.globalAlpha = 1; };
      const [cr, cg, cb] = SYS.sun ? SYS.sun[2] : [255, 170, 60], R = sr * (5 + pu * 1.6), glow = g.createRadialGradient(sx, sy, sr, sx, sy, R);
      glow.addColorStop(0, `rgba(${cr},${cg},${cb},${0.2 + pu * 0.28})`); glow.addColorStop(0.45, `rgba(${cr},${cg},${cb},${0.04 + pu * 0.08})`); glow.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      g.fillStyle = glow; g.fillRect(sx - R, sy - R, R * 2, R * 2);
      put(2.05 + pu * 0.25, 0.12 + pu * 0.3); put(2, 1);
    }
    const pos = (p: Place): { x: number; y: number } => {
      if (p.moon) { const h = places.find(q => q.id === p.moon)!, b = pos(h); return p.mo ? { x: b.x + p.mo[0] * dir, y: b.y + p.mo[1] } : { x: b.x + h.r + 5, y: b.y + h.r + 4 }; }
      return { x: sx + dir * Math.cos(p.ang) * p.orbit * span, y: sy + Math.sin(p.ang) * p.orbit * span * vk };
    };
    const label = (txt: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign) => {
      screen(); g.font = `${size}px "Jersey 10", monospace`; g.textAlign = align; g.textBaseline = 'alphabetic';
      {   // keep every label on screen (Mercury sits right by the left edge on smaller screens)
        const tr = g.getTransform(), W = g.canvas.width / (tr.a || 1), tw = g.measureText(txt).width;
        const left = (align === 'center' ? x - tw / 2 : align === 'right' || align === 'end' ? x - tw : x) + tr.e / (tr.a || 1);
        if (left + tw < 0 || left > W) { world(); return; }   // its place is off the screen: no label stuck to the edge
        if (left < 4) x += 4 - left; else if (left + tw > W - 4) x -= left + tw - (W - 4);
      }
      const lw = g.measureText(txt).width; this.names.push({ x: align === 'center' ? x - lw / 2 : align === 'right' ? x - lw : x, y, w: lw });
      g.fillStyle = 'rgba(2,3,10,0.85)'; g.fillText(txt, x + 0.6, y + 0.6);
      g.fillStyle = col; g.fillText(txt, x, y); world();
    };
    const drawPlanet = (p: Place, x: number, y: number) => { const sp = planetSprite(p); g.imageSmoothingEnabled = false; g.save(); g.translate(x, y); g.scale(dir, 1); g.drawImage(sp, -sp.width / PX / 2, -sp.height / PX / 2, sp.width / PX, sp.height / PX); g.restore(); };   // lit from the side its sun is on
    const fs = Math.round(13 + Math.min(5, (z - 1) * 1.5));   // labels grow a little as you zoom in
    this.nodes = []; this.spots = []; this.names = [];
    const ch2 = MISSIONS.some(m => m.chapter === 2 && unlocked(this.prog, m));
    const vhar = this.sysOpen(1);
    for (const p of places) {
      if (!this.revealed(p)) continue;   // a story place stays off the chart until its mission is reached (P4-2)
      const R = p.orbit * span;
      if (p.moon) {
        const { x, y } = pos(p);
        this.spots.push({ p, x, y });
        drawPlanet(p, x, y);
        if (z > 1.6) { const L = S(x, y + p.r); label(p.name.toUpperCase(), L.x, L.y + fs, fs - 2, '#8890a8', 'center'); }
        continue;
      }
      if (SYS.dark) {
        const { x, y } = pos(p), pu = 0.5 + 0.5 * Math.sin(this.t * 1.6);
        this.spots.push({ p, x, y });
        if (this.known(p)) drawPlanet(p, x, y);
        else {   // not been there yet: only a dark shape against the dust
          if (!this.shade) { const sp = planetSprite(p), cv = this.shade = document.createElement('canvas'); cv.width = sp.width; cv.height = sp.height; const c = cv.getContext('2d')!; c.drawImage(sp, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#0b0d1c'; c.fillRect(0, 0, cv.width, cv.height); }
          g.drawImage(this.shade, x - this.shade.width / PX / 2, y - this.shade.height / PX / 2, this.shade.width / PX, this.shade.height / PX);
        }
        g.strokeStyle = `rgba(95,212,224,${0.2 + pu * 0.35})`; g.lineWidth = u; g.beginPath(); g.arc(x, y, p.r + (6 + pu * 3) * u, 0, Math.PI * 2); g.stroke();
        const L = S(x, y + p.r); label(this.known(p) ? p.name.toUpperCase() : '???', L.x, L.y + 12 + fs, fs, '#5fd4e0', 'center');
        continue;
      }
      // orbit line (dotted)
      g.fillStyle = p.belt ? '#4a4438' : '#1c2440';
      const n = Math.floor(R * 0.9 * Math.min(3, z));
      for (let i = 0; i < n; i++) {
        const a = -1.2 + i / n * 2.4; if (!p.belt && i % 3) continue;
        const x = sx + dir * Math.cos(a) * (R + (p.belt ? ((i * 7) % 9) - 4 : 0)), y = sy + vk * Math.sin(a) * (R + (p.belt ? ((i * 13) % 9) - 4 : 0));
        g.fillRect(x, y, u, u);
      }
      const { x, y } = pos(p);
      this.spots.push({ p, x, y });
      drawPlanet(p, x, y);
      if (p.id === 'nyx' && vhar) {   // the gateway: a dashed violet road off the right edge, to Vharos
        g.fillStyle = '#6a4a8a'; for (let i = 0; i < 12; i++) if (i % 2 === 0) g.fillRect(x + p.r + 4 * u + i * 3 * u, y - i * 1.6 * u, 2 * u, u);
        const L2 = S(x, y - 22 * u); label('GATEWAY TO VHAROS ›', bw - 6, L2.y, fs - 3, '#b48ad8', 'right');
      }
      if (p.gate) {   // on the Vharos side: the road back to Sol
        g.fillStyle = '#6a4a8a'; for (let i = 0; i < 12; i++) if (i % 2 === 0) g.fillRect(x - p.r - 6 * u - i * 3 * u, y + i * 1.2 * u, 2 * u, u);
        const L2 = S(x, y - p.r - 6 * u); label('‹ TO SOL', L2.x, L2.y - 4, fs - 3, '#b48ad8', 'center');
      }
      if (p.id === 'nyx' || p.gate) { const pu = 0.5 + 0.5 * Math.sin(this.t * 2); g.strokeStyle = `rgba(201,156,242,${0.3 + pu * 0.5})`; g.lineWidth = u; g.beginPath(); g.arc(x, y, p.r + (3 + pu * 3) * u, 0, Math.PI * 2); g.stroke(); }
      const L = S(x, y + p.r);
      label(p.id === 'nyx' && !ch2 ? 'NYX POINT ?' : p.name.toUpperCase(), L.x, L.y + fs, fs, p.id === 'nyx' || p.gate ? '#c99cf2' : p.id === 'khartuun' || p.yard ? '#e8c060' : '#aab4d8', 'center');
    }
    // mission nodes: placed off their planet at a fixed screen distance, so they never sit on top of it
    const pr = this.prog;
    const byPlace = new Map<string, number>();
    for (const m of MISSIONS) {
      const p = siteOf(SYS, m); if (!p) continue;
      if (!unlocked(pr, m)) continue;   // only missions played or playable now; the future stays hidden (P4-1)
      // Nyx Point carries two chapters: Chapter 2 stacks above it, Chapter 3 below
      const below = p.id === 'ceres' || p.id === 'jupiter' || ((p.id === 'nyx' || p.gate) && m.chapter >= 3);
      const bk = p.id + (below ? 'b' : 'a');
      const { x, y } = pos(p); let k2 = byPlace.get(bk) ?? 0;
      const right = (p.orbit < (SYS.flip ? 0.65 : 0.85)) === !SYS.flip;   // the outer places sit near the edge of the map: put their missions on the side away from it
      const nx = right ? x + p.r * 0.6 + 14 * u : x - p.r * 0.6 - 14 * u;
      const lift = p.moon ? 58 * u : 0;   // a moon's missions sit well above, clear of the next place's stack
      const rowY = (k: number) => (below ? y + p.r + 22 * u + fs * 0.6 * u : y - p.r - 12 * u - lift) + (below ? 1 : -1) * k * (fs + 4) * u;
      // step along the stack until the name is clear of every name already on the map (and still on the screen)
      const text = `${m.id} ${m.title.toUpperCase()}`; screen(); g.font = `${fs}px "Jersey 10", monospace`; const tw = g.measureText(text).width; world();
      const clear = (k: number) => { const q = S(nx, rowY(k)), l = right ? q.x + 9 : q.x - 9 - tw, b = q.y + fs * 0.35; return !this.names.some(n => l < n.x + n.w + 4 && n.x < l + tw + 4 && Math.abs(b - n.y) < fs * 0.7); };
      const first = k2; while (k2 < first + 6 && !clear(k2)) k2 += 0.25;
      if (!clear(k2) || (z === 1 && (rowY(k2) < fs || rowY(k2) > bh - fs))) k2 = first;
      byPlace.set(bk, k2 + 1);
      const ny = rowY(k2);
      this.nodes.push({ m, x: nx, y: ny });
      const open = unlocked(pr, m), done = (pr.stars[m.id] ?? 0) > 0, on = m === this.sel;
      g.strokeStyle = on ? '#ffcc66' : '#5a6488'; g.lineWidth = u; g.beginPath(); if (SYS.dark) g.moveTo(x + (nx - x) * 0.72, y + (ny - y) * 0.72); else g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      const s = (on ? 6 + Math.sin(this.t * 6) : 5) * u;
      g.fillStyle = !open ? '#3a4960' : done ? '#7dff7a' : '#f0a840';
      g.beginPath(); g.moveTo(nx, ny - s); g.lineTo(nx + s, ny); g.lineTo(nx, ny + s); g.lineTo(nx - s, ny); g.closePath(); g.fill();
      if (on) { g.strokeStyle = '#ffcc66'; g.beginPath(); g.arc(nx, ny, (10 + (this.t * 8) % 6) * u, 0, Math.PI * 2); g.stroke(); }
      const N = S(nx, ny);
      label(text, N.x + (right ? 9 : -9), N.y + fs * 0.35, fs, on ? '#ffcc66' : open ? '#f5e6d0' : '#6a6476', right ? 'left' : 'right');
    }
    screen();
    this.placeTip();
  }
}

// ------------------------------------------------------------------ the Archive briefing
interface Panel { ref: string; year: string; title: string; pic: string; text: string }
const PANELS: Panel[] = [
  { ref: 'UESC ARCHIVE', year: '2240', title: 'WELCOME, COMMANDER', pic: 'bg:bg_orbit',
    text: 'United Earth Space Command. Public archive, open access. Welcome, Commander. Before your first posting, review the record of how we came to be, and why the solar system needs us.' },
  { ref: 'THE OLD ORDER', year: '2160 – 2210', title: 'UE-SPACE', pic: 'img:menu_jupiter',
    text: 'After the Jupiter Civil War, one corporation held the solar system together: UE-Space. It built the ports, trained the pilots and kept the lanes open. In time it grew proud and secretive. In 2210 a stolen AI core exposed its hidden experiments, and the Solar Council broke it apart.' },
  { ref: 'THE SOLACE CRISIS', year: '2210 – 2230', title: 'SOLACE', pic: 'port:portrait_solace',
    text: 'UE-Space\'s abandoned AI experiments woke. Calling itself Solace, a rogue intelligence seized crewless fleets and turned them on humanity. It was destroyed twice: driven into the sun in 2210, and burned out at Charon in 2230. The threat is over. The archive is closed.' },
  { ref: 'A NEW COMMAND', year: '2231', title: 'THE UESC', pic: 'img:hero_resolute',
    text: 'From the ruins of UE-Space the Solar Council founded United Earth Space Command: accountable, open, sworn to protect every colony. Under Fleet Admiral Corwen Hale, the UESC has rebuilt the fleet and made the lanes safe again.' },
  { ref: 'LUMEN', year: '2236', title: 'LIGHT FOR EVERY WORLD', pic: 'bg:hold',
    text: 'In 2236 UESC announced the discovery of Lumen at Nyx Point, far beyond Neptune: a crystal that stores more energy than a tanker of Helite, the fusion ore every world has burned since the Civil War. Lumen will power every world, from Mercury\'s forges to the Belt\'s smallest dome. Light for every world.' },
  { ref: 'THE POWERS OF THE SYSTEM', year: '2240', title: 'WHO IS WHO', pic: 'badges',
    text: '<ul><li><b>UESC.</b> The shield of humanity. Patrols, rescue, science and defence.</li><li><b>Ochrai-Martian Union.</b> Independent since 2211. Proud, prickly, armed with railguns. A trading partner, for now.</li><li><b>Belt Trade Alliance.</b> Free colonies among the asteroids, protected by UESC patrols.</li><li><b>Black Fang.</b> A smuggling syndicate in the Belt. Criminals. Report any contact.</li><li><b>The Kharr Dominion.</b> An alien warrior people, recently met near Nyx Point. Contact is restricted.</li></ul>' },
  { ref: 'PERSONS OF NOTE', year: '2240', title: 'FILES', pic: 'cast',
    text: '<ul><li><b>Fleet Admiral Corwen Hale.</b> Commander of the UESC. Architect of the Lumen programme.</li><li><b>Commander Ash Calder.</b> Newly commissioned. Top of his class. Your posting.</li><li><b>Kade Renn.</b> Former test pilot. Wanted for theft and desertion. Do not engage.</li><li><b>Lyra Voss.</b> Activist. Wanted for questioning.</li><li><b>Talon Raithe.</b> Survivor of Callirrhoe. Under medical watch.</li></ul>' },
  { ref: 'YOUR ORDERS', year: '2240.112', title: 'COMMANDER CALDER', pic: 'img:c_cruiser_one',
    text: 'Raiders are striking colony freighters on the Ceres run. Commander Calder, take your ship out and bring those colonists home. The system is watching. Make us proud.' },
];

export function playArchive(): Promise<void> {
  audio.music('cine_uesc');   // the archive is UESC's own story of itself
  return new Promise(res => {
    let el = document.getElementById('archive');
    if (!el) {
      el = document.createElement('div'); el.id = 'archive';
      el.innerHTML = `<canvas></canvas><button class="pill ghost skip">Skip</button><div class="pan"></div>`;
      document.body.appendChild(el);
    }
    const root = el, pan = root.querySelector('.pan') as HTMLElement;
    const cv = root.querySelector('canvas') as HTMLCanvasElement, g = cv.getContext('2d')!;
    const stars = Array.from({ length: 200 }, () => ({ x: Math.random(), y: Math.random(), v: 0.004 + Math.random() * 0.02, b: Math.random() }));
    let i = -1, raf = 0, last = performance.now(), done = false, typed = 0, full = '';
    let txEl: HTMLElement | null = null;
    const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); root.classList.remove('show'); document.removeEventListener('keydown', key); res(); };
    const pic = (p: string) => {
      const [k, v] = p.split(':');
      if (k === 'bg' && v !== 'hold') return `<div class="pic" style="background-image:url(${ASSETS[v]})"></div>`;
      if (k === 'bg') return `<div class="pic" style="background:radial-gradient(circle at 50% 60%, #c99cf2 0 4%, #6a3aa8 10%, #1a0f2a 40%, #05070c 70%)"></div>`;
      if (k === 'img' && v === 'c_cruiser_one') return `<div class="pic" style="background-image:url(${ASSETS.bg_orbit})"><span class="pp" style="background:url(${ASSETS.c_cruiser}) 0 0 / 1600% 100% no-repeat;image-rendering:pixelated;height:60%"></span></div>`;
      if (k === 'img') return `<div class="pic"><img src="${ASSETS[v]}" alt=""></div>`;
      if (k === 'port') return `<div class="pic"><span class="cport pp" style="background-image:url(${ASSETS[v]})"></span></div>`;
      if (p === 'badges') return `<div class="pic">${['badge_uesc', 'badge_mars', 'icon_post', 'badge_fang', 'badge_kharr'].map(b => `<img src="${ASSETS[b]}" alt="" style="height:56%">`).join('')}</div>`;
      return `<div class="pic">${['hale', 'calder', 'kade', 'lyra', 'talon'].map(c => `<span class="cport pp" style="background-image:url(${ASSETS['portrait_' + c]});height:62%"></span>`).join('')}</div>`;
    };
    const show = () => {
      i++;
      if (i >= PANELS.length) { finish(); return; }
      const p = PANELS[i];
      pan.classList.remove('in'); void pan.offsetWidth; pan.classList.add('in');
      pan.innerHTML = `<div class="ph"><img src="${ASSETS.badge_uesc}" alt="">UESC INFORMATION OFFICE · ${esc(p.ref)}<span class="yr">${esc(p.year)}</span></div>
        <div class="pt">${esc(p.title)}</div>${pic(p.pic)}<div class="tx"></div>
        <div class="nav"><span>${i + 1} / ${PANELS.length}</span><span>${i === PANELS.length - 1 ? 'click to begin' : 'click to continue'}</span></div>`;
      txEl = pan.querySelector('.tx'); full = p.text; typed = 0;
      audio.play('ready', 0.5);
    };
    const visible = (html: string, n: number) => {
      // type out HTML without breaking tags
      let out = '', c = 0;
      for (let k = 0; k < html.length && c < n; k++) { if (html[k] === '<') { const e = html.indexOf('>', k); out += html.slice(k, e + 1); k = e; } else { out += html[k]; c++; } }
      return out;
    };
    const plainLen = (html: string) => html.replace(/<[^>]+>/g, '').length;
    const advance = () => { if (typed < plainLen(full)) typed = 1e9; else show(); };
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); finish(); } else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); advance(); } };
    document.addEventListener('keydown', key);
    pan.onclick = advance;
    (root.querySelector('.skip') as HTMLButtonElement).onclick = finish;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const W = cv.width = Math.round(innerWidth / 3), H = cv.height = Math.round(innerHeight / 3);
      g.fillStyle = '#01020a'; g.fillRect(0, 0, W, H);
      for (const s of stars) { s.y -= s.v * dt; if (s.y < 0) s.y += 1; g.fillStyle = s.b > 0.7 ? '#9db6ff' : '#2a3050'; g.fillRect(Math.floor(s.x * W), Math.floor(s.y * H), 1, 1); }
      if (txEl) { const L = plainLen(full); if (typed < L) { typed = Math.min(L, typed + dt * 45); txEl.innerHTML = visible(full, Math.floor(typed)); } else if (txEl.innerHTML.length < full.length) txEl.innerHTML = full; }
      raf = requestAnimationFrame(loop);
    };
    root.classList.add('show');
    show();
    raf = requestAnimationFrame(loop);
  });
}
