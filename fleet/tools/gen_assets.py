# NOTE (v1.0.0): the UESC and Kharr ships in here are the old, pre-Operation Resolute designs.
# The current ones were drawn by tools/resolute_art/. Running this over them would bring the old ships back.
"""Generates every pixel-art asset for Fleet Ascent (Bridge Console palette).

Ships are built from geometric parts and re-rendered at each of 16 headings,
so rotated frames stay crisp and keep top-left lighting.
Run:  python3 tools/gen_assets.py   (writes into public/assets and src/assetData.ts)
"""
import math, os, sys, json, random, base64, io
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R  # palettes, part definitions, noise helpers

ST = R.STYLES["bridge"]
_ART = None
def _art():
    global _ART
    if _ART is None: _ART = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "art.json")))
    return _ART
def ART_IMAGE(key):
    return Image.open(io.BytesIO(base64.b64decode(_art()["images"][key].split(",", 1)[1])))
def ART_META_PLANET(key):   # "planet_c205_1" -> that planet's frame size and count
    mid, i = key[len("planet_"):].rsplit("_", 1)
    return _art()["meta"]["maps"][mid]["planets"][int(i)]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "art_build")   # then run tools/pack_assets.py
os.makedirs(OUT, exist_ok=True)
os.makedirs(OUT, exist_ok=True)
BAYER = R.BAYER
DIRS = 16

# extra hull variants
R.DEFS["kcarrier"] = R.DEFS["warbird"]

def _rot(pts, a, cx, cy):
    ca, sa = math.cos(a), math.sin(a)
    return [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]

# Kharr fortress: a core gripped by three hooked talons
_kparts = [("ring", "hull", (31, 31, 16, 11.5), 1.0, ("ring", 1.4))]
_kdec = []
for k in range(3):
    a = k * 2 * math.pi / 3 - math.pi / 2
    talon = [(8, -6), (20, -10), (29, -7), (32, -1), (27, 2), (19, 0), (9, 6)]
    _kparts.append(("poly", "hull", _rot(talon, a, 31, 31), 1.2, ("bevel", 0.9)))
    _kparts.append(("line", "accent", _rot([(12, -3), (25, -6)], a, 31, 31), 2.1, ("flat", 0)))
    tx, ty = _rot([(30, -5)], a, 31, 31)[0]
    _kdec.append((tx, ty, "glowB"))
    for q in (0.6, 1.6):
        wx, wy = 31 + 13.5 * math.cos(a + q), 31 + 13.5 * math.sin(a + q)
        _kdec.append((wx, wy, "win"))
_kparts += [("ell", "hull", (31, 31, 10, 10), 1.6, ("dome", 2.2)), ("ell", "accent", (31, 31, 4.5, 4.5), 3.4, ("dome", 0.6)), ("ell", "dark", (31, 31, 2, 2), 3.8, ("dome", 0.3))]
_kdec += [(31, 31, "glowA"), (30, 31, "glowA"), (32, 31, "glowA")]
R.DEFS["kfortress"] = dict(size=(62, 62), parts=_kparts, decor=_kdec)

# Quillari trading post: a gold-trimmed sphere with six cargo pods
_tparts, _tdec = [], []
for k in range(6):
    a = k * math.pi / 3 + 0.26
    px_, py_ = 20 + 13 * math.cos(a), 20 + 13 * math.sin(a)
    _tparts.append(("line", "dark", [(20, 20), (px_, py_)], 0.8, ("flat", 0)))
    _tparts.append(("ell", "accent", (px_, py_, 4, 4), 1.2, ("dome", 1.0)))
    _tdec.append((20 + 15.5 * math.cos(a), 20 + 15.5 * math.sin(a), "glowB"))
_tparts += [("ell", "hull", (20, 20, 8, 8), 1.4, ("dome", 2.2)), ("ell", "dark", (20, 20, 2.6, 2.6), 3.3, ("dome", 0.3))]
_tdec += [(20, 20, "glowA")] + [(20 + 6 * math.cos(a), 20 + 6 * math.sin(a), "win") for a in (0.5, 2.0, 3.6, 5.1)]
R.DEFS["tradepost"] = dict(size=(40, 40), parts=_tparts, decor=_tdec)

# Concord Pathfinder science vessel: big forward sensor dish
R.DEFS["science"] = dict(size=(27, 16), parts=[
    ("ell", "hull", (6, 2.6, 5, 1.2), 1.0, ("dome", 0.8)), ("ell", "hull", (6, 12.4, 5, 1.2), 1.0, ("dome", 0.8)),
    ("rect", "hull", (6, 3, 7, 5), 0.6, ("bevel", 0.3)), ("rect", "hull", (6, 10, 7, 12), 0.6, ("bevel", 0.3)),
    ("ell", "hull", (12, 7.5, 9, 3.2), 1.2, ("dome", 1.4)),
    ("line", "accent", [(6, 7), (16, 7)], 2.4, ("flat", 0)),
    ("ell", "dark", (22, 7.5, 3.4, 5.6), 1.6, ("dome", 1.4)),
    ("ell", "hull", (22.5, 7.5, 1.3, 1.3), 3.0, ("dome", 0.4)),
], decor=[(x, y, "glowA") for x in range(3, 9) for y in (3, 12)] + [(23, 7, "glowA"), (23, 8, "glowA"), (2, 7, "glowC"), (2, 8, "glowC"), (14, 6, "win"), (14, 9, "win"), (10, 6, "win"), (10, 9, "win")])


# UESC Warden minelayer: broad stern with a mine bay and two magazine pods
R.DEFS["minelayer"] = dict(size=(24, 17), parts=[
    ("ell", "hull", (7, 2.6, 5, 1.4), 1.0, ("dome", 0.8)), ("ell", "hull", (7, 14.4, 5, 1.4), 1.0, ("dome", 0.8)),
    ("rect", "hull", (6, 3, 8, 13), 0.6, ("bevel", 0.4)),
    ("poly", "hull", [(2, 4), (14, 4.5), (22, 8.5), (14, 12.5), (2, 13)], 1.2, ("bevel", 1.0)),
    ("rect", "dark", (1, 6, 4, 11), 1.6, ("bevel", 0.3)),
    ("ell", "accent", (10, 5.5, 2.2, 1.6), 1.8, ("dome", 0.6)), ("ell", "accent", (10, 11.5, 2.2, 1.6), 1.8, ("dome", 0.6)),
    ("ell", "hull", (17, 8.5, 2.2, 2.2), 2.4, ("dome", 0.8)),
], decor=[(x, y, "glowA") for x in range(4, 10) for y in (2, 15)] + [(2, 7, "glowB"), (2, 10, "glowB"), (20, 8, "win"), (20, 9, "win"), (13, 8, "win")])

