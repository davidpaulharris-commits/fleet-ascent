// Small helpers shared by the Chapter 5 missions.
import type { Unit } from '../game/World';
import type { Director } from './director';

export const FANG = '#ff6a6a', UESC = '#9db6ff', BELT = '#d8c8a0', SOLANCY = '#c99cf2';
export type P = { x: number; y: number };
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
export const nearest = <T extends P>(p: P, xs: T[]) => xs.reduce<T | undefined>((a, b) => !a || dist(p, b) < dist(p, a) ? b : a, undefined);
export const ids = (d: Director, key: string) => String(d.flags[key] ?? '').split(',').filter(Boolean).map(Number);
export const units = (d: Director, key: string) => ids(d, key).map(i => d.w.units.find(u => u.id === i)).filter((u): u is Unit => !!u);
export const later = (d: Director, sec: number, f: () => void) => { void d.wait(sec).then(f).catch(() => {}); };
export const tip = (d: Director, html: string, sec = 15) => { d.prompt(html); later(d, sec, () => d.prompt(null)); };
export const BF = 'Black Fang';

