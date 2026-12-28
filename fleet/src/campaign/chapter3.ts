// Chapter 3: Grave-Robbers. The other side of the story, told by the Kharr. Thane Korrath and the Ancestor's Oath come
// through the gateway from Vharos to Nyx Point: they guard the pilgrims, rob a UESC Lumen convoy and find Hale's 2234
// survey, hunt Solancy harvest hulks in the Shard Drift, lose the Heart of Nyx when the vault falls, and declare war.
// Each mission: who is in the battle, the scenes, a setup and a script (see missions.ts).
import { outerAngle, outerNear } from '../scenes/shrine';
import { audio } from '../audio/audio';
import type { Unit } from '../game/World';
import { WORLD } from '../game/data';
import type { Director } from './director';
import type { Scene } from './ui';
import { vanish, scatter, hunt, chase, warships, type MissionDef } from './missions';
import { watchers, tracker } from './chapter2';

const UESC = '#9db6ff', KHARR = '#e8c060', SOLANCY = '#5fd4e0', HALE = '#b8c4e8';
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = <T extends { x: number; y: number }>(p: { x: number; y: number }, xs: T[]) => xs.reduce<T | undefined>((a, b) => !a || dist(p, b) < dist(p, a) ? b : a, undefined);
const ids = (d: Director, key: string) => String(d.flags[key] ?? '').split(',').filter(Boolean).map(Number);
const units = (d: Director, key: string) => ids(d, key).map(i => d.w.units.find(u => u.id === i)).filter((u): u is Unit => !!u);
const alive = (us: Unit[]) => us.filter(u => !u.dead);

/** UESC ships the Kharr must not kill: once badly hurt they break off and jump out. Returns the ids that were driven off. */
function driveOff(d: Director, side: number, exit: { x: number; y: number }, hp = 0.4, onOff?: (u: Unit) => void) {
  const off = new Map<number, number>();
  d.every(() => {
    for (const u of d.w.units) {
      if (u.dead || u.side !== side || u.def.role !== 'warship' || u.def.crewless) continue;
      if (!off.has(u.id) && u.hull < u.def.hull * hp) {
        off.set(u.id, d.w.time); u.stance = 'holdfire'; u.order = { t: 'move', x: exit.x, y: exit.y };
        d.w.fx.floaters.push({ x: u.x, y: u.y - 16, t: d.w.time, text: 'BREAKING OFF', color: UESC });
        onOff?.(u);
      }
      if (off.has(u.id) && d.w.time - off.get(u.id)! > 2.5) vanish(d, u);   // jumps out a moment later
    }
  });
  return off;
}

// ================================================================== the scenes
const COUNCIL: Scene = {
  bg: 'council', loc: 'KHAR\'TUUN · VHAROS SYSTEM · THE THANE\'S HALL', left: 'korrath', right: 'vessa', lines: [
    { who: 'vessa', text: 'Thane. The footage from the Accord Line. Watch the human ship, the one that glows.' },
    { who: 'vessa', text: 'No hail. No warning. Its weapons woke by themselves and fired on Hesk\'s raider. Our people died under a flag of truce.' },
    { who: 'korrath', text: 'I took the hand of their envoy. I believed her. I still believe her.' },
    { who: 'korrath', text: 'But I do not believe the men who send her. Through the gate, at the stones, they drill at the graves of our fathers.' },
    { who: 'vessa', text: 'The Keepers ask for an escort. Three pilgrim ships to the stones, for the Long Night prayers.' },
    { who: 'korrath', text: 'Then the Oath goes with them. And if the humans are inside the stones, we remind them whose stones they are.' },
  ],
};

/** 3.01: each freighter cuts rock (from the nearest big orbiting rock and the great rock in turn) and carries it to its own rig. */
function miningTraffic(d: Director, ships: Unit[], stop: () => boolean) {
  const jobs = ships.map((u, i) => {
    const rig = RIGS[i], a = Math.atan2(rig.y - STONES.y, rig.x - STONES.x), on = (r: number, da = 0) => ({ x: STONES.x + Math.cos(a + da) * r, y: STONES.y + Math.sin(a + da) * r });
    const dock = (r: number) => { const p = on(r), k = 34 / dist(p, rig); return { x: rig.x + (p.x - rig.x) * k, y: rig.y + (p.y - rig.y) * k }; };
    // where to stop, and the rock being cut there (none at the rig)
    const legs: { to: { x: number; y: number }; rock?: { x: number; y: number } }[] = [{ to: on(286), rock: on(318) }, { to: dock(290) }, { to: on(82), rock: on(38) }, { to: dock(82) }];
    return { u, i: i % 2 ? 2 : 0, wait: 0, zap: 0, legs, a, big: outerNear(a) };
  });
  d.every(dt => {
    if (stop()) return;
    for (const j of jobs) {
      if (j.u.dead) continue;
      const leg = j.legs[j.i], o = j.u.order;
      if (j.i === 0) {   // the outer rocks move, so keep up with the one being cut
        const at = outerAngle(j.big), p = (r: number) => ({ x: STONES.x + Math.cos(at) * r, y: STONES.y + Math.sin(at) * r });
        leg.rock = p(STONES.r - 14);
        if (dist(leg.to, p(282)) > 10) leg.to = p(282);
      }
      if (dist(j.u, leg.to) > 14) { if (o.t !== 'move' || o.x !== leg.to.x || o.y !== leg.to.y) j.u.order = { t: 'move', ...leg.to }; continue; }
      j.wait += dt; j.zap -= dt;
      if (leg.rock && j.zap <= 0) {   // a cutting beam and chips of rock
        j.zap = 0.35;
        const x = leg.rock.x + (Math.random() - 0.5) * 8, y = leg.rock.y + (Math.random() - 0.5) * 8;
        d.w.fx.beams.push({ x1: j.u.x, y1: j.u.y, x2: x, y2: y, side: j.u.side, t: d.w.time }); d.w.fx.sparks.push({ x, y, t: d.w.time });
      }
      if (j.wait > (leg.rock ? 4 : 2)) { j.wait = 0; j.i = (j.i + 1) % j.legs.length; if (j.i === 0) j.big = outerNear(j.a); }
    }
  });
}

