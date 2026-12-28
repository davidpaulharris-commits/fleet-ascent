// ================================================================ Crew Mode, stage 2: the jobs
// Reyes's calls to the bridge, the Tasking Board, and eight kinds of job. Each job is a small plain object, kept in the
// save (S.job), and JOBS[type] knows how to set it up in an area, run it and end it. Nothing here touches the main story.
const RT = {};   // what the running job has out there right now; built again by arrive()
const NAMES = { c: ['Marigold', 'Bright Penny', 'Kittiwake', 'Second Wind', 'Dorothea', 'Plain Jane', 'Lucky Strike', 'Tamar Rose'], m: ['Rust Queen', 'Olympus Mons', 'Long Harvest', 'Dry River', 'Red Kettle', 'Hellas Maid'] };
const CAPTAINS = [['Silas "Two Hulls" Grady', 'Two Hulls'], ['Mother Kessick', 'the Cough'], ['Ivo Rask', 'the Tax Man'], ['Bettany Crane', 'Knuckles'], ['Old Tom Varley', 'the Vicar']];
const PRISONERS = [['Lorcan Vey', 'Black Fang quartermaster'], ['Sabine Roth', 'Black Fang forger'], ['Dex Marlin', 'Black Fang wheelman'], ['Ma Tolliver', 'Black Fang fence']];
const nFoes = b => b + Math.min(2, S.jobsDone / 6 | 0);
const PORTS_OUT = PLACES.filter(k => k !== 'olympus');
const lname = j => LOCS[j.loc === 'lane' ? j.back : j.loc].name;
const client = name => { WHO.client = { name, title: 'Open channel', static: 'AUDIO ONLY', tone: 'civil' }; };   // whoever called for us
const goalEnt = o => addEnt({ goal: true, ...o });

function finishJob(o) {   // o: lines, rep, pay (0..1 of the fee)
  const j = S.job; if (!j) return; const pay = Math.round(j.pay * (o.pay ?? 1) / 10) * 10;
  S.job = null; S.helite += pay; S.jobsDone++; S.lastType = j.type; FL.engaged = false; S.callT = between(480, 720);
  for (const [k, v] of Object.entries(o.rep || {})) S.rep[k] = clamp(S.rep[k] + v, -10, 10);
  S.board = S.board.filter(b => --b.left > 0); for (const e of FL.ents) { e.goal = false; e.zone = 0; }
  sfx('mission_complete', 0.8); music('crew');
  const end = () => { toast(`${j.title}: done · +${pay} Helite`); renderObj(); save(); };
  if (o.dock) { dockOlympus(o.lines); end(); } else talk(o.lines, end);
  renderObj(); save();
}
function failJob(why) {
  const j = S.job; if (!j) return; S.job = null; S.lastType = j.type; FL.engaged = false; S.callT = between(420, 600);
  S.rep.col = clamp(S.rep.col - 1, -10, 10); for (const e of FL.ents) { e.goal = false; e.zone = 0; if (e.side === 'foe') e.run = true; }
  if (why) talk(say('reyes', why), () => toast(`${j.title}: not completed`)); renderObj(); save();
}

const DISPUTES = [
  { truth: 'mars', what: 'a cargo of Helite', uesc: 'That hauler crossed the exclusion line with no lights on. I\'m impounding her cargo. All of it.', mars: 'We were never over your line, Earther. Check any clock you like. He wants our Helite, that\'s all.', log: 'Traffic buoy log: the Martian ship never crossed the line. The cutter\'s navigation clock is eleven minutes slow.' },
  { truth: 'uesc', what: 'a cut mooring line', uesc: 'They cut a survey buoy loose and towed it off. I just want it back, sir. It\'s only a buoy, but it\'s our buoy.', mars: 'Buoy? What buoy? We have many things in our hold. Some of them may be round. Who can say?', log: 'Traffic buoy log: the Martian ship matched speed with Survey Buoy 12 for nine minutes. Buoy 12 then stops transmitting.' },
  { truth: 'split', what: 'a scraped hull', uesc: 'She came straight across my bow! Took half my paint off! I want her captain\'s licence!', mars: 'He turned into us! Look at my hull! That is forty years of rust he has scratched!', log: 'Traffic buoy log: both ships turned the same way, at the same moment, to avoid each other. Then they did it again.' },
];
const FINDS = {
  luna: ['A lander leg, two centuries old, still standing in its own footprint.', 'Helium pocket, a good one. Tycho will want to know.', 'A golf ball. In orbit. We should probably not ask.', 'Micro-quakes under the crater wall. Nothing to worry about, for a million years or so.'],
  mars: ['Phobos dust, and under it a seam of ice nobody\'s mapped.', 'A colony-era cargo pod. Seeds. They\'re still good, sir.', 'An old war buoy, long dead. Somebody painted a flower on it.', 'Dust storm forming over Hellas. I\'ll warn Port Helios.'],
  ceres: ['Good nickel, better iron, and a very cross mining drone.', 'Someone carved a name in this one: STRAY. Ceres miners, before the claims were sold.', 'A little Helite. Not enough to fight over, so naturally people have.', 'The rock\'s hollow, sir. Old smuggler\'s cache. Empty, apart from the tinned peaches.'],
  vesta: ['Olivine, green as glass. Dr Varga has asked for a piece. Twice.', 'A crash scar, thirty years old. I\'ve logged the ship\'s name for her families.', 'Clean ice. Vesta Rock could drink for a year on this.', 'Two rocks, touching, spinning round each other. I\'ve named them Quill and Marsh.'],
  europa: ['Plume of water vapour, forty kilometres high. It\'s snowing on us, sir.', 'The ice is singing. Pressure waves, very low. Rather lovely.', 'Warm patch under the crust. The Ice Station will be up all night.', 'Radiation\'s high here. Let\'s not linger over the view.'],
  saturn: ['Ring ice, nearly pure. Oldest thing we\'ve ever scanned.', 'A shepherd moon about the size of the Resolute, and better behaved.', 'Shadow of the rings across the cloud tops. That isn\'t data, sir. I just thought you\'d like it.', 'Old UE-Space survey marker, two centuries out here and still blinking.'],
};

