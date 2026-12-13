"""Chapter 2 ships and stations, added without re-running the whole generator:
  - the Solancy fleet, its own ship line (bone-white hulls, violet keels, cyan shard-light):
    Choir drone, Psalm frigate, Grapple hulk, Litany cruiser, Requiem dreadnought, temple gun pylon,
    and the Erebus Hollow cathedral temple (a slowly turning station)
  - two older UE-Space station designs (diamond-shaped, faded grey with UE-Space red): the Deepwatch station
    and a small sensor relay
Writes sprite sheets + HUD icons into art_build/ and merges the sizes into art_build/meta.json.
    python3 tools/solancy.py && python3 tools/pack_assets.py
"""
import json, math, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_assets.py")).read()
exec(src[:src.index("SHIPS = {")])   # palettes, parts and build_rot, without writing any other art

ST["solancy"] = {
    "hull": [(28, 30, 40), (58, 62, 76), (98, 104, 118), (148, 156, 166), (198, 206, 210), (236, 242, 238)],
    "accent": [(18, 84, 104), (56, 176, 198), (168, 250, 255)],
    "dark": [(16, 8, 28), (38, 20, 60), (66, 40, 98)],
    "glowA": (130, 244, 255), "glowB": (206, 150, 255), "glowC": (255, 130, 220), "win": (196, 250, 255)}
ST["uespace"] = {
    "hull": [(34, 32, 34), (64, 60, 62), (100, 94, 92), (140, 132, 126), (178, 170, 160), (212, 204, 192)],
    "accent": [(110, 34, 24), (190, 66, 48), (255, 110, 80)],
    "dark": [(14, 13, 14), (30, 28, 30), (50, 46, 48)],
    "glowA": (255, 96, 70), "glowB": (255, 200, 120), "glowC": (255, 150, 90), "win": (255, 214, 150)}

def mirror(pts, h):   # mirror a top-half outline into a full symmetric hull (nose at +x)
    return pts + [(x, h - y) for x, y in reversed(pts)]