# Kharr Vorkhan dreadnought: armoured wedge built around a spinal blast cannon
R.DEFS["dread"] = dict(size=(58, 40), parts=[
    ("poly", "hull", [(16, 14), (40, 1), (33, 0), (8, 6), (2, 11)], 1.0, ("bevel", 1.0)),
    ("poly", "hull", [(16, 26), (40, 39), (33, 40), (8, 34), (2, 29)], 1.0, ("bevel", 1.0)),
    ("poly", "hull", [(3, 10), (32, 12), (44, 20), (32, 28), (3, 30), (0, 20)], 1.2, ("bevel", 1.6)),
    ("rect", "dark", (30, 17, 56, 23), 1.6, ("bevel", 0.6)),
    ("rect", "accent", (53, 16, 57, 24), 1.8, ("bevel", 0.5)),
    ("ell", "accent", (38, 20, 2.2, 4.2), 2.0, ("dome", 0.6)),
    ("ell", "accent", (46, 20, 2.0, 3.6), 2.0, ("dome", 0.6)),
    ("ell", "hull", (17, 20, 8.5, 6), 1.6, ("dome", 2.2)),
    ("line", "accent", [(8, 8), (34, 1)], 2.4, ("flat", 0)), ("line", "accent", [(8, 32), (34, 39)], 2.4, ("flat", 0)),
    ("line", "accent", [(10, 11), (26, 5)], 2.0, ("flat", 0)), ("line", "accent", [(10, 29), (26, 35)], 2.0, ("flat", 0)),
    ("rect", "dark", (1, 15, 5, 25), 1.0, ("bevel", 0.3)),
], decor=[(57, 19, "glowB"), (57, 20, "glowB"), (56, 19, "glowB"), (56, 20, "glowB"), (38, 20, "glowB"), (46, 20, "glowB")]
    + [(1, y, "glowA") for y in range(16, 25)] + [(38, 0, "glowB"), (38, 39, "glowB"), (17, 19, "win"), (17, 21, "win"), (24, 15, "win"), (24, 25, "win")])

# proximity mine: dark spiked sphere
_mparts = [("ell", "dark", (4, 4, 2.6, 2.6), 1.4, ("dome", 1.2))]
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    _mparts.insert(0, ("line", "hull", [(4, 4), (4 + 4 * math.cos(a), 4 + 4 * math.sin(a))], 0.8, ("flat", 0)))
R.DEFS["mine"] = dict(size=(9, 9), parts=_mparts, decor=[(4, 4, "glowB")])

# laser buoy: a small hexagonal turret platform with an emitter
_lp = [(5.5 + 5 * math.cos(k * math.pi / 3), 5.5 + 5 * math.sin(k * math.pi / 3)) for k in range(6)]
R.DEFS["laserbuoy"] = dict(size=(12, 12), parts=[
    ("poly", "hull", _lp, 1.0, ("bevel", 0.8)),
    ("ell", "accent", (5.5, 5.5, 2.4, 2.4), 2.0, ("dome", 0.8)),
], decor=[(5, 5, "glowC"), (6, 5, "glowC"), (5, 6, "glowC"), (6, 6, "glowC")])

# sensor buoy
R.DEFS["buoy"] = dict(size=(11, 11), parts=[
    ("line", "dark", [(5, 5), (5, 0)], 0.8, ("flat", 0)),
    ("ell", "hull", (5, 6, 3.2, 3.2), 1.2, ("dome", 1.4)),
    ("rect", "accentT", (2, 6, 8, 6), 2.6, ("flat", 0)),
], decor=[(5, 0, "glowB")])


def pip(px, py, poly):
    """vectorised point-in-polygon (ray casting)"""
    inside = np.zeros(px.shape, bool)
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        cond = ((y1 > py) != (y2 > py))
        xint = (x2 - x1) * (py - y1) / ((y2 - y1) + 1e-9) + x1
        inside ^= cond & (px < xint)
    return inside


def erode_dist(mask, maxd=3):
    d = np.zeros(mask.shape, float); m = mask.copy()
    for _ in range(maxd):
        d += m
        p = np.pad(m, 1)
        m = m & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return d


def build_rot(name, fac, angle, scale=1.0, size=None):
    df = R.DEFS[name]
    s = scale
    W, H = df["size"][0] * s, df["size"][1] * s
    S = size or int(math.ceil(math.hypot(W, H))) + 2
    c0 = np.array([(W - 1) / 2, (H - 1) / 2])
    cN = (S - 1) / 2
    ca, sa = math.cos(angle), math.sin(angle)
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    rx, ry = xx - cN, yy - cN
    ox = rx * ca + ry * sa + c0[0]
    oy = -rx * sa + ry * ca + c0[1]

    def fwd(x, y):
        x, y = x - c0[0], y - c0[1]
        return (x * ca - y * sa + cN, x * sa + y * ca + cN)

    mat = np.full((S, S), "", dtype=object)
    hgt = np.zeros((S, S))
    for kind, m, args, base, prof in df["parts"]:
        pk, pv = prof
        if kind == "ell":
            if pk == "ring":
                continue
            cx, cy, a_, b_ = [v * s for v in args]
            a_, b_ = max(a_, 0.6), max(b_, 0.6)
            r = ((ox - cx) / a_) ** 2 + ((oy - cy) / b_) ** 2
            mk = r <= 1
            ph = np.sqrt(np.clip(1 - r, 0, 1))
        elif kind == "ring":
            cx, cy, ro, ri = [v * s for v in args]
            rr = np.hypot(ox - cx, oy - cy)
            mk = (rr <= ro) & (rr > ri)
            mid, half = (ro + ri) / 2, (ro - ri) / 2
            ph = np.sqrt(np.clip(1 - ((rr - mid) / half) ** 2, 0, 1))
        elif kind == "rect":
            x0, y0, x1, y1 = [v * s for v in args]
            mk = (ox >= x0 - 0.5) & (ox <= x1 + 0.5) & (oy >= y0 - 0.5) & (oy <= y1 + 0.5)
            ph = erode_dist(mk) / 3
        elif kind == "poly":
            mk = pip(ox + 0.5, oy + 0.5, [(x * s, y * s) for x, y in args])
            ph = erode_dist(mk) / 3
        elif kind == "line":
            im = Image.new("L", (S, S), 0)
            pts = [fwd(x * s, y * s) for x, y in args]
            ImageDraw.Draw(im).line(pts, fill=255, width=1)
            mk = np.array(im) > 0
            ph = np.zeros((S, S))
        h = base + pv * ph
        mat[mk] = m
        hgt[mk] = h[mk]
    dec = []
    for x, y, k in df["decor"]:
        fx, fy = fwd(x * s, y * s)
        ix, iy = int(round(fx)), int(round(fy))
        if 0 <= ix < S and 0 <= iy < S and mat[iy, ix] != "":
            dec.append((ix, iy, k))
    pal = ST[fac]
    ramps = {"hull": pal["hull"], "accent": pal["accent"], "dark": pal["dark"], "med": ST["med"], "dome": ST["dome"],
             "accentT": [tuple(int(c * f) for c in ST["teal"]) for f in (0.55, 0.8, 1.0)]}
    hp = np.pad(hgt, 1)
    dx = (hp[1:-1, 2:] - hp[1:-1, :-2]) / 2
    dy = (hp[2:, 1:-1] - hp[:-2, 1:-1]) / 2
    nz = np.full_like(dx, 1.4)
    nl = np.sqrt(dx ** 2 + dy ** 2 + nz ** 2)
    L = np.array([-0.55, -0.62, 0.56]); L /= np.linalg.norm(L)
    v = np.clip(0.18 + 0.95 * ((-dx * L[0] - dy * L[1] + nz * L[2]) / nl), 0, 1)
    bay = BAYER[yy.astype(int) % 4, xx.astype(int) % 4]
    out = np.zeros((S, S, 4), np.uint8)
    for m, ramp in ramps.items():
        sel = mat == m
        if not sel.any():
            continue
        k = len(ramp)
        idx = np.clip(np.floor(v * (k - 1) + 0.5 + bay * ST["dither"]), 0, k - 1).astype(int)
        out[sel, :3] = np.array(ramp, np.uint8)[idx[sel]]
        out[sel, 3] = 255
    for x, y, k in dec:
        c = ST["teal"] if k == "teal" else pal[k]
        out[y, x] = (*c, 255)
    a = out[:, :, 3] > 0
    p = np.pad(a, 1)
    nb = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~a
    oc = tuple(int(c * 0.45) for c in pal["hull"][0])
    out[nb] = (*oc, 255)
    return Image.fromarray(out, "RGBA")


