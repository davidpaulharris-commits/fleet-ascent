// Headless bot-vs-bot runs: node tools/sim/out.mjs <map> <species,species[,species]> <ally> <games> [maxMinutes]
import { World } from '../../src/game/World';
import { BotAI } from '../../src/game/ai';
import type { SpeciesId } from '../../src/game/data';

const [map = 'jovian', sp = 'uesc,kharr', ally = '0', games = '4', maxMin = '40'] = process.argv.slice(2);
const species = sp.split(',') as SpeciesId[];
const teamsBy: Record<string, number[]> = { '0': [0, 1, 2], '1': [0, 0, 1], '2': [0, 1, 0], '3': [0, 1, 1] };
const teams = species.length === 3 ? teamsBy[ally] : [0, 1];
const tally: Record<string, number> = {};
for (let g = 0; g < +games; g++) {
  const w = new World({ map, difficulty: 'captain', players: species.map((s, i) => ({ species: s, colour: '#fff', team: teams[i], human: i === 0 })) });
  const bots = species.map((_, i) => new BotAI(i, 'captain'));
  const dt = 0.1;
  if (process.env.NOPOST) for (const u of w.units) if (u.def.key === 'n_post') u.dead = true;
  if (process.env.NOSUPER) for (const p of w.players) p.superCd = 1e9;
  let derelictCaps = 0, seized = 0, snares = 0;
  w.onLog = (e) => { if (/captured/.test(e.text)) derelictCaps++; if (/seized/.test(e.text)) seized++; if (/Snare fired|War Cry|Barrage incoming/.test(e.text)) snares++; };
  while (w.winner === null && w.time < +maxMin * 60) { w.update(dt); for (const b of bots) b.think(w, dt); }
  const key = w.winner === null ? 'timeout' : 'team' + w.winner;
  tally[key] = (tally[key] ?? 0) + 1;
  const units = w.players.map(p => w.units.filter(u => u.side === p.side && u.ship).length);
  console.log(`game ${g}: ${key} at ${Math.round(w.time / 60)}m · ships ${units.join('/')} · built ${w.players.map(p => p.stats.built).join('/')} · lost ${w.players.map(p => p.stats.lost).join('/')} · planets ${w.planets.map(p => p.owner).join(',')} · post ${w.units.filter(u => u.def.key === 'n_post').map(u => u.side).join(',')} · research ${w.players.map(p => p.research.size).join('/')} · captures ${derelictCaps} · seizes ${seized} · supers ${snares}`);
}
console.log(JSON.stringify(tally));
