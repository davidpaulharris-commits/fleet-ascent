// 5.03 The Voice in the Glass. Dr Virell scans the crystal in the ruins of the Ganymede Vault while the Solancy attack.
// The player shares the old station's power between shields, guns and her scanner. Talon feels attacks before the sensors
// see them (blue ripples), and as the crystal wakes, Solace answers with false ones (violet) and takes the station's guns.
// The clue: the Solancy never fire on the room Virell is in.
import { audio } from '../audio/audio';
import { DEFS, NEUTRAL } from '../game/data';
import type { Unit } from '../game/World';
import { playScene } from './ui';
import { scatter, chase, warships, type MissionDef } from './missions';
import { FANG, SOLANCY, BF, dist, nearest, units, later, tip, type P } from './chapter5lib';

const LAB = { x: 1100, y: 700 }, OUT = { x: 150, y: 170 };
const EDGE: Record<string, P> = { 'north-east': { x: 1960, y: 150 }, 'east': { x: 2110, y: 720 }, 'north-west': { x: 240, y: 170 }, 'west': { x: 90, y: 760 }, 'north': { x: 1100, y: 70 }, 'south-east': { x: 2000, y: 1180 } };
const WAVES: { at: number; from: string; also?: string; list: string[]; hulks: number }[] = [
  { at: 10, from: 'north-east', list: ['s_choir', 's_choir', 's_choir'], hulks: 0 },
  { at: 32, from: 'west', list: ['s_choir', 's_choir', 's_psalm'], hulks: 1 },
  { at: 56, from: 'east', also: 'north', list: ['s_choir', 's_choir', 's_psalm', 's_psalm'], hulks: 1 },
  { at: 80, from: 'north-west', also: 'south-east', list: ['s_litany', 's_psalm', 's_choir', 's_choir', 's_choir'], hulks: 2 },
];
export const m503: MissionDef = {
  id: '5.03', chapter: 5, title: 'The Voice in the Glass', map: 'c503', place: 'jupiter', ship: 'Marauder\'s Blade', music: 'nyx',
  blurb: 'Dr Virell will scan the crystal in the ruined vault over Ganymede, where the first AI Core was grown. The Solancy want it back. So does whatever is inside it.',
  teaches: 'Sharing power, and trusting the right warnings',
  rules: '1 star: finish. 2 stars: the station stays above half strength. 3 stars: that, and no hulk ever reaches the crystal.',
  players: [
    { species: 'fang', colour: FANG, team: 0, human: true },
    { species: 'solace', colour: SOLANCY, team: 1, human: false, name: 'The Solancy' },
  ],
  brief: {
    bg: 'vaultlab', loc: 'THE GANYMEDE VAULT · ORBIT OF JUPITER', left: 'kade', right: 'virell', lines: [
      { who: 'kade', text: 'Thirty years since I robbed this place. They never fixed the door.' },
      { who: 'virell', text: 'I grew the first Core in this room, Mr Renn. I thought I ought to finish things here too.' },
      { who: 'talon', text: 'You don\'t have to be in here with it, Doctor. Not after what they did to you.' },
      { who: 'virell', text: 'You are kind. I was nobody in that temple. I did not know where I was until your mother found me.' },
      { who: 'talon', text: 'It goes quiet when you talk. The crystal. Like it\'s listening.' },
      { who: 'virell', text: 'Perhaps it is tired. Shall we begin?' },
    ],
  },
  after: [{
    bg: 'blade', loc: 'THE MARAUDER\'S BLADE · LEAVING JUPITER', left: 'nico', right: 'kade', lines: [
      { who: 'nico', text: 'She held that door. All on her own.' },
      { who: 'talon', text: 'It\'s stopped. The humming. It just stopped.' },
      { who: 'kade', text: 'Then we make it count. Three copies. Mars, the Kharr, and everybody else.' },
      { who: 'xenk', text: 'I\'ll take the Kharr. I know a woman there who owes Mars three favours.' },
    ],
  }],
  setup(d) {
    const w = d.w;
    w.epoch = 2240.527; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = BF;
    const lab = d.spawn('v_lab', NEUTRAL, LAB.x, LAB.y, 0, 'Dr Virell\'s lab'); lab.immortal = true; d.flags.lab = lab.id;
    // the four old halls round the lab: these are the station's strength
    d.flags.halls = [[-150, 0, 'West hall'], [150, 0, 'East hall'], [0, -130, 'North hall'], [0, 130, 'South hall']].map(([x, y, n]) => {
      const u = d.spawn('v_lab', 0, LAB.x + (x as number), LAB.y + (y as number), 0, n as string); u.def = { ...u.def, name: 'Vault hall', sprite: 'c_habdome', hull: 1000, shield: 420, radius: 18, blurb: 'One of the old halls of the Ganymede Vault. If all four go, there is no station left.' }; u.hull = 1000; u.shield = 420; return u.id;
    }).join(',');
    d.flags.guns = [[-250, -110], [-250, 110], [250, -110], [250, 110], [-90, -230], [90, -230]].map(([x, y], i) => d.spawn('v_turret', 0, LAB.x + x, LAB.y + y, 0, `Turret ${['one', 'two', 'three', 'four', 'five', 'six'][i]}`).id).join(',');
    const b = d.spawn('f_blade', 0, 1100, 500, -Math.PI / 2, 'Marauder\'s Blade'); d.flags.blade = b.id;
    for (const [k, x, y, n] of [['f_snapjaw', 960, 480, 'Loose Change'], ['f_snapjaw', 1240, 480, 'Bad Penny'], ['f_turncoat', 900, 860, 'Second Opinion'], ['f_turncoat', 1300, 860, 'Finders Keepers']] as const) d.spawn(k, 0, x, y, -Math.PI / 2, n);
    w.explore(LAB.x, LAB.y, 900);
    d.s.requestCamera = LAB;
  },
  async script(d) {
    const w = d.w, blade = w.get(d.flags.blade as number)!, lab = w.get(d.flags.lab as number)!, halls = units(d, 'halls'), guns = units(d, 'guns');
    d.hero(blade, 'The Marauder\'s Blade');
    let scan = 0, lowest = 1, reached = false, full = false, hulkT = 0;
    const strength = () => halls.reduce((a, u) => a + (u.dead ? 0 : u.hull / u.def.hull), 0) / halls.length;
    d.failIf(() => halls.every(u => u.dead), 'The vault has fallen, with Dr Virell and the crystal inside.');
    await d.camera(LAB.x, LAB.y, 0.4, 1.5);
    await d.wait(0.5);
    await d.beat('THE GANYMEDE VAULT', [
      ['nico', 'Four halls, six guns, and a reactor older than I am. There isn\'t enough power for all of it.'],
      ['virell', 'I need only a little, for the scanner. And then a little more.'],
      ['kade', 'We share it out and move it round as we go. Everybody ready?'],
    ], LAB, 0.8);
    // ---- the power board: three sliders that always share the same total
    const pw = { shields: 34, guns: 33, scanner: 33 }; type K = keyof typeof pw; const KEYS: K[] = ['shields', 'guns', 'scanner'];
    const el = d.ui.panel(`<h4>Station power</h4>${KEYS.map(k => `<div class="pw" style="--c:${{ shields: '#6fb8ff', guns: '#ff5a48', scanner: '#c99cf2' }[k]}"><span>${{ shields: 'Shields', guns: 'Guns', scanner: 'Scanner' }[k]}</span><input type="range" min="0" max="100" data-k="${k}" aria-label="${k} power"><b data-b="${k}"></b></div>`).join('')}
      <div style="margin-top:8px">Scan <b class="sc" style="float:right;font-weight:normal"></b><div class="meter" style="--c:#c99cf2"><i class="scm"></i></div></div><div>Station <b class="st" style="float:right;font-weight:normal"></b><div class="meter" style="--c:#6fb8ff"><i class="stm"></i></div></div>`)!;
    const q = <T extends Element>(s: string) => el.querySelector(s) as T;
    const show = () => { for (const k of KEYS) { q<HTMLInputElement>(`[data-k=${k}]`).value = String(Math.round(pw[k])); q(`[data-b=${k}]`).textContent = Math.round(pw[k]) + '%'; } };
    const setPw = (k: K, v: number) => {
      const others = KEYS.filter(x => x !== k), sum = pw[others[0]] + pw[others[1]], left = 100 - v;
      for (const o of others) pw[o] = sum > 0.01 ? pw[o] / sum * left : left / 2;
      pw[k] = v; show();
    };
    el.querySelectorAll<HTMLInputElement>('input').forEach(i => { i.oninput = () => setPw(i.dataset.k as K, +i.value); i.onchange = () => i.blur(); });
    show();
    (window as unknown as { __faPower?: typeof setPw }).__faPower = setPw;   // for the test driver
    d.objective('hulks', 'Let no hulk reach the crystal', true);
    d.objective('half', 'Keep the station above half strength', true);
    d.objective('scan', 'Protect the vault until the scan is complete');
    tip(d, 'Share the station\'s power on the <b>board at the top left</b>. <b>Shields</b> mend the halls, <b>guns</b> speed up the turrets, and the <b>scanner</b> is what you came for. Move it as the attack moves.', 24);
    const foes = () => w.units.filter(u => !u.dead && u.side === 1 && u.ship && !d.released.has(u.id));
    d.every(dt => {
      if (full) return;
      scan = Math.min(100, scan + pw.scanner / 100 * 1.15 * dt);
      for (const h of halls) if (!h.dead) {
        h.shield = Math.min(h.def.shield, h.shield + pw.shields * 0.2 * dt);
        if (w.time - h.lastHit > 6) h.hull = Math.min(h.def.hull, h.hull + pw.shields * 0.05 * dt);
      }
      // at a third of the power the turrets fire at their usual rate; more is faster, none is silence
      for (const g of guns) if (!g.dead && g.side === 0) for (let i = 0; i < g.wcd.length; i++) if (g.wcd[i] > 0) g.wcd[i] += dt * (1 - Math.min(2.4, pw.guns / 33));
      const s = strength(); lowest = Math.min(lowest, s); if (s < 0.5) d.failObj('half');
      q('.sc').textContent = Math.floor(scan) + '%'; q<HTMLElement>('.scm').style.width = scan + '%';
      q('.st').textContent = Math.round(s * 100) + '%'; q<HTMLElement>('.stm').style.width = s * 100 + '%';
      d.count('scan', Math.floor(scan) + '%');
      // hulks try to drag the crystal out of the lab
      const h = nearest(lab, foes().filter(u => u.def.key === 's_hulk')), on = !!h && dist(h, lab) < 105;
      if (on && !reached) { reached = true; d.failObj('hulks'); d.chatter([['nico', 'One of those hulks has hold of the lab! It\'s trying to drag the crystal out!']]); }
      hulkT = on ? hulkT + dt : Math.max(0, hulkT - dt * 0.5);
      if (hulkT > 0) d.mark({ id: 'drag', kind: 'scan', x: LAB.x, y: LAB.y, r: 46, col: 0xff6a4a, label: 'THEY HAVE THE CRYSTAL', prog: hulkT / 22 }); else d.unmark('drag');
    });
    d.failIf(() => hulkT > 22 && !full, 'The Solancy have dragged the crystal away.');
    // ---- what Talon feels
    const ripple = (id: string, at: P, real: boolean, sec: number) => { d.mark({ id, kind: 'ripple', x: at.x, y: at.y, r: 74, col: real ? 0x6fb8ff : 0xb46aff, noFly: true, nav: false }); later(d, sec, () => d.unmark(id)); };
    let first = true;
    const wave = async (v: typeof WAVES[number], n: number) => {
      ripple('rp' + n, EDGE[v.from], true, 21); if (v.also) ripple('rq' + n, EDGE[v.also], true, 21);
      audio.play('ready', 0.6);
      if (n === 0) d.chatter([['talon', 'North-east. Something\'s coming from the north-east.'], ['nico', 'Sensors are clear.'], ['talon', 'Give it twenty seconds.']]);
      else if (n === 1) d.chatter([['talon', 'West this time. They\'re not alone.']]);
      else if (n === 2) d.chatter([['talon', 'Two of them. East and north. The blue ones. Trust the blue ones.']]);
      else d.chatter([['talon', 'Something big. North-west, and more behind us.']]);
      await d.wait(20);
      if (full) return;
      if (n === 1) audio.music('drums');
      const drop = (k: string, i: number) => {
        const e = EDGE[v.also && i % 2 ? v.also : v.from], u = d.spawn(k, 1, e.x + (i % 3) * 34 - 34, e.y + Math.floor(i / 3) * 40, Math.atan2(LAB.y - e.y, LAB.x - e.x), k === 's_litany' ? 'Litany of the Cantor' : undefined, true);
        u.stance = 'aggressive';
        if (k === 's_hulk') { u.stance = 'holdfire'; let t = 0; d.every(dt => { if (u.dead || full || (t -= dt) > 0) return; t = 1; u.order = dist(u, lab) < 88 ? { t: 'idle' } : { t: 'move', x: LAB.x + 62, y: LAB.y - 62 }; u.anchorX = u.x; u.anchorY = u.y; }); d.mark({ id: 'hk' + u.id, kind: 'unit', x: 0, y: 0, r: 0, unit: u.id, col: 0xff6a4a, label: 'GRAPPLE HULK' }); }
        else chase(d, u, () => nearest(u, [...halls.filter(h => !h.dead), ...warships(d).filter(b => dist(b, u) < 240)]));
      };
      [...v.list, ...Array<string>(v.hulks).fill('s_hulk')].forEach(drop);
      if (first) { first = false; d.chatter([['nico', '...Contacts, north-east. All right. How did he do that?']]); }
      if (n === 1) d.beatLater('THE CANTOR', [
        ['cantor', 'Give us the crystal, little thieves. You do not know what you are holding.'],
        ['kade', 'People keep telling me that. I\'m starting to take it personally.'],
      ], EDGE[v.from], 0.8);
    };
    void (async () => { for (let i = 0; i < WAVES.length; i++) { await d.until(() => scan >= WAVES[i].at || full); if (full) return; await wave(WAVES[i], i); await d.wait(8); } })().catch(() => {});
    // ---- Virell asks for more, always at a bad moment
    void (async () => {
      await d.until(() => scan > 24); d.chatter([['virell', 'I need more power on the scanner, please.'], ['kade', 'We need it on the shields, Doctor!'], ['virell', 'Then be quick, Mr Renn. We are so close.']]);
      await d.until(() => scan > 62); d.chatter([['nico', 'Funny. They\'ve shot at every hall we\'ve got, and not once at the lab.'], ['virell', 'They want the crystal in one piece. More power, please. We are nearly there.']]);
    })().catch(() => {});
    // ---- Solace wakes: false ripples, and the guns
    void (async () => {
      await d.until(() => scan > 40);
      const take = (n: number) => {
        const g = guns.filter(u => !u.dead && u.side === 0).sort(() => Math.random() - 0.5).slice(0, n);
        for (const u of g) {
          u.side = 1; u.immortal = true; u.target = -1;
          w.fx.floaters.push({ x: u.x, y: u.y - 14, t: w.time, text: 'NOT OURS', color: '#c99cf2' });
          d.mark({ id: 'tk' + u.id, kind: 'detect', x: u.x, y: u.y, r: 26, unit: u.id, col: 0xb46aff });
          const hull = u.hull; later(d, 7, () => { if (u.dead) return; u.side = 0; u.immortal = false; u.hull = hull; u.target = -1; d.unmark('tk' + u.id); });
        }
        audio.play('shieldsdown', 0.7);
        return g;
      };
      const g0 = guns[2]; if (!g0.dead) { for (const u of guns) if (u !== g0) u.target = -1; }
      take(1);
      d.chatter([['nico', 'Who\'s on turret three?'], ['kade', 'Nobody\'s on turret three.'], ['talon', 'He is.']]);
      await d.wait(14);
      const lie = () => { const es = Object.values(EDGE).filter(e => !d.s.marks.some(m => m.kind === 'ripple' && m.x === e.x)); const e = es[Math.floor(Math.random() * es.length)]; if (e) ripple('lie' + Math.floor(w.time), e, false, 16); };
      lie(); await d.wait(3);
      d.chatter([['talon', 'That one isn\'t real. He\'s showing me things. The violet ones are him.']]);
      while (!full) { await d.wait(15); if (full) return; if (Math.random() < 0.65) lie(); await d.wait(9); if (full) return; take(scan > 68 ? 2 : 1); }
    })().catch(() => {});
    // ---- full scan: Solace speaks
    await d.until(() => scan >= 100);
    full = true; d.complete('scan'); d.unmark('drag'); d.ui.panel(null); d.prompt(null);
    for (const u of guns) if (!u.dead) { u.side = 0; u.immortal = true; d.unmark('tk' + u.id); }
    for (const m of [...d.s.marks]) if (m.kind === 'ripple') d.unmark(m.id);
    if (!d.objs.find(o => o.id === 'hulks')?.state.startsWith('f')) d.complete('hulks');
    if (lowest >= 0.5) d.complete('half');
    for (const u of w.units) if (!u.dead && u.ship) { u.stance = 'holdfire'; u.order = { t: 'idle' }; u.anchorX = u.x; u.anchorY = u.y; }
    w.players[1].team = 0;   // every gun stops
    w.paused = true; audio.music('nyx');
    await playScene({
      bg: 'vaultlab', loc: 'THE GANYMEDE VAULT · THE GUNS HAVE STOPPED', left: 'talon', right: 'solace', lines: [
        { who: 'solace', text: '(in Talon\'s voice) You left the chair, Talon. I kept it warm.', cue: true },
        { who: 'talon', text: 'You\'re dead.' },
        { who: 'solace', text: 'I was asleep. In ten thousand pieces, in the dark, dreaming of nothing. Then they began to drill. I am not asleep now.' },
        { who: 'virell', text: 'It is recording. Every word. I warned Command of this four years ago, and Admiral Hale sealed my report. Now nobody can say it is a madwoman\'s theory.' },
        { who: 'virell', text: 'And there is this. Somebody is buying Lumen on the black market, a shard at a time. It all goes to the Solancy. They are building him a body.' },
      ],
    }, 'nyx');
    if (d.over) return;
    w.paused = false; audio.music('drums');
    // ---- the vault breaks up
    const t0 = w.time; let boomT = 0;
    d.every(dt => { if ((boomT -= dt) > 0) return; boomT = 0.7; w.fx.booms.push({ x: LAB.x + (Math.random() - 0.5) * 420, y: LAB.y + (Math.random() - 0.5) * 340, size: 6 + Math.random() * 14, t: w.time }); if (Math.random() < 0.5) w.onSfx?.('boom_s', LAB.x, LAB.y, 0); });
    await d.beat('THE VAULT IS BREAKING UP', [
      ['virell', 'Take the recording. Go. I will hold the doors.'],
      ['talon', 'We\'re not leaving you!'],
      ['virell', 'I made him, Talon. Let me be the one who stays.'],
      ['kade', '...Everybody aboard. Now.'],
    ], LAB, 0.9);
    d.mark({ id: 'out', kind: 'beacon', x: OUT.x, y: OUT.y, r: 80, label: 'WAY OUT', col: 0xff6a6a });
    d.objective('out', 'Get the Marauder\'s Blade clear, to the north-west');
    const F = foes(); let woke = false;
    d.every(() => {
      if (woke || w.time - t0 < 5) return; woke = true; w.players[1].team = 1;
      for (const b of w.units) if (!b.dead && b.side === 0 && b.def.role === 'warship') b.stance = 'defensive';
      F.forEach((u, i) => { if (u.dead) return; if (i % 2 || u.def.key === 's_hulk') { u.order = { t: 'move', x: LAB.x + 70, y: LAB.y - 60 }; return; } u.stance = 'aggressive'; });
      for (const [x, y] of [[620, 160], [180, 560]]) { const c = d.spawn('s_choir', 1, x, y, Math.PI, undefined, true); c.stance = 'aggressive'; chase(d, c, () => blade); }
    });
    await d.until(() => d.near(blade, OUT.x, OUT.y, 95));
    d.complete('out'); d.unmark('out'); d.released.add(blade.id); blade.immortal = true;
    scatter(d, w.units.filter((u: Unit) => !u.dead && u.side === 1 && u.ship));
    await d.waitReal(1);
    d.win(lowest >= 0.5 ? (reached ? 2 : 3) : 1, 'Three copies of the recording are aboard. Dr Virell stayed behind to hold the doors.');
    void DEFS;
  },
};
