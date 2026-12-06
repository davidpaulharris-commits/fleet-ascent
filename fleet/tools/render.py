"""Procedural 16-bit pixel-art renderer for 5 art-style mockups."""
import math, random, os, sys
import numpy as np
from PIL import Image, ImageDraw

OUT = "out"
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0) - 0.47

# ----------------------------------------------------------------- styles
def C(*a):
    return tuple(a)

STYLES = {
 "super": dict(
    bg=C(8, 10, 40), stars=[C(255,255,255), C(150,190,255), C(255,240,160)], star_n=170,
    neb=[C(26,18,80), C(52,28,138), C(96,46,190), C(150,82,226), C(214,140,255)], neb2=[C(10,40,80), C(20,80,130), C(40,140,170), C(90,200,210)],
    dither=0.0, outline="black", outc=C(10,8,24),
    concord=dict(hull=[C(70,80,120),C(120,135,170),C(175,190,215),C(225,232,245),C(255,255,255)], accent=[C(20,60,160),C(40,110,230),C(100,170,255)],
                 dark=[C(20,25,50),C(40,45,80),C(60,70,110)], glowA=C(120,230,255), glowB=C(255,70,60), glowC=C(255,150,60), win=C(255,250,180)),
    kharr=dict(hull=[C(50,60,30),C(85,100,45),C(125,140,65),C(170,180,95),C(210,215,140)], accent=[C(120,20,20),C(190,40,40),C(240,90,70)],
               dark=[C(30,20,10),C(60,40,20),C(90,60,30)], glowA=C(255,150,40), glowB=C(255,60,40), glowC=C(255,170,60), win=C(255,120,60)),
    neutral=dict(hull=[C(90,70,30),C(150,115,45),C(200,160,70),C(240,205,110),C(255,240,170)], accent=[C(90,40,120),C(140,70,180),C(200,130,240)],
               dark=[C(40,30,20),C(70,55,30),C(100,80,40)], glowA=C(200,255,120), glowB=C(255,200,80), glowC=C(255,200,80), win=C(255,255,200)),
    med=[C(110,120,140),C(170,180,195),C(225,230,240),C(250,252,255),C(255,255,255)], teal=C(40,210,190),
    dome=[C(20,90,60),C(40,150,90),C(90,210,140),C(170,250,200)],
    ocean=[C(10,30,90),C(20,60,160),C(40,110,220),C(90,170,255)], land=[C(30,80,30),C(50,130,50),C(100,180,70),C(170,220,110)],
    cloud=C(240,245,255), atmo=C(140,200,255), night=C(4,6,24),
    moon=[C(50,50,70),C(100,100,120),C(160,160,175),C(210,210,220)], crystal=C(255,90,220),
    rock=[C(50,40,40),C(90,75,65),C(140,120,100),C(190,170,140)],
    beamF=(C(255,170,60), C(255,245,190)), beamE=(C(90,255,90), C(220,255,200)), torp=C(255,90,60),
    shield=C(130,235,255), boom=[C(255,255,255),C(255,240,120),C(255,160,40),C(200,60,20)],
    select=C(120,255,120), barS=C(80,180,255), barH=C(90,230,90), barL=C(255,200,60), barBG=C(20,20,30), shroud=C(0,0,0)),
 "bridge": dict(
    bg=C(2,2,8), stars=[C(220,220,235), C(160,170,200), C(255,220,190)], star_n=150,
    neb=[C(22,8,30), C(50,18,58), C(96,34,82), C(160,64,104), C(225,120,118), C(255,190,150)], neb2=[C(10,14,40), C(22,30,80), C(40,60,130), C(80,110,190)],
    dither=0.35, outline="dark", outc=None,
    concord=dict(hull=[C(40,45,60),C(75,82,100),C(115,122,140),C(160,166,182),C(205,210,222),C(240,242,250)], accent=[C(150,90,40),C(220,140,60),C(255,195,120)],
                 dark=[C(15,18,28),C(35,40,55),C(60,66,84)], glowA=C(110,190,255), glowB=C(255,60,50), glowC=C(255,120,70), win=C(255,235,170)),
    kharr=dict(hull=[C(40,30,25),C(75,58,42),C(115,90,60),C(155,125,85),C(195,165,115),C(230,205,155)], accent=[C(30,90,40),C(50,150,60),C(110,210,100)],
               dark=[C(20,15,10),C(45,32,22),C(70,52,36)], glowA=C(130,255,110), glowB=C(80,255,90), glowC=C(255,140,50), win=C(150,255,120)),
    mars=dict(hull=[C(40,22,16),C(80,40,26),C(125,62,36),C(170,92,52),C(210,130,80),C(240,175,125)], accent=[C(70,74,84),C(120,126,138),C(185,190,200)],
               dark=[C(18,12,10),C(40,28,22),C(66,48,36)], glowA=C(255,205,130), glowB=C(255,240,200), glowC=C(255,140,60), win=C(255,220,150)),
    neutral=dict(hull=[C(60,40,50),C(100,70,85),C(145,110,125),C(190,155,170),C(225,200,210),C(250,235,240)], accent=[C(180,140,40),C(230,190,70),C(255,230,140)],
               dark=[C(30,20,25),C(50,35,45),C(80,60,70)], glowA=C(255,220,120), glowB=C(255,200,100), glowC=C(255,200,100), win=C(255,240,200)),
    med=[C(120,126,140),C(170,176,190),C(210,214,224),C(236,238,244),C(252,252,255)], teal=C(60,200,200),
    dome=[C(20,70,70),C(40,120,110),C(80,180,160),C(160,240,220)],
    ocean=[C(8,20,60),C(16,44,110),C(30,80,160),C(70,130,200)], land=[C(70,60,40),C(120,100,60),C(170,145,90),C(210,190,140)],
    cloud=C(235,235,240), atmo=C(120,170,255), night=C(3,4,14),
    moon=[C(40,38,40),C(85,80,80),C(135,128,125),C(185,180,175)], crystal=C(140,240,255),
    rock=[C(40,34,32),C(75,64,58),C(115,100,90),C(160,145,130)],
    beamF=(C(255,140,40), C(255,230,170)), beamE=(C(90,255,100), C(210,255,200)), torp=C(255,80,50),
    shield=C(140,200,255), boom=[C(255,255,240),C(255,230,140),C(255,150,60),C(180,60,30)],
    select=C(255,200,90), barS=C(120,170,255), barH=C(255,180,80), barL=C(220,90,70), barBG=C(18,16,22), shroud=C(0,0,0)),
 "steel": dict(
    bg=C(6,6,10), stars=[C(200,200,190), C(150,150,140), C(230,210,170)], star_n=140,
    neb=[C(24,15,10), C(48,28,14), C(80,48,22), C(118,76,34), C(160,112,52), C(205,160,86)], neb2=[C(14,18,20), C(28,36,38), C(48,60,60), C(80,96,92)],
    dither=0.95, outline="dark", outc=None,
    concord=dict(hull=[C(30,35,40),C(60,68,76),C(95,104,112),C(135,142,148),C(180,184,186),C(222,224,222)], accent=[C(20,50,90),C(30,80,140),C(70,130,190)],
                 dark=[C(12,14,16),C(28,32,36),C(46,52,58)], glowA=C(130,200,255), glowB=C(255,70,40), glowC=C(255,160,70), win=C(255,220,140)),
    kharr=dict(hull=[C(35,20,20),C(70,35,30),C(110,55,40),C(150,80,55),C(190,115,80),C(225,160,120)], accent=[C(90,80,20),C(150,130,30),C(210,190,60)],
               dark=[C(20,10,10),C(40,20,16),C(60,30,24)], glowA=C(255,200,60), glowB=C(255,220,80), glowC=C(255,140,40), win=C(255,210,90)),
    neutral=dict(hull=[C(30,40,30),C(55,72,52),C(85,105,78),C(120,140,105),C(160,178,140),C(200,214,178)], accent=[C(120,100,40),C(170,145,60),C(220,195,100)],
               dark=[C(14,18,14),C(30,38,28),C(48,60,44)], glowA=C(200,255,160), glowB=C(255,220,120), glowC=C(255,200,100), win=C(240,240,180)),
    med=[C(100,104,108),C(145,150,152),C(190,192,192),C(220,222,220),C(245,245,240)], teal=C(70,190,170),
    dome=[C(20,60,50),C(40,100,80),C(80,150,120),C(150,210,180)],
    ocean=[C(10,24,40),C(20,46,70),C(36,74,104),C(70,110,140)], land=[C(50,56,30),C(84,90,46),C(126,126,70),C(170,165,110)],
    cloud=C(210,210,200), atmo=C(130,170,200), night=C(4,6,8),
    moon=[C(40,38,34),C(80,76,68),C(122,116,104),C(170,162,148)], crystal=C(120,255,180),
    rock=[C(36,30,26),C(68,58,50),C(104,90,76),C(146,130,110)],
    beamF=(C(255,150,50), C(255,235,180)), beamE=(C(255,220,70), C(255,250,200)), torp=C(255,100,50),
    shield=C(120,220,255), boom=[C(255,255,230),C(255,220,120),C(240,140,50),C(160,60,30)],
    select=C(120,255,120), barS=C(90,160,230), barH=C(110,210,90), barL=C(230,180,60), barBG=C(14,14,12), shroud=C(0,0,0)),
 "noir": dict(
    bg=C(4,0,12), stars=[C(200,190,255), C(120,110,180), C(255,200,240)], star_n=190,
    neb=[C(12,3,26), C(26,6,52), C(46,12,86), C(76,24,122), C(118,48,160), C(176,92,204), C(236,150,236)], neb2=[C(4,16,30), C(8,34,60), C(14,60,96), C(30,110,140), C(80,180,200)],
    dither=1.0, outline="none", outc=None,
    concord=dict(hull=[C(16,18,38),C(36,42,74),C(66,76,118),C(108,120,164),C(160,174,212),C(210,222,245)], accent=[C(30,100,120),C(50,170,190),C(140,245,245)],
                 dark=[C(6,6,16),C(18,20,36),C(30,34,56)], glowA=C(120,255,255), glowB=C(255,60,140), glowC=C(160,220,255), win=C(200,255,255)),
    kharr=dict(hull=[C(22,8,12),C(48,16,22),C(84,30,32),C(126,52,44),C(172,88,70),C(214,132,104)], accent=[C(120,40,20),C(220,90,30),C(255,170,80)],
               dark=[C(10,4,6),C(26,8,10),C(42,14,16)], glowA=C(255,140,40), glowB=C(255,90,30), glowC=C(255,120,50), win=C(255,180,90)),
    neutral=dict(hull=[C(20,26,20),C(40,56,40),C(70,94,64),C(110,138,96),C(160,190,140),C(205,230,185)], accent=[C(140,110,30),C(210,170,50),C(255,225,120)],
               dark=[C(8,10,8),C(18,24,18),C(30,40,30)], glowA=C(220,255,140), glowB=C(255,220,90), glowC=C(255,220,90), win=C(255,255,190)),
    med=[C(70,76,100),C(120,128,156),C(170,178,205),C(210,216,236),C(240,244,255)], teal=C(80,240,220),
    dome=[C(10,50,50),C(20,90,90),C(50,150,140),C(120,230,210)],
    ocean=[C(6,10,40),C(12,24,80),C(24,50,130),C(50,90,180)], land=[C(30,20,60),C(56,40,96),C(92,70,140),C(140,110,190)],
    cloud=C(210,200,255), atmo=C(150,120,255), night=C(4,2,14),
    moon=[C(30,24,40),C(62,52,80),C(100,88,124),C(150,138,176)], crystal=C(100,255,255),
    rock=[C(24,16,30),C(50,36,58),C(82,62,92),C(124,100,136)],
    beamF=(C(80,230,255), C(220,255,255)), beamE=(C(255,130,40), C(255,230,170)), torp=C(255,80,200),
    shield=C(140,255,255), boom=[C(255,255,255),C(255,220,160),C(255,120,80),C(150,40,90)],
    select=C(140,255,255), barS=C(80,200,255), barH=C(150,120,255), barL=C(255,120,160), barBG=C(10,6,20), shroud=C(0,0,0)),
 "sensor": dict(
    bg=C(2,12,14), grid=C(8,36,40), grid2=C(14,58,62), stars=[C(40,100,100), C(30,70,74)], star_n=60,
    sensor=True, dither=0.0, outline="none", outc=None,
    friend=(C(90,230,255), C(12,44,56), C(40,140,160)), enemy=(C(255,176,64), C(56,30,8), C(170,104,40)), neut=(C(160,255,170), C(14,48,24), C(70,160,90)),
    nebc=C(120,80,170), nebe=C(170,120,230),
    beamF=(C(90,230,255), C(220,255,255)), beamE=(C(255,176,64), C(255,235,190)), torp=C(220,255,255),
    shield=C(160,255,255), boom=[C(255,255,255),C(255,230,150),C(255,176,64),C(140,80,30)],
    select=C(255,255,255), barS=C(90,230,255), barH=C(160,255,170), barL=C(255,176,64), barBG=C(4,22,24), shroud=C(0,0,0)),
}

