// Chapter 1: Shining Fleet. Four UESC missions that teach the game and sell UESC as the heroes.
// Each mission: who is in the battle, a briefing scene, a setup (spawns, before the map is drawn) and a script.
import { audio, type MusicKind } from '../audio/audio';
import { WORLD, type SetupPlayer } from '../game/data';
import type { Unit } from '../game/World';
import type { Director } from './director';
import type { Scene } from './ui';
import { CHAPTER2 } from './chapter2';
import { CHAPTER3 } from './chapter3';
import { CHAPTER4 } from './chapter4';
import { CHAPTER5 } from './chapter5';
import { ACADEMY_MISSIONS } from './academy';

export interface MissionDef {
  id: string; chapter: number; title: string; map: string;
  place: string;            // where on the galaxy map
  blurb: string; teaches: string; rules: string;
  players: SetupPlayer[];
  brief: Scene; after?: Scene[];
  pre?: Scene[];            // story scenes played before the briefing (an SNN report, say)
  ship?: string;            // the ship Calder commands in this mission (his speaker box shows it); default UESC Resolute
  music?: MusicKind;        // in-mission music: 'drums' for big battles, 'ambient' for calm exploration (default: the battle shuffle)
  setup(d: Director): void;
  script(d: Director): Promise<void>;
}

const UESC = '#9db6ff', FANG = '#ff6a6a', UNKNOWN = '#5fd4e0', ALLY = '#d8e4ff';
// laptop and desktop only: mouse words throughout
const order = () => 'right-click';
const pick = () => 'Click';

// ------------------------------------------------------------------ shared behaviours
/** Remove a ship without a wreck: it jumped out, docked or fled. */
export function vanish(d: Director, u: Unit) {
  if (u.dead) return;
  d.released.add(u.id);
  d.mark({ id: 'warpout' + u.id, kind: 'warp', x: u.x, y: u.y, r: 0, t0: d.w.time, out: true, ang: u.angle, size: u.def.radius });   // its own id: a ship that warped in has a 'warp' mark already
  u.dead = true;
  d.s.selected.delete(u.id);
}
/** Remove a ship with no effect at all: it has flown off the edge of the map, or landed in its carrier's hangar. */
export function leave(d: Director, u: Unit) {
  if (u.dead) return;
  d.released.add(u.id); u.dead = true; d.s.selected.delete(u.id);
}
/** The end of a fight: these ships stop shooting, turn for the nearest edge of the map and fly off it (no warp-out, Dave playtest 6). */
export function scatter(d: Director, units: Unit[]) {
  const go = units.filter(u => !u.dead);
  for (const u of go) {
    d.released.add(u.id); u.stance = 'holdfire';
    const ex = [[-120, u.y, u.x], [WORLD.w + 120, u.y, WORLD.w - u.x], [u.x, -120, u.y], [u.x, WORLD.h + 120, WORLD.h - u.y]] as const;
    const e = ex.reduce((a, b) => b[2] < a[2] ? b : a);
    (u as Unit & { exitTo?: { x: number; y: number } }).exitTo = { x: e[0], y: e[1] };
  }
  d.every(() => {
    for (const u of go) {
      if (u.dead) continue;
      const t = (u as Unit & { exitTo?: { x: number; y: number } }).exitTo!;
      if (u.order.t !== 'move') u.order = { t: 'move', x: t.x, y: t.y };
      if (u.x < 10 || u.y < 10 || u.x > WORLD.w - 10 || u.y > WORLD.h - 10) leave(d, u);
    }
  });
}
/** Belt raiders: fight until badly hurt, then run for the nearest exit and jump out. */
const RAIDERS = new Set(['r_gunboat', 'r_greyhull', 'r_sim']);
export function raiderBrains(d: Director, side: number, exits: { x: number; y: number }[], onFlee?: (u: Unit) => void) {
  const fleeing = new Set<number>();
  d.every(() => {
    for (const u of d.w.units) {
      if (u.dead || u.side !== side || !RAIDERS.has(u.def.key)) continue;
      if (!fleeing.has(u.id) && u.hull < u.def.hull * 0.3) {
        fleeing.add(u.id);
        const e = exits.reduce((a, b) => Math.hypot(b.x - u.x, b.y - u.y) < Math.hypot(a.x - u.x, a.y - u.y) ? b : a);
        u.order = { t: 'move', x: e.x, y: e.y }; u.stance = 'hold';
        d.w.fx.floaters.push({ x: u.x, y: u.y - 16, t: d.w.time, text: 'RETREATING', color: '#c8c0b0' });
        onFlee?.(u);
      }
      if (fleeing.has(u.id)) {
        const o = u.order;
        if (o.t !== 'move') { const e = exits[0]; u.order = { t: 'move', x: e.x, y: e.y }; }
        if (exits.some(e => Math.hypot(e.x - u.x, e.y - u.y) < 50)) vanish(d, u);
      }
    }
  });
  return fleeing;
}
/** Idle attackers go looking for the nearest target every few seconds. */
export function hunt(d: Director, side: number, targets: () => Unit[]) {
  let t = 0;
  d.every(dt => {
    t -= dt; if (t > 0) return; t = 2.5;
    const ts = targets(); if (!ts.length) return;
    for (const u of d.w.units) {
      if (u.dead || u.side !== side || u.def.role !== 'warship' || u.disabled || d.released.has(u.id)) continue;
      if (u.order.t !== 'idle' && u.order.t !== 'amove') continue;
      if (u.stance === 'hold' && u.order.t === 'idle' && RAIDERS.has(u.def.key) && u.hull < u.def.hull * 0.3) continue;
      const tg = ts.reduce((a, b) => Math.hypot(b.x - u.x, b.y - u.y) < Math.hypot(a.x - u.x, a.y - u.y) ? b : a);
      u.order = { t: 'amove', x: tg.x, y: tg.y };
    }
  });
}
/** Send a ship after a target: attack it once its side can see it, otherwise fly at where it is. */
export function chase(d: Director, u: Unit, target: () => Unit | undefined) {
  let t = 0;
  d.every(dt => {
    t -= dt; if (t > 0) return; t = 1;
    const tg = target();
    if (u.dead || !tg || u.disabled || u.stance === 'hold' || d.released.has(u.id)) return;
    if (d.w.visibleTo(u.side, tg)) { if (u.order.t !== 'attack' || u.order.id !== tg.id) u.order = { t: 'attack', id: tg.id }; }
    else u.order = { t: 'amove', x: tg.x, y: tg.y };
  });
}
export const gone = (d: Director, ids: number[]) => ids.every(i => !d.w.get(i));
export const warships = (d: Director) => d.w.units.filter(u => !u.dead && u.side === d.s.me && u.def.role === 'warship');

