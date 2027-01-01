# How to check the Ojaküla study

[Study](README.md) · [Archive](ARCHIVES.md) · [Comparisons](COMPARISONS.md) · [Credits and reuse](rights/README.md)

## Rebuild from the archived samples

The calculations run locally without fetching data. Use a copy of the folder, since the scripts write the result tables, nine derived figures and the standalone HTML atlas into their respective directories. The historical composites, manually registered controls, source extracts and initial terrain components are retained inputs. Other archival images are available through the [source manifest](documents/sources.csv). That file includes remote identifiers, byte counts and SHA-256 values for the copies consulted.

The reference run used Python 3.12 on Linux, NumPy 2.6.0, SciPy 1.18.1, Shapely 2.2.0, Pillow 13.0.0, pyproj 3.8.0 and OpenCV 5.1.0. DejaVu Sans regular and bold are read from the Linux font directory unless `FONT_DIR` is set. Use the same libraries and fonts for byte-level comparison. Library and font versions may affect rounding and image encoding.

```sh
cd kunda-lost-buildings/research/woodland/investigation
sha256sum --check SHA256SUMS
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python reproduce.py
.venv/bin/python scripts/measure.py --rebuild
sha256sum --check SHA256SUMS
```

[reproduce.py](reproduce.py) runs the stages in dependency order. A clean run regenerated all 49 result files, nine analytical figures and the standalone field atlas from the checked-in inputs. The optional final step recomputes 32 triangulations from archived ground returns and checks the 2 mm numerical tolerance. This tolerance checks the calculation, not physical measurement accuracy.

## Spatial conventions

Coordinates for Estonia are L-EST97, EPSG:3301, given as easting then northing in metres. Latitude and longitude in [centres.csv](data/centres.csv) use WGS 84. Most grids have north at the top and east at the right. Bearings are degrees clockwise from **grid north**. A long-axis bearing can be reversed by 180° without changing its line. A low-bank bearing points towards one end. Finnish coordinates are ETRS-TM35FIN. Blank and NaN entries indicate unavailable or rejected measurements.

