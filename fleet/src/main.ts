import Phaser from 'phaser';
import '@fontsource/jersey-10/400.css';
import './style.css';
import { BattleScene } from './scenes/BattleScene';
import { Session } from './game/Session';
import { Hud, type StartOpts } from './hud/hud';
import type { Difficulty } from './game/data';

let game: Phaser.Game | null = null;
let session: Session | null = null;
const params = new URLSearchParams(location.search);

const hud = new Hud(document.getElementById('app')!, (o) => launch(o));

function launch(o: StartOpts & { autoplay?: boolean }) {
  session = new Session(o);
  if (params.has('speed')) session.speed = +params.get('speed')!;
  hud.attach(session);
  (window as any).__fa = { session, hud, get game() { return game; } };
  const go = () => {
    const scene = game!.scene.getScene('battle') as BattleScene;
    hud.onHome = () => scene.home();
    if (game!.scene.isActive('battle')) scene.scene.restart({ session });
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

document.fonts?.load('20px "Jersey 10"').catch(() => {});
if (params.has('autoplay')) {
  document.getElementById('start')!.classList.remove('show');
  launch({ difficulty: (params.get('diff') as Difficulty) || 'captain', pulse: false, autoPause: false, autoplay: true });
}
