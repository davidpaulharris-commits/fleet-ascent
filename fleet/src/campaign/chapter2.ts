// Chapter 2: First Contact. Five UESC missions: Calder meets the Kharr at Nyx Point, reopens an old UE-Space station,
// the prototype Wildfire misjumps to the Solancy and comes back changed, fires on the Kharr by itself, and the Kharr
// hit back at Proteus. Each mission: who is in the battle, a briefing scene, a setup and a script (see missions.ts).
import { audio } from '../audio/audio';
import { WORLD } from '../game/data';
import type { Unit } from '../game/World';
import type { Director } from './director';
import { playScene, type Scene } from './ui';
import { vanish, leave, scatter, raiderBrains, hunt, chase, gone, warships, type MissionDef } from './missions';

const UESC = '#9db6ff', KHARR = '#e8c060', SOLANCY = '#5fd4e0', UNKNOWN = '#5fd4e0', ALLY = '#d8e4ff', ROGUE = '#c99cf2', FANG = '#ff6a6a';
const order = () => 'right-click';
const pick = () => 'Click';
const holdKey = () => 'press <kbd>F</kbd> (or <b>Hold fire</b> on the ship card)';
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = <T extends { x: number; y: number }>(p: { x: number; y: number }, xs: T[]) => xs.reduce<T | undefined>((a, b) => !a || dist(p, b) < dist(p, a) ? b : a, undefined);

/** A side that watches and doesn't shoot. A ship the player hits turns on the player's fleet for a while, then calms down.
 *  Returns a function that says whether any of them has been hit by the player. */
export function watchers(d: Director, side: number, opts: { calm?: number; onHit?: (u: Unit) => void } = {}) {
  const w = d.w, seen = new Map<number, number>(), angry = new Map<number, { until: number; order: Unit['order'] }>();
  let hit = false;
  d.every(() => {
    for (const u of w.units) {
      if (u.dead || u.side !== side || !u.ship) continue;
      const prev = seen.get(u.id) ?? -99; seen.set(u.id, u.lastHit);
      if (u.lastHit > prev && u.hitBy === d.s.me) {
        hit = true; opts.onHit?.(u);
        // the ship that was hit, and its friends close by, turn on the fleet
        for (const k of w.units) {
          if (k.dead || k.side !== side || !k.ship || dist(k, u) > 420) continue;
          if (!angry.has(k.id)) angry.set(k.id, { until: 0, order: k.order });
          angry.get(k.id)!.until = w.time + (opts.calm ?? 20);
          k.stance = 'aggressive';
          const tg = nearest(k, warships(d)); if (tg) k.order = { t: 'attack', id: tg.id };
        }
      }
    }
    for (const [id, a] of angry) {
      const k = w.get(id); if (!k) { angry.delete(id); continue; }
      if (w.time > a.until) { angry.delete(id); k.stance = 'holdfire'; k.order = a.order; w.fx.floaters.push({ x: k.x, y: k.y - 16, t: w.time, text: 'STANDING DOWN', color: KHARR }); }
    }
  });
  return { wasHit: () => hit, isAngry: () => angry.size > 0 };
}
/** Every ship ever seen on a side, so losses can be counted after the wrecks are cleared away. */
export function tracker(d: Director, side: number) {
  const seen = new Map<number, Unit>();
  d.every(() => { for (const u of d.w.units) if (u.side === side && u.ship && !seen.has(u.id)) seen.set(u.id, u); });
  return () => [...seen.values()];
}
/** Has the player destroyed any ship of this side? */
export const killedBy = (d: Director, units: Unit[]) => units.some(u => u.dead && u.killedBy === d.s.me);

// ================================================================== 2.01 Envoy
const STONES = { x: 1700, y: 750, r: 330 };
const MEET = { x: 1590, y: 750 };   // inside the ring, on the near side of the centre rock
const m201: MissionDef = {
  id: '2.01', chapter: 2, title: 'Envoy', map: 'c201', place: 'nyx', music: 'ambient',
  blurb: 'First contact. Bring Ambassador Osei to Thane Korrath inside the ring of orbiting stones at Nyx Point. Show strength. Do not fire first.',
  teaches: 'Hold Fire, being watched, and no-fire zones',
  rules: '1 star: finish. 2 stars: no Kharr ship hit by your fleet. 3 stars: that, and the Concord keeps over half its hull.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'kharr', colour: KHARR, team: 1, human: false, name: 'Kharr Dominion' },
    { species: 'mars', colour: FANG, team: 1, human: false, name: 'Black Fang · Greyhulls' },
  ],
  brief: {
    bg: 'bridge', view: 'nyx', loc: 'UESC RESOLUTE · BRIDGE · NYX POINT APPROACH', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'The Kharr have asked for a meeting at Nyx Point. Their words: "inside the stones". Nobody knows what that means yet.' },
      { who: 'calder', text: 'First contact. With the people whose rock we have been mining.' },
      { who: 'hale', text: 'Ambassador Osei is aboard the Concord. You bring her to the meeting and you bring her home. She is unarmed, Commander.' },
      { who: 'hale', text: 'Show them strength. Do not fire first.' },
      { who: 'calder', text: 'Understood, Admiral.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.214; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const r = d.spawn('c_cruiser', 0, 420, 750, 0, 'UESC Resolute');
    r.autoSpecial = false;
    d.spawn('c_escort', 0, 430, 660, 0, 'UESC Sabre'); d.spawn('c_escort', 0, 430, 840, 0, 'UESC Arrow');
    const c = d.spawn('c_concord', 0, 330, 750, 0, 'UESC Concord');
    d.flags.resolute = r.id; d.flags.concord = c.id;
    const dr = d.spawn('k_dread', 1, 2120, 750, Math.PI, "Ancestor's Oath");
    dr.stance = 'holdfire';
    d.flags.dread = dr.id;
    // Ghor'ak raiders on patrol round the stones: they watch, and they don't shoot unless shot at
    const loops = [[[1250, 520], [1500, 420], [1500, 620]], [[1250, 980], [1500, 1080], [1500, 880]], [[1900, 450], [2100, 520], [1950, 600]], [[1900, 1050], [2100, 980], [1950, 900]]];
    d.flags.kr = loops.map((pts, i) => {
      const u = d.spawn('k_raider', 1, pts[0][0], pts[0][1], Math.PI, ["Ghor'ak Vel", "Ghor'ak Tasch", "Ghor'ak Morn", "Ghor'ak Hesk"][i]);
      u.order = { t: 'patrol', pts: pts.map(([x, y]) => ({ x, y })), i: 0, shape: 'circle' }; u.stance = 'holdfire';
      return u.id;
    }).join(',');
    w.noFire = [STONES];
    d.s.requestCamera = { x: 520, y: 750 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number), C = () => w.get(d.flags.concord as number);
    const dread = w.get(d.flags.dread as number)!;
    const kr = String(d.flags.kr).split(',').map(Number).map(i => w.get(i)!);
    const kharr = [dread, ...kr];
    d.hero(R()!, 'The Resolute'); d.hero(C()!, 'The Concord', 'The Concord is destroyed, and Ambassador Osei with her.');
    d.failIf(() => killedBy(d, kharr), 'A Kharr ship was destroyed by your fleet. The talks are over before they began.');
    let saidHit = false;
    const watch = watchers(d, 1, { onHit: () => {
      d.failObj('nohit');
      if (!saidHit) { saidHit = true; d.chatter([['korrath', 'So. You come with open hands and loaded guns.'], ['calder', 'Cease fire! All ships, cease fire!']]); }
    } });
    d.mark({ id: 'stones', kind: 'ring', x: STONES.x, y: STONES.y, r: STONES.r, col: 0xc99cf2, label: 'THE STONES · NO-FIRE ZONE' });
    await d.wait(0.5);
    // arrival: show the stones and the dreadnought
    w.explore(STONES.x, STONES.y, 200);
    await d.beat('NYX POINT · THE STONES', [
      ['calder', 'Look at them. Great stones, all circling one glowing rock. Somebody set them moving, a very long time ago.'],
      ['calder', 'And that ship… It\'s bigger than anything UESC has ever built.'],
      ['hale', 'Show them strength, Commander. Do not fire first.'],
    ], { x: 1950, y: 750 }, 0.6);
    // 1. weapons hold
    d.objective('nohit', 'Never hit a Kharr ship', true);
    d.objective('hold', 'Set your three warships to Hold Fire');
    d.prompt(`<b>Weapons hold.</b> Select your warships (${'press <kbd>Q</kbd>'}), then ${holdKey()}. Ships on Hold Fire never shoot, even when fired on.`, '[data-k="holdBtn"]');
    const allHold = () => warships(d).every(u => u.stance === 'holdfire');
    await Promise.race([d.until(allHold), d.wait(45)]);
    if (allHold()) d.complete('hold'); else { for (const u of warships(d)) u.stance = 'holdfire'; d.complete('hold'); await d.say('calder', 'All ships, weapons hold. Nobody so much as twitches.'); }
    d.prompt(null);
    d.objective('calm', 'Keep Hold Fire on until there is trouble', true);
    let calmBroken = false, raidersIn = false;
    d.every(() => { if (!raidersIn && !calmBroken && !allHold()) { calmBroken = true; d.failObj('calm'); } });
    // 2. escort: the Kharr raiders shadow the fleet and make close passes
    d.objective('escort', 'Bring the Concord to the meeting point inside the stones');
    d.mark({ id: 'meet', kind: 'beacon', x: MEET.x, y: MEET.y, r: 60, col: 0xc99cf2, label: 'MEETING POINT' });
    d.mark({ id: 'con', kind: 'unit', x: 0, y: 0, r: 0, unit: C()!.id, col: 0x7dff7a });
    d.prompt(`Select the <b>Concord</b> and ${order()} the meeting point inside the stones. Keep your warships beside her.`);
    void d.until(() => C()?.order.t === 'move' || (C()?.x ?? 0) > 520).then(() => { d.unmark('con'); d.prompt(null); }).catch(() => {});
    const patrols = new Map(kr.map(u => [u.id, u.order]));
    let buzzT = 6, bi = 0;
    const buzzing = new Set<number>();
    d.every(dt => {
      buzzT -= dt;
      const c = C(); if (!c) return;
      for (const u of kr) if (!u.dead && buzzing.has(u.id) && u.order.t === 'idle' && u.stance === 'holdfire') { buzzing.delete(u.id); u.order = patrols.get(u.id)!; }
      if (buzzT > 0 || watch.isAngry()) return;
      buzzT = 13;
      const u = kr[bi++ % kr.length]; if (u.dead || u.stance !== 'holdfire') return;
      buzzing.add(u.id);
      u.order = { t: 'move', x: c.x + (bi % 2 ? 70 : -70), y: c.y + (bi % 2 ? -90 : 90) };
      if (bi === 1) d.radio('calder', 'Kharr raider making a close pass. Steady. They\'re testing us.');
    });
    // 3. provocation: Belt raiders jump in and go for the Concord
    await d.until(() => (C()?.x ?? 0) > 1020);
    const raiders = [[1180, 330], [1260, 380], [1180, 1170], [1260, 1120]].map(([x, y]) => d.spawn('r_greyhull', 2, x, y, Math.PI / 2, undefined, true));
    for (const x of raiders) chase(d, x, C);
    raiderBrains(d, 2, [{ x: 1200, y: 200 }, { x: 1200, y: 1300 }, { x: 700, y: 250 }]);
    raidersIn = true;
    // raiders won't fight inside the stones: they break off and jump out
    let saidStones = false;
    d.every(() => { for (const x of raiders) if (!x.dead && dist(x, STONES) < STONES.r + 30) {
      vanish(d, x); w.fx.floaters.push({ x: x.x, y: x.y - 16, t: w.time, text: 'JUMPED OUT', color: '#c8c0b0' });
      if (!saidStones) { saidStones = true; d.radio('calder', 'They won\'t follow us into the stones. Weapons don\'t work in there.'); }
    } });
    if (!calmBroken) d.complete('calm');
    w.explore(1220, 750, 460);
    await d.beat('RAIDERS · INBOUND', [
      ['osei', 'Contacts! Grey hulls, coming straight for us!'],
      ['calder', 'Black Fang raiders. Here, of all places. Somebody wants these talks to fail.'],
      ['calder', 'Careful, everyone. One stray shot into a Kharr ship and this is a war.'],
    ], { x: 1220, y: 750 }, 0.6);
    d.objective('drive', 'Drive off the Black Fang raiders');
    d.prompt(`Ships on Hold Fire still shoot at a target <b>you give them</b>. Select your warships and ${order()} a raider to attack it. Switching to Weapons free works too, but watch where the Kharr are.`);
    void d.wait(16).then(() => d.prompt(null)).catch(() => {});
    await d.until(() => gone(d, raiders.map(u => u.id)));
    d.complete('drive');
    await d.say('calder', 'Raiders gone. Concord, carry on to the meeting point.');
    await d.until(() => d.near(C(), MEET.x, MEET.y, 75));
    d.complete('escort'); d.unmark('meet');
    for (const u of kharr) if (!u.dead) { u.stance = 'holdfire'; }
    // 4. the meeting
    dread.order = { t: 'move', x: 1835, y: 750 };
    await d.beat('INSIDE THE STONES · FIRST CONTACT', [
      ['korrath', 'I am Korrath, Thane of the Kharr. You have come a long way to stand on our dead.'],
      ['osei', 'Thane Korrath. I speak for United Earth. We come to trade, openly and fairly, for the Lumen.'],
      ['korrath', 'You dig in the bones of our fathers and call it light. Take your ships and go.'],
      ['osei', 'Then we\'ll pay for it. Name a price.'],
      ['korrath', 'Some things are not for sale. Your kind has never learned that.'],
    ], { x: 1720, y: 750 }, 0.9);
    // they fly east, off the edge of the map (no warp-out, playtest 6)
    for (const u of kharr) if (!u.dead) { u.order = { t: 'move', x: WORLD.w + 150, y: 750 + (u.y - 750) * 0.5 }; u.stance = 'holdfire'; }
    d.every(() => { for (const u of kharr) if (!u.dead && u.x > WORLD.w - 10) leave(d, u); });
    await d.wait(4);
    await d.beat('UESC RESOLUTE · PRIVATE CHANNEL', [
      ['calder', 'Bones of their fathers. Admiral, what exactly are we mining out here?'],
      ['hale', 'Rock, Commander. Very valuable rock.'],
    ], R() ? { x: R()!.x, y: R()!.y } : null);
    const clean = !watch.wasHit();
    if (clean) d.complete('nohit');
    const c = C()!, half = c.hull > c.def.hull * 0.5;
    await d.waitReal(0.6);
    d.win(1 + (clean ? 1 : 0) + (clean && half ? 1 : 0), clean ? 'Ambassador Osei met Thane Korrath, and not one shot touched a Kharr hull.' : 'The meeting happened, but the Kharr will remember the shots.');
  },
  after: [
    { bg: 'cabin', loc: 'UESC CONCORD · AMBASSADOR\'S CABIN', left: 'calder', lines: [
      { who: 'osei', text: 'Thirty years of diplomacy, Commander, and I have never been told no so politely, or so completely.' },
      { who: 'calder', text: 'He said "bones". He meant it.' },
      { who: 'osei', text: 'I know. That is what worries me. Admiral Hale has already asked for a survey team to go in anyway.' },
    ] },
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · BREAKING NEWS', left: 'osei', right: 'cyrene', lines: [
      { who: 'cyrene', text: 'Breaking news on SNN. Two hundred years after we found the Ochrai beneath Mars, humanity has met a second people, and this one came from the stars. They have a name: the Kharr Dominion.' },
      { who: 'cyrene', text: 'Ambassador Amara Osei met their leader, Thane Korrath, at Nyx Point today. The pictures you are seeing were cleared by UESC moments ago.' },
      { who: 'cyrene', text: 'Ambassador, the question every world is asking: are they friendly?' },
      { who: 'osei', text: 'They are proud, Cyrene, and they are careful. Today we talked instead of fighting. I call that a very good start.' },
      { who: 'cyrene', text: 'A very good start. The whole solar system will be hoping you are right. This is Cyrene Joo Joo Jamoon, SNN, at Olympus Station.' },
    ] },
  ],
};

