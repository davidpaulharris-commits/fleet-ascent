"""Faction badges: 5 pixel-art concepts for each of the 6 species (64x64 native).

Shapes are drawn as vector masks at 8x, sampled down to pixels, then given the
house treatment: dark outline per layer, stepped dithered ramps, top-edge light.
Run: python3 tools/badges.py  -> /home/claude/badges/
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from logos import Canvas, dil, top_edge, hx  # noqa: E402

S, K = 64, 8
H = S * K
OUT = "/home/claude/badges"
os.makedirs(OUT, exist_ok=True)


class Pen:
    def __init__(s):
        s.im = Image.new("L", (H, H), 0)
        s.d = ImageDraw.Draw(s.im)

    def P(s, pts, v=255): s.d.polygon([(x * K, y * K) for x, y in pts], fill=v)
    def E(s, cx, cy, rx, ry=None, v=255):
        ry = rx if ry is None else ry
        s.d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=v)
    def R(s, x0, y0, x1, y1, v=255): s.d.rectangle([x0 * K, y0 * K, x1 * K - 1, y1 * K - 1], fill=v)
    def L(s, pts, w, v=255): s.d.line([(x * K, y * K) for x, y in pts], fill=v, width=max(1, int(w * K)), joint="curve")
    def ring(s, cx, cy, r1, r0): s.E(cx, cy, r1); s.E(cx, cy, r0, v=0)
    def arc(s, cx, cy, r, a0, a1, w, v=255):
        pts = [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 40)]
        s.L(pts, w, v)

    def mask(s):
        return np.array(s.im.resize((S, S), Image.BOX)) / 255 > 0.5


def mk(fn):
    p = Pen(); fn(p); return p.mask()


def ngon(cx, cy, r, n, rot=-90):
    return [(cx + r * math.cos(math.radians(rot + i * 360 / n)), cy + r * math.sin(math.radians(rot + i * 360 / n))) for i in range(n)]


def star(cx, cy, r1, r0, n, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r1 if i % 2 == 0 else r0
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def shield_pts(x0=10, x1=54, y0=7, ymid=32, ytip=58):
    pts = [(x0, y0), (x1, y0), (x1, ymid)]
    for t in np.linspace(0, 1, 12)[1:]:
        pts.append((x1 - (x1 - 32) * t, ymid + (ytip - ymid) * math.sin(t * math.pi / 2)))
    for t in np.linspace(1, 0, 12)[1:]:
        pts.append((x0 + (32 - x0) * t, ymid + (ytip - ymid) * math.sin(t * math.pi / 2)))
    return pts


def render(layers, pad=3):
    W = S + pad * 2
    cv = Canvas(W, W)
    for m, stops, ol, hi in layers:
        M = np.pad(m, pad)
        if ol:
            cv.stamp(dil(M), ol)
        cv.ramp(M, stops)
        if hi:
            cv.stamp(top_edge(M), hi)
    return cv.img()


# ---------------------------------------------------------------- palettes
PAL = {
    "uesc": dict(name="UESC", full="United Earth Space Command", dark="#06081a",
                 main=[(0, "#e8f0ff"), (0.3, "#9db6ff"), (0.7, "#3d6be0"), (1, "#1d3a7a")],
                 gold=[(0, "#fff4c0"), (0.4, "#ffd877"), (1, "#b0782a")],
                 white=[(0, "#ffffff"), (0.5, "#dce4f4"), (1, "#8a94b0")],
                 field=[(0, "#1e3068"), (1, "#0a1030")],
                 swatches=[("Fleet navy", "#1d3a7a"), ("Console blue", "#9db6ff"), ("Hull white", "#e8ecf4"), ("Command gold", "#f5c77e"), ("Beam yellow", "#ffd23f")]),
    "kharr": dict(name="Kharr Dominion", full="Kharr Dominion", dark="#060c06",
                  main=[(0, "#d8ffc8"), (0.35, "#7dff7a"), (0.75, "#2a9a3a"), (1, "#124a1e")],
                  gold=[(0, "#fffbe8"), (0.5, "#e8dcc0"), (1, "#9a8a6a")],
                  white=[(0, "#ff9a8a"), (0.5, "#c0392b"), (1, "#5a1010")],
                  field=[(0, "#1e2e1c"), (1, "#0a120a")],
                  swatches=[("Hide green", "#1f4a2a"), ("Bile green", "#7dff7a"), ("Bone", "#e8dcc0"), ("Blood red", "#c0392b"), ("Disruptor green", "#5aff5a")]),
    "mars": dict(name="Mars Free States", full="Mars Free States", dark="#0e0604",
                 main=[(0, "#ffd0a0"), (0.4, "#ff7a3d"), (1, "#8a3a1e")],
                 gold=[(0, "#f4f4f8"), (0.5, "#a0a4b0"), (1, "#4a4e5a")],
                 white=[(0, "#e8783a"), (0.6, "#a8401e"), (1, "#5a1e10")],
                 field=[(0, "#2e1a12"), (1, "#120a06")],
                 swatches=[("Rust", "#8a3a1e"), ("Mars orange", "#ff7a3d"), ("Dust", "#e0b080"), ("Girder steel", "#a0a4b0"), ("Rail white-hot", "#ffe8c8")]),
    "fang": dict(name="Black Fang", full="Black Fang", dark="#000000",
                 main=[(0, "#ff9a9a"), (0.4, "#e8363a"), (1, "#6a0d16")],
                 gold=[(0, "#fff0b0"), (0.5, "#c9a04a"), (1, "#6a4a1a")],
                 white=[(0, "#ffffff"), (0.6, "#e8e0d0"), (1, "#a09888")],
                 field=[(0, "#2a2430"), (1, "#0a080c")],
                 swatches=[("Void black", "#141018"), ("Fang red", "#e8363a"), ("Brass", "#c9a04a"), ("Ivory", "#e8e0d0"), ("Cutter red", "#ff4a4a")]),
    "solace": dict(name="Solace Armada", full="Solace Armada", dark="#020408",
                   main=[(0, "#ffffff"), (0.35, "#bff8ff"), (0.7, "#6ff0ff"), (1, "#1a8aa0")],
                   gold=[(0, "#9aa4b8"), (0.5, "#4a5468"), (1, "#1e2430")],
                   white=[(0, "#ffffff"), (1, "#b8c8d8")],
                   field=[(0, "#18202c"), (1, "#06080c")],
                   swatches=[("Gunmetal", "#2a3040"), ("Node cyan", "#6ff0ff"), ("Logic white", "#e8faff"), ("Deep slate", "#141a24"), ("Lattice cyan-white", "#c8fcff")]),
    "solancy": dict(name="The Solancy", full="The Solancy", dark="#08040e",
                    main=[(0, "#f0dcff"), (0.35, "#c99cf2"), (0.75, "#7a3ad0"), (1, "#2a1450")],
                    gold=[(0, "#fffbe0"), (0.4, "#ffe08a"), (1, "#b08a2a")],
                    white=[(0, "#ffffff"), (0.4, "#e8d8ff"), (1, "#9a6ad8")],
                    field=[(0, "#26143c"), (1, "#0a0612")],
                    swatches=[("Night violet", "#2a1450"), ("Choir lilac", "#c99cf2"), ("Lumen gold", "#ffe08a"), ("Crystal white", "#f4ecff"), ("Psalm violet", "#b46aff")]),
}


def lay(p, m, key, ol=True, hi=True):
    return (m, p[key], p["dark"] if ol else None, "#ffffff" if hi else None)


# ---------------------------------------------------------------- UESC
def uesc(p):
    out = {}
    out["Ascent Ring"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: d.ring(32, 32, 30, 25.5)), "gold"),
        lay(p, mk(lambda d: (d.P([(32, 11), (47, 31), (40, 31), (32, 21), (24, 31), (17, 31)]), d.P([(32, 25), (47, 45), (40, 45), (32, 35), (24, 45), (17, 45)]))), "white"),
        lay(p, mk(lambda d: [d.E(x, y, 1.3) for x, y in ((16, 20), (48, 20), (20, 48), (44, 48))]), "main", ol=False),
    ]
    out["Council Shield"] = [
        lay(p, mk(lambda d: d.P(shield_pts())), "main", hi=False),
        lay(p, mk(lambda d: d.R(10, 7, 54, 17)), "gold"),
        lay(p, mk(lambda d: d.E(32, 36, 11)), "field"),
        lay(p, mk(lambda d: (d.P([(25, 30), (31, 28), (33, 33), (28, 38), (24, 35)]), d.P([(35, 38), (40, 34), (42, 40), (37, 44)]))), "white", ol=False),
        lay(p, mk(lambda d: d.arc(32, 36, 15, 150, 390, 2)), "gold", ol=False),
        lay(p, mk(lambda d: [d.P(star(x, 12, 3.4, 1.4, 5)) for x in (20, 32, 44)]), "white", ol=False, hi=False),
    ]
    out["Winged Roundel"] = [
        lay(p, mk(lambda d: (d.P([(30, 26), (2, 18), (6, 25), (3, 28), (8, 33), (5, 36), (14, 40), (30, 40)]),
                             d.P([(34, 26), (62, 18), (58, 25), (61, 28), (56, 33), (59, 36), (50, 40), (34, 40)]))), "gold"),
        lay(p, mk(lambda d: d.E(32, 33, 15)), "white"),
        lay(p, mk(lambda d: d.E(32, 33, 11)), "main"),
        lay(p, mk(lambda d: d.E(32, 33, 5)), "gold", hi=True),
    ]
    out["Sol Council"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: (d.ring(32, 32, 30, 27), d.arc(32, 32, 20, 0, 360, 1.2), d.arc(32, 32, 13.5, 0, 360, 1.2))), "main", hi=False),
        lay(p, mk(lambda d: d.E(32, 32, 7)), "gold"),
        lay(p, mk(lambda d: d.E(45, 22, 3.2)), "main"),
        lay(p, mk(lambda d: d.E(20.5, 25, 2.6)), "white"),
        lay(p, mk(lambda d: d.E(26, 49, 3.6)), "gold"),
    ]
    out["Fleet Hex"] = [
        lay(p, mk(lambda d: d.P(ngon(32, 32, 30, 6, -90))), "gold"),
        lay(p, mk(lambda d: d.P(ngon(32, 32, 25, 6, -90))), "field", hi=False),
        lay(p, mk(lambda d: d.E(32, 64, 21)) & mk(lambda d: d.P(ngon(32, 32, 24, 6, -90))), "white"),
        lay(p, mk(lambda d: d.P([(32, 13), (39, 30), (32, 26), (25, 30)])), "main"),
        lay(p, mk(lambda d: d.R(30.5, 30, 33.5, 38)), "gold", ol=False, hi=False),
    ]
    return out


# ---------------------------------------------------------------- Kharr
def kharr(p):
    out = {}

    def slash(d, x, w):
        d.P([(x, 10), (x + w, 12), (x - 10 + w, 54), (x - 13, 52)])
    out["Claw Mark"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: [slash(d, x, 5) for x in (26, 36, 46)]), "main"),
        lay(p, mk(lambda d: d.ring(32, 32, 30, 27)), "gold", hi=False),
    ]
    out["Horned Skull"] = [
        lay(p, mk(lambda d: (d.P([(18, 26), (4, 6), (10, 4), (24, 20)]), d.P([(46, 26), (60, 6), (54, 4), (40, 20)]))), "gold"),
        lay(p, mk(lambda d: (d.E(32, 30, 16, 15), d.P([(20, 36), (44, 36), (38, 56), (26, 56)]))), "gold"),
        lay(p, mk(lambda d: (d.P([(21, 26), (29, 29), (27, 34), (21, 32)]), d.P([(43, 26), (35, 29), (37, 34), (43, 32)]))), "main", ol=False),
        lay(p, mk(lambda d: (d.P([(25, 44), (29, 44), (27, 53)]), d.P([(35, 44), (39, 44), (37, 53)]))), "white", ol=True),
    ]
    def blade(d, flip):
        f = (lambda x: 64 - x) if flip else (lambda x: x)
        d.P([(f(10), 50), (f(15), 55), (f(48), 22), (f(56), 6), (f(44), 15)])
    def grip(d, flip):
        f = (lambda x: 64 - x) if flip else (lambda x: x)
        d.L([(f(7), 58), (f(13), 52)], 3.5); d.L([(f(8), 47), (f(18), 57)], 2.5)
    out["Crossed Sabres"] = [
        lay(p, mk(lambda d: d.E(32, 28, 17)), "white", hi=False),
        lay(p, mk(lambda d: blade(d, False)), "gold"),
        lay(p, mk(lambda d: blade(d, True)), "gold"),
        lay(p, mk(lambda d: (grip(d, False), grip(d, True))), "main"),
    ]
    out["Saw Eye"] = [
        lay(p, mk(lambda d: (d.P(star(32, 32, 30, 22, 14)),)), "main"),
        lay(p, mk(lambda d: d.E(32, 32, 19)), "field", hi=False),
        lay(p, mk(lambda d: d.E(32, 32, 13, 8)), "gold"),
        lay(p, mk(lambda d: d.E(32, 32, 3, 8)), "white", ol=True, hi=False),
    ]
    out["War Spear Banner"] = [
        lay(p, mk(lambda d: d.P([(14, 4), (50, 4), (50, 46), (32, 60), (14, 46)])), "main", hi=False),
        lay(p, mk(lambda d: d.P([(14, 4), (50, 4), (50, 10), (14, 10)])), "white"),
        lay(p, mk(lambda d: (d.R(30, 12, 34, 30), d.P([(20, 26), (26, 30), (32, 28), (38, 30), (44, 26), (40, 34), (24, 34)]), d.P([(26, 32), (38, 32), (32, 54)]))), "gold"),
        lay(p, mk(lambda d: d.P([(32, 36), (35, 40), (32, 48), (29, 40)])), "white", ol=False, hi=False),
    ]
    return out


# ---------------------------------------------------------------- Mars Free States
def mars(p):
    out = {}
    out["Red Planet Cog"] = [
        lay(p, mk(lambda d: (d.P(star(32, 32, 31, 26, 12)), d.E(32, 32, 27))), "gold"),
        lay(p, mk(lambda d: d.E(32, 32, 20)), "white"),
        lay(p, mk(lambda d: d.E(32, 15, 8, 3)), "gold", ol=False),
        lay(p, mk(lambda d: d.L([(18, 34), (30, 31), (38, 36), (47, 32)], 2)), "field", ol=False, hi=False),
    ]
    out["Twin Moons"] = [
        lay(p, mk(lambda d: d.P(ngon(32, 32, 31, 8, -67.5))), "gold"),
        lay(p, mk(lambda d: d.P(ngon(32, 32, 26, 8, -67.5))), "field", hi=False),
        lay(p, mk(lambda d: (d.E(32, 66, 30))), "white"),
        lay(p, mk(lambda d: d.P([(18, 18), (25, 15), (28, 20), (23, 25), (17, 23)])), "gold"),
        lay(p, mk(lambda d: d.E(43, 24, 3.5)), "gold"),
    ]
    out["Olympus Rising"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: [d.P([(32, 32), (32 + 30 * math.cos(math.radians(a - 4)), 32 + 30 * math.sin(math.radians(a - 4))), (32 + 30 * math.cos(math.radians(a + 4)), 32 + 30 * math.sin(math.radians(a + 4)))]) for a in range(-170, -9, 20)]), "main", ol=False, hi=False),
        lay(p, mk(lambda d: d.E(32, 38, 12)), "main"),
        lay(p, mk(lambda d: d.P([(4, 50), (22, 36), (28, 33), (36, 33), (42, 36), (60, 50), (60, 61), (4, 61)])), "white"),
        lay(p, mk(lambda d: d.ring(32, 32, 30, 27)), "gold", hi=False),
    ]
    out["Rail Bolt"] = [
        lay(p, mk(lambda d: (d.P(ngon(32, 32, 30, 6, 0)),)), "gold"),
        lay(p, mk(lambda d: d.P(ngon(32, 32, 24, 6, 0))), "field", hi=False),
        lay(p, mk(lambda d: (d.L([(12, 44), (44, 12)], 3.4), d.L([(20, 52), (52, 20)], 3.4))), "gold"),
        lay(p, mk(lambda d: d.P([(36, 16), (20, 34), (30, 33), (25, 48), (42, 28), (32, 29)])), "main"),
    ]
    out["Compass Star"] = [
        lay(p, mk(lambda d: d.P(ngon(32, 32, 30, 8, -67.5))), "white"),
        lay(p, mk(lambda d: d.P(ngon(32, 32, 25, 8, -67.5))), "field", hi=False),
        lay(p, mk(lambda d: d.P(star(32, 32, 23, 6, 4))), "main"),
        lay(p, mk(lambda d: d.P(star(32, 32, 12, 4, 4, -45))), "gold"),
        lay(p, mk(lambda d: d.E(32, 32, 3)), "white", ol=True, hi=False),
    ]
    return out


# ---------------------------------------------------------------- Black Fang
def fang(p):
    out = {}
    out["Twin Fangs"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: (d.arc(32, 2, 30, 35, 145, 6),)), "main"),
        lay(p, mk(lambda d: (d.P([(19, 24), (27, 26), (22, 50)]), d.P([(45, 24), (37, 26), (42, 50)]))), "white"),
        lay(p, mk(lambda d: (d.E(22.3, 52, 1.6, 2.5), d.E(41.7, 52, 1.6, 2.5))), "main", ol=False, hi=False),
        lay(p, mk(lambda d: d.ring(32, 32, 30, 27.5)), "main", hi=False),
    ]
    out["Corsair Skull"] = [
        lay(p, mk(lambda d: (d.L([(8, 56), (56, 8)], 4), d.L([(8, 8), (56, 56)], 4))), "gold"),
        lay(p, mk(lambda d: (d.E(32, 28, 15, 14), d.R(23, 34, 41, 46))), "white"),
        lay(p, mk(lambda d: (d.E(26, 28, 4), d.E(38, 28, 4), d.P([(32, 33), (34, 37), (30, 37)]))), "field", ol=False, hi=False),
        lay(p, mk(lambda d: d.P([(34, 44), (38, 44), (36, 52)])), "main"),
    ]
    out["The Fang"] = [
        lay(p, mk(lambda d: d.P([(32, 2), (62, 32), (32, 62), (2, 32)])), "main", hi=False),
        lay(p, mk(lambda d: d.P([(32, 9), (55, 32), (32, 55), (9, 32)])), "field", hi=False),
        lay(p, mk(lambda d: d.P([(23, 16), (43, 16), (41, 24), (36, 36), (31, 50), (29, 38), (26, 26)])), "white"),
        lay(p, mk(lambda d: d.P([(29.5, 41), (34, 39), (31, 50)])), "main", ol=False),
    ]
    out["Coiled Serpent"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: d.arc(32, 33, 21, -60, 250, 7)), "main"),
        lay(p, mk(lambda d: d.P([(41, 10), (52, 8), (56, 15), (48, 20), (40, 17)])), "main"),
        lay(p, mk(lambda d: (d.P([(48, 19), (51, 19), (49, 25)]),)), "white", ol=False),
        lay(p, mk(lambda d: d.E(50, 13, 1.4)), "gold", ol=False, hi=False),
    ]
    out["Broken Chain"] = [
        lay(p, mk(lambda d: d.ring(32, 32, 30, 25)), "main"),
        lay(p, mk(lambda d: (d.ring(19, 32, 9, 5), d.ring(45, 32, 9, 5))), "gold"),
        lay(p, mk(lambda d: d.P([(35, 18), (28, 31), (34, 31), (29, 46), (38, 29), (32, 29)])), "white"),
    ]
    return out


# ---------------------------------------------------------------- Solace Armada
def solace(p):
    out = {}
    out["Hive Eye"] = [
        lay(p, mk(lambda d: d.P(ngon(32, 32, 30, 6, 0))), "gold"),
        lay(p, mk(lambda d: d.P(ngon(32, 32, 25, 6, 0))), "field", hi=False),
        lay(p, mk(lambda d: [d.L([(32, 32), q], 1.4) for q in ngon(32, 32, 24, 6, 0)]), "main", ol=False, hi=False),
        lay(p, mk(lambda d: d.E(32, 32, 11)), "main"),
        lay(p, mk(lambda d: d.E(32, 32, 4.5)), "field", ol=False, hi=False),
        lay(p, mk(lambda d: d.E(33.5, 30.5, 1.6)), "white", ol=False, hi=False),
    ]
    out["Nodal Rings"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: (d.arc(32, 32, 26, 0, 360, 1.6), d.arc(32, 32, 17, 0, 360, 1.6), d.arc(32, 32, 8, 0, 360, 1.6))), "main", ol=False, hi=False),
        lay(p, mk(lambda d: [d.E(*q, 3) for q in ngon(32, 32, 26, 6, -90) + ngon(32, 32, 17, 3, 90)] + [d.E(32, 32, 4)]), "white"),
    ]

    def sier(d, x, y, s, lv):
        if lv == 0:
            d.P([(x, y + s), (x + s / 2, y), (x + s, y + s)]); return
        h = s / 2
        sier(d, x + h / 2, y, h, lv - 1); sier(d, x, y + h, h, lv - 1); sier(d, x + h, y + h, h, lv - 1)
    out["Lattice Triangle"] = [
        lay(p, mk(lambda d: d.P([(32, 1), (63, 56), (1, 56)])), "gold", hi=False),
        lay(p, mk(lambda d: sier(d, 6, 9, 52, 2)), "main"),
    ]
    out["Core Cube"] = [
        lay(p, mk(lambda d: d.P([(32, 4), (57, 18), (32, 32), (7, 18)])), "white"),
        lay(p, mk(lambda d: d.P([(7, 18), (32, 32), (32, 60), (7, 46)])), "gold"),
        lay(p, mk(lambda d: d.P([(57, 18), (32, 32), (32, 60), (57, 46)])), "main"),
        lay(p, mk(lambda d: (d.L([(32, 32), (32, 60)], 1.2), d.L([(32, 32), (7, 18)], 1.2), d.L([(32, 32), (57, 18)], 1.2))), "main", ol=False, hi=False),
        lay(p, mk(lambda d: d.E(32, 32, 3)), "white", ol=False, hi=False),
    ]

    def swarm(d):
        for lat in range(-60, 61, 30):
            r = 26 * math.cos(math.radians(lat)); y = 32 + 26 * math.sin(math.radians(lat))
            n = max(1, int(round(r / 5)))
            for i in range(n * 2):
                a = math.radians(i * 180 / n)
                x = 32 + r * math.cos(a)
                if math.sin(a) >= -0.05 or True:
                    if math.sin(a) > 0: d.E(x, y, 2.1)
        d.E(32, 32, 7)
    out["Swarm Sphere"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(swarm), "main"),
        lay(p, mk(lambda d: d.E(32, 32, 3)), "white", ol=False, hi=False),
    ]
    return out


# ---------------------------------------------------------------- The Solancy
def solancy(p):
    out = {}
    out["Lumen Halo"] = [
        lay(p, mk(lambda d: [d.P([(32, 32), (32 + 31 * math.cos(math.radians(a - 3)), 32 + 31 * math.sin(math.radians(a - 3))), (32 + 31 * math.cos(math.radians(a + 3)), 32 + 31 * math.sin(math.radians(a + 3)))]) for a in range(0, 360, 30)]), "gold", ol=False, hi=False),
        lay(p, mk(lambda d: d.ring(32, 32, 20, 16)), "gold"),
        lay(p, mk(lambda d: d.P([(32, 6), (40, 30), (32, 58), (24, 30)])), "white"),
        lay(p, mk(lambda d: d.P([(32, 6), (40, 30), (32, 30)])), "main", ol=False),
    ]
    out["Spire Window"] = [
        lay(p, mk(lambda d: d.P([(10, 60), (10, 30)] + [(32 + 22 * math.cos(math.radians(a)) - 0, 30 + 26 * math.sin(math.radians(a))) for a in np.linspace(180, 270, 10)][1:] + [(32, 2)] + [(32 - 22 * math.cos(math.radians(a)), 30 + 26 * math.sin(math.radians(a))) for a in np.linspace(270, 360, 10)][1:] + [(54, 30), (54, 60)])), "gold"),
        lay(p, mk(lambda d: d.P([(15, 56), (15, 31), (22, 17), (32, 8), (42, 17), (49, 31), (49, 56)])), "main", hi=False),
        lay(p, mk(lambda d: (d.L([(32, 8), (32, 56)], 1.5), d.L([(15, 36), (49, 36)], 1.5), d.L([(18, 22), (46, 50)], 1.2), d.L([(46, 22), (18, 50)], 1.2))), "gold", ol=False, hi=False),
        lay(p, mk(lambda d: d.P([(32, 26), (37, 36), (32, 46), (27, 36)])), "white"),
    ]
    out["Crystal Bloom"] = [
        lay(p, mk(lambda d: d.E(32, 32, 29)), "field", hi=False),
        lay(p, mk(lambda d: [d.P([(32, 32), (32 + 8 * math.cos(math.radians(a - 90)), 32 + 8 * math.sin(math.radians(a - 90))), (32 + 26 * math.cos(math.radians(a)), 32 + 26 * math.sin(math.radians(a))), (32 + 8 * math.cos(math.radians(a + 90)), 32 + 8 * math.sin(math.radians(a + 90)))]) for a in range(-90, 270, 72)]), "main"),
        lay(p, mk(lambda d: d.E(32, 32, 6)), "gold"),
    ]
    out["Winged Crystal"] = [
        lay(p, mk(lambda d: (d.P([(28, 30), (4, 12), (8, 22), (3, 26), (10, 34), (6, 40), (28, 42)]), d.P([(36, 30), (60, 12), (56, 22), (61, 26), (54, 34), (58, 40), (36, 42)]))), "white"),
        lay(p, mk(lambda d: d.P([(32, 12), (40, 34), (32, 60), (24, 34)])), "main"),
        lay(p, mk(lambda d: d.E(32, 6, 9, 3)), "gold", hi=False),
        lay(p, mk(lambda d: d.E(32, 6, 6, 1.4)), "field", ol=False, hi=False),
    ]
    out["Lumen Flame"] = [
        lay(p, mk(lambda d: d.ring(32, 32, 30, 26)), "gold"),
        lay(p, mk(lambda d: d.E(32, 32, 26)), "field", hi=False),
        lay(p, mk(lambda d: d.P([(32, 8)] + [(32 + 14 * math.sin(math.radians(a)), 38 - 14 * math.cos(math.radians(a))) for a in np.linspace(60, 300, 20)])), "main"),
        lay(p, mk(lambda d: d.P([(32, 22)] + [(32 + 6 * math.sin(math.radians(a)), 41 - 6 * math.cos(math.radians(a))) for a in np.linspace(60, 300, 14)])), "gold"),
        lay(p, mk(lambda d: [d.E(*q, 2) for q in ngon(32, 32, 28, 3, 90)]), "white", ol=False, hi=False),
    ]
    return out


SPECIES = [("uesc", uesc), ("kharr", kharr), ("mars", mars), ("fang", fang), ("solace", solace), ("solancy", solancy)]

if __name__ == "__main__" and "--round2" not in sys.argv and "--uespace" not in sys.argv:
    for key, fn in SPECIES:
        p = PAL[key]
        for i, (name, layers) in enumerate(fn(p).items(), 1):
            im = render(layers)
            im.save(f"{OUT}/{key}_{i}.png")
            print(key, i, name)
    # contact sheet for review
    rows = []
    for key, fn in SPECIES:
        ims = [Image.open(f"{OUT}/{key}_{i}.png") for i in range(1, 6)]
        row = Image.new("RGBA", (5 * 74 * 3, 74 * 3), (12, 10, 20, 255))
        for i, im in enumerate(ims):
            row.alpha_composite(im.resize((im.width * 3, im.height * 3), Image.NEAREST), (i * 74 * 3 + 3, 3))
        rows.append(row)
    sheet = Image.new("RGBA", (rows[0].width, sum(r.height for r in rows)), (0, 0, 0, 255))
    y = 0
    for r in rows:
        sheet.alpha_composite(r, (0, y)); y += r.height
    sheet.save("/tmp/badges_sheet.png")


# ================================================================ round 2: Kharr crossed blades, Black Fang space skulls
def _blade(d, flip, curve=True):
    f = (lambda x: 64 - x) if flip else (lambda x: x)
    d.P([(f(10), 50), (f(15), 55), (f(48), 22), (f(56), 6), (f(44), 15)] if curve else [(f(10), 50), (f(15), 55), (f(53), 13), (f(55), 7), (f(49), 9)])


def _grip(d, flip):
    f = (lambda x: 64 - x) if flip else (lambda x: x)
    d.L([(f(7), 58), (f(13), 52)], 3.5); d.L([(f(8), 47), (f(18), 57)], 2.5)


def _serrated(d, flip):
    f = (lambda x: 64 - x) if flip else (lambda x: x)
    pts = []
    n = 9
    for i in range(n + 1):  # spine
        t = i / n; pts.append((f(14 + 40 * t), 50 - 42 * t))
    for i in range(n, -1, -1):  # toothed edge
        t = i / n; o = 4.5 if i % 2 else 2.4
        pts.append((f(14 + 40 * t + o * 0.7), 50 - 42 * t + o * 0.7))
    d.P(pts)


def kharr2(p):
    out = {}
    moon = lambda d: d.E(32, 28, 17)
    out["Sword and Spear"] = [
        lay(p, mk(moon), "white", hi=False),
        lay(p, mk(lambda d: d.L([(54, 58), (14, 18)], 3)), "gold"),
        lay(p, mk(lambda d: (d.P([(4, 4), (19, 9), (15, 15), (9, 19)]), d.P([(17, 12), (23, 11), (19, 17)]), d.P([(12, 17), (11, 23), (17, 19)]))), "main"),
        lay(p, mk(lambda d: _blade(d, False)), "gold"),
        lay(p, mk(lambda d: (d.L([(7, 58), (13, 52)], 3.5), d.L([(8, 47), (18, 57)], 2.5), d.L([(52, 56), (58, 62)], 3))), "main"),
    ]

    def khopesh(d, flip):
        f = (lambda x: 64 - x) if flip else (lambda x: x)
        d.L([(f(22), 44), (f(38), 24), (f(43), 16), (f(48), 11), (f(54), 10), (f(58), 14), (f(57), 21)], 5)
    out["Hooked Khopesh"] = [
        lay(p, mk(lambda d: d.E(32, 22, 10, 7)), "main", hi=False),
        lay(p, mk(lambda d: d.E(32, 22, 2.6, 6)), "white", ol=True, hi=False),
        lay(p, mk(lambda d: khopesh(d, False)), "gold"),
        lay(p, mk(lambda d: khopesh(d, True)), "gold"),
        lay(p, mk(lambda d: (d.L([(10, 58), (18, 49)], 3.5), d.L([(54, 58), (46, 49)], 3.5))), "main", ol=True),
    ]
    out["Serrated Blades"] = [
        lay(p, mk(lambda d: d.E(32, 30, 18)), "field", hi=False),
        lay(p, mk(lambda d: _serrated(d, False)), "gold"),
        lay(p, mk(lambda d: _serrated(d, True)), "gold"),
        lay(p, mk(lambda d: (d.L([(9, 44), (20, 55)], 3), d.L([(55, 44), (44, 55)], 3))), "white"),
        lay(p, mk(lambda d: (d.L([(6, 58), (13, 51)], 3.5), d.L([(58, 58), (51, 51)], 3.5))), "main"),
        lay(p, mk(lambda d: d.P([(32, 25), (37, 31), (32, 37), (27, 31)])), "main"),
    ]
    out["Blade and Talon Axe"] = [
        lay(p, mk(moon), "white", hi=False),
        lay(p, mk(lambda d: d.L([(54, 58), (17, 15)], 3)), "gold"),
        lay(p, mk(lambda d: d.P([(9, 4), (22, 2), (29, 9), (24, 22), (20, 14), (14, 10)])), "main"),
        lay(p, mk(lambda d: _blade(d, False)), "gold"),
        lay(p, mk(lambda d: (d.L([(7, 58), (13, 52)], 3.5), d.L([(8, 47), (18, 57)], 2.5))), "main"),
    ]
    out["Shield, Sabre and Trident"] = [
        lay(p, mk(lambda d: (d.L([(10, 58), (45, 19)], 2.6), d.L([(39, 14), (51, 26)], 3.2), d.L([(39, 14), (40, 5)], 3.2), d.L([(45, 20), (53, 12)], 3.2), d.L([(51, 26), (60, 25)], 3.2))), "gold"),
        lay(p, mk(lambda d: _blade(d, True)), "gold"),
        lay(p, mk(lambda d: d.P([(18, 18), (46, 18), (46, 38), (32, 56), (18, 38)])), "main"),
        lay(p, mk(lambda d: d.P([(32, 22), (40, 30), (32, 48), (24, 30)])), "white", hi=False),
    ]
    return out


def _skull(d, cx=32, cy=28, s=1.0):
    d.E(cx, cy, 14 * s, 13 * s); d.R(cx - 8.5 * s, cy + 5 * s, cx + 8.5 * s, cy + 16 * s)


def _eyes(d, cx=32, cy=28, s=1.0):
    d.E(cx - 5.5 * s, cy + 0.5 * s, 3.8 * s); d.E(cx + 5.5 * s, cy + 0.5 * s, 3.8 * s)
    d.P([(cx, cy + 5 * s), (cx + 2 * s, cy + 8.5 * s), (cx - 2 * s, cy + 8.5 * s)])
    for k in (-4, 0, 4): d.L([(cx + k * s, cy + 11 * s), (cx + k * s, cy + 16 * s)], 1.1)


def _bone(d, a, b, w=4):
    d.L([a, b], w)
    ang = math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi / 2
    for (x, y) in (a, b):
        for sgn in (-1, 1):
            d.E(x + math.cos(ang) * 2.2 * sgn, y + math.sin(ang) * 2.2 * sgn, 2.6)


def fang2(p):
    out = {}
    out["Void Helm"] = [
        lay(p, mk(lambda d: (d.L([(8, 58), (56, 10)], 4), d.L([(8, 10), (56, 58)], 4))), "gold"),
        lay(p, mk(lambda d: [d.P(q) for q in ([(4, 54), (12, 60), (14, 52)], [(60, 54), (52, 60), (50, 52)], [(4, 14), (12, 8), (14, 16)], [(60, 14), (52, 8), (50, 16)])]), "main"),
        lay(p, mk(lambda d: (d.ring(32, 28, 21, 17.5), d.L([(32, 7), (32, 2)], 1.5), d.E(32, 2.5, 1.8))), "main"),
        lay(p, mk(lambda d: _skull(d)), "white"),
        lay(p, mk(lambda d: _eyes(d)), "field", ol=False, hi=False),
        lay(p, mk(lambda d: (d.E(26.5, 28.5, 1.4), d.E(37.5, 28.5, 1.4))), "main", ol=False, hi=False),
    ]

    def rocket(d, flip):
        f = (lambda x: 64 - x) if flip else (lambda x: x)
        d.L([(f(10), 56), (f(50), 12)], 4.5)
        d.P([(f(46), 12), (f(56), 4), (f(52), 16)])
        d.P([(f(10), 50), (f(5), 52), (f(10), 59), (f(16), 58)])
    out["Rocket Cross"] = [
        lay(p, mk(lambda d: d.P(star(32, 30, 31, 8, 4, -45))), "main", hi=False),
        lay(p, mk(lambda d: rocket(d, False)), "gold"),
        lay(p, mk(lambda d: rocket(d, True)), "gold"),
        lay(p, mk(lambda d: _skull(d, 32, 27, 0.85)), "white"),
        lay(p, mk(lambda d: _eyes(d, 32, 27, 0.85)), "field", ol=False, hi=False),
    ]
    out["Cyber Skull"] = [
        lay(p, mk(lambda d: (d.L([(6, 58), (58, 6)], 3.5), d.L([(6, 6), (58, 58)], 3.5))), "main"),
        lay(p, mk(lambda d: (d.L([(8, 56), (56, 8)], 1.2), d.L([(8, 8), (56, 56)], 1.2))), "white", ol=False, hi=False),
        lay(p, mk(lambda d: _skull(d)), "white"),
        lay(p, mk(lambda d: _skull(d)) & mk(lambda d: d.R(32, 0, 64, 64)), "gold"),
        lay(p, mk(lambda d: _eyes(d)), "field", ol=False, hi=False),
        lay(p, mk(lambda d: d.E(37.5, 28.5, 2.4)), "main", ol=False, hi=False),
        lay(p, mk(lambda d: (d.L([(32, 14), (32, 44)], 1), d.L([(40, 18), (44, 22)], 1))), "field", ol=False, hi=False),
    ]

    def orbit(back):
        def fn(d):
            rot = math.radians(-20)
            pts_o, pts_i = [], []
            rng = np.linspace(180, 360, 30) if back else np.linspace(0, 180, 30)
            for a in rng:
                x, y = 27 * math.cos(math.radians(a)), 8 * math.sin(math.radians(a))
                pts_o.append((32 + x * math.cos(rot) - y * math.sin(rot), 32 + x * math.sin(rot) + y * math.cos(rot)))
                x2, y2 = 22 * math.cos(math.radians(a)), 5 * math.sin(math.radians(a))
                pts_i.append((32 + x2 * math.cos(rot) - y2 * math.sin(rot), 32 + x2 * math.sin(rot) + y2 * math.cos(rot)))
            d.P(pts_o + pts_i[::-1])
        return fn
    out["Orbit Skull"] = [
        lay(p, mk(lambda d: (_bone(d, (10, 56), (54, 12)), _bone(d, (10, 12), (54, 56)))), "white"),
        lay(p, mk(orbit(True)), "main", hi=False),
        lay(p, mk(lambda d: _skull(d, 32, 27, 0.9)), "white"),
        lay(p, mk(lambda d: _eyes(d, 32, 27, 0.9)), "field", ol=False, hi=False),
        lay(p, mk(orbit(False)), "main"),
    ]
    out["Comet Skull"] = [
        lay(p, mk(lambda d: [d.L([(34 + o * 0.7, 28 + o * 0.7), (6 + o * 0.7, 56 + o * 0.7)], 3.2 - abs(o) * 0.12) for o in (-8, 0, 8)]), "main", hi=False),
        lay(p, mk(lambda d: (_bone(d, (16, 56), (56, 22), 3.5), _bone(d, (24, 18), (56, 54), 3.5))), "gold"),
        lay(p, mk(lambda d: _skull(d, 40, 30, 0.85)), "white"),
        lay(p, mk(lambda d: _eyes(d, 40, 30, 0.85)), "field", ol=False, hi=False),
        lay(p, mk(lambda d: [d.E(x, y, 1.2) for x, y in ((12, 10), (54, 8), (60, 40), (30, 6))]), "white", ol=False, hi=False),
    ]
    return out


if __name__ == "__main__" and "--round2" in sys.argv:
    for key, fn in (("kharr", kharr2), ("fang", fang2)):
        for i, (name, layers) in enumerate(fn(PAL[key]).items(), 1):
            render(layers).save(f"{OUT}/{key}_r2_{i}.png"); print(key, i, name)
    ims = [Image.open(f"{OUT}/{k}_r2_{i}.png") for k in ("kharr", "fang") for i in range(1, 6)]
    sheet = Image.new("RGBA", (5 * 210, 2 * 210), (12, 10, 20, 255))
    for j, im in enumerate(ims):
        sheet.alpha_composite(im.resize((210, 210), Image.NEAREST), ((j % 5) * 210, (j // 5) * 210))
    sheet.save("/tmp/r2.png")


# ---------------------------------------------------------------------------------------------- UE-Space logo
# The old corporation's mark (red "UE" in a square frame, "SPACE" underneath, on black), for the Archives card and
# the history cinematic. Hand-built pixel letters, shaded like the badges above. Run:
#     python3 tools/badges.py --uespace art_build      (then python3 tools/pack_assets.py)
# Writes badge_uespace.png (70x70) and logo_uespace.png (140x140, same design at 2x).
def uespace_logo(out_dir):
    BAY = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 + 1 / 32

    # Glyphs on a cell grid. '#' = filled cell, '/' '\' = chamfered corner cell.
    UE = {
        "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", "#...#", "#...#", "#...#", "\\###/"],
        "E": ["####", "#...", "#...", "#...", "###.", "#...", "#...", "#...", "#...", "####"],
    }
    SM = {
        "S": ["/###", "#...", "####", "...#", "###/"],
        "P": ["###\\", "#..#", "###/", "#...", "#..."],
        "A": ["/##\\", "#..#", "####", "#..#", "#..#"],
        "C": ["/###", "#...", "#...", "#...", "\\###"],
        "E": ["####", "#...", "###.", "#...", "####"],
    }
    # For the chamfers: '/' at top-left keeps the bottom-right triangle, etc. We decide which
    # triangle to keep from the cell's position in the glyph (it always faces outward).


    def glyph(rows, cell):
        h, w = len(rows), len(rows[0])
        m = np.zeros((h * cell, w * cell), bool)
        for r, line in enumerate(rows):
            for c, ch in enumerate(line):
                if ch == ".":
                    continue
                blk = np.ones((cell, cell), bool)
                if ch in "/\\":
                    yy, xx = np.mgrid[0:cell, 0:cell]
                    top, left = r < h / 2, c < w / 2
                    # cut the outward corner along a diagonal
                    if top and left:
                        blk = xx + yy >= cell - 1
                    elif top and not left:
                        blk = (cell - 1 - xx) + yy >= cell - 1
                    elif not top and left:
                        blk = xx + (cell - 1 - yy) >= cell - 1
                    else:
                        blk = (cell - 1 - xx) + (cell - 1 - yy) >= cell - 1
                m[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = blk
        return m


    def word(font, text, cell, gap):
        gs = [glyph(font[ch], cell) for ch in text]
        h = gs[0].shape[0]
        w = sum(g.shape[1] for g in gs) + gap * (len(gs) - 1)
        m = np.zeros((h, w), bool)
        x = 0
        for g in gs:
            m[:, x:x + g.shape[1]] = g
            x += g.shape[1] + gap
        return m


    def hx(h):
        h = h.lstrip("#")
        return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


    RED_TOP, RED_MID, RED_BOT = hx("#ff5a44"), hx("#e3201b"), hx("#8a0c10")
    HILITE, SHADE, DROP = hx("#ffa58a"), hx("#5c070b"), hx("#250203")
    PLATE_IN, PLATE_OUT, RIM, RIM_HI = hx("#0a0a0c"), hx("#000000"), hx("#2b2b31"), hx("#4a4a54")


    def build(k=1):
        """k=1 -> 70x70 badge; k=2 -> 140x140, same layout with finer 1px shading."""
        S = 70 * k
        ink = np.zeros((S, S), bool)
        # square frame
        fo, fb = 42 * k, 3 * k
        fx, fy = (S - fo) // 2, 6 * k
        ink[fy:fy + fo, fx:fx + fo] = True
        ink[fy + fb:fy + fo - fb, fx + fb:fx + fo - fb] = False
        # UE monogram, centred in the frame
        ue = word(UE, "UE", 3 * k, 3 * k)
        uy, ux = fy + (fo - ue.shape[0]) // 2, fx + (fo - ue.shape[1]) // 2
        ink[uy:uy + ue.shape[0], ux:ux + ue.shape[1]] |= ue
        # SPACE underneath
        sp = word(SM, "SPACE", 2 * k, 2 * k)
        sy, sx = fy + fo + 5 * k, (S - sp.shape[1]) // 2
        ink[sy:sy + sp.shape[0], sx:sx + sp.shape[1]] |= sp

        img = np.zeros((S, S, 4), float)
        yy, xx = np.mgrid[0:S, 0:S]
        # black plate with soft rounded corners and a charcoal rim
        r = 6 * k
        cx = np.clip(xx, r, S - 1 - r); cy = np.clip(yy, r, S - 1 - r)
        plate = (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
        inner = np.zeros_like(plate)
        rr = r - 2 * k
        cx2 = np.clip(xx, 2 * k + rr, S - 1 - 2 * k - rr); cy2 = np.clip(yy, 2 * k + rr, S - 1 - 2 * k - rr)
        inner = ((xx - cx2) ** 2 + (yy - cy2) ** 2 <= rr * rr) & (xx >= 2 * k) & (xx < S - 2 * k) & (yy >= 2 * k) & (yy < S - 2 * k)
        t = yy / (S - 1)
        base = PLATE_IN * (1 - t[..., None]) + PLATE_OUT * t[..., None]
        img[..., :3] = base
        rim = plate & ~inner
        img[rim, :3] = RIM
        img[rim & (yy < 4 * k), :3] = RIM_HI  # light from above
        img[..., 3] = plate * 255

        # drop shadow (1px per k down-right)
        sh = np.zeros_like(ink)
        sh[k:, k:] = ink[:-k, :-k]
        img[sh & ~ink & inner, :3] = DROP

        # red gradient across the whole ink block, dithered between three stops
        y0 = fy; y1 = sy + sp.shape[0]
        tt = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)
        band = tt * 2
        lo = np.where(band < 1, 0, 1)
        f = band - lo
        stops = np.stack([RED_TOP, RED_MID, RED_BOT])
        pick = lo + (f > BAY[yy % 4, xx % 4])
        col = stops[np.clip(pick, 0, 2)]
        img[ink, :3] = col[ink]
        # edge lighting: highlight on top edges, shade on bottom edges (1px, any scale)
        up = np.zeros_like(ink); up[1:] = ink[:-1]
        dn = np.zeros_like(ink); dn[:-1] = ink[1:]
        img[ink & ~up, :3] = HILITE
        img[ink & ~dn & up, :3] = SHADE
        return Image.fromarray(img.clip(0, 255).astype(np.uint8), "RGBA")
    os.makedirs(out_dir, exist_ok=True)
    for name, k in (("badge_uespace", 1), ("logo_uespace", 2)):
        im = build(k)
        im.save(os.path.join(out_dir, name + ".png"), optimize=True)
        print(name, im.size)


if __name__ == "__main__" and "--uespace" in sys.argv:
    uespace_logo(sys.argv[sys.argv.index("--uespace") + 1] if len(sys.argv) > sys.argv.index("--uespace") + 1 else "art_build")
