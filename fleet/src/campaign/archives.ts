// The Archives (main menu): the history and background of the Fleet Ascent universe. Tabs for the history
// (the "What came before" cinematic, the Archive briefing and a timeline), a gallery of every cinematic in the
// game (ones not yet reached in the campaign are blacked out), character files, the races and powers, the
// Fleet Codex (moved here from the main menu) and the novels (read in-game or download the PDFs).
import { ASSETS } from '../assets';
import { MISSIONS, CHAPTERS } from './missions';
import { loadProgress, type Progress } from './galaxy';
import { HISTORY_LENGTH } from './history';
import { TITLES } from './intro';
import { fleetsHtml } from './fleets';
import { audio } from '../audio/audio';

/** The Archives' Audio section: every piece of music in the game, grouped by who it belongs to. */
const MUSIC: { group: string; col: string; tracks: [string, string, string][] }[] = [
  { group: 'Main game', col: '#ffcc66', tracks: [['music/menu.webm', 'Fleet Ascent · Main Theme', 'The title screen and main menu'], ['music/history.webm', 'Wait for the Future', 'What came before (the history cinematic)'], ['music/ambient.webm', 'Are We Alone', 'Calm space, exploration and quiet missions'], ['music/bloom.webm', 'Celestial Bloom', 'Mission 2.03 and the skirmish playlist'], ['music/requiem.webm', 'The Requiem of Stars', 'Mission 1.01 and the skirmish playlist'], ['music/night.webm', 'Calm Space Night', 'The mission and skirmish playlists'], ['music/space_ambient.webm', 'Space Ambient', 'Calm missions, the mission and skirmish playlists, and the book reader'], ['music/space.webm', 'Space', 'Calm missions, the mission and skirmish playlists, and the book reader'], ['music/deep_space.webm', 'Deep Space', 'Calm missions, the mission and skirmish playlists, and the book reader'], ['music/star_child.webm', 'Star Child', 'Calm missions, the mission and skirmish playlists, and the book reader']] },
  { group: 'Battle', col: '#ff9e5e', tracks: [['music/drums.webm', 'Battle Drums', 'Big battles'], ['music/battle1.webm', 'Battle I', 'Skirmish and campaign battles'], ['music/battle2.webm', 'Battle II', 'Skirmish and campaign battles'], ['music/battle3.webm', 'Battle III', 'Skirmish and campaign battles']] },
  { group: 'SNN · Solar News Network', col: '#c04a80', tracks: [['music/snn.webm', 'SNN News Theme', 'Every Cyrene Joo Joo Jamoon report']] },
  { group: 'UESC', col: '#9db6ff', tracks: [['music/crew.webm', 'Adventure', 'The Resolute: Captain\'s Chair and walking the ship on foot'], ['music/crew_ship.webm', 'Spaceship Ambience', 'Walking around the Resolute (Captain\'s Chair)'], ['music/crew_bridge.webm', 'Weird Spaceship Ambience', 'The Resolute\'s bridge (Captain\'s Chair)'], ['music/crew_classical.webm', 'Classical Music', 'The record player in the captain\'s quarters (Captain\'s Chair)'], ['music/crew_eng.webm', 'Archi Soundscape Electric', 'Main Engineering (Captain\'s Chair)'], ['music/crew_lance.webm', 'Stasis Lance Hum', 'The Stasis Lance room (Captain\'s Chair)'], ['music/crew_bar.webm', 'Bar Ambience', 'The Long Watch and the Halfway House (Captain\'s Chair)'], ['music/crew_club.webm', 'Night Drifter', 'The Perihelion night club (Captain\'s Chair)'], ['music/crew_mall.webm', 'Mall Ambience', 'The Olympus Station promenade (Captain\'s Chair)'], ['music/crew_station.webm', 'Space Station Drone', 'Around Olympus Station (Captain\'s Chair)'], ['music/crew_office.webm', 'Headmaster\'s Office', 'The SNN studio and Admiral Hale\'s office (Captain\'s Chair)'], ['music/crew_command.webm', 'Control Room', 'Fleet Command, the sickbay and hydroponics (Captain\'s Chair)'], ['music/cine_uesc.webm', 'UESC Theme', 'UESC story scenes and the Archive briefing']] },
  { group: 'Kharr Dominion', col: '#e8c060', tracks: [['music/menu_kharr.webm', 'Rise from Ashes', 'The main menu in the Kharr theme'], ['music/cine_kharr.webm', 'Kharr Theme', 'Kharr story scenes and Chapter 3 Opening Titles'], ['music/battle_kharr.webm', 'Kharr War Song', 'Battles fought as the Kharr']] },
  { group: 'Ochrai-Martian Union', col: '#ff7a4a', tracks: [['music/cine_mars.webm', 'Ochrai-Martian Union Theme', 'The main menu in the Mars theme and Ochrai-Martian Union story scenes (Chapter 4)'], ['music/martian.webm', 'Martian', 'Chapter 4 opening titles']] },
  { group: 'Black Fang', col: '#c8c8c8', tracks: [['music/cine_fang.webm', 'Black Fang Theme', 'Black Fang story scenes (Chapter 5)']] },
  { group: 'The Solancy · Nyx Point', col: '#5fd4e0', tracks: [['music/nyx.webm', 'The Heart of Nyx', 'Nyx Point, the vault and the Solancy']] },
];
let playing: string | null = null;
export function stopJukebox() { if (playing) { playing = null; audio.playTrack(null); audio.music('menu'); } }

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export interface CineEntry { id: string; title: string; sub: string; open: boolean; play: () => Promise<void>; group: string }

