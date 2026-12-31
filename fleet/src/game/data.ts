// All tunable numbers, species and maps live here.
import MAPS_JSON from './maps.json';

// ------------------------------------------------------------------ maps
/** Ion storm looks (v0.14): each storm has its own colour, and swirls and drifts in play. */
export type IonStyle = 'blue' | 'green' | 'violet' | 'amber';
export const ION_PALETTES: Record<IonStyle, string[]> = {
  blue: ['#04101e', '#08223c', '#0e3c60', '#1e6e8c', '#50b4c8', '#b4f0ff'],
  green: ['#06140c', '#0c2c18', '#165030', '#2a8050', '#60c088', '#c0ffd8'],
  violet: ['#120620', '#26104a', '#441c78', '#7034a8', '#a868dc', '#ecc8ff'],
  amber: ['#1a0c04', '#3a1c06', '#64340c', '#9a5a18', '#d89640', '#ffe0a0'],
};
export interface MapDef {
  id: string; name: string; blurb: string; players: number;
  /** F10 (v0.24): an XL skirmish map, about four times the area of Trinity */
  xl?: boolean;
  world: { w: number; h: number };
  starts: { x: number; y: number }[];
  posts: { x: number; y: number; name: string }[];
  planets: { name: string; x: number; y: number; r: number; kind: string; seed: number; art?: string }[];   // art: reuse another map's planet frames
  nodes: { kind: string; x: number; y: number }[];
  ion: { x: number; y: number; r: number; style?: IonStyle }[];
  deco?: number[][];
  opens?: number;                // a skirmish map that opens with this campaign chapter, so it spoils nothing
  campaign?: boolean;            // story maps: only the campaign uses them
  bounds?: number[][];           // play area polygon [[x, y], ...]; outside it is a dust wall ships can't enter
}
export const MAPS: MapDef[] = (MAPS_JSON as unknown as { maps: MapDef[] }).maps;
/** The maps offered in skirmish and online games. */
export const SKIRMISH_MAPS: MapDef[] = MAPS.filter(m => !m.campaign);
/** Size of the map being played. Mutated by setMap() before a World is built. */
export const WORLD = { w: 1400, h: 900 };
export function setMap(m: MapDef) { WORLD.w = m.world.w; WORLD.h = m.world.h; setRes(m.id); }
/** F12 (v0.24): the second resource. Everywhere it is Helite, the everyday helium-3 ice ore (pale gold); only at Nyx Point
 *  and on the Vharos side of its gate is it real Lumen crystal. The code key stays 'lumen' (saves, online play). */
export const LUMEN_MAPS = new Set(['c201', 'c202', 'c302', 'c303', 'c304', 'deepwatch', 'sharddrift']);
export const RES = { name: 'Helite', col: '#e8b84a', hex: 0xe8b84a, lumen: false };
export function setRes(mapId: string) {
  const l = LUMEN_MAPS.has(mapId);
  Object.assign(RES, l ? { name: 'Lumen', col: '#8ce0ff', hex: 0x8ce0ff, lumen: true } : { name: 'Helite', col: '#e8b84a', hex: 0xe8b84a, lumen: false });
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--res2', RES.col);
}

// ------------------------------------------------------------------ sides and species
export type Side = number;            // 0 = the human player, 1.. = bots
export const NEUTRAL = 9;             // Belt Trade Alliance stations and unsettled planets
export type SpeciesId = 'uesc' | 'kharr' | 'mars' | 'fang' | 'solace';   // 'solace' = The Solancy
export type Role = 'warship' | 'fighter' | 'support' | 'station' | 'buoy' | 'mine' | 'turret';
export type WeaponKind = 'beam' | 'torp' | 'bolt' | 'blast' | 'rail';
export type SpecialKind = 'stasis' | 'boarding' | 'bloodoath' | 'repair';

export interface Weapon { kind: WeaponKind; dmg: number; cd: number; range: number; cost: number }

export interface UnitDef {
  key: string;
  species: SpeciesId | 'neutral';
  name: string;           // class name shown in HUD
  short?: string;         // build tile label
  role: Role;
  sprite: string;         // texture key
  icon: string;           // HUD icon key
  cost: { alloy: number; lumen: number; crew: number };
  cmd: number;            // command points used
  build: number;          // seconds to build
  hull: number;
  shield: number;
  crew: number;
  speed: number;          // world px / second
  turn: number;           // radians / second
  radius: number;         // hit + selection radius
  sensor: number;
  weapons: Weapon[];
  energy?: number;        // weapon energy pool (beams, disruptors, rails)
  eRegen?: number;        // energy per second away from a supply point
  torps?: number;         // torpedo magazine
  buoys?: number;         // sensor buoys carried
  mines?: number;         // magnetic proximity mines carried
  turrets?: number;       // laser buoys carried
  special?: SpecialKind;
  heal?: boolean;
  cargo?: boolean;
  colonist?: boolean;
  crewless?: boolean;
  fighters?: { key: string; max: number; every: number };
  noBuoys?: boolean;      // a station that doesn't throw out laser buoys when attacked
  tint?: string;          // livery tint drawn over the sprite (raiders, unknown contacts)
  softBlast?: boolean;    // blows up with a small harmless shockwave (3.01's mining rigs)
  blurb: string;
}

const W = (kind: WeaponKind, dmg: number, cd: number, range: number, cost = 0): Weapon => ({ kind, dmg, cd, range, cost });
const FREE = { alloy: 0, lumen: 0, crew: 0 };