const JOBS = {
  // a ship in trouble. Sometimes it's a trap
  distress: {
    weight: 3,
    make: (j) => { const m = chance(0.4); j.loc = pickOf(['ceres', 'vesta', 'europa', 'saturn', 'luna']); j.ship = pickOf(m ? NAMES.m : NAMES.c); j.spr = m ? 'm_freighter' : pickOf(['c_colony', 'c_freighter']); j.trap = chance(0.3); j.mars = m; j.title = `Distress call: the ${j.ship}`; j.pay = 180; },
    call: j => `Captain to the bridge. Distress call from the ${j.ship}, off ${lname(j)}. ${j.trap ? 'Automatic beacon, no voices.' : 'Engines dead, raiders closing in.'}`,
    steps: j => j.trap ? [[`Reach the ${j.ship} off ${lname(j)}`, RT.near], ['Deal with the ambush', RT.clear]] : [[`Drive the raiders off the ${j.ship}`, RT.clear], ['Hold close and relay repair crews over', false]],
    arrive(j) { client(j.ship);
      Object.assign(RT, { near: false, clear: false }); FL.engaged = true; const x = between(1250, 1500), y = between(260, 420);
      if (j.trap) { goalEnt({ kind: 'ship', spr: j.spr, x, y, a: 2, label: j.ship.toUpperCase(), name: j.ship, r: 16, keep: true, tint: '#7c7c86' }); comm('sen', 'I have the ship, sir. She\'s cold. No lights, no engines, and nobody answering.'); }
      else { RT.v = goalEnt({ kind: 'ship', side: 'ally', spr: j.spr, x, y, a: 0.6, label: j.ship.toUpperCase(), name: j.ship, r: 16, hp: 150, immortal: true, onDead: () => failJob(`We've lost the ${j.ship}, sir. Lifepods are away. The Blades will pick them up.`) }); spawnFoes(nFoes(2), { x, y, d: 110, prey: true }); comm('client', `This is the ${j.ship}! They're all over us! Hurry, please!`); }
    },
    tick(j) {
      const v = FL.ents.find(e => e.goal); if (!v) return; const d = Math.hypot(v.x - P.x, v.y - P.y);
      if (d < 380) v.immortal = !!j.trap;
      if (j.trap) {
        if (!RT.near && d < 150) { RT.near = true; spawnFoes(nFoes(3), { d: 260 }); spawnFoes(1, { d: 300 }); comm('fang', 'Look at that! They really do always stop to help!'); comm('reyes', 'It\'s a trap, sir. I hate being right.'); renderObj(); }
        else if (RT.near && !foes().length) finishJob({ rep: { uesc: 1, col: 1 }, lines: chat(['sen', `The ${j.ship} is just a shell, sir. Somebody taped a transmitter to the deck and drew a smiley face on it.`], ['reyes', 'So we answered, and they\'ll think twice about using a distress call again. I\'ll take that.']) });
      } else if (!RT.clear && !foes().length) { RT.clear = true; v.immortal = true; v.scan = { relay: true, t: 0, need: 5, r: 75, calm: true, done: () => finishJob({ rep: { [j.mars ? 'mars' : 'uesc']: 1, col: 1 }, lines: chat(['client', `Engines are back! Resolute, the crew of the ${j.ship} owes you a drink. Several drinks.`], ['reyes', 'I\'ll add it to Okoro\'s list, sir. Nicely done.']) }) }; comm('reyes', 'They\'re running! Bring us in close, sir, and we\'ll relay a repair crew across.'); renderObj(); }
    },
  },
  // freighters crossing an area to the jump point
  escort: {
    weight: 3,
    make: (j, near) => { j.loc = near || pickOf(['mars', 'ceres', 'vesta', 'luna', 'saturn']); j.lead = pickOf(NAMES.c); j.fishy = chance(0.35); j.title = `Escort: the ${j.lead} convoy`; j.pay = 220; },
    call: j => `Captain to the bridge. Three freighters at ${lname(j)} want an escort to the jump point. The Black Fang have been watching that lane.`,
    steps: j => [[`Hail the ${j.lead}`, RT.go], ['See two of three freighters to the jump point', RT.safe >= 2, `${RT.safe || 0}/3`]],
    arrive(j) { client(j.lead);
      Object.assign(RT, { go: false, safe: 0, w: 0, asked: false, ships: [] });
      RT.gate = addEnt({ kind: 'zone', x: AW - 170, y: 280, r: 10, zone: 46, label: 'JUMP POINT' });
      for (let i = 0; i < 3; i++) RT.ships.push(addEnt({ kind: 'ship', side: 'ally', spr: 'c_freighter', x: 470 - i * 62, y: 280 + (i % 2) * 34, a: 0, hp: 85, r: 13, name: i ? '' : j.lead, label: i ? '' : j.lead.toUpperCase(), onDead: (e, by) => { if (by !== 'safe') comm('reyes', 'We\'ve lost a freighter, sir!'); } }));
      Object.assign(RT.ships[0], { goal: true, use: { label: 'HAIL', r: 90, pri: 60, run: e => { e.use = null; e.goal = false; RT.gate.goal = true; RT.go = true; FL.engaged = true; comm('client', `${j.lead} here. Good to see you, Resolute! We\'re not fast, but we are very wide. Moving out.`); renderObj(); } } });
    },
    tick(j, dt) {
      const L = RT.ships.filter(e => !e.dead); if (!RT.go) return;
      for (const e of L) { e.vx += (30 - e.vx) * dt; const dy = 280 - e.y; e.vy = Math.abs(dy) > 2 && e.x > AW - 420 ? Math.sign(dy) * 8 : 0; if (e.x > AW - 172) { e.dead = true; RT.safe++; FL.fx.push({ k: 'ring', x: e.x, y: e.y, t: 0 }); sfx('shock', 0.4); renderObj(); } }
      const x = L.length ? Math.max(...L.map(e => e.x)) : 0;
      if (RT.w === 0 && x > 640) { RT.w = 1; spawnFoes(nFoes(2), { x, y: 280, a: between(0.4, 1.4), prey: true }); comm('sen', 'Contacts, sir! Black Fang, coming up from below the lane!'); }
      if (j.fishy && !RT.asked && x > 920 && !foes().length) {
        RT.asked = true; ask('sen', `Sir, I've scanned the ${j.lead}. Her manifest says farm machinery. It's pulse rifles. Forty crates, no permits.`, [
          ['Finish the escort, then have her searched', () => { j.verdict = 'search'; comm('reyes', 'I\'ll have customs waiting at the other end, sir. With gloves on.'); }],
          ['Ask her captain about it', () => { j.verdict = 'ask'; comm('client', 'They\'re for the settlers, Resolute. Nobody protects them, so they\'d like to have a go themselves. Please.'); }],
          ['Say nothing', () => { j.verdict = 'quiet'; comm('reyes', 'I saw nothing, sir. I\'m seeing it very clearly.'); }]]);
      }
      if (RT.w === 1 && x > 1080) { RT.w = 2; spawnFoes(nFoes(3), { x, y: 280, a: between(0.2, 1.2), prey: true }); comm('fang', 'That\'s our toll road, navy! Pay up!'); }
      if (!L.length) {
        if (RT.safe < 2) { failJob('Too many freighters lost, sir. The rest have turned back.'); return; }
        const rep = j.verdict === 'search' ? { uesc: 2, col: -1 } : j.verdict ? { col: 2, uesc: -1 } : { uesc: 1, col: 1 };
        finishJob({ pay: RT.safe === 3 ? 1.2 : 1, rep, lines: chat(['reyes', RT.safe === 3 ? 'All three through the jump point, sir. Not a scratch. Well. Not a big one.' : 'Two of three made it, sir. The third crew are in their lifepods, and swearing. So they\'re fine.'], ['reyes', j.verdict === 'search' ? 'Customs have the rifles. Fleet Command is pleased. The settlers aren\'t.' : j.verdict ? 'And forty crates of farm machinery will reach the settlers. If anyone asks, sir, they\'re very pointy tractors.' : 'The convoy\'s paid in full. I like those ones.']) });
      }
    },
  },
  // a small colony under attack: three waves
  defence: {
    weight: 2,
    make: j => { j.loc = pickOf(['vesta', 'europa', 'ceres', 'mars']); j.place = pickOf(['Halloran\'s Rest', 'Tern Hollow', 'Little Kernow', 'New Whitby', 'Cinder Gap']); j.title = `Defend ${j.place}`; j.pay = 260; },
    call: j => `Captain to the bridge. ${j.place}, a small colony off ${lname(j)}, says pirates are on their way in. Ninety people, one laser, and it's for cutting ice.`,
    steps: j => [[`Reach ${j.place}`, RT.w > 0], ['Beat off three waves', RT.w > 3, `${Math.min(3, Math.max(0, (RT.w || 0) - 1))}/3`]],
    arrive(j) { client(j.place); Object.assign(RT, { w: 0, t: 0 }); FL.engaged = false; RT.d = goalEnt({ kind: 'static', side: 'ally', spr: 'c_habdome', x: 1330, y: 300, r: 24, hp: 280, label: j.place.toUpperCase(), name: j.place, onDead: () => failJob(`${j.place} is gone, sir. Most of them reached the shelters. I'm sorry.`) }); comm('client', `Resolute, this is ${j.place}. We can see them on the scope. We'd feel better if you were a lot closer.`); },
    tick(j, dt) {
      if (RT.w === 0) { if (Math.hypot(P.x - RT.d.x, P.y - RT.d.y) < 330) { RT.w = 1; RT.t = 2; FL.engaged = true; renderObj(); } return; }
      if (foes().length) return;
      if ((RT.t -= dt) > 0) return;
      if (RT.w <= 3) { const n = nFoes(1 + RT.w); spawnFoes(n, { x: RT.d.x, y: RT.d.y, d: 340, a: between(1.2, 4.6), prey: true }); comm(RT.w === 1 ? 'kim' : 'sen', ['Here they come, sir! First wave!', 'Second wave, sir. They\'ve brought friends.', 'Last of them, sir! They\'re throwing in everything!'][RT.w - 1]); RT.w++; RT.t = 5; renderObj(); }
      else finishJob({ pay: 0.8 + 0.4 * RT.d.hp / RT.d.max, rep: { col: 3 }, lines: chat(['client', `They're gone! They're actually gone! Resolute, half of ${j.place} is crying and the other half is cooking you something.`], ['reyes', 'Ninety people, sir. That\'s a good day\'s work.'], ['reyes', 'Though I should warn you, they\'ve named a goat after you.']) });
    },
  },
  // board a derelict and tow it in
  salvage: {
    weight: 2,
    make: j => { j.loc = pickOf(['ceres', 'vesta', 'saturn', 'luna']); j.ship = pickOf(NAMES.m.concat(NAMES.c)); j.aboard = pickOf(['child', 'fang', 'nobody', 'cat']); j.title = `Salvage: the ${j.ship}`; j.pay = 200; },
    call: j => `Captain to the bridge. There's a derelict drifting across the lane at ${lname(j)}. The ${j.ship}, missing for months. Somebody ought to tow her in.`,
    steps: j => [[`Scan the ${j.ship}`, RT.scanned], [`Tow her to ${LOCS[j.loc].port[3]} and dock`, false]],
    arrive(j) {
      Object.assign(RT, { scanned: false, tow: false }); FL.engaged = false;
      RT.d = goalEnt({ kind: 'ship', spr: 'm_freighter', tint: '#8a8a94', x: between(1150, 1450), y: between(220, 380), a: 1, vx: -3, vy: 1.5, r: 15, label: j.ship.toUpperCase(), name: j.ship, tick: (e, dt) => {
        if (!RT.tow) { e.a += dt * 0.25; return; } const d = Math.hypot(P.x - e.x, P.y - e.y), a = Math.atan2(P.y - e.y, P.x - e.x), v = d > 52 ? Math.min(150, (d - 52) * 2.4) : 0; e.vx += (Math.cos(a) * v - e.vx) * dt * 3; e.vy += (Math.sin(a) * v - e.vy) * dt * 3; if (v > 4) e.a += angDiff(e.a, a) * dt * 2; } });
      RT.d.scan = { t: 0, need: 4.5, r: 70, calm: true, done: () => this.board(j) };
    },
    board(j) {
      RT.scanned = true; FL.engaged = true; renderObj();
      ask('sen', j.aboard === 'nobody' ? 'She\'s cold, sir. No air, no power, no life signs. Just dust and a full cargo hold.' : 'She\'s cold, sir. But there\'s one life sign aboard. Faint. Near the galley.', [
        ['Commander, take a team across', () => { sfx('transfer'); const L = { child: chat(['reyes', 'There\'s a boy here, sir. Nine or ten. He\'s been living on tinned peaches. Says his dad went for help.'], ['calder', 'Bring him home, Commander. And find out who his dad is.'], ['lund', 'Already on it, sir. There\'s a man on Ceres who\'s been asking every ship that docks.']), fang: chat(['reyes', 'Our life sign\'s a Black Fang lookout, sir. He threw a saucepan at Marsh.'], ['reyes', 'He\'s also told his friends we\'re here. So. Best get moving.']), cat: chat(['reyes', 'It\'s a cat, sir.'], ['calder', 'Say again?'], ['reyes', 'A cat. Ginger. Very fat. I don\'t know what it\'s been eating and I\'ve decided not to ask.'], ['reyes', 'Chief Adeyemi says it\'s staying. I don\'t think that was a request.']), nobody: chat(['reyes', 'Nobody home, sir. The lifepods are gone and the table\'s laid for dinner. They left in a hurry, but they left.']) }; j.looked = true; talk(L[j.aboard], () => this.tow(j)); }],
        ['Just put a line on her', () => this.tow(j)]]);
    },
    tow(j) { sfx('towline'); RT.tow = true; RT.d.tow = true; RT.d.goal = false; const port = FL.ents.find(e => e.kind === 'port'); if (port) port.goal = true; comm('okonjo', 'Tow line\'s on, sir. She handles like a wardrobe.'); RT.t = 6; renderObj(); },
    tick(j, dt) { if (RT.tow && !RT.jump && (RT.t -= dt) <= 0) { RT.jump = true; spawnFoes(nFoes(j.aboard === 'fang' ? 3 : 2), { d: 320 }); comm('fang', 'Finders keepers, navy! That wreck\'s ours!'); } },
    dock(j, loc) {
      if (loc !== j.loc || !RT.tow) return false; if (Math.hypot(RT.d.x - P.x, RT.d.y - P.y) > 200) { comm('okonjo', 'She\'s still catching up, sir. Give her a moment.'); return true; }
      RT.d.dead = true; RT.jump = false;
      finishJob({ pay: j.looked && j.aboard === 'nobody' ? 1.2 : 1, rep: { col: j.looked && j.aboard === 'child' ? 3 : 1 }, lines: chat([LOCS[loc].ctl, `We have the ${j.ship}. Well, well. We'd given up on her. Salvage fee's on its way over.`], ['reyes', !j.looked ? 'The yard found somebody asleep in the galley, sir. We might look next time.' : j.aboard === 'child' ? (j.loc === 'ceres' ? 'His dad was on the dock, sir.' : 'His dad\'s on the first ship from Ceres, sir. They\'ve already talked.') + ' I had something in my eye. So did Kim.' : j.aboard === 'cat' ? 'The cat\'s in Engineering, sir. It has a rank.' : j.aboard === 'fang' ? 'Station security has our saucepan man. Marsh would like the saucepan as a souvenir.' : 'Her crew were picked up months ago, sir. They\'d like their dinner plates back.']) }); return true;
    },
  },
  // collect a prisoner, keep them in the brig, get them to Olympus
  prisoner: {
    weight: 2,
    make: (j, near) => { j.loc = near || pickOf(['ceres', 'vesta', 'mars', 'luna']); [j.who, j.role] = pickOf(PRISONERS); j.stage = 0; j.title = `Prisoner transport: ${j.who}`; j.pay = 240; },
    call: j => `Captain to the bridge. ${lname(j)} is holding ${j.who}, a ${j.role}. Fleet Command wants them at Olympus, and wants us to be the taxi.`,
    steps: j => [[`Dock at ${j.stage ? LOCS[j.from].name : lname(j)} and collect ${j.who}`, j.stage > 0], ...(j.loc === 'lane' ? [['Fight off the rescue', false]] : []), ['Talk to the prisoner in the Deck 4 brig (if you like)', !!j.talked, '', true], ['Dock at Olympus Station', false]],
    arrive(j) {
      Object.assign(RT, { t: 0 });
      if (j.loc === 'lane') { FL.engaged = true; spawnFoes(nFoes(j.tip ? 2 : 4), { d: j.tip ? 300 : 230 }); comm('fang', 'Resolute! You\'ve got a friend of ours. Hand them over and nobody has to walk home!'); comm('reyes', j.tip ? 'Right where our guest said they\'d be, sir. Just the few of them.' : 'They were waiting for us, sir!'); }
      else { const p = FL.ents.find(e => e.kind === 'port'); if (p) p.goal = true; }
    },
    tick(j, dt) {
      if (j.loc !== 'lane' || foes().length || (RT.t += dt) < 2.5) return;
      FL.engaged = false; j.loc = j.back; const to = S.ship.resume || 'olympus'; S.ship.resume = null; comm('reyes', 'That\'s the last of them. Our guest is sulking. Resuming course.'); engage(to);
    },
    dock(j, loc) {
      if (loc !== j.loc) return false;
      if (j.stage === 0) { talk(chat([LOCS[loc].ctl, `One ${j.role}, slightly used. Sign here, here and here. Good luck.`], ['reyes', `${j.who} is in the brig, sir, with Pike. Already complained about the pillow.`], ['reyes', 'Their friends will want them back, sir. You might have a word in the brig before we go, or on the way. Prisoners get chatty.']), () => { j.stage = 1; j.from = loc; j.loc = 'olympus'; j.ambush = true; const p = FL.ents.find(e => e.kind === 'port'); if (p) p.goal = false; sfx('transfer'); toast(`${j.who} is in the Deck 4 brig`); renderObj(); save(); }); return true; }
      finishJob({ dock: true, rep: { uesc: 2, col: j.deal ? 1 : 0 }, lines: chat(['reyes', `Station security has ${j.who}, sir. Officer Pryce sends his thanks and a form.`], ['reyes', j.deal ? 'I passed on that they\'d helped us. It\'ll count for something.' : 'They told Pike he was the best jailer they\'d ever had. He\'s gone a bit pink.']) }); return true;
    },
    brig(j) {
      if (j.talked) { talk(say('prisoner', j.deal ? 'I\'ve told you all I know, Captain. Go on. Shoo.' : 'You had your chance to be nice, Captain.')); return; }
      ask('prisoner', 'So you\'re the captain. Nice ship. Listen, my friends will come for me, halfway to Olympus. I could tell you where, if you\'d put in a word for me.', [
        ['Tell me, and I\'ll speak for you', () => { j.talked = j.deal = true; j.tip = j.ambush; talk(chat(['prisoner', 'They\'ll sit dark, dead ahead, and count on you flying straight. Come in a touch high and you\'ll only meet half of them.'], ['calder', 'Why tell me?'], ['prisoner', 'Because half of them owe me money.'])); }],
        ['I don\'t make deals', () => { j.talked = true; talk(chat(['prisoner', 'Suit yourself. Is it always this cold in here?'], ['calder', 'Only for guests.'])); }],
        ['I\'ll come back', null]]);
    },
  },
  // two ships squaring up: hear both sides, check the facts, make the call
  diplomat: {
    weight: 2,
    make: j => { j.loc = pickOf(['mars', 'mars', 'ceres', 'vesta']); j.d = DISPUTES.indexOf(pickOf(DISPUTES)); j.ship = pickOf(NAMES.m); j.title = 'Diplomatic incident'; j.pay = 200; },
    call: j => `Captain to the bridge. A UESC cutter and a Martian warship have squared up near ${lname(j)}, over ${DISPUTES[j.d].what}. Somebody needs to be the grown-up. I said you were busy, but no luck.`,
    steps: j => RT.fight ? [['Make the Martian ship break off', false]] : [['Hear the UESC cutter', RT.u], [`Hear the ${j.ship}`, RT.m], ['Scan the traffic buoy for the facts', RT.log], ['Fly between the ships and make your ruling', false, RT.left != null ? `${Math.max(0, Math.ceil(RT.left))}s` : '']],
    arrive(j) {
      Object.assign(RT, { u: false, m: false, log: false, fight: false, over: false, left: 120 }); FL.engaged = true; const D = DISPUTES[j.d], x = 1150, y = 300;
      WHO.cutter = { name: 'Lt Alec Dunmore', title: 'UESC cutter Harrier', static: 'AUDIO ONLY' }; WHO.martian2 = { name: `Captain Ilse Brandvold`, title: `OMU ${j.ship}`, static: 'AUDIO ONLY', tone: 'eng' };
      const hear = (k, who, line) => e => { RT[k] = true; e.goal = false; talk(say(who, line)); this.mid(j); };
      goalEnt({ kind: 'ship', spr: 'c_escort', x: x - 90, y, a: 0, r: 14, label: 'HARRIER', use: { label: 'HAIL', r: 62, run: hear('u', 'cutter', D.uesc) } });
      RT.mars = goalEnt({ kind: 'ship', spr: 'm_cruiser', x: x + 90, y, a: Math.PI, r: 22, label: j.ship.toUpperCase(), use: { label: 'HAIL', r: 66, run: hear('m', 'martian2', D.mars) } });
      RT.buoy = goalEnt({ kind: 'static', spr: 'c_buoy', x: x + 30, y: y + 250, r: 8, label: 'TRAFFIC BUOY', scan: { t: 0, need: 3.5, r: 60, done: e => { RT.log = true; e.goal = false; talk(say('sen', D.log)); this.mid(j); } } });
      comm('reyes', 'Both ships have their guns warm, sir. I give them two minutes before somebody does something stupid.');
    },
    mid(j) { renderObj(); if (!RT.mid && (RT.u && RT.m || RT.log)) RT.mid = addEnt({ kind: 'zone', x: 1150, y: 300, r: 10, zone: 26, goal: RT.u && RT.m && RT.log, label: '', name: 'RULING', use: { label: 'RULING', r: 34, pri: 100, run: () => this.rule(j) } }); if (RT.mid) RT.mid.goal = RT.u && RT.m && RT.log; },
    rule(j) {
      const t = DISPUTES[j.d].truth, done = o => { RT.over = true; finishJob(o); };
      ask('reyes', 'Both captains are listening, sir. What\'s it to be?', [
        ['The Harrier is in the right', () => t === 'uesc' ? done({ pay: 1.2, rep: { uesc: 2, mars: 1 }, lines: chat(['martian2', 'Hm. You have the log. Fine. He can have it back. It was a stupid colour anyway.'], ['reyes', 'Facts first, then the ruling. They both respected that, sir.']) }) : this.fight(j)],
        [`The ${j.ship} is in the right`, () => t === 'mars' ? done({ pay: 1.2, rep: { mars: 3 }, lines: chat(['cutter', 'My clock\'s... oh. Oh no. Captain, I... Apologies. To everyone.'], ['martian2', 'An Earther who checks his facts. I will tell them at Port Helios. They will not believe me.']) }) : done({ pay: 0.5, rep: { mars: 1, uesc: -2 }, lines: chat(['cutter', 'With respect, sir, that isn\'t what happened, and I\'ll be putting it in my report.'], ['reyes', 'They\'ve stood down, sir. But I think he had a point.']) })],
        ['You\'re both at fault. Go home', () => t === 'split' ? done({ pay: 1.2, rep: { uesc: 1, mars: 2 }, lines: chat(['cutter', 'Both of us? Twice? ...I may have turned left, sir. A bit.'], ['martian2', 'Ha! Then I too turned left. A bit. Safe flying, little cutter.'], ['reyes', 'I believe that\'s peace, sir. Quick, let\'s leave before it wears off.']) }) : done({ pay: 0.6, rep: { uesc: -1, mars: -1 }, lines: say('reyes', 'They\'ve gone, sir, both of them grumbling. Nobody won. But nobody\'s shooting.') })],
        ['Let me think', null]]);
    },
    fight(j) {
      if (RT.fight || RT.over) return; RT.fight = true; RT.left = null; if (RT.mid) RT.mid.dead = true; const m = RT.mars; for (const e of FL.ents) { e.goal = false; if (e.scan) e.scan.over = true; if (e.use && e.kind !== 'port') e.use = null; }
      Object.assign(m, { side: 'foe', boss: true, hp: 170, max: 170, spd: 44, dmg: 11, orbit: 1, cool: 2, goal: true, onHurt: e => { if (e.hp < 60 && !RT.over) { RT.over = true; e.side = 'neutral'; e.immortal = true; e.tick = o => { o.vx += 1.2; o.a = 0; }; music('crew'); finishJob({ pay: 0.5, rep: { mars: -2, uesc: 1 }, lines: chat(['martian2', 'Enough! We are leaving. Mars will hear about this, Earther.'], ['reyes', 'Nobody died, sir. That\'s about the best I can say for it.']) }); } } });
      sfx('red'); music('drums'); comm('martian2', 'So that is Earth\'s justice! Gunners!'); comm('reyes', 'Shields up! Knock her about a bit, sir, but don\'t finish her. She\'ll break off.'); renderObj();
    },
    tick(j, dt) { if (RT.fight || RT.over || RT.left == null) return; RT.left -= dt; if (RT.left <= 0) this.fight(j); },
  },
  // four points to scan
  survey: {
    weight: 2,
    make: j => { j.loc = pickOf(Object.keys(FINDS)); j.scav = chance(0.45); j.title = `Survey: ${LOCS[j.loc].name}`; j.pay = 150; },
    call: j => `When you have a moment, Captain. Dr Varga has four readings near ${lname(j)} she'd like scanned. She's drawn a diagram. She's laminated it.`,
    steps: () => [['Scan the four survey points', RT.n >= 4, `${RT.n || 0}/4`]],
    arrive(j) {
      Object.assign(RT, { n: 0 }); FL.engaged = false; const F = FINDS[j.loc];
      [[620, 260], [1180, 220], [1540, 560], [1240, 960]].forEach(([x, y], i) => goalEnt({ kind: 'static', spr: 'c_buoy', x: x + between(-60, 60), y: y + between(-40, 40), r: 8, label: `POINT ${i + 1}`, scan: { t: 0, need: 3.5, r: 62, calm: true, done: e => {
        e.goal = false; RT.n++; comm('varga', F[i]); renderObj();
        if (RT.n === 3 && j.scav) { spawnFoes(nFoes(2), { d: 320 }); comm('sen', 'Company, sir. Black Fang scavengers. They want whatever we\'ve found.'); }
        if (RT.n >= 4) finishJob({ rep: { col: 1, uesc: 1 }, lines: chat(['varga', 'All four! Oh, these are wonderful. I shan\'t sleep for a week.'], ['reyes', 'None of us will, sir. She\'s going to present it. With slides.']) });
      } } }));
    },
  },
  // find a named raider captain and bring them in
  bounty: {
    weight: 2,
    make: j => { j.loc = pickOf(['ceres', 'vesta', 'saturn', 'mars']); [j.who, j.nick] = pickOf(CAPTAINS); j.band = pickOf(BANDS); j.hide = Math.random() * 3 | 0; j.title = `Bounty: ${j.who}`; j.pay = 300; },
    call: j => `Captain to the bridge. There's a bounty on ${j.who} of the ${j.band}. Black Fang, and a nasty one. Last seen hiding near ${lname(j)}.`,
    steps: j => [['Scan the hiding places', RT.found, RT.found ? '' : `${RT.n || 0}/3`], [`Bring in ${j.who}`, false]],
    arrive(j) {
      Object.assign(RT, { n: 0, found: false, over: false }); FL.engaged = false; WHO.boss = { name: j.who, title: `Black Fang · ${j.band}`, static: 'NO IMAGE', tone: 'eng' };
      [[1180, 240], [1500, 620], [1150, 980]].forEach(([x, y], i) => { for (let k = 0; k < 5; k++) addEnt({ kind: 'rock', big: k % 2 === 0, x: x + Math.cos(k * 1.26) * 34, y: y + Math.sin(k * 1.26) * 34, r: 7 }); goalEnt({ kind: 'zone', x, y, r: 10, label: `HIDEOUT ${i + 1}`, scan: { t: 0, need: 2.6, r: 88, done: e => { e.goal = false; e.label = ''; RT.n++; if (i === j.hide) this.found(j, e); else comm('sen', pickOf(['Nothing here but dust and beer cans, sir.', 'Warm engine traces, sir. They were here. Not any more.'])); renderObj(); } } }); });
    },
    found(j, at) {
      RT.found = true; FL.engaged = true; for (const e of FL.ents) if (e.scan && e.kind === 'zone') { e.scan.over = true; e.goal = false; e.label = ''; }
      spawnFoes(nFoes(2) - 1, { x: at.x, y: at.y, d: 70 });
      const [b] = spawnFoes(1, { x: at.x, y: at.y, d: 40, as: { spr: 'm_cruiser', tint: FANGTINT, boss: true, hp: 150 + Math.min(80, S.jobsDone * 8), r: 20, spd: 54, dmg: 10, goal: true, label: j.nick.toUpperCase(), name: j.nick } });
      b.onHurt = e => { if (e.hp > e.max * 0.3 || RT.over) return; RT.over = true; e.immortal = true; e.side = 'neutral'; e.goal = false; e.tick = (o, dt) => { o.vx *= 1 - dt * 2; o.vy *= 1 - dt * 2; }; for (const f of foes()) f.run = true; this.yield(j); };
      comm('boss', pickOf(['The navy! For me! I\'m touched. Get them!', 'You picked the wrong rock to look under, Captain!']));
    },
    yield(j) {
      ask('boss', 'All right! All right, stop! My engines are gone. You\'ve got me. Or... let me limp off, and I\'ll give you every hideout from here to ' + (j.loc === 'ceres' ? 'Saturn' : 'Ceres') + '.', [
        ['You\'re under arrest', () => finishJob({ pay: 1.2, rep: { uesc: 2, col: 1 }, lines: chat(['reyes', `The Blades are towing ${j.nick} in, sir. Bounty's paid.`], ['reyes', 'They asked for your autograph. I said you were shy.']) })],
        ['Give me the hideouts, then go', () => finishJob({ pay: 0.5, rep: { col: 3, uesc: -1 }, lines: chat(['boss', 'A pleasure doing business. You\'re wasted on that side, Captain.'], ['reyes', 'Eleven hideouts, sir. That\'s a quiet year for the settlers. Fleet Command won\'t love it. I do.']) })]]);
    },
  },
};