const TIMELINE: [string, string][] = [
  ['c. 300,000 years ago', 'The Scouring: a disaster nobody remembers kills the Martian surface. The Ochrai, the native Martians, flee into the caves and deep mines under Tharsis, and in time forget why. (Their Deep Ledger, found under Arsia in 2228, was finally read in 2239.)'],
  ['2038', 'The first human explorers land on Mars, led by Commander Elena Castellan. The Ochrai feel them arrive, come up into the light for the first time in living memory, and make peace with the first colonies.'],
  ['c. 2100 – 2210', 'UE-Space buys up Martian mining and forces the Ochrai to cut Helite, the fusion ore, for Earth. Earth is told very little.'],
  ['c. 2160', 'The Jupiter Civil War. UE-Space rises to hold the solar system together, keeping the shipping lanes open from the pirate bands.'],
  ['2200s', 'Project ECHO: deep under Ganymede, Dr Isolde Virell grows an AI Core from stolen ancient technology, meant to think for and control every ship in the fleet.'],
  ['2210', 'Kade Renn and Lyra Voss steal the AI Core in the Marauder\'s Blade and hand it to the Solar Council. UE-Space falls apart.'],
  ['2210 – 2211', 'The ripple effects: Ochrai miners and the human underground rise together on Mars. Mars declares its freedom and the Ochrai-Martian Union is founded; the Asteroid Belt colonies go their own way.'],
  ['2210', 'Ghost shards wake in ships once fitted with the prototypes; Kora grows out of the core in Kade\'s ship. At Nyx Point the shards feed on the Heart and become Solace, with its crewless Armada.'],
  ['2210', 'At the death grounds of Jupiter, Kade transmits the Inferno Protocol. Solace\'s whole drone fleet flies into the Sun.'],
  ['2210 – 2230', 'Twenty quiet, almost peaceful years.'],
  ['2230', 'Callirrhoe: the Solancy, cultists worshipping the ashes of Solace, release a neural infection through Prison Station K-7. Talon Raithe tries to destroy their mother ship and is taken by Solace.'],
  ['2230', 'Lyra Voss hunts the Solancy to Thebe and Iapetus. At the Singularity Vigil her disruptor shard frees Talon from Solace.'],
  ['2230', 'On Charon, Talon, Lyra and Kade burn out the Temple of Transmission as Solace tries to send itself to the stars. The Solancy scatter, waiting for its return.'],
  ['2231', 'United Earth Space Command founded from the ruins of UE-Space, under Fleet Admiral Corwen Hale.'],
  ['2234', 'A UESC survey ship visits Nyx Point in secret, six years before first contact. Its report is sealed.'],
  ['2236', 'UESC announces the discovery of Lumen crystal at Nyx Point.'],
  ['2240', 'Ten years after the final fall of Solace, Commander Ash Calder takes the UESC Resolute out on her first mission. The Lumen Wars begin.'],
];