# ================= Mars Free States: blocky industrial hulls, exposed girders, long railgun spines
R.DEFS["mescort"] = dict(size=(21, 14), parts=[
    ("rect", "accent", (0, 1, 7, 4.5), 1.0, ("bevel", 0.5)), ("rect", "accent", (0, 9.5, 7, 13), 1.0, ("bevel", 0.5)),
    ("rect", "hull", (3, 3.5, 16, 10.5), 1.2, ("bevel", 1.0)),
    ("poly", "hull", [(15, 3.5), (20.5, 6), (20.5, 8), (15, 10.5)], 1.3, ("bevel", 0.8)),
    ("line", "dark", [(9, 7), (21, 7)], 1.2, ("flat", 0)),
    ("rect", "dark", (7, 5.5, 9, 8.5), 1.6, ("bevel", 0.2)),
], decor=[(0, 2, "glowA"), (0, 3, "glowA"), (0, 10, "glowA"), (0, 11, "glowA"), (20, 7, "glowB"), (11, 5, "win"), (11, 9, "win")])
R.DEFS["mcruiser"] = dict(size=(37, 23), parts=[
    ("rect", "accent", (7, 1, 22, 6), 1.0, ("bevel", 0.6)), ("rect", "accent", (7, 17, 22, 22), 1.0, ("bevel", 0.6)),
    ("rect", "hull", (2, 5, 29, 18), 1.2, ("bevel", 1.4)),
    ("rect", "dark", (14, 10, 37, 13), 1.8, ("bevel", 0.4)),
    ("rect", "accent", (33, 9.5, 36, 13.5), 2.0, ("bevel", 0.4)),
    ("line", "dark", [(4, 6.5), (27, 6.5)], 1.0, ("flat", 0)), ("line", "dark", [(4, 16.5), (27, 16.5)], 1.0, ("flat", 0)),
    ("line", "dark", [(10, 5), (10, 18)], 0.8, ("flat", 0)), ("line", "dark", [(18, 5), (18, 18)], 0.8, ("flat", 0)),
    ("rect", "hull", (5, 8.5, 12, 14.5), 1.6, ("dome", 1.2)),
    ("rect", "dark", (0, 7, 3, 16), 1.0, ("bevel", 0.3)),
], decor=[(0, y, "glowA") for y in range(8, 16)] + [(36, 11, "glowB"), (36, 12, "glowB"), (8, 10, "win"), (8, 13, "win"), (23, 8, "win"), (23, 15, "win")])
R.DEFS["mcarrier"] = dict(size=(54, 34), parts=[
    ("rect", "accent", (10, 1, 42, 8), 1.0, ("bevel", 0.8)), ("rect", "accent", (10, 26, 42, 33), 1.0, ("bevel", 0.8)),
    ("rect", "hull", (4, 7, 46, 27), 1.2, ("bevel", 1.6)),
    ("poly", "hull", [(45, 9), (53, 14), (53, 20), (45, 25)], 1.3, ("bevel", 1.0)),
    ("rect", "dark", (12, 2.5, 40, 5), 1.4, ("bevel", 0.2)), ("rect", "dark", (12, 29, 40, 31.5), 1.4, ("bevel", 0.2)),
    ("line", "dark", [(8, 12), (40, 12)], 1.0, ("flat", 0)), ("line", "dark", [(8, 22), (40, 22)], 1.0, ("flat", 0)),
    ("rect", "hull", (28, 13.5, 38, 20.5), 1.7, ("dome", 1.6)),
    ("rect", "dark", (0, 10, 5, 24), 1.0, ("bevel", 0.3)),
], decor=[(0, y, "glowA") for y in range(11, 24)] + [(53, 17, "glowB"), (30, 15, "win"), (30, 19, "win"), (35, 15, "win"), (35, 19, "win")]
    + [(x, 3, "glowC") for x in (16, 24, 32)] + [(x, 30, "glowC") for x in (16, 24, 32)])
