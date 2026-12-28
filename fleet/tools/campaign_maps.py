"""Renders the art for chosen campaign maps only (world, sensor view, nebula glow, planets), and merges it into art_build/meta.json.
    python3 tools/campaign_maps.py c201 c202 ... && python3 tools/pack_assets.py
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "gen_assets.py")).read()
exec(src[:src.index("SHIPS = {")])
exec(src[src.index("MAPS = json.load"):src.index('meta["rot"] = {}')])
exec(src[src.index("def kinds(p):"):src.index('meta["maps"] = {}')])
NEBPAL = {   # per-map nebula colours: violet round Nyx Point, cold cyan shard-light at Erebus Hollow
    "c201": [(14, 8, 30), (32, 16, 64), (60, 30, 110), (100, 60, 170), (150, 100, 220), (205, 160, 255)],
    "c202": [(12, 8, 26), (28, 14, 56), (52, 26, 96), (88, 50, 150), (130, 90, 200), (190, 150, 250)],
    "c203": [(4, 14, 18), (10, 30, 40), (18, 56, 70), (34, 96, 116), (70, 150, 170), (140, 220, 235)],
    "c302": [(6, 10, 18), (12, 20, 36), (20, 34, 58), (34, 54, 86), (60, 86, 120), (110, 140, 170)],   # cold Kuiper dark
    "c303": [(16, 6, 24), (36, 12, 50), (66, 22, 90), (104, 44, 140), (150, 80, 190), (210, 140, 240)],   # shard-light, Vharos side
    "c304": [(14, 8, 30), (32, 16, 64), (60, 30, 110), (100, 60, 170), (150, 100, 220), (205, 160, 255)],
    "c401": [(18, 8, 6), (40, 16, 10), (70, 30, 18), (110, 50, 28), (160, 80, 44), (220, 140, 90)],   # Mars orbit: rust dust
    "c402": [(18, 8, 6), (40, 16, 10), (70, 30, 18), (110, 50, 28), (160, 80, 44), (220, 140, 90)],
    "helios": [(18, 8, 6), (40, 16, 10), (70, 30, 18), (110, 50, 28), (160, 80, 44), (220, 140, 90)],
    "sharddrift": [(16, 6, 24), (36, 12, 50), (66, 22, 90), (104, 44, 140), (150, 80, 190), (210, 140, 240)],
    "c403": [(12, 10, 8), (28, 22, 16), (50, 40, 28), (82, 66, 44), (124, 100, 66), (180, 150, 110)],  # inner Belt: brown dust
    "c501": [(16, 8, 6), (36, 16, 12), (62, 28, 20), (98, 46, 30), (142, 76, 48), (196, 126, 84)],   # the Belt under the Black Fang: rust
    "c503": [(8, 12, 22), (18, 26, 44), (34, 46, 72), (62, 78, 108), (108, 124, 150), (170, 184, 204)],   # ice-light off Ganymede
    "c505": [(8, 8, 12), (18, 18, 28), (32, 32, 48), (52, 52, 74), (84, 84, 110), (130, 130, 156)],   # cold grey dust
}
base_neb = list(ST["neb"])
mp = os.path.join(OUT, "meta.json"); meta = json.load(open(mp))
for MAP in [m for m in MAPS if m["id"] in sys.argv[1:]]:
    ST["neb"] = NEBPAL.get(MAP["id"], base_neb)
    exec(src[src.index('    WW, WH = MAP["world"]["w"], MAP["world"]["h"]'):src.index('    print("map", mid')].replace("\n    ", "\n")[4:])
    meta["maps"][mid] = {"planets": pl, "stars": TWINKLE}
    print("map", mid)
json.dump(meta, open(mp, "w"))

# ---------------------------------------------------------------- v0.13 bespoke map art
# Neptune as a deep-blue ice giant (banded, no land, a faint ring); Erebus Hollow as the inside of a hollowed asteroid.
ICE = [(4, 8, 30), (8, 18, 60), (14, 34, 104), (24, 56, 150), (44, 88, 196), (84, 132, 230), (150, 190, 250)]

def ice_frames(r, seed, n=48):
    """Frames of a turning ice giant, ring included: the frame is wider than the planet to hold the ring."""
    S = int(r * 3.2) // 2 * 2 + 4
    c = S / 2
    yy, xx = np.mgrid[0:S, 0:S]
    dx, dy = (xx + 0.5 - c) / r, (yy + 0.5 - c) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.6, -0.55, 0.58]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    lat = np.arcsin(np.clip(dy, -1, 1))
    Wt = int(2 * math.pi * r * 0.9)
    turb = periodic_noise(Wt, S, seed, 18, 3)
    streak = periodic_noise(Wt, S, seed + 9, 9, 2)
    lon = np.arctan2(dx, z)
    v = np.clip((dy * r + c).astype(int), 0, S - 1)
    p_ = np.pad(m, 1); edge = m & ~(p_[:-2, 1:-1] & p_[2:, 1:-1] & p_[1:-1, :-2] & p_[1:-1, 2:])
    tilt = 0.32   # the ring: a thin ellipse, tilted, back half behind the planet and front half over it
    rx_, ry_ = (xx + 0.5 - c) / (r * 1.55), (yy + 0.5 - c) / (r * 1.55)
    ca, sa = math.cos(tilt), math.sin(tilt)
    ux, uy = rx_ * ca + ry_ * sa, -rx_ * sa + ry_ * ca
    rd = np.hypot(ux, uy / 0.22)
    ring = (rd > 0.95) & (rd < 1.0) & ((xx + yy) % 2 == 0)
    front = ring & (uy > 0)
    sheet = Image.new("RGBA", (S * n, S), (0, 0, 0, 0))
    for k in range(n):
        off = k / n * 2 * math.pi
        u = (((lon + off) / (2 * math.pi)) * Wt).astype(int) % Wt
        t = turb[v, u]
        band = 0.5 + 0.5 * np.sin(lat * 9.0 + (t - 0.5) * 0.9)
        shade = np.clip(lit * 0.8 + (band - 0.5) * 0.34, 0, 1)
        sub = np.zeros((S, S, 3), np.uint8)
        R.quant(sub, m, shade, ICE, ST["dither"] * 0.8)
        # bright methane cloud streaks and one dark storm
        cl = m & (streak[v, u] > 0.7) & (np.abs(lat + 0.35) < 0.12) & (lit > 0.25)
        sub[cl] = (200, 225, 255)
        ds = m & (((((lon + off) % (2 * math.pi)) - 2.2) / 0.32) ** 2 + ((lat + 0.42) / 0.11) ** 2 < 1) & (lit > 0.1)
        sub[ds] = ICE[1]
        sub[m & (lit < 0.1 + BAYER[yy % 4, xx % 4] * 0.08)] = (2, 4, 16)
        sub[edge & (lit > 0.2)] = (120, 170, 250)
        a = np.zeros((S, S, 4), np.uint8)
        back = ring & ~front & ~m
        rc = np.where((BAYER[yy % 4, xx % 4] > 0.0)[..., None], np.array([70, 86, 120]), np.array([44, 56, 84]))
        a[back, :3] = rc[back]; a[back, 3] = 255
        a[m, :3] = sub[m]; a[m, 3] = 255
        a[front, :3] = rc[front] + 14; a[front, 3] = 255
        sheet.alpha_composite(Image.fromarray(a, "RGBA"), (k * S, 0))
    return sheet, S

def erebus():
    """Erebus Hollow: carved rock walls, a cavern floor lit cyan from the temple, Lumen veins and shard clusters."""
    MAP = next(m for m in MAPS if m["id"] == "c203")
    WW, WH = MAP["world"]["w"], MAP["world"]["h"]
    yy, xx = np.mgrid[0:WH, 0:WW]
    inside = pip(xx + 0.5, yy + 0.5, MAP["bounds"])
    jag = R.fbm(WW, WH, 4033, 40, 4)
    inside = inside & (erode_dist(inside, 70) > jag * 70 - 8)   # a ragged, carved edge instead of straight walls
    depth = erode_dist(inside, 60) / 60.0          # 0 at the wall, 1 deep in the cavern
    wall = erode_dist(~inside, 30) / 30.0          # 0 at the cavern edge, 1 deep in the rock
    n1 = R.fbm(WW, WH, 4031, 120, 5); n2 = R.fbm(WW, WH, 4032, 30, 4)
    cx, cy = 1200, 1000
    glow = np.clip(1 - np.hypot(xx - cx, yy - cy) / 900, 0, 1) ** 1.6
    a = np.zeros((WH, WW, 3), np.uint8)
    FLOOR = [(6, 10, 12), (12, 20, 24), (18, 32, 36), (26, 46, 50), (36, 64, 68), (52, 90, 94), (80, 128, 130)]
    R.quant(a, inside, np.clip(0.16 + n1 * 0.4 + glow * 0.42 - (1 - depth) * 0.22, 0, 1), FLOOR, ST["dither"])
    # floor cracks: thin darker lines from ridged noise
    ridge = (np.abs(n2 - 0.5) < 0.004) & (n1 < 0.45)
    a[inside & ridge & (glow < 0.9)] = (2, 4, 6)
    # rock walls: strata bands, lit rim facing the cavern, crystal veins
    strata = 0.5 + 0.5 * np.sin((yy * 0.9 + xx * 0.35) / 23.0 + n1 * 9)
    ROCKW = [(8, 7, 9), (20, 17, 19), (34, 29, 30), (52, 45, 44), (74, 65, 60), (100, 90, 80), (130, 120, 106)]
    lift = np.clip(1 - wall * 1.4, 0, 1)   # the rock face nearest the cavern catches the light
    R.quant(a, ~inside, np.clip(0.06 + strata * 0.3 + n2 * 0.3 + lift * 0.4 - wall * 0.2, 0, 1), ROCKW, ST["dither"])
    rim = ~inside & (wall < 0.05)
    a[rim] = (96, 150, 150)
    veins = ~inside & (np.abs(n2 - 0.62) < 0.006) & (wall > 0.06) & (wall < 0.8)
    a[veins] = (150, 110, 230)
    a[veins & (n1 > 0.55)] = (140, 240, 250)
    img = Image.fromarray(a, "RGB").convert("RGBA")
    d = ImageDraw.Draw(img)
    # energy conduits from the three Lumen shards to the temple: dotted cyan lines
    glints = []
    for ang in (3.5, 5.6, 1.4):
        sx, sy = cx + 390 * math.cos(ang), cy + 390 * math.sin(ang)
        for k in range(8, 52):
            q = k / 60
            if k % 3: continue
            d.point((sx + (cx - sx) * q, sy + (cy - sy) * q), fill=(70, 200, 220))
        rnd = random.Random(int(ang * 100))
        for j in range(34):   # a cluster of crystal shards
            ox, oy = rnd.gauss(0, 30), rnd.gauss(0, 26)
            h = rnd.randint(8, 30); w = max(2, h // 4)
            px_, py_ = sx + ox, sy + oy
            col = rnd.choice([(170, 110, 240), (130, 230, 250), (210, 170, 255)])
            d.polygon([(px_, py_ - h), (px_ + w, py_), (px_, py_ + h * 0.3), (px_ - w, py_)], fill=col, outline=(40, 20, 70))
            d.line([(px_, py_ - h + 1), (px_, py_)], fill=(240, 230, 255))
            glints.append([int(px_), int(py_ - h + 2), "#e8d8ff", 1])
    # scattered small crystals in the walls glint like stars would
    rnd = random.Random(77)
    ys, xs = np.nonzero(veins)
    for i in rnd.sample(range(len(ys)), min(160, len(ys))):
        glints.append([int(xs[i]), int(ys[i]), "#8ef0ff" if i % 2 else "#c8a8ff", i % 3 == 0])
    world = img.convert("RGB")
    # cave rock pillars inside the cavern
    for (dx_, dy_, sp_, n_, sd_) in MAP.get("deco", []):
        world = rocks(world.convert("RGBA"), dx_, dy_, sp_, n_, sd_).convert("RGB")
    world.save(f"{OUT}/world_c203.png", optimize=True)
    # sensor view: a rock-wall grid
    s = np.zeros((WH, WW, 3), np.uint8); s[:] = (2, 12, 14)
    s[inside & ((xx % 16 == 0) | (yy % 16 == 0))] = (8, 34, 38)
    s[~inside] = (6, 8, 8); s[~inside & ((xx + yy) % 6 == 0)] = (30, 26, 22)
    p_ = np.pad(inside, 1); e = inside & ~(p_[:-2, 1:-1] & p_[2:, 1:-1] & p_[1:-1, :-2] & p_[1:-1, 2:])
    s[e] = (150, 120, 80)
    for ang in (3.5, 5.6, 1.4):
        sx, sy = cx + 390 * math.cos(ang), cy + 390 * math.sin(ang)
        s[(np.abs(np.hypot(xx - sx, yy - sy) - 22) < 1)] = (140, 240, 255)
    Image.fromarray(s, "RGB").save(f"{OUT}/world_sensor_c203.png", optimize=True)
    # drifting shimmer: faint cyan motes round the temple, violet near the shards
    g = np.zeros((WH, WW, 4), np.uint8)
    mist = R.fbm(WW, WH, 4040, 70, 3)
    sel = inside & (BAYER[yy % 4, xx % 4] + 0.47 < (mist - 0.55) * 3.0 * (0.3 + glow))
    g[sel, :3] = (60, 170, 190); g[sel, 3] = 255
    Image.fromarray(g, "RGBA").save(f"{OUT}/neb_c203.png", optimize=True)
    return glints

if "c205" in sys.argv[1:]:
    MAPc = next(m for m in MAPS if m["id"] == "c205")
    for i, p in enumerate(MAPc["planets"]):
        if p["kind"] != "ice": continue
        sh, S = ice_frames(p["r"], p["seed"])
        # 48 frames of 388 px are too wide for one GPU texture: lay them out 8 across, 6 down (Phaser reads spritesheets row by row)
        grid = Image.new("RGBA", (S * 8, S * 6), (0, 0, 0, 0))
        for f_ in range(48): grid.paste(sh.crop((f_ * S, 0, f_ * S + S, S)), ((f_ % 8) * S, (f_ // 8) * S))
        grid.save(f"{OUT}/planet_c205_{i}.png", optimize=True)
        meta["maps"]["c205"]["planets"][i] = {"frame": S, "n": 48}
        # repaint the planet baked into the world image (and leave the dark under it), so no Earth shows through
        wimg = Image.open(f"{OUT}/world_c205.png").convert("RGBA")
        f0 = sh.crop((0, 0, S, S))
        wimg.alpha_composite(f0, (int(p["x"] - S / 2), int(p["y"] - S / 2)))
        wimg.convert("RGB").save(f"{OUT}/world_c205.png", optimize=True)
        print("ice giant", p["name"], S)
if "c203" in sys.argv[1:]:
    meta["maps"]["c203"] = {"planets": [], "stars": erebus()}
    print("erebus hollow interior")
json.dump(meta, open(mp, "w"))

# ---------------------------------------------------------------- v0.18 Fleet Academy
def big_earth(img, B):
    """A huge Earth filling the west of the Academy Range: oceans, broad continents, cloud bands, a lit rim
    and city lights on the night side. Backdrop art only (ships fly over it)."""
    arr = np.array(img.convert("RGB")); H, W = arr.shape[:2]
    cx, cy, r = B["x"], B["y"], B["r"]
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - cy) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([0.55, -0.45, 0.35]); L /= np.linalg.norm(L)      # sunlit from the east, so the night side is off the map edge
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    u = np.clip((np.arctan2(dx, z) * r * 0.9 + cx + 2000).astype(int), 0, W * 2)
    v = np.clip((np.arcsin(np.clip(dy, -1, 1)) * r * 0.75 + cy + 600).astype(int), 0, H * 2)
    land_n = R.fbm(W * 2 + 1, H * 2 + 1, B["seed"], 150, 5)
    cl_n = R.fbm(W * 2 + 1, H * 2 + 1, B["seed"] + 7, 60, 4)
    isl = land_n[v, u] > 0.55
    ocean = [(4, 14, 40), (8, 30, 78), (14, 54, 120), (30, 90, 160), (60, 130, 196)]
    land = [(20, 30, 14), (40, 62, 26), (74, 96, 44), (122, 128, 76), (170, 160, 110)]
    R.quant(arr, m & ~isl, lit, ocean, ST["dither"] * 0.8)
    R.quant(arr, m & isl, lit, land, ST["dither"] * 0.8)
    cu = cl_n[np.clip((v * 1.0).astype(int), 0, H * 2), np.clip((u * 0.5 + 300).astype(int), 0, W * 2)]
    cloud = m & (cu > 0.62) & (lit > 0.12) & (BAYER[yy % 4, xx % 4] + 0.5 < (cu - 0.62) * 14)
    arr[cloud] = (np.array([214, 224, 236]) * (0.55 + 0.45 * lit[cloud, None])).astype(np.uint8)
    night = m & (lit < 0.1 + BAYER[yy % 4, xx % 4] * 0.06)
    arr[night] = (6, 8, 18)
    rnd = np.random.default_rng(5)
    city = night & isl & (rnd.random((H, W)) < 0.03)
    arr[city] = (255, 214, 120)
    # atmosphere: a soft blue rim, brightest on the lit side
    d = np.sqrt(rr)
    halo = (d > 1) & (d < 1 + 18 / r)
    t = np.clip(1 - (d - 1) * r / 18, 0, 1) * (0.25 + 0.75 * np.clip(dx * L[0] + dy * L[1], 0, 1))
    sel = halo & (BAYER[yy % 4, xx % 4] + 0.5 < t * 1.4)
    arr[sel] = (90, 150, 230)
    rim = m & (d > 1 - 4 / r) & (lit > 0.15)
    arr[rim] = (150, 200, 255)
    return Image.fromarray(arr, "RGB"), m

def sim_grid(img):
    """The command simulator: everything recoloured into a dark holographic blue, on a cyan grid."""
    a = np.array(img.convert("RGB")).astype(np.int32); H, W = a.shape[:2]
    lum = a.mean(2)
    out = np.zeros((H, W, 3), np.int32)
    out[:] = (3, 10, 24)
    out += (np.clip(lum, 0, 255)[..., None] * np.array([0.25, 0.75, 0.95])).astype(np.int32)
    yy, xx = np.mgrid[0:H, 0:W]
    out[(xx % 50 == 0) | (yy % 50 == 0)] = np.maximum(out[(xx % 50 == 0) | (yy % 50 == 0)], (10, 46, 64))
    out[(xx % 250 == 0) | (yy % 250 == 0)] = (24, 110, 140)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")

if "a01" in sys.argv[1:]:
    MAPa = next(m for m in MAPS if m["id"] == "a01")
    WW, WH = MAPa["world"]["w"], MAPa["world"]["h"]
    wimg, em = big_earth(Image.open(f"{OUT}/world_a01.png"), MAPa["backdrop"])
    wimg.save(f"{OUT}/world_a01.png", optimize=True)
    s = np.array(Image.open(f"{OUT}/world_sensor_a01.png").convert("RGB"))
    yy, xx = np.mgrid[0:WH, 0:WW]
    s[em & ((xx + yy) % 6 == 0)] = (14, 48, 24)
    pe = np.pad(em, 1); edge = em & ~(pe[:-2, 1:-1] & pe[2:, 1:-1] & pe[1:-1, :-2] & pe[1:-1, 2:])
    s[edge] = (160, 255, 170)
    Image.fromarray(s, "RGB").save(f"{OUT}/world_sensor_a01.png", optimize=True)
    print("academy range: big Earth")
if "a03" in sys.argv[1:]:
    sim_grid(Image.open(f"{OUT}/world_a03.png")).save(f"{OUT}/world_a03.png", optimize=True)
    g = np.zeros((1100, 1900, 4), np.uint8)
    Image.fromarray(g, "RGBA").save(f"{OUT}/neb_a03.png", optimize=True)   # no nebula in the sim
    print("command simulator: grid")

def jupiter_floor(img, sensor=False):
    """Jupiter filling the south of the Ganymede Vault: a huge banded limb, lit from the north-west."""
    a = np.array(img.convert("RGB")); H, W = a.shape[:2]
    cx, cy, r = W * 0.52, H + 1180, 1500
    yy, xx = np.mgrid[0:H, 0:W]
    dx, dy = (xx - cx) / r, (yy - cy) / r
    rr = dx * dx + dy * dy; m = rr <= 1
    pe = np.pad(m, 1); edge = m & ~(pe[:-2, 1:-1] & pe[2:, 1:-1] & pe[1:-1, :-2] & pe[1:-1, 2:])
    if sensor:
        a[m & ((xx + yy) % 6 == 0)] = (14, 48, 24); a[edge] = (160, 255, 170)
        return Image.fromarray(a, "RGB")
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    n = R.fbm(W, H, 5031, 90, 4); n2 = R.fbm(W, H, 5032, 26, 3)
    lat = (yy - cy) / r + dx * dx * 0.18
    band = 0.5 + 0.5 * np.sin(lat * 62 + (n - 0.5) * 3.4)
    lit = np.clip(0.16 + z * 0.8 - dx * 0.22, 0, 1)
    v = np.clip((band * 0.62 + n2 * 0.38) * lit * 1.25, 0, 1)
    R.quant(a, m, v, [(20, 10, 10), (48, 26, 20), (86, 50, 34), (128, 80, 52), (168, 116, 76), (202, 156, 110), (228, 196, 154)], ST["dither"])
    halo = (~m) & (rr < (1 + 14 / r) ** 2)
    a[halo & (BAYER[yy % 4, xx % 4] + 0.5 < (1 + 14 / r - np.sqrt(rr)) * r / 14)] = (150, 104, 70)
    a[edge] = (232, 200, 160)
    return Image.fromarray(a, "RGB")

if "c503" in sys.argv[1:]:
    jupiter_floor(Image.open(f"{OUT}/world_c503.png")).save(f"{OUT}/world_c503.png", optimize=True)
    jupiter_floor(Image.open(f"{OUT}/world_sensor_c503.png"), True).save(f"{OUT}/world_sensor_c503.png", optimize=True)
    print("Ganymede Vault: Jupiter")