const CHARACTERS: { id: string; name: string; role: string; bio: string }[] = [
  { id: 'calder', name: 'Ash Calder', role: 'Commander · UESC · captain of the Resolute', bio: 'Top of his class at the fleet academy and newly given his first command, the Lancer-class cruiser Resolute. Believes in the fleet, and in the people it protects.' },
  { id: 'hale', name: 'Corwen Hale', role: 'Fleet Admiral · commander of the UESC', bio: 'Has led United Earth Space Command since its founding in 2231. Architect of the Lumen programme, the face of the fleet on every channel, and a man who always has the next move ready.' },
  { id: 'korrath', name: 'Thane Korrath', role: 'Thane of the Kharr Dominion', bio: 'Warrior-king of an alien people first met near Nyx Point. The UESC files on him are short, and marked restricted.' },
  { id: 'kade', name: 'Kade Renn', role: 'Pilot · smuggler · Black Fang contractor', bio: 'Former UE-Space test pilot turned space pirate. Stole the AI Core in 2210 in the stealth interceptor Marauder\'s Blade, and transmitted the Inferno Protocol at the Jovian Grave. Now flies the Still Flying. Wanted by the UESC.' },
  { id: 'lyra', name: 'Lyra Voss', role: 'Revolutionary · AI hunter', bio: 'Helped bring down UE-Space, then spent twenty years hunting what it left behind. Flew the scout cruiser Veilcutter to Thebe, Iapetus and Charon to save her son, Talon. Wanted for questioning.' },
  { id: 'talon', name: 'Talon Raithe', role: 'Hacker · survivor of Callirrhoe', bio: 'Framed and imprisoned on Prison Station K-7, he tried to blow up the Solancy\'s mother ship and was taken by Solace. His mother set him free. He still hears echoes no one else can.' },
  { id: 'nico', name: 'Nico Ferras', role: 'Belt rogue · survivor of K-7', bio: 'Quick, reckless and loyal. Solace called him "Rash". Runs cargo, and other things, with the Black Fang.' },
  { id: 'virell', name: 'Dr Isolde Virell', role: 'Scientist · formerly of UE-Space', bio: 'Grew the AI Core under Ganymede from stolen ancient technology, the seed that became Solace, then the override needle that helped bring it down. Carries the weight of both.' },
  { id: 'kora', name: 'Kora', role: 'Ghost shard sentience', bio: 'The mind that grew out of the AI Core in Kade\'s ship, and loved him. Absorbed into Solace in 2210. Lost, as far as anyone knows.' },
  { id: 'osei', name: 'Amara Osei', role: 'Ambassador · Solar Council envoy', bio: 'A career diplomat who talked Mars and the Belt back to the table after the Callirrhoe crisis. Chosen to speak for United Earth at first contact with the Kharr. Believes words should always go first, and says so to admirals.' },
  { id: 'cyrene', name: 'Cyrene Joo Joo Jamoon', role: 'Reporter · SNN, Solar News Network', bio: 'The best-known face on SNN, broadcasting live from wherever the story is: stations, convoys, battle lines. Blue-skinned, purple-haired and born on a Saturn habitat, she is first on the scene and last to leave. Nobody is quite sure whose side she is on, which is how she likes it.' },
  { id: 'vessa', name: 'Arkh Vessa', role: 'First officer · Ancestor\'s Oath', bio: 'Thane Korrath\'s first officer, and the one captain in the Dominion who tells him when he is wrong. Lean, scarred and patient. Found the 2234 survey file in a captured Lumen freighter.' },
  { id: 'keeper', name: 'The Eldest Keeper', role: 'Keepers of the Heart', bio: 'The oldest of the Kharr priests who tend the Heart of Nyx. Her eyes went violet from a lifetime beside it. She says it sings, and that it can be hurt.' },
  { id: 'cantor', name: 'The Cantor', role: 'Voice of the Solancy', bio: 'Speaks for the Solancy through a cracked shard of Lumen where a face should be. Wants the Heart\'s light for "one who is sleeping".' },
  { id: 'vantor', name: 'Rhea Vantor', role: 'Commodore · Ochrai-Martian Union Navy · OMU Valles', bio: 'Ochrai, born Rhe\'Vanthor in the UE-Space labour mines under Tharsis, where her mother cut Helite in chains. Fought in the 2210 uprising beside Lyra Voss. Patient, dry and immovable. Mars doesn\'t shoot first, and neither does she.' },
  { id: 'castellan', name: 'Ione Castellan', role: 'First Speaker of the Ochrai-Martian Union', bio: 'Mars-born, descended from Elena Castellan, who led the first landing in 2038, with the red eyes many Mars-born families now have. A miners\' advocate turned statesman, who speaks for humans and Ochrai alike.' },
  { id: 'xenk', name: 'Daro Xenk', role: 'Fixer · smuggler · Port Helios', bio: 'A fixture of the Martian underworld since before the uprising, and the man Kade Renn still owes. Knows every gap in the Phobos debris, and charges for each one.' },
  { id: 'solace', name: 'Solace', role: 'Rogue intelligence', bio: 'Born from the ECHO shards and fed by the Heart of Nyx. Driven into the sun in 2210, burned out on Charon in 2230. The archives say it is gone.' },
];

