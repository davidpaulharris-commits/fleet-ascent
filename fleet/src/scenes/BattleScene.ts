import Phaser from 'phaser';
import type { Session } from '../game/Session';
import type { Unit } from '../game/World';
import { WORLD, SPECIALS, MAPDATA } from '../game/data';
import { ASSETS, META } from '../assets';

const ZOOMS = [1, 1.5, 2, 3, 4];
const COL = {
  concord: 0x9db6ff, kharr: 0x7dff7a, neutral: 0xf5c77e,
  beamC: 0xff9a3c, beamCcore: 0xffe2a8, beamK: 0x6dff6d, beamKcore: 0xd8ffcc, stasis: 0x9db6ff,
  shield: 0x9db6ff, hull: 0xffb347, hullLow: 0xe8636a, crew: 0xc99cf2, select: 0xffcc66, bg: 0x000000,
};

interface PtrState { id: number; x: number; y: number; sx: number; sy: number; t: number; button: number; moved: boolean; touch: boolean }

export class BattleScene extends Phaser.Scene {
  s!: Session;
  sprites = new Map<number, Phaser.GameObjects.Sprite | Phaser.GameObjects.Image>();
  g!: Phaser.GameObjects.Graphics;      // under units (rings, markers)
  fxg!: Phaser.GameObjects.Graphics;    // over units (beams, bars)
  domes: Phaser.GameObjects.Image[] = [];
  seenBooms = new WeakSet<object>();
  seenSparks = new WeakSet<object>();
  floaterTexts: { obj: object; text: Phaser.GameObjects.Text }[] = [];
  zoomIdx = 2;
  ptrs = new Map<number, PtrState>();
  box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  longPress: number | null = null;
  pinch: { d: number; zoom: number } | null = null;
  lastTap = { t: 0, id: -1 };
  hover = { x: 0, y: 0 };
  keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() { super('battle'); }
  init(data: { session: Session }) { this.s = data.session; this.sprites.clear(); this.domes = []; this.floaterTexts = []; }

  preload() {
    this.load.image('world', ASSETS.world);
    for (const [k, m] of Object.entries(META.ships)) this.load.spritesheet(k, ASSETS[k], { frameWidth: m.frame, frameHeight: m.frame });
    for (const k of Object.keys(META.static)) this.load.image(k, ASSETS[k]);
    this.load.spritesheet('boom', ASSETS.boom, { frameWidth: 26, frameHeight: 26 });
    this.load.spritesheet('spark', ASSETS.spark, { frameWidth: 8, frameHeight: 8 });
    this.load.image('dome_c', ASSETS.dome_c);
    this.load.image('dome_k', ASSETS.dome_k);
  }