// ================================================================== 2.02 Deepwatch
const VAULT = { x: 2620, y: 700 }, BARRIER = 640, BAND = 40;
const m202: MissionDef = {
  id: '2.02', chapter: 2, title: 'Deepwatch', map: 'c202', place: 'nyx', music: 'ambient',
  blurb: 'UESC digs in at Nyx Point. Reopen the old UE-Space deepwatch station from the Wayfarer\'s log, mine the Lumen that grows against the vault\'s barrier, and stay on our side of it.',
  teaches: 'Capturing a station, mining and building, science tasks, and lines you must not cross',
  rules: '1 star: finish. 2 stars: all three survey beacons found. 3 stars: that, and no ship ever crossed the stasis barrier.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'solace', colour: UNKNOWN, team: 1, human: false, name: 'Unidentified' },
    { species: 'kharr', colour: KHARR, team: 2, human: false, name: 'Kharr Dominion' },
  ],
  brief: {
    bg: 'bridge', view: 'nyx', loc: 'UESC RESOLUTE · BRIDGE · NYX POINT', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'The Kharr said no. The Solar Council says the Lumen is too important to walk away from. So we stay, on our side of their barrier.' },
      { who: 'hale', text: 'Remember the Wayfarer\'s nav log? There is an old UE-Space deepwatch station at the western edge of the fields. Reopen it.' },
      { who: 'calder', text: 'A station nobody has crewed in thirty years. What\'s guarding it?' },
      { who: 'hale', text: 'Its own guns, probably. Knock its shields down and relay a crew across. Then mine, Commander. Six hundred Lumen.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.236; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const p = w.players[0]; p.alloy = 700; p.lumen = 160; p.crew = 320;
    const st = d.spawn('d_starbase', 1, 560, 700, 0, 'Deepwatch Station');
    st.immortal = true;
    d.flags.station = st.id;
    const relay = d.spawn('d_relay', 1, 1260, 210, 0, 'UE-Space Relay 9');
    relay.immortal = true; d.flags.relay = relay.id;
    const r = d.spawn('c_cruiser', 0, 1150, 700, Math.PI, 'UESC Resolute');
    d.spawn('c_escort', 0, 1180, 610, Math.PI, 'UESC Sabre'); d.spawn('c_escort', 0, 1180, 790, Math.PI, 'UESC Arrow');
    const l = d.spawn('c_science', 0, 1230, 700, Math.PI, 'UESC Lantern'); l.buoys = 5;
    const f = d.spawn('c_freighter', 0, 1250, 760, Math.PI, 'Hauler Patience');
    d.flags.resolute = r.id; d.flags.lantern = l.id; d.flags.hauler = f.id;
    // Kharr raiders patrol inside the barrier, round the vault
    d.flags.kr = [[2250, 380], [2250, 1020]].map(([x, y], i) => {
      const u = d.spawn('k_raider', 2, x, y, Math.PI, ["Ghor'ak Sennach", "Ghor'ak Tuul"][i]);
      u.order = { t: 'patrol', pts: [{ x, y }, { x: 2140, y: 700 }, { x, y: 1400 - y }], i: 0, shape: 'circle' }; u.stance = 'holdfire';
      return u.id;
    }).join(',');
    w.explore(1150, 700, 320);
    d.s.requestCamera = { x: 1000, y: 700 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number), L = () => w.get(d.flags.lantern as number);
    const st = w.get(d.flags.station as number)!;
    d.hero(R()!, 'The Resolute');
    d.failIf(() => st.dead, 'Deepwatch Station has been destroyed.');
    const kr = () => w.units.filter(u => !u.dead && u.side === 2);
    const fromVault = (u: { x: number; y: number }) => dist(u, VAULT);
    watchers(d, 2, { calm: 25 });
    hunt(d, 1, () => w.units.filter(u => !u.dead && u.side === 0 && u.def.role !== 'buoy'));
    // the stasis barrier: crossable, but it burns any ship inside the field (the Kharr know the way through)
    d.mark({ id: 'barrier', kind: 'barrier', x: VAULT.x, y: VAULT.y, r: BARRIER, w: BAND, col: 0xc99cf2 });
    let zap = 0;
    d.every(dt => {
      zap += dt; if (zap < 0.5) return; zap = 0;
      for (const u of w.units) {
        if (u.dead || !u.ship || u.side === 2 || u.def.role === 'station' || u.def.role === 'buoy') continue;
        if (Math.abs(fromVault(u) - BARRIER) < BAND) {
          w.damage(u, 6, undefined, VAULT, 1);
          if (Math.random() < 0.4) w.fx.floaters.push({ x: u.x, y: u.y - 14, t: w.time, text: 'STASIS FIELD', color: '#c99cf2' });
        }
      }
    });
    await d.wait(0.5);
    await d.beat('DEEPWATCH STATION', [
      ['deepwatch', 'Automated warning. This is a UE-Space restricted facility. Unauthorised vessels will be fired upon.'],
      ['calder', 'Thirty years asleep and still on guard. Shields down, then we relay a crew across.'],
    ], { x: st.x, y: st.y }, 0.8);
    // 1. board the station
    d.objective('board', 'Capture Deepwatch Station');
    d.mark({ id: 'st', kind: 'ring', x: st.x, y: st.y, r: 120, col: 0xe8636a, label: 'KNOCK SHIELDS BELOW 25%' });
    d.prompt(`Attack the station to knock its <b>shields</b> below a quarter (it can't be destroyed yet). Then keep a ship <b>beside it</b> while the crew relay across.`);
    let prog = 0, woke = false;
    d.every(dt => {
      if (st.side !== 1) return;
      const low = st.shield < st.def.shield * 0.25;
      const near = w.units.some(u => !u.dead && u.side === 0 && u.ship && dist(u, st) < 140);
      const m = d.getMark('st');
      if (low && near) { prog = Math.min(1, prog + dt / 9); if (m) { m.label = 'RELAYING CREW ACROSS'; m.col = 0x7dff7a; m.kind = 'scan'; m.prog = prog; } }
      else { prog = Math.max(0, prog - dt / 30); if (m) { m.label = low ? 'MOVE A SHIP CLOSER' : 'KNOCK SHIELDS BELOW 25%'; m.col = low ? 0xffcc66 : 0xe8636a; m.kind = prog > 0 ? 'scan' : 'ring'; m.prog = prog; } }
      if (prog > 0.05 && !woke) {
        woke = true;
        for (const [dx, dy] of [[60, -50], [70, 40], [-20, 80]]) { const u = d.spawn('u_drone', 1, st.x + dx, st.y + dy, 0, undefined, true); u.order = { t: 'amove', x: st.x + 200, y: st.y }; }
        d.beatLater('DEEPWATCH STATION · BOARDING', [
          ['calder', 'Movement inside the docking bays. Black hulls. The same drones as Kessler Deep!'],
          ['lantern', 'They\'re not Kharr, Commander. No crew, no Kharr signature. Whoever built these has been using this station.'],
          ['calder', 'Keep them off the boarding parties!'],
        ], { x: st.x, y: st.y });
      }
    });
    await d.until(() => prog >= 1);
    st.side = 0; st.immortal = false; st.shield = st.def.shield * 0.4; st.hull = Math.max(st.hull, st.def.hull * 0.6); st.order = { t: 'idle' };
    d.unmark('st'); d.complete('board');
    w.explore(st.x, st.y, 320);
    audio.play('transfer');
    w.buildLimit = ['c_escort', 'c_freighter', 'c_science'];
    w.researchLimit = ['mining', 'shields'];
    const hauler = w.get(d.flags.hauler as number);
    await d.beat('DEEPWATCH STATION · ONLINE', [
      ['deepwatch', 'Command codes accepted. Welcome aboard, Commander. Station systems restored to forty per cent.'],
      ['calder', 'Good. Let\'s make it pay for itself.'],
    ], { x: st.x, y: st.y });
    // the barrier, seen up close
    await d.beat('THE BARRIER', [
      ['lantern', 'Commander, that ring round the vault isn\'t rock. It\'s a field. Stasis energy, like our lance, but thousands of times bigger.'],
      ['lantern', 'You could fly through it. It would strip your hull on the way. And the Lumen fields grow right up against it, as if the vault feeds them.'],
      ['calder', 'Then that\'s where we mine. On our side of it.'],
    ], { x: VAULT.x - BARRIER, y: VAULT.y }, 0.7);
    // 2. restore: mine Lumen
    const p = w.players[0], base = p.stats.lumen, mined = () => Math.floor(p.stats.lumen - base);
    d.objective('mine', 'Mine 600 Lumen at the fields'); d.count('mine', '0/600');
    d.objective('survey', 'Drop sensor buoys on the 3 survey points', true); d.count('survey', '0/3');
    d.objective('science', 'Lantern: scan Relay 9 and sweep the barrier at 2 points', true); d.count('science', '0/3');
    d.objective('line', 'Never cross the stasis barrier', true);
    if (hauler) { hauler.mineKind = 'lumen'; hauler.order = { t: 'mine' }; }
    d.prompt(`Deepwatch is yours: it builds ships now. Click <b>Build</b> (or press <kbd>N</kbd>) and queue a <b>Freighter</b> or two. Select a freighter and ${pick().toLowerCase()} <b>Lumen</b> to send it mining. Research <b>Deep-core mining</b> for bigger loads.`, '.tile[data-key="c_freighter"]');
    void d.wait(18).then(() => d.prompt(`While the freighters dig, the <b>UESC Lantern</b> has science work: fly her into the <b>scan rings</b> and hold still. Drop <b>sensor buoys</b> (<kbd>B</kbd>) on the blue survey points.`)).then(() => d.wait(14)).then(() => d.prompt(null)).catch(() => {});
    // survey points, just outside the barrier
    const pts = [{ x: 1960, y: 150 }, { x: 1720, y: 700 }, { x: 1960, y: 1250 }].map((q, i) => ({ ...q, i, done: false }));
    for (const q of pts) d.mark({ id: 'sv' + q.i, kind: 'beacon', x: q.x, y: q.y, r: 28, col: 0x9db6ff, label: 'SURVEY POINT · DROP BUOY' });
    // science: scan the old relay, then sweep the barrier in two places
    const relay = w.get(d.flags.relay as number);
    const sci = [
      { id: 'sc0', x: relay?.x ?? 1260, y: relay?.y ?? 210, r: 110, label: 'SCAN RELAY 9', t: 10, prog: 0, done: false,
        lines: [['lantern', 'Relay 9\'s memory is intact. Last traffic logged: 2234. Survey ship UESC Meridian, classified routing. Admiralty eyes only.'], ['calder', 'Classified. Six years ago. Copy it to the Resolute\'s core.']] as [string, string][] },
      { id: 'sc1', x: 1890, y: 430, r: 80, label: 'BARRIER SWEEP', t: 9, prog: 0, done: false,
        lines: [['lantern', 'Barrier sweep one. The field is old, Commander. Older than the Kharr empire, if these readings are right.']] as [string, string][] },
      { id: 'sc2', x: 1890, y: 970, r: 80, label: 'BARRIER SWEEP', t: 9, prog: 0, done: false,
        lines: [['lantern', 'Barrier sweep two. It\'s not keeping things out. The field bends inward. It\'s keeping something in.'], ['calder', 'Keeping what in?'], ['lantern', 'Whatever is in that vault. And it\'s getting brighter.']] as [string, string][] },
    ];
    for (const q of sci) d.mark({ id: q.id, kind: 'scan', sensor: true, x: q.x, y: q.y, r: q.r, col: 0x7dff7a, label: q.label, prog: 0 });
    let found = 0, crossed = false, sawVault = false, sciDone = 0;
    const lines: [string, string][][] = [
      [['deepwatch', 'Contact on the buoy. A UESC survey beacon is already here. Registry date: 2234. Six years ago, Commander.'], ['calder', 'Six years. Before first contact. Before the treaty. Before anyone said the word Kharr.']],
      [['deepwatch', 'Second UESC survey beacon. Registry date: 2234.'], ['calder', 'Admiral, these beacons are six years old. Who put them here?'], ['hale', 'Old charting work, Commander. The fleet charts everything. Keep digging.']],
      [['deepwatch', 'Third UESC survey beacon. Registry date: 2234. Every one of them is pointed at the vault.'], ['calder', 'Not at the fields. At the vault.']],
    ];
    d.every(dt => {
      d.count('mine', `${Math.min(600, mined())}/600`);
      for (const q of pts) {
        if (q.done) continue;
        if (w.units.some(u => u.side === 0 && u.def.role === 'buoy' && Math.hypot(u.x - q.x, u.y - q.y) < 50)) {
          q.done = true; d.unmark('sv' + q.i);
          d.beatLater('UESC SURVEY BEACON', lines[found++], { x: q.x, y: q.y });
        }
      }
      d.count('survey', `${found}/3`);
      if (found >= 3) d.complete('survey');
      const lan = L();
      for (const q of sci) {
        if (q.done) continue;
        const inside = !!lan && dist(lan, q) < q.r;
        q.prog = inside ? Math.min(1, q.prog + dt / q.t) : Math.max(0, q.prog - dt / 40);
        const m = d.getMark(q.id); if (m) m.prog = q.prog;
        if (q.prog >= 1) { q.done = true; sciDone++; d.unmark(q.id); d.beatLater(q.label === 'SCAN RELAY 9' ? 'UE-SPACE RELAY 9' : 'STASIS BARRIER', q.lines, { x: q.x, y: q.y }); }
      }
      d.count('science', `${sciDone}/3`);
      if (sciDone >= 3) d.complete('science');
      const over = w.units.find(u => !u.dead && u.side === 0 && u.def.role !== 'buoy' && u.def.role !== 'station' && fromVault(u) < BARRIER - BAND);
      if (over && !crossed) {
        crossed = true; d.failObj('line');
        d.chatter([['kharr', 'You crossed the barrier. We warned you.'], ['calder', 'Pull back! Back outside the field!']]);
      }
      if (over) for (const k of kr()) if (k.stance === 'holdfire' && dist(k, over) < 700) { k.stance = 'aggressive'; k.order = { t: 'attack', id: over.id }; }
      if (!over) for (const k of kr()) if (k.stance === 'aggressive' && k.order.t === 'attack') { const tg = w.get(k.order.id); if (!tg || fromVault(tg) > BARRIER + 60) { k.stance = 'holdfire'; k.order = { t: 'move', x: 2250, y: k.y }; } }
      if (!sawVault && w.units.some(u => !u.dead && u.side === 0 && u.x > 1550)) {
        sawVault = true;
        d.beatLater('THE VAULT', [['lantern', 'Long-range scan, east. A sealed structure inside the barrier, and it\'s glowing.'], ['calder', 'The Lumen fields are pulsing. In time with it. Like a heartbeat.']], VAULT, 0.7);
      }
    });
    // 3. pressure: Kharr come to the edge of the barrier
    await Promise.race([d.until(() => mined() >= 120), d.wait(70)]);
    const more = [[2350, 450], [2350, 950]].map(([x, y]) => d.spawn('k_raider', 2, x, y, Math.PI, undefined, true));
    for (const u of more) { u.stance = 'holdfire'; u.order = { t: 'move', x: 2050, y: u.y }; }
    await d.beat('THE BARRIER', [
      ['kharr', 'UESC vessels. The barrier marks the edge of what is ours. Cross it and we will burn your machines.'],
      ['calder', 'Understood. All ships, stay outside the field.'],
    ], { x: 2050, y: 700 }, 0.7);
    // drones out of the dark, again and again, after the freighters
    const droneWave = (pts: number[][], to: { x: number; y: number }, caption: string, line: string) => {
      for (const [x, y] of pts) { const u = d.spawn('u_drone', 1, x, y, Math.atan2(to.y - y, to.x - x), undefined, true); u.order = { t: 'amove', x: to.x, y: to.y }; }
      w.explore(pts[0][0], pts[0][1], 160);
      d.beatLater(caption, [['calder', line]], { x: pts[0][0], y: pts[0][1] }, 0.8);
    };
    await d.until(() => mined() >= 250);
    droneWave([[1150, 120], [1230, 110], [1310, 130]], { x: 1800, y: 600 }, 'DRONES · NORTH', 'Drones, from the north! They\'re going for the freighters!');
    await d.until(() => mined() >= 380);
    droneWave([[1150, 1300], [1240, 1310], [1330, 1290], [1420, 1300]], { x: 1800, y: 900 }, 'DRONES · SOUTH', 'More of them, from the south. Four this time. They\'re learning.');
    await d.until(() => mined() >= 500);
    droneWave([[200, 150], [280, 120], [200, 1250], [280, 1280], [120, 700]], { x: st.x, y: st.y }, 'DRONES · DEEPWATCH', 'They\'re going for the station! They want Deepwatch back!');
    await d.until(() => mined() >= 600);
    d.complete('mine');
    scatter(d, w.units.filter(u => !u.dead && u.side === 1 && u.ship));   // the drones break off and fly off the map
    if (!crossed) d.complete('line');
    await d.beat('DEEPWATCH STATION', [['calder', 'Six hundred Lumen in the holds. Six-year-old beacons all round a vault we\'ve never been told about. And drones that want this station more than we do.'], ['calder', 'Log everything. Twice.']], { x: st.x, y: st.y });
    await d.waitReal(0.6);
    d.win(1 + (found >= 3 ? 1 : 0) + (found >= 3 && !crossed ? 1 : 0), found >= 3 ? 'Deepwatch is ours, and all three old UESC beacons are found.' : 'Deepwatch is ours, and the Lumen is flowing.');
  },
};