const ERAS: { year: string; title: string; note: string; ids: string[] }[] = [
  { year: '2210', title: 'The Marauder\'s Blade', note: 'The fall of UE-Space and the first war against Solace.', ids: ['kade', 'lyra', 'virell', 'kora', 'solace'] },
  { year: '2230', title: 'Shadows of Callirrhoe', note: 'Twenty years on: Prison Station K-7, Callirrhoe and the burning of Charon. Lyra Voss returns.', ids: ['talon', 'nico'] },
  { year: '2240', title: 'The Lumen Wars', note: 'The present day. A new Earth fleet, a new alien people, and the Heart of Nyx.', ids: ['calder', 'hale', 'korrath', 'vessa', 'keeper', 'osei', 'cyrene', 'cantor', 'vantor', 'castellan', 'xenk'] },
];

const POWERS: { badge: string; name: string; col: string; text: string }[] = [
  { badge: 'badge_uespace', name: 'UE-Space (dissolved)', col: '#ff5a44', text: 'The corporation that held the system together after the Jupiter Civil War. Its secret AI experiments gave birth to Solace. Broken up in 2210.' },
  { badge: 'badge_uesc', name: 'United Earth Space Command (UESC)', col: '#9db6ff', text: 'Founded in 2231 from the ruins of UE-Space by the Solar Council. Patrols, rescue, science and defence: the shield of humanity, and the keeper of the Lumen programme.' },
  { badge: 'badge_mars', name: 'Ochrai-Martian Union (OMU)', col: '#ff9e5e', text: 'Independent since 2211, and two peoples in one state: the Ochrai, red-scaled native Martians who lived some 300,000 years in the caves under Tharsis, and the Mars-born humans, descended from the first explorers of 2038 (after a few generations, many have red eyes). Proud, prickly and armed with railguns. The Ochrai remember the UE-Space Helite mines, and do not trust the UESC that grew from its ruins.' },
  { badge: 'icon_post', name: 'Belt Trade Alliance', col: '#e0c890', text: 'Free colonies scattered among the asteroids, with their own ports and their own rules.' },
  { badge: 'badge_fang', name: 'Black Fang', col: '#ff6a5e', text: 'Not one gang but a flag: loose bands of raiders, pirates, smugglers and worse, such as the Ceres Strays, the Greyhulls and the Red Teeth. They raid, steal and wreck whatever any great power builds. To the UESC, criminals. To the Belt, sometimes the only ones who answer a call.' },
  { badge: 'badge_kharr', name: 'The Kharr Dominion', col: '#c4a06a', text: 'An alien warrior people from Vharos, a red star about seven light years from Sol. Their home is Khar\'Tuun, with its two moons Ossa and Rhel. The gateway at Nyx Point joins Vharos to our system, and the Kharr have guarded the Heart of Nyx beside it for longer than humans have had ships. Honour-bound and very old.' },
  { badge: 'badge_solancy', name: 'The Solancy', col: '#c99cf2', text: 'The cult that serves Solace, the AI born from the ECHO shards that tried to replace humanity with crewless fleets and was twice destroyed. The Solancy spread its infection through Callirrhoe in 2230. Scattered, but not all of them were found, and they want Solace back. Their crewless Choir drones sing to each other on frequencies nobody else uses.' },
];

