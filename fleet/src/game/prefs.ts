// Player preferences from the Settings screen (sound levels live in audio.ts). Saved in localStorage 'fa-prefs'.
export interface Prefs {
  master: number;          // 0..1, scales music and effects
  textSpeed: number;       // comms typing speed multiplier: 0.6 slow, 1 normal, 1.8 fast
  prompts: boolean;        // show tutorial prompts in missions
  klaxon: boolean;         // red-alert klaxon
  duckComms: boolean;      // quieter music while someone is talking
  reduceMotion: boolean;   // stop tickers, blinking and screen glides in menus
  vision: 'full' | 'fog' | 'open'; // map vision: full (shroud + sensor layer), fog only (charted space stays live), open map
  compass: 'auto' | 'on' | 'off';  // ship compass in missions (v0.29): auto = on at Cadet and in the Fleet Academy
  menuTheme: 'uesc' | 'kharr' | 'mars';      // the main menu's backdrop and colours
}
const DEFAULTS: Prefs = { master: 1, textSpeed: 1, prompts: true, klaxon: true, duckComms: true, reduceMotion: false, vision: 'full', compass: 'auto', menuTheme: 'uesc' };
let cur: Prefs = { ...DEFAULTS };
try { cur = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('fa-prefs') || '{}') }; } catch { /* no storage */ }
const subs: (() => void)[] = [];
export const prefs = {
  get: (): Readonly<Prefs> => cur,
  set(p: Partial<Prefs>) {
    cur = { ...cur, ...p };
    try { localStorage.setItem('fa-prefs', JSON.stringify(cur)); } catch { /* no storage */ }
    document.body.classList.toggle('reduce-motion', cur.reduceMotion);
    for (const f of subs) f();
  },
  on(f: () => void) { subs.push(f); },
};
document.body.classList.toggle('reduce-motion', cur.reduceMotion);
