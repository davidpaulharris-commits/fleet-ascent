// Quick checks: seize a neutral post, rescue and capture derelicts, rally points, station buoys.
import { World } from '../../src/game/World';
const w = new World({ map: 'jovian', difficulty: 'captain', players: [{ species: 'uesc', colour: '#fff', team: 0, human: true }, { species: 'kharr', colour: '#fff', team: 1, human: false }] });
const logs: string[] = []; w.onLog = e => logs.push(Math.round(e.t) + ' ' + e.text);
const post = w.units.find(u => u.def.key === 'n_post')!;
const a = w.spawn('c_cruiser', 0, post.x - 150, post.y, 0), b = w.spawn('c_escort', 0, post.x - 160, post.y + 30, 0);
const passer = w.spawn('k_raider', 1, post.x + 200, post.y - 60, Math.PI);
w.issue([passer.id], { t: 'move', x: post.x - 40, y: post.y - 60 }, false);
for (let i = 0; i < 100; i++) w.update(0.1);
console.log('post after a Kharr ship flew past:', post.side, '(9 = neutral)');
passer.dead = true;
w.issue([a.id, b.id], { t: 'seize', id: post.id });
for (let i = 0; i < 250; i++) w.update(0.1);
console.log('post after seize order:', post.side);
// derelicts
const enemy = w.spawn('k_warbird', 1, a.x + 80, a.y, Math.PI); enemy.crew = 0; enemy.shield = 0;
const ours = w.spawn('c_cruiser', 0, a.x, a.y + 70, 0); ours.crew = 0;
w.update(0.1);
w.issue([a.id], { t: 'transfer', id: enemy.id });
for (let i = 0; i < 60; i++) w.update(0.1);
console.log('enemy derelict now side', enemy.side, 'crew', enemy.crew, '· a crew', Math.round(a.crew));
w.issue([b.id], { t: 'transfer', id: ours.id });
for (let i = 0; i < 60; i++) w.update(0.1);
console.log('our derelict crew', ours.crew, 'disabled', ours.disabled);
// rally
w.setRally(0, 500, 300, false); w.players[0].alloy = 5000; w.players[0].lumen = 2000;
w.queueBuild(0, 'c_escort'); for (let i = 0; i < 160; i++) w.update(0.1);
const built = w.units.filter(u => u.side === 0 && u.def.key === 'c_escort').pop()!;
console.log('new escort order', JSON.stringify(built.order), 'dist from base', Math.round(Math.hypot(built.x - w.starbase(0)!.x, built.y - w.starbase(0)!.y)));
// station buoys
const sb = w.starbase(1)!; const raid = [0, 1, 2].map(i => w.spawn('c_cruiser', 0, sb.x - 150, sb.y + i * 20, 0));
w.players[0].research.add('x'); w.issue(raid.map(r => r.id), { t: 'amove', x: sb.x, y: sb.y });
for (let i = 0; i < 150; i++) w.update(0.1);
console.log('Kharr laser buoys around fortress:', w.units.filter(u => u.side === 1 && u.def.role === 'turret').length);
console.log(logs.filter(l => /seiz|captur|beam|derelict|crew|buoy/i.test(l)).join('\n'));
