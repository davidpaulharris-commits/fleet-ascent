// Sound for Fleet Ascent. Music: Opus (.webm, 64 kbps) in public/music, crossfaded so loops have no seam.
// Effects: chiptune-style sounds synthesised live with Web Audio, so they suit the 16-bit look, plus recorded
// effects packed in src/assets/sfx.json. A recorded effect falls back to its synth version until it has loaded.
// Browsers only allow sound after the first tap or key press, so nothing plays until unlock() runs.

export type MusicKind = 'menu' | 'menu_kharr' | 'battle' | 'battle_kharr' | 'nyx' | 'cine_uesc' | 'cine_kharr' | 'history' | 'drums' | 'ambient' | 'snn' | 'cine_mars' | 'martian' | 'cine_fang' | 'bloom' | 'requiem' | 'battle_campaign' | 'crew' | 'crew_ship' | 'crew_bridge' | 'crew_bar' | 'crew_station' | 'crew_lance' | 'crew_eng' | 'crew_club' | 'crew_mall' | 'crew_classical' | 'crew_office' | 'crew_command' | 'reader' | 'jukebox' | 'none';
interface Settings { music: number; sfx: number; muted: boolean }

import { prefs } from '../game/prefs';
import SFX_JSON from '../assets/sfx.json';
const SFX = SFX_JSON as Record<string, string>;   // recorded effects, packed as data URLs (tools/pack_sfx.py)
const NEW_BGM = ['music/space_ambient.webm', 'music/space.webm', 'music/deep_space.webm', 'music/star_child.webm'];
const TRACKS = { menu: ['music/menu.webm'], menu_kharr: ['music/menu_kharr.webm'], nyx: ['music/nyx.webm'], cine_uesc: ['music/cine_uesc.webm'], cine_kharr: ['music/cine_kharr.webm'], history: ['music/history.webm'],
  battle_kharr: ['music/battle_kharr.webm'],
  // v0.30: Dave's "Space Ambient", "Space" and "Deep Space" join the calm missions and both shuffles, and play under the book reader
  ambient: ['music/ambient.webm', ...NEW_BGM], reader: [...NEW_BGM],
  // v0.14: Dave's "Battle Drums" (big battles) and "Are We Alone" (calm space ambience); both also in the skirmish shuffle
  drums: ['music/drums.webm'], crew: ['music/crew.webm'], crew_ship: ['music/crew_ship.webm'], crew_bridge: ['music/crew_bridge.webm'],
  crew_bar: ['music/crew_bar.webm'], crew_station: ['music/crew_station.webm'], crew_lance: ['music/crew_lance.webm'], crew_eng: ['music/crew_eng.webm'], crew_club: ['music/crew_club.webm'], crew_mall: ['music/crew_mall.webm'], crew_classical: ['music/crew_classical.webm'], crew_office: ['music/crew_office.webm'], crew_command: ['music/crew_command.webm'],
  jukebox: [] as string[],   // v0.15: the Archives' Audio section plays one chosen track, on repeat
  snn: ['music/snn.webm'],   // v0.15: the Solar News Network theme, under every SNN segment
  // v0.16: the Ochrai-Martian Union theme (chapter 4 story scenes), the Black Fang theme (chapter 5) and "Celestial Bloom" (mission BGM, also in the shuffle)
  cine_mars: ['music/cine_mars.webm'], martian: ['music/martian.webm'], cine_fang: ['music/cine_fang.webm'], bloom: ['music/bloom.webm'],
  requiem: ['music/requiem.webm'],   // v0.17: "The Requiem of Stars" (1.01 and the skirmish shuffle)
  // v0.25: "Calm Space Night" (Dave), in both shuffles
  battle: ['music/battle1.webm', 'music/battle2.webm', 'music/battle3.webm', 'music/drums.webm', 'music/ambient.webm', 'music/bloom.webm', 'music/requiem.webm', 'music/night.webm', ...NEW_BGM],
  // campaign missions with no track of their own: the battle shuffle without "The Requiem of Stars", which belongs to 1.01 alone (Dave, playtest 6)
  battle_campaign: ['music/battle1.webm', 'music/battle2.webm', 'music/battle3.webm', 'music/drums.webm', 'music/ambient.webm', 'music/bloom.webm', 'music/night.webm', ...NEW_BGM] };
