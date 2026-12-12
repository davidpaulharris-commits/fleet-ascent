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
}
base_neb = list(ST["neb"])
mp = os.path.join(OUT, "meta.json"); meta = json.load(open(mp))
for MAP in [m for m in MAPS if m["id"] in sys.argv[1:]]:
    ST["neb"] = NEBPAL.get(MAP["id"], base_neb)
    exec(src[src.index('    WW, WH = MAP["world"]["w"], MAP["world"]["h"]'):src.index('    print("map", mid')].replace("\n    ", "\n")[4:])
    meta["maps"][mid] = {"planets": pl, "stars": TWINKLE}
    print("map", mid)
json.dump(meta, open(mp, "w"))
