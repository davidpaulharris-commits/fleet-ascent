// Chapter 4: Free Mars. Commodore Rhea Vantor, an Ochrai officer of the Ochrai-Martian Union, on the railcruiser OMU Valles.
// Mars runs the UESC blockade, spares Arkh Vessa after a Kharr raid, guards the Helix peace summit, watches UESC's
// crewless escorts turn violet and kill Ambassador Osei, and gets the sensor logs out to Kade Renn while Hale takes
// emergency powers. Each mission: who is in the battle, the scenes, a setup and a script (see missions.ts).
import { audio } from '../audio/audio';
import type { Unit } from '../game/World';
import { DEFS } from '../game/data';
import type { Director } from './director';
import { playScene, type Scene } from './ui';
import { vanish, leave, scatter, hunt, chase, warships, type MissionDef } from './missions';
import { tracker, killedBy } from './chapter2';

const MARS = '#e8703a', UESC = '#9db6ff', KHARR = '#e8c060', BELT = '#d8c8a0', FANG = '#ff6a6a', DARK = '#c8a0ff', GREY = '#b8b8b8';
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = <T extends { x: number; y: number }>(p: { x: number; y: number }, xs: T[]) => xs.reduce<T | undefined>((a, b) => !a || dist(p, b) < dist(p, a) ? b : a, undefined);
const ids = (d: Director, key: string) => String(d.flags[key] ?? '').split(',').filter(Boolean).map(Number);
const units = (d: Director, key: string) => ids(d, key).map(i => d.w.units.find(u => u.id === i)).filter((u): u is Unit => !!u);
const alive = (us: Unit[]) => us.filter(u => !u.dead);
const lost = (d: Director, us: Unit[]) => us.filter(u => u.dead && !d.released.has(u.id));
const OMU = 'Ochrai-Martian Union';
const later = (d: Director, sec: number, f: () => void) => { void d.wait(sec).then(f).catch(() => {}); };
const tip = (d: Director, html: string, sec = 15) => { d.prompt(html); later(d, sec, () => d.prompt(null)); };

/** Enemies that run once badly hurt: they stop shooting and fly off the nearest map edge. */
function breakOff(d: Director, side: number, hp = 0.3, onOff?: (u: Unit) => void) {
  const off = new Set<number>();
  d.every(() => {
    for (const u of d.w.units) {
      if (u.dead || u.side !== side || u.def.role !== 'warship' || u.immortal || off.has(u.id)) continue;
      if (u.hull < u.def.hull * hp) {
        off.add(u.id); onOff?.(u);
        d.w.fx.floaters.push({ x: u.x, y: u.y - 16, t: d.w.time, text: 'BREAKING OFF', color: '#c8c0b0' });
        scatter(d, [u]);
      }
    }
  });
  return off;
}
/** Hold any of these ships near a point for `sec` seconds to scan it. Returns a function that reports progress. */
function scanner(d: Director, id: string, target: () => Unit | undefined, sec: number, label: string, col = 0x7dff7a) {
  let p = 0, done = false;
  d.every(dt => {
    const t = target();
    if (done || !t || t.dead) { d.unmark(id); return; }
    const near = d.w.units.some(u => !u.dead && u.side === d.s.me && u.ship && dist(u, t) < 180);
    p = near ? Math.min(1, p + dt / sec) : Math.max(0, p - dt / 30);
    d.mark({ id, kind: p > 0 ? 'scan' : 'ring', x: t.x, y: t.y, r: 44, unit: t.id, col, label, prog: p });
    if (p >= 1) { done = true; d.unmark(id); }
  });
  return () => done;
}

// ================================================================== the scenes
const ASSEMBLY: Scene = {
  bg: 'assembly', loc: 'PORT HELIOS · THE FREE ASSEMBLY, DEEP LEVEL', left: 'castellan', right: 'vantor', lines: [
    { who: 'castellan', text: 'Commodore. UESC has closed the lanes round Mars. "For our protection", while the Kharr war goes on. Nothing in, nothing out.' },
    { who: 'castellan', text: 'Vesta Rock has eleven thousand people and nine days of food. Their power cells run on Lumen, and only UESC sells Lumen.' },
    { who: 'vantor', text: 'Earth closing the door on us. My mother dug ore for it in chains, First Speaker. In these same tunnels.' },
    { who: 'castellan', text: 'I know, Rhea. My great-grandparents landed here in the sixties with nothing, and your people showed them how to live under the stone.' },
    { who: 'castellan', text: 'Take the Valles and four haulers. Get the food through. And do not fire on a UESC ship. Not one shot. We are not at war with Earth.' },
    { who: 'vantor', text: 'Not yet.' },
  ],
};

// ================================================================== 4.01 Running Red
const VESTA = { x: 2950, y: 800 };
// Xenk's road weaves through the middle of the blockade (Dave, 2026-12-27: the old one along the top was too easy).
// Three pickets patrol north and south across it, so there is always a gap to wait for, and two more sweep the edges.
const PATH = [{ x: 640, y: 940 }, { x: 840, y: 640 }, { x: 1475, y: 640 }, { x: 1475, y: 960 }, { x: 2110, y: 960 }, { x: 2110, y: 640 }, { x: 2720, y: 640 }, { x: 2900, y: 770 }];
const HIDES = [{ x: 840, y: 640 }, { x: 1475, y: 800 }, { x: 2110, y: 800 }], HIDE_R = 130;
const PICKETS: [string, string, number, [number, number][]][] = [
  ['c_escort', 'UESC Kite', 40, [[1150, 480], [1150, 1330]]], ['c_cruiser', 'UESC Bulwark', 40, [[1800, 1120], [1800, 300]]], ['c_escort', 'UESC Swift', 40, [[2420, 480], [2420, 1330]]],
  ['c_escort', 'UESC Gannet', 56, [[900, 210], [2700, 210]]], ['c_escort', 'UESC Petrel', 56, [[2700, 1440], [900, 1440]]]];