export const DEFS: Record<string, UnitDef> = {
  // ---------------- UESC - United Earth Space Command
  c_fighter: { key: 'c_fighter', species: 'uesc', name: 'Wasp fighter', role: 'fighter', sprite: 'c_fighter', icon: 'icon_fighter', cost: FREE, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 115, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.7, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by carriers. Rearms at its carrier.' },
  c_escort: { key: 'c_escort', species: 'uesc', name: 'Blade-class interceptor', short: 'Interceptor', role: 'warship', sprite: 'c_escort', icon: 'icon_escort', cost: { alloy: 260, lumen: 0, crew: 40 }, cmd: 1, build: 12,
    hull: 135, shield: 95, crew: 40, speed: 78, turn: 3.2, radius: 9, sensor: 210, weapons: [W('beam', 7, 1.0, 115, 3)], energy: 90, eRegen: 1.4, blurb: 'Fast, cheap screen. Good against fighters.' },
  c_cruiser: { key: 'c_cruiser', species: 'uesc', name: 'Lancer-class cruiser', short: 'Lancer', role: 'warship', sprite: 'c_cruiser', icon: 'icon_cruiser', cost: { alloy: 600, lumen: 110, crew: 120 }, cmd: 3, build: 24,
    hull: 380, shield: 270, crew: 120, speed: 46, turn: 1.8, radius: 14, sensor: 230, weapons: [W('beam', 15, 1.4, 145, 6), W('torp', 42, 5.0, 200)], energy: 160, eRegen: 1.8, torps: 6, special: 'stasis',
    blurb: 'Line ship. Stasis Lance freezes a target for 3s (fires on its own unless switched off).' },
  c_carrier: { key: 'c_carrier', species: 'uesc', name: 'Olympus-class carrier', short: 'Carrier', role: 'warship', sprite: 'c_carrier', icon: 'icon_carrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 950, shield: 520, crew: 280, speed: 28, turn: 0.9, radius: 24, sensor: 260, weapons: [W('beam', 26, 2.2, 165, 10)], energy: 260, eRegen: 3, fighters: { key: 'c_fighter', max: 6, every: 6 },
    blurb: 'Mothership. Launches up to 6 fighters, and recharges and rearms nearby ships.' },
  c_hospital: { key: 'c_hospital', species: 'uesc', name: 'Mercy-class hospital ship', short: 'Hospital', role: 'support', sprite: 'c_hospital', icon: 'icon_hospital', cost: { alloy: 320, lumen: 60, crew: 50 }, cmd: 1, build: 15,
    hull: 170, shield: 130, crew: 50, speed: 58, turn: 2.6, radius: 9, sensor: 200, weapons: [], heal: true,
    blurb: 'Restores crew and patches hulls of nearby ships.' },
  c_colony: { key: 'c_colony', species: 'uesc', name: 'Hearth-class colony ship', short: 'Colony', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true,
    blurb: 'Settles a free planet: +Alloy, +Helite, +Crew.' },
  c_freighter: { key: 'c_freighter', species: 'uesc', name: 'Hauler-class freighter', short: 'Freighter', role: 'support', sprite: 'c_freighter', icon: 'icon_freighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 0, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true,
    blurb: 'Mines Alloy and Helite automatically. Uses no Command.' },
  c_science: { key: 'c_science', species: 'uesc', name: 'Veilcutter-class scout', short: 'Science', role: 'support', sprite: 'c_science', icon: 'icon_science', cost: { alloy: 300, lumen: 80, crew: 40 }, cmd: 1, build: 14,
    hull: 140, shield: 130, crew: 40, speed: 66, turn: 2.8, radius: 10, sensor: 330, weapons: [], buoys: 3,
    blurb: 'Long-range sensors. Drops sensor buoys that give a live view of charted space.' },
  c_buoy: { key: 'c_buoy', species: 'uesc', name: 'Sensor buoy', role: 'buoy', sprite: 'c_buoy', icon: 'icon_buoy', cost: FREE, cmd: 0, build: 0,
    hull: 60, shield: 0, crew: 1, speed: 0, turn: 0, radius: 5, sensor: 190, weapons: [],
    blurb: 'Live sensor readings within its range. Fragile.' },
  c_minelayer: { key: 'c_minelayer', species: 'uesc', name: 'Warden-class minelayer', short: 'Minelayer', role: 'support', sprite: 'c_minelayer', icon: 'icon_minelayer', cost: { alloy: 380, lumen: 60, crew: 50 }, cmd: 2, build: 16,
    hull: 170, shield: 120, crew: 50, speed: 58, turn: 2.4, radius: 10, sensor: 200, weapons: [W('beam', 5, 1.2, 100, 3)], energy: 80, eRegen: 1.2, mines: 6, turrets: 2,
    blurb: 'UESC only. Lays magnetic proximity mines and laser buoys. Restocks at a starbase or captured station.' },
  c_mine: { key: 'c_mine', species: 'uesc', name: 'Magnetic mine', role: 'mine', sprite: 'c_mine', icon: 'icon_mine', cost: FREE, cmd: 0, build: 0,
    hull: 20, shield: 0, crew: 1, speed: 0, turn: 0, radius: 4, sensor: 40, weapons: [],
    blurb: 'Explodes when an enemy ship comes close. Hard to spot until they are right on top of it.' },
  c_laserbuoy: { key: 'c_laserbuoy', species: 'neutral', name: 'Laser buoy', role: 'turret', sprite: 'c_laserbuoy', icon: 'icon_laserbuoy', cost: FREE, cmd: 0, build: 0,
    hull: 90, shield: 40, crew: 1, speed: 0, turn: 0, radius: 6, sensor: 140, weapons: [W('beam', 6, 1.4, 110)],
    blurb: 'An unmanned laser turret that fires at any enemy in range.' },
  c_starbase: { key: 'c_starbase', species: 'uesc', name: 'Olympus Station', role: 'station', sprite: 'c_starbase', icon: 'icon_starbase', cost: FREE, cmd: 0, build: 0,
    hull: 6000, shield: 2000, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('beam', 14, 1.8, 200), W('torp', 28, 4.5, 230)],
    blurb: 'UESC headquarters and shipyard. Rearms and repairs nearby ships. Launches laser buoys when attacked.' },
  // ---------------- Kharr Dominion
  k_fighter: { key: 'k_fighter', species: 'kharr', name: 'Talon fighter', role: 'fighter', sprite: 'k_fighter', icon: 'icon_kfighter', cost: FREE, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 120, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.7, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by Dreadwings.' },
  k_raider: { key: 'k_raider', species: 'kharr', name: "Ghor'ak raider", short: 'Raider', role: 'warship', sprite: 'k_raider', icon: 'icon_raider', cost: { alloy: 240, lumen: 0, crew: 40 }, cmd: 1, build: 11,
    hull: 135, shield: 90, crew: 40, speed: 84, turn: 3.6, radius: 9, sensor: 210, weapons: [W('bolt', 7, 0.95, 115, 3)], energy: 90, eRegen: 1.4, special: 'boarding',
    blurb: 'Fast raider. Boarding parties hit crew once shields fall.' },
  k_warbird: { key: 'k_warbird', species: 'kharr', name: 'Vashti reaver', short: 'Reaver', role: 'warship', sprite: 'k_warbird', icon: 'icon_warbird', cost: { alloy: 640, lumen: 110, crew: 120 }, cmd: 3, build: 25,
    hull: 400, shield: 220, crew: 120, speed: 48, turn: 1.8, radius: 16, sensor: 230, weapons: [W('bolt', 16, 1.5, 140, 6.5), W('torp', 45, 5.2, 190)], energy: 160, eRegen: 1.8, torps: 6, special: 'bloodoath',
    blurb: 'Blood Oath: hits harder as its hull drops.' },
  k_dread: { key: 'k_dread', species: 'kharr', name: 'Vorkhan-class dreadnought', short: 'Dreadnought', role: 'warship', sprite: 'k_dread', icon: 'icon_kdread', cost: { alloy: 1600, lumen: 380, crew: 320 }, cmd: 7, build: 55,
    hull: 1500, shield: 520, crew: 320, speed: 17, turn: 0.55, radius: 26, sensor: 250, weapons: [W('blast', 95, 7.0, 225, 28), W('bolt', 9, 1.3, 120, 2)], energy: 300, eRegen: 3, special: 'bloodoath',
    blurb: 'Kharr only. Painfully slow, but its spinal blast cannon wrecks anything near the impact.' },
  k_carrier: { key: 'k_carrier', species: 'kharr', name: 'Dreadwing carrier', short: 'Carrier', role: 'warship', sprite: 'k_carrier', icon: 'icon_kcarrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 1050, shield: 420, crew: 280, speed: 30, turn: 0.9, radius: 24, sensor: 260, weapons: [W('bolt', 28, 2.3, 160, 10)], energy: 260, eRegen: 3, fighters: { key: 'k_fighter', max: 6, every: 6 }, special: 'bloodoath',
    blurb: 'Kharr mothership with Talon fighters. Rearms nearby ships.' },
  k_colony: { key: 'k_colony', species: 'kharr', name: 'Kharr settler', short: 'Colony', role: 'support', sprite: 'k_colony', icon: 'icon_kcolony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true, blurb: 'Settles a free planet: +Alloy, +Helite, +Crew.' },
  k_freighter: { key: 'k_freighter', species: 'kharr', name: 'Kharr hauler', short: 'Freighter', role: 'support', sprite: 'k_freighter', icon: 'icon_kfreighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 0, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true, blurb: 'Mines Alloy and Helite automatically. Uses no Command.' },
  k_starbase: { key: 'k_starbase', species: 'kharr', name: 'Kharr fortress', role: 'station', sprite: 'k_starbase', icon: 'icon_kstarbase', cost: FREE, cmd: 0, build: 0,
    hull: 6000, shield: 1900, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('bolt', 14, 1.8, 200), W('torp', 28, 4.5, 230)],
    blurb: 'Kharr headquarters and shipyard. Launches laser buoys when attacked.' },
  // ---------------- Ochrai-Martian Union: tough hulls, cheap, quick to build, kinetic railguns
  m_fighter: { key: 'm_fighter', species: 'mars', name: 'Gnat fighter', role: 'fighter', sprite: 'm_fighter', icon: 'icon_mfighter', cost: FREE, cmd: 0, build: 0,
    hull: 26, shield: 0, crew: 2, speed: 110, turn: 6, radius: 4, sensor: 120, weapons: [W('rail', 3, 0.75, 60, 2)], energy: 24, eRegen: 0, blurb: 'Launched by Hellas carriers.' },
  m_escort: { key: 'm_escort', species: 'mars', name: 'Dart-class gunboat', short: 'Gunboat', role: 'warship', sprite: 'm_escort', icon: 'icon_mescort', cost: { alloy: 250, lumen: 0, crew: 40 }, cmd: 1, build: 10,
    hull: 180, shield: 65, crew: 40, speed: 74, turn: 3.2, radius: 9, sensor: 205, weapons: [W('rail', 8.5, 1.2, 120, 3)], energy: 90, eRegen: 1.4, blurb: 'Armoured gunboat. Rail slugs punch partly through shields.' },
  m_cruiser: { key: 'm_cruiser', species: 'mars', name: 'Tharsis-class railcruiser', short: 'Railcruiser', role: 'warship', sprite: 'm_cruiser', icon: 'icon_mcruiser', cost: { alloy: 600, lumen: 110, crew: 120 }, cmd: 3, build: 21,
    hull: 500, shield: 200, crew: 120, speed: 44, turn: 1.8, radius: 14, sensor: 225, weapons: [W('rail', 20, 1.9, 155, 7), W('torp', 40, 5.5, 190)], energy: 160, eRegen: 1.8, torps: 6, special: 'repair',
    blurb: 'Line ship. Emergency Repairs patches its hull when badly damaged (fires on its own unless switched off).' },
  m_carrier: { key: 'm_carrier', species: 'mars', name: 'Hellas-class carrier', short: 'Carrier', role: 'warship', sprite: 'm_carrier', icon: 'icon_mcarrier', cost: { alloy: 1300, lumen: 280, crew: 260 }, cmd: 6, build: 40,
    hull: 1100, shield: 420, crew: 260, speed: 27, turn: 0.9, radius: 24, sensor: 255, weapons: [W('rail', 26, 2.4, 170, 10)], energy: 260, eRegen: 3, fighters: { key: 'm_fighter', max: 6, every: 6 },
    blurb: 'Armoured mothership with Gnat fighters. Rearms nearby ships.' },
  m_frigate: { key: 'm_frigate', species: 'mars', name: 'Ares siege frigate', short: 'Siege frigate', role: 'warship', sprite: 'm_frigate', icon: 'icon_mfrigate', cost: { alloy: 900, lumen: 220, crew: 150 }, cmd: 4, build: 32,
    hull: 520, shield: 180, crew: 150, speed: 34, turn: 1.1, radius: 17, sensor: 260, weapons: [W('rail', 70, 6.5, 330, 14), W('rail', 6, 1.2, 100, 1)], energy: 220, eRegen: 2.4,
    blurb: 'Mars only. A spinal railgun that outranges everything, but slow to reload. Keep it screened.' },
  m_hospital: { key: 'm_hospital', species: 'mars', name: 'Aid tender', short: 'Aid tender', role: 'support', sprite: 'm_hospital', icon: 'icon_mhospital', cost: { alloy: 300, lumen: 50, crew: 50 }, cmd: 1, build: 13,
    hull: 190, shield: 110, crew: 50, speed: 56, turn: 2.6, radius: 9, sensor: 200, weapons: [], heal: true,
    blurb: 'Restores crew and patches hulls of nearby ships.' },
  m_colony: { key: 'm_colony', species: 'mars', name: 'Homestead colony ship', short: 'Colony', role: 'support', sprite: 'm_colony', icon: 'icon_mcolony', cost: { alloy: 460, lumen: 90, crew: 100 }, cmd: 1, build: 17,
    hull: 190, shield: 50, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true, blurb: 'Settles a free planet: +Alloy, +Helite, +Crew.' },
  m_freighter: { key: 'm_freighter', species: 'mars', name: 'Ore-hauler', short: 'Freighter', role: 'support', sprite: 'm_freighter', icon: 'icon_mfreighter', cost: { alloy: 180, lumen: 0, crew: 20 }, cmd: 0, build: 8,
    hull: 130, shield: 30, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true, blurb: 'Mines Alloy and Helite automatically. Uses no Command.' },
  m_starbase: { key: 'm_starbase', species: 'mars', name: 'Tharsis Dock', role: 'station', sprite: 'm_starbase', icon: 'icon_mstarbase', cost: FREE, cmd: 0, build: 0,
    hull: 6400, shield: 1600, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('rail', 15, 1.9, 210), W('torp', 28, 4.5, 230)],
    blurb: 'Ochrai-Martian Union shipyard. Rearms and repairs nearby ships. Launches laser buoys when attacked.' },
  // ---------------- campaign-only ships
  r_gunboat: { key: 'r_gunboat', species: 'mars', name: 'Picker gunboat', short: 'Raider', role: 'warship', sprite: 'f_picker', icon: 'icon_f_picker', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 50, crew: 30, speed: 80, turn: 3.4, radius: 9, sensor: 200, weapons: [W('rail', 5, 1.2, 115, 2)], energy: 90, eRegen: 1.4,
    blurb: 'An ore tug with a railgun where the drill was, flying the Black Fang flag. Raiders run once badly hurt.' },
  r_greyhull: { key: 'r_greyhull', species: 'mars', name: 'Moray runner', short: 'Raider', role: 'warship', sprite: 'f_moray', icon: 'icon_f_moray', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 50, crew: 30, speed: 80, turn: 3.4, radius: 9, sensor: 200, weapons: [W('rail', 5, 1.2, 115, 2)], energy: 90, eRegen: 1.4,
    blurb: 'A long, low smuggler\'s ship of the Greyhulls, a Black Fang band. Raiders run once badly hurt.' },
  r_sim: { key: 'r_sim', species: 'mars', name: 'Dart gunboat', short: 'Raider', role: 'warship', sprite: 'm_escort', icon: 'icon_mescort', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 50, crew: 30, speed: 80, turn: 3.4, radius: 9, sensor: 200, weapons: [W('rail', 5, 1.2, 115, 2)], energy: 90, eRegen: 1.4, tint: '#a8a29a',
    blurb: 'A simulated raider. The Academy built it from an old Dart-class gunboat.' },
  u_drone: { key: 'u_drone', species: 'solace', name: 'Contact', short: 'Unknown', role: 'warship', sprite: 's_choir', icon: 'icon_s_choir', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 70, crew: 1, speed: 72, turn: 3.2, radius: 9, sensor: 170, weapons: [W('beam', 6, 1.1, 115, 2)], energy: 90, eRegen: 2, crewless: true, tint: '#3c4652',
    blurb: 'Black hull, no heat signature, no hail. Nothing aboard is breathing.' },
  u_watcher: { key: 'u_watcher', species: 'solace', name: 'Contact', short: 'Unknown', role: 'warship', sprite: 's_choir', icon: 'icon_s_choir', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 70, crew: 1, speed: 70, turn: 3, radius: 9, sensor: 150, weapons: [W('beam', 4, 1.5, 105, 2)], energy: 90, eRegen: 2, crewless: true, tint: '#3c4652',
    blurb: 'A black hull on patrol. It sees a long way, and it does not hail.' },
  c_hearthlight: { key: 'c_hearthlight', species: 'uesc', name: 'Colony freighter', short: 'Colony', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: FREE, cmd: 0, build: 0,
    hull: 560, shield: 150, crew: 100, speed: 34, turn: 1.8, radius: 12, sensor: 170, weapons: [],
    blurb: 'A colony freighter carrying settlers home from the Belt.' },
  c_tug: { key: 'c_tug', species: 'mars', name: 'Mining tug', short: 'Tug', role: 'support', sprite: 'm_freighter', icon: 'icon_mfreighter', cost: FREE, cmd: 0, build: 0,
    hull: 160, shield: 0, crew: 20, speed: 30, turn: 2, radius: 9, sensor: 120, weapons: [], tint: '#b0a898',
    blurb: 'A Kessler Deep mining tug. Dark and drifting.' },
  c_evac: { key: 'c_evac', species: 'uesc', name: 'Evacuation transport', short: 'Evac', role: 'support', sprite: 'c_freighter', icon: 'icon_freighter', cost: FREE, cmd: 0, build: 0,
    hull: 700, shield: 260, crew: 30, speed: 30, turn: 1.6, radius: 10, sensor: 170, weapons: [],
    blurb: 'A UESC evacuation transport. It cannot jump out until its drives have spun up.' },
  c_convoy: { key: 'c_convoy', species: 'uesc', name: 'Lumen freighter', short: 'Convoy', role: 'support', sprite: 'c_freighter', icon: 'icon_freighter', cost: FREE, cmd: 0, build: 0,
    hull: 420, shield: 140, crew: 20, speed: 24, turn: 1.6, radius: 9, sensor: 160, weapons: [],
    blurb: 'A Hauler-class freighter loaded with Lumen for Earth.' },
  // chapter 4 (v0.23): Mars campaign ships
  m_minelayer: { key: 'm_minelayer', species: 'mars', name: 'Furrow-class minelayer', short: 'Minelayer', role: 'support', sprite: 'm_freighter', icon: 'icon_minelayer', cost: FREE, cmd: 0, build: 0,
    hull: 240, shield: 90, crew: 50, speed: 54, turn: 2.4, radius: 10, sensor: 200, weapons: [W('rail', 5, 1.3, 105, 2)], energy: 80, eRegen: 1.2, mines: 8, turrets: 2, tint: '#ffd8a0',
    blurb: 'An Ochrai ore-hauler refitted to sow magnetic mines and laser buoys. Restocks at Tharsis Dock or a held station.' },
  m_courier: { key: 'm_courier', species: 'mars', name: 'Fast courier', short: 'Courier', role: 'support', sprite: 'm_escort', icon: 'icon_mescort', cost: FREE, cmd: 0, build: 0,
    hull: 420, shield: 160, crew: 12, speed: 70, turn: 3, radius: 9, sensor: 220, weapons: [], tint: '#f0e0c0',
    blurb: 'Daro Xenk\'s courier: stripped-out gunboat, oversized engines, a hold full of things nobody is meant to know about.' },
  c_dark: { key: 'c_dark', species: 'uesc', name: 'Experimental cruiser (dark)', short: 'Dark cruiser', role: 'warship', sprite: 'c_aurora', icon: 'icon_aurora', cost: FREE, cmd: 0, build: 0,
    hull: 380, shield: 270, crew: 1, speed: 48, turn: 1.8, radius: 14, sensor: 240, weapons: [W('beam', 15, 1.3, 150, 5), W('torp', 42, 5.0, 200)], energy: 200, eRegen: 2.4, torps: 6, crewless: true, tint: '#c8a0ff',
    blurb: 'An experimental cruiser with a Lumen core and no crew aboard. Its lights burn violet and it answers no hail.' },
  c_vigil: { key: 'c_vigil', species: 'uesc', name: 'Experimental cruiser', short: 'Experimental', role: 'warship', sprite: 'c_aurora', icon: 'icon_aurora', cost: FREE, cmd: 0, build: 0,
    hull: 380, shield: 270, crew: 1, speed: 46, turn: 1.8, radius: 14, sensor: 230, weapons: [W('beam', 15, 1.4, 145, 6), W('torp', 42, 5.0, 200)], energy: 160, eRegen: 1.8, torps: 6, special: 'stasis', crewless: true,
    blurb: 'Built on the Wildfire\'s lines, with a Lumen core. Nobody has ever been seen aboard one.' },
  c_darkfr: { key: 'c_darkfr', species: 'uesc', name: 'Lumen tender (dark)', short: 'Dark tender', role: 'warship', sprite: 'c_freighter', icon: 'icon_freighter', cost: FREE, cmd: 0, build: 0,
    hull: 260, shield: 140, crew: 1, speed: 52, turn: 2.4, radius: 9, sensor: 200, weapons: [W('beam', 8, 1.1, 125, 3)], energy: 120, eRegen: 2, crewless: true, tint: '#c8a0ff',
    blurb: 'A Lumen tender with no crew aboard, running dark.' },
  // Fleet Academy (v0.18): the cadet trainer and the orange training targets
  c_trainer: { key: 'c_trainer', species: 'uesc', name: 'Kestrel-class trainer', short: 'Trainer', role: 'warship', sprite: 'c_escort', icon: 'icon_escort', cost: FREE, cmd: 0, build: 0,
    hull: 220, shield: 140, crew: 60, speed: 78, turn: 3.2, radius: 9, sensor: 330, weapons: [W('beam', 8, 1.0, 120, 3)], energy: 120, eRegen: 4, tint: '#e8f0ff',
    blurb: 'A Fleet Academy trainer: a Blade hull with practice-rated guns and extra shielding.' },
  t_drone: { key: 't_drone', species: 'uesc', name: 'Training drone', short: 'Drone', role: 'warship', sprite: 'c_escort', icon: 'icon_escort', cost: FREE, cmd: 0, build: 0,
    hull: 30, shield: 5, crew: 1, speed: 64, turn: 3, radius: 8, sensor: 170, weapons: [W('beam', 3, 1.3, 105, 2)], energy: 90, eRegen: 2, crewless: true, tint: '#ff9a3a',
    blurb: 'An orange-striped Academy target drone. Practice-rated guns: they sting, they don\'t kill.' },
  t_target: { key: 't_target', species: 'uesc', name: 'Target buoy', short: 'Target', role: 'warship', sprite: 'c_buoy', icon: 'icon_buoy', cost: FREE, cmd: 0, build: 0,
    hull: 24, shield: 6, crew: 1, speed: 0, turn: 0, radius: 10, sensor: 60, weapons: [], crewless: true, tint: '#ff9a3a',
    blurb: 'An Academy target buoy, painted orange.' },
  t_barge: { key: 't_barge', species: 'uesc', name: 'Hardened target barge', short: 'Barge', role: 'warship', sprite: 'c_freighter', icon: 'icon_freighter', cost: FREE, cmd: 0, build: 0,
    hull: 150, shield: 60, crew: 1, speed: 0, turn: 0, radius: 11, sensor: 60, weapons: [], crewless: true, tint: '#ff9a3a',
    blurb: 'An armoured Academy target barge.' },
  // chapter 2: a one-off prototype, campaign only (Dave, 2026-12-27)
  c_aurora: { key: 'c_aurora', species: 'uesc', name: 'Aurora-class prototype cruiser', short: 'Prototype', role: 'warship', sprite: 'c_aurora', icon: 'icon_aurora', cost: FREE, cmd: 0, build: 0,
    hull: 620, shield: 360, crew: 100, speed: 58, turn: 2.2, radius: 15, sensor: 260, weapons: [W('beam', 15, 1.2, 150, 5), W('torp', 40, 5.0, 210)], energy: 190, eRegen: 2.2, torps: 8,
    blurb: 'UESC\'s first Lumen-powered ship. An experimental prototype with a Lumen core along her spine.' },
  // ---------------- cruiser classes 2 and 3 (v1.01), unlocked by the 'proto' and 'heavy' research
  c_trident: { key: 'c_trident', species: 'uesc', name: 'Trident-class cruiser', short: 'Trident', role: 'warship', sprite: 'c_trident', icon: 'icon_trident', cost: { alloy: 950, lumen: 240, crew: 140 }, cmd: 4, build: 38,
    hull: 600, shield: 360, crew: 140, speed: 54, turn: 2.0, radius: 16, sensor: 260, weapons: [W('beam', 6.3, 1.4, 150, 2), W('beam', 6.3, 1.4, 150, 2), W('beam', 6.3, 1.4, 150, 2), W('torp', 40, 5.0, 210)], energy: 190, eRegen: 2.2, torps: 8,
    blurb: 'Three prongs, three beams: she can fire them all at once. Faster and tougher than a Lancer.' },
  c_halberd: { key: 'c_halberd', species: 'uesc', name: 'Halberd-class heavy cruiser', short: 'Halberd', role: 'warship', sprite: 'c_halberd', icon: 'icon_halberd', cost: { alloy: 1350, lumen: 380, crew: 160 }, cmd: 5, build: 55,
    hull: 860, shield: 530, crew: 160, speed: 42, turn: 1.4, radius: 19, sensor: 260, weapons: [W('beam', 22, 1.4, 160, 7), W('torp', 50, 4.8, 210)], energy: 260, eRegen: 2.6, torps: 8, special: 'stasis',
    blurb: 'The heaviest cruiser Earth can build. Carries the Lancer\'s Stasis Lance on a hull twice as tough.' },
  k_zhakar: { key: 'k_zhakar', species: 'kharr', name: 'Zhakar stalker', short: 'Zhakar', role: 'warship', sprite: 'k_zhakar', icon: 'icon_k_zhakar', cost: { alloy: 980, lumen: 240, crew: 120 }, cmd: 4, build: 39,
    hull: 560, shield: 270, crew: 120, speed: 60, turn: 2.2, radius: 16, sensor: 250, weapons: [W('bolt', 15, 1.3, 145, 5), W('torp', 43, 5.0, 200)], energy: 190, eRegen: 2.2, torps: 8, special: 'bloodoath',
    blurb: 'A fast hunter with two blade arms. Blood Oath: hits harder as its hull drops.' },
  k_morvhan: { key: 'k_morvhan', species: 'kharr', name: 'Morvhan warhorn', short: 'Morvhan', role: 'warship', sprite: 'k_morvhan', icon: 'icon_k_morvhan', cost: { alloy: 1400, lumen: 380, crew: 170 }, cmd: 5, build: 56,
    hull: 840, shield: 400, crew: 170, speed: 40, turn: 1.4, radius: 20, sensor: 250, weapons: [W('bolt', 22, 1.5, 155, 7.5), W('torp', 58, 4.8, 205)], energy: 260, eRegen: 2.6, torps: 8, special: 'bloodoath',
    blurb: 'Two great horns round an open furnace. Blood Oath: hits harder as its hull drops.' },
  m_arsia: { key: 'm_arsia', species: 'mars', name: 'Arsia-class twin railcruiser', short: 'Arsia', role: 'warship', sprite: 'm_arsia', icon: 'icon_m_arsia', cost: { alloy: 890, lumen: 210, crew: 110 }, cmd: 4, build: 33,
    hull: 590, shield: 240, crew: 110, speed: 52, turn: 2.0, radius: 16, sensor: 250, weapons: [W('rail', 18, 1.6, 160, 6), W('torp', 40, 5.3, 200)], energy: 190, eRegen: 2.2, torps: 8, special: 'repair',
    blurb: 'Two railguns side by side on a stripped hull. Emergency Repairs when badly damaged.' },
  m_pavonis: { key: 'm_pavonis', species: 'mars', name: 'Pavonis-class heavy railcruiser', short: 'Pavonis', role: 'warship', sprite: 'm_pavonis', icon: 'icon_m_pavonis', cost: { alloy: 1260, lumen: 340, crew: 160 }, cmd: 5, build: 48,
    hull: 980, shield: 390, crew: 160, speed: 37, turn: 1.3, radius: 20, sensor: 250, weapons: [W('rail', 25, 1.8, 170, 8), W('torp', 52, 5.0, 205)], energy: 260, eRegen: 2.6, torps: 8, special: 'repair',
    blurb: 'Slabs of asteroid plate round one long rail. Emergency Repairs when badly damaged.' },
  c_concord: { key: 'c_concord', species: 'uesc', name: 'Diplomatic ship', short: 'Envoy', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: FREE, cmd: 0, build: 0,
    hull: 600, shield: 240, crew: 60, speed: 36, turn: 1.8, radius: 12, sensor: 180, weapons: [], tint: '#f0e8ff',
    blurb: 'An unarmed UESC diplomatic ship.' },
  // the Solancy's own ship line (chapter 2 on): bone-white hulls, violet keels, cyan shard-light
  s_choir: { key: 's_choir', species: 'solace', name: 'Choir drone', short: 'Choir', role: 'warship', sprite: 's_choir', icon: 'icon_s_choir', cost: { alloy: 235, lumen: 20, crew: 0 }, cmd: 1, build: 10,
    hull: 150, shield: 70, crew: 1, speed: 74, turn: 3.3, radius: 8, sensor: 170, weapons: [W('beam', 6, 1.1, 115, 2)], energy: 90, eRegen: 2, crewless: true,
    blurb: 'A crewless Solancy drone. They sing to each other on frequencies nobody else uses.' },
  s_psalm: { key: 's_psalm', species: 'solace', name: 'Psalm-class frigate', short: 'Psalm', role: 'warship', sprite: 's_psalm', icon: 'icon_s_psalm', cost: { alloy: 380, lumen: 60, crew: 30 }, cmd: 2, build: 15,
    hull: 260, shield: 110, crew: 40, speed: 66, turn: 2.8, radius: 10, sensor: 200, weapons: [W('beam', 8, 1.0, 125, 3)], energy: 110, eRegen: 2,
    blurb: 'A fast Solancy frigate, a shard of Lumen held between its twin prongs.' },
  s_hulk: { key: 's_hulk', species: 'solace', name: 'Grapple hulk', short: 'Hulk', role: 'warship', sprite: 's_hulk', icon: 'icon_s_hulk', cost: FREE, cmd: 0, build: 0,
    hull: 330, shield: 120, crew: 60, speed: 44, turn: 2, radius: 11, sensor: 200, weapons: [W('beam', 8, 1.3, 130, 3)], energy: 120, eRegen: 2,
    blurb: 'An old prison hull from K-7, refitted with grappling arms and shard-light. Solancy cultists crew it.' },
  s_litany: { key: 's_litany', species: 'solace', name: 'Litany-class cruiser', short: 'Litany', role: 'warship', sprite: 's_litany', icon: 'icon_s_litany', cost: { alloy: 760, lumen: 170, crew: 80 }, cmd: 3, build: 28,
    hull: 560, shield: 300, crew: 120, speed: 52, turn: 2, radius: 14, sensor: 240, weapons: [W('beam', 12, 1.2, 150, 4), W('torp', 34, 5.5, 200)], energy: 170, eRegen: 2.2, torps: 6,
    blurb: 'A long Solancy spire-cruiser, its keel lit with shard-light from end to end.' },
  s_requiem: { key: 's_requiem', species: 'solace', name: 'Requiem-class dreadnought', short: 'Requiem', role: 'warship', sprite: 's_requiem', icon: 'icon_s_requiem', cost: { alloy: 1650, lumen: 520, crew: 220 }, cmd: 7, build: 58,
    hull: 1500, shield: 700, crew: 300, speed: 34, turn: 1.1, radius: 22, sensor: 280, weapons: [W('beam', 18, 1.0, 170, 5), W('torp', 50, 4.5, 230)], energy: 260, eRegen: 3, torps: 10,
    blurb: 'A flying cathedral: buttressed wings, side spires, and a Lumen heart in the nave.' },
  // the ships Solace grows for himself (v1.05); what they can do is in solancy.ts
  s_mote: { key: 's_mote', species: 'solace', name: 'Mote', short: 'Mote', role: 'fighter', sprite: 's_mote', icon: 'icon_s_mote', cost: FREE, cmd: 0, build: 0,
    hull: 16, shield: 0, crew: 1, speed: 130, turn: 7, radius: 4, sensor: 120, weapons: [W('beam', 2.4, 0.8, 50, 2)], energy: 24, eRegen: 0, crewless: true,
    blurb: 'A splinter of Solace. It does not have a pilot. It has an opinion.' },
  s_echo: { key: 's_echo', species: 'solace', name: 'Echo mirror ship', short: 'Echo', role: 'warship', sprite: 's_echo', icon: 'icon_s_echo', cost: { alloy: 460, lumen: 140, crew: 0 }, cmd: 2, build: 20,
    hull: 450, shield: 250, crew: 1, speed: 62, turn: 2.6, radius: 13, sensor: 200, weapons: [W('beam', 16, 1.1, 135, 3)], energy: 120, eRegen: 2.2, crewless: true,
    blurb: 'A mirror with a ship behind it. She answers with whatever last hit her.' },
  s_siren: { key: 's_siren', species: 'solace', name: 'Siren caller', short: 'Siren', role: 'warship', sprite: 's_siren', icon: 'icon_s_siren', cost: { alloy: 900, lumen: 320, crew: 0 }, cmd: 4, build: 40,
    hull: 800, shield: 440, crew: 1, speed: 40, turn: 1.8, radius: 16, sensor: 260, weapons: [W('beam', 18, 1.4, 170, 3)], energy: 160, eRegen: 2.4, crewless: true,
    blurb: 'She sings to one crew at a time. For fifteen seconds they believe her.' },
  s_triptych: { key: 's_triptych', species: 'solace', name: 'Triptych shardship', short: 'Triptych', role: 'warship', sprite: 's_triptych', icon: 'icon_s_triptych', cost: { alloy: 1150, lumen: 380, crew: 0 }, cmd: 5, build: 48,
    hull: 1140, shield: 480, crew: 1, speed: 44, turn: 1.6, radius: 18, sensor: 260, weapons: [W('beam', 15, 1.1, 150, 4), W('beam', 15, 1.1, 150, 4)], energy: 240, eRegen: 3, crewless: true,
    blurb: 'Three shards round a heart of Lumen. She breaks apart, rings one ship, and closes.' },
  s_shard: { key: 's_shard', species: 'solace', name: 'Triptych shard', short: 'Shard', role: 'warship', sprite: 's_shard', icon: 'icon_s_shard', cost: FREE, cmd: 0, build: 0,
    hull: 285, shield: 120, crew: 1, speed: 90, turn: 4, radius: 9, sensor: 160, weapons: [W('beam', 14.5, 1.1, 110, 2)], energy: 120, eRegen: 2.4, crewless: true,
    blurb: 'One third of a Triptych.' },
  s_heart: { key: 's_heart', species: 'solace', name: 'Triptych heart', short: 'Heart', role: 'warship', sprite: 's_heart', icon: 'icon_s_heart', cost: FREE, cmd: 0, build: 0,
    hull: 285, shield: 120, crew: 1, speed: 20, turn: 2, radius: 8, sensor: 200, weapons: [], energy: 0, eRegen: 0, crewless: true,
    blurb: 'The Lumen core of a Triptych, left on its own while the shards hunt. Break it and they all go dark.' },
  s_reliquary: { key: 's_reliquary', species: 'solace', name: 'Reliquary', short: 'Reliquary', role: 'warship', sprite: 's_reliquary', icon: 'icon_s_reliquary', cost: { alloy: 1300, lumen: 300, crew: 0 }, cmd: 6, build: 50,
    hull: 1700, shield: 620, crew: 1, speed: 26, turn: 0.9, radius: 24, sensor: 250, weapons: [W('beam', 19, 1.4, 150, 4), W('beam', 19, 1.4, 150, 4)], energy: 240, eRegen: 3, crewless: true, fighters: { key: 's_mote', max: 5, every: 6 },
    blurb: 'Two hands of bone. They close round a dead ship, and she comes out singing.' },
  s_vessel: { key: 's_vessel', species: 'solace', name: 'The Vessel', short: 'Vessel', role: 'warship', sprite: 's_vessel', icon: 'icon_s_vessel', cost: FREE, cmd: 0, build: 0,
    hull: 4200, shield: 1600, crew: 1, speed: 20, turn: 0.6, radius: 34, sensor: 340, weapons: [W('beam', 24, 0.9, 190, 5), W('beam', 24, 0.9, 190, 5), W('torp', 60, 4.5, 240)], energy: 400, eRegen: 5, torps: 20, crewless: true, fighters: { key: 's_mote', max: 10, every: 3 },
    blurb: 'The body the Solancy have been growing for Solace. He is awake in it.' },
  s_rlancer: { key: 's_rlancer', species: 'solace', name: 'Remade Lancer', short: 'Remade', role: 'warship', sprite: 's_rlancer', icon: 'icon_s_rlancer', cost: FREE, cmd: 0, build: 0,
    hull: 410, shield: 215, crew: 1, speed: 42, turn: 1.7, radius: 14, sensor: 220, weapons: [W('beam', 15, 1.4, 145, 5)], energy: 160, eRegen: 2, crewless: true,
    blurb: 'A UESC Lancer, remade. The lights are on. Nobody is aboard.' },
  s_rvashti: { key: 's_rvashti', species: 'solace', name: 'Remade Vashti', short: 'Remade', role: 'warship', sprite: 's_rvashti', icon: 'icon_s_rvashti', cost: FREE, cmd: 0, build: 0,
    hull: 390, shield: 205, crew: 1, speed: 48, turn: 1.8, radius: 15, sensor: 220, weapons: [W('bolt', 18, 1.4, 130, 5)], energy: 160, eRegen: 2, crewless: true,
    blurb: 'A Kharr Vashti, remade. Her crew are honoured as dead.' },
  s_rtharsis: { key: 's_rtharsis', species: 'solace', name: 'Remade Tharsis', short: 'Remade', role: 'warship', sprite: 's_rtharsis', icon: 'icon_s_rtharsis', cost: FREE, cmd: 0, build: 0,
    hull: 465, shield: 185, crew: 1, speed: 40, turn: 1.6, radius: 15, sensor: 220, weapons: [W('rail', 19, 1.8, 160, 5)], energy: 160, eRegen: 2, crewless: true,
    blurb: 'An OMU Tharsis, remade. The rivets are still hers.' },
  s_templegun: { key: 's_templegun', species: 'solace', name: 'Temple gun', role: 'turret', sprite: 's_pylon', icon: 'icon_s_pylon', cost: FREE, cmd: 0, build: 0,
    hull: 700, shield: 260, crew: 1, speed: 0, turn: 0, radius: 9, sensor: 220, weapons: [W('beam', 11, 1.4, 190)],
    blurb: 'A shard-light pylon guarding the Solancy temple.' },
  s_temple: { key: 's_temple', species: 'solace', name: 'The Temple', role: 'station', sprite: 's_temple', icon: 'icon_s_temple', cost: FREE, cmd: 0, build: 0,
    hull: 9000, shield: 2000, crew: 900, speed: 0, turn: 0, radius: 100, sensor: 300, weapons: [], noBuoys: true,
    blurb: 'The cathedral at the heart of Erebus Hollow. It draws its power from the Lumen shards around it.' },
  d_starbase: { key: 'd_starbase', species: 'uesc', name: 'Old UE-Space station', role: 'station', sprite: 'd_deepwatch', icon: 'icon_d_deepwatch', cost: FREE, cmd: 0, build: 0,
    hull: 4000, shield: 700, crew: 300, speed: 0, turn: 0, radius: 32, sensor: 280, weapons: [W('beam', 8, 1.8, 190)], noBuoys: true,
    blurb: 'A UE-Space deepwatch station, decades old. Builds ships once it is ours again.' },
  d_relay: { key: 'd_relay', species: 'uesc', name: 'Old UE-Space sensor relay', role: 'station', sprite: 'd_relay', icon: 'icon_d_relay', cost: FREE, cmd: 0, build: 0,
    hull: 1200, shield: 0, crew: 0, speed: 0, turn: 0, radius: 20, sensor: 160, weapons: [], noBuoys: true,
    blurb: 'A UE-Space sensor relay, dark for thirty years. Its memory banks may still hold something.' },
  c_liner: { key: 'c_liner', species: 'uesc', name: 'Cruise liner', short: 'Liner', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: FREE, cmd: 0, build: 0,
    hull: 900, shield: 200, crew: 400, speed: 26, turn: 1.4, radius: 13, sensor: 160, weapons: [], tint: '#ffe8c8',
    blurb: 'The Starlit Meridian, a pleasure liner on the Neptune run. Eight hundred passengers.' },
  p_pirate: { key: 'p_pirate', species: 'mars', name: 'Snapjaw raider', short: 'Pirate', role: 'warship', sprite: 'f_snapjaw', icon: 'icon_f_snapjaw', cost: FREE, cmd: 0, build: 0,
    hull: 170, shield: 60, crew: 30, speed: 82, turn: 3.4, radius: 9, sensor: 200, weapons: [W('rail', 6, 1.2, 120, 2)], energy: 90, eRegen: 1.4,
    blurb: 'A Black Fang raider shaped like open jaws. No registry, and every one is different.' },
  p_turncoat: { key: 'p_turncoat', species: 'mars', name: 'Turncoat interceptor', short: 'Pirate', role: 'warship', sprite: 'f_turncoat', icon: 'icon_f_turncoat', cost: FREE, cmd: 0, build: 0,
    hull: 170, shield: 60, crew: 30, speed: 82, turn: 3.4, radius: 9, sensor: 200, weapons: [W('rail', 6, 1.2, 120, 2)], energy: 90, eRegen: 1.4,
    blurb: 'A stolen UESC interceptor in Black Fang paint, with a Mars engine bolted on where a pod was shot off.' },
  // chapter 5 (v1.04)
  f_picker: { key: 'f_picker', species: 'fang', name: 'Picker gunboat', short: 'Picker', role: 'warship', sprite: 'f_picker', icon: 'icon_f_picker', cost: { alloy: 200, lumen: 0, crew: 30 }, cmd: 1, build: 8,
    hull: 165, shield: 45, crew: 30, speed: 76, turn: 3.2, radius: 10, sensor: 200, weapons: [W('rail', 7.5, 1.2, 115, 2.5)], energy: 90, eRegen: 1.4,
    blurb: 'An ore tug with a railgun where the drill was. Cheap, stubborn, and flown by people with nothing left to lose.' },
  f_turncoat: { key: 'f_turncoat', species: 'fang', name: 'Turncoat interceptor', short: 'Turncoat', role: 'warship', sprite: 'f_turncoat', icon: 'icon_f_turncoat', cost: { alloy: 200, lumen: 0, crew: 40 }, cmd: 1, build: 8,
    hull: 150, shield: 80, crew: 40, speed: 82, turn: 3.2, radius: 9, sensor: 210, weapons: [W('beam', 5.5, 1.0, 115, 2.5), W('rail', 2.5, 1.4, 110, 1)], energy: 90, eRegen: 1.4,
    blurb: 'A stolen UESC interceptor in black paint, with a Mars engine where one pod used to be.' },
  f_snapjaw: { key: 'f_snapjaw', species: 'fang', name: 'Snapjaw raider', short: 'Snapjaw', role: 'warship', sprite: 'f_snapjaw', icon: 'icon_f_snapjaw', cost: { alloy: 200, lumen: 0, crew: 40 }, cmd: 1, build: 8,
    hull: 155, shield: 60, crew: 40, speed: 90, turn: 3.8, radius: 10, sensor: 200, weapons: [W('bolt', 9.5, 1.0, 85, 3)], energy: 90, eRegen: 1.6,
    blurb: 'Open jaws with a gun in the throat. Very fast, hits hard, and has to get close.' },
  f_limpet: { key: 'f_limpet', species: 'fang', name: 'Limpet boarder', short: 'Limpet', role: 'warship', sprite: 'f_limpet', icon: 'icon_f_limpet', cost: { alloy: 330, lumen: 40, crew: 60 }, cmd: 2, build: 16,
    hull: 300, shield: 90, crew: 60, speed: 62, turn: 2.6, radius: 11, sensor: 190, weapons: [W('bolt', 5, 1.2, 90, 2)], energy: 90, eRegen: 1.4, special: 'boarding',
    blurb: 'Grapples a ship whose shields are down and sends the crew across.' },
  f_moray: { key: 'f_moray', species: 'fang', name: 'Moray runner', short: 'Moray', role: 'warship', sprite: 'f_moray', icon: 'icon_f_moray', cost: { alloy: 300, lumen: 60, crew: 30 }, cmd: 1, build: 14,
    hull: 130, shield: 90, crew: 30, speed: 94, turn: 3.6, radius: 10, sensor: 280, weapons: [W('rail', 6, 1.2, 120, 2)], energy: 90, eRegen: 1.4,
    blurb: 'Long, low and lopsided. The fastest smuggler in the Belt, with eyes to match.' },
  f_onetusk: { key: 'f_onetusk', species: 'fang', name: 'One-Tusk cruiser', short: 'One-Tusk', role: 'warship', sprite: 'f_onetusk', icon: 'icon_f_onetusk', cost: { alloy: 500, lumen: 80, crew: 110 }, cmd: 3, build: 17,
    hull: 430, shield: 180, crew: 110, speed: 45, turn: 1.8, radius: 14, sensor: 230, weapons: [W('beam', 8, 1.4, 145, 3), W('rail', 12, 1.9, 165, 4), W('torp', 40, 5.4, 195)], energy: 160, eRegen: 1.8, torps: 4,
    blurb: 'A Lancer that lost a prong and gained a Mars railgun.' },
  f_carrion: { key: 'f_carrion', species: 'fang', name: 'Carrion cruiser', short: 'Carrion', role: 'warship', sprite: 'f_carrion', icon: 'icon_f_carrion', cost: { alloy: 500, lumen: 80, crew: 100 }, cmd: 3, build: 17,
    hull: 390, shield: 175, crew: 100, speed: 53, turn: 1.9, radius: 15, sensor: 220, weapons: [W('bolt', 13, 1.4, 135, 5), W('rail', 5, 1.6, 130, 1.5), W('torp', 40, 5.4, 190)], energy: 160, eRegen: 1.8, torps: 4, special: 'bloodoath',
    blurb: 'A dead Kharr Vashti flying again on one good side. The worse she is hurt, the harder she hits.' },
  f_honest: { key: 'f_honest', species: 'fang', name: 'Honest Face decoy', short: 'Honest Face', role: 'warship', sprite: 'f_honest', icon: 'icon_f_honest', cost: { alloy: 380, lumen: 40, crew: 40 }, cmd: 2, build: 17,
    hull: 320, shield: 90, crew: 40, speed: 50, turn: 2.2, radius: 12, sensor: 200, weapons: [W('rail', 15, 2.4, 130, 4), W('rail', 15, 2.4, 130, 4)], energy: 120, eRegen: 1.6,
    blurb: 'A freighter, as far as anyone can tell. Then the side of a container drops.' },
  f_corsair: { key: 'f_corsair', species: 'fang', name: 'Marauder corsair', short: 'Corsair', role: 'warship', sprite: 'f_corsair', icon: 'icon_f_corsair', cost: { alloy: 950, lumen: 270, crew: 170 }, cmd: 5, build: 39,
    hull: 930, shield: 315, crew: 170, speed: 38, turn: 1.3, radius: 20, sensor: 250, weapons: [W('rail', 10, 1.8, 165, 3), W('beam', 7, 1.4, 150, 2.5), W('bolt', 8, 1.5, 145, 2.5), W('rail', 6, 1.2, 130, 1.5), W('torp', 52, 4.9, 205)], energy: 260, eRegen: 2.6, torps: 8,
    blurb: 'Five guns, none of them matching. The only big warship the Black Fang ever built.' },
  f_queen: { key: 'f_queen', species: 'fang', name: 'Patchwork Queen', short: 'Queen', role: 'warship', sprite: 'f_queen', icon: 'icon_f_queen', cost: { alloy: 980, lumen: 210, crew: 260 }, cmd: 6, build: 32,
    hull: 1180, shield: 320, crew: 260, speed: 25, turn: 0.9, radius: 24, sensor: 250, weapons: [W('rail', 14, 2.3, 165, 5), W('beam', 12, 2.1, 160, 5)], energy: 260, eRegen: 3, fighters: { key: 'f_flea', max: 7, every: 5 },
    blurb: 'Three wrecks welded into one ship. Launches Fleas, and rearms ships nearby.' },
  f_flea: { key: 'f_flea', species: 'fang', name: 'Flea fighter', role: 'fighter', sprite: 'f_flea', icon: 'icon_f_flea', cost: FREE, cmd: 0, build: 0,
    hull: 18, shield: 0, crew: 1, speed: 124, turn: 6.5, radius: 4, sensor: 120, weapons: [W('rail', 2.8, 0.75, 55, 2)], energy: 24, eRegen: 0,
    blurb: 'A seat, a gun and one stolen engine.' },
  f_blade: { key: 'f_blade', species: 'fang', name: 'Marauder\'s Blade', short: 'Marauder\'s Blade', role: 'warship', sprite: 'f_blade', icon: 'icon_f_blade', cost: FREE, cmd: 0, build: 0,
    hull: 420, shield: 260, crew: 12, speed: 88, turn: 3.2, radius: 13, sensor: 280, weapons: [W('beam', 9, 1.1, 130, 2.5), W('beam', 9, 1.1, 130, 2.5), W('torp', 40, 5.0, 195)], energy: 180, eRegen: 3, torps: 6,
    blurb: 'Kade Renn\'s ship: a stolen stealth interceptor under thirty years of patches. Still Flying is what it says on the nose.' },
  l_larkspur: { key: 'l_larkspur', species: 'mars', name: 'Larkspur', short: 'Larkspur', role: 'warship', sprite: 'l_larkspur', icon: 'icon_l_larkspur', cost: FREE, cmd: 0, build: 0,
    hull: 230, shield: 210, crew: 6, speed: 100, turn: 4.4, radius: 11, sensor: 300, weapons: [W('beam', 7, 1.0, 125, 2.5)], energy: 120, eRegen: 2.5,
    blurb: 'Lyra Voss\'s ship. A slim old scout cruiser that turns on a coin and would rather not be seen.' },
  m_larkspurgun: { key: 'm_larkspurgun', species: 'mars', name: 'Larkspur', short: 'Larkspur', role: 'warship', sprite: 'l_larkspur', icon: 'icon_l_larkspur', cost: FREE, cmd: 0, build: 0,
    hull: 500, shield: 200, crew: 4, speed: 74, turn: 3.2, radius: 9, sensor: 225, weapons: [W('rail', 20, 1.9, 155, 7)], energy: 160, eRegen: 1.8,
    blurb: 'Lyra Voss\'s own ship: small, quick, and very hard to stop.' },
  c_rafttug: { key: 'c_rafttug', species: 'mars', name: 'Family tug', short: 'Tug', role: 'support', sprite: 'm_freighter', icon: 'icon_mfreighter', cost: FREE, cmd: 0, build: 0,
    hull: 170, shield: 0, crew: 30, speed: 30, turn: 2, radius: 9, sensor: 140, weapons: [], tint: '#d8c8a0',
    blurb: 'A mining tug with a whole raft of families aboard. No guns, no shields, and slow.' },
  c_pod: { key: 'c_pod', species: 'mars', name: 'Lifepod', role: 'support', sprite: 'f_flea', icon: 'icon_f_flea', cost: FREE, cmd: 0, build: 0,
    hull: 60, shield: 0, crew: 4, speed: 0, turn: 0, radius: 5, sensor: 60, weapons: [],
    blurb: 'A drifting lifepod.' },
  v_turret: { key: 'v_turret', species: 'neutral', name: 'Vault turret', role: 'turret', sprite: 'c_laserbuoy', icon: 'icon_laserbuoy', cost: FREE, cmd: 0, build: 0,
    hull: 420, shield: 120, crew: 1, speed: 0, turn: 0, radius: 7, sensor: 200, weapons: [W('beam', 9, 1.2, 190)],
    blurb: 'One of the Ganymede Vault\'s old guns. Thirty years without a service.' },
  v_lab: { key: 'v_lab', species: 'neutral', name: 'Ganymede Vault', role: 'station', sprite: 'd_relay', icon: 'icon_d_relay', cost: FREE, cmd: 0, build: 0,
    hull: 2600, shield: 900, crew: 20, speed: 0, turn: 0, radius: 24, sensor: 260, weapons: [], noBuoys: true,
    blurb: 'The ruined UE-Space station where the first AI Core was grown. Dr Virell\'s lab is inside.' },
  c_habdome: { key: 'c_habdome', species: 'uesc', name: 'Habitat domes', role: 'station', sprite: 'c_habdome', icon: 'icon_habdome', cost: FREE, cmd: 0, build: 0,
    hull: 1500, shield: 300, crew: 400, speed: 0, turn: 0, radius: 18, sensor: 180, weapons: [],
    blurb: 'Where the people of Proteus live.' },
  c_silo: { key: 'c_silo', species: 'uesc', name: 'Lumen silo', role: 'station', sprite: 'c_silo', icon: 'icon_freighter', cost: FREE, cmd: 0, build: 0,
    hull: 900, shield: 200, crew: 20, speed: 0, turn: 0, radius: 12, sensor: 140, weapons: [],
    blurb: 'Refined Lumen, waiting for the convoys.' },
  // Black Fang and Solancy bases, miners and settlers (v1.06)
  f_starbase: { key: 'f_starbase', species: 'fang', name: 'Hollowtooth', role: 'station', sprite: 'f_starbase', icon: 'icon_f_starbase', cost: FREE, cmd: 0, build: 0,
    hull: 5400, shield: 1500, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('rail', 9, 1.6, 205), W('beam', 6, 1.4, 195), W('torp', 28, 4.5, 230)],
    blurb: 'A mined-out rock with a mouthful of teeth and four stolen docks. Home, for anyone nobody else will have.' },
  f_freighter: { key: 'f_freighter', species: 'fang', name: 'Jackdaw scrapper', short: 'Jackdaw', role: 'support', sprite: 'f_freighter', icon: 'icon_f_freighter', cost: { alloy: 180, lumen: 0, crew: 15 }, cmd: 0, build: 8,
    hull: 100, shield: 30, crew: 15, speed: 54, turn: 2.8, radius: 9, sensor: 170, weapons: [], cargo: true, blurb: 'Mines Alloy and Helite automatically, and is not fussy about whose. Uses no Command.' },
  f_colony: { key: 'f_colony', species: 'fang', name: 'Squatter ark', short: 'Squatter', role: 'support', sprite: 'f_colony', icon: 'icon_f_colony', cost: { alloy: 420, lumen: 80, crew: 80 }, cmd: 1, build: 15,
    hull: 170, shield: 40, crew: 80, speed: 42, turn: 2, radius: 12, sensor: 170, weapons: [], colonist: true, blurb: 'Settles a free planet: +Alloy, +Helite, +Crew. Nobody signed anything.' },
  s_starbase: { key: 's_starbase', species: 'solace', name: 'The Cradle', role: 'station', sprite: 's_starbase', icon: 'icon_s_starbase', cost: FREE, cmd: 0, build: 0,
    hull: 5600, shield: 2400, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('beam', 14, 1.7, 200), W('torp', 28, 4.5, 230)],
    blurb: 'A great bone shell with a crystal garden in its mouth. The Solancy do not build ships here. They grow them.' },
  s_freighter: { key: 's_freighter', species: 'solace', name: 'Gleaner', short: 'Gleaner', role: 'support', sprite: 's_freighter', icon: 'icon_s_freighter', cost: { alloy: 210, lumen: 0, crew: 0 }, cmd: 0, build: 10,
    hull: 110, shield: 50, crew: 1, speed: 54, turn: 2.8, radius: 9, sensor: 170, weapons: [], cargo: true, crewless: true, blurb: 'Sweeps up Alloy and Helite automatically. Uses no Command, and no crew.' },
  s_colony: { key: 's_colony', species: 'solace', name: 'Seed ship', short: 'Seed', role: 'support', sprite: 's_colony', icon: 'icon_s_colony', cost: { alloy: 480, lumen: 140, crew: 0 }, cmd: 1, build: 20,
    hull: 150, shield: 90, crew: 1, speed: 40, turn: 2, radius: 12, sensor: 170, weapons: [], colonist: true, crewless: true, blurb: 'Settles a free planet. It opens, and the planet begins to hum.' },
  // ---------------- neutral (Belt Trade Alliance)
  n_post: { key: 'n_post', species: 'neutral', name: 'Helix Station', role: 'station', sprite: 'n_post', icon: 'icon_post', cost: FREE, cmd: 0, build: 0,
    hull: 1200, shield: 600, crew: 100, speed: 0, turn: 0, radius: 18, sensor: 220, weapons: [W('beam', 12, 1.2, 150)],
    blurb: 'A Belt Trade Alliance port. Order ships to seize it: steady Alloy and Helite, a freighter drop-off and a place to rearm.' },
};

