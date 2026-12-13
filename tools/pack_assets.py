"""Pack the game art into ONE file, src/assets/art.json, so the repo stays small enough to drag into GitHub.

Every PNG in art_build/ (written by gen_assets.py, badges.py, logos.py, menu_art.py) becomes a data URI.
Images already in art.json that aren't in art_build/ are kept, so you can regenerate just part of the art.
art_build/meta.json (sprite sizes, map star lists) is merged in as "meta".

    python3 tools/gen_assets.py && python3 tools/pack_assets.py
"""
import base64, json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = os.path.join(ROOT, "art_build")
DST = os.path.join(ROOT, "src", "assets", "art.json")
os.makedirs(os.path.dirname(DST), exist_ok=True)
pack = json.load(open(DST)) if os.path.exists(DST) else {"meta": {}, "images": {}}
n = 0
for f in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    p = os.path.join(SRC, f)
    if f.endswith(".png"):
        pack["images"][f[:-4]] = "data:image/png;base64," + base64.b64encode(open(p, "rb").read()).decode()
        n += 1
    elif f == "meta.json":
        pack["meta"] = json.load(open(p))
pack["images"] = dict(sorted(pack["images"].items()))
with open(DST, "w") as fh:
    json.dump(pack, fh, separators=(",", ":"))
print(f"packed {n} images ({len(pack['images'])} total) into src/assets/art.json, {os.path.getsize(DST) // 1024} KB")