D = R.DEFS
# ---- Solancy ships (all face +x)
D["s_choir"] = dict(size=(15, 13), parts=[
    ("poly", "hull", [(1, 0.5), (8, 4), (14, 6.5), (8, 9), (1, 12.5), (5, 6.5)], 1.0, ("bevel", 0.7)),
    ("poly", "dark", [(5, 6.5), (9, 5), (12, 6.5), (9, 8)], 1.6, ("bevel", 0.3)),
], decor=[(9, 6.5, "glowA"), (10, 6.5, "glowA"), (1, 1, "glowB"), (1, 12, "glowB")])
D["s_psalm"] = dict(size=(21, 15), parts=[
    ("poly", "hull", [(1, 4), (11, 3), (20, 0.5), (15, 5), (15, 10), (20, 14.5), (11, 12), (1, 11)], 1.0, ("bevel", 0.9)),
    ("line", "dark", [(2, 7.5), (14, 7.5)], 2.0, ("flat", 0)),
    ("ell", "accent", (17.5, 7.5, 2.2, 1.6), 2.2, ("dome", 0.8)),
    ("ell", "hull", (7, 7.5, 3, 2.2), 1.8, ("dome", 1.0)),
], decor=[(17, 7.5, "glowA"), (18, 7.5, "glowA"), (19, 1, "glowB"), (19, 14, "glowB"), (1, 6, "glowB"), (1, 9, "glowB")] + [(x, 7.5, "glowA") for x in (3, 5, 11, 13)])
D["s_hulk"] = dict(size=(26, 19), parts=[
    ("rect", "hull", (3, 4, 17, 15), 1.0, ("bevel", 0.5)),
    ("poly", "hull", [(17, 5), (21, 7), (21, 12), (17, 14)], 1.1, ("bevel", 0.5)),
    ("rect", "dark", (5, 6, 15, 13), 1.4, ("bevel", 0.2)),
    ("line", "dark", [(17, 5), (24, 1)], 1.6, ("flat", 0)), ("line", "dark", [(17, 14), (24, 18)], 1.6, ("flat", 0)),
    ("line", "accent", [(22, 1), (25, 2)], 1.8, ("flat", 0)), ("line", "accent", [(22, 18), (25, 17)], 1.8, ("flat", 0)),
    ("rect", "accent", (1, 6, 3, 13), 1.2, ("bevel", 0.2)),
], decor=[(x, y, "glowA") for x in (7, 10, 13) for y in (8, 11)] + [(25, 2, "glowB"), (25, 17, "glowB"), (20, 9, "win"), (20, 10, "win")])
D["s_litany"] = dict(size=(31, 17), parts=[
    ("poly", "hull", [(6, 4), (12, 0.5), (15, 4)], 1.0, ("bevel", 0.5)), ("poly", "hull", [(6, 13), (12, 16.5), (15, 13)], 1.0, ("bevel", 0.5)),
    ("poly", "hull", [(1, 5.5), (10, 4), (22, 6), (30.5, 8.5), (22, 11), (10, 13), (1, 11.5)], 1.2, ("bevel", 1.3)),
    ("line", "dark", [(3, 8.5), (25, 8.5)], 2.2, ("flat", 0)),
    ("ell", "hull", (13, 8.5, 3.4, 2.4), 2.0, ("dome", 1.4)),
    ("ell", "accent", (26, 8.5, 1.8, 1.4), 2.4, ("dome", 0.6)),
], decor=[(x, 8.5, "glowA") for x in range(4, 25, 3)] + [(12, 1, "glowB"), (12, 16, "glowB"), (27, 8.5, "glowA"), (13, 8, "win")])
_rq = [("poly", "hull", [(2, 11), (18, 9), (34, 11), (45.5, 15), (34, 19), (18, 21), (2, 19)], 1.2, ("bevel", 1.6))]
for s_ in (1, -1):   # flying buttresses and side spires
    y0 = 15 - 4 * s_
    _rq += [("poly", "hull", [(6, y0), (14, 15 - 13.5 * s_), (24, 15 - 12 * s_), (30, y0)], 1.0, ("bevel", 0.8)),
            ("poly", "accent", [(13, 15 - 12 * s_), (15, 15 - 14.5 * s_), (17, 15 - 12 * s_)], 1.6, ("bevel", 0.3))]
_rq += [("line", "dark", [(4, 15), (40, 15)], 2.4, ("flat", 0)),
        ("ell", "hull", (22, 15, 6, 4), 2.2, ("dome", 2.0)), ("ell", "accent", (22, 15, 2.4, 2), 3.0, ("dome", 0.6)),
        ("ell", "accent", (41, 15, 2.2, 1.8), 2.4, ("dome", 0.6))]
D["s_requiem"] = dict(size=(46, 30), parts=_rq, decor=[(x, 15, "glowA") for x in range(6, 40, 4)] + [(15, 1, "glowB"), (15, 29, "glowB"), (22, 15, "glowA"), (41, 15, "glowA")]
    + [(x, y, "win") for x in (10, 18, 26, 30) for y in (12, 18)])
D["s_pylon"] = dict(size=(18, 18), parts=[
    ("ring", "dark", (9, 9, 8.5, 6.5), 1.0, ("ring", 1.0)),
    ("poly", "accent", [(9, 1), (12, 9), (9, 17), (6, 9)], 1.6, ("bevel", 0.8)),
    ("poly", "hull", [(9, 4), (11, 9), (9, 14), (7, 9)], 2.2, ("bevel", 0.5)),
], decor=[(9, 9, "glowA"), (9, 2, "glowB"), (9, 16, "glowB"), (2, 9, "glowB"), (16, 9, "glowB")])
# the cathedral temple: a cross of four spires round a domed nave, rings of shard-light
_tp, _td = [("ring", "dark", (40, 40, 39, 34), 1.0, ("ring", 1.2)), ("ring", "accent", (40, 40, 26, 23.5), 1.4, ("ring", 0.6))], []
for k in range(4):
    a = k * math.pi / 2
    spire = [(10, -5), (30, -3), (38, 0), (30, 3), (10, 5)]
    _tp.append(("poly", "hull", _rot(spire, a, 40, 40), 1.4, ("bevel", 1.2)))
    _tp.append(("line", "dark", _rot([(12, 0), (33, 0)], a, 40, 40), 2.0, ("flat", 0)))
    for q in (-0.5, 0.5):
        _tp.append(("poly", "hull", _rot([(12, -2), (22, -13), (25, -12), (17, -2)], a + q * 0, 40, 40) if q < 0 else _rot([(12, 2), (22, 13), (25, 12), (17, 2)], a, 40, 40), 1.1, ("bevel", 0.6)))
    tx, ty = _rot([(37, 0)], a, 40, 40)[0]; _td.append((tx, ty, "glowA"))
    for d_ in (16, 21, 26, 31): wx, wy = _rot([(d_, 0)], a, 40, 40)[0]; _td.append((wx, wy, "glowA"))
    bx, by = _rot([(24, -12.5)], a, 40, 40)[0]; _td.append((bx, by, "glowB"))
    bx, by = _rot([(24, 12.5)], a, 40, 40)[0]; _td.append((bx, by, "glowB"))