// recorded effects: sound name -> one or more files (picked at random), each with its own gain so they sit level
// with each other and with the synth sounds. Loaded once audio is unlocked.
type Sample = { f: string; g: number };
const SAMPLES: Record<string, Sample[]> = {
  red: [{ f: SFX.red_alert, g: 0.22 }],   // level with the other effects (Dave, v0.11.2 and v0.14: it is one long continuous siren, so it sits lower than short shots)
  transfer: [{ f: SFX.teleport, g: 0.55 }],
  board: [{ f: SFX.teleport, g: 0.55 }],
  transfer_soft: [{ f: SFX.teleport, g: 0.2 }],   // v0.17: scripted rescue beams (1.02), quiet so it doesn't grate on repeat
  // v0.17: campaign mission success. "Level Up/Mission Complete (Divine Radiance) 2" by Dylan Kelk / SilverIllusionist (Freesound); credited in Credits and README
  mission_complete: [{ f: SFX.mission_complete, g: 0.5 }],
  // F6 (v0.24): Dave's sensor scan, a continuous loop while a science ship scans (loop('scan', on))
  scan: [{ f: SFX.sensor_scan, g: 0.5 }],
  beam_uesc: [{ f: SFX.beam_uesc, g: 0.6 }],
  torp_uesc: [{ f: SFX.torp_uesc, g: 0.63 }],
  bolt_kharr: [{ f: SFX.bolt_kharr, g: 0.15 }],
  torp_kharr: [{ f: SFX.torp_kharr, g: 0.6 }],
  beam_alien: [{ f: SFX.beam_alien, g: 0.32 }],
  torp_alien: [{ f: SFX.torp_alien, g: 0.37 }],
  blast: [{ f: SFX.bigshot1, g: 0.6 }, { f: SFX.bigshot2, g: 0.38 }],
  rail_heavy: [{ f: SFX.bigshot1, g: 0.6 }, { f: SFX.bigshot2, g: 0.38 }],
  boom_l: [{ f: SFX.ship_critical, g: 0.45 }],
  stationboom: [{ f: SFX.ship_critical, g: 0.55 }],
};
const FADE = 2.5;   // crossfade seconds between tracks / loops

type Deck = { el: HTMLAudioElement; gain: GainNode; track: string };

class AudioSys {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private duckBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private buffers = new Map<string, { buf: AudioBuffer; g: number }[]>();
  settings: Settings = { music: 0.55, sfx: 0.75, muted: false };
  private want: MusicKind = 'none';
  private decks: Deck[] = [];
  private live: Deck | null = null;
  private order: string[] = [];
  private lastPlay = new Map<string, number>();
  private voices = 0;
  private listeners: (() => void)[] = [];
  played: Record<string, number> = {};   // counts, for testing
  get musicKind(): MusicKind { return this.want; }
  get nowPlaying() { return this.live ? { track: this.live.track, t: this.live.el.currentTime, paused: this.live.el.paused } : null; }

  constructor() {
    prefs.on(() => this.applySettings());
    try { const s = JSON.parse(localStorage.getItem('fa-sound') || 'null'); if (s) this.settings = { ...this.settings, ...s }; } catch { /* storage may be unavailable */ }
    const go = () => this.unlock();
    window.addEventListener('pointerdown', go, { capture: true });
    window.addEventListener('touchend', go, { capture: true });
    window.addEventListener('keydown', go, { capture: true });
    // try to start straight away: browsers that allow autoplay (or a site you've played before) start the title music at once;
    // the rest keep it waiting until the first tap, click or key press anywhere
    this.unlock();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }
  onChange(fn: () => void) { this.listeners.push(fn); }

