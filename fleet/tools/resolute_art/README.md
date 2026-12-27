# Operation Resolute art (v1.0.0)

The scripts that drew the v1.0.0 ships, crest, icons, story bridge and Fleets pictures into `src/assets/art.json`.
They are kept as a record: file paths inside point at the machine they were made on, so change those before running one.

- `ships.py` -> `ships2.py` -> `ships3.py`: hull definitions (each builds on the last; `ships3.py` is current). Same part format as `tools/render.py`.
- `sides.py`: side views, including the Resolute's Keel profile.
- `swap3.py`: puts the ships into art.json and repaints the logo crest.
- `pics4.py`, `pics5.py`, `pics6.py`: Kharr capital ships, the Wildfire, and the Archives pictures.
- `icons7.py`: build-menu icons.

**Do not run `tools/gen_assets.py` over the UESC or Kharr ships**: it still holds the pre-1.0 designs and would bring them back.