# ----------------------------------------------------------------- sprite defs (facing right)
# parts: (kind, mat, args..., base, prof)  kinds: ell(cx,cy,rx,ry), rect(x0,y0,x1,y1), poly(pts), line(pts)
# decor: (x, y, key)
def ship_defs():
    D = {}
    win_ring = [(21 + 5.5 * math.cos(a), 9 + 5.5 * math.sin(a), "win") for a in [i * math.pi / 4 + 0.39 for i in range(8)]]
    D["cruiser"] = dict(size=(30, 19), parts=[
        ("ell", "hull", (8, 3.5, 6.5, 1.6), 1.2, ("dome", 1.0)),
        ("ell", "hull", (8, 15.5, 6.5, 1.6), 1.2, ("dome", 1.0)),
        ("rect", "hull", (7, 5, 8, 6), 0.6, ("bevel", 0.4)),
        ("rect", "hull", (7, 12, 8, 13), 0.6, ("bevel", 0.4)),
        ("ell", "hull", (10, 9.5, 6, 2.6), 1.0, ("dome", 1.4)),
        ("rect", "hull", (13, 8, 16, 10), 0.8, ("bevel", 0.5)),
        ("ell", "hull", (21, 9.5, 7.2, 7.2), 1.2, ("dome", 2.2)),
        ("line", "accent", [(17, 6), (19, 4)], 2.2, ("flat", 0)),
        ("line", "accent", [(17, 13), (19, 15)], 2.2, ("flat", 0)),
        ("ell", "hull", (21.5, 9.5, 1.8, 1.8), 3.6, ("dome", 0.8)),
    ], decor=[(x, y, "glowA") for x in range(3, 13) for y in (3, 15)] + [(14, 3, "glowB"), (14, 15, "glowB"), (14, 8, "glowC"), (14, 10, "glowC"), (4, 9, "glowC")] + [(round(x), round(y), k) for x, y, k in win_ring])
    D["escort"] = dict(size=(17, 12), parts=[
        ("ell", "hull", (5, 1.8, 4.2, 1.2), 1.0, ("dome", 0.8)),
        ("ell", "hull", (5, 9.8, 4.2, 1.2), 1.0, ("dome", 0.8)),
        ("rect", "hull", (4, 2, 6, 9), 0.6, ("bevel", 0.4)),
        ("ell", "hull", (11.5, 5.8, 4.6, 4.6), 1.2, ("dome", 1.6)),
        ("ell", "hull", (12, 5.8, 1.2, 1.2), 2.8, ("dome", 0.5)),
    ], decor=[(x, y, "glowA") for x in range(2, 8) for y in (2, 10)] + [(9, 2, "glowB"), (9, 10, "glowB"), (3, 6, "glowC"), (15, 4, "win"), (15, 8, "win"), (11, 2, "win"), (11, 10, "win")])
    D["fighter"] = dict(size=(6, 5), parts=[("poly", "hull", [(0, 0), (5.5, 2.5), (0, 5), (1.5, 2.5)], 1, ("bevel", 0.6))], decor=[(0, 2, "glowC")])
    D["carrier"] = dict(size=(54, 34), parts=[
        ("ell", "hull", (17, 3.5, 15, 2.4), 1.0, ("dome", 1.2)),
        ("ell", "hull", (17, 30.5, 15, 2.4), 1.0, ("dome", 1.2)),
        ("rect", "hull", (14, 5, 18, 7), 0.5, ("bevel", 0.3)), ("rect", "hull", (14, 27, 18, 29), 0.5, ("bevel", 0.3)),
        ("poly", "hull", [(3, 7), (36, 5.5), (52, 17), (36, 28.5), (3, 27), (0, 17)], 1.0, ("bevel", 1.2)),
        ("ell", "hull", (29, 17, 16, 5.5), 1.8, ("dome", 1.3)),
        ("rect", "accent", (9, 10, 34, 10), 2.0, ("flat", 0)), ("rect", "accent", (9, 24, 34, 24), 2.0, ("flat", 0)),
        ("rect", "dark", (1, 12, 7, 22), 0.4, ("bevel", 0.2)),
        ("ell", "hull", (42, 17, 3.2, 3.2), 3.4, ("dome", 1.0)),
    ], decor=[(x, y, "glowA") for x in range(4, 30) for y in (3, 31)] + [(31, 3, "glowB"), (31, 31, "glowB"), (32, 3, "glowB"), (32, 31, "glowB")]
        + [(2, y, "glowC") for y in range(13, 22, 2)] + [(x, y, "win") for x in range(12, 36, 3) for y in (13, 21)] + [(48, 15, "win"), (48, 19, "win")])
    D["medical"] = dict(size=(19, 12), parts=[
        ("ell", "med", (9.5, 6, 8.5, 5), 1.0, ("dome", 1.6)),
        ("rect", "accentT", (5, 1, 6, 11), 2.2, ("flat", 0)),
    ], decor=[(12, 6, "teal"), (12, 5, "teal"), (12, 7, "teal"), (11, 6, "teal"), (13, 6, "teal"), (0, 5, "glowC"), (0, 6, "glowC"), (1, 4, "glowC"), (1, 7, "glowC"), (16, 4, "win"), (16, 8, "win")])
    D["colony"] = dict(size=(26, 16), parts=[
        ("rect", "hull", (2, 6, 22, 9), 0.8, ("bevel", 0.6)),
        ("ell", "dome", (7, 3.2, 3, 2.6), 1.2, ("dome", 1.5)), ("ell", "dome", (14, 3.2, 3, 2.6), 1.2, ("dome", 1.5)),
        ("ell", "dome", (7, 12.2, 3, 2.6), 1.2, ("dome", 1.5)), ("ell", "dome", (14, 12.2, 3, 2.6), 1.2, ("dome", 1.5)),
        ("ell", "hull", (21.5, 7.5, 3.6, 3.6), 1.4, ("dome", 1.2)),
    ], decor=[(1, 7, "glowC"), (1, 8, "glowC"), (0, 7, "glowA"), (0, 8, "glowA"), (23, 6, "win"), (23, 9, "win")])
    D["freighter"] = dict(size=(22, 10), parts=[
        ("rect", "hull", (1, 3, 20, 6), 0.6, ("bevel", 0.4)),
        ("rect", "accent", (3, 1, 6, 8), 1.2, ("bevel", 0.6)), ("rect", "accent", (8, 1, 11, 8), 1.2, ("bevel", 0.6)), ("rect", "accent", (13, 1, 16, 8), 1.2, ("bevel", 0.6)),
        ("ell", "hull", (19.5, 4.5, 2.6, 2.6), 1.2, ("dome", 1.0)),
    ], decor=[(0, 4, "glowC"), (0, 5, "glowC"), (21, 4, "win")])
    pts = []
    for i in range(12):
        a = i * math.pi / 6 + 0.26
        pts.append((22 + 17.5 * math.cos(a), 22 + 17.5 * math.sin(a), "win"))
    D["starbase"] = dict(size=(45, 45), parts=[
        ("ell", "hull", (22, 22, 20, 20), 1.0, ("ring", 1.6)),
        ("rect", "hull", (21, 1, 23, 43), 0.6, ("bevel", 0.4)), ("rect", "hull", (1, 21, 43, 23), 0.6, ("bevel", 0.4)),
        ("ring", "hull", (22, 22, 20.5, 15.5), 1.2, ("ring", 1.6)),
        ("ell", "accent", (8, 8, 2, 2), 2.0, ("dome", 0.6)), ("ell", "accent", (36, 8, 2, 2), 2.0, ("dome", 0.6)),
        ("ell", "accent", (8, 36, 2, 2), 2.0, ("dome", 0.6)), ("ell", "accent", (36, 36, 2, 2), 2.0, ("dome", 0.6)),
        ("ell", "hull", (22, 22, 7.5, 7.5), 1.5, ("dome", 2.4)),
        ("ell", "dark", (22, 22, 2.6, 2.6), 3.4, ("dome", 0.4)),
    ], decor=[(round(x), round(y), k) for x, y, k in pts] + [(22, 22, "glowA"), (21, 22, "glowA"), (23, 22, "glowA"), (22, 21, "glowA"), (22, 23, "glowA"),
           (22, 0, "glowB"), (22, 44, "glowB"), (0, 22, "glowB"), (44, 22, "glowB")])
    # ---- Kharr (built facing right, mirrored at draw time)
    D["raider"] = dict(size=(17, 14), parts=[
        ("poly", "hull", [(5, 6), (12.5, 0), (10, 0), (2, 4.5)], 1.0, ("bevel", 0.6)),
        ("poly", "hull", [(5, 7), (12.5, 13), (10, 13), (2, 8.5)], 1.0, ("bevel", 0.6)),
        ("ell", "hull", (6, 6.5, 3.8, 2.6), 1.2, ("dome", 1.2)),
        ("rect", "hull", (8, 5.5, 12, 7.5), 1.0, ("bevel", 0.5)),
        ("ell", "hull", (14, 6.5, 2.6, 2.2), 1.3, ("dome", 1.0)),
        ("line", "accent", [(5, 4), (10, 1)], 1.6, ("flat", 0)), ("line", "accent", [(5, 9), (10, 12)], 1.6, ("flat", 0)),
    ], decor=[(12, 0, "glowB"), (12, 13, "glowB"), (2, 6, "glowA"), (2, 7, "glowA"), (16, 6, "win"), (16, 7, "win")])
    D["warbird"] = dict(size=(35, 29), parts=[
        ("poly", "hull", [(12, 12), (25, 1), (21, 0), (5, 7.5), (2, 11)], 1.0, ("bevel", 0.9)),
        ("poly", "hull", [(12, 17), (25, 28), (21, 29), (5, 21.5), (2, 18)], 1.0, ("bevel", 0.9)),
        ("ell", "hull", (11, 14.5, 7.5, 4.8), 1.4, ("dome", 1.8)),
        ("poly", "hull", [(16, 12), (27, 13), (27, 16), (16, 17)], 1.2, ("bevel", 0.7)),
        ("ell", "hull", (30, 14.5, 4.2, 3.4), 1.6, ("dome", 1.4)),
        ("line", "accent", [(6, 9), (21, 2)], 2.0, ("flat", 0)), ("line", "accent", [(6, 20), (21, 27)], 2.0, ("flat", 0)),
        ("line", "accent", [(8, 11), (18, 6)], 2.0, ("flat", 0)), ("line", "accent", [(8, 18), (18, 23)], 2.0, ("flat", 0)),
    ], decor=[(24, 1, "glowB"), (24, 28, "glowB"), (23, 1, "glowB"), (23, 28, "glowB"), (2, 13, "glowA"), (2, 14, "glowA"), (2, 15, "glowA"), (2, 16, "glowA"),
           (32, 13, "win"), (32, 16, "win"), (11, 14, "win"), (11, 15, "win")])
    D["kfighter"] = dict(size=(6, 6), parts=[("poly", "hull", [(0, 0), (2, 3), (0, 6), (6, 3)], 1, ("bevel", 0.5))], decor=[(5, 3, "glowB")])
    return D

