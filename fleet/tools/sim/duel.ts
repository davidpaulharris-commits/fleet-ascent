// Ship duels: N of class A vs N of class B in open space, 40 runs (R=16 for fewer). Prints win rates and average time.
import { World } from '../../src/game/World';
import { DEFS, type SpeciesId } from '../../src/game/data';
const [a = 'c_cruiser', b = 'k_warbird', n = '1', extra = ''] = process.argv.slice(2);
const sp = (k: string) => (DEFS[k.split('+')[0]].species === 'solace' ? 'mars' : DEFS[k.split('+')[0]].species) as SpeciesId;   // the Solancy have no home side to build
let wa = 0, wb = 0, tt = 0;
const R = +(process.env.R ?? 40);
for (let g = 0; g < R; g++) {
  const w = new World({ map: 'jovian', difficulty: 'captain', players: [{ species: sp(a), colour: '#fff', team: 0, human: false }, { species: sp(b), colour: '#fff', team: 1, human: false }] });
  for (const u of w.units) u.dead = true;
  w.update(0.05);
  if (extra.includes('weapons1')) w.players[1].research.add('weapons');
  if (extra.includes('warcry1')) w.players[1].superCd = 0;
  const A: number[] = [], B: number[] = [];
  for (let i = 0; i < +n; i++) a.split('+').forEach((k, j) => A.push(w.spawn(k, 0, 500 - j * 25, 380 + i * 30 + j * 7, 0).id));
  for (let i = 0; i < +n; i++) b.split('+').forEach((k, j) => B.push(w.spawn(k, 1, 900 + j * 25, 380 + i * 30 + j * 7, Math.PI).id));
  for (const id of [...A, ...B]) w.get(id)!.stance = 'aggressive';
  w.issue(A, { t: 'amove', x: 900, y: 420 }, false); w.issue(B, { t: 'amove', x: 500, y: 420 }, false);
  let t0 = 0;
  while (w.time < 300) {
    w.update(0.1);
    if (extra.includes('warcry1') && w.superReady(1) && A.some(id => w.get(id)?.target !== -1)) w.castSuper(1);
    const la = A.filter(id => w.get(id) && !w.get(id)!.disabled).length, lb = B.filter(id => w.get(id) && !w.get(id)!.disabled).length;
    if (!t0 && w.units.some(u => u.target >= 0)) t0 = w.time;
    if (!la || !lb) { if (la) wa++; else if (lb) wb++; tt += w.time - t0; if (process.env.V) console.log(g, Math.round(w.time), la, lb, w.units.filter(u => u.ship).map(u => u.def.key + ":" + Math.round(u.hull)).join(" ")); break; }
  }
}
console.log(`${n}x ${a} vs ${n}x ${b}${extra ? ' (' + extra + ')' : ''}: ${a} ${Math.round(wa / R * 100)}% · ${b} ${Math.round(wb / R * 100)}% · avg ${Math.round(tt / R)}s`);
