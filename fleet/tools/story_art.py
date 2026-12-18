"""Story art for the campaign: comms portraits (64x64, 4 frames: idle, blink, talk, open)
and story-scene backdrops (320x180). Writes PNGs into art_build/ for pack_assets.py.

    python3 tools/story_art.py && python3 tools/pack_assets.py
"""

import math, sys, os, json
import numpy as np
from PIL import Image, ImageDraw

W = H = 64
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0) - 0.47
BY = np.tile(BAYER, (H // 4, W // 4))
YY, XX = np.mgrid[0:H, 0:W].astype(float)
LIGHT = np.array([-0.55, -0.6, 0.58]); LIGHT /= np.linalg.norm(LIGHT)

def C(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def ramp(*hs): return [C(h) for h in hs]

def mask_ell(cx, cy, rx, ry):
    return ((XX + .5 - cx) / rx) ** 2 + ((YY + .5 - cy) / ry) ** 2 <= 1
def mask_poly(pts):
    im = Image.new('1', (W, H), 0); ImageDraw.Draw(im).polygon(pts, fill=1); return np.array(im, bool)
def mask_rect(x0, y0, x1, y1):
    return (XX >= x0) & (XX < x1) & (YY >= y0) & (YY < y1)

def dome_light(m, soft=1.0, cx=None, cy=None):
    ys, xs = np.nonzero(m)
    if len(xs) == 0: return np.zeros((H, W))
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    cx = (x0 + x1) / 2 if cx is None else cx; cy = (y0 + y1) / 2 if cy is None else cy
    rx, ry = max((x1 - x0) / 2, 1), max((y1 - y0) / 2, 1)
    nx = (XX + .5 - cx) / rx * soft; ny = (YY + .5 - cy) / ry * soft
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0.05, 1))
    n = np.stack([nx, ny, nz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(n @ LIGHT, 0, 1)

class Canvas:
    def __init__(s):
        s.img = np.zeros((H, W, 3), np.uint8); s.fig = np.zeros((H, W), bool)
    def part(s, m, rp, light=None, base=0.15, k=0.95, dither=0.45, figure=True, under=None):
        if under is not None: m = m & under
        L = dome_light(m) if light is None else light
        v = base + k * L
        idx = np.clip(np.floor(v * len(rp) + BY * dither), 0, len(rp) - 1).astype(int)
        cols = np.array(rp)[idx]
        s.img[m] = cols[m]
        if figure: s.fig |= m
    def flat(s, m, col, figure=True):
        s.img[m] = col
        if figure: s.fig |= m
    def px(s, pts, col):
        for x, y in pts:
            if 0 <= x < W and 0 <= y < H: s.img[y, x] = col
    def outline(s, col):
        f = s.fig; e = np.zeros_like(f)
        e[1:] |= f[:-1]; e[:-1] |= f[1:]; e[:, 1:] |= f[:, :-1]; e[:, :-1] |= f[:, 1:]
        e &= ~f; s.img[e] = col; return e

def background(cv, tint, dark):
    # comms panel: vertical gradient, faint grid, scanlines
    t = YY / H
    base = np.array(dark)[None, None] * (1 - t[..., None]) + np.array(tint)[None, None] * t[..., None] * 0.55
    base = base + (BY[..., None] * 10)
    base[::2] *= 0.86
    grid = ((XX % 8 == 0) | (YY % 8 == 0))
    base[grid] = base[grid] * 0.8 + np.array(tint) * 0.2
    cv.img[:] = np.clip(base, 0, 255).astype(np.uint8)

def frame_border(img, accent):
    im = Image.fromarray(img); d = ImageDraw.Draw(im)
    for (x, y, dx, dy) in [(0, 0, 1, 1), (W - 1, 0, -1, 1), (0, H - 1, 1, -1), (W - 1, H - 1, -1, -1)]:
        d.line([(x, y), (x + 6 * dx, y)], fill=accent); d.line([(x, y), (x, y + 6 * dy)], fill=accent)
    return np.array(im)

# ------------------------------------------------------------------ face kit
def eyes(cv, f, lx, rx_, y, white, iris, lid, brow, brow_dy=(0, 0), glow=None):
    for ex, bd in ((lx, brow_dy[0]), (rx_, brow_dy[1])):
        cv.px([(ex - 1, y - 2 + bd), (ex, y - 2 + bd), (ex + 1, y - 2 + bd), (ex + 2, y - 3 + bd if ex == rx_ else y - 2 + bd)], brow)
        if f == 1:
            cv.px([(ex - 2, y), (ex - 1, y + 1), (ex, y + 1), (ex + 1, y + 1), (ex + 2, y)], lid)
        else:
            if glow:
                cv.px([(ex - 2, y), (ex - 1, y), (ex, y), (ex + 1, y), (ex + 2, y - 1 if ex > 32 else y), (ex - 1, y + 1), (ex, y + 1)], glow[0]); cv.px([(ex, y), (ex - 1, y)], glow[1])
            else:
                cv.px([(ex - 1, y), (ex + 1, y), (ex - 1, y + 1)], white); cv.px([(ex, y), (ex, y + 1)], iris); cv.px([(ex + 1, y + 1)], white)
                cv.px([(ex, y)], (20, 20, 28))
                cv.px([(ex - 2, y), (ex - 1, y - 1), (ex, y - 1), (ex + 1, y - 1), (ex + 2, y)], lid)

def mouth(cv, f, cx, y, w, dark, lip, teeth):
    x0 = cx - w // 2
    if f in (0, 1):
        cv.px([(x, y) for x in range(x0 + 1, x0 + w - 1)], dark); cv.px([(x0, y - 1), (x0 + w - 1, y - 1)], lip); cv.px([(x, y + 1) for x in range(x0 + 1, x0 + w - 1)], lip)
    elif f == 2:
        cv.px([(x, y) for x in range(x0, x0 + w)], dark); cv.px([(x, y + 1) for x in range(x0 + 1, x0 + w - 1)], dark)
        cv.px([(x, y) for x in range(x0 + 1, x0 + w - 1)], teeth); cv.px([(x, y + 2) for x in range(x0 + 1, x0 + w - 1)], lip)
    else:
        for yy in range(y, y + 3): cv.px([(x, yy) for x in range(x0, x0 + w)], dark)
        cv.px([(x, y) for x in range(x0 + 1, x0 + w - 1)], teeth); cv.px([(x, y + 3) for x in range(x0 + 1, x0 + w - 1)], lip)

# ------------------------------------------------------------------ palettes
SKIN_L = ramp('5a3328', '8a5240', 'b8775c', 'd9a07f', 'f0c4a2')
SKIN_D = ramp('2a1712', '4a2a1e', '6e4130', '93593f', 'b47857')
NAVY = ramp('0c1430', '18244e', '263a72', '3a5498', '5674b8')
GOLD = ramp('6a4a14', 'b07e26', 'e0b048', 'ffe08a')
HAIR_BR = ramp('140c08', '2c1a10', '4a2e1a', '6e4628')
HAIR_SIL = ramp('4a4a52', '7c7c86', 'b0b0ba', 'dcdce4', 'f4f4f8')
KH_SKIN = ramp('281e18', '4b3a2a', '73583c', '9b7d55', 'c3a575', 'e6cd9b')
BONE = ramp('3c3428', '7a6c56', 'b4a688', 'e0d4b8', 'f8f0dc')
KH_ARM = ramp('0e140e', '1c2a1c', '2c4a2c', '3c6a38', '58904c')
GREEN = ramp('1e5a28', '32963c', '6ed264')
RED = ramp('5a1010', 'a02424', 'e04a3a', 'ff8a70')
OUT = C('08080e')

def calder(f):
    cv = Canvas(); background(cv, C('2a4a9a'), C('040814'))
    cv.part(mask_ell(32, 68, 31, 19), NAVY)                                   # shoulders
    cv.part(mask_rect(27, 38, 37, 50), SKIN_L, base=0.0, k=0.55)              # neck
    cv.part(mask_poly([(22, 52), (32, 60), (42, 52), (42, 49), (32, 56), (22, 49)]), NAVY, base=0.25)  # collar
    cv.px([(x, 52 + abs(x - 32) // 3 * 0) for x in []], GOLD[2])
    for x in range(22, 43):                                                   # gold collar trim
        y = 49 + round((10 - abs(x - 32)) * 0.7); cv.px([(x, y)], GOLD[2 if x < 32 else 1])
    cv.px([(16, 58), (17, 57), (18, 58), (16, 60), (17, 59), (18, 60)], GOLD[3])  # chevron pin
    head = mask_ell(32, 27, 11.5, 13.5)
    jaw = mask_poly([(21, 27), (43, 27), (42, 35), (37, 41), (33, 43), (31, 43), (27, 41), (22, 35)])
    cv.part(mask_ell(20.5, 29, 2.2, 3.2), SKIN_L, base=0.0, k=0.8)            # ears
    cv.part(mask_ell(43.5, 29, 2.2, 3.2), SKIN_L, base=-0.05, k=0.6)
    cv.part(head | jaw, SKIN_L, light=dome_light(head | jaw), base=0.18, k=0.85)
    hair = mask_poly([(20, 27), (20, 19), (24, 13), (31, 10), (39, 11), (44, 16), (44, 27), (42, 21), (38, 18), (30, 19), (25, 17), (22, 21)])
    cv.part(hair, HAIR_BR, base=0.1)
    cv.px([(26, 18), (27, 17), (29, 16), (30, 16)], HAIR_BR[3])
    eyes(cv, f, 27, 37, 28, C('e8e8f0'), C('3a6aa8'), SKIN_L[0], HAIR_BR[1])
    cv.px([(32, 30), (32, 31), (33, 32), (31, 33), (32, 33)], SKIN_L[1])    # nose
    mouth(cv, f, 32, 37, 6, C('6a2a22'), SKIN_L[2], C('e8e0dc'))
    cv.px([(32, 40)], SKIN_L[1])
    cv.outline(OUT)
    return frame_border(cv.img, GOLD[2])

def hale(f):
    cv = Canvas(); background(cv, C('2a4a9a'), C('040814'))
    cv.part(mask_ell(32, 70, 31, 19), NAVY, base=0.1)
    for ex in (11, 53):                                                        # epaulettes
        cv.part(mask_ell(ex, 53, 8, 3), GOLD)
        cv.px([(ex - 6 + i, 56) for i in range(0, 13, 2)], GOLD[1]); cv.px([(ex - 6 + i, 57) for i in range(1, 12, 2)], GOLD[0])
    cv.part(mask_rect(27, 38, 37, 50), SKIN_D, base=0.05, k=0.7)
    for x in range(22, 43):
        y = 49 + round((10 - abs(x - 32)) * 0.7); cv.px([(x, y)], GOLD[2 if x < 32 else 1])
    ribbons = [C('b02020'), C('e0b048'), C('2050c0'), C('20a050'), C('e0e0e0'), C('b02020')]
    for i, c in enumerate(ribbons):                                           # medal bar
        cv.px([(12 + i * 2, 58), (13 + i * 2, 58), (12 + i * 2, 59), (13 + i * 2, 59)], c)
    cv.px([(45, 57), (46, 56), (47, 57), (46, 58)], GOLD[3])                   # star pin
    head = mask_ell(32, 27, 11.5, 13.5)
    jaw = mask_poly([(21, 27), (43, 27), (43, 36), (38, 42), (34, 44), (30, 44), (26, 42), (21, 36)])  # broad jaw
    cv.part(mask_ell(20.5, 29, 2.2, 3.2), SKIN_D, base=0.05, k=0.8)
    cv.part(mask_ell(43.5, 29, 2.2, 3.2), SKIN_D, base=0.0, k=0.6)
    cv.part(head | jaw, SKIN_D, light=dome_light(head | jaw), base=0.2, k=0.85)
    hair = mask_poly([(20, 26), (20, 18), (25, 12), (33, 9), (41, 12), (44, 18), (44, 26), (42, 20), (36, 16), (27, 17), (22, 21)])
    cv.part(hair, HAIR_SIL, base=0.15)
    cv.px([(30, 14), (32, 13), (34, 13), (28, 15)], HAIR_SIL[4])
    eyes(cv, f, 27, 37, 28, C('e0dcd8'), C('5a4030'), SKIN_D[0], HAIR_SIL[3], brow_dy=(0, 0))
    cv.px([(23, 29), (41, 29)], SKIN_D[1])                                    # crow's feet
    cv.px([(32, 30), (32, 31), (31, 33), (32, 33), (33, 33)], SKIN_D[1])
    tache = [(x, 35) for x in range(28, 37)] + [(27, 36), (37, 36)]
    cv.px(tache, HAIR_SIL[3]); cv.px([(x, 34) for x in range(30, 35)], HAIR_SIL[2])
    mouth(cv, f, 32, 37, 6, C('2a1008'), SKIN_D[2], C('d8d0c8'))
    cv.px([(25, 36), (39, 36), (32, 41)], SKIN_D[1])                          # smile lines
    cv.outline(OUT)
    return frame_border(cv.img, GOLD[2])

def korrath(f):
    cv = Canvas(); background(cv, C('2a7a34'), C('040a04'))
    cv.part(mask_ell(32, 72, 33, 22), KH_ARM, base=0.1)                       # armour
    for ex, s in ((7, 1), (57, -1)):                                           # spiked pauldrons
        cv.part(mask_ell(ex, 54, 9, 6), KH_ARM, base=0.2)
        cv.part(mask_poly([(ex - 3 * s, 50), (ex + 2 * s, 39), (ex + 4 * s, 50)]), BONE, base=0.1)
    cv.part(mask_rect(25, 40, 39, 52), KH_SKIN, base=0.0, k=0.7)              # thick neck
    cv.part(mask_poly([(29, 54), (32, 50), (35, 54), (32, 61)]), RED, base=0.2)  # gem pendant
    cv.px([(31, 53)], RED[3])
    for x in range(20, 45):
        y = 50 + round((12 - abs(x - 32)) * 0.45); cv.px([(x, y)], GREEN[1])
    # horns (behind head)
    lh = mask_poly([(22, 20), (17, 16), (12, 8), (10, 1), (14, 6), (20, 11), (25, 15)])
    rh = mask_poly([(42, 20), (47, 16), (52, 8), (54, 1), (50, 6), (44, 11), (39, 15)])
    cv.part(lh | rh, BONE, base=0.15)
    for y in (6, 10, 14): cv.px([(13 + (y - 6) // 2 + 1, y), (51 - (y - 6) // 2 - 1, y)], BONE[1])  # ridges
    head = mask_ell(32, 26, 12.5, 13)
    jaw = mask_poly([(20, 27), (44, 27), (44, 37), (38, 44), (26, 44), (20, 37)])  # heavy square jaw
    cv.part(head | jaw, KH_SKIN, light=dome_light(head | jaw), base=0.1)
    ridge = mask_poly([(21, 24), (31, 22), (33, 22), (43, 24), (42, 27), (33, 25), (31, 25), (22, 27)])
    cv.part(ridge, KH_SKIN, base=0.25, k=0.9)                                 # brow ridge
    crest = mask_poly([(30, 22), (32, 12), (34, 22)])
    cv.part(crest, KH_SKIN, base=0.3)
    for (x, y) in [(26, 16), (38, 16), (24, 34), (40, 34), (29, 40), (35, 40)]:   # scale flecks
        cv.px([(x, y)], KH_SKIN[1])
    cv.px([(24, 30), (25, 31), (26, 32), (27, 33)], RED[1])                   # war-scar
    eyes(cv, f, 27, 37, 28, None, None, KH_SKIN[0], KH_SKIN[0], glow=(GREEN[2], C('e8ffd8')))
    cv.px([(30, 32), (31, 33), (33, 33), (34, 32)], KH_SKIN[1])                # nostril slits
    mouth(cv, f, 32, 38, 9, C('100806'), KH_SKIN[2], C('d8ecc0'))
    tusk = [(26, 40), (26, 39), (27, 38), (38, 40), (38, 39), (37, 38)] if f < 3 else [(26, 41), (26, 40), (27, 39), (38, 41), (38, 40), (37, 39)]
    cv.px(tusk, BONE[3])
    cv.outline(OUT)
    return frame_border(cv.img, GREEN[2])



SKIN_P = ramp('5e3a34', '93604f', 'c48e78', 'e2b49c', 'f6d6c2')      # pale
SKIN_T = ramp('3e2416', '6a4028', '9a6640', 'c28c5e', 'deb084')      # tan
SKIN_M = ramp('34201a', '5e3a2a', '8a5a40', 'b27c5a', 'd09e7a')      # medium
HAIR_DK = ramp('0a0a0e', '1a1a22', '2e2e3a', '464656')
HAIR_PLAT = ramp('6a6a74', 'a8a8b4', 'd4d4dc', 'eeeef4', 'ffffff')
HAIR_GRDK = ramp('16141a', '34303a', '5a5662', '8a8692')
HAIR_GREY = ramp('504c50', '84808a', 'b0acb4', 'd6d2da')
JACKET = ramp('241208', '442414', '6a3a20', '8e5430', 'b07448')
FANG = ramp('0a0406', '1e0a0e', '3a1018', '6a0d16', '962036')
TAC = ramp('0e1014', '1c2028', '2e3440', '444c5c', '5e687c')
HOOD = ramp('0c0a14', '1a1628', '2a2440', '3e3660')
COAT = ramp('7a7e88', 'a8acb6', 'ccd0d8', 'e8eaf0', 'fafbfe')
VIOLET = ramp('2a0e4a', '4a1c80', '7a3cc0', 'a86ef0', 'd8b4ff')
CYAN = ramp('041014', '0a2a34', '1a5a6a', '4aa4b8', 'bff8ff')
STEEL = ramp('020406', '0a0e14', '18202c', '2c3646', '4a5468')

def body(cv, rp, neck_skin, collar=None, base=0.1):
    cv.part(mask_ell(32, 68, 31, 19), rp, base=base)
    cv.part(mask_rect(27, 38, 37, 50), neck_skin, base=0.0, k=0.55)
    if collar:
        cv.part(mask_poly([(20, 50), (27, 46), (32, 56), (37, 46), (44, 50), (40, 58), (32, 60), (24, 58)]), collar, base=0.15)

def face(cv, f, skin, jaw='m', ears=True):
    head = mask_ell(32, 27, 11.5 if jaw != 'n' else 10.5, 13.5)
    pts = {'m': [(21, 27), (43, 27), (42, 35), (37, 41), (33, 43), (31, 43), (27, 41), (22, 35)],
           'w': [(21, 27), (43, 27), (43, 36), (38, 42), (34, 44), (30, 44), (26, 42), (21, 36)],
           'f': [(22, 27), (42, 27), (41, 34), (36, 40), (33, 42), (31, 42), (28, 40), (23, 34)],
           'n': [(23, 27), (41, 27), (40, 35), (35, 42), (33, 44), (31, 44), (29, 42), (24, 35)]}[jaw]
    m = head | mask_poly(pts)
    if ears:
        dx = 1 if jaw in ('f', 'n') else 0
        cv.part(mask_ell(20.5 + dx, 29, 2.2, 3.2), skin, base=0.0, k=0.8)
        cv.part(mask_ell(43.5 - dx, 29, 2.2, 3.2), skin, base=-0.05, k=0.6)
    cv.part(m, skin, light=dome_light(m), base=0.18, k=0.85)

def std_features(cv, f, skin, brow, iris, mouth_w=6, fem=False, lips=None):
    eyes(cv, f, 27, 37, 28, C('e8e8f0'), iris, skin[0], brow)
    if fem and f != 1:
        cv.px([(24, 27), (40, 27)], skin[0])
    cv.px([(32, 30), (32, 31), (33, 32), (31, 33), (32, 33)], skin[1])
    mouth(cv, f, 32, 37, mouth_w, lips[0] if lips else C('6a2a22'), lips[1] if lips else skin[2], C('e8e0dc'))

# ------------------------------------------------------------------ cast
def kade(f):
    cv = Canvas(); background(cv, C('6a0d16'), C('080204'))
    body(cv, JACKET, SKIN_T)
    cv.part(mask_poly([(18, 50), (27, 44), (32, 54), (37, 44), (46, 50), (44, 54), (37, 50), (32, 60), (27, 50), (20, 54)]), JACKET, base=0.35)  # flight collar
    cv.part(mask_ell(14, 58, 3, 3), FANG, base=0.3); cv.px([(14, 57), (13, 58), (15, 58)], C('c9a04a'))      # Black Fang patch
    face(cv, f, SKIN_T, 'w')
    hair = mask_poly([(20, 26), (20, 18), (24, 13), (32, 11), (40, 12), (44, 17), (44, 26), (42, 20), (37, 17), (28, 18), (23, 21)])
    cv.part(hair, HAIR_GRDK, base=0.1)
    cv.px([(21, 23), (21, 24), (43, 23), (43, 24), (22, 19)], HAIR_GREY[2])                                  # grey temples
    std_features(cv, f, SKIN_T, HAIR_GRDK[1], C('5a7a50'))
    rng = np.random.default_rng(3)                                                                           # stubble
    for _ in range(26):
        x, y = int(rng.integers(24, 41)), int(rng.integers(35, 43))
        if cv.fig[y, x] and abs(x - 32) + (43 - y) > 2 and not (29 <= x <= 35 and 36 <= y <= 39): cv.px([(x, y)], SKIN_T[1])
    cv.px([(38, 31), (39, 32), (40, 33)], SKIN_T[1])                                                         # cheek scar
    cv.px([(25, 25), (39, 25)], SKIN_T[1])                                                                   # worry lines
    cv.outline(OUT); return frame_border(cv.img, C('c9a04a'))

def lyra(f):
    cv = Canvas(); background(cv, C('2a6a7a'), C('020a0e'))
    body(cv, TAC, SKIN_P, collar=TAC)
    cv.px([(x, 52) for x in range(16, 22)] + [(x, 52) for x in range(42, 48)], C('6ad0e0'))                 # suit piping
    face(cv, f, SKIN_P, 'f')
    hair = mask_poly([(20, 30), (20, 18), (25, 12), (33, 10), (40, 12), (44, 18), (44, 30), (42, 24), (40, 19), (34, 17), (27, 17), (24, 20), (22, 25)])
    cv.part(hair, HAIR_PLAT, base=0.15)
    cv.px([(27, 16), (28, 15), (30, 15)], HAIR_PLAT[4])
    std_features(cv, f, SKIN_P, HAIR_PLAT[1], C('8ad8f0'), mouth_w=5, fem=True, lips=(C('8a3a3a'), C('c07a72')))
    cv.px([(25, 32), (39, 32)], SKIN_P[2])
    cv.outline(OUT); return frame_border(cv.img, C('6ad0e0'))

def talon(f):
    cv = Canvas(); background(cv, C('4a1c80'), C('06020e'))
    body(cv, HOOD, SKIN_P)
    cv.part(mask_poly([(14, 64), (17, 48), (24, 44), (27, 52), (37, 52), (40, 44), (47, 48), (50, 64)]), HOOD, base=0.25)  # hood folds
    face(cv, f, SKIN_P, 'n')
    hair = mask_poly([(21, 27), (20, 17), (23, 12), (27, 14), (29, 9), (33, 12), (37, 9), (40, 13), (44, 15), (44, 27), (42, 21), (39, 22), (37, 18), (34, 21), (30, 18), (27, 22), (24, 20)])
    cv.part(hair, HAIR_DK, base=0.15)
    std_features(cv, f, SKIN_P, HAIR_DK[1], C('6a5a8a'), mouth_w=5)
    cv.px([(24, 31), (25, 32), (39, 31), (38, 32)], SKIN_P[1])                                               # tired eyes
    glow = VIOLET[3] if f != 1 else VIOLET[4]                                                                # Solace echo at temple
    cv.px([(42, 22), (42, 23), (43, 24), (42, 25), (41, 26), (42, 27)], glow); cv.px([(43, 24)], VIOLET[4])
    cv.outline(OUT); return frame_border(cv.img, VIOLET[3])

def nico(f):
    cv = Canvas(); background(cv, C('6a0d16'), C('080204'))
    cv.part(mask_ell(32, 70, 25, 18), FANG, base=0.15)                                                       # thin shoulders
    cv.part(mask_rect(28, 38, 36, 52), SKIN_T, base=0.0, k=0.55)
    cv.part(mask_poly([(22, 52), (28, 48), (31, 60), (24, 62)]) | mask_poly([(42, 52), (36, 48), (33, 60), (40, 62)]), JACKET, base=0.25)  # vest
    face(cv, f, SKIN_T, 'n')
    hair = mask_poly([(28, 18), (29, 7), (32, 4), (35, 7), (36, 18), (34, 15), (30, 15)])                    # mohawk
    cv.part(hair, ramp('2a0a10', '5a1420', '9a2236', 'd04050'), base=0.2)
    cv.px([(x, y) for x in (22, 23, 41, 42) for y in (19, 21, 23)], HAIR_DK[2])                              # shaved sides
    std_features(cv, f, SKIN_T, HAIR_DK[1], C('6a4a2a'), mouth_w=6)
    if f == 0: cv.px([(36, 36)], SKIN_T[1])                                                                  # smirk
    cv.px([(44, 30), (44, 32)], C('e0b048'))                                                                 # earrings
    cv.outline(OUT); return frame_border(cv.img, C('c9a04a'))

def virell(f):
    cv = Canvas(); background(cv, C('3a4a6a'), C('04060c'))
    body(cv, COAT, SKIN_M, collar=COAT)
    cv.part(mask_poly([(28, 48), (32, 56), (36, 48), (34, 62), (30, 62)]), TAC, base=0.2)                    # dark top under coat
    cv.px([(44, 56), (44, 57), (44, 58), (45, 56)], C('3a6ad0'))                                             # pen
    face(cv, f, SKIN_M, 'f')
    hair = mask_poly([(21, 28), (20, 18), (25, 13), (33, 11), (40, 13), (44, 18), (43, 28), (41, 20), (33, 17), (24, 20)])
    hair |= mask_ell(32, 10, 5, 4)                                                                           # bun
    cv.part(hair, HAIR_GREY, base=0.15)
    std_features(cv, f, SKIN_M, HAIR_GREY[1], C('4a3020'), mouth_w=5, fem=True, lips=(C('5a2420'), C('9a5a48')))
    gl = C('d0d8e0')                                                                                         # glasses
    cv.px([(x, 26) for x in range(24, 31)] + [(x, 26) for x in range(34, 41)] + [(x, 31) for x in range(24, 31)] + [(x, 31) for x in range(34, 41)], gl)
    cv.px([(24, y) for y in range(27, 31)] + [(30, y) for y in range(27, 31)] + [(34, y) for y in range(27, 31)] + [(40, y) for y in range(27, 31)] + [(31, 27), (32, 27), (33, 27)], gl)
    cv.px([(26, 35), (38, 35), (25, 32), (39, 32)], SKIN_M[1])                                               # age lines
    cv.outline(OUT); return frame_border(cv.img, C('a8b4d0'))

def kora(f):
    """AI hologram: a translucent violet face built from light, with glitch rows."""
    cv = Canvas(); background(cv, C('4a1c80'), C('06020e'))
    m = mask_ell(32, 30, 12, 15) | mask_poly([(22, 30), (42, 30), (40, 38), (34, 45), (30, 45), (24, 38)])
    hair = mask_poly([(19, 44), (19, 20), (24, 12), (32, 10), (40, 12), (45, 20), (45, 44), (42, 30), (40, 22), (32, 18), (24, 22), (22, 30)])
    shoulders = mask_ell(32, 70, 24, 16)
    cv.part(shoulders, VIOLET, base=-0.1, k=0.6, dither=1.0)
    cv.part(hair, ramp('12062a', '2a0e4a', '4a1c80', '6a34b0'), base=0.05, k=0.8, dither=1.0)
    for k_, x in enumerate((20, 44)): cv.px([(x, y) for y in range(22, 44, 2)], C('8ad8ff'))
    cv.part(m, VIOLET, base=0.35, k=0.75, dither=0.6)
    img = cv.img.astype(int); bgc = np.array(background_copy(C('4a1c80'), C('06020e')))
    mm = cv.fig; img[mm] = (img[mm] * 0.75 + bgc[mm] * 0.25).astype(int)                                    # translucent
    cv.img = img.astype(np.uint8)
    cv.img[::3][cv.fig[::3]] = np.clip(cv.img[::3][cv.fig[::3]].astype(int) + 30, 0, 255)                  # scan rows
    eye_c = (VIOLET[4], C('ffffff'))
    eyes(cv, f, 27, 37, 29, None, None, VIOLET[1], VIOLET[3], glow=eye_c)
    mouth(cv, f, 32, 38, 5, VIOLET[0], VIOLET[3], VIOLET[4])
    if f in (2, 3):                                                                                          # glitch slice while talking
        y = 22 if f == 2 else 34; cv.img[y:y + 2, 18:46] = np.roll(cv.img[y:y + 2, 18:46], 3 if f == 2 else -3, axis=1)
    cv.outline(VIOLET[0]); return frame_border(cv.img, VIOLET[3])

def solace(f):
    """Solace: a black hexagonal mask, no face, one cold eye-band that pulses when it speaks."""
    cv = Canvas(); background(cv, C('18202c'), C('000000'))
    hexm = mask_poly([(32, 6), (50, 16), (50, 40), (32, 52), (14, 40), (14, 16)])
    cv.part(hexm, STEEL, base=0.05, k=0.9)
    for r, lvl in ((16, 2), (10, 3)):
        cv.px([(32 + int(r * np.cos(a)), 29 + int(r * np.sin(a))) for a in np.linspace(0, 2 * np.pi, 48)], STEEL[lvl])
    cv.part(mask_poly([(32, 52), (14, 40), (6, 64), (58, 64), (50, 40)]), STEEL, base=0.0, k=0.6)          # mantle
    band = {0: 2, 1: 0, 2: 3, 3: 4}[f]
    w = {0: 0, 1: 0, 2: 1, 3: 2}[f]
    cv.px([(x, y) for x in range(20, 45) for y in range(27 - w, 30 + w)], CYAN[band])
    cv.px([(x, 28) for x in range(26, 39)], CYAN[min(4, band + 1)])
    for x, y in ((32, 12), (32, 46), (21, 20), (43, 20), (21, 38), (43, 38)): cv.px([(x, y)], CYAN[3])     # node lights
    cv.outline(OUT); return frame_border(cv.img, CYAN[4])

def background_copy(t, d):
    c = Canvas(); background(c, t, d); return c.img



# ================================================================== backdrops (320 x 180)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
BW, BH = 320, 180
BYB = np.tile(BAYER, (BH // 4 + 1, BW // 4))[:BH, :BW]
BYY, BXX = np.mgrid[0:BH, 0:BW].astype(float)

def qz(a, m, v, rp, dither=0.6):
    idx = np.clip(np.floor(v * len(rp) + BYB * dither), 0, len(rp) - 1).astype(int)
    a[m] = np.array(rp)[idx][m]

def stars(a, n, seed, box=None):
    rnd = np.random.default_rng(seed)
    x0, y0, x1, y1 = box or (0, 0, BW, BH)
    for _ in range(n):
        x, y = int(rnd.integers(x0, x1)), int(rnd.integers(y0, y1))
        f = rnd.choice([0.4, 0.6, 1.0])
        a[y, x] = (np.array([220, 225, 240]) * f).astype(np.uint8)

def sphere_lit(cx, cy, r):
    dx, dy = (BXX + .5 - cx) / r, (BYY + .5 - cy) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.5, 0.62]); L /= np.linalg.norm(L)
    return m, np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1), dx, dy, z

OCEAN = ramp('081430', '10285a', '1e4a8c', '3a74b8', '6aa4dc')
LAND = ramp('2a3a1c', '4a6230', '7a8a48', 'a8a870')
SPACE = ramp('02030a', '060a1a', '0c1430', '16224a')

def earthish(a, cx, cy, r, seed, atmo=True):
    m, lit, dx, dy, z = sphere_lit(cx, cy, r)
    n = R.fbm(BW, BH, seed, 22, 4)
    k = 1.6 if r > 100 else 1.0
    u = np.clip((dx * 40 * k / np.maximum(z, 0.35) + 160).astype(int) % BW, 0, BW - 1); v = np.clip((dy * 40 * k / np.maximum(z, 0.35) + 90).astype(int) % BH, 0, BH - 1)
    land = n[v, u] > 0.55
    qz(a, m & ~land, lit, OCEAN); qz(a, m & land, lit, LAND)
    cl = R.fbm(BW, BH, seed + 3, 7, 3)[v, u] > 0.62
    a[m & cl & (lit > 0.2)] = (225, 232, 245)
    a[m & (lit < 0.1 + BYB * 0.06)] = (3, 5, 14)
    if atmo:
        d = np.hypot(BXX + .5 - cx, BYY + .5 - cy) - r
        ring = (d > 0) & (d < 3.5) & (lit.max() > 0)
        glow = (d >= 0) & (d < 3.5 + BYB * 2)
        a[glow & ~m] = (np.array([90, 170, 255]) * 0.8).astype(np.uint8)
        a[ring & ~m & (BXX < cx + r * 0.3)] = (150, 210, 255)

def bg_bridge():
    a = np.zeros((BH, BW, 3), np.uint8)
    qz(a, np.ones((BH, BW), bool), 0.25 + 0.35 * (1 - BYY / BH), ramp('060a18', '0c1428', '142040', '1e2c54'))
    # viewscreen
    vx0, vy0, vx1, vy1 = 64, 14, 256, 108
    vs = (BXX >= vx0) & (BXX < vx1) & (BYY >= vy0) & (BYY < vy1)
    a[vs] = SPACE[0]
    sub = np.zeros_like(a); stars(sub, 160, 7, (vx0, vy0, vx1, vy1)); a[vs & (sub.sum(-1) > 0)] = sub[vs & (sub.sum(-1) > 0)]
    neb = R.fbm(BW, BH, 9, 40, 4)
    nm = vs & (neb > 0.55)
    qz(a, nm, (neb - 0.55) * 2.5, ramp('0c0a24', '1c1440', '2c1c5a'))
    e = np.zeros_like(a); earthish(e, 214, 92, 46, 21)
    em = vs & (e.sum(-1) > 0); a[em] = e[em]
    for (x0, y0, x1, y1) in ((vx0 - 3, vy0 - 3, vx1 + 3, vy0), (vx0 - 3, vy1, vx1 + 3, vy1 + 3), (vx0 - 3, vy0, vx0, vy1), (vx1, vy0, vx1 + 3, vy1)):
        a[y0:y1, x0:x1] = GOLD[1]
    a[vy0 - 3, vx0 - 3:vx1 + 3] = GOLD[3]; a[vy0 - 3:vy1 + 3, vx0 - 3] = GOLD[2]
    # pillars with light strips
    for px0 in (8, 286):
        pm = (BXX >= px0) & (BXX < px0 + 26) & (BYY < 140)
        qz(a, pm, 0.3 + 0.5 * (1 - (BXX - px0) / 26), NAVY)
        for y in range(20, 130, 8):
            a[y:y + 2, px0 + 8:px0 + 18] = (90, 170, 255) if (y // 8) % 3 else (255, 200, 90)
    # console arc and floor
    floor = BYY > 128 + 10 * np.cos((BXX - 160) / 160 * 1.4)
    qz(a, floor, 0.2 + 0.3 * (BYY - 128) / 52, ramp('04060e', '0a1022', '121c38'))
    desk = (BYY > 112 + 14 * ((BXX - 160) / 160) ** 2) & (BYY < 128 + 14 * ((BXX - 160) / 160) ** 2)
    qz(a, desk, 0.6 - 0.4 * (BYY - 112) / 20, NAVY)
    rnd = np.random.default_rng(5)
    for _ in range(70):
        x = int(rnd.integers(20, 300)); y = int(116 + 14 * ((x - 160) / 160) ** 2 + rnd.integers(0, 8))
        a[y, x] = [(255, 200, 90), (90, 200, 255), (255, 90, 80), (120, 255, 140)][int(rnd.integers(0, 4))]
    # captain's chair silhouette
    ch = ((BXX - 160) ** 2 / 15 ** 2 + (BYY - 152) ** 2 / 20 ** 2 <= 1) | ((np.abs(BXX - 160) < 22) & (BYY > 158) & (BYY < 168))
    qz(a, ch, 0.15 + 0.25 * (1 - (BXX - 145) / 40), ramp('04060c', '0e1428', '1c2848'))
    a[150, 140:181] = GOLD[1]
    return Image.fromarray(a)

def bg_orbit():
    a = np.zeros((BH, BW, 3), np.uint8)
    qz(a, np.ones((BH, BW), bool), 0.15 + 0.2 * BYY / BH, SPACE)
    stars(a, 260, 3)
    earthish(a, 190, 470, 340, 31)
    # sun glare top left
    d = np.hypot(BXX - 18, BYY - 12)
    gl = d < 30 + BYB * 6
    add = (70 * (1 - d / 36))[..., None] * np.array([1.0, 0.95, 0.8])
    a[gl] = np.clip(a[gl].astype(float) + add[gl], 0, 255).astype(np.uint8)
    a[(d < 4)] = (255, 250, 220)
    # Olympus Station silhouette
    sm = ((BXX - 80) ** 2 + (BYY - 60) ** 2 <= 14 ** 2) & ((BXX - 80) ** 2 + (BYY - 60) ** 2 >= 10 ** 2)
    sm |= (np.abs(BXX - 80) < 1.5) & (np.abs(BYY - 60) < 16) | (np.abs(BYY - 60) < 1.5) & (np.abs(BXX - 80) < 16)
    sm |= (BXX - 80) ** 2 + (BYY - 60) ** 2 <= 4 ** 2
    qz(a, sm, 0.3 + 0.5 * (1 - (BXX - 66) / 30), ramp('1c2030', '3a4258', '6a7490', 'a8b0c8'))
    for (x, y) in ((80, 46), (94, 60), (80, 74), (66, 60)): a[y, x] = (255, 80, 60)
    return Image.fromarray(a)

def bg_mining():
    """Kessler Deep: a Lumen mining rock in Saturn's rings, lights failing."""
    a = np.zeros((BH, BW, 3), np.uint8)
    qz(a, np.ones((BH, BW), bool), 0.12 + 0.12 * BXX / BW, SPACE)
    stars(a, 220, 17)
    # Saturn with rings
    cx, cy, r = 236, 52, 40
    ring = lambda k: ((BXX - cx) / (r * k)) ** 2 + ((BYY - cy) / (r * k * 0.28)) ** 2
    back = (ring(2.1) <= 1) & (ring(1.45) >= 1) & (BYY < cy)
    qz(a, back, 0.35 + 0.3 * np.cos((np.sqrt(ring(1)) * 9)), ramp('3a3020', '6a5838', '9a8458', 'c8b080'))
    m, lit, dx, dy, z = sphere_lit(cx, cy, r)
    bands = 0.5 + 0.5 * np.sin(dy * 9 + R.fbm(BW, BH, 5, 18, 3) * 3)
    qz(a, m, lit * (0.75 + 0.25 * bands), ramp('2a2014', '5a4428', '8e7040', 'c0a060', 'e8d098'))
    a[m & (lit < 0.08 + BYB * 0.05)] = (6, 5, 10)
    front = (ring(2.1) <= 1) & (ring(1.45) >= 1) & (BYY >= cy)
    qz(a, front, 0.4 + 0.3 * np.cos((np.sqrt(ring(1)) * 9)), ramp('4a3e28', '7a6844', 'aa9466', 'd8c090'))
    # the rock
    n = R.fbm(BW, BH, 77, 16, 4)
    rock = ((BXX - 110) / 130) ** 2 + ((BYY - 205) / 110) ** 2 + (n - 0.5) * 0.5 <= 1
    rl = np.clip(0.55 - (BYY - 110) / 160 - (BXX - 110) / 400 + (n - 0.5) * 0.6, 0, 1)
    qz(a, rock, rl, ramp('0e0a0c', '221a1c', '3a2e2c', '5a4a42', '7e6a5c'), 0.9)
    # station modules on the rock
    for (x0, y0, w, h) in ((70, 108, 46, 14), (120, 98, 22, 24), (146, 112, 40, 10), (40, 122, 26, 10)):
        mm = (BXX >= x0) & (BXX < x0 + w) & (BYY >= y0) & (BYY < y0 + h)
        qz(a, mm, 0.75 - (BYY - y0) / (h * 1.6), ramp('1c2028', '3a4250', '646e80', '9aa4b8'))
        a[y0 + h // 2, x0 + 2:x0 + w - 2:4] = (40, 40, 50)
    a[96:99, 130:132] = (200, 210, 230); a[86:98, 131] = (120, 130, 150)          # mast
    for (x, y) in ((131, 85), (72, 107), (184, 111), (42, 121)):
        g = np.hypot(BXX - x, BYY - y) < 7 + BYB * 3
        a[g] = np.clip(a[g].astype(int) + np.array([70, 6, 6]), 0, 255).astype(np.uint8); a[y, x] = (255, 70, 60)
    # Lumen crystal clusters
    rnd = np.random.default_rng(12)
    for _ in range(26):
        x = int(rnd.integers(8, 230)); y = int(rnd.integers(126, 178))
        if not rock[min(BH - 1, y), x]: continue
        h = int(rnd.integers(4, 12)); lean = rnd.uniform(-0.5, 0.5)
        g = np.hypot(BXX - x, BYY - y + h / 2) < h * 1.3 + BYB * 2
        a[g & rock] = np.clip(a[g & rock].astype(int) + np.array([26, 6, 44]), 0, 255).astype(np.uint8)
        for k in range(h):
            w = max(0, int((h - k) / 3.5)); xx = int(round(x + lean * k)); yy = y - k
            a[yy, max(0, xx - w):xx + w + 1] = VIOLET[min(4, 1 + k * 4 // h)]
            a[yy, max(0, xx - w)] = VIOLET[1]
    return Image.fromarray(a)


# ------------------------------------------------------------------ chapter 2 additions (v0.13)
SKIN_BLUE = ramp('0e1a3a', '1e3470', '3456a8', '5a80d0', '8cb0ee')      # Cyrene: pale-blue alien skin
HAIR_PURP = ramp('1e0830', '42125e', '6e2496', 'a040c8', 'd080f0')
SNN_JKT = ramp('2a0c1a', '581838', '8a2a58', 'c04a80', 'ec80a8')
SKIN_DK = ramp('1c100a', '3a2214', '5a3620', '7a4c2e', '9a663e')      # deep brown
ROBE = ramp('d0d4dc', 'e4e8ee', 'f2f4f8', 'ffffff')

def cyrene(f):
    """Cyrene Joo Joo Jamoon, SNN reporter: blue skin, purple hair, a little alien (fin-tipped ears, cheek dots)."""
    cv = Canvas(); background(cv, C('8a2a6a'), C('0a020a'))
    body(cv, SNN_JKT, SKIN_BLUE)
    cv.part(mask_poly([(18, 50), (27, 45), (32, 55), (37, 45), (46, 50), (43, 55), (37, 51), (32, 60), (27, 51), (21, 55)]), SNN_JKT, base=0.35)   # lapels
    cv.px([(x, 58) for x in range(44, 51)] + [(x, 59) for x in range(44, 51)], C('ffcc66'))                    # SNN badge
    cv.px([(45, 58), (47, 58), (49, 58)], C('1a0a14'))
    cv.part(mask_ell(16, 57, 2, 2), STEEL, base=0.5); cv.px([(16, 54), (16, 55)], STEEL[3])                   # lapel mic
    # long purple hair behind the head
    back = mask_poly([(19, 26), (17, 40), (16, 50), (21, 52), (23, 40), (41, 40), (43, 52), (48, 50), (47, 40), (45, 26)])
    cv.part(back, HAIR_PURP, base=0.05, k=0.7)
    face(cv, f, SKIN_BLUE, 'f', ears=False)
    for ex, s in ((20.5, -1), (43.5, 1)):                                                                       # fin-tipped ears
        cv.part(mask_poly([(ex, 25), (ex + 4 * s, 20), (ex + 2 * s, 30), (ex, 32)]), SKIN_BLUE, base=0.1, k=0.8)
    hair = mask_poly([(20, 26), (20, 17), (25, 11), (33, 9), (41, 11), (45, 17), (45, 28), (41, 19), (35, 16), (30, 19), (24, 18), (22, 22)])
    cv.part(hair, HAIR_PURP, base=0.15)
    cv.px([(27, 14), (29, 13), (31, 12), (36, 12)], HAIR_PURP[4])
    std_features(cv, f, SKIN_BLUE, HAIR_PURP[1], C('ffcc66'), mouth_w=5, fem=True, lips=(C('3a0a3a'), C('a04a9a')))
    cv.px([(24, 32), (25, 33), (40, 32), (39, 33)], C('d8f0ff'))                                               # cheek dots
    cv.px([(32, 20), (32, 21)], C('ffcc66'))                                                                   # brow jewel
    cv.outline(OUT); return frame_border(cv.img, C('ffcc66'))

def osei(f):
    """Ambassador Osei: UESC diplomat, white robe with a blue and gold sash, close-cropped grey hair."""
    cv = Canvas(); background(cv, C('2a4a9a'), C('040814'))
    body(cv, ROBE, SKIN_DK, base=0.25)
    cv.part(mask_poly([(14, 64), (40, 44), (46, 47), (22, 64)]), NAVY, base=0.3)                              # sash
    for i in range(0, 20, 2): cv.px([(18 + i, 62 - round(i * 0.85))], GOLD[2])
    cv.part(mask_ell(20, 56, 3, 3), GOLD, base=0.3); cv.px([(20, 56)], C('9db6ff'))                           # Solar Council pin
    face(cv, f, SKIN_DK, 'f')
    hair = mask_poly([(21, 25), (21, 18), (25, 13), (32, 11), (39, 13), (43, 18), (43, 25), (40, 19), (32, 17), (24, 19)])
    cv.part(hair, HAIR_GREY, base=0.2)
    rng = np.random.default_rng(9)
    for _ in range(14):
        x, y = int(rng.integers(22, 43)), int(rng.integers(13, 20))
        if cv.fig[y, x]: cv.px([(x, y)], HAIR_GREY[0])
    std_features(cv, f, SKIN_DK, HAIR_GREY[2], C('4a3020'), mouth_w=5, fem=True, lips=(C('2a0e0a'), C('7a4a3a')))
    cv.px([(26, 34), (38, 34)], SKIN_DK[1])                                                                    # smile lines
    for x, y in ((21, 31), (43, 31)): cv.px([(x, y)], GOLD[3])                                                # earrings
    cv.outline(OUT); return frame_border(cv.img, GOLD[2])


KH_GOLD = ramp('3a2408', '6a4410', 'a87a20', 'e0b048', 'ffe08a')
KH_RED = ramp('1a0606', '3a0c0c', '6a1818', '9a2a24', 'c84a3a')
ROBE_B = ramp('3a342c', '6e6656', 'a49a84', 'd0c8b0', 'eee8d4')

def vessa(f):
    """Arkh Vessa, Korrath's first officer: lean Kharr, swept-back horns, red and gold armour, a braid of bone beads."""
    cv = Canvas(); background(cv, C('8a3a18'), C('0c0402'))
    cv.part(mask_ell(32, 72, 30, 21), KH_RED, base=0.12)
    cv.part(mask_poly([(18, 52), (32, 58), (46, 52), (44, 58), (32, 63), (20, 58)]), KH_GOLD, base=0.2)   # gorget
    cv.part(mask_rect(27, 40, 37, 52), KH_SKIN, base=0.0, k=0.7)
    lh = mask_poly([(23, 18), (16, 14), (8, 12), (2, 14), (9, 9), (18, 9), (25, 13)])
    rh = mask_poly([(41, 18), (48, 14), (56, 12), (62, 14), (55, 9), (46, 9), (39, 13)])
    cv.part(lh | rh, BONE, base=0.15)
    head = mask_ell(32, 27, 11, 13)
    jaw = mask_poly([(22, 27), (42, 27), (41, 36), (36, 42), (28, 42), (23, 36)])
    cv.part(head | jaw, KH_SKIN, light=dome_light(head | jaw), base=0.15)
    cv.part(mask_poly([(22, 24), (31, 22), (33, 22), (42, 24), (41, 26), (33, 24), (31, 24), (23, 26)]), KH_SKIN, base=0.3, k=0.8)
    braid = mask_poly([(41, 30), (45, 28), (47, 44), (44, 46)])
    cv.part(braid, KH_SKIN, base=0.0, k=0.6)
    cv.px([(45, 33), (46, 37), (46, 41)], BONE[3])
    for (x, y) in [(27, 17), (37, 17), (25, 34), (39, 34)]: cv.px([(x, y)], KH_SKIN[1])
    eyes(cv, f, 27, 37, 28, None, None, KH_SKIN[0], KH_SKIN[0], glow=(C('ffb040'), C('fff0c0')))
    cv.px([(31, 32), (33, 32)], KH_SKIN[1])
    mouth(cv, f, 32, 37, 7, C('100806'), KH_SKIN[2], C('e8dcc0'))
    cv.px([(28, 39), (36, 39)] if f < 3 else [(28, 40), (36, 40)], BONE[3])
    cv.outline(OUT); return frame_border(cv.img, KH_GOLD[3])

def keeper(f):
    """The Eldest Keeper: very old Kharr, bone-white hood, long curled horns, eyes gone violet from a life beside the Heart."""
    cv = Canvas(); background(cv, C('4a2a6a'), C('06040a'))
    cv.part(mask_ell(32, 70, 32, 22), ROBE_B, base=0.05)
    hood = mask_poly([(14, 64), (15, 30), (20, 14), (32, 8), (44, 14), (49, 30), (50, 64)])
    cv.part(hood, ROBE_B, base=0.0, k=0.8)
    lh = mask_poly([(20, 16), (12, 12), (6, 18), (8, 26), (12, 22), (10, 18), (14, 16), (20, 20)])
    rh = mask_poly([(44, 16), (52, 12), (58, 18), (56, 26), (52, 22), (54, 18), (50, 16), (44, 20)])
    cv.part(lh | rh, BONE, base=0.05, k=0.8)
    inner = mask_ell(32, 30, 11, 14)
    cv.flat(inner, C('140c10'))
    head = mask_ell(32, 29, 9.5, 11)
    jaw = mask_poly([(23, 29), (41, 29), (40, 37), (35, 43), (29, 43), (24, 37)])
    cv.part(head | jaw, ramp('2a2420', '4a4036', '6e6250', '948670', 'b8aa90'), light=dome_light(head | jaw), base=0.1)
    for y in (24, 34, 38): cv.px([(x, y) for x in range(26, 39, 3)], C('3a3028'))                          # deep lines
    eyes(cv, f, 28, 36, 29, None, None, C('2a2420'), C('d8d0c0'), glow=(VIOLET[3], VIOLET[4]))
    mouth(cv, f, 32, 38, 6, C('100806'), C('6e6250'), C('c8c0a8'))
    for i in range(5): cv.px([(32, 46 + i * 3)], VIOLET[3 if i % 2 else 4])                                  # Lumen beads
    cv.outline(OUT); return frame_border(cv.img, VIOLET[3])

def cantor(f):
    """The Cantor: Solancy voice. A deep hood, and where the face should be, a cracked shard of cyan Lumen that sings."""
    cv = Canvas(); background(cv, C('0a3a44'), C('000406'))
    cv.part(mask_ell(32, 70, 31, 21), HOOD, base=0.05)
    hood = mask_poly([(13, 64), (14, 30), (20, 12), (32, 6), (44, 12), (50, 30), (51, 64)])
    cv.part(hood, HOOD, base=0.0, k=0.9)
    cv.flat(mask_ell(32, 31, 11, 15), C('020406'))
    lvl = {0: 2, 1: 1, 2: 3, 3: 4}[f]
    shard = mask_poly([(32, 18), (38, 26), (36, 40), (32, 46), (28, 40), (26, 26)])
    cv.part(shard, CYAN, base=0.1 + lvl * 0.12, k=0.7)
    cv.px([(31, 24), (32, 28), (33, 31), (32, 35), (31, 39)], CYAN[4] if f >= 2 else CYAN[2])               # the crack
    for x, y in ((24, 52), (40, 52), (32, 58)): cv.px([(x, y)], CYAN[3])
    cv.outline(OUT); return frame_border(cv.img, CYAN[3])

# ------------------------------------------------------------------ v0.18 Fleet Academy
CADET = ramp('10182a', '1e2c48', '304468', '4a6088', '6a80a6')      # cadet blues: lighter than the fleet navy, no gold

def cadet(f):
    """Cadet Ash Calder at the Fleet Academy: the same face, younger and shorter-haired, a plain cadet collar."""
    cv = Canvas(); background(cv, C('2a5a7a'), C('040a10'))
    cv.part(mask_ell(32, 68, 31, 19), CADET)
    cv.part(mask_rect(27, 38, 37, 50), SKIN_L, base=0.0, k=0.55)
    cv.part(mask_poly([(22, 52), (32, 60), (42, 52), (42, 49), (32, 56), (22, 49)]), CADET, base=0.3)
    for x in range(22, 43):                                                   # silver cadet piping
        y = 49 + round((10 - abs(x - 32)) * 0.7); cv.px([(x, y)], C('b8c4d4') if x < 32 else C('8894a8'))
    cv.px([(16, 58), (18, 58), (17, 59)], C('b8c4d4'))                       # one silver cadet bar
    head = mask_ell(32, 27, 11.5, 13.5)
    jaw = mask_poly([(22, 27), (42, 27), (41, 34), (36, 40), (33, 42), (31, 42), (28, 40), (23, 34)])
    cv.part(mask_ell(20.5, 29, 2.2, 3.2), SKIN_L, base=0.0, k=0.8)
    cv.part(mask_ell(43.5, 29, 2.2, 3.2), SKIN_L, base=-0.05, k=0.6)
    cv.part(head | jaw, SKIN_L, light=dome_light(head | jaw), base=0.18, k=0.85)
    hair = mask_poly([(20, 24), (21, 17), (25, 13), (32, 11), (39, 12), (43, 16), (44, 24), (41, 19), (35, 17), (28, 18), (23, 19)])
    cv.part(hair, HAIR_BR, base=0.1)
    cv.px([(27, 16), (29, 15), (31, 14)], HAIR_BR[3])
    eyes(cv, f, 27, 37, 28, C('e8e8f0'), C('3a6aa8'), SKIN_L[0], HAIR_BR[1])
    cv.px([(32, 30), (32, 31), (33, 32), (31, 33), (32, 33)], SKIN_L[1])
    mouth(cv, f, 32, 37, 6, C('6a2a22'), SKIN_L[2], C('e8e0dc'))
    cv.outline(OUT)
    return frame_border(cv.img, C('b8c4d4'))

TRAIN = ramp('1a1e26', '2c323e', '444c5c', '626c80', '8490a6')     # Academy training kit: charcoal athletic jacket
CAPB = ramp('0c1430', '18244e', '26387a', '3a52a0')                  # navy Academy cap

def okafor(f):
    """Chief Instructor Maren Okafor (AP-7): a flight instructor in training kit. Navy Academy cap with a gold badge,
    charcoal zip jacket with an orange stripe, a whistle on a lanyard. No dress uniform."""
    cv = Canvas(); background(cv, C('2a4a9a'), C('040814'))
    body(cv, TRAIN, SKIN_DK, collar=TRAIN)
    for x in range(1, 63):                                                    # orange shoulder stripe
        y = 54 + round(((x - 32) / 31) ** 2 * 10)
        if abs(x - 32) > 11: cv.px([(x, y), (x, y + 1)], C('e8823a'))
    cv.px([(32, y) for y in range(56, 64)], TRAIN[0])                        # zip
    cv.px([(32, y) for y in range(57, 64, 2)], TRAIN[4])
    for k in range(8): cv.px([(27 - k // 2, 47 + k), (37 + k // 2, 47 + k)], C('e8823a'))   # lanyard
    cv.px([(22, 55), (23, 55), (22, 56), (23, 56), (24, 56)], C('c8ccd6'))   # whistle
    face(cv, f, SKIN_DK, 'f')
    cv.part(mask_rect(21, 21, 23, 29) | mask_rect(41, 21, 43, 29), HAIR_DK, base=0.2)   # short hair under the cap
    crown = mask_ell(32, 20, 11.8, 10.5) & (YY < 22)
    cv.part(crown, CAPB, base=0.25)
    for x in range(26, 39, 4): cv.px([(x, y) for y in range(11, 21) if crown[y, x]], CAPB[0])   # panel seams
    cv.px([(32, 9)], CAPB[3])                                                 # button
    brim = mask_poly([(20, 21), (44, 21), (44, 23), (40, 26), (32, 28), (24, 26), (20, 23)])
    cv.part(brim, CAPB, base=0.45, k=0.5)
    cv.px([(x, 27 if abs(x - 32) < 5 else 26) for x in range(25, 40)], CAPB[0])   # shadow under the peak
    cv.px([(31, 14), (32, 13), (33, 14), (31, 16), (32, 16), (33, 16), (32, 15)], GOLD[3])   # gold Academy badge
    cv.px([(30, 15), (34, 15)], GOLD[2])
    std_features(cv, f, SKIN_DK, HAIR_DK[1], C('3a2418'), mouth_w=5, fem=True, lips=(C('2a0e0a'), C('7a4a3a')))
    cv.outline(OUT); return frame_border(cv.img, C('e8823a'))

def reyes(f):
    """Cadet Tamsin Reyes: Calder's wingmate and rival at the Academy. Dark curls tied back, a grin."""
    cv = Canvas(); background(cv, C('2a5a7a'), C('040a10'))
    body(cv, CADET, SKIN_M, collar=CADET)
    cv.px([(46, 58), (48, 58), (47, 59)], C('b8c4d4'))
    back = mask_poly([(42, 18), (47, 22), (49, 30), (46, 34), (44, 28)])     # tied-back curls
    cv.part(back, HAIR_DK, base=0.1)
    face(cv, f, SKIN_M, 'f')
    hair = mask_poly([(20, 26), (20, 17), (24, 12), (31, 9), (39, 11), (44, 17), (44, 24), (40, 18), (33, 16), (26, 18), (22, 22)])
    cv.part(hair, HAIR_DK, base=0.2)
    cv.px([(24, 14), (27, 12), (30, 11), (35, 11)], HAIR_DK[3])
    std_features(cv, f, SKIN_M, HAIR_DK[1], C('4a3020'), mouth_w=6, fem=True, lips=(C('3a1410'), C('9a5a48')))
    cv.px([(26, 34), (38, 34)], SKIN_M[1])
    cv.outline(OUT); return frame_border(cv.img, C('b8c4d4'))

# ------------------------------------------------------------------ v0.23 Chapter 4: Mars Free States
# Rhea Vantor is Ochrai (native Martian: red scales, bone crest, amber slit eyes); Castellan is a Mars-born human (red eyes).
OCH = ramp('3a0e0a', '6a1c14', '9a2e1e', 'c4482c', 'e2704a', 'f49a6c')   # Ochrai red skin
OCH_BONE = ramp('2a0a08', '4e1810', '7a2a1a', 'a4442a', 'c8684a')
MARS_UNI = ramp('1a0c08', '3a1a10', '5e2c18', '8a4422', 'b0602e')         # rust uniform
OCHRE = ramp('5a3a10', '9a6a1e', 'd09a34', 'f0c868')
DUST = ramp('3a342e', '6a6056', '9a8e80', 'c8bcac', 'ece2d4')
SKIN_MB = ramp('3a2218', '64402e', '92644a', 'b98a6a', 'dcae8c')        # Mars-born human
HAIR_SALT = ramp('1e1a1a', '3e3838', '6a6262', '9a9292', 'c8c2c2')
JACK = ramp('140e0a', '2a1e16', '463224', '664a34', '8a6648')
STUB = ramp('2a1a12', '3e2a1e')

def mars_body(cv, rp, neck):
    cv.part(mask_ell(32, 68, 31, 19), rp)
    cv.part(mask_rect(27, 38, 37, 50), neck, base=0.0, k=0.55)

def scales(cv, m, col, step=3, seed=1):
    ys, xs = np.nonzero(m)
    for x, y in zip(xs, ys):
        if (x + 2 * y) % step == 0 and (x * 7 + y * 3) % 5 < 2: cv.img[y, x] = col

def rhea(f):
    cv = Canvas(); background(cv, C('b0401e'), C('100404'))
    mars_body(cv, MARS_UNI, OCH)
    cv.part(mask_poly([(19, 50), (27, 45), (32, 55), (37, 45), (45, 50), (41, 58), (32, 61), (23, 58)]), MARS_UNI, base=0.35)
    for x in range(20, 45):
        y = 50 + round((12 - abs(x - 32)) * 0.6); cv.px([(x, y)], OCHRE[2 if x < 32 else 1])
    cv.px([(46, 57), (47, 56), (48, 57), (47, 58)], OCHRE[3])                       # commodore pip
    cv.px([(15, 57), (16, 57), (17, 57), (16, 56), (16, 58)], OCHRE[3])
    head = mask_ell(32, 27, 11, 13.5)
    jaw = mask_poly([(21, 27), (43, 27), (42, 36), (37, 42), (33, 44), (31, 44), (27, 42), (22, 36)])
    face_m = head | jaw
    cv.part(face_m, OCH, light=dome_light(face_m), base=0.18, k=0.85)
    neck = mask_rect(27, 38, 37, 50)
    scales(cv, (face_m & (YY < 25)) | (neck & (YY > 42)) | (face_m & (XX < 25)) | (face_m & (XX > 39)), OCH[1])
    crest = mask_poly([(27, 17), (29, 8), (32, 4), (35, 8), (37, 17), (34, 14), (32, 12), (30, 14)])
    cv.part(crest, OCH_BONE, base=0.15)
    ridge = mask_poly([(21, 24), (25, 21), (30, 22), (30, 24), (25, 24), (22, 26)]) | mask_poly([(43, 24), (39, 21), (34, 22), (34, 24), (39, 24), (42, 26)])
    cv.part(ridge, OCH_BONE, base=0.35)
    for ex in (27, 37):                                                               # amber slit eyes
        if f == 1:
            cv.px([(ex - 2, 28), (ex - 1, 29), (ex, 29), (ex + 1, 29), (ex + 2, 28)], OCH[0])
        else:
            cv.px([(ex - 2, 28), (ex - 1, 27), (ex, 27), (ex + 1, 27), (ex + 2, 28), (ex - 1, 29), (ex + 1, 29)], C('e8a020'))
            cv.px([(ex - 1, 28), (ex + 1, 28)], C('ffd060')); cv.px([(ex, 27), (ex, 28), (ex, 29)], C('140806'))
            cv.px([(ex - 3, 28), (ex + 3, 28)], OCH[0])
    cv.px([(31, 32), (33, 32)], OCH[0])                                               # nostril slits
    mouth(cv, f, 32, 37, 7, C('3a0a08'), OCH[2], C('f0e0c8'))
    cv.px([(25, 34), (26, 35), (39, 34), (38, 35)], OCH[1])                           # cheek ridges
    cv.outline(OUT); return frame_border(cv.img, OCHRE[2])

def castellan(f):
    cv = Canvas(); background(cv, C('8a3a1e'), C('0c0606'))
    mars_body(cv, DUST, SKIN_MB)
    cv.part(mask_poly([(18, 52), (26, 45), (32, 58), (38, 45), (46, 52), (40, 62), (24, 62)]), MARS_UNI, base=0.3)   # sash/lapels
    cv.part(mask_poly([(29, 47), (32, 58), (35, 47)]), DUST, base=0.5)
    cv.px([(32, 51), (31, 52), (33, 52), (32, 53)], OCHRE[3])                         # MFS seal
    face(cv, f, SKIN_MB, 'w')
    hair = mask_poly([(20, 27), (20, 19), (24, 13), (32, 11), (40, 13), (44, 19), (44, 27), (42, 21), (36, 18), (28, 18), (22, 21)])
    cv.part(hair, HAIR_SALT, base=0.25)
    cv.px([(21, 24), (21, 25), (43, 24), (43, 25)], HAIR_SALT[4])
    eyes(cv, f, 27, 37, 28, C('f0d8d0'), C('d02a1c'), SKIN_MB[0], HAIR_SALT[1])      # red irises
    if f != 1: cv.px([(28, 29), (38, 29)], C('ff6a4a'))
    cv.px([(32, 30), (32, 31), (33, 32), (31, 33), (32, 33)], SKIN_MB[1])
    beard = mask_poly([(26, 36), (38, 36), (37, 41), (33, 44), (31, 44), (27, 41)]) & ~mask_rect(29, 36, 36, 40)
    cv.part(beard, HAIR_SALT, base=0.2, k=0.6)
    mouth(cv, f, 32, 37, 6, C('4a1a14'), SKIN_MB[2], C('e8e0dc'))
    cv.outline(OUT); return frame_border(cv.img, OCHRE[2])

def xenk(f):
    cv = Canvas(); background(cv, C('6a4a1e'), C('0a0604'))
    mars_body(cv, JACK, SKIN_MB)
    cv.part(mask_poly([(17, 52), (26, 44), (32, 56), (38, 44), (47, 52), (44, 56), (38, 50), (32, 62), (26, 50), (20, 56)]), JACK, base=0.4)
    cv.px([(44, 58), (45, 58), (44, 59), (45, 59)], C('c9a04a'))                     # coin on a cord
    face(cv, f, SKIN_MB, 'm')
    hair = mask_poly([(21, 22), (24, 13), (33, 10), (41, 13), (44, 21), (40, 17), (34, 15), (27, 16)])
    cv.part(hair, HAIR_BR, base=0.15)
    cv.px([(24, 14), (23, 16), (41, 14)], HAIR_BR[3])
    eyes(cv, f, 27, 37, 28, C('e8e8f0'), C('6a5030'), SKIN_MB[0], HAIR_BR[1])
    cv.part(mask_rect(34, 25, 41, 31), ramp('101418', '283038', '485868'), base=0.3)  # cyber eyepiece
    if f != 1: cv.px([(37, 28), (38, 28)], C('40e0a0'))
    cv.px([(32, 30), (32, 31), (33, 32), (31, 33), (32, 33)], SKIN_MB[1])
    stub = mask_poly([(24, 34), (40, 34), (38, 41), (33, 44), (31, 44), (26, 41)])
    ys, xs = np.nonzero(stub)
    for x, y in zip(xs, ys):
        if (x + 2*y) % 4 == 0 and y > 35: cv.img[y, x] = STUB[1]
    mouth(cv, f, 33, 37, 6, C('4a1a14'), SKIN_MB[2], C('d8d0b8'))
    cv.px([(25, 25), (26, 26), (26, 27)], SKIN_MB[0])                                  # scar over left brow
    cv.outline(OUT); return frame_border(cv.img, C('c9a04a'))


STORY_CAST = {'calder': calder, 'hale': hale, 'korrath': korrath, 'kade': kade, 'lyra': lyra, 'talon': talon,
              'nico': nico, 'virell': virell, 'kora': kora, 'solace': solace,
              'cyrene': cyrene, 'osei': osei, 'vessa': vessa, 'keeper': keeper, 'cantor': cantor,
              'cadet': cadet, 'okafor': okafor, 'reyes': reyes,
              'vantor': rhea, 'castellan': castellan, 'xenk': xenk}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art_build')
    os.makedirs(out, exist_ok=True)
    only = [a for a in sys.argv[2:]]   # optional: just these portraits (and no backdrops)
    for name, fn in STORY_CAST.items():
        if only and name not in only: continue
        Image.fromarray(np.concatenate([fn(i) for i in range(4)], 1)).save(f'{out}/portrait_{name}.png', optimize=True)
    if only: sys.exit(0)
    bg_bridge().save(f'{out}/bg_bridge.png', optimize=True)
    bg_orbit().save(f'{out}/bg_orbit.png', optimize=True)
    bg_mining().save(f'{out}/bg_mining.png', optimize=True)
    print('story art: portraits', len(STORY_CAST), '+ 3 backdrops')