DEFS = ship_defs()

def ell_mask(W, H, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:H, 0:W]
    r = ((xx + 0.5 - cx - 0.5) / rx) ** 2 + ((yy + 0.5 - cy - 0.5) / ry) ** 2
    return r <= 1.0, np.sqrt(np.clip(1 - r, 0, 1))

def poly_mask(W, H, pts):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon([(x, y) for x, y in pts], fill=255)
    return np.array(im) > 0

def line_mask(W, H, pts):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).line([(x, y) for x, y in pts], fill=255, width=1)
    return np.array(im) > 0

def erode_dist(mask, maxd=3):
    d = np.zeros(mask.shape, float)
    m = mask.copy()
    for _ in range(maxd):
        d += m
        p = np.pad(m, 1)
        m = m & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return d

def build_sprite(name, style, fac, scale=1.0, flip=False):
    st = STYLES[style]
    df = DEFS[name]
    W, H = max(3, round(df["size"][0] * scale)), max(3, round(df["size"][1] * scale))
    mat = np.full((H, W), "", dtype=object)
    hgt = np.zeros((H, W))
    s = scale
    for kind, m, args, base, prof in df["parts"]:
        if kind == "ell":
            cx, cy, rx, ry = [a * s for a in args]
            mk, dome = ell_mask(W, H, cx, cy, max(rx, 0.6), max(ry, 0.6))
            prof_h = dome
        elif kind == "ring":
            cx, cy, ro, ri = [a * s for a in args]
            mo, _ = ell_mask(W, H, cx, cy, ro, ro)
            mi, _ = ell_mask(W, H, cx, cy, ri, ri)
            mk = mo & ~mi
            yy, xx = np.mgrid[0:H, 0:W]
            rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
            mid, half = (ro + ri) / 2, (ro - ri) / 2
            prof_h = np.sqrt(np.clip(1 - ((rr - mid) / half) ** 2, 0, 1))
        elif kind == "rect":
            x0, y0, x1, y1 = [a * s for a in args]
            mk = np.zeros((H, W), bool)
            mk[int(round(y0)):int(round(y1)) + 1, int(round(x0)):int(round(x1)) + 1] = True
            prof_h = erode_dist(mk) / 3
        elif kind == "poly":
            mk = poly_mask(W, H, [(x * s, y * s) for x, y in args])
            prof_h = erode_dist(mk) / 3
        elif kind == "line":
            mk = line_mask(W, H, [(x * s, y * s) for x, y in args])
            prof_h = np.zeros((H, W))
        pk, pv = prof
        if pk == "ring" and kind == "ell":
            continue
        h = base + pv * prof_h
        mat[mk] = m
        hgt[mk] = h[mk]
    dec = [(min(W - 1, int(round(x * s))), min(H - 1, int(round(y * s))), k) for x, y, k in df["decor"]]
    if flip:
        mat = mat[:, ::-1]; hgt = hgt[:, ::-1]
        dec = [(W - 1 - x, y, k) for x, y, k in dec]
    filled = mat != ""
    img = np.zeros((H + 2, W + 2, 4), np.uint8)
    if st.get("sensor"):
        col = {"concord": st["friend"], "kharr": st["enemy"], "neutral": st["neut"]}[fac]
        p = np.pad(filled, 1)
        edge = filled & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        pm = np.pad(mat, 1, constant_values="")
        seam = filled & ((pm[:-2, 1:-1] != mat) | (pm[1:-1, :-2] != mat)) & ~edge
        out = np.zeros((H, W, 4), np.uint8)
        out[filled] = (*col[1], 255)
        out[seam] = (*col[2], 255)
        out[edge] = (*col[0], 255)
        for x, y, k in dec:
            if k in ("glowA", "glowB", "glowC", "teal"):
                out[y, x] = (*col[0], 255)
        img[1:-1, 1:-1] = out
        return Image.fromarray(img, "RGBA")
    pal = st[fac] if isinstance(st.get(fac), dict) and "hull" in st[fac] else st["concord"]
    ramps = {"hull": pal["hull"], "accent": pal["accent"], "dark": pal["dark"], "med": st["med"], "dome": st["dome"],
             "accentT": [tuple(int(c * f) for c in st["teal"]) for f in (0.55, 0.8, 1.0)]}
    hp = np.pad(hgt, 1)
    dx = (hp[1:-1, 2:] - hp[1:-1, :-2]) / 2
    dy = (hp[2:, 1:-1] - hp[:-2, 1:-1]) / 2
    nx, ny, nz = -dx, -dy, np.full_like(dx, 1.4)
    nl = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    L = np.array([-0.55, -0.62, 0.56]); L = L / np.linalg.norm(L)
    dot = (nx * L[0] + ny * L[1] + nz * L[2]) / nl
    v = np.clip(0.18 + 0.95 * dot, 0, 1)
    yy, xx = np.mgrid[0:H, 0:W]
    bay = BAYER[yy % 4, xx % 4]
    out = np.zeros((H, W, 4), np.uint8)
    for m, ramp in ramps.items():
        sel = mat == m
        if not sel.any():
            continue
        k = len(ramp)
        idx = np.clip(np.floor(v * (k - 1) + 0.5 + bay * st["dither"]), 0, k - 1).astype(int)
        arr = np.array(ramp, np.uint8)
        out[sel, :3] = arr[idx[sel]]
        out[sel, 3] = 255
    for x, y, k in dec:
        c = st["teal"] if k == "teal" else pal[k]
        out[y, x] = (*c, 255)
    img[1:-1, 1:-1] = out
    if st["outline"] in ("black", "dark"):
        a = img[:, :, 3] > 0
        p = np.pad(a, 1)
        nb = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~a
        oc = st["outc"] if st["outline"] == "black" else tuple(int(c * 0.45) for c in pal["hull"][0])
        img[nb] = (*oc, 255)
    return Image.fromarray(img, "RGBA")

