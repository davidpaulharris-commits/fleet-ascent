// 5.04 The Tap on the Wall: a whole mission on foot. The game itself is src/crew/tap.js (the Captain's Chair engine, mode b504);
// this is the wrapper that briefs it, opens it and scores it.
import type { MissionDef } from './missions';
import { FANG, UESC, BF } from './chapter5lib';

export const m504: MissionDef = {
  id: '5.04', chapter: 5, title: 'The Tap on the Wall', map: 'c402', place: 'mars', ship: 'On foot', music: 'cine_mars',
  blurb: 'Mars is occupied, and the proof has to reach Rhea Vantor under Port Helios. Kade goes in alone, on foot, through tunnels older than the city.',
  teaches: 'Staying out of the light, and knocking',
  rules: '1 star: finish. 2 stars: seen no more than twice. 3 stars: never seen.',
  players: [
    { species: 'fang', colour: FANG, team: 0, human: true },
    { species: 'uesc', colour: UESC, team: 1, human: false, name: 'UESC garrison' },
  ],
  brief: {
    bg: 'occupied', loc: 'MARS · OVER PORT HELIOS · UNDER UESC LIGHTS', left: 'kade', right: 'xenk', lines: [
      { who: 'kade', text: 'Last time I came here, a man wanted a hundred grand off me. This is worse.' },
      { who: 'xenk', text: 'You still owe me that hundred grand.' },
      { who: 'kade', text: 'How do I find Vantor?' },
      { who: 'xenk', text: 'You don\'t. You knock.' },
    ],
  },
  setup(d) {
    const w = d.w;
    w.epoch = 2240.541; w.buildLimit = []; w.researchLimit = []; w.epochRate = 0.00002;
    w.players[0].alias = BF;
    const b = d.spawn('f_blade', 0, 300, 300, 0, 'Marauder\'s Blade'); b.stance = 'holdfire'; b.immortal = true;
    d.s.requestCamera = b;
  },
  async script(d) {
    d.objective('proof', 'Carry the proof to Rhea Vantor in Section Nine');
    const r = await d.walk('b504');
    if (!r.done) { d.fail('Kade turned back before reaching Rhea.'); return; }
    d.complete('proof');
    d.win(r.seen === 0 ? 3 : r.seen <= 2 ? 2 : 1, r.seen === 0 ? 'Rhea has the proof, and nobody saw a thing.' : `Rhea has the proof. The guards saw Kade ${r.seen === 1 ? 'once' : r.seen === 2 ? 'twice' : r.seen + ' times'}, and thought nothing of it.`);
  },
};