// ================================================================== 1.01 First Command
const m101: MissionDef = {
  id: '1.01', chapter: 1, title: 'First Command', map: 'c101', place: 'ceres', music: 'requiem',
  blurb: 'Raiders are hitting colony freighters on the Ceres run. Take the Resolute and two Blades out and bring the colonists home.',
  teaches: 'Commanding a small fleet, the Stasis Lance, boarding a derelict, and escorting a colony ship',
  rules: '1 star: finish. 2 stars: the Hearthlight keeps over half its hull. 3 stars: that, and no ships lost.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'mars', colour: FANG, team: 1, human: false, name: 'Black Fang · Ceres Strays' },
    { species: 'uesc', colour: ALLY, team: 0, human: false, name: 'UESC' },
  ],
  brief: {
    bg: 'bridge', view: 'earth', loc: 'UESC RESOLUTE · BRIDGE · OLYMPUS DOCK', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'Commander Calder. Your first command, and the whole fleet is watching. Make it count.' },
      { who: 'calder', text: 'The Resolute is ready, Admiral. What are our orders?' },
      { who: 'hale', text: 'Raiders have been hitting colony freighters on the Ceres run. Settlers, Commander. Families with everything they own in the hold.' },
      { who: 'hale', text: 'Take the Resolute to the Ceres approach beacon and keep that lane open. Show them what UESC is for.' },
      { who: 'calder', text: 'Understood. Helm, take us out.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.112; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const r = d.spawn('c_cruiser', 0, 2150, 640, Math.PI, 'UESC Resolute');
    r.autoSpecial = false;
    d.flags.resolute = r.id;
    d.spawn('c_escort', 0, 2230, 540, Math.PI, 'UESC Sabre'); d.spawn('c_escort', 0, 2230, 740, Math.PI, 'UESC Arrow');
    const st = d.spawn('c_starbase', 2, 330, 700, 0, 'Ceres Waystation');
    d.flags.station = st.id;
    d.s.requestCamera = { x: 2100, y: 640 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number);
    d.hero(R()!, 'The Resolute');
    raiderBrains(d, 1, [{ x: 1300, y: 260 }, { x: 640, y: 300 }, { x: 2050, y: 230 }]);
    await d.wait(0.5);
    // 1. launch with the Blades
    await d.say('hale', 'The Blades Sabre and Arrow fly with you, Commander. Three ships. Bring them all home.');
    await d.say('xo', 'All decks report ready, Commander. Your ship, your call. I\'ll keep the advice coming whether you want it or not.');
    d.objective('beacon', 'Take your fleet to the Ceres approach beacon');
    d.objective('noloss', 'Lose no ships', true);
    d.mark({ id: 'beacon', kind: 'beacon', x: 1800, y: 640, r: 60, label: 'APPROACH BEACON' });
    w.explore(1800, 640, 120);
    await d.camera(1990, 640, 1.2, 2);   // pull back so the beacon and the fleet are both on screen (v0.27.1)
    d.prompt(`Press <kbd>Q</kbd> to select your whole fleet, then ${order()} the beacon.`);
    await d.until(() => d.near(R(), 1800, 640, 90));
    d.complete('beacon'); d.unmark('beacon'); d.prompt(null);
    await d.say('calder', 'On station. All ships, hold here.');
    // 2. distress call
    const hl = d.spawn('c_hearthlight', 2, 1350, 560, Math.PI, 'Hearthlight');
    hl.order = { t: 'idle' };
    d.flags.hearth = hl.id;
    d.hero(hl, 'The Hearthlight', 'The Hearthlight was destroyed with three hundred settlers aboard.');
    const rA = d.spawn('r_gunboat', 1, 1210, 470, 0), rB = d.spawn('r_gunboat', 1, 1250, 680, 0);
    for (const x of [rA, rB]) chase(d, x, () => w.get(hl.id));
    // the drifting raider the Hearthlight's own guns crippled
    const mg = d.spawn('r_gunboat', 1, 1500, 1010, 2.4, 'Magpie');
    mg.crew = 0; mg.shield = 0; mg.hull = mg.def.hull * 0.4; mg.immortal = true; mg.stance = 'holdfire'; mg.order = { t: 'idle' };
    d.flags.magpie = mg.id;
    w.explore(1350, 600, 260);
    await d.say('hearthlight', "Mayday, mayday! Colony freighter Hearthlight, three hundred settlers aboard. We're under fire east of Ceres!");
    d.cinema(true, 'DISTRESS CALL');
    await d.camera(1330, 620, 2.0);
    await d.waitReal(1.6);
    await d.say('calder', "Hearthlight, this is UESC Resolute. Hold on. We're coming.");
    await d.camera(R()!.x, R()!.y, 1.4);
    d.cinema(false);
    d.objective('save', 'Save the Hearthlight from the raiders');
    // 3. attack
    d.prompt(`With your fleet selected, ${order()} a raider to attack it.`);
    d.mark({ id: 'rA', kind: 'unit', x: 0, y: 0, r: 0, unit: rA.id, col: 0xe8636a });
    d.mark({ id: 'rB', kind: 'unit', x: 0, y: 0, r: 0, unit: rB.id, col: 0xe8636a });
    await d.until(() => w.units.some(u => u.side === 0 && u.ship && (u.order.t === 'attack' || u.target === rA.id || u.target === rB.id)) || gone(d, [rA.id, rB.id]));
    if (!gone(d, [rA.id, rB.id])) d.prompt('Good. Raiders run when they are badly hurt. Drive both of them off.');
    await d.until(() => gone(d, [rA.id, rB.id]));
    d.unmark('rA'); d.unmark('rB');
    // 4. stasis lance
    const rC = d.spawn('r_gunboat', 1, 2000, 300, Math.PI * 0.8);
    chase(d, rC, () => w.get(hl.id));
    w.explore(2000, 300, 160);
    d.mark({ id: 'rC', kind: 'unit', x: 0, y: 0, r: 0, unit: rC.id, col: 0xe8636a });
    await d.say('calder', 'Another one, coming in fast from the north-east!');
    d.prompt('Freeze it with the <b>Stasis Lance</b>: select the Resolute, press <kbd>L</kbd> (or Stasis on its ship card), then click the raider.');
    await d.until(() => !w.get(rC.id) || w.isFrozen(rC));
    if (w.get(rC.id)) { d.prompt('Frozen for three seconds, and it takes extra damage. Finish it!'); await d.say('calder', 'Got it. All guns!'); }
    await d.until(() => !w.get(rC.id));
    d.unmark('rC'); d.prompt(null);
    const r0 = R(); if (r0) r0.autoSpecial = true;
    d.complete('save');
    // 5. the drifting raider: the Hearthlight spots it far to the south, and the Resolute goes alone (v0.27.1)
    if (w.get(mg.id) && mg.side === 1) {
      w.explore(mg.x, mg.y, 200);
      d.spawn('c_buoy', 2, mg.x + 40, mg.y - 30, 0, 'Hearthlight marker');   // the Hearthlight's track on her: keeps the Magpie in sight through the fog
      d.cinema(true, 'DRIFTING CONTACT');
      await d.camera(mg.x, mg.y + 45, 2.2);   // a little below her, so she sits clear of the comms box
      await d.say('hearthlight', 'Resolute, our sensors have a ship drifting off the south edge of the shoal. One of the raiders. Our point defence must have hit her.');
      await d.say('hearthlight', 'She went dark. Nobody aboard is answering.');
      await d.say('calder', 'A raider ship, intact. I want to know who these people are.');
      await d.say('calder', 'Sabre, Arrow, stay with the Hearthlight. The Resolute will take a look.');
      await d.camera(R()!.x, R()!.y, 1.4);
      d.cinema(false);
      const NX = mg.x, NY = mg.y - 115;
      { const r = R(); if (r) { d.flags.rStance = r.stance; d.flags.rAuto = r.autoSpecial ? 1 : 0; r.stance = 'holdfire'; r.autoSpecial = false; } }   // hold fire on the approach (v0.27.6)
      w.log('Resolute: weapons on hold for the approach.', 'note');
      const blades = w.units.filter(u => !u.dead && u.side === 0 && (u.name === 'UESC Sabre' || u.name === 'UESC Arrow'));
      for (const b of blades) { b.order = { t: 'move', x: hl.x + 60, y: hl.y + 40 }; b.anchorX = hl.x + 60; b.anchorY = hl.y + 40; }
      d.objective('nav', 'Take the Resolute alone to the nav point north of the Magpie');
      d.mark({ id: 'nav', kind: 'beacon', x: NX, y: NY, r: 55, label: 'NAV POINT' });
      d.prompt(`Click the <b>Resolute</b> on its own, then ${order()} the nav point to the south. The Blades stay with the Hearthlight.`);
      let told = false;
      await d.until(() => {
        for (const b of blades) if (!b.dead && Math.hypot(b.x - NX, b.y - NY) < 320) {   // the Blades turn back to guard the freighter
          b.order = { t: 'move', x: hl.x + 60, y: hl.y + 40 };
          if (!told) { told = true; d.prompt('The Blades stay with the Hearthlight. Send the <b>Resolute</b> on its own.'); }
        }
        return !w.get(mg.id) || d.near(R(), NX, NY, 75);
      });
      d.complete('nav'); d.unmark('nav'); d.prompt(null);
      if (w.get(mg.id)) { const r = R(); if (r) { r.order = { t: 'idle' }; r.anchorX = r.x; r.anchorY = r.y; } await d.say('calder', 'All stop. Hold us off her bow, helm. Commander Reyes, with me.'); }
    }
    if (w.get(mg.id) && mg.side === 1) {
      d.objective('board', 'Board the drifting raider Magpie');
      // on foot (v0.26.12): walk Reyes down to the Relay Room and see the boarding party across, then take the chair
      await d.walk('b101');
      if (w.get(mg.id) && mg.side === 1) {
        mg.side = 0; mg.crew = Math.max(mg.crew || 0, 4); mg.order = { t: 'idle' }; mg.anchorX = mg.x; mg.anchorY = mg.y; mg.wasDerelict = false;
        w.log('Boarding party aboard! We have captured the raider gunboat Magpie.', 'good');
      }
      { const r = R(); if (r && d.flags.rStance) { r.stance = d.flags.rStance as typeof r.stance; r.autoSpecial = !!d.flags.rAuto; w.log('Resolute: weapons free.', 'note'); } }
      if (w.get(mg.id)) {
        mg.immortal = false; mg.stance = 'defensive';
        d.complete('board');
        await d.beat('UESC RESOLUTE · BOARDING PARTY REPORT', [
          ['xo', 'Reyes here, sir. The crew got away in a lifepod. But the nav log is intact.'],
          ['xo', 'There\'s a claim registry in here. Belt miners, dozens of them. Every Ceres claim struck off, signed by the UESC Mining Directorate.'],
          ['xo', 'And she flew a Black Fang flag, sir. A band out of Ceres that calls itself the Strays.'],
          ['hale', 'The Black Fang keep all sorts of forgeries, Commander. Log it and move on.'],
          ['calder', '...Aye, Admiral. The Magpie joins the fleet.'],
        ], { x: mg.x, y: mg.y });
      } else d.failObj('board');
    }
    // 6. escort
    hl.side = 0; hl.order = { t: 'idle' }; hl.anchorX = hl.x; hl.anchorY = hl.y;
    w.explore(330, 700, 260);
    await d.say('hearthlight', "Resolute, our helm is yours. Lead us in to the waystation.");
    d.objective('escort', 'Escort the Hearthlight to Ceres Waystation');
    d.mark({ id: 'dock', kind: 'beacon', x: 330, y: 700, r: 90, label: 'CERES WAYSTATION' });
    d.mark({ id: 'hlh', kind: 'unit', x: 0, y: 0, r: 0, unit: hl.id, col: 0x7dff7a });
    d.prompt(`Select the <b>Hearthlight</b> and ${order()} the waystation (far west). Bring your warships along.`);
    await d.until(() => hl.order.t === 'move' || hl.x < 1200);
    d.unmark('hlh');
    await d.wait(6); d.prompt(null);
    // one last raider (F9, v0.24): it comes up from astern, out of the east, so the fleet escorting the Hearthlight
    // can turn and catch it. A warning and a quick look at it first; a softer hull; the mission waits for it.
    await d.until(() => hl.x < 1150 || d.near(hl, 330, 700, 300));
    const fx = Math.max(hl.x, ...warships(d).map(u => u.x));
    // a wave of five (v0.27.5, Dave): a leader and four more in a loose wedge
    const sx = Math.min(2280, fx + 650);
    const wave = [[0, 0], [-40, -50], [-40, 50], [-80, -100], [-80, 100]].map(([ox, oy], i) => {
      const u = d.spawn('r_gunboat', 1, sx - ox, 300 + oy + (i ? 20 : 0), Math.PI * 0.9);
      u.shield = 0; u.hull = u.def.hull * (i ? 0.4 : 0.6);
      chase(d, u, () => w.get(hl.id));
      d.mark({ id: 'rD' + i, kind: 'unit', x: 0, y: 0, r: 0, unit: u.id, col: 0xe8636a });
      return u;
    });
    const rD = wave[0], h0 = rD.hull;
    w.explore(rD.x, rD.y, 220);
    await d.beat('CONTACT ASTERN', [['calder', 'Contact astern! Five raiders, coming up behind us out of the east.'], ['xo', 'They\'ve thrown everything they have left at her, sir.'], ['calder', 'All ships, come about. Stop them before they reach the Hearthlight!']], { x: rD.x, y: rD.y });
    d.objective('last', 'Stop the raider wave before it reaches the Hearthlight');
    d.prompt(`Turn your warships round: ${order()} the raiders coming up from the east.`);
    void d.wait(10).then(() => d.prompt(null)).catch(() => {});
    void (async () => {
      await d.until(() => !w.get(rD.id) || rD.hull < h0 * 0.7);
      if (w.get(rD.id)) { rD.hull = Math.min(rD.hull, rD.def.hull * 0.29); }
      await d.beat('RAIDER GUNBOAT · LAST TRANSMISSION', [['raider', 'You took our claims, you—'], ['calder', 'Claims. The same word as the Magpie\'s log... Signal\'s gone.']], w.get(rD.id) ? { x: rD.x, y: rD.y } : null);
      d.w.log('Signal lost.', 'note');
    })().catch(() => {});
    const waveDone = () => wave.every(u => !w.get(u.id) || (u.order.t === 'move' && u.stance === 'hold'));
    void (async () => { for (let i = 0; i < wave.length; i++) { const u = wave[i]; void d.until(() => !w.get(u.id) || (u.order.t === 'move' && u.stance === 'hold')).then(() => d.unmark('rD' + i)).catch(() => {}); } })();
    // the Hearthlight docks, and the mission ends once the raider is dead or driven off (or she has sat safe in dock a while)
    await d.until(() => d.near(hl, 330, 700, 120));
    d.complete('escort'); d.unmark('dock');
    const docked = w.time;
    await d.until(() => waveDone() || w.time - docked > 60);
    d.complete('last'); wave.forEach((_, i) => d.unmark('rD' + i)); d.prompt(null);
    await d.wait(1.5);
    // 7. arrival
    d.cinema(true, 'CERES WAYSTATION');
    hl.side = 2; hl.order = { t: 'move', x: 330, y: 700 };
    await d.camera(330, 700, 2.2, 2);
    await d.say('hearthlight', 'Docking clamps engaged. Three hundred settlers, safe and sound. Thank you, Resolute. Thank you.');
    d.released.add(hl.id); hl.immortal = true; hl.stance = 'holdfire';   // she stays docked at the Waystation (no warp-out)
    if (w.get(mg.id) && mg.side === 0) {   // Reyes brings the prize in (v0.27.5)
      mg.order = { t: 'move', x: 400, y: 790 }; mg.stance = 'holdfire';
      await d.say('calder', 'Reyes, dock that ship at the Waystation for repairs, then get yourself back to the Resolute.');
      await d.say('xo', 'Aye, sir. Shame. She\'s grown on me. Smells of burnt wiring and bad decisions, but she\'s got character.');
      await d.say('xo', 'Keep my chair warm, Captain. And don\'t touch my coffee.');
    }
    await d.say('hale', '(broadcast, all channels) Those colonists are home because you were there. This is what UESC is for. Light for every world.');
    await d.waitReal(0.8);
    const lost = w.players[0].stats.lost;
    if (lost === 0) d.complete('noloss'); else d.failObj('noloss');
    const half = hl.hull > hl.def.hull * 0.5;
    d.win(half ? (lost === 0 ? 3 : 2) : 1, half ? 'The Hearthlight is home with her hull in one piece.' : 'The Hearthlight limped home, but she made it.');
  },
};

