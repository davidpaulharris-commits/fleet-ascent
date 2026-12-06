// All tunable numbers for the prototype live here.
import MAP from './map.json';

export const WORLD = MAP.world;
export const MAPDATA = MAP;

export type Side = 0 | 1 | 2; // 0 = player (UESC), 1 = bot (Kharr), 2 = neutral
export type Role = 'warship' | 'fighter' | 'support' | 'station' | 'buoy' | 'mine' | 'turret';
export type WeaponKind = 'beam' | 'torp' | 'bolt' | 'blast';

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
  mines?: number;         // magnetic proximity mines carried
  turrets?: number;       // laser buoys carried
  special?: 'stasis' | 'boarding' | 'bloodoath';
  heal?: boolean;
  cargo?: boolean;
  colonist?: boolean;
  fighters?: { key: string; max: number; every: number };
  blurb: string;
}

const W = (kind: WeaponKind, dmg: number, cd: number, range: number, cost = 0): Weapon => ({ kind, dmg, cd, range, cost });

export const DEFS: Record<string, UnitDef> = {
  // ---------------- UESC - United Earth Space Council (player)
  c_fighter: { key: 'c_fighter', name: 'Wasp fighter', role: 'fighter', sprite: 'c_fighter', icon: 'icon_fighter', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 115, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.7, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by carriers. Rearms at its carrier.' },
  c_escort: { key: 'c_escort', name: 'Blade-class interceptor', role: 'warship', sprite: 'c_escort', icon: 'icon_escort', cost: { alloy: 260, lumen: 0, crew: 40 }, cmd: 1, build: 12,
    hull: 135, shield: 95, crew: 40, speed: 78, turn: 3.2, radius: 9, sensor: 210, weapons: [W('beam', 7, 1.0, 115, 3)], energy: 90, eRegen: 1.4, blurb: 'Fast, cheap screen. Good against fighters.' },
  c_cruiser: { key: 'c_cruiser', name: 'Vigil-class cruiser', role: 'warship', sprite: 'c_cruiser', icon: 'icon_cruiser', cost: { alloy: 600, lumen: 110, crew: 120 }, cmd: 3, build: 24,
    hull: 380, shield: 270, crew: 120, speed: 46, turn: 1.8, radius: 14, sensor: 230, weapons: [W('beam', 15, 1.4, 145, 6), W('torp', 42, 5.0, 200)], energy: 160, eRegen: 1.8, torps: 6, special: 'stasis',
    blurb: 'Line ship. Special: Stasis Lance freezes a target for 6s.' },
  c_carrier: { key: 'c_carrier', name: 'Olympus-class carrier', role: 'warship', sprite: 'c_carrier', icon: 'icon_carrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 950, shield: 520, crew: 280, speed: 28, turn: 0.9, radius: 24, sensor: 260, weapons: [W('beam', 26, 2.2, 165, 10)], energy: 260, eRegen: 3, fighters: { key: 'c_fighter', max: 6, every: 6 },
    blurb: 'Mothership. Launches up to 6 fighters, and recharges and rearms nearby ships.' },
  c_hospital: { key: 'c_hospital', name: 'Mercy-class hospital ship', role: 'support', sprite: 'c_hospital', icon: 'icon_hospital', cost: { alloy: 320, lumen: 60, crew: 50 }, cmd: 1, build: 15,
    hull: 170, shield: 130, crew: 50, speed: 58, turn: 2.6, radius: 9, sensor: 200, weapons: [], heal: true,
    blurb: 'Restores crew and patches hulls of nearby ships.' },
  c_colony: { key: 'c_colony', name: 'Hearth-class colony ship', role: 'support', sprite: 'c_colony', icon: 'icon_colony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true,
    blurb: 'Settles a free planet: +Alloy, +Lumen, +Crew.' },
  c_freighter: { key: 'c_freighter', name: 'Hauler-class freighter', role: 'support', sprite: 'c_freighter', icon: 'icon_freighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 0, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true,
    blurb: 'Mines Alloy and Lumen automatically.' },
  c_science: { key: 'c_science', name: 'Veilcutter-class scout', role: 'support', sprite: 'c_science', icon: 'icon_science', cost: { alloy: 300, lumen: 80, crew: 40 }, cmd: 1, build: 14,
    hull: 140, shield: 130, crew: 40, speed: 66, turn: 2.8, radius: 10, sensor: 330, weapons: [], buoys: 3,
    blurb: 'Long-range sensors. Drops sensor buoys that give a live view of charted space.' },
  c_buoy: { key: 'c_buoy', name: 'Sensor buoy', role: 'buoy', sprite: 'c_buoy', icon: 'icon_buoy', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 60, shield: 0, crew: 1, speed: 0, turn: 0, radius: 5, sensor: 190, weapons: [],
    blurb: 'Live sensor readings within its range. Fragile.' },
  c_minelayer: { key: 'c_minelayer', name: 'Warden-class minelayer', role: 'support', sprite: 'c_minelayer', icon: 'icon_minelayer', cost: { alloy: 380, lumen: 60, crew: 50 }, cmd: 2, build: 16,
    hull: 170, shield: 120, crew: 50, speed: 58, turn: 2.4, radius: 10, sensor: 200, weapons: [W('beam', 5, 1.2, 100, 3)], energy: 80, eRegen: 1.2, mines: 6, turrets: 2,
    blurb: 'Lays magnetic proximity mines and laser buoys. Restocks at a starbase or captured station.' },
  c_mine: { key: 'c_mine', name: 'Magnetic mine', role: 'mine', sprite: 'c_mine', icon: 'icon_mine', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 20, shield: 0, crew: 1, speed: 0, turn: 0, radius: 4, sensor: 40, weapons: [],
    blurb: 'Explodes when an enemy ship comes close. Hard to spot until they are right on top of it.' },
  c_laserbuoy: { key: 'c_laserbuoy', name: 'Laser buoy', role: 'turret', sprite: 'c_laserbuoy', icon: 'icon_laserbuoy', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 90, shield: 40, crew: 1, speed: 0, turn: 0, radius: 6, sensor: 140, weapons: [W('beam', 6, 1.4, 110)],
    blurb: 'An unmanned laser turret that fires at any enemy in range.' },
  c_starbase: { key: 'c_starbase', name: 'Olympus Station', role: 'station', sprite: 'c_starbase', icon: 'icon_starbase', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 4500, shield: 2000, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('beam', 32, 1.8, 200), W('torp', 55, 4.5, 230)],
    blurb: 'UESC headquarters and shipyard. Rearms and repairs nearby ships.' },
  // ---------------- Kharr Dominion (bot)
  k_fighter: { key: 'k_fighter', name: 'Talon fighter', role: 'fighter', sprite: 'k_fighter', icon: 'icon_kfighter', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 22, shield: 0, crew: 2, speed: 120, turn: 6, radius: 4, sensor: 120, weapons: [W('bolt', 3, 0.7, 55, 2)], energy: 24, eRegen: 0, blurb: 'Launched by Dreadwings.' },
  k_raider: { key: 'k_raider', name: "Ghor'ak raider", role: 'warship', sprite: 'k_raider', icon: 'icon_raider', cost: { alloy: 240, lumen: 0, crew: 40 }, cmd: 1, build: 11,
    hull: 135, shield: 75, crew: 40, speed: 84, turn: 3.6, radius: 9, sensor: 210, weapons: [W('bolt', 7, 0.95, 105, 3)], energy: 90, eRegen: 1.4, special: 'boarding',
    blurb: 'Fast raider. Boarding parties hit crew once shields fall.' },
  k_warbird: { key: 'k_warbird', name: 'Vashti warbird', role: 'warship', sprite: 'k_warbird', icon: 'icon_warbird', cost: { alloy: 640, lumen: 110, crew: 120 }, cmd: 3, build: 25,
    hull: 430, shield: 220, crew: 120, speed: 48, turn: 1.8, radius: 16, sensor: 230, weapons: [W('bolt', 16, 1.5, 140, 6.5), W('torp', 45, 5.2, 190)], energy: 160, eRegen: 1.8, torps: 6, special: 'bloodoath',
    blurb: 'Blood Oath: hits harder as its hull drops.' },
  k_dread: { key: 'k_dread', name: 'Vorkhan-class dreadnought', role: 'warship', sprite: 'k_dread', icon: 'icon_kdread', cost: { alloy: 1600, lumen: 380, crew: 320 }, cmd: 7, build: 55,
    hull: 1500, shield: 520, crew: 320, speed: 17, turn: 0.55, radius: 26, sensor: 250, weapons: [W('blast', 95, 7.0, 225, 28), W('bolt', 9, 1.3, 120, 2)], energy: 300, eRegen: 3, special: 'bloodoath',
    blurb: 'Kharr only. Painfully slow, but its spinal blast cannon wrecks anything near the impact.' },
  k_carrier: { key: 'k_carrier', name: 'Dreadwing carrier', role: 'warship', sprite: 'k_carrier', icon: 'icon_kcarrier', cost: { alloy: 1400, lumen: 300, crew: 280 }, cmd: 6, build: 45,
    hull: 1050, shield: 420, crew: 280, speed: 30, turn: 0.9, radius: 24, sensor: 260, weapons: [W('bolt', 28, 2.3, 160, 10)], energy: 260, eRegen: 3, fighters: { key: 'k_fighter', max: 6, every: 6 }, special: 'bloodoath',
    blurb: 'Kharr mothership with Talon fighters. Rearms nearby ships.' },
  k_colony: { key: 'k_colony', name: 'Kharr settler', role: 'support', sprite: 'k_colony', icon: 'icon_kcolony', cost: { alloy: 500, lumen: 100, crew: 100 }, cmd: 1, build: 20,
    hull: 160, shield: 60, crew: 100, speed: 40, turn: 2, radius: 12, sensor: 180, weapons: [], colonist: true, blurb: 'Settles planets.' },
  k_freighter: { key: 'k_freighter', name: 'Kharr hauler', role: 'support', sprite: 'k_freighter', icon: 'icon_kfreighter', cost: { alloy: 200, lumen: 0, crew: 20 }, cmd: 0, build: 10,
    hull: 110, shield: 40, crew: 20, speed: 52, turn: 2.6, radius: 9, sensor: 160, weapons: [], cargo: true, blurb: 'Mines resources.' },
  k_starbase: { key: 'k_starbase', name: 'Kharr fortress', role: 'station', sprite: 'k_starbase', icon: 'icon_kstarbase', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 4500, shield: 1900, crew: 600, speed: 0, turn: 0, radius: 30, sensor: 300, weapons: [W('bolt', 32, 1.8, 200), W('torp', 55, 4.5, 230)], blurb: 'Kharr headquarters.' },
  // ---------------- neutral
  n_post: { key: 'n_post', name: 'Helix Station', role: 'station', sprite: 'n_post', icon: 'icon_post', cost: { alloy: 0, lumen: 0, crew: 0 }, cmd: 0, build: 0,
    hull: 1200, shield: 600, crew: 100, speed: 0, turn: 0, radius: 18, sensor: 220, weapons: [W('beam', 12, 1.2, 150)],
    blurb: 'Independent Black Fang port. Capture it: steady Alloy and Lumen, a freighter drop-off and a place to rearm.' },
};