export interface SpeciesDef {
  id: SpeciesId; name: string; short: string; adj: string;
  playable: boolean; lockNote: string;
  colour: string;                      // default player colour
  weapon: { outer: string; core: string; torp: string };
  shield: string;
  badge: string; tagline: string; traits: string[];
  station: string; prefix: string; names: string[];
  buildable: string[]; starter: string[];
  keys: { light: string; line: string; carrier: string; colony: string; freighter: string; support: string; heavy: string; starbase: string };
  lights?: string[]; lines?: string[];   // what the bot mixes its light and line ships from
  superweapon: 'snare' | 'warcry' | 'barrage' | 'bands' | 'reprise' | null; superName: string; superBlurb: string;
  dome: string;
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  uesc: {
    id: 'uesc', name: 'United Earth Space Command', short: 'UESC', adj: 'UESC', playable: true, lockNote: '',
    colour: '#9db6ff', weapon: { outer: '#ffc23a', core: '#fff3b8', torp: '#9de8ff' }, shield: '#8cc8ff',
    badge: 'badge_uesc', tagline: 'The all-rounders: balanced and defensive', traits: ['Stasis Lance cruisers', 'Warden minelayers', 'Temporal Snare from the starbase'],
    station: 'Olympus Station', prefix: 'UESC ',
    names: ['Olympus', 'Ganymede', 'Lagrange', 'Europa', 'Dione', 'Callisto', 'Titan', 'Ceres', 'Tethys', 'Thebe', 'Enceladus', 'Iapetus', 'Triton', 'Charon', 'Amalthea', 'Mercury', 'Vesta', 'Ariel'],
    buildable: ['c_freighter', 'c_escort', 'c_cruiser', 'c_trident', 'c_halberd', 'c_carrier', 'c_hospital', 'c_colony', 'c_science', 'c_minelayer'],
    starter: ['c_freighter', 'c_escort', 'c_cruiser'],
    keys: { light: 'c_escort', line: 'c_cruiser', carrier: 'c_carrier', colony: 'c_colony', freighter: 'c_freighter', support: 'c_hospital', heavy: '', starbase: 'c_starbase' },
    superweapon: 'snare', superName: 'Temporal Snare', superBlurb: 'Freezes every enemy ship in an area for 6 seconds.', dome: 'dome_c',
  },
  kharr: {
    id: 'kharr', name: 'Kharr Dominion', short: 'Kharr', adj: 'Kharr', playable: true, lockNote: '',
    colour: '#7dff7a', weapon: { outer: '#5aff5a', core: '#d8ffcc', torp: '#7dff6a' }, shield: '#9dff8a',
    badge: 'badge_kharr', tagline: 'A warrior race: aggressive brawlers', traits: ['Every ship hits 10% harder', 'Blood Oath: hit harder when hurt', 'Boarding raiders', 'Vorkhan blast-cannon dreadnought'],
    station: 'the Kharr fortress', prefix: 'KDV ',
    names: ["Gor'vash", "Krell'ak", "T'ruuk", "Vor'kel", "Drak'tar", "Mog'hai", "Zhar'ok", "Kuul'ra", "Bresh'na", "Tor'gal"],
    buildable: ['k_freighter', 'k_raider', 'k_warbird', 'k_zhakar', 'k_morvhan', 'k_carrier', 'k_dread', 'k_colony'],
    starter: ['k_freighter', 'k_raider', 'k_warbird'],
    keys: { light: 'k_raider', line: 'k_warbird', carrier: 'k_carrier', colony: 'k_colony', freighter: 'k_freighter', support: '', heavy: 'k_dread', starbase: 'k_starbase' },
    superweapon: 'warcry', superName: 'War Cry', superBlurb: 'Every Kharr weapon burns 50% hotter for 8 seconds.', dome: 'dome_k',
  },
  mars: {
    id: 'mars', name: 'Ochrai-Martian Union', short: 'Mars', adj: 'Martian', playable: true, lockNote: '',
    colour: '#ff9e5e', weapon: { outer: '#ffb070', core: '#fff0dc', torp: '#ffcf8a' }, shield: '#ffc89a',
    badge: 'badge_mars', tagline: 'Ochrai and human: tough, cheap, quick to build', traits: ['Miners at heart: 15% more from every load', 'Railguns punch through shields', 'Emergency Repairs on cruisers', 'Ares siege frigate'],
    station: 'Tharsis Dock', prefix: 'OMU ',
    names: ['Tharsis', 'Hellas', 'Arsia', 'Pavonis', 'Elysium', 'Utopia', 'Argyre', 'Noctis', 'Syrtis', 'Acidalia', 'Chryse', 'Isidis'],
    buildable: ['m_freighter', 'm_escort', 'm_cruiser', 'm_arsia', 'm_pavonis', 'm_frigate', 'm_carrier', 'm_hospital', 'm_colony'],
    starter: ['m_freighter', 'm_escort', 'm_cruiser'],
    keys: { light: 'm_escort', line: 'm_cruiser', carrier: 'm_carrier', colony: 'm_colony', freighter: 'm_freighter', support: 'm_hospital', heavy: 'm_frigate', starbase: 'm_starbase' },
    superweapon: 'barrage', superName: 'Rail Barrage', superBlurb: 'The dock shells an area: heavy damage to everything there after 2 seconds.', dome: 'dome_c',
  },
  fang: {
    id: 'fang', name: 'Black Fang', short: 'Black Fang', adj: 'Black Fang', playable: true, lockNote: '',
    colour: '#ff6a6a', weapon: { outer: '#ff4a4a', core: '#ffd0d0', torp: '#ff8a8a' }, shield: '#ff9a9a',
    badge: 'badge_fang', tagline: 'Pirates: cheap, quick, and paid in other people\'s ships', traits: ['Plunder: every ship they destroy pays them Alloy and Helite', 'Cheap ships, quickly built, in numbers', 'Limpets board, Honest Faces lie', 'Marauder corsair'],
    station: 'Hollowtooth', prefix: '', names: [],
    buildable: ['f_freighter', 'f_picker', 'f_turncoat', 'f_snapjaw', 'f_moray', 'f_limpet', 'f_honest', 'f_onetusk', 'f_carrion', 'f_corsair', 'f_queen', 'f_colony'],
    starter: ['f_freighter', 'f_picker', 'f_onetusk'],
    keys: { light: 'f_picker', line: 'f_onetusk', carrier: 'f_queen', colony: 'f_colony', freighter: 'f_freighter', support: '', heavy: '', starbase: 'f_starbase' },
    lights: ['f_picker', 'f_turncoat', 'f_snapjaw'], lines: ['f_onetusk', 'f_carrion'],
    superweapon: 'bands', superName: 'Call the Bands', superBlurb: 'Four raiders from the other bands jump in where you point, fight for 30 seconds, and leave.', dome: 'dome_k',
  },
  // The Solancy: the cult that serves Solace (Solace Armada merged in, v0.14). Internal id stays 'solace' (its ships, alien weapon sounds).
  solace: {
    id: 'solace', name: 'The Solancy', short: 'Solancy', adj: 'Solancy', playable: true, lockNote: 'Finish Chapter 8 of the campaign to unlock the Solancy in Skirmish',
    colour: '#c99cf2', weapon: { outer: '#b46aff', core: '#f0dcff', torp: '#d8b8ff' }, shield: '#e0c8ff',
    badge: 'badge_solancy', tagline: 'One mind, few ships, and none of them stay dead', traits: ['Gleaners bring home 40% more Helite', 'Sirens turn your own ships on you, for a while', 'Reliquaries remake ships with no crew left', 'Most ships need no crew, so no one can board them', 'Weakness: OMU railguns crack their crystal'],
    station: 'the Cradle', prefix: '', names: ['Lament', 'Vigil', 'Canticle', 'Antiphon', 'Evensong', 'Compline', 'Benediction', 'Kyrie', 'Plainsong', 'Matins', 'Vesper', 'Threnody'],
    buildable: ['s_freighter', 's_choir', 's_psalm', 's_echo', 's_litany', 's_triptych', 's_siren', 's_reliquary', 's_requiem', 's_colony'],
    starter: ['s_freighter', 's_choir', 's_litany'],
    keys: { light: 's_choir', line: 's_litany', carrier: 's_reliquary', colony: 's_colony', freighter: 's_freighter', support: '', heavy: 's_siren', starbase: 's_starbase' },
    lights: ['s_choir', 's_psalm'], lines: ['s_litany', 's_echo'],
    superweapon: 'reprise', superName: 'Reprise', superBlurb: 'Solancy ships lost in the last 40 seconds re-form where they fell, badly hurt, for good.', dome: 'dome_c',
  },
};
/** Names that turn up at random on small UESC ships. */
export const LITTLE_NAMES = ['Matilda', 'Evie'];
export const LITTLE_SHIPS = new Set(['c_escort', 'c_freighter', 'c_science', 'c_minelayer', 'c_hospital']);
export const SPECIES_ORDER: SpeciesId[] = ['uesc', 'kharr', 'mars', 'fang', 'solace'];
export const PLAYER_COLOURS = ['#9db6ff', '#7dff7a', '#ff9e5e', '#ff6a6a', '#c99cf2', '#6ff0ff', '#ffd23f', '#f0f0f0'];
export const NEUTRAL_COLOUR = '#f5c77e';

