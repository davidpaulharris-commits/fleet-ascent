// The campaign: from the main menu's Campaign button to the opening titles, the Archive briefing,
// the galaxy map, mission briefings, the missions themselves and the debriefs.
import type { Hud } from '../hud/hud';
import type { Session } from '../game/Session';
import type { GameSetup } from '../game/data';
import { audio } from '../audio/audio';
import { Director, type EndResult } from './director';
import { MISSIONS, CHAPTERS, missionById, type MissionDef } from './missions';
import { GalaxyMap, loadProgress, saveProgress, playArchive } from './galaxy';
import { playIntro } from './intro';
import { playScene, showDebrief } from './ui';
import type { MusicKind } from '../audio/audio';

/** Story scenes play the theme of the side the chapter is told from: Kharr chapters get the Kharr theme, the rest the UESC one. */
const storyMusic = (m: MissionDef): MusicKind => CHAPTERS.find(c => c.n === m.chapter)?.side.toLowerCase() === 'kharr' ? 'cine_kharr' : 'cine_uesc';
import './campaign.css';

export class Campaign {
  private map: GalaxyMap;
  private dir: Director | null = null;
  private busy = false;

  constructor(private hud: Hud, private launch: (g: GameSetup) => void, private quit: () => void) {
    this.map = new GalaxyMap();
    this.map.onLaunch = (m) => this.play(m);
    this.map.onBack = () => this.hud.show('mainMenu');
    this.map.onArchive = async () => { await playArchive(); audio.music('menu'); };
    this.map.onIntro = async () => { await playIntro(); this.toMap(); };
  }

  /** Main menu → Campaign. The first time, the full opening: titles, the Archive briefing, then mission 1.01. */
  async open() {
    if (this.busy) return;
    const p = loadProgress();
    if (!p.intro) {
      this.busy = true;
      await playIntro();
      p.intro = true; saveProgress(p);
      await playArchive();
      p.archive = true; saveProgress(p);
      this.busy = false;
      await this.play(MISSIONS[0]);
      return;
    }
    this.toMap();
  }
  toMap() {
    this.detach();
    this.hud.show('campMap');
    audio.music('menu');
    this.map.open();
  }

  /** Briefing scene, then the mission. */
  async play(m: MissionDef) {
    if (this.busy) return;
    this.busy = true;
    await playScene(m.brief, storyMusic(m));
    this.busy = false;
    this.start(m);
  }
  private start(m: MissionDef) {
    const p = loadProgress(); p.last = m.id; saveProgress(p);
    const g: GameSetup = { map: m.map, difficulty: 'captain', players: structuredClone(m.players), mission: m.id };
    this.hud.lastGame = structuredClone(g);
    this.hud.show(null);
    this.launch(g);
  }

  /** Called by the game when a battle starts: a mission battle gets its script. */
  attach(s: Session) {
    this.detach();
    const m = missionById(s.setup.mission ?? '');
    if (!m) return;
    const d = new Director(s);
    this.dir = d;
    m.setup(d);
    s.world.computeVis();
    d.onEnd = (r) => this.ended(m, r);
    d.run(m.script);
  }
  detach() { this.dir?.destroy(); this.dir = null; }

  private ended(m: MissionDef, r: EndResult) {
    const p = loadProgress();
    if (r.win) p.stars[m.id] = Math.max(p.stars[m.id] ?? 0, r.stars);
    saveProgress(p);
    audio.music('none');
    setTimeout(() => audio.play(r.win ? 'victory' : 'defeat'), 700);
    const next = MISSIONS[MISSIONS.indexOf(m) + 1];
    setTimeout(() => {
      if (!this.dir || this.dir.s.setup.mission !== m.id) return;
      showDebrief({
        win: r.win, title: `${m.id} ${m.title}`, reason: r.reason, stars: r.stars, rules: m.rules,
        lines: r.objectives.map(o => ({ text: (o.optional ? 'Optional: ' : '') + o.text + (o.count ? ` (${o.count})` : ''), state: o.state === 'done' ? 'done' : o.state === 'failed' ? 'failed' : 'miss' })),
        onRetry: () => { this.quit(); this.detach(); this.start(m); },
        onContinue: async () => {
          this.quit(); this.detach();
          this.hud.show(null);
          if (r.win && m.after) for (const sc of m.after) await playScene(sc, storyMusic(m));
          if (r.win && next) { this.toMap(); this.map.select(next); }
          else this.toMap();
        },
        continueLabel: r.win ? (m.after ? 'Continue' : 'Galaxy map') : 'Galaxy map',
      });
      this.hud.show('debrief');
    }, 2400);
  }
}
