// Siege test: N attackers of one species vs a lone starbase (+ its laser buoys). How long does it take?
import { World } from '../../src/game/World';
import type { SpeciesId } from '../../src/game/data';
const [att = 'uesc', def = 'kharr', comp = 'line:5,carrier:1', research = ''] = process.argv.slice(2);
for (let g = 0; g < 3; g++) {
  const w = new World({ map: 'jovian', difficulty: 'captain', players: [{ species: att as SpeciesId, colour: '#fff', team: 0, human: false }, { species: def as SpeciesId, colour: '#fff', team: 1, human: false }] });
  // clear everything but the defending starbase
  for (const u of w.units) if (!(u.side === 1 && u.def.key.endsWith('starbase'))) u.dead = true;
  w.update(0.05);
  const base = w.starbase(1)!;
  if (research) for (const r of research.split(',')) w.players[0].research.add(r);
  const ids: number[] = [];
  const K = w.players[0].sp.keys as Record<string, string>;
  for (const part of comp.split(',')) { const [k, n] = part.split(':'); for (let i = 0; i < +n; i++) ids.push(w.spawn(K[k] ?? k, 0, base.x - 420 + (i % 4) * 20, base.y - 40 + Math.floor(i / 4) * 30, 0).id); }
  w.issue(ids, { t: 'attack', id: base.id }, false);
  let first = -1;
  while (w.winner === null && w.time < 400) { w.update(0.1); if (first < 0 && base.lastHit > 0) first = w.time; }
  const alive = ids.filter(id => w.get(id)).length;
  console.log(`${att} ${comp} vs ${def} starbase: ${w.winner !== null ? 'KILLED in ' + Math.round(w.time - first) + 's of fighting' : `survived (hull ${Math.round(base.hull)} shield ${Math.round(base.shield)})`} · attackers left ${alive}/${ids.length}`);
}