# ----------------------------------------------------------------- environment
def value_noise(W, H, cell, seed):
    rng = np.random.default_rng(seed)
    gw, gh = W // cell + 2, H // cell + 2
    g = rng.random((gh, gw))
    yy, xx = np.mgrid[0:H, 0:W] / cell
    x0, y0 = xx.astype(int), yy.astype(int)
    fx, fy = xx - x0, yy - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b, c, d = g[y0, x0], g[y0, x0 + 1], g[y0 + 1, x0], g[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fbm(W, H, seed, base=48, oct=4):
    t, amp, tot = np.zeros((H, W)), 1.0, 0
    for o in range(oct):
        t += amp * value_noise(W, H, max(2, base >> o), seed + o * 17)
        tot += amp; amp *= 0.5
    return t / tot

def quant(img, mask, v, ramp, dither):
    H, W = v.shape
    yy, xx = np.mgrid[0:H, 0:W]
    k = len(ramp)
    idx = np.clip(np.floor(v * (k - 1) + 0.5 + BAYER[yy % 4, xx % 4] * dither), 0, k - 1).astype(int)
    arr = np.array(ramp, np.uint8)
    img[mask] = arr[idx[mask]]

def paste(world, spr, cx, cy):
    world.alpha_composite(spr, (int(round(cx - spr.width / 2)), int(round(cy - spr.height / 2))))

def px(d, x, y, c):
    d.point((x, y), fill=c)

WW, WH = 256, 200

def compose(style, seed=7):
    st = STYLES[style]
    rnd = random.Random(seed)
    sensor = st.get("sensor", False)
    base = np.zeros((WH, WW, 3), np.uint8); base[:] = st["bg"]
    yy, xx = np.mgrid[0:WH, 0:WW]
    # nebula
    n = fbm(WW, WH, 3, 64, 5)
    shape = np.clip(1.25 - np.hypot((xx - 215) / 120, (yy - 60) / 85), 0, 1) + 0.55 * np.clip(1 - np.hypot((xx - 120) / 140, (yy - 190) / 40), 0, 1)
    neb = np.clip((n - 0.38) * 2.4 * shape, 0, 1)
    n2 = fbm(WW, WH, 11, 40, 4)
    shape2 = np.clip(1 - np.hypot((xx - 70) / 90, (yy - 120) / 70), 0, 1)
    neb2 = np.clip((n2 - 0.5) * 2.6 * shape2, 0, 1)
    if sensor:
        for gx in range(0, WW, 16):
            base[:, gx] = st["grid"]
        for gy in range(0, WH, 16):
            base[gy, :] = st["grid"]
        base[(xx % 64 == 0) | (yy % 64 == 0)] = st["grid2"]
        m = neb > 0.18
        p = np.pad(m, 1)
        edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        base[m & ((xx + yy) % 4 == 0)] = st["nebc"]
        base[edge] = st["nebe"]
    else:
        m = neb > 0.02
        quant(base, m, neb, [st["bg"]] + st["neb"], max(st["dither"], 0.0) if st["dither"] else 0)
        m2 = neb2 > 0.02
        b2 = base.copy()
        quant(b2, m2, neb2 * 0.9, [st["bg"]] + st["neb2"], st["dither"])
        base[m2 & (neb < 0.1)] = b2[m2 & (neb < 0.1)]
    world = Image.fromarray(base, "RGB").convert("RGBA")
    d = ImageDraw.Draw(world)
    # stars
    for i in range(st["star_n"]):
        x, y = rnd.randrange(WW), rnd.randrange(WH)
        c = rnd.choice(st["stars"])
        if not sensor:
            dim = rnd.random() < 0.6
            c2 = tuple(int(v * (0.55 if dim else 1)) for v in c)
            px(d, x, y, c2)
            if rnd.random() < 0.06:
                for dx_, dy_ in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    px(d, x + dx_, y + dy_, tuple(int(v * 0.5) for v in c))
        else:
            px(d, x, y, c)
    # planet
    draw_planet(world, style, 38, 46, 27)
    draw_moon(world, style, 80, 22, 6)
    # asteroids
    for i in range(26):
        ax = 150 + rnd.random() * 106; ay = 148 + rnd.random() * 22
        draw_rock(world, style, ax, ay, rnd.choice([1.5, 2, 2.5, 3, 4]), rnd.randrange(999))
    # stations & ships
    units = []
    def put(name, fac, cx, cy, sc=1.0, flip=False, bars=None):
        spr = build_sprite(name, style, fac, sc, flip)
        paste(world, spr, cx, cy)
        units.append((name, fac, cx, cy, spr.width, spr.height, bars))
    put("starbase", "concord", 46, 128, 1.0, bars=(1.0, 0.9))
    put("starbase", "neutral", 236, 118, 0.62, bars=None)
    put("freighter", "neutral", 20, 98, 0.9)
    put("colony", "concord", 70, 84, 1.0, bars=(1.0, 1.0))
    put("carrier", "concord", 94, 106, 1.0, bars=(0.8, 0.95))
    put("cruiser", "concord", 130, 66, 1.0, bars=(0.55, 0.85))
    put("cruiser", "concord", 130, 130, 1.0, bars=(0.2, 0.5))
    put("escort", "concord", 142, 104, 1.0, bars=(0.9, 1.0))
    put("medical", "concord", 104, 146, 1.0, bars=(1.0, 1.0))
    put("warbird", "kharr", 174, 102, 1.0, True, bars=(0.35, 0.8))
    put("raider", "kharr", 170, 56, 1.0, True, bars=(0.6, 0.7))
    put("raider", "kharr", 176, 134, 1.0, True, bars=(0.0, 0.25))
    put("raider", "kharr", 214, 82, 1.0, True, bars=(1.0, 1.0))
    fpos = [(152, 84), (158, 92), (150, 116), (160, 120), (156, 76), (146, 124)]
    for fx_, fy_ in fpos:
        put("fighter", "concord", fx_, fy_, 1.0)
        for t in range(1, 4):
            c = st["concord"]["glowC"] if not sensor else st["friend"][2]
            px(d, fx_ - 3 - t, fy_, tuple(int(v * (1 - t * 0.25)) for v in c))
    for fx_, fy_ in [(190, 120), (194, 70)]:
        put("kfighter", "kharr", fx_, fy_, 1.0, True)
    # effects
    d = ImageDraw.Draw(world)
    beam(d, st, (136, 61), (166, 56), "F")
    beam(d, st, (104, 103), (160, 101), "F")
    # enemy bolts
    for (x0, y0) in [(160, 100), (150, 106), (164, 60)]:
        for t in range(3):
            px(d, x0 - t, y0, st["beamE"][1] if t == 0 else st["beamE"][0])
    for (x0, y0) in [(142, 96), (120, 116)]:
        for t in range(4):
            px(d, x0 - t, y0 + (t // 2), st["beamE"][0])
    # torpedo
    for t, (x0, y0) in enumerate([(160, 134), (157, 133), (154, 133), (151, 132)]):
        c = st["torp"] if t == 0 else tuple(int(v * (0.8 - t * 0.2)) for v in st["torp"])
        px(d, x0, y0, c)
        if t == 0:
            for dx_, dy_ in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                px(d, x0 + dx_, y0 + dy_, tuple(int(v * 0.6) for v in st["torp"]))
            px(d, x0, y0, (255, 255, 255))
    explosion(world, st, 176, 134, 9, rnd)
    shield_arc(d, st, 174, 102, 19, 150, 214)
    shield_arc(d, st, 170, 56, 10, 140, 220)
    # selection + bars
    for name, fac, cx, cy, w, h, bars in units:
        if bars:
            bw = max(8, min(22, w - 4)); x0 = int(cx - bw / 2); y0 = int(cy - h / 2) - 3
            d.rectangle([x0 - 1, y0 - 1, x0 + bw, y0 + 2], fill=st["barBG"])
            d.line([x0, y0, x0 + max(0, int(bw * bars[0])) - 1, y0], fill=st["barS"]) if bars[0] > 0 else None
            hc = st["barH"] if bars[1] > 0.6 else st["barL"]
            d.line([x0, y0 + 1, x0 + max(1, int(bw * bars[1])) - 1, y0 + 1], fill=hc)
    bracket(d, st, 130, 66, 34, 24)
    # orders: dashed line medical -> damaged cruiser, colony -> planet
    dashed(d, (112, 143), (118, 138), st["select"])
    dashed(d, (60, 80), (52, 66), st["select"] if sensor else tuple(int(v * 0.7) for v in st["select"]))
    # shroud top-right
    arr = np.array(world)
    sh = np.clip(((xx - 196) / 60) + ((40 - yy) / 40), 0, 1.2)
    lvl = sh + BAYER[yy % 4, xx % 4] * 0.9
    arr[lvl > 0.9, :3] = st["shroud"]
    half = (lvl > 0.55) & (lvl <= 0.9)
    arr[half, :3] = (arr[half, :3] * 0.35).astype(np.uint8)
    world = Image.fromarray(arr, "RGBA")
    if style in ("noir", "bridge"):
        from PIL import ImageFilter
        a = arr[:, :, :3].astype(float)
        mx, mn = a.max(2), a.min(2)
        glow = ((mx > 190) & (mx - mn > 70))[:, :, None] * a
        g = np.array(Image.fromarray(glow.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2))).astype(float)
        k = 1.6 if style == "noir" else 0.7
        lv = np.clip(g / 255 * k, 0, 1)
        stp = np.floor(lv * 3 + 0.5 + BAYER[yy % 4, xx % 4][:, :, None] * 0.8) / 3
        out = np.clip(a + stp * 140, 0, 255).astype(np.uint8)
        arr[:, :, :3] = out
        world = Image.fromarray(arr, "RGBA")
    return world, units

def beam(d, st, a, b, side):
    outer, core = st["beamF"] if side == "F" else st["beamE"]
    d.line([a, (b[0], b[1] - 1)], fill=outer)
    d.line([a, (b[0], b[1] + 1)], fill=outer)
    d.line([a, b], fill=core)
    for dx_, dy_ in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        d.point((b[0] + dx_, b[1] + dy_), fill=core if (dx_, dy_) == (0, 0) else outer)

def shield_arc(d, st, cx, cy, r, a0, a1):
    for a in range(a0, a1, 3):
        t = math.radians(a)
        x, y = cx + r * math.cos(t), cy + r * 0.8 * math.sin(t)
        mid = 1 - abs((a - (a0 + a1) / 2) / ((a1 - a0) / 2))
        c = st["shield"] if mid > 0.45 else tuple(int(v * 0.55) for v in st["shield"])
        d.point((round(x), round(y)), fill=c)
        if mid > 0.7:
            d.point((round(x) + 1, round(y)), fill=tuple(int(v * 0.5) for v in st["shield"]))

def explosion(world, st, cx, cy, r, rnd):
    d = ImageDraw.Draw(world)
    b = st["boom"]
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            dd = math.hypot(x, y) + rnd.random() * 1.6
            if dd > r:
                continue
            f = dd / r
            c = b[0] if f < 0.25 else b[1] if f < 0.5 else b[2] if f < 0.78 else b[3]
            if f > 0.78 and (x + y) % 2:
                continue
            d.point((cx + x, cy + y), fill=c)
    for i in range(10):
        a = rnd.random() * 6.28; rr = r + 2 + rnd.random() * 5
        d.point((round(cx + rr * math.cos(a)), round(cy + rr * math.sin(a))), fill=b[rnd.randrange(1, 4)])

def bracket(d, st, cx, cy, w, h):
    c = st["select"]
    x0, y0, x1, y1 = cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2
    for (x, y, sx, sy) in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
        d.line([(x, y), (x + 3 * sx, y)], fill=c); d.line([(x, y), (x, y + 3 * sy)], fill=c)

def dashed(d, a, b, c):
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])))
    for i in range(0, n, 3):
        t = i / n
        d.point((round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t)), fill=c)