  /** Create the audio graph on the first user gesture (browser autoplay rules). */
  /** True once sound can actually be heard. */
  get running() { return !!this.ctx && this.ctx.state === 'running' && (!this.live || !this.live.el.paused || this.held || this.want === 'none'); }
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().then(() => this.retry()).catch(() => {});
      else this.retry();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    ctx.onstatechange = () => { this.retry(); for (const f of this.listeners) f(); };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.connect(comp); comp.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.duckBus = ctx.createGain(); this.musicBus.connect(this.duckBus); this.duckBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    const n = ctx.sampleRate * 1.5;
    this.noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.applySettings();
    this.loadSamples();
    const want = this.want; this.want = 'none'; this.music(want);
  }

  private loadSamples() {
    const ctx = this.ctx!, byFile = new Map<string, Promise<AudioBuffer>>();
    for (const [name, list] of Object.entries(SAMPLES)) for (const { f, g } of list) {
      if (!byFile.has(f)) byFile.set(f, fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); })
        .then(b => new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(b, ok, bad))));
      byFile.get(f)!.then(buf => { const l = this.buffers.get(name) ?? []; l.push({ buf, g }); this.buffers.set(name, l); }).catch(() => { /* keep the synth version */ });
    }
  }

  /** A track that the browser refused to start (no gesture yet) gets another go. */
  private retry() {
    const d = this.live;
    if (this.held) return;
    if (d && d.el.paused && d.el.src && this.ctx?.state === 'running') d.el.play().then(() => { for (const f of this.listeners) f(); }).catch(() => {});
  }

  // ---------------------------------------------------------------- settings
  set(p: Partial<Settings>) {
    this.settings = { ...this.settings, ...p };
    try { localStorage.setItem('fa-sound', JSON.stringify(this.settings)); } catch { /* ignore */ }
    this.applySettings();
    for (const f of this.listeners) f();
  }
  private applySettings() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, m = this.settings.muted ? 0 : prefs.get().master;
    this.musicBus.gain.setTargetAtTime(this.settings.music * this.settings.music * m, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * m * 0.9, t, 0.05);
  }
  /** Quieten the music (menus over the game, red-alert klaxon). */
  duck(on: boolean, amount = 0.35) { if (this.ctx) this.duckBus.gain.setTargetAtTime(on ? amount : 1, this.ctx.currentTime, 0.25); }

  // ---------------------------------------------------------------- music
  /** Archives jukebox: play one track on repeat (null stops it). */
  playTrack(file: string | null) {
    if (!file) { this.music('none'); return; }
    TRACKS.jukebox = [file]; this.want = 'none'; this.music('jukebox');
  }
  /** The book reader's controls: hold the music (it stays held through track changes), and skip to the next track. */
  private held = false;
  get musicHeld() { return this.held; }
  hold(on: boolean) {
    this.held = on;
    if (on) for (const d of this.decks) d.el.pause(); else this.retry();
    for (const f of this.listeners) f();
  }
  skip() { this.held = false; void this.next(0.8); }
  /** The menu theme picks the menu music. Whoever asks for 'menu' gets the theme's track, and a change crossfades at once. */
  private menuKind: 'menu' | 'menu_kharr' | 'cine_mars' = 'menu';
  menuTheme(kind: 'menu' | 'menu_kharr' | 'cine_mars') {
    const playing = this.want === this.menuKind;
    this.menuKind = kind;
    if (playing) this.music('menu');
  }
  music(kind: MusicKind) {
    if (kind === 'menu') kind = this.menuKind;
    if (kind === this.want) return;
    this.want = kind;
    if (!this.ctx) return;
    if (kind === 'none') { const l = this.live; this.live = null; this.fadeOut(l, 1.2); return; }
    this.order = [];
    this.busy = false;
    this.next(1.5);
  }
  private pick() {
    const list = TRACKS[this.want as Exclude<MusicKind, 'none'>];
    if (!this.order.length) {
      this.order = list.slice().sort(() => Math.random() - 0.5);
      if (this.order.length > 1 && this.live && this.order[0] === this.live.track) this.order.push(this.order.shift()!);
    }
    return this.order.shift()!;
  }
  private deck(): Deck {
    let d = this.decks.find(x => x !== this.live && x.el.paused);
    if (d) return d;
    if (this.decks.length < 3) {
      const el = new Audio(); el.preload = 'auto';
      const src = this.ctx!.createMediaElementSource(el);
      const gain = this.ctx!.createGain(); gain.gain.value = 0;
      src.connect(gain); gain.connect(this.musicBus);
      d = { el, gain, track: '' };
      el.addEventListener('timeupdate', () => {
        // start the next track (or the same one again) a little before this one ends, and crossfade
        if (d === this.live && el.duration && el.currentTime > el.duration - FADE - 0.2) this.next(FADE);
      });
      el.addEventListener('ended', () => { if (d === this.live) this.next(0.3); });
      this.decks.push(d);
      return d;
    }
    d = this.decks.find(x => x !== this.live)!;
    d.el.pause();
    return d;
  }
  /** Music is fetched and played from a blob: URL, so Web Audio can control its volume even inside a sandboxed frame. */
  private blobs = new Map<string, Promise<string>>();
  private url(track: string) {
    let p = this.blobs.get(track);
    if (!p) {
      p = fetch(track).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => track);
      this.blobs.set(track, p);
    }
    return p;
  }
  private busy = false;
  private async next(fade: number) {
    if (!this.ctx || this.want === 'none' || this.busy) return;
    this.busy = true;
    const want = this.want;
    const old = this.live;
    const d = this.deck();
    d.track = this.pick();
    this.live = d;
    const src = await this.url(d.track);
    this.busy = false;
    if (this.want !== want || this.live !== d) return;
    d.el.src = src;
    d.el.currentTime = 0;
    const t = this.ctx.currentTime;
    d.gain.gain.cancelScheduledValues(t); d.gain.gain.setValueAtTime(0, t); d.gain.gain.linearRampToValueAtTime(1, t + fade);
    if (!this.held) d.el.play().then(() => { for (const f of this.listeners) f(); }).catch(() => { /* blocked until a gesture; unlock() retries */ });
    this.fadeOut(old, fade);
    // fetch the next battle track in the background so the change-over is instant
    if (TRACKS[want].length > 1 && this.order[0]) this.url(this.order[0]);
  }
  private fadeOut(d: Deck | null, fade: number) {
    if (!d || !this.ctx) return;
    const t = this.ctx.currentTime;
    d.gain.gain.cancelScheduledValues(t); d.gain.gain.setValueAtTime(d.gain.gain.value, t); d.gain.gain.linearRampToValueAtTime(0, t + fade);
    window.setTimeout(() => { if (d !== this.live) d.el.pause(); }, fade * 1000 + 100);
  }

  // ---------------------------------------------------------------- effects: building blocks
  private ok(name: string, gap: number) {
    if (!this.ctx || this.settings.muted || this.settings.sfx <= 0 || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime, last = this.lastPlay.get(name) ?? -Infinity;
    if (now - last < gap || this.voices > 28) return false;
    this.lastPlay.set(name, now);
    return true;
  }
  private out(vol: number, pan: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain(); g.gain.value = vol;
    let node: AudioNode = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(this.sfxBus);
    this.voices++;
    window.setTimeout(() => { this.voices--; g.disconnect(); node.disconnect(); }, (dur + 0.1) * 1000);
    return g;
  }
  private tone(dst: AudioNode, type: OscillatorType, f0: number, f1: number, at: number, dur: number, vol: number, attack = 0.004) {
    const ctx = this.ctx!, t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dst);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dst: AudioNode, type: BiquadFilterType, f0: number, f1: number, at: number, dur: number, vol: number, q = 0.8, attack = 0.003) {
    const ctx = this.ctx!, t = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dst);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private notes(dst: AudioNode, type: OscillatorType, freqs: number[], step: number, len: number, vol: number, at = 0) {
    freqs.forEach((f, i) => this.tone(dst, type, f, f, at + i * step, len, vol, 0.006));
  }

  // ---------------------------------------------------------------- effects: the sounds
  /** Play a named effect. vol 0..1 (distance), pan -1..1 (left/right of the camera). */
  play(name: string, vol = 1, pan = 0) {
    const S = SOUNDS[name];
    if (!S || vol < 0.04 || !this.ok(name, S.gap)) return;
    this.played[name] = (this.played[name] ?? 0) + 1;
    const bl = this.buffers.get(name);
    if (bl?.length && this.ctx) {
      const { buf, g } = bl[Math.floor(Math.random() * bl.length)];
      const dst = this.out(vol * g, pan, buf.duration);
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.connect(dst); src.start();
      return;
    }
    const dst = this.out(vol * S.vol, pan, S.dur);
    S.make(this, dst);
  }
  /** A held loop (the science scan): starts on true, fades out on false. Only one of each name plays at a time. */
  private loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();
  loop(name: string, on: boolean) {
    const cur = this.loops.get(name);
    if (!this.ctx) return;
    if (!on || this.settings.muted) {
      if (cur) { const t = this.ctx.currentTime; cur.g.gain.setTargetAtTime(0, t, 0.12); cur.src.stop(t + 0.6); this.loops.delete(name); }
      return;
    }
    if (cur || this.ctx.state !== 'running') return;
    const bl = this.buffers.get(name)?.[0];
    if (!bl) return;
    const src = this.ctx.createBufferSource(); src.buffer = bl.buf; src.loop = true;
    src.loopStart = 0.03; src.loopEnd = Math.max(0.1, bl.buf.duration - 0.05);   // skip the mp3 padding at each end, so the loop has no click
    const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(bl.g, this.ctx.currentTime, 0.15);
    src.connect(g); g.connect(this.sfxBus); src.start();
    this.loops.set(name, { src, g });
  }
  /** used by SOUNDS */
  _t = (d: AudioNode, ty: OscillatorType, f0: number, f1: number, at: number, dur: number, v: number, a?: number) => this.tone(d, ty, f0, f1, at, dur, v, a);
  _n = (d: AudioNode, ty: BiquadFilterType, f0: number, f1: number, at: number, dur: number, v: number, q?: number, a?: number) => this.noise(d, ty, f0, f1, at, dur, v, q, a);
  _s = (d: AudioNode, ty: OscillatorType, fs: number[], step: number, len: number, v: number, at?: number) => this.notes(d, ty, fs, step, len, v, at);
}