// ================================================================== 1.02 Dead Air
const m102: MissionDef = {
  id: '1.02', chapter: 1, title: 'Dead Air', map: 'c102', place: 'saturn',
  blurb: 'Kessler Deep, a Helite mining post in Saturn\'s rings trialling a Lumen core, has gone silent. Sixty miners. No word for two days.',
  teaches: 'Hospital ships, rescues, ion storms and holding out',
  rules: '1 star: finish. 2 stars: 50 crew saved. 3 stars: all 60 saved and the trial Lumen core scanned.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'solace', colour: UNKNOWN, team: 1, human: false, name: 'Unidentified' },
    { species: 'mars', colour: '#c8b89a', team: 0, human: false, name: 'Kessler Deep' },
  ],
  brief: {
    bg: 'mining', loc: 'KESSLER DEEP · SATURN\'S RINGS · LAST KNOWN IMAGE', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'Kessler Deep has gone silent. A Helite mining post in Saturn\'s rings, one of the first to run on a trial Lumen core from Nyx Point. Sixty crew, no word for two days.' },
      { who: 'calder', text: 'Raiders?' },
      { who: 'hale', text: 'Maybe. There is an ion storm sitting on the post, so expect half your sensor range, and no shields inside the storm itself.' },
      { who: 'hale', text: 'I\'m giving you the Grace, our best hospital ship. Bring those miners home, Commander.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.131; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const r = d.spawn('c_cruiser', 0, 420, 880, 0, 'UESC Resolute');
    d.spawn('c_escort', 0, 400, 820, 0, 'UESC Sabre'); d.spawn('c_escort', 0, 400, 950, 0, 'UESC Arrow');
    const g = d.spawn('c_hospital', 0, 340, 880, 0, 'UESC Grace');
    d.flags.resolute = r.id; d.flags.grace = g.id;
    const post = d.spawn('n_post', 9, 1450, 850, 0, 'Kessler Deep');
    post.shield = 0;
    d.flags.post = post.id;
    const tugs = [[1290, 740], [1620, 720], [1330, 1000], [1640, 990]].map(([x, y], i) => {
      const t = d.spawn('c_tug', 2, x, y, i * 1.4, `Tug ${['Ardent', 'Bowline', 'Cinder', 'Drummer'][i]}`);
      t.crew = 0; return t;
    });
    d.flags.tugs = tugs.map(t => t.id).join(',');
    d.s.requestCamera = { x: 520, y: 880 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number), G = () => w.get(d.flags.grace as number);
    const post = w.get(d.flags.post as number)!;
    const tugs = String(d.flags.tugs).split(',').map(Number).map(i => w.get(i)!);
    const anchor = new Map(tugs.map(t => [t.id, { x: t.x, y: t.y }]));
    d.hero(R()!, 'The Resolute'); d.hero(G()!, 'The Grace');
    // drifting tugs stay near where they died
    d.every(() => { for (const t of tugs) { const a = anchor.get(t.id)!; if (!t.dead) { t.x += (a.x - t.x) * 0.05; t.y += (a.y - t.y) * 0.05; } } });
    hunt(d, 1, () => w.units.filter(u => !u.dead && (u.side === 0 || u.def.key === 'c_evac') && u.ship));
    await d.wait(0.5);
    await d.say('calder', 'Kessler Deep, this is UESC Resolute. Respond.');
    await d.say('calder', '…Nothing. Not even a carrier wave. Take us in.');
    await d.say('xo', 'Ion storms on the approach, sir. They\'ll strip our shields. I\'d go round them.');
    d.objective('reach', 'Reach Kessler Deep');
    d.mark({ id: 'post', kind: 'beacon', x: 1450, y: 850, r: 120, label: 'KESSLER DEEP' });
    d.prompt(`Select your ships and ${order()} near Kessler Deep. Blue ion storms knock shields out: go round them if you can.`);
    await d.until(() => w.units.some(u => u.side === 0 && u.ship && Math.hypot(u.x - 1450, u.y - 850) < 330));
    d.complete('reach'); d.unmark('post'); d.prompt(null);
    d.cinema(true, 'KESSLER DEEP');
    await d.camera(1450, 860, 2);
    await d.say('calder', 'No lights. No power. Four tugs adrift, and the post is dark.');
    await d.say('calder', 'Life signs on the tugs. Faint, but there. Grace, you\'re up.');
    await d.camera(G()!.x, G()!.y, 1.4);
    d.cinema(false);
    // rescue: sixty miners spread unevenly over the four tugs (Dave, playtest 5)
    const AMT = [17, 9, 21, 13];
    const amt = new Map(tugs.map((t, i) => [t.id, AMT[i]]));
    let saved = 0, lost = 0, scanT = 0;
    const done = new Set<number>(), prog = new Map<number, number>(), beamT = new Map<number, number>();
    /** The relay between two ships: a column of light and a quiet sound. */
    const beam = (from: Unit, to: Unit) => { w.fx.transfers.push({ from: from.id, to: to.id, t: w.time, side: 0 }); w.onSfx?.('transfer_soft', to.x, to.y, 0); };
    d.objective('rescue', 'Rescue at least 40 miners from the drifting tugs');
    d.count('rescue', '0/40');
    d.objective('all', 'Rescue all 60 miners', true);
    d.objective('scan', 'Scan the post\'s trial Lumen core with the Resolute', true);
    for (const t of tugs) d.mark({ id: 'tug' + t.id, kind: 'scan', x: 0, y: 0, r: 46, unit: t.id, col: 0x7dff7a, label: `RELAY ${amt.get(t.id)} CREW`, prog: 0 });
    d.mark({ id: 'gr', kind: 'unit', x: 0, y: 0, r: 0, unit: G()!.id, col: 0x7dff7a });
    d.prompt(`Select the <b>Grace</b> and ${order()} beside a drifting tug. Hold her there while her crew relay the miners across.`);
    let firstSaid = false;
    d.every(dt => {
      const g = G();
      for (const t of tugs) {
        if (done.has(t.id)) continue;
        const n = amt.get(t.id)!;
        if (t.dead) { done.add(t.id); lost += n; d.unmark('tug' + t.id); w.log(`${t.name} is gone, and ${n} miners with her.`, 'bad'); continue; }
        if (g && Math.hypot(g.x - t.x, g.y - t.y) < 62) {
          const p = (prog.get(t.id) ?? 0) + dt / (2 + n * 0.18); prog.set(t.id, p);
          const m = d.getMark('tug' + t.id); if (m) m.prog = p;
          const bt = (beamT.get(t.id) ?? 0) - dt; beamT.set(t.id, bt <= 0 ? 1.6 : bt);
          if (bt <= 0) beam(t, g);   // a column of light from the tug to the Grace every couple of seconds
          if (p >= 1) {
            done.add(t.id); saved += n; d.unmark('tug' + t.id); beam(t, g);
            w.fx.floaters.push({ x: t.x, y: t.y - 16, t: w.time, text: `+${n} CREW`, color: '#7dff7a' });
            w.log(`${n} miners relayed aboard the Grace from ${t.name}.`, 'good');
          }
        }
      }
      d.count('rescue', `${Math.min(40, saved)}/40`);
      d.count('all', `${saved}/60`);
      if (saved >= 40 && !d.isDone('rescue')) d.complete('rescue');
      if (saved >= 60) d.complete('all');
      if (lost > 0) d.failObj('all');
      const r = R();
      if (!d.isDone('scan') && r && Math.hypot(r.x - post.x, r.y - post.y) < 90) {
        scanT += dt / 6;
        if (!d.getMark('core')) d.mark({ id: 'core', kind: 'scan', sensor: true, x: post.x, y: post.y, r: 90, col: 0xc99cf2, label: 'SCANNING CORE', prog: 0 });
        const m = d.getMark('core'); if (m) m.prog = scanT;
        if (scanT >= 1) { d.complete('scan'); d.unmark('core'); d.beatLater('KESSLER DEEP · CORE SCAN', [['calder', 'The core\'s… resonating. Like it\'s listening to something.']], { x: post.x, y: post.y }); }
      }
      if (saved > 0 && !firstSaid) {
        firstSaid = true;
        d.beatLater('FIRST SURVIVORS ABOARD', [['foreman', 'It was the crystal. It started singing at night. Then the tugs stopped answering.'], ['calder', 'Singing?'], ['foreman', 'You\'ll think I\'m mad. You\'d have heard it too.']], { x: post.x, y: post.y });
      }
    });
    const left = () => tugs.filter(t => !done.has(t.id)).reduce((a, t) => a + amt.get(t.id)!, 0);
    d.failIf(() => saved + left() < 40, 'Too few miners are left alive to reach forty.');
    await d.until(() => saved > 0 || w.time > 75);
    d.unmark('gr'); d.prompt(null);
    // first contact: drones probe the post
    const wave = (pts: [number, number][]) => { for (const [x, y] of pts) { const u = d.spawn('u_drone', 1, x, y, 0, undefined, true); u.order = { t: 'amove', x: 1450, y: 850 }; } };
    wave([[2280, 470], [2330, 560]]);
    w.explore(2300, 510, 140);
    await d.beat('UNKNOWN CONTACTS', [['calder', 'Contacts, bearing zero-four-zero. No transponders. They\'re not answering hails.']], { x: 2300, y: 520 });
    d.prompt('Unknown ships! Keep your warships between them and the Grace. The Grace mends hulls and crews near her.');
    await d.wait(10); d.prompt(null);
    // the Lifeline comes once every tug has been reached (or lost)
    await d.until(() => done.size === tugs.length);
    await d.say('calder', `All four tugs cleared. ${saved} miners aboard the Grace. Calling in the Lifeline.`);
    // evacuation: the UESC Lifeline jumps in at the eastern edge and flies to her station; the camera rides with her (P5-1)
    const EVX = 2300, EVY = 900, inX = WORLD.w - 70, inY = 560;
    const ev = d.spawn('c_evac', 2, inX, inY, Math.PI * 0.85, 'UESC Lifeline', true);
    ev.order = { t: 'move', x: EVX, y: EVY }; ev.stance = 'holdfire';
    d.hero(ev, 'The UESC Lifeline');
    w.explore(inX, inY, 220); w.explore(EVX, EVY, 220);
    const back = { x: d.s.view.x + d.s.view.w / 2, y: d.s.view.y + d.s.view.h / 2 };
    d.cinema(true, 'UESC LIFELINE · ARRIVING');
    await d.camera(inX - 30, inY + 10, 1.2, 2);
    const hail = d.say('lifeline', 'UESC Lifeline, dropping out of jump. Kessler Deep, we have you on scope. Coming in.');
    const until = d.realTime + 12;
    while (Math.hypot(ev.x - EVX, ev.y - EVY) > 30 && d.realTime < until && !d.skipped) {
      d.s.glide = { x: ev.x, y: ev.y, dur: 0.35 };   // a fresh short glide every tenth of a second: a smooth chase
      await d.waitReal(0.1);
      w.explore(ev.x, ev.y, 200);
    }
    await hail;
    await d.camera(EVX, EVY, 0.6, 2);
    ev.x = EVX; ev.y = EVY; ev.order = { t: 'idle' }; ev.anchorX = EVX; ev.anchorY = EVY;
    await d.say('lifeline', 'UESC Lifeline on station. We\'ll warm the drives while you clear the area, then take the survivors aboard.');
    await d.say('calder', 'That\'s our ride home. She sits out here on the eastern edge. Nothing touches her.');
    await d.camera(back.x, back.y, 1.8);
    d.cinema(false);
    d.mark({ id: 'ev', kind: 'ring', x: 0, y: 0, r: 40, unit: ev.id, col: 0x9db6ff, label: 'UESC LIFELINE' });
    d.objective('evac', 'Protect the UESC Lifeline');
    d.prompt('The <b>UESC Lifeline</b> waits on the far right of the map, in the blue ring. Keep your warships near her. The drones will come for her.');
    d.waitReal(10).then(() => d.prompt(null), () => { /* mission over */ });
    const strike = (pts: [number, number][]) => pts.map(([x, y]) => { const u = d.spawn('u_drone', 1, x, y, 0, undefined, true); u.order = { t: 'amove', x: ev.x, y: ev.y }; u.stance = 'aggressive'; return u; });
    // wave 1 goes for the Lifeline
    await d.wait(15);
    const w1 = strike([[2150, 260], [2240, 230], [2330, 270]]);
    w.explore(2240, 260, 150);
    await d.say('calder', 'Contacts, north! They\'re heading straight for the Lifeline. All ships, cover her!');
    const evHull = ev.hull, evShield = ev.shield, t1 = w.time;
    await d.until(() => ev.hull < evHull || ev.shield < evShield - 1 || w1.every(u => u.dead) || w.time > t1 + 40);
    // then: bring the Grace in and relay the survivors across, under fire (P5-2, P5-4)
    await d.say('lifeline', 'We\'re taking fire! Resolute, we can\'t wait. Bring the Grace alongside and start the transfer now.');
    await d.say('calder', 'Grace, you heard her. Get alongside the Lifeline. Everyone else, keep those drones off them.');
    const total = saved;
    let moved = 0, tp = 0, tBeam = 0, started = -1;
    d.objective('transfer', `Bring the Grace to the UESC Lifeline and transfer the survivors`);
    d.count('transfer', `0/${total}`);
    d.mark({ id: 'tr', kind: 'scan', x: 0, y: 0, r: 70, unit: ev.id, col: 0x7dff7a, label: 'TRANSFER', prog: 0 });
    d.mark({ id: 'gr', kind: 'unit', x: 0, y: 0, r: 0, unit: G()!.id, col: 0x7dff7a });
    d.prompt(`Select the <b>Grace</b> and ${order()} beside the Lifeline. Hold her there until every survivor is across.`);
    const TRANSFER = 50;   // seconds of battle time alongside
    d.every(dt => {
      const g = G(); if (!g || ev.dead || tp >= 1) return;
      if (Math.hypot(g.x - ev.x, g.y - ev.y) > 90) return;
      if (started < 0) { started = w.time; d.unmark('gr'); d.prompt(null); }
      tp = Math.min(1, tp + dt / TRANSFER);
      moved = Math.floor(total * tp);
      const m = d.getMark('tr'); if (m) { m.prog = tp; m.label = `TRANSFER ${moved}/${total}`; }
      d.count('transfer', `${moved}/${total}`);
      tBeam -= dt; if (tBeam <= 0) { tBeam = 1.8; beam(g, ev); }
    });
    // wave 2 hits while the transfer runs; wave 3 once it is well under way
    const t2 = w.time;
    await d.until(() => (started >= 0 && w.time > started + 8) || w.time > t2 + 45);
    strike([[1500, 1450], [1600, 1460], [2350, 1480], [2420, 1420]]);
    w.explore(2380, 1450, 150);
    await d.say('lifeline', 'Second wave, from the south! Keep them off us, the transfer is still running!');
    await d.until(() => tp >= 0.6);
    strike([[2480, 300], [2500, 420], [2490, 1360], [2470, 1460], [1900, 250]]);
    w.explore(2490, 360, 160); w.explore(2480, 1400, 160);
    await d.beat('THIRD WAVE · UESC LIFELINE', [['lifeline', 'They\'re coming at us from both sides! Just a few more to bring across!'], ['calder', 'Everything we\'ve got, round the Lifeline and the Grace. Now!']], { x: EVX, y: EVY }, 1.2);
    await d.until(() => tp >= 1);
    d.complete('transfer'); d.unmark('tr'); d.unmark('gr');
    w.log(`All ${total} survivors are aboard the UESC Lifeline.`, 'good');
    await d.say('lifeline', `Transfer complete. All ${total} are aboard. Drives are hot. Jumping now.`);
    d.complete('evac'); d.unmark('ev');
    vanish(d, ev);
    await d.wait(1.5);
    // the drones break off and scatter, flying off the edges of the map
    scatter(d, w.units.filter(u => u.side === 1 && !u.dead));
    await d.beat('UESC COMMAND CHANNEL', [['calder', 'Admiral, the attacking ships had no crew. Nothing human was flying them.'], ['hale', 'Storm interference and shock, Commander. Log it and move on.'], ['calder', '…Aye, Admiral.']], R() ? { x: R()!.x, y: R()!.y } : null);
    await d.waitReal(0.6);
    d.win(saved >= 60 && d.isDone('scan') ? 3 : saved >= 50 ? 2 : 1, `${saved} of the 60 miners are safe aboard the UESC Lifeline.`);
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · LIVE', left: 'calder', right: 'cyrene', lines: [
      { who: 'cyrene', text: 'Good evening, Solar System. Cyrene Joo Joo Jamoon for SNN. Tonight, a rescue in the rings of Saturn.' },
      { who: 'cyrene', text: 'When Kessler Deep went silent in an ion storm, the UESC Resolute went in. Miners we feared lost are now aboard the UESC Lifeline, on their way home.' },
      { who: 'cyrene', text: 'UESC says storm damage caused the blackout. But miners on the UESC Lifeline tell SNN they saw ships in the storm. Ships with no lights at all.' },
      { who: 'cyrene', text: 'UESC Command calls those reports "shock". We will keep asking. This is SNN.' },
    ] },
  ],
};