def sphere(cx, cy, r, W=WW, H=WH):
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - cy) / r
    rr = dx * dx + dy * dy
    m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    return m, lit, dx, dy, z

def draw_planet(world, style, cx, cy, r):
    st = STYLES[style]
    arr = np.array(world)
    m, lit, dx, dy, z = sphere(cx, cy, r)
    yy, xx = np.mgrid[0:WH, 0:WW]
    if st.get("sensor"):
        c0, c1, c2 = st["neut"]
        p = np.pad(m, 1)
        edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        u = np.arctan2(dx, z)
        lat = (np.abs(np.round(dy * 4) - dy * 4) < 0.08) & m
        lon = (np.abs(np.round(u * 2.6) - u * 2.6) < 0.09) & m
        arr[m & ((xx + yy) % 3 == 0), :3] = c1
        arr[lat | lon, :3] = c2
        arr[edge, :3] = c0
        world.paste(Image.fromarray(arr, "RGBA"))
        return
    u = np.arctan2(dx, z) * r * 0.9 + cx
    vv = dy * r + cy
    land = fbm(WW, WH, 21, 22, 4)
    lu = land[np.clip(vv.astype(int), 0, WH - 1), np.clip(u.astype(int) % WW, 0, WW - 1)]
    cl = fbm(WW, WH, 33, 14, 3)
    cu = cl[np.clip((vv * 1.3).astype(int) % WH, 0, WH - 1), np.clip((u * 0.7 + 40).astype(int) % WW, 0, WW - 1)]
    isl = lu > 0.53
    shade = lit
    sub = arr[:, :, :3].copy()
    quant(sub, m & ~isl, shade, st["ocean"], st["dither"] * 0.8)
    quant(sub, m & isl, shade, st["land"], st["dither"] * 0.8)
    cloud = m & (cu > 0.62) & (shade > 0.15)
    sub[cloud] = [int(c * 0.9) for c in st["cloud"]]
    sub[cloud & (shade < 0.45)] = [int(c * 0.55) for c in st["cloud"]]
    yb, xb = np.mgrid[0:WH, 0:WW]
    night = m & (shade < 0.12 + BAYER[yb % 4, xb % 4] * 0.08 * (1 if st["dither"] else 0))
    sub[night] = st["night"]
    # atmosphere rim
    p = np.pad(m, 1)
    edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    sub[edge & (shade > 0.2)] = st["atmo"]
    arr[:, :, :3] = sub
    world.paste(Image.fromarray(arr, "RGBA"))