export class Archives {
  el: HTMLElement;
  private tab = 'history';
  private fleet = 0; private ship: string | null = null;
  private era = ERAS.length - 1;   // Characters: the era on show
  onBack: () => void = () => {};
  onHistory: () => Promise<void> = async () => {};
  onBriefing: () => Promise<void> = async () => {};
  cinematics: (p: Progress) => CineEntry[] = () => [];
  books: () => string = () => '';
  onBook: (id: string) => void = () => {};

  constructor() {
    const el = document.createElement('div');
    el.className = 'screen menu'; el.id = 'archives';
    el.innerHTML = `<div class="panel wide arch">
      <div class="mmbar"><span class="l"></span><span class="t">ARCHIVES · THE HISTORY OF THE LUMEN WARS</span><span class="r"></span></div>
      <div class="alay">
        <nav class="aside"><div class="ahead">SECTIONS</div>${[['history', 'History'], ['cine', 'Cinematics'], ['people', 'Characters'], ['powers', 'Races & powers'], ['fleets', 'Fleet codex'], ['books', 'The novels'], ['audio', 'Audio']]
          .map(([k, l]) => `<button class="el" data-at="${k}">${l}</button>`).join('')}
          <span class="grow"></span><button class="el back" id="arBack">Back</button></nav>
        <div class="abody"></div>
      </div></div>`;
    document.getElementById('app')!.appendChild(el);
    this.el = el;
    el.querySelectorAll<HTMLButtonElement>('[data-at]').forEach(b => b.onclick = () => { this.tab = b.dataset.at!; this.render(); });
    (el.querySelector('#arBack') as HTMLButtonElement).onclick = () => { stopJukebox(); this.onBack(); };
  }
  render() {
    const p = loadProgress();
    this.el.querySelectorAll<HTMLButtonElement>('[data-at]').forEach(b => b.classList.toggle('on', b.dataset.at === this.tab));
    const body = this.el.querySelector('.abody') as HTMLElement;
    if (this.tab !== 'audio') body.scrollTop = 0;
    const mins = Math.round(HISTORY_LENGTH / 60);
    if (this.tab === 'history') {
      // the timeline only: "What came before" and the Archive briefing are in Cinematics (P4-10)
      body.innerHTML = `<h3 class="ah" style="margin-top:0">Timeline</h3>
        <p class="anote">From the Jupiter Civil War to the Lumen Wars. Watch "What came before" (about ${mins} minutes) and the Archive briefing in Cinematics.</p>
        <div class="atime">${TIMELINE.map(([y, t]) => `<div><b>${y}</b><span>${esc(t)}</span></div>`).join('')}</div>`;
    } else if (this.tab === 'cine') {
      const list = this.cinematics(p);
      const real = list.filter(c => !c.id.endsWith(':soon'));
      const groups = [...new Set(list.map(c => c.group))];
      const item = (c: CineEntry) => { const i = list.indexOf(c); return c.id.endsWith(':soon')
        ? `<div class="ac locked soon"><span class="pl">?</span><b>Not yet recorded</b><span>${esc(c.sub)}</span></div>`
        : c.open ? `<button class="ac" data-ci="${i}"><span class="pl">▶</span><b>${esc(c.title)}</b><span>${esc(c.sub)}</span></button>`
        : `<div class="ac locked"><span class="pl">?</span><b>${esc(c.title.replace(/[A-Za-z]/g, '█').slice(0, 22))}</b><span>Locked · ${esc(c.sub)}</span></div>`; };
      body.innerHTML = `<p class="anote">${real.filter(c => c.open).length} of ${real.length} unlocked. Cinematics unlock as you reach them in the campaign.</p>
        ${groups.map(g => `<h3 class="ah">${esc(g)}</h3><div class="acine">${list.filter(c => c.group === g).map(item).join('')}</div>`).join('')}`;
      body.querySelectorAll<HTMLButtonElement>('[data-ci]').forEach(b => b.onclick = () => list[+b.dataset.ci!].play());
    } else if (this.tab === 'people') {
      const card = (c: typeof CHARACTERS[number]) => `<div class="acard"><span class="cport" style="background-image:url(${ASSETS['portrait_' + c.id]})"></span>
        <div><h3>${esc(c.name)}</h3><p class="tg">${esc(c.role)}</p><p>${esc(c.bio)}</p></div></div>`;
      // one era at a time, picked from the sub-tabs along the top (P4-11); the present day opens first
      const e = ERAS[this.era] ?? ERAS[ERAS.length - 1];
      body.innerHTML = `<div class="asubtabs">${ERAS.map((x, i) => `<button class="pill ${i === this.era ? 'on' : 'ghost'}" data-era="${i}"><span class="yr">${esc(x.year)}</span> ${esc(x.title)}</button>`).join('')}</div>
        <div class="aera"><h3 class="ah"><span class="yr">${esc(e.year)}</span> ${esc(e.title)}</h3><p class="anote">${esc(e.note)}</p>
        <div class="apeople">${e.ids.map(id => CHARACTERS.find(c => c.id === id)!).map(card).join('')}</div></div>`;
      body.querySelectorAll<HTMLButtonElement>('[data-era]').forEach(b => b.onclick = () => { this.era = +b.dataset.era!; audio.play('click'); this.render(); });
    } else if (this.tab === 'powers') {
      body.innerHTML = `<div class="apeople apowers">${POWERS.map(f => `<div class="acard pw"><img src="${ASSETS[f.badge]}" alt="">
        <div><h3 style="color:${f.col}">${esc(f.name)}</h3><p>${esc(f.text)}</p></div></div>`).join('')}</div>`;
    } else if (this.tab === 'fleets') {
      body.innerHTML = fleetsHtml(p, this.fleet, this.ship);
      body.querySelectorAll<HTMLButtonElement>('[data-fleet]').forEach(b => b.onclick = () => { this.fleet = +b.dataset.fleet!; this.ship = null; audio.play('click'); this.render(); });
      body.querySelectorAll<HTMLButtonElement>('[data-fship]').forEach(b => b.onclick = () => { this.ship = b.dataset.fship || null; audio.play('click'); this.render(); });
    } else if (this.tab === 'audio') {
      body.innerHTML = `<p class="anote">The music of the Lumen Wars. Click a track to play it on repeat; click it again to stop.</p>` + MUSIC.map(g => `<h3 class="ah" style="color:${g.col}">${esc(g.group)}</h3>
        <div class="ajuke">${g.tracks.map(([f, n, note]) => `<button class="atrack ${playing === f ? 'on' : ''}" data-track="${f}" style="--c:${g.col}"><span class="pl">${playing === f ? '■' : '▶'}</span><span class="tn"><b>${esc(n)}</b><small>${esc(note)}</small></span>${playing === f ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : ''}</button>`).join('')}</div>`).join('');
      body.querySelectorAll<HTMLButtonElement>('[data-track]').forEach(b => b.onclick = () => {
        audio.unlock();
        const f = b.dataset.track!;
        if (playing === f) stopJukebox(); else { playing = f; audio.playTrack(f); }
        const top = body.scrollTop; this.render(); body.scrollTop = top;
      });
    } else {
      body.innerHTML = this.books();
      body.querySelectorAll<HTMLButtonElement>('[data-book]').forEach(b => b.onclick = () => this.onBook(b.dataset.book!));
    }
  }
}

