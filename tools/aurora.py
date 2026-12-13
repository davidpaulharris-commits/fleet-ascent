"""The UESC Wildfire (formerly Steadfast)'s Aurora-class prototype cruiser: long, sleek, swept wings, a violet Lumen glow along the spine.
Adds just this ship (sprite sheet + HUD icon) to art_build/ without re-running the whole generator.
    python3 tools/aurora.py && python3 tools/pack_assets.py
"""
import json, math, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_assets.py")).read()
exec(src[:src.index("SHIPS = {")])   # palettes, parts and build_rot, without writing any other art
ST["concord"]["violet"] = (205, 150, 255)
ST["concord"]["violetD"] = (140, 90, 220)
R.DEFS["aurora"] = dict(size=(38, 17), parts=[
    ("poly", "hull", [(4, 6.5), (20, 6.5), (7, 0.5), (3, 0.5)], 1.0, ("bevel", 0.8)),
    ("poly", "hull", [(4, 10.5), (20, 10.5), (7, 16.5), (3, 16.5)], 1.0, ("bevel", 0.8)),
    ("line", "accent", [(3, 1.2), (7, 1.2)], 1.8, ("flat", 0)), ("line", "accent", [(3, 15.8), (7, 15.8)], 1.8, ("flat", 0)),
    ("poly", "hull", [(1, 6), (14, 5), (29, 6.4), (37.5, 8.5), (29, 10.6), (14, 12), (1, 11)], 1.2, ("bevel", 1.5)),
    ("rect", "dark", (0, 6.5, 3, 10.5), 1.4, ("bevel", 0.3)),
    ("line", "dark", [(6, 8.5), (31, 8.5)], 2.2, ("flat", 0)),
    ("ell", "hull", (24, 8.5, 3.2, 1.8), 2.0, ("dome", 1.2)),
], decor=[(x, 8.5, "violet") for x in range(6, 31)] + [(0, y, "violet") for y in (7, 8, 9, 10)]
    + [(4, 1, "violetD"), (4, 16, "violetD"), (5, 1, "violetD"), (5, 16, "violetD"), (36, 8.5, "win"), (20, 7, "win"), (20, 10, "win"), (16, 7, "win"), (16, 10, "win")])
DIRS = 16
sc = 1.0
W, H = 38 * sc, 17 * sc
S = int(math.ceil(math.hypot(W, H))) + 2
sheet = Image.new("RGBA", (S * DIRS, S), (0, 0, 0, 0))
for i in range(DIRS):
    sheet.alpha_composite(build_rot("aurora", "concord", i * 2 * math.pi / DIRS, sc, S), (i * S, 0))
sheet.save(f"{OUT}/c_aurora.png")
im = Image.new("RGBA", (36, 24), (0, 0, 0, 0))
spr = build_rot("aurora", "concord", 0, 0.9); spr = spr.crop(spr.getbbox())
im.alpha_composite(spr, ((36 - spr.width) // 2, (24 - spr.height) // 2))
im.resize((108, 72), Image.NEAREST).save(f"{OUT}/icon_aurora.png")
# Proteus colony buildings (chapter 2): a cluster of habitat domes, and a Lumen silo
R.DEFS["habdome"] = dict(size=(30, 30), parts=[
    ("ring", "dark", (15, 15, 14, 11.5), 1.0, ("ring", 1.0)),
    ("ell", "hull", (9, 10, 6, 6), 1.4, ("dome", 2.4)), ("ell", "hull", (21, 11, 5.5, 5.5), 1.4, ("dome", 2.2)),
    ("ell", "hull", (14, 21, 6.5, 6.5), 1.4, ("dome", 2.6)),
    ("ell", "accent", (15, 15, 2.5, 2.5), 2.6, ("dome", 0.6)),
], decor=[(8, 9, "win"), (10, 11, "win"), (20, 10, "win"), (22, 12, "win"), (13, 20, "win"), (15, 22, "win"), (15, 15, "glowA")])
R.DEFS["silo"] = dict(size=(20, 20), parts=[
    ("rect", "dark", (2, 2, 18, 18), 0.8, ("bevel", 0.4)),
    ("ell", "hull", (6, 6, 3.6, 3.6), 1.4, ("dome", 1.6)), ("ell", "hull", (14, 6, 3.6, 3.6), 1.4, ("dome", 1.6)),
    ("ell", "hull", (6, 14, 3.6, 3.6), 1.4, ("dome", 1.6)), ("ell", "hull", (14, 14, 3.6, 3.6), 1.4, ("dome", 1.6)),
], decor=[(6, 6, "violet"), (14, 6, "violet"), (6, 14, "violet"), (14, 14, "violet"), (10, 10, "violetD"), (10, 9, "violetD")])
st = {}
for key, dn, scl in (("c_habdome", "habdome", 1.2), ("c_silo", "silo", 1.1)):
    im2 = build_rot(dn, "concord", 0, scl); im2.save(f"{OUT}/{key}.png"); st[key] = {"size": im2.width}
mp = os.path.join(OUT, "meta.json")
meta = json.load(open(mp))
meta["ships"]["c_aurora"] = {"frame": S, "len": round(max(W, H))}
meta["static"].update(st)
json.dump(meta, open(mp, "w"))
print("aurora frame", S)