def draw_moon(world, style, cx, cy, r):
    st = STYLES[style]
    arr = np.array(world)
    m, lit, dx, dy, z = sphere(cx, cy, r)
    if st.get("sensor"):
        p = np.pad(m, 1)
        edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
        arr[edge, :3] = st["neut"][2]
        arr[cy, cx - 1:cx + 2, :3] = st["nebe"]; arr[cy - 1:cy + 2, cx, :3] = st["nebe"]
        world.paste(Image.fromarray(arr, "RGBA")); return
    sub = arr[:, :, :3].copy()
    quant(sub, m, lit, st["moon"], st["dither"])
    for (x, y) in [(cx - 2, cy - 1), (cx + 1, cy + 2), (cx + 2, cy - 2), (cx - 1, cy + 3)]:
        sub[y, x] = st["crystal"]
    arr[:, :, :3] = sub
    world.paste(Image.fromarray(arr, "RGBA"))

def draw_rock(world, style, cx, cy, r, seed):
    st = STYLES[style]
    arr = np.array(world)
    m, lit, dx, dy, z = sphere(cx, cy, r)
    rng = np.random.default_rng(seed)
    if st.get("sensor"):
        arr[m & (rng.random(m.shape) > 0.55), :3] = st["neut"][2]
    else:
        sub = arr[:, :, :3].copy()
        quant(sub, m, lit, st["rock"], st["dither"])
        arr[:, :, :3] = sub
    world.paste(Image.fromarray(arr, "RGBA"))