type Maker = (a: AudioSys, d: AudioNode) => void;
const boom = (len: number, low: number): Maker => (a, d) => {
  a._n(d, 'lowpass', 2400, 120, 0, len, 0.9, 0.7);
  a._t(d, 'sine', low * 2.2, low * 0.5, 0, len * 0.9, 0.8, 0.003);
  a._t(d, 'square', low * 1.4, low * 0.6, 0, len * 0.35, 0.18);
};
const SOUNDS: Record<string, { vol: number; gap: number; dur: number; make: Maker }> = {
  // weapon fire, one voice per species
  beam_uesc: { vol: 0.16, gap: 0.1, dur: 0.2, make: (a, d) => { a._t(d, 'square', 1900, 700, 0, 0.13, 0.5); a._t(d, 'sine', 3800, 2600, 0, 0.08, 0.25); } },
  beam_neutral: { vol: 0.12, gap: 0.08, dur: 0.2, make: (a, d) => { a._t(d, 'triangle', 1400, 800, 0, 0.12, 0.6); } },
  bolt_kharr: { vol: 0.17, gap: 0.05, dur: 0.22, make: (a, d) => { a._t(d, 'sawtooth', 520, 150, 0, 0.16, 0.5); a._n(d, 'bandpass', 1200, 400, 0, 0.12, 0.35, 2); } },
  rail_mars: { vol: 0.2, gap: 0.05, dur: 0.2, make: (a, d) => { a._n(d, 'highpass', 5000, 2500, 0, 0.05, 0.6); a._t(d, 'triangle', 2600, 900, 0, 0.07, 0.6); a._t(d, 'square', 140, 80, 0, 0.09, 0.3); } },
  rail_heavy: { vol: 0.34, gap: 0.2, dur: 0.6, make: (a, d) => { a._n(d, 'highpass', 4000, 1500, 0, 0.1, 0.8); a._t(d, 'triangle', 1800, 300, 0, 0.25, 0.6); a._t(d, 'sine', 110, 40, 0, 0.45, 0.8); } },
  beam_alien: { vol: 0.14, gap: 0.08, dur: 0.25, make: (a, d) => { a._t(d, 'sine', 2600, 400, 0, 0.2, 0.5); a._t(d, 'triangle', 1300, 300, 0.02, 0.18, 0.3); } },
  fshot: { vol: 0.07, gap: 0.06, dur: 0.08, make: (a, d) => { a._t(d, 'square', 1600, 1100, 0, 0.04, 0.5); } },
  torp_uesc: { vol: 0.2, gap: 0.12, dur: 0.45, make: (a, d) => SOUNDS.torp.make(a, d) },
  torp_kharr: { vol: 0.2, gap: 0.12, dur: 0.45, make: (a, d) => SOUNDS.torp.make(a, d) },
  torp_alien: { vol: 0.2, gap: 0.12, dur: 0.45, make: (a, d) => SOUNDS.torp.make(a, d) },
  torp: { vol: 0.2, gap: 0.12, dur: 0.45, make: (a, d) => { a._n(d, 'bandpass', 300, 1800, 0, 0.38, 0.8, 3, 0.05); a._t(d, 'sine', 320, 140, 0, 0.3, 0.3); } },
  blast: { vol: 0.42, gap: 0.3, dur: 0.9, make: (a, d) => { a._t(d, 'sine', 160, 35, 0, 0.75, 0.9); a._n(d, 'lowpass', 900, 80, 0, 0.6, 0.7); a._t(d, 'sawtooth', 70, 40, 0, 0.4, 0.25); } },
  // hits
  shield: { vol: 0.07, gap: 0.07, dur: 0.2, make: (a, d) => { a._t(d, 'sine', 900, 1500, 0, 0.14, 0.6); a._t(d, 'sine', 1350, 2200, 0.02, 0.12, 0.3); } },
  shieldsdown: { vol: 0.2, gap: 0.3, dur: 0.45, make: (a, d) => { a._t(d, 'square', 700, 180, 0, 0.38, 0.4); a._t(d, 'sine', 1400, 300, 0, 0.3, 0.3); } },
  hull: { vol: 0.13, gap: 0.06, dur: 0.15, make: (a, d) => { a._n(d, 'lowpass', 1800, 400, 0, 0.08, 0.7); a._t(d, 'square', 330, 300, 0, 0.06, 0.25); a._t(d, 'square', 467, 430, 0, 0.05, 0.18); } },
  // explosions
  pop: { vol: 0.14, gap: 0.06, dur: 0.25, make: boom(0.22, 220) },
  boom_s: { vol: 0.32, gap: 0.08, dur: 0.6, make: boom(0.55, 120) },
  boom_m: { vol: 0.45, gap: 0.12, dur: 1.0, make: boom(0.9, 80) },
  boom_l: { vol: 0.6, gap: 0.2, dur: 1.6, make: (a, d) => { boom(1.4, 60)(a, d); a._n(d, 'lowpass', 600, 60, 0.25, 1.1, 0.5); } },
  stationboom: { vol: 0.8, gap: 1, dur: 3, make: (a, d) => { boom(2.2, 45)(a, d); boom(1.4, 70)(a, d); a._n(d, 'lowpass', 1200, 50, 0.5, 2.2, 0.6); } },
  boost: { vol: 0.2, gap: 0.3, dur: 1.1, make: (a, d) => { a._n(d, 'lowpass', 220, 900, 0, 0.9, 0.7, 0.7, 0.12); a._t(d, 'sine', 55, 120, 0, 0.8, 0.5, 0.1); } },   // Captain's Chair: the engines open up
  towline: { vol: 0.25, gap: 0.5, dur: 0.9, make: (a, d) => { a._t(d, 'triangle', 180, 90, 0, 0.18, 0.7); a._t(d, 'triangle', 240, 120, 0.2, 0.22, 0.7); a._n(d, 'bandpass', 900, 400, 0.2, 0.3, 0.3, 1.2); } },   // two clamps going home
  shock: { vol: 0.25, gap: 0.25, dur: 1.2, make: (a, d) => { a._t(d, 'sine', 70, 28, 0, 1.0, 0.8, 0.05); a._n(d, 'lowpass', 300, 60, 0, 1.0, 0.5, 0.7, 0.08); } },
  mine: { vol: 0.4, gap: 0.15, dur: 0.6, make: (a, d) => { a._t(d, 'square', 1800, 1800, 0, 0.03, 0.4); boom(0.5, 140)(a, d); } },
  // specials
  stasis: { vol: 0.25, gap: 0.2, dur: 0.8, make: (a, d) => { a._t(d, 'sine', 1600, 300, 0, 0.7, 0.6); a._t(d, 'triangle', 800, 150, 0.05, 0.65, 0.3); } },
  // the Solancy (v1.05)
  calling: { vol: 0.3, gap: 1, dur: 3, make: (a, d) => { a._t(d, 'sine', 440, 660, 0, 1.4, 0.5, 0.3); a._t(d, 'sine', 554, 880, 0.5, 1.6, 0.4, 0.4); a._t(d, 'triangle', 659, 1320, 1.1, 1.8, 0.35, 0.5); } },
  turned: { vol: 0.34, gap: 0.5, dur: 1.4, make: (a, d) => { a._t(d, 'sine', 1320, 220, 0, 0.9, 0.6, 0.02); a._t(d, 'sawtooth', 110, 104, 0.1, 1.2, 0.25, 0.2); } },
  triptych: { vol: 0.3, gap: 0.5, dur: 0.9, make: (a, d) => { a._s(d, 'triangle', [1568, 1175, 784], 0.07, 0.4, 0.5); a._n(d, 'highpass', 6000, 2500, 0, 0.25, 0.4); } },
  remade: { vol: 0.34, gap: 0.5, dur: 1.8, make: (a, d) => { a._t(d, 'sine', 110, 220, 0, 1.6, 0.6, 0.4); a._t(d, 'triangle', 330, 659, 0.3, 1.4, 0.4, 0.3); } },
  repair: { vol: 0.2, gap: 0.3, dur: 0.7, make: (a, d) => { a._s(d, 'triangle', [330, 440, 554, 660], 0.09, 0.14, 0.5); a._n(d, 'highpass', 3000, 6000, 0, 0.4, 0.15); } },
  board: { vol: 0.3, gap: 0.3, dur: 0.9, make: (a, d) => { a._s(d, 'square', [392, 523, 659, 784], 0.1, 0.2, 0.25); } },
  transfer_soft: { vol: 0.09, gap: 0.4, dur: 1.0, make: (a, d) => SOUNDS.transfer.make(a, d) },
  mission_complete: { vol: 0.45, gap: 2, dur: 2.6, make: (a, d) => SOUNDS.victory.make(a, d) },
  transfer: { vol: 0.24, gap: 0.2, dur: 1.0, make: (a, d) => { a._s(d, 'sine', [660, 880, 990, 1320, 1760, 1320, 1760], 0.07, 0.16, 0.4); a._n(d, 'highpass', 5000, 8000, 0, 0.6, 0.1); } },
  capture: { vol: 0.3, gap: 0.3, dur: 0.9, make: (a, d) => { a._s(d, 'square', [392, 523, 659, 784], 0.1, 0.2, 0.25); } },
  buoys: { vol: 0.2, gap: 0.3, dur: 0.4, make: (a, d) => { a._s(d, 'square', [1200, 1600, 1200], 0.08, 0.06, 0.35); } },
  snare: { vol: 0.45, gap: 1, dur: 1.8, make: (a, d) => { a._t(d, 'sine', 2400, 200, 0, 1.5, 0.6, 0.02); a._t(d, 'triangle', 1200, 100, 0.1, 1.4, 0.4); a._n(d, 'bandpass', 4000, 300, 0, 1.2, 0.2, 4); } },
  // Black Fang and Solancy powers (v1.06): three rough horn calls, then the raiders dropping in; a phrase sung backwards, then whole
  bands: { vol: 0.42, gap: 1, dur: 2, make: (a, d) => { for (const [f, t] of [[147, 0], [147, 0.3], [196, 0.6]]) { a._t(d, 'sawtooth', f, f * 1.03, t, f > 150 ? 1.1 : 0.24, 0.5, 0.03); a._t(d, 'square', f * 1.5, f * 1.52, t, f > 150 ? 1.0 : 0.22, 0.16, 0.03); } a._n(d, 'bandpass', 700, 1800, 0.6, 1.0, 0.25, 1.5, 0.1); } },
  bandsin: { vol: 0.42, gap: 0.5, dur: 1.2, make: (a, d) => { for (let i = 0; i < 4; i++) { a._t(d, 'sawtooth', 900 - i * 90, 70, i * 0.1, 0.4, 0.35, 0.01); a._n(d, 'lowpass', 1600, 90, i * 0.1 + 0.05, 0.4, 0.4); } } },
  reprise: { vol: 0.32, gap: 0.6, dur: 2.6, make: (a, d) => { a._s(d, 'sine', [880, 659, 554, 440], 0.16, 0.5, 0.35); a._t(d, 'sine', 220, 440, 0.6, 1.8, 0.45, 0.6); a._t(d, 'triangle', 554, 659, 0.8, 1.6, 0.3, 0.5); a._t(d, 'sine', 880, 1318, 1.0, 1.4, 0.2, 0.4); } },
  warcry: { vol: 0.5, gap: 1, dur: 1.4, make: (a, d) => { a._t(d, 'sawtooth', 90, 180, 0, 1.0, 0.6, 0.08); a._t(d, 'sawtooth', 135, 270, 0.05, 0.95, 0.4, 0.08); a._n(d, 'bandpass', 400, 1200, 0, 1.0, 0.4, 1.5, 0.1); } },
  barrage: { vol: 0.35, gap: 1, dur: 2.4, make: (a, d) => { a._t(d, 'sine', 2200, 500, 0, 2.1, 0.4, 0.2); a._n(d, 'bandpass', 3000, 800, 0, 2.1, 0.15, 6, 0.2); } },
  barrageboom: { vol: 0.75, gap: 0.5, dur: 2, make: (a, d) => { for (let i = 0; i < 5; i++) boom(0.7, 70 + i * 15)(a, d); a._n(d, 'lowpass', 1500, 60, 0.15, 1.6, 0.6); } },
  // bridge alerts and notices (not positional)
  yellow: { vol: 0.4, gap: 2, dur: 1.4, make: (a, d) => { a._s(d, 'triangle', [659, 880, 659, 880], 0.28, 0.26, 0.6); } },
  red: { vol: 0.42, gap: 6, dur: 2.4, make: (a, d) => { for (let i = 0; i < 3; i++) { a._t(d, 'sawtooth', 440, 880, i * 0.75, 0.6, 0.45, 0.02); a._t(d, 'square', 220, 440, i * 0.75, 0.6, 0.15, 0.02); } } },
  green: { vol: 0.28, gap: 2, dur: 0.8, make: (a, d) => { a._s(d, 'sine', [523, 659, 784], 0.12, 0.3, 0.5); } },
  // comms ping, "squelch chirp": a radio squelch burst, then a rising chirp and a softer tail note (Dave's pick, v0.25)
  ready: { vol: 0.2, gap: 0.4, dur: 0.35, make: (a, d) => { a._n(d, 'bandpass', 2600, 2600, 0, 0.07, 0.41, 0.87, 0.002); a._t(d, 'sine', 1100, 1800, 0.05, 0.12, 0.61, 0.003); a._t(d, 'sine', 1800, 1800, 0.17, 0.08, 0.34, 0.003); } },
  research: { vol: 0.28, gap: 0.5, dur: 0.8, make: (a, d) => { a._s(d, 'triangle', [784, 988, 1175, 1568], 0.08, 0.3, 0.5); } },
  underattack: { vol: 0.32, gap: 3, dur: 0.8, make: (a, d) => { a._s(d, 'square', [1046, 1046, 1046], 0.16, 0.1, 0.45); } },
  click: { vol: 0.12, gap: 0.04, dur: 0.06, make: (a, d) => { a._t(d, 'square', 1400, 1100, 0, 0.035, 0.5); } },
  start: { vol: 0.3, gap: 0.5, dur: 0.8, make: (a, d) => { a._s(d, 'square', [523, 784, 1046], 0.07, 0.2, 0.35); a._t(d, 'sine', 1046, 2093, 0.21, 0.4, 0.3); } },
  victory: { vol: 0.45, gap: 2, dur: 2.6, make: (a, d) => { a._s(d, 'square', [523, 659, 784, 1046], 0.16, 0.22, 0.32); a._s(d, 'triangle', [262, 330, 392, 523], 0.16, 0.22, 0.4); a._t(d, 'square', 1046, 1046, 0.7, 1.4, 0.3); a._t(d, 'triangle', 523, 523, 0.7, 1.4, 0.4); } },
  defeat: { vol: 0.45, gap: 2, dur: 2.8, make: (a, d) => { a._s(d, 'triangle', [523, 466, 415, 349], 0.35, 0.4, 0.5); a._t(d, 'sine', 175, 87, 1.4, 1.3, 0.5); } },
};

export const audio = new AudioSys();