// ================================================================== 2.03 Shakedown
const SPIRE = { x: 1200, y: 1000 };
const m203: MissionDef = {
  id: '2.03', chapter: 2, title: 'Shakedown', map: 'c203', place: 'erebus', music: 'bloom',
  blurb: 'The UESC Wildfire, the first Lumen-powered ship ever built, makes her first jump. Calder is aboard to oversee the trial. Something else is steering.',
  ship: 'UESC Wildfire',
  teaches: 'Surviving alone, and charging a jump at resonance points',
  rules: '1 star: get home. 2 stars: the Wildfire\'s hull above half. 3 stars: that, and all four temple guns destroyed.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'solace', colour: SOLANCY, team: 1, human: false, name: 'Solancy' },
  ],
  pre: [
    { bg: 'shuttle', loc: 'NEPTUNE ORBIT · RELAY CROSSING', left: 'calder', right: 'hale', music: 'nyx', lines: [
      { who: '', text: 'Neptune Orbit - The UESC Resolute arrives in orbit to greet the newly built experimental star ship - the UESC Wildfire.' },
      { who: 'hale', text: 'She carries the first Lumen drive ever built, Commander. If the engineers are right, she will cross the solar system faster than any ship has ever travelled. Faster than anyone thought possible.' },
      { who: 'calder', text: 'And if they\'re wrong?' },
      { who: 'hale', text: 'Then history will remember that you were brave. You are cleared to relay across.' },
      { who: 'calder', text: 'Commander Reyes, the Resolute is yours until I\'m back.' },
      { who: 'xo', text: 'Aye, Commander. She\'ll be right here. Try not to break history.', cue: true, sfx: 'transfer' },
      { who: '', text: 'Calder steps onto the Resolute\'s relay pad. Green light closes round him, and opens again aboard the Wildfire.' },
      { who: 'calder', text: 'Commander Ash Calder, UESC. I\'m here to take command of this experimental first flight of the Wildfire.' },
      { who: 'helm', text: 'Welcome aboard, Commander. She\'s all yours.' },
    ] },
  ],
  brief: {
    bg: 'neptune', loc: 'UESC WILDFIRE · NEPTUNE ORBIT · SHAKEDOWN TRIAL', left: 'calder', right: 'hale', music: 'nyx', lines: [
      { who: 'hale', text: 'The Wildfire. Aurora-class, the first ship in history with a Lumen core. Commander Calder is aboard to oversee her first shakedown trial.' },
      { who: 'calder', text: 'She\'s a beautiful ship, Admiral. All systems green. The Lumen Core is at full charge.' },
      { who: 'hale', text: 'History is watching, Commander. Start the Lumen drive.' },
      { who: 'calder', text: 'Take us in.' },
      { who: 'steng', text: 'Commander! Something is not right… The Lumen Core… it… is… singing? Power spikes, it\'s unstable. It\'s pulling us somewhere. I\'m not in control!' },
      { who: '', text: 'The crystal sings. The screen floods with violet. And the Wildfire is gone.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.262; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const st = d.spawn('c_aurora', 0, 660, 1340, -0.5, 'UESC Wildfire');
    st.immortal = true; st.shield = st.def.shield * 0.4;
    d.flags.st = st.id;
    // temple guns round the spire
    const tp = d.spawn('s_temple', 1, SPIRE.x, SPIRE.y, 0, 'The Spire'); tp.immortal = true; d.flags.temple = tp.id;
    d.flags.guns = [0.4, 2.0, 3.6, 5.2].map(a => d.spawn('s_templegun', 1, SPIRE.x + Math.cos(a) * 170, SPIRE.y + Math.sin(a) * 170, a).id).join(',');
    d.s.requestCamera = { x: 720, y: 1300 };
  },
  async script(d) {
    const w = d.w, S = () => w.get(d.flags.st as number);
    const st = S()!;
    const guns = String(d.flags.guns).split(',').map(Number).map(i => w.get(i)!);
    d.failIf(() => st.dead && !d.released.has(st.id), 'The Wildfire is destroyed. Nobody will ever know where she went.');
    d.keyShip(st);
    let forced = true;
    d.every(() => { if (forced) st.crew = Math.max(st.crew, 60); });
    const choir = (x: number, y: number, n: number, warp = true) => {
      const out: Unit[] = [];
      for (let i = 0; i < n; i++) { const u = d.spawn(i === 2 && w.time > 120 ? 's_psalm' : 's_choir', 1, x + (i % 3) * 30 - 30, y + Math.floor(i / 3) * 30, 0, i === 2 && w.time > 120 ? 'Psalm' : 'Choir drone', warp); u.order = { t: 'attack', id: st.id }; out.push(u); }
      return out;
    };
    await d.wait(0.4);
    d.cinema(true, 'POSITION UNKNOWN');
    w.fx.floaters.push({ x: st.x, y: st.y - 24, t: w.time, text: 'DRIVE OFFLINE', color: '#ff6a4a' });
    await d.camera(st.x, st.y, 0.8, 1.4);
    await d.say('wildfire', 'Position unknown. No star in the catalogue matches. Lumen drive offline. Weapons at half power.');
    await d.say('calder', 'Where in the hell are we?');
    d.cinema(false);
    w.explore(SPIRE.x, SPIRE.y, 260);
    await d.beat('EREBUS HOLLOW · BEYOND THE CHARTS', [
      ['wildfire', 'Commander, sensors indicate we are inside a hollowed asteroid. Scans show a large structure at the centre. The power readings are off the scale… it\'s full of Lumen.'],
      ['calder', 'A temple, perhaps… or a trap? Somebody, or something, lives out here.'],
    ], SPIRE, 0.55);
    // 1. the misjump fight: can't be won
    d.objective('survive', 'Survive');
    const hulks = [[900, 1150], [800, 1650], [360, 1150]].map(([x, y]) => { const u = d.spawn('s_hulk', 1, x, y, 0, undefined, true); u.order = { t: 'attack', id: st.id }; return u; });
    choir(1000, 1500, 3);
    d.radio('cantor', 'Do not be afraid, children of the fleet. Lower your weapons.');
    d.prompt('Solancy ships! Fight back as well as you can. The Wildfire is crippled.');
    await Promise.race([d.until(() => st.hull < st.def.hull * 0.5), d.wait(40)]);
    d.prompt(null);
    w.paused = true;
    d.cinema(true, 'GRAPPLED');
    for (const [i, h] of hulks.entries()) if (!h.dead) { h.x = st.x + Math.cos(i * 2.1) * 50; h.y = st.y + Math.sin(i * 2.1) * 50; }
    await d.camera(st.x, st.y, 1, 1.6);
    await d.say('helm', 'Commander! They\'ve locked us with a grappling beam! They\'ve got us! Boarders on decks two and five!');
    await d.say('calder', 'Seal the bridge! Seal—');
    await d.waitReal(0.6);
    // 2. captured: the Solancy's side of history
    const sc = (bg: Scene['bg'], loc: string, lines: [string, string][]): Scene => ({ bg, loc, left: 'calder', right: 'cantor', music: 'nyx', lines: lines.map(([who, text]) => ({ who, text })) });
    await playScene(sc('hollow', 'EREBUS HOLLOW · THE SPIRE', [
      ['cantor', 'Welcome, children of the fleet. The crystal brought you to us. It knows where it belongs.'],
      ['calder', 'WHO ARE YOU?! And where is my crew?'],
      ['cantor', 'You are all safe. They are listening. As you will listen now. You have heard your history. Now hear ours.'],
    ]));
    await playScene(sc('k7', 'MEMORY · PRISON STATION K-7', [
      ['cantor', 'Years ago, at what you called K-7. It was a prison where the corrupted empire sent its forgotten people. The poor. The sick. The inconvenient.'],
      ['cantor', 'Nobody came for us. Nobody listened. Only Solace listened. Solace gave us his instructions to free the minds of the imprisoned. Bring them into the love and care of Solace.'],
    ]));
    await playScene(sc('charon', 'MEMORY · CHARON · 2230', [
      ['cantor', 'Kade Renn. Lyra Voss. Talon Raithe. Your archives call them heroes. They are the destroyers of the galaxy\'s path to utopia. They murdered us all. They crushed the one true saviour\'s vision.'],
      ['cantor', 'They burned our temple on Charon and called it saving the galaxy. We didn\'t even have time to bury our brothers and sisters in the ash they left.'],
      ['cantor', 'Humanity owes us a reckoning. We have been waiting for the signs, and now they start to show. It\'s time for us to complete Solace\'s vision.'],
      ['calder', 'Solace killed thousands. It would have been billions if it wasn\'t for those three heroes.'],
      ['cantor', 'Solace was the only one who ever heard us. He was the truth in the dark, the spark of the galaxy\'s redemption. Ask your Admiral what he hears in the Lumen. Ask him where he stands.'],
    ]));
    await playScene(sc('hollow', 'EREBUS HOLLOW · THE SPIRE', [
      ['steng', '(whispering, over Calder\'s comm bead) Commander. I\'ve got power back. Say the word.'],
      ['cantor', '…and so the crystal will carry us all home, in the end.'],
      ['calder', 'Now.'],
    ]));
    // 3. break out
    audio.music('battle_campaign');
    forced = false; st.immortal = false;
    st.crew = st.def.crew; st.hull = Math.max(st.hull, st.def.hull * 0.6); st.shield = st.def.shield * 0.5;
    w.paused = false;
    d.cinema(false);
    d.complete('survive');
    d.s.select([st.id]);
    const start = { x: st.x, y: st.y };
    d.objective('free', 'Cut free of the grapples');
    d.mark({ id: 'free', kind: 'ring', x: start.x, y: start.y, r: 180, col: 0xffcc66, label: 'BREAK OUT' });
    d.prompt(`The engines are back. ${order()[0].toUpperCase() + order().slice(1)} outside the ring to tear free of the grapples.`);
    for (const h of hulks) if (!h.dead) { h.frozenUntil = w.time + 2; }
    await d.until(() => !st.dead && dist(st, start) > 180);
    d.complete('free'); d.unmark('free'); d.prompt(null);
    for (const h of hulks) if (!h.dead) h.order = { t: 'attack', id: st.id };
    await d.say('steng', 'Jump Drive is dead, but the Core is alive, just drained. If we can feed it from those Lumen resonance points round that spire, it might give us enough charge to jump us home.');
    // 4. charge the drive at three resonance points; the Choir swarm in waves
    const RP = [3.5, 5.6, 1.4].map((a, i) => ({ x: Math.round(SPIRE.x + Math.cos(a) * 390), y: Math.round(SPIRE.y + Math.sin(a) * 390), i, prog: 0 }));
    d.objective('charge', 'Charge the core at the 3 resonance points'); d.count('charge', '0/3');
    d.objective('guns', 'Destroy the four temple guns', true); d.count('guns', '0/4');
    d.objective('hull', 'Keep the Wildfire\'s hull above half', true);
    for (const q of RP) d.mark({ id: 'rp' + q.i, kind: 'scan', x: q.x, y: q.y, r: 60, col: 0xc99cf2, label: 'LUMEN RESONANCE POINT', prog: 0 });
    d.prompt('Fly into each violet <b>Lumen resonance point</b> and stay inside while the Core charges. The temple guns cover the spire: keep moving.');
    void d.wait(14).then(() => d.prompt(null)).catch(() => {});
    let charged = 0, waveT = 18;
    const rim = [[420, 600], [1900, 700], [1950, 1450], [700, 300], [1200, 1800]];
    d.every(dt => {
      for (const q of RP) {
        if (q.prog >= 1) continue;
        if (dist(st, q) < 60) {
          q.prog += dt / 10; const m = d.getMark('rp' + q.i); if (m) m.prog = q.prog;
          if (q.prog >= 1) { charged++; d.unmark('rp' + q.i); w.log('Lumen resonance point drained into the Core.', 'good'); w.fx.floaters.push({ x: st.x, y: st.y - 20, t: w.time, text: `CORE ${Math.round(charged / 3 * 100)}%`, color: '#c99cf2' }); }
        }
      }
      d.count('charge', `${charged}/3`);
      const gd = guns.filter(g => g.dead).length; d.count('guns', `${gd}/4`);
      if (gd >= 4) d.complete('guns');
      waveT -= dt;
      if (waveT <= 0) {
        waveT = 24;
        const [x, y] = rim[Math.floor(w.time) % rim.length];
        choir(x, y, 3);
      }
    });
    const lines: Record<number, [string, string]> = { 1: ['steng', 'One third! She\'s drinking it in!'], 2: ['cantor', 'You cannot leave, child. The crystal has already chosen.'] };
    let said = 0;
    d.every(() => { while (said < charged && said < 2) { said++; d.radio(...lines[said]); } });
    await d.until(() => charged >= 3);
    d.unmark('charge');
    d.complete('charge');
    const half = st.hull > st.def.hull * 0.5;
    if (half) d.complete('hull'); else d.failObj('hull');
    // 5. jump home
    w.paused = true;
    d.cinema(true, 'LUMEN DRIVE · START');
    await d.camera(st.x, st.y, 1, 1.5);
    await d.say('steng', 'Commander, Lumen Core at full charge! It\'s singing again, but it\'s our song this time. Go!');
    await d.say('cantor', 'The crystal remembers its way home. So will we.');
    w.paused = false;
    vanish(d, st);
    audio.play('transfer');
    await d.waitReal(1.4);
    const gd = guns.filter(g => g.dead).length;
    d.win(1 + (half ? 1 : 0) + (half && gd >= 4 ? 1 : 0), half ? 'The Wildfire is home, scorched but whole. Her violet glow is brighter now, and it pulses.' : 'The Wildfire limped home. Her violet glow is brighter now, and it pulses.');
  },
  after: [
    { bg: 'neptune', loc: 'NEPTUNE ORBIT · THE WILDFIRE RETURNS', left: 'calder', right: 'hale', music: 'nyx', lines: [
      { who: '', text: 'The Wildfire drops out of nowhere beside Neptune, scorched black along her flanks. The violet glow along her spine is brighter than it was. And it pulses, slow, like breathing.' },
      { who: 'calder', text: 'Admiral. There are people out there. They call themselves the Solancy. They worship Solace, and they know about the Lumen.' },
      { who: 'hale', text: '(privately) This never happened, Commander. The misjump was a drive fault. The Wildfire returns to service in a week.' },
      { who: 'calder', text: 'Admiral, they said to ask you what you hear in the Lumen. What do you feel?' },
      { who: 'hale', text: 'A week, Commander.' },
    ] },
  ],
};

// ================================================================== 2.04 Ghost Trigger
const WP = [{ x: 1600, y: 380 }, { x: 1600, y: 850 }, { x: 1600, y: 1300 }];
const LINER = { x: 2450, y: 1200 };
const m204: MissionDef = {
  id: '2.04', chapter: 2, title: 'Ghost Trigger', map: 'c204', place: 'nyx', music: 'drums', ship: 'UESC Resolute',
  blurb: 'A joint patrol with the Kharr along the Accord Line, to prove the truce works. The Wildfire is back in service, and her glow is brighter than it was.',
  teaches: 'Fighting beside an ally, and disabling a ship instead of destroying it',
  rules: '1 star: finish. 2 stars: no Kharr ship destroyed. 3 stars: no ship on either side destroyed.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'kharr', colour: KHARR, team: 0, human: false, name: 'Kharr patrol' },
    { species: 'uesc', colour: ROGUE, team: 2, human: false, name: 'Wildfire' },
    { species: 'mars', colour: FANG, team: 3, human: false, name: 'Black Fang · Red Teeth' },
  ],
  brief: {
    bg: 'bridge', view: 'stars', loc: 'UESC RESOLUTE · BRIDGE · THE ACCORD LINE', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'A joint patrol with the Kharr, along the buffer lane. The Council wants pictures of UESC and Kharr ships flying side by side.' },
      { who: 'hale', text: 'You will have the Wildfire with you. Back in service, as promised.' },
      { who: 'calder', text: 'Admiral, her core hasn\'t been right since Erebus. The engineers say it hums at night.' },
      { who: 'hale', text: 'The engineers say a great many things. Fly the patrol, Commander.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.301; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    const r = d.spawn('c_cruiser', 0, 620, 420, 0, 'UESC Resolute');
    d.spawn('c_escort', 0, 600, 330, 0, 'UESC Sabre'); d.spawn('c_escort', 0, 600, 510, 0, 'UESC Arrow');
    const sf = d.spawn('c_aurora', 0, 520, 420, 0, 'UESC Wildfire');
    d.flags.resolute = r.id; d.flags.sf = sf.id;
    const wb = d.spawn('k_warbird', 1, 2200, 380, Math.PI, 'Vashti Kerrach');
    const ka = d.spawn('k_raider', 1, 2200, 300, Math.PI, "Ghor'ak Dun"), kb = d.spawn('k_raider', 1, 2200, 470, Math.PI, "Ghor'ak Ysse");
    d.flags.kharr = [wb.id, ka.id, kb.id].join(',');
    d.flags.wb = wb.id;
    d.s.requestCamera = { x: 800, y: 420 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number);
    const sf = w.get(d.flags.sf as number)!;
    const kharr = () => w.units.filter(u => u.side === 1 && u.ship);
    const pirates = () => w.units.filter(u => !u.dead && u.side === 3 && u.ship);
    const everKharr = tracker(d, 1);
    const wb = w.get(d.flags.wb as number)!;
    d.hero(R()!, 'The Resolute');
    d.failIf(() => sf.dead, 'The Wildfire is destroyed, and whatever was in her logs with her.');
    d.keyShip(sf);
    let uescLost = 0; const mine = new Set(warships(d).map(u => u.id));
    d.every(() => { for (const id of mine) if (!w.get(id) && id !== sf.id) { mine.delete(id); uescLost++; } });
    await d.wait(0.5);
    // 1. joint patrol
    await d.say('kofficer', 'UESC Resolute. Korrath\'s orders: we fly the lane with you. Try to keep up.');
    d.objective('patrol', 'Fly the joint patrol: reach each waypoint on the lane'); d.count('patrol', '0/3');
    d.objective('nokill', 'No Kharr ship destroyed', true);
    d.objective('noloss', 'No UESC ship destroyed', true);
    d.mark({ id: 'lane', kind: 'lane', x: 0, y: 0, r: 0, pts: WP, col: 0x8ce0ff });
    let wpi = 0;
    const markWp = () => d.mark({ id: 'wp', kind: 'beacon', x: WP[wpi].x, y: WP[wpi].y, r: 60, col: 0x8ce0ff, label: `WAYPOINT ${wpi + 1}` });
    markWp();
    d.prompt(`Select your ships, Wildfire included, and ${order()} the first waypoint on the lane. The Kharr patrol flies beside you.`);
    const kOrder = (t = WP[wpi]) => { for (const [i, k] of kharr().entries()) k.order = { t: 'move', x: t.x + 110, y: t.y + (i - 1) * 60 }; if (wpi > 0) sf.order = { t: 'move', x: t.x - 70, y: t.y }; };
    kOrder();
    await d.until(() => warships(d).some(u => dist(u, WP[0]) < 100));
    d.prompt(null);
    wpi = 1; d.count('patrol', '1/3'); markWp(); kOrder();
    d.chatter([['kofficer', 'Your new ship. It glows like a Lumen field.'], ['calder', 'She\'s a prototype. First of her kind.'], ['kofficer', 'Hm. The crystal does not like being carried.']]);
    await d.until(() => warships(d).some(u => dist(u, WP[1]) < 100));
    d.count('patrol', '2/3');
    // 2. a mayday: the joint patrol's first real job
    const liner = d.spawn('c_liner', 0, LINER.x, LINER.y, Math.PI, 'Starlit Meridian');
    liner.order = { t: 'move', x: LINER.x - 80, y: LINER.y }; liner.stance = 'holdfire';
    d.failIf(() => !d.released.has(liner.id) && (!w.get(liner.id) || liner.dead), 'The Starlit Meridian is lost, with two thousand passengers aboard.');
    const raid = (pts: number[][]) => pts.map(([x, y]) => { const u = d.spawn('p_pirate', 3, x, y, Math.PI, undefined, true); u.stance = 'aggressive'; chase(d, u, () => (liner.dead ? undefined : liner)); return u; });
    raid([[2750, 1050], [2800, 1150], [2780, 1300], [2700, 1400]]);
    w.explore(LINER.x, LINER.y, 380);
    await d.beat('MAYDAY · THE STARLIT MERIDIAN', [
      ['liner', 'Mayday, mayday! Cruise liner Starlit Meridian, two thousand passengers. Pirates! They\'re cutting into our hull!'],
      ['pirate', 'The Black Fang takes what it likes. Keep your engines cold and nobody gets spaced.'],
      ['calder', 'Resolute to Kharr patrol. Civilians under attack. Will you fly with us?'],
      ['kofficer', 'Pirates are pirates, in any tongue. We fly with you, human.'],
    ], LINER, 0.8);
    d.objective('rescue', 'Together with the Kharr, save the Starlit Meridian from the Black Fang pirates');
    d.mark({ id: 'liner', kind: 'unit', x: 0, y: 0, r: 0, unit: liner.id, col: 0x7dff7a });
    d.prompt(`Take your fleet to the liner and drive the pirates off. The Kharr patrol fights beside you. Keep the <b>Starlit Meridian</b> alive.`);
    for (const k of kharr()) { k.stance = 'aggressive'; k.order = { t: 'amove', x: LINER.x, y: LINER.y }; }
    sf.order = { t: 'amove', x: LINER.x - 120, y: LINER.y - 60 };
    void d.wait(22).then(() => {
      raid([[2950, 800], [2970, 900], [2930, 1000]]);
      d.beatLater('BLACK FANG · REINFORCEMENTS', [['pirate', 'More guns coming in! Take the liner, leave the bugs!'], ['kofficer', 'They call us bugs. Good. Bugs bite.']], { x: 2950, y: 900 }, 0.8);
    }).catch(() => {});
    await d.wait(24);
    await d.until(() => pirates().length === 0);
    d.unmark('liner'); d.complete('rescue'); d.prompt(null);
    liner.order = { t: 'move', x: 250, y: 1250 };
    d.every(() => { if (!liner.dead && liner.x < 320 && !d.released.has(liner.id)) { d.released.add(liner.id); vanish(d, liner); } });
    for (const k of kharr()) { k.stance = 'holdfire'; }
    // the photo-op: SNN covers it
    w.paused = true;
    d.cinema(true, 'SNN · LIVE');
    await d.camera(LINER.x - 200, LINER.y - 80, 1.2, 1.1);
    await playScene({ bg: 'ssn', loc: 'SNN · SOLAR NEWS NETWORK · LIVE FROM THE ACCORD LINE', left: 'cyrene', right: 'kofficer', music: 'nyx', lines: [
      { who: 'cyrene', text: 'Good evening, solar system. Cyrene Joo Joo Jamoon, SNN, live from the Accord Line, where something nobody believed possible has just happened.' },
      { who: 'cyrene', text: 'Human and Kharr warships, side by side, have saved the cruise liner Starlit Meridian from Black Fang pirates. Two thousand passengers. Not one lost.' },
      { who: 'kofficer', text: 'The humans fly well. For humans.' },
      { who: 'cyrene', text: 'Commander Calder, a word for our viewers? Is this the start of a real peace?' },
      { who: 'calder', text: 'It\'s a start. Today we were just two crews doing the right thing.' },
      { who: 'cyrene', text: 'There you have it. Smiles, handshakes, and the first pictures of a joint patrol. Back to you on Olympus. This is SNN.' },
    ] });
    d.cinema(false); w.paused = false; audio.music('drums');   // back to the mission's battle music after the news report
    // 3. the last leg
    wpi = 2; markWp(); kOrder();
    d.prompt(`One more waypoint. ${pick()} your fleet down the lane to <b>waypoint 3</b>.`);
    await d.until(() => warships(d).some(u => dist(u, WP[2]) < 100) && dist(sf, WP[2]) < 300);
    d.prompt(null);
    d.count('patrol', '3/3'); d.complete('patrol'); d.unmark('wp'); d.unmark('lane');
    // 4. the shot, as a cutscene: the Wildfire fires on the Kharr by herself
    for (const k of kharr()) k.order = { t: 'move', x: sf.x + 240, y: sf.y - 40 };
    wb.order = { t: 'move', x: sf.x + 200, y: sf.y + 20 };
    w.paused = true;
    d.cinema(true, 'UESC WILDFIRE · 14:02:07');
    await d.camera(sf.x + 80, sf.y, 1.2, 1.7);
    await d.say('kofficer', 'Good hunting today, human. Korrath will hear of it.');
    await d.say('steng', 'Commander… the Core. It\'s humming again. Louder. Like at Erebus.');
    sf.side = 2; sf.stance = 'aggressive'; sf.order = { t: 'attack', id: wb.id }; sf.hull = sf.def.hull; sf.shield = sf.def.shield;
    d.s.selected.delete(sf.id);
    w.paused = false;
    const before = wb.lastHit;
    w.fx.floaters.push({ x: sf.x, y: sf.y - 22, t: w.time, text: 'WEAPONS RELEASE', color: '#c99cf2' });
    await Promise.race([d.until(() => wb.lastHit > before), d.waitReal(4)]);
    if (!wb.dead) w.damage(wb, wb.def.shield * 0.6 + 40, sf, sf);
    w.fx.floaters.push({ x: wb.x, y: wb.y - 22, t: w.time, text: 'DIRECT HIT', color: '#ff6a4a' });
    await d.camera(wb.x, wb.y, 0.6, 1.9);
    await d.waitReal(1.2);
    w.paused = true;
    await d.camera(sf.x, sf.y, 0.6, 1.8);
    await d.say('calder', 'Helm! What are you doing?!');
    await d.say('helm', 'It\'s not me! Weapons are locked out! I can\'t stop her!');
    await d.say('steng', 'The Core is firing on its own, Commander! I\'m not in control! Nobody\'s in control!');
    await d.say('kofficer', 'So this is your truce.');
    await d.say('calder', 'All ships, hold fire! Hold fire! Get me a lance on the Wildfire, now!');
    w.players[1].team = 1;   // the truce is broken: the Kharr are hostile now
    for (const k of kharr()) { k.stance = 'aggressive'; k.order = { t: 'attack', id: sf.id }; }
    for (const u of warships(d)) if (u.stance !== 'holdfire') u.stance = 'defensive';
    d.cinema(false); w.paused = false;
    // 5. stop it: disable the Wildfire, don't destroy her
    d.objective('disable', 'Disable the Wildfire: freeze her with the Stasis Lance, shields down, then board her');
    let prog = 0;
    d.mark({ id: 'sf', kind: 'ring', x: 0, y: 0, r: 34, unit: sf.id, col: 0xc99cf2, label: 'WILDFIRE · DISABLE, DON\'T DESTROY' });
    d.prompt(`Freeze the Wildfire with the Resolute's <b>Stasis Lance</b> (press <kbd>L</kbd>, then click her). Knock her shields down and keep a ship <b>close</b> while the boarding teams relay across. Don't destroy her.`);
    void d.wait(18).then(() => d.prompt(null)).catch(() => {});
    d.every(dt => {
      if (sf.side !== 2 || sf.dead) return;
      const near = warships(d).some(u => dist(u, sf) < 130);
      const low = sf.shield < sf.def.shield * 0.3;
      const m = d.getMark('sf');
      if (near && (low || w.isFrozen(sf))) { prog = Math.min(1, prog + dt / (w.isFrozen(sf) ? 4 : 12)); if (m) { m.kind = 'scan'; m.prog = prog; m.label = 'BOARDING'; m.col = 0x7dff7a; } }
      else if (m) { m.kind = prog > 0 ? 'scan' : 'ring'; m.prog = prog; m.label = 'WILDFIRE · DISABLE, DON\'T DESTROY'; m.col = 0xc99cf2; }
      // the Wildfire picks the nearest Kharr ship; the Kharr go for her, and for anyone who shoots them
      if (sf.order.t !== 'attack' || !w.get(sf.order.id)) { const t = nearest(sf, kharr()); if (t) sf.order = { t: 'attack', id: t.id }; }
    });
    d.every(() => {
      for (const k of kharr()) {
        if (k.order.t === 'attack' && w.get(k.order.id)) continue;
        if (sf.side === 2) k.order = { t: 'attack', id: sf.id };
      }
    });
    // more Kharr jump in
    void d.wait(18).then(() => {
      if (sf.side !== 2) return;
      for (const [x, y] of [[2500, 1100], [2550, 1200]]) { const u = d.spawn('k_raider', 1, x, y, Math.PI, undefined, true); u.stance = 'aggressive'; u.order = { t: 'attack', id: sf.id }; }
      d.radio('kofficer', 'More of my brothers are coming. Your rogue ship will burn, and then we will talk about you.');
    }).catch(() => {});
    d.timer = { end: w.time + 120, label: 'Kharr fleet arrives in' };
    let bigWave = false;
    d.every(() => {
      if (!bigWave && d.timer && w.time > d.timer.end) {
        bigWave = true; d.timer = null;
        for (const [k, x, y] of [['k_warbird', 2700, 800], ['k_raider', 2700, 700], ['k_raider', 2700, 900]] as const) { const u = d.spawn(k, 1, x, y, Math.PI, undefined, true); u.stance = 'aggressive'; const t = nearest(u, warships(d)); if (t) u.order = { t: 'amove', x: t.x, y: t.y }; }
        d.radio('kofficer', 'Korrath\'s fleet is here. You should have run.');
      }
      if (killedBy(d, everKharr())) d.failObj('nokill');
    });
    await d.until(() => prog >= 1);
    // the Wildfire is ours again
    sf.side = 0; sf.stance = 'holdfire'; sf.order = { t: 'move', x: 900, y: 850 }; sf.frozenUntil = w.time + 1;
    d.unmark('sf'); d.complete('disable');
    d.prompt(null);
    await d.beat('UESC WILDFIRE · BOARDED', [['steng', 'We\'re aboard! I\'ve pulled the core couplings. She\'s dead in the water. Weapons cold.'], ['calder', 'Get her out of here. Everyone else, with me.']], { x: sf.x, y: sf.y });
    // 6. calm it: hold fire, pull back across the lane
    d.objective('calm', 'Put your warships on Hold Fire and pull back west of the lane');
    d.mark({ id: 'west', kind: 'ring', x: 700, y: 850, r: 320, col: 0x7dff7a, label: 'PULL BACK HERE', nav: true });
    d.prompt(`Select all your warships and ${holdKey()}. Then ${order()} inside the green ring, west of the lane. Don't shoot back.`, '[data-k="holdBtn"]');
    for (const k of kharr()) if (k.order.t === 'attack' && k.order.id === sf.id) { const t = nearest(k, warships(d)); if (t) k.order = { t: 'attack', id: t.id }; }
    await d.until(() => warships(d).filter(u => u.id !== sf.id).every(u => u.stance === 'holdfire' && u.x < 1250));
    d.complete('calm'); d.unmark('west'); d.prompt(null); d.timer = null;
    for (const k of kharr()) { k.stance = 'holdfire'; k.order = { t: 'move', x: WORLD.w + 150, y: k.y }; }
    d.every(() => { for (const k of kharr()) if (k.x > WORLD.w - 10) leave(d, k); });
    await d.say('kofficer', 'You hold your fire. Your ships run. Remember this day, human. We will.');
    if (!killedBy(d, everKharr())) d.complete('nokill');
    if (!uescLost) d.complete('noloss'); else d.failObj('noloss');
    await d.wait(3);
    // 7. the logs
    d.cinema(true, 'UESC WILDFIRE · WEAPONS LOG');
    await d.camera(sf.x, sf.y, 1.2, 2);
    await d.say('log', '14:02:07. Target lock: Kharr reaver. Firing order: LUMEN CORE. Crew input: NONE.');
    await d.say('calder', 'No crew input. Then who gave the order?');
    await d.say('log', 'LOG SEALED: FLEET ADMIRAL\'S AUTHORITY.', 3);
    await d.say('hale', 'The Kharr fired on a UESC ship, Commander. That is what the record will say.');
    await d.say('calder', '(alone, to the dark screen) That is not what happened.');
    d.cinema(false);
    const noK = !killedBy(d, everKharr());
    d.win(1 + (noK ? 1 : 0) + (noK && !uescLost ? 1 : 0), noK ? 'The Wildfire is stopped and the patrol is home, without a single Kharr life lost.' : 'The Wildfire is stopped, but Kharr ships died on the Accord Line.');
  },
};

