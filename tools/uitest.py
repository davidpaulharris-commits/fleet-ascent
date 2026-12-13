"""Headless UI walk-through: opening -> main menu -> skirmish setup -> game. Screenshots + console errors."""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright
URL = (pathlib.Path(__file__).resolve().parent.parent / "dist-single" / "index.html").as_uri()
mode = sys.argv[1] if len(sys.argv) > 1 else "laptop"
mapid = sys.argv[2] if len(sys.argv) > 2 else "trinity"
OUT = "/tmp/ui"
pathlib.Path(OUT).mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 1280, "height": 720}) if mode == "laptop" else b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = ctx.new_page()
    errors = []
    pg.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.goto(URL); time.sleep(2.5)
    pg.screenshot(path=f"{OUT}/{mode}_1_opening.png")
    pg.click("#pressStart"); time.sleep(1)
    pg.screenshot(path=f"{OUT}/{mode}_2_main.png")
    pg.click("#mmSkirmish"); time.sleep(0.6)
    pg.click(f'[data-map="{mapid}"]'); time.sleep(0.3)
    if mapid == "trinity": pg.click('[data-ally="1"]'); time.sleep(0.3)
    pg.screenshot(path=f"{OUT}/{mode}_3_skirmish.png", full_page=True)
    pg.click("#skLaunch"); time.sleep(4)
    pg.evaluate("() => { const s = window.__fa.session; s.speed = 4; }")
    time.sleep(6)
    pg.screenshot(path=f"{OUT}/{mode}_4_game.png")
    # select a cruiser and show the card
    pg.evaluate("() => { const s = window.__fa.session; const u = s.world.units.find(u => u.side === 0 && u.def.role === 'warship' && u.def.cmd === 3); s.select([u.id]); s.requestCamera = {x: u.x, y: u.y}; }")
    time.sleep(0.6)
    pg.screenshot(path=f"{OUT}/{mode}_5_selected.png")
    pg.click('[data-act="more"]'); time.sleep(0.4)
    pg.screenshot(path=f"{OUT}/{mode}_6_more.png")
    pg.click('[data-tab="research"]'); time.sleep(0.4)
    pg.screenshot(path=f"{OUT}/{mode}_7_research.png")
    pg.click("#capBtn"); time.sleep(0.5)
    pg.screenshot(path=f"{OUT}/{mode}_8_menu.png")
    pg.click("#gmResume"); time.sleep(0.3)
    st = pg.evaluate("() => { const w = window.__fa.session.world; return { t: Math.round(w.time), players: w.players.map(p => [p.species, p.team, Math.round(p.alloy), p.stats.built]), units: w.units.length, logs: w.logs.slice(-5).map(l => l.text) }; }")
    print(json.dumps(st))
    print("ERRORS:", errors[:20])
    b.close()
