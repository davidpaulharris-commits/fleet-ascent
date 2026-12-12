# Fleet Ascent: The Lumen Wars (v0.12.0 alpha)

A slow-paced, top-down 16-bit space strategy game in the "Bridge Console" art style.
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

## What's in the alpha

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
  New art: the Steadfast's Aurora-class prototype cruiser (tools/aurora.py), habitat domes and Lumen silos, three hand-drawn flashback backdrops (the Solancy hollow, Prison Station K-7, Charon burning).
  Galaxy map: Proteus beside Neptune, Nyx Point charted, Erebus Hollow out in the Beyond. Map art for chosen maps only: tools/campaign_maps.py.
- The first time you choose Campaign, the episode opens like a TV space drama: a cold open with the Commander's log
  over Earth orbit, the theme and main titles with the UESC Resolute sweeping past, cast credits (Calder, Hale, the Resolute), the episode card,
  then the Archive briefing (8 panels in the UESC Information Office's voice). Everything is skippable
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
- New enemies: Belt raiders (grey Dart gunboats that run when badly hurt) and black, crewless "unidentified contacts"

**Menus**
- Opening screen (Press Start) and main menu over an animated Olympus Station traffic scene; taglines in the bottom strip
- Campaign, Skirmish, Online, Fleet Codex, How to play, Credits
- Skirmish setup: choose the map, your species and colour, each bot's species and colour, the alliance (3-player maps) and bot difficulty.
  Black Fang, Solace Armada and The Solancy are shown locked (dark silhouettes) until the campaign unlocks them

**Species (playable now)**
- UESC: Stasis Lance cruisers, Warden minelayers, Temporal Snare superweapon (yellow beams)
- Kharr Dominion: Blood Oath, boarding raiders, Vorkhan blast-cannon dreadnought, War Cry superweapon (green bolts)
- Mars Free States: tough, cheap, quick to build; railguns that punch partly through shields; Emergency Repairs cruisers;
  Ares siege frigate; Rail Barrage superweapon (orange-white rail slugs)

**Maps**
- Skirmish: Jovian Reach (2 players), Saturn's Veil (2, corner to corner across ion storms), Belt Run (2, long asteroid run),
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
- Music: "Starfleet Command" (Geoff Harvey) on the menus; "Space" by Luceris, Leberch and Sub_Clair shuffled in battle, crossfaded with no gap.
  The tracks in `public/music` were level-matched and re-encoded to 112 kbps to keep the download small
- Effects are synthesised live (no sound files): a different weapon sound per species, shield shimmer, shields-down warble, hull clangs,
  explosions by ship size, shockwaves, station death, specials and superweapons, yellow-alert chime and red-alert klaxon, ship ready and research chimes
- Battle sounds come from where they happen (panned, quieter off-screen) and only for what your sensors can see
- Volume sliders and mute in the main menu and the game menu; SND button in the top bar mutes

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
- Compact ship card (bottom left on laptop with a More fold for power/stance/patrol; a slim strip on phone)
- Research tab in collapsible sections with progress: all start collapsed; one section open at a time on phone
- Log text shows each species in its player's colour

## Controls

| Laptop | Phone |
| --- | --- |
| Click / drag box to select | Tap a ship to select · long-press then drag to box-select |
| Right-click to move, attack, seize, settle, board | Tap where to go or what to attack |
| Space pause · , and . speed · J menu and log | Pause / speed buttons, insignia for the menu |
| A attack-move · S stop · Q all warships · T superweapon · L Stasis · C beam crew · R rearm · B buoy · M mine · K laser buoy · H home | Ship card buttons and the tool column |
| Wheel zoom · right-drag or arrows pan | Pinch zoom · drag to pan |

## Uploading to GitHub

The project is about 50 files, so the whole `fleet` folder can be dragged onto GitHub's upload page in one go.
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
  scenes/BattleScene.ts  drawing + mouse/touch input
  hud/hud.ts             menus, skirmish setup and the Bridge Console overlay
  hud/menuScene.ts       animated menu background
  campaign/index.ts      campaign flow: opening, archive, galaxy map, briefings, missions, debriefs, saved progress
  campaign/missions.ts   chapter list and the mission scripts (1.01-1.04)
  campaign/director.ts   mission runtime: waits, objectives, comms, markers, camera, hero ships, win/fail
  campaign/ui.ts         comms box, portraits, prompts, cinema bars, story scenes, debrief
  campaign/intro.ts      the episode opening (cold open, titles, cast, episode card)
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
public/music/            the music tracks (menu, three battle, Kharr battle, UESC and Kharr story themes, Nyx theme, history cinematic)
src/assets/sfx.json      recorded effects as data URLs (red alert, transporter, weapons, explosions); rebuild with tools/pack_sfx.py
  style.css              the Bridge Console look
  assets/art.json        ALL the pixel art, packed into one file (keeps the repo under GitHub's 100-file upload limit)
tools/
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
