"""Bot-vs-bot in the browser: screenshots of the battle, zoomed on the busiest spot, plus errors."""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright
URL = (pathlib.Path(__file__).resolve().parent.parent / "dist-single" / "index.html").as_uri()
q = sys.argv[1] if len(sys.argv) > 1 else "map=trinity&p=uesc,kharr,mars"
secs = float(sys.argv[2]) if len(sys.argv) > 2 else 40
pathlib.Path("/tmp/ui").mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    pg.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.goto(URL + "?autoplay=1&speed=6&" + q)
    t0 = time.time(); n = 0
    while time.time() - t0 < secs:
        time.sleep(secs / 4)
        # reveal the map for the camera, then centre on the biggest fight
        pg.evaluate("""() => { const s = window.__fa.session, w = s.world; w.explored.fill(1); w.exploredVersion++;
          const f = w.units.filter(u => u.target >= 0 && u.def.role === 'warship');
          const c = f.length ? f[Math.floor(f.length / 2)] : w.starbase(0); s.requestCamera = { x: c.x, y: c.y }; }""")
        time.sleep(0.4)
        pg.screenshot(path=f"/tmp/ui/auto_{n}.png"); n += 1
        st = pg.evaluate("() => { const w = window.__fa.session.world; return { t: Math.round(w.time), winner: w.winner, ships: w.players.map(p => w.units.filter(u => u.side === p.side && u.ship).length), derelicts: w.units.filter(u => u.disabled).length, planets: w.planets.map(p => p.owner) }; }")
        print(json.dumps(st))
    print("ERRORS:", errors[:10])
    b.close()
