// Fleet Academy (v0.18): the training episode played before Chapter 1. Cadet Ash Calder learns to fly, fight,
// lay mines, survey and run a starbase, in three short parts. Parts 1 and 2 fly the Academy Range in high Earth
// orbit (map a01); Part 3 is the Academy's command simulator (map a03, drawn as a holographic grid).
// Every prompt waits for the player to do the thing it asks, then moves on. Instructor Okafor is the voice of the range.
import { DEFS, WORLD } from '../game/data';
import type { Scene } from './ui';

/** Skip after Part 1: Okafor fast-tracks Calder and Hale hands over the Resolute (the graduation, remixed). */
export const FAST_TRACK: Scene = {
  bg: 'orbit', loc: 'FLEET ACADEMY · PARADE DECK · HIGH EARTH ORBIT · 2239', left: 'cadet', right: 'hale', lines: [
    { who: 'okafor', text: 'Cadet Calder. Top marks at Flight School, and you flew that trial like you were born to it. I\'ve seen enough.' },
    { who: 'okafor', text: 'The Specialist Rotation and the Command Simulator will still be here if you want them. The fleet is short of captains, and I\'m recommending you for fast-track.' },
    { who: 'hale', text: 'Fast-track. Instructor Okafor doesn\'t say that lightly. I\'ll take her word for it.' },
    { who: 'hale', text: 'Cadet Ash Calder. You\'ve earned your promotion to the rank of Commander. The UESC Resolute will be ready for your first command.' },
    { who: 'cadet', text: 'Thank you, Admiral. I won\'t let you down.' },
    { who: 'reyes', text: 'Fast-track. Of course it is. I\'ll salute you, Commander, once I\'ve finished being furious.' },
    { who: 'cadet', text: 'Your turn\'s coming, Reyes.' },
    { who: 'reyes', text: 'Count on it. And when I get my own ship, I\'m racing you to the far gate.' },
  ],
};
import type { Unit } from '../game/World';
import type { Director } from './director';
import { hunt, chase, gone, warships, type MissionDef } from './missions';

const UESC = '#9db6ff', DRONE = '#ff9a3a', ALLY = '#d8e4ff', SIM = '#ff5a5a';
const ACADEMY = { x: 840, y: 760 };
/** Cadet Reyes's Gate A to Gate B record (F4): set just under the 16 s par. */
const REYES_RECORD = 14.8;

/** Calder relays across from one ship to another: the player now commands `to`; `from` parks and leaves the player's fleet. */
async function boardShip(d: Director, from: Unit, to: Unit) {
  const w = d.w;
  d.prompt(null);
  w.fx.floaters.push({ x: to.x, y: to.y - to.def.radius - 10, t: w.time, text: 'CALDER ABOARD', color: '#9dffb0' });
  from.side = 2; from.order = { t: 'idle' }; from.anchorX = from.x; from.anchorY = from.y; from.stance = 'holdfire';
  d.released.add(from.id);
  to.side = 0; to.order = { t: 'idle' }; to.anchorX = to.x; to.anchorY = to.y;
  d.s.select([to.id]);
  await d.say('cadet', 'Calder relayed across, ready for orders.');
}
/** A short cutscene: the orders, a look at where to go, then back to the ship (AP-12). */
async function showWay(d: Director, caption: string, ship: Unit, stops: { x: number; y: number; line: [string, string] }[]) {
  d.cinema(true, caption);
  for (const st of stops) { await d.camera(st.x, st.y, 1, 1.6); await d.say(st.line[0], st.line[1]); }
  await d.camera(ship.x, ship.y, 1, 1.2);
  d.cinema(false);
}
/** Wait until `from` has relayed crew across to `to` (the player pressed C, then clicked her). */
const beamed = (d: Director, from: Unit, to: Unit) => d.until(() => d.w.fx.transfers.some(t => t.from === from.id && t.to === to.id));
/** Is the More panel open on the ship card? (Power and Patrol live there.) */
const moreOpen = () => !!document.querySelector('[data-pow]');