export interface ResearchDef {
  key: string; name: string; alloy: number; lumen: number; time: number; blurb: string;
  unlocks?: Partial<Record<SpeciesId, string>>;   // ship class this unlocks, per species (absent = that species can't research it)
  also?: string[];                                 // further researches that must be finished too
  needs?: string;                                  // another research that must be finished first
}
/** The first unfinished research that `r` still waits for, if any. */
export const missing = (r: ResearchDef, done: { has(k: string): boolean }): string | undefined => [r.needs, ...(r.also ?? [])].find(k => !!k && !done.has(k)) as string | undefined;
/** Sensor upgrade research: range bonus per level. */
export const SENSOR_STEP = 0.15;
export const RESEARCH: ResearchDef[] = [
  { key: 'colony', name: 'Colonial charter', alloy: 150, lumen: 80, time: 20, unlocks: { uesc: 'c_colony', kharr: 'k_colony', mars: 'm_colony', fang: 'f_colony', solace: 's_colony' }, blurb: 'Unlocks colony ships to settle free planets.' },
  { key: 'medical', name: 'Field medicine', alloy: 120, lumen: 90, time: 20, unlocks: { uesc: 'c_hospital', mars: 'm_hospital' }, blurb: 'Unlocks hospital ships that restore crew and patch hulls.' },
  { key: 'sensors', name: 'Deep-space sensors', alloy: 100, lumen: 100, time: 20, unlocks: { uesc: 'c_science' }, blurb: 'Unlocks Veilcutter scouts and their sensor buoys.' },
  { key: 'mines', name: 'Mine warfare', alloy: 200, lumen: 140, time: 30, unlocks: { uesc: 'c_minelayer' }, blurb: 'UESC only. Unlocks Warden minelayers: proximity mines and laser buoys.' },
  { key: 'rail', name: 'Siege railguns', alloy: 300, lumen: 200, time: 40, unlocks: { mars: 'm_frigate' }, blurb: 'Mars only. Unlocks the Ares siege frigate.' },
  { key: 'carrier', name: 'Carrier command', alloy: 300, lumen: 220, time: 45, unlocks: { uesc: 'c_carrier', kharr: 'k_carrier', mars: 'm_carrier', fang: 'f_queen', solace: 's_reliquary' }, blurb: 'Unlocks motherships that launch fighters and rearm the fleet.' },
  { key: 'dread', name: 'Spinal blast cannon', alloy: 400, lumen: 300, time: 55, unlocks: { kharr: 'k_dread' }, needs: 'carrier', blurb: 'Kharr only. Unlocks the Vorkhan dreadnought.' },
  { key: 'calling', name: 'The Calling', alloy: 250, lumen: 260, time: 45, unlocks: { solace: 's_siren' }, blurb: 'Solancy only. Grows Sirens, who sing enemy crews over to you for a while.' },
  { key: 'proto', name: 'Advanced cruisers', alloy: 400, lumen: 350, time: 75, unlocks: { uesc: 'c_trident', kharr: 'k_zhakar', mars: 'm_arsia', fang: 'f_corsair', solace: 's_triptych' }, needs: 'weapons', also: ['shields'], blurb: 'Unlocks your second cruiser class, faster and tougher than the first. Needs Weapon focusing and Shield harmonics.' },
  { key: 'heavy', name: 'Heavy cruisers', alloy: 700, lumen: 600, time: 120, unlocks: { uesc: 'c_halberd', kharr: 'k_morvhan', mars: 'm_pavonis', solace: 's_requiem' }, needs: 'proto', also: ['academy2'], blurb: 'Unlocks your heaviest cruiser. Needs Advanced cruisers and Officer academy II.' },
  { key: 'shields', name: 'Shield harmonics', alloy: 0, lumen: 260, time: 35, blurb: '+25% shields on all ships.' },
  { key: 'weapons', name: 'Weapon focusing', alloy: 0, lumen: 300, time: 40, blurb: '+20% weapon damage.' },
  { key: 'mining', name: 'Deep-core mining', alloy: 150, lumen: 120, time: 30, blurb: 'Freighters carry 40% more.' },
  // Sensor upgrade: four levels, each widening every ship's and station's vision; level 4 keeps all charted space live (no fog over it)
  ...[1, 2, 3, 4].map((n): ResearchDef => ({
    key: `scan${n}`, name: `Sensor upgrade ${['I', 'II', 'III', 'IV'][n - 1]}`, alloy: [0, 80, 150, 220][n - 1], lumen: [120, 180, 240, 320][n - 1], time: 25 + 10 * (n - 1),
    needs: n > 1 ? `scan${n - 1}` : undefined,
    blurb: n < 4 ? `+${SENSOR_STEP * 100}% sensor range for every ship and station (level ${n} of 4).`
      : `+${SENSOR_STEP * 100}% sensor range, and every part of space you have charted stays live: no fog over it (level 4 of 4).`,
  })),
  // Officer academy: five ranks, each +15 Command (30 at the start, up to 105)
  ...[1, 2, 3, 4, 5].map((n): ResearchDef => ({
    key: `academy${n}`, name: `Officer academy ${['I', 'II', 'III', 'IV', 'V'][n - 1]}`, alloy: 250 + 150 * (n - 1), lumen: 100 + 70 * (n - 1), time: 30 + 10 * (n - 1),
    needs: n > 1 ? `academy${n - 1}` : undefined, blurb: `+15 Command: a bigger fleet (rank ${n} of 5).`,
  })),
];
export const CMD = { start: 30, perRank: 15, ranks: 5 };