// ================================================================== 1.03 Survey Sweep
const m103: MissionDef = {
  id: '1.03', chapter: 1, title: 'Survey Sweep', map: 'c103', place: 'jupiter', music: 'ambient',
  blurb: 'The signal from Kessler Deep never stopped. Send the scout ship UESC Lantern through the Jovian moons, drop sensor buoys at three probe points, and find where it is coming from.',
  teaches: 'Scanning, sensor buoys as probes, and staying out of sight',
  rules: '1 star: finish. 2 stars: the UESC Lantern is never spotted. 3 stars: that, and the derelict\'s log recovered.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'solace', colour: UNKNOWN, team: 1, human: false, name: 'Unidentified' },
    { species: 'uesc', colour: ALLY, team: 0, human: false, name: 'UESC' },
  ],
  brief: {
    bg: 'bridge', view: 'jupiter', loc: 'UESC RESOLUTE · BRIDGE · JOVIAN SURVEY ZONE', left: 'calder', right: 'hale', lines: [
      { who: 'calder', text: 'Admiral, the signal from Kessler Deep didn\'t stop when the drones did. It\'s still transmitting. From somewhere past Jupiter.' },
      { who: 'hale', text: '…Then find it. Quietly.' },
      { who: 'hale', text: 'Keep the Resolute at the edge of the survey zone. Take our scout ship, the UESC Lantern, in yourself. Whatever is out there doesn\'t need to see a cruiser.' },
      { who: 'calder', text: 'I\'ll relay across and take her in myself. Scan the four great moons, and drop a sensor buoy at each of the three probe points so we can triangulate. Then bring her home. Understood.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.150; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const r = d.spawn('c_cruiser', 2, 270, 800, 0, 'UESC Resolute');
    r.stance = 'hold';
    const l = d.spawn('c_science', 0, 380, 800, 0, 'UESC Lantern');
    l.buoys = 5; l.power = 'speed';
    d.flags.resolute = r.id; d.flags.lantern = l.id;
    const der = d.spawn('c_tug', 2, 2700, 1190, 2.2, 'UE-Space Wayfarer');
    der.crew = 0;
    d.flags.derelict = der.id;
    // drone patrols: a box round each moon and one sweeping the middle
    const boxes: [number, number, number, number][] = [[640, 250, 1160, 700], [1180, 960, 1640, 1360], [1820, 200, 2300, 650], [2250, 800, 2560, 1100], [1300, 500, 1950, 900]];
    d.flags.drones = boxes.map(([x0, y0, x1, y1], i) => {
      const u = d.spawn('u_watcher', 1, x0, y0, 0);
      const pts = i % 2 ? [{ x: x0, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y1 }, { x: x1, y: y0 }] : [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
      u.order = { t: 'patrol', pts, i: 0, shape: 'square' }; u.stance = 'hold';
      return u.id;
    }).join(',');
    d.s.requestCamera = { x: 520, y: 800 };
  },
  async script(d) {
    const w = d.w, L = () => w.get(d.flags.lantern as number), res = w.get(d.flags.resolute as number)!;
    const drones = String(d.flags.drones).split(',').map(Number).map(i => w.get(i)!);
    const patrols = new Map(drones.map(u => [u.id, u.order]));
    const der = w.get(d.flags.derelict as number)!;
    const derAt = { x: der.x, y: der.y };
    d.every(() => { der.x = derAt.x; der.y = derAt.y; });
    d.hero(L()!, 'The UESC Lantern');
    const DET = 110;
    for (const u of drones) d.mark({ id: 'det' + u.id, kind: 'detect', x: 0, y: 0, r: DET, unit: u.id });
    let spotted = 0; const chase = new Map<number, number>();
    d.every(() => {
      const l = L(); if (!l) return;
      for (const u of drones) {
        if (u.dead) continue;
        const until = chase.get(u.id);
        if (until !== undefined) {
          if (w.time > until || Math.hypot(l.x - u.x, l.y - u.y) > 420) { chase.delete(u.id); u.order = patrols.get(u.id)!; u.stance = 'hold'; }
          continue;
        }
        if (Math.hypot(l.x - u.x, l.y - u.y) < DET) {
          chase.set(u.id, w.time + 15); u.order = { t: 'attack', id: l.id }; u.stance = 'aggressive';
          if (!spotted) d.radio('calder', 'They\'ve seen the Lantern! Break off, get out of their ring!');
          spotted++;
          w.fx.floaters.push({ x: u.x, y: u.y - 16, t: w.time, text: 'SPOTTED', color: '#ff6a6a' });
        }
      }
    });
    await d.wait(0.5);
    // Calder relays across from the Resolute to the Lantern: from here on, the player is flying her
    {
      const l = L()!;
      d.cinema(true, 'UESC RESOLUTE · RELAY ROOM');
      await d.camera((res.x + l.x) / 2, l.y, 1.2, 3);
      await d.say('calder', 'Commander Reyes, you have the Resolute. Hold her here at the edge of the zone. I\'m taking the Lantern in myself.');
      await d.say('xo', 'Aye, sir. I have the Resolute. Try to bring the Lantern back in one piece.');
      await d.say('calder', 'Relay Room. One to cross. Send me over.');
      w.fx.transfers.push({ from: res.id, to: l.id, t: w.time, side: 0 });
      audio.play('transfer');
      await d.waitReal(1.6);
      w.fx.floaters.push({ x: l.x, y: l.y - l.def.radius - 10, t: w.time, text: 'CALDER ABOARD', color: '#9dffb0' });
      await d.waitReal(0.8);
      await d.say('calder', 'Calder aboard the UESC Lantern. I have the helm. Nice and quiet, everyone.');
      d.cinema(false);
      d.s.select([l.id]);
    }
    await d.say('lantern', 'Lantern here. Five sensor buoys aboard. Drop one on each probe point and we can triangulate the signal.');
    // scans and probes
    const moons = w.planets.map((p, i) => ({ i, p, prog: 0 }));
    const probes = [{ x: 1250, y: 750 }, { x: 1850, y: 800 }, { x: 2350, y: 650 }].map((p, i) => ({ ...p, i, done: false }));
    d.objective('scan', 'Scan the four great moons'); d.count('scan', '0/4');
    d.objective('probe', 'Drop a sensor buoy on each of the 3 probe points'); d.count('probe', '0/3');
    d.objective('quiet', 'Never let the UESC Lantern be spotted', true);
    for (const m of moons) d.mark({ id: 'moon' + m.i, kind: 'scan', sensor: true, x: m.p.x, y: m.p.y, r: m.p.r + 70, col: 0x8ce0ff, label: `SCAN ${m.p.name.toUpperCase()}`, prog: 0 });
    for (const p of probes) d.mark({ id: 'probe' + p.i, kind: 'beacon', x: p.x, y: p.y, r: 28, col: 0x9db6ff, label: 'PROBE POINT · DROP BUOY' });
    d.timer = { end: w.time + 480, label: 'Signal window' };
    // first, show the player the three probe points, so the buoy job is clear from the start
    d.cinema(true, 'PROBE POINTS');
    for (const p of probes) { await d.camera(p.x, p.y, 1.3, 2); await d.waitReal(0.5); }
    await d.say('calder', 'Three probe points, marked in blue. Fly the Lantern onto each one and drop a sensor buoy. Scan the moons on the way.');
    await d.camera(L()!.x + 200, L()!.y, 1.6);
    d.cinema(false);
    d.prompt(`Your two jobs: fly the <b>UESC Lantern</b> into each moon's <b>scan ring</b> and stay there, and drop a <b>sensor buoy</b> on each blue <b>probe point</b> (${'press <kbd>B</kbd>'}). Keep clear of the red detection rings.`, '[data-k="buoyBtn"]');
    let foundDer = false, derT = 0, saidProbe = false;
    d.every(dt => {
      const l = L(); if (!l) return;
      for (const m of moons) {
        if (m.prog >= 1) continue;
        if (Math.hypot(l.x - m.p.x, l.y - m.p.y) < m.p.r + 70) {
          m.prog += dt / 6;
          const mk = d.getMark('moon' + m.i); if (mk) mk.prog = m.prog;
          if (m.prog >= 1) { d.unmark('moon' + m.i); w.log(`${m.p.name} scanned.`, 'good'); }
        }
      }
      d.count('scan', `${moons.filter(m => m.prog >= 1).length}/4`);
      for (const p of probes) {
        if (p.done) continue;
        if (w.units.some(u => u.side === 0 && u.def.role === 'buoy' && Math.hypot(u.x - p.x, u.y - p.y) < 48)) { p.done = true; d.unmark('probe' + p.i); w.log('Probe in place.', 'good'); saidProbe = false; d.prompt(null); }
      }
      d.count('probe', `${probes.filter(p => p.done).length}/3`);
      if (!saidProbe && Math.min(...probes.filter(p => !p.done).map(p => Math.hypot(l.x - p.x, l.y - p.y)), 999) < 90) {
        saidProbe = true;
        d.prompt('Probe point! Stop on it, then press <kbd>B</kbd> (or <b>Buoy</b> on the ship card) to drop a sensor buoy.', '[data-k="buoyBtn"]');
      }
      if (!foundDer && Math.hypot(l.x - der.x, l.y - der.y) < l.def.sensor) {   // the derelict counts as friendly, so test the Lantern's own sensor range
        foundDer = true;
        d.objective('der', 'Scan the old derelict hidden in the rocks', true);
        d.mark({ id: 'der', kind: 'scan', sensor: true, x: der.x, y: der.y, r: 60, col: 0xf5c77e, label: 'DERELICT', prog: 0 });
        d.beatLater('UNKNOWN RETURN', [['lantern', 'Faint return in the rocks. Old hull. UE-Space registry. Thirty years cold.']], { x: der.x, y: der.y });
      }
      if (foundDer && !d.isDone('der') && Math.hypot(l.x - der.x, l.y - der.y) < 60) {
        derT += dt / 4; const mk = d.getMark('der'); if (mk) mk.prog = derT;
        if (derT >= 1) {
          d.complete('der'); d.unmark('der');
          d.beatLater('UE-SPACE WAYFARER · NAV LOG', [['lantern', 'Nav log recovered. Last destination: UE-Space deepwatch station, NYX POINT.'], ['calder', 'Nyx Point. Where we found the Lumen. Thirty years before we found it.']], { x: der.x, y: der.y });
        }
      }
    });
    d.failIf(() => !!d.timer && w.time > d.timer.end, 'The signal window closed before the sweep was done.');
    await d.until(() => moons.every(m => m.prog >= 1) && probes.every(p => p.done));
    d.timer = null; d.complete('scan'); d.complete('probe'); d.prompt(null);
    await d.beat('SIGNAL TRIANGULATED', [['lantern', 'Triangulation complete. Source: beyond the orbit of Neptune. Catalogue match: NYX POINT.'], ['calder', 'Whatever was talking at Kessler Deep, it\'s talking from out there.'], ['hale', 'Nyx Point. Good work, Commander. That area is now restricted. I\'ll take it from here.']], L() ? { x: L()!.x, y: L()!.y } : null);
    d.objective('home', 'Bring the UESC Lantern home to the Resolute');
    d.mark({ id: 'home', kind: 'beacon', x: res.x, y: res.y, r: 80, col: 0x7dff7a, label: 'RESOLUTE' });
    await d.until(() => d.near(L(), res.x, res.y, 95));
    d.complete('home'); d.unmark('home');
    if (!spotted) d.complete('quiet'); else d.failObj('quiet');
    await d.beat('UESC RESOLUTE', [['calder', 'Lantern\'s docked, and I\'m back aboard the Resolute. Restricted, he says. Restricted from who?']], { x: res.x, y: res.y });
    await d.waitReal(0.6);
    d.win(1 + (spotted ? 0 : 1) + (!spotted && d.isDone('der') ? 1 : 0), spotted ? 'The signal is traced to Nyx Point, though the UESC Lantern was seen.' : 'The signal is traced to Nyx Point, and nobody saw you coming.');
  },
};

// ================================================================== 1.04 Lights of Home
const LANE = [{ x: 3150, y: 600 }, { x: 2680, y: 600 }, { x: 2400, y: 600 }, { x: 1980, y: 600 }, { x: 1700, y: 600 }, { x: 1000, y: 600 }, { x: 470, y: 620 }];
const m104: MissionDef = {
  id: '1.04', chapter: 1, title: 'Lights of Home', map: 'c104', place: 'earth', music: 'drums',
  blurb: 'The first Lumen convoy from Nyx Point comes home to Earth tonight. Half the system is watching. Get it there.',
  teaches: 'Escorting a convoy, building ships and your first research',
  rules: '1 star: 3 freighters home. 2 stars: all 4. 3 stars: all 4 with no warship lost.',
  pre: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · LIVE', left: 'calder', right: 'cyrene', lines: [
      { who: 'cyrene', text: 'Good evening, Solar System. Cyrene Joo Joo Jamoon for SNN, live from Olympus Station, where half the system is waiting up tonight.' },
      { who: 'cyrene', text: 'The first Lumen convoy from Nyx Point is on its final run home. Four freighters, and enough crystal, they tell me, to light a city for a year.' },
      { who: 'cyrene', text: 'Guarding them, the UESC Resolute. Commander Calder joins us from the bridge. Commander, for anyone who has been living under a rock on Ceres: what exactly is Lumen?' },
      { who: 'calder', text: 'A crystal, Cyrene. We found it at Nyx Point, out past Neptune, four years ago. One shard holds more energy than a tanker full of fuel.' },
      { who: 'calder', text: 'Every crystal in those holds was mined at Nyx Point and carried home the long way. Tonight\'s the first full convoy. That\'s why we\'re out here.' },
      { who: 'cyrene', text: 'And the raiders? The Belt says Black Fang gunboats have been circling all week.' },
      { who: 'calder', text: 'Then the Black Fang know where to find us. Those freighters are getting home.' },
      { who: 'cyrene', text: 'Brave words on a big night. Stay with SNN: we\'ll be live on the lane until the last freighter docks.' },
    ] },
  ],
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'mars', colour: FANG, team: 1, human: false, name: 'Black Fang · Ceres Strays' },
    { species: 'uesc', colour: '#c8f0ff', team: 0, human: false, name: 'Lumen convoy' },
  ],
  brief: {
    bg: 'orbit', loc: 'EARTH ORBIT · OLYMPUS STATION', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'The first Lumen convoy from Nyx Point drops out of jump at the far end of the lane tonight. Half the system will be watching it come in.' },
      { who: 'calder', text: 'And the raiders will know that too.' },
      { who: 'hale', text: 'Which is why Olympus Station is yours tonight, Commander. Build what you need. Those four freighters reach Earth, whatever it takes.' },
      { who: 'calder', text: 'They\'ll get home, Admiral.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.177; w.epochRate = 0.00002;
    const p = w.players[0];
    p.alloy = 1000; p.lumen = 260; p.crew = 320;
    p.research.add('sensors');
    w.buildLimit = ['c_escort', 'c_freighter', 'c_science', 'c_colony'];
    w.researchLimit = ['colony'];
    const st = d.spawn('c_starbase', 0, 400, 620, 0, 'Olympus Station');
    d.flags.station = st.id;
    for (const [dx, dy, k] of [[60, -50, 'alloy'], [60, 50, 'lumen']] as const) { const f = d.spawn('c_freighter', 0, 400 + dx, 620 + dy, 0); f.order = { t: 'mine' }; f.mineKind = k; }
    const r = d.spawn('c_cruiser', 0, 2950, 600, Math.PI, 'UESC Resolute');
    d.spawn('c_cruiser', 0, 2950, 690, Math.PI, 'UESC Valiant');
    d.spawn('c_escort', 0, 2900, 520, Math.PI, 'UESC Sabre'); d.spawn('c_escort', 0, 2900, 760, Math.PI, 'UESC Arrow');
    d.flags.resolute = r.id;
    w.explore(400, 620, 320);
    w.explore(3000, 600, 300);
    d.s.requestCamera = { x: 2950, y: 600 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number);
    d.hero(R()!, 'The Resolute');
    const wsAtStart = new Set(warships(d).map(u => u.id));
    const newBlades = new Set<number>();
    let warLost = 0;
    const known = new Set<number>(wsAtStart);
    d.every(() => {
      for (const id of known) if (!w.get(id)) { known.delete(id); warLost++; }
      for (const u of warships(d)) known.add(u.id);
    });
    raiderBrains(d, 1, [{ x: 2600, y: 420 }, { x: 2600, y: 800 }, { x: 1700, y: 270 }, { x: 1700, y: 950 }]);
    const names = ['Dawnward', 'Bright Harbour', 'Lodestar', 'Meridian'];
    d.mark({ id: 'lane', kind: 'lane', x: 0, y: 0, r: 0, pts: LANE, col: 0x8ce0ff });
    await d.wait(0.6);
    const convoy = names.map((n, i) => d.spawn('c_convoy', 2, 3150 + (i % 2) * 30, 540 + i * 40, Math.PI, n, true));
    w.explore(3150, 600, 200);
    hunt(d, 1, () => [...convoy.filter(c => !c.dead && c.side === 2), ...warships(d)]);
    let arrived = 0, lostC = 0, wp = 1, halt = false, issued = -1;
    const gone2 = new Set<number>();
    d.every(() => {
      for (const c of convoy) if (c.dead && !gone2.has(c.id)) { gone2.add(c.id); if (c.side === 2) { lostC++; w.log(`The freighter ${c.name} is lost, and her Lumen with her.`, 'bad'); } }
      const live = convoy.filter(c => !c.dead && c.side === 2);
      // dock at Olympus
      for (const c of live) if (Math.hypot(c.x - 470, c.y - 620) < 120) {
        // she berths alongside Olympus Station and stays there (no warp-out)
        const k = arrived, a = -0.9 + k * 0.6, bx = 400 + Math.cos(a) * 95, by = 620 + Math.sin(a) * 95;
        c.side = 0; c.immortal = true; c.stance = 'holdfire'; d.released.add(c.id); arrived++;
        c.order = { t: 'move', x: bx, y: by }; c.anchorX = bx; c.anchorY = by;
        w.log(`${c.name} has docked at Olympus Station.`, 'good');
      }
      d.count('convoy', `${Math.min(3, arrived)}/3`); d.count('all4', `${arrived}/4`);
      if (halt || !live.length) return;
      const tgt = LANE[Math.min(wp, LANE.length - 1)];
      if (live.every(c => Math.hypot(c.x - tgt.x, c.y - tgt.y) < 70) && wp < LANE.length - 1) wp++;
      const t2 = LANE[Math.min(wp, LANE.length - 1)];
      if (issued !== wp) { issued = wp; d.order(live.map(x => x.id), { t: 'move', x: t2.x, y: t2.y }); }
    });
    d.failIf(() => lostC >= 2, 'Two Lumen freighters are lost. The convoy has failed.');
    d.objective('convoy', 'Bring at least 3 of the 4 Lumen freighters home to Olympus Station');
    d.objective('all4', 'All four freighters arrive', true);
    d.objective('build', 'Build two Blade interceptors at Olympus Station', true);
    d.objective('nolos', 'Lose no warships', true);
    await d.say('convoy', 'Resolute, this is Dawnward. Four Lumen haulers, fully loaded. We\'re in your hands.');
    await d.say('calder', 'Welcome home, Dawnward. Follow the lane. We\'ll be right beside you.');
    d.prompt('The convoy follows the lane on its own. Keep your warships with it: select them all and press <kbd>Shift</kbd>+<kbd>1</kbd> to make a group.');
    // ambush 1 at the asteroid choke: convoy holds short of it until the way is clear
    await d.until(() => wp >= 2 || w.units.some(u => u.side === 0 && u.def.role === 'warship' && u.x < 2620));
    const amb1 = [[2400, 440], [2430, 770], [2360, 800]].map(([x, y]) => d.spawn('r_gunboat', 1, x, y, Math.PI));
    w.explore(2400, 600, 260);
    halt = true;
    for (const c of convoy) if (!c.dead) { c.order = { t: 'idle' }; c.anchorX = c.x; c.anchorY = c.y; }
    d.prompt(null);
    await d.say('convoy', 'Contacts in the rocks at the choke! Convoy holding position!');
    await d.say('calder', 'Raiders. All ships, clear that choke.');
    d.radio('xo', 'Advice, Commander: keep the warships together. Raiders always go for the slowest hauler.');
    d.mark({ id: 'choke', kind: 'ring', x: 2400, y: 600, r: 220, col: 0xe8636a, label: 'AMBUSH' });
    await d.until(() => gone(d, amb1.map(u => u.id)));
    d.unmark('choke');
    halt = false; issued = -1;
    await d.say('convoy', 'Choke is clear. Convoy moving again.');
    // build tutorial
    const st = w.get(d.flags.station as number);
    d.prompt(`Olympus Station can build ships. Click <b>Build</b> (or press <kbd>N</kbd>) and ${pick().toLowerCase()} <b>Interceptor</b> twice. New ships gather by the station: send them up the lane.`, '.tile[data-key="c_escort"]');
    let buildDone = false;
    d.every(() => {
      for (const u of w.units) if (u.side === 0 && u.def.key === 'c_escort' && !wsAtStart.has(u.id)) newBlades.add(u.id);
      const n = newBlades.size;
      d.count('build', `${Math.min(2, n)}/2`);
      if (!buildDone && n >= 2) { buildDone = true; d.complete('build'); }
    });
    void (async () => {
      await d.until(() => w.players[0].queue.some(q => q.key === 'c_escort') || buildDone);
      d.prompt(`Research is open too: <b>Colonial charter</b> lets you settle Luna for extra income. You can also build a Veilcutter scout and drop sensor buoys (<kbd>B</kbd>) along the lane to watch it.`, '[data-tab="research"]');
      await d.wait(14); d.prompt(null);
    })().catch(() => {});
    void st;
    // more raiders now the convoy is through the choke: waves from the rocks, from behind, and near the end of the lane
    const wave = (pts: [number, number][], ang = Math.PI) => pts.map(([x, y]) => { const u = d.spawn('r_gunboat', 1, x, y, ang, undefined, true); u.order = { t: 'amove', x: 1980, y: 600 }; return u; });
    let waves = 0;
    void (async () => {
      await d.until(() => wp >= 3);
      wave([[1980, 250], [2040, 230], [1920, 270]], Math.PI / 2); waves++;
      w.explore(1980, 260, 160);
      await d.beat('RAIDERS · NORTH ROCKS', [['convoy', 'More of them, coming out of the rocks to the north!'], ['calder', 'They were waiting for us to clear the choke. Olympus, we need more ships on this lane.']], { x: 1980, y: 330 }, 0.7);
      d.prompt(`More raiders are coming. Select <b>Olympus Station</b> and build <b>Interceptors</b>: the more ships on the lane, the safer the convoy. ${'Right-click'} the lane to send new ships up it.`, '.tile[data-key="c_escort"]');
      void d.wait(14).then(() => d.prompt(null)).catch(() => {});
      await d.wait(32);
      wave([[2950, 420], [3000, 780], [2980, 600]]); waves++;
      w.explore(2950, 600, 200);
      d.radio('calder', 'Contacts behind us, at the far end of the lane! They\'re chasing the convoy down!');
    })().catch(() => {});
    void (async () => {
      await d.until(() => wp >= 5);
      wave([[1050, 1080], [1120, 1060], [980, 190], [1060, 170]], Math.PI / 2); waves++;
      w.explore(1050, 1060, 160); w.explore(1020, 190, 160);
      d.radio('convoy', 'Raiders north and south of the lane! They\'re trying to box us in!');
      await d.until(() => wp >= 6);
      wave([[700, 170], [780, 160], [860, 190], [620, 1090]], Math.PI / 2); waves++;
      w.explore(740, 180, 180);
      await d.beat('THE LAST MILE', [['olympus', 'Olympus Control. Raiders inbound on the approach. Earth defence grid is offline for the convoy window.'], ['calder', 'Then we\'re the defence grid. Everyone, form up on the freighters.']], { x: 720, y: 360 }, 0.7);
    })().catch(() => {});
    void waves;
    // ambush 2 at the halfway beacon, with a captured Lancer cruiser
    await d.until(() => wp >= 4);
    halt = true;
    for (const c of convoy) if (!c.dead) { c.order = { t: 'idle' }; c.anchorX = c.x; c.anchorY = c.y; }
    const amb2 = [[1650, 290], [1720, 280], [1690, 960], [1760, 940]].map(([x, y]) => d.spawn('r_gunboat', 1, x, y, Math.PI / 2));
    const cv = d.spawn('c_cruiser', 1, 1560, 300, Math.PI / 2, 'Captured Lancer');
    chase(d, cv, () => convoy.find(c => !c.dead && c.side === 2));
    w.explore(1700, 600, 360);
    d.mark({ id: 'half', kind: 'ring', x: 1700, y: 600, r: 300, col: 0xe8636a, label: 'AMBUSH' });
    await d.beat('AMBUSH AT THE HALFWAY BEACON', [['convoy', 'Contacts north and south of the halfway beacon! That\'s a Lancer-class cruiser with them!'], ['calder', 'One of ours? …They must have taken it off a scrapyard. Same guns, same Stasis Lance. Watch yourselves.']], { x: 1680, y: 620 }, 0.65);
    await d.until(() => gone(d, [...amb2.map(u => u.id), cv.id]));
    d.unmark('half'); halt = false; issued = -1;
    await d.say('convoy', 'Lane\'s clear. Earth is in sight. Oh, look at her.');
    await d.until(() => convoy.every(c => c.dead || c.side !== 2));   // every freighter docked (side 0) or lost
    d.unmark('lane');
    if (arrived >= 4) d.complete('all4'); else d.failObj('all4');
    d.complete('convoy');
    if (!warLost) d.complete('nolos'); else d.failObj('nolos');
    // closing shots
    d.cinema(true, 'EARTH ORBIT · 2240.177');
    await d.camera(300, 420, 3, 1.5);
    await d.say('olympus', 'Olympus Control to all stations: the convoy is docked. The city lights are up all over the night side.');
    await d.waitReal(1);
    d.win(arrived >= 4 ? (warLost ? 2 : 3) : 1, `${arrived} of 4 Lumen freighters are home. The night side of Earth is lit for them.`);
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · LIVE', left: 'calder', right: 'cyrene', lines: [
      { who: 'cyrene', text: 'They made it! Cyrene Joo Joo Jamoon, SNN, and you are looking live at the first Lumen convoy, safely docked at Olympus Station.' },
      { who: 'cyrene', text: 'Raiders hit the lane twice tonight. Twice the Resolute turned them back. And look at the night side of Earth, lit up from pole to pole.' },
      { who: 'cyrene', text: 'Stay with us: Fleet Admiral Hale is about to speak to every world. This is SNN.' },
    ] },
    { bg: 'orbit', loc: 'EARTH ORBIT · ALL CHANNELS · SNN LIVE', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'Citizens of every world. Tonight the first Lumen convoy came home, guarded by the crew of the UESC Resolute.' },
      { who: 'hale', text: 'Today the dark between the worlds got a little smaller. Lumen: light for every world.' },
      { who: 'calder', text: '(quietly) Half the system cheering. I could get used to this.' },
    ] },
    { bg: 'hold', loc: 'FREIGHTER DAWNWARD · CARGO HOLD · 0300 HOURS', left: 'calder', music: 'nyx', lines: [
      { who: 'engineer', text: 'Commander, the cargo\'s drawing power spikes. There\'s nothing in the hold that could make them.' },
      { who: 'calder', text: 'Log it. We\'ll look in the morning.' },
      { who: '', text: 'In the dark of the hold, a single crystal pulses once. Then again. As if something inside it were waking.' },
    ] },
  ],
};