// ================================================================== 3.01 The Keeper's Watch
const STONES = { x: 1700, y: 750, r: 330 };
const RIGS = [{ x: 1590, y: 640 }, { x: 1820, y: 630 }, { x: 1580, y: 870 }, { x: 1810, y: 880 }];
const m301: MissionDef = {
  id: '3.01', chapter: 3, title: 'The Keeper\'s Watch', map: 'c201', place: 'nyx', music: 'ambient',
  blurb: 'Through the gateway to Nyx Point. Guard three Keeper pilgrim ships to the shrine stones, then tear out the UESC mining rigs inside the ring and send the human picket home beaten but alive.',
  teaches: 'Commanding the Kharr: dreadnought, reavers and raiders. Choosing when to start a fight',
  rules: '1 star: finish. 2 stars: all three pilgrim ships survive. 3 stars: that, and the Ancestor\'s Oath keeps over half her hull.',
  players: [
    { species: 'kharr', colour: KHARR, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC' },
    { species: 'kharr', colour: '#d8c8a0', team: 0, human: false, name: 'Keepers of the Heart' },
    { species: 'solace', colour: SOLANCY, team: 2, human: false, name: 'Unidentified' },
  ],
  pre: [COUNCIL],
  brief: {
    bg: 'khartuun', loc: 'ANCESTOR\'S OATH · HIGH ORBIT OF KHAR\'TUUN', left: 'korrath', right: 'keeper', lines: [
      { who: 'keeper', text: 'Thane. Since before your grandfather\'s grandfather, the Keepers have prayed at the stones on the Long Night.' },
      { who: 'keeper', text: 'Now the humans hang their machines inside the ring. Their drills sing against the Heart. It is in pain.' },
      { who: 'korrath', text: 'Then their machines come out, Eldest. But I will not give them dead to mourn. Not yet.' },
      { who: 'vessa', text: 'Their patrol ships will fight for the rigs. Break them, Thane. Do not kill them.' },
      { who: 'korrath', text: 'Through the gate. The Oath leads.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.331; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = 'Kharr Dominion';
    const oath = d.spawn('k_dread', 0, 2480, 750, Math.PI, 'Ancestor\'s Oath');
    d.spawn('k_warbird', 0, 2420, 640, Math.PI, 'Vashti Kael'); d.spawn('k_warbird', 0, 2420, 860, Math.PI, 'Vashti Morr');
    d.spawn('k_raider', 0, 2360, 560, Math.PI, 'Ghor\'ak Vel'); d.spawn('k_raider', 0, 2360, 940, Math.PI, 'Ghor\'ak Tasch');
    d.flags.oath = oath.id;
    d.flags.pil = [[2560, 660], [2600, 750], [2560, 840]].map(([x, y], i) => d.spawn('k_colony', 2, x, y, Math.PI, ['Pilgrim Ossa', 'Pilgrim Rhel', 'Pilgrim Gethra'][i]).id).join(',');
    // v0.29.3 (option A, Dave): two phases. Until the pilgrims are safe the UESC are under truce (same team, so
    // nobody's guns wake by themselves), and the rigs are lighter than a standard silo so the strike is short.
    w.players[1].team = 0;
    d.flags.rigs = RIGS.map((q, i) => {
      const r = d.spawn('c_silo', 1, q.x, q.y, 0, `UESC mining rig ${i + 1}`);
      r.def = { ...r.def, hull: 420, shield: 80, softBlast: true }; r.hull = 420; r.shield = 80; r.immortal = true;
      return r.id;
    }).join(',');
    // the UESC picket round the stones: watching, not shooting, until someone touches the rigs
    const loops = [[[1250, 500], [1450, 380], [1450, 620]], [[1250, 1000], [1450, 1120], [1450, 880]], [[1180, 750], [1300, 650], [1300, 850]]];
    d.flags.pat = loops.map((pts, i) => {
      const u = d.spawn(i === 2 ? 'c_cruiser' : 'c_escort', 1, pts[0][0], pts[0][1], 0, ['UESC Sabre', 'UESC Arrow', 'UESC Valiant'][i]);
      u.order = { t: 'patrol', pts: pts.map(([x, y]) => ({ x, y })), i: 0, shape: 'circle' }; u.stance = 'holdfire';
      u.immortal = true;   // Kharr guns cripple the picket, never kill it (they break off and jump out)
      return u.id;
    }).join(',');
    // UESC freighters working the rigs: rock from the stones to a rig and back, until the strike sends them running
    d.flags.haul = RIGS.map(q => { const u = d.spawn('c_freighter', 1, q.x, q.y + 34); u.stance = 'holdfire'; u.immortal = true; u.noTarget = true; return u.id; }).join(',');
    // no fog and no sensor grid in this mission: the whole map is in plain view (Dave)
    w.peeks.push({ x: WORLD.w / 2, y: WORLD.h / 2, r: Math.hypot(WORLD.w, WORLD.h), side: 0 });
    d.s.glide = { x: 2440, y: 750, dur: 0, zoom: 1.5 };   // a medium zoom, so the whole fleet is in shot
  },
  async script(d) {
    const w = d.w, oath = w.get(d.flags.oath as number)!;
    let strike = false;
    const pil = units(d, 'pil'), rigs = units(d, 'rigs'), pat = units(d, 'pat');
    d.hero(oath, 'The Ancestor\'s Oath');
    d.failIf(() => pil.filter(u => u.dead).length >= 2, 'Two pilgrim ships are lost. The Long Night prayers will not be said this year.');
    // crippled UESC ships break off and jump out; the Kharr can't kill them (immortal), so there is no kill-fail any more
    const off = driveOff(d, 1, { x: 80, y: 750 }, 0.45, (u) => {
      d.chatter([['patrol', `${u.name} breaking off. Engines hit, we're pulling out!`]]);
    });
    d.mark({ id: 'stones', kind: 'ring', x: STONES.x, y: STONES.y, r: STONES.r, col: 0xc99cf2, label: 'THE SHRINE STONES', nav: true, noFly: true, labelY: 66 });
    miningTraffic(d, units(d, 'haul'), () => strike);
    await d.wait(0.5);
    await d.beat('NYX POINT · THROUGH THE GATE', [
      ['korrath', 'The stones. Twelve of them, set circling the Heart before we had a word for "ship". And there, inside the ring, the human drills.'],
      ['keeper', 'Four of them, Thane. I can hear every one.'],
      ['vessa', 'Their picket is under the truce flag for now. The pilgrims first, Thane. The drills can wait until the Keepers are safe.'],
    ], STONES, 0.7);
    let lastBeat = w.time;
    const story = (cap: string, lines: [string, string][], at: { x: number; y: number }, force = false) => {
      if (!force && w.time - lastBeat < 30) { d.chatter(lines); return; }
      lastBeat = w.time; d.beatLater(cap, lines, at, 0.8);
    };
    // ---------------------------------------------------------------- phase 1: the escort
    for (const u of pil) { u.order = { t: 'move', x: STONES.x + 120, y: STONES.y + (u.y - 750) * 0.6 }; u.stance = 'holdfire'; }
    // newest open objective shows on top as CURRENT, so the main one is set last
    d.objective('pilgrims', 'All three pilgrim ships survive', true);
    d.objective('escort', 'Guard the 3 pilgrim ships to the stones (they fly themselves)'); d.count('escort', '0/3');
    d.prompt('You command the Kharr now. <b>Guard the pilgrims</b> as they fly to the stones. The UESC picket is under truce: leave it be for now. Drag a box to select, <b>right-click</b> to move or attack. The <b>Ancestor\'s Oath</b> is slow and very hard to kill.');
    void d.wait(18).then(() => d.prompt(null)).catch(() => {});
    let wave = 0, waveT = 0;
    const drones = (pts: number[][], line: [string, string][], cap: string, force = false) => {
      for (const [x, y] of pts) { const u = d.spawn('u_drone', 3, x, y, 0, undefined, true); chase(d, u, () => nearest(u, alive(pil))); }
      waveT = w.time;
      story(cap, line, { x: pts[0][0], y: pts[0][1] }, force);
    };
    hunt(d, 3, () => [...alive(pil), ...warships(d)]);
    const there = () => pil.filter(u => !u.dead && dist(u, STONES) < STONES.r);
    const ghosts = () => w.units.some(u => !u.dead && u.side === 3);
    d.every(() => {
      d.count('escort', `${there().length}/${alive(pil).length}`);
      // the first ghost wave once the pilgrims are under way; the second when they reach the stones, 40 s+ later
      if (wave === 0 && w.time - lastBeat > 14 && pil.some(u => !u.dead && u.x < 2150)) { wave = 1; drones([[1900, 120], [1980, 110], [2060, 140]], [['vessa', 'Contacts, north! Black hulls, no heat, no hail!'], ['keeper', 'No souls aboard. Ghost ships. Protect the pilgrims!']], 'GHOST SHIPS · NORTH', true); }
      if (wave === 1 && w.time - waveT > 40 && pil.some(u => !u.dead && dist(u, STONES) < STONES.r)) { wave = 2; drones([[1900, 1400], [1980, 1390], [2060, 1410], [1820, 1420]], [['korrath', 'More of them, from the south. Whoever sends these wants the pilgrims dead.']], 'GHOST SHIPS · SOUTH'); }
    });
    await d.until(() => wave === 2 && !ghosts() && there().length === alive(pil).length);
    d.complete('escort');
    // ---------------------------------------------------------------- phase 2: the strike, when the player chooses
    lastBeat = w.time;
    await d.beat('THE LONG NIGHT BEGINS', [
      ['keeper', 'We are at the stones, Thane. The prayers begin. But the drills still scream in the Heart.'],
      ['korrath', 'Vessa, mark the drills. We end the truce when the Oath is ready.'],
      ['vessa', 'Marked. The moment we fire, their picket comes for us. Our guns can only cripple them. Hurt them and they run.'],
    ], STONES, 0.8);
    d.objective('rigs', 'Destroy the 4 mining rigs (red marks) inside the stone ring'); d.count('rigs', '0/4');
    for (const r of rigs) d.mark({ id: 'rig' + r.id, kind: 'unit', x: r.x, y: r.y, r: 26, unit: r.id, col: 0xe8636a, label: 'MINING RIG' });
    // the player picks the moment: the big STRIKE button at the bottom of the view, or the truce runs out by itself after 45 s
    d.timer = { end: w.time + 45, label: 'Truce ends in' };
    d.prompt('Move your ships into position round the <b>red-marked rigs</b>, then press <b>Strike</b> at the bottom of the screen. The picket will fight back: hurt UESC ships enough and they are <b>crippled</b> and jump out. Keep the pilgrims covered.');
    d.action('Strike', 'End the truce', () => { strike = true; });
    await d.until(() => strike || w.time >= d.timer!.end);
    strike = true; d.action(null);
    d.timer = null; d.prompt(null);
    w.players[1].team = 1;
    for (const r of rigs) r.immortal = false;
    w.computeVis(true);
    scatter(d, alive(units(d, 'haul')));   // the miners drop everything and run for the edge of the map
    d.chatter([['korrath', 'The truce is over. Tear out the drills!'], ['patrol', 'All haulers, drop your loads and run! Get clear of the rigs!']]);
    d.prompt('<b>Right-click a mining rig</b> to attack it. Crippled UESC ships jump out on their own.');
    void d.wait(12).then(() => d.prompt(null)).catch(() => {});
    let woke = false;
    d.every(() => {
      d.count('rigs', `${rigs.filter(r => r.dead).length}/4`);
      for (const r of rigs) if (r.dead) d.unmark('rig' + r.id);
      if (!woke && w.units.some(u => u.side === 1 && u.lastHit > 0 && u.hitBy === d.s.me)) {
        woke = true;
        for (const u of alive(pat)) { u.stance = 'aggressive'; const t = nearest(u, warships(d)); if (t) u.order = { t: 'attack', id: t.id }; }
        story('THE PICKET', [
          ['patrol', 'Kharr vessels, cease fire on UESC property! All picket ships, defend the rigs!'],
          ['vessa', 'Here they come. Break their engines, not their necks.'],
        ], STONES);
      }
    });
    await d.until(() => rigs.every(r => r.dead));
    d.complete('rigs');
    scatter(d, w.units.filter(u => !u.dead && (u.side === 3 || (u.side === 1 && u.ship))));   // they break off and fly off the map
    if (pil.every(u => !u.dead)) d.complete('pilgrims'); else d.failObj('pilgrims');
    await d.beat('THE LONG NIGHT', [
      ['keeper', 'The drills are silent. Listen, Thane. The Heart is singing again.'],
      ['keeper', 'Korrath, son of Korrath. Your ship carries the Oath of every Thane before you. I bless it again tonight.'],
      ['korrath', 'And not one human dead. Let them say that about the raiders of Nyx.'],
      ['vessa', off.size ? `${off.size} of their ships limped home. They will tell their Admiral what they saw.` : 'Their picket never fired a shot. They will tell their Admiral what they saw.'],
    ], STONES, 0.7);
    await d.waitReal(0.5);
    const full = pil.every(u => !u.dead);
    d.win(1 + (full ? 1 : 0) + (full && oath.hull > oath.def.hull * 0.5 ? 1 : 0), 'The rigs are torn out, the pilgrims are at the stones, and no human died.');
  },
};

// ================================================================== 3.02 Grave Goods
const JUMP = { x: 1520, y: 1430 }, LANE_IN = { x: 3150, y: 720 }, LANE_OUT = { x: 60, y: 760 };
const m302: MissionDef = {
  id: '3.02', chapter: 3, title: 'Grave Goods', map: 'c302', place: 'nyx', music: 'drums',
  blurb: 'A UESC Lumen convoy runs the Kuiper lane to Earth. Ambush it, knock down the freighters\' shields, board three of them and fly them to the Kharr jump point. Find out what the humans are really carrying.',
  teaches: 'Ambush, boarding with raiders, and capturing ships',
  rules: '1 star: finish. 2 stars: all four freighters taken. 3 stars: that, and no Kharr ship lost.',
  players: [
    { species: 'kharr', colour: KHARR, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC convoy' },
  ],
  brief: {
    bg: 'council', loc: 'KHAR\'TUUN · THE THANE\'S HALL', left: 'korrath', right: 'vessa', lines: [
      { who: 'vessa', text: 'A convoy leaves Nyx tomorrow. Four Lumen freighters, sunward, on the Kuiper lane. Blades and a Lancer riding escort.' },
      { who: 'korrath', text: 'Every crystal in those holds was cut from our stones. We take them back.' },
      { who: 'vessa', text: 'Knock their shields down and the raiders can put boarders aboard. Then fly them south to our jump point.' },
      { who: 'korrath', text: 'Crews unharmed, Vessa. We are not what they call us.' },
    ],
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO', left: 'cyrene', chyron: 'BREAKING: KHARR PIRATES STRIKE LUMEN CONVOY · FOUR FREIGHTERS TAKEN · UESC VOWS RESPONSE', lines: [
      { who: 'cyrene', text: 'Breaking news on SNN. Kharr pirates have struck a UESC Lumen convoy on the Kuiper lane.' },
      { who: 'cyrene', text: 'Freighters were boarded and flown off by alien crews. UESC Command says no crew were harmed, and calls the attack "piracy, pure and simple".' },
      { who: 'cyrene', text: 'Fleet Admiral Hale has promised a response. This is Cyrene Joo Joo Jamoon, for the Solar News Network.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.344; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = 'Kharr Dominion';
    const oath = d.spawn('k_dread', 0, 1500, 1330, -Math.PI / 2, 'Ancestor\'s Oath');
    d.flags.oath = oath.id;
    d.spawn('k_warbird', 0, 1380, 1300, -Math.PI / 2, 'Vashti Kael'); d.spawn('k_warbird', 0, 1620, 1300, -Math.PI / 2, 'Vashti Morr');
    for (const [i, x] of [1300, 1440, 1560, 1700].entries()) d.spawn('k_raider', 0, x, 1220, -Math.PI / 2, ['Ghor\'ak Vel', 'Ghor\'ak Tasch', 'Ghor\'ak Hesk', 'Ghor\'ak Sennach'][i]);
    w.explore(1500, 1250, 380);
    d.s.requestCamera = { x: 1500, y: 1150 };
  },
  async script(d) {
    const w = d.w, oath = w.get(d.flags.oath as number)!, mine = tracker(d, 0);
    d.hero(oath, 'The Ancestor\'s Oath');
    d.mark({ id: 'jump', kind: 'beacon', x: JUMP.x, y: JUMP.y, r: 46, col: 0xe8c060, label: 'KHARR JUMP POINT' });
    d.mark({ id: 'lane', kind: 'lane', x: 0, y: 0, r: 0, col: 0x9db6ff, pts: [LANE_IN, { x: 1600, y: 740 }, LANE_OUT] });
    await d.wait(0.5);
    await d.beat('THE HAULING LANE', [
      ['vessa', 'We sit in the ice, Thane, south of the lane. Their sensors see rock.'],
      ['korrath', 'Let them come. Weapons cold until they are in the middle of the lane.'],
    ], { x: 1600, y: 900 }, 0.6);
    // the convoy: four freighters and their escort, coming in from the east, heading sunward (west)
    const fr: Unit[] = [], esc: Unit[] = [];
    for (const [i, dx] of [0, 110, 220, 330].entries()) {
      const u = d.spawn('c_convoy', 1, LANE_IN.x + dx, LANE_IN.y + (i % 2 ? 40 : -40), Math.PI, ['Lumen freighter Dawnward', 'Lumen freighter Brightwater', 'Lumen freighter Hearthstone', 'Lumen freighter Long Light'][i], true);
      u.order = { t: 'move', x: LANE_OUT.x, y: LANE_OUT.y + (i % 2 ? 40 : -40) }; u.stance = 'holdfire'; fr.push(u);
    }
    for (const [k, dx, dy, n] of [['c_cruiser', -80, 0, 'UESC Vigilant'], ['c_escort', 60, -110, 'UESC Kestrel'], ['c_escort', 60, 110, 'UESC Merlin']] as const) {
      const u = d.spawn(k, 1, LANE_IN.x + dx, LANE_IN.y + dy, Math.PI, n, true); u.order = { t: 'amove', x: LANE_OUT.x + 400, y: LANE_OUT.y + dy }; esc.push(u);
    }
    d.chatter([['convoyk', 'Convoy Dawnward to escort, holding twelve kilometres a second, sunward. Nice quiet run.']]);
    d.objective('board', 'Board 3 Lumen freighters (shields down, then a raider alongside)'); d.count('board', '0/3');
    d.objective('jump', 'Fly the captured freighters to the Kharr jump point'); d.count('jump', '0/3');
    d.objective('all', 'Take all four freighters', true);
    d.objective('nolose', 'Lose no Kharr ship', true);
    d.prompt('Hit a freighter until its <b>shields fall below a quarter</b>, then keep a <b>raider</b> close beside it while the boarders cross. Freighters that reach the west edge get away.');
    hunt(d, 1, () => warships(d));
    // boarding: shields low and a raider alongside
    const prog = new Map<number, number>();
    let boarded = 0, secured = 0, escaped = 0, read = false, second = false;
    const lost = () => fr.filter(u => u.dead && u.side === 1).length + escaped;
    d.failIf(() => lost() >= 2, 'Two freighters are gone, destroyed or run home. There is not enough left to take.');
    d.every(dt => {
      for (const u of fr) {
        if (u.dead) continue;
        if (u.side === 1) {
          if (u.x < LANE_OUT.x + 60) { escaped++; vanish(d, u); d.unmark('bd' + u.id); d.chatter([['convoyk', `${u.name} is clear! Jumping for Earth!`]]); continue; }
          const low = u.shield < u.def.shield * 0.25;
          const near = w.units.some(k => !k.dead && k.side === 0 && k.def.key === 'k_raider' && dist(k, u) < 110);
          let p = prog.get(u.id) ?? 0;
          p = low && near ? Math.min(1, p + dt / 7) : Math.max(0, p - dt / 25);
          prog.set(u.id, p);
          if (low || p > 0) d.mark({ id: 'bd' + u.id, kind: p > 0 ? 'scan' : 'ring', x: u.x, y: u.y, r: 40, unit: u.id, col: p > 0 ? 0x7dff7a : 0xffcc66, label: p > 0 ? 'BOARDERS CROSSING' : 'RAIDER ALONGSIDE', prog: p });
          else d.unmark('bd' + u.id);
          if (p >= 1) {
            u.side = 0; u.order = { t: 'move', x: JUMP.x, y: JUMP.y }; u.stance = 'holdfire'; boarded++;
            d.unmark('bd' + u.id); audio.play('board'); w.fx.floaters.push({ x: u.x, y: u.y - 16, t: w.time, text: 'BOARDED', color: KHARR });
            if (!read) {
              read = true;
              d.beatLater('THE HOLDS · ' + u.name.toUpperCase(), [
                ['vessa', 'The freighter is ours. The crew is locked in the galley, angry and unhurt. Thane, their computer is full of files.'],
                ['archive', 'UESC SURVEY FILE · NYX POINT · SOLAR DATE 2234. Site sacred to the native species. Ancestral mind-crystal intact, active, of extraordinary energy density.'],
                ['archive', 'Recommend quiet extraction before formal contact. Signed: Captain C. Hale, UESC Meridian.'],
                ['korrath', '2234. Six years before they ever said "hello". They knew what the Heart was, before they ever took my hand.'],
                ['vessa', 'Hale. The Admiral.'],
                ['korrath', 'Take the rest. Every crystal.'],
              ], u, 0.8);
            }
          }
        } else if (dist(u, JUMP) < 60) { secured++; vanish(d, u); }
      }
      d.count('board', `${Math.min(3, boarded)}/3`); d.count('jump', `${Math.min(3, secured)}/3`);
      if (boarded >= 3) d.complete('board');
      if (mine().some(u => u.dead && !d.released.has(u.id) && u.def.role === 'warship')) d.failObj('nolose');
      if (!second && w.time > 180) {
        second = true;
        for (const [k, dy, n] of [['c_cruiser', 0, 'UESC Steadfast Hope'], ['c_escort', -90, 'UESC Hobby'], ['c_escort', 90, 'UESC Shrike']] as const) {
          const e = d.spawn(k, 1, 3080, 720 + dy, Math.PI, n, true); e.stance = 'aggressive'; chase(d, e, () => nearest(e, warships(d)));
        }
        d.beatLater('UESC REINFORCEMENTS', [['patrol', 'Convoy, this is the Steadfast Hope. We heard your mayday. Coming in hot.'], ['vessa', 'More of them from the east, Thane. Finish this.']], { x: 2900, y: 720 }, 0.8);
      }
    });
    d.failIf(() => secured + fr.filter(u => !u.dead).length < 3, 'Too many freighters are lost. There is not enough left to take.');
    await d.until(() => secured >= 3 && fr.every(u => u.dead));
    d.complete('jump');
    const all = secured >= 4;
    if (secured >= 4) d.complete('all'); else d.failObj('all');
    const noLoss = !mine().some(u => u.dead && !d.released.has(u.id) && u.def.role === 'warship');
    if (noLoss) d.complete('nolose');
    scatter(d, w.units.filter(u => !u.dead && u.side === 1 && u.ship));
    await d.beat('THE KHARR JUMP POINT', [
      ['korrath', 'Send the survey file to every Keeper and every captain in Vharos. And send the human crews home in a lifeboat. Alive.'],
      ['vessa', 'Their news will still call us pirates.'],
      ['korrath', 'Let them. We know what we carry.'],
    ], JUMP, 0.8);
    await d.waitReal(0.5);
    d.win(1 + (secured >= 4 ? 1 : 0) + (secured >= 4 && noLoss ? 1 : 0), all ? 'All four freighters are ours, and the 2234 survey with them.' : 'The freighters are ours, and the 2234 survey with them.');
  },
};

// ================================================================== 3.03 Two Thieves
const RIFT = { x: 2760, y: 900 };
const SHARDS = [{ x: 1200, y: 500 }, { x: 1500, y: 1300 }, { x: 2000, y: 700 }];
const m303: MissionDef = {
  id: '3.03', chapter: 3, title: 'Two Thieves', map: 'c303', place: 'drift', music: 'ambient',
  blurb: 'Lumen shards are vanishing from the Shard Drift on the Vharos side of the gate. Scan the drift, find the thieves, and stop their grapple hulks before they reach the rift.',
  teaches: 'Scanning, hunting against the clock, and target priority',
  rules: '1 star: finish. 2 stars: no hulk escapes through the rift. 3 stars: that, and the Litany cruiser at the rift is destroyed.',
  players: [
    { species: 'kharr', colour: KHARR, team: 0, human: true },
    { species: 'solace', colour: SOLANCY, team: 1, human: false, name: 'Unidentified' },
  ],
  pre: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO', left: 'cyrene', chyron: 'HERO OF PROTEUS · CDR ASH CALDER DECORATED · KUIPER CONVOYS UNDER ESCORT', lines: [
      { who: 'cyrene', text: 'Good evening from Olympus. Commander Ash Calder, the hero of Proteus, wore his new medal on the bridge of the Resolute today.' },
      { who: 'cyrene', text: 'Every Lumen convoy will now sail under heavy escort, says UESC Command, "until the Kharr pirate threat is ended".' },
      { who: 'cyrene', text: 'Commander Calder had no comment for SNN. A UESC source says he has asked to see the convoy files himself.' },
    ] },
  ],
  brief: {
    bg: 'khartuun', loc: 'ANCESTOR\'S OATH · VHAROS SYSTEM', left: 'korrath', right: 'vessa', lines: [
      { who: 'korrath', text: 'They give their Commander a medal for Proteus. For killing our warriors on a lie.' },
      { who: 'vessa', text: 'There is something else, Thane. The Shard Drift, on our side of the gate. The shards the Heart sheds. They are going missing.' },
      { who: 'korrath', text: 'Humans, this side of the gate?' },
      { who: 'vessa', text: 'No human signatures. No signatures at all. And a tear in space at the edge of the drift that was not there last month.' },
      { who: 'korrath', text: 'Two thieves, then. Let us see the second one\'s face.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.352; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = 'Kharr Dominion';
    const oath = d.spawn('k_dread', 0, 420, 900, 0, 'Ancestor\'s Oath');
    d.flags.oath = oath.id;
    d.spawn('k_warbird', 0, 500, 800, 0, 'Vashti Kael'); d.spawn('k_warbird', 0, 500, 1000, 0, 'Vashti Morr');
    for (const [i, y] of [700, 900, 1100].entries()) d.spawn('k_raider', 0, 600, y, 0, ['Ghor\'ak Vel', 'Ghor\'ak Tasch', 'Ghor\'ak Hesk'][i]);
    const lit = d.spawn('s_litany', 1, RIFT.x - 90, RIFT.y, Math.PI, 'Litany · rift warden');
    lit.stance = 'defensive'; d.flags.litany = lit.id;
    w.explore(500, 900, 360);
    d.s.requestCamera = { x: 700, y: 900 };
  },
  async script(d) {
    const w = d.w, oath = w.get(d.flags.oath as number)!, lit = w.get(d.flags.litany as number)!;
    d.hero(oath, 'The Ancestor\'s Oath');
    d.mark({ id: 'rift', kind: 'ring', x: RIFT.x, y: RIFT.y, r: 90, col: 0x5fd4e0, label: 'THE RIFT' });
    // the warden stays by the rift and fights anything that comes near
    d.every(() => { if (lit.dead) return; const t = nearest(lit, warships(d).filter(u => dist(u, RIFT) < 420)); lit.order = t ? { t: 'attack', id: t.id } : { t: 'move', x: RIFT.x - 90, y: RIFT.y }; });
    await d.wait(0.5);
    await d.beat('THE SHARD DRIFT', [
      ['vessa', 'The drift, Thane. Shard-light everywhere. Our sensors are half blind in these storms.'],
      ['korrath', 'Then we look with our eyes. Spread out and sweep the three densest clusters.'],
    ], { x: 1500, y: 900 }, 0.6);
    // 1. scan the three shard clusters
    d.objective('scan', 'Sweep the 3 shard clusters (hold any ship inside each ring)'); d.count('scan', '0/3');
    const sc = SHARDS.map((q, i) => ({ ...q, i, p: 0, done: false }));
    for (const q of sc) d.mark({ id: 'sc' + q.i, kind: 'scan', sensor: true, x: q.x, y: q.y, r: 90, col: 0x7dff7a, label: 'SHARD CLUSTER', prog: 0 });
    let found = 0;
    const lines: [string, string][][] = [
      [['vessa', 'Cluster one. Scars on the shards: cut, not broken. Something grapples them and drags them away.']],
      [['vessa', 'Cluster two. The scars glow cyan. Thane, that is not a Kharr colour, and not a human one.']],
      [['vessa', 'Cluster three. The trail leads east. To the tear.']],
    ];
    d.every(dt => {
      for (const q of sc) {
        if (q.done) continue;
        const inside = w.units.some(u => !u.dead && u.side === 0 && u.ship && dist(u, q) < 90);
        q.p = inside ? Math.min(1, q.p + dt / 7) : Math.max(0, q.p - dt / 40);
        const m = d.getMark('sc' + q.i); if (m) m.prog = q.p;
        if (q.p >= 1) { q.done = true; d.unmark('sc' + q.i); d.beatLater('SHARD CLUSTER', lines[found++], q); }
      }
      d.count('scan', `${found}/3`);
    });
    await d.until(() => found >= 3);
    d.complete('scan');
    // 2. the hulks: they grapple a shard field for a while, then run for the rift
    await d.beat('THE CANTOR', [
      ['cantor', 'Little Thane. You count your shards like a miser counts coins.'],
      ['korrath', 'Show yourself, thief.'],
      ['cantor', 'We are the Solancy. The Heart\'s light is not yours to hoard. It is a voice, and we will make it sing again for one who is sleeping.'],
      ['cantor', 'Two thieves now walk in your sacred places, Korrath. The humans, who know not what they hold. And us, who know exactly.'],
      ['korrath', 'Then you die first. Vessa, find their haulers!'],
    ], RIFT, 0.8);
    d.objective('hulks', 'Destroy the grapple hulks before they reach the rift'); d.count('hulks', '0 escaped');
    d.objective('noesc', 'No hulk escapes', true);
    d.objective('warden', 'Destroy the Litany at the rift', true);
    d.prompt('Each <b>grapple hulk</b> sits on a shard field while it loads (the ring shows how long), then runs for the rift. Kill it first. Choir drones guard them.');
    void d.wait(15).then(() => d.prompt(null)).catch(() => {});
    const hulks: Unit[] = []; let escaped = 0;
    const spawnHulk = (x: number, y: number, load: number) => {
      const h = d.spawn('s_hulk', 1, x, y, 0, 'Grapple hulk', true); h.stance = 'holdfire'; hulks.push(h);
      const t0 = w.time;
      d.mark({ id: 'hk' + h.id, kind: 'scan', x, y, r: 50, unit: h.id, col: 0x5fd4e0, label: 'GRAPPLING SHARDS', prog: 0 });
      for (const [dx, dy] of [[50, -40], [50, 40]]) { const c = d.spawn('s_choir', 1, x + dx, y + dy, 0, undefined, true); c.stance = 'aggressive'; chase(d, c, () => nearest(c, warships(d).filter(u => dist(u, h) < 500)) ?? nearest(c, warships(d))); }
      d.every(() => {
        if (h.dead) { d.unmark('hk' + h.id); return; }
        const k = (w.time - t0) / load, m = d.getMark('hk' + h.id);
        if (k < 1) { h.order = { t: 'move', x, y }; if (m) m.prog = k; return; }
        if (m) { d.unmark('hk' + h.id); d.mark({ id: 'hk' + h.id, kind: 'ring', x: h.x, y: h.y, r: 40, unit: h.id, col: 0xe8636a, label: 'RUNNING FOR THE RIFT' }); }
        h.order = { t: 'move', x: RIFT.x, y: RIFT.y };
        if (dist(h, RIFT) < 70) {
          escaped++; vanish(d, h); d.unmark('hk' + h.id); d.failObj('noesc');
          d.chatter([['cantor', 'Another voice for the choir. Thank you, little Thane.']]);
        }
      });
    };
    spawnHulk(1250, 420, 52); spawnHulk(1480, 1360, 58);
    d.beatLater('GRAPPLE HULKS', [['vessa', 'There! Two hulks on the shard fields, north and south, cutting crystal.']], { x: 1360, y: 900 }, 0.6);
    await d.wait(60);
    spawnHulk(2050, 640, 48); spawnHulk(1900, 1240, 52);
    d.beatLater('MORE HULKS', [['vessa', 'Two more, closer to the rift! They came through while we fought.']], { x: 2000, y: 940 }, 0.6);
    d.failIf(() => escaped >= 2, 'Two hulks escaped through the rift with the Heart\'s shards.');
    d.every(() => { d.count('hulks', `${hulks.filter(h => h.dead && !d.released.has(h.id)).length}/4 destroyed · ${escaped} escaped`); if (lit.dead) d.complete('warden'); });
    await d.until(() => hulks.length === 4 && hulks.every(h => h.dead));
    d.complete('hulks'); if (!escaped) d.complete('noesc');
    scatter(d, w.units.filter(u => !u.dead && u.side === 1 && u.ship && u.def.key === 's_choir'));
    await d.beat('THE RIFT', [
      ['korrath', 'The humans want the Heart for power. These... want it for a prayer. I do not know which frightens me more.'],
      ['vessa', 'Do we warn the humans?'],
      ['korrath', 'They would not listen. Not to "pirates".'],
    ], RIFT, 0.8);
    await d.waitReal(0.5);
    d.win(1 + (!escaped ? 1 : 0) + (!escaped && lit.dead ? 1 : 0), escaped ? 'The hulks are stopped, but one shard-load got through.' : 'Every hulk is wreckage, and the drift is ours again.');
  },
};

// ================================================================== 3.04 The Vault Falls
const VAULT = { x: 1500, y: 900 }, VBAR = 240, GATE = { x: 2930, y: 900 };
const m304: MissionDef = {
  id: '3.04', chapter: 3, title: 'The Vault Falls', map: 'c304', place: 'nyx', music: 'drums',
  blurb: 'Hale comes for the Heart. Hold the vault of Nyx with the fortress\'s yards, and when the barrier breaks, get the Keepers out through the gate.',
  teaches: 'Kharr base defence, building under pressure, and fighting retreats',
  rules: '1 star: finish. 2 stars: at least five Keeper ships escape. 3 stars: that, and the fortress survives.',
  players: [
    { species: 'kharr', colour: KHARR, team: 0, human: true },
    { species: 'uesc', colour: HALE, team: 1, human: false, name: 'UESC' },
    { species: 'kharr', colour: '#d8c8a0', team: 0, human: false, name: 'Keepers of the Heart' },
  ],
  brief: {
    bg: 'vault', loc: 'NYX POINT · THE VAULT OF THE HEART', left: 'korrath', right: 'keeper', lines: [
      { who: 'keeper', text: 'Thane. A human fleet is gathering on the far side of the fields. Their flagship is the Sovereign. The Admiral himself.' },
      { who: 'korrath', text: 'Hale. Six years he has waited for this.' },
      { who: 'keeper', text: 'And with him, ships that do not breathe. Their hearts are Lumen. The Heart can hear them, and it weeps.' },
      { who: 'vessa', text: 'The fortress yards are ready, Thane. Raiders and reavers, as many as we have alloy for.' },
      { who: 'korrath', text: 'Build. Hold. No human crosses that barrier while I breathe.' },
    ],
  },
  after: [
    { bg: 'vault', loc: 'NYX POINT · THE VAULT · THE LAST LIGHT', left: 'keeper', right: 'korrath', lines: [
      { who: 'keeper', text: 'They have cut the barrier, Thane. I can feel their hands on the Heart.' },
      { who: 'korrath', text: 'Eldest, your ship is still at the dais. Come away, now!' },
      { who: 'keeper', text: 'Someone must sing to it while it is taken. So it is not afraid.', cue: true, sfx: 'stasis' },
      { who: 'keeper', text: 'Carry them home, Thane. Carry them all home. And do not let them make you into what they say you are.' },
      { who: 'korrath', text: 'Eldest...' },
    ] },
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO', left: 'cyrene', chyron: 'UESC PROTECTS NYX SITE AFTER KHARR ATTACK · ADMIRAL HALE: "THE LUMEN IS SAFE"', lines: [
      { who: 'cyrene', text: 'Breaking news. UESC forces have secured an ancient site at Nyx Point, after what Command calls "an unprovoked Kharr attack".' },
      { who: 'cyrene', text: 'Admiral Hale, speaking from the flagship Sovereign, says a powerful artefact "has been taken into UESC protection, for the good of every world".' },
      { who: 'cyrene', text: 'There is no word from the Kharr. This is SNN.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.361; w.epochRate = 0.00002;
    w.players[0].alias = 'Kharr Dominion';
    const p = w.players[0]; p.alloy = 1400; p.lumen = 360; p.crew = 420;
    w.buildLimit = ['k_raider', 'k_warbird', 'k_freighter'];
    w.researchLimit = ['shields', 'weapons', 'mining'];
    const fort = d.spawn('k_starbase', 0, 1900, 900, Math.PI, 'Fortress of the Watch');
    d.flags.fort = fort.id;
    const oath = d.spawn('k_dread', 0, 1720, 900, Math.PI, 'Ancestor\'s Oath'); d.flags.oath = oath.id;
    d.spawn('k_warbird', 0, 1760, 780, Math.PI, 'Vashti Kael'); d.spawn('k_warbird', 0, 1760, 1020, Math.PI, 'Vashti Morr');
    for (const [dx, dy, k] of [[60, -70, 'lumen'], [60, 70, 'lumen'], [-40, 90, 'alloy']] as const) { const f = d.spawn('k_freighter', 0, 1900 + dx, 900 + dy, 0); f.order = { t: 'mine' }; f.mineKind = k; }
    // the Keeper ships round the vault; the Eldest Keeper's ship sits at the dais
    d.flags.keep = Array.from({ length: 6 }, (_, i) => {
      const a = i / 6 * Math.PI * 2, u = d.spawn('k_colony', 2, VAULT.x + Math.cos(a) * 130, VAULT.y + Math.sin(a) * 130, a, `Keeper ship ${['Ossa', 'Rhel', 'Gethra', 'Vosk', 'Ember', 'Tuun'][i]}`);
      u.stance = 'holdfire'; return u.id;
    }).join(',');
    const eld = d.spawn('k_colony', 2, VAULT.x + 30, VAULT.y, 0, 'The Eldest Keeper'); eld.immortal = true; eld.stance = 'holdfire'; d.flags.eldest = eld.id;
    w.explore(1800, 900, 600);
    d.s.requestCamera = { x: 1500, y: 900 };
  },
  async script(d) {
    const w = d.w, oath = w.get(d.flags.oath as number)!, fort = w.get(d.flags.fort as number)!;
    const keep = units(d, 'keep'), eld = w.get(d.flags.eldest as number)!;
    d.hero(oath, 'The Ancestor\'s Oath');
    d.mark({ id: 'barrier', kind: 'barrier', x: VAULT.x, y: VAULT.y, r: VBAR, w: 18, col: 0xc99cf2 });
    const uesc = () => w.units.filter(u => !u.dead && u.side === 1 && u.ship);
    hunt(d, 1, () => [...warships(d), fort, ...w.units.filter(u => !u.dead && u.side === 0 && u.def.key === 'k_freighter')].filter(u => !u.dead));
    await d.wait(0.5);
    d.objective('hold', 'Hold the vault against Hale\'s fleet');
    d.objective('fort', 'The fortress survives', true);
    d.prompt('The <b>Fortress of the Watch</b> builds ships: click <b>Build</b> (or press <kbd>N</kbd>) and queue <b>raiders</b> and <b>reavers</b>. Your haulers are already mining. The humans come from the <b>west</b>.', '.tile[data-key="k_warbird"]');
    void d.wait(18).then(() => d.prompt('<b>War Cry</b> (<kbd>T</kbd>): every Kharr gun burns hotter for a few seconds. Save it for the big push.')).then(() => d.wait(12)).then(() => d.prompt(null)).catch(() => {});
    const wave = async (list: [string, number, number, string?][], cap: string, line: [string, string][]) => {
      for (const [k, x, y, n] of list) { const u = d.spawn(k, 1, x, y, 0, n, true); u.stance = 'aggressive'; u.order = { t: 'amove', x: VAULT.x - VBAR - 40, y: VAULT.y + (y - 900) * 0.4 }; }
      await d.beat(cap, line, { x: list[0][1], y: list[0][2] }, 0.8);
    };
    await d.wait(70);
    await wave([['c_escort', 120, 760], ['c_escort', 120, 1040], ['c_cruiser', 80, 900, 'UESC Valiant'], ['c_escort', 160, 900]], 'FIRST WAVE · WEST',
      [['hale', 'Kharr vessels at Nyx. This is Fleet Admiral Hale. Stand away from the vault. It is now under UESC protection.'], ['korrath', 'Protection. You wrote "quiet extraction", Admiral. In 2234. I have read it.'], ['hale', '...All ships, engage.']]);
    await d.until(() => uesc().length <= 1);
    await d.wait(25);
    await wave([['u_drone', 100, 500], ['u_drone', 140, 540], ['u_drone', 100, 1300], ['u_drone', 140, 1260], ['c_vigil', 80, 820, 'Experimental ship · no crew'], ['c_vigil', 80, 980, 'Experimental ship · no crew']], 'SECOND WAVE · SHIPS WITHOUT SOULS',
      [['vessa', 'Thane, those two cruisers. I know no such ships. No life signs, and their cores burn with Lumen.'], ['keeper', 'The Heart hears them. They are made from its children. It is screaming.'], ['korrath', 'Hale has made the shards into a fleet.']]);
    await d.until(() => uesc().length <= 1);
    await d.wait(20);
    // the third wave: the Sovereign, her escort, and the Veilcutters that will cut the barrier
    const sov = d.spawn('c_carrier', 1, 100, 900, 0, 'UESC Sovereign', true); sov.stance = 'aggressive'; sov.order = { t: 'amove', x: 900, y: 900 };
    const cut: Unit[] = [];
    for (const y of [700, 1100]) { const u = d.spawn('c_science', 1, 140, y, 0, 'UESC Veilcutter', true); u.stance = 'holdfire'; u.order = { t: 'move', x: VAULT.x - VBAR - 10, y: VAULT.y + (y - 900) * 0.3 }; cut.push(u); }
    await wave([['c_cruiser', 120, 760, 'UESC Resolve'], ['c_cruiser', 120, 1040, 'UESC Ardent'], ['c_escort', 160, 620], ['c_escort', 160, 1180], ['u_drone', 200, 900], ['u_drone', 220, 940]], 'THE SOVEREIGN',
      [['sovereign', 'Flagship Sovereign on station. Veilcutters, begin your run on the barrier.'], ['vessa', 'Two small ships heading for the barrier! They mean to cut it!'], ['korrath', 'Kill the cutters!']]);
    d.objective('cutters', 'Stop the Veilcutters reaching the barrier');
    for (const u of cut) d.mark({ id: 'cut' + u.id, kind: 'unit', x: u.x, y: u.y, r: 22, unit: u.id, col: 0xe8636a, label: 'VEILCUTTER' });
    // forced: whether or not the cutters die, the Sovereign's lance breaks the barrier (the story needs the Heart taken)
    let breach = 0;
    await Promise.race([d.until(() => cut.every(u => u.dead)), d.until(() => cut.some(u => !u.dead && dist(u, VAULT) < VBAR + 30)).then(() => { breach = 1; })]);
    if (cut.every(u => u.dead)) d.complete('cutters'); else d.failObj('cutters');
    for (const u of cut) d.unmark('cut' + u.id);
    await d.wait(breach ? 1 : 8);
    d.unmark('barrier');
    audio.play('stasis');
    w.fx.booms.push({ x: VAULT.x - VBAR, y: VAULT.y, size: 3, t: w.time });
    await d.beat('THE BARRIER FALLS', [
      ['sovereign', breach ? 'Barrier is down. Retrieval team, go.' : 'Cutters lost. Sovereign, fire the lance on the barrier. Full power.'],
      ['keeper', 'Thane! It is open. They are inside!'],
      ['korrath', 'We cannot hold the vault. Vessa, get the Keepers out. Through the gate, to Vharos. Every ship!'],
    ], VAULT, 0.8);
    // the evacuation: the Keeper ships run for the gate; Hale's fleet hunts them
    d.complete('hold');
    d.objective('evac', 'Get the Keeper ships out through the gate (east)'); d.count('evac', '0/6');
    d.mark({ id: 'gate', kind: 'beacon', x: GATE.x, y: GATE.y, r: 60, col: 0xc99cf2, label: 'THE GATE · TO VHAROS' });
    for (const u of alive(keep)) u.order = { t: 'move', x: GATE.x, y: GATE.y + (u.y - 900) * 0.5 };
    for (let i = 0; i < 4; i++) { const u = d.spawn('u_drone', 1, 900, 300 + i * 400, 0, undefined, true); chase(d, u, () => nearest(u, alive(keep))); }
    let out = 0;
    d.every(() => {
      for (const u of keep) if (!u.dead && dist(u, GATE) < 80) { out++; vanish(d, u); }
      d.count('evac', `${out}/6`);
      if (fort.dead) d.failObj('fort');
    });
    d.failIf(() => keep.filter(u => u.dead && !d.released.has(u.id)).length >= 4, 'Four Keeper ships are lost. The Keepers of the Heart are nearly gone.');
    await d.until(() => keep.every(u => u.dead));
    d.complete('evac');
    if (!fort.dead) d.complete('fort');
    // the Eldest stays
    await d.beat('THE HEART OF NYX', [
      ['keeper', 'Go, Korrath. I stay with the Heart.'],
      ['sovereign', 'Retrieval complete. The artefact is aboard. Admiral, the old Kharr ship at the dais is still transmitting.'],
      ['hale', 'Then stop it transmitting.'],
    ], VAULT, 0.9);
    eld.immortal = false; w.damage(eld, 9999, undefined, VAULT, 1);
    w.fx.booms.push({ x: eld.x, y: eld.y, size: 2, t: w.time });
    for (const u of uesc()) vanish(d, u);
    await d.waitReal(1.2);
    d.win(1 + (out >= 5 ? 1 : 0) + (out >= 5 && !fort.dead ? 1 : 0), `${out} Keeper ships reached the gate. The Heart of Nyx is gone.`);
  },
};

// ================================================================== 3.05 War Cry
const DEEP = { x: 560, y: 700 }, VAULT2 = { x: 2620, y: 700 };
const PLATS = [{ x: 1900, y: 560 }, { x: 1780, y: 920 }, { x: 1985, y: 1120 }];
const m305: MissionDef = {
  id: '3.05', chapter: 3, title: 'War Cry', map: 'c202', place: 'nyx', music: 'drums',
  blurb: 'The Heart is gone and the Eldest Keeper with it. The Kharr answer. Burn the UESC Lumen platforms, then take down Deepwatch Station. Korrath has an old debt to Calder: let the Resolute go.',
  teaches: 'Kharr offence, War Cry, and mercy as a choice',
  rules: '1 star: finish. 2 stars: let the Resolute go when she turns to run. 3 stars: that, and the Ancestor\'s Oath keeps over half her hull.',
  players: [
    { species: 'kharr', colour: KHARR, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC' },
  ],
  brief: {
    bg: 'council', loc: 'KHAR\'TUUN · THE THANE\'S HALL · THE WAR COUNCIL', left: 'korrath', right: 'vessa', lines: [
      { who: 'vessa', text: 'The captains are here, Thane. Every clan. They want to hear it from you.' },
      { who: 'korrath', text: 'The Eldest Keeper is dead. The Heart of our ancestors is in a human ship. Their news calls us pirates, and we let them.' },
      { who: 'korrath', text: 'No more. We go back through the gate, and we burn every machine they have hung on our dead. Deepwatch first.' },
      { who: 'vessa', text: 'Calder\'s ship guards Deepwatch. The Resolute.' },
      { who: 'korrath', text: 'Calder came to the stones with open hands, once. If he runs, let him run. Someone on their side should live to tell the truth.' },
    ],
  },
  after: [
    { bg: 'khartuun', loc: 'KHAR\'TUUN · ALL CHANNELS · THROUGH THE GATE', left: 'korrath', lines: [
      { who: 'korrath', text: 'People of the Sun. I am Korrath, Thane of the Kharr. Your leaders will tell you we struck first. Ask them about the year 2234.' },
      { who: 'korrath', text: 'Ask them what they took from the vault of Nyx, and who they killed to take it.' },
      { who: 'korrath', text: 'From this day, every Kharr blade is drawn. We will have the Heart back. Until then, there is war.' },
    ] },
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · SPECIAL REPORT', left: 'cyrene', chyron: 'KHARR DECLARE WAR ON EARTH · DEEPWATCH STATION DESTROYED · SOLAR COUNCIL IN EMERGENCY SESSION', lines: [
      { who: 'cyrene', text: 'This is a special report from SNN. The Kharr have declared war on Earth.' },
      { who: 'cyrene', text: 'Deepwatch Station at Nyx Point has been destroyed. The UESC Resolute escaped with her crew. The Solar Council is meeting in emergency session.' },
      { who: 'cyrene', text: 'In his broadcast, the Kharr leader spoke of "the year 2234". UESC Command calls it "alien propaganda". This is Cyrene Joo Joo Jamoon, SNN.' },
    ] },
    { bg: 'bridge', view: 'sun', loc: 'UESC RESOLUTE · BRIDGE · RUNNING SUNWARD', left: 'calder', lines: [
      { who: 'calder', text: 'He let us go. He had us dead in his sights, and he let us go.' },
      { who: 'calder', text: 'Computer. Open the convoy files. Everything from 2234. Admiralty eyes only, I know. Open them anyway.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.372; w.epochRate = 0.00002;
    w.players[0].alias = 'Kharr Dominion';
    const p = w.players[0]; p.alloy = 1200; p.lumen = 300; p.crew = 380;
    w.buildLimit = ['k_raider', 'k_warbird']; w.researchLimit = ['weapons', 'shields'];
    // a forward fortress inside the barrier, where the Kharr know the way through
    const fort = d.spawn('k_starbase', 0, 2820, 1150, Math.PI, 'Forward Fortress Hesk'); d.flags.fort = fort.id;
    const oath = d.spawn('k_dread', 0, 2450, 700, Math.PI, 'Ancestor\'s Oath'); d.flags.oath = oath.id;
    d.spawn('k_warbird', 0, 2380, 580, Math.PI, 'Vashti Kael'); d.spawn('k_warbird', 0, 2380, 820, Math.PI, 'Vashti Morr');
    for (const [i, y] of [500, 640, 760, 900].entries()) d.spawn('k_raider', 0, 2300, y, Math.PI, ['Ghor\'ak Vel', 'Ghor\'ak Tasch', 'Ghor\'ak Hesk', 'Ghor\'ak Sennach'][i]);
    d.flags.plats = PLATS.map((q, i) => d.spawn('c_silo', 1, q.x, q.y, 0, `UESC Lumen platform ${i + 1}`).id).join(',');
    const dw = d.spawn('d_starbase', 1, DEEP.x, DEEP.y, 0, 'Deepwatch Station'); d.flags.deep = dw.id;
    for (const [k, x, y, n] of [['c_cruiser', 1500, 600, 'UESC Valiant'], ['c_escort', 1550, 480, 'UESC Sabre'], ['c_escort', 1550, 940, 'UESC Arrow'], ['c_escort', 1450, 800, 'UESC Lance']] as const) {
      const u = d.spawn(k, 1, x, y, 0, n); u.stance = 'defensive';
    }
    w.explore(2500, 700, 500);
    d.s.requestCamera = { x: 2350, y: 700 };
  },
  async script(d) {
    const w = d.w, oath = w.get(d.flags.oath as number)!, dw = w.get(d.flags.deep as number)!;
    const plats = units(d, 'plats');
    d.hero(oath, 'The Ancestor\'s Oath');
    d.mark({ id: 'barrier', kind: 'barrier', x: VAULT2.x, y: VAULT2.y, r: 640, w: 30, col: 0x6a4a8a });
    hunt(d, 1, () => warships(d));
    await d.wait(0.5);
    await d.beat('NYX POINT · THE FIELDS', [
      ['korrath', 'Their platforms suck the Lumen out of the fields like ticks on a beast. Burn them.'],
      ['vessa', 'Deepwatch is at the far edge. That is where their ships will make their stand.'],
    ], { x: 1880, y: 800 }, 0.6);
    d.objective('plats', 'Destroy the 3 Lumen platforms'); d.count('plats', '0/3');
    for (const q of plats) d.mark({ id: 'pl' + q.id, kind: 'unit', x: q.x, y: q.y, r: 30, unit: q.id, col: 0xe8636a, label: 'LUMEN PLATFORM' });
    d.prompt('This is the Kharr at war. Use <b>War Cry</b> (<kbd>T</kbd>) when your fleet is in the thick of it, and build more raiders and reavers at the <b>Forward Fortress</b>.');
    void d.wait(16).then(() => d.prompt(null)).catch(() => {});
    d.every(() => { for (const q of plats) if (q.dead) d.unmark('pl' + q.id); d.count('plats', `${plats.filter(q => q.dead).length}/3`); });
    await d.until(() => plats.some(q => q.dead));
    const rf = (list: [string, number, number, string?][]) => { for (const [k, x, y, n] of list) { const u = d.spawn(k, 1, x, y, 0, n, true); u.stance = 'aggressive'; u.order = { t: 'amove', x: 1900, y: 700 }; } };
    rf([['c_cruiser', 120, 400, 'UESC Ardent'], ['c_escort', 160, 300], ['c_escort', 160, 500]]);
    d.beatLater('UESC REINFORCEMENTS', [['patrol', 'Deepwatch to all ships: Kharr inside the fields! Defend the platforms!']], { x: 200, y: 400 }, 0.8);
    await d.until(() => plats.every(q => q.dead));
    d.complete('plats');
    // 2. Deepwatch, and Calder
    d.objective('deep', 'Destroy Deepwatch Station');
    d.objective('spare', 'When the Resolute runs, let her go', true);
    d.mark({ id: 'dw', kind: 'unit', x: dw.x, y: dw.y, r: 80, unit: dw.id, col: 0xe8636a, label: 'DEEPWATCH STATION' });
    const res = d.spawn('c_cruiser', 1, 300, 1150, 0, 'UESC Resolute', true); res.stance = 'aggressive'; res.order = { t: 'amove', x: 1200, y: 800 };
    // the story needs her alive: tougher than a plain Lancer here, and she can be crippled but never destroyed
    res.def = { ...res.def, hull: 480, shield: 560 }; res.hull = 480; res.shield = 560; res.immortal = true;
    rf([['c_escort', 260, 1050], ['c_escort', 260, 1250], ['c_cruiser', 200, 300, 'UESC Resolve']]);
    await d.beat('THE RESOLUTE', [
      ['calder', 'Thane Korrath. This is Calder. Whatever happened at the vault, I wasn\'t told. Stand down and we can talk.'],
      ['korrath', 'Commander. You were not told about 2234, either. Read your own convoy files.'],
      ['korrath', 'Run, Calder. Run home and ask your Admiral what he keeps in his flagship. This is the only mercy you will get from me.'],
    ], res, 0.8);
    // she turns to run while she still has most of her hull. From then on Kharr guns leave her alone by themselves,
    // so only a direct order to attack her counts as refusing her the mercy the Thane promised
    let running = false, hunted = false, away = false;
    const withdraw = (lines: [string, string][]) => {
      if (running || res.dead) return;
      running = true; res.noTarget = true; res.stance = 'holdfire'; res.order = { t: 'move', x: 40, y: 1300 };
      const hull0 = res.hull = Math.max(res.hull, res.def.hull * 0.4);
      for (const u of w.units) if (u.side === 0 && u.order.t === 'attack' && u.order.id === res.id) u.order = { t: 'idle' };
      d.mark({ id: 'res', kind: 'unit', x: res.x, y: res.y, r: 30, unit: res.id, col: 0x7dff7a, label: 'RESOLUTE · WITHDRAWING' });
      d.chatter([...lines, ['vessa', 'She is running, Thane. Our guns are silent. Shall we let her go?']]);
      d.prompt('The <b>Resolute</b> is running and your ships have stopped firing on her. <b>Leave her alone</b> to let her go, or right-click her to attack.');
      const t0 = w.time;
      d.every(() => {
        if (away) return;
        if (!hunted && res.hull < hull0 * 0.6) {
          hunted = true; d.failObj('spare');
          d.chatter([['calder', 'We\'re crippled! Reyes, everything we have left to the engines! Get us out of here!'], ['korrath', 'I gave him my word that he could run. You have made a liar of me.']]);
        }
        if (w.time - t0 > (hunted ? 20 : 14) || (hunted && res.hull <= 1) || res.x < 80) {
          away = true; d.unmark('res'); d.prompt(null);
          vanish(d, res);
          if (!hunted) { d.complete('spare'); d.chatter([['korrath', 'Let him run. Someone on their side should live to tell the truth.']]); }
        }
      });
    };
    d.every(() => { if (!running && (res.hull < res.def.hull * 0.8)) withdraw([['calder', 'All hands, we can\'t hold Deepwatch. Resolute is withdrawing!']]); });
    void d.wait(75).then(() => withdraw([['hale', 'Calder, pull back. That is an order. Deepwatch is expendable.'], ['calder', '...Understood. Resolute withdrawing.']])).catch(() => {});
    await d.until(() => dw.dead);
    d.complete('deep');
    d.unmark('dw');
    withdraw([['calder', 'Deepwatch is gone. All hands, get us out of here!']]);
    await d.until(() => away);
    scatter(d, w.units.filter(u => !u.dead && u.side === 1 && u.ship));
    await d.beat('DEEPWATCH BURNS', [
      ['vessa', 'Deepwatch is gone, Thane. The fields are ours again.'],
      ['korrath', 'Open every channel. Through the gate, to every human world. They will hear it from me, not from their news.'],
    ], DEEP, 0.8);
    await d.waitReal(0.5);
    const spared = !hunted;
    d.win(1 + (spared ? 1 : 0) + (spared && oath.hull > oath.def.hull * 0.5 ? 1 : 0), spared ? 'Deepwatch is destroyed, and the Resolute was allowed to run.' : 'Deepwatch is destroyed. The Resolute was hunted as she ran, and limped home a wreck.');
  },
};

export const CHAPTER3: MissionDef[] = [m301, m302, m303, m304, m305];