The dense scans use Estonian low-altitude ground points in April 2019 and April 2021. Most of the site is in [square 597640](https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=597640&andmetyyp=lidar_laz_tava&page_id=614), with 598640 covering the north and 597641 used for the eastern geological check. The lower-density comparison uses the 2018 and 2022 surveys. Earlier file years label sparse observations. Consult the national survey notes for [2008–11](https://geoportaal.maaruum.ee/est/ruumiandmed/korgusandmed/aerolaserskaneerimise-korguspunktid/als-i-ring-20082011-p396.html) and [2012–15](https://geoportaal.maaruum.ee/est/ruumiandmed/korgusandmed/aerolaserskaneerimise-korguspunktid/als-ii-ring-20122015-p626.html).

## From terrain to measurements

| Stage | Starting material and operation | Main outputs |
| --- | --- | --- |
| [Survey pairs](scripts/pairs.py) | The six single-year `belt*.csv` tables hold extracted components in E 640160–641000, N 6597550–6598840. Pair mutual nearest centres within 1.75 m. Filter size, depth, shape, rise and point support. Verify the three candidate lists. | [Threshold and area check](results/candidate-check.csv) |
| [Wider screen](scripts/screen.py) | Use 0.25 m grid windows and the earlier point samples around the 75 main matches. A T number is the index in the 0.22 m list. | [Centres](results/screen-centres.csv), [profiles](results/screen-measures.csv), [earlier points](results/screen-time.csv) |
| [Broad pits and G](scripts/measure.py) | Each array in `Kunda-ground.npz` uses east and north offsets from its named centre plus elevation. Remove a plane fitted in the 9–15 m ring with repeated outlier rejection. Interpolate onto a 0.10 m grid. The grid spacing is finer than the underlying observations. | [Sections](results/sections.csv), [bank directions](results/bank-main.csv), [sensitivity](results/bank-tests.csv) |
| [Bank and volume](scripts/earth.py) | Recompute relief and material balance in a larger window. Earth volume depends on the assumed original ground surface. | [Wide estimates](results/volume-wide.csv), [inner estimates](results/volume.csv) |
| [Narrow cuts](scripts/slotbanks.py) | Within 50 m of the convex outline of each group, test 5.5–12 m length, length at least twice the width and background range at most 0.80 m. Keep L1–L9 distinct from other T examples. | [Dimensions](results/slot-banks.csv), [stability](results/slot-stability.csv) |
| [Tracks](scripts/direction.py) | Find the closest point on the modern ETAK lines in [paths.geojson](data/paths.geojson). Compare grid bearings to the lowest bank sector and the local gradient. | [Individual bearings](results/path-fit.csv), [counts](results/path-summary.csv) |
| [Long profiles](scripts/ramp.py) | Sample a strip along the lower bank direction. Repeat for several widths and thresholds. Positive `near_minus_far` indicates a higher interior surface towards the low bank. | [Transects](results/ramps.csv), [main result](results/ramp-main.csv) |
| [Grouped profiles](scripts/axis_compare.py) | Repeat on 0.5 m reference terrain. For the reported slopes use radius 2, level 0.35 and subset `good`. Check the kept count. | [All decisions](results/axis-marks.csv), [aggregates](results/axis-groups.csv) |

For a main opening use rows in `results/sections.csv` with `threshold=0.2`. Length and width describe a fitted rectangle around the connected depression. Depth uses the fifth percentile of height, reducing sensitivity to a single deep point. The near-bottom outline uses depth minus 0.20 m. Rows at other thresholds test sensitivity. The preliminary [section table](data/sections.csv) is kept separately for provenance. For measurements reported here use [the final table](results/sections.csv).

### Comparing shapes

[compare.py](scripts/compare.py) samples 16 radial distances and 72 angles per feature. It weights samples by represented area, tests circular rotations in 5° steps and calculates correlation and root mean square error. The filtered 0.5 m patches use a difference of Gaussian surfaces, which suppresses gradients and alters apparent depths. Values from this step should only be compared within the same method. The median of all pairwise correlations is distinct from a median across sites. The [contrast tests](scripts/contrast.py) check circular symmetry, angular residuals, size and site weighting. The main 33 Sikonummi examples are the deeper subset of 55 candidates available to the longitudinal analysis.

The Finnish samples derive from National Land Survey of Finland laser data via [Paituli](https://www.nic.funet.fi/index/geodata/mml/laserkeilaus/2008_latest/). The 2011 Koverhar and Skogby tiles include K3443A1–A4, C2 and D1. Sikonummi uses 2008 L4143B2. The Lapland targets use 2016 W3334H4 and W4112B2, with W3333E3 from 2013 for the separate figure 3 area. Vehendi uses Estonian square 456626 in 2019 and 2023. [Estonian inventory details and tile IDs](data/eelis.csv) accompany 65 cropped arrays in `data/estonia/`. [Finnish survey targets](data/fikores.csv), [agricultural sites](data/fiagres.csv), [vehicle sites](data/vehicle.csv) and [alternative comparisons](data/alternatives.csv) identify other sample sets.

### Images, maps and viewing geometry

* [The flight diagram script](scripts/flight_index.py) converts EPSG:3301 to longitude and latitude, fits the four graticule ticks, then calculates signed distances to printed or modelled polygons. It checks all results against the archived plot table.
* [Early image registration](scripts/photo_controls.py) uses the roof centre and path junction for an approximate two-point similarity fit and a lower road control as a check. Adjacent exposures inherit controls through the saved image-to-image transforms. The 1980 matches use a historical mosaic as their reference. All pixel coordinates refer to the displayed JPEG orientation. The [source register](documents/sources.csv) provides full-frame links and digests. The 1941 and 1944 entries are index pages only.
* [Oblique alignment](scripts/oblique.py), [coastal profiles](scripts/coast.py), [Toolse comparisons](scripts/range_check.py), [earthwork G sections](scripts/trough.py) and [geological pond check](scripts/pond.py) address distinct hypotheses. The five marine targets and test heights are explicit in the scripts and tables. Present-day terrain is a proxy for the historical surface.
* [Field atlas builder](field/build.py) embeds the registered layer images, parcel boundary, feature geometry, Leaflet code and notes interface in one HTML file. The base registration is E 640200–641000, N 6597600–6598500. The archive stores the blank fieldwork tool. It contains no observations supplied by visitors.
* The [Treasure build](https://github.com/MisterBottom-png/channel4/blob/claude/clever-heisenberg-57gy0x/kunda-hunt/tools/woodland.py) uses the same registration for each of the four views and imports 29 feature labels from the results. Only the two track stops provide navigation.

## Scope of the archive

The study includes the reports, all delivered evidence plates, local point and raster extracts, comparison inputs, tabulated results, scripts, field tools, source list, archival references and interpretation. The full national laser tiles, complete manuscript collections, every original photo and transient working files are not mirrored. Follow the item register or the linked institutional catalogues for originals. Manual control selection, the initial component extraction and the interpretation of historical symbols cannot be independently regenerated by running the analysis scripts alone.