_tp += [("ell", "hull", (40, 40, 12, 12), 2.0, ("dome", 3.0)), ("ell", "accent", (40, 40, 5, 5), 3.6, ("dome", 0.8)), ("ell", "dark", (40, 40, 1.8, 1.8), 4.2, ("dome", 0.2))]
_td += [(40, 40, "glowA"), (39, 40, "glowA"), (41, 40, "glowA"), (40, 39, "glowA")] + [(40 + 9 * math.cos(a), 40 + 9 * math.sin(a), "win") for a in (0.4, 1.2, 2.0, 2.8, 3.6, 4.4, 5.2, 6.0)]
D["s_temple"] = dict(size=(80, 80), parts=_tp, decor=_td)

# ---- old UE-Space stations: diamonds
_dp = [("poly", "hull", [(30, 1), (59, 30), (30, 59), (1, 30)], 1.0, ("bevel", 1.5)),
       ("poly", "dark", [(30, 10), (50, 30), (30, 50), (10, 30)], 1.6, ("bevel", 0.4)),
       ("poly", "hull", [(30, 16), (44, 30), (30, 44), (16, 30)], 2.0, ("bevel", 1.6))]
_dd = []
for (px_, py_) in ((30, 4), (56, 30), (30, 56), (4, 30)):
    _dp.append(("rect", "accent", (px_ - 3, py_ - 3, px_ + 3, py_ + 3), 2.0, ("bevel", 0.5)))
    _dd.append((px_, py_, "glowA"))
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    for d_ in (16, 21):
        _dd.append((30 + d_ * math.cos(a), 30 + d_ * math.sin(a), "win"))
_dp += [("ell", "hull", (30, 30, 6, 6), 2.6, ("dome", 2.0)), ("ring", "accent", (30, 30, 9, 7.5), 2.4, ("ring", 0.4))]
_dd += [(30, 30, "glowB"), (31, 30, "glowB")]
D["d_deepwatch"] = dict(size=(60, 60), parts=_dp, decor=_dd)
D["d_relay"] = dict(size=(40, 40), parts=[
    ("line", "dark", [(2, 20), (38, 20)], 1.0, ("flat", 0)), ("line", "dark", [(20, 2), (20, 38)], 1.0, ("flat", 0)),
    ("poly", "hull", [(20, 6), (34, 20), (20, 34), (6, 20)], 1.2, ("bevel", 1.2)),
    ("poly", "dark", [(20, 12), (28, 20), (20, 28), (12, 20)], 1.8, ("bevel", 0.3)),
    ("ell", "hull", (20, 20, 4, 4), 2.4, ("dome", 1.6)),
    ("rect", "accent", (0, 18, 4, 22), 1.6, ("bevel", 0.3)), ("rect", "accent", (36, 18, 40, 22), 1.6, ("bevel", 0.3)),
    ("ell", "hull", (20, 3, 3, 3), 1.6, ("dome", 1.0)), ("ell", "hull", (20, 37, 3, 3), 1.6, ("dome", 1.0)),
], decor=[(2, 20, "glowA"), (38, 20, "glowA"), (20, 3, "glowB"), (20, 37, "glowB"), (20, 20, "glowB")] + [(20 + 9 * c, 20 + 9 * s, "win") for c, s in ((0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7))])

