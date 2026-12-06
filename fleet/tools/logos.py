"""Seven pixel-art logo concepts for Fleet Ascent: The Lumen Wars.

Each concept is drawn at native pixel resolution on a transparent canvas,
then shown on a space backdrop and scaled up x3 with nearest-neighbour.
Run: python3 tools/logos.py  -> /home/claude/logos/
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import render as R

ASSET = os.path.join(HERE, "..", "art_build")   # then run pack_assets.py
OUT = "/home/claude/logos"
os.makedirs(OUT, exist_ok=True)
BAY = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 + 1 / 32

FONTS = {
    "jersey": "/tmp/jersey10.ttf",
    "anton": "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf",
    "archivo": "/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/ArchivoBlack-Regular.ttf",
    "adventor": "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreadventor-bold.otf",
    "heros": "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheroscn-bold.otf",
    "herosi": "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheroscn-bolditalic.otf",
}
TITLE, SUB = "FLEET ASCENT", "THE LUMEN WARS"


def hx(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.uint8)


# ---------------------------------------------------------------- masks
def tmask(text, font, cap, track=0.0, xs=1.0, shear=0.0, thr=0.5):
    """Binary text mask whose capital height is `cap` pixels."""
    S = 220
    f = ImageFont.truetype(FONTS[font], S)
    hb = f.getbbox("H")
    k = cap / (hb[3] - hb[1])
    tr = track / k
    width = int(sum(f.getlength(c) for c in text) + tr * len(text) + S)
    img = Image.new("L", (width, int(S * 1.6)), 0)
    d = ImageDraw.Draw(img)
    x = S * 0.2
    for c in text:
        d.text((x, S * 0.1), c, font=f, fill=255)
        x += f.getlength(c) + tr
    a = np.array(img)
    if shear:
        out = np.zeros((a.shape[0], a.shape[1] + int(a.shape[0] * shear) + 2), np.uint8)
        for y in range(a.shape[0]):
            o = int((a.shape[0] - y) * shear)
            out[y, o:o + a.shape[1]] = a[y]
        a = out
    ys, xs_ = np.nonzero(a > 0)
    a = a[ys.min():ys.max() + 1, xs_.min():xs_.max() + 1]
    h = max(1, round(a.shape[0] * k))
    w = max(1, round(a.shape[1] * k * xs))
    small = np.array(Image.fromarray(a).resize((w, h), Image.BOX)) / 255.0
    return small > thr


def dil(m, r=1, diag=True):
    for _ in range(r):
        p = np.pad(m, 1)
        n = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        if diag:
            n |= p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        m = n
    return m


def pad(m, r):
    return np.pad(m, r)


def shift(m, dx, dy):
    o = np.zeros_like(m)
    H, W = m.shape
    o[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = m[max(0, -dy):H - max(0, dy), max(0, -dx):W - max(0, dx)]
    return o


def top_edge(m):
    return m & ~shift(m, 0, 1)


def bot_edge(m):
    return m & ~shift(m, 0, -1)


# ---------------------------------------------------------------- canvas ops
class Canvas:
    def __init__(s, W, H):
        s.W, s.H = W, H
        s.a = np.zeros((H, W, 4), np.uint8)

    def stamp(s, m, col, ox=0, oy=0):
        h, w = m.shape
        x0, y0 = max(0, ox), max(0, oy)
        x1, y1 = min(s.W, ox + w), min(s.H, oy + h)
        if x1 <= x0 or y1 <= y0:
            return
        sub = m[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
        reg = s.a[y0:y1, x0:x1]
        if isinstance(col, np.ndarray) and col.ndim == 3:
            c = col[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
            reg[sub, :3] = c[sub]
        else:
            reg[sub, :3] = hx(col) if isinstance(col, str) else col
        reg[sub, 3] = 255

    def ramp(s, m, stops, ox=0, oy=0, dither=True, axis=0, span=None, angle=None):
        """Fill mask with a stepped, Bayer-dithered gradient. stops=[(t, '#hex'), ...]."""
        h, w = m.shape
        yy, xx = np.mgrid[0:h, 0:w]
        if angle is not None:
            ca, sa = math.cos(angle), math.sin(angle)
            v = xx * ca + yy * sa
            t = (v - v[m].min()) / max(1e-6, (v[m].max() - v[m].min()))
        else:
            if span is None:
                ys = np.nonzero(m.any(axis=1))[0]
                span = (ys.min(), ys.max() + 1)
            t = (yy + 0.5 - span[0]) / (span[1] - span[0])
        t = np.clip(t, 0, 0.9999)
        pos = np.array([p for p, _ in stops])
        cols = np.array([hx(c) for _, c in stops])
        j = np.clip(np.searchsorted(pos, t, side="right") - 1, 0, len(pos) - 2)
        f = (t - pos[j]) / np.maximum(1e-6, pos[j + 1] - pos[j])
        th = BAY[(yy + oy) % 4, (xx + ox) % 4] if dither else 0.5
        pick = np.where((f > th)[..., None], cols[j + 1], cols[j])
        s.stamp(m, pick, ox, oy)

    def glow(s, m, col, r, ox=0, oy=0, dens=0.85):
        M = pad(m, r)
        prev = M
        for k in range(1, r + 1):
            ring = dil(M, k) & ~dil(M, k - 1)
            hh, ww = ring.shape
            yy, xx = np.mgrid[0:hh, 0:ww]
            keep = ring & (BAY[(yy + oy) % 4, (xx + ox) % 4] < dens * (1 - (k - 0.5) / (r + 0.5)))
            s.stamp(keep, col, ox - r, oy - r)

    def sprite(s, im, cx, cy):
        a = np.array(im.convert("RGBA"))
        h, w = a.shape[:2]
        ox, oy = int(cx - w / 2), int(cy - h / 2)
        m = a[:, :, 3] > 128
        s.stamp(m, a[:, :, :3], ox, oy)

    def px(s, x, y, col):
        if 0 <= x < s.W and 0 <= y < s.H:
            s.a[y, x, :3] = hx(col)
            s.a[y, x, 3] = 255

    def img(s):
        return Image.fromarray(s.a, "RGBA")


def styled(cv, m, ox, oy, stops, outline="#06030f", shadow=None, sh_off=(2, 2), out_r=1, hi=None, lo=None, dither=True):
    """Classic title treatment: drop shadow, dark outline, gradient fill, edge highlights."""
    P = out_r + max(abs(sh_off[0]), abs(sh_off[1])) + 1
    M = pad(m, P)
    if shadow:
        cv.stamp(shift(dil(M, out_r), *sh_off), shadow, ox - P, oy - P)
    if outline:
        cv.stamp(dil(M, out_r), outline, ox - P, oy - P)
    cv.ramp(m, stops, ox, oy, dither=dither)
    if hi:
        cv.stamp(top_edge(m), hi, ox, oy)
    if lo:
        cv.stamp(bot_edge(m) & ~top_edge(m), lo, ox, oy)


def ship(key, idx):
    sheet = Image.open(os.path.join(ASSET, f"{key}.png")).convert("RGBA")
    S = sheet.height
    return sheet.crop((idx * S, 0, idx * S + S, S))


UP = 12  # frame index for a ship pointing up the screen


def trail(cv, x, y, length, col_a, col_b, w=1, dx=0, dy=1):
    for i in range(length):
        t = i / length
        for k in range(w):
            if BAY[(y + i) % 4, (x + k) % 4] > t:
                cv.px(int(x + k + dx * i), int(y + dy * i), col_a if t < 0.35 else col_b)


def disc(W, H, cx, cy, r):
    yy, xx = np.mgrid[0:H, 0:W]
    return ((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2) <= r * r


def ring(W, H, cx, cy, r, t=1):
    return disc(W, H, cx, cy, r) & ~disc(W, H, cx, cy, r - t)


def rrect(w, h, r):
    m = np.ones((h, w), bool)
    yy, xx = np.mgrid[0:h, 0:w]
    for cx, cy in ((r, r), (w - r, r), (r, h - r), (w - r, h - r)):
        q = ((xx < r) if cx == r else (xx >= w - r)) & ((yy < r) if cy == r else (yy >= h - r))
        m &= ~(q & (((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2) > r * r))
    return m


def poly(W, H, pts):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.array(im) > 0


def sparkle(cv, x, y, n=3, col="#ffffff", core="#ffffff"):
    for i in range(1, n + 1):
        c = col if i > 1 else core
        for dx, dy in ((i, 0), (-i, 0), (0, i), (0, -i)):
            cv.px(x + dx, y + dy, c)
    cv.px(x, y, core)


# ---------------------------------------------------------------- backdrop
def backdrop(W, H, seed=3, neb=("#140a2e", "#24124a", "#3a1d5e")):
    rng = np.random.default_rng(seed)
    a = np.zeros((H, W, 3), np.uint8)
    a[:] = hx("#05030c")
    n = R.fbm(W, H, seed, 64, 4)
    yy, xx = np.mgrid[0:H, 0:W]
    th = BAY[yy % 4, xx % 4]
    for i, (lvl, c) in enumerate(zip((0.52, 0.6, 0.68), neb)):
        a[(n + (th - 0.5) * 0.06) > lvl] = hx(c)
    for _ in range(int(W * H / 90)):
        x, y = rng.integers(0, W), rng.integers(0, H)
        a[y, x] = hx(rng.choice(["#5a5a8a", "#8a8ab8", "#c9c9ff", "#ffffff", "#ffe2b8"], p=[.35, .3, .18, .12, .05]))
    return a


def present(logo, name, W=420, H=200, seed=3, scale=3, neb=None):
    bg = backdrop(W, H, seed, *( [neb] if neb else []))
    im = Image.fromarray(bg, "RGB").convert("RGBA")
    im.alpha_composite(logo, ((W - logo.width) // 2, (H - logo.height) // 2))
    im.convert("RGB").resize((W * scale, H * scale), Image.NEAREST).save(f"{OUT}/{name}.png")
    logo.resize((logo.width * scale, logo.height * scale), Image.NEAREST).save(f"{OUT}/{name}_transparent.png")
    return im


# ================================================================ 1. CONSOLE
def logo_console():
    W, H = 440, 128
    cv = Canvas(W, H)
    lil, blue, tan, peach = "#c99cf2", "#9db6ff", "#f5c77e", "#ff9e5e"
    # elbow frame: vertical bar left, top bar, rounded outer corner
    elbow = np.zeros((H, W), bool)
    outer = rrect(70, 60, 24)
    elbow[4:64, 4:74] = outer
    elbow[4:64, 4:74] &= ~(np.pad(rrect(60, 60, 12), ((14, 0), (16, 0)))[:60, :70] & True)
    cv.stamp(elbow, lil)
    cv.stamp(np.ones((14, 330), bool), lil, 78, 4)
    cv.stamp(rrect(22, 14, 7), peach, 414, 4)
    cv.stamp(np.ones((14, 44), bool), tan, 366, 4)
    cv.stamp(np.ones((14, 4), bool), "#000000", 362, 4)
    cv.stamp(np.ones((14, 4), bool), "#000000", 410, 4)
    # lower vertical bar + bottom elbow
    cv.stamp(np.ones((30, 16), bool), blue, 4, 68)
    low = rrect(60, 40, 16)
    lm = np.zeros((40, 60), bool); lm[:] = low
    lm[0:26, 16:] = False
    cv.stamp(lm, blue, 4, 84)
    cv.stamp(np.ones((14, 100), bool), blue, 68, 110)
    cv.stamp(np.ones((14, 6), bool), "#000000", 70, 110)
    # little panel numerals on the vertical bar
    # title
    m = tmask(TITLE, "jersey", 38, 3)
    ox, oy = 34, 30
    styled(cv, m, ox, oy, [(0, "#fff3d6"), (0.12, tan), (0.5, peach), (0.85, "#e0663a"), (1, "#b8442a")],
           outline="#000000", shadow="#3a1a4a", sh_off=(2, 2), hi="#fffaf0")
    # subtitle pill
    sm = tmask(SUB, "jersey", 10, 2)
    pw = sm.shape[1] + 28
    pill = rrect(pw, 14, 7)
    px_ = 190
    cv.stamp(pill, peach, px_, 110)
    cv.stamp(sm, "#000000", px_ + 14, 112)
    cv.stamp(rrect(30, 14, 7), lil, px_ + pw + 4, 110)
    return cv.img()


# ================================================================ 2. CHROME HORIZON
def logo_chrome():
    W, H = 450, 150
    cv = Canvas(W, H)
    # striped retro sun-planet behind the title
    cx, cy, r = 225, 80, 58
    sun = disc(W, H, cx, cy, r)
    yy, xx = np.mgrid[0:H, 0:W]
    # cut horizontal gaps that grow toward the bottom
    gaps = np.zeros((H, W), bool)
    y = cy - 6
    g = 1
    while y < cy + r:
        gaps[y:y + g, :] = True
        y += 7 - min(4, g)
        g += 1
    sun &= ~gaps
    sun &= yy < cy + 30
    cv.ramp(sun, [(0, "#fff08a"), (0.35, "#ffb347"), (0.7, "#ff5e7a"), (1, "#b0287a")], span=(cy - r, cy + 30))
    # horizon line grid under the sun
    for i, yv in enumerate([110, 113, 117, 122, 128]):
        cv.stamp(np.ones((1, 330), bool), "#ff4fa3" if i < 2 else "#8a2a7a", 60, yv)
    # title
    m = tmask(TITLE, "archivo", 32, 1, shear=0.22)
    ox, oy = (W - m.shape[1]) // 2, 44
    mid = 0.5
    stops = [(0, "#1a2a78"), (0.18, "#3d6be0"), (0.38, "#9cc2ff"), (mid - 0.001, "#e8f2ff"),
             (mid, "#2a1230"), (mid + 0.06, "#6a2a1a"), (0.72, "#ff8a3d"), (0.88, "#ffd27a"), (1, "#fff6d0")]
    P = 4
    M = pad(m, P)
    cv.stamp(shift(dil(M, 2), 3, 3), "#2a0a3a", ox - P, oy - P)
    cv.stamp(dil(M, 2), "#ffffff", ox - P, oy - P)
    cv.stamp(dil(M, 1), "#0b0820", ox - P, oy - P)
    cv.ramp(m, stops, ox, oy, dither=False)
    cv.stamp(top_edge(m), "#ffffff", ox, oy)
    sparkle(cv, ox + 36, oy + 3, 4)
    sparkle(cv, ox + m.shape[1] - 30, oy + 22, 3)
    # subtitle: hot pink italic
    s = tmask(SUB, "herosi", 11, 2.5)
    sx, sy = ox + m.shape[1] - s.shape[1] - 4, oy + m.shape[0] + 10
    styled(cv, s, sx, sy, [(0, "#ffd0ea"), (0.3, "#ff6fb8"), (1, "#d62a8a")], outline="#16061a", shadow="#000000", sh_off=(1, 1), hi="#ffffff")
    return cv.img()


# ================================================================ 3. ASCENT INSIGNIA
def logo_insignia():
    W, H = 390, 160
    cv = Canvas(W, H)
    gold = [(0, "#fff4c0"), (0.3, "#ffd877"), (0.65, "#e0a440"), (1, "#a86a1e")]
    cx, cy, r = W // 2, 52, 42
    # emblem disc: dark field + gold double ring
    field = disc(W, H, cx, cy, r - 4)
    cv.ramp(field, [(0, "#0a0a24"), (1, "#1a1446")], span=(cy - r, cy + r))
    for _ in range(26):
        rng = np.random.default_rng(_ + 9)
        x, y = cx + int(rng.integers(-30, 30)), cy + int(rng.integers(-30, 30))
        if field[y, x]:
            cv.px(x, y, "#8a8ab8" if _ % 3 else "#ffffff")
    rg = ring(W, H, cx, cy, r, 4)
    cv.stamp(dil(rg) & ~rg, "#1a0e04")
    cv.ramp(rg, gold, angle=math.pi * 0.35)
    cv.stamp(ring(W, H, cx, cy, r - 6, 1), "#a86a1e")
    # wings: tapered bars off the ring
    for sgn in (-1, 1):
        for i, (yo, ln, th) in enumerate(((-6, 96, 4), (2, 80, 3), (9, 62, 2))):
            x0 = cx + sgn * (r + 2)
            xs = sorted([x0, x0 + sgn * ln])
            wm = np.ones((th, xs[1] - xs[0]), bool)
            # taper the outer end
            for k in range(th):
                cut = (th - k) * 3
                if sgn > 0:
                    wm[k, wm.shape[1] - cut:] = False
                else:
                    wm[k, :cut] = False
            cv.stamp(dil(pad(wm, 1)) , "#1a0e04", xs[0] - 1, cy + yo - 1)
            cv.ramp(wm, gold, xs[0], cy + yo, span=(-1, th + 1))
    # ships in an ascending chevron with trails
    for (dx, dy, key) in ((0, -14, "c_cruiser"), (-17, 4, "c_escort"), (17, 4, "c_escort")):
        sx, sy = cx + dx, cy + dy
        trail(cv, sx - 1, sy + 9, 22, "#9de8ff", "#3d6be0", w=3)
        cv.sprite(ship(key, UP), sx, sy)
    # title
    m = tmask(TITLE, "adventor", 22, 5)
    ox, oy = (W - m.shape[1]) // 2, cy + r + 10
    styled(cv, m, ox, oy, gold, outline="#1a0e04", shadow="#000000", sh_off=(1, 2), hi="#fffbe8", lo="#7a4a12", dither=True)
    s = tmask(SUB, "jersey", 10, 4)
    sx, sy = (W - s.shape[1]) // 2, oy + m.shape[0] + 9
    cv.stamp(s, "#9db6ff", sx, sy)
    for sgn in (-1, 1):
        x = sx - 10 if sgn < 0 else sx + s.shape[1] + 4
        cv.stamp(np.ones((1, 6), bool), "#9db6ff", x, sy + 5)
        cv.stamp(np.ones((1, 30), bool), "#3d4a8a", x - 32 if sgn < 0 else x + 8, sy + 5)
    return cv.img()


# ================================================================ 4. LUMEN CRYSTAL
def logo_crystal():
    W, H = 360, 170
    cv = Canvas(W, H)
    ice = [(0, "#ffffff"), (0.15, "#bff4ff"), (0.4, "#6fc8ff"), (0.65, "#7a4ae0"), (1, "#2a1460")]
    f = tmask("FLEET", "anton", 22, 6)
    a = tmask("ASCENT", "anton", 50, 2)
    fx, fy = (W - f.shape[1]) // 2, 14
    ax, ay = (W - a.shape[1]) // 2, fy + f.shape[0] + 8
    # A glyph of ASCENT is the lumen crystal: split the mask at the first letter gap
    cols = a.any(axis=0)
    first_end = np.argmax(~cols[np.argmax(cols):]) + np.argmax(cols)
    amask = a.copy(); amask[:, first_end:] = False
    rest = a & ~amask
    # outer glows
    cv.glow(a, "#3a2a8a", 5, ax, ay, 0.9)
    cv.glow(amask, "#7ff0ff", 7, ax, ay, 1.0)
    cv.glow(f, "#3a2a8a", 3, fx, fy, 0.8)
    for m, ox, oy in ((f, fx, fy), (rest, ax, ay)):
        P = 2
        cv.stamp(dil(pad(m, P)), "#0a0420", ox - P, oy - P)
        cv.ramp(m, ice, ox, oy)
        # facet streaks
        hh, ww = m.shape
        yy, xx = np.mgrid[0:hh, 0:ww]
        facet = m & (((xx + ox) - (yy + oy) * 0.7).astype(int) % 23 < 2) & (yy < hh * 0.6)
        cv.stamp(facet, "#ffffff", ox, oy)
        cv.stamp(top_edge(m), "#ffffff", ox, oy)
    # crystal A: bright core, white facets
    P = 2
    cv.stamp(dil(pad(amask, P)), "#0a0420", ax - P, ay - P)
    cv.ramp(amask, [(0, "#ffffff"), (0.35, "#c8fbff"), (0.7, "#7ff0ff"), (1, "#3ab8e0")], ax, ay)
    hh, ww = amask.shape
    yy, xx = np.mgrid[0:hh, 0:ww]
    cv.stamp(amask & ((xx - yy * 0.45).astype(int) % 9 == 0), "#ffffff", ax, ay)
    sparkle(cv, ax + int(ww * 0.42), ay + 4, 5)
    sparkle(cv, ax + a.shape[1] - 6, ay + a.shape[0] - 10, 3, "#bff4ff")
    sparkle(cv, fx - 12, fy + 8, 2, "#bff4ff")
    # subtitle with diamond bullets
    s = tmask(SUB, "jersey", 10, 5)
    sx, sy = (W - s.shape[1]) // 2, ay + a.shape[0] + 10
    cv.stamp(s, "#7ff0ff", sx, sy)
    for x in (sx - 12, sx + s.shape[1] + 6):
        dm = poly(7, 7, [(3, 0), (6, 3), (3, 6), (0, 3)])
        cv.stamp(dm, "#c99cf2", x, sy + 1)
    return cv.img()


# ================================================================ 5. JOVIAN RISE
def logo_jovian():
    W, H = 400, 150
    cv = Canvas(W, H)
    # banded gas giant limb along the bottom
    cx, cy, r = W // 2, H + 136, 205
    pl = disc(W, H, cx, cy, r)
    yy, xx = np.mgrid[0:H, 0:W]
    dy = (yy - (cy - r)) / 60.0
    n = R.fbm(W, H, 11, 30, 3)
    band = ((dy * 6 + n * 2.2) % 3).astype(int)
    pal = np.array([hx("#f2dcb0"), hx("#c98a52"), hx("#e8b67a")])
    col = pal[band]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    lit = np.clip(1 - np.abs(xx - cx - 40) / (r * 0.95), 0, 1) * (1 - d ** 12)
    th = (BAY[yy % 4, xx % 4] - 0.5) * 0.15
    col[pl & (lit < 0.45 + th)] = (col[pl & (lit < 0.45 + th)] * 0.72).astype(np.uint8)
    col[pl & (lit < 0.22 + th)] = hx("#5a3220")
    cv.stamp(pl, col)
    # atmosphere rim + storm spot
    cv.stamp(dil(pl) & ~pl, "#ffe9c2")
    cv.stamp(dil(pl, 2) & ~dil(pl) & (BAY[yy % 4, xx % 4] < 0.5), "#c99cf2")
    spot = disc(W, H, cx + 60, H - 24, 9) & pl
    cv.ramp(spot, [(0, "#ffb08a"), (1, "#b2462a")])
    # lumen star rising over the limb
    sx, sy = cx - 120, H - 70
    cv.glow(disc(W, H, sx, sy, 3)[sy - 4:sy + 4, sx - 4:sx + 4], "#9de8ff", 9, sx - 4, sy - 4, 1.0)
    cv.stamp(np.ones((1, 160), bool), "#bff4ff", sx - 80, sy)
    cv.stamp(np.ones((1, 80), bool) & (np.arange(80)[None] % 2 == 0), "#6fc8ff", sx - 40, sy - 1)
    sparkle(cv, sx, sy, 6)
    # carrier climbing away from the planet
    trail(cv, 306, 104, 30, "#ffd27a", "#ff9e5e", w=2, dx=-0.5, dy=1)
    cv.sprite(ship("c_cruiser", 13), 314, 92)
    # title: tall condensed, warm metal
    m = tmask(TITLE, "heros", 36, 3)
    ox, oy = (W - m.shape[1]) // 2, 10
    styled(cv, m, ox, oy, [(0, "#ffffff"), (0.25, "#ffeacc"), (0.6, "#ffb877"), (1, "#e0663a")],
           outline="#0a0618", shadow="#2a1440", sh_off=(0, 3), out_r=1, hi="#ffffff")
    s = tmask(SUB, "heros", 11, 7)
    sx2, sy2 = (W - s.shape[1]) // 2, oy + m.shape[0] + 10
    cv.stamp(dil(pad(s, 1)), "#0a0618", sx2 - 1, sy2 - 1)
    cv.stamp(s, "#9db6ff", sx2, sy2)
    cv.stamp(np.ones((1, m.shape[1]), bool), "#ff9e5e", ox, sy2 - 5)
    return cv.img()


# ================================================================ 6. FLEET CREST
def logo_crest():
    W, H = 380, 196
    cv = Canvas(W, H)
    cx = W // 2
    # hexagonal shield
    hw, top, bot = 58, 6, 150
    pts = [(cx, top), (cx + hw, top + 26), (cx + hw, bot - 40), (cx, bot), (cx - hw, bot - 40), (cx - hw, top + 26)]
    sh = poly(W, H, pts)
    cv.stamp(dil(sh, 3), "#000000")
    cv.ramp(dil(sh, 2) & ~sh, [(0, "#fff0c0"), (0.5, "#f5c77e"), (1, "#b07a3a")])
    inner = sh & ~dil(~sh, 3)
    cv.stamp(sh & ~inner, "#9db6ff")
    cv.ramp(inner, [(0, "#0a0a24"), (0.6, "#1a1446"), (1, "#3a1d5e")])
    rng = np.random.default_rng(4)
    for _ in range(40):
        x, y = int(rng.integers(cx - hw, cx + hw)), int(rng.integers(top, bot))
        if inner[y, x]:
            cv.px(x, y, "#ffffff" if _ % 4 == 0 else "#7a7ab0")
    # orbit + station + small ships
    ell = np.zeros((H, W), bool)
    yy, xx = np.mgrid[0:H, 0:W]
    e = ((xx - cx) / 46.0) ** 2 + ((yy - 54) / 14.0) ** 2
    ell = (np.abs(e - 1) < 0.08) & inner
    cv.stamp(ell & (BAY[yy % 4, xx % 4] < 0.6), "#c99cf2")
    st = Image.open(os.path.join(ASSET, "c_starbase.png")).convert("RGBA")
    st = st.resize((st.width * 3 // 4, st.height * 3 // 4), Image.NEAREST)
    cv.sprite(st, cx, 54)
    cv.sprite(ship("c_escort", 0), cx + 40, 47)
    cv.sprite(ship("c_freighter", 8), cx - 38, 62)
    # ribbon banner with folded tails
    m = tmask(TITLE, "archivo", 18, 2)
    rw = m.shape[1] + 30
    rx, ry, rh = cx - rw // 2, 92, 30
    for sgn in (-1, 1):
        tx = rx - 26 if sgn < 0 else rx + rw - 4
        tail = poly(W, H, [(tx, ry + 8), (tx + 30, ry + 8), (tx + 30, ry + rh + 8), (tx, ry + rh + 8),
                           (tx + (8 if sgn < 0 else 22), ry + rh // 2 + 8)][:4] + [(tx + (8 if sgn < 0 else 22), ry + rh // 2 + 8)]) if False else None
        if sgn < 0:
            tp = [(rx - 28, ry + 8), (rx + 4, ry + 8), (rx + 4, ry + rh + 8), (rx - 28, ry + rh + 8), (rx - 18, ry + rh // 2 + 8)]
            fold = [(rx, ry + rh), (rx + 4, ry + rh + 8), (rx + 4, ry + rh)]
        else:
            tp = [(rx + rw - 4, ry + 8), (rx + rw + 28, ry + 8), (rx + rw + 18, ry + rh // 2 + 8), (rx + rw + 28, ry + rh + 8), (rx + rw - 4, ry + rh + 8)]
            fold = [(rx + rw, ry + rh), (rx + rw - 4, ry + rh + 8), (rx + rw - 4, ry + rh)]
        tm = poly(W, H, tp)
        cv.stamp(dil(tm), "#000000")
        cv.ramp(tm, [(0, "#8a5ac0"), (1, "#5a3290")])
        cv.stamp(poly(W, H, fold), "#2a1450")
    band = np.zeros((H, W), bool)
    band[ry:ry + rh, rx:rx + rw] = True
    cv.stamp(dil(band), "#000000")
    cv.ramp(band, [(0, "#efdcff"), (0.2, "#c99cf2"), (1, "#9a6ad8")])
    cv.stamp(np.ones((1, rw), bool), "#ffffff", rx, ry + 2)
    cv.stamp(np.ones((1, rw), bool), "#6a3aa8", rx, ry + rh - 3)
    cv.stamp(m, "#1a0a30", rx + 15, ry + (rh - m.shape[0]) // 2 + 1)
    # lower scroll with subtitle
    s = tmask(SUB, "jersey", 10, 3)
    sw = s.shape[1] + 20
    sx, sy = cx - sw // 2, bot + 10
    scroll = rrect(sw, 16, 3)
    cv.stamp(dil(pad(scroll, 1)), "#000000", sx - 1, sy - 1)
    cv.ramp(scroll, [(0, "#fff0c0"), (1, "#e0a440")], sx, sy)
    cv.stamp(s, "#2a1404", sx + 10, sy + 3)
    # little stars either side of the shield
    for x, y in ((cx - hw - 22, 30), (cx + hw + 22, 30)):
        sparkle(cv, x, y, 3, "#f5c77e", "#ffffff")
    return cv.img()


# ================================================================ 7. HYPERSTREAK (custom bitmap font)
GLYPHS = {
    "F": ["######", "######", "##....", "#####.", "#####.", "##....", "##...."],
    "L": ["##....", "##....", "##....", "##....", "##....", "######", "######"],
    "E": ["######", "######", "##....", "#####.", "##....", "######", "######"],
    "T": ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##.."],
    "A": [".####.", "######", "##..##", "######", "######", "##..##", "##..##"],
    "S": [".#####", "######", "##....", ".####.", "....##", "######", "#####."],
    "C": [".#####", "######", "##....", "##....", "##....", "######", ".#####"],
    "N": ["##..##", "###.##", "######", "######", "##.###", "##..##", "##..##"],
    " ": ["...", "...", "...", "...", "...", "...", "..."],
}


def bitmap_text(text, scale=4, gap=1, chamfer=True):
    cols = []
    for i, ch in enumerate(text):
        g = GLYPHS[ch]
        w = len(g[0])
        blk = np.zeros((7 * scale, w * scale), bool)
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == "#":
                    blk[r * scale:(r + 1) * scale, c * scale:(c + 1) * scale] = True
        if chamfer:  # 45 degree cut on the outer corners of each glyph's cells
            yy, xx = np.mgrid[0:blk.shape[0], 0:blk.shape[1]]
            for r, row in enumerate(g):
                for c, v in enumerate(row):
                    if v != "#":
                        continue
                    up = r == 0 or g[r - 1][c] != "#"
                    lf = c == 0 or g[r][c - 1] != "#"
                    rt = c == w - 1 or g[r][c + 1] != "#"
                    dn = r == 6 or g[r + 1][c] != "#"
                    y0, x0 = r * scale, c * scale
                    for (a, b, cy_, cx_) in ((up, lf, 0, 0), (up, rt, 0, 1), (dn, lf, 1, 0), (dn, rt, 1, 1)):
                        if a and b:
                            for k in range(scale // 2):
                                for j in range(scale // 2 - k):
                                    yy_ = y0 + (k if cy_ == 0 else scale - 1 - k)
                                    xx_ = x0 + (j if cx_ == 0 else scale - 1 - j)
                                    blk[yy_, xx_] = False
        cols.append(blk)
        if i < len(text) - 1:
            cols.append(np.zeros((7 * scale, gap * scale), bool))
    return np.concatenate(cols, axis=1)


def logo_streak():
    W, H = 470, 150
    cv = Canvas(W, H)
    m = bitmap_text(TITLE, 5, 1)
    sh = 0.32
    h, w = m.shape
    out = np.zeros((h, w + int(h * sh) + 1), bool)
    for y in range(h):
        o = int((h - y) * sh)
        out[y, o:o + w] = m[y]
    m = out
    # slice the lower half with widening gaps (motion slats)
    for y0, g in ((19, 1), (24, 1), (28, 2), (31, 3)):
        m[y0:y0 + g, :] = False
    ox, oy = (W - m.shape[1]) // 2 + 16, 36
    # speed streaks behind, aligned to the slats
    for y0, ln, c in ((19, 120, "#ff9e5e"), (24, 90, "#e8636a"), (28, 150, "#ff9e5e"), (31, 70, "#e8636a"), (10, 60, "#f5c77e")):
        for x in range(ln):
            if BAY[(y0) % 4, x % 4] < 1 - x / ln:
                cv.px(ox - 4 - x, oy + y0, c)
    P = 3
    M = pad(m, P)
    cv.stamp(shift(dil(M, 1), 3, 2), "#3a0a1a", ox - P, oy - P)
    cv.stamp(dil(M, 1), "#000000", ox - P, oy - P)
    cv.ramp(m, [(0, "#fffbe0"), (0.2, "#ffe066"), (0.5, "#ff9e3d"), (0.8, "#e8363a"), (1, "#9a1a3a")], ox, oy, dither=False)
    cv.stamp(top_edge(m), "#ffffff", ox, oy)
    # interceptor streaking in from the right along the baseline
    by = oy + m.shape[0] + 14
    s = tmask(SUB, "jersey", 10, 4)
    tl = m.shape[1] - 20 - (s.shape[1] + 30)
    for i in range(tl):
        if BAY[by % 4, i % 4] < 1 - i / tl:
            cv.px(ox + m.shape[1] - 20 - i, by, "#9de8ff" if i < 40 else "#3d6be0")
            if i < 90:
                cv.px(ox + m.shape[1] - 20 - i, by + 1, "#3d6be0")
    cv.sprite(ship("c_escort", 0), ox + m.shape[1] - 8, by)
    # subtitle on a red strip
    s = tmask(SUB, "jersey", 10, 4)
    bx = ox + 6
    strip = np.ones((14, s.shape[1] + 16), bool)
    for k in range(14):
        strip[k, :int((13 - k) * 0.32)] = False
        strip[k, strip.shape[1] - int(k * 0.32):] = False
    cv.stamp(strip, "#e8636a", bx, by - 6)
    cv.stamp(s, "#000000", bx + 9, by - 4)
    return cv.img()


CONCEPTS = [
    ("01_console", logo_console, 3, None),
    ("02_chrome_horizon", logo_chrome, 5, ("#1a0a2e", "#2e1048", "#4a1a5e")),
    ("03_ascent_insignia", logo_insignia, 7, None),
    ("04_lumen_crystal", logo_crystal, 9, ("#0a1030", "#12204a", "#1d3a6a")),
    ("05_jovian_rise", logo_jovian, 13, None),
    ("06_fleet_crest", logo_crest, 17, None),
    ("07_hyperstreak", logo_streak, 21, ("#200818", "#34102a", "#4a1630")),
]

if __name__ == "__main__":
    only = sys.argv[1:]
    for name, fn, seed, neb in CONCEPTS:
        if only and not any(o in name for o in only):
            continue
        logo = fn()
        present(logo, name, W=max(420, logo.width + 40), H=max(200, logo.height + 30), seed=seed, neb=neb)
        print("wrote", name, logo.size)
