"""Pack the recorded sound effects into ONE file, src/assets/sfx.json (name -> data URL), so the repo stays small.
Put new or replaced effects in tools/sfx_src/ as .mp3 (mono, ~96 kbps), run `python3 tools/pack_sfx.py`, and map
them to sound names in src/audio/audio.ts (SAMPLES). Effects already in sfx.json and not in sfx_src are kept."""
import base64, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "sfx_src")
DST = os.path.join(ROOT, "src", "assets", "sfx.json")
pack = json.load(open(DST)) if os.path.exists(DST) else {}
for f in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    if f.endswith(".mp3"):
        pack[f[:-4]] = "data:audio/mpeg;base64," + base64.b64encode(open(os.path.join(SRC, f), "rb").read()).decode()
json.dump(pack, open(DST, "w"))
print(f"packed {len(pack)} effects into src/assets/sfx.json, {os.path.getsize(DST) // 1024} KB")