mp = os.path.join(OUT, "meta.json"); meta = json.load(open(mp))
def sheet(key, dn, fac, sc):
    df = D[dn]; W, H = df["size"][0] * sc, df["size"][1] * sc
    S = int(math.ceil(math.hypot(W, H))) + 2
    sh = Image.new("RGBA", (S * DIRS, S), (0, 0, 0, 0))
    for i in range(DIRS): sh.alpha_composite(build_rot(dn, fac, i * 2 * math.pi / DIRS, sc, S), (i * S, 0))
    sh.save(f"{OUT}/{key}.png"); meta["ships"][key] = {"frame": S, "len": round(max(W, H))}
def rot(key, dn, fac, sc, deg, n=16):
    im = build_rot(dn, fac, 0, sc); im.save(f"{OUT}/{key}.png"); S = im.width
    meta["static"][key] = {"size": S}
    sh = Image.new("RGBA", (S * n, S), (0, 0, 0, 0))
    for k in range(n): sh.alpha_composite(build_rot(dn, fac, math.radians(deg) * k / n, sc, S), (k * S, 0))
    sh.save(f"{OUT}/{key}_rot.png", optimize=True); meta["rot"][key] = {"frame": S, "n": n}
def icon(name, dn, fac, sc):
    im = Image.new("RGBA", (36, 24), (0, 0, 0, 0))
    spr = build_rot(dn, fac, 0, sc); spr = spr.crop(spr.getbbox())
    if spr.width > 36 or spr.height > 24:
        k = min(36 / spr.width, 24 / spr.height); spr = spr.resize((max(1, int(spr.width * k)), max(1, int(spr.height * k))), Image.NEAREST)
    im.alpha_composite(spr, ((36 - spr.width) // 2, (24 - spr.height) // 2))
    im.resize((108, 72), Image.NEAREST).save(f"{OUT}/icon_{name}.png")

for key, dn, sc in (("s_choir", "s_choir", 1.0), ("s_psalm", "s_psalm", 1.0), ("s_hulk", "s_hulk", 1.0), ("s_litany", "s_litany", 1.0), ("s_requiem", "s_requiem", 1.05)):
    sheet(key, dn, "solancy", sc); icon(key, dn, "solancy", 1.0 if sc <= 1 else 0.7)
sh = build_rot("s_pylon", "solancy", 0, 1.1); sh.save(f"{OUT}/s_pylon.png"); meta["static"]["s_pylon"] = {"size": sh.width}; icon("s_pylon", "s_pylon", "solancy", 1.0)
rot("s_temple", "s_temple", "solancy", 1.6, 90); icon("s_temple", "s_temple", "solancy", 0.3)
rot("d_deepwatch", "d_deepwatch", "uespace", 1.15, 90); icon("d_deepwatch", "d_deepwatch", "uespace", 0.4)
rot("d_relay", "d_relay", "uespace", 1.0, 90); icon("d_relay", "d_relay", "uespace", 0.6)
# habitat dome icon for the HUD (Proteus), from the dome sprite itself
R.DEFS["habdome"] = dict(size=(30, 30), parts=[
    ("ring", "dark", (15, 15, 14, 11.5), 1.0, ("ring", 1.0)),
    ("ell", "hull", (9, 10, 6, 6), 1.4, ("dome", 2.4)), ("ell", "hull", (21, 11, 5.5, 5.5), 1.4, ("dome", 2.2)),
    ("ell", "hull", (14, 21, 6.5, 6.5), 1.4, ("dome", 2.6)),
    ("ell", "accent", (15, 15, 2.5, 2.5), 2.6, ("dome", 0.6)),
], decor=[(8, 9, "win"), (10, 11, "win"), (20, 10, "win"), (22, 12, "win"), (13, 20, "win"), (15, 22, "win"), (15, 15, "glowA")])
icon("habdome", "habdome", "concord", 0.75)
json.dump(meta, open(mp, "w"))
print("solancy line, temple, UE-Space stations, dome icon written")
