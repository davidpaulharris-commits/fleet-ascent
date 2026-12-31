import Phaser from 'phaser';
import { isNav, type Session, type Mark } from '../game/Session';
import type { Unit, Order } from '../game/World';
import { WORLD, SPECIALS, FOG, NEUTRAL, NEUTRAL_COLOUR, SPECIES, STATION, MAPS, ION_PALETTES, RES, LUMEN_MAPS, type Side, type SpeciesId } from '../game/data';
import { ASSETS, META } from '../assets';
import { audio } from '../audio/audio';
import { solState, turned, SOL } from '../game/solancy';
import { SHRINE, TIPS, clearOldRocks, drawRocks, drawRocksGrid, paintShrine, paintShrineGrid } from './shrine';

const hex = (s: string) => parseInt(s.slice(1), 16);

/** The sensor grid (charted space with no live sensors) in the player's own colours (Dave, v0.30): the main colour for the
 *  grid, a second one for every 4th grid line, bright outlines and the dotted sensor edge. */
const GRID_COLS: Partial<Record<SpeciesId, { main: number[]; second: number[] }>> = {
  uesc: { main: [64, 128, 255], second: [255, 204, 102] },
  kharr: { main: [226, 58, 34], second: [226, 160, 82] },
  mars: { main: [255, 134, 38], second: [255, 244, 228] },
  solace: { main: [150, 84, 232], second: [214, 218, 232] },
};

const ZOOMS = [1, 1.5, 2, 3, 4];
const COL = {
  concord: 0x9db6ff, kharr: 0x7dff7a, neutral: 0xf5c77e,
  beamC: 0xff9a3c, beamCcore: 0xffe2a8, beamK: 0x6dff6d, beamKcore: 0xd8ffcc, stasis: 0x9db6ff,
  shield: 0x9db6ff, hull: 0xffb347, hullLow: 0xe8636a, crew: 0xc99cf2, select: 0xffcc66, bg: 0x000000,
};

interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'smoke' | 'ember' | 'debris' | 'arc'; size: number; c?: number; pts?: number[] }

interface PtrState { id: number; x: number; y: number; sx: number; sy: number; t: number; button: number; moved: boolean; touch: boolean }

const WARP_IN = 0.55, WARP_T = 1.6;   // warp-in: streak arrives, then flash and ring (real seconds)
export class BattleScene extends Phaser.Scene {
  s!: Session;
  sprites = new Map<number, Phaser.GameObjects.Sprite | Phaser.GameObjects.Image>();
  g!: Phaser.GameObjects.Graphics;      // under units (rings, markers)
  fxg!: Phaser.GameObjects.Graphics;    // over units (beams, bars)
  domes: Phaser.GameObjects.Image[] = [];
  planetSprites: Phaser.GameObjects.Sprite[] = [];
  moons: { spr: Phaser.GameObjects.Image; p: number; a: number; b: number; speed: number; ph: number }[] = [];
  twinkleG!: Phaser.GameObjects.Graphics;
  seenBooms = new WeakSet<object>();
  seenSparks = new WeakSet<object>();
  seenShocks = new WeakSet<object>();
  smokeG!: Phaser.GameObjects.Graphics;  // smoke trails under ships
  emberG!: Phaser.GameObjects.Graphics;  // embers, debris, arcs over ships
  parts: Part[] = [];
  lastWT = 0;
  floaterTexts: { obj: object; text: Phaser.GameObjects.Text }[] = [];
  zoomIdx = 2;
  ptrs = new Map<number, PtrState>();
  box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  longPress: number | null = null;
  pinch: { d: number; zoom: number } | null = null;
  lastTap = { t: 0, id: -1 };
  hover = { x: 0, y: 0 };
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  // fog of war compositing
  fogCanvas!: HTMLCanvasElement;
  fogCtx!: CanvasRenderingContext2D;
  shroud!: HTMLCanvasElement;
  shroudVersion = -1;
  fogTimer = 0;
  fogTex!: Phaser.Textures.CanvasTexture;
  labels: { obj: Phaser.GameObjects.Text; x: number; y: number }[] = [];
  status: Phaser.GameObjects.Text[] = [];
  ownerTags: Phaser.GameObjects.Text[] = [];
  postStatus = new Map<number, Phaser.GameObjects.Text>();
  postLabels = new Map<number, Phaser.GameObjects.Text>();
  mapId = '';
  /** player colour, weapon colours and shield colour for a side */
  get me() { return this.s.me; }
  pc(side: Side) { return side === NEUTRAL ? hex(NEUTRAL_COLOUR) : hex(this.s.world.players[side]?.colour ?? NEUTRAL_COLOUR); }
  wcol(side: Side) {
    if (side === NEUTRAL) return { outer: 0xf5c77e, core: 0xfff0d0, torp: 0xffd27a };
    const w = this.s.world.players[side].sp.weapon;
    return { outer: hex(w.outer), core: hex(w.core), torp: hex(w.torp) };
  }
  scol(side: Side) { return side === NEUTRAL ? 0xffd27a : hex(this.s.world.players[side].sp.shield); }

  constructor() { super('battle'); }
  /** Warp-in effects: mark id -> real time (s) the effect started. */
  private warpStart = new Map<string, number>();
  private warpAge(id: string) {
    const now = this.time.now / 1000;
    let t0 = this.warpStart.get(id);
    if (t0 === undefined) { t0 = now; this.warpStart.set(id, t0); }
    return now - t0;
  }
  init(data: { session: Session }) { this.s = data.session; this.parts = []; this.lastWT = 0; this.sprites.clear(); this.domes = []; this.planetSprites = []; this.moons = []; this.floaterTexts = []; this.labels = []; this.status = []; this.ownerTags = []; this.postStatus = new Map(); this.postLabels = new Map(); this.shroudVersion = -1; this.fogTimer = 0; this.mapId = data.session.world.map.id; this.markTexts = new Map(); this.glideFrom = null; }

