// All tunable numbers for the prototype live here.
import MAP from './map.json';

export const WORLD = MAP.world;
export const MAPDATA = MAP;

export type Side = 0 | 1 | 2; // 0 = player (Concord), 1 = bot (Kharr), 2 = neutral
export type Role = 'warship' | 'fighter' | 'support' | 'station' | 'buoy';
export type WeaponKind = 'beam' | 'torp' | 'bolt';

export interface Weapon { kind: WeaponKind; dmg: number; cd: number; range: number; cost: number }

export interface UnitDef {
  key: string;
  name: string;           // class name shown in HUD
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
  energy?: number;        // weapon energy pool (beams, disruptors)
  eRegen?: number;        // energy per second away from a supply point
  torps?: number;         // torpedo magazine
  buoys?: number;         // sensor buoys carried
  special?: 'stasis' | 'boarding' | 'bloodoath';
  heal?: boolean;
  cargo?: boolean;
  colonist?: boolean;
  fighters?: { key: string; max: number; every: number };
  blurb: string;
}

const W = (kind: WeaponKind, dmg: number, cd: number, range: number, cost = 0): Weapon => ({ kind, dmg, cd, range, cost });

export const DEFS: Record<string, UnitDef> = {
  // ---------------- Terran Concord (player)
  c_fighter: { key: 'c_fighter', name: 'Wasp fighter', role: 'fighter', sprite: 'c_fighter', icon: 'icon_fighter', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 115, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.7, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by carriers. Rearms at its carrier.' },
  c_escort: { key: 'c_escort', name: 'Kestrel-class escort', role: 'warship', sprite: 'c_escort', icon: 'icon_escort', cost: { alloy: 260, lumen: 0, crew: 40 }, cmd: 1, build: 12,
    hull: 135, shield: 95, crew: 40, speed: 76, turn: 3.2, radius: 9, sensor: 210, weapons: [W('beam', 7, 0.95, 120, 3)], energy: 90, eRegen: 1.4, blurb: 'Fast, cheap screen. Good against fighters.' },
  c_cruiser: { key: 'c_cruiser', name: 'Lyra-class cruiser', role: 'warship', sprite: 'c_cruiser', icon: 'icon_cruiser', cost: { alloy: 600, lumen: 110, crew: 120 }, cmd: 3, build: 24,
    hull: 380, shield: 270, crew: 120, speed: 46, turn: 1.8, radius: 14, sensor: 230, weapons: [W('beam', 15, 1.1, 145, 6), W('torp', 42, 4.5, 200)], energy: 160, eRegen: 1.8, torps: 6, special: 'stasis',
    blurb: 'Line ship. Special: Stasis Lance freezes a target for 6s.' },
  c_carrier: { key: 'c_carrier', name: 'Haven-class carrier', role: 'warship', sprite: 'c_carrier', icon: 'icon_carrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 950, shield: 520, crew: 280, speed: 28, turn: 0.9, radius: 24, sensor: 260, weapons: [W('beam', 10, 1.0, 125, 4)], energy: 240, eRegen: 3, fighters: { key: 'c_fighter', max: 6, every: 6 },
    blurb: 'Mothership. Launches up to 6 fighters, and recharges and rearms nearby ships.' },
  c_hospital: { key: 'c_hospital', name: 'Mercy hospital ship', role: 'support', sprite: 'c_hospital', icon: 'icon_hospital', cost: { alloy: 320, lumen: 60, crew: 50 }, cmd: 1, build: 15,
    hull: 170, shield: 130, crew: 50, speed: 58, turn: 2.6, radius: 9, sensor: 200, weapons: [], heal: true,
    blurb: 'Restores crew and patches hulls of nearby ships.' },
  c_colony: { key: 'c_colony', name: 'Hearth colony ship', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true,
    blurb: 'Settles a free planet: +Alloy, +Lumen, +Crew.' },
  c_freighter: { key: 'c_freighter', name: 'Mule freighter', role: 'support', sprite: 'c_freighter', icon: 'icon_freighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 1, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true,
    blurb: 'Mines Alloy and Lumen automatically.' },
  c_science: { key: 'c_science', name: 'Pathfinder science vessel', role: 'support', sprite: 'c_science', icon: 'icon_science', cost: { alloy: 300, lumen: 80, crew: 40 }, cmd: 1, build: 14,
    hull: 140, shield: 130, crew: 40, speed: 66, turn: 2.8, radius: 10, sensor: 330, weapons: [], buoys: 3,
    blurb: 'Long-range sensors. Drops sensor buoys that give a live view of charted space.' },
  c_buoy: { key: 'c_buoy', name: 'Sensor buoy', role: 'buoy', sprite: 'c_buoy', icon: 'icon_buoy', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 60, shield: 0, crew: 1, speed: 0, turn: 0, radius: 5, sensor: 190, weapons: [],
    blurb: 'Live sensor readings within its range. Fragile.' },
  c_starbase: { key: 'c_starbase', name: 'Concord starbase', role: 'station', sprite: 'c_starbase', icon: 'icon_starbase', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 4500, shield: 2000, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('beam', 20, 0.9, 190), W('torp', 50, 4.5, 225)],
    blurb: 'Your headquarters and shipyard.' },
  // ---------------- Kharr Dominion (bot)
  k_fighter: { key: 'k_fighter', name: 'Talon fighter', role: 'fighter', sprite: 'k_fighter', icon: 'icon_kfighter', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 120, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.65, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by Dreadwings.' },
  k_raider: { key: 'k_raider', name: "Ghor'ak raider", role: 'warship', sprite: 'k_raider', icon: 'icon_raider', cost: { alloy: 240, lumen: 0, crew: 40 }, cmd: 1, build: 11,
    hull: 135, shield: 75, crew: 40, speed: 84, turn: 3.6, radius: 9, sensor: 210, weapons: [W('bolt', 7, 0.9, 105, 3)], energy: 90, eRegen: 1.4, special: 'boarding',
    blurb: 'Fast raider. Boarding parties hit crew once shields fall.' },
  k_warbird: { key: 'k_warbird', name: 'Vashti warbird', role: 'warship', sprite: 'k_warbird', icon: 'icon_warbird', cost: { alloy: 640, lumen: 110, crew: 120 }, cmd: 3, build: 25,
    hull: 430, shield: 220, crew: 120, speed: 48, turn: 1.8, radius: 16, sensor: 230, weapons: [W('bolt', 15, 1.2, 140, 6.5), W('torp', 45, 4.8, 190)], energy: 160, eRegen: 1.8, torps: 6, special: 'bloodoath',
    blurb: 'Blood Oath: hits harder as its hull drops.' },
  k_carrier: { key: 'k_carrier', name: 'Dreadwing carrier', role: 'warship', sprite: 'k_carrier', icon: 'icon_kcarrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 1050, shield: 420, crew: 280, speed: 30, turn: 0.9, radius: 24, sensor: 260, weapons: [W('bolt', 12, 1.0, 125, 4)], energy: 240, eRegen: 3, fighters: { key: 'k_fighter', max: 6, every: 6 }, special: 'bloodoath',
    blurb: 'Kharr mothership with Talon fighters. Rearms nearby ships.' },
  k_colony: { key: 'k_colony', name: 'Kharr settler', role: 'support', sprite: 'k_colony', icon: 'icon_kcolony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true, blurb: 'Settles planets.' },
  k_freighter: { key: 'k_freighter', name: 'Kharr hauler', role: 'support', sprite: 'k_freighter', icon: 'icon_kfreighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 1, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true, blurb: 'Mines resources.' },
  k_starbase: { key: 'k_starbase', name: 'Kharr fortress', role: 'station', sprite: 'k_starbase', icon: 'icon_kstarbase', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 4500, shield: 1900, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('bolt', 20, 0.9, 190), W('torp', 50, 4.5, 225)], blurb: 'Kharr headquarters.' },
  // ---------------- neutral
  n_post: { key: 'n_post', name: 'Quillari trading post', role: 'station', sprite: 'n_post', icon: 'icon_post', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 1200, shield: 600, crew: 100, speed: 0, turn: 0, radius: 18, sensor: 220, weapons: [W('beam', 10, 1.0, 150)],
    blurb: 'Capture it: steady Alloy and Lumen, and a freighter drop-off.' },
};

export const BUILDABLE: Record<number, string[]> = {
  0: ['c_escort', 'c_cruiser', 'c_carrier', 'c_hospital', 'c_colony', 'c_freighter', 'c_science'],
  1: ['k_raider', 'k_warbird', 'k_carrier', 'k_colony', 'k_freighter'],
};

export interface ResearchDef { key: string; name: string; alloy: number; lumen: number; time: number; blurb: string }
export const RESEARCH: ResearchDef[] = [
  { key: 'shields', name: 'Shield harmonics', alloy: 0, lumen: 260, time: 35, blurb: '+25% shields on all ships.' },
  { key: 'weapons', name: 'Lance focusing', alloy: 0, lumen: 300, time: 40, blurb: '+20% weapon damage.' },
  { key: 'mining', name: 'Deep-core mining', alloy: 150, lumen: 120, time: 30, blurb: 'Freighters carry 40% more.' },
  { key: 'academy', name: 'Officer academy', alloy: 400, lumen: 150, time: 40, blurb: '+10 Command (bigger fleets).' },
];

export const ECON = {
  start: { alloy: 1300, lumen: 320, crew: 420 },
  baseIncome: { alloy: 3, lumen: 0.6, crew: 2.2 },        // per second from a starbase
  colonyIncome: { alloy: 2.5, lumen: 1.2, crew: 2.0 },    // per owned planet
  postIncome: { alloy: 3.5, lumen: 1.6, crew: 0 },        // per owned trading post
  cargo: { alloy: 90, lumen: 34 },
  mineTime: 4,
  cmdCap: 20,
  maxQueue: 6,
  supply: { station: 165, post: 125, carrier: 95, energy: 12, torpEvery: 3, buoyEvery: 8 },
};

export const SPECIALS = {
  stasis: { range: 170, dur: 6, cd: 34 },
  snare: { radius: 75, dur: 8, cd: 90, firstCd: 45 },
  warcry: { dur: 10, cd: 90, mult: 1.3 },
  boarding: { range: 45, crewDmg: 26, cd: 8 },
  buoy: { maxActive: 10 },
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
  captain: { label: 'Captain', income: 1.15, firstAttack: 180, grow: 1.25, think: 2 },
  admiral: { label: 'Admiral', income: 1.5, firstAttack: 130, grow: 1.5, think: 1.2 },
} as const;
export type Difficulty = keyof typeof DIFFICULTY;

export const SIDE_NAMES = ['Terran Concord', 'Kharr Dominion', 'Neutral'];

export const FOG = { cell: 4, startRadius: 280 };