export const BUILDABLE: Record<number, string[]> = {
  0: ['c_freighter', 'c_escort', 'c_cruiser', 'c_carrier', 'c_hospital', 'c_colony', 'c_science', 'c_minelayer'],
  1: ['k_freighter', 'k_raider', 'k_warbird', 'k_carrier', 'k_dread', 'k_colony'],
};

// Ships every species can build from the start; everything else is unlocked through research
export const STARTER: Record<number, string[]> = {
  0: ['c_freighter', 'c_escort', 'c_cruiser'],
  1: ['k_freighter', 'k_raider', 'k_warbird'],
};

export interface ResearchDef {
  key: string; name: string; alloy: number; lumen: number; time: number; blurb: string;
  unlocks?: Partial<Record<Side, string>>;   // ship class this unlocks, per species (absent = that species can't research it)
  needs?: string;                            // another research that must be finished first
}
export const RESEARCH: ResearchDef[] = [
  { key: 'colony', name: 'Colonial charter', alloy: 150, lumen: 80, time: 20, unlocks: { 0: 'c_colony', 1: 'k_colony' }, blurb: 'Unlocks colony ships to settle Europa and Callirrhoe.' },
  { key: 'medical', name: 'Field medicine', alloy: 120, lumen: 90, time: 20, unlocks: { 0: 'c_hospital' }, blurb: 'Unlocks Mercy hospital ships that restore crew and patch hulls.' },
  { key: 'sensors', name: 'Deep-space sensors', alloy: 100, lumen: 100, time: 20, unlocks: { 0: 'c_science' }, blurb: 'Unlocks Veilcutter scouts and their sensor buoys.' },
  { key: 'mines', name: 'Mine warfare', alloy: 200, lumen: 140, time: 30, unlocks: { 0: 'c_minelayer' }, blurb: 'UESC only. Unlocks Warden minelayers: proximity mines and laser buoys.' },
  { key: 'carrier', name: 'Carrier command', alloy: 300, lumen: 220, time: 45, unlocks: { 0: 'c_carrier', 1: 'k_carrier' }, blurb: 'Unlocks motherships that launch fighters and rearm the fleet.' },
  { key: 'dread', name: 'Spinal blast cannon', alloy: 400, lumen: 300, time: 55, unlocks: { 1: 'k_dread' }, needs: 'carrier', blurb: 'Kharr only. Unlocks the Vorkhan dreadnought.' },
  { key: 'shields', name: 'Shield harmonics', alloy: 0, lumen: 260, time: 35, blurb: '+25% shields on all ships.' },
  { key: 'weapons', name: 'Lance focusing', alloy: 0, lumen: 300, time: 40, blurb: '+20% weapon damage.' },
  { key: 'mining', name: 'Deep-core mining', alloy: 150, lumen: 120, time: 30, blurb: 'Freighters carry 40% more.' },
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
  cmdCap: 30,
  maxQueue: 6,
  supply: { station: 165, post: 125, carrier: 95, energy: 12, torpEvery: 3, buoyEvery: 8, mineEvery: 4, turretEvery: 10 },
};

// Warp-core breach when a ship dies: an expanding shockwave that hurts everything it reaches
export const SHOCK = { speed: 105, reach: (r: number) => 20 + r * 2.6, dmg: (r: number) => 8 + r * 2.2, blastSplash: 36 };

export const SPECIALS = {
  stasis: { range: 170, dur: 6, cd: 34 },
  snare: { radius: 75, dur: 8, cd: 90, firstCd: 45 },
  warcry: { dur: 10, cd: 90, mult: 1.3 },
  boarding: { range: 45, crewDmg: 26, cd: 8 },
  buoy: { maxActive: 10 },
  mine: { trigger: 22, blast: 38, dmg: 80, arm: 2, maxActive: 30 },
  turret: { maxActive: 8 },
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

export const SIDE_NAMES = ['UESC', 'Kharr Dominion', 'Black Fang (neutral)'];

export const STANCES = {
  aggressive: { label: 'Attack', chase: 420, look: 160 },
  defensive: { label: 'Defend', chase: 320, look: 70 },
  hold: { label: 'Hold', chase: 0, look: 0 },
} as const;
export type Stance = keyof typeof STANCES;
export type PatrolShape = 'circle' | 'square' | 'eight';

export const FOG = { cell: 4, startRadius: 280 };