export const ECON = {
  start: { alloy: 1300, lumen: 320, crew: 420 },
  baseIncome: { alloy: 3, lumen: 0.6, crew: 2.2 },        // per second from a starbase
  colonyIncome: { alloy: 2.5, lumen: 1.2, crew: 2.0 },    // per owned planet
  postIncome: { alloy: 3.5, lumen: 1.6, crew: 0 },        // per owned trading post
  cargo: { alloy: 90, lumen: 34 },
  mineTime: 4,
  maxQueue: 6,
  supply: { station: 165, post: 125, carrier: 95, energy: 12, torpEvery: 3, buoyEvery: 8, mineEvery: 4, turretEvery: 10 },
};

// Stations: slow to recover, so a determined siege works
export const STATION = { shieldRegen: 0.015, shieldDelay: 8, hullRegen: 0.001, hullDelay: 10, buoys: 2, buoyRing: 52, buoyCd: 45, buoyMax: 4 };

// Warp-core breach when a ship dies: an expanding shockwave that hurts everything it reaches
export const SHOCK = { speed: 105, reach: (r: number) => 20 + r * 2.6, dmg: (r: number) => 8 + r * 2.2, blastSplash: 36 };

/** What each fleet is good at (v1.05): Mars crews bring home more from every load, and Kharr ships hit harder. */
export const FLEET_TRAIT = { marsLoad: 1.15, kharrDamage: 1.1, plunder: 0.1, gleaner: 1.4, marsCrystal: 1.2 };
export const SPECIALS = {
  stasis: { range: 170, dur: 3, cd: 15 },
  snare: { radius: 70, dur: 6, cd: 90, firstCd: 45 },
  warcry: { dur: 8, cd: 90, mult: 1.5 },
  barrage: { radius: 70, dmg: 140, delay: 2.2, cd: 80, firstCd: 45, range: 900 },
  bands: { ships: ['f_snapjaw', 'f_picker', 'f_turncoat', 'f_snapjaw'], stay: 30, delay: 2, radius: 70, cd: 110, firstCd: 230 },
  reprise: { back: 40, cmd: 10, hull: 0.4, cd: 110, firstCd: 60 },
  boarding: { range: 45, crewDmg: 26, cd: 8 },
  repair: { below: 0.45, amount: 0.3, dur: 6, cd: 40 },
  transfer: { range: 120, crew: 20, cd: 18, keep: 10 },
  buoy: { maxActive: 10 },
  mine: { trigger: 22, blast: 38, dmg: 80, arm: 2, maxActive: 30, pull: 130, drift: 55 },
  turret: { maxActive: 8 },
  rail: { pierce: 0.3 },
};

