import Phaser from 'phaser';
import type { Session } from '../game/Session';
import type { Unit } from '../game/World';
import { WORLD, SPECIALS, MAPDATA, FOG } from '../game/data';
import { ASSETS, META } from '../assets';

const ZOOMS = [1, 1.5, 2, 3, 4];
const COL = {
  concord: 0x9db6ff, kharr: 0x7dff7a, neutral: 0xf5c77e,
  beamC: 0xff9a3c, beamCcore: 0xffe2a8, beamK: 0x6dff6d, beamKcore: 0xd8ffcc, stasis: 0x9db6ff,
  shield: 0x9db6ff, hull: 0xffb347, hullLow: 0xe8636a, crew: 0xc99cf2, select: 0xffcc66, bg: 0x000000,
};

interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'smoke' | 'ember' | 'debris' | 'arc'; size: number; c?: number; pts?: number[] }
const SHIELD_COL = [0x8cc8ff, 0x9dff8a, 0xffd27a];

interface PtrState { id: number; x: number; y: number; sx: number; sy: number; t: number; button: number; moved: boolean; touch: boolean }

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

  constructor() { super('battle'); }
  init(data: { session: Session }) { this.s = data.session; this.parts = []; this.lastWT = 0; this.sprites.clear(); this.domes = []; this.planetSprites = []; this.moons = []; this.floaterTexts = []; this.labels = []; this.status = []; this.shroudVersion = -1; this.fogTimer = 0; }

  preload() {
    this.load.image('world', ASSETS.world);
    this.load.image('world_sensor', ASSETS.world_sensor);
    for (const [k, m] of Object.entries(META.ships)) this.load.spritesheet(k, ASSETS[k], { frameWidth: m.frame, frameHeight: m.frame });
    for (const k of Object.keys(META.static)) this.load.image(k, ASSETS[k]);
    for (const [k, m] of Object.entries(META.rot)) this.load.spritesheet(k + '_rot', ASSETS[k + '_rot'], { frameWidth: m.frame, frameHeight: m.frame });
    META.planets.forEach((m, i) => this.load.spritesheet('planet' + i, ASSETS['planet' + i], { frameWidth: m.frame, frameHeight: m.frame }));
    this.load.image('moonlet_a', ASSETS.moonlet_a);
    this.load.image('moonlet_b', ASSETS.moonlet_b);
    this.load.spritesheet('boom', ASSETS.boom, { frameWidth: 26, frameHeight: 26 });
    this.load.spritesheet('spark', ASSETS.spark, { frameWidth: 8, frameHeight: 8 });
    this.load.image('dome_c', ASSETS.dome_c);
    this.load.image('dome_k', ASSETS.dome_k);
  }

  create() {
    // The map is composited on a canvas: sensor-grid look everywhere charted, the real view inside live sensor
    // range, and black where nothing has been charted yet.
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = WORLD.w; this.fogCanvas.height = WORLD.h;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogCtx.imageSmoothingEnabled = false;
    this.shroud = document.createElement('canvas');
    this.shroud.width = this.s.world.exW; this.shroud.height = this.s.world.exH;
    if (this.textures.exists('fogworld')) this.textures.remove('fogworld');
    this.fogTex = this.textures.addCanvas('fogworld', this.fogCanvas)!;
    this.add.image(0, 0, 'fogworld').setOrigin(0, 0).setDepth(0);
    this.s.fogCanvas = this.fogCanvas;
    this.refreshFog();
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
      this.planetSprites.push(this.add.sprite(Math.round(p.x), Math.round(p.y), 'planet' + i, 0).setDepth(3).setVisible(false));
      const a = p.r + 16 + i * 4;
      this.moons.push({ spr: this.add.image(0, 0, i % 2 ? 'moonlet_b' : 'moonlet_a').setVisible(false), p: i, a, b: a * 0.42, speed: (Math.PI * 2) / (38 + i * 11) * (i % 2 ? -1 : 1), ph: i * 2.1 });
    });
    for (const p of this.s.world.planets) {
      const d = this.add.image(Math.round(p.x), Math.round(p.y - p.r - 4), 'dome_c').setDepth(6).setVisible(false);
      this.domes.push(d);
      label(p.x, p.y + p.r + 8, p.name.toUpperCase());
      this.status.push(statusText(p.x, p.y + p.r + 25));
    }
    this.status.push(statusText(MAPDATA.post.x, MAPDATA.post.y + 52));
    label(MAPDATA.post.x, MAPDATA.post.y + 32, 'HELIX STATION', '#f5c77e');
    for (const c of MAPDATA.ion) label(c.x, c.y + c.r * 0.55, 'ION STORM · NO SHIELDS', '#6f8cd8');
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD.w, WORLD.h);
    cam.setBackgroundColor('#000000');
    this.zoomIdx = this.scale.width < 700 ? 0 : 2;
    cam.setZoom(ZOOMS[this.zoomIdx]);
    const b = MAPDATA.bases.concord;
    cam.centerOn(b.x + 140, b.y);
    cam.roundPixels = true;
    this.input.mouse?.disableContextMenu();
    this.input.addPointer(2);
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomStep(dy > 0 ? -1 : 1, p.x, p.y));
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.scale.on('resize', () => this.clampCam());
  }

  // ------------------------------------------------------------------ input
  private worldAt(x: number, y: number) { const p = this.cameras.main.getWorldPoint(x, y); return { x: p.x, y: p.y }; }

  zoomStep(dir: number, sx?: number, sy?: number) {
    const cam = this.cameras.main;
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
    const st = this.ptrs.get(p.id);
    this.ptrs.delete(p.id);
    this.clearLongPress();
    if (this.pinch) { if (this.ptrs.size < 2) this.pinch = null; return; }
    if (!st) return;
    if (this.box) {
      const b = this.box; this.box = null;
      const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1);
      const inBox = this.s.world.units.filter(u => u.side === 0 && (u.def.role === 'warship' || u.def.role === 'support') && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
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
      if (!pred(u) || !this.s.world.visibleTo(0, u)) continue;
      const d = Math.hypot(u.x - x, u.y - y) - u.def.radius - (u.def.role === 'fighter' ? 2 : 5);
      if (d < 0 && d < bd) { bd = d; best = u; }
    }
    return best;
  }

  tap(x: number, y: number, kind: 'touch' | 'left' | 'right', shift: boolean) {
    const s = this.s, w = s.world;
    const own = this.pick(x, y, u => u.side === 0 && u.def.role !== 'fighter' && u.def.role !== 'mine');
    const enemy = this.pick(x, y, u => u.side === 1);
    const neutral = this.pick(x, y, u => u.side === 2);
    const planetIdx = w.planets.findIndex(p => Math.hypot(p.x - x, p.y - y) < p.r + 6);
    const sel = s.ownSelected().filter(u => u.def.role !== 'station');
    // special targeting modes first
    if (s.mode === 'snare') { w.castSnare(0, x, y); s.setMode('none'); return; }
    if (s.mode === 'stasis') {
      if (enemy) {
        const casters = sel.filter(u => u.def.special === 'stasis' && u.specialCd <= 0).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        const c = casters[0];
        if (c && !w.castStasis(c, enemy)) { w.issue([c.id], { t: 'attack', id: enemy.id }); w.log('Stasis Lance: closing to range…', 'info'); }
      }
      s.setMode('none'); return;
    }
    if (s.mode.startsWith('patrol-')) { if (sel.length) w.patrol(sel.map(u => u.id), s.mode.slice(7) as 'circle' | 'square' | 'eight', x, y); s.setMode('none'); return; }
    if (s.mode === 'amove') { if (sel.length) w.issue(sel.map(u => u.id), { t: 'amove', x, y }); s.setMode('none'); return; }

    const order = () => {
      if (!sel.length) return false;
      const ids = sel.map(u => u.id);
      if (enemy) { w.issue(ids, { t: 'attack', id: enemy.id }); return true; }
      if (planetIdx >= 0 && sel.some(u => u.def.colonist) && w.planets[planetIdx].owner === 2) { w.issue(ids, { t: 'colonize', planet: planetIdx }); return true; }
      const node = w.nodes.find(n => Math.hypot(n.x - x, n.y - y) < 22);
      const freighters = sel.filter(u => u.def.cargo);
      if (node && freighters.length) { for (const f of freighters) { f.mineKind = node.kind; f.cargo = null; f.order = { t: 'mine' }; } if (freighters.length === sel.length) return true; }
      const rest = sel.filter(u => !(node && u.def.cargo));
      w.issue(rest.map(u => u.id), { t: 'move', x, y });
      return true;
    };

    if (kind === 'right') { order(); return; }
    if (own) {
      const now = this.time.now;
      if (this.lastTap.id === own.id && now - this.lastTap.t < 350) {
        // double tap/click: select all of this type in view
        const v = s.view;
        s.select(w.units.filter(u => u.side === 0 && u.def.key === own.def.key && u.x > v.x && u.x < v.x + v.w && u.y > v.y && u.y < v.y + v.h).map(u => u.id));
      } else if (shift) s.toggleSelect(own.id);
      else if (kind === 'touch' && sel.length && own.def.role === 'station') order();
      else s.select([own.id]);
      this.lastTap = { t: now, id: own.id };
      return;
    }
    if (kind === 'touch') {
      if (sel.length) { order(); return; }
      if (enemy || neutral) { s.select([(enemy || neutral)!.id]); return; }
      s.clearSelection(); return;
    }
    // left click
    if (enemy && sel.length) { order(); return; }
    if (enemy || neutral) { s.select([(enemy || neutral)!.id]); return; }
    s.clearSelection();
  }

  private onKey(e: KeyboardEvent) {
    const s = this.s;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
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
      case 'KeyP': s.togglePulse(); break;
      case 'KeyA': if (s.ownSelected().length) s.setMode('amove'); break;
      case 'KeyS': s.stop(); break;
      case 'KeyQ': s.selectArmy(); break;
      case 'KeyT': if (s.world.players[0].snareCd <= 0) s.setMode('snare'); break;
      case 'KeyL': s.setMode('stasis'); break;
      case 'KeyH': this.home(); break;
      case 'KeyB': s.dropBuoys(); break;
      case 'KeyR': if (s.ownSelected().length) s.rearm(); break;
      case 'Escape': s.mode !== 'none' ? s.setMode('none') : s.clearSelection(); break;
      case 'Equal': case 'NumpadAdd': this.zoomStep(1); break;
      case 'Minus': case 'NumpadSubtract': this.zoomStep(-1); break;
    }
  }
  home() { const b = this.s.world.starbase(0); if (b) this.cameras.main.centerOn(b.x + 100, b.y); }

  // ------------------------------------------------------------------ frame
  update(_time: number, delta: number) {
    const s = this.s, w = s.world;
    s.tick(delta / 1000);
    const cam = this.cameras.main;
    if (s.requestCamera) { cam.centerOn(s.requestCamera.x, s.requestCamera.y); s.requestCamera = null; }
    if (s.requestZoom !== null) { this.zoomStep(s.requestZoom); s.requestZoom = null; }
    const pan = 420 * delta / 1000 / cam.zoom;
    if (this.keys.LEFT.isDown) cam.scrollX -= pan;
    if (this.keys.RIGHT.isDown) cam.scrollX += pan;
    if (this.keys.UP.isDown) cam.scrollY -= pan;
    if (this.keys.DOWN.isDown) cam.scrollY += pan;
    const wv = cam.worldView;
    s.view = { x: wv.x, y: wv.y, w: wv.width, h: wv.height, zoom: cam.zoom };
    this.fogTimer -= delta / 1000;
    if (this.fogTimer <= 0) { this.fogTimer = 0.15; this.refreshFog(); }
    this.draw();
  }

  /** Composite the map: sensor grid where charted, real space where live, black where uncharted. */
  private refreshFog() {
    const w = this.s.world, ctx = this.fogCtx;
    const real = this.textures.get('world').getSourceImage() as HTMLImageElement;
    const grid = this.textures.get('world_sensor').getSourceImage() as HTMLImageElement;
    ctx.drawImage(grid, 0, 0);
    const cs = w.liveCircles;
    if (cs.length) {
      ctx.save();
      ctx.beginPath();
      for (const c of cs) { ctx.moveTo(c.x + c.r, c.y); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); }
      ctx.clip();
      ctx.drawImage(real, 0, 0);
      ctx.restore();
      // dotted sensor perimeter: only the outer edge of the combined sensor bubble
      ctx.fillStyle = 'rgba(120, 220, 255, 0.6)';
      for (const c of cs) {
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
      const dome = this.domes[i];
      if (!w.isExplored(p.x, p.y)) { dome.setVisible(false); this.status[i].setVisible(false); return; }
      // takeover / settling progress, drawn on the planet itself
      let lab = '', frac = 0, col = COL.concord;
      if (p.capture) {
        frac = p.capture.t / 20; col = p.capture.side === 0 ? COL.concord : COL.kharr;
        lab = p.capture.side === 0 ? (p.owner === 1 ? 'LIBERATING' : 'CAPTURING') : 'KHARR INVASION';
        g.lineStyle(2, col, Math.floor(t * 4) % 2 ? 0.9 : 0.35); g.strokeCircle(p.x, p.y, p.r + 2);
      } else {
        const c = w.units.find(u => u.order.t === 'colonize' && u.order.planet === i && u.colonizeTimer > 0);
        if (c && (c.side === 0 || w.visibleTo(0, c))) { frac = c.colonizeTimer / 4; col = c.side === 0 ? COL.concord : COL.kharr; lab = c.side === 0 ? 'SETTLING' : 'KHARR SETTLING'; }
      }
      this.statusBar(this.status[i], p.x, p.y + p.r + 20, lab, frac, col);
      if (p.owner !== 2) {
        dome.setTexture(p.owner === 0 ? 'dome_c' : 'dome_k').setVisible(true);
        g.lineStyle(1, p.owner === 0 ? COL.concord : COL.kharr, 0.6);
        dashedCircle(g, p.x, p.y, p.r + 5, 24, t * 0.1);
      } else dome.setVisible(false);
      if (p.capture) arc(g, p.x, p.y, p.r + 9, p.capture.t / 20, p.capture.side === 0 ? COL.concord : COL.kharr);
    });
    // markers
    for (const m of w.fx.markers) {
      const a = (t - m.t) / 0.8;
      if (m.kind === 'snare') { g.lineStyle(2, COL.stasis, 1 - a); g.strokeCircle(m.x, m.y, SPECIALS.snare.radius * (0.4 + a * 0.6)); continue; }
      g.lineStyle(1, m.kind === 'attack' ? 0xe8636a : COL.select, 1 - a);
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
    if (s.mode === 'snare') { g.lineStyle(1, COL.stasis, 0.9); dashedCircle(g, this.hover.x, this.hover.y, SPECIALS.snare.radius, 28, t * 0.3); }
    if (s.mode === 'stasis') for (const u of s.ownSelected()) if (u.def.special === 'stasis') { g.lineStyle(1, COL.stasis, 0.5); dashedCircle(g, u.x, u.y, SPECIALS.stasis.range, 32, 0); }

    // units
    const alive = new Set<number>();
    for (const u of w.units) {
      alive.add(u.id);
      let spr = this.sprites.get(u.id);
      if (!spr) {
        spr = u.def.role === 'station' ? (META.rot[u.def.sprite] ? this.add.sprite(u.x, u.y, u.def.sprite + '_rot', 0) : this.add.image(u.x, u.y, u.def.sprite)) : this.add.sprite(u.x, u.y, u.def.sprite, 0);
        spr.setDepth(u.def.role === 'station' ? 8 : u.def.role === 'fighter' ? 12 : 10);
        this.sprites.set(u.id, spr);
      }
      const live = u.side === 0 || (u.def.role === 'station' ? w.isLive(u.x, u.y) : w.visibleTo(0, u));
      const ghost = !live && u.def.role === 'station' && w.isExplored(u.x, u.y);
      spr.setVisible(live || ghost);
      if (u.def.key === 'n_post') {
        const ps = this.status[this.status.length - 1];
        if (u.capture && (live || ghost)) this.statusBar(ps, u.x, u.y + 40, u.capture.side === 0 ? 'SEIZING HELIX' : 'KHARR SEIZING HELIX', u.capture.t / 12, u.capture.side === 0 ? COL.concord : COL.kharr);
        else ps.setVisible(false);
      }
      if (!live && !ghost) continue;
      spr.setPosition(Math.round(u.x), Math.round(u.y));
      spr.setAlpha(ghost ? 0.5 : 1);
      if (ghost) {
        const ks = w.knownSide.get(u.id) ?? u.side;
        spr.setTint(ks === 1 ? 0xffb040 : ks === 0 ? 0x9db6ff : 0xf5c77e);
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
        if (s.selected.has(u.id)) { f.lineStyle(1, 0x8ce0ff, 0.4); dashedCircle(f, u.x, u.y, u.def.sensor, 40, t * 0.2); }
        continue;
      }
      if (u.def.role === 'station' && spr instanceof Phaser.GameObjects.Sprite) {
        const m = META.rot[u.def.sprite];
        if (m) spr.setFrame(Math.floor(this.time.now / 1000 / (u.def.key === 'n_post' ? 1.1 : 1.6) + u.id) % m.n);
      } else if (spr instanceof Phaser.GameObjects.Sprite) {
        const fr = ((Math.round(u.angle / (Math.PI * 2 / 16)) % 16) + 16) % 16;
        spr.setFrame(fr);
      }
      const frozen = w.isFrozen(u);
      const hpf = u.hull / u.def.hull;
      const big = u.def.role === 'warship' || u.def.role === 'support' || u.def.role === 'station';
      if (frozen) spr.setTint(Math.floor(t * 8) % 2 ? 0x9db6ff : 0xc8d8ff);
      else if (u.disabled) spr.setTint(0x6a6a6a);
      else if (big && hpf < 0.2 && Math.sin(t * (6 + (0.2 - hpf) * 60)) > 0.25) spr.setTint(0xff7a5a);
      else spr.clearTint();
      if (big && hpf < 0.7) this.damageFx(u, hpf, wdt, t);
      if (u.def.key === 'k_dread' && u.wcd[0] < 1.5 && u.energy >= 28) {
        const k = 1 - u.wcd[0] / 1.5, mx = u.x + Math.cos(u.angle) * u.def.radius * 1.08, my = u.y + Math.sin(u.angle) * u.def.radius * 1.08;
        f.fillStyle(0x7dff7a, 0.25 + 0.35 * k * (Math.floor(t * 10) % 2)); f.fillCircle(mx, my, 2 + k * 3);
        f.fillStyle(0xe8ffd8, 0.5 + 0.5 * k); f.fillRect(Math.round(mx) - 1, Math.round(my) - 1, 2, 2);
      }
      if (u.def.key === 'n_post') {
        const c = u.side === 0 ? COL.concord : u.side === 1 ? COL.kharr : COL.neutral;
        g.lineStyle(1, c, 0.7); dashedCircle(g, u.x, u.y, u.def.radius + 8, 20, -t * 0.15);
        if (u.capture) arc(g, u.x, u.y, u.def.radius + 12, u.capture.t / 12, u.capture.side === 0 ? COL.concord : COL.kharr);
      }
      if (frozen) { f.lineStyle(1, COL.stasis, 0.8); f.strokeCircle(Math.round(u.x), Math.round(u.y), u.def.radius + 3); }
      const selected = s.selected.has(u.id);
      if (selected) brackets(f, u.x, u.y, u.def.radius + 3, u.side === 0 ? COL.select : u.side === 1 ? 0xe8636a : COL.neutral);
      const dmg = u.hull < u.def.hull - 0.5 || u.shield < w.maxShield(u) - 0.5;
      if ((selected || dmg) && u.def.role !== 'fighter') this.bars(u, selected);
      if (u.cargo && selected) { f.fillStyle(u.cargo.kind === 'lumen' ? 0x8ce0ff : 0xd8b878, 1); f.fillRect(Math.round(u.x) + u.def.radius, Math.round(u.y) - 2, 2, 2); }
    }
    for (const [id, spr] of this.sprites) if (!alive.has(id)) { spr.destroy(); this.sprites.delete(id); }

    // beams
    for (const b of w.fx.beams) {
      const v1 = this.visPoint(b.x1, b.y1), v2 = this.visPoint(b.x2, b.y2);
      if (!v1 && !v2) continue;
      const a = 1 - (t - b.t) / 0.18;
      const [outer, core] = b.side === 0 ? [COL.beamC, COL.beamCcore] : b.side === 1 ? [COL.beamK, COL.beamKcore] : [COL.stasis, 0xffffff];
      f.lineStyle(2, outer, 0.55 * a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
      f.lineStyle(1, core, a); f.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
    // shield hits: the whole bubble flashes in the faction's shield colour, brightest where the shot landed
    for (const h of w.fx.shieldHits) {
      const u = w.get(h.id); if (!u || !w.visibleTo(0, u)) continue;
      const sc = SHIELD_COL[u.side], R = u.def.radius + 3;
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
      f.lineStyle(2, sh.kind === 'blast' ? 0x7dff7a : 0xfff0c0, a); f.strokeCircle(sh.x, sh.y, sh.r);
      f.lineStyle(1, sh.kind === 'blast' ? 0x2a8a3a : 0xff9e5e, a * 0.8); f.strokeCircle(sh.x, sh.y, sh.r * 0.82);
    }
    for (const p of w.projectiles) {
      if (!this.visPoint(p.x, p.y)) continue;
      const tg = w.get(p.target);
      if (p.kind === 'blast') {
        const k = Math.floor(t * 12) % 2;
        f.fillStyle(0x7dff7a, 0.3); f.fillCircle(p.x, p.y, 5 + k);
        f.fillStyle(0xc8ffb8, 0.95); f.fillCircle(p.x, p.y, 3);
        f.fillStyle(0xffffff, 1); f.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
      } else if (p.kind === 'torp') {
        const c = p.side === 0 ? 0xff6a3c : 0x7dff6a;
        f.fillStyle(c, 0.5); f.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 3); f.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 2, 3, 5);
        f.fillStyle(0xffffff, 1); f.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      } else if (tg) {
        const ang = Math.atan2(tg.y - p.y, tg.x - p.x);
        f.lineStyle(1, p.side === 0 ? 0xffc070 : 0x8dff7a, 1);
        f.lineBetween(p.x, p.y, p.x - Math.cos(ang) * 3, p.y - Math.sin(ang) * 3);
      }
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

  /** Cosmetic life that runs on real time, so the map keeps moving while paused. */
  private livingMap() {
    const w = this.s.world, now = this.time.now / 1000;
    w.planets.forEach((p, i) => {
      const spr = this.planetSprites[i], m = META.planets[i];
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
    const stars = META.stars;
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
