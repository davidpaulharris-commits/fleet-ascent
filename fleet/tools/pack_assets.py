"""Pack the game art into ONE file, src/assets/art.json, so the repo stays small enough to drag into GitHub.

Every PNG in art_build/ (written by gen_assets.py, badges.py, logos.py, menu_art.py, story_art.py, campaign_maps.py)
becomes a data URI. Images already in art.json that aren't in art_build/ are kept, so you can regenerate just part of the art.
art_build/meta.json (sprite sizes, map star lists) is merged in as "meta".

Each image is stored as the smallest lossless PNG we can make: pixel art almost always has 256 colours or fewer,
so it is re-encoded as an 8-bit palette PNG (with per-colour alpha) when that is smaller. Pixels are checked to be identical.

    python3 tools/gen_assets.py && python3 tools/pack_assets.py
    python3 tools/pack_assets.py --repack     # re-optimise every image already in art.json
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "art_build")
DST = os.path.join(ROOT, "src", "assets", "art.json")


def smallest_png(raw: bytes) -> bytes:
    """Return the smaller of the original PNG and an exact 8-bit palette version of it."""
    im = Image.open(io.BytesIO(raw)); im.load()
    rgba = im.convert("RGBA")
    a = np.asarray(rgba)
    flat = a.reshape(-1, 4).view(np.uint32).ravel()
    cols, inv = np.unique(flat, return_inverse=True)
    if len(cols) > 256:
        return raw
    pal = cols.view(np.uint8).reshape(-1, 4)
    p = Image.fromarray(inv.reshape(a.shape[:2]).astype(np.uint8), "P")
    p.putpalette(pal[:, :3].ravel().tolist())
    opaque = bool((pal[:, 3] == 255).all())
    buf = io.BytesIO()
    if opaque:
        p.save(buf, "PNG", optimize=True)
    else:
        p.save(buf, "PNG", optimize=True, transparency=bytes(pal[:, 3].tolist()))
    out = buf.getvalue()
    chk = np.asarray(Image.open(io.BytesIO(out)).convert("RGBA"))
    same = (chk == a) if not opaque else (chk[..., :3] == a[..., :3])
    if not same.all():
        return raw
    return out if len(out) < len(raw) else raw


def uri(raw: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(smallest_png(raw)).decode()


if __name__ == "__main__":
    os.makedirs(os.path.dirname(DST), exist_ok=True)
    pack = json.load(open(DST)) if os.path.exists(DST) else {"meta": {}, "images": {}}
    before = os.path.getsize(DST) if os.path.exists(DST) else 0
    n = 0
    if "--repack" in sys.argv:
        for k, v in pack["images"].items():
            pack["images"][k] = uri(base64.b64decode(v.split(",", 1)[1]))
    for f in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
        p = os.path.join(SRC, f)
        if f.endswith(".png"):
            pack["images"][f[:-4]] = uri(open(p, "rb").read())
            n += 1
        elif f == "meta.json":
            pack["meta"] = json.load(open(p))
    pack["images"] = dict(sorted(pack["images"].items()))
    with open(DST, "w") as fh:
        json.dump(pack, fh, separators=(",", ":"))
    print(f"packed {n} images ({len(pack['images'])} total) into src/assets/art.json, {before // 1024} KB -> {os.path.getsize(DST) // 1024} KB")
