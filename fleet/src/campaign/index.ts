// The campaign: from the main menu's Campaign button to the opening titles, the Archive briefing,
// the galaxy map, mission briefings, the missions themselves and the debriefs.
import type { Hud } from '../hud/hud';
import type { Session } from '../game/Session';
import type { GameSetup } from '../game/data';
import { audio } from '../audio/audio';
import { Director, type EndResult } from './director';
import { MISSIONS, CHAPTERS, missionById, type MissionDef } from './missions';
import { GalaxyMap, loadProgress, saveProgress, playArchive, markSeen, nextMission, setSlot, clearSlot, readSlot, slotName, setSlotName, activeSlot, unlocked, academyDone, missionLabel } from './galaxy';
import type { CampInfo } from '../hud/hud';
import { Archives, campaignCinematics, stopJukebox } from './archives';
import { playHistory, HISTORY_LENGTH } from './history';
import { BOOKS, openBook, type BookId } from './reader';
import { playIntro } from './intro';
import { playScene, showDebrief, setCommandShip, chooseAfterAcademy } from './ui';
import { FAST_TRACK } from './academy';
import type { MusicKind } from '../audio/audio';

/** Story scenes play the theme of the side the chapter is told from: Kharr chapters the Kharr theme, Mars chapters the Mars theme, the rest the UESC one. */
const storyMusic = (m: MissionDef): MusicKind => ({ kharr: 'cine_kharr', mars: 'cine_mars' } as Record<string, MusicKind>)[CHAPTERS.find(c => c.n === m.chapter)?.side.toLowerCase() ?? ''] ?? 'cine_uesc';
/** Who the player is in each chapter, for the campaign panel. */
const LEADS: Record<string, string> = { Kharr: 'Thane Korrath', Mars: 'Commodore Rhea Vantor' };
import './campaign.css';
import '../gunmetal.css';

// "What came before" watched (or started) on this device: the main menu stops suggesting it to new players
const SEEN = 'fa-history-seen';
const historySeen = () => { try { return !!localStorage.getItem(SEEN); } catch { return false; } };
const seeHistory = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* no storage */ } return playHistory(); };

/** The novels shelf in the Archives: read in the game, or download the PDFs. */
function booksHtml() {
  return `<p class="anote">The two novels by David Novak that the Lumen Wars follow on from, and the Ochrai history novella. Read them here, or download the PDFs.</p><div class="apeople">${BOOKS.map(b => `
    <div class="acard book"><div><h3>${b.title}</h3><p class="tg">${b.kind ? b.kind[0].toUpperCase() + b.kind.slice(1) + ' ' : ''}by David Novak · ${b.kind ? 'written' : 'set'} in ${b.year}</p><p>${b.blurb}</p>
      <div class="row"><button class="pill" data-book="${b.id}">Read</button><a class="pill blue" href="${b.pdf}" download="${b.file}" style="text-decoration:none">Download PDF</a></div></div></div>`).join('')}</div>`;
}

/** Missions planned for the whole campaign (eight chapters), for the progress line on the main menu. */
const PLANNED = 28;

export class Campaign {
  private map: GalaxyMap;
  private dir: Director | null = null;
  private busy = false;
  archives: Archives;

  constructor(private hud: Hud, private launch: (g: GameSetup) => void, private quit: () => void) {
    this.map = new GalaxyMap();
    this.map.onLaunch = (m) => this.play(m);
    this.map.onBack = () => this.hud.show('mainMenu');
    this.map.onArchive = async () => { await playArchive(); audio.music('menu'); };
    this.map.onIntro = async (n?: number) => { await playIntro(n ?? 1); this.toMap(); };
    this.archives = new Archives();
    this.archives.onBack = () => this.hud.show('mainMenu');
    const back = () => { this.hud.show('archives'); this.archives.render(); };
    const watch = (f: () => Promise<void>) => async () => { stopJukebox(); this.hud.show(null); await f(); back(); };
    this.archives.onHistory = watch(seeHistory);
    this.archives.onBriefing = watch(playArchive);
    this.archives.codex = () => this.hud.codexHtml();
    this.archives.books = () => booksHtml();
    this.archives.onBook = (id) => { void openBook(id as BookId); };
    this.archives.cinematics = (p) => campaignCinematics(p, {
      history: watch(seeHistory), intro: (n) => watch(() => playIntro(n))(), archive: watch(playArchive),
      scene: (id, part) => watch(async () => {
        const m = missionById(id)!;
        setCommandShip(m.ship);
        for (const sc of part === 'after' ? m.after ?? [] : part === 'pre' ? m.pre ?? [] : [m.brief]) await playScene(sc, storyMusic(m));
        setCommandShip();
      })(),
    });
  }

