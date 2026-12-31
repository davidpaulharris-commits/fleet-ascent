// Online check without a network: a host world, and a client world fed only by JSON snapshots.
import { World } from '../../src/game/World'; import { BotAI } from '../../src/game/ai'; import { SnapWriter, SnapReader } from '../../src/net/sync'; import { solState } from '../../src/game/solancy'; import { SPECIALS } from '../../src/game/data';
const setup = () => ({ map: 'jovian', difficulty: 'captain', players: [{ species: 'fang', colour: '#f00', team: 0, human: true }, { species: 'solace', colour: '#c9f', team: 1, human: true }] }) as any;
const H = new World(setup()), C = new World(setup()); C.me = 1; H.views.get(1)!.remote = true; C.units.forEach(u => u.dead = true); C.cleanup();
const wr = new SnapWriter(H), rd = new SnapReader(C, 1), bots = [new BotAI(0, 'captain'), new BotAI(1, 'captain')];
const seen: any = { calls: 0, turnedOk: 0, turnedBad: 0, split: 0, caged: 0, remake: 0, arrivals: 0, hiredShown: 0, reprise: 0, cmdBad: 0, bytes: 0, n: 0, missing: 0 };
let last = H.players[1].superCd;
for (let i = 0; i < 9000 && H.winner === null; i++) {
  if (i % 600 === 300) { const b = H.starbase(1), a = H.starbase(0); if (a && b) { for (const k of ['s_siren', 's_triptych', 's_reliquary']) H.spawn(k, 1, b.x - 90, b.y + 60, 3).stance = 'aggressive'; for (let j = 0; j < 3; j++) H.spawn('f_onetusk', 0, b.x - 220, b.y + j * 30, 0).stance = 'aggressive'; H.spawn('f_carrion', 0, b.x - 120, b.y + 90, 0).crew = 0; } }
  H.update(0.1); bots.forEach(b => b.think(H, 0.1));
  const js = JSON.stringify(wr.build(1, wr.takeFx(), [])); seen.bytes += js.length; seen.n++; rd.apply(JSON.parse(js));
  const h = solState(H), c = solState(C); seen.calls += c.calls.length; seen.split += c.splits.length; seen.caged += c.splits.filter(s => s.caged).length; seen.remake += c.remakes.length; seen.arrivals += C.arrivals.length;
  for (const q of h.turned) { const u = C.get(q.id); if (u) u.side === H.get(q.id)!.side ? seen.turnedOk++ : seen.turnedBad++; }
  if (H.units.some(u => !u.dead && u.leaves > 0 && C.get(u.id))) seen.hiredShown++;
  for (const u of H.units) if (!u.dead && u.side === 1 && !C.get(u.id)) seen.missing++;
  if (Math.abs(H.cmdUsed(1) - C.cmdUsed(1)) > 0) seen.cmdBad++;
  if (H.players[1].superCd > last + 50) seen.reprise++; last = H.players[1].superCd;
}
console.log(Math.round(H.time), 's, winner', H.winner, seen, 'avg bytes', Math.round(seen.bytes / seen.n));
