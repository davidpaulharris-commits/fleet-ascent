# Fleet Ascent: The Lumen Wars (v1.08)

A slow-paced, top-down 16-bit space strategy game for laptops and desktops (mouse and keyboard; no phone support) in the "Gunmetal" style: steel panels, brass trim, square corners.
Built with **Phaser 3.90 + TypeScript + Vite**.

© 2027 Harvak Systems · Created by David Novak

## Run it

```bash
npm install
npm run dev          # local dev server with hot reload (http://localhost:5173)
npm run build        # production build in dist/ (upload to Netlify, GitHub Pages, etc.)
npm run build:single # one self-contained file: dist-single/index.html
```

Netlify: base directory `fleet`, build command `npm run build`, publish directory `fleet/dist`.

## What's in the game

**Campaign: Chapter 1, Shining Fleet (new in v0.10)**
- v0.10.1: UESC is the United Earth Space Command everywhere; the Starcycle clock (menus and skirmish) now runs from the story year, 2240
- v0.10.2: the opening episode starts from a Play button and can no longer stall on its first frame; in-mission cutscenes use the full screen and keep the comms box clear of the letterbox bars; the galaxy map zooms (wheel, pinch, double-click or the + / − / Fit buttons), pans by dragging, and draws sharper, larger labels
- v0.10.3: new recorded sound effects in public/sfx: a red alert alarm, and a transporter sound whenever crew beam between ships (transfers, rescues and boarding)
- v0.10.4: recorded weapon and explosion sounds in public/sfx: UESC beams and torpedoes, Kharr beams and torpedoes, alien (Solace) beams and torpedoes, two "big shot" sounds for the Kharr dreadnought blast and Mars siege rail, a critical explosion for capital ships and stations; the Nyx Crystal theme (public/music/nyx.mp3) plays when the crystal stirs at the end of 1.04
- v0.10.5: story music. UESC cinematic theme under UESC story scenes and the Archive briefing; Kharr cinematic theme for Kharr chapters (chapter 3 on); Kharr battle music in playable Kharr missions (public/music: cine_uesc, cine_kharr, battle_kharr)
- v0.11.0: Archives on the main menu (replaces Fleet Codex): the "What came before" cinematic retelling both novels, the Archive briefing, a timeline, a cinematics gallery (locked until reached in the campaign), character files, races and powers, the Fleet Codex, and the novels shelf. Mission 1.01 now teaches scrolling, zooming and the minimap. Recorded effects packed into src/assets/sfx.json (tools/pack_sfx.py)
- v0.11.1: both novels in the Archives: an in-game reader (contents, text size, remembers your place) and PDF downloads. Text in src/assets/books.json (loaded only when a book is opened); PDFs in public/books
- v0.11.2: UE-Space logo (Archives card, history cinematic); red alert siren a little quieter; no Temporal Snare in story missions; 1.02 Dead Air flies the camera out to the Lifeline when she arrives
- v0.11.4: 1.03 Survey Sweep: Calder beams across to the UESC Lantern in an opening cutscene and flies her himself; an opening fly-by of the three probe points, clearer buoy objective, prompts and labels, and the scout is named the UESC Lantern throughout; Archives characters grouped by era (2210 The Marauder's Blade, 2230 Shadows of Callirrhoe, 2240 The Lumen Wars).
- v0.11.5: the "What came before" history cinematic has its own music track (public/music/history.mp3, Dave's "Wait for the Future"), playing under the whole film.
- v0.11.6: story beats inside missions play as short cutscenes (Director.beat): the battle pauses, bars come down, the camera visits the moment (briefly revealing it), the lines play, then the camera returns and your selection is kept. Used for the raider's last words (1.01); the core scan, the foreman's "singing crystal", the first unknown contacts and Hale's cover-up (1.02); the derelict, its nav log, the triangulation and "restricted from who?" (1.03); the captured Vigil ambush (1.04). Ordinary comms stay as pop-ups.
- v0.11.7: history cinematic rewritten to Dave's script (credit "by David Novak"; narration split into balanced three-line boxes; main shots at least 15 s and stretched so each box can be read; about 3.5 minutes). Labels made consistent: episode card reads "Chapter 1: Shining Fleet / First Command / Episode 1 · Mission 1.01"; mission card on the galaxy map shows "Chapter N · Episode N".
- v0.11.8: history cinematic on Dave's third script; each shot's narration types into one box that grows to fit the whole paragraph (font steps down for long ones), at 26 characters a second, held 3.5 s after; film runs about 3 min 51 s inside the 4-minute track.
- v0.11.9: Archives timeline and character bios brought in line with the history script (AI Core, Prison Station K-7, the Inferno Protocol at the death grounds of Jupiter, Charon and the scattering of the Solancy, ten years after the final fall of Solace).
- v0.11.10: history script tweak (Marauder's Blade shot: "Thanks to Kade's brave and downright crazy piloting skills").
- v0.11.11: opening titles start the theme the moment Play is pressed (it used to wait for the title zoom); history line now reads "brave and downright crazy".
- v0.12.0: Chapter 2, First Contact: five playable missions in src/campaign/chapter2.ts (2.01 Envoy, 2.02 Deepwatch, 2.03 Shakedown, 2.04 Ghost Trigger, 2.05 Proteus Holds) on five new maps (c201-c205).
  New systems: the Hold Fire stance (F key or the Hold fire button; ships only shoot at a target you order), watching sides that turn on you when hit, no-fire zones,
  capturing a station by boarding, a line on the map the Kharr defend, an ally that turns rogue (disable, don't destroy), Kharr target priorities, and a choice that ends a fight without a kill.
  New art: the Wildfire's (then Steadfast) Aurora-class prototype cruiser (tools/aurora.py), habitat domes and Lumen silos, three hand-drawn flashback backdrops (the Solancy hollow, Prison Station K-7, Charon burning).
  Galaxy map: Proteus beside Neptune, Nyx Point charted, Erebus Hollow out in the Beyond. Map art for chosen maps only: tools/campaign_maps.py.
- v0.13.0: the playtest release (all of Dave's 2026-12-12 feedback).
  Menus: new bridge-console main menu (mockup A): Campaign panel shows Continue with the current chapter and mission, chapter progress pips and play time;
  three save slots (Continue, Restart with confirm, Delete, New campaign; an old save becomes slot 1); a Settings screen with Audio (vertical MASTER/MUSIC/EFFECTS bars
  like the HUD side bars, mute, quieter music under comms, red alert klaxon), Display (full screen, reduce motion), Gameplay (comms text speed, tutorial prompts) and
  Controls (key reference) tabs (src/game/prefs.ts); a departures-board ticker of SNN news, Olympus traffic, space weather and sport (src/hud/ticker.ts, 18 headlines each).
  Laptop/desktop only: phone layouts and long-press controls removed, all prompts say click/right-click.
  HUD: the selected-ships card is a slim single-row strip along the bottom; More opens a panel above it. Game menu volume uses the vertical bars too.
  Galaxy map: 16-bit pixel planets and sun (dithered, 4-step shading), Neptune as a banded ice giant with a faint ring; chapter groups collapse (only the current chapter open).
  Archives: fixed sidebar of sections with a steady scrolling content area; character cards for Ambassador Amara Osei and SNN reporter Cyrene Joo Joo Jamoon;
  cinematics gallery lists "Chapter 1 Opening Titles", "Chapter 2 Opening Titles" and mission openings.
  Opening titles: every chapter gets "Chapter N Opening Titles" (intro.ts TITLES); chapter 2's introduces Calder, Hale, Korrath, Osei, Cyrene, the Resolute and the Wildfire, and plays before 2.01.
  Story: the experimental ship is the UESC Wildfire everywhere. Calder's comms box shows the ship he commands in each mission (MissionDef.ship). Missions can open with
  scenes before the briefing (MissionDef.pre): 1.04 opens on SNN with Cyrene, then Calder explains the Lumen from Nyx Point; 2.03 opens with Calder's shuttle crossing to the Wildfire.
  1.04: more raider waves after the choke point, Earth closer to the station. 2.02: a stasis barrier round the vault (crossable, burns hulls), Lumen fields against it, Lantern science
  tasks (Relay 9 scan, two barrier sweeps), three more drone waves, map edges at the border. 2.03: Dave's script, the Erebus Hollow cave map with a cathedral temple and Lumen shard
  resonance points, a new Solancy fleet. 2.04: joint UESC and Kharr patrol rescues the liner Starlit Meridian from Black Fang pirates, SNN covers it live, then the Wildfire fires on
  the Kharr in a cutscene. 2.05: five waves, including an eight-raider swarm and a Vorkhan dreadnought.
  New art (tools/solancy.py, tools/story_art.py, tools/campaign_maps.py): Solancy Choir, Psalm, Hulk, Litany and Requiem ships, temple guns and the temple; old UE-Space diamond
  stations (Deepwatch, Relay 9); portraits of Cyrene and Osei; SNN studio, Neptune orbit and shuttle backdrops; habitat dome icon; Erebus Hollow and Neptune map art.
- v0.14.0: the second playtest release (all of Dave's playtest 2 feedback).
  Story: the news network is the Solar News Network (SNN) everywhere. Cyrene reports the big moments on SNN: after 1.02 (the Kessler Deep rescue), after 1.04 (the convoy home),
  after 2.01 (first contact with the Kharr) and after 2.05 (Proteus holds, then the medal ceremony, which SNN now broadcasts). 2.03 opens with Dave's line "Neptune Orbit - The UESC
  Resolute arrives in orbit to greet the newly built experimental star ship - the UESC Wildfire.", and Calder's shuttle only launches on "Your shuttle is cleared to dock" (StoryLine.cue).
  History cinematic: the Ganymede Vault shot ends "...it held the essence of a hidden, dangerous power." Author credit is David Novak everywhere (novels shelf, reader, both PDFs' title pages and metadata).
  Solace Armada merged into The Solancy (one faction: codex, skirmish list, Archives races; internal species id stays 'solace').
  Campaign flow: a new save's first Campaign click plays the Archive briefing, then the galaxy map; starting a chapter's first mission plays its Opening Titles first (once per save).
  Archives cinematics grouped under History, then Chapter 1 to Chapter 8 (chapters not yet built show as locked).
  HUD: the active choice in a toggle group is bright with a thick white outline and a ▶ marker, the others dim; More ▲ / Less ▼; Hold fire is only the bottom-strip toggle (gone from
  More > Stance); the pause menu sits in the centre of the screen; the top bar's ? button is gone and SND is a pixel speaker icon (red cross when muted).
  Maps: the brown dust walls are gone. They were the campaign maps' irregular play-area polygons (maps.json "bounds") baked into the map art; every campaign map now uses its full
  rectangle (only Erebus Hollow keeps its cave walls), and all maps were re-rendered. Ion storms come in four colours (maps.json ion "style": blue, green, violet, amber) and swirl and
  drift in live space (BattleScene.buildIon / drawIon). Two new skirmish maps: Neptune Reach (Neptune and Proteus) and Deepwatch Barrier (the vault in its stasis storm); they reuse
  the campaign planets' art (maps.json planets "art"). Neptune's frames are now a grid (8 x 6) so the texture fits on any GPU.
  Research: Sensor upgrade I to IV (+15% sensor range a level; level IV keeps all charted space live, no fog over it).
  Sound: red alert siren halved again; new music: "Battle Drums" (public/music/drums.mp3) in 1.04, 2.04 and 2.05, "Are We Alone" (public/music/ambient.mp3) in 1.03, 2.01 and 2.02,
  and both in the skirmish shuffle (level-matched, 112 kbps). MissionDef.music picks a mission's track.
- v0.15.0 (beta): Chapter 3, Grave-Robbers, told from the Kharr side, plus all of Dave's playtest 3 feedback. The game is now labelled beta.
  Chapter 3 (src/campaign/chapter3.ts): 3.01 The Keeper's Watch (escort pilgrims, tear out UESC rigs, kill no human: hurt UESC ships break off and jump), 3.02 Grave Goods
  (ambush a Lumen convoy, board freighters with raiders, fly them to the jump point; the 2234 survey signed by Hale), 3.03 Two Thieves (sweep the Shard Drift, stop Solancy grapple
  hulks before the rift; the Cantor), 3.04 The Vault Falls (hold the vault with the fortress yards, Hale's Sovereign and crewless Vigils, evacuate the Keepers through the gate, the
  Eldest Keeper dies), 3.05 War Cry (burn the Lumen platforms and Deepwatch, let the Resolute go). SNN reports after 3.02, before 3.03, after 3.04 and after 3.05.
  Chapter 3 Opening Titles in Kharr red and gold (Thane's log over Khar'Tuun, Kharr theme; TITLES gains logLabel, lead, badge, theme, colours and a drawn backdrop).
  The Kharr home system: a new galaxy-map tab, Vharos (red star, Khar'Tuun and its moons Ossa and Rhel, Gethra, Vosk, the Ember Belt, the Shard Drift, the Nyx Gate), joined to Sol
  through the gateway at Nyx Point; it opens when Chapter 3 does. New Sol place: the Hauling Lane (Kuiper). Missions pick their system automatically.
  New art: maps c302 The Hauling Lane, c303 The Shard Drift, c304 The Vault of Nyx; portraits of Arkh Vessa, the Eldest Keeper and the Cantor; hand-drawn backdrops for the Thane's
  hall, Khar'Tuun from orbit and the vault of the Heart. Archives: new characters, Kharr lore, a 2234 timeline entry, and an Audio section that plays every piece of music in the game.
  Playtest 3: SNN ticker label; UESC Lifeline renamed everywhere, now jumps in with a cutscene and faces three drone waves; "the attacking ships had no crew"; crisp pixel-font SNN
  signage; Calder transports to the Wildfire in 2.03 (beam effect, script doc updated); red alert only for hero and key ships, stations and real attacks (World.alertKeys); the SNN
  news theme (public/music/snn.mp3) under every SNN segment; Skirmish and Online stay locked until a save has finished Chapter 1.
- v0.16.0 (beta): the fourth playtest release (all of Dave's playtest 4 feedback).
  Galaxy map: a save only shows the missions it has played and the one to play next (later ones read "Classified" in the chapter list); the Hauling Lane stays off the
  chart until 3.02 is reached (Place.reveal); the chapter panel keeps one big orange Main menu button (Archive briefing and Opening Titles are in Archives → Cinematics).
  Save slots can be given a nickname (Name / Rename on each slot, up to 20 characters; kept in localStorage fa-slotname-N, survives Restart, cleared by Delete); shown on the
  slot and in the main menu's campaign panel.
  Main menu ticker: categories NEWS (was SNN, five new stories), GOSSIP (new: made-up celebrity and pop star gossip; replaces OTC), WEATHER and SPORT.
  Music: Ochrai-Martian Union theme (public/music/cine_mars.mp3, for chapter 4), Black Fang theme (cine_fang.mp3, chapter 5) and "Celestial Bloom" (bloom.mp3: plays in 1.01 and
  2.03 and joins the skirmish shuffle); all three in Archives → Audio (MusicKind cine_mars, cine_fang, bloom). Level-matched to about -16 LUFS, 112 kbps.
  Archives: Races & powers lists UE-Space (dissolved) first, every faction box the same size in an even grid; History is the timeline only; Characters has sub-tabs along the
  top, one per era (2210 The Marauder's Blade, 2230 Shadows of Callirrhoe, 2240 The Lumen Wars), showing one era at a time.
  Superweapon in the campaign: it fires from your starbase, so the button (and the T key) appears only in missions where you hold one (1.04 Olympus Station, 2.05 Proteus
  Yard, 3.04 Fortress of the Watch, 3.05 Forward Fortress Hesk) and disappears if the base falls. It comes online as a short beat about 25 seconds in (Hale for the Temporal
  Snare, Arkh Vessa for the War Cry). Director.superBeat.
- v0.16.1: the warp-in effect plays properly. It ran on battle time, so in cutscenes (battle paused) it froze as a static white line; it now runs on real time:
  a streak shoots in along the ship's heading, a flash and ring as she drops out of warp, and the ship fades in (BattleScene warpAge, WARP_IN / WARP_T).
- v0.17.0 (beta): the fifth playtest release (all of Dave's playtest 5 feedback).
  1.02 Dead Air reworked: the sixty miners are spread unevenly over the tugs (17, 9, 21, 13); every pickup shows the transporter beam with a quiet transporter sound
  (sound 'transfer_soft'); the UESC Lifeline is called in once all four tugs are cleared, and the camera rides with her as she drops out of jump; after the first wave
  hits her, the Grace is ordered alongside to beam the survivors across (a 50 second transfer with a progress ring, paused if the Grace pulls away); wave two attacks
  as the transfer starts and wave three at 60%; the Lifeline jumps as soon as the last survivor is aboard (the old three-minute jump timer is gone).
  Crew beams of all kinds now draw a faint column of light under the sparkles. A ship that warped in and later jumps out shows its jump-out flash (vanish uses its own mark id).
  Mission success plays a recorded fanfare (sound 'mission_complete', packed in sfx.json): "Level Up/Mission Complete (Divine Radiance) 2" by Dylan Kelk / SilverIllusionist
  (Freesound), credited on the Credits screen and below. New music: "The Requiem of Stars" (public/music/requiem.mp3) plays in 1.01 (Celestial Bloom stays in 2.03), joins
  the skirmish shuffle and Archives → Audio. The pause menu reads "Quit to galaxy map" in campaign missions. The main menu ticker scrolls about 20% slower.
- v0.17.1: 1.01's zoom tutorial moves on as soon as you press zoom out / zoom in, even when the view is already at that limit (it used to wait out a
  30 second fallback if you had zoomed all the way out beforehand, or started at the widest zoom). Session.zoomPresses counts every press.
- v0.17.2: mission endings without stray warp-outs (playtest 6). 1.01: the Hearthlight stays docked at Ceres Waystation. 1.02: only the UESC Lifeline jumps;
  the drones break off and fly off the edge of the map. 1.04: the freighters berth alongside Olympus Station and stay there. The same audit changed 2.01, 2.02, 2.04,
  2.05, 3.01, 3.02, 3.03 and 3.05: retreating ships fly off the map edge (missions.ts scatter / leave), Kharr fighters land on their carrier with no flash. Warp-outs stay
  where the story says a ship jumps (hurt UESC ships in 3.01, the convoy and captured freighters in 3.02, hulks into the rift in 3.03, Hale's fleet leaving with the
  Heart in 3.04, the Resolute in 3.05, the Lumen drive in 2.03). Music: campaign missions with no track of their own use 'battle_campaign', the battle shuffle without
  "The Requiem of Stars", so in the campaign it plays only in 1.01; skirmish and online keep it in the shuffle.
- v0.17.3: title intro, from the trailer's ending. When the game first opens, the logo's three ships climb out of the dark into the badge,
  the logo fades in around them and PRESS START appears (about 4 s; hud/logoIntro.ts). Any click or key skips it. It plays once per page load, never
  on a return to the menu, and not at all with reduced motion turned on.
- v0.17.4: the title music starts when the intro's logo has formed (or the intro is skipped), not when the page opens. Browsers still hold
  all sound back until the first click or key press.
- v0.17.5: new players are pointed at the story first. On a save that hasn't started, the main menu's campaign panel suggests watching
  "What came before" (WATCH FIRST / SKIP · BEGIN) instead of showing Mission 1.01. Once the history has played on this device (from there or
  the Archives; localStorage fa-history-seen), the panel shows the mission as before.
- v0.26.5: the two training craft in the Academy hangar are half as big again.
- v0.26.6: Crew Mode objectives move from a floating box into a side bar on the right. The top of the bar shows where you are (ship or station, deck or level, room), and the game view sits to its left. The Resolute lift side view is redrawn close up to match the reference framing: nacelle and glowing cap top left, saucer running off to the right, sloped neck, and the big lower hull filling the bottom.
- v0.26.7: Olympus Promenade re-laid out: the lift sits in the middle of the north wall, with SNN, the Outfitters and Noodles to the left, and the Earth window, the Halfway House, the Perihelion and the hotel to the right.
- v0.26.8: Resolute lift side view: the lower hull is reshaped (long straight back, rounded shoulder, raked prow, swept chin, darker belly band and seam lines) and the neck now lands squarely on the hull.
- v0.26.9: Resolute lift side view redrawn from Dave's sketch: the lower hull is a long tapered body with a rounded prow and an underside that sweeps up to it, and the neck sweeps back from the hull to the saucer.
- v0.26.10: the lift view's neck now flares into the saucer at the top and sweeps forward onto the hull at the bottom, as in Dave's sketch.
- v0.26.11: sit down anywhere there is a free seat (E to sit, E to stand): the captain's chair, the first officer's chair when Reyes is away, the observation benches and lounge, the canteen, the Long Watch stools, the Promenade benches, the Halfway House and the visitors' chairs in the Fleet Admiral's office.
- v0.27.0: Mission 1.01 gets its first on-foot section. Once the Hearthlight is safe the battle pauses and you are on the bridge: Reyes asks to lead the boarding party, follows you down to the Transit Room (with walk-and-talk on the way), and beams across to the Magpie with three security crew. Take the captain's chair to go back to the battle, where the Magpie is captured and Reyes gives the boarding report. Esc then "Skip to the battle" skips it. The walk is crew.html in mission mode (MODE b101), opened by Director.walk().
- v0.27.1: 1.01 opening: the camera pulls back so the approach beacon is on screen (it sat just off the left edge at the new zoom). After the first raiders, the Hearthlight spots the Magpie drifting off the south edge of the map; the Blades stay with the freighter and the Resolute goes alone to a nav point north of the Magpie, which starts the on-foot boarding walk.
- v0.27.2: 1.01 DRIFTING CONTACT: the Magpie sits further up the map and the Hearthlight leaves a marker buoy on her, so she is actually visible through the fog when the camera goes to her.
- v0.27.3: on foot, doors you can walk through no longer show the "E OPEN" prompt; lifts and locked doors still do.
- v0.27.4: the SIT prompt for the two command chairs is now in front of them (the screen side), not behind.
- v0.27.5: 1.01 ending: the last raider is now a wave of five coming up from astern (leader keeps the "claims" last transmission; the others have softer hulls). At the Waystation, Calder tells Reyes to dock the captured Magpie for repairs and come back to the Resolute, and she answers in her usual cheeky way.
- v0.27.6: 1.01: the Resolute goes to Hold fire (and its auto Stasis Lance pauses) for the run down to the Magpie and the on-foot walk, so it no longer shoots the derelict on approach; weapons free again after the boarding.
- v0.27.7: new Crew Mode music, "Adventure" (public/music/crew.webm, Opus 64 kbps, loudness-matched), plays in Crew Mode and in on-foot sections such as the 1.01 walk; also in the Archives music list.
- v0.27.8: Deck 2: the Captain's door and the lift have swapped places (captain's quarters at the end of the corridor, the lift next along).
- v0.27.9: Skirmish setup groups maps by size (Standard, Long, Large, XL tabs), so only one row of map cards shows at a time.
- v0.27.10: Main menu has one MULTIPLAYER entry that folds out Skirmish and Online (both still unlock after the Academy or 1.01).
- v0.27.11: Credits moved from the main menu into a Settings tab; How to play gets a Crew Mode page (help tabs slimmer to fit eight).
- v0.27.12: Crew Mode: bridge crew (and Reyes) get up now and then, one or two at a time, to stand by a colleague or a spare panel; EXIT button at the bottom of the side bar; start, pause and end cards are solid boxes with bigger text.
- v0.27.13: Main menu: the middle panel starts hidden. CAMPAIGN opens it (BEGIN MISSION, GALAXY MAP, SAVE SLOTS); CREW MODE opens its own panel (what it is, where you left off, CONTINUE or START AFRESH). Crew Mode saves remember the place name.
- v0.27.14: Main menu arrows: Campaign, Crew Mode and Multiplayer all use the same size arrow (Multiplayer turns down when open).
- v1.01 (package 1.0.1): Dave's feedback on v1.0.0, 37 items in one build.
  Ship names: no name is shared between fleets. UESC ships drop Valles, Helios, Phobos and Nyx (Martian and Kharr names) for Europa, Dione, Tethys and Ariel.
  - Ships: three cruiser classes each for the UESC (Lancer, Trident, Halberd), the Kharr (Vashti, Zhakar, Morvhan) and Mars (Tharsis, Arsia, Pavonis), unlocked by the `proto` and `heavy`
    research (`also` = extra needs, `missing()` in data.ts). The Trident fires three beams, one from each prong. The Aurora stays a one-off campaign prototype. Kharr ships are KDV.
  - The Mars Free States are now the Ochrai-Martian Union (OMU) everywhere, including the novella.
  - Missions: 3.04 and Chapter 4 use dark experimental ships (`c_vigil`, `c_dark`) in place of Lancers; in 3.05 the Resolute can be crippled but never destroyed, and turns to run with a clear
    choice to let her go; 4.01's road now runs through five moving pickets, with wreckage to hide in.
  - HUD: the battle HUD takes the look of the fleet you command (body classes sp-kharr, sp-mars; sp-fang and sp-solancy wait for their chapters), the whole outline pulses red at battle stations,
    and the BUILD button lines up with the ship bar (--barh).
  - Menus: UESC, Kharr and OMU themes (the last two open with Chapters 3 and 4), Earth, the Moon and Olympus Station behind the UESC menu, bigger Lancer in the badge, gold on the open choice only, gold version box, Feedback pop-up.
  - Galaxy map: Uncharted tab for Erebus Hollow, no Hauling Lane, tabs top right. Archives: Fleets and Fleet codex are one section.
  - Captain's Chair: blue beams with a full burst per tap, a new under-way screen, room ambience, and a gramophone in the captain's quarters.
  - Skirmish and online: one-screen setup, new Online, Lobby and end screens, maps Port Helios and The Shard Drift (`opens` = chapter), a version check, online rematch, and a won/lost record per fleet (localStorage fa-record).
  - Music: "Star Child" (calm playlist) and "Martian" (Chapter 4 titles).
  - netlify/functions/keep-awake.mjs reads one row from Supabase every six hours, so the free project does not pause. It needs this table, made once in the SQL Editor:
    ```sql
    create table public.keep_awake (id int primary key, note text);
    insert into public.keep_awake values (1, 'Fleet Ascent is awake');
    alter table public.keep_awake enable row level security;
    create policy "Anyone can read" on public.keep_awake
      for select to anon using (true);
    grant select on public.keep_awake to anon;
    ```
- v1.02 (package 1.0.2): Dave's feedback on v1.01, 16 items.
  - Menus: each theme's station turns slowly (once in four minutes) and ships on their way in follow their port round; the Main Menu heading is gold; Settings buttons show which choice is selected again; (UESC) and (OMU) in Races & powers and the Fleet codex; "Rise from Ashes" is listed under the Kharr.
  - Cinematics: opening titles fly level, and each hero ship appears once. Backdrops use the menu's Earth, Olympus, Mars and Khar'Tuun (drawn live in ui.ts: drawOrbit, drawTransit, drawCabin, drawView). A bridge scene picks what is outside with `view`. New backdrops: cabin, outbound, proteus, valles, helix, courier. "What came before" shows its two stations and grey, icy moons.
  - Captain's Chair: a real scan sound (`crew-loop` message), sounds for shield hits, bumping a station, the boost and the tow line; on-foot sounds follow the effects volume and mute (`crew-vol`); the travel screen plays once and fills the trip; Fleet Command is a full operations room; The Long Watch and The Halfway House are busy; new room sounds for the SNN studio, Admiral Hale's office, Fleet Command, the sickbay and hydroponics.
  - Phones and tablets without a mouse get a "please use a laptop or PC" box (index.html) before the big download starts.
  - Credits: headmasterOffice.wav by Vivi_Jack -- https://freesound.org/s/444728/ -- License: Attribution 4.0 (its volume was changed). "Control Room" by Diboz (Freesound).
- v1.03 (package 1.0.3): Dave's feedback on v1.02, seven items.
  - Audiobooks: a Listen button in the book reader (`src/campaign/reader.ts`): pause, 15 seconds back or on, speed, a slider, and turning to another part takes the voice along. It marks the paragraph being read, remembers the place in each book, and the background music carries on quietly underneath. Recordings: `public/voice/<book>-<part>.webm`; paragraph start times: `src/assets/voice.json`; made by `tools/audiobook.py` with Kokoro TTS. If a book's text changes, record that part again. They need the hosted build (the single-file build has no music or voice).
  - Captain's Chair: Main Engineering redrawn round two pulsing Helite cores, with a crew of 14; a new Escape Pods room on Deck 5 with six pods (`PODS`; its alarm look is for the campaign's ending and nothing turns it on yet); shop signs on the Promenade fit their words; station windows show the menu's Earth; the backs of people's heads no longer look like faces.
  - Archives: Captain's Chair sounds are split into The Resolute and Olympus Station; pages for the Valiant, the Sabre and Arrow, and the Lantern, so every named ship opens; the scrollbar matches the menus.
  - Menus: Back buttons are gold (red for the Kharr, orange for the OMU).
- v1.04 (package 1.0.4): Chapter 5, Echoes Remain, played as the Black Fang. Five missions, each with its own way of playing.
  5.01 False Colours (chapter5.ts): a heist in disguise inside a UESC convoy, with timed code checks (Director.ask). 5.02 Strays (chapter5.ts): 1.01 from the miners' side; the Resolute can't be beaten.
  5.03 The Voice in the Glass (chapter5b.ts): share the station's power (MissionUI.panel), read Talon's ripples (Mark kind 'ripple'), Solace turns the turrets.
  5.04 The Tap on the Wall (chapter5d.ts + src/crew/tap.js, on-foot mode 'b504' in the Captain's Chair engine): stealth, guards with torches, Ochrai wall-tapping.
  5.05 Threading the Dark (chapter5c.ts): the Larkspur flown by hand (Session.helm) through moving rocks drawn by Session.painter, then crewless hunters with searchlights.
  Also: "The Order" closes 4.05; Chapter 5 Opening Titles; closing scenes with backdrops in backdrops5.ts; three new maps (c501, c503, c505).
  Black Fang fleet: twelve mismatched ships (f_* in data.ts) and their fleet codex pages, now used by the raiders in 1.01, 2.01, 2.04 and 4.03 with the old strengths; raiders have their own ship names. Lyra's Larkspur has her own ship.
  The history film shows the Marauder's Blade as she was in 2210; Kade's Archives page is corrected.
  Tests: tools/ch5test.cjs 5.01 5.02 5.03 5.05 and tools/taptest.cjs (5.04), both after npm run build:single.
- v1.05 (package 1.0.5): the Solancy fleet, the fleet balance and the itch.io fix.
  - Solancy ships (approved by Dave 2026-12-31): Siren, Triptych (with shard and heart), Echo, Reliquary, the Vessel, Mote and three Remade cruisers (s_* in data.ts; powers in `src/game/solancy.ts`; drawn by `solancyFx` in BattleScene; sounds calling, turned, triptych, remade). They are for Chapter 6: no mission uses them yet, and the Solancy can't be picked in Skirmish. Their state is not in net/sync.ts, so add it before they go online.
    Siren: calls a ship whose shields are under 65%; 3 s warning, 15 s turned; broken by range (215), freezing or killing her. Reliquary: takes crewless ships of cruiser size only, never story (immortal) ships. Test duels: `npx esbuild tools/sim/duel.ts --bundle --format=esm --platform=node --outfile=/tmp/duel.mjs && R=16 node /tmp/duel.mjs s_triptych c_cruiser+c_cruiser 1`.
  - Fleet codex: a Solancy section. The older ships unlock after 2.03 and 3.03, the new ones after 5.05, and the Vessel, Requiem and Mote after 6.01 (not built yet).
  - Balance: one freighter in three mines Helite (all fleets); OMU loads +15% and Kharr ship weapons +10% (`FLEET_TRAIT`); Ghor'ak range 115; War Cry +50%; Tharsis 600/110; Dart 250; the main Black Fang warships cost and take 30% less than the nearest UESC ship.
  - itch.io: invite links and the phone notice point to fleetascent.co.uk, and Copy buttons have a fallback.
- v1.06 (package 1.0.6): the Black Fang and the Solancy are playable fleets (designs approved by Dave 2026-12-31).
  - Who is open: UESC, Kharr, OMU and Black Fang in Skirmish (which still opens after the Academy or 1.01). The Solancy are a silhouette there until every mission of Chapter 8 is finished (`solancyUnlocked` in galaxy.ts; Chapter 8 isn't built yet). Online is open to everyone from first launch, with all five fleets.
  - Black Fang: Hollowtooth (f_starbase), Jackdaw, Squatter ark, power Call the Bands (four raiders for 30 s; first ready at 230 s, because a call in the first fleet battle decided the war), plunder 10% of each kill's cost (only while they hold a starbase, so story missions are unchanged). Small ships 200 Alloy, cruisers 500/80.
  - Solancy: the Cradle (s_starbase), Gleaner (+40% Helite), Seed ship, power Reprise (ships lost in the last 40 s return at 40% hull, up to 10 Command), research The Calling for Sirens. OMU railguns do 20% more to Solancy ships (`FLEET_TRAIT.marsCrystal`).
  - Online: net/sync.ts now carries the Solancy powers, hired raiders and arrivals. A ship that changes def keeps its Unit on the client (a Triptych splitting used to duplicate).
  - Fleet codex: starbases for every fleet, and the new miners and settlers. Sounds bands, bandsin, reprise.
  - Travel screen: the Resolute is half the size until the zoom, so the zoom has more punch.
  - Tests: tools/sim/match.ts (two bots, both seat orders) and tools/sim/online.ts (host and client worlds joined only by snapshots); bundle them with esbuild like duel.ts.
  - Trinity Expanse is an even three-way map. Its starts, planets, nodes and storms are the same picture turned by a third for each fleet (centre 1000,863), and its art is repainted (`tools/campaign_maps.py trinity`; merge only that map's entry into art.json's meta).
  Bots choose by chance between two enemies that are about equally near, once per wave (`enemyBase` in ai.ts; also Far Reach), and defend against the nearest threat, not the first in the list. Before this, the top fleet lost nearly every battle.
  To test it, always fill all three seats: a two-fleet battle on a three-way map gives false results. With no human seat, set `w.humans` to all three seats, or the game ends when seat 0 falls.
- v1.07 (package 1.0.7): all five fleets balanced together. Only prices, build times and one mining bonus changed (no ship's strength), so campaign battles are fought as before.
  Cheaper: Blade 230, Lancer 585/105, Vashti 620/105, Zhakar 920/215, Morvhan 1300/340, Vorkhan 1400/320, Choir 200/0, Litany 685/140. Dearer: Tharsis 610/110, Snapjaw 225, Turncoat 210, Picker 205, One-Tusk and Carrion 510/80, Siren 980/350. OMU mining bonus 15% -> 8% (`FLEET_TRAIT.marsLoad`): it decided long three-way wars.
  Test: tools/sim/roundrobin.py (every pairing on six maps from both seats, and every three-way mix on Trinity). Results are touchy: 5% on the price of a fleet's main ships moves its win rate by 10 to 20 points, and one full run is only good to about 5 points either way.
- v1.08 (package 1.0.8): in the Archives, The Red Stone Remembers has the same subtitle style as the two novels: "by David Novak · set in 2239".
- v1.0.0: **Operation Resolute, the release version** (Dave, 2026-12-27). The game is no longer labelled beta.
  - Ships: every UESC and Kharr ship redrawn. The Resolute is a Lancer-class cruiser (was Vigil class) with a long split prow round her Stasis Lance; the rest of the UESC fleet has the stocky, armoured Ironclad look; the Kharr are bronze Scarabs with green lights; the UESC Wildfire is new too. Logo crest, icons, titles, story scenes, history film and main menu all show the new ships. Art scripts: tools/resolute_art/ (tools/gen_assets.py still holds the old designs, so don't run it over these ships).
  - Look: the Gunmetal skin everywhere (src/gunmetal.css, loaded after style.css and campaign.css; colours in `:root` of style.css; Captain's Chair has its own copy in crew.html).
  - Words: Relay and Relay Room, Commander Reyes, Battle stations / On guard / All clear, Kharr reaver, Solar date, Set course.
  - Archives: a Fleets section (src/campaign/fleets.ts) with every ship design for the UESC, Kharr and Mars, and full pages for the Resolute, Ancestor's Oath, Wildfire, Sovereign, Ashen Vow and OMU Valles. Facts unlock with the missions that reveal them; the Wildfire reads "Classified" until 2.03.
  - Captain's Chair: new bridge with windows along the prow, a Stasis Lance room on Deck 3 with a test charge, and a deck view drawn from the ship's new side profile. Crew is 120, and the shuttles are the Petrel and the Wren. tools/crewtest.cjs still plays every job.
  - Galaxy map: Nyx Gate missions also show on the Vharos side; hover over or click a world for a short pop-up (`facts` in galaxy.ts); Agica is now Agica Shipyards; both suns glow and pulse.
  - Main menu order: Campaign, Multiplayer, The Resolute.
- v0.31.7: Crew Mode is now called **The Resolute: Captain's Chair** (Dave's name, 2026-12-25), on the main menu, the How to play page, the Archives and in the mode itself. The code and older notes still say crew mode; saves carry on as they are.
- v0.31.6: Crew Mode: docking at Olympus, after a job or not, leaves the captain in the captain's chair, not at the back of the bridge (Dave, 2026-12-25).
- v0.31.5: Crew Mode: everything aboard now follows where the ship is (Dave, 2026-12-25): the captain's log, the crew's lines, the notices and displays, the windows (`PANES` in `flight.js`: the world outside, or star streaks under way), the welcome card and the main menu. `whereNow()` gives the words.
- v0.31.4: Crew Mode: you can tie up at any port (Dave, 2026-12-25). Hail the port and pick "Just passing through. We'll dock for a while": the ship lies alongside with a docking tube until you press E, set a course or take a job. You can leave the chair and walk the ship meanwhile, and it is kept in the save.
- v0.31.3: Crew Mode: taking a job in the place you're already in no longer throws the ship to the far left of the area. She stays where she is and the job starts around her (Dave, 2026-12-25).
- v0.31.2: Crew Mode: fixed being stuck in the captain's chair after loading a save made while flying or sitting down (Dave, 2026-12-25). Old saves are put right on loading, with nothing lost.
- v0.31.1: the shrine at Nyx Point (Dave, 2026-12-23).
  The standing stones are gone. Twelve big clumps of rock now orbit the glowing Lumen rock, with loose rocks and rubble inside the ring, all slowly turning. `src/scenes/shrine.ts` holds the orbits (`ROCKS`, on a real-time clock, so they keep moving through pauses and story beats), `BattleScene.refreshFog` draws them, and the 3.01 freighters follow the rock they are cutting.
- v0.31.0: Crew Mode, stage 2 (Dave, 2026-12-23): fly the Resolute and take on jobs. Report to Admiral Hale, then sit in the captain's chair.
  - Flying: WASD or click to fly, Shift full burn, Space beams, F torpedo, E dock or hail, M navigation map, C stand up. Radar, shields, hull, energy and torpedo bars in the side bar.
  - Navigation map: Olympus, Tycho Yards (Luna), Port Helios (Mars), Ceres Waystation, Vesta Rock, Europa and Kessler Deep (Saturn). You can walk the ship while she travels; the viewscreen and the crew's lines follow where she is.
  - Jobs: Reyes calls you to the bridge (On my way / Send the Blades / Log it) every 8 to 12 minutes, or ask her, a port, or the Tasking Board. Distress call, escort, colony defence, salvage, prisoner transport (talk to them in the brig), diplomatic incident, survey and bounty, most with a twist.
  - Jobs pay Helite and change standing with Fleet Command, Mars and the colonies. Rhian Vega at Berth 1 sells refits. If the ship is crippled she is towed home and the job is lost. None of it touches the campaign.
  - Code: src/crew/flight.js (ship, map, travel, combat) and src/crew/jobs.js (jobs), dropped into crew.html by hud.ts. tools/crewtest.cjs has an autopilot that plays every job.
- v0.30.0: the 3.01 and feedback release (Dave, 2026-12-23).
  3.01 The Keeper's Watch: opens on a medium zoom with the whole fleet in shot (Session.glide zoom 1.5; Mark.noFly stops a second fly-over to a place the opening scene just showed).
  The shrine is a giant Stonehenge in space: twelve tall stones on the ring, four trilithons and eight lone stones inside, and a great rock at the centre with glowing violet Lumen
  growing out of it. It is painted at run time over map c201 (src/scenes/shrine.ts, outlines on the sensor grid too), so 2.01 Envoy has it as well; 2.01's meeting point moved from the
  centre to just west of the rock. Four UESC freighters cut rock and carry it to the rigs (miningTraffic), then run for the map edge at the strike (Unit.noTarget: guns never pick them).
  Strike is a big button at the bottom centre with a pulsing border (Director.action, #mAction). Rigs blow up with a small harmless shockwave (UnitDef.softBlast).
  No fog and no sensor grid in this mission (one World.peeks circle over the whole map).
  Sensor grid colours follow the player's side: UESC blue and gold, Kharr red and bronze, Mars orange and white, Solancy purple and silver (BattleScene GRID_COLS / sensorGrid recolours
  the map's grid art when a battle starts). The second colour is every 4th grid line, the brightest outlines and the dotted sensor edge.
  Galaxy map: Vharos is mirrored (StarSystem.flip): Nyx Gate on the left, the red star on the right, facing the Sol map. New place: Agica, the Kharr shipyard as big as a small planet.
  Small UESC ships are now and then named Matilda or Evie (data.ts LITTLE_NAMES, LITTLE_SHIPS).
  Music: "Space Ambient", "Space" and "Deep Space" (space_ambient, space, deep_space .webm) join the calm missions and both shuffles, and play under the book reader, which has
  pause, next track and volume controls (AudioSys.hold / skip; the pause is remembered).
- v0.29.1: Settings > Gameplay tidied (Dave): each option sits in its own group with a divider line, and each explanation sits under its own option (Map vision's note was under Ship compass). Notes shortened so the page fits; it scrolls if it ever overflows.
- v0.29.3: 3.01 The Keeper's Watch reworked (Dave picked option A after a review: just flying to the stones failed in ~22 s, because ships auto-fired at the rigs in passing, woke the picket, and auto-fire then killed a fragile Blade). Now two phases. Phase 1, escort: the UESC are under truce (same team as the Kharr, so no guns wake by themselves), both ghost waves come here. Phase 2, strike: once the pilgrims are safe at the stones, the rigs are marked and you press Strike in the Orders box when your ships are in place (or the truce ends after 45 s). UESC ships and the rigs are immortal while the truce holds; afterwards UESC ships are crippled at 45% hull and jump out, never killed, so the kill-fail is gone. Rigs are lighter (420 hull, 80 shield, was 900/200). Headless runs: passive play (wait out the truce) wins at ~190 s, pressing Strike at once wins at ~125 s, no UESC ship killed.
- v0.29.2: 3.01 The Keeper's Watch sense-checked (Dave). The two ghost-ship waves no longer fire a second apart: the north wave (a cutscene) comes about 15 s after the opening, the south wave only once the pilgrims reach the stones and at least 40 s later. A beat that would land within 30 s of another plays as radio chatter instead of pausing the battle. Clearer goals: Vessa states the plan in the opening, the first prompt names all three jobs (guard pilgrims, destroy 4 rigs, hurt but never kill UESC ships), objective wording says the pilgrims fly themselves and the rigs are the red marks, the escort ticks off when the pilgrims are safe at the stones, and comms nudge you to whichever job is left. Log place names: only starbases use the species station name, so 3.01 no longer reports fights "near Olympus Station" (it was naming the mining rigs that).
- v0.29.0: Navigation help (Dave's 2.04 playtest: the last "pull back" ring was off screen and easy to miss). Marks have a `nav` flag (beacons count by default; rings opt in, e.g. 2.04's PULL BACK HERE). For everyone: a new place to fly to that is off screen gets a 2 s camera fly-over there and back (click or Space skips); nav rings are brighter with the label in the middle; nav marks show on the minimap. New Settings > Gameplay > Ship compass (Cadet only / On / Off; Cadet only = Cadet difficulty and the Fleet Academy): one selected ship gets a small arrow off her hull, a selected group a faint ring with one arrow on the rim, pointing at the nearest place to fly to. With the compass off, if the fleet makes no headway for 45 s while the place is off screen, an arrow appears on the screen edge and the first officer (Reyes; Vessa for the Kharr, Sensors for Mars, Okafor in the Academy) says where it is. Also in this build: 2.02 shows the Build controls once Deepwatch is captured.
- v0.28.3: Every rogue group outside the major powers now flies the Black Fang flag, as separate bands: the Ceres Strays (1.01, 1.04), the Greyhulls (2.01), the Red Teeth (2.04, 4.04) and the Helix Squatters (4.03), all in Black Fang red. 1.01's Magpie report names the Strays' flag; 2.01 and 1.04 lines name the Black Fang; the Archives entry explains the bands; Dart gunboat blurb and the raider comms title updated.
- v0.28.2: 2.04 Ghost Trigger fix: the pirates attacking the Starlit Meridian no longer sit idle where they appear (an attack order on a ship they couldn't yet see was dropped); they now fly at the liner until they see it, and the reinforcements arrive further in from the map edge. The pirates are now the Black Fang everywhere (2.04, 4.03, 4.04, the pirate gunboat, comms), in Black Fang red with darker hulls; "Red Dust" is gone.
- v0.28.1: Story fix for Ochrai canon. Cyrene's SNN first-contact line in 2.01 no longer says humanity is "not alone" for the first time (humans met the Ochrai on Mars in 2038); the Kharr are now the second people humanity has met, the first from the stars. The Crew Mode history panel's first Mars landing now says 2038, matching the Archives and the novella.
- v0.28.0: Ship formations. Select two or more ships and a Formation button leads the bottom bar: No formation, Triangle (arrowhead pointing the way you send them, heaviest ship at the tip), Circle (a ring round the point; ordered to attack, the group spreads out round the target and surrounds it) or Line (line abreast across the direction of travel). V cycles them. A group in formation turns to face the way it travels and keeps to its slowest ship's speed so the shape holds; picking a formation forms the group up at once. Bots and story scripts are unchanged.
- v0.26.4: the Resolute lift shows a close-up side view (Dave's reference): the saucer edge, the white hull with rows of windows, a
  nacelle in front with its glowing red cap, deck tags D1 to D5 by the lift shaft, and the chosen deck lit gold.
- v0.26.3: the Olympus lift shows the station from above, as on the station map; the picture stays put and a gold tag moves to the
  chosen level (Academy levels and Fleet Command in the hub, Promenade ring, docking ring), with that part of the station outlined. Click a ring to pick it.
- v0.26.2: the Resolute's shuttles are renamed Majel and Eugene (Dave).
- v0.26.1: Crew Mode fixes from Dave. The lift screen drops the lift door; the ship side view is now a white Resolute (saucer, raked neck,
  lower hull with an amber deflector, nacelle on a pylon) with the selected deck lit gold. Walk through an open door to go through it (E still
  works; lifts and locked doors still need E). The Transit Room pads are clear while the ship is in dock; the security detail waits on Deck 2.
- v0.26.0: Crew Mode, stage 1 (main menu, unlocks with Skirmish). Walk the UESC Resolute and Olympus Station on foot, top-down in the
  game's pixel style (src/crew/crew.html, a self-contained page the menu opens in a full-screen frame; portraits and the font come from
  the game). The Resolute is docked at Berth 1 on shore leave: five decks (bridge, Deck 2 command and operations, crew deck, tactical with a
  playable firing range, science with the sim suite). The lift opens a side view of the ship with a lift door, UP/DOWN and a key of each
  deck. Go ashore through the Deck 2 airlock: Olympus has the docking ring, the Promenade (SNN studio, Outfitters, Noodles, the Halfway
  House bar, the Perihelion club, hotel), Fleet Command's operations floor and the Fleet Admiral's office, with the Academy's training
  halls, parade deck and hangar on the station's upper levels, all by lift (the station stays a circle). Uniforms show who is who
  (U key): UESC ship crew navy or department colour, station crew slate grey (red trim security), Fleet Command black and gold, cadets
  light grey, station staff teal and white, civilians plain clothes. Objectives: talk to Reyes, go ashore, report to Fleet Admiral Hale
  on A1. Progress saves in localStorage fa-crew-1. Esc pauses and returns to the main menu. Next stage: the nav map and Reyes's
  "Captain to the bridge" calls with side jobs.
- v0.25.0: Dave's queue after v0.24.0.
  Comms ping: the "squelch chirp" (option 3 of sfx/comms-pings) replaces the old two-note square ping (audio.ts SOUNDS.ready, still synthesised:
  a 2.6 kHz band of noise, a 1100-1800 Hz sine chirp and a softer 1800 Hz tail, level-matched to the old ping). Talk blips removed entirely
  (audio.blip, the speaker voices, prefs.blips and the Settings toggle). Bold text: the pixel font has one weight, so the browser's fake bold
  is switched off everywhere (font-synthesis: none; b/strong normal weight); bold words in the Orders/Training box show in gold instead.
  The novels reader keeps real serif bold. Story: Tamsin Reyes is the Resolute's First Officer, Calder's "Number One" (speaker 'xo',
  Lt Cdr Tamsin Reyes), not the Arrow's pilot: new graduation lines, XO lines in 1.01, 1.02, 1.03, 1.04 and 2.03 (she keeps the Resolute
  while Calder is on the Wildfire). In battle she now and then suggests a power mode when the Resolute is ours and in a hard fight
  (Director.xoAdvice: shields failing -> Shields, hull under 40% -> fall back, shields full while firing -> Weapons, fight over -> Balanced;
  first tip after 30 s, at most one per 70 s of battle and five per mission). Music: "Calm Space Night" (public/music/night.webm, Opus 64 kbps,
  about -16.6 LUFS) joins the skirmish/online shuffle and the campaign shuffle, and the Archives' Audio list. 84 files.
- v0.24.0: Helite, the XL maps, the Ochrai novella and Dave's feedback F1-F13.
  Helite (F12): the everyday economy resource is now Helite, a pale-gold He-3 ice ore (display only: the internal key stays 'lumen'). data.ts RES and
  setRes() pick the name and colour per map (LUMEN_MAPS: c201, c202, c302, c303, c304, deepwatch keep violet Lumen); the HUD, costs, mine button,
  messages and How to play follow it (CSS var --res2). Helite fields are drawn gold over the map art (BattleScene heliteWorld). 1.02 Kessler Deep is
  a Helite post holding a trial Lumen core. Lore: Lumen only at Nyx Point; Archives 2236 "UESC announces the discovery of Lumen"; Belt evictions are
  UESC striking off Helite claims; Helite is what UE-Space made the Ochrai mine on Mars (2100-2210).
  Novella (F13): "The Red Stone Remembers" by David Novak (written 2239) on the Archives novels shelf: reader text in books.json (light markdown),
  PDF in public/books. Lore fixes: first landing 2038 (Elena Castellan), the Ochrai underground some 300,000 years, the Deep Ledger found 2228, read 2239.
  Skirmish (F10): two XL maps, The Wide Dark (2 players, 4200x2700) and Far Reach (3 players, 4400x2800), mostly empty space; fog refresh scales with
  map area; about 45 fps against 50 on Trinity in software rendering.
  Academy: A.1 buoys bigger with a flashing orange light (F1); Tamsin Reyes rivalry lines through A.1-A.3, the fast-track and graduation, range record
  14.8 s (F4); A.2 probe points moved west (F5). 1.01 finale: the last raider comes in from the east, astern of you, weaker, with a warning, and the
  mission ends when it is beaten off or the Halflight is safe (F9).
  Scanning (F6): a light-blue sensor wave pulses from the scanning ship (science ship first) to the target, with a looping scan sound (audio.loop).
  HUD: debrief fits one screen (wider panel, stars beside the title, objectives in two columns) (F3); objectives list the current one on top with a
  CURRENT marker, then open ones in blue, done ones green and struck through, failed red (F7); selected-ship bar 54 px to match BUILD (F8).
  Chapter title cinematics: the ring is gone; the ship flies out along the star streaks with an engine trail (F2).
  Solancy shadow ships (drones, watchers) are grey with a shimmering blue-violet outline so they read on the map (F11).
  Size: art.json +1.65 MB for the XL map art; 83 files, zip 36 MB.
- v0.23.0: Chapter 4, Free Mars, told from the Mars side, and a much smaller build.
  Chapter 4 (src/campaign/chapter4.ts, maps c401 Phobos Run, c402 Port Helios, c403 Helix Treaty Zone): Commodore Rhea Vantor (Rhe'Vanthor, Ochrai)
  on the railcruiser OMU Valles. 4.01 Running Red (run the UESC blockade to Vesta Rock unseen; picket sensor rings and a detection meter; fire first and
  the mission fails), 4.02 Neutral Ground (Port Helios base, Kharr raids only hit the Lumen haulers, beat the Ashen Vow down without killing her and let
  Vessa go), 4.03 The Treaty Zone (clear Black Fang pirates, Mars minelayers sow mines and laser buoys round Helix, scan a Red Choir hermit and the summit's
  advance ships: the UESC Vigil has no crew; Lyra Voss on comms), 4.04 The Helix Summit (escort three delegations, the summit scene, the Vigils go dark,
  Ambassador Amara Osei is killed, Calder's Resolute fights its own escorts, the mines read the dark ships as friendly, save the delegates' shuttles),
  4.05 Red Line (Hale's emergency powers on SNN, hold Port Helios against UESC and crewless Vigils, Xenk's courier takes the logs to Kade Renn, Lyra's
  Larkspur joins, get the Ashen Vow home; Castellan's Red Line speech, SNN, Xenk calls Kade). Chapter 4 Opening Titles (Commodore's log over Port Helios).
  New portraits: Rhea Vantor, First Speaker Ione Castellan, Daro Xenk. Mars backdrops: Port Helios, the Free Assembly, the Helix treaty room.
  New ships: Furrow-class minelayer, fast courier, dark Vigil and dark Lumen tender (crewless, violet). World.mineIgnore lets a side's ships pass mines.
  Mars superweapon (Rail Barrage) gets its own "online" line. The mission "Skip scene" button now also skips a story scene played mid-mission.
  Lore: the Ochrai, the native Martians (red scales, slightly reptilian), who went underground after the Scouring, a disaster they no longer remember,
  came up when the first humans landed in the late 2060s, were made to mine for UE-Space, and rose with the human underground to found the Mars Free
  States in 2211. Mars-born humans have red eyes after a few generations. Archives: three new timeline entries, Mars powers text, three new characters.
  Size: art.json is losslessly repacked (tools/pack_assets.py keeps any image that fits a 256-colour palette as an exact 8-bit PNG, pixel-checked;
  --repack re-optimises everything): 12.5 MB down to 6.8 MB before the new Chapter 4 art. Music is now Opus in .webm at 64 kbps (was 112 kbps MP3):
  44 MB down to 26 MB. netlify.toml caches built assets for a year and music for a week, so returning players download almost nothing.
- v0.22.1: How to play redesigned as a full-screen bridge-console page like Settings: seven sections down the left (Basics, Economy, Fleet, Combat, Specials, Online, All keys), one page at a time with bigger text and titled tips; arrow keys change section, Esc goes back; in a battle it opens over the paused game. The yellow Training/Orders box pulses its border twice when new text arrives.
- v0.22.0: Skip to Chapter 1 after Academy Part 1 (a short fast-track graduation, then the galaxy map with 1.01 ready; Parts 2 and 3 stay playable). Map vision rules: the Academy always uses Full, Skirmish always Fog only, campaign chapters follow Settings, and online the host picks the vision in the lobby for everyone. Talk blips: each speaker has a short pitched blip while comms and briefings type out (Settings, Audio toggle; removed in v0.25.0). Campaign missions open one zoom step closer. A loading bar while the game downloads. Polish: Archive briefing says Ceres run; galaxy map labels stay on screen (Mercury); no NEUTRAL tag on the Vault in 3.04.
- v0.21.7: The Simulator (Academy Part 3) sounds red alert when any of your ships comes under fire, freighters included.
- v0.21.6: Research progress is a purple ring round the BUILD button (just outside the green build ring when both run), replacing the bottom bar.
- v0.21.5: The BUILD button keeps a fixed size instead of matching the ship bar's height.
- v0.21.4: The BUILD button is a progress ring: its border fills clockwise in green for the ship being built and restarts for each one queued (x3 shows the queue); a purple bar along the bottom shows research.
- v0.21.3: The BUILD button shows the starbase's own round sprite instead of the squashed icon.
- v0.21.2: The ship bar shows the full class and current action (no more cut-off status text).
- v0.21.1: In Fog only and Open map vision, the dotted sensor rings round ships are hidden.
- v0.21.0: One combined BUILD button (starbase picture) at the far left of the ship bar replaces the three Build buttons; N still opens it. More is a one-row strip (Power, Stance, Patrol) and never shares the space with the build pop-up; the SIMULATION tag hides while it is open. Galaxy map: difficulty is a dropdown in the mission box's top-right corner. Settings, Gameplay: Map vision (Full, Fog only, Open map; online games stay Full). Campaign sensor range by difficulty: Cadet +15%, Admiral -20%. Archives: What came before and the Archive briefing are always unlocked.
- v0.20.0: Mission 1.01 restructured: the Blades Sabre and Arrow fly with the Resolute from the start, and a new step has you beam a boarding party onto the drifting raider Magpie, whose log holds Belt mining claims struck off by the UESC Mining Directorate (Hale calls it a forgery). Starbase pop-up stays one row high: ships grow sideways, and an open research section flies out to the right. Orders and objectives scroll when they overflow. Removed the "Months later" line after graduation.
- v0.19.3: Academy Part 3 (the Simulator) has no fog and no charted layer: the whole grid is live from the start. Part 1 opens with "Your training ship, the Kestrel".
- v0.19.2: HUD round 2 (Dave's pick, option F). Comms leave the side pane: one line at a time, top centre over the map (portrait, typed, holds, fades; J's captain's log keeps every line). The side pane is orders and objectives only, with bigger text and more space. The event toasts top left are narrower, the SIMULATION tag moved to the bottom, and the ship bar's Shd/Hull/Crew/Enrg readouts are bigger (16 px).
- v0.19.1: fix. A ship that jumps away (vanish(): fleeing raiders) used the warp-IN effect and drew it in fogged space. It now has its own warp-OUT (glow, stretch forward, flash, a streak racing off along her heading; Mark.out/ang/size), shown only where you have live sensors.
- v0.19.0: HUD layout B and the first Academy playtest. **Layout**: the right pane under the minimap is now the mission's voice in every mission: the current ORDERS/TRAINING box, the objectives, the comms box (portrait, typed line) and a scrolling comms log, newest first (#feed, MissionUI.dock; in cutscenes the comms float over the view as before). Ships, Research and the Command meter moved to a build panel that pops up above the ship card, bottom left (#buildPop): the Build button in the map tools, Build on the starbase card, a click on the starbase card's picture or name, or **N**; N or Esc closes it. A tutorial highlight inside the shut panel lights the Build button. **Part 1**: wingmate UESC Goshawk; a short cutscene shows Gate A and Gate B before the time trial; the trainer's sensor circle is half as big again; the target buoys lose their rings and take far fewer shots. **Part 2**: beaming across has no cutscene, Calder just says "Calder beamed across, ready for orders."; then a short cutscene gives the orders and pans to the comsat (and to the probe points and the Moon for the Quill); training drones are much weaker. **Mines are magnetic**: an armed mine drifts towards an enemy ship within 130 (SPECIALS.mine.pull/drift). **Recover (G)**: a minelayer takes its nearest mine or laser buoy back aboard to lay it again. **Part 3**: no one-minute timer on the bonus; an End simulation button instead, and the sim builds three times as fast; Dave's script edits. **Art**: Okafor in training kit with a navy Academy baseball cap; a new hand-drawn 'classroom' backdrop (holo-board, Earth through the window, rows of cadets) for the Academy briefing room; story-scene portraits half as big again.
- v0.18.1: fix. In Fleet Academy Part 2, beaming crew across to the Bastion and the Quill did nothing, because they weren't your ships yet. They now take the crew (World.beamTo). academytest.py A.2 now sends the real beam order.
- v0.18.0: the Fleet Academy and the training overhaul. A new campaign opens with **Fleet Academy**, three short training missions
  set in 2239 with Cadet Ash Calder, Chief Instructor Maren Okafor and Cadet Tamsin Reyes (src/campaign/academy.ts):
  A.1 Flight School (the trainer UESC Kestrel on the new Academy Range map over a huge Earth: select and move, the camera, zoom
  and minimap, the three map views (live sensors, charted space, uncharted space), target practice, an Engines time trial between
  two gates, Weapons and Shields drills, patrols, wingmates and control groups, then three waves of orange training drones);
  A.2 Specialist Rotation (beam across to the minelayer UESC Bastion and mine an old comsat, then to the science ship UESC Quill:
  sensor buoys on three probe points and a scan of the Moon); A.3 The Simulator (the command simulator, drawn as a holographic
  grid with a SIMULATION tag: starbase, freighters, Alloy and Lumen, Command, research, rally points, a simulated raid and a bonus
  colony). A.3 ends with the graduation (Fleet Admiral Hale), then a new screen to choose the campaign difficulty and to watch
  "What came before" or go straight to Chapter 1. Each part has its own debrief and stars, runs straight into the next, and can be
  replayed from the galaxy map (TRAINING · UESC, at Earth).
  Campaign flow (from the 2026-12-14 review): the main menu's campaign panel leads with BEGIN (Fleet Academy) with SKIP ACADEMY beside
  it for players who know the game; the Archive briefing no longer plays by itself (Archives → Cinematics); "What came before" is
  offered after the Academy (or on Skip Academy) instead of on the main menu. Saves that already played the story skip the Academy.
  1.01 First Command is now a story mission: the camera, zoom, minimap and control group lessons moved to the Academy, and Hale's
  opening line is said once. Prompt boxes read TRAINING at the Academy and ORDERS in the story (no more TUTORIAL label).
  Campaign difficulty: Cadet (enemy fire hits 30% softer), Captain, Admiral (30% harder); chosen after the Academy, changeable on
  the galaxy map's mission card. Every comms line is kept in the captain's log (J), with a Comms filter, so a missed line can be read
  again. Skirmish and Online unlock once a save finishes the Fleet Academy or 1.01. Missions with nothing to build hide the resource
  bar, the Ships/Research tabs and the Command meter.
  Playtest 7: stations have a keep-out ring, so ships ordered onto a station stop at its edge instead of piling into it (P7-1);
  highlighted words in prompts never split across lines (P7-2); the mode banner and pause box sit below the prompt box, never on top
  of it (P7-3); the Stasis Lance is a thick, bright blue lance that lingers, and a frozen ship glows blue (P7-4); the chapter
  Opening Titles show the ship in warp (long streaks, a blue tunnel and after-images) before she drops out with a flash (P7-5).
  New art in art.json: the Academy Range (a01, tools/campaign_maps.py big_earth) and Command Simulator (a03, sim_grid) maps, Luna as a
  grey moon, and portraits of Cadet Calder, Okafor and Reyes (tools/story_art.py). New ships: c_trainer, t_drone, t_target, t_barge.
  Test: tools/academytest.py plays A.1, A.2, A.3 (and 1.01) headless to the debrief with test cheats.
- Chapter 1 Opening Titles (when you start 1.01) open like a TV space drama: a cold open with the Commander's log
  over Earth orbit, the theme and main titles with the UESC Resolute sweeping past, cast credits (Calder, Hale, the Resolute), the episode card,
  then the 1.01 briefing. The Archive briefing (8 panels in the UESC Information Office's voice) plays the first time you choose Campaign in a save. Everything is skippable
- Galaxy map of the Sol system: every mission sits at its place (Ceres, Saturn, Jupiter, Earth), with chapters, locks and stars.
  Built for more systems later (an "Uncharted" tab is already there). Replay the opening or the Archive from the map
- Visual-novel briefings with animated pixel portraits (blink and talk) over bridge, orbit, mining-post and cargo-hold backdrops
- Four missions, each on its own new map with an irregular edge (dust walls ships can't cross):
  1.01 First Command (tutorial: select, move, look, attack, Stasis Lance, groups, escort) on Ceres Approach;
  1.02 Dead Air (hospital-ship rescues, holding out for an evacuation) on Kessler Deep;
  1.03 Survey Sweep (scans, probe buoys, detection rings, a timer) on Jovian Survey;
  1.04 Lights of Home (convoy escort, first base building and research) on The Long Lane
- In missions: comms box with portraits, objective list (with optional objectives and timers), tutorial prompts that light up the
  button you need, cinema bars and camera moves for cutscenes (skippable), hero ships (lose the Resolute and the mission fails),
  a debrief with 1 to 3 stars. Progress is saved in the browser
- New enemies: Black Fang raiders (grey Dart gunboats that run when badly hurt) and black, crewless "unidentified contacts"

**Menus**
- Opening screen (Press Start) and main menu over an animated Olympus Station traffic scene; taglines in the bottom strip
- Campaign, Skirmish, Online, Fleet Codex, How to play, Credits
- Skirmish setup: choose the map, your species and colour, each bot's species and colour, the alliance (3-player maps) and bot difficulty.
  Black Fang and The Solancy (Solace Armada merged into it in v0.14) are shown locked (dark silhouettes) until the campaign unlocks them

**Species (playable now)**
- UESC: Stasis Lance cruisers, Warden minelayers, Temporal Snare superweapon (yellow beams)
- Kharr Dominion: Blood Oath, boarding raiders, Vorkhan blast-cannon dreadnought, War Cry superweapon (green bolts)
- Ochrai-Martian Union: tough, cheap, quick to build; railguns that punch partly through shields; Emergency Repairs cruisers;
  Ares siege frigate; Rail Barrage superweapon (orange-white rail slugs)

**Maps**
- Skirmish: Jovian Reach (2 players), Saturn's Veil (2, corner to corner across ion storms), Belt Run (2, long asteroid run), Neptune Reach (2), Deepwatch Barrier (2),
  Trinity Expanse (3 players, large). Campaign maps (marked `campaign` in maps.json) don't appear in skirmish. Allies (3-player games only, one ally max) share sensors; last team with a starbase wins

**Gameplay**
- Crew Transfer: beam 20 crew (range about 120, with a cooldown) to one of our ships, rescue our derelicts,
  or board an enemy derelict once its shields are down. Ships with no crew drift as derelicts.
  A player whose starbase falls is out, and their fleet drifts leaderless, free to board
- Neutral (Belt Trade Alliance) stations are never attacked or taken by accident: select warships and tap the station to seize it
- Stations recover slowly (shields only after 8s without being hit), repair only when not under fire, and launch laser buoys when attacked (45s reload)
- Rally points: select your starbase, then tap or right-click the map (a flag and dashed line); set it on an enemy to attack-move there.
  Freighters ignore it. New ships launch clear of the station
- Comeback help: freighters run for cover under a friendly station when enemy warships close in; with almost no warships left
  you go on an emergency footing (2.5x starbase Alloy, a free light ship every 40s until you rebuild); bot sieges that make no progress pull back to regroup
- Ship specials fire on their own by default; switch Auto off on the ship card
- Weapon energy and torpedoes, rearming, power modes, stances, patrols, control groups, ion storms, warp-core shockwaves, three-layer fog of war
- Yellow / red alert, planet owner tags in each player's colour, twinkling station navigation lights, drifting nebula glow

**Sound**
- Credits: "Level Up/Mission Complete (Divine Radiance) 2" by Dylan Kelk / SilverIllusionist (Freesound), the campaign mission-complete sound; music "Space Ambient" by PlayStarz Music, "Space" by Electroanimals, "Deep Space" by The Mountain
- Music: "Starfleet Command" (Geoff Harvey) on the menus; "Space" by Luceris, Leberch and Sub_Clair shuffled in battle, crossfaded with no gap.
  The tracks in `public/music` were level-matched and re-encoded to 112 kbps to keep the download small
- Effects are synthesised live (no sound files): a different weapon sound per species, shield shimmer, shields-down warble, hull clangs,
  explosions by ship size, shockwaves, station death, specials and superweapons, yellow-alert chime and red-alert klaxon, ship ready and research chimes
- Battle sounds come from where they happen (panned, quieter off-screen) and only for what your sensors can see
- Volume sliders and mute in the main menu and the game menu; the speaker icon in the top bar mutes

**Online play**
- Main menu → Online. One player hosts: picks the map and alliance, and sets each other seat to Friend or Bot.
  Friends join with the 4-letter room code, the invite link (`?join=CODE`) or the lobby's QR code, then choose their own species and colour
- The host's browser runs the battle. Every other player sends orders and gets a snapshot of what their own sensors can see 5 times a second
  (fog of war is kept per player). No pausing or speed changes online; a player who drops out for 15s is replaced by a bot
- Messages go through Supabase Realtime broadcast channels (no database tables). Put the project URL and anon key in `src/net/config.ts`
  (or Netlify environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`). Without them, online play only links tabs on one computer
- About 5 messages a second per friend: Supabase's free plan allows 2 million messages a month

**HUD**
- The insignia (top left, or J) pauses and opens the game menu with the captain's log down the side
- Selected ships: a slim strip along the bottom of the battle view, with a More panel for power/stance/patrol
- Research tab in collapsible sections with progress: all start collapsed
- Log text shows each species in its player's colour

## Controls

Laptop or desktop, mouse and keyboard (also listed in Settings → Controls):

- Click / drag a box to select · right-click to move, attack, seize, settle, board
- Space pause · , and . speed · J or Esc menu and log
- A attack-move · S stop · Q all warships · F hold fire · V formation · T superweapon · L Stasis · C beam crew · R rearm · B buoy · M mine · K laser buoy · H home
- Shift+1–5 save a group · 1–5 call it up
- Wheel zoom · right-drag or arrows pan

## Uploading to GitHub

The project is about 85 files, so the whole `fleet` folder can be dragged onto GitHub's upload page in one go.
Don't upload `node_modules`, `dist`, `dist-single` or `art_build` (they're rebuilt automatically).

## Project layout

```
src/
  main.ts                boots Phaser + the HUD, autoplay test hook
  game/data.ts           every tunable number: species, ships, research, stations, specials, difficulty
  game/maps.json         skirmish and campaign maps (campaign maps have a "bounds" polygon)
  game/World.ts          the simulation (no Phaser in here), 2-3 players, teams
  game/ai.ts             bot commander (any species, any side)
  game/Session.ts        shared state: speed, selection, targeting mode
  scenes/BattleScene.ts  drawing + mouse input
  scenes/shrine.ts       the shrine at Nyx Point, painted over map c201
  hud/hud.ts             menus, skirmish setup and the Bridge Console overlay
  hud/menuScene.ts       animated menu background
  hud/logoIntro.ts       title intro: the logo's ships fly in and build the logo
  hud/ticker.ts          main menu ticker headlines (news, gossip, weather, sport)
  game/prefs.ts          Settings screen preferences (master volume, text speed, prompts, klaxon, reduce motion)
  campaign/index.ts      campaign flow: opening, archive, galaxy map, briefings, missions, debriefs, saved progress
  campaign/academy.ts    the Fleet Academy training missions (A.1-A.3), played before Chapter 1
  campaign/missions.ts   chapter list and the mission scripts (1.01-1.04)
  campaign/chapter2.ts   chapter 2 mission scripts (2.01-2.05)
  campaign/chapter3.ts   chapter 3 mission scripts (3.01-3.05), told from the Kharr side
  campaign/chapter4.ts   chapter 4 mission scripts (4.01-4.05), told from the Mars side
  crew/crew.html         The Resolute: Captain's Chair (crew mode): the on-foot ship and station, one self-contained page (opened by hud.ts openCrew)
  crew/flight.js, jobs.js  Crew Mode's flying, navigation map and jobs, added into crew.html
  campaign/director.ts   mission runtime: waits, objectives, comms, markers, camera, hero ships, win/fail
  campaign/ui.ts         comms box, portraits, prompts, cinema bars, story scenes, debrief
  campaign/intro.ts      Chapter N Opening Titles (cold open, titles, cast and ships, episode card), one entry per chapter in TITLES
  campaign/galaxy.ts     galaxy map and the Archive briefing
  campaign/history.ts    "What came before": the cinematic retelling of the two novels
  campaign/archives.ts   the Archives screen: history, cinematics gallery, characters, races and powers, codex, novels
  campaign/reader.ts     the in-game novel reader (text in src/assets/books.json, PDFs in public/books)
  campaign/campaign.css  campaign styles
  audio/audio.ts         music player, synthesised sound effects and the recorded ones (src/assets/sfx.json)
  net/online.ts          lobby (room codes, QR), host and client links
  net/sync.ts            per-player snapshots: what each seat can see
  net/transport.ts       Supabase Realtime channels (or same-computer BroadcastChannel)
  net/config.ts          Supabase project URL and anon key
public/music/            the music tracks, Opus .webm at 64 kbps (menu, three battle, Kharr battle, UESC, Kharr, Mars and Black Fang story themes, Nyx theme, history cinematic, SNN, drums, ambient, Celestial Bloom, Calm Space Night, Space Ambient, Space, Deep Space, Crew Mode "Adventure")
src/assets/sfx.json      recorded effects as data URLs (red alert, transporter, weapons, explosions); rebuild with tools/pack_sfx.py
  style.css              the Bridge Console look
  assets/art.json        ALL the pixel art, packed into one file (keeps the repo under GitHub's 100-file upload limit)
tools/
  solancy.py             Solancy ship line, the Erebus temple, old UE-Space stations, habitat dome icon
  gen_assets.py          regenerates ships (16 headings), stations, every map, icons into art_build/
  story_art.py           campaign portraits (64x64, 4 frames) and story backdrops (320x180)
  pack_assets.py         packs art_build/*.png into src/assets/art.json
  pack_sfx.py            packs recorded effects (tools/sfx_src/*.mp3) into src/assets/sfx.json
  render.py, badges.py, logos.py, menu_art.py   art direction modules
  badges.py --uespace art_build   the UE-Space logo (badge_uespace, logo_uespace)
  sim/*.ts               headless tests: bot matches (sim), sieges (siege), ship duels (duel)
  uitest.py, autoshot.py browser walk-throughs with screenshots
```

Headless tests (bundle with esbuild, then run with node):
```bash
npx esbuild tools/sim/sim.ts --bundle --platform=node --format=esm --outfile=tools/sim/out.mjs
node tools/sim/out.mjs trinity uesc,kharr,mars 1 4 40   # map, species, alliance, games, max minutes
```

Campaign progress lives in localStorage `fa-campaign` (clear it to see the opening again).

Watch bots in the browser: `?autoplay=1&speed=4&map=trinity&p=uesc,kharr,mars&ally=1`.