// ================================================================== Part 1: Flight School
const a1: MissionDef = {
  id: 'A.1', chapter: 0, title: 'Flight School', map: 'a01', place: 'earth', music: 'ambient', ship: 'UESC Kestrel',
  blurb: 'Your first day on the Academy Range. Fly the trainer Kestrel, learn the map, hit the targets and beat the clock.',
  teaches: 'Selecting and moving, the camera, the three map views, attacking, power modes, patrols and control groups',
  rules: '1 star: finish. 2 stars: beat the Engines par time. 3 stars: that, and no trainer knocked out.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'uesc', colour: DRONE, team: 1, human: false, name: 'Training drones' },
    { species: 'uesc', colour: ALLY, team: 0, human: false, name: 'Fleet Academy' },
  ],
  brief: {
    bg: 'orbit', loc: 'FLEET ACADEMY · HANGAR DECK · HIGH EARTH ORBIT · 2239', left: 'cadet', right: 'okafor', lines: [
      { who: 'okafor', text: 'Cadet Calder. Your training ship, the Kestrel, is fuelled and waiting.' },
      { who: 'reyes', text: 'The Kestrel? Bad luck, Calder. She pulls to port. Mind you, so did you in the sim last week.' },
      { who: 'cadet', text: 'That was a crosswind.' },
      { who: 'reyes', text: 'There\'s no wind in space.' },
      { who: 'okafor', text: 'Reyes, you\'re up this afternoon. This morning is Calder\'s turn to scratch my ship.' },
      { who: 'okafor', text: 'Flight school is simple. Do what I say, when I say it, and don\'t scratch my ship.' },
      { who: 'cadet', text: 'Yes, Chief. Taking her out.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2239.62; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    d.ui.promptLabel('TRAINING');
    const st = d.spawn('c_starbase', 2, ACADEMY.x, ACADEMY.y, 0, 'Fleet Academy');
    st.immortal = true;
    const k = d.spawn('c_trainer', 0, 990, 760, 0, 'UESC Kestrel');
    d.flags.kestrel = k.id;
    w.explore(ACADEMY.x, ACADEMY.y, 330);
    d.s.requestCamera = { x: 900, y: 720 };
  },
  async script(d) {
    const w = d.w, K = () => w.get(d.flags.kestrel as number);
    d.hero(K()!, 'The Kestrel', 'The Kestrel was knocked out. Instructor Okafor calls the exercise off.');
    const trainersLost = () => w.players[0].stats.lost;
    await d.wait(0.4);
    await d.say('okafor', 'Range control to Kestrel. Let\'s see what you\'ve got, Cadet.');
    // 1. select and move
    d.objective('fly', 'Fly to Marker 1');
    d.mark({ id: 'm1', kind: 'beacon', x: 1160, y: 650, r: 36, label: 'MARKER 1' });
    d.mark({ id: 'hl', kind: 'unit', x: 0, y: 0, r: 0, unit: K()!.id });
    d.prompt('Click the <b>Kestrel</b> to select her.');
    await d.until(() => d.s.selected.has(d.flags.kestrel as number));
    d.unmark('hl');
    d.prompt('Now <b>right-click</b> Marker 1 to fly there.');
    await d.until(() => d.near(K(), 1160, 650, 60));
    d.complete('fly'); d.unmark('m1'); d.prompt(null);
    // 2. the camera
    d.objective('nav', 'Learn to look around the map');
    const V = () => d.s.view, mid = () => ({ x: V().x + V().w / 2, y: V().y + V().h / 2 });
    const step = (cond: () => boolean, secs = 30) => Promise.race([d.until(cond), d.waitReal(secs)]);
    let p0 = mid();
    d.prompt('<b>Look around.</b> Drag with the right mouse button, or use the <kbd>arrow keys</kbd>.');
    await step(() => Math.hypot(mid().x - p0.x, mid().y - p0.y) > 260);
    let z0 = V().zoom, n0 = d.s.zoomPresses.out;
    d.prompt('<b>Zoom out:</b> scroll the mouse wheel down, press <kbd>−</kbd>, or click <b>−</b>.', '#tZout');
    await step(() => V().zoom < z0 - 0.01 || d.s.zoomPresses.out > n0);
    await d.waitReal(0.5);
    z0 = V().zoom; n0 = d.s.zoomPresses.in;
    d.prompt('<b>Zoom in:</b> scroll the wheel up, press <kbd>+</kbd>, or click <b>+</b>.', '#tZin');
    await step(() => V().zoom > z0 + 0.01 || d.s.zoomPresses.in > n0);
    await d.waitReal(0.5);
    p0 = mid();
    d.prompt('The <b>minimap</b> shows the whole range. Click anywhere on it to jump the view there.', '#mini');
    await step(() => Math.hypot(mid().x - p0.x, mid().y - p0.y) > 400, 25);
    d.complete('nav'); d.prompt(null);
    // 3. the three map views (Dave, 2026-12-14): live sensors, charted space, uncharted space
    w.explore(1450, 1170, 210);   // a patch the range has charted before, outside any sensor
    {
      const k = K()!;
      d.mark({ id: 'v1', kind: 'ring', x: k.x, y: k.y, r: k.def.sensor, col: 0x7dff7a, label: 'LIVE SENSORS' });
      d.mark({ id: 'v2', kind: 'ring', x: 1450, y: 1170, r: 190, col: 0x9db6ff, label: 'CHARTED SPACE' });
      d.mark({ id: 'v3', kind: 'ring', x: 2150, y: 420, r: 150, col: 0x8890a8, label: 'UNCHARTED' });
      d.cinema(true, 'THE THREE MAP VIEWS');
      await d.camera(k.x, k.y, 1.2, 1.1);
      await d.say('okafor', 'Three kinds of space on your map. The bright circle round your ship is live sensors: anything that moves in there, you see.');
      await d.camera(1450, 1150, 1.2);
      await d.say('okafor', 'Dimmer ground is charted space. You\'ve seen it before, but it isn\'t live. Ships can slip in there and you won\'t know.');
      await d.camera(2150, 420, 1.2);
      await d.say('okafor', 'Black is uncharted. Nobody has looked yet. Fly there, or drop a sensor buoy, and it fills in.');
      await d.camera(k.x, k.y, 1.2, 1);
      d.cinema(false);
      for (const id of ['v1', 'v2', 'v3']) d.unmark(id);
      d.s.select([k.id]);
    }
    // 4. target practice
    const TC = { x: 1880, y: 600 };
    const targets = Array.from({ length: 5 }, (_, i) => {
      const a = i / 5 * Math.PI * 2 - Math.PI / 2;
      return d.spawn('t_target', 1, TC.x + Math.cos(a) * 110, TC.y + Math.sin(a) * 110, 0, `Target ${i + 1}`);
    });
    const range = { x: TC.x, y: TC.y, r: 220, side: 0 as const };
    w.peeks.push(range); w.computeVis(true);   // range control feeds the targets to your sensors
    d.objective('tgt', 'Destroy the five target buoys'); d.count('tgt', '0/5');
    await d.say('okafor', 'Targets are up. Five of them, painted orange so even you can\'t miss.');
    d.prompt('With the Kestrel selected, <b>right-click</b> a target to fire on it. Shields (blue) go down first, then the hull (orange).');
    d.every(() => { const n = targets.filter(t => !w.get(t.id)).length; d.count('tgt', `${n}/5`); });
    await d.until(() => gone(d, targets.map(t => t.id)));
    w.peeks = w.peeks.filter(p => p !== range); w.computeVis(true);
    d.complete('tgt'); d.prompt(null);
    await d.say('reyes', 'Five for five. Took me fewer shots, for the record.');
    await d.say('cadet', 'Nobody asked for the record, Reyes.');
    // 5. power modes: the Engines time trial
    const A = { x: 1250, y: 1180 }, B = { x: 2420, y: 260 }, PAR = 16;
    await d.say('okafor', 'Good shooting. Now, speed. Take her to Gate A.');
    d.objective('trial', `Engines time trial: fly between the gates in under ${PAR} seconds`, true);
    d.mark({ id: 'gA', kind: 'beacon', x: A.x, y: A.y, r: 50, col: 0xffcc66, label: 'GATE A' });
    d.mark({ id: 'gB', kind: 'beacon', x: B.x, y: B.y, r: 50, col: 0xffcc66, label: 'GATE B' });
    { const k = K(); if (k) await showWay(d, 'ENGINES TIME TRIAL', k, [
      { x: A.x, y: A.y, line: ['okafor', 'Gate A, down here by the Earth. That\'s your start line.'] },
      { x: B.x, y: B.y, line: ['okafor', 'Gate B, out past the far buoys. Fly A to B against the clock.'] }]); }
    d.prompt('<b>Right-click</b> Gate A.');
    await d.until(() => d.near(K(), A.x, A.y, 60));
    const run = async (from: { x: number; y: number }, to: { x: number; y: number }, name: string) => {
      await d.until(() => !d.near(K(), from.x, from.y, 70));
      const t0 = w.time;
      d.every(() => { if (t0 >= 0 && !d.isDone('trial')) d.count('trial', `${Math.max(0, w.time - t0).toFixed(1)} s`); });
      await d.until(() => d.near(K(), to.x, to.y, 60));
      const t = w.time - t0;
      w.fx.floaters.push({ x: to.x, y: to.y - 40, t: w.time, text: `${name}: ${t.toFixed(1)} s`, color: '#ffcc66' });
      w.log(`${name}: ${t.toFixed(1)} seconds.`, 'good');
      return t;
    };
    { const k = K(); if (k) k.power = 'balanced'; }
    await d.say('reyes', `Gate A to Gate B. Range record's mine: ${REYES_RECORD} seconds. Have a go.`);
    d.prompt('<b>Run 1</b>, normal power: right-click <b>Gate B</b>. The clock starts as you leave Gate A.');
    const t1 = await run(A, B, 'Run 1');
    d.prompt(null);
    await d.say('okafor', `${t1.toFixed(1)} seconds. Respectable. Now put everything into the engines and fly it back.`);
    d.prompt(moreOpen() ? 'Pick <b>Engines</b> in the Power row.' : 'Click <b>More ▲</b> on the ship card, then pick <b>Engines</b> in the Power row.', moreOpen() ? '[data-pow="speed"]' : '[data-act="more"]');
    void d.until(() => moreOpen()).then(() => { if (K()?.power !== 'speed') d.prompt('Pick <b>Engines</b> in the Power row.', '[data-pow="speed"]'); }).catch(() => {});
    await d.until(() => K()?.power === 'speed');
    let at = B, to = A, beat = false, best = Infinity;
    for (let tries = 0; tries < 3 && !beat; tries++) {
      d.prompt(`<b>Run ${tries + 2}</b> on Engines: right-click <b>${to === A ? 'Gate A' : 'Gate B'}</b>. Beat ${PAR} seconds.`);
      const t = await run(at, to, `Run ${tries + 2}`);
      d.prompt(null);
      best = Math.min(best, t);
      beat = t <= PAR;
      if (beat) await d.say('okafor', `${t.toFixed(1)}! That's the Engines mode: half as fast again. Your guns and shields run weaker while it's on, mind.`);
      else if (tries < 2) {
        await d.say('okafor', `${t.toFixed(1)}. Not under ${PAR}. ${K()?.power === 'speed' ? 'Fly straight, gate to gate. Again.' : 'Engines weren\'t on. Again, on Engines.'}`);
        [at, to] = [to, at];
      }
    }
    if (beat) d.complete('trial'); else { d.failObj('trial'); await d.say('okafor', 'We\'ll work on it. Moving on.'); }
    // Reyes's range record (F4): just under par, so beating her is a brag, not a star
    d.radio('reyes', !beat ? 'Don\'t worry. The gates aren\'t going anywhere. Neither, apparently, are you.' : best < REYES_RECORD ? '...Fine. Enjoy it while it lasts.' : 'Under par. Still not under mine.');
    d.unmark('gA'); d.unmark('gB');
    // 6. Weapons and Shields
    const barge = d.spawn('t_barge', 1, 2150, 820, Math.PI, 'Target barge');
    const bargeView = { x: 2150, y: 820, r: 160, side: 0 as const };
    w.peeks.push(bargeView); w.computeVis(true);
    d.mark({ id: 'barge', kind: 'unit', x: 0, y: 0, r: 0, unit: barge.id, col: 0xe8636a });
    d.objective('modes', 'Power drill: the armoured barge, then a drone attack');
    await d.say('okafor', 'Armoured barge, east of you. Weapons mode hits harder, at the cost of your shields.');
    d.prompt(moreOpen() ? 'Pick <b>Weapons</b> in the Power row, then <b>right-click</b> the barge.' : 'Click <b>More ▲</b>, pick <b>Weapons</b>, then <b>right-click</b> the barge.', moreOpen() ? '[data-pow="attack"]' : '[data-act="more"]');
    void d.until(() => moreOpen()).then(() => { if (K()?.power !== 'attack' && w.get(barge.id)) d.prompt('Pick <b>Weapons</b> in the Power row, then <b>right-click</b> the barge.', '[data-pow="attack"]'); }).catch(() => {});
    await d.until(() => !w.get(barge.id));
    w.peeks = w.peeks.filter(p => p !== bargeView); w.computeVis(true);
    d.unmark('barge'); d.prompt(null);
    const k6 = K()!;
    const drones1 = [[2550, 640], [2560, 760], [2550, 880]].map(([x, y]) => d.spawn('t_drone', 1, x, y, Math.PI, 'Training drone'));
    for (const u of drones1) chase(d, u, K);
    w.explore(2450, 760, 200);
    await d.say('okafor', 'Drones inbound! Shields mode: your shields soak nearly twice as much and come back faster. Ride it out, then hit back.');
    d.prompt('Pick <b>Shields</b> in the Power row. Then fight the drones off.', moreOpen() ? '[data-pow="defend"]' : '[data-act="more"]');
    void d.until(() => moreOpen()).then(() => { if (K()?.power !== 'defend') d.ui.highlight('[data-pow="defend"]'); }).catch(() => {});
    await d.until(() => gone(d, drones1.map(u => u.id)));
    d.complete('modes');
    d.prompt('Clear. <b>Balanced</b> is the best all-rounder when nothing special is happening.', moreOpen() ? '[data-pow="balanced"]' : undefined);
    void k6;
    await d.wait(4);
    // 7. patrols
    const relay = d.spawn('d_relay', 2, 1900, 1020, 0, 'Range Relay');
    relay.immortal = true;
    w.explore(1900, 1020, 220);
    d.objective('patrol', 'Set a patrol round the Range Relay');
    d.mark({ id: 'relay', kind: 'ring', x: 1900, y: 1020, r: 120, col: 0x9db6ff, label: 'RANGE RELAY' });
    await d.say('okafor', 'Last solo drill. Guard the relay without babysitting it. Set a patrol.');
    d.prompt(`${moreOpen() ? 'In' : 'Click <b>More ▲</b>, then in'} the <b>Patrol</b> row pick <b>Circle</b>, <b>Square</b> or <b>Figure 8</b>, and right-click the relay. She'll fly that loop round it.`, moreOpen() ? '[data-patrol="circle"]' : '[data-act="more"]');
    void d.until(() => moreOpen()).then(() => { if (K()?.order.t !== 'patrol') d.ui.highlight('[data-patrol="circle"]'); }).catch(() => {});
    await d.until(() => { const o = K()?.order; if (!o || o.t !== 'patrol') return false; const cx = o.pts.reduce((a, p) => a + p.x, 0) / o.pts.length, cy = o.pts.reduce((a, p) => a + p.y, 0) / o.pts.length; return Math.hypot(cx - 1900, cy - 1020) < 240; });
    d.complete('patrol'); d.prompt(null);
    await d.say('okafor', 'Good. A patrolling ship flies her loop and turns on anything that comes close. Watch.');
    const drones2 = [[2580, 1250], [2580, 1320]].map(([x, y]) => d.spawn('t_drone', 1, x, y, Math.PI, 'Training drone'));
    for (const u of drones2) chase(d, u, () => w.get(relay.id));
    w.explore(2500, 1280, 160);
    await d.until(() => gone(d, drones2.map(u => u.id)));
    d.unmark('relay');
    // 8. wingmates and control groups
    const wing = [d.spawn('c_trainer', 0, 990, 700, 0, 'UESC Merlin'), d.spawn('c_trainer', 0, 990, 820, 0, 'UESC Goshawk')];
    for (const u of wing) u.order = { t: 'move', x: 1820, y: 900 + (u === wing[0] ? -50 : 50) };
    await d.say('reyes', 'Merlin and Goshawk, forming up on your wing, Calder. Try to keep up.');
    await d.say('cadet', 'You\'re on my wing, Reyes. You keep up.');
    d.objective('group', 'Put your three trainers in control group 1');
    d.prompt('Select all three trainers (drag a box round them, or press <kbd>Q</kbd>). Then press <kbd>Shift</kbd>+<kbd>1</kbd> to save them as group 1.', '[data-grp="1"]');
    await d.until(() => d.s.groupUnits(1).filter(u => u.def.role === 'warship').length >= Math.min(3, warships(d).length));
    d.complete('group');
    d.prompt('Press <kbd>1</kbd> to select group 1 again at any time. Press it twice to jump the camera to them.');
    await d.wait(5); d.prompt(null);
    // 9. the drone exercise
    await d.say('okafor', 'Final exercise. Three waves of drones, all coming for that relay. Keep it standing.');
    d.objective('ex', 'Hold the Range Relay against three drone waves'); d.count('ex', '0/3');
    d.mark({ id: 'relay2', kind: 'ring', x: 1900, y: 1020, r: 140, col: 0x9db6ff, label: 'DEFEND' });
    const ours = () => [w.get(relay.id), ...warships(d)].filter((u): u is Unit => !!u);
    hunt(d, 1, ours);
    const waves = [[[2580, 900], [2580, 1000], [2580, 1100]], [[2580, 700], [2580, 800], [1500, 1360], [1600, 1360]], [[2580, 950], [2580, 1050], [2580, 1150], [2100, 1360], [2200, 1360]]];
    for (let i = 0; i < waves.length; i++) {
      const ws = waves[i].map(([x, y]) => d.spawn('t_drone', 1, x, y, Math.PI, 'Training drone'));
      for (const u of ws) u.order = { t: 'amove', x: 1900, y: 1020 };
      w.explore(2450, 1050, 260);
      if (i === 1) d.chatter([['okafor', 'Wave two. They\'re splitting: east and south.'], ['reyes', 'Kill count: four to me, three to you. Just so you know.']]);
      else if (i) d.radio('okafor', 'Last wave. Make it count.');
      await d.until(() => gone(d, ws.map(u => u.id)));
      d.count('ex', `${i + 1}/3`);
      await d.wait(3);
    }
    d.complete('ex'); d.unmark('relay2');
    await d.say('cadet', 'Final tally?');
    await d.say('reyes', 'Call it a draw. I\'m feeling generous.');
    d.cinema(true, 'ACADEMY RANGE');
    await d.camera(1900, 1000, 1.6, 1.4);
    await d.say('okafor', 'Exercise complete. Not bad, Cadet. Not bad at all. Tomorrow, something heavier.');
    await d.say('reyes', 'Not bad? She\'s never said "not bad" to me.');
    const ok = trainersLost() === 0;
    d.win(1 + (beat ? 1 : 0) + (beat && ok ? 1 : 0), ok ? 'Every drill flown and every trainer home.' : 'Every drill flown, though not every trainer came home in one piece.');
  },
};

// ================================================================== Part 2: Specialist Rotation
const SAT = { x: 2150, y: 1060 };
const a2: MissionDef = {
  id: 'A.2', chapter: 0, title: 'Specialist Rotation', map: 'a01', place: 'earth', music: 'ambient', ship: 'UESC Kestrel',
  blurb: 'A captain can fly anything. Relay across to the minelayer Bastion and mine a satellite, then take the science ship Quill out past the Moon.',
  teaches: 'Relaying across between ships, mines and laser buoys, sensor buoys as probes, and scanning a planet',
  rules: '1 star: finish. 2 stars: no drone reaches the satellite. 3 stars: that, and the Quill home within 4 minutes of boarding her.',
  players: a1.players,
  brief: {
    bg: 'classroom', loc: 'FLEET ACADEMY · BRIEFING ROOM · 2239', left: 'cadet', right: 'okafor', lines: [
      { who: 'okafor', text: 'A captain flies anything we give her. Today you get a minelayer, then a science ship.' },
      { who: 'reyes', text: 'A minelayer and a science ship? I got a tug.' },
      { who: 'okafor', text: 'And today, Reyes, you get the drone controls. Your job is to get past Calder\'s minefield.' },
      { who: 'reyes', text: 'Nothing personal, Calder.' },
      { who: 'cadet', text: 'Both at once?' },
      { who: 'okafor', text: 'One after the other. You relay across when I tell you. Go.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2239.63; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    d.ui.promptLabel('TRAINING');
    const st = d.spawn('c_starbase', 2, ACADEMY.x, ACADEMY.y, 0, 'Fleet Academy');
    st.immortal = true;
    const k = d.spawn('c_trainer', 0, 1560, 640, 0, 'UESC Kestrel');
    const b = d.spawn('c_minelayer', 2, 1780, 560, Math.PI, 'UESC Bastion');
    b.crew = 20; b.stance = 'holdfire'; w.beamTo.add(b.id);
    const q = d.spawn('c_science', 2, 2120, 720, Math.PI, 'UESC Quill');
    q.crew = 20; q.buoys = 4; w.beamTo.add(q.id);
    const sat = d.spawn('d_relay', 2, SAT.x, SAT.y, 0, 'Comsat Tellus-4');
    sat.immortal = true;
    d.flags.kestrel = k.id; d.flags.bastion = b.id; d.flags.quill = q.id; d.flags.sat = sat.id;
    w.explore(ACADEMY.x, ACADEMY.y, 330); w.explore(1700, 620, 280); w.explore(2120, 720, 200); w.explore(SAT.x, SAT.y, 220);
    d.s.requestCamera = { x: 1650, y: 620 };
  },
  async script(d) {
    const w = d.w;
    const kest = w.get(d.flags.kestrel as number)!, bast = w.get(d.flags.bastion as number)!, quill = w.get(d.flags.quill as number)!, sat = w.get(d.flags.sat as number)!;
    d.hero(kest, 'The Kestrel'); d.hero(bast, 'The UESC Bastion'); d.hero(quill, 'The UESC Quill');
    await d.wait(0.4);
    // 1. relay across to the minelayer
    await d.say('okafor', 'The minelayer Bastion is on a skeleton crew, and you\'re the rest of it. Relay across.');
    d.objective('board1', 'Relay across to the minelayer UESC Bastion');
    d.mark({ id: 'b', kind: 'unit', x: 0, y: 0, r: 0, unit: bast.id, col: 0x7dff7a });
    d.s.select([kest.id]);
    d.prompt('Select the <b>Kestrel</b>, press <kbd>C</kbd> (or <b>Relay crew</b> on the ship card), then click the <b>Bastion</b>. Your crew relay across with you.', '[data-k="trBtn"]');
    await beamed(d, kest, bast);
    d.unmark('b');
    await boardShip(d, kest, bast);
    d.complete('board1');
    // 2. lay a minefield round the satellite
    const spots = [[-110, 0], [110, 0], [0, -110], [0, 110]].map(([dx, dy], i) => ({ i, x: SAT.x + dx, y: SAT.y + dy, done: false }));
    d.objective('mines', 'Lay a mine on each of the four marks round Comsat Tellus-4'); d.count('mines', '0/4');
    for (const p of spots) d.mark({ id: 'mk' + p.i, kind: 'beacon', x: p.x, y: p.y, r: 22, col: 0xff9e5e, label: 'MINE', nav: false });
    await showWay(d, 'ORDERS · UESC BASTION', bast, [{ x: SAT.x, y: SAT.y, line: ['okafor', 'That old comsat is the bait: Comsat Tellus-4, right there. Mine all four approaches.'] }]);
    d.prompt('Fly the Bastion onto each orange mark and press <kbd>M</kbd> (or <b>Mine</b>) to lay a mine there. Dropped one in the wrong place? Fly up to it and press <kbd>G</kbd> (<b>Recover</b>) to take it back aboard.', '[data-k="mineBtn"]');
    d.every(() => {
      for (const p of spots) if (!p.done && w.units.some(u => !u.dead && u.side === 0 && u.def.role === 'mine' && Math.hypot(u.x - p.x, u.y - p.y) < 45)) { p.done = true; d.unmark('mk' + p.i); }
      d.count('mines', `${spots.filter(p => p.done).length}/4`);
    });
    void d.until(() => spots.some(p => p.done)).then(() => d.radio('reyes', 'Four mines? I can count, Calder. I\'ll just fly round them.')).catch(() => {});
    await d.until(() => spots.every(p => p.done));
    d.complete('mines');
    d.objective('turret', 'Deploy a laser buoy beside the satellite');
    d.prompt('One more: press <kbd>K</kbd> (or <b>Laser buoy</b>) near the satellite to put a gun beside it.', '[data-k="turBtn"]');
    await d.until(() => w.units.some(u => !u.dead && u.side === 0 && u.def.key === 'c_laserbuoy' && Math.hypot(u.x - SAT.x, u.y - SAT.y) < 200));
    d.complete('turret'); d.prompt(null);
    // 3. test the field
    d.objective('sat', 'Keep every drone away from the satellite', true);
    let touched = false;   // a drone got right up to the satellite (a drone blowing up on a mine nearby doesn't count)
    d.every(() => { if (!touched && w.units.some(u => !u.dead && u.side === 1 && Math.hypot(u.x - SAT.x, u.y - SAT.y) < 90)) touched = true; });
    const ds = [[2580, 1000], [2580, 1100], [2580, 1200], [2300, 1370]].map(([x, y]) => d.spawn('t_drone', 1, x, y, Math.PI, 'Training drone'));
    for (const u of ds) chase(d, u, () => w.get(sat.id));
    w.explore(2450, 1150, 240);
    await d.say('okafor', 'Here they come. Let the field do the work.');
    d.radio('reyes', 'Drones away. Tellus-4 is mine.');
    // Reyes flies the drones from a remote pod (F4)
    void d.until(() => ds.some(u => !w.get(u.id)) && !touched).then(() => d.chatter([['reyes', 'Who put a mine there?'], ['cadet', 'That\'s rather the point of mines, Reyes.']])).catch(() => {});
    void d.until(() => touched).then(() => d.radio('reyes', 'Tagged your satellite! Write that down, Chief.')).catch(() => {});
    await d.until(() => gone(d, ds.map(u => u.id)));
    if (touched) d.failObj('sat'); else { d.complete('sat'); d.radio('reyes', 'Not one. Not one drone. I want a rematch.'); }
    await d.say('okafor', 'Mines hit anything that isn\'t ours, and a Warden restocks at any starbase. Now get yourself over to the Quill.');
    // 4. relay across to the science ship
    d.objective('board2', 'Relay across to the science ship UESC Quill');
    d.mark({ id: 'q', kind: 'unit', x: 0, y: 0, r: 0, unit: quill.id, col: 0x7dff7a });
    d.s.select([bast.id]);
    d.prompt('Select the <b>Bastion</b>, press <kbd>C</kbd>, then click the <b>Quill</b>.', '[data-k="trBtn"]');
    await beamed(d, bast, quill);
    d.unmark('q');
    await boardShip(d, bast, quill);
    d.complete('board2');
    const boardT = w.time;
    // 5. probes and a scan
    const L = w.planets[0];
    const probes = [{ x: 2060, y: 170 }, { x: 1990, y: 420 }, { x: 2180, y: 590 }].map((p, i) => ({ ...p, i, done: false }));   // F5: moved west, between the Moon and the satellite
    d.objective('probe', 'Drop a sensor buoy on each of the 3 probe points'); d.count('probe', '0/3');
    d.objective('scan', `Scan ${L.name}`); d.count('scan', '0%');
    for (const p of probes) d.mark({ id: 'p' + p.i, kind: 'beacon', x: p.x, y: p.y, r: 28, col: 0x9db6ff, label: 'PROBE POINT' });
    d.mark({ id: 'moon', kind: 'scan', sensor: true, x: L.x, y: L.y, r: L.r + 70, col: 0x8ce0ff, label: `SCAN ${L.name.toUpperCase()}`, prog: 0 });
    await showWay(d, 'ORDERS · UESC QUILL', quill, [
      { x: 2090, y: 390, line: ['okafor', 'Probe points on this side of the Moon. A buoy on each.'] },
      { x: L.x, y: L.y, line: ['okafor', 'Then sit inside the scan ring and let her look.'] }]);
    d.prompt('Stop on each blue <b>probe point</b> and press <kbd>B</kbd> (or <b>Buoy</b>). Each buoy keeps its patch of space live on your map. Then hold the Quill inside the <b>scan ring</b>.', '[data-k="buoyBtn"]');
    let scan = 0;
    d.every(dt => {
      const q = w.get(quill.id); if (!q) return;
      for (const p of probes) if (!p.done && w.units.some(u => !u.dead && u.side === 0 && u.def.role === 'buoy' && Math.hypot(u.x - p.x, u.y - p.y) < 48)) { p.done = true; d.unmark('p' + p.i); w.log('Probe in place.', 'good'); }
      d.count('probe', `${probes.filter(p => p.done).length}/3`);
      if (scan < 1 && Math.hypot(q.x - L.x, q.y - L.y) < L.r + 70) {
        scan = Math.min(1, scan + dt / 12);
        const mk = d.getMark('moon'); if (mk) mk.prog = scan;
        d.count('scan', `${Math.round(scan * 100)}%`);
        if (scan >= 1) { d.unmark('moon'); d.complete('scan'); }
      }
    });
    await d.until(() => scan >= 1 && probes.every(p => p.done));
    d.complete('probe'); d.prompt(null);
    await d.beat('UESC QUILL · SCAN COMPLETE', [['quill', 'Scan complete. One anomaly: an old UE-Space beacon on the far side, still pinging after thirty years.'], ['okafor', 'Logged. Not today\'s problem, Cadet. Bring my ship home.']], { x: L.x, y: L.y });
    // 6. home
    d.objective('home', 'Bring the Quill home to the Fleet Academy');
    d.mark({ id: 'home', kind: 'beacon', x: ACADEMY.x, y: ACADEMY.y, r: 110, col: 0x7dff7a, label: 'FLEET ACADEMY' });
    d.prompt('Long way home. <b>Engines</b> mode (More ▲) gets you there faster.');
    d.radio('reyes', 'The Quill\'s top speed is a brisk walk, Calder. I\'ll have the kettle on.');
    void d.wait(8).then(() => d.prompt(null)).catch(() => {});
    await d.until(() => d.near(w.get(quill.id), ACADEMY.x, ACADEMY.y, 130));
    d.complete('home'); d.unmark('home'); d.prompt(null);
    const fast = w.time - boardT <= 240;
    d.cinema(true, 'FLEET ACADEMY');
    await d.camera(ACADEMY.x, ACADEMY.y, 1.6, 1.6);
    await d.say('okafor', 'Two ships, one afternoon, and nothing scratched. Tomorrow you run a whole starbase. In the simulator.');
    await d.say('reyes', 'My drones are scratched. All of them.');
    d.win(1 + (touched ? 0 : 1) + (!touched && fast ? 1 : 0), 'The minefield held, the Moon is surveyed, and the Quill is home.');
  },
};

// ================================================================== Part 3: The Simulator
const a3: MissionDef = {
  id: 'A.3', chapter: 0, title: 'The Simulator', map: 'a03', place: 'earth', ship: 'Command simulator',
  blurb: 'The Academy\'s command simulator. Run a starbase: build freighters, mine Alloy and Helite, build warships, research, and hold off a simulated raid.',
  teaches: 'Building from a starbase, freighters, Alloy and Helite, Command, research, rally points and settling a planet',
  rules: '1 star: finish. 2 stars: no freighter lost. 3 stars: that, and Sim planet Theta settled.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'mars', colour: SIM, team: 1, human: false, name: 'Sim raiders' },
  ],
  brief: {
    bg: 'bridge', view: 'earth', loc: 'FLEET ACADEMY · SIMULATOR BAY · 2239', left: 'cadet', right: 'reyes', lines: [
      { who: 'reyes', text: 'The command sim. This has ended many a fine Cadet\'s career.' },
      { who: 'cadet', text: 'I\'m up for the test.' },
      { who: 'reyes', text: 'Last time I lasted eleven minutes before they flattened my base. Beat that and the drinks are on me.' },
      { who: 'cadet', text: 'Start a tab.' },
      { who: 'okafor', text: 'Pods, cadets. Today you run a whole starbase. Try not to bankrupt the fleet.' },
    ],
  },
  setup(d) {
    const w = d.w, p = w.players[0];
    w.epoch = 2239.64; w.epochRate = 0.00002;
    d.ui.promptLabel('TRAINING');
    d.simView(true);
    w.noSuper = true;
    p.alloy = 700; p.lumen = 360; p.crew = 400;
    w.buildLimit = ['c_freighter', 'c_escort', 'c_colony'];
    w.researchLimit = ['shields', 'colony'];
    const st = d.spawn('c_starbase', 0, 330, 560, 0, 'Sim Starbase');
    d.flags.base = st.id;
    // Dave 22:25: no fog and no charted layer in the simulator: the whole grid is live from the start
    w.v.explored.fill(1); w.v.exploredVersion++;
    w.peeks.push({ x: WORLD.w / 2, y: WORLD.h / 2, r: Math.hypot(WORLD.w, WORLD.h), side: 0 }); w.computeVis(true);
    d.s.requestCamera = { x: 450, y: 560 };
  },
  async script(d) {
    const w = d.w, p = w.players[0];
    const base = w.get(d.flags.base as number)!;
    d.hero(base, 'The Sim Starbase', 'The Sim Starbase fell. The simulator resets. Try again, Cadet.');
    w.alertKeys = null;   // the Simulator: any of our ships under fire sounds red alert, freighters included
    let freLost = 0;
    const fre = new Set<number>();
    d.every(() => {
      for (const u of w.units) if (!u.dead && u.side === 0 && u.def.cargo) fre.add(u.id);
      for (const id of [...fre]) if (!w.get(id)) { fre.delete(id); freLost++; }
    });
    // the sim builds fast as well as researching fast (AP-14: the colony ship took too long)
    d.every(dt => { const q = p.queue.find(x => x.prog > 0 && x.prog < 1); if (q) q.prog = Math.min(1, q.prog + dt * 2 / DEFS[q.key].build); });
    await d.wait(0.4);
    await d.say('okafor', 'Welcome to the command sim. Nothing in here is real, except the lessons.');
    // 1. the starbase
    d.objective('build1', 'Build a freighter at your starbase');
    d.mark({ id: 'hl', kind: 'unit', x: 0, y: 0, r: 0, unit: base.id });
    d.prompt('Click your <b>starbase</b>. It builds ships, and repairs and rearms ships close by.');
    await d.until(() => d.s.selected.has(base.id));
    d.unmark('hl');
    d.prompt('Click <b>BUILD</b> at the bottom left (or press <kbd>N</kbd>), then click <b>Freighter</b> to build one.', '.tile[data-key="c_freighter"]');
    await d.until(() => p.queue.length > 0 || fre.size > 0);
    d.prompt('The bar at the top is your stock: <b>Alloy</b> builds hulls, <b>Helite</b> fuels big ships and research, <b>Crew</b> mans them.', '#rAlloy');
    await d.until(() => fre.size > 0);
    d.complete('build1');
    d.radio('reyes', 'First freighter? Cute. Mine\'s on its second load.');
    // 2. mining
    d.mark({ id: 'ore', kind: 'ring', x: 560, y: 330, r: 70, col: 0xf5c77e, label: 'ORE · ALLOY' });
    d.mark({ id: 'lum', kind: 'ring', x: 820, y: 580, r: 60, col: 0xe8b84a, label: 'HELITE ORE' });
    for (const id of fre) { const u = w.get(id); if (u) { u.mineKind = 'alloy'; u.order = { t: 'mine' }; } }
    await d.say('okafor', 'Freighters fly themselves: out to the ore, back to the starbase, round and round. They don\'t cost you any Command points.');
    d.objective('mine', 'Bring in your first load of ore');
    const mined0 = p.stats.mined;
    await d.until(() => p.stats.mined > mined0);
    d.complete('mine'); d.unmark('ore');
    d.objective('lumen', 'Send a second freighter to the Helite ore');
    d.prompt('Build another <b>Freighter</b>. When it\'s out, select it and click <b>Helite</b> on its ship card.', '.tile[data-key="c_freighter"]');
    void d.until(() => fre.size >= 2).then(() => d.prompt('Select the new freighter and click <b>Helite</b> on its ship card.', '[data-mine="lumen"]')).catch(() => {});
    await d.until(() => [...fre].some(id => w.get(id)?.mineKind === 'lumen'));
    d.complete('lumen'); d.unmark('lum'); d.prompt(null);
    // 3. warships and Command
    d.objective('ships', 'Build two Blade interceptors');
    const blades = () => w.units.filter(u => !u.dead && u.side === 0 && u.def.key === 'c_escort').length;
    d.prompt('Select the starbase and build two <b>Interceptors</b>. Every warship uses a different amount of <b>Command points</b>, which limits your fleet size.', '#rCmd');
    await d.until(() => blades() >= 2);
    d.complete('ships');
    // 4. research
    d.objective('res', 'Research Shield harmonics');
    d.prompt('In the build panel, open the <b>Research</b> tab and start <b>Shield harmonics</b>: +25% shields on every ship. (The sim runs research fast.)', '[data-tab="research"]');
    d.every(dt => { if (p.rq) p.rq.prog += dt * 3 / 35; });
    await d.until(() => p.research.has('shields'));
    d.complete('res');
    d.radio('reyes', 'Shield harmonics. Copying my homework, Calder?');
    // 5. rally point
    d.objective('rally', 'Set a rally point for new ships');
    d.prompt('Select the starbase, click <b>Set rally point</b>, then right-click the map. New warships gather there.');
    await d.until(() => !!p.rally);
    d.complete('rally'); d.prompt(null);
    // 6. the simulated raid
    await d.say('okafor', 'Simulated raiders, inbound from the east. Defend the base and the freighters.');
    d.radio('reyes', 'My raiders just turned up too. Last one to lose a freighter buys the drinks.');
    d.objective('raid', 'Beat off the simulated raid'); d.count('raid', '0/2');
    d.objective('fre', 'Lose no freighters', true);
    hunt(d, 1, () => w.units.filter(u => !u.dead && u.side === 0 && (u.def.cargo || u.def.role === 'warship' || u.def.role === 'station')));
    for (let i = 0; i < 2; i++) {
      const at = i ? [[1850, 300], [1850, 560], [1850, 820]] : [[1850, 480], [1850, 640]];
      const rs = at.map(([x, y]) => d.spawn('r_gunboat', 1, x, y, Math.PI, 'Sim raider'));
      for (const u of rs) u.order = { t: 'amove', x: 400, y: 560 };
      w.explore(1700, 560, 300);
      if (i) d.radio('okafor', 'Second wave. Three this time. Your starbase throws out laser buoys when it\'s hit, and you can keep building.');
      await d.until(() => gone(d, rs.map(u => u.id)));
      d.count('raid', `${i + 1}/2`);
      if (!i) await d.wait(6);
    }
    d.complete('raid');
    if (freLost === 0) d.complete('fre'); else d.failObj('fre');
    if (freLost === 0) await d.talk([['reyes', 'Not one freighter? I lost two. Don\'t tell Okafor.'], ['okafor', 'I can hear you, Reyes.']]);
    else await d.say('reyes', 'Lost a freighter? So did I. Nobody tell Okafor.');
    // 7. bonus: settle a planet
    p.research.add('colony');
    const theta = 0;
    d.objective('settle', 'Bonus: settle Sim planet Theta with a colony ship', true);
    d.mark({ id: 'theta', kind: 'ring', x: w.planets[theta].x, y: w.planets[theta].y, r: w.planets[theta].r + 30, col: 0x7dff7a, label: 'SETTLE' });
    await d.say('okafor', 'Raid over. Bonus round, if you want it: a colony ship settles a free planet for extra income.');
    d.radio('reyes', 'I\'m settling my planet now. Settle yours and we\'ll call it even.');
    d.prompt('Build a <b>Colony</b> ship, select it and right-click <b>Sim planet Theta</b>. Or if you have had enough for today, feel free to end the simulation.<br><button class="pill peach" id="endSim" style="margin-top:6px">End simulation</button>', '.tile[data-key="c_colony"]');
    let quit = false;
    d.every(() => { const b = document.getElementById('endSim'); if (b && !b.onclick) b.onclick = () => { quit = true; }; });
    await d.until(() => w.planets[theta].owner === 0 || quit);
    const settled = w.planets[theta].owner === 0;
    if (settled) d.complete('settle'); else d.failObj('settle');
    d.unmark('theta'); d.prompt(null);
    d.cinema(true, 'SIMULATION ENDS');
    await d.camera(base.x + 200, base.y, 1.4, 1.2);
    await d.say('okafor', 'End simulation. Out of the pod, Cadet Calder. There\'s someone on the parade deck who wants to meet you.');
    d.win(1 + (freLost === 0 ? 1 : 0) + (freLost === 0 && settled ? 1 : 0), settled ? 'Base held, freighters safe, and a new world settled. In simulation.' : 'Base held and the raid beaten. In simulation.');
  },
  after: [
    { bg: 'orbit', loc: 'FLEET ACADEMY · PARADE DECK · HIGH EARTH ORBIT · 2239', left: 'cadet', right: 'hale', lines: [
      { who: 'okafor', text: 'Graduating class of twenty two thirty-nine, attention!' },
      { who: 'hale', text: 'Cadets. Today you stop being students of the fleet, and become the fleet.' },
      { who: 'hale', text: 'The fleet is the shield of humanity. Every colony, every lane, every family on every world. Remember it, whatever comes.' },
      { who: 'hale', text: 'Cadet Ash Calder. Top of the class. You\'ve earned your promotion to the rank of Commander. The UESC Resolute will be ready for your first command.' },
      { who: 'cadet', text: 'Thank you, Admiral. I won\'t let you down.' },
      { who: 'hale', text: 'Cadet Tamsin Reyes. Second in the class. Lieutenant Commander, and First Officer of the Resolute. Commander Calder\'s right hand.' },
      { who: 'reyes', text: 'Second. By two points. I checked.' },
      { who: 'cadet', text: 'Two points is two points, Reyes.' },
      { who: 'reyes', text: 'Enjoy the centre seat, Commander. I\'ll be standing right behind it. Closer than you think.' },
    ] },
  ],
};

export const ACADEMY_MISSIONS: MissionDef[] = [a1, a2, a3];
