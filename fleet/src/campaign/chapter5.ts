// Chapter 5: Echoes Remain. The Black Fang: Kade Renn, Nico Ferras and Talon Raithe on the Marauder's Blade.
// Five missions that each play in their own way: a heist in disguise (5.01), 1.01 seen from the raiders' side in a fight
// nobody could win (5.02), a siege where the prisoner fights back (5.03), Port Helios on foot (5.04) and Lyra's run
// through the Grindstone, steered by hand (5.05). Dr Virell has served the Solancy all along; only the last scene says so.
import { audio } from '../audio/audio';
import { DEFS, NEUTRAL } from '../game/data';
import type { Unit } from '../game/World';
import type { Scene } from './ui';
import { leave, scatter, chase, type MissionDef } from './missions';
import { FANG, UESC, BELT, BF, dist, nearest, units, later, tip } from './chapter5lib';
import { m503 } from './chapter5b';
import { m504 } from './chapter5d';
import { m505 } from './chapter5c';

// ================================================================== 5.01 False Colours
const HOLE = { x: 210, y: 190 };
const LANE_Y = 830, SPEED = 13;
const PAPERS: [string, string][] = [['Name', 'Honest Margin'], ['Home port', 'Vesta Rock'], ['Cargo', 'Turnips'], ['Crew', 'Four'], ['Built', '2180'], ['Running', 'Eleven days late'], ['Because of', 'A cracked pump']];
const CHECKS: [string, string[], number][] = [
  ['Honest Margin, confirm your cargo.', ['Turnips', 'Machine parts', 'Medical supplies'], 0],
  ['Honest Margin, what is your home port?', ['Ceres Waystation', 'Vesta Rock', 'Port Helios'], 1],
  ['Honest Margin, how many crew aboard?', ['Two', 'Eleven', 'Four'], 2],
  ['Honest Margin, you are running late. What held you up?', ['A cracked pump', 'Pirates', 'Customs'], 0],
  ['Honest Margin, she looks her age. When was she built?', ['2210', '2180', '2231'], 1],
];
const m501: MissionDef = {
  id: '5.01', chapter: 5, title: 'False Colours', map: 'c501', place: 'ceres', ship: 'Marauder\'s Blade', music: 'ambient',
  blurb: 'Talon needs a piece of Lumen, and UESC counts every crate. Borrow a hauler\'s name, join a guarded convoy, lift crate forty-one and be gone before anyone counts again.',
  teaches: 'Flying in disguise, holding your place in a convoy and answering a code check',
  rules: '1 star: reach Helmet Hole with the crystal. 2 stars: never give two wrong answers. 3 stars: that, and the disguise never drops.',
  players: [
    { species: 'fang', colour: FANG, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC Lumen convoy' },
    { species: 'mars', colour: BELT, team: 0, human: false, name: 'Independent haulers' },
  ],
  brief: {
    bg: 'helmet', loc: 'HELMET HOLE · THE BACK ROOM', left: 'xenk', right: 'kade', lines: [
      { who: 'xenk', text: 'That\'s all of it. Every second from Helix. Listen to the bit at the end.' },
      { who: 'cantor', text: '(recording) Sleep now, little ships. Your work is done.' },
      { who: 'kade', text: 'Talon? You\'ve gone a funny colour, kid.' },
      { who: 'talon', text: 'It isn\'t him singing that worries me. It\'s what\'s humming along.' },
      { who: 'kade', text: 'No. We burned him. I was there. I brought the explosives.' },
      { who: 'talon', text: 'Then prove me wrong. I need to be in a room with a piece of Lumen. A real one.' },
      { who: 'nico', text: 'UESC counts every crate. You can\'t buy one, and you can\'t borrow one. So I suppose we\'re stealing one. What a shame.' },
      { who: 'virell', text: '(on screen) Talon wrote to me. If he is right, I can prove it. A convoy crosses the Belt tomorrow. I would like crate forty-one, please.' },
      { who: 'kade', text: 'Forty-one. That\'s very exact, Doctor.' },
      { who: 'virell', text: 'I am a very exact person, Mr Renn.' },
    ],
  },
  after: [{
    bg: 'hold', loc: 'THE HOLD OF THE MARAUDER\'S BLADE', left: 'talon', right: 'kade', lines: [
      { who: 'talon', text: 'It\'s asleep. Mostly.' },
      { who: 'kade', text: 'Mostly?' },
      { who: 'talon', text: 'It knows my name.' },
    ],
  }],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.521; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = BF; w.players[1].team = 0;   // nobody shoots while the disguise holds
    const b = d.spawn('f_blade', 0, 3180, 1230, Math.PI, 'Marauder\'s Blade'); b.stance = 'holdfire'; d.flags.blade = b.id;
    const slow = (u: Unit, speed: number) => { u.def = { ...u.def, speed }; };
    d.flags.conv = Array.from({ length: 6 }, (_, i) => { const u = d.spawn('c_convoy', 1, 2480 + i * 92, LANE_Y + (i % 2 ? 26 : -26), Math.PI, ['Dawnward', 'Candle Bright', 'Early Riser', 'Lamplighter', 'Morning Ration', 'Second Sunrise'][i]); slow(u, SPEED); u.order = { t: 'move', x: 60, y: u.y }; return u.id; }).join(',');
    const lan = d.spawn('c_cruiser', 1, 2380, LANE_Y, Math.PI, 'UESC Steadfast'); slow(lan, SPEED); lan.order = { t: 'move', x: 60, y: LANE_Y }; lan.stance = 'holdfire'; d.flags.lancer = lan.id;
    d.flags.inter = [[2600, LANE_Y - 190, 'UESC Heron'], [2800, LANE_Y + 190, 'UESC Egret'], [2500, LANE_Y + 190, 'UESC Bittern']].map(([x, y, n]) => { const u = d.spawn('c_escort', 1, x as number, y as number, Math.PI, n as string); u.stance = 'holdfire'; return u.id; }).join(',');
    const m = d.spawn('c_freighter', 2, 2860, 1240, 2.6, 'Honest Margin'); slow(m, 9); m.stance = 'holdfire'; m.order = { t: 'move', x: 1700, y: 1330 }; d.flags.donor = m.id;
    const q = d.spawn('m_freighter', 2, 2330, 1110, Math.PI, 'Patient Hand'); slow(q, 8); q.stance = 'holdfire'; q.order = { t: 'move', x: 1300, y: 1060 }; d.flags.spare = q.id;
    w.explore(3100, 1200, 420); w.explore(HOLE.x, HOLE.y, 160);
    d.s.requestCamera = { x: 3050, y: 1180 };
  },
  async script(d) {
    const w = d.w, me = d.s.me, blade = w.get(d.flags.blade as number)!, conv = units(d, 'conv'), inter = units(d, 'inter');
    const lancer = w.get(d.flags.lancer as number)!, donor = w.get(d.flags.donor as number)!, spare = w.get(d.flags.spare as number)!;
    const real = blade.def, target = conv[3];
    d.hero(blade, 'The Marauder\'s Blade', 'The Marauder\'s Blade is lost, and the crystal with her.');
    let disguised = false, exposed = false, spares = 0, wrong = 0, checking = false, lifted = false, counted = false;
    const alive = (us: Unit[]) => us.filter(u => !u.dead);
    const escorts = () => alive([lancer, ...inter]).filter(u => !d.released.has(u.id));
    // ---- the disguise drops: it becomes a chase
    const expose = (why: [string, string][]) => {
      if (exposed) return; exposed = true;
      blade.def = real; blade.name = 'Marauder\'s Blade'; d.ui.panel(null); d.unmark('slot');
      w.players[1].team = 1; blade.stance = 'aggressive'; d.failObj('hidden');
      audio.music('drums');
      for (const u of escorts()) { u.def = DEFS[u.def.key]; u.stance = 'aggressive'; chase(d, u, () => blade); }
      for (const c of alive(conv)) { c.order = { t: 'idle' }; c.anchorX = c.x; c.anchorY = c.y; }
      const y0 = Math.max(330, blade.y - 330);
      for (const [dx, n] of [[-120, 'Loose Change'], [-60, 'Bad Penny']] as const) { const r = d.spawn('f_snapjaw', 0, blade.x + dx, y0, 1.2, n, true); r.stance = 'aggressive'; r.order = { t: 'amove', x: blade.x, y: blade.y }; }
      d.beatLater('THE DISGUISE IS GONE', [...why, ['kade', 'Leaving.'], ['nico', 'Two friends in the rocks to the north, Kade. They\'d like a word with whoever is following us.']], blade, 0.8);
    };
    const honest: [string, string][] = [['lancer', 'Honest Margin, the Honest Margin is currently docked at Vesta Rock. Who are you?']];
    d.s.requestZoom = -1;
    await d.wait(0.5);
    await d.beat('THE LONG HAUL', [
      ['nico', 'Six freighters, one cruiser, three interceptors. And us.'],
      ['nico', 'Can\'t we just go invisible? She used to do that.'],
      ['kade', 'Her stealth burned out years ago. Anyway, nobody looks twice at a turnip hauler.'],
      ['nico', 'There\'s our donor. The Honest Margin, eleven days late and nobody\'s missed her. Get close and I\'ll copy her papers.'],
    ], donor, 0.8);
    // ---- 1. borrow a name
    d.objective('hidden', 'Never drop the disguise', true);
    d.objective('spare', 'Copy a second set of papers from the Patient Hand', true);
    d.objective('copy', 'Fly close to the Honest Margin and copy her papers');
    tip(d, 'You fly the <b>Marauder\'s Blade</b>. Right-click beside the <b>Honest Margin</b> and stay inside the ring while Nico copies her papers.', 20);
    const copier = (id: string, u: Unit, sec: number, label: string) => {
      let p = 0; const st = { done: false };
      d.mark({ id, kind: 'ring', x: u.x, y: u.y, r: 90, unit: u.id, col: 0xf0c878, label, nav: id === 'copy' });
      d.every(dt => {
        if (st.done) return;
        if (exposed) { st.done = true; d.unmark(id); return; }
        const near = dist(blade, u) < 95; p = near ? p + dt / sec : Math.max(0, p - dt / 40);
        d.mark({ id, kind: p > 0 ? 'scan' : 'ring', x: u.x, y: u.y, r: 90, unit: u.id, col: 0xf0c878, label, prog: p, nav: id === 'copy' });
        if (p >= 1) { st.done = true; d.unmark(id); audio.play('ready'); }
      });
      return st;
    };
    const cp = copier('copy', donor, 7, 'COPYING PAPERS'), sp = copier('spare', spare, 7, 'A SPARE NAME');
    d.every(() => { if (sp.done && !spares && !d.isDone('spare') && !exposed) { spares = 1; d.complete('spare'); d.chatter([['nico', 'And one more name for the drawer. If anybody asks an awkward question, we become somebody else.']]); } });
    await d.until(() => cp.done);
    d.complete('copy'); d.prompt(null);
    disguised = true;
    blade.def = { ...real, sprite: 'c_freighter', name: 'Hauler-class freighter', short: 'Hauler' }; blade.name = 'Honest Margin';
    w.fx.floaters.push({ x: blade.x, y: blade.y - 20, t: w.time, text: 'DISGUISED', color: '#f0c878' });
    d.ui.panel(`<h4>Her papers</h4><dl>${PAPERS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);
    d.chatter([['nico', 'Congratulations, Captain. You\'re now a sixty-year-old turnip hauler.'], ['nico', 'Her papers are on your screen. Learn them. They will ask.']]);
    // ---- 2. a place in the line. The slot moves with the convoy, and the Blade holds it by herself once she is in it
    const slot = () => { const last = conv[5]; return { x: last.x + 96, y: LANE_Y - 26 }; };
    const inSlot = () => dist(blade, slot()) < 75;
    d.objective('join', 'Take the empty place at the back of the convoy');
    d.mark({ id: 'slot', kind: 'ring', ...slot(), r: 75, col: 0x7dff7a, label: 'YOUR PLACE', nav: true });
    later(d, 2, () => { const m = d.getMark('slot'); if (m) m.noFly = true; });   // it moves with the convoy: show it once
    d.every(dt => {
      if (exposed || counted) { d.unmark('slot'); return; }
      const m = d.getMark('slot'); if (m) Object.assign(m, slot());
      const moving = conv[5].moving;
      // idle beside the convoy, she keeps pace with it
      if (disguised && moving && blade.order.t === 'idle' && nearest(blade, conv) && dist(blade, nearest(blade, conv)!) < 260) { blade.x -= SPEED * dt; blade.anchorX = blade.x; blade.anchorY = blade.y; blade.angle = Math.PI; }
      // interceptors not on a check weave along the line
      inter.forEach((u, i) => { if (!checking && !u.dead && u.order.t === 'idle') { const c = conv[(i * 2 + Math.floor(w.time / 17)) % 6]; u.order = { t: 'move', x: c.x - 60, y: c.y + (i % 2 ? 170 : -170) }; } });
    });
    await d.until(() => exposed || inSlot());
    if (!exposed) {
      d.complete('join');
      await d.beat('IN THE LINE', [
        ['lane', 'Honest Margin, you\'re not on my list.'],
        ['kade', 'Story of my life, convoy lead. Where do you want me?'],
        ['lane', '...Back of the line. Keep your spacing.'],
      ], blade, 1);
      d.objective('place', 'Keep your place in the line');
      tip(d, 'Stop inside the <b>green ring</b> and she keeps pace with the convoy by herself. Stray too long and somebody will come and ask why.', 16);
    }
    // ---- code checks
    const order = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5); let ci = 0;
    const question = async (u: Unit): Promise<boolean> => {
      const [q, os, right] = CHECKS[order[ci++ % 5]], opts = spares ? [...os, 'Become the Patient Hand (once)'] : os;
      const a = await d.ask(u.name, q, opts, 14);
      if (a === 3) {
        spares = 0; blade.name = 'Patient Hand';
        d.chatter([['kade', 'Honest who? You want the ship behind us, friend. This is the Patient Hand.'], ['inter', 'Our mistake, Patient Hand. Carry on.']]);
        later(d, 20, () => { if (!exposed) blade.name = 'Honest Margin'; });
        return true;
      }
      return a === right;
    };
    const check = async () => {
      if (checking || exposed || counted) return;
      checking = true;
      const u = nearest(blade, alive(inter))!;
      d.mark({ id: 'chk', kind: 'detect', x: u.x, y: u.y, r: 80, unit: u.id, label: 'CODE CHECK', col: 0xff6a4a });
      const go = d.w.time;
      await d.until(() => { u.order = { t: 'move', x: blade.x + 30, y: blade.y - 44 }; return exposed || dist(u, blade) < 85 || w.time - go > 25; });
      if (!exposed) {
        u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y;
        let okay = await question(u);
        if (!okay && !exposed) {
          wrong++;
          d.chatter([['inter', 'Say again, Honest Margin? That is not what I have here.'], ['nico', 'The papers, Kade. Read the papers.']]);
          await d.wait(4);
          if (!exposed) { okay = await question(u); if (!okay) wrong++; }
        }
        if (!okay) expose(honest);
        else if (!exposed) d.chatter([['inter', 'Safe journey, Honest Margin. Light for every world.'], ...(ci === 1 ? [['nico', 'They\'re so polite. I almost feel bad.'] as [string, string]] : [])]);
      }
      d.unmark('chk'); checking = false;
    };
    // out of place too long: somebody comes to ask
    let stray = 0, grace = 12;
    d.every(dt => {
      if (!disguised || exposed || counted || checking || !d.isDone('join')) return;
      grace -= dt;
      const nearLift = !lifted && dist(blade, target) < 95, seen = inter.some(u => !u.dead && dist(u, blade) < 260);
      stray = inSlot() || nearLift ? Math.max(0, stray - dt) : stray + dt * (seen ? 1 : 0.6);
      if (stray > 16 && grace <= 0) { stray = 0; grace = 24; d.chatter([['nico', 'You\'re wandering, Kade, and somebody has noticed.']]); check().catch(() => {}); }
    });
    if (!exposed) {
      await d.until(() => exposed || w.time > 0 && inSlot());
      await d.wait(12);
      await check();
    }
    // ---- 3. the lift
    d.objective('lift', 'Drift alongside the Lamplighter while Nico lifts crate forty-one');
    d.mark({ id: 'lift', kind: 'ring', x: target.x, y: target.y, r: 62, unit: target.id, col: 0xc99cf2, label: 'CRATE FORTY-ONE', nav: true });
    d.failIf(() => target.dead && !lifted, 'The Lamplighter is gone, and crate forty-one with her.');
    target.immortal = true;
    if (!exposed) d.chatter([['nico', 'Fourth ship up. The Lamplighter. Put us alongside, nice and slow, and I\'ll go across.']]);
    later(d, 30, () => { if (!lifted) check().catch(() => {}); });   // and somebody always comes to ask in the middle of it
    let p = 0, said = 0;
    d.every(dt => {
      if (lifted) return;
      const near = dist(blade, target) < 70, watched = !exposed && inter.some(u => !u.dead && dist(u, blade) < 105);
      if (near && !watched && !checking) p += dt / (exposed ? 12 : 20);
      d.mark({ id: 'lift', kind: p > 0 ? 'scan' : 'ring', x: target.x, y: target.y, r: 62, unit: target.id, col: watched && near ? 0xff6a4a : 0xc99cf2, label: watched && near ? 'WAIT: AN INTERCEPTOR IS CLOSE' : 'CRATE FORTY-ONE', prog: p, nav: true });
      if (p > 0.1 && said === 0) { said = 1; d.chatter([['nico', 'I\'m in. Crates, crates... thirty-nine, forty, forty-one. She\'s warm, Kade. Why is she warm?'], ['talon', 'Don\'t touch it with your bare hands.'], ['nico', 'Wasn\'t going to. Am now thinking about it a lot.']]); }
      if (p >= 1) { lifted = true; d.unmark('lift'); audio.play('ready'); }
    });
    await d.until(() => lifted);
    d.complete('lift'); if (!exposed) d.complete('place');
    // ---- 4. leave before anyone counts the crates
    d.mark({ id: 'hole', kind: 'beacon', x: HOLE.x, y: HOLE.y, r: 70, label: 'HELMET HOLE', col: 0xff6a6a });
    d.objective('home', 'Run for Helmet Hole, in the rocks to the north-west');
    if (!exposed) {
      await d.beat('CRATE FORTY-ONE', [
        ['nico', 'Got it. I left them a crate of something lovely in its place. Turnips, mostly.'],
        ['lane', 'All ships, convoy lead. Crate count in ninety seconds.'],
        ['kade', 'Ninety seconds. Time to develop engine trouble.'],
      ], blade, 1);
      const t0 = w.time;
      d.timer = { end: w.time + 90, label: 'CRATE COUNT' };
      tip(d, 'Slip away to the <b>north-west</b> before the count ends. Be well clear of the escorts when it does.', 14);
      counted = true; d.unmark('slot');
      await d.until(() => exposed || w.time - t0 > 90 || dist(blade, HOLE) < 85);
      d.timer = null;
      if (!exposed && dist(blade, HOLE) >= 85) {
        if (escorts().some(u => dist(u, blade) < 430)) expose(honest);
        else {
          d.chatter([['lane', 'Thirty-nine, forty... why is forty-one full of turnips?'], ['lancer', 'Find me that hauler!'], ['nico', 'They\'ve noticed. They have no idea which way we went, but they\'ve noticed.']]);
          for (const u of alive(inter)) u.order = { t: 'move', x: u.x + 500, y: LANE_Y + 300 };
        }
      }
    }
    await d.until(() => dist(blade, HOLE) < 85);
    d.complete('home'); d.unmark('hole'); if (!exposed) d.complete('hidden');
    scatter(d, escorts());
    d.released.add(blade.id); blade.immortal = true; blade.stance = 'holdfire';
    await d.say('kade', exposed ? 'Doors shut. Everybody still attached? Good. Never again.' : 'Doors shut, lights off. Lovely doing business with them.');
    await d.waitReal(0.6);
    d.win(wrong >= 2 ? 1 : exposed ? 2 : 3, exposed ? 'The crystal is aboard, and every UESC ship in the Belt is looking for a turnip hauler.' : 'Crate forty-one is aboard, and UESC is counting turnips.');
    void me;
  },
};

// ================================================================== 5.02 Strays
// 1.01, the same day and the same map, from the other side. Nothing here may contradict 1.01: the Hearthlight lives, the
// Magpie is left empty at (1500, 1010) and the Resolute is never beaten.
const JOSIE = 'fa-ch5-josie';
const josieSaved = () => { try { return localStorage.getItem(JOSIE) === '1'; } catch { return false; } };
const RAFTS = { x: 1880, y: 1130 }, ROCKS = { x: 130, y: 1190 }, WRECK = { x: 1500, y: 1010 };
const afterStrays = (saved: boolean): Scene[] => [{
  bg: 'docks', loc: 'HELMET HOLE · THE LOWER DOCKS', left: 'nico', right: 'kade', lines: [
    { who: 'nico', text: 'Three hundred settlers on that ship. They weren\'t the enemy. We shot at them anyway. We were hungry, and we were wrong. Both.' },
    { who: 'kade', text: 'And Hob?' },
    { who: 'nico', text: 'He got his four minutes.' },
    ...(saved ? [{ who: 'josie', text: '(from the doorway) Is that the crystal they threw us out for? It\'s smaller than I thought.' }]
      : [{ who: 'nico', text: 'His girl flew the Magpie. Josie. She\'d have looked at that crystal and said, "Is that what they threw us out for? It\'s smaller than I thought."' }]),
  ],
}];
const m502: MissionDef = {
  id: '5.02', chapter: 5, title: 'Strays', map: 'c101', place: 'ceres', ship: 'the Ceres Strays', music: 'requiem',
  blurb: 'Nico tells Kade what the news left out. Ceres, months ago, on the day the Hearthlight came. You command the raiders, the Resolute is on her way, and nobody can beat her.',
  teaches: 'Buying time: decoys, and a fight you cannot win',
  rules: '1 star: three tugs reach the rocks. 2 stars: five tugs. 3 stars: five tugs, and the Magpie\'s crew are picked up.',
  players: [
    { species: 'fang', colour: FANG, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC Resolute' },
    { species: 'uesc', colour: '#d8e4ff', team: 1, human: false, name: 'Hearthlight' },
  ],
  brief: {
    bg: 'docks', loc: 'HELMET HOLE · THE LOWER DOCKS', left: 'kade', right: 'nico', lines: [
      { who: '', text: 'Children are sleeping between the cargo racks.' },
      { who: 'kade', text: 'Who are all these people, Nico?' },
      { who: 'nico', text: 'Ceres. What\'s left of it. I grew up two rafts along from that lot.' },
      { who: 'kade', text: 'The news said pirates hit a colony ship out there. UESC\'s new golden boy saw them off.' },
      { who: 'nico', text: 'Yeah. I saw that too. They gave him a parade.' },
      { who: 'nico', text: 'Sit down. I\'ll tell you what the news left out.' },
    ],
  },
  get after() { return afterStrays(josieSaved()); },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.112; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = `${BF} · Ceres Strays`;
    const h = d.spawn('c_hearthlight', 2, 1620, 560, Math.PI, 'Hearthlight'); h.immortal = true;
    h.def = { ...h.def, speed: 12, weapons: [{ ...DEFS.c_escort.weapons[0], dmg: 3 }] }; h.order = { t: 'move', x: 1350, y: 560 }; d.flags.hearth = h.id;
    d.flags.gun = [[1330, 1010, 'Hard Bargain'], [1280, 960, 'Last Shift'], [1280, 1060, 'Spare Rib']].map(([x, y, n]) => { const u = d.spawn('r_gunboat', 0, x as number, y as number, -0.8, n as string); u.stance = 'defensive'; return u.id; }).join(',');
    const m = d.spawn('r_gunboat', 0, 1390, 960, -0.8, 'Magpie'); d.flags.magpie = m.id;
    for (let i = 0; i < 6; i++) { const t = d.spawn('c_rafttug', NEUTRAL, RAFTS.x + (i % 3) * 44, RAFTS.y + Math.floor(i / 3) * 40, Math.PI, ['Kettle', 'Nan\'s Chair', 'Two Beds', 'Washing Line', 'Third Rung', 'Good China'][i]); t.immortal = true; d.flags['tug' + i] = t.id; }
    w.explore(1330, 960, 420); w.explore(RAFTS.x, RAFTS.y, 240); w.explore(1450, 560, 260); w.explore(ROCKS.x, ROCKS.y, 220);
    d.s.requestCamera = { x: 1420, y: 820 };
  },
  async script(d) {
    const w = d.w, hl = w.get(d.flags.hearth as number)!, magpie = w.get(d.flags.magpie as number)!;
    const tugs = Array.from({ length: 6 }, (_, i) => w.get(d.flags['tug' + i] as number)!);
    const boats = () => w.units.filter(u => !u.dead && u.side === 0 && u.def.role === 'warship');
    magpie.immortal = true;
    d.s.requestZoom = -1;
    await d.wait(0.5);
    await d.beat('CERES · SOLAR DATE 2240.112', [
      ['hob', 'Eviction\'s at noon. Every claim we\'ve got, struck off with one signature. And there\'s the ship with the new tenants aboard.'],
      ['josie', 'There are families on her, Dad.'],
      ['hob', 'There are families on our rafts. Engines only. We stop her, somebody finally has to talk to us.'],
      ['nico', 'Engines only. That was the plan. It\'s always a good plan until somebody fires.'],
    ], { x: 1500, y: 600 }, 0.7);
    const eye = { x: hl.x, y: hl.y, r: 230, side: w.me }; w.peeks.push(eye); d.every(() => { eye.x = hl.x; eye.y = hl.y; });   // the Strays have been watching her for hours
    d.objective('stop', 'Stop the Hearthlight\'s engines');
    tip(d, 'You command the <b>Ceres Strays</b>. Select your gunboats and right-click the <b>Hearthlight</b>. Nobody is trying to destroy her: they only want her to stop.', 18);
    d.mark({ id: 'hl', kind: 'unit', x: 0, y: 0, r: 0, unit: hl.id, col: 0xf0c878, label: 'HEARTHLIGHT' });
    await d.until(() => hl.hull < hl.def.hull * 0.72 || w.time > 150);
    d.complete('stop'); d.unmark('hl');
    hl.order = { t: 'idle' }; hl.anchorX = hl.x; hl.anchorY = hl.y; hl.def = { ...hl.def, weapons: [] };
    w.players[2].team = 0;   // she is stopped, and nobody fires on her again
    for (const b of boats()) if (b.order.t === 'attack') { b.order = { t: 'idle' }; b.anchorX = b.x; b.anchorY = b.y; }
    // ---- the Magpie is hit. She drifts to where the Resolute will find her in 1.01
    w.fx.booms.push({ x: magpie.x, y: magpie.y, size: 9, t: w.time }); audio.play('hull');
    magpie.side = NEUTRAL; magpie.crew = 0; magpie.shield = 0; magpie.hull = magpie.def.hull * 0.4; magpie.stance = 'holdfire'; d.s.selected.delete(magpie.id);
    const from = { x: magpie.x, y: magpie.y }; let dr = 0;
    d.every(dt => { dr = Math.min(1, dr + dt / 14); magpie.x = from.x + (WRECK.x - from.x) * dr; magpie.y = from.y + (WRECK.y - from.y) * dr; magpie.anchorX = magpie.x; magpie.anchorY = magpie.y; magpie.angle += dt * 0.5 * (1 - dr); });
    await d.beat('THE MAGPIE IS HIT', [
      ['josie', 'Their guns got us! We\'re dark, no power, we\'re getting in the pod—'],
      ['hob', 'Somebody fetch my girl. Please.'],
    ], magpie, 1);
    const pod = d.spawn('c_pod', NEUTRAL, WRECK.x + 150, WRECK.y + 20, 0, 'Magpie\'s lifepod'); pod.immortal = true;
    w.explore(pod.x, pod.y, 150);
    let saved = false, pp = 0;
    d.objective('pod', 'Pick up the Magpie\'s crew from their lifepod', true);
    d.every(dt => {
      if (saved || pod.dead) return;
      const by = nearest(pod, boats()), near = !!by && dist(by, pod) < 60;
      pp = near ? pp + dt / 5 : Math.max(0, pp - dt / 20);
      d.mark({ id: 'pod', kind: pp > 0 ? 'scan' : 'ring', x: pod.x, y: pod.y, r: 46, col: 0x7dff7a, label: 'LIFEPOD', prog: pp, nav: true });
      if (pp >= 1) { saved = true; d.unmark('pod'); leave(d, pod); d.complete('pod'); d.chatter([['josie', 'We\'re aboard, Dad. All four of us. I lost the ship.'], ['hob', 'Ships are only ships, Jo. You stay where you are.']]); }
    });
    // ---- the tugs leave the rafts in pairs
    d.objective('tugs', 'Get the family tugs to the rocks in the south-west (3 of 6)'); d.count('tugs', '0/6');
    d.mark({ id: 'rocks', kind: 'beacon', x: ROCKS.x, y: ROCKS.y, r: 80, label: 'THE ROCKS', col: 0x7dff7a });
    d.mark({ id: 'road', kind: 'lane', x: 0, y: 0, r: 0, col: 0xd8c8a0, pts: [RAFTS, { x: 1000, y: 1215 }, ROCKS] });
    tip(d, 'The <b>tugs</b> steer themselves along the dotted road. They are slow and they have no guns. Your work is to keep trouble busy somewhere else.', 16);
    let home = 0, taken = 0; const start = w.time, out = new Set<number>(), held = new Map<number, number>();
    const foes: Unit[] = [];
    const go = (i: number) => w.time - start > [0, 0, 24, 24, 54, 54][i];
    d.every(dt => {
      tugs.forEach((t, i) => {
        if (out.has(t.id)) return;
        if (go(i)) {
          const to = t.x > 1010 ? { x: 1000, y: 1215 + (i % 2) * 24 } : { x: ROCKS.x, y: ROCKS.y + (i % 2) * 24 }, a = Math.atan2(to.y - t.y, to.x - t.x);
          t.x += Math.cos(a) * 14.5 * dt; t.y += Math.sin(a) * 14.5 * dt; t.angle = a; t.moving = true; t.anchorX = t.x; t.anchorY = t.y; t.order = { t: 'idle' };
        }
        d.mark({ id: 'tg' + i, kind: 'unit', x: 0, y: 0, r: 0, unit: t.id, col: held.get(t.id) ? 0xff6a4a : 0x7dff7a, label: held.get(t.id) ? 'BEING TAKEN IN TOW' : undefined });
        // UESC never fires on the tugs. It takes them in tow, and turns them back
        const near = foes.some(f => !f.dead && !d.released.has(f.id) && dist(f, t) < 95 && !boats().some(b => dist(b, f) < 150));
        const k = Math.max(0, (held.get(t.id) ?? 0) + (near ? dt : -dt)); if (k > 0) held.set(t.id, k); else held.delete(t.id);
        if (k > 5) { out.add(t.id); taken++; d.unmark('tg' + i); t.def = { ...t.def, tint: '#8a94a8' }; w.log(`${t.name} is taken in tow by UESC.`, 'bad'); if (taken === 1) d.chatter([['inter', 'Mining tug, cut your engines. You will be processed at Pallas. Nobody is going to hurt you.']]); }
        else if (dist(t, ROCKS) < 85) { out.add(t.id); home++; d.unmark('tg' + i); leave(d, t); if (home === 1 || home === 4) d.chatter([['hob', home === 1 ? `${t.name} is in the rocks. That's nineteen people.` : `${t.name} is in. Keep going. Keep going.`]]); }
      });
      d.count('tugs', `${home}/6`);
    });
    d.failIf(() => taken >= 4, 'Too few of the families got away.');
    await d.wait(20);
    // ---- the Resolute. She cannot be beaten, only delayed
    const res = d.spawn('c_cruiser', 1, 2360, 640, Math.PI, 'UESC Resolute'), sab = d.spawn('c_escort', 1, 2370, 540, Math.PI, 'UESC Sabre'), arr = d.spawn('c_escort', 1, 2370, 740, Math.PI, 'UESC Arrow');
    foes.push(res, sab, arr);
    for (const f of foes) { f.immortal = true; f.stance = 'aggressive'; }
    res.def = { ...res.def, speed: 40 };
    const more = [[1180, 1040], [1130, 990], [1130, 1090], [1080, 1040], [1200, 1120]].map(([x, y], i) => { const u = d.spawn('r_gunboat', 0, x, y, 0, ['Overtime', 'Dry Biscuit', 'Hob\'s Choice', 'Union Rules', 'Mind the Step'][i]); u.stance = 'defensive'; return u; });
    const hob = more[2]; hob.def = { ...hob.def, hull: 260 }; hob.hull = 260;
    w.explore(2200, 640, 300);
    await d.beat('UESC RESOLUTE', [
      ['calder', 'Hearthlight, this is UESC Resolute. Hold on. We\'re coming.'],
      ['hob', 'That\'s a cruiser. They\'ve sent a cruiser. For us.'],
      ['nico', 'You can\'t beat her. Don\'t try. Just be in her way for as long as you can stand it.'],
    ], res, 0.8);
    d.objective('delay', 'Draw the Resolute away from the tugs'); d.complete('delay'); d.objective('delay', 'Draw the Resolute away from the tugs');
    tip(d, 'The <b>Resolute</b> and her wingmates go for the nearest gunboat they can see. Lead them north, away from the road. A gunboat that keeps moving lives longer than one that stands and fights.', 20);
    // each hunts the nearest gunboat in reach, or else goes for the tugs. Hurt interceptors fall back to the Resolute to patch up
    const patch = new Set<number>();
    let think = 0;
    d.every(dt => {
      for (const f of foes) if (f !== res) {
        if (!patch.has(f.id) && f.hull < f.def.hull * 0.25) { patch.add(f.id); f.stance = 'holdfire'; w.fx.floaters.push({ x: f.x, y: f.y - 16, t: w.time, text: 'FALLING BACK', color: '#9db6ff' }); }
        if (patch.has(f.id)) { f.order = { t: 'move', x: res.x + 70, y: res.y - 40 }; f.hull = Math.min(f.def.hull, f.hull + f.def.hull * 0.035 * dt); if (f.hull > f.def.hull * 0.8) { patch.delete(f.id); f.stance = 'aggressive'; } }
      }
      res.hull = Math.max(res.hull, res.def.hull * 0.5);
      if ((think -= dt) > 0) return; think = 1;
      for (const f of foes) {
        if (patch.has(f.id) || d.released.has(f.id)) continue;
        const b = nearest(f, boats().filter(x => dist(x, f) < 430)), t = nearest(f, tugs.filter(x => !out.has(x.id)));
        if (b && w.visibleTo(1, b)) { if (f.order.t !== 'attack' || f.order.id !== b.id) f.order = { t: 'attack', id: b.id }; }
        else if (b) f.order = { t: 'amove', x: b.x, y: b.y };
        else if (t) f.order = { t: 'move', x: t.x + 30, y: t.y - 20 };
      }
    });
    // ---- the last gunboats, and all of what Hob said
    await d.until(() => out.size >= 4 || (go(4) && tugs.filter(t => !out.has(t.id)).every(t => t.x < 760)) || (boats().length <= 1 && w.time - start > 60));
    if (out.size < 6) {
      if (!hob.dead) { hob.hull = hob.def.hull; hob.order = { t: 'attack', id: res.id }; }
      await d.beat('THE LAST GUNBOATS', [
        ['hob', 'Two tugs still short of the rocks. Who\'s with me?'],
        ['hob', '(open channel) You took our claims, you— no. No, listen. There are children on those tugs. Four minutes. That\'s all I want off you. Four minutes.'],
        ['calder', 'Claims. The same word as the Magpie\'s log... Signal\'s gone.'],
      ], hob.dead ? res : hob, 0.9);
      // she slows to listen for a signal that isn't there any more: the tugs' last chance
      for (const f of foes) f.def = { ...f.def, speed: f.def.speed * 0.5 };
    }
    await d.until(() => out.size >= 6);
    d.unmark('rocks'); d.unmark('road');
    if (home >= 3) { d.complete('tugs'); d.complete('delay'); }
    if (!saved) { d.failObj('pod'); d.unmark('pod'); }
    try { localStorage.setItem(JOSIE, saved ? '1' : '0'); } catch { /* no storage */ }
    for (const f of foes) { f.stance = 'holdfire'; f.order = { t: 'move', x: hl.x + 90, y: hl.y + 40 }; d.released.add(f.id); }
    if (home < 3) { d.fail('Too few of the families got away.'); return; }
    await d.beat('CERES', [
      ['nico', `${['', '', '', 'Three', 'Four', 'Five', 'All six'][home]} of them made the rocks. The cruiser never came after us. I always wondered about that.`],
      ['nico', 'She took the Magpie home for a trophy. And everybody aboard that colony ship got their parade.'],
    ], ROCKS, 0.8);
    await d.waitReal(0.4);
    d.win(home >= 5 ? (saved ? 3 : 2) : 1, `${home} of six tugs reached the rocks${saved ? ', and the Magpie\'s crew with them' : ''}.`);
  },
};

export const CHAPTER5: MissionDef[] = [m501, m502, m503, m504, m505].filter(Boolean);
