# Fleet Ascent: The Lumen Wars (prototype)

A slow-paced, top-down 16-bit space strategy game in the "Bridge Console" art style.
Built with **Phaser 3.90 + TypeScript + Vite**.

This prototype is one star system (Vesta): the Terran Concord (you) against a Kharr Dominion bot.

## Run it

```bash
npm install
npm run dev          # local dev server with hot reload (http://localhost:5173)
npm run build        # production build in dist/ (upload to Netlify, GitHub Pages, etc.)
npm run build:single # one self-contained file: dist-single/index.html
```

Netlify: build command `npm run build`, publish directory `dist`.

## What's in the prototype

- Real time with pause (Space), 1x/2x/4x speed, and **Pulse mode** (plays 10 s, then pauses for orders)
- Red Alert-style build sidebar (pay as you build, queue, right-click/long-press to cancel) and a Research tab
- Resources: Alloy, Lumen crystal, Crew, Command (fleet cap)
- Freighters mine automatically; colony ships settle Europa and Callirrhoe; seize Helix Station, the Black Fang port
- Shields, hull and crew (crew sets fire rate), power modes (Weapons/Shields/Engines), ion storms that drop shields
- UESC (United Earth Space Council): Stasis Lance cruisers, Haven carriers with fighters, Mercy hospital ships, Temporal Snare superweapon
- Kharr: Blood Oath (hit harder when damaged), boarding raiders, Dreadwing carriers, war cries
- Bot with Cadet / Captain / Admiral difficulty: economy, research, post grabs, defence, attack waves, retreats
- Three-layer fog of war: live sensor range shows real space; charted-but-unwatched space shows as a sensor grid
  with last-known enemy bases; uncharted space is dark. Pathfinder science vessels drop sensor buoys (B) for live views
- Weapon energy and torpedo magazines for every species; rearm (R) at a starbase, captured Helix Station or carrier;
  fighters fly home to their carrier to rearm
- Each species has its own station design (UESC Olympus Station, Kharr talon fortress, Black Fang Helix Station)
- Clear progress bars on planets and Helix Station while they're being settled, invaded or seized
- Warden-class minelayers: magnetic proximity mines (M) and laser buoy turrets (K)
- Patrols (circle, square, figure 8), stances (Attack / Defend / Hold)
- Age of Empires-style control groups: Shift+1–9 assigns, 1–9 recalls (twice jumps the camera); buttons 1–5 on the side panel
- Damage you can see: shields flash in their faction colour when hit and burst when they fail; damaged ships smoke and throw sparks; a critical core pulses red and crackles
- Warp-core breaches: every destroyed ship releases a shockwave that damages everything nearby, friend or foe (chain reactions happen)
- Faction-unique ships: UESC Warden minelayer; Kharr Vorkhan dreadnought with a slow, splash-damage spinal blast cannon
- Command: 30 at the start, +15 per Officer academy rank (5 ranks, max 105); freighters use no Command
- Yellow alert (big enemy fleet movement or enemies near your assets) and red alert (you are engaged): the top bar, side console and status light change colour; red flashes
- Captain's log sidebar (Log button or C): every event so far, with filters; tap an entry to jump to where it happened
- Living map: planets turn on their axes with drifting clouds, small moons orbit them (passing behind and in front), stations spin slowly, and stars twinkle irregularly
- Tech tree: only freighters, interceptors and cruisers at the start; research unlocks colony ships, hospitals, scouts, minelayers and carriers (Kharr: colony ships, Dreadwings, then the dreadnought)
- Select menu (replaces Army): all warships, whole fleet, everything on screen, idle, damaged, or any single class
- Title screen uses the Ascent Insignia logo
- Minimap, captain's log, laptop (mouse/keyboard) and phone (touch) layouts

## Controls

| Laptop | Phone |
| --- | --- |
| Click / drag box to select | Tap a ship to select |
| Right-click to move, attack, settle | Tap where to go or what to attack |
| Space pause · 1 2 3 speed · P Pulse | Pause / speed / Pulse buttons in the top bar |
| A attack-move · S stop · Q all warships · T Snare · L Stasis · R rearm · B buoy · H home | Tool buttons on the right |
| Wheel zoom · right-drag or arrows pan | Pinch zoom · drag to pan · long-press-drag to box-select |

## Project layout

```
src/
  main.ts              boots Phaser + the HUD
  game/data.ts         every tunable number (ships, costs, research, difficulty)
  game/World.ts        the simulation (no Phaser in here)
  game/ai.ts           bot commander (works for either side)
  game/Session.ts      shared state: speed, selection, targeting mode
  game/map.json        the Vesta system layout
  scenes/BattleScene.ts  drawing + mouse/touch input
  hud/hud.ts           Bridge Console HTML overlay
  style.css            the Bridge Console look
  assets/              generated pixel art
tools/
  gen_assets.py        regenerates all sprites (16 headings per ship) and the map art
  playtest.py          headless playtest (bot vs bot): python3 tools/playtest.py auto 60
```

Testing hooks: add `?autoplay=1&speed=4` to the URL to watch two bots fight; `&diff=admiral` sets the Kharr difficulty.

Regenerating art needs Python 3 with numpy and Pillow, plus the art-direction module `render.py`
(kept alongside in `tools/`).
