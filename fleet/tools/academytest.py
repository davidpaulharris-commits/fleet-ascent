"""Headless run of the Fleet Academy missions (A.1-A.3): start each one, skip the talk, do each training step with
test cheats (teleports, spawned mines and buoys, instant kills), and report whether it reaches the debrief, plus console
errors. Checks the scripts never stall. python3 tools/academytest.py A.1 A.2 A.3"""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright
URL = (pathlib.Path(__file__).resolve().parent.parent / "dist-single" / "index.html").as_uri()
OUT = "/tmp/ui"; pathlib.Path(OUT).mkdir(exist_ok=True)
COMMON = """
  const act = (id) => d.objs.some(o => o.id === id && o.state === 'active');
  const kill = () => { if (!me[0]) return; for (const u of w.units.filter(u => !u.dead && u.side === 1)) w.damage(u, 30, me[0]); };
  const at = (u, x, y) => { if (u) { u.x = x; u.y = y; u.order = { t: 'idle' }; u.anchorX = x; u.anchorY = y; } };
  s.zoomPresses.in++; s.zoomPresses.out++; s.view.x += (w.time % 4 < 2 ? 60 : -60);
"""
CHEAT = {
  "A.1": COMMON + """
    const k = w.units.find(u => !u.dead && u.name === 'UESC Kestrel');
    if (k) { s.selected.add(k.id); k.hull = k.def.hull; }
    if (act('fly')) at(k, 1160, 650);
    if (act('tgt') || act('modes') || act('ex') || (act('patrol') && d.objs.find(o=>o.id==='patrol').state==='done')) kill();
    if (act('trial')) {
      const g = d.marks ? null : null;
      k.power = 'speed';
      const ga = s.marks.find(m => m.id === 'gA'), gb = s.marks.find(m => m.id === 'gB');
      if (ga && gb) { const dA = Math.hypot(k.x - ga.x, k.y - ga.y), dB = Math.hypot(k.x - gb.x, k.y - gb.y);
        if (!window.__tr) window.__tr = 0; window.__tr++;
        const seq = [ga, gb, ga, gb, ga, gb]; const i = Math.floor(window.__tr / 6) % seq.length; at(k, seq[i].x, seq[i].y); }
    }
    if (act('modes')) { k.power = w.units.some(u => !u.dead && u.def.key === 't_barge') ? 'attack' : 'defend'; }
    if (act('patrol') && k.order.t !== 'patrol') s.send({ c: 'patrol', ids: [k.id], shape: 'circle', x: 1900, y: 1020 });
    if (!act('patrol')) kill();
    if (act('group')) { const ws = me.filter(u => u.def.role === 'warship'); s.groups.set(1, ws.map(u => u.id)); }
  """,
  "1.01": COMMON + """
    const r = w.units.find(u => !u.dead && u.name === 'UESC Resolute'), hl = w.units.find(u => !u.dead && u.name === 'Hearthlight');
    if (r) r.hull = r.def.hull;
    if (act('beacon')) at(r, 1800, 640);
    const mg = w.units.find(u => !u.dead && u.name === 'Magpie');
    if (act('nav') && mg) at(r, mg.x, mg.y - 115);
    const cf = document.getElementById('crewFrame'); if (cf && cf.contentDocument && cf.contentDocument.getElementById('quit')) { window.__walked = (window.__walked || 0) + 1; cf.contentDocument.getElementById('quit').click(); }   // the on-foot walk (v0.26.12): skip it
    if (act('board') && r && mg && r.order.t !== 'transfer') s.send({ c: 'issue', ids: [r.id], order: { t: 'transfer', id: mg.id } });   // the real Beam crew order
    kill(); for (const u of w.units.filter(u => !u.dead && u.side === 1)) { if (w.time > 3) { u.frozenUntil = w.time + 3; } }
    if (act('escort') && hl) { hl.hull = hl.def.hull; if (hl.side === 0) hl.order = { t: 'move', x: 330, y: 700 }; hl.x += (330 - hl.x) * 0.05; hl.y += (700 - hl.y) * 0.05; }
  """,
  "A.2": COMMON + """
    const byName = (n) => w.units.find(u => !u.dead && u.name === n);
    const k = byName('UESC Kestrel'), b = byName('UESC Bastion'), q = byName('UESC Quill'), sat = byName('Comsat Tellus-4');
    if (act('board1') && k && b && k.order.t !== 'transfer') s.send({ c: 'issue', ids: [k.id], order: { t: 'transfer', id: b.id } });   // the real order, as a click in Beam crew mode sends it
    if (act('mines')) for (const m of s.marks.filter(m => m.id.startsWith('mk'))) if (!w.units.some(u => !u.dead && u.def.role === 'mine' && Math.hypot(u.x - m.x, u.y - m.y) < 30)) w.spawn('c_mine', 0, m.x, m.y, 0);
    if (act('turret') && sat) w.spawn('c_laserbuoy', 0, sat.x + 60, sat.y, 0);
    if (act('sat')) { kill(); if (sat && sat.hitBy !== -1) console.error('SAT HIT by side ' + sat.hitBy + ' at ' + sat.lastHit.toFixed(1) + ' now ' + w.time.toFixed(1)); }
    if (act('board2') && b && q && b.order.t !== 'transfer') s.send({ c: 'issue', ids: [b.id], order: { t: 'transfer', id: q.id } });
    if (act('probe')) { for (const m of s.marks.filter(m => m.id.startsWith('p') && m.kind === 'beacon')) if (!w.units.some(u => !u.dead && u.def.role === 'buoy' && Math.hypot(u.x - m.x, u.y - m.y) < 30)) w.spawn('c_buoy', 0, m.x, m.y, 0); }
    if (act('scan') && q) at(q, w.planets[0].x + 60, w.planets[0].y);
    if (act('home') && q) at(q, 840, 790);
  """,
  "A.3": COMMON + """
    const p = w.players[0], base = w.units.find(u => !u.dead && u.name === 'Sim Starbase');
    if (base) { s.selected.add(base.id); base.hull = base.def.hull; }
    const fr = me.filter(u => u.def.cargo);
    if (act('build1') && !fr.length && w.time > 2) w.spawn('c_freighter', 0, 400, 560, 0);
    if (act('mine')) p.stats.mined++;
    if (act('lumen')) { if (fr.length < 2) w.spawn('c_freighter', 0, 400, 600, 0); else fr[1].mineKind = 'lumen'; }
    if (act('ships') && me.filter(u => u.def.key === 'c_escort').length < 2) w.spawn('c_escort', 0, 450, 560, 0);
    if (act('res')) p.research.add('shields');
    if (act('rally')) p.rally = { x: 700, y: 560 };
    if (act('raid')) kill();
    if (act('settle')) w.planets[0].owner = 0;
  """,
}
import os
MAXT = float(os.environ.get("MAXT", 240))
ids = sys.argv[1:] or list(CHEAT)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    for mid in ids:
        ctx = b.new_context(viewport={"width": 1280, "height": 720}); pg = ctx.new_page()
        errors = []
        pg.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        pg.goto(URL); time.sleep(2)
        pg.click("#pressStart"); time.sleep(0.6)
        pg.evaluate(f"() => window.__fa.campaign.startById('{mid}')"); time.sleep(3)
        res = None; shots = 0; t0 = time.time()
        while time.time() - t0 < MAXT:
            st = pg.evaluate("""(cheat) => {
              const fa = window.__fa, s = fa.session, d = fa.campaign.dir; if (!s || !d) return { wait: 1 };
              s.speed = 8;
              document.getElementById('mComms')?.click(); document.getElementById('mComms')?.click();
              const sk = document.querySelector('.m-skip'); if (sk && getComputedStyle(sk).display !== 'none' && document.body.classList.contains('cine')) sk.click();
              const w = s.world, me = w.units.filter(u => !u.dead && u.side === 0);
              try { new Function('w', 's', 'd', 'me', cheat)(w, s, d, me); } catch (e) { return { err: String(e) }; }
              const deb = document.getElementById('debrief');
              return { t: Math.round(w.time), over: d.over, objs: d.objs.map(o => `${o.state[0]}:${o.text}${o.count ? ' ('+o.count+')' : ''}`), deb: !!(deb && deb.classList.contains('show')), dtext: deb ? deb.innerText.slice(0, 200) : '' };
            }""", CHEAT.get(mid, ""))
            if st.get("err"): print(mid, "cheat error", st); break
            if shots < 3 and st.get("t", 0) > 30 * (shots + 1):
                pg.screenshot(path=f"{OUT}/{mid}_{shots}.png"); shots += 1
            if st.get("deb"): res = st; break
            time.sleep(0.25)
        pg.screenshot(path=f"{OUT}/{mid}_end.png")
        print(mid, json.dumps(res or st, indent=None)[:900])
        print("  ERRORS:", [e for e in errors if 'favicon' not in e][:8])
        ctx.close()
    b.close()
