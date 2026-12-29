// Plays 5.04 The Tap on the Wall with real key presses: node tools/taptest.cjs (needs `npm run build:single`). SEEN=1 walks into a guard first.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); fs.mkdirSync('/tmp/ui', { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.stack.slice(0, 500))); pg.on('console', m => m.type() === 'error' && !/Fetch|ERR_FILE|Failed to load/.test(m.text()) && errs.push(m.text()));
  await pg.goto('file://' + path.join(__dirname, '..', 'dist-single', 'index.html')); await pg.waitForTimeout(1500);
  for (let i = 0; i < 8; i++) { await pg.click('#pressStart', { timeout: 800 }).catch(() => {}); if (await pg.evaluate(() => !!window.__fa)) break; }
  await pg.evaluate(() => window.__fa.campaign.startById('5.04'));
  for (let i = 0; i < 60 && !(await pg.$('#crewFrame')); i++) { await pg.evaluate(() => { document.querySelector('#story.show .skip')?.click(); }); await pg.waitForTimeout(300); }
  const f = await (await pg.$('#crewFrame')).contentFrame(); await pg.waitForTimeout(1200);
  await pg.screenshot({ path: '/tmp/ui/tap_0.png' }); if (errs.length) console.log(errs);
  await f.click('#go');
  const st = () => f.evaluate(() => { const T = window.__tap, S = T.S; return { area: S.area, x: S.x, y: S.y, cut: S.cut, talk: T.talk(), tap: T.TAP.on && T.TAP.st, pat: T.TAP.pat.join(''), seen: T.seen, done: Object.keys(S.done).join(), g: T.AREAS[S.area].npcs.filter(n => n.path0 !== undefined).map(n => [Math.round(n.x), Math.round(n.y), +Math.atan2(Math.sin(n.look || 0), Math.cos(n.look || 0)).toFixed(1), n.goLure || 0]) }; });
  let n = 0; const shot = async t => { await pg.waitForTimeout(80); await pg.screenshot({ path: `/tmp/ui/tap_${t}.png` }); };
  let sn = 0; const calm = async () => { { const s = await st(); if (s.seen > sn) { sn = s.seen; console.log('   SEEN at', JSON.stringify(s)); if (sn > 6) { console.log('giving up', errs); process.exit(1); } } } for (let i = 0; i < 60; i++) { const s = await st(); if (!s.talk) return s; await pg.keyboard.press('e'); await pg.waitForTimeout(90); } };
  const held = new Set(); const hold = async want => { for (const k of [...held]) if (!want.includes(k)) { await pg.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await pg.keyboard.down(k); held.add(k); } };
  const go = async (x, y, tol = 4) => { const a0 = (await st()).area; for (let i = 0; i < 700; i++) { const s = await calm(); if (!s || s.area !== a0) break; const dx = x - s.x, dy = y - s.y; if (Math.hypot(dx, dy) < tol) break; await hold([...(dx > 2.5 ? ['d'] : dx < -2.5 ? ['a'] : []), ...(dy > 2.5 ? ['s'] : dy < -2.5 ? ['w'] : [])]); await pg.waitForTimeout(25); } await hold([]); if (process.env.TRACE) { const s = await st(); console.log('  go', x, y, '->', Math.round(s.x), Math.round(s.y), JSON.stringify(s.g)); } };
  const until = async (fn, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await st().then(fn).catch(() => false)) return true; await pg.waitForTimeout(60); } console.log('TIMEOUT', fn.toString(), JSON.stringify(await st())); return false; };
  const tap = async name => { await pg.keyboard.press('e'); await pg.waitForTimeout(700); await shot(name); if (!(await until(s => s.tap === 'reply', 12000))) return; const p = (await st()).pat; for (const c of p) { if (c === ' ') { await pg.waitForTimeout(200); continue; } await pg.keyboard.down('e'); await pg.waitForTimeout(c === '-' ? 420 : 90); await pg.keyboard.up('e'); await pg.waitForTimeout(140); } await pg.waitForTimeout(900); };
  const log = async t => console.log(t, JSON.stringify(await st()));
  const from = process.env.FROM; if (from) await f.evaluate(k => { const T = window.__tap, A = { tun: [34, 80], dorm: [44, 200], nine: [165, 204] }; T.S.done.hello = true; if (k !== 'tun') T.S.done.gate = true; if (k === 'nine') T.S.done.nine = true; T.travel(k, ...A[k], 'e'); }, from), await pg.waitForTimeout(1200);
  if (!from) {
  await go(400, 104); if (process.env.SEEN) { await go(200, 106); await pg.waitForTimeout(1500); await shot('seen'); await calm(); await pg.waitForTimeout(1500); await log('after seen'); await go(400, 104); }
  await tap('listen'); await calm(); await log('hello');
  await until(s => s.g[0][0] < 262 && Math.abs(s.g[0][2]) > 2.5); await go(342, 106); await go(342, 129); await shot('hide0'); await until(s => s.g[0][0] < 240 && s.g[0][0] > 205 && Math.abs(s.g[0][2]) > 2.5); await go(342, 106); await go(189, 106); await go(189, 129); await shot('hide'); await until(s => s.g[0][0] > 215 && Math.abs(s.g[0][2]) < 0.6); await go(189, 106); await go(62, 100); await log('door'); await pg.keyboard.press('e'); await pg.waitForTimeout(1500);
  }
  if (!from || from === 'tun') {
  await log('tunnels'); await shot('tun'); await go(140, 82); await calm(); await go(143, 190); await until(s => s.g[2][0] > 255 && Math.abs(s.g[2][2]) < 0.5 && s.g[2][0] < 400); await go(143, 214); await go(218, 216); await go(218, 238); await shot('niche');
  await until(s => s.g[2][0] < 190 && Math.abs(s.g[2][2]) > 2.5); await go(218, 216); await go(368, 216); await go(446, 222); await go(446, 322); await calm(); await log('lower'); await go(446, 346); await go(596, 346); await go(596, 340); await tap('knock'); await log('knocked'); await go(512, 350); await go(512, 370); await shot('lure'); await until(s => s.g[3][0] > 540); await go(512, 350); await go(124, 346); await go(121, 340); await tap('friend'); await calm(); await log('gate'); await go(66, 340); await pg.keyboard.press('e'); await pg.waitForTimeout(1500); await calm();
  }
  if (from !== 'nine') {
  await log('dorm'); await shot('dorm'); await go(44, 206); await go(172, 212, 5); await until(s => s.g[0][1] < 120 && s.g[0][0] < 330 && s.g[0][0] > 80); await go(256, 210); await go(320, 210); await until(s => s.g[0][1] > 155 && s.g[0][0] < 290 && s.g[0][0] > 120); await go(372, 208); await go(372, 90); await go(352, 74); await tap('gran'); await calm(); await log('nine open'); await go(312, 72); await pg.keyboard.press('e'); await pg.waitForTimeout(1500);
  }
  await log('nine'); await shot('nine'); await go(165, 138); await pg.keyboard.press('e'); await pg.waitForTimeout(400); for (let i = 0; i < 90 && await pg.$('#crewFrame'); i++) { const q = await st().catch(() => null); if (q?.talk) await pg.keyboard.press('e'); await pg.waitForTimeout(350); if (i === 18) await shot('rec'); if (q && !q.talk && q.done.includes('rhea') && i > 20 && !n) { n = 1; await pg.waitForTimeout(4200); await shot('quake'); } }
  await pg.waitForTimeout(2500);
  await pg.screenshot({ path: '/tmp/ui/tap_end.png' });
  console.log(await pg.evaluate(() => document.getElementById('debrief')?.innerText.slice(0, 250))); console.log('ERRORS', errs); await b.close();
})();
