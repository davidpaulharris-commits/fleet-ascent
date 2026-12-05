"""Headless playtest: loads the single-file build, screenshots, reports state + console errors."""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright

URL = (pathlib.Path(__file__).resolve().parent.parent / "dist-single" / "index.html").as_uri()
mode = sys.argv[1] if len(sys.argv) > 1 else "auto"
secs = float(sys.argv[2]) if len(sys.argv) > 2 else 20

STATE = """() => { const s = window.__fa?.session; if (!s) return null; const w = s.world;
  const c = side => w.units.filter(u => u.side === side && u.def.role !== 'fighter').map(u => u.def.key);
  const tally = a => a.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});
  return { t: Math.round(w.time), winner: w.winner, paused: w.paused,
    p0: { a: Math.round(w.players[0].alloy), l: Math.round(w.players[0].lumen), c: Math.round(w.players[0].crew), q: w.players[0].queue.map(q=>q.key), r:[...w.players[0].research], units: tally(c(0)), stats: w.players[0].stats },
    p1: { a: Math.round(w.players[1].alloy), l: Math.round(w.players[1].lumen), c: Math.round(w.players[1].crew), q: w.players[1].queue.map(q=>q.key), r:[...w.players[1].research], units: tally(c(1)), stats: w.players[1].stats },
    planets: w.planets.map(p => p.owner), post: w.units.find(u => u.def.key==='n_post')?.side,
    bases: [w.starbase(0)?.hull|0, w.starbase(1)?.hull|0], logs: w.logs.slice(-6).map(l => Math.round(l.t)+' '+l.text) }; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    errors = []
    if mode in ("auto", "laptop"):
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
    else:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    if mode == "auto":
        pg.goto(URL + "?autoplay=1&speed=8&diff=captain")
        t0 = time.time()
        shots = 0
        while time.time() - t0 < secs:
            time.sleep(min(10, secs))
            st = pg.evaluate(STATE)
            print(json.dumps(st))
            pg.screenshot(path=f"playtest_auto_{shots}.png"); shots += 1
            if st and st["winner"] is not None:
                break
    else:
        pg.goto(URL)
        time.sleep(1.5)
        pg.screenshot(path=f"playtest_{mode}_start.png")
        if mode == "phone":
            pg.tap("#launch")
        else:
            pg.click("#launch")
        time.sleep(secs)
        pg.screenshot(path=f"playtest_{mode}_game.png")
        print(json.dumps(pg.evaluate(STATE)))
    print("ERRORS:", errors[:20])
    b.close()
