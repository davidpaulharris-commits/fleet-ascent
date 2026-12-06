// A passive "player" (side 0 never builds warships, just keeps freighters) vs a bot: does the economy survive?
import { World } from '../../src/game/World';
import { BotAI } from '../../src/game/ai';
import type { SpeciesId, Difficulty } from '../../src/game/data';
const [sp = 'uesc,kharr', diff = 'captain', mins = '20'] = process.argv.slice(2);
const species = sp.split(',') as SpeciesId[];
const w = new World({ map: 'jovian', difficulty: diff as Difficulty, players: species.map((s, i) => ({ species: s, colour: '#fff', team: i, human: i === 0 })) });
const bot = new BotAI(1, diff as Difficulty);
const logs: string[] = []; w.onLog = e => { if (/Emergency|pulling back|cover|strike group|attack wave|lost|destroyed\./.test(e.text)) logs.push(Math.round(e.t) + 's ' + e.text); };
let next = 0;
// kill side 0's starting warships to simulate losing the fleet early
for (const u of w.units) if (u.side === 0 && u.def.role === 'warship') u.dead = true;
while (w.winner === null && w.time < +mins * 60) {
  w.update(0.1); bot.think(w, 0.1);
  const p = w.players[0];
  // the player keeps 2 freighters queued if short, and spends spare Alloy on light ships
  const fr = w.units.filter(u => u.side === 0 && u.def.cargo).length + p.queue.filter(q => DEFS0(q.key)).length;
  if (fr < 3) w.queueBuild(0, p.sp.keys.freighter);
  if (p.alloy > 400 && p.queue.length < 2) w.queueBuild(0, p.sp.keys.light);
  if (w.time >= next) { next += 120; console.log(Math.round(w.time / 60) + 'm', `alloy ${Math.round(p.alloy)} freighters ${w.units.filter(u => u.side === 0 && u.def.cargo).length} warships ${w.units.filter(u => u.side === 0 && u.def.role === 'warship').length} emergency ${p.emergency} · bot ships ${w.units.filter(u => u.side === 1 && u.def.role === 'warship').length} mission ${bot.mission?.kind ?? '-'}`); }
}
function DEFS0(k: string) { return k.endsWith('freighter'); }
console.log('winner', w.winner, 'at', Math.round(w.time / 60) + 'm');
console.log(logs.slice(0, 25).join('\n'));
