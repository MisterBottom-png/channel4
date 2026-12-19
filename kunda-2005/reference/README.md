# Kunda in June 2005  /  Mäe 20 and the next building

Open out/Mae20-June2005.html in an up-to-date web browser. It works offline. The starting view faces the rear swing. Use Compare for the photograph slider, 2005 photos for the originals and Overlay to show the two later laser samples. Select the courtyard to see the separate rug frames. The GLB in out/ is a metre-scale, Y-up export with the default stair choice.

Give Codex the ZIP and use the starter instruction on page 12 for Mäe 16, changing the ID and address as needed. Read Kunda-2005-Codex.md for the reconstruction procedure and Kunda-2005-Codex.pdf for the illustrated edition. Both are at the root of the finished pack. Model inputs are in model.json. The paths in the guide are relative to this directory.

## Start a different building

Use a fresh destination folder. The three unreviewed examples are generated outputs. The reviewed example H0364 includes 24 worked entries in evidence.csv. The generator produces research material only. It never writes a replacement GLB for another building.

    python prepare_building.py --check
    python prepare_building.py --find "Mäe tn 16"
    python prepare_building.py H0409 --out cases/H0409

The town subset contains 977 historical polygons and 224 unmatched later shapes. Preserve the existing review and exclusion decisions. Read town/database/Fields.md before using the data. Use Pillow for the aerial crop or add --no-aerial to omit it. The crop has an EPSG 3301 world file. The 5 m grid serves as neighbourhood context.

## Reproduce the reference

Run from the extracted root. Python 3.12 and the listed dependencies were used. A network connection is only needed to obtain missing packages. Use a copy of the kit when rebuilding. Run sha256sum -c SHA256SUMS.txt before changing anything on systems with GNU coreutils.

    python -m pip install -r requirements.txt
    python analysis/terrain_fit.py
    python analysis/camera_fit.py
    python check.py
    python main.py
    python validate_model.py

Set MAE20_FONT to the path to DejaVu Sans Bold if it is outside the standard Linux fonts directory. Other fonts, JPEG libraries or versions may affect the byte comparison. The validators check this particular edition. If you change the design, update its evidence manifest and tests.

The interactive work/full.glb contains the alternate Four_1 through Four_4 stairs and Drying_lines. Hide these five nodes for the default. Show Four_1 through Four_4 and hide South_1 through South_4 to inspect four risers. The GLB in out/ already excludes alternatives. main.py recreates both files.

## Source and model map

- geom.py constructs and exports the glTF. materials.py generates textures. block.py builds the elevations and roof. entry.py implements eight approaches. land.py, extras.py and frames.py define ground, kerbs, vehicles, planting and courtyard fixtures. swing.py builds the rear frame. context.py makes approximate distant buildings only for one comparison render.
- work/site.npz contains the terrain and terrain.csv lists grid samples. analysis/terrain_fit.py recomputes the grid from four class-filtered crops. analysis/camera_fit.py uses local samples and selected photograph points. The swing-year NPY columns are local X, local Z, absolute height, class, intensity and height relative to the median of five nearest classified ground points. It writes analysis/swing-recalculated.csv. The original 27 rows are in analysis/swing-returns.csv.
- work/las2019.bin and work/las2021.bin are display samples. Interpret little-endian signed int16 XYZ triples at 0.002 m per unit. They retain the recorded heights. work/profile.json has entrance strips with half-width 0.53 m. Each pair is distance along negative Z from the centreline and aligned survey level.
- data/locations.geojson stores WGS84 positions of the model envelope, eight stair feet and three frames. data/balconies.csv describes the 30 courtyard fronts. Source URLs and the original evidence years are in sources/sources.json and town/reference. Files under camera/ record earlier viewpoint calculations. They are supplemental working notes and are outside the build.
- The model ends within the courtyard. Koidu blocks appear as simple context in the matched rear photograph render. Publication of other people's photographs may require separate permission.

## Optional render and viewer rebuild

The included JPEGs are sufficient to rebundle the unchanged fixed views. After geometric changes rerender the affected views in Blender 4.3. Never present an old comparison plate as a new render.

    python context.py
    blender -b --python render.py -- out/Mae20-Rear-2005.glb 1458 40 oct swingHero swingLow swingWide match western entrance frame westframe court low street site back
    blender -b --python render.py -- out/Mae20-Rear-2005.glb 864 38 close

Recover the six credited photos from the included HTML before replacing it. The web bundle reads work/app.js and work/ui.html. Preserve the separate Three.js licence. The following commands need npm access for the first install.

    python extract_references.py
    npm install --prefix work three@0.171.0 esbuild@0.28.2
    python bundle.py

## Credits

KÜ Kunda Mäe 20, archived photographs, maintenance history and annual reports. Termoproff OÜ, 2012 energy audit. Ehitisregister, EHR 108004494. Maa- ja Ruumiamet, Republic of Estonia Land and Spatial Development Board, historical orthophoto, base mapping, laser and later building data. See sources/Maa-2025-licence.pdf for terms and town/reference for dataset context. No additional image rights are granted. Reconstruction choices and local recollections are labelled separately from historical observations.