R.DEFS["mfighter"] = dict(size=(9, 7), parts=[
    ("rect", "accent", (0, 0, 4, 7), 1.0, ("bevel", 0.4)), ("rect", "hull", (2, 2, 7, 5), 1.2, ("bevel", 0.5)),
    ("poly", "hull", [(6.5, 2), (9, 3.5), (6.5, 5)], 1.2, ("bevel", 0.4)),
], decor=[(0, 3, "glowA"), (8, 3, "glowB")])
R.DEFS["mfreighter"] = dict(size=(23, 14), parts=[
    ("rect", "accent", (2, 1, 13, 6), 1.0, ("bevel", 0.6)), ("rect", "accent", (2, 8, 13, 13), 1.0, ("bevel", 0.6)),
    ("line", "dark", [(1, 7), (16, 7)], 1.4, ("flat", 0)),
    ("rect", "hull", (14, 3, 21, 11), 1.3, ("bevel", 1.0)), ("poly", "hull", [(20, 4), (23, 6), (23, 8), (20, 10)], 1.3, ("bevel", 0.6)),
], decor=[(0, 6, "glowA"), (0, 7, "glowA"), (18, 5, "win"), (18, 8, "win"), (7, 3, "glowC"), (7, 10, "glowC")])
R.DEFS["mcolony"] = dict(size=(30, 18), parts=[
    ("ell", "hull", (12, 9, 9, 8), 1.2, ("dome", 2.0)), ("rect", "accent", (19, 6, 27, 12), 1.0, ("bevel", 0.6)),
    ("rect", "dark", (0, 6, 4, 12), 1.0, ("bevel", 0.3)), ("line", "dark", [(4, 9), (20, 9)], 1.0, ("flat", 0)),
    ("poly", "hull", [(26, 6.5), (30, 8.5), (30, 9.5), (26, 11.5)], 1.2, ("bevel", 0.5)),
], decor=[(0, 8, "glowA"), (0, 9, "glowA"), (0, 10, "glowA"), (9, 6, "win"), (14, 6, "win"), (9, 12, "win"), (14, 12, "win"), (12, 9, "glowC")])
R.DEFS["mhospital"] = dict(size=(21, 14), parts=[
    ("rect", "med", (2, 3, 17, 11), 1.2, ("bevel", 1.0)), ("poly", "med", [(16, 3), (21, 6), (21, 8), (16, 11)], 1.2, ("bevel", 0.6)),
    ("rect", "accent", (0, 1, 8, 4), 1.0, ("bevel", 0.4)), ("rect", "accent", (0, 10, 8, 13), 1.0, ("bevel", 0.4)),
    ("rect", "accentT", (8, 6, 12, 8), 1.5, ("flat", 0)), ("rect", "accentT", (9, 5, 11, 9), 1.5, ("flat", 0)),
], decor=[(0, 2, "glowA"), (0, 11, "glowA"), (20, 7, "glowB")])
R.DEFS["mfrigate"] = dict(size=(46, 18), parts=[
    ("rect", "accent", (3, 1, 18, 5), 1.0, ("bevel", 0.6)), ("rect", "accent", (3, 13, 18, 17), 1.0, ("bevel", 0.6)),
    ("rect", "hull", (1, 4, 22, 14), 1.2, ("bevel", 1.3)),
    ("rect", "dark", (14, 7, 45, 11), 1.9, ("bevel", 0.5)),
    ("rect", "accent", (24, 6, 27, 12), 2.1, ("bevel", 0.4)), ("rect", "accent", (33, 6.5, 35.5, 11.5), 2.1, ("bevel", 0.4)),
    ("rect", "accent", (42, 6, 46, 12), 2.1, ("bevel", 0.4)),
    ("rect", "hull", (4, 6.5, 11, 11.5), 1.6, ("dome", 1.0)),
], decor=[(1, y, "glowA") for y in range(6, 13)] + [(45, 8, "glowB"), (45, 9, "glowB"), (25, 9, "glowC"), (34, 9, "glowC"), (6, 7, "win"), (6, 10, "win")])
# Tharsis Dock: a drum habitat with two long mining arms (two-fold symmetry)
_mparts, _mdec = [], []
for sgn in (-1, 1):
    _mparts.append(("rect", "accent", (2 if sgn < 0 else 42, 27, 18 if sgn < 0 else 58, 33), 1.0, ("bevel", 0.8)))
    cx = 4 if sgn < 0 else 56
    _mparts.append(("rect", "hull", (cx - 4, 22, cx + 4, 38), 1.2, ("bevel", 1.0)))
    _mdec += [(cx, 24, "glowB"), (cx, 36, "glowB")]
    _mparts.append(("rect", "hull", (24, 2 if sgn < 0 else 46, 36, 14 if sgn < 0 else 58), 1.1, ("bevel", 1.0)))
    _mdec += [(30, 4 if sgn < 0 else 56, "glowC")]
_mparts += [("ell", "hull", (30, 30, 15, 15), 1.4, ("dome", 2.6)), ("ring", "accent", (30, 30, 15, 12.5), 1.8, ("ring", 0.8)),
            ("ell", "dark", (30, 30, 5, 5), 2.6, ("dome", 0.6)), ("line", "dark", [(15, 30), (45, 30)], 2.0, ("flat", 0))]
_mdec += [(30, 30, "glowA"), (29, 30, "glowA"), (31, 30, "glowA")] + [(30 + 9 * math.cos(a), 30 + 9 * math.sin(a), "win") for a in (0.6, 2.2, 3.8, 5.4)]
R.DEFS["mdock"] = dict(size=(60, 60), parts=_mparts, decor=_mdec)

SHIPS = {
    # key: (def, faction, scale)
    "c_fighter": ("fighter", "concord", 1.0),
    "c_escort": ("escort", "concord", 1.0),
    "c_cruiser": ("cruiser", "concord", 1.0),
    "c_carrier": ("carrier", "concord", 1.0),
    "c_hospital": ("medical", "concord", 1.0),
    "c_colony": ("colony", "concord", 1.0),
    "c_freighter": ("freighter", "concord", 0.9),
    "c_science": ("science", "concord", 1.0),
    "c_minelayer": ("minelayer", "concord", 1.0),
    "k_fighter": ("kfighter", "kharr", 1.0),
    "k_raider": ("raider", "kharr", 1.0),
    "k_warbird": ("warbird", "kharr", 1.0),
    "k_carrier": ("kcarrier", "kharr", 1.45),
    "k_dread": ("dread", "kharr", 1.05),
    "k_colony": ("colony", "kharr", 1.0),
    "k_freighter": ("freighter", "kharr", 0.9),
    "m_fighter": ("mfighter", "mars", 1.0),
    "m_escort": ("mescort", "mars", 1.0),
    "m_cruiser": ("mcruiser", "mars", 1.0),
    "m_carrier": ("mcarrier", "mars", 1.0),
    "m_hospital": ("mhospital", "mars", 1.0),
    "m_colony": ("mcolony", "mars", 1.0),
    "m_freighter": ("mfreighter", "mars", 0.95),
    "m_frigate": ("mfrigate", "mars", 1.0),
}
STATIC = {
    "c_starbase": ("starbase", "concord", 1.25),
    "k_starbase": ("kfortress", "kharr", 1.15),
    "n_post": ("tradepost", "neutral", 1.0),
    "m_starbase": ("mdock", "mars", 1.15),
    "c_buoy": ("buoy", "concord", 1.0),
    "c_mine": ("mine", "concord", 1.0),
    "c_laserbuoy": ("laserbuoy", "concord", 1.1),
}

