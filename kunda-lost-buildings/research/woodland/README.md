# The woodland west of Kunda

[Live atlas](https://building.kunda.vitautas.eu/) · [Map source and offline builds](../../README.md) · [Earlier atlas research](../)

## [Field visit, N3 comparisons and 1944 archive findings](studies/README.md)

[Все восемь исследований](studies/README.md) · [Report in Russian](studies/113-690/Kunda-113-690.pdf) · [Map with 16 labelled hollows](studies/113-690/Kunda-16.jpg) · [GIS layers](studies/113-690/gis/)

[Koverhar 42 and the anti-aircraft hypothesis](studies/rh24-43/comparison/README.md) · [Seven registered wartime maps and the search for RH 24-43/106 and /107](studies/rh24-43/README.md)

The follow-up studies include field observations, two comparisons of N3, the signed 5 May terrain assessment with both overlays, and documents about engineer staff 690. They distinguish evidence for troops in the area from evidence for individual shelters. The date and function of the pits remain open. The field photographs do not have confirmed coordinates.

## [Baseline investigation and field atlas](investigation/README.md)

[North on Treasure](https://treasure.vitautas.eu/#ojakyla-camp) · [South on Treasure](https://treasure.vitautas.eu/#ojakyla-south) · [Archive evidence](investigation/ARCHIVES.md) · [International comparison](investigation/COMPARISONS.md) · [Data and methods](investigation/METHODS.md)

**Two groups of earthworks are visible near Ojaküla. Their date and use remain unknown.** The investigation covers nine broad northern pits, nine narrow cuts, six southern pits and a separate long cut on private land. The two groups show different patterns. The current evidence cannot establish a military camp, an army or a date.

[![The two groups in the Toolse woods](investigation/figures/Kunda-two-groups.jpg)](investigation/figures/Kunda-two-groups.jpg)

The reports below record earlier stages of the work. Use the [baseline survey](investigation/README.md) for the broad inventory and the [later studies](studies/README.md) for the field visit and revised wartime evidence. In particular, the orienteering sheets cover the northern pits. The early work focused on [the southern group](figures/Kunda-woodland.png).

## Evidence

| Report | Supporting material |
| --- | --- |
| [Two groups, 2019 and 2021](investigation/README.md) | [Standalone atlas](investigation/field/Kunda-field-atlas.html) · [Field guide](investigation/field/Kunda-field-map.pdf) · [Figures](investigation/figures/) |
| [July 1941 search](reports/Kunda-July-1941.pdf) | [Five flight diagrams and projections](investigation/ARCHIVES.md) · [Unsent checklist](investigation/Archive-priorities.txt) |
| [Soviet records](reports/Kunda-Soviet-records.pdf) | [German naval files and imagery register](investigation/documents/) |
| [International report](international/Kunda-international.pdf) | [Data and calculation](international/README.md) · [Expanded comparison](investigation/COMPARISONS.md) |
| [Wartime maps, unit diaries and flight plots](reports/Kunda-archive-report.pdf) | [Original images and catalogue extracts](sources/) |
| [Search for the 26 June 1944 flight and prior discoveries](reports/Kunda-1944-search.pdf) | [Flight diagram](sources/m1765-306-00110.jpg) · [Unsent archive request](Kunda-photo-request.txt) |
| [Soviet photographs from 1951, 1968 and 1990](reports/Kunda-aerial-evidence.pdf) | [Comparison](figures/Kunda-aerial-comparison.png) · [Control points](Kunda-photo-alignment.csv) |
| [Testing the dugout hypothesis in two scans](reports/Kunda-dugout-test.pdf) | [Six pits](figures/six.png) · [Cut G](figures/cutG.png) |
| [Seven Estonian comparison sites](reports/Kunda-Estonian-comparison.pdf) | [Visual comparison](figures/Kunda-reference-scans.png) · [Measurements](Kunda-Estonia-measurements.csv) · [Data and code ZIP](Kunda-comparison-data.zip) |

The comparison includes 55 reference depressions. Site designations come from [EELIS inventory records](analysis/inventory.geojson), often local testimony. Individual pits have varying identification confidence. Shape correlations are not probabilities. Kunda sample 7 is G, excluded from the A–F target set. The earlier bank study uses a fitted ground plane. The later comparison uses filtered local relief, so depths are not interchangeable.

## Sources and gaps

* [NARA flight index](https://catalog.archives.gov/id/46707862) supplies the five selected M1765 roll 306 diagrams. The [GX 4129 SD print record](https://catalog.archives.gov/id/175796111) is the lead for frame 182. The June plot puts the woods near the edge. No actual 1944 exposure was obtained. No archive enquiry was sent.
* NARA [254th Division](https://catalog.archives.gov/id/347357664?objectPage=944) images k944–945 and [291st Division](https://catalog.archives.gov/id/347516275?objectPage=183) images d183 and d185 document regional events.
* [Fotoladu](https://fotoladu.maaruum.ee/) supplied the first three raw aerial frames. File numbers match archive IDs in the alignment CSV. The 1990 frame is rotated clockwise for the measurements. The dark marks in 1968 are ambiguous.
* [NCAP](https://airphotofinder.ncap.org/map) supplied the 59N026E footprint catalogue. [Luftfoto](https://www.luftfoto.ru/lk/search_zdj2.html?lang=EN) yielded no indexed coverage. [Kunda–Tigapõllu 9210](https://app.orienteerumine.ee/kaart/db/kaart/9210.gif) and [2003017](https://app.orienteerumine.ee/kaart/db/kaart/2003017.gif) cover the northern sites and stop short of A–G. See [the registered comparison](investigation/figures/Kunda-1992-map-check.jpg).
* Regional EELIS forest heritage and protected monument extracts cover EPSG:3301 bounds 636000,6593800 to 645500,6602000. Neither identified the cluster. Absence from the public layers does not rule out prior local knowledge.
* Maa- ja Ruumiamet supplied the historical map images and laser data. The ZIP lists original survey tiles. [Kunda tile 597640](https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=597640&andmetyyp=lidar_laz_tava&page_id=614) covers the study area. The repository keeps the classified ground returns used for the comparison. Full regional LAZ tiles remain at the source. Source material retains its original attribution and terms.

## Reproduce the results

Run from this directory using Python 3 with NumPy, SciPy, Pillow and pyproj. Use a fresh output directory. The supplied ZIP lets you skip triangulation by extracting its grids into that directory.

```sh
study="$PWD"
mkdir -p results
cd results
python3 "$study/analysis/grids.py"
python3 "$study/analysis/compare.py" > comparison.txt
diff "$study/analysis/expected.txt" comparison.txt
python3 "$study/analysis/density.py"
python3 "$study/analysis/banks.py"
python3 "$study/analysis/flight_plot.py"
python3 "$study/analysis/aerial_alignment.py"
```

Ground point arrays contain x, y and z in metres. Kunda wood files use offsets from E 640000 and N 6590000. Their numbers denote 2012, 2018, 2022 and 2024. Reference site files use offsets from the nearest whole metre of each inventory point. Grid centres, site IDs, scores and CSV fields are documented in the ZIP README.

From the atlas directory, run the two standalone build commands in its README and verify with `sha256sum -c research/woodland/offline.sha256`. Both offline maps can be rebuilt exactly from the tracked site assets.