// ---------------------------------------------------------------- finding work
function makeJob(o = {}) {
  let list = Object.entries(JOBS).filter(([k]) => k !== S.lastType && !S.board.some(b => b.job.type === k) && k !== o.not);
  if (o.near) list = list.filter(([k]) => ['escort', 'prisoner'].includes(k) ? o.near !== 'europa' : true);
  const total = list.reduce((n, [, v]) => n + v.weight, 0); let r = Math.random() * total, type = list[0][0];
  for (const [k, v] of list) { r -= v.weight; if (r <= 0) { type = k; break; } }
  if (o.type) type = o.type;
  const j = { type, id: Date.now() % 1e7 }; JOBS[type].make(j, ['escort', 'prisoner'].includes(type) ? o.near : undefined);
  j.pay = Math.round((j.pay * between(0.9, 1.15) + S.jobsDone * 5) / 10) * 10; return j;
}
const brief = j => JOBS[j.type].call(j).replace(/^Captain to the bridge\. |^When you have a moment, Captain\. /, '');
function logJob(j) { S.board = S.board.filter(b => b.job.id !== j.id); S.board.push({ job: j, left: 3 }); if (S.board.length > 3) S.board.shift(); }
function offer(j, who = 'reyes', call) {
  ask(who, call ? JOBS[j.type].call(j) : brief(j), [
    [call ? 'On my way' : `We'll take it · ${j.pay} Helite`, () => accept(j)],
    ['Send the Blades instead', () => sendBlades(j)],
    [call ? 'Log it and carry on' : 'Not this time', () => { logJob(j); if (call) comm('reyes', 'Logged, sir. It\'ll be on the Tasking Board for a while.'); }, true]]);
}
function accept(j) {
  S.job = j; S.board = S.board.filter(b => b.job.id !== j.id); renderObj(); save();
  const go = () => {
    if (S.ship.to) { comm('reyes', `We'll turn for ${lname(j)} as soon as we arrive, sir.`); return; }
    if (j.loc === S.ship.loc && !S.ship.docked) { const there = FL.loc === j.loc; if (!FL.on) takeConn(); if (there) jobHere(j); else if (FL.loc !== j.loc) buildScene(j.loc);
      if (S.ship.berth && !(j.type === 'prisoner' && JOBS.prisoner.dock(j, j.loc))) undock(true);   // a prisoner comes aboard while we're tied up here
    } else openNav(j.loc);
  };
  if (FL.on) go(); else goBridge(go);
}
/** "On my way": a quick fade to the bridge, and Calder in the chair. */
function goBridge(then) {
  const sit = () => { S.area = 'bridge'; sitAt(BR.seats[0].x, BR.seats[0].y, 'n', 'chair'); S.stand = { x: BR.seats[0].x, y: BR.seats[0].y - 14 }; showLoc(); then && then(); };
  if (S.area === 'bridge') { sit(); return; }
  travel('bridge', BR.seats[0].x, BR.seats[0].y - 14, 'n'); pending.then = sit;
}
function sendBlades(j) { S.blades = { t: 40, title: j.title, pay: j.pay, risk: JOBS[j.type].weight === 3 ? 0.25 : 0.4 }; S.lastType = j.type; S.board = S.board.filter(b => b.job.id !== j.id); S.callT = between(480, 720); comm('reyes', 'Aye, sir. The Blades are on their way. I\'ll let you know.'); save(); }
function callTick(dt) {
  if (S.blades && (S.blades.t -= dt) <= 0) {
    const b = S.blades; S.blades = null;
    if (chance(b.risk)) { S.rep.col = clamp(S.rep.col - 1, -10, 10); comm('reyes', `Word from the Blades, sir. ${b.title}: it went badly. Everyone's home, but the job isn't done.`); }
    else { const p = Math.round(b.pay * 0.05) * 10; S.helite += p; comm('reyes', `The Blades are back, sir. ${b.title}: all done. Our share's ${p} Helite.`); }
    save();
  }
  if (!cleared() || !S.calls || S.job || S.ship.to || S.menu || S.cut || FL.engaged || foes().length || !$('end').hidden || S.blades || (S.area === 'range' && RANGE.on)) return;
  if ((S.callT -= dt) > 0) return;
  S.callT = between(480, 720); keys.clear(); sfx('yellow', 0.6); offer(makeJob(), 'reyes', true);
}
function boardMenu(who, intro) {
  if (S.job) { ask(who, `We're on a job already, sir: ${S.job.title}. Next stop, ${lname(S.job)}.`, [['Carry on', null], ['Drop the job', () => failJob('I\'ll tell them we\'re not coming, sir. They won\'t be happy.')]]); return; }
  while (S.board.length < 3) S.board.push({ job: makeJob(), left: 3 });
  ask(who, intro, [...S.board.map(b => [`${b.job.title} · ${lname(b.job)} · ${b.job.pay} Helite`, () => offer(b.job)]), ['Nothing today', null]]);
}
const repWord = v => v >= 7 ? 'heroes' : v >= 3 ? 'friends' : v > -3 ? 'polite' : v > -7 ? 'wary' : 'hostile';

