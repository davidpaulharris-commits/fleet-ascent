import { World } from '../../src/game/World'; import { BotAI } from '../../src/game/ai'; import * as DD from '../../src/game/data';
// rr.mjs map species,species[,species] games "patch js using D (DEFS) and X (all of data)"
const [map, sp, games, patch = '', max = '30'] = process.argv.slice(2); if (patch) new Function('D', 'X', patch)(DD.DEFS, DD);
const S = sp.split(',') as any[];
for (let g = 0; g < +games; g++) { const w = new World({ map, difficulty: 'captain', players: S.map((s, i) => ({ species: s, colour: '#fff', team: i, human: false })) } as any); (w as any).humans = S.map((_, i) => i);
  const bots = S.map((_, i) => new BotAI(i as any, 'captain'));
  while (w.winner === null && w.time < +max * 60) { w.update(0.1); for (const b of bots) b.think(w, 0.1); }
  console.log(map, sp, w.winner === null ? 'draw' : S[w.winner], w.winner === null ? '-' : 'seat' + w.winner, Math.round(w.time)); }