# ----------------------------------------------------------------- outputs
LAP = (4, 20, 252, 156)  # 248x136
PHO = (62, 2, 192, 198)  # 130x196

def icon(style, name, fac, sc, w=36, h=24, flip=False):
    st = STYLES[style]
    bgc = st["bg"]
    im = Image.new("RGBA", (w, h), (*bgc, 255))
    if st.get("sensor"):
        d = ImageDraw.Draw(im)
        for gx in range(0, w, 6):
            d.line([(gx, 0), (gx, h)], fill=st["grid"])
        for gy in range(0, h, 6):
            d.line([(0, gy), (w, gy)], fill=st["grid"])
    else:
        # subtle starfield + vignette
        r = random.Random(hash(name) % 999)
        d = ImageDraw.Draw(im)
        for i in range(10):
            d.point((r.randrange(w), r.randrange(h)), fill=tuple(int(v * 0.5) for v in st["stars"][0]))
    spr = build_sprite(name, style, fac, sc, flip)
    im.alpha_composite(spr, ((w - spr.width) // 2, (h - spr.height) // 2))
    return im

def minimap(style, world, units, w=64, h=50):
    st = STYLES[style]
    mm = world.convert("RGB").resize((w, h), Image.BOX)
    arr = (np.array(mm).astype(float) * 0.7).astype(np.uint8)
    mm = Image.fromarray(arr)
    d = ImageDraw.Draw(mm)
    sx, sy = w / WW, h / WH
    for name, fac, cx, cy, ww, hh, bars in units:
        if st.get("sensor"):
            c = {"concord": st["friend"][0], "kharr": st["enemy"][0], "neutral": st["neut"][0]}[fac]
        else:
            c = {"concord": st["barS"], "kharr": (255, 70, 60), "neutral": (255, 220, 90)}[fac]
        x, y = int(cx * sx), int(cy * sy)
        if ww > 30:
            d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=c)
        else:
            d.point((x, y), fill=c)
    x0, y0, x1, y1 = LAP
    d.rectangle([int(x0 * sx), int(y0 * sy), int(x1 * sx) - 1, int(y1 * sy) - 1], outline=(255, 255, 255))
    return mm

def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)