export const MISSIONS: MissionDef[] = [...ACADEMY_MISSIONS, m101, m102, m103, m104, ...CHAPTER2, ...CHAPTER3, ...CHAPTER4, ...CHAPTER5];
export const missionById = (id: string) => MISSIONS.find(m => m.id === id);

export interface ChapterDef { n: number; title: string; side: string; blurb: string }
export const CHAPTERS: ChapterDef[] = [
  { n: 0, title: 'Fleet Academy', side: 'UESC', blurb: 'Cadet Ash Calder\'s last weeks at the Fleet Academy, high over Earth. Learn to command before the story begins.' },
  { n: 1, title: 'Shining Fleet', side: 'UESC', blurb: 'Your first command. The fleet is the shield of humanity.' },
  { n: 2, title: 'First Contact', side: 'UESC', blurb: 'Nyx Point, and the Kharr.' },
  { n: 3, title: 'Grave-Robbers', side: 'Kharr', blurb: 'The other side of the story.' },
  { n: 4, title: 'Free Mars', side: 'Mars', blurb: 'Mars chooses its own road.' },
  { n: 5, title: 'Echoes Remain', side: 'Black Fang', blurb: 'What the Lumen remembers.' },
  { n: 6, title: 'We Remember', side: 'Solace', blurb: 'An old mind wakes.' },
  { n: 7, title: 'Turncoat', side: 'Alliance', blurb: 'Calder makes his choice.' },
  { n: 8, title: 'The Heart of Nyx', side: 'Alliance', blurb: 'The end of the Lumen Wars.' },
];