  create() {
    this.add.image(0, 0, 'world').setOrigin(0, 0).setDepth(0);
    this.g = this.add.graphics().setDepth(5);
    this.fxg = this.add.graphics().setDepth(20);
    if (!this.anims.exists('boom')) {
      this.anims.create({ key: 'boom', frames: this.anims.generateFrameNumbers('boom', { start: 0, end: 6 }), frameRate: 12 });
      this.anims.create({ key: 'spark', frames: this.anims.generateFrameNumbers('spark', { start: 0, end: 4 }), frameRate: 16 });
    }
    const label = (x: number, y: number, txt: string, color = '#9db6ff') =>
      this.add.text(Math.round(x), Math.round(y), txt, { fontFamily: '"Jersey 10"', fontSize: '10px', color, resolution: 4 }).setOrigin(0.5, 0).setDepth(4).setAlpha(0.85);
    for (const p of this.s.world.planets) {
      const d = this.add.image(Math.round(p.x), Math.round(p.y - p.r - 4), 'dome_c').setDepth(6).setVisible(false);
      this.domes.push(d);
      label(p.x, p.y + p.r + 8, p.name.toUpperCase());
    }
    label(MAPDATA.post.x, MAPDATA.post.y + 32, 'TRADING POST', '#f5c77e');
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
      const inBox = this.s.world.units.filter(u => u.side === 0 && u.def.role !== 'fighter' && u.def.role !== 'station' && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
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
    const own = this.pick(x, y, u => u.side === 0 && u.def.role !== 'fighter');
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
    switch (e.code) {
      case 'Space': e.preventDefault(); s.togglePause(); break;
      case 'Digit1': s.setSpeed(1); break;
      case 'Digit2': s.setSpeed(2); break;
      case 'Digit3': s.setSpeed(4); break;
      case 'KeyP': s.togglePulse(); break;
      case 'KeyA': if (s.ownSelected().length) s.setMode('amove'); break;
      case 'KeyS': s.stop(); break;
      case 'KeyQ': s.selectArmy(); break;
      case 'KeyT': if (s.world.players[0].snareCd <= 0) s.setMode('snare'); break;
      case 'KeyL': s.setMode('stasis'); break;
      case 'KeyH': this.home(); break;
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
    this.draw();
  }

  private draw() {
    const s = this.s, w = s.world, g = this.g, f = this.fxg, t = w.time;
    g.clear(); f.clear();
    // planets: ownership ring + capture meter
    w.planets.forEach((p, i) => {
      const dome = this.domes[i];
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
    // mode previews
    if (s.mode === 'snare') { g.lineStyle(1, COL.stasis, 0.9); dashedCircle(g, this.hover.x, this.hover.y, SPECIALS.snare.radius, 28, t * 0.3); }
    if (s.mode === 'stasis') for (const u of s.ownSelected()) if (u.def.special === 'stasis') { g.lineStyle(1, COL.stasis, 0.5); dashedCircle(g, u.x, u.y, SPECIALS.stasis.range, 32, 0); }

    // units
    const alive = new Set<number>();
    for (const u of w.units) {
      alive.add(u.id);
      let spr = this.sprites.get(u.id);
      if (!spr) {
        spr = u.def.role === 'station' ? this.add.image(u.x, u.y, u.def.sprite) : this.add.sprite(u.x, u.y, u.def.sprite, 0);
        spr.setDepth(u.def.role === 'station' ? 8 : u.def.role === 'fighter' ? 12 : 10);
        this.sprites.set(u.id, spr);
      }
      if (u.def.key === 'n_post') {
        const key = u.side === 0 ? 'n_post' : 'n_post';
        spr.setTexture(key);
      }
      const vis = w.visibleTo(0, u);
      spr.setVisible(vis);
      if (!vis) continue;
      spr.setPosition(Math.round(u.x), Math.round(u.y));
      if (spr instanceof Phaser.GameObjects.Sprite) {
        const fr = ((Math.round(u.angle / (Math.PI * 2 / 16)) % 16) + 16) % 16;
        spr.setFrame(fr);
      }
      const frozen = w.isFrozen(u);
      if (frozen) spr.setTint(Math.floor(t * 8) % 2 ? 0x9db6ff : 0xc8d8ff);
      else if (u.disabled) spr.setTint(0x6a6a6a);
      else spr.clearTint();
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
    for (const h of w.fx.shieldHits) {
      const u = w.get(h.id); if (!u || !w.visibleTo(0, u)) continue;
      const a = 1 - (t - h.t) / 0.25;
      f.lineStyle(1, COL.shield, a);
      f.beginPath(); f.arc(u.x, u.y, u.def.radius + 3, h.ang - 0.7, h.ang + 0.7); f.strokePath();
    }
    for (const p of w.projectiles) {
      if (!this.visPoint(p.x, p.y)) continue;
      const tg = w.get(p.target);
      if (p.kind === 'torp') {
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
    if (this.box) {
      const b = this.box;
      f.lineStyle(1, COL.select, 0.9);
      f.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0));
      f.fillStyle(COL.select, 0.08);
      f.fillRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0));
    }
  }

  private visPoint(x: number, y: number) {
    const w = this.s.world;
    for (const u of w.units) if (u.side === 0 && Math.hypot(u.x - x, u.y - y) < u.def.sensor) return true;
    for (const p of w.planets) if (p.owner === 0 && Math.hypot(p.x - x, p.y - y) < 170) return true;
    return false;
  }

  private bars(u: Unit, selected: boolean) {
    const f = this.fxg, w = this.s.world;
    const bw = Math.max(10, Math.min(30, u.def.radius * 1.6));
    const x = Math.round(u.x - bw / 2), y = Math.round(u.y - u.def.radius - 6);
    const rows = selected && u.def.role !== 'station' ? 3 : 2;
    f.fillStyle(0x000000, 0.85); f.fillRect(x - 1, y - 1, bw + 2, rows + 1);
    const ms = w.maxShield(u);
    if (ms > 0) { f.fillStyle(COL.shield, 1); f.fillRect(x, y, Math.max(0, Math.round(bw * u.shield / ms)), 1); }
    const hp = u.hull / u.def.hull;
    f.fillStyle(hp < 0.35 ? COL.hullLow : COL.hull, 1); f.fillRect(x, y + 1, Math.max(1, Math.round(bw * hp)), 1);
    if (rows === 3) { f.fillStyle(COL.crew, 1); f.fillRect(x, y + 2, Math.max(0, Math.round(bw * u.crew / u.def.crew)), 1); }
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
function arc(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, frac: number, c: number) {
  g.lineStyle(2, 0x000000, 0.6); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokePath();
  g.lineStyle(2, c, 1); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac)); g.strokePath();
}