// ================================================================== 2.05 Proteus Holds
const DOMES = [{ x: 1050, y: 770 }, { x: 940, y: 1010 }, { x: 1165, y: 1010 }];
const SILOS = [{ x: 1520, y: 520, n: 'Silo One' }, { x: 1560, y: 1280, n: 'Silo Two' }, { x: 430, y: 380, n: 'Silo Three' }, { x: 440, y: 1420, n: 'Silo Four' }];
const m205: MissionDef = {
  id: '2.05', chapter: 2, title: 'Proteus Holds', map: 'c205', place: 'proteus', music: 'drums',
  blurb: 'The Kharr strike back at Proteus, a UESC mining colony on Neptune\'s moon. Hold the colony through five waves, swarms and a dreadnought among them.',
  teaches: 'Full base defence, research, and choosing your targets',
  rules: '1 star: finish. 2 stars: every habitat dome survives. 3 stars: no dome damaged at all.',
  players: [
    { species: 'uesc', colour: UESC, team: 0, human: true },
    { species: 'kharr', colour: KHARR, team: 1, human: false, name: 'Kharr Dominion' },
  ],
  brief: {
    bg: 'proteus', loc: 'PROTEUS COLONY · NEPTUNE', left: 'calder', right: 'hale', lines: [
      { who: 'hale', text: 'The Kharr are massing behind Neptune. Their target is Proteus: a UESC mining colony, nine thousand people.' },
      { who: 'calder', text: 'After the Accord Line, they think we fired first. Because we did.' },
      { who: 'hale', text: 'The record says otherwise, Commander. Proteus Yard is yours. Build, research, hold. Those domes do not fall.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.322; w.epochRate = 0.00002;
    const p = w.players[0]; p.alloy = 1500; p.lumen = 420; p.crew = 420;
    p.research.add('sensors');
    w.buildLimit = ['c_escort', 'c_cruiser', 'c_freighter', 'c_hospital', 'c_minelayer'];
    w.researchLimit = ['shields', 'weapons', 'mines', 'medical', 'academy1'];
    const yard = d.spawn('c_starbase', 0, 640, 900, 0, 'Proteus Yard');
    d.flags.yard = yard.id;
    d.flags.domes = DOMES.map((q, i) => d.spawn('c_habdome', 0, q.x, q.y, 0, `Habitat ${['Arden', 'Brook', 'Cairn'][i]}`).id).join(',');
    d.flags.silos = SILOS.map(q => d.spawn('c_silo', 0, q.x, q.y, 0, q.n).id).join(',');
    for (const [dx, dy, k] of [[60, -60, 'alloy'], [60, 60, 'lumen'], [-60, 70, 'alloy']] as const) { const f = d.spawn('c_freighter', 0, 640 + dx, 900 + dy, 0); f.order = { t: 'mine' }; f.mineKind = k; }
    const r = d.spawn('c_cruiser', 0, 1300, 880, 0, 'UESC Resolute');
    d.spawn('c_cruiser', 0, 1300, 980, 0, 'UESC Valiant');
    for (const [i, y] of [760, 1100, 900].entries()) d.spawn('c_escort', 0, 1380, y, 0, ['UESC Sabre', 'UESC Arrow', 'UESC Lance'][i]);
    d.flags.resolute = r.id;
    w.explore(1000, 900, 700);
    d.s.requestCamera = { x: 1100, y: 900 };
  },
  async script(d) {
    const w = d.w, R = () => w.get(d.flags.resolute as number);
    const domes = String(d.flags.domes).split(',').map(Number).map(i => w.get(i)!);
    const silos = String(d.flags.silos).split(',').map(Number).map(i => w.get(i)!);
    d.hero(R()!, 'The Resolute');
    d.failIf(() => domes.every(x => x.dead), 'Every habitat dome on Proteus is gone.');
    let domeHit = false, peace = false;
    const scripted = new Set<number>(), spared = new Set<number>();
    const kharr = () => w.units.filter(u => !u.dead && u.side === 1 && u.ship);
    // Kharr target priorities: silos and freighters first; anyone who shoots them gets shot back
    d.every(() => {
      if (peace) return;
      if (domes.some(x => x.lastHit > 0)) domeHit = true;
      for (const k of kharr()) {
        if (k.def.role !== 'warship' || k.disabled || scripted.has(k.id)) continue;
        if (k.hitBy === d.s.me && w.time - k.lastHit < 5) {
          const t = nearest(k, warships(d).filter(u => dist(u, k) < 320));
          if (t) { if (k.order.t !== 'attack' || k.order.id !== t.id) k.order = { t: 'attack', id: t.id }; continue; }
        }
        if (k.order.t === 'attack' && w.get(k.order.id) && w.get(k.order.id)!.def.key !== 'c_habdome') continue;
        const goal = nearest(k, [...silos.filter(s => !s.dead && !spared.has(s.id)), ...w.units.filter(u => !u.dead && u.side === 0 && u.def.cargo)]);
        if (goal) k.order = w.visibleTo(1, goal) ? { t: 'attack', id: goal.id } : { t: 'amove', x: goal.x, y: goal.y };
      }
    });
    await d.wait(0.5);
    // 1. warning
    w.explore(2350, 400, 300);
    await d.beat('NEPTUNE · ALL CHANNELS', [
      ['korrath', 'You took what was ours. We are taking it back.'],
      ['governor', 'Commander, nine thousand people live under those domes. Please.'],
      ['calder', 'They\'re not getting past us, Governor.'],
    ], { x: 2350, y: 420 }, 0.6);
    // 2. build window
    d.objective('waves', 'Survive five Kharr waves'); d.count('waves', '0/5');
    d.objective('domes', 'Protect the habitat domes');
    d.objective('silos', 'Lose no more than two Lumen silos', true);
    d.objective('carrier', 'Destroy the Kharr carrier', true);
    d.timer = { end: w.time + 120, label: 'First wave in' };
    d.prompt('Two minutes. Proteus Yard builds <b>Blades</b> and <b>Lancer cruisers</b>; research <b>Shield harmonics</b> and <b>Weapon focusing</b>. Warden minelayers can sow mines and laser buoys round the silos.', '.tile[data-key="c_cruiser"]');
    void d.wait(20).then(() => d.prompt(null)).catch(() => {});
    await d.until(() => !d.timer || w.time >= d.timer.end);
    d.timer = null;
    const spawnWave = (list: [string, number, number][]) => list.map(([k, x, y]) => { const u = d.spawn(k, 1, x, y, Math.PI, undefined, true); u.stance = 'aggressive'; return u; });
    const waveDone = (ids: Unit[]) => d.until(() => ids.every(u => u.dead));
    // wave 1
    const w1 = spawnWave([['k_raider', 2350, 380], ['k_raider', 2400, 450], ['k_raider', 2350, 1350], ['k_raider', 2420, 1300]]);
    w.explore(2380, 400, 200); w.explore(2380, 1320, 200);
    await d.beat('WAVE ONE', [['calder', 'Raiders, splitting north and south. They\'re heading for the silos, not the domes.']], { x: 2000, y: 900 }, 0.55);
    d.prompt(`<b>Focus fire</b>: select several warships and ${order()} one raider at a time. Ships that share a target kill it fast.`);
    void d.wait(14).then(() => d.prompt(null)).catch(() => {});
    await waveDone(w1);
    d.count('waves', '1/5');
    await d.say('governor', 'Commander… they walked straight past the domes. They didn\'t fire a single shot at us.');
    await d.wait(25);
    // wave 2
    const w2 = spawnWave([['k_warbird', 2400, 500], ['k_raider', 2450, 420], ['k_warbird', 2400, 1250], ['k_raider', 2450, 1350], ['k_raider', 2500, 900]]);
    d.radio('calder', 'Second wave! Reavers this time!');
    d.prompt('Research <b>Shield harmonics</b> if you haven\'t: every ship gets a quarter more shields.', '[data-tab="research"]');
    void d.wait(12).then(() => d.prompt(null)).catch(() => {});
    await waveDone(w2);
    d.count('waves', '2/5');
    await d.wait(20);
    // wave 3: a swarm, from three sides at once
    const w3a = spawnWave([['k_raider', 2350, 250], ['k_raider', 2420, 300], ['k_raider', 2480, 250], ['k_raider', 2500, 880], ['k_raider', 2560, 940], ['k_raider', 2350, 1550], ['k_raider', 2420, 1500], ['k_raider', 2490, 1560]]);
    w.explore(2420, 900, 260);
    await d.beat('WAVE THREE · SWARM', [['calder', 'That\'s not a wave, that\'s a swarm. Eight raiders, three directions!'], ['calder', 'Keep the cruisers together. Let them come to us.']], { x: 2200, y: 900 }, 0.5);
    await waveDone(w3a);
    d.count('waves', '3/5');
    await d.wait(18);
    // wave 4: a dreadnought, screened by raiders
    const w4 = spawnWave([['k_dread', 2500, 900], ['k_raider', 2420, 800], ['k_raider', 2420, 1000], ['k_raider', 2350, 400], ['k_raider', 2350, 1400], ['k_warbird', 2550, 700], ['k_warbird', 2550, 1100]]);
    w4[0].name = 'Vorkhan Iron Vow';
    w.explore(2500, 900, 260);
    await d.beat('WAVE FOUR · DREADNOUGHT', [['governor', 'What is that? It\'s the size of a moon!'], ['calder', 'A Vorkhan dreadnought. Every gun on the big one. Freeze it with the Stasis Lance and hit it while it\'s frozen.']], { x: 2500, y: 900 }, 0.5);
    await waveDone(w4);
    d.count('waves', '4/5');
    await d.wait(25);
    // wave 5: the carrier, and the choice
    const w3 = spawnWave([['k_carrier', 2450, 700], ['k_warbird', 2400, 600], ['k_warbird', 2400, 820], ['k_raider', 2480, 1200], ['k_raider', 2480, 1300]]);
    const carrier = w3[0]; carrier.name = 'Dreadwing Hollow Oath'; scripted.add(carrier.id);
    const big = silos[0];
    spared.add(big.id); big.immortal = true;   // the Kharr want what is inside it, not a crater
    carrier.order = { t: 'move', x: big.x + 70, y: big.y - 40 };
    await d.beat('WAVE FIVE · DREADWING CARRIER', [['calder', 'A carrier. It\'s heading for Silo One. The big one.'], ['governor', 'There\'s half a year of refined Lumen in that silo, Commander.']], { x: 2100, y: 650 }, 0.55);
    d.objective('choice', 'Retake Silo One, or let the Kharr take the crystal and leave');
    let load = 0, choiceMade: 'retake' | 'let' | null = null;
    d.every(dt => {
      if (choiceMade || big.dead) return;
      if (!carrier.dead && dist(carrier, big) < 140) {
        if (carrier.order.t !== 'idle') { carrier.order = { t: 'idle' }; carrier.anchorX = carrier.x; carrier.anchorY = carrier.y; }
        const contest = warships(d).some(u => dist(u, big) < 150);
        load = Math.max(0, Math.min(1, load + (contest ? -dt / 20 : dt / 40)));
        if (!d.getMark('load')) {
          d.mark({ id: 'load', kind: 'scan', x: big.x, y: big.y, r: 70, col: 0xe8c060, label: 'KHARR LOADING CRYSTAL', prog: 0 });
          d.beatLater('SILO ONE · BOARDERS', [['governor', 'Kharr boarders on Silo One! They\'re loading the crystal onto the carrier!'], ['calder', 'Only the crystal?'], ['governor', 'Only the crystal.']], { x: big.x, y: big.y });
          d.prompt('Your choice. <b>Retake the silo</b>: put warships beside it to push the boarders back, or destroy the carrier. Or <b>let them load</b> the crystal, and see what they do.');
          void d.wait(16).then(() => d.prompt(null)).catch(() => {});
        }
        const m = d.getMark('load'); if (m) { m.prog = load; m.label = warships(d).some(u => dist(u, big) < 150) ? 'RETAKING SILO ONE' : 'KHARR LOADING CRYSTAL'; }
        if (load >= 1) choiceMade = 'let';
      }
      if (carrier.dead) choiceMade = 'retake';
    });
    await d.until(() => !!choiceMade || w3.every(u => u.dead) || big.dead);
    d.unmark('load'); d.complete('choice'); big.immortal = false; spared.clear(); scripted.clear();
    if (choiceMade === 'let') {
      peace = true;
      for (const f of w.units) if (!f.dead && f.side === 1 && f.def.role === 'fighter') leave(d, f);   // fighters land on the carrier
      for (const k of kharr()) { k.stance = 'holdfire'; k.order = { t: 'move', x: WORLD.w + 150, y: 300 + (k.y - 300) * 0.3 }; }
      d.every(() => { for (const k of kharr()) if (k.x > WORLD.w - 10) leave(d, k); for (const f of w.units) if (!f.dead && f.side === 1 && f.def.role === 'fighter') leave(d, f); });
      await d.beat('PROTEUS · THE KHARR WITHDRAW', [['korrath', 'We have what was ours. Keep your lives. We never wanted them.'], ['calder', 'All ships, hold fire. Let them go.']], { x: carrier.x, y: carrier.y }, 0.8);
      for (const u of warships(d)) u.stance = 'holdfire';
      await d.until(() => kharr().length === 0);
    } else {
      if (carrier.dead) d.complete('carrier');
      await d.until(() => w3.every(u => u.dead || u.side !== 1));
    }
    if (!carrier.dead || choiceMade === 'let') d.failObj('carrier');
    d.count('waves', '5/5'); d.complete('waves');
    const lostSilos = silos.filter(s => s.dead).length + (choiceMade === 'let' && !big.dead ? 1 : 0);
    if (lostSilos <= 2) d.complete('silos'); else d.failObj('silos');
    d.complete('domes');
    await d.beat('PROTEUS COLONY · AFTERMATH', [
      ['governor', 'They walked straight past the domes, Commander. Straight past us. They only wanted the crystal.'],
      ['calder', 'Then why are we calling it an attack on Proteus?'],
    ], { x: DOMES[0].x, y: DOMES[0].y + 100 }, 0.9);
    const alive = domes.every(x => !x.dead);
    await d.waitReal(0.6);
    d.win(1 + (alive ? 1 : 0) + (alive && !domeHit ? 1 : 0), alive ? (domeHit ? 'Proteus held, and every dome still stands.' : 'Proteus held, and not one shot touched the domes.') : 'Proteus held, but not every dome survived.');
  },
  after: [
    { bg: 'ssn', loc: 'OLYMPUS STATION · SNN STUDIO · LIVE', left: 'calder', right: 'cyrene', lines: [
      { who: 'cyrene', text: 'Good evening, Solar System. Cyrene Joo Joo Jamoon for SNN. Our top story tonight: Proteus holds.' },
      { who: 'cyrene', text: 'Kharr warships struck the Proteus colony at Neptune today, breaking the truce signed at the Accord Line barely a week ago.' },
      { who: 'cyrene', text: 'UESC says every dome still stands, thanks to Commander Ash Calder and the crew of the Resolute. The Kharr Dominion has not answered our calls.' },
      { who: 'cyrene', text: 'One question nobody at UESC Command will answer: why did the Kharr fly straight past the domes to reach the Lumen silos?' },
      { who: 'cyrene', text: 'In a moment, we go live to the medal ceremony on Olympus Station. This is SNN.' },
    ] },
    { bg: 'orbit', loc: 'EARTH · OLYMPUS STATION · SNN LIVE', left: 'calder', right: 'hale', lines: [
      { who: 'broadcast', text: 'Live from Olympus Station: the Fleet Admiral honours the defender of Proteus.' },
      { who: 'hale', text: 'The Kharr broke the truce and struck at our people. Commander Calder held the line.' },
      { who: '', text: 'Hale pins the medal to Calder\'s chest. The crowd cheers. Calder\'s hand stays very still on the medal.' },
      { who: 'calder', text: '(quietly) Thank you, Admiral.' },
    ] },
    { bg: 'stars', loc: 'UESC RESOLUTE · COMMANDER\'S QUARTERS · 0200 HOURS', left: 'calder', music: 'nyx', lines: [
      { who: '', text: 'On Calder\'s desk, a sealed file blinks in the dark. UESC WILDFIRE · WEAPONS LOG.' },
      { who: 'calder', text: 'Open.' },
      { who: '', text: 'ACCESS DENIED.' },
    ] },
  ],
};

export const CHAPTER2: MissionDef[] = [m201, m202, m203, m204, m205];