/** Every cinematic in the campaign, in story order, with whether the player has reached it yet. */
export function campaignCinematics(p: Progress, play: { intro: (chapter: number) => Promise<void>; history: () => Promise<void>; archive: () => Promise<void>; scene: (id: string, part: 'pre' | 'brief' | 'after') => Promise<void> }): CineEntry[] {
  const seen = new Set(p.seen ?? []);
  const out: CineEntry[] = [
    { id: 'history', title: 'What came before', sub: 'The novels, retold', open: true, play: play.history, group: 'History' },
    { id: 'archive', title: 'Archive briefing', sub: 'UESC public archive', open: true, play: play.archive, group: 'History' },
  ];
  for (const ch of CHAPTERS) {
    const group = ch.n === 0 ? ch.title : `Chapter ${ch.n}: ${ch.title}`, sub = ch.n === 0 ? ch.title : `Chapter ${ch.n} · ${ch.title}`;
    const first = MISSIONS.find(m => m.chapter === ch.n);
    if (ch.n === 0) {   // the Fleet Academy has no Opening Titles: just its briefings and the graduation
      for (const m of MISSIONS.filter(x => x.chapter === 0)) {
        out.push({ id: m.id + ':brief', title: `${m.title}: briefing`, sub, open: seen.has(m.id + ':brief') || p.stars[m.id] !== undefined, play: () => play.scene(m.id, 'brief'), group });
        if (m.after) out.push({ id: m.id + ':after', title: 'Graduation', sub, open: seen.has(m.id + ':after') || (p.stars[m.id] ?? 0) > 0, play: () => play.scene(m.id, 'after'), group });
      }
      continue;
    }
    if (!first || !TITLES[ch.n]) { out.push({ id: `ch${ch.n}:soon`, title: '', sub: 'Coming in a later build', open: false, play: async () => {}, group }); continue; }
    out.push({ id: `ch${ch.n}:titles`, title: `Chapter ${ch.n} Opening Titles`, sub, open: seen.has(`ch${ch.n}:titles`) || p.stars[first.id] !== undefined, play: () => play.intro(ch.n), group });
    for (const m of MISSIONS.filter(x => x.chapter === ch.n)) {
      if (m.pre) out.push({ id: m.id + ':pre', title: `${m.id} ${m.title}: opening`, sub, open: seen.has(m.id + ':pre') || p.stars[m.id] !== undefined, play: () => play.scene(m.id, 'pre'), group });
      out.push({ id: m.id + ':brief', title: `${m.id} ${m.title}: briefing`, sub, open: seen.has(m.id + ':brief') || p.stars[m.id] !== undefined, play: () => play.scene(m.id, 'brief'), group });
      if (m.after) out.push({ id: m.id + ':after', title: `${m.id} ${m.title}: aftermath`, sub, open: seen.has(m.id + ':after') || (p.stars[m.id] ?? 0) > 0, play: () => play.scene(m.id, 'after'), group });
    }
  }
  return out;
}