  /** A planet's frames: its own, or (skirmish maps built from campaign art) another map's. */
  private planetKey(i: number) { return MAPS.find(m => m.id === this.mapId)?.planets[i]?.art ?? `planet_${this.mapId}_${i}`; }
  /** Ion storms (v0.14): two pixel cloud layers per storm, in the storm's own colours, that swirl and drift in live space. */
  private ionLayers: { c: { x: number; y: number; r: number }; layers: HTMLCanvasElement[]; ph: number }[] = [];
  private buildIon() {
    this.ionLayers = [];
    const def = MAPS.find(m => m.id === this.mapId);
    (def?.ion ?? []).forEach((c, k) => {
      const pal = ION_PALETTES[c.style ?? 'blue'];
      const layers = [0, 1].map(L => {
        const P = 2, S = Math.ceil(c.r * 2.5 / P), cv = document.createElement('canvas'); cv.width = S; cv.height = S;
        const g = cv.getContext('2d')!, img = g.createImageData(S, S);
        const seed = (c.x * 13 + c.y * 7 + L * 101 + k * 31) | 0;
        const hash = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
        const vn = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
          const a = hash(xi, yi), b = hash(xi + 1, yi), c2 = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * sx + (c2 - a) * sy + (a - b - c2 + d) * sx * sy; };
        const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2), r = Math.hypot(dx, dy);
          if (r > 1) continue;
          const ang = Math.atan2(dy, dx) + r * (L ? -2.4 : 2.8);   // spiral arms: the swirl
          const u = Math.cos(ang) * r * 4 + 9, v = Math.sin(ang) * r * 4 + 9;
          const n = vn(u, v) * 0.6 + vn(u * 2.1, v * 2.1) * 0.3 + vn(u * 4.3, v * 4.3) * 0.1;
          let val = n * (1 - r * r) * (L ? 1.15 : 1.35) - 0.12 + (B[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.12;
          if (val < 0.12) continue;
          const ci = Math.min(pal.length - 1, 1 + Math.floor(val * (pal.length - 1) * 1.3)), hx = pal[ci];
          const i = (y * S + x) * 4;
          img.data[i] = parseInt(hx.slice(1, 3), 16); img.data[i + 1] = parseInt(hx.slice(3, 5), 16); img.data[i + 2] = parseInt(hx.slice(5, 7), 16); img.data[i + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        return cv;
      });
      this.ionLayers.push({ c, layers, ph: k * 1.9 });
    });
  }
  private drawIon(ctx: CanvasRenderingContext2D, now: number) {
    for (const { c, layers, ph } of this.ionLayers) {
      layers.forEach((cv, L) => {
        const S = cv.width * 2;
        ctx.save();
        ctx.translate(Math.round(c.x + Math.sin(now * 0.09 + ph + L) * c.r * 0.12), Math.round(c.y + Math.cos(now * 0.07 + ph * 1.3 + L) * c.r * 0.09));
        ctx.rotate((L ? -1 : 1) * now * (0.05 + L * 0.03) + ph);
        ctx.globalAlpha = (L ? 0.45 : 0.6) + 0.12 * Math.sin(now * 0.4 + ph + L * 2);
        ctx.drawImage(cv, -S / 2, -S / 2, S, S);
        ctx.restore();
      });
    }
  }

  preload() {
    const id = this.mapId;
    for (const k of [`world_${id}`, `world_sensor_${id}`, `neb_${id}`]) if (!this.textures.exists(k)) this.load.image(k, ASSETS[k]);
    META.maps[id].planets.forEach((m, i) => { const k = this.planetKey(i); if (!this.textures.exists(k)) this.load.spritesheet(k, ASSETS[k], { frameWidth: m.frame, frameHeight: m.frame }); });
    for (const [k, m] of Object.entries(META.ships)) this.load.spritesheet(k, ASSETS[k], { frameWidth: m.frame, frameHeight: m.frame });
    for (const k of Object.keys(META.static)) this.load.image(k, ASSETS[k]);
    for (const [k, m] of Object.entries(META.rot)) this.load.spritesheet(k + '_rot', ASSETS[k + '_rot'], { frameWidth: m.frame, frameHeight: m.frame });
    this.load.image('moonlet_a', ASSETS.moonlet_a);
    this.load.image('moonlet_b', ASSETS.moonlet_b);
    this.load.spritesheet('boom', ASSETS.boom, { frameWidth: 26, frameHeight: 26 });
    this.load.spritesheet('spark', ASSETS.spark, { frameWidth: 8, frameHeight: 8 });
    this.load.image('dome_c', ASSETS.dome_c);
    this.load.image('dome_k', ASSETS.dome_k);
  }

  create() {
    this.warpStart.clear();
    // The map is composited on a canvas: sensor-grid look everywhere charted, the real view inside live sensor
    // range, and black where nothing has been charted yet.
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = WORLD.w; this.fogCanvas.height = WORLD.h;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogCtx.imageSmoothingEnabled = false;
    this.buildIon();
    this.realImg = this.heliteWorld() ?? this.shrineWorld();
    this.gridImg = this.sensorGrid();
    this.shroud = document.createElement('canvas');
    this.shroud.width = this.s.world.exW; this.shroud.height = this.s.world.exH;
    if (this.textures.exists('fogworld')) this.textures.remove('fogworld');
    this.fogTex = this.textures.addCanvas('fogworld', this.fogCanvas)!;
    this.add.image(0, 0, 'fogworld').setOrigin(0, 0).setDepth(0);
    this.s.fogCanvas = this.fogCanvas;
    this.refreshFog();
    this.makeShade('s_choir');
    this.g = this.add.graphics().setDepth(5);
    this.fxg = this.add.graphics().setDepth(20);
    this.smokeG = this.add.graphics().setDepth(9);
    this.emberG = this.add.graphics().setDepth(13);
    if (!this.anims.exists('boom')) {
      this.anims.create({ key: 'boom', frames: this.anims.generateFrameNumbers('boom', { start: 0, end: 6 }), frameRate: 12 });
      this.anims.create({ key: 'spark', frames: this.anims.generateFrameNumbers('spark', { start: 0, end: 4 }), frameRate: 16 });
    }
    const label = (x: number, y: number, txt: string, color = '#9db6ff') => {
      const obj = this.add.text(Math.round(x), Math.round(y), txt, { fontFamily: '"Jersey 10"', fontSize: '10px', color, resolution: 4 }).setOrigin(0.5, 0).setDepth(4).setAlpha(0.85);
      this.labels.push({ obj, x, y });
      return obj;
    };
    const statusText = (x: number, y: number) => this.add.text(Math.round(x), Math.round(y), '', { fontFamily: '"Jersey 10"', fontSize: '10px', color: '#ffcc66', resolution: 4, backgroundColor: '#000000' }).setOrigin(0.5, 0).setDepth(31).setPadding(2, 1, 2, 0).setVisible(false);
    // living map: planets turn, little moons orbit, stars twinkle
    this.twinkleG = this.add.graphics().setDepth(1);
    this.s.world.planets.forEach((p, i) => {
      this.planetSprites.push(this.add.sprite(Math.round(p.x), Math.round(p.y), this.planetKey(i), 0).setDepth(3).setVisible(false));
      const a = p.r + 16 + i * 4;
      this.moons.push({ spr: this.add.image(0, 0, i % 2 ? 'moonlet_b' : 'moonlet_a').setVisible(false), p: i, a, b: a * 0.42, speed: (Math.PI * 2) / (38 + i * 11) * (i % 2 ? -1 : 1), ph: i * 2.1 });
    });
    for (const p of this.s.world.planets) {
      const d = this.add.image(Math.round(p.x), Math.round(p.y - p.r - 4), 'dome_c').setDepth(6).setVisible(false);
      this.domes.push(d);
      label(p.x, p.y + p.r + 6, p.name.toUpperCase());
      // owner tag under the name: NEUTRAL, or "<SPECIES> OCCUPIED" in that player's colour
      this.ownerTags.push(this.add.text(Math.round(p.x), Math.round(p.y + p.r + 15), '', { fontFamily: '"Jersey 10"', fontSize: '8px', color: NEUTRAL_COLOUR, resolution: 4 }).setOrigin(0.5, 0).setDepth(4).setAlpha(0.9));
      this.status.push(statusText(p.x, p.y + p.r + 30));
    }
    for (const u of this.s.world.units) if (u.def.key === 'n_post') {
      this.postStatus.set(u.id, statusText(u.x, u.y + 52));
      this.postLabels.set(u.id, label(u.x, u.y + 32, u.name.toUpperCase(), NEUTRAL_COLOUR));
    }
    for (const c of this.s.world.ion) label(c.x, c.y + c.r * 0.55, 'ION STORM · NO SHIELDS', '#6f8cd8');
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD.w, WORLD.h);
    cam.setBackgroundColor('#000000');
    this.zoomIdx = this.scale.width < 700 ? 0 : this.s.setup.mission ? 3 : 2;   // campaign missions open one step closer on the fleet
    cam.setZoom(ZOOMS[this.zoomIdx]);
    this.home();
    cam.roundPixels = true;
    this.input.mouse?.disableContextMenu();
    this.input.addPointer(2);
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => { if (!this.s.locked) this.zoomStep(dy > 0 ? -1 : 1, p.x, p.y); });
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.scale.on('resize', () => this.clampCam());
  }

  // ------------------------------------------------------------------ input
  private worldAt(x: number, y: number) { const p = this.cameras.main.getWorldPoint(x, y); return { x: p.x, y: p.y }; }

  glideFrom: { g: object; x: number; y: number; z: number; t: number } | null = null;
  markTexts = new Map<string, Phaser.GameObjects.Text>();

  zoomStep(dir: number, sx?: number, sy?: number) {
    const cam = this.cameras.main;
    if (dir > 0) this.s.zoomPresses.in++; else if (dir < 0) this.s.zoomPresses.out++;
    const ni = Math.max(0, Math.min(ZOOMS.length - 1, this.zoomIdx + dir));
    if (ni === this.zoomIdx) return;
    const ax = sx ?? this.scale.width / 2, ay = sy ?? this.scale.height / 2;
    const before = this.worldAt(ax, ay);
    this.zoomIdx = ni; cam.setZoom(ZOOMS[ni]);
    cam.preRender();
    const after = this.worldAt(ax, ay);
    cam.scrollX += before.x - after.x; cam.scrollY += before.y - after.y;
    this.clampCam();
  }
  private clampCam() { /* Phaser clamps scroll to the camera bounds itself */ }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.s.locked || this.s.helm !== null) return;
    const touch = p.wasTouch;
    this.ptrs.set(p.id, { id: p.id, x: p.x, y: p.y, sx: p.x, sy: p.y, t: this.time.now, button: p.button, moved: false, touch });
    if (this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoomIdx };
      this.box = null; this.clearLongPress();
      return;
    }
    if (touch) {
      this.clearLongPress();
      this.longPress = window.setTimeout(() => {
        const st = this.ptrs.get(p.id);
        if (st && !st.moved && this.ptrs.size === 1) {
          const w = this.worldAt(st.x, st.y);
          this.box = { x0: w.x, y0: w.y, x1: w.x, y1: w.y };
          navigator.vibrate?.(15);
        }
      }, 380);
    }
  }
  private clearLongPress() { if (this.longPress !== null) { clearTimeout(this.longPress); this.longPress = null; } }

  private onMove(p: Phaser.Input.Pointer) {
    if (this.s.locked) { this.ptrs.clear(); return; }
    this.hover = this.worldAt(p.x, p.y);
    const st = this.ptrs.get(p.id);
    if (!st) return;
    const dx = p.x - st.x, dy = p.y - st.y;
    st.x = p.x; st.y = p.y;
    if (Math.hypot(p.x - st.sx, p.y - st.sy) > 7) st.moved = true;
    const cam = this.cameras.main;
    if (this.pinch && this.ptrs.size >= 2) {
      const [a, b] = [...this.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ratio = d / this.pinch.d;
      const want = this.pinch.zoom + (ratio > 1.35 ? 1 : 0) + (ratio > 2 ? 1 : 0) - (ratio < 0.72 ? 1 : 0) - (ratio < 0.5 ? 1 : 0);
      if (want !== this.zoomIdx) this.zoomStep(want - this.zoomIdx, (a.x + b.x) / 2, (a.y + b.y) / 2);
      cam.scrollX -= dx / cam.zoom / 2; cam.scrollY -= dy / cam.zoom / 2;
      return;
    }
    if (this.box) { const w = this.worldAt(p.x, p.y); this.box.x1 = w.x; this.box.y1 = w.y; return; }
    if (!st.moved) return;
    this.clearLongPress();
    if (st.touch || st.button === 2 || st.button === 1) { cam.scrollX -= dx / cam.zoom; cam.scrollY -= dy / cam.zoom; return; }
    if (st.button === 0) { const a = this.worldAt(st.sx, st.sy), w = this.worldAt(p.x, p.y); this.box = { x0: a.x, y0: a.y, x1: w.x, y1: w.y }; }
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (this.s.locked) { this.ptrs.clear(); return; }
    const st = this.ptrs.get(p.id);
    this.ptrs.delete(p.id);
    this.clearLongPress();
    if (this.pinch) { if (this.ptrs.size < 2) this.pinch = null; return; }
    if (!st) return;
    if (this.box) {
      const b = this.box; this.box = null;
      const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1);
      const inBox = this.s.world.units.filter(u => u.side === this.me && (u.def.role === 'warship' || u.def.role === 'support') && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
      const add = !!(p.event as MouseEvent)?.shiftKey;
      if (inBox.length) {
        const war = inBox.filter(u => u.def.role === 'warship');
        this.s.select((war.length ? war : inBox).map(u => u.id), add);
      } else if (!add && Math.abs(x1 - x0) + Math.abs(y1 - y0) > 4) this.s.clearSelection();
      return;
    }
    if (st.moved) return;
    const w = this.worldAt(p.x, p.y);
    this.tap(w.x, w.y, st.touch ? 'touch' : st.button === 2 ? 'right' : 'left', !!(p.event as MouseEvent)?.shiftKey);
  }

  private pick(x: number, y: number, pred: (u: Unit) => boolean) {
    let best: Unit | undefined, bd = Infinity;
    for (const u of this.s.world.units) {
      if (!pred(u) || !this.s.world.visibleTo(this.me, u)) continue;
      const d = Math.hypot(u.x - x, u.y - y) - u.def.radius - (u.def.role === 'fighter' ? 2 : 5);
      if (d < 0 && d < bd) { bd = d; best = u; }
    }
    return best;
  }

  tap(x: number, y: number, kind: 'touch' | 'left' | 'right', shift: boolean) {
    const s = this.s, w = s.world;
    const own = this.pick(x, y, u => u.side === this.me && u.def.role !== 'fighter' && u.def.role !== 'mine');
    const enemy = this.pick(x, y, u => w.hostile(this.me, u.side));
    const other = this.pick(x, y, u => u.side !== this.me && !w.hostile(this.me, u.side));    // allies and neutral stations
    const planetIdx = w.planets.findIndex(p => Math.hypot(p.x - x, p.y - y) < p.r + 6);
    const sel = s.ownSelected().filter(u => u.def.role !== 'station');
    const station = s.stationSelected();
    // special targeting modes first
    const issue = (ids: number[], order: Order) => { if (ids.length) s.send({ c: 'issue', ids, order }); };
    if (s.mode === 'super') { s.send({ c: 'super', x, y }); s.setMode('none'); return; }
    if (s.mode === 'stasis') {
      if (enemy) s.send({ c: 'stasis', ids: sel.map(u => u.id), target: enemy.id });
      s.setMode('none'); return;
    }
    if (s.mode === 'transfer') {
      const tgt = this.pick(x, y, u => u.ship && (u.side === this.me || u.disabled || w.beamTo.has(u.id)));
      if (tgt && sel.length) issue(sel.filter(u => u.id !== tgt.id).map(u => u.id), { t: 'transfer', id: tgt.id });
      else w.log('Crew transfer: click one of our ships, or a derelict.', 'note');
      s.setMode('none'); return;
    }
    if (s.mode === 'rally') {
      if (station) this.setRally(x, y, enemy);
      s.setMode('none'); return;
    }
    if (s.mode.startsWith('patrol-')) { if (sel.length) s.send({ c: 'patrol', ids: sel.map(u => u.id), shape: s.mode.slice(7) as 'circle' | 'square' | 'eight', x, y }); s.setMode('none'); return; }
    if (s.mode === 'amove') { issue(sel.map(u => u.id), { t: 'amove', x, y }); s.setMode('none'); return; }

    const order = () => {
      if (!sel.length) {
        // a selected starbase: a right-click / tap on the map sets its rally point (Age of Empires style)
        if (station && station.def.key.endsWith('starbase')) { this.setRally(x, y, enemy); return true; }
        return false;
      }
      const ids = sel.map(u => u.id);
      const post = [enemy, other].find(u => u && u.def.key === 'n_post');
      if (post && sel.some(u => u.def.role === 'warship')) { issue(ids, { t: 'seize', id: post.id }); return true; }
      if (enemy && enemy.disabled && enemy.ship) { issue(ids, { t: 'transfer', id: enemy.id }); return true; }
      if (enemy) { issue(ids, { t: 'attack', id: enemy.id }); return true; }
      if (planetIdx >= 0 && sel.some(u => u.def.colonist) && w.planets[planetIdx].owner === NEUTRAL) { issue(ids, { t: 'colonize', planet: planetIdx }); return true; }
      const node = w.nodes.find(n => Math.hypot(n.x - x, n.y - y) < 22);
      const freighters = sel.filter(u => u.def.cargo);
      if (node && freighters.length) { s.send({ c: 'haul', ids: freighters.map(f => f.id), kind: node.kind }); if (freighters.length === sel.length) return true; }
      const rest = sel.filter(u => !(node && u.def.cargo));
      issue(rest.map(u => u.id), { t: 'move', x, y });
      return true;
    };

    if (kind === 'right') { order(); return; }
    if (own) {
      const now = this.time.now;
      if (own.disabled && sel.length && !sel.includes(own)) { issue(sel.map(u => u.id), { t: 'transfer', id: own.id }); return; }
      if (this.lastTap.id === own.id && now - this.lastTap.t < 350) {
        // double tap/click: select all of this type in view
        const v = s.view;
        s.select(w.units.filter(u => u.side === this.me && u.def.key === own.def.key && u.x > v.x && u.x < v.x + v.w && u.y > v.y && u.y < v.y + v.h).map(u => u.id));
      } else if (shift) s.toggleSelect(own.id);
      else if (kind === 'touch' && sel.length && own.def.role === 'station') order();
      else s.select([own.id]);
      this.lastTap = { t: now, id: own.id };
      return;
    }
    if (kind === 'touch') {
      if (sel.length) { order(); return; }
      if (enemy || other) { s.select([(enemy || other)!.id]); return; }
      if (station && station.def.key.endsWith('starbase')) { s.clearSelection(); return; }
      s.clearSelection(); return;
    }
    // left click
    if ((enemy || (other && other.def.key === 'n_post')) && sel.length) { order(); return; }
    if (enemy || other) { s.select([(enemy || other)!.id]); return; }
    s.clearSelection();
  }

  private setRally(x: number, y: number, enemy?: Unit) {
    const w = this.s.world;
    this.s.send({ c: 'rally', x: enemy ? enemy.x : x, y: enemy ? enemy.y : y, attack: !!enemy });
    w.fx.markers.push({ x, y, t: w.time, kind: enemy ? 'attack' : 'move', side: this.me });
    w.log(enemy ? 'Rally point set on the enemy: new warships will attack-move there.' : 'Rally point set. New warships will gather there.', 'note');
    this.s.emit();
  }

  private onKey(e: KeyboardEvent) {
    const s = this.s;
    if (s.locked) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (s.helm !== null) { if (e.code === 'KeyP') s.togglePause(); return; }   // 5.05: the keys fly the ship
    const dm = /^Digit([1-9])$/.exec(e.code);
    if (dm) {
      e.preventDefault();
      const n = +dm[1];
      if (e.shiftKey || e.ctrlKey || e.metaKey) s.assignGroup(n); else s.recallGroup(n);
      return;
    }
    switch (e.code) {
      case 'Space': e.preventDefault(); s.togglePause(); break;
      case 'Comma': s.setSpeed(s.speed === 4 ? 2 : 1); break;
      case 'Period': s.setSpeed(s.speed === 1 ? 2 : 4); break;
      case 'KeyM': s.layMines(); break;
      case 'KeyK': s.deployTurrets(); break;
      case 'KeyG': s.recover(); break;
      case 'KeyA': if (s.ownSelected().length) s.setMode('amove'); break;
      case 'KeyS': s.stop(); break;
      case 'KeyF': s.toggleHoldFire(); break;
      case 'KeyV': s.cycleFormation(); break;
      case 'KeyQ': s.selectArmy(); break;
      case 'KeyT': if (s.world.superReady(this.me) && !s.locked) { if (s.world.superNeedsTarget(this.me)) s.setMode('super'); else s.send({ c: 'super', x: 0, y: 0 }); } break;
      case 'KeyC': if (s.canTransfer()) s.setMode('transfer'); break;
      case 'KeyL': s.setMode('stasis'); break;
      case 'KeyH': this.home(); break;
      case 'KeyB': s.dropBuoys(); break;
      case 'KeyR': if (s.ownSelected().length) s.rearm(); break;
      case 'Escape': s.mode !== 'none' ? s.setMode('none') : s.clearSelection(); break;
      case 'Equal': case 'NumpadAdd': this.zoomStep(1); break;
      case 'Minus': case 'NumpadSubtract': this.zoomStep(-1); break;
    }
  }
  home() {
    const w = this.s.world, st = w.map.starts[this.me], b = w.starbase(this.me) ?? st;
    const a = Math.atan2(WORLD.h / 2 - b.y, WORLD.w / 2 - b.x);
    this.cameras.main.centerOn(b.x + Math.cos(a) * 100, b.y + Math.sin(a) * 100);
  }

  // ------------------------------------------------------------------ frame
  update(_time: number, delta: number) {
    const s = this.s, w = s.world;
    s.tick();
    const cam = this.cameras.main;
    if (s.requestCamera) { cam.centerOn(s.requestCamera.x, s.requestCamera.y); s.requestCamera = null; this.glideFrom = null; }
    if (s.glide) {
      // campaign camera move: ease from where we are to the target over glide.dur seconds
      const gl = s.glide;
      if (!this.glideFrom || this.glideFrom.g !== gl) {
        if (gl.zoom !== undefined) { const zi = ZOOMS.indexOf(gl.zoom); if (zi >= 0) { this.zoomIdx = zi; } }
        this.glideFrom = { g: gl, x: cam.midPoint.x, y: cam.midPoint.y, z: cam.zoom, t: 0 };
      }
      const gf = this.glideFrom;
      gf.t += delta / 1000;
      const k = gl.dur <= 0 ? 1 : Math.min(1, gf.t / gl.dur), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      if (gl.zoom !== undefined) cam.setZoom(gf.z + (gl.zoom - gf.z) * e);
      cam.centerOn(gf.x + (gl.x - gf.x) * e, gf.y + (gl.y - gf.y) * e);
      if (k >= 1) { s.glide = null; this.glideFrom = null; }
    }
    if (s.requestZoom !== null) { this.zoomStep(s.requestZoom); s.requestZoom = null; }
    const pan = s.locked || s.helm !== null ? 0 : 420 * delta / 1000 / cam.zoom;
    if (this.keys.LEFT.isDown) cam.scrollX -= pan;
    if (this.keys.RIGHT.isDown) cam.scrollX += pan;
    if (this.keys.UP.isDown) cam.scrollY -= pan;
    if (this.keys.DOWN.isDown) cam.scrollY += pan;
    const wv = cam.worldView;
    s.view = { x: wv.x, y: wv.y, w: wv.width, h: wv.height, zoom: cam.zoom };
    this.fogTimer -= delta / 1000;
    if (this.fogTimer <= 0) { this.fogTimer = 0.15 * Math.max(1, WORLD.w * WORLD.h / 5.2e6); this.refreshFog(); }   // XL maps (F10) redraw the fog a little less often
    this.draw();
  }

  /** Composite the map: sensor grid where charted, real space where live, black where uncharted. */
  private refreshFog() {
    const w = this.s.world, ctx = this.fogCtx;
    const real = this.realImg ?? this.textures.get(`world_${this.mapId}`).getSourceImage() as HTMLImageElement;
    const grid = this.gridImg ?? this.textures.get(`world_sensor_${this.mapId}`).getSourceImage() as HTMLImageElement;
    const neb = this.textures.get(`neb_${this.mapId}`).getSourceImage() as HTMLImageElement;
    ctx.drawImage(grid, 0, 0);
    if (this.mapId === 'c201') drawRocksGrid(ctx, this.rockLine);
    const cs = w.liveCircles, full = w.fullSensors(w.me);   // Sensor upgrade IV: all charted space is live (the shroud still hides the uncharted)
    if (cs.length || full) {
      ctx.save();
      ctx.beginPath();
      if (full) ctx.rect(0, 0, WORLD.w, WORLD.h);
      else for (const c of cs) { ctx.moveTo(c.x + c.r, c.y); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); }
      ctx.clip();
      ctx.drawImage(real, 0, 0);
      // the brighter wisps of the nebula drift slowly over the map (real time, so it moves while paused)
      const now = this.time.now / 1000;
      ctx.globalAlpha = 0.32 + 0.08 * Math.sin(now * 0.21);
      ctx.drawImage(neb, Math.round(Math.sin(now * 0.05) * 6 + Math.sin(now * 0.013) * 10), Math.round(Math.cos(now * 0.043) * 4));
      ctx.globalAlpha = 0.18;
      ctx.drawImage(neb, Math.round(-Math.sin(now * 0.031) * 9), Math.round(Math.sin(now * 0.027) * 6 + 3));
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = false;
      if (this.mapId === 'c201') drawRocks(ctx);
      this.drawIon(ctx, now);
      ctx.restore();
      // dotted sensor perimeter: only the outer edge of the combined sensor bubble
      ctx.fillStyle = this.gridEdge;
      if (w.vision === 'full') for (const c of cs) {
        const n = Math.ceil((Math.PI * 2 * c.r) / 3);
        for (let i = 0; i < n; i += 2) {
          const a = (i / n) * Math.PI * 2, px = c.x + Math.cos(a) * c.r, py = c.y + Math.sin(a) * c.r;
          let inside = false;
          for (const o of cs) { if (o === c) continue; const dx = px - o.x, dy = py - o.y; if (dx * dx + dy * dy < (o.r - 1) * (o.r - 1)) { inside = true; break; } }
          if (!inside) ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
        }
      }
    }
    if (w.exploredVersion !== this.shroudVersion) {
      this.shroudVersion = w.exploredVersion;
      const sc = this.shroud.getContext('2d')!, W = w.exW, H = w.exH, ex = w.explored;
      const img = sc.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let a = 0;
        if (!ex[i]) a = 255;
        else {
          const edge = (x > 0 && !ex[i - 1]) || (x < W - 1 && !ex[i + 1]) || (y > 0 && !ex[i - W]) || (y < H - 1 && !ex[i + W]);
          if (edge) a = (x + y) & 1 ? 255 : 120;
        }
        // uncharted space: near-black with a faint static texture so it never reads as empty real space
        const fleck = !ex[i] && (x * 7 + y * 13) % 29 === 0;
        img.data[i * 4] = fleck ? 22 : 5; img.data[i * 4 + 1] = fleck ? 24 : 6; img.data[i * 4 + 2] = fleck ? 34 : 10; img.data[i * 4 + 3] = a;
      }
      sc.putImageData(img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.shroud, 0, 0, w.exW * FOG.cell, w.exH * FOG.cell);
    this.fogTex.refresh();
  }

  private statusBar(t: Phaser.GameObjects.Text, x: number, y: number, label: string, frac: number, col: number) {
    if (!label) { t.setVisible(false); return; }
    const f = this.fxg, w = 54;
    const blink = Math.floor(this.s.world.time * 4) % 2 === 0;
    f.fillStyle(0x000000, 0.9); f.fillRect(Math.round(x - w / 2) - 2, Math.round(y) - 2, w + 4, 8);
    f.lineStyle(1, col, blink ? 1 : 0.6); f.strokeRect(Math.round(x - w / 2) - 1.5, Math.round(y) - 1.5, w + 3, 7);
    f.fillStyle(col, 1); f.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w * Math.min(1, frac)), 4);
    t.setText(`${label} ${Math.round(Math.min(1, frac) * 100)}%`).setColor('#' + col.toString(16).padStart(6, '0')).setPosition(Math.round(x), Math.round(y + 7)).setVisible(true);
  }

  private draw() {
    const s = this.s, w = s.world, g = this.g, f = this.fxg, t = w.time;
    g.clear(); f.clear();
    const wdt = Math.max(0, Math.min(0.1, t - this.lastWT));
    this.lastWT = t;
    this.livingMap();
    // planets: ownership ring + capture meter
    for (const l of this.labels) l.obj.setVisible(w.isExplored(l.x, l.y - 12));
    w.planets.forEach((p, i) => {
      const dome = this.domes[i], tag = this.ownerTags[i];
      if (!w.isExplored(p.x, p.y)) { dome.setVisible(false); this.status[i].setVisible(false); tag.setVisible(false); return; }
      tag.setVisible(!(p.owner === NEUTRAL && p.name === 'The Vault'));   // the Heart's vault is nobody's colony: no owner tag
      const tagText = p.owner === NEUTRAL ? 'NEUTRAL' : p.owner === this.me ? `${w.players[this.me].sp.short.toUpperCase()} COLONY` : `${w.players[p.owner].sp.short.toUpperCase()} OCCUPIED`;
      if (tag.text !== tagText) tag.setText(tagText).setColor(p.owner === NEUTRAL ? '#b0a080' : w.players[p.owner].colour);
      // takeover / settling progress, drawn on the planet itself
      let lab = '', frac = 0, col = this.pc(this.me);
      if (p.capture) {
        frac = p.capture.t / 20; col = this.pc(p.capture.side);
        lab = p.capture.side === this.me ? 'CAPTURING' : w.allied(this.me, p.capture.side) ? 'ALLY CAPTURING' : `${w.adj(p.capture.side).toUpperCase()} INVASION`;
        g.lineStyle(2, col, Math.floor(t * 4) % 2 ? 0.9 : 0.35); g.strokeCircle(p.x, p.y, p.r + 2);
      } else {
        const c = w.units.find(u => u.order.t === 'colonize' && u.order.planet === i && u.colonizeTimer > 0);
        if (c && w.visibleTo(this.me, c)) { frac = c.colonizeTimer / 4; col = this.pc(c.side); lab = c.side === this.me ? 'SETTLING' : `${w.adj(c.side).toUpperCase()} SETTLING`; }
      }
      this.statusBar(this.status[i], p.x, p.y + p.r + 25, lab, frac, col);
      if (p.owner !== NEUTRAL) {
        dome.setTexture(w.players[p.owner].sp.dome).setTint(this.pc(p.owner)).setVisible(true);
        g.lineStyle(1, this.pc(p.owner), 0.6);
        dashedCircle(g, p.x, p.y, p.r + 5, 24, t * 0.1);
      } else dome.setVisible(false);
      if (p.capture) arc(g, p.x, p.y, p.r + 9, p.capture.t / 20, this.pc(p.capture.side));
    });
    // markers
    for (const m of w.fx.markers) {
      if (m.side !== this.me && m.side !== NEUTRAL) continue;   // only our own order markers
      const a = (t - m.t) / 0.8;
      if (m.kind === 'snare') { g.lineStyle(2, COL.stasis, 1 - a); g.strokeCircle(m.x, m.y, SPECIALS.snare.radius * (0.4 + a * 0.6)); continue; }
      g.lineStyle(1, m.kind === 'attack' ? 0xe8636a : m.kind === 'seize' ? 0xf5c77e : m.kind === 'transfer' ? 0x9dffb0 : COL.select, 1 - a);
      g.strokeCircle(m.x, m.y, 8 * (1 - a) + 2);
    }
    // patrol routes of selected ships
    const drawn = new Set<object>();
    for (const u of s.ownSelected()) {
      if (u.order.t !== 'patrol' || drawn.has(u.order.pts)) continue;
      drawn.add(u.order.pts);
      const pts = u.order.pts;
      g.lineStyle(1, COL.select, 0.45);
      for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; dashLine(g, a.x, a.y, b.x, b.y); }
    }
    if (s.mode.startsWith('patrol-')) { g.lineStyle(1, COL.select, 0.8); g.strokeCircle(this.hover.x, this.hover.y, 4); }
    // mode previews
    if (s.mode === 'super') {
      const bar = w.players[this.me].sp.superweapon === 'barrage', bands = w.players[this.me].sp.superweapon === 'bands';
      g.lineStyle(1, bar ? 0xffb070 : bands ? 0xff5a5a : COL.stasis, 0.9); dashedCircle(g, this.hover.x, this.hover.y, bar ? SPECIALS.barrage.radius : SPECIALS.snare.radius, 28, t * 0.3);
    }
    if (s.mode === 'transfer') for (const u of s.ownSelected()) if (u.ship) { g.lineStyle(1, 0x9dffb0, 0.5); dashedCircle(g, u.x, u.y, SPECIALS.transfer.range, 36, t * 0.2); }
    if (s.mode === 'rally') this.flag(g, this.hover.x, this.hover.y, 0.6);
    // rally point: a flag, and a dashed line from the starbase while it is selected
    const rp = w.players[this.me].rally, sb = w.starbase(this.me);
    if (rp && sb) {
      const showLine = s.selected.has(sb.id) || s.mode === 'rally';
      if (showLine) { g.lineStyle(1, rp.attack ? 0xe8636a : COL.select, 0.6); dashLine(g, sb.x, sb.y, rp.x, rp.y); }
      this.flag(g, rp.x, rp.y, showLine ? 1 : 0.45, rp.attack);
    }
    // raiders about to jump in (Call the Bands): five red streaks closing on the spot
    for (const a of w.arrivals) {
      if (!this.visPoint(a.x, a.y) && a.side !== this.me) continue;
      const k = Math.max(0, Math.min(1, (a.at - t) / SPECIALS.bands.delay)), n = SPECIALS.bands.ships.length;
      g.lineStyle(1, 0xff5a5a, 0.35 + 0.4 * (1 - k)); dashedCircle(g, a.x, a.y, 44, 24, t * 0.8);
      for (let i = 0; i < n; i++) {
        const q = i / n * Math.PI * 2, r = 34 + k * 210, c = Math.cos(q), sn = Math.sin(q), len = 14 + k * 46;
        g.lineStyle(2, 0xff5a5a, 0.9); g.lineBetween(a.x + c * r, a.y + sn * r, a.x + c * (r + len), a.y + sn * (r + len));
        g.lineStyle(1, 0xffe0d0, 1); g.lineBetween(a.x + c * r, a.y + sn * r, a.x + c * (r + len * 0.4), a.y + sn * (r + len * 0.4));
      }
    }
    // incoming rail barrages
    for (const st of w.strikes) {
      if (!this.visPoint(st.x, st.y) && st.side !== this.me) continue;
      const k = Math.max(0, (st.at - t) / SPECIALS.barrage.delay), blink = Math.floor(t * 8) % 2;
      g.lineStyle(1, 0xff7a3a, blink ? 0.9 : 0.4); g.strokeCircle(st.x, st.y, st.r); g.strokeCircle(st.x, st.y, st.r * k);
      g.lineBetween(st.x - 6, st.y, st.x + 6, st.y); g.lineBetween(st.x, st.y - 6, st.x, st.y + 6);
    }
    if (s.mode === 'stasis') for (const u of s.ownSelected()) if (u.def.special === 'stasis') { g.lineStyle(1, COL.stasis, 0.5); dashedCircle(g, u.x, u.y, SPECIALS.stasis.range, 32, 0); }

    // units
    const alive = new Set<number>();
    for (const u of w.units) {
      alive.add(u.id);
      let spr = this.sprites.get(u.id);
      if (!spr) {
        const shade = SHADE.has(u.def.key) && this.textures.exists(u.def.sprite + '_shade');
        spr = u.def.role === 'station' ? (META.rot[u.def.sprite] ? this.add.sprite(u.x, u.y, u.def.sprite + '_rot', 0) : this.add.image(u.x, u.y, u.def.sprite)) : this.add.sprite(u.x, u.y, shade ? u.def.sprite + '_shade' : u.def.sprite, 0);
        if (shade) this.outlines.set(u.id, this.add.sprite(u.x, u.y, u.def.sprite + '_ol', 0).setDepth(10));
        spr.setDepth(u.def.role === 'station' ? 8 : u.def.role === 'fighter' ? 12 : 10);
        if (u.def.key === 's_temple') spr.setScale(1.9);   // the Erebus cathedral: far bigger than any station
        if (u.def.key === 't_target') spr.setScale(1.5);   // F1: Academy target buoys a little bigger
        this.sprites.set(u.id, spr);
      }
      const live = u.side === this.me || (u.def.role === 'station' ? w.isLive(u.x, u.y) : w.visibleTo(this.me, u));
      const ghost = !live && u.def.role === 'station' && w.isExplored(u.x, u.y);
      spr.setVisible(live || ghost);
      if (u.def.key === 'n_post') {
        const ps = this.postStatus.get(u.id), pl = this.postLabels.get(u.id);
        const col = u.side === NEUTRAL ? NEUTRAL_COLOUR : w.players[u.side].colour;
        if (pl && pl.style.color !== col) pl.setColor(col);
        if (ps) {
          if (u.capture && (live || ghost)) this.statusBar(ps, u.x, u.y + 44, u.capture.side === this.me ? 'SEIZING' : `${w.adj(u.capture.side).toUpperCase()} SEIZING`, u.capture.t / 12, this.pc(u.capture.side));
          else ps.setVisible(false);
        }
      }
      if (!live && !ghost) continue;
      if (u.ship && spr.texture.key !== u.def.sprite && !spr.texture.key.endsWith('_shade') && META.ships[u.def.sprite]) spr.setTexture(u.def.sprite, 0);   // 5.01: a ship in disguise
      spr.setPosition(Math.round(u.x), Math.round(u.y));
      spr.setAlpha(ghost ? 0.5 : 1);
      if (this.warpStart.has('warp' + u.id) || s.marks.some(m => m.kind === 'warp' && m.unit === u.id)) {   // warping in: hidden while the streak arrives, then fades in behind the flash
        const wa = this.warpAge('warp' + u.id);
        if (wa < WARP_IN) { spr.setVisible(false); continue; }
        if (wa < WARP_IN + 0.5) spr.setAlpha((wa - WARP_IN) / 0.5);
      }
      if (ghost) {
        const ks = w.knownSide.get(u.id) ?? u.side;
        spr.setTint(this.pc(ks));
        continue;   // last-known position only: no bars, no detail
      }
      if (u.def.role === 'mine') {
        spr.clearTint();
        const armed = t >= u.armAt;
        if (armed && Math.floor(t * 3 + u.id) % 3 === 0) { f.fillStyle(0xff5040, 1); f.fillRect(Math.round(u.x), Math.round(u.y), 1, 1); }
        if (s.selected.size && s.ownSelected().some(x => x.def.mines)) { f.lineStyle(1, 0xff9e5e, 0.25); f.strokeCircle(u.x, u.y, SPECIALS.mine.trigger); }
        continue;
      }
      if (u.def.role === 'buoy') {
        spr.clearTint();
        if (Math.floor(t * 2 + u.id) % 2 === 0) { f.fillStyle(0x8ce0ff, 1); f.fillRect(Math.round(u.x) - 1, Math.round(u.y) - 9, 3, 1); f.fillRect(Math.round(u.x), Math.round(u.y) - 10, 1, 3); }
        if (s.selected.has(u.id) && w.vision === 'full') { f.lineStyle(1, 0x8ce0ff, 0.4); dashedCircle(f, u.x, u.y, u.def.sensor, 40, t * 0.2); }
        continue;
      }
      if (u.def.role === 'station' && spr instanceof Phaser.GameObjects.Sprite) {
        const m = META.rot[u.def.sprite];
        if (m) spr.setFrame(Math.floor(this.time.now / 1000 / (u.def.key === 'n_post' ? 1.1 : 1.6) + u.id) % m.n);
        this.navLights(u);
      } else if (spr instanceof Phaser.GameObjects.Sprite) {
        const fr = ((Math.round(u.angle / (Math.PI * 2 / 16)) % 16) + 16) % 16;
        spr.setFrame(fr);
      }
      const frozen = w.isFrozen(u);
      const hpf = u.hull / u.def.hull;
      const big = u.def.role === 'warship' || u.def.role === 'support' || u.def.role === 'station';
      if (frozen) spr.setTint(Math.floor(t * 8) % 2 ? 0x9db6ff : 0xc8d8ff);
      else if (turned(w, u.id)) spr.setTint(Math.floor(t * 3) % 2 ? 0xe0a8ff : 0xc88cff);
      else if (u.disabled) spr.setTint(0x6a6a6a);
      else if (big && hpf < 0.2 && Math.sin(t * (6 + (0.2 - hpf) * 60)) > 0.25) spr.setTint(0xff7a5a);
      else if (u.def.tint && !SHADE.has(u.def.key)) spr.setTint(hex(u.def.tint));
      else spr.clearTint();
      if (big && hpf < 0.7) this.damageFx(u, hpf, wdt, t);
      if (u.disabled && Math.floor(t * 1.5 + u.id) % 2 === 0) { f.fillStyle(0xff3030, 1); f.fillRect(Math.round(u.x), Math.round(u.y) - 1, 1, 1); }
      if (u.def.key === 't_target') {   // F1: a pulsing orange beacon light, so the five targets stand out
        const ph = (t * 1.4 + u.id * 0.37) % 1, on = Math.floor(t * 2.8 + u.id) % 2 === 0;
        f.fillStyle(0xff9a3a, 0.35 * (1 - ph)); f.fillCircle(u.x, u.y, 6 + ph * 16);
        f.lineStyle(1, 0xffb060, 0.7 * (1 - ph)); f.strokeCircle(u.x, u.y, 8 + ph * 18);
        f.fillStyle(on ? 0xffe0a0 : 0xff7a20, 1); f.fillRect(Math.round(u.x) - 1, Math.round(u.y) - 14, 3, 3);
        if (on) { f.fillStyle(0xff9a3a, 0.6); f.fillRect(Math.round(u.x) - 3, Math.round(u.y) - 13, 7, 1); f.fillRect(Math.round(u.x), Math.round(u.y) - 16, 1, 7); }
      }
      if (u.def.key === 'm_frigate' && u.wcd[0] < 1.2 && u.energy >= 14) {
        const k = 1 - u.wcd[0] / 1.2, mx = u.x + Math.cos(u.angle) * u.def.radius * 1.3, my = u.y + Math.sin(u.angle) * u.def.radius * 1.3;
        f.fillStyle(0xffb070, 0.3 + 0.4 * k * (Math.floor(t * 12) % 2)); f.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
      }
      if (u.def.key === 'k_dread' && u.wcd[0] < 1.5 && u.energy >= 28) {
        const k = 1 - u.wcd[0] / 1.5, mx = u.x + Math.cos(u.angle) * u.def.radius * 1.08, my = u.y + Math.sin(u.angle) * u.def.radius * 1.08;
        f.fillStyle(0x7dff7a, 0.25 + 0.35 * k * (Math.floor(t * 10) % 2)); f.fillCircle(mx, my, 2 + k * 3);
        f.fillStyle(0xe8ffd8, 0.5 + 0.5 * k); f.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
      }
      if (u.def.key === 'n_post') {
        g.lineStyle(1, this.pc(u.side), 0.7); dashedCircle(g, u.x, u.y, u.def.radius + 8, 20, -t * 0.15);
        if (u.capture) arc(g, u.x, u.y, u.def.radius + 12, u.capture.t / 12, this.pc(u.capture.side));
      }
      if (frozen) { f.fillStyle(0x4a9aff, 0.22); f.fillCircle(Math.round(u.x), Math.round(u.y), u.def.radius + 5); f.lineStyle(2, 0x8cc8ff, 0.9); f.strokeCircle(Math.round(u.x), Math.round(u.y), u.def.radius + 5); }
      const selected = s.selected.has(u.id);
      if (selected) brackets(f, u.x, u.y, u.def.radius + 3, u.side === this.me ? COL.select : w.hostile(this.me, u.side) ? 0xe8636a : this.pc(u.side));
      else if (u.side !== this.me && u.side !== NEUTRAL && u.ship && this.zoomIdx >= 2) {
        // a small owner tick so every fleet reads in its player's colour
        f.fillStyle(this.pc(u.side), 0.9); f.fillRect(Math.round(u.x) - 1, Math.round(u.y + u.def.radius + 2), 3, 1);
      }
      const dmg = u.hull < u.def.hull - 0.5 || u.shield < w.maxShield(u) - 0.5;
      if ((selected || dmg) && u.def.role !== 'fighter') this.bars(u, selected);
      if (u.cargo && selected) { f.fillStyle(u.cargo.kind === 'lumen' ? RES.hex : 0xd8b878, 1); f.fillRect(Math.round(u.x) + u.def.radius, Math.round(u.y) - 2, 2, 2); }
    }
    for (const [id, spr] of this.sprites) if (!alive.has(id)) { spr.destroy(); this.sprites.delete(id); }
    for (const [id, ol] of this.outlines) {   // F11: the shimmering blue-violet outline round Solancy shadow ships
      const spr = this.sprites.get(id) as Phaser.GameObjects.Sprite | undefined;
      if (!spr || !alive.has(id)) { ol.destroy(); this.outlines.delete(id); continue; }
      ol.setVisible(spr.visible).setPosition(spr.x, spr.y).setAlpha(spr.alpha * (0.75 + 0.25 * Math.sin(t * 3.1 + id)));
      if (spr.visible) {
        ol.setFrame(spr.frame.name);
        const c = (k: number) => { const m = 0.5 + 0.5 * Math.sin(t * 2.4 + id * 0.7 + k); return lerpCol(0x5aa8ff, 0xc07cff, m); };
        ol.setTint(c(0), c(1.6), c(3.1), c(4.7));
      }
    }
    this.drawMarks(t);
    s.painter?.(this, g, f, t);
    this.drawNav();

    this.solancyFx(f, t);
    // beams
    for (const b of w.fx.beams) {
      const v1 = this.visPoint(b.x1, b.y1), v2 = this.visPoint(b.x2, b.y2);
      if (!v1 && !v2) continue;
      if (b.stasis) {   // P7-4: the Stasis Lance is a thick, bright blue lance that lingers, unlike ordinary beam fire
        const a = Math.max(0, 1 - (t - b.t) / 0.9);
        f.lineStyle(9, 0x2a6cff, 0.22 * a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
        f.lineStyle(5, 0x4a9aff, 0.55 * a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
        f.lineStyle(2, 0xbfe0ff, a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
        f.fillStyle(0x8cc8ff, 0.6 * a); f.fillCircle(b.x2, b.y2, 6 + (1 - a) * 10);
        continue;
      }
      const a = 1 - (t - b.t) / 0.18;
      const wc = this.wcol(b.side);
      const [outer, core] = [wc.outer, wc.core];
      f.lineStyle(2, outer, 0.55 * a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
      f.lineStyle(1, core, a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
    // shield hits: the whole bubble flashes in the faction's shield colour, brightest where the shot landed
    for (const h of w.fx.shieldHits) {
      const u = w.get(h.id); if (!u || !w.visibleTo(this.me, u)) continue;
      const sc = this.scol(u.side), R = u.def.radius + 3;
      if (h.down) {   // collapse: the bubble bursts into fragments
        const a = Math.max(0, 1 - (t - h.t) / 0.6), rr = R + (1 - a) * 12;
        f.lineStyle(1, sc, a);
        for (let k = 0; k < 10; k++) { const a0 = k * Math.PI / 5 + h.ang; f.beginPath(); f.arc(u.x, u.y, rr, a0, a0 + 0.32); f.strokePath(); }
        f.fillStyle(0xffffff, a * 0.25); f.fillCircle(u.x, u.y, R);
        continue;
      }
      const a = Math.max(0, 1 - (t - h.t) / 0.35), k = Math.min(1, 0.45 + h.amt / 30);
      f.fillStyle(sc, 0.22 * a * k); f.fillCircle(u.x, u.y, R);
      f.lineStyle(1, sc, 0.55 * a * k); f.strokeCircle(u.x, u.y, R);
      f.lineStyle(1, sc, a); f.beginPath(); f.arc(u.x, u.y, R + 1, h.ang - 0.95, h.ang + 0.95); f.strokePath();
      f.lineStyle(2, 0xffffff, a); f.beginPath(); f.arc(u.x, u.y, R, h.ang - 0.4, h.ang + 0.4); f.strokePath();
    }
    // warp-core shockwaves and blast-cannon impacts
    const cam = this.cameras.main;
    for (const sh of w.shocks) {
      const vis = this.visPoint(sh.x, sh.y);
      if (!this.seenShocks.has(sh)) {
        this.seenShocks.add(sh);
        if (vis && sh.kind === 'core') {
          const n = 6 + sh.size;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, v = 25 + Math.random() * 60;
            this.parts.push({ x: sh.x, y: sh.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.8 + Math.random() * 0.9, kind: 'debris', size: Math.random() < 0.25 ? 2 : 1,
              c: [0xb0a890, 0x6a6474, 0xff9e5e, 0xffd27a][Math.floor(Math.random() * 4)] });
          }
          if (sh.size >= 12 && cam.worldView.contains(sh.x, sh.y)) cam.shake(140 + sh.size * 6, 0.0015 * Math.min(3, sh.size / 9));
        }
      }
      if (!vis) continue;
      const a = Math.sqrt(Math.max(0, 1 - sh.r / sh.max)), age = t - sh.t;
      if (age < 0.12) { f.fillStyle(0xffffff, (1 - age / 0.12) * 0.85); f.fillCircle(sh.x, sh.y, sh.size * 0.9 + 4); }
      if (sh.kind === 'core') { f.fillStyle(0xff9e5e, 0.07 * a); f.fillCircle(sh.x, sh.y, sh.r); }
      const bc = sh.kind === 'blast' ? this.wcol(sh.side) : null;
      f.lineStyle(2, bc ? bc.outer : 0xfff0c0, a); f.strokeCircle(sh.x, sh.y, sh.r);
      f.lineStyle(1, bc ? bc.core : 0xff9e5e, a * 0.8); f.strokeCircle(sh.x, sh.y, sh.r * 0.82);
    }
    for (const p of w.projectiles) {
      if (!this.visPoint(p.x, p.y)) continue;
      const wc = this.wcol(p.side);
      if (p.kind === 'rail') {
        // a kinetic slug: a hot, short streak
        const cx = Math.cos(p.ang), cy = Math.sin(p.ang);
        f.lineStyle(1, wc.outer, 0.6); f.lineBetween(p.x, p.y, p.x - cx * 9, p.y - cy * 9);
        f.lineStyle(1, wc.core, 1); f.lineBetween(p.x, p.y, p.x - cx * 4, p.y - cy * 4);
      } else if (p.kind === 'blast') {
        const k = Math.floor(t * 12) % 2;
        f.fillStyle(0x7dff7a, 0.3); f.fillCircle(p.x, p.y, 5 + k);
        f.fillStyle(0xc8ffb8, 0.95); f.fillCircle(p.x, p.y, 3);
        f.fillStyle(0xffffff, 1); f.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
      } else if (p.kind === 'torp') {
        f.fillStyle(wc.torp, 0.5); f.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 3); f.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 2, 3, 5);
        f.fillStyle(0xffffff, 1); f.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else {
        f.lineStyle(1, wc.outer, 1);
        f.lineBetween(p.x, p.y, p.x - Math.cos(p.ang) * 3, p.y - Math.sin(p.ang) * 3);
      }
    }
    // crew transfer: a shimmer of sparkles carried across from ship to ship
    for (const tr of w.fx.transfers) {
      const a = w.get(tr.from), b = w.get(tr.to); if (!a || !b) continue;
      if (!this.visPoint(a.x, a.y) && !this.visPoint(b.x, b.y)) continue;
      const k = (t - tr.t) / 1.2;
      f.lineStyle(3, 0x9dffb0, (1 - k) * 0.18); f.lineBetween(a.x, a.y, b.x, b.y);   // v0.17: a faint column of light under the sparkles
      f.lineStyle(1, 0xd8ffe0, (1 - k) * 0.35); f.lineBetween(a.x, a.y, b.x, b.y);
      for (let i = 0; i < 9; i++) {
        const q = (k * 1.6 + i / 9) % 1, x = a.x + (b.x - a.x) * q + Math.sin(i * 2.3 + t * 9) * 2, y = a.y + (b.y - a.y) * q + Math.cos(i * 1.7 + t * 9) * 2;
        f.fillStyle(i % 3 ? 0x9dffb0 : 0xffffff, (1 - k) * (0.5 + 0.5 * Math.sin(t * 30 + i))); f.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      f.lineStyle(1, 0x9dffb0, (1 - k) * 0.6); f.strokeCircle(b.x, b.y, b.def.radius + 2 + k * 4);
    }
    for (const bl of w.fx.buoyLaunch) {
      if (!this.visPoint(bl.x, bl.y)) continue;
      const k = (t - bl.t) / 0.8;
      f.lineStyle(1, 0xffe080, 1 - k); f.strokeCircle(bl.x, bl.y, 2 + k * 8);
    }
    for (const b of w.fx.booms) {
      if (this.seenBooms.has(b) || t < b.t) continue;
      this.seenBooms.add(b);
      if (!this.visPoint(b.x, b.y)) continue;
      const sc = b.size > 20 ? 2 : b.size > 10 ? 1.5 : b.size > 5 ? 1 : 0.6;
      const spr = this.add.sprite(Math.round(b.x), Math.round(b.y), 'boom').setDepth(25).setScale(sc);
      spr.play('boom'); spr.once('animationcomplete', () => spr.destroy());
    }
    for (const sp of w.fx.sparks) {
      if (this.seenSparks.has(sp)) continue;
      this.seenSparks.add(sp);
      if (!this.visPoint(sp.x, sp.y)) continue;
      const spr = this.add.sprite(Math.round(sp.x), Math.round(sp.y), 'spark').setDepth(24);
      spr.play('spark'); spr.once('animationcomplete', () => spr.destroy());
    }
    for (const fl of w.fx.floaters) {
      if (this.floaterTexts.some(x => x.obj === fl)) continue;
      if (!this.visPoint(fl.x, fl.y)) continue;
      const tx = this.add.text(Math.round(fl.x), Math.round(fl.y), fl.text, { fontFamily: '"Jersey 10"', fontSize: '10px', color: fl.color, resolution: 4 }).setOrigin(0.5).setDepth(30);
      this.floaterTexts.push({ obj: fl, text: tx });
      this.tweens.add({ targets: tx, y: tx.y - 12, alpha: 0, duration: 1300, onComplete: () => { tx.destroy(); this.floaterTexts = this.floaterTexts.filter(x => x.text !== tx); } });
    }
    this.drawParts(wdt);
    if (this.box) {
      const b = this.box;
      f.lineStyle(1, COL.select, 0.9);
      f.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0));
      f.fillStyle(COL.select, 0.08);
      f.fillRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0));
    }
  }

  private visPoint(x: number, y: number) { return this.s.world.isLive(x, y); }

  /** Station navigation lights: a ring of lights that twinkle in the owner's colour. */
  /** Campaign markers: beacons, scan rings, detection rings, highlight rings round ships, the convoy lane. */
  private drawMarks(t: number) {
    const s = this.s, w = s.world, g = this.g, f = this.fxg, now = this.time.now / 1000;
    const seen = new Set<string>();
    let scanning = false;
    for (const m of s.marks) {
      let x = m.x, y = m.y;
      if (m.unit !== undefined) { const u = w.get(m.unit); if (!u) continue; x = u.x; y = u.y; if (m.kind === 'detect' && !w.visibleTo(this.me, u)) continue; }
      const col = m.col ?? 0xffcc66, blink = Math.floor(now * 3) % 2 === 0;
      switch (m.kind) {
        case 'beacon': {
          const p = (now * 0.8) % 1;
          g.lineStyle(1, col, 0.9); dashedCircle(g, x, y, m.r, 28, now * 0.3);
          g.lineStyle(1, col, 0.6 * (1 - p)); g.strokeCircle(x, y, 4 + p * m.r);
          f.fillStyle(col, blink ? 1 : 0.6);
          f.fillTriangle(x, y - 6, x + 4, y, x, y + 6); f.fillTriangle(x, y - 6, x - 4, y, x, y + 6);
          break;
        }
        case 'ring':
          if (isNav(m)) {
            // a place to fly to (v0.29): brighter, a faint fill and a slow pulse, so it reads from across the screen
            const p = (now * 0.5) % 1;
            f.fillStyle(col, 0.05); f.fillCircle(x, y, m.r);
            g.lineStyle(2, col, 0.95); dashedCircle(g, x, y, m.r, 48, now * 0.2);
            g.lineStyle(1, col, 0.45 * (1 - p)); g.strokeCircle(x, y, m.r * (0.2 + 0.8 * p));
          } else { g.lineStyle(1, col, 0.8); dashedCircle(g, x, y, m.r, 36, now * 0.2); }
          break;
        case 'scan': {
          g.lineStyle(1, col, 0.55); dashedCircle(g, x, y, m.r, 40, -now * 0.15);
          if (m.prog) arc(f, x, y, m.r + 3, Math.min(1, m.prog), col);
          if (m.sensor && this.sensorWave(m, x, y, now)) scanning = true;
          break;
        }
        case 'detect': {
          f.fillStyle(0xff4a4a, 0.06); f.fillCircle(x, y, m.r);
          f.lineStyle(1, 0xff4a4a, 0.55); dashedCircle(f, x, y, m.r, 30, now * 0.4);
          break;
        }
        case 'unit': {
          const u = m.unit !== undefined ? w.get(m.unit) : undefined, r = (u ? u.def.radius : 10) + 7 + Math.sin(now * 6) * 2;
          f.lineStyle(2, col, 0.95); f.strokeCircle(x, y, r);
          f.lineStyle(1, col, 0.4); f.strokeCircle(x, y, r + 5);
          break;
        }
        case 'lane': {
          const pts = m.pts ?? [];
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.floor(L / 12);
            for (let k = 0; k < n; k += 1) {
              if ((k + Math.floor(now * 4)) % 3 === 0) continue;
              const q = k / n;
              f.fillStyle(col, 0.45); f.fillRect(Math.round(a.x + (b.x - a.x) * q), Math.round(a.y + (b.y - a.y) * q), 2, 2);
            }
          }
          break;
        }
        case 'ripple': {   // 5.03: something Talon feels, long before the sensors do
          for (let k = 0; k < 4; k++) {
            const p = (now * 0.55 + k / 4) % 1;
            f.lineStyle(2, col, 0.85 * (1 - p)); f.strokeCircle(x, y, 6 + p * m.r);
          }
          f.fillStyle(col, 0.12 + 0.08 * Math.sin(now * 5)); f.fillCircle(x, y, m.r * 0.5);
          break;
        }
        case 'barrier': {
          // a stasis-style field: a band of shimmering light round (x,y), crossable but it hurts
          const bw = m.w ?? 40, n = Math.max(48, Math.floor(m.r / 6));
          f.lineStyle(bw * 2, col, 0.16 + 0.05 * Math.sin(now * 2)); f.strokeCircle(x, y, m.r);
          f.lineStyle(bw * 0.8, col, 0.14 + 0.06 * Math.sin(now * 3.1)); f.strokeCircle(x, y, m.r);
          f.lineStyle(2, col, 0.55); f.strokeCircle(x, y, m.r - bw); f.strokeCircle(x, y, m.r + bw);
          g.lineStyle(1, 0xffffff, 0.6); dashedCircle(g, x, y, m.r - bw + 3, n, now * 0.12); dashedCircle(g, x, y, m.r + bw - 3, n, -now * 0.12);
          for (let k = 0; k < n * 2; k++) {
            const a = (k / n / 2) * Math.PI * 2 + now * 0.05, ph = Math.sin(now * 3 + k * 1.7);
            if (ph < 0.2) continue;
            const rr = m.r + Math.sin(now * 1.3 + k * 2.3) * bw * 0.8;
            f.fillStyle(0xffffff, 0.35 * ph); f.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr), 2, 2);
            f.fillStyle(col, 0.6 * ph); f.fillRect(Math.round(x + Math.cos(a) * rr) + 2, Math.round(y + Math.sin(a) * rr), 1, 1);
          }
          break;
        }
        case 'warp': {
          // v0.16.1: the warp-in runs on real time, so it plays even while a cutscene has the battle paused
          // (it used to run on battle time and froze as a static white line). A streak shoots in along the
          // ship's heading, a flash and ring as she drops out of warp, then the ship fades in (see warpAge).
          const age = this.warpAge(m.id);
          if (age > WARP_T || age < 0) break;
          if (m.out) {
            // a jump OUT (Dave 2026-12-15): only where we have live sensors. The ship glows, stretches forward along her
            // heading, flashes and is gone, leaving a streak racing away and a fading ring.
            if (!w.isLive(m.x, m.y)) break;
            const a = m.ang ?? 0, dx = Math.cos(a), dy = Math.sin(a), R = m.size ?? 10, CH = 0.35;
            if (age < CH) {
              const p = age / CH;
              f.fillStyle(0x6fb8ff, 0.25 + 0.4 * p); f.fillCircle(x, y, R * (1 + p * 0.6));
              f.lineStyle(2, 0xbfe6ff, 0.8 * p); f.lineBetween(x - dx * R, y - dy * R, x + dx * R * (1 + p * 3), y + dy * R * (1 + p * 3));
            } else {
              const q = (age - CH) / (WARP_T - CH), e = q * q, fade = 1 - q;
              if (q < 0.2) { f.fillStyle(0xffffff, 0.9 * (1 - q * 5)); f.fillCircle(x, y, R * (0.8 + q * 5)); }
              const head = 40 + 520 * e, len = 60 + 200 * q, hx = x + dx * head, hy = y + dy * head;
              f.lineStyle(R * 0.9, 0x6fb8ff, 0.25 * fade); f.lineBetween(hx - dx * len, hy - dy * len, hx, hy);
              f.lineStyle(3, 0xbfe6ff, 0.8 * fade); f.lineBetween(hx - dx * len * 0.8, hy - dy * len * 0.8, hx, hy);
              f.lineStyle(1, 0xffffff, fade); f.lineBetween(hx - dx * len * 0.5, hy - dy * len * 0.5, hx, hy);
              f.lineStyle(2, 0xbfe6ff, 0.7 * fade); f.strokeCircle(x, y, R + q * 50);
            }
            break;
          }
          const u = m.unit !== undefined ? w.get(m.unit) : undefined, a = u ? u.angle : 0, dx = Math.cos(a), dy = Math.sin(a);
          const R = u ? u.def.radius : 12;
          if (age < WARP_IN) {
            const p = age / WARP_IN, e = p * p, head = 420 * (1 - e), len = 60 + 220 * (1 - p);
            const hx = x - dx * head, hy = y - dy * head;
            f.lineStyle(R * 0.9, 0x6fb8ff, 0.25); f.lineBetween(hx - dx * len, hy - dy * len, hx, hy);
            f.lineStyle(3, 0xbfe6ff, 0.8); f.lineBetween(hx - dx * len * 0.8, hy - dy * len * 0.8, hx, hy);
            f.lineStyle(1, 0xffffff, 1); f.lineBetween(hx - dx * len * 0.5, hy - dy * len * 0.5, hx, hy);
            f.fillStyle(0xffffff, 0.9); f.fillCircle(hx, hy, 2 + p * 3);
          } else {
            const q = (age - WARP_IN) / (WARP_T - WARP_IN), fade = 1 - q;
            if (q < 0.25) { f.fillStyle(0xffffff, 0.9 * (1 - q * 4)); f.fillCircle(x, y, R * (0.6 + q * 4)); }
            f.lineStyle(2, 0xbfe6ff, 0.8 * fade); f.strokeCircle(x, y, R + q * 60);
            f.lineStyle(1, 0xffffff, 0.6 * fade); f.lineBetween(x - dx * (R + 140 * fade), y - dy * (R + 140 * fade), x - dx * R, y - dy * R);
            for (let k = 0; k < 6; k++) { const b = a + Math.PI + (k - 2.5) * 0.22, rr = R + 10 + q * (40 + k * 9); f.fillStyle(0xbfe6ff, 0.7 * fade); f.fillRect(Math.round(x + Math.cos(b) * rr), Math.round(y + Math.sin(b) * rr), 2, 2); }
          }
          break;
        }
      }
      if (m.label) {
        seen.add(m.id);
        let tx = this.markTexts.get(m.id);
        if (!tx) { tx = this.add.text(0, 0, '', { fontFamily: '"Jersey 10"', fontSize: '10px', color: '#ffcc66', resolution: 4, backgroundColor: '#000000' }).setOrigin(0.5, 0).setDepth(31).setPadding(2, 1, 2, 0); this.markTexts.set(m.id, tx); }
        const txt = m.prog !== undefined && m.kind === 'scan' ? `${m.label} ${Math.round(Math.min(1, m.prog) * 100)}%` : m.label;
        if (tx.text !== txt) tx.setText(txt);
        tx.setColor('#' + col.toString(16).padStart(6, '0')).setPosition(Math.round(x), Math.round(m.labelY !== undefined ? y + m.labelY : m.kind === 'ring' && isNav(m) ? y - 6 : y + m.r + 4)).setVisible(true);
      }
    }
    for (const [id, tx] of this.markTexts) if (!seen.has(id)) tx.setVisible(false);
    if (scanning !== this.scanSound) { this.scanSound = scanning; audio.loop('scan', scanning); }
    void t;
  }
  /** Ship compass and edge hint (Dave, v0.29). With the compass on: one selected ship gets a small arrow just off
   *  her hull pointing to the nearest place to fly to; a selected group gets a faint ring round it with one arrow
   *  on the rim. The edge hint (s.navHint, set by the Director when the player is slow) is an HTML arrow on the screen edge. */
  private navText?: Phaser.GameObjects.Text;
  private navEdge?: HTMLElement;
  private drawNav() {
    const s = this.s, f = this.fxg, cam = this.cameras.main, z = cam.zoom, now = this.time.now / 1000;
    const navs = s.marks.filter(isNav);
    if (!this.navText) this.navText = this.add.text(0, 0, '', { fontFamily: '"Jersey 10"', fontSize: '10px', color: '#7dff7a', resolution: 4, backgroundColor: '#000000' }).setDepth(31).setPadding(2, 1, 2, 0);
    this.navText.setVisible(false);
    const sel = s.ownSelected().filter(u => u.ship);
    if (navs.length && sel.length && s.compassOn() && !s.locked) {
      const cx = sel.reduce((a, u) => a + u.x, 0) / sel.length, cy = sel.reduce((a, u) => a + u.y, 0) / sel.length;
      const m = navs.reduce((a, b) => Math.hypot(b.x - cx, b.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? b : a);
      if (sel.some(u => Math.hypot(u.x - m.x, u.y - m.y) > m.r)) {
        const a = Math.atan2(m.y - cy, m.x - cx), col = m.col ?? 0xffcc66, bob = Math.sin(now * 4) * 1.5 / z;
        let px: number, py: number;
        if (sel.length === 1) {
          const u = sel[0], d = u.def.radius + 16 / z + bob;
          px = u.x + Math.cos(a) * d; py = u.y + Math.sin(a) * d;
          chevron(f, px, py, a, 10 / z, col);
        } else {
          const R = Math.max(...sel.map(u => Math.hypot(u.x - cx, u.y - cy) + u.def.radius)) + 14 / z;
          g2(f, col); dashedCircle(f, cx, cy, R, Math.max(24, Math.round(R * z / 9)), now * 0.15);
          px = cx + Math.cos(a) * (R + 9 / z + bob); py = cy + Math.sin(a) * (R + 9 / z + bob);
          chevron(f, px, py, a, 10 / z, col);
        }
        const tx = this.navText, lab = (m.label ?? 'NAV POINT').split('·')[0].trim();
        if (tx.text !== lab) tx.setText(lab);
        const right = Math.cos(a) >= 0;
        tx.setColor('#' + col.toString(16).padStart(6, '0')).setScale(1.4 / z).setOrigin(right ? 0 : 1, 0.5)
          .setPosition(px + Math.cos(a) * 10 / z + (right ? 4 : -4) / z, py + Math.sin(a) * 10 / z).setVisible(true);
      }
    }
    // the edge hint
    const hint = s.navHint ? navs.find(m => m.id === s.navHint) : undefined;
    if (!this.navEdge) { this.navEdge = document.createElement('div'); this.navEdge.id = 'navEdge'; this.navEdge.innerHTML = '<i></i><span></span>'; document.body.appendChild(this.navEdge); this.events.once('shutdown', () => { this.navEdge?.remove(); this.navEdge = undefined; }); }
    const el = this.navEdge;
    if (!hint || s.locked) { el.classList.remove('show'); return; }
    const r = this.game.canvas.getBoundingClientRect(), k = r.width / cam.width, wv = cam.worldView;
    const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const tx = r.left + (hint.x - wv.x) * z * k, ty = r.top + (hint.y - wv.y) * z * k, a = Math.atan2(ty - oy, tx - ox);
    const L = r.left + 24, R2 = r.right - 24, T = r.top + 24, B = r.bottom - 84;   // keep clear of the order bar at the bottom
    const sx = Math.cos(a) > 0 ? (R2 - ox) / Math.cos(a) : Math.cos(a) < 0 ? (L - ox) / Math.cos(a) : Infinity;
    const sy = Math.sin(a) > 0 ? (B - oy) / Math.sin(a) : Math.sin(a) < 0 ? (T - oy) / Math.sin(a) : Infinity;
    const d = Math.min(sx, sy), ex = ox + Math.cos(a) * d, ey = oy + Math.sin(a) * d;
    const col = '#' + (hint.col ?? 0xffcc66).toString(16).padStart(6, '0');
    el.style.setProperty('--c', col); el.style.left = `${Math.round(ex)}px`; el.style.top = `${Math.round(ey)}px`;
    (el.firstChild as HTMLElement).style.transform = `rotate(${a}rad)`;
    const span = el.lastChild as HTMLElement, lab = (hint.label ?? 'NAV POINT').split('·')[0].trim();
    if (span.textContent !== lab) span.textContent = lab;
    el.classList.toggle('left', Math.cos(a) > 0.3);   // the label sits on the inside of the arrow
    el.classList.toggle('up', Math.sin(a) > 0.6);
    el.classList.add('show');
  }
  /** F11 (v0.24): Solancy shadow ships (the unknown contacts) are grey-black hulls with shimmering blue-violet light,
   *  and a 1-pixel outline sheet that the game tints in a slow shimmer, so they read on the map instead of vanishing. */
  private outlines = new Map<number, Phaser.GameObjects.Sprite>();
  private makeShade(key: string) {
    const m = META.ships[key];
    if (!m || this.textures.exists(key + '_shade') || !this.textures.exists(key)) return;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const W = src.width, H = src.height, f = m.frame;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!; g.drawImage(src, 0, 0);
    const im = g.getImageData(0, 0, W, H), d = im.data;
    const ol = new ImageData(W, H), o = ol.data;
    let xx = 0;
    const op = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 40 && Math.floor(x / f) === Math.floor(xx / f);
    for (let y = 0; y < H; y++) for (xx = 0; xx < W; xx++) {
      const i = (y * W + xx) * 4;
      if (d[i + 3] > 40) {
        const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), lum = (r * 3 + gg * 6 + b) / 10;
        if (mx - mn > 60 && mx > 120) { const v = b > r ? [110, 170, 255] : [190, 120, 255]; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; }   // shard-light: blue or violet
        else { const v = Math.round(28 + lum * 0.42); d[i] = v; d[i + 1] = v + 2; d[i + 2] = v + 8; }   // the hull: grey to near-black
      } else if (op(xx - 1, y) || op(xx + 1, y) || op(xx, y - 1) || op(xx, y + 1)) { o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = 255; }
    }
    g.putImageData(im, 0, 0);
    const oc = document.createElement('canvas'); oc.width = W; oc.height = H; oc.getContext('2d')!.putImageData(ol, 0, 0);
    this.textures.addSpriteSheet(key + '_shade', cv as unknown as HTMLImageElement, { frameWidth: f, frameHeight: f });
    this.textures.addSpriteSheet(key + '_ol', oc as unknown as HTMLImageElement, { frameWidth: f, frameHeight: f });
  }
  /** F12 (v0.24): away from Nyx Point the resource fields are Helite, pale gold helium-3 ice ore. The map art still has
   *  the old blue crystal moons baked in, so a copy of the map is painted with Helite ore clusters over them. */
  private realImg: HTMLCanvasElement | null = null;
  private heliteWorld(): HTMLCanvasElement | null {
    const w = this.s.world;
    if (LUMEN_MAPS.has(this.mapId) || !w.nodes.some(n => n.kind === 'lumen')) return null;
    const src = this.textures.get(`world_${this.mapId}`).getSourceImage() as HTMLImageElement;
    const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d')!; g.drawImage(src, 0, 0);
    const RAMP = ['#2a1c0a', '#5a3e14', '#8e6420', '#c08a30', '#e8b84a', '#fbe08c'];
    for (const n of w.nodes) {
      if (n.kind !== 'lumen') continue;
      let seed = (n.x * 73856093) ^ (n.y * 19349663);
      const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      // a cluster of lumpy ice-ore rocks: one big one over the old crystal moon, a few smaller around it
      const rocks = [{ x: 0, y: 0, r: 12 }, ...Array.from({ length: 5 }, () => { const a = rnd() * 6.28, d = 12 + rnd() * 9; return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 3 + rnd() * 4 }; })];
      for (const rk of rocks) {
        const R0 = Math.ceil(rk.r) + 1, bump = [rnd(), rnd(), rnd()];
        for (let y = -R0; y <= R0; y++) for (let x = -R0; x <= R0; x++) {
          const a = Math.atan2(y, x), rr = rk.r * (0.86 + 0.08 * Math.sin(a * 3 + bump[0] * 6) + 0.06 * Math.sin(a * 5 + bump[1] * 6));
          const d = Math.hypot(x, y); if (d > rr) continue;
          const z = Math.sqrt(Math.max(0, 1 - (d / rr) ** 2)), lit = Math.max(0, (-x * 0.6 - y * 0.55) / rr + z * 0.58);
          const dith = (((x + y) & 1) ? 0.06 : -0.06);
          let k = Math.max(0, Math.min(RAMP.length - 1, Math.floor((lit + dith) * 4.2)));
          if (d > rr - 1 && k > 1) k--;   // dark rim
          g.fillStyle = RAMP[k]; g.fillRect(Math.round(n.x + rk.x + x), Math.round(n.y + rk.y + y), 1, 1);
        }
        for (let i = 0; i < rk.r * 0.8; i++) {   // ice flecks catching the light
          const a = rnd() * 6.28, q = rnd() * rk.r * 0.7;
          g.fillStyle = rnd() < 0.5 ? '#fff4d0' : '#fbe08c';
          g.fillRect(Math.round(n.x + rk.x + Math.cos(a) * q), Math.round(n.y + rk.y + Math.sin(a) * q), 1, 1);
        }
      }
    }
    return cv;
  }
  /** The centre of the shrine at Nyx Point (2.01 and 3.01), painted over a copy of the map art; its rocks orbit (refreshFog). */
  private shrineWorld(): HTMLCanvasElement | null {
    if (this.mapId !== 'c201') return null;
    const src = this.textures.get(`world_${this.mapId}`).getSourceImage() as HTMLImageElement;
    const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d')!; g.drawImage(src, 0, 0); clearOldRocks(g, false); paintShrine(g);
    return cv;
  }
  /** The sensor-grid art recoloured for the player on this screen (see GRID_COLS); null keeps the original teal. */
  private gridImg: HTMLCanvasElement | null = null;
  private gridEdge = 'rgba(120, 220, 255, 0.6)';
  private rockLine = 'rgba(120, 220, 255, 0.5)';
  private sensorGrid(): HTMLCanvasElement | null {
    const pal = GRID_COLS[this.s.world.players[this.me]?.species];
    this.gridEdge = pal ? `rgba(${pal.second.join(', ')}, 0.6)` : 'rgba(120, 220, 255, 0.6)';
    if (!pal) return null;
    const src = this.textures.get(`world_sensor_${this.mapId}`).getSourceImage() as HTMLImageElement;
    const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0);
    if (this.mapId === 'c201') clearOldRocks(g, true);
    const im = g.getImageData(0, 0, cv.width, cv.height), d = new Uint32Array(im.data.buffer);
    const { main, second } = pal, pack = (c: number[]) => (0xff000000 | (Math.min(255, c[2]) << 16) | (Math.min(255, c[1]) << 8) | Math.min(255, c[0])) >>> 0;
    const lut = new Map<number, number>();   // the art has only a handful of colours
    const recolour = (v: number) => {
      const r = v & 255, gg = (v >> 8) & 255, b = (v >> 16) & 255, L = r * 0.3 + gg * 0.59 + b * 0.11;
      if (r === 14 && gg === 56 && b === 60) return pack(second.map(c => Math.round(c * 0.27)));   // every 4th grid line
      if (L < 130) { const k = 0.05 + 0.6 * L / 130; return pack(main.map(c => Math.round(c * k))); }
      const k = Math.min(1, (L - 130) / 90); return pack(main.map((c, i) => Math.round((c + (second[i] - c) * k) * (0.65 + 0.2 * k))));
    };
    let last = -1, out = 0;
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      if (v !== last) { last = v; const have = lut.get(v); if (have === undefined) { out = recolour(v); lut.set(v, out); } else out = have; }
      d[i] = out;
    }
    g.putImageData(im, 0, 0);
    this.rockLine = `rgba(${main.join(', ')}, 0.6)`;
    if (this.mapId === 'c201') paintShrineGrid(g, `rgba(${second.join(', ')}, 0.8)`);
    return cv;
  }
  /** The Lumen on the shrine's centre rock breathes, and its crystal tips glint. */
  private shrineGlow(now: number) {
    if (this.mapId !== 'c201' || !this.s.world.isLive(SHRINE.x, SHRINE.y)) return;
    const g = this.twinkleG, p = 0.5 + 0.5 * Math.sin(now * 1.3);
    for (const [r, a] of [[96, 0.05], [68, 0.07], [44, 0.09]]) { g.fillStyle(0xa970f2, a * (0.4 + p)); g.fillCircle(SHRINE.x, SHRINE.y - 10, r + p * 6); }
    const q = (now * 0.22) % 1; g.lineStyle(1, 0xc99cf2, 0.4 * (1 - q)); g.strokeCircle(SHRINE.x, SHRINE.y, 50 + q * 90);
    TIPS.forEach((t, i) => {
      const v = Math.sin(now * (1.1 + (i % 4) * 0.23) + i * 2.1); if (v < 0.45) return;
      const x = Math.round(t.x), y = Math.round(t.y), k = (v - 0.45) / 0.55;
      g.fillStyle(0xffffff, k); g.fillRect(x, y, 1, 1);
      g.fillStyle(0xe8d0ff, k * 0.8); g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5);
    });
  }
  /** Science scans (F6): while a sensor scan mark's progress is climbing, a light-blue sensor wave pulses out from the
   *  scanning ship to the target. Returns true while the scan is live (it drives the looping scan sound). */
  private scanSeen = new Map<string, { p: number; t: number }>();
  private scanSound = false;
  private sensorWave(m: Mark, x: number, y: number, now: number) {
    const prev = this.scanSeen.get(m.id), p = m.prog ?? 0;
    if (!prev || p > prev.p + 1e-6) this.scanSeen.set(m.id, { p, t: prev || p > 0 ? now : -9 });
    else if (p < prev.p) prev.p = p;
    const live = p > 0 && p < 1 && now - (this.scanSeen.get(m.id)!.t) < 0.5;
    if (!live) return false;
    const w = this.s.world, me = this.me;
    let ship: Unit | undefined, best = Infinity;
    for (const u of w.units) {
      if (u.dead || u.side !== me || u.def.role === 'station' || u.def.role === 'mine' || u.def.role === 'buoy') continue;
      const d = Math.hypot(u.x - x, u.y - y) - (u.def.key === 'c_science' ? 200 : 0);   // a science ship wins over a warship beside her
      if (d < best && Math.hypot(u.x - x, u.y - y) < m.r + 80) { best = d; ship = u; }
    }
    if (!ship) return true;
    const f = this.fxg, C = 0x9fe8ff, dx = x - ship.x, dy = y - ship.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const reach = Math.max(40, dist);
    for (let k = 0; k < 4; k++) {
      const ph = (now * 0.75 + k / 4) % 1, rr = ship.def.radius + 4 + ph * reach, al = 0.75 * (1 - ph) * Math.min(1, ph * 6);
      f.lineStyle(2, C, al);
      if (dist < 30) f.strokeCircle(ship.x, ship.y, rr);
      else { const sp = 0.5 - ph * 0.2; f.beginPath(); f.arc(ship.x, ship.y, rr, a - sp, a + sp); f.strokePath(); }
    }
    f.fillStyle(C, 0.5 + 0.4 * Math.sin(now * 8)); f.fillCircle(ship.x, ship.y, 2);
    return true;
  }

  private navLights(u: Unit) {
    const f = this.fxg, now = this.time.now / 1000, c = this.pc(u.side);
    if (u.def.key === 's_temple') {   // the cathedral: rings of violet and cyan lights flashing in a slow chant
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + now * (ring ? -0.05 : 0.07), R2 = ring ? 70 : 108;
        const on = Math.sin(now * 3 + i * 0.8 + ring * 2) > 0.2;
        const x = Math.round(u.x + Math.cos(a) * R2), y = Math.round(u.y + Math.sin(a) * R2), col = (i + ring) % 2 ? 0xc99cf2 : 0x5fd4e0;
        f.fillStyle(col, on ? 1 : 0.2); f.fillRect(x - 1, y - 1, 3, 3);
        if (on && Math.sin(now * 3 + i * 0.8) > 0.92) { f.fillStyle(col, 0.5); f.fillRect(x - 3, y, 7, 1); f.fillRect(x, y - 3, 1, 7); }
      }
      return;
    }
    const n = u.def.key === 'n_post' ? 4 : 6, R = u.def.radius + 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + now * 0.08;
      const on = Math.sin(now * 2.2 + i * (Math.PI * 2 / n) * 1.5) > 0.35;
      const x = Math.round(u.x + Math.cos(a) * R), y = Math.round(u.y + Math.sin(a) * R);
      const sz = u.def.key === 'n_post' ? 1 : 2;
      f.fillStyle(c, on ? 1 : 0.25); f.fillRect(x, y, sz, sz);
      if (on && Math.sin(now * 2.2 + i * 1.5) > 0.9) { f.fillStyle(c, 0.4); f.fillRect(x - 1, y, 3, 1); f.fillRect(x, y - 1, 1, 3); }
    }
  }
  private flag(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, attack = false) {
    const c = attack ? 0xe8636a : this.pc(this.me);
    x = Math.round(x); y = Math.round(y);
    g.fillStyle(0xd0d0d0, a); g.fillRect(x, y - 12, 1, 12);
    const wave = Math.floor(this.time.now / 250) % 2;
    g.fillStyle(c, a); g.fillRect(x + 1, y - 12, 6, 2); g.fillRect(x + 1, y - 10, 5 + wave, 2); g.fillRect(x + 1, y - 8, 6, 1);
    g.lineStyle(1, c, a * 0.6); g.strokeEllipse(x, y, 10, 4);
  }

  /** Cosmetic life that runs on real time, so the map keeps moving while paused. */
  private livingMap() {
    const w = this.s.world, now = this.time.now / 1000;
    w.planets.forEach((p, i) => {
      const spr = this.planetSprites[i], m = META.maps[this.mapId].planets[i];
      const live = w.isLive(p.x, p.y);
      spr.setVisible(live);
      if (live) spr.setFrame(Math.floor(now / 1.4 + i * 7) % m.n);
    });
    for (const mo of this.moons) {
      const p = w.planets[mo.p], th = now * mo.speed + mo.ph;
      const x = p.x + Math.cos(th) * mo.a, y = p.y + Math.sin(th) * mo.b;
      mo.spr.setPosition(Math.round(x), Math.round(y)).setDepth(Math.sin(th) < 0 ? 2.5 : 3.5).setVisible(w.isLive(x, y));
    }
    const g = this.twinkleG; g.clear();
    this.shrineGlow(now);
    const stars = META.maps[this.mapId].stars;
    for (let i = 0; i < stars.length; i++) {
      const [x, y, c, big] = stars[i];
      // two slow, unrelated waves per star: irregular, gentle twinkling
      const v = Math.sin(now * (0.5 + (i * 37 % 23) / 23) + i * 1.7) * Math.sin(now * (0.23 + (i * 53 % 17) / 40) + i * 0.61);
      if (v > 0.55 || v < -0.75) {
        if (!w.isLive(x, y)) continue;
        if (v < 0) { g.fillStyle(0x000000, 0.6); g.fillRect(x, y, 1, 1); continue; }
        const k = (v - 0.55) / 0.45;
        g.fillStyle(0xffffff, 0.35 + k * 0.65); g.fillRect(x, y, 1, 1);
        if (big && k > 0.55) {
          const col = Phaser.Display.Color.HexStringToColor(c).color;
          g.fillStyle(col, (k - 0.55) * 1.6);
          g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1);
          if (k > 0.85) { g.fillStyle(col, (k - 0.85) * 2.5); g.fillRect(x - 2, y, 1, 1); g.fillRect(x + 2, y, 1, 1); g.fillRect(x, y - 2, 1, 1); g.fillRect(x, y + 2, 1, 1); }
        }
      }
    }
  }

  /** Smoke, embers, sparks and, when critical, a pulsing core and electrical arcs. */
  private damageFx(u: Unit, hpf: number, dt: number, t: number) {
    if (dt <= 0 || this.parts.length > 1400) return;
    const r = u.def.radius, back = u.angle + Math.PI, f = this.fxg;
    let n = (0.7 - hpf) * (9 + r * 0.9) * dt;
    for (; n > 0; n--) {
      if (Math.random() >= n) continue;
      const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.6;
      this.parts.push({ x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d, vx: Math.cos(back) * 5 + (Math.random() - 0.5) * 6, vy: Math.sin(back) * 5 + (Math.random() - 0.5) * 6,
        life: 0, max: 1.1 + Math.random() * 1.1 + r * 0.03, kind: 'smoke', size: r > 13 ? 2 : 1 });
    }
    if (hpf < 0.4) {
      if (Math.random() < dt * (3 + r * 0.25)) {
        const a = Math.random() * Math.PI * 2;
        this.parts.push({ x: u.x + Math.cos(a) * r * 0.5, y: u.y + Math.sin(a) * r * 0.5, vx: Math.cos(a) * (10 + Math.random() * 20), vy: Math.sin(a) * (10 + Math.random() * 20), life: 0, max: 0.3 + Math.random() * 0.3, kind: 'ember', size: 1 });
      }
      if (Math.random() < dt * 0.9 && this.visPoint(u.x, u.y)) {
        const spr = this.add.sprite(Math.round(u.x + (Math.random() - 0.5) * r), Math.round(u.y + (Math.random() - 0.5) * r), 'spark').setDepth(24);
        spr.play('spark'); spr.once('animationcomplete', () => spr.destroy());
      }
    }
    if (hpf < 0.2) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (6 + (0.2 - hpf) * 60));
      f.lineStyle(1, 0xff6a4a, 0.25 + pulse * 0.45); f.strokeCircle(u.x, u.y, r * 0.55 + pulse * 2);
      f.fillStyle(0xffd27a, 0.35 + pulse * 0.6); f.fillRect(Math.round(u.x) - 1, Math.round(u.y) - 1, 3, 3);
      f.fillStyle(0xffffff, pulse); f.fillRect(Math.round(u.x), Math.round(u.y), 1, 1);
      if (Math.random() < dt * 5) {
        const a = Math.random() * Math.PI * 2, pts: number[] = [];
        let x = u.x + Math.cos(a) * r * 0.3, y = u.y + Math.sin(a) * r * 0.3;
        for (let k = 0; k < 4; k++) { pts.push(x, y); x += Math.cos(a) * r * 0.25 + (Math.random() - 0.5) * 4; y += Math.sin(a) * r * 0.25 + (Math.random() - 0.5) * 4; }
        this.parts.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0.14, kind: 'arc', size: 1, pts });
      }
    }
  }

  private drawParts(dt: number) {
    const sg = this.smokeG, eg = this.emberG;
    sg.clear(); eg.clear();
    if (dt > 0) this.parts = this.parts.filter(p => (p.life += dt) < p.max);
    const drag = Math.max(0, 1 - dt * 0.9);
    for (const p of this.parts) {
      const a = p.life / p.max;
      if (p.kind === 'arc') {
        eg.lineStyle(1, 0x9de8ff, 1 - a); eg.beginPath(); eg.moveTo(p.pts![0], p.pts![1]);
        for (let k = 2; k < p.pts!.length; k += 2) eg.lineTo(p.pts![k], p.pts![k + 1]);
        eg.strokePath(); continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag;
      if (!this.visPoint(p.x, p.y)) continue;
      if (p.kind === 'smoke') {
        const sz = Math.round(p.size + a * 3);
        sg.fillStyle(a < 0.25 ? 0xc8c0cc : a < 0.6 ? 0x948c9e : 0x5e5868, 0.85 * (1 - a * 0.8));
        sg.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
      } else if (p.kind === 'ember') {
        eg.fillStyle(Math.random() < 0.5 ? 0xffd27a : 0xff7a3a, 1 - a); eg.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else {
        eg.fillStyle(p.c!, 1 - a * a); eg.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
  }

  /** The Solancy's three powers: the Calling, the cage of shards and the Reliquary's threads. */
  private solancyFx(f: Phaser.GameObjects.Graphics, t: number) {
    const w = this.s.world, S = solState(w), TAU = Math.PI * 2;
    const see = (...us: (Unit | undefined)[]) => us.some(u => u && w.visibleTo(this.me, u));   // nothing here gives away a ship our sensors can't see
    const thread = (a: Unit, b: Unit, col: number, al: number, amp: number) => {
      const n = 22, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; f.lineStyle(1, col, al); f.beginPath();
      for (let i = 0; i <= n; i++) { const k = i / n, o = Math.sin(k * 14 - t * 9) * amp * Math.sin(k * Math.PI); const x = a.x + dx * k - dy / L * o, y = a.y + dy * k + dx / L * o; i ? f.lineTo(x, y) : f.moveTo(x, y); }
      f.strokePath();
    };
    for (const c of S.calls) {
      const a = w.get(c.from), b = w.get(c.to); if (!a || !b || !see(b)) continue;
      const k = c.t / SOL.call.warn, R = b.def.radius + 9, ang = Math.atan2(b.y - a.y, b.x - a.x), d = Math.hypot(b.x - a.x, b.y - a.y);
      for (let i = 0; i < 5; i++) { const q = ((t * 0.7 + i / 5) % 1), r = 14 + q * (d - 14); f.lineStyle(q > 0.6 ? 2 : 1, 0xff82dc, 0.75 * (1 - q * 0.5)); f.beginPath(); f.arc(a.x, a.y, r, ang - 0.3, ang + 0.3); f.strokePath(); }
      f.lineStyle(1, 0xff82dc, 0.35); f.strokeCircle(b.x, b.y, R); f.lineStyle(3, Math.floor(t * 8) % 2 ? 0xffc8f0 : 0xff82dc, 1); f.beginPath(); f.arc(b.x, b.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * k); f.strokePath();
    }
    for (const q of S.turned) {
      const b = w.get(q.id), a = w.get(q.by); if (!b || !see(b)) continue; const R = b.def.radius + 7, k = Math.max(0, (q.until - t) / SOL.call.dur);
      if (a && see(a)) thread(a, b, 0xc88cff, 0.55, 5);
      f.fillStyle(0xb46aff, 0.13 + 0.05 * Math.sin(t * 6)); f.fillCircle(b.x, b.y, R); f.lineStyle(2, 0xc88cff, 0.95); f.beginPath(); f.arc(b.x, b.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * k); f.strokePath();
    }
    for (const p of S.splits) {
      const h = w.get(p.heart), L = p.shards.map(i => w.get(i)).filter((u): u is Unit => !!u), e = w.get(p.target); if (!h || !see(h, ...L)) continue;
      if (see(h)) for (const c of L) { f.lineStyle(1, 0x82f4ff, 0.16); f.lineBetween(h.x, h.y, c.x, c.y); }
      if (see(h)) { f.lineStyle(1, 0x82f4ff, 0.4 + 0.3 * Math.sin(t * 5)); f.strokeCircle(h.x, h.y, 11); }
      if (p.back || !e || L.length < 2) continue;
      if (p.caged) { f.fillStyle(0xb46aff, 0.13 + 0.04 * Math.sin(t * 7)); f.fillTriangle(L[0].x, L[0].y, L[1].x, L[1].y, L[2].x, L[2].y); }
      for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; f.lineStyle(p.caged ? 3 : 1, 0xb46aff, p.caged ? 0.45 : 0.25); f.lineBetween(a.x, a.y, b.x, b.y); if (p.caged) { f.lineStyle(1, 0xf0dcff, 0.95); f.lineBetween(a.x, a.y, b.x, b.y); } }
    }
    for (const r of S.remakes) {
      const a = w.get(r.from), b = w.get(r.to); if (!a || !b || !see(a, b)) continue; const k = r.t / SOL.remake.time;
      for (const o of [-1, 0, 1]) { const m = { x: a.x + Math.sin(a.angle) * -o * 14, y: a.y + Math.cos(a.angle) * o * 14 } as Unit; thread(m, b, o ? 0xc88cff : 0x82f4ff, 0.7, 3); }
      f.fillStyle(0xb46aff, 0.1 + 0.35 * k); f.fillCircle(b.x, b.y, b.def.radius * (0.5 + 0.7 * k)); f.lineStyle(2, 0x82f4ff, 0.9); f.beginPath(); f.arc(b.x, b.y, b.def.radius + 5, -Math.PI / 2, -Math.PI / 2 + TAU * k); f.strokePath();
    }
  }

  private bars(u: Unit, selected: boolean) {
    const f = this.fxg, w = this.s.world;
    const bw = Math.max(10, Math.min(30, u.def.radius * 1.6));
    const x = Math.round(u.x - bw / 2), y = Math.round(u.y - u.def.radius - 6);
    const rows = selected && u.def.role !== 'station' ? (u.def.energy ? 4 : 3) : 2;
    f.fillStyle(0x000000, 0.85); f.fillRect(x - 1, y - 1, bw + 2, rows + 1);
    const ms = w.maxShield(u);
    if (ms > 0) { f.fillStyle(COL.shield, 1); f.fillRect(x, y, Math.max(0, Math.round(bw * u.shield / ms)), 1); }
    const hp = u.hull / u.def.hull;
    f.fillStyle(hp < 0.35 ? COL.hullLow : COL.hull, 1); f.fillRect(x, y + 1, Math.max(1, Math.round(bw * hp)), 1);
    if (rows >= 3) { f.fillStyle(COL.crew, 1); f.fillRect(x, y + 2, Math.max(0, Math.round(bw * u.crew / u.def.crew)), 1); }
    if (rows === 4) { f.fillStyle(0xffdd55, 1); f.fillRect(x, y + 3, Math.max(0, Math.round(bw * u.energy / u.def.energy!)), 1); }
  }
}

function brackets(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, c: number) {
  const x0 = Math.round(cx - r), y0 = Math.round(cy - r), x1 = Math.round(cx + r), y1 = Math.round(cy + r), k = Math.max(2, Math.round(r / 3));
  g.lineStyle(1, c, 1);
  g.lineBetween(x0, y0, x0 + k, y0); g.lineBetween(x0, y0, x0, y0 + k);
  g.lineBetween(x1, y0, x1 - k, y0); g.lineBetween(x1, y0, x1, y0 + k);
  g.lineBetween(x0, y1, x0 + k, y1); g.lineBetween(x0, y1, x0, y1 - k);
  g.lineBetween(x1, y1, x1 - k, y1); g.lineBetween(x1, y1, x1, y1 - k);
}
/** Ships drawn as Solancy shadow ships (F11). */
const SHADE = new Set(['u_drone', 'u_watcher']);
function lerpCol(a: number, b: number, k: number) {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
function g2(f: Phaser.GameObjects.Graphics, col: number) { f.lineStyle(1, col, 0.45); }
/** A filled arrowhead at (x, y) pointing along angle a. */
function chevron(f: Phaser.GameObjects.Graphics, x: number, y: number, a: number, size: number, col: number) {
  const c = Math.cos(a), s = Math.sin(a);
  const tip = { x: x + c * size, y: y + s * size }, mid = { x: x - c * size * 0.15, y: y - s * size * 0.15 };
  const l = { x: x - c * size * 0.6 - s * size * 0.7, y: y - s * size * 0.6 + c * size * 0.7 }, r = { x: x - c * size * 0.6 + s * size * 0.7, y: y - s * size * 0.6 - c * size * 0.7 };
  f.fillStyle(0x000000, 0.6); f.fillTriangle(tip.x + c, tip.y + s, l.x, l.y, r.x, r.y);
  f.fillStyle(col, 1); f.fillTriangle(tip.x, tip.y, l.x, l.y, mid.x, mid.y); f.fillTriangle(tip.x, tip.y, mid.x, mid.y, r.x, r.y);
}
function dashedCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, n: number, rot: number) {
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2 / n) * 0.5;
    g.beginPath(); g.arc(x, y, r, a0, a1); g.strokePath();
  }
}
function dashLine(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number) {
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.floor(d / 6));
  for (let i = 0; i < n; i += 2) {
    const a = i / n, b = Math.min(1, (i + 1) / n);
    g.lineBetween(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a, x1 + (x2 - x1) * b, y1 + (y2 - y1) * b);
  }
}
function arc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, frac: number, c: number) {
  g.lineStyle(2, 0x000000, 0.6); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokePath();
  g.lineStyle(2, c, 1); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac)); g.strokePath();
}
