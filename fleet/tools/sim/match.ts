// Bot matches in both seat orders: node match.mjs <a> <b> <map> <games>. Extra settings: B='SPECIALS.bands.stay=30;...'
import { World } from '../../src/game/World'; import { BotAI } from '../../src/game/ai';
import * as data from '../../src/game/data';
for (const kv of (process.env.B ?? '').split(';')) { const [k, v] = kv.split('='); if (!k) continue; const p = k.split('.'); let o: any = data; while (p.length > 1) o = o[p.shift()!]; o[p[0]] = JSON.parse(v); }
const [a, b, map = 'jovian', games = '8'] = process.argv.slice(2) as any;
const wins: any = { [a]: 0, [b]: 0, draw: 0 }; let dur = 0; const sup: any = { [a]: 0, [b]: 0 };
for (let g = 0; g < +games; g++) {
  const sp = g % 2 ? [b, a] : [a, b];
  const w = new World({ map, difficulty: 'captain', players: sp.map((s: any, i: number) => ({ species: s, colour: '#fff', team: i, human: false })) } as any);
  const cast = w.castSuper.bind(w); (w as any).castSuper = (s: number, x: number, y: number) => { const r = cast(s, x, y); if (r) sup[sp[s]]++; return r; };
  const bots = sp.map((_: any, i: number) => new BotAI(i, 'captain'));
  while (w.winner === null && w.time < 1800) { w.update(0.1); for (const x of bots) x.think(w, 0.1); }
  wins[w.winner === null ? 'draw' : sp[w.winner as any]]++; dur += w.time;
  if (process.env.V) console.log(g, sp.join(), w.winner, Math.round(w.time), w.players.map(p => JSON.stringify(p.stats)).join(' '));
}
console.log(`${a} ${wins[a]} - ${wins[b]} ${b} (${wins.draw} unfinished) ${map} avg ${Math.round(dur / +games / 60)}m, powers used ${sup[a]}/${sup[b]}`);
