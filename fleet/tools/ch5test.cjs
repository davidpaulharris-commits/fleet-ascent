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
        return { t: Math.round(w.time), objs: d.objs.map(o => o.state[0] + ':' + o.id + (o.count ? '(' + o.count + ')' : '')).join(' '), end: !!deb?.classList.contains('show') && deb.innerText.slice(0, 260) };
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