// ---------------------------------------------------------------- the crew and the station, now that the Resolute can sail
person('prisoner', 'The prisoner', 'In the brig', 'civ', 83);
if (CREW) {
  const reyes0 = reyesTalk;
  reyesTalk = function () {
    if (!S.done.hale) return reyes0();
    if (!S.flags.ready) { S.flags.ready = 1; return { lines: reyes0().lines.concat(say('reyes', 'I can call you already, sir. We\'re cleared to sail, and the Tasking Board\'s full. Take the chair whenever you like.')), done: reyesMenu }; }
    return { lines: null, done: reyesMenu };
  };
  const reyesMenu = () => ask('reyes', S.job ? `We're on a job, sir: ${S.job.title}.` : pickOf(['What do you need, sir?', 'Sir?', 'All quiet, sir. Suspiciously.']), [
    [S.job ? 'Remind me about it' : 'Is there any work?', () => S.job ? boardMenu('reyes') : boardMenu('reyes', 'Three on the board, sir. Take your pick.')],
    ['How do people see us?', () => talk(say('reyes', `${S.jobsDone} jobs done, sir, and ${S.helite} Helite in the locker.`, `Fleet Command: ${repWord(S.rep.uesc)}. Mars: ${repWord(S.rep.mars)}. The colonies: ${repWord(S.rep.col)}.`))],
    [S.calls ? 'Hold my calls' : 'Start calling me again', () => { S.calls = !S.calls; if (S.calls) S.callT = 60; comm('reyes', S.calls ? 'I\'ll call you when something comes up, sir.' : 'No calls, sir. The board\'s there if you want it.'); }],
    ['Carry on', null]]);
  // the captain's chair: sit, then take the conn
  const chair0 = sitChair;
  sitChair = function () {
    if (!cleared()) return chair0();
    sitAt(BR.seats[0].x, BR.seats[0].y, 'n', 'chair');
    if (S.ship.to || !S.ship.docked) { takeConn(); return null; }
    ask('okonjo', S.job ? `Captain on the bridge. ${lname(S.job)} is marked on the map, sir. Shall I plot it?` : 'Captain on the bridge. All clamps green, sir. Shall we take her out?', [['Plot a course', () => openNav()], ['Cast off and fly around', castOff], ['Just sitting', null]]); return null;
  };
  for (const u of AREAS.bridge.uses) if (u.label === 'SIT' && u.x === BR.seats[0].x) u.run = () => sitChair();
  // under way, or away from Olympus, the crew have different things to say
  const here = whereNow, at = o => o[S.ship.to ? 'to' : S.ship.loc] ?? o.any, name = () => LOCS[S.ship.loc].name;
  const AWAY = {
    okonjo: () => say('okonjo', S.ship.to ? `${LOCS[S.ship.to].name}, dead ahead, sir. She's running like silk.` : S.ship.berth ? 'Tied up and quiet, sir. I\'ve got my boots off. You didn\'t see that.' : 'Holding station, sir. She pulls to the left a bit. I like that about her.'),
    hallam: () => say('hallam', S.ship.loc === 'olympus' && !S.ship.to ? 'We\'re just off Olympus, sir. I\'ve plotted the way home. It\'s a very short line.' : `We're ${here()}, sir. I've plotted the way home too. Just in case. Four ways.`),
    sen: () => say('sen', at({ to: 'Nothing on the scope but us, sir. I\'ll shout if that changes.', olympus: 'Busy scope, sir. Everybody in the system wants to park at Olympus.', luna: 'Cranes, tugs and half a cruiser on the scope, sir. The Yards never stop.', mars: 'Three Martian patrols on the scope, sir. They\'re pretending not to look at us. I\'m doing the same.',
      ceres: 'Rocks, sir. Lots of rocks. One of them just hailed a taxi, so that one\'s a ship.', vesta: 'Mining drones all over the scope, sir. They wave if you ping them.', europa: 'Jupiter\'s shouting on every band, sir. I\'ve turned the big fella down.', saturn: 'The rings play havoc with the scope, sir. Beautiful, though. I\'m not complaining.', any: 'Empty space, sir. Which is what it always looks like just before it isn\'t.' })),
    lund: () => say('lund', at({ to: 'It goes quiet between worlds, sir. Just us and the football scores.', olympus: 'Olympus Traffic says hello, sir. Then goodbye. Then hello to somebody else.', luna: 'The Yards have music on over the work channel, sir. Somebody down there can really sing.', mars: 'All the chatter\'s Martian here, sir. My accent makes them laugh. I\'m choosing to enjoy it.',
      ceres: 'Lots of chatter at Ceres, sir. Mostly miners arguing about football.', vesta: 'Vesta Rock sent us a recipe, sir. For soup. I don\'t think it was meant for us.', europa: 'The Ice Station has called four times, sir. They just want to chat. I don\'t mind.', saturn: 'Kessler Deep\'s very polite and very brief, sir. They like it quiet out here.', any: 'Nobody out here but us, sir. And whoever\'s listening.' })),
    kim: () => say('kim', S.ship.berth ? `Weapons cold while we're tied up at ${name()}, sir. They asked nicely. I sulked.` : at({ mars: 'Weapons are safe, sir. This close to Mars I\'m not even pointing at things.', olympus: 'Weapons warm, sir. Safeties on till we\'re clear of Olympus. They\'re fussy about that.', any: 'Weapons warm and ready, sir. I\'m a different person.' })),
    rook: () => say('rook', S.ship.hull < maxHull() * 0.7 ? 'We\'re carrying some damage, sir. The Chief has a list. It has a second page.' : 'Both cores up and purring, sir.'),
    ellis: () => say('ellis', S.ship.to ? 'Good to be moving again, Captain! The deck hums when we\'re under way. Can you feel it?' : S.ship.berth ? `Morning, Captain! Or evening. What time do they keep at ${name()}?` : `Afternoon, Captain! Everyone's been up to the window for a look at ${at({ olympus: 'Earth', luna: 'the Moon', mars: 'Mars', europa: 'Jupiter', saturn: 'the rings', lane: 'nothing at all', any: 'the Belt' })}.`), vance: () => say('vance', at({ to: 'I like watching the stars go by, sir. Nobody\'s asked me to clean one yet.', olympus: 'Look at her, sir. Earth. You can see the weather coming in over my mum\'s house.', luna: 'You can see the old landing sites from here, sir. If you squint. And cheat.', mars: 'Mars, sir! My gran said never to trust it. She never said it was pretty.', ceres: 'That\'s Ceres, sir. It looks like a potato. A very important potato.', vesta: 'I didn\'t know a rock could look lonely, sir. Then I saw Vesta.', europa: 'Jupiter, sir. It doesn\'t fit in the window. It doesn\'t fit in my head.', saturn: 'The rings, sir. I\'ve been stood here an hour. Don\'t tell the Chief.', any: 'Nothing out there at all, sir. I keep looking anyway.' })),
    lewin: () => say('lewin', 'Just doing the rounds, sir. All quiet on Deck 2.'), diaz: () => say('diaz', 'If there\'s a boarding, sir, can it be me? Marsh went last time.'),
    chief: () => say('chief', S.ship.hull < maxHull() * 0.7 ? 'Look what you\'ve done to her, Captain. Look at it. I\'ll fix it. But look at it.' : 'She likes to run, Captain. She\'s like me. She only aches when she sits still.'),
    brandt: () => say('brandt', 'Pads are warm, sir. Point me at somewhere and I\'ll put somebody on it.'), moreau: () => say('moreau', 'Sickbay\'s stocked, Captain. Kindly don\'t give me a reason to use it.'),
    rios: () => say('rios', 'Petrel and Wren are fuelled, sir. Say the word.'), ross: () => say('ross', 'Back to stew, sir. I dream about that noodle place on the Promenade.'),
    pike: () => say('pike', S.job && S.job.type === 'prisoner' && S.job.stage ? 'Our guest\'s in cell one, sir. Polite. Too polite.' : 'Quiet down here, sir. Dunn\'s teaching himself the harmonica. Please find us a real criminal.'),
    dunn: () => say('dunn', S.ship.to ? 'Are we moving, sir? Nobody tells me anything in here.' : 'Have we stopped, sir? Where are we? Nobody tells me anything in here.'),
  };
  for (const A of Object.values(AREAS)) if (A.ship) for (const n of A.npcs) if (AWAY[n.id]) { const t0 = n.talk; n.talk = () => away() ? AWAY[n.id]() : t0(); }
  const awayUse = (area, x, label, lines) => { const u = AREAS[area].uses.find(q => Math.abs(q.x - x) < 2 && (!label || q.label === label)); if (!u) return; const r0 = u.run; u.run = () => away() ? lines() : r0(); };
  const sv = BR.stations.find(s => s.label === 'SURVEY'), ms = BR.stations.find(s => s.label === 'MASTER SYSTEMS');
  awayUse('bridge', sv.x, 'USE', () => say('sys', S.ship.to ? `UNDER WAY. Destination: ${LOCS[S.ship.to].name}. ${Math.round(S.ship.prog * 100)} per cent of the way there.` : `POSITION: ${name()}, ${LOCS[S.ship.loc].sub}. ${S.ship.berth ? 'Docked.' : 'Holding station.'}`));
  awayUse('bridge', ms.x, 'USE', () => say('sys', `UESC RESOLUTE. Shields ${Math.round(S.ship.sh / maxSh() * 100)} per cent. Hull ${Math.round(S.ship.hull / maxHull() * 100)} per cent. Crew 120. One captain, on duty.`));
  const SIGHT = { olympus: 'Earth, huge and blue, with Olympus Station shining just off the bow.', luna: 'The Moon, grey and close. The lights of Tycho Yards crawl along the edge of a crater.', mars: 'Mars, rust red from edge to edge, with a thin line of dust along the horizon.', ceres: 'Ceres, dark and battered, with the Waystation\'s lamps blinking beside it.', vesta: 'Vesta, a great scarred lump of rock. Tiny lights move about in the diggings.', europa: 'Jupiter, banded in cream and orange, and too big to take in at once. Europa gleams in front of it like a pearl.', saturn: 'Saturn, pale gold. The rings run straight as a road, all the way out into the dark.', lane: 'Nothing but stars. No world is close enough to look like more than one of them.' };
  const sight = () => S.ship.to ? 'Stars stream past in long blue lines. Somewhere behind us, one of them is home.' : SIGHT[S.ship.loc];
  awayUse('corridor', 394, 'LOOK', () => say('note', sight(), 'You could stand here for an hour. You have about a minute.'));
  // the captain's log, written wherever she is
  const LOGS = { olympus: ['Off Olympus Station, in sight of home.', 'Commander Reyes has a list of things to do when we dock. It has headings.'], luna: ['Off Tycho Yards, at the Moon.', 'They build cruisers down there. The Chief has asked twice if we can stop for parts. She means a new ship.'], mars: ['In Mars orbit, off Port Helios.', 'Nobody has shot at us and nobody has smiled at us. For Mars, that\'s a warm welcome.'],
    ceres: ['At Ceres Waystation, in the Belt.', 'Honest people, bad coffee. I\'ve had worse days and better coffee.'], vesta: ['At Vesta Rock, out in the Belt.', 'Two hundred miners and one window. They let me look out of it. I think it was an honour.'], europa: ['At Europa, with Jupiter filling half the sky.', 'The Ice Station keeps inviting us to dinner. I think they\'re lonely. I think we should go.'], saturn: ['At Kessler Deep, under Saturn\'s rings.', 'It\'s a long way from home out here. The crew have gone quiet. It\'s the good kind of quiet.'], lane: ['Stopped in open space, between worlds.', 'I don\'t much like it out here. There\'s nowhere to hide, for us or for them.'] };
  awayUse('qtrs', 47, 'USE', () => {
    const [a, b] = S.ship.to ? [`Under way to ${LOCS[S.ship.to].name}.`, 'A hundred and twenty people aboard, and most of them asleep. This is the best part of the job.'] : LOGS[S.ship.loc];
    return say('note', `Personal log. ${S.ship.berth ? `Docked at ${name()} for a while.` : a}`, b, S.ship.hull < maxHull() * 0.7 ? 'We\'re carrying damage. The Chief hasn\'t shouted at me yet, which is worse.' : S.job ? `Current job: ${S.job.title}. ${lname(S.job) === name() && !S.ship.to ? 'We\'re in the right place, at least.' : `That means ${lname(S.job)}.`}` : S.jobsDone ? `Jobs done so far: ${S.jobsDone}. No orders for now. I could get used to that.` : 'No orders for now. I could get used to that.');
  });
  awayUse('arm', ARM.racks[0].x, 'LOOK', () => say('note', 'Mk 4 pulse rifles. Fast, accurate, a bolt that goes where you point it. ' + (S.ship.berth ? `Locked down while we're docked at ${name()}.` : 'Charged and ready, in case somebody comes aboard without being asked.')));
  awayUse('d5', 330, 'LOOK', () => say('note', 'The observatory. ' + sight()));
  awayUse('archive', ARC.OX, 'USE', () => say('note', 'The orrery lights up: the Sun, the inner worlds, the Belt, Jupiter and the giants.', `A tiny gold dot blinks: the Resolute, ${here()}.`));
  awayUse('corridor', 300, 'READ', () => say('note', 'Notices. ALL HANDS: shore leave is over. You know who you are.', 'Found: one sock, grey. See Quartermaster Morrow. Bring proof.'));
  awayUse('sci', 140, 'LOOK', () => say('note', `The big display shows ${S.ship.to ? 'the road ahead' : S.ship.loc === 'lane' ? 'a great deal of nothing' : name()}, in more detail than anyone needs. Dr Varga has drawn arrows on it.`));
  const lock = AREAS.corridor.uses.find(u => u.label === 'ASHORE'), ashore = lock.run;   // no going ashore when there's no shore
  Object.defineProperty(lock, 'label', { get: () => away() ? 'LOOK' : 'ASHORE' }); Object.defineProperty(lock, 'walk', { get: () => away() ? null : 'n' });
  lock.run = () => S.ship.berth ? say('note', `The airlock. ${LOCS[S.ship.loc].name} is on the other side, but there\'s no shore leave here. You can hear somebody singing.`) : away() ? say('note', 'The airlock, sealed. On the other side is a great deal of nothing. Olympus is the place to go ashore.') : ashore();
  // the brig's guest
  const cell = { id: 'prisoner', x: 62, y: BRIG.y0 + 30, face: 's', seated: true, r: 34, talk: () => { JOBS.prisoner.brig(S.job); return null; } };
  const held = () => !!(S.job && S.job.type === 'prisoner' && S.job.stage > 0);
  Object.defineProperty(cell, 'gone', { get: () => { if (held()) WHO.prisoner.name = S.job.who, WHO.prisoner.title = S.job.role; return !held(); } }); AREAS.brig.npcs.push(cell);
  Object.defineProperty(AREAS.brig.uses.find(u => u.x === 62), 'off', { get: held });
  // Olympus: the Tasking Board, the refit desk, and people who've heard of you
  const tb = AREAS.fc.uses.find(u => u.x === 332), tb0 = tb.run; tb.run = () => { if (!cleared()) return tb0(); WHO.board = { name: 'Tasking Board', title: 'Fleet Command', static: 'TASKING' }; boardMenu('board', 'UESC RESOLUTE: cleared to sail. Open tasks:'); return null; };
  const after = (area, id, f) => { const n = AREAS[area].npcs.find(q => q.id === id), t0 = n.talk; n.talk = () => cleared() && f() || t0(); };
  after('fc', 'marlow', () => S.jobsDone ? say('marlow', `${S.jobsDone} job${S.jobsDone > 1 ? 's' : ''} off my board, Commander. ${S.rep.uesc >= 3 ? 'The Admiral mentioned you by name. In a nice voice.' : 'Keep going. It fills up faster than you can empty it.'}`) : say('marlow', 'You\'re cleared to sail, Commander. The Tasking Board\'s on the wall there. Help yourself. Please.'));
  after('berth', 'pryce', () => S.rep.col >= 3 ? say('pryce', 'Commander! My sister lives out in the Belt. Says the lanes are safer with you about.', 'Still can\'t let you off the forms.') : S.jobsDone ? say('pryce', 'Back again, Commander. Anything to declare? Souvenirs? Prisoners? Derelicts?') : null);
  after('prom', 'martian', () => S.rep.mars >= 3 ? say('martian', 'Commander Calder! At Port Helios they tell stories about you. Good ones! I was surprised too.') : S.rep.mars <= -3 ? say('martian', 'I know your name, Commander. At Port Helios they say it, and then they spit.') : null);
  after('prom', 'kidd', () => S.jobsDone >= 2 ? say('kidd', 'You HAVE shot a pirate! It was on the news! Was it TWO pirates?') : null);
  const vega = AREAS.berth.npcs.find(n => n.id === 'vega'), vega0 = vega.talk;
  const FIT = [['shield', 'Shields', 'Stronger shields'], ['hull', 'Hull plating', 'Tougher hull'], ['beam', 'Beam cannons', 'Beams hit harder'], ['torp', 'Torpedo tubes', 'Faster, heavier torpedoes']];
  const refit = () => ask('vega', `I can fit her out, Commander, if you've the Helite. You have ${S.helite}.`, [...FIT.map(([k, n, d]) => { const lv = S.up[k], cost = 250 * (lv + 1); return [lv >= 3 ? `${n}: fully fitted` : `${n} ${'I'.repeat(lv + 1)} · ${d.toLowerCase()} · ${cost} Helite`, () => { if (lv >= 3) { talk(say('vega', 'That\'s as good as it gets, Commander. Any more and she\'d need a bigger berth.')); return; } if (S.helite < cost) { talk(say('vega', `That one's ${cost} Helite, Commander. Come back when you've done a few more jobs.`)); return; } S.helite -= cost; S.up[k]++; repairShip(); sfx('repair'); toast(`Fitted: ${n} ${'I'.repeat(S.up[k])}`); refit(); }]; }), ['Not today', null]]);
  vega.talk = () => { if (!cleared()) return vega0(); refit(); return null; };
}

