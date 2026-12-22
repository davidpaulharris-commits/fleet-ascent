"""Headless run of the Chapter 3 missions: start each one, skip the talk, nudge the objectives along with test cheats,
and report whether it reaches the debrief, plus console errors. python3 tools/ch3test.py 3.01 3.02 ..."""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright
URL = (pathlib.Path(__file__).resolve().parent.parent / "dist-single" / "index.html").as_uri()
OUT = "/tmp/ui"; pathlib.Path(OUT).mkdir(exist_ok=True)
CHEAT = {
  "1.02": """
    for (const u of me) { u.hull = u.def.hull; if (w.time < 30 && u.ship) { u.x = 1450 + (u.id % 5) * 20; u.y = 850; } }
    if (w.time > 30) for (const u of w.units.filter(u => !u.dead && u.side !== 0 && u.def.role === 'warship')) w.damage(u, 60, me[0]);
    const l = w.units.find(u => !u.dead && u.name === 'UESC Lifeline'); if (l) l.hull = l.def.hull;
  """,
  # each runs every tick in the page with w (world), s (session), d (director), me (player units)
  "3.01": """
    const pil = w.units.filter(u => !u.dead && u.side === 2);
    for (const p of pil) { p.x += (1760 - p.x) * 0.2; p.y += (750 - p.y) * 0.2; }
    document.getElementById('strike301')?.click();
    for (const g of w.units.filter(u => !u.dead && u.side === 3)) w.damage(g, 40, me[0]);
    if (w.time > 20) { const rig = w.units.find(u => !u.dead && u.def.key === 'c_silo'); const o = me.find(u => u.def.key === 'k_dread'); if (rig && o) w.damage(rig, 400, o); }
  """,
  "3.02": """
    const raider = me.find(u => u.def.key === 'k_raider');
    const fr = w.units.filter(u => !u.dead && u.def.key === 'c_convoy');
    const t = fr.find(u => u.side === 1);
    if (t && raider && w.time > 15) { t.shield = 0; raider.x = t.x + 40; raider.y = t.y; raider.order = { t: 'idle' }; }
    for (const u of fr) if (u.side === 0) { u.x = 1520; u.y = 1420; }
    for (const u of me) { u.hull = u.def.hull; }
  """,
  "3.03": """
    const pts = [{x:1200,y:500},{x:1500,y:1300},{x:2000,y:700}];
    const rs = me.filter(u => u.def.key === 'k_raider');
    pts.forEach((p, i) => { if (rs[i]) { rs[i].x = p.x; rs[i].y = p.y; rs[i].order = { t: 'idle' }; } });
    for (const h of w.units.filter(u => !u.dead && (u.def.key === 's_hulk' || u.def.key === 's_litany'))) w.damage(h, 300, me[0]);
    for (const u of me) { u.hull = u.def.hull; }
  """,
  "3.04": """
    for (const u of w.units.filter(u => !u.dead && u.side === 1 && u.ship)) if (u.def.key !== 'c_science') w.damage(u, 200, me[0]);
    for (const u of me) { u.hull = u.def.hull; }
    for (const u of w.units.filter(u => !u.dead && u.side === 2 && u.name.startsWith('Keeper') && u.order.t === 'move')) { u.x += (2930 - u.x) * 0.1; u.y += (900 - u.y) * 0.1; }
  """,
  "3.05": """
    for (const u of w.units.filter(u => !u.dead && u.side === 1 && !(u.name === 'UESC Resolute'))) w.damage(u, 250, me[0]);
    const r = w.units.find(u => !u.dead && u.name === 'UESC Resolute'); if (r && r.hull > r.def.hull * 0.45) w.damage(r, 60, me[0]);
    for (const u of me) { u.hull = u.def.hull; }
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