meta = {"ships": {}, "static": {}}
for key, (dn, fac, sc) in SHIPS.items():
    df = R.DEFS[dn]
    W, H = df["size"][0] * sc, df["size"][1] * sc
    S = int(math.ceil(math.hypot(W, H))) + 2
    sheet = Image.new("RGBA", (S * DIRS, S), (0, 0, 0, 0))
    for i in range(DIRS):
        fr = build_rot(dn, fac, i * 2 * math.pi / DIRS, sc, S)
        sheet.alpha_composite(fr, (i * S, 0))
    sheet.save(f"{OUT}/{key}.png")
    meta["ships"][key] = {"frame": S, "len": round(max(W, H))}
for key, (dn, fac, sc) in STATIC.items():
    im = build_rot(dn, fac, 0, sc)
    im.save(f"{OUT}/{key}.png")
    meta["static"][key] = {"size": im.width}

# ---- effects
def boom_frames(n=7, size=26):
    rnd = random.Random(3)
    b = ST["boom"]
    sheet = Image.new("RGBA", (size * n, size), (0, 0, 0, 0))
    for f in range(n):
        im = Image.new("RGBA", (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        t = f / (n - 1)
        r = 3 + 9 * math.sqrt(t)
        c = size // 2
        for y in range(-12, 13):
            for x in range(-12, 13):
                dd = math.hypot(x, y) + rnd.random() * 1.8
                if dd > r:
                    continue
                q = dd / r
                if t > 0.55 and q < (t - 0.45) * 1.6:
                    continue
                col = b[0] if q < 0.3 - t * 0.3 else b[1] if q < 0.55 else b[2] if q < 0.8 else b[3]
                if q > 0.78 and (x + y + f) % 2:
                    continue
                d.point((c + x, c + y), fill=(*col, 255))
        for i in range(int(6 * t) + 2):
            a = rnd.random() * 6.28; rr = r + 1 + rnd.random() * 3
            d.point((round(c + rr * math.cos(a)), round(c + rr * math.sin(a))), fill=(*b[rnd.randrange(1, 4)], 255))
        sheet.alpha_composite(im, (f * size, 0))
    return sheet
boom_frames().save(f"{OUT}/boom.png")
boom_frames(5, 12).resize((60, 12), Image.NEAREST)
small = Image.new("RGBA", (40, 8), (0, 0, 0, 0))
dd = ImageDraw.Draw(small)
for f in range(5):
    c = 4 + f * 8
    rr = [1, 2, 3, 3, 2][f]
    col = ST["boom"][min(3, f)]
    for k in range(-rr, rr + 1):
        dd.point((c + k, 4), fill=(*col, 255)); dd.point((c, 4 + k), fill=(*col, 255))
    if f < 3:
        dd.point((c, 4), fill=(255, 255, 255, 255))
small.save(f"{OUT}/spark.png")

def torp(col):
    im = Image.new("RGBA", (5, 5), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    dim = tuple(int(v * 0.55) for v in col)
    for p in ((2, 1), (1, 2), (3, 2), (2, 3)):
        d.point(p, fill=(*col, 255))
    for p in ((2, 0), (0, 2), (4, 2), (2, 4)):
        d.point(p, fill=(*dim, 200))
    d.point((2, 2), fill=(255, 255, 255, 255))
    return im
torp((255, 110, 60)).save(f"{OUT}/torp_c.png")
torp((120, 255, 110)).save(f"{OUT}/torp_k.png")

# colony dome marker (drawn on colonised planets)
def colony_marker(fac):
    im = Image.new("RGBA", (11, 7), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pal = ST[fac]
    d.rectangle([0, 5, 10, 6], fill=(*pal["hull"][1], 255))
    for cx in (2, 5, 8):
        d.ellipse([cx - 2, 1, cx + 2, 5], fill=(*ST["dome"][2], 255))
        d.point((cx - 1, 2), fill=(*ST["dome"][3], 255))
    d.point((5, 0), fill=(*pal["glowA"], 255))
    return im
colony_marker("concord").save(f"{OUT}/dome_c.png")
colony_marker("kharr").save(f"{OUT}/dome_k.png")

# ---- HUD icons (36x24 native, x3)
def icon(dn, fac, sc, ang=-0.0):
    im = Image.new("RGBA", (36, 24), (0, 0, 0, 0))
    spr = build_rot(dn, fac, ang, sc)
    bbox = spr.getbbox()
    spr = spr.crop(bbox)
    im.alpha_composite(spr, ((36 - spr.width) // 2, (24 - spr.height) // 2))
    return im.resize((108, 72), Image.NEAREST)
ICONS = {"escort": ("escort", 1.0), "cruiser": ("cruiser", 0.95), "carrier": ("carrier", 0.6), "hospital": ("medical", 1.1),
         "colony": ("colony", 1.0), "freighter": ("freighter", 1.2)}
for k, (dn, sc) in ICONS.items():
    icon(dn, "concord", sc).save(f"{OUT}/icon_{k}.png")
for k, (dn, sc) in {"raider": ("raider", 1.1), "warbird": ("warbird", 0.7), "kcarrier": ("kcarrier", 0.62),
                    "kfreighter": ("freighter", 1.2), "kcolony": ("colony", 1.0), "kdread": ("dread", 0.56)}.items():
    icon(dn, "kharr", sc).save(f"{OUT}/icon_{k}.png")
icon("fighter", "concord", 2.5).save(f"{OUT}/icon_fighter.png")
icon("kfighter", "kharr", 2.5).save(f"{OUT}/icon_kfighter.png")
icon("starbase", "concord", 0.55).save(f"{OUT}/icon_starbase.png")
icon("kfortress", "kharr", 0.38).save(f"{OUT}/icon_kstarbase.png")
icon("tradepost", "neutral", 0.6).save(f"{OUT}/icon_post.png")
icon("science", "concord", 1.25).save(f"{OUT}/icon_science.png")
icon("buoy", "concord", 2.0).save(f"{OUT}/icon_buoy.png")
icon("minelayer", "concord", 1.25).save(f"{OUT}/icon_minelayer.png")
icon("mine", "concord", 2.2).save(f"{OUT}/icon_mine.png")
icon("laserbuoy", "concord", 1.8).save(f"{OUT}/icon_laserbuoy.png")
for k, (dn, sc) in {"mescort": ("mescort", 1.15), "mcruiser": ("mcruiser", 0.85), "mcarrier": ("mcarrier", 0.6), "mhospital": ("mhospital", 1.1),
                    "mcolony": ("mcolony", 0.95), "mfreighter": ("mfreighter", 1.15), "mfrigate": ("mfrigate", 0.72), "mfighter": ("mfighter", 2.5),
                    "mstarbase": ("mdock", 0.42)}.items():
    icon(dn, "mars", sc).save(f"{OUT}/icon_{k}.png")

# ---- world background 1400 x 900
MAPS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "game", "maps.json")))["maps"]
WW, WH = 1400, 900
MAP = MAPS[0]
def _hx(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
ION_PALS = {   # the same palettes as ION_PALETTES in src/game/data.ts
    "blue": [_hx(h) for h in ['#04101e', '#08223c', '#0e3c60', '#1e6e8c', '#50b4c8']],
    "green": [_hx(h) for h in ['#06140c', '#0c2c18', '#165030', '#2a8050', '#60c088']],
    "violet": [_hx(h) for h in ['#120620', '#26104a', '#441c78', '#7034a8', '#a868dc']],
    "amber": [_hx(h) for h in ['#1a0c04', '#3a1c06', '#64340c', '#9a5a18', '#d89640']],
}
def world_bg():
    yy, xx = np.mgrid[0:WH, 0:WW]
    base = np.zeros((WH, WW, 3), np.uint8); base[:] = ST["bg"]
    n = R.fbm(WW, WH, 5 + MAPS.index(MAP) * 17, 160, 5)
    shape = 0.55 + 0.45 * np.sin(xx / 260.0 + 1.3) * np.cos(yy / 210.0)
    neb = np.clip((n - 0.45) * 2.0 * shape, 0, 1) * 0.85
    R.quant(base, neb > 0.03, neb, [ST["bg"]] + ST["neb"][:5], ST["dither"])
    # ion nebulae
    n2 = R.fbm(WW, WH, 19, 60, 4)
    ion = np.zeros((WH, WW))
    for c in MAP["ion"]:
        # v0.14: each storm in its own colours (maps.json "style"); the game swirls a brighter copy over it in live space
        d = np.hypot(xx - c["x"], yy - c["y"]) / c["r"]
        one = np.clip((1.05 - d) * 1.3 + (n2 - 0.5) * 1.1, 0, 1) ** 1.3
        ion = np.maximum(ion, one)
        b2 = base.copy()
        sel = one > 0.16 + BAYER[yy % 4, xx % 4] * 0.12
        R.quant(b2, sel, one * 0.8, ION_PALS.get(c.get("style", "blue"), ST["neb2"]), ST["dither"])
        base[sel] = b2[sel]
    img = Image.fromarray(base, "RGB").convert("RGBA")
    d = ImageDraw.Draw(img)
    rnd = random.Random(11 + MAPS.index(MAP))
    for i in range(int(1300 * WW * WH / 1260000)):
        x, y = rnd.randrange(WW), rnd.randrange(WH)
        c = rnd.choice(ST["stars"])
        f = rnd.choice([0.35, 0.5, 0.7, 1.0])
        d.point((x, y), fill=tuple(int(v * f) for v in c))
        if f >= 0.7: TWINKLE.append([x, y, "#%02x%02x%02x" % tuple(c), 1 if f == 1.0 else 0])
        if rnd.random() < 0.025:
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                d.point((x + ox, y + oy), fill=tuple(int(v * 0.45) for v in c))
    for i in range(140 if MAP["ion"] else 0):  # ion sparkles
        c = rnd.choice(MAP["ion"])
        a = rnd.random() * 6.28; rr = rnd.random() * c["r"] * 0.9
        d.point((c["x"] + rr * math.cos(a), c["y"] + rr * math.sin(a)), fill=(180, 220, 255))
    return img, neb, ion
def planet(img, cx, cy, r, ocean, land, seed):
    arr = np.array(img)
    W, H = img.size
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - cy) / r
    rr = dx * dx + dy * dy
    m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    land_n = R.fbm(W, H, seed, 26, 4)
    u = np.clip((np.arctan2(dx, z) * r * 0.9 + cx).astype(int), 0, W - 1)
    v = np.clip((dy * r + cy).astype(int), 0, H - 1)
    isl = land_n[v, u] > 0.53
    sub = arr[:, :, :3].copy()
    R.quant(sub, m & ~isl, lit, ocean, ST["dither"] * 0.8)
    R.quant(sub, m & isl, lit, land, ST["dither"] * 0.8)
    cl = R.fbm(W, H, seed + 5, 14, 3)
    cu = cl[np.clip((v * 1.3).astype(int) % H, 0, H - 1), np.clip((u * 0.7 + 40).astype(int) % W, 0, W - 1)]
    cloud = m & (cu > 0.63) & (lit > 0.15)
    sub[cloud] = [int(c * 0.9) for c in ST["cloud"]]
    night = m & (lit < 0.12 + BAYER[yy % 4, xx % 4] * 0.08)
    sub[night] = ST["night"]
    p = np.pad(m, 1)
    edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    sub[edge & (lit > 0.2)] = ST["atmo"]
    arr[:, :, :3] = sub
    return Image.fromarray(arr, "RGBA")
def moon(img, cx, cy, r):
    arr = np.array(img); H, W = arr.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - cy) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    sub = arr[:, :, :3].copy()
    R.quant(sub, m, lit, ST["moon"], ST["dither"])
    rnd = random.Random(cx * 7 + cy)
    for i in range(int(r * 1.4)):
        a = rnd.random() * 6.28; q = rnd.random() * (r - 1)
        x, y = int(cx + q * math.cos(a)), int(cy + q * math.sin(a))
        sub[y, x] = ST["crystal"]
        if rnd.random() < 0.4:
            sub[y - 1, x] = (90, 170, 210)
    arr[:, :, :3] = sub
    return Image.fromarray(arr, "RGBA")
def rocks(img, cx, cy, spread, n, seed):
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.random() * 6.28; q = rnd.random() ** 0.7 * spread
        x, y = cx + q * math.cos(a), cy + q * math.sin(a) * 0.75
        r = rnd.choice([1.5, 2, 2.5, 3, 3.5, 4.5])
        ROCKS.append((x, y, r))
        arr = np.array(img); H, W = arr.shape[:2]
        x0, x1, y0, y1 = int(x - r - 2), int(x + r + 3), int(y - r - 2), int(y + r + 3)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        dx, dy = (xx + 0.5 - x) / r, (yy + 0.5 - y) / r
        rr = dx * dx + dy * dy
        jag = R.value_noise(x1 - x0, y1 - y0, 2, seed + i) * 0.5
        m = rr <= 1 - jag * 0.6
        z = np.sqrt(np.clip(1 - rr, 0, 1))
        L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
        lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
        sub = arr[y0:y1, x0:x1, :3].copy()
        R.quant(sub, m, lit, ST["rock"], ST["dither"])
        if rnd.random() < 0.35 and m.any():
            ys, xs = np.nonzero(m); j = rnd.randrange(len(ys))
            sub[ys[j], xs[j]] = (200, 175, 120)
        arr[y0:y1, x0:x1, :3] = sub
        img = Image.fromarray(arr, "RGBA")
    return img


# ---- charted-but-not-live map: the Sensor Grid look
def sensor_world():
    yy, xx = np.mgrid[0:WH, 0:WW]
    a = np.zeros((WH, WW, 3), np.uint8); a[:] = (2, 12, 14)
    a[(xx % 16 == 0) | (yy % 16 == 0)] = (8, 34, 38)
    a[(xx % 64 == 0) | (yy % 64 == 0)] = (14, 56, 60)
    def hatch(field, thr, mod, fill, edge):
        m = field > thr
        p = np.pad(m, 1)
        e = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        a[m & mod] = fill; a[e] = edge
    hatch(NEB, 0.22, (xx + yy) % 5 == 0, (54, 38, 84), (96, 70, 140))
    hatch(ION, 0.25, (xx - yy) % 4 == 0, (34, 60, 120), (90, 130, 220))
    im = Image.fromarray(a, "RGB"); d = ImageDraw.Draw(im)
    rnd = random.Random(4)
    for i in range(int(260 * WW * WH / 1260000)):
        d.point((rnd.randrange(WW), rnd.randrange(WH)), fill=(28, 70, 74))
    for p in MAP["planets"]:
        cx, cy, r = p["x"], p["y"], p["r"]
        for yy_ in range(-r, r + 1, 3):
            for xx_ in range(-r, r + 1, 3):
                if xx_ * xx_ + yy_ * yy_ < r * r: d.point((cx + xx_, cy + yy_), fill=(14, 48, 24))
        for k in (-0.6, -0.2, 0.2, 0.6):
            w = r * math.sqrt(1 - k * k); d.line([(cx - w, cy + k * r), (cx + w, cy + k * r)], fill=(50, 120, 66))
        for k in (-0.55, 0, 0.55):
            d.ellipse([cx - r * abs(k) - 0.5, cy - r, cx + r * abs(k) + 0.5, cy + r], outline=(50, 120, 66))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(160, 255, 170))
    for n in MAP["nodes"]:
        if n["kind"] == "lumen":
            d.ellipse([n["x"] - 10, n["y"] - 10, n["x"] + 10, n["y"] + 10], outline=(70, 160, 90))
            d.line([(n["x"] - 3, n["y"]), (n["x"] + 3, n["y"])], fill=(140, 240, 255)); d.line([(n["x"], n["y"] - 3), (n["x"], n["y"] + 3)], fill=(140, 240, 255))
    for x, y, r in ROCKS:
        if r >= 3: d.ellipse([x - r, y - r, x + r, y + r], outline=(130, 118, 74))
        else: d.point((x, y), fill=(150, 136, 84))
    return im
# ---- living map: rotating planets, small orbiting moons, rotating stations, twinkling stars
def periodic_noise(Wt, H, seed, base, oct):
    f = R.fbm(Wt * 2, H, seed, base, oct)
    x = np.arange(Wt)[None, :] / Wt
    return f[:, Wt:] * (1 - x) + f[:, :Wt] * x

def planet_frames(r, ocean, land, seed, n=48):
    S = 2 * r + 4
    c = S / 2
    yy, xx = np.mgrid[0:S, 0:S]
    dx, dy = (xx + 0.5 - c) / r, (yy + 0.5 - c) / r
    rr = dx * dx + dy * dy
    m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    Wt = int(2 * math.pi * r * 0.9)
    land_n = periodic_noise(Wt, S, seed, 26, 4)
    cl_n = periodic_noise(Wt, S, seed + 5, 14, 3)
    lon = np.arctan2(dx, z)
    v = np.clip((dy * r + c).astype(int), 0, S - 1)
    p_ = np.pad(m, 1)
    edge = m & ~(p_[:-2, 1:-1] & p_[2:, 1:-1] & p_[1:-1, :-2] & p_[1:-1, 2:])
    sheet = Image.new("RGBA", (S * n, S), (0, 0, 0, 0))
    for k in range(n):
        off = k / n * 2 * math.pi
        u = (((lon + off) / (2 * math.pi)) * Wt).astype(int) % Wt
        uc = (((lon + off * 1.35 + 1.0) / (2 * math.pi)) * Wt).astype(int) % Wt
        isl = land_n[v, u] > 0.53
        sub = np.zeros((S, S, 3), np.uint8)
        R.quant(sub, m & ~isl, lit, ocean, ST["dither"] * 0.8)
        R.quant(sub, m & isl, lit, land, ST["dither"] * 0.8)
        cloud = m & (cl_n[np.clip((v * 1.3).astype(int), 0, S - 1), uc] > 0.63) & (lit > 0.15)
        sub[cloud] = [int(q * 0.9) for q in ST["cloud"]]
        sub[m & (lit < 0.12 + BAYER[yy % 4, xx % 4] * 0.08)] = ST["night"]
        sub[edge & (lit > 0.2)] = ST["atmo"]
        a = np.zeros((S, S, 4), np.uint8); a[..., :3] = sub; a[..., 3] = m * 255
        sheet.alpha_composite(Image.fromarray(a, "RGBA"), (k * S, 0))
    return sheet, S

def moonlet(r, ramp, seed):
    S = 2 * r + 2
    yy, xx = np.mgrid[0:S, 0:S]
    c = S / 2
    dx, dy = (xx + 0.5 - c) / r, (yy + 0.5 - c) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    sub = np.zeros((S, S, 3), np.uint8)
    R.quant(sub, m, lit * (0.85 + 0.3 * R.value_noise(S, S, 2, seed)), ramp, ST["dither"])
    a = np.zeros((S, S, 4), np.uint8); a[..., :3] = sub; a[..., 3] = m * 255
    return Image.fromarray(a, "RGBA")
moonlet(5, [(30, 30, 44), (80, 80, 100), (150, 150, 170), (210, 210, 225)], 3).save(f"{OUT}/moonlet_a.png")
moonlet(4, [(40, 24, 20), (110, 70, 52), (180, 130, 96), (230, 196, 160)], 7).save(f"{OUT}/moonlet_b.png")

# stations turn slowly: frames over one symmetry period keep the top-left lighting
ROT = {"c_starbase": 90, "k_starbase": 120, "n_post": 60, "m_starbase": 180}
meta["rot"] = {}
for key, deg in ROT.items():
    dn, fac, sc = STATIC[key]
    S = meta["static"][key]["size"]
    n = 16
    sheet = Image.new("RGBA", (S * n, S), (0, 0, 0, 0))
    for k in range(n):
        sheet.alpha_composite(build_rot(dn, fac, math.radians(deg) * k / n, sc, S), (k * S, 0))
    sheet.save(f"{OUT}/{key}_rot.png", optimize=True)
    meta["rot"][key] = {"frame": S, "n": n}


# ---- every skirmish map: real view, sensor-grid view, drifting nebula glow, turning planets, twinkling stars
def kinds(p):
    if p["kind"] == "grey":   # a grey airless moon (Luna)
        g = [(30, 30, 34), (70, 70, 76), (120, 120, 126), (180, 180, 184)]
        return g, [(22, 22, 26), (52, 52, 58), (92, 92, 98), (140, 140, 146)]
    oc = ST["ocean"] if p["kind"] == "ocean" else [(40, 18, 14), (90, 40, 26), (150, 74, 40), (205, 120, 70)]
    ld = ST["land"] if p["kind"] == "ocean" else [(60, 40, 30), (110, 80, 50), (165, 125, 80), (215, 180, 130)]
    return oc, ld

def neb_glow():
    """Brighter wisps of the nebula on a transparent layer; drawn drifting over the map for a slow gas-cloud shimmer."""
    yy, xx = np.mgrid[0:WH, 0:WW]
    a = np.zeros((WH, WW, 4), np.uint8)
    band = (NEB > 0.32) & (NEB < 0.7)
    sel = band & (BAYER[yy % 4, xx % 4] + 0.47 < (NEB - 0.32) * 2.2)
    col = np.array(ST["neb"][3], np.uint8)
    hi = np.array(ST["neb"][4], np.uint8)
    a[sel, :3] = col; a[sel, 3] = 255
    a[sel & (NEB > 0.55), :3] = hi
    # (ion storms are animated by the game itself since v0.14)
    return Image.fromarray(a, "RGBA")

meta["maps"] = {}
for MAP in MAPS:
    WW, WH = MAP["world"]["w"], MAP["world"]["h"]
    mid = MAP["id"]
    TWINKLE = []
    img, NEB, ION = world_bg()
    ROCKS = []
    for p in MAP["planets"]:
        if p.get("art"):   # reuse another map's planet: bake its first frame in
            _f = ART_META_PLANET(p["art"]); _sh = ART_IMAGE(p["art"]).convert("RGBA").crop((0, 0, _f["frame"], _f["frame"]))
            img = img.convert("RGBA"); img.alpha_composite(_sh, (int(p["x"] - _f["frame"] / 2), int(p["y"] - _f["frame"] / 2)))
            continue
        oc, ld = kinds(p)
        img = planet(img, p["x"], p["y"], p["r"], oc, ld, p["seed"])
    for n in MAP["nodes"]:
        if n["kind"] == "lumen":
            img = moon(img, n["x"], n["y"], 10)
        else:
            img = rocks(img, n["x"], n["y"], 34, 26, n["x"] + n["y"])
    for (dx_, dy_, sp_, n_, sd_) in MAP.get("deco", []):
        img = rocks(img, dx_, dy_, sp_, n_, sd_)
    INSIDE = None
    if MAP.get("bounds"):
        # campaign maps can have any shape: outside the play area is a wall of dark dust
        yy_, xx_ = np.mgrid[0:WH, 0:WW]
        INSIDE = pip(xx_ + 0.5, yy_ + 0.5, MAP["bounds"])
        arr = np.array(img.convert("RGB"))
        dn = R.fbm(WW, WH, 300 + MAPS.index(MAP), 50, 5)
        rim = erode_dist(~INSIDE, 4)
        R.quant(arr, ~INSIDE, np.clip(0.1 + dn * 0.55 + (rim < 3) * 0.25, 0, 1), [(4, 3, 4), (14, 11, 11), (28, 22, 20), (46, 37, 31), (70, 57, 46)], ST["dither"])
        img = Image.fromarray(arr, "RGB")
    img.convert("RGB").save(f"{OUT}/world_{mid}.png", optimize=True)
    sw = sensor_world()
    if INSIDE is not None:
        sa = np.array(sw); yy_, xx_ = np.mgrid[0:WH, 0:WW]
        out = ~INSIDE
        sa[out] = (6, 8, 8)
        sa[out & ((xx_ + yy_) % 6 == 0)] = (30, 26, 22)
        p_ = np.pad(INSIDE, 1); edge = INSIDE & ~(p_[:-2, 1:-1] & p_[2:, 1:-1] & p_[1:-1, :-2] & p_[1:-1, 2:])
        sa[edge] = (150, 120, 80)
        sw = Image.fromarray(sa, "RGB")
    sw.save(f"{OUT}/world_sensor_{mid}.png", optimize=True)
    neb_glow().save(f"{OUT}/neb_{mid}.png", optimize=True)
    pl = []
    for i, p in enumerate(MAP["planets"]):
        if p.get("art"):
            pl.append(ART_META_PLANET(p["art"])); continue
        oc, ld = kinds(p)
        sh, S = planet_frames(p["r"], oc, ld, p["seed"])
        sh.save(f"{OUT}/planet_{mid}_{i}.png", optimize=True)
        pl.append({"frame": S, "n": 48})
    meta["maps"][mid] = {"planets": pl, "stars": TWINKLE}
    print("map", mid, len(TWINKLE), "stars")
# campaign intro: the UESC Resolute (a Vigil-class cruiser) drawn large for the title sequence and the archive.
# It is the in-game cruiser sprite itself (heading 0), blown up with hard pixels, so it matches the ships in play.
_cr = Image.open(f"{OUT}/c_cruiser.png"); _h = _cr.size[1]
_cr.crop((0, 0, _h, _h)).resize((_h * 6, _h * 6), Image.NEAREST).save(f"{OUT}/hero_resolute.png", optimize=True)
json.dump(meta, open(f"{OUT}/meta.json", "w"))
print('done')
