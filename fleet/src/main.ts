import Phaser from 'phaser';
import '@fontsource/jersey-10/400.css';
import './style.css';
import { BattleScene } from './scenes/BattleScene';
import { Session } from './game/Session';
import { Hud, type LaunchOpts } from './hud/hud';
import { audio } from './audio/audio';
import { prefs } from './game/prefs';
import { Campaign } from './campaign';
import { missionById } from './campaign/missions';
import { modesUnlocked, solancyUnlocked, menuThemesOpen } from './campaign/galaxy';
import { SKIRMISH_MAPS as MAPS, type Difficulty, type GameSetup, type SpeciesId } from './game/data';

let game: Phaser.Game | null = null;
let session: Session | null = null;
const params = new URLSearchParams(location.search);

(window as any).__faAudio = audio;
document.getElementById('boot')?.remove();   // the loading screen (index.html) gives way to the game
const hud = new Hud(document.getElementById('app')!, (g, o) => launch(g, false, o), () => quit());
const campaign = new Campaign(hud, (g) => launch(g), () => quit());
hud.onCampaign = () => campaign.open();
hud.onArchives = () => campaign.openArchives();
hud.onHistory = () => { void campaign.watchHistory(); };
hud.campInfo = (n) => campaign.info(n);
hud.modesOpen = () => modesUnlocked();
hud.solancyOpen = () => solancyUnlocked();
hud.menuThemes = () => menuThemesOpen();
hud.applyTheme();
hud.onContinue = () => { void campaign.continueCampaign(); };
hud.onSkipAcademy = () => { void campaign.skipAcademy(); };
hud.onSlot = (n, a) => campaign.slot(n, a);
hud.onSlotName = (n, name) => campaign.nameSlot(n, name);
hud.afterQuit = () => campaign.toMap();
(window as any).__fa = { hud, audio, campaign };   // test hook (replaced with the live session once a battle starts)

function launch(g: GameSetup, autoplay = false, o: LaunchOpts = {}) {
  session?.net?.leave();
  session = new Session(g, autoplay, o.me ?? 0);
  if (o.net) session.net = o.net(session);
  // map vision: online = the host's choice for everyone; Fleet Academy = always Full; campaign = Settings; Skirmish = Fog only
  const mis = g.mission ? missionById(g.mission) : undefined;
  session.world.setVision(session.online || g.vision ? (g.vision ?? 'full') : mis ? (mis.chapter === 0 ? 'full' : prefs.get().vision) : 'fog');
  if (params.has('speed')) session.speed = +params.get('speed')!;
  if (g.mission) campaign.attach(session); else campaign.detach();
  document.body.classList.add('ingame');
  hud.attach(session);
  hookSound(session);
  (window as any).__fa = { session, hud, audio, campaign, get game() { return game; } };
  const go = () => {
    const scene = game!.scene.getScene('battle') as BattleScene;
    hud.onHome = () => scene.home();
    if (game!.scene.isActive('battle') || game!.scene.isPaused('battle')) scene.scene.restart({ session });
    else game!.scene.start('battle', { session });
  };
  if (!game) {
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: '#000000',
      pixelArt: true,
      roundPixels: true,
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      input: { activePointers: 3 },
      fps: { target: 60 },
      scene: [],
      callbacks: { postBoot: () => { game!.scene.add('battle', BattleScene, false); go(); } },
    });
  } else go();
}

/** Battle sounds come from where they happen: louder near the middle of the screen, panned left or right,
 *  and only for things our sensors can see. Bridge sounds (alerts, ship ready, research) always play. */
const BRIDGE = new Set(['ready', 'research', 'underattack']);
function hookSound(s: Session) {
  const w = s.world;
  // playable Kharr missions have their own battle music; everything else uses the shared battle tracks
  const mdef = s.setup.mission ? missionById(s.setup.mission) : undefined;
  audio.music(mdef?.music ?? (s.setup.mission ? (s.world.players[s.me]?.species === 'kharr' ? 'battle_kharr' : 'battle_campaign') : 'battle'));
  audio.duck(false);
  w.onSfx = (name, x, y, side) => {
    // bridge sounds (ship ready, research, alerts, an ally's war cry) are only for the seat they concern
    if (BRIDGE.has(name) || x < 0) { if (side === s.me) audio.play(name); return; }
    if (name === 'warcry' && w.allied(s.me, side)) { audio.play(name); return; }
    if (side !== s.me && !w.isLive(x, y)) return;
    const v = s.view, cx = v.x + v.w / 2, cy = v.y + v.h / 2, half = Math.max(v.w, v.h) / 2;
    const d = Math.hypot(x - cx, y - cy);
    const near = d < half * 0.85 ? 1 : Math.max(0, 1 - (d - half * 0.85) / (half * 0.8));
    const zoom = Math.sqrt(Math.min(1, 640 / Math.max(320, v.w)));   // zoomed right out: a quieter wash
    audio.play(name, near * zoom * (s.speed > 2 ? 0.8 : 1), (x - cx) / half * 0.8);
  };
  w.onCondition = (c, viewer) => {
    if (viewer !== s.me) return;
    if (c === 'red') { if (prefs.get().klaxon) audio.play('red'); audio.duck(true, 0.55); setTimeout(() => { if (!document.querySelector('#gmenu:not([hidden])')) audio.duck(false); }, 6000); }
    else if (c === 'yellow') audio.play('yellow');
    else audio.play('green');
  };
}

function quit() {
  campaign.detach();
  session?.net?.leave();
  if (game && game.scene.getScene('battle')) game.scene.stop('battle');
  hud.detach();
  session = null;
  document.body.classList.remove('ingame', 'cond-yellow', 'cond-red');
}

// Online host: if this tab is hidden, browsers pause the game loop, which would freeze everyone's battle.
// Keep the battle running (at a slower beat) until the tab is visible again.
let lastBg = 0;
setInterval(() => {
  if (!document.hidden || session?.net?.role !== 'host') { lastBg = performance.now(); return; }
  const now = performance.now();
  let left = Math.min(2, (now - lastBg) / 1000);
  lastBg = now;
  while (left > 0.001) { const d = Math.min(0.1, left); session.tick(d); left -= d; }
}, 100);

document.fonts?.load('20px "Jersey 10"').catch(() => {});
// ?autoplay[&map=trinity&diff=admiral&p=uesc,kharr,mars&ally=1] runs a bot-vs-bot game for testing
if (params.has('autoplay')) {
  const map = MAPS.find(m => m.id === params.get('map')) ?? MAPS[0];
  const sp = (params.get('p') ?? 'uesc,kharr,mars').split(',') as SpeciesId[];
  const ally = +(params.get('ally') ?? 0);
  const teams = map.players === 3 ? ({ 0: [0, 1, 2], 1: [0, 0, 1], 2: [0, 1, 0], 3: [0, 1, 1] } as Record<number, number[]>)[ally] : [0, 1];
  const cols = ['#9db6ff', '#7dff7a', '#ff9e5e'];
  hud.show(null);
  launch({ map: map.id, difficulty: (params.get('diff') as Difficulty) || 'captain',
    players: Array.from({ length: map.players }, (_, i) => ({ species: sp[i] ?? 'kharr', colour: cols[i], team: teams[i], human: i === 0 })) }, true);
}
