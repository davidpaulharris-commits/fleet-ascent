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
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets")
os.makedirs(OUT, exist_ok=True)
BAYER = R.BAYER
DIRS = 16

# extra hull variants
R.DEFS["kcarrier"] = R.DEFS["warbird"]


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


SHIPS = {
    # key: (def, faction, scale)
    "c_fighter": ("fighter", "concord", 1.0),
    "c_escort": ("escort", "concord", 1.0),
    "c_cruiser": ("cruiser", "concord", 1.0),
    "c_carrier": ("carrier", "concord", 1.0),
    "c_hospital": ("medical", "concord", 1.0),
    "c_colony": ("colony", "concord", 1.0),
    "c_freighter": ("freighter", "concord", 0.9),
    "k_fighter": ("kfighter", "kharr", 1.0),
    "k_raider": ("raider", "kharr", 1.0),
    "k_warbird": ("warbird", "kharr", 1.0),
    "k_carrier": ("kcarrier", "kharr", 1.45),
    "k_colony": ("colony", "kharr", 1.0),
    "k_freighter": ("freighter", "kharr", 0.9),
}
STATIC = {
    "c_starbase": ("starbase", "concord", 1.25),
    "k_starbase": ("starbase", "kharr", 1.25),
    "n_post": ("starbase", "neutral", 0.7),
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
                    "kfreighter": ("freighter", 1.2), "kcolony": ("colony", 1.0)}.items():
    icon(dn, "kharr", sc).save(f"{OUT}/icon_{k}.png")
icon("fighter", "concord", 2.5).save(f"{OUT}/icon_fighter.png")
icon("kfighter", "kharr", 2.5).save(f"{OUT}/icon_kfighter.png")
icon("starbase", "concord", 0.55).save(f"{OUT}/icon_starbase.png")
icon("starbase", "kharr", 0.55).save(f"{OUT}/icon_kstarbase.png")
icon("starbase", "neutral", 0.55).save(f"{OUT}/icon_post.png")

# ---- world background 1400 x 900
WW, WH = 1400, 900
MAP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "game", "map.json")))
def world_bg():
    yy, xx = np.mgrid[0:WH, 0:WW]
    base = np.zeros((WH, WW, 3), np.uint8); base[:] = ST["bg"]
    n = R.fbm(WW, WH, 5, 160, 5)
    shape = 0.55 + 0.45 * np.sin(xx / 260.0 + 1.3) * np.cos(yy / 210.0)
    neb = np.clip((n - 0.45) * 2.0 * shape, 0, 1) * 0.85
    R.quant(base, neb > 0.03, neb, [ST["bg"]] + ST["neb"][:5], ST["dither"])
    # ion nebulae
    n2 = R.fbm(WW, WH, 19, 60, 4)
    ion = np.zeros((WH, WW))
    for c in MAP["ion"]:
        d = np.hypot(xx - c["x"], yy - c["y"]) / c["r"]
        ion = np.maximum(ion, np.clip((1.05 - d) * 1.3 + (n2 - 0.5) * 1.1, 0, 1))
    ion = np.clip(ion, 0, 1) ** 1.3
    b2 = base.copy()
    sel = ion > 0.16 + BAYER[yy % 4, xx % 4] * 0.12
    R.quant(b2, sel, ion, ST["neb2"], ST["dither"])
    base[sel] = b2[sel]
    img = Image.fromarray(base, "RGB").convert("RGBA")
    d = ImageDraw.Draw(img)
    rnd = random.Random(11)
    for i in range(1300):
        x, y = rnd.randrange(WW), rnd.randrange(WH)
        c = rnd.choice(ST["stars"])
        f = rnd.choice([0.35, 0.5, 0.7, 1.0])
        d.point((x, y), fill=tuple(int(v * f) for v in c))
        if rnd.random() < 0.025:
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                d.point((x + ox, y + oy), fill=tuple(int(v * 0.45) for v in c))
    for i in range(140):  # ion sparkles
        c = rnd.choice(MAP["ion"])
        a = rnd.random() * 6.28; rr = rnd.random() * c["r"] * 0.9
        d.point((c["x"] + rr * math.cos(a), c["y"] + rr * math.sin(a)), fill=(180, 220, 255))
    return img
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

img = world_bg()
for p in MAP["planets"]:
    oc = ST["ocean"] if p["kind"] == "ocean" else [(40, 18, 14), (90, 40, 26), (150, 74, 40), (205, 120, 70)]
    ld = ST["land"] if p["kind"] == "ocean" else [(60, 40, 30), (110, 80, 50), (165, 125, 80), (215, 180, 130)]
    img = planet(img, p["x"], p["y"], p["r"], oc, ld, p["seed"])
for n in MAP["nodes"]:
    if n["kind"] == "lumen":
        img = moon(img, n["x"], n["y"], 10)
    else:
        img = rocks(img, n["x"], n["y"], 34, 26, n["x"] + n["y"])
# a couple of decorative far-off rock clusters
img = rocks(img, 700, 75, 50, 14, 5)
img = rocks(img, 700, 830, 50, 14, 6)
img.convert("RGB").save(f"{OUT}/world.png", optimize=True)
json.dump(meta, open(f"{OUT}/meta.json", "w"))
print(json.dumps(meta))