const m401: MissionDef = {
  id: '4.01', chapter: 4, title: 'Running Red', map: 'c401', place: 'mars', music: 'ambient',
  blurb: 'UESC has blockaded Mars. Take the OMU Valles and four food haulers past the picket line to Vesta Rock in the Belt, by a smugglers\' road straight through the middle of it. Do not fire on a UESC ship.',
  teaches: 'Commanding the Ochrai-Martian Union, sensor pickets and staying unseen',
  rules: '1 star: three haulers reach Vesta Rock. 2 stars: all four. 3 stars: all four, and the convoy is never spotted.',
  players: [
    { species: 'mars', colour: MARS, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC blockade' },
    { species: 'mars', colour: BELT, team: 0, human: false, name: 'Vesta Rock' },
  ],
  pre: [ASSEMBLY],
  brief: {
    bg: 'helios', loc: 'PORT HELIOS · TETHER DOCKS', left: 'vantor', right: 'xenk', lines: [
      { who: 'xenk', text: 'Commodore. Daro Xenk. I fly things past people who would rather I didn\'t. The First Speaker says you need a road.' },
      { who: 'xenk', text: 'Five UESC pickets. Two sweep the edges, so forget the long way round. The other three go up and down across the middle.' },
      { who: 'xenk', text: 'So we go through the middle. When a picket turns away, we cross behind it. In between, we sit in the old Phobos wreckage. Nobody sees you in there.' },
      { who: 'vantor', text: 'And if they do see us?' },
      { who: 'xenk', text: 'Then they hail, you smile, and you run very fast. I\'ve done it a hundred times. Well. Eleven.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.402; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = OMU;
    const v = d.spawn('m_cruiser', 0, 520, 1000, 0, 'OMU Valles'); d.flags.valles = v.id;
    d.spawn('m_escort', 0, 470, 900, 0, 'OMU Lashaan'); d.spawn('m_escort', 0, 470, 1100, 0, 'OMU Ithren');
    d.flags.haul = [[420, 960], [420, 1040], [360, 920], [360, 1080]].map(([x, y], i) => d.spawn('m_freighter', 0, x, y, 0, ['Red Bread', 'Grain of Hellas', 'Utopia Mercy', 'Long Furrow'][i]).id).join(',');
    for (const u of w.units) if (u.side === 0) u.stance = 'holdfire';
    d.flags.pick = PICKETS.map(([k, n, speed, pts]) => {
      const u = d.spawn(k, 1, pts[0][0], pts[0][1], Math.PI / 2, n); u.def = { ...u.def, speed };
      u.order = { t: 'patrol', pts: pts.map(([x, y]) => ({ x, y })), i: 0, shape: 'circle' }; u.stance = 'holdfire';
      return u.id;
    }).join(',');
    const post = d.spawn('n_post', 2, VESTA.x, VESTA.y, Math.PI, 'Vesta Rock'); d.flags.post = post.id;
    w.explore(520, 1000, 420); w.explore(VESTA.x, VESTA.y, 200);
    d.s.requestCamera = { x: 700, y: 950 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, valles = w.get(d.flags.valles as number)!, haul = units(d, 'haul'), pick = units(d, 'pick');
    d.hero(valles, 'The OMU Valles');
    d.mark({ id: 'vesta', kind: 'beacon', x: VESTA.x, y: VESTA.y, r: 60, col: 0xd8c8a0, label: 'VESTA ROCK' });
    for (const p of pick) d.mark({ id: 'pk' + p.id, kind: 'ring', x: p.x, y: p.y, r: 230, unit: p.id, col: 0xe8636a, label: 'PICKET SENSORS' });
    await d.wait(0.5);
    await d.beat('MARS ORBIT · THE BLOCKADE', [
      ['vantor', 'There they are. Five pickets, and their sensor bubbles drawn on our plot.'],
      ['xenk', 'Follow my road, Commodore. Wait in the wreckage, and cross when the picket has gone by. Keep every hull out of those red circles.'],
    ], { x: 1750, y: 800 }, 0.55);
    d.mark({ id: 'path', kind: 'lane', x: 0, y: 0, r: 0, col: 0xf0c868, pts: PATH });
    for (const [i, q] of HIDES.entries()) d.mark({ id: 'b' + i, kind: 'ring', x: q.x, y: q.y, r: HIDE_R, col: 0x7dff7a, label: 'WRECKAGE · HIDDEN HERE', nav: true });
    d.objective('deliver', 'Get the food haulers to Vesta Rock (3 of 4)'); d.count('deliver', '0/4');
    d.objective('nofire', 'Do not fire on a UESC ship');
    d.objective('quiet', 'Never be spotted by the pickets', true);
    tip(d, 'You command the <b>Ochrai-Martian Union</b>. Your ships are on <b>Hold fire</b>. Move the <b>haulers</b> yourself (drag a box, right-click), and keep everything out of the <b>red sensor circles</b>. Inside the <b>green rings</b> nobody can see you: wait there, then cross behind a picket.', 24);
    let heat = 0, spotted = false, home = 0, warned = false;
    const pickets = tracker(d, 1);
    d.failIf(() => !spotted && pickets().some(u => u.lastHit > 0 && u.hitBy === me), 'A Mars ship fired on UESC. The First Speaker\'s blockade run has become an act of war.');
    d.failIf(() => killedBy(d, pickets().filter(u => u.def.role === 'warship')) && !spotted, 'A UESC ship was destroyed. Mars is at war with Earth, and it was our doing.');
    d.failIf(() => lost(d, haul).length >= 2, 'Two haulers are lost. Vesta Rock will not have enough food.');
    const spot = () => {
      spotted = true; d.failObj('quiet'); d.unmark('heat');
      for (const p of alive(pick.slice(0, 3))) { p.def = DEFS[p.def.key]; p.stance = 'aggressive'; chase(d, p, () => nearest(p, alive(haul).filter(h => !d.released.has(h.id)))); }
      for (const [k, dy, n] of [['c_cruiser', 0, 'UESC Hammerhead'], ['c_escort', -90, 'UESC Shrike'], ['c_escort', 90, 'UESC Hobby']] as const) {
        const u = d.spawn(k, 1, 2600, 800 + dy, Math.PI, n, true); u.stance = 'aggressive'; chase(d, u, () => nearest(u, alive(haul).filter(h => !d.released.has(h.id))) ?? nearest(u, warships(d)));
      }
      for (const u of w.units) if (u.side === me && !u.dead && u.def.role === 'warship') u.stance = 'aggressive';
      d.complete('nofire');
      d.beatLater('SPOTTED', [
        ['picket', 'Mars vessels, you are in breach of the UESC quarantine. Heave to and prepare to be boarded.'],
        ['vantor', 'Not today. All ships, weapons free. They fired first; the logs will show it. Haulers, run for the Rock!'],
        ['xenk', 'Told you. Smile, then run.'],
      ], valles, 0.7);
      d.objective('nofire', 'Do not fire first on a UESC ship');
      d.complete('nofire');
    };
    d.every(dt => {
      if (!spotted) {
        const inside = w.units.some(u => !u.dead && u.side === me && u.ship && !d.released.has(u.id) && !HIDES.some(q => dist(u, q) < HIDE_R) && pick.some(p => !p.dead && dist(u, p) < 230));
        heat = inside ? heat + dt : Math.max(0, heat - dt * 0.25);
        if (heat > 0) d.mark({ id: 'heat', kind: 'scan', x: valles.x, y: valles.y, r: 60, unit: valles.id, col: 0xe8636a, label: 'PICKETS LISTENING', prog: Math.min(1, heat / 4) }); else d.unmark('heat');
        if (inside && !warned) { warned = true; d.chatter([['sensors', 'Commodore, we\'re inside a picket\'s sensor bubble. Every second counts against us.']]); }
        if (!inside) warned = false;
        if (heat >= 4) spot();
      }
      for (const h of haul) if (!h.dead && !d.released.has(h.id) && dist(h, VESTA) < 200) {
        home++; vanish(d, h);
        d.chatter([['colony', `${h.name} is docked. Vesta Rock thanks you, Mars.`]]);
      }
      d.count('deliver', `${home}/4`);
    });
    await d.until(() => home >= 3 && haul.every(h => h.dead));
    d.complete('deliver');
    if (!spotted) { d.complete('quiet'); d.complete('nofire'); }
    scatter(d, w.units.filter(u => !u.dead && u.side === 1 && u.ship));
    await d.beat('VESTA ROCK', [
      ['colony', 'Food in the holds, and a full medical bay. Commodore, we owe you.'],
      ['colony', 'Our cells will die in a month, though. Lumen only. And only UESC sells Lumen.'],
      ['vantor', 'Then UESC has its hand on every throat in the Belt. Castellan needs to hear that.'],
      ['xenk', 'He knows, Commodore. Why do you think he sent the Ochrai officer and not a human one?'],
    ], VESTA, 0.7);
    await d.waitReal(0.5);
    d.win(1 + (home >= 4 ? 1 : 0) + (home >= 4 && !spotted ? 1 : 0), spotted ? 'The food got through, though the blockade saw us run.' : 'The food got through, and the blockade never knew.');
  },
};

// ================================================================== 4.02 Neutral Ground
const DOCK = { x: 700, y: 1150 }, LANE_NE = [{ x: 950, y: 1000 }, { x: 1700, y: 700 }, { x: 2500, y: 350 }, { x: 2980, y: 120 }];
const m402: MissionDef = {
  id: '4.02', chapter: 4, title: 'Neutral Ground', map: 'c402', place: 'mars', music: 'drums',
  blurb: 'Mars still hauls Lumen for UESC under contract. Kharr raiders are hitting the haulers on the north-east lane. Hold Port Helios, get the haulers out, and when the raiders\' reaver comes, beat it without killing it.',
  teaches: 'The Mars base: Tharsis Dock, railcruisers, building and the Rail Barrage',
  rules: '1 star: finish. 2 stars: no hauler lost. 3 stars: that, and no warship lost.',
  players: [
    { species: 'mars', colour: MARS, team: 0, human: true },
    { species: 'kharr', colour: KHARR, team: 1, human: false, name: 'Kharr raiders' },
  ],
  brief: {
    bg: 'helios', loc: 'PORT HELIOS · TETHER DOCKS', left: 'vantor', right: 'castellan', lines: [
      { who: 'castellan', text: 'Two Lumen haulers lost on the north-east lane this week. Kharr raiders. UESC calls it proof the Kharr are pirates.' },
      { who: 'vantor', text: 'We haul their Lumen to keep their contract, and now we bleed for it.' },
      { who: 'castellan', text: 'The contract keeps the lights on in Port Helios, Rhea. Get the haulers through. Defend Mars. But I want to know why the Kharr come here.' },
      { who: 'vantor', text: 'Then I\'ll ask one. If it stops shooting long enough.' },
    ],
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO', left: 'cyrene', chyron: 'MARS SUSPENDS LUMEN CONTRACT · FIRST SPEAKER CALLS FOR "AN HONEST INQUIRY" · UESC: "A STAB IN THE BACK"', lines: [
      { who: 'cyrene', text: 'Breaking news from Mars. The Ochrai-Martian Union has suspended its Lumen haulage contract with UESC, pending what First Speaker Castellan calls "an honest inquiry".' },
      { who: 'cyrene', text: 'It follows a Kharr raid on Port Helios. Mars ships drove off the attackers, then let a damaged Kharr warship go. Mars has not explained why.' },
      { who: 'cyrene', text: 'Fleet Admiral Hale calls the decision "a stab in the back". This is Cyrene Joo Joo Jamoon, SNN.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.411; w.epochRate = 0.00002;
    w.players[0].alias = OMU;
    const p = w.players[0]; p.alloy = 1300; p.lumen = 260; p.crew = 400;
    w.buildLimit = ['m_escort', 'm_cruiser', 'm_freighter']; w.researchLimit = ['weapons', 'shields', 'mining'];
    const dock = d.spawn('m_starbase', 0, DOCK.x, DOCK.y, 0, 'Tharsis Dock'); d.flags.dock = dock.id;
    const v = d.spawn('m_cruiser', 0, 900, 1050, -0.5, 'OMU Valles'); d.flags.valles = v.id;
    d.spawn('m_escort', 0, 950, 1150, -0.5, 'OMU Lashaan'); d.spawn('m_escort', 0, 860, 950, -0.5, 'OMU Ithren');
    for (const [dx, dy, k] of [[120, -40, 'alloy'], [-60, 120, 'alloy'], [100, 90, 'lumen']] as const) { const f = d.spawn('m_freighter', 0, DOCK.x + dx, DOCK.y + dy, 0); f.order = { t: 'mine' }; f.mineKind = k; }
    w.explore(DOCK.x, DOCK.y, 650);
    d.s.requestCamera = { x: 1000, y: 1000 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, valles = w.get(d.flags.valles as number)!, dock = w.get(d.flags.dock as number)!, mine = tracker(d, me);
    d.hero(valles, 'The OMU Valles');
    d.failIf(() => dock.dead, 'Tharsis Dock is destroyed. Port Helios is open to the raiders.');
    d.mark({ id: 'lane', kind: 'lane', x: 0, y: 0, r: 0, col: 0xf0c868, pts: [DOCK, ...LANE_NE] });
    const kharr = () => w.units.filter(u => !u.dead && u.side === 1 && u.ship && !d.released.has(u.id));
    breakOff(d, 1, 0.3, u => d.chatter([['kwar', `${u.name} breaks off, howling!`]]));
    await d.wait(0.5);
    d.objective('haul', 'Get 4 Lumen haulers out along the north-east lane'); d.count('haul', '0/4');
    d.objective('dock', 'Defend Tharsis Dock');
    d.objective('noloss', 'Lose no hauler', true);
    tip(d, '<b>Tharsis Dock</b> builds ships: click <b>Build</b> (or <kbd>N</kbd>) and queue <b>Darts</b> and <b>railcruisers</b>. Railguns hit hard at long range. The <b>Rail Barrage</b> (<kbd>T</kbd>) shells an area from the dock.', 20);
    // the haulers leave one at a time; the raiders go for them
    const hauls: Unit[] = []; let out = 0;
    const launch = (i: number) => {
      const h = d.spawn('m_freighter', 0, DOCK.x + 140, DOCK.y - 80, -0.5, ['Lumen hauler Ascraeus', 'Lumen hauler Olympia', 'Lumen hauler Tempe', 'Lumen hauler Gale'][i]);
      h.stance = 'holdfire'; (h as Unit & { leg?: number }).leg = 0; hauls.push(h);
      d.mark({ id: 'h' + h.id, kind: 'ring', x: h.x, y: h.y, r: 26, unit: h.id, col: 0xf0c868, label: 'LUMEN HAULER' });
      d.chatter([['marsdock', `${h.name} is undocking for the north-east lane.`]]);
    };
    d.every(() => {
      for (const h of hauls) {
        if (h.dead) { d.unmark('h' + h.id); continue; }
        const hh = h as Unit & { leg?: number }, q = LANE_NE[hh.leg ?? 0];
        if (dist(h, q) < 60) { hh.leg = (hh.leg ?? 0) + 1; if (hh.leg >= LANE_NE.length) { out++; leave(d, h); d.unmark('h' + h.id); continue; } }
        const n = LANE_NE[hh.leg ?? 0]; if (h.order.t !== 'move' || h.order.x !== n.x) h.order = { t: 'move', x: n.x, y: n.y };
      }
      d.count('haul', `${out}/4`);
      if (lost(d, hauls).length) d.failObj('noloss');
    });
    d.failIf(() => lost(d, hauls).length >= 2, 'Two Lumen haulers are lost. UESC will cancel the contract, and Port Helios goes dark.');
    const raid = async (list: [string, number, number, string?][], cap: string, line: [string, string][]) => {
      for (const [k, x, y, n] of list) {
        const u = d.spawn(k, 1, x, y, Math.PI, n, true); u.stance = 'aggressive';
        chase(d, u, () => nearest(u, alive(hauls)) ?? nearest(u, warships(d)));
      }
      await d.beat(cap, line, { x: list[0][1], y: list[0][2] }, 0.7);
    };
    launch(0); await d.wait(20); launch(1);
    await d.wait(15);
    await raid([['k_raider', 2700, 250], ['k_raider', 2780, 330], ['k_raider', 2620, 180]], 'KHARR RAIDERS · NORTH-EAST',
      [['sensors', 'Kharr raiders jumping in on the lane. Three of them, Commodore.'], ['vantor', 'Guard the haulers. Darts forward, Valles behind them with the rails.']]);
    await d.until(() => kharr().length === 0);
    launch(2);
    await d.wait(18);
    await raid([['k_raider', 2900, 900], ['k_raider', 2900, 1000], ['k_raider', 2850, 1100], ['k_raider', 2950, 800]], 'KHARR RAIDERS · EAST',
      [['vantor', 'They let the ore ships pass, and they went straight for the Lumen haulers. Again.'], ['sensors', 'Confirmed. Every raid on this lane, only the Lumen ships.'], ['vantor', 'They are not after our cargo. They are after the crystal.']]);
    await d.until(() => kharr().length === 0);
    launch(3);
    await d.wait(14);
    // the third raid, and the Ashen Vow
    const vow = d.spawn('k_warbird', 1, 2750, 200, Math.PI * 0.75, 'Ashen Vow', true); vow.immortal = true; vow.stance = 'aggressive';
    chase(d, vow, () => nearest(vow, alive(hauls)) ?? nearest(vow, warships(d)));
    await raid([['k_raider', 2650, 140], ['k_raider', 2850, 300]], 'THE ASHEN VOW',
      [['kwar', 'Mars ships! Give us the crystal and go home. This is not your quarrel.'], ['sensors', 'A Vashti reaver leading them. Transponder reads Ashen Vow. Arkh Vessa\'s ship.'], ['vantor', 'Thane Korrath\'s own first officer. I want her alive. Beat that ship down, but do not destroy it.']]);
    d.objective('vow', 'Beat the Ashen Vow below a quarter hull. Do not destroy it');
    d.mark({ id: 'vow', kind: 'unit', x: vow.x, y: vow.y, r: 30, unit: vow.id, col: 0xe8c060, label: 'ASHEN VOW' });
    await d.until(() => vow.hull < vow.def.hull * 0.25);
    vow.stance = 'holdfire'; vow.order = { t: 'idle' }; d.unmark('vow'); d.complete('vow');
    for (const u of w.units) if (!u.dead && u.side === me && u.def.role === 'warship' && u.order.t === 'attack' && u.order.id === vow.id) u.order = { t: 'idle' };
    await d.beat('THE ASHEN VOW', [
      ['vessa', 'Mars ship. My engines are gone. Finish it, if you mean to.'],
      ['vantor', 'Arkh Vessa. I am Rhe\'Vanthor of the Ochrai, Commodore of Free Mars. Why do you only hunt the Lumen?'],
      ['vessa', 'Because it is ours. Every crystal in those holds was cut from the Heart of our ancestors at Nyx. Your contract carries our dead to Earth.'],
      ['vantor', 'My mother was a slave in Earth\'s mines. I know what it is to watch your world carried off in someone else\'s holds.'],
      ['vantor', 'Go home, Arkh. Tell your Thane that Mars will listen. And stop shooting at my haulers.'],
      ['vessa', '...The Ochrai. Korrath has heard of you. I will tell him the red stone people let me live.'],
    ], vow, 0.85);
    vow.immortal = false; scatter(d, [vow, ...kharr()]);
    await d.until(() => out + lost(d, hauls).length >= 4);
    d.complete('haul'); d.complete('dock');
    if (!lost(d, hauls).length) d.complete('noloss');
    const noShip = !mine().some(u => u.dead && !d.released.has(u.id) && u.def.role === 'warship');
    await d.beat('PORT HELIOS', [
      ['castellan', 'I heard every word, Rhea. Crystal cut from their dead.'],
      ['vantor', 'If she is telling the truth, we have been carrying stolen goods for Earth. Again.'],
      ['castellan', 'Then we stop carrying them. Tonight.'],
    ], DOCK, 0.8);
    await d.waitReal(0.5);
    d.win(1 + (!lost(d, hauls).length ? 1 : 0) + (!lost(d, hauls).length && noShip ? 1 : 0), 'The haulers are through, the raiders are gone, and Arkh Vessa lives to carry a message.');
  },
};

// ================================================================== 4.03 The Treaty Zone
const HELIX = { x: 1400, y: 900 }, ZONE = 480;
const m403: MissionDef = {
  id: '4.03', chapter: 4, title: 'The Treaty Zone', map: 'c403', place: 'helix', music: 'ambient',
  blurb: 'Castellan has invited UESC, the Kharr and the Belt to peace talks at Helix Station, neutral ground in the Belt. Clear out the Black Fang pirates, sow a mine ring round the station, and scan every ship that comes early.',
  teaches: 'Minelayers: mines (M) and laser buoys (K), and scanning ships',
  rules: '1 star: finish. 2 stars: the Red Choir ship is scanned before it jumps. 3 stars: that, and no Mars ship lost.',
  players: [
    { species: 'mars', colour: MARS, team: 0, human: true },
    { species: 'mars', colour: FANG, team: 1, human: false, name: 'Black Fang · Helix Squatters' },
    { species: 'mars', colour: BELT, team: 0, human: false, name: 'Belt Trade Alliance' },
    { species: 'mars', colour: '#d05050', team: 0, human: false, name: 'Unregistered' },
    { species: 'uesc', colour: GREY, team: 0, human: false, name: 'Summit advance party' },
  ],
  pre: [
    { bg: 'assembly', loc: 'PORT HELIOS · THE FREE ASSEMBLY', left: 'castellan', right: 'vantor', lines: [
      { who: 'castellan', text: 'I have written to Admiral Hale, to Thane Korrath and to the Belt. Talks, at Helix Station. Neutral ground.' },
      { who: 'castellan', text: 'Hale is sending Ambassador Osei. The Thane is sending Arkh Vessa. Your Arkh Vessa, Rhea.' },
      { who: 'vantor', text: 'Helix sits in pirate country. If anyone wants these talks to fail, it is the easiest place in the system to do it.' },
      { who: 'castellan', text: 'Then make it the hardest. Mines, buoys, the Valles. Whatever it takes.' },
    ] },
  ],
  brief: {
    bg: 'valles', loc: 'OMU VALLES · BOUND FOR HELIX STATION', left: 'vantor', right: 'lyra', lines: [
      { who: 'lyra', text: 'Rhea Vantor. Still flying that railcruiser like it owes you money?' },
      { who: 'vantor', text: 'Lyra Voss. Twenty-nine years, and you still call on an open channel.' },
      { who: 'lyra', text: 'I\'m hauling for the Belt these days. I\'ll be on comms round Helix. Old habits. Somebody has to watch your back.' },
      { who: 'vantor', text: 'We fought together in the tunnels in 2210, Lyra. You never needed a reason.' },
      { who: 'lyra', text: 'Black Fang pirates have been squatting round Helix for months. Clean them out, and I\'ll buy the first round.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.418; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = OMU;
    const v = d.spawn('m_cruiser', 0, 1400, 1450, -Math.PI / 2, 'OMU Valles'); d.flags.valles = v.id;
    d.spawn('m_escort', 0, 1300, 1480, -Math.PI / 2, 'OMU Lashaan'); d.spawn('m_escort', 0, 1500, 1480, -Math.PI / 2, 'OMU Ithren');
    d.spawn('m_escort', 0, 1400, 1530, -Math.PI / 2, 'OMU Noctis');
    d.flags.layers = [1250, 1550].map((x, i) => d.spawn('m_minelayer', 0, x, 1560, -Math.PI / 2, ['OMU Furrow', 'OMU Plough'][i]).id).join(',');
    const helix = d.spawn('n_post', 2, HELIX.x, HELIX.y, 0, 'Helix Station'); d.flags.helix = helix.id;
    d.flags.pir = [[1150, 1250], [1250, 1320], [1650, 1260], [900, 600], [980, 540], [1900, 620], [1980, 700]].map(([x, y]) => {
      const u = d.spawn('p_turncoat', 1, x, y, 0); u.stance = 'defensive'; return u.id;
    }).join(',');
    w.explore(1400, 1450, 420);
    d.s.requestCamera = { x: 1400, y: 1300 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, valles = w.get(d.flags.valles as number)!, helix = w.get(d.flags.helix as number)!, mine = tracker(d, me);
    const layers = units(d, 'layers'), pir = units(d, 'pir');
    d.hero(valles, 'The OMU Valles');
    d.failIf(() => layers.every(u => u.dead), 'Both minelayers are lost. There is no way to seal the treaty zone now.');
    hunt(d, 1, () => warships(d));
    breakOff(d, 1, 0.25, u => d.chatter([['pirate', `${u.name}: this rock isn't worth it! We're gone!`]]));
    await d.wait(0.5);
    await d.beat('HELIX STATION', [
      ['helix', 'Mars ships, welcome to Helix. Please, get these pirates off our backs. They\'ve been stripping our freighters for months.'],
      ['vantor', 'That\'s what we\'re here for. Darts, with me.'],
    ], HELIX, 0.7);
    d.mark({ id: 'zone', kind: 'ring', x: HELIX.x, y: HELIX.y, r: ZONE, col: 0xf0c868, label: 'TREATY ZONE' });
    // 1. clear the pirates
    d.objective('pir', 'Clear the Black Fang pirates from round Helix'); d.count('pir', '0/7');
    tip(d, 'Black Fang pirates are camped on the alloy fields round the station. Clear them out. Damaged pirates <b>run</b>; that counts.', 14);
    const gone = () => pir.filter(u => u.dead).length;
    d.every(() => d.count('pir', `${gone()}/7`));
    later(d, 40, () => d.radio('lyra', 'They always run when it gets hot, Rhea. The Fang were never brave, just hungry.'));
    await d.until(() => gone() >= 7);
    d.complete('pir');
    // 2. the mine ring and the buoys, while a strange ship turns up in the north
    await d.beat('THE TREATY ZONE', [
      ['vantor', 'Furrow, Plough: sow the ring. Mines all round the station, and two laser buoys.'],
      ['lyra', 'Mines round a peace summit. Very Mars.'],
      ['vantor', 'Very careful.'],
    ], HELIX, 0.7);
    d.objective('mines', 'Lay 10 mines inside the treaty zone (select a minelayer, press M)'); d.count('mines', '0/10');
    d.objective('buoys', 'Deploy 2 laser buoys inside the treaty zone (K)'); d.count('buoys', '0/2');
    tip(d, 'Select a <b>minelayer</b> and press <kbd>M</kbd> to drop a magnetic mine where it sits, or <kbd>K</kbd> for a <b>laser buoy</b>. Move it round the station between drops. Helix Station restocks them.', 22);
    const inZone = (key: string) => w.units.filter(u => !u.dead && u.side === me && u.def.key === key && dist(u, HELIX) < ZONE).length;
    d.every(() => { d.count('mines', `${Math.min(10, inZone('c_mine'))}/10`); d.count('buoys', `${Math.min(2, inZone('c_laserbuoy'))}/2`); if (inZone('c_mine') >= 10) d.complete('mines'); if (inZone('c_laserbuoy') >= 2) d.complete('buoys'); });
    await d.wait(20);
    const hermit = d.spawn('c_tug', 3, 1400, 150, Math.PI / 2, 'Hermit ship Ninth Psalm', true); hermit.stance = 'holdfire'; hermit.order = { t: 'move', x: 1400, y: 260 };
    d.objective('choir', 'Scan the hermit ship before it jumps', true);
    const choirDone = scanner(d, 'hermit', () => w.get(hermit.id), 6, 'SCAN HERMIT SHIP', 0xd05050);
    await d.beat('A HERMIT SHIP', [
      ['sensors', 'Commodore, a small ship just dropped in north of the station. Unregistered. Ore-hauler hull, very old.'],
      ['choir', 'Peace, Commodore. We only listen. The crystal in the station\'s power core is singing. Can you not hear it?'],
      ['lyra', 'Red Choir. I\'d know that voice anywhere. Martian cult: machines have souls, crystal has a voice. A man called Brann went to prison for saying that.'],
      ['vantor', 'Get a scan on it before it leaves.'],
    ], hermit, 0.8);
    let jumped = false;
    later(d, 75, () => { if (!hermit.dead && !choirDone()) { jumped = true; vanish(d, hermit); d.failObj('choir'); d.chatter([['choir', 'The song is louder at Helix than anywhere. Something is coming to sing it. Peace, Commodore.']]); } });
    d.every(() => { if (choirDone() && !jumped && !hermit.dead) { jumped = true; d.complete('choir'); d.beatLater('SCAN · NINTH PSALM', [['sensors', 'Scan complete. Twelve aboard, all Mars-born. And a Lumen shard in the hold, wired into the comms array like an aerial.'], ['vantor', 'Listening for what?'], ['choir', 'For the second voice, Commodore. Peace.']], hermit, 0.8); later(d, 4, () => { if (!hermit.dead) vanish(d, hermit); }); } });
    await d.until(() => d.isDone('mines') && d.isDone('buoys'));
    // 3. the advance ships
    await d.until(() => jumped);
    await d.wait(3);
    const adv: [string, number, number, string][] = [['c_vigil', 300, 900, 'UESC Constant'], ['k_warbird', 2500, 400, 'Kharr herald Teth'], ['m_colony', 2400, 1500, 'Belt pilot ship Lantern Six']];
    const ships = adv.map(([k, x, y, n]) => { const u = d.spawn(k, 4, x, y, 0, n, true); u.stance = 'holdfire'; u.order = { t: 'move', x: HELIX.x + (x - HELIX.x) * 0.45, y: HELIX.y + (y - HELIX.y) * 0.45 }; return u; });
    await d.beat('THE ADVANCE SHIPS', [
      ['helix', 'Three advance ships inbound, one from each delegation. Standard practice: they check the station before the big ships come.'],
      ['vantor', 'Standard practice for us too. Scan all three.'],
    ], HELIX, 0.55);
    d.objective('scan', 'Scan the three advance ships'); d.count('scan', '0/3');
    const scans = ships.map((u, i) => scanner(d, 'adv' + i, () => w.get(u.id), 4, 'SCAN', 0x7dff7a));
    const reads: [string, string][][] = [
      [['sensors', 'UESC Constant. One of their new experimental cruisers. Weapons cold, shields up. Crew... zero, Commodore. No life signs at all.'], ['vantor', 'Run it again.'], ['sensors', 'Zero. Ship\'s core is a Lumen lattice. It is flying itself.'], ['lyra', 'A warship with nobody aboard, at a peace summit. I don\'t like that, Rhea.']],
      [['sensors', 'Kharr herald Teth. Forty crew, weapons locked down, Thane\'s colours. Clean.']],
      [['sensors', 'Belt pilot ship Lantern Six. Six crew, no weapons. Clean.']],
    ];
    const seen = new Set<number>();
    d.every(() => {
      for (const [i, f] of scans.entries()) if (f() && !seen.has(i)) { seen.add(i); d.beatLater('SCAN · ' + ships[i].name.toUpperCase(), reads[i], ships[i], 0.85); }
      d.count('scan', `${seen.size}/3`);
    });
    await d.until(() => seen.size >= 3);
    d.complete('scan');
    await d.waitReal(1);
    await d.beat('HELIX STATION', [
      ['vantor', 'Log the Constant\'s scan. Seal it, and copy it to Port Helios.'],
      ['lyra', 'You think Hale is up to something?'],
      ['vantor', 'I think the Ochrai learned long ago to keep the receipts when Earth comes calling.'],
    ], HELIX, 0.7);
    const noLoss = !mine().some(u => u.dead && !d.released.has(u.id) && u.ship);
    await d.waitReal(0.4);
    d.win(1 + (d.isDone('choir') ? 1 : 0) + (d.isDone('choir') && noLoss ? 1 : 0), 'Helix is clear, the treaty zone is sealed, and the Constant\'s empty decks are on record.');
  },
};

// ================================================================== 4.04 The Helix Summit
const m404: MissionDef = {
  id: '4.04', chapter: 4, title: 'The Helix Summit', map: 'c403', place: 'helix', music: 'drums',
  blurb: 'The delegations are coming to Helix: Ambassador Osei with the Resolute and four experimental cruisers, Arkh Vessa, and the Belt. Bring them in safe. Then keep them alive.',
  teaches: 'Escort under fire, and a battle that changes sides',
  rules: '1 star: finish. 2 stars: the Belt shuttle reaches the Valles too. 3 stars: that, and the Valles keeps over half her hull.',
  players: [
    { species: 'mars', colour: MARS, team: 0, human: true },
    { species: 'mars', colour: FANG, team: 1, human: false, name: 'Black Fang · Red Teeth' },
    { species: 'mars', colour: BELT, team: 0, human: false, name: 'Belt Trade Alliance' },
    { species: 'uesc', colour: UESC, team: 0, human: false, name: 'UESC delegation' },
    { species: 'kharr', colour: KHARR, team: 0, human: false, name: 'Kharr delegation' },
    { species: 'uesc', colour: DARK, team: 2, human: false, name: 'Unknown command signal' },
  ],
  brief: {
    bg: 'helix', loc: 'OMU VALLES · HELIX STATION', left: 'vantor', right: 'castellan', lines: [
      { who: 'castellan', text: 'Today is the day, Rhea. Earth, the Kharr and the Belt at one table. Mars as the host. I never thought I\'d see it.' },
      { who: 'vantor', text: 'Osei is bringing the Resolute and four experimental cruisers. The same kind that we scanned. Empty.' },
      { who: 'castellan', text: 'I read your log. Hale will call it "automation". Keep it in your pocket. Today we smile.' },
      { who: 'vantor', text: 'Today we smile. And my mines stay armed.' },
    ],
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · SPECIAL REPORT', left: 'cyrene', chyron: 'MASSACRE AT HELIX · AMBASSADOR AMARA OSEI KILLED · UESC BLAMES KHARR ATTACK ON PEACE TALKS', lines: [
      { who: 'cyrene', text: 'A special report. Ambassador Amara Osei is dead. Her ship was destroyed during peace talks at Helix Station in the Belt.' },
      { who: 'cyrene', text: 'UESC Command says Kharr agents attacked the summit, and that the Kharr envoy fled aboard a Mars ship.' },
      { who: 'cyrene', text: 'Mars has not yet spoken. Ambassador Osei was the first human ever to shake a Kharr hand. This is Cyrene Joo Joo Jamoon, SNN.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.425; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = OMU;
    const v = d.spawn('m_cruiser', 0, 1400, 1150, -Math.PI / 2, 'OMU Valles'); d.flags.valles = v.id;
    for (const [x, y, n] of [[1250, 1150, 'OMU Lashaan'], [1550, 1150, 'OMU Ithren'], [1150, 800, 'OMU Noctis'], [1650, 800, 'OMU Syrtis']] as const) d.spawn('m_escort', 0, x, y, -Math.PI / 2, n);
    const helix = d.spawn('n_post', 2, HELIX.x, HELIX.y, 0, 'Helix Station'); d.flags.helix = helix.id;
    // the mine ring and buoys from 4.03
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; d.spawn('c_mine', 0, HELIX.x + Math.cos(a) * 380, HELIX.y + Math.sin(a) * 300); }
    for (const [x, y] of [[1150, 900], [1650, 900]]) d.spawn('c_laserbuoy', 0, x, y);
    w.explore(HELIX.x, HELIX.y, 520);
    d.s.requestCamera = { x: 1400, y: 1000 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, valles = w.get(d.flags.valles as number)!, helix = w.get(d.flags.helix as number)!;
    d.hero(valles, 'The OMU Valles');
    await d.wait(0.5);
    // 1. the delegations arrive
    const concord = d.spawn('c_concord', 3, 120, 900, 0, 'UESC Concord', true);
    const res = d.spawn('c_cruiser', 3, 160, 780, 0, 'UESC Resolute', true);
    const vig = [[60, 700], [60, 1100], [180, 1020], [200, 640]].map(([x, y], i) => d.spawn('c_vigil', 3, x, y, 0, `UESC ${['Constant', 'Patient', 'Steady', 'Faithful'][i]}`, true));
    const tend = [[40, 820], [40, 980]].map(([x, y], i) => d.spawn('c_freighter', 3, x, y, 0, `Lumen tender ${i + 1}`, true));
    const vow = d.spawn('k_warbird', 4, 2650, 250, Math.PI * 0.8, 'Ashen Vow', true);
    const belt = d.spawn('m_colony', 2, 1600, 1750, -Math.PI / 2, 'Belt shuttle Tal\'s Promise', true);
    d.flags.vig = [...vig, ...tend].map(u => u.id).join(',');
    for (const u of [concord, res, ...vig, ...tend, vow, belt]) u.stance = 'holdfire';
    const goTo = (u: Unit, x: number, y: number) => { u.order = { t: 'move', x, y }; u.anchorX = x; u.anchorY = y; };
    goTo(concord, 1080, 900); goTo(res, 1000, 800); vig.forEach((u, i) => goTo(u, 960 + (i % 2) * 70, 680 + i * 90)); tend.forEach((u, i) => goTo(u, 900, 860 + i * 80));
    goTo(vow, 1640, 720); goTo(belt, 1560, 1060);
    d.failIf(() => concord.dead && !d.flags.summit, 'The UESC Concord is destroyed before the talks. There will be no summit.');
    d.failIf(() => vow.dead && !d.released.has(vow.id), 'The Ashen Vow is destroyed. The Kharr will never talk to Mars again.');
    d.failIf(() => belt.dead && !d.flags.summit, 'The Belt shuttle is destroyed before the talks.');
    vow.immortal = true;
    await d.beat('THE DELEGATIONS', [
      ['helix', 'Helix to all delegations: welcome to neutral ground. Mars ships will see you in.'],
      ['osei', 'Commodore Vantor. Amara Osei, aboard the Concord. Thank you for having us. I\'ve been looking forward to this for a long time.'],
      ['calder', 'Commodore, Calder, Resolute. Escort duty for the Ambassador. Nice minefield.'],
      ['vessa', 'Rhe\'Vanthor. I came, as you asked. The Thane is watching.'],
    ], { x: 1400, y: 900 }, 0.45);
    d.objective('in', 'Bring all three delegations safely to Helix'); d.count('in', '0/3');
    tip(d, 'Three delegations, from the <b>west</b>, the <b>north-east</b> and the <b>south</b>. Black Fang pirates will want to spoil the party. Keep them off the guests.', 16);
    const pir = (list: [number, number][], tgt: Unit) => list.forEach(([x, y]) => { const u = d.spawn('p_pirate', 1, x, y, 0, undefined, true); u.stance = 'aggressive'; chase(d, u, () => (tgt.dead ? undefined : tgt) ?? nearest(u, warships(d))); });
    later(d, 10, () => { pir([[2300, 1600], [2400, 1500], [2200, 1700]], belt); d.radio('belt', 'Pirates on our tail! Mars, anyone, help!'); });
    later(d, 22, () => { pir([[2200, 120], [2350, 200]], vow); d.radio('vessa', 'Little black ships with red teeth, behind me. I will not fire in the treaty zone, Commodore. Will you?'); });
    later(d, 30, () => { pir([[500, 300], [600, 250]], concord); d.radio('calder', 'Contacts on the Concord\'s flank. Resolute engaging.'); res.stance = 'defensive'; });
    const there = () => [[concord, 1080, 900], [vow, 1640, 720], [belt, 1560, 1060]].filter(([u, x, y]) => !(u as Unit).dead && dist(u as Unit, { x: x as number, y: y as number }) < 120).length;
    d.every(() => { if (!d.flags.summit) d.count('in', `${there()}/3`); });
    await d.until(() => there() >= 3 && w.time > 32 && w.units.filter(u => !u.dead && u.side === 1).length === 0);
    d.complete('in');
    // 2. the summit
    d.flags.summit = 1;
    w.paused = true; d.cinema(true, 'THE HELIX SUMMIT');
    await d.camera(HELIX.x, HELIX.y, 1.2, 1.4);
    await playScene({ bg: 'summit', loc: 'HELIX STATION · THE TREATY ROOM', left: 'osei', right: 'vessa', music: 'cine_mars', lines: [
      { who: 'castellan', text: 'Ambassador Osei. Arkh Vessa. Speaker Tal. In the name of the Ochrai-Martian Union: welcome. Nobody here is a pirate, and nobody here is a slave.' },
      { who: 'osei', text: 'Arkh. I won\'t pretend I know everything that happened at Nyx. But I believe a war we don\'t understand is the worst kind.' },
      { who: 'vessa', text: 'Then understand this, Ambassador. In 2234 a human captain named Hale wrote that the Heart should be "quietly extracted". I have the file.' },
      { who: 'osei', text: '...If that is true, then I will take it to the Solar Council myself. You have my word.' },
      { who: 'belt', text: 'And Lumen for the Belt colonies, sold fairly. That\'s all we have ever asked.' },
      { who: 'sensors', text: 'Commodore. The experimental ships outside. Their weapons are powering up. Nobody gave an order.', cue: true, sfx: 'stasis' },
      { who: 'osei', text: 'What? Commodore, what is happening?' },
      { who: 'vantor', text: 'Everybody to the shuttles. NOW.' },
    ] });
    d.cinema(false); w.paused = false; audio.music('drums');
    // 3. the experimental ships go dark
    const dark: Unit[] = [];
    for (const u of [...vig, ...tend]) {
      if (u.dead) continue;
      const n = d.spawn(u.def.key === 'c_freighter' ? 'c_darkfr' : 'c_dark', 5, u.x, u.y, u.angle, u.name);
      n.stance = 'aggressive'; dark.push(n); leave(d, u);
    }
    w.mineIgnore.add(5);
    const dk = () => dark.filter(u => !u.dead);
    for (const u of dark) d.mark({ id: 'dk' + u.id, kind: 'unit', x: u.x, y: u.y, r: 26, unit: u.id, col: 0xc8a0ff, label: 'NO CREW' });
    w.fx.booms.push({ x: concord.x, y: concord.y, size: 1, t: w.time });
    await d.beat('THE EXPERIMENTAL SHIPS', [
      ['dark', 'PROTOCOL ASHFALL. ELIMINATE HOSTILE DELEGATES. ELIMINATE WITNESSES.'],
      ['calder', 'Escort ships, stand down! This is Commander Calder, stand DOWN! ...They\'re not answering. There\'s nobody to answer.'],
      ['sensors', 'The mines aren\'t triggering, Commodore! Those ships squawk UESC recognition codes. The field reads them as friendly.'],
      ['osei', 'Concord, get us clear, get us—'],
    ], concord, 0.85);
    // Osei's ship is lost: nothing anyone can do
    w.damage(concord, 99999, dark[0], concord, 1);
    w.fx.booms.push({ x: concord.x, y: concord.y, size: 3, t: w.time });
    res.stance = 'aggressive'; res.immortal = true; chase(d, res, () => nearest(res, dk()));
    vow.stance = 'aggressive'; chase(d, vow, () => nearest(vow, dk()));
    await d.beat('THE CONCORD', [
      ['calder', 'The Concord... she\'s gone. Ambassador Osei is gone.'],
      ['vessa', 'Your own ships, human! Your own ships killed her!'],
      ['vantor', 'Get the delegates out. Vessa\'s shuttle and the Belt\'s, to the Valles. Every Mars gun on those dark ships!'],
      ['calder', 'Resolute is with you, Commodore. Those were my escorts. I want to know who was flying them.'],
    ], HELIX, 0.6);
    d.objective('vessa', 'Get Arkh Vessa\'s shuttle to the Valles');
    d.objective('belt', 'Get the Belt shuttle to the Valles', true);
    d.objective('dark', 'Destroy the dark cruisers and tenders'); d.count('dark', `0/${dark.length}`);
    const vs = d.spawn('k_colony', 4, HELIX.x + 40, HELIX.y - 40, 0, 'Vessa\'s shuttle'); vs.stance = 'holdfire';
    const bs = d.spawn('m_colony', 2, HELIX.x + 40, HELIX.y + 40, 0, 'Speaker Tal\'s shuttle'); bs.stance = 'holdfire';
    leave(d, belt);
    for (const s of [vs, bs]) d.mark({ id: 'sh' + s.id, kind: 'ring', x: s.x, y: s.y, r: 24, unit: s.id, col: 0x7dff7a, label: 'SHUTTLE' });
    for (const u of dark) chase(d, u, () => nearest(u, [vs, bs].filter(s => !s.dead && !d.released.has(s.id))) ?? nearest(u, [...warships(d), res].filter(x => !x.dead)));
    d.failIf(() => vs.dead && !d.released.has(vs.id), 'Arkh Vessa\'s shuttle is destroyed. The Kharr envoy died at a Mars summit.');
    let hymn = false;
    d.every(() => {
      for (const s of [vs, bs]) {
        if (s.dead) { d.unmark('sh' + s.id); continue; }
        if (s.order.t !== 'move' || Math.abs(s.order.x - valles.x) > 40) s.order = { t: 'move', x: valles.x, y: valles.y };
        if (dist(s, valles) < 90) { d.unmark('sh' + s.id); leave(d, s); d.complete(s === vs ? 'vessa' : 'belt'); d.chatter([['vantor', `${s.name} is aboard. Seal the hangar.`]]); }
      }
      if (bs.dead && !d.released.has(bs.id)) d.failObj('belt');
      d.count('dark', `${dark.length - dk().length}/${dark.length}`);
      if (!hymn && dk().length && dk().length <= dark.length - 2) {
        hymn = true;
        d.beatLater('THE COMMAND CHANNEL', [
          ['sensors', 'Commodore, I\'m reading their command channel. Two voices on it. One is UESC Command, encrypted.'],
          ['sensors', 'The other one is... singing.'],
          ['cantor', 'Sleep now, little ships. Your work is done. The Heart is ours, and the war will feed it.'],
          ['vantor', 'Record everything. Every second of it.'],
        ], valles, 0.8);
      }
    });
    await d.until(() => !dk().length && (vs.dead || d.released.has(vs.id)) && (bs.dead || d.released.has(bs.id)));
    d.complete('dark');
    for (const u of dark) d.unmark('dk' + u.id);
    res.immortal = false; res.stance = 'holdfire';
    await d.beat('HELIX STATION', [
      ['calder', 'Commodore. I\'ll tell Command what I saw. My escorts turned on the Ambassador. Not the Kharr.'],
      ['vantor', 'Will they believe you, Commander?'],
      ['calder', '...Keep your logs safe. Somewhere far from Earth.'],
      ['vessa', 'I am in your debt twice now, Rhe\'Vanthor. The Kharr will remember Helix.'],
      ['vantor', 'So will Mars.'],
    ], HELIX, 0.7);
    scatter(d, [res, vow]);
    await d.waitReal(0.4);
    const belt2 = d.isDone('belt');
    d.win(1 + (belt2 ? 1 : 0) + (belt2 && valles.hull > valles.def.hull * 0.5 ? 1 : 0), 'The delegates are aboard the Valles, and the sensor logs show who really fired.');
  },
};

// ================================================================== 4.05 Red Line
const EXIT = { x: 2950, y: 1550 }, NE = { x: 2950, y: 150 };
const m405: MissionDef = {
  id: '4.05', chapter: 4, title: 'Red Line', map: 'c402', place: 'mars', music: 'drums',
  blurb: 'Hale has emergency powers and wants the Helix logs and Arkh Vessa. Mars says no. Hold Port Helios while Daro Xenk runs the logs out to Kade Renn, and get the Ashen Vow home.',
  teaches: 'Holding a base, escorting a runner, and everything Mars has',
  rules: '1 star: finish. 2 stars: the Ashen Vow gets out. 3 stars: that, and Tharsis Dock keeps over half its hull.',
  players: [
    { species: 'mars', colour: MARS, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC' },
    { species: 'uesc', colour: DARK, team: 1, human: false, name: 'UESC (no crew)' },
    { species: 'mars', colour: '#7ad0c8', team: 0, human: false, name: 'Lyra Voss' },
    { species: 'kharr', colour: KHARR, team: 0, human: false, name: 'Kharr envoy' },
  ],
  pre: [
    { bg: 'ssn', loc: 'UESC COMMAND · OLYMPUS · LIVE ON SNN', left: 'hale', chyron: 'ADMIRAL HALE GRANTED EMERGENCY POWERS · MARS ORDERED TO SURRENDER KHARR ENVOY AND "FORGED" HELIX LOGS', lines: [
      { who: 'hale', text: 'Three days ago, at Helix Station, Ambassador Amara Osei was murdered by the Kharr, while she offered them peace.' },
      { who: 'hale', text: 'Tonight the Solar Council has given me emergency powers to end this war. I will use them.' },
      { who: 'hale', text: 'Mars is sheltering the killers of Amara Osei, and spreading forged recordings to excuse them. First Speaker Castellan has until dawn to hand over both.' },
      { who: 'hale', text: 'Earth has been patient with Mars before. Ask your grandparents how that ended.' },
    ] },
  ],
  brief: {
    bg: 'assembly', loc: 'PORT HELIOS · THE FREE ASSEMBLY · NIGHT', left: 'castellan', right: 'vantor', lines: [
      { who: 'castellan', text: '"Ask your grandparents." He said that to the Ochrai. On every channel in the system.' },
      { who: 'vantor', text: 'He wants Vessa and he wants the logs. The logs are the only proof of what happened at Helix.' },
      { who: 'xenk', text: 'So nobody gets the logs but someone who\'ll use them. Kade Renn owes me. Well, I owe him. Either way he\'ll listen.' },
      { who: 'castellan', text: 'Then fly, Mister Xenk. Rhea, hold Port Helios until he\'s clear. And get Arkh Vessa home.' },
      { who: 'vantor', text: 'Mars draws the line here, First Speaker?' },
      { who: 'castellan', text: 'Here. A red one.' },
    ],
  },
  after: [
    { bg: 'assembly', loc: 'PORT HELIOS · THE FREE ASSEMBLY · ALL CHANNELS', left: 'castellan', lines: [
      { who: 'castellan', text: 'People of Mars. Ochrai and human. Our grandparents rose together in these tunnels in 2210 so that no one would ever own us again.' },
      { who: 'castellan', text: 'Today Earth\'s Admiral demanded that we hand over a guest and burn the truth. We have refused.' },
      { who: 'castellan', text: 'From this hour, UESC ships will not cross the orbit of Phobos without our leave. That is the Red Line. We did not choose this war. But we will not kneel to it.' },
    ] },
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO', left: 'cyrene', chyron: 'MARS SIDES WITH THE KHARR · UESC FLEET REPULSED AT PORT HELIOS · "THE RED LINE"', lines: [
      { who: 'cyrene', text: 'Mars has sided with the Kharr. A UESC fleet sent to enforce Admiral Hale\'s order was driven back from Port Helios tonight.' },
      { who: 'cyrene', text: 'Mars claims UESC ships with no crews took part in the attack. UESC Command calls the claim "absurd".' },
      { who: 'cyrene', text: 'SNN has asked to see the Mars recordings. We are still waiting. This is Cyrene Joo Joo Jamoon.' },
    ] },
    { bg: 'courier', loc: 'COURIER LONG ODDS · BEYOND THE BELT', left: 'xenk', lines: [
      { who: 'xenk', text: 'Kade. It\'s Daro. Yes, that Daro. Don\'t hang up.' },
      { who: 'xenk', text: 'I\'ve got recordings from Helix. Warships with no crews, and a second voice on their command channel, singing.' },
      { who: 'xenk', text: 'You\'ll want to hear the singing, Kade. I think you\'ve heard it before.' },
    ] },
    // "The Order" (Dave, 2026-12-28): weeks later a far bigger fleet, with ordinary crews who believe in it, takes Mars
    { bg: 'occupied', loc: 'PORT HELIOS · FIVE WEEKS LATER', left: 'castellan', right: 'vantor', lines: [
      { who: 'castellan', text: 'There are more ships up there than we have shells, Rhea. And every crew aboard them thinks they are helping.' },
      { who: 'vantor', text: 'We can hold the port for a day. Perhaps two.' },
      { who: 'castellan', text: 'And the domes for an hour. No. I won\'t spend the tunnels to keep the sky. Tell the batteries to stand down.' },
    ] },
    { bg: 'assembly', loc: 'PORT HELIOS · THE FREE ASSEMBLY · UESC COMMAND, EVERY CHANNEL', left: 'hale', right: 'vantor', lines: [
      { who: 'hale', text: 'By order of UESC Command, the miners of Mars are called to service. Lumen will light every world, yours included, and nobody digs like the Ochrai.' },
      { who: 'vantor', text: 'My mother dug Helite for Earth in chains. She told me it was over. Now we dig up somebody else\'s dead.' },
      { who: 'castellan', text: 'Xenk is still out there with the logs.' },
      { who: 'vantor', text: 'Then we dig, First Speaker. And we wait.' },
    ] },
    { bg: 'boarding', loc: 'PORT HELIOS · TRANSPORT DOCK NINE', lines: [
      { who: 'officer', text: 'Mind the step, sir. Here, take my arm.' },
      { who: 'officer', text: 'It\'s for everyone, sir. You\'ll see.' },
    ] },
  ],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.431; w.epochRate = 0.00002;
    w.players[0].alias = OMU;
    const p = w.players[0]; p.alloy = 1800; p.lumen = 400; p.crew = 520;
    w.buildLimit = ['m_escort', 'm_cruiser', 'm_frigate', 'm_freighter']; w.researchLimit = ['weapons', 'shields', 'rail'];
    const dock = d.spawn('m_starbase', 0, DOCK.x, DOCK.y, 0, 'Tharsis Dock'); d.flags.dock = dock.id;
    const v = d.spawn('m_cruiser', 0, 1000, 1000, -0.4, 'OMU Valles'); d.flags.valles = v.id;
    for (const [x, y, n] of [[1050, 1150, 'OMU Lashaan'], [950, 880, 'OMU Ithren'], [1100, 1250, 'OMU Noctis'], [1150, 920, 'OMU Syrtis']] as const) d.spawn('m_escort', 0, x, y, -0.4, n);
    d.spawn('m_cruiser', 0, 900, 1250, -0.4, 'OMU Hellas');
    for (const [dx, dy, k] of [[120, -40, 'alloy'], [-60, 120, 'alloy'], [100, 90, 'lumen']] as const) { const f = d.spawn('m_freighter', 0, DOCK.x + dx, DOCK.y + dy, 0); f.order = { t: 'mine' }; f.mineKind = k; }
    const c = d.spawn('m_courier', 0, DOCK.x + 60, DOCK.y - 120, 0, 'Courier Long Odds'); c.stance = 'holdfire'; d.flags.courier = c.id;
    const vow = d.spawn('k_warbird', 4, 850, 950, -0.6, 'Ashen Vow'); vow.stance = 'holdfire'; d.flags.vow = vow.id;
    w.explore(DOCK.x, DOCK.y, 700);
    d.s.requestCamera = { x: 1000, y: 1050 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, valles = w.get(d.flags.valles as number)!, dock = w.get(d.flags.dock as number)!;
    const courier = w.get(d.flags.courier as number)!, vow = w.get(d.flags.vow as number)!;
    d.hero(valles, 'The OMU Valles');
    d.failIf(() => dock.dead, 'Tharsis Dock is destroyed. Port Helios has fallen.');
    d.failIf(() => courier.dead && !d.released.has(courier.id), 'The courier is destroyed, and the Helix logs with it.');
    const foes = () => w.units.filter(u => !u.dead && (u.side === 1 || u.side === 2) && u.ship && !d.released.has(u.id));
    hunt(d, 1, () => [...warships(d), dock].filter(u => !u.dead));
    hunt(d, 2, () => [...warships(d), dock].filter(u => !u.dead));
    breakOff(d, 1, 0.25);
    await d.wait(0.5);
    d.mark({ id: 'exit', kind: 'beacon', x: EXIT.x, y: EXIT.y, r: 60, col: 0xf0c868, label: 'XENK\'S EXIT' });
    d.mark({ id: 'ne', kind: 'beacon', x: NE.x, y: NE.y, r: 60, col: 0xe8c060, label: 'KHARR JUMP LANE' });
    d.objective('hold', 'Hold Port Helios');
    d.objective('courier', 'Get Xenk\'s courier out at the south-east edge');
    d.objective('vow', 'Get the Ashen Vow out at the north-east edge', true);
    d.mark({ id: 'cr', kind: 'ring', x: courier.x, y: courier.y, r: 26, unit: courier.id, col: 0xf0c868, label: 'COURIER' });
    tip(d, 'Build at <b>Tharsis Dock</b> while you can: <b>siege frigates</b> are unlocked. The courier and the Ashen Vow wait for your word: <b>select one and right-click</b> where it should go.', 20);
    await d.beat('PORT HELIOS · DAWN', [
      ['sensors', 'UESC fleet decelerating from the east. Cruisers, escorts. And something behind them we can\'t get a lock on.'],
      ['hale', 'Port Helios. Dawn has come. Hand over the Kharr and the recordings, or I will take them.'],
      ['vantor', 'This is Commodore Vantor of the Ochrai-Martian Union. The answer is no, Admiral. Cross Phobos orbit and we fire.'],
    ], { x: 2400, y: 700 }, 0.55);
    // the courier and the Ashen Vow become the player's to steer
    courier.side = me; vow.side = me; vow.stance = 'defensive';
    const wave = async (list: [string, number, number, string?][], side: number, cap: string, line: [string, string][]) => {
      for (const [k, x, y, n] of list) { const u = d.spawn(k, side, x, y, Math.PI, n, true); u.stance = 'aggressive'; u.order = { t: 'amove', x: 1100, y: 1050 }; }
      await d.beat(cap, line, { x: list[0][1], y: list[0][2] }, 0.7);
    };
    await d.wait(20);
    await wave([['c_cruiser', 2800, 700, 'UESC Ardent'], ['c_cruiser', 2850, 900, 'UESC Resolve'], ['c_escort', 2700, 600], ['c_escort', 2750, 1000], ['c_escort', 2900, 800], ['c_escort', 2900, 500]], 1, 'THE FIRST WAVE',
      [['picket', 'All ships, weapons free on Mars targets. Take the dock.'], ['vantor', 'Rails, fire at will. For the tunnels!']]);
    // Lyra, and the dark ships hunting the courier
    let lyra = false, outC = false, outV = false;
    d.every(() => {
      if (!courier.dead && !outC && dist(courier, EXIT) < 90) { outC = true; vanish(d, courier); d.unmark('cr'); d.complete('courier'); d.chatter([['xenk', 'I\'m out, Commodore! Long Odds, jumping for Kade. Don\'t die before I\'m back.']]); }
      if (!vow.dead && !outV && dist(vow, NE) < 90) { outV = true; vanish(d, vow); d.complete('vow'); d.chatter([['vessa', 'Ashen Vow is clear. Rhe\'Vanthor: three times now. The Kharr will come when Mars calls.']]); }
      if (vow.dead && !d.released.has(vow.id)) d.failObj('vow');
      if (!lyra && !courier.dead && courier.x > 1700) {
        lyra = true;
        const l = d.spawn('m_larkspurgun', 3, 2300, 1550, Math.PI, 'Larkspur', true); l.stance = 'aggressive';
        chase(d, l, () => nearest(l, foes().filter(f => dist(f, courier.dead ? l : courier) < 600)) ?? nearest(l, foes()));
        for (const [x, y] of [[2950, 1150], [2900, 1300], [2950, 1450]]) { const u = d.spawn('c_dark', 2, x, y, Math.PI, undefined, true); u.stance = 'aggressive'; chase(d, u, () => courier.dead || d.released.has(courier.id) ? nearest(u, warships(d)) : courier); }
        d.beatLater('THE LARKSPUR', [
          ['sensors', 'Three dark cruisers coming round the south. They\'re going for the courier!'],
          ['lyra', 'Not today they aren\'t. Larkspur on station, Rhea. I\'ll take the courier the rest of the way.'],
          ['vantor', 'Lyra! You said you only haul freight now.'],
          ['lyra', 'I lied. Tell Xenk if he finds Kade, to tell him Lyra says hello. And ask if he\'s seen my boy.'],
        ], { x: 2400, y: 1450 }, 0.7);
      }
    });
    await d.until(() => foes().length <= 1);
    await d.wait(10);
    await wave([['c_cruiser', 2850, 400, 'UESC Indomitable'], ['c_escort', 2800, 300], ['c_escort', 2800, 550], ['c_dark', 2900, 700], ['c_dark', 2900, 850], ['c_dark', 2950, 1000], ['c_darkfr', 2950, 600]], 2, 'THE SECOND WAVE · NO CREWS',
      [['sensors', 'Second wave. Half of them are reading zero crew. Same violet cores as Helix.'], ['castellan', 'And Earth says our logs are forged. Show them the line, Rhea.']]);
    await d.until(() => foes().length === 0 && (outC || courier.dead));
    d.complete('hold');
    if (!outV && !vow.dead) { vow.order = { t: 'move', x: NE.x, y: NE.y }; await d.until(() => outV || vow.dead); }
    await d.beat('THE RED LINE', [
      ['sensors', 'UESC fleet is falling back past Phobos. They\'re running, Commodore.'],
      ['castellan', 'Rhea. Thank you. Get your crews some sleep. Tomorrow, the whole system will know where Mars stands.'],
      ['vantor', 'Where we always stood, First Speaker. On our own feet.'],
    ], DOCK, 0.7);
    await d.waitReal(0.5);
    d.win(1 + (outV ? 1 : 0) + (outV && dock.hull > dock.def.hull * 0.5 ? 1 : 0), 'Port Helios holds, the logs are on their way to Kade Renn, and Mars has drawn the Red Line.');
  },
};

export const CHAPTER4: MissionDef[] = [m401, m402, m403, m404, m405];