  /** Main menu → campaign panel's suggestion for a new player: "What came before", then back to the main menu. */
  async watchHistory() {
    if (this.busy) return;
    this.busy = true; stopJukebox(); this.hud.show(null);
    await seeHistory();
    this.busy = false; this.hud.show('mainMenu');
  }
  /** Main menu → Archives. */
  openArchives() { this.hud.show('archives'); this.archives.render(); }
  /** Main menu → Campaign. A new save goes straight into Fleet Academy Part 1 (v0.18: no Archive briefing first;
   *  it stays in Archives → Cinematics). After that, the galaxy map. */
  async open() {
    if (this.busy) return;
    const p = loadProgress();
    if (!p.intro) return this.continueCampaign();
    this.toMap();
  }
  /** Main menu → Begin / Continue: straight to the next mission's briefing in the active save. */
  async continueCampaign() {
    const p = loadProgress();
    if (!p.intro) { p.intro = true; saveProgress(p); }
    await this.play(nextMission(p));
  }
  /** Main menu → Skip Academy: for players who know the game. Choose a difficulty, offer the history, then 1.01. */
  async skipAcademy() {
    if (this.busy) return;
    const p = loadProgress(); p.intro = true; p.skipAcademy = true; saveProgress(p);
    await this.intoStory();
  }
  /** Between the Academy and Chapter 1: pick the campaign difficulty, offer "What came before", then on to 1.01. */
  private async intoStory() {
    this.busy = true;
    this.hud.show(null);
    audio.music('menu');
    const c = await chooseAfterAcademy(historySeen(), loadProgress().difficulty ?? 'captain');
    const p = loadProgress(); p.difficulty = c.difficulty; saveProgress(p);
    if (c.watch) await seeHistory();
    this.busy = false;
    const first = MISSIONS.find(m => m.chapter === 1)!;
    if ((loadProgress().stars[first.id] ?? 0) > 0) this.toMap(); else await this.play(first);
  }
  /** What a save slot holds, for the main menu's campaign panel and the save slots screen (the active slot by default). */
  info(slot?: number): CampInfo {
    const act = activeSlot(), n = slot ?? act, p = readSlot(n);
    const prog = p ?? { stars: {}, intro: false, archive: false };
    const next = nextMission(prog), ch = CHAPTERS.find(c => c.n === next.chapter)!;
    const done = MISSIONS.filter(m => m.chapter > 0 && (prog.stars[m.id] ?? 0) > 0).length;
    return {
      lead: LEADS[ch.side] ?? 'Cdr Ash Calder', nick: slotName(n),
      slot: n, active: n === act, empty: !p, fresh: !prog.intro, academy: next.chapter === 0, canSkip: !academyDone(prog), label: missionLabel(next), suggestHistory: false, historyMins: Math.round(HISTORY_LENGTH / 60), chapter: next.chapter, chapterTitle: ch.title, mission: next.id, missionTitle: next.title, blurb: next.blurb,
      chapters: CHAPTERS.filter(c => c.n > 0 && MISSIONS.some(m => m.chapter === c.n) && (c.n <= next.chapter || MISSIONS.some(m => m.chapter === c.n && unlocked(prog, m))))
        .map(c => { const ms = MISSIONS.filter(m => m.chapter === c.n); return { n: c.n, total: ms.length, done: ms.filter(m => (prog.stars[m.id] ?? 0) > 0).length }; }),
      done, planned: PLANNED, time: prog.time ?? 0, saved: prog.saved,
    };
  }
  /** Save slots: continue one, start a new campaign in an empty one, wipe one back to 1.01, or delete it. */
  slot(n: number, act: 'play' | 'restart' | 'delete' | 'new') {
    if (act === 'delete') { clearSlot(n); setSlotName(n, ''); if (activeSlot() === n) setSlot(n); return; }
    if (act === 'restart' || act === 'new') clearSlot(n);
    setSlot(n);
    void this.continueCampaign();
  }
  /** Give a save slot a nickname (blank clears it). */
  nameSlot(n: number, name: string) { setSlotName(n, name); }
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
    // starting a chapter's first mission plays that chapter's Opening Titles (the first time in this save)
    const first = m.chapter > 0 && MISSIONS.find(x => x.chapter === m.chapter) === m;
    if (first && !(loadProgress().seen ?? []).includes(`ch${m.chapter}:titles`)) {
      this.hud.show(null);
      await playIntro(m.chapter);
      markSeen(`ch${m.chapter}:titles`);
    }
    if (m.pre) { markSeen(m.id + ':pre'); for (const sc of m.pre) await playScene(sc, storyMusic(m)); }
    setCommandShip(m.ship);
    markSeen(m.id + ':brief');
    await playScene(m.brief, storyMusic(m));
    this.busy = false;
    this.start(m);
  }
  /** Test hook: start a mission straight away, without its scenes. */
  startById(id: string) { const m = missionById(id); if (m) this.start(m); }
  private start(m: MissionDef) {
    const p = loadProgress(); p.last = m.id; saveProgress(p);
    const g: GameSetup = { map: m.map, difficulty: p.difficulty ?? 'captain', players: structuredClone(m.players), mission: m.id };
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
    s.world.hurtMult = m.chapter === 0 ? 1 : { cadet: 0.7, captain: 1, admiral: 1.3 }[loadProgress().difficulty ?? 'captain'];
    s.world.sensorScale = m.chapter === 0 ? 1 : { cadet: 1.15, captain: 1, admiral: 0.8 }[loadProgress().difficulty ?? 'captain'];
    setCommandShip(m.ship);
    m.setup(d);
    // a mission with no building has no economy: hide the resource bar, the build tabs and Command (review: busy HUD)
    document.body.classList.toggle('noeco', !!s.world.buildLimit && s.world.buildLimit.length === 0 && !s.world.starbase(s.me));
    s.world.computeVis();
    d.onEnd = (r) => this.ended(m, r);
    d.run(m.script);
  }
  detach() { this.dir?.destroy(); this.dir = null; setCommandShip(); document.body.classList.remove('noeco'); }

  private ended(m: MissionDef, r: EndResult) {
    const p = loadProgress();
    p.time = (p.time ?? 0) + (this.dir?.w.time ?? 0);
    if (r.win) p.stars[m.id] = Math.max(p.stars[m.id] ?? 0, r.stars);
    saveProgress(p);
    audio.music('none');
    setTimeout(() => audio.play(r.win ? 'mission_complete' : 'defeat'), 700);
    const next = MISSIONS[MISSIONS.indexOf(m) + 1];
    setTimeout(() => {
      if (!this.dir || this.dir.s.setup.mission !== m.id) return;
      showDebrief({
        win: r.win, title: m.chapter === 0 ? `Fleet Academy · ${m.title}` : `${m.id} ${m.title}`, reason: r.reason, stars: r.stars, rules: m.rules,
        lines: r.objectives.map(o => ({ text: (o.optional ? 'Optional: ' : '') + o.text + (o.count ? ` (${o.count})` : ''), state: o.state === 'done' ? 'done' : o.state === 'failed' ? 'failed' : 'miss' })),
        onRetry: () => { this.quit(); this.detach(); this.start(m); },
        onContinue: async () => {
          this.quit(); this.detach();
          this.hud.show(null);
          if (r.win && m.after) { markSeen(m.id + ':after'); setCommandShip(m.ship); for (const sc of m.after) await playScene(sc, storyMusic(m)); setCommandShip(); }
          if (r.win && m.id === 'A.3') { await this.intoStory(); return; }   // graduation: on into the story
          if (r.win && next && next.chapter === 0) { await this.play(next); return; }   // Academy parts run straight on
          if (r.win && next) { this.toMap(); this.map.select(next); }
          else this.toMap();
        },
        continueLabel: r.win ? (m.after || m.chapter === 0 ? 'Continue' : 'Galaxy map') : 'Galaxy map',
        // after Part 1, a player can skip the rest of the Academy: a short fast-track graduation, then the galaxy map with 1.01 ready
        skip: r.win && m.id === 'A.1' && !academyDone(loadProgress()) ? { label: 'Skip to Chapter 1', note: 'Parts 2 and 3 stay on the galaxy map to play any time.', onClick: async () => {
          this.quit(); this.detach(); this.hud.show(null);
          const q = loadProgress(); q.skipAcademy = true; q.intro = true; saveProgress(q);
          markSeen('A.1:fasttrack');
          await playScene(FAST_TRACK, 'cine_uesc');
          this.toMap(); this.map.select(MISSIONS.find(x => x.chapter === 1)!);
        } } : undefined,
      });
      this.hud.show('debrief');
    }, 2400);
  }
}
