// Drives the Chapter 5 missions headless: node tools/ch5test.cjs 5.01 5.02 ... (needs `npm run build:single` first).
// Each entry nudges the player's ships along the way a player would; MAXT = seconds of real time per mission, SHOTS=1 saves pictures.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const URL = 'file://' + path.join(__dirname, '..', 'dist-single', 'index.html'), OUT = '/tmp/ui'; fs.mkdirSync(OUT, { recursive: true });
const CHEAT = {
  '5.01': `
    const b = me.find(u => u.def.role === 'warship' && u.id === d.flags.blade); if (!b) return;
    const go = (x, y) => { if (Math.hypot(b.x - x, b.y - y) > 14) b.order = { t: 'move', x, y }; };
    const cur = d.objs.filter(o => o.state === 'active' && !o.optional).pop(); if (!cur) return;
    const c = document.querySelector('#mChoice .q span'); if (c) { const q = c.textContent, R = { cargo: 'Turnips', 'home port': 'Vesta Rock', 'how many crew': 'Four', late: 'A cracked pump', built: '2180' }; const k = Object.keys(R).find(k => q.includes(k)); const bad = window.WRONG; [...document.querySelectorAll('#mChoice button')].find(x => x.textContent.includes(R[k]) !== !!bad)?.click(); }
    if (cur.id === 'copy') { const u = w.get(d.flags.donor); go(u.x + 50, u.y); }
    else if (cur.id === 'join' || cur.id === 'place') { const m = d.getMark('slot'); if (m && Math.hypot(b.x - m.x, b.y - m.y) > 50) b.order = { t: 'move', x: m.x - 20, y: m.y }; }
    else if (cur.id === 'lift') { const u = w.get(d.getMark('lift')?.unit); if (u) go(u.x + 20, u.y + 45); }
    else if (cur.id === 'home') go(210, 190);`,
  '5.02': `
    const h = w.get(d.flags.hearth), res = w.units.find(u => u.name === 'UESC Resolute'), pod = w.units.find(u => !u.dead && u.def.key === 'c_pod');
    const g = me.filter(u => u.def.role === 'warship');
    if (d.objs.find(o => o.id === 'stop')?.state === 'active') for (const u of g) u.order = { t: 'attack', id: h.id };
    else g.forEach((u, i) => { if (pod && i === 0) u.order = { t: 'move', x: pod.x + 10, y: pod.y }; else if (res) { if (u.order.t !== 'attack') u.order = { t: 'attack', id: (w.units.find(x => x.name === 'UESC ' + ['Sabre', 'Arrow'][i % 2]) || res).id }; } });`,
  '5.03': `
    window.__faPower?.('scanner', window.SCAN ?? 45);
    const b = w.get(d.flags.blade), f = w.units.filter(u => !u.dead && u.side === 1 && u.ship);
    if (d.objs.find(o => o.id === 'out')?.state === 'active') b.order = { t: 'move', x: 150, y: 170 };
    else for (const u of me.filter(u => u.def.role === 'warship')) { const t = f.filter(x => x.def.key === 's_hulk')[0] || f.sort((p, q) => Math.hypot(p.x - 1100, p.y - 700) - Math.hypot(q.x - 1100, q.y - 700))[0]; if (t && u.order.t !== 'attack' && Math.hypot(t.x - 1100, t.y - 700) < 700) u.order = { t: 'attack', id: t.id }; }`,
  // older missions whose ships changed in v1.04: only a check that they start, spawn and run
  '1.01': `for (const u of w.units.filter(u => !u.dead && w.hostile(0, u.side))) if (w.time > 20) w.damage(u, 30, me[0]); const h = w.units.find(u => u.name === 'Hearthlight'); if (h) h.hull = h.def.hull;`,
  // an autopilot: looks a second or two ahead along each heading and takes the clearest one towards the goal
  '5.05': `
    if (window.__auto) return; window.__auto = setInterval(() => {
      const f = window.__faFly, d = window.__fa.campaign.dir; if (!f || !d || d.over) return; const q = f.state, ws = window.__fa.session.world; if (ws.paused) return;
      const m = d.s.marks.find(m => m.id === 'go' || m.id === 'relay'); f.keys.clear(); if (!m) return;
      let gx = m.x, gy = m.y; if (q.leg === 1 && q.y < 700 && q.x > 3300) { gx = 3420; gy = 900; } if (q.leg === 2 && q.x < 330 && q.y < 1300) { gx = 170; gy = 1500; } if (q.leg === 0 && q.x < 3200) gy = 300; if (q.leg === 1 && q.x > 350 && q.y > 700) gy = 900; if (q.leg === 2 && q.x > 330 && q.x < 3000) gy = 1500;
      const g = Math.atan2(gy - q.y, gx - q.x); let best = null;
      const near = q.rocks.filter(r => Math.hypot(r.x - q.x, r.y - q.y) < 330);
      for (const v of [100, 60, 12]) for (let i = -12; i <= 12; i++) { const a = g + i * 0.2; let c = 0, da = Math.abs(Math.atan2(Math.sin(a - q.head), Math.cos(a - q.head)));
        for (let t = 0.2; t < 2.4; t += 0.2) { const k = Math.max(0, t - da / 3), x = q.x + Math.cos(a) * v * k + q.vx * Math.min(t, 0.4), y = q.y + Math.sin(a) * v * k + q.vy * Math.min(t, 0.4);
          for (const w of [604, 1204]) if (Math.abs(y - w) < 32 && !(w === 604 ? x > 3285 : x < 330)) c += 6 / t;
          for (const r of near) { let rx = r.x + (r.vx || 0) * t, ry = r.y + (r.vy || 0) * t; if (r.ring) { rx = r.ring.cx + Math.cos(r.ring.ph + r.ring.w * t) * r.ring.R; ry = r.ring.cy + Math.sin(r.ring.ph + r.ring.w * t) * r.ring.R; } const D = Math.hypot(rx - x, ry - y) - r.r - 9; if (D < 0) c += 9 / t; else if (D < 12) c += (1 - D / 12) * 1.2 / t; }
          for (const h of q.hunters) if (!h.wreck) { const D = Math.hypot(h.x - x, h.y - y); if (D < 240) c += (1 - D / 240) * 0.5; } }
        c += Math.abs(i) * 0.16 + (100 - v) * 0.012 + da * 0.1; if (!best || c < best.c) best = { c, a, v }; }
      const da = Math.atan2(Math.sin(best.a - q.head), Math.cos(best.a - q.head)), sp = Math.hypot(q.vx, q.vy);
      if (da > 0.07) f.keys.add('right'); if (da < -0.07) f.keys.add('left'); if (Math.abs(da) < 0.7 && sp < best.v) f.keys.add('up'); if (sp > best.v + 25) f.keys.add('down');
    }, 16);`,
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  for (const mid of process.argv.slice(2)) {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
    pg.on('console', m => m.type() === 'error' && errors.push(m.text())); pg.on('pageerror', e => errors.push('PAGE ' + e.stack?.slice(0, 400)));
    await pg.goto(URL); await pg.waitForTimeout(1500);
    for (let i = 0; i < 8; i++) { await pg.click('#pressStart', { timeout: 800 }).catch(() => {}); if (await pg.evaluate(() => !!window.__fa)) break; }
    await pg.waitForTimeout(500);
    await pg.evaluate(([m, wr, sc, df]) => { window.WRONG = wr; if (sc) window.SCAN = sc; window.__fa.campaign.startById(m); }, [mid, !!process.env.WRONG, +(process.env.SCAN || 0), 0]);
    await pg.waitForTimeout(2500);
    const t0 = Date.now(), MAX = 1000 * (process.env.MAXT || 240); let st = {}, last = '', n = 0, nt = +(process.env.EVERY || 45);
    while (Date.now() - t0 < MAX) {
      st = await pg.evaluate(([cheat, sp]) => {
        const s = window.__fa.session, d = window.__fa.campaign.dir; if (!s || !d) return { wait: 1 };
        s.speed = sp; for (let i = 0; i < 2; i++) document.getElementById('mComms')?.click();
        const sk = document.querySelector('.m-skip'); if (sk && document.body.classList.contains('cine')) sk.click();
        document.querySelector('#story.show .skip')?.click();
        const w = s.world, me = w.units.filter(u => !u.dead && u.side === 0);
        try { new Function('w', 's', 'd', 'me', cheat)(w, s, d, me); } catch (e) { return { err: String(e) }; }
        const deb = document.getElementById('debrief');
        return { t: Math.round(w.time), fly: window.__faFly ? [Math.round(window.__faFly.state.x), Math.round(window.__faFly.state.y), window.__faFly.state.knocks].join() : undefined, objs: d.objs.map(o => o.state[0] + ':' + o.id + (o.count ? '(' + o.count + ')' : '')).join(' '), end: !!deb?.classList.contains('show') && deb.innerText.slice(0, 260) };
      }, [CHEAT[mid] || '', +(process.env.SPEED || 8)]);
      if (st.err) { console.log(mid, st); break; }
      if (st.objs !== last && process.env.LOG) { console.log('  t', st.t, st.objs); last = st.objs; }
      if (process.env.SHOTS && st.t > nt * (n + 1)) await pg.screenshot({ path: `${OUT}/${mid}_${++n}.png` });
      if (st.end) break;
      await pg.waitForTimeout(120);
    }
    await pg.screenshot({ path: `${OUT}/${mid}_end.png` });
    console.log(mid, JSON.stringify(st)); console.log('  ERRORS', errors.filter(e => !/favicon|ERR_FILE|Failed to load/.test(e)).slice(0, 6));
    await pg.context().close();
  }
  await b.close();
})();