// ---------------------------------------------------------------- the side bar's objectives, once you can sail
const obj0 = renderObj;
if (CREW) renderObj = function () {
  if (!S.done.hale) return obj0();
  obj0();   // keeps the ticks for the walking objectives up to date
  const li = (t, c, n, k) => `<li class="${c}">${k ? '<span class="k">NOW</span>' : ''}${t}${n ? `<span class="c">${n}</span>` : ''}</li>`;
  let html = '', done = 0, total = 0;
  if (S.job) {
    const st = JOBS[S.job.type].steps(S.job), there = S.ship.loc === S.job.loc && !S.ship.to, cur = there ? st.find(s => !s[1] && !s[3]) : null;
    html = `<li class="ttl">${S.job.title}</li>` + (there && FL.on ? '' : li(`Fly to ${lname(S.job)}`, there ? 'done' : 'cur', '', !there)) + st.filter(s => !FL.on || !s[1]).map(s => li(s[0], s[1] ? 'done' : s === cur ? 'cur' : s[3] ? 'opt' : '', s[1] ? '' : s[2], s === cur)).join('');
    done = (there ? 1 : 0) + st.filter(s => s[1]).length; total = 1 + st.length;
  } else {
    html = li('Take the captain\'s chair and fly', S.flags.sailed ? 'done' : 'cur', '', !S.flags.sailed) + li('Find a job: ask Reyes, a port, or the Tasking Board', S.flags.sailed ? 'cur' : '', '', S.flags.sailed);
    done = S.flags.sailed ? 1 : 0; total = 2;
  }
  if (!FL.on) html += OBJ.filter(o => o.opt && !S.done[o.id] && !(away() && ['stn', 'drink'].includes(o.id)))   /* no sightseeing on Olympus from out here */.map(o => li(o.text, 'opt', o.n ? `${Math.min(o.c(), o.n)}/${o.n}` : '')).join('');
  $('objl').innerHTML = html; $('objn').textContent = `${done}/${total}`;
  $('tag').textContent = S.ship.docked ? 'CAPTAIN\'S CHAIR · IN DOCK' : S.ship.berth ? 'CAPTAIN\'S CHAIR · DOCKED AT ' + LOCS[S.ship.loc].name.toUpperCase() : S.ship.to ? 'CAPTAIN\'S CHAIR · UNDER WAY' : 'CAPTAIN\'S CHAIR · ' + (LOCS[S.ship.loc].map ? 'AT ' + LOCS[S.ship.loc].name.toUpperCase() : 'IN DEEP SPACE');
};
if (CREW) setInterval(() => { if (FL.on && S.job && S.job.type === 'diplomat' && !busy()) renderObj(); }, 500);   // its clock