export const POWER_MODES = {
  balanced: { spd: 1, wpn: 1, shd: 1, label: 'Balanced' },
  attack: { spd: 0.9, wpn: 1.3, shd: 0.6, label: 'Weapons' },
  defend: { spd: 0.85, wpn: 0.8, shd: 1.8, label: 'Shields' },
  speed: { spd: 1.45, wpn: 0.75, shd: 0.8, label: 'Engines' },
} as const;
export type PowerMode = keyof typeof POWER_MODES;

export const DIFFICULTY = {
  cadet: { label: 'Cadet', income: 0.8, firstAttack: 240, grow: 1.0, think: 3 },
  captain: { label: 'Captain', income: 1.0, firstAttack: 180, grow: 1.25, think: 2 },
  admiral: { label: 'Admiral', income: 1.35, firstAttack: 130, grow: 1.5, think: 1.2 },
} as const;
export type Difficulty = keyof typeof DIFFICULTY;

export const STANCES = {
  aggressive: { label: 'Attack', chase: 420, look: 160 },
  defensive: { label: 'Defend', chase: 320, look: 70 },
  hold: { label: 'Hold', chase: 0, look: 0 },
  holdfire: { label: 'Hold fire', chase: 0, look: 0 },
} as const;
export type Stance = keyof typeof STANCES;
export type PatrolShape = 'circle' | 'square' | 'eight';
/** Group formations, picked on the bottom bar with several ships selected (V cycles). Circle on an attack surrounds the target. */
export const FORMATIONS = {
  none: { label: 'No formation', short: 'None', glyph: '', tip: 'Ships gather loosely round the point and each moves at its own speed' },
  triangle: { label: 'Triangle', short: 'Triangle', glyph: '▲', tip: 'An arrowhead pointing the way you send them, the heaviest ship at the tip' },
  circle: { label: 'Circle', short: 'Circle', glyph: '◯', tip: 'A ring round the point. Order an attack and they surround the target' },
  line: { label: 'Line', short: 'Line', glyph: '━', tip: 'Line abreast, side by side across the way you send them, so every gun bears' },
} as const;
export type Formation = keyof typeof FORMATIONS;

export const FOG = { cell: 4, startRadius: 280 };

/** Comeback help: with almost no warships left, a player goes on an emergency footing. */
export const EMERGENCY = { belowCmd: 3, alloyMult: 2.5, guardEvery: 40, firstGuard: 8 };
/** Freighters run for cover under a friendly station when enemy warships come close. */
export const FLEE = { threat: 170, clear: 260, wait: 4 };

// ------------------------------------------------------------------ game setup (skirmish)
export interface SetupPlayer { species: SpeciesId; colour: string; team: number; human: boolean; name?: string }
/** mission: a campaign mission id (1.01...). The mission script spawns every ship and decides who wins. */
export type Vision = 'full' | 'fog' | 'open';
export interface GameSetup { map: string; difficulty: Difficulty; players: SetupPlayer[]; mission?: string; vision?: Vision }
export const VERSION = 'v1.06';