def run(style):
    world, units = compose(style)
    od = f"{OUT}/{style}"
    os.makedirs(od, exist_ok=True)
    up(world.crop(LAP).convert("RGB"), 4).save(f"{od}/scene_laptop.png")
    up(world.crop(PHO).convert("RGB"), 3).save(f"{od}/scene_phone.png")
    up(minimap(style, world, units), 4).save(f"{od}/minimap.png")
    icons = [("escort", "concord", 1.0), ("cruiser", "concord", 0.9), ("carrier", "concord", 0.55),
             ("medical", "concord", 1.0), ("colony", "concord", 0.95), ("starbase", "concord", 0.48)]
    for n, f, s in icons:
        up(icon(style, n, f, s).convert("RGB"), 3).save(f"{od}/icon_{n}.png")
    up(icon(style, "cruiser", "concord", 1.5, 48, 32).convert("RGB"), 3).save(f"{od}/portrait.png")
    up(icon(style, "warbird", "kharr", 0.75, 36, 24, True).convert("RGB"), 3).save(f"{od}/icon_enemy.png")
    up(world.convert("RGB"), 2).save(f"{od}/world_preview.png")

if __name__ == "__main__":
    for s in (sys.argv[1:] or list(STYLES)):
        run(s)
        print("done", s)
