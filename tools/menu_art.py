"""Backdrop pieces for the main-menu mockup: nebula field, Jupiter, Europa."""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
from logos import backdrop, hx, BAY, disc
OUT = "/home/claude/menu"
os.makedirs(OUT, exist_ok=True)

Image.fromarray(backdrop(480, 300, 31, ("#120a2a", "#1e1044", "#2e1a58")), "RGB").save(f"{OUT}/menu_nebula.png")

def giant(r, seed=11):
    S = 2 * r + 4
    yy, xx = np.mgrid[0:S, 0:S]
    c = S / 2
    dx, dy = (xx + 0.5 - c) / r, (yy + 0.5 - c) / r
    rr = dx * dx + dy * dy
    m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.75, -0.35, 0.56]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    n = R.fbm(S, S, seed, 22, 4)
    lat = dy * 7 + n * 1.6 + np.sin(dx * 3 + dy * 9) * 0.15
    band = np.floor(lat % 4).astype(int)
    pal = np.array([hx("#f4e2bc"), hx("#c98a52"), hx("#e8b67a"), hx("#a8673a")])
    col = pal[band].astype(float)
    shade = np.clip(lit * 1.25, 0, 1)
    th = (BAY[yy % 4, xx % 4] - 0.5) * 0.18
    out = col.copy()
    out[shade + th < 0.55] *= 0.78
    out[shade + th < 0.32] = hx("#4a2a22")
    out[shade + th < 0.14] = hx("#1c1020")
    spot = ((dx - 0.25) / 0.2) ** 2 + ((dy - 0.32) / 0.11) ** 2 < 1
    out[spot & m & (shade > 0.3)] = hx("#d8643a")
    out[spot & m & (shade > 0.3) & (((dx - 0.25) / 0.2) ** 2 + ((dy - 0.32) / 0.11) ** 2 < 0.35)] = hx("#f09a6a")
    a = np.zeros((S, S, 4), np.uint8)
    a[..., :3] = out.astype(np.uint8)
    a[..., 3] = m * 255
    p = np.pad(m, 1)
    edge = m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    a[edge & (lit > 0.25)] = [255, 236, 200, 255]
    return Image.fromarray(a, "RGBA")

giant(120).save(f"{OUT}/menu_jupiter.png")

def icy(r, seed=5):
    S = 2 * r + 2
    yy, xx = np.mgrid[0:S, 0:S]
    c = S / 2
    dx, dy = (xx + 0.5 - c) / r, (yy + 0.5 - c) / r
    rr = dx * dx + dy * dy
    m = rr <= 1
    z = np.sqrt(np.clip(1 - rr, 0, 1))
    L = np.array([-0.75, -0.35, 0.56]); L /= np.linalg.norm(L)
    lit = np.clip(dx * L[0] + dy * L[1] + z * L[2], 0, 1)
    ramp = [hx(h) for h in ("#141428", "#3a4a6a", "#8aa0c0", "#d8e4f0", "#ffffff")]
    a = np.zeros((S, S, 4), np.uint8)
    sub = a[..., :3].copy()
    R.quant(sub, m, lit, ramp, 0.9)
    n = R.fbm(S, S, seed, 6, 2)
    crack = m & (np.abs(n - 0.5) < 0.03) & (lit > 0.35)
    sub[crack] = hx("#b0705a")
    a[..., :3] = sub
    a[..., 3] = m * 255
    return Image.fromarray(a, "RGBA")

icy(14).save(f"{OUT}/menu_europa.png")
print("ok")
