# Lost buildings of Kunda

## Kunda in the Second World War

[Open the wartime walking map](https://treasure.vitautas.eu/) · [Search the WWII archive](https://treasure.vitautas.eu/#archive) · [Research guide and sources](research/README.md)

The archive connects the building records to wartime diaries, newspapers, testimony, photographs and map sheets. It includes events with no reliable address and keeps the Ojaküla earthworks undated.

## Woodland investigation

[Все исследования Оякюла на русском](research/woodland/studies/README.md) · [113th Regiment and engineer staff 690, PDF](research/woodland/studies/113-690/Kunda-113-690.pdf) · [Annotated map](research/woodland/studies/113-690/Kunda-16.jpg)

The May 1944 records name Ojaküla and place a divisional reserve in the area. The [seven follow-up studies](research/woodland/studies/README.md) compare the historical maps with the two LiDAR surveys and document the field observations. No reviewed plan identifies the individual pits as military shelters.

[Read the complete research archive](research/woodland/README.md) for the two Ojaküla groups, wartime records, aerial photographs, LiDAR, international comparisons and reproducible measurements. [Open the baseline field study](research/woodland/investigation/README.md) or use the [Treasure walking map](https://treasure.vitautas.eu/#ojakyla-camp).

## Running the map

Serve the checked-in site from this directory with
`python3 -m http.server 8000 --directory site --bind 127.0.0.1` and visit
http://127.0.0.1:8000/. No build step or API key is needed.
To make a portable HTML copy with embedded data, Leaflet and map images, run
`python3 tools/standalone.py Kunda.html`. The external photo and source links
need internet access. Fonts fall back to local typefaces offline.

## Reading the map

The catalogue covers the 6 × 6.2 km map frame in L-EST97 (EPSG:3301).
It includes historic sites as well as buildings. Counts refer to records.
Some records cover a complex, and several may refer to a single site.
The map uses the source positions and the team's [map readings](research/map_reading.md).
Unlocated accounts and records outside the map remain in the research folder.
Names, site descriptions and photo links come from the research files.
Camera locations alone do not establish building locations.

The timeline is approximate. It uses construction, first-use or observation
years and dated losses, including ranges and estimates. A site may have had
several buildings. The colour reflects the recorded condition today.
Use **All years** for undated finds. The earliest maps postdate the earliest
records. The 1959 and 1996 aerial surveys cover only part of the frame.
The latest town photograph uses 2024 imagery in the gaps.

## Updating the catalogue

Run `python3 tools/build_places.py` with pyproj installed. Keep research arrays
in their original order. The script uses file names and zero-based indices for
stable links, location corrections and related accounts. Check these references
when changing the research. The script uses current ETAK ruins, foundations
and cellars, confirmed scan candidates and a manually reviewed subset of 1978
symbols. Removal from ETAK alone does not establish demolition.

## Map imagery

Maps, orthophotos, elevation data and historical sheets are from Maa- ja
Ruumiamet, Estonia. The checked-in tiles use the frame in `tools/make_tiles.py`.
For a refresh use `tools/wms.py` with that frame, the layer names below and
the filenames in `make_tiles.py`.

- WMS `alus` supplies `pohi_vr2` at 1 m.
- WMS `ajalooline` supplies `of2025asulad`, `of2024mets`, `of1994-2000_2k`
  and `nltopo_c63_10T` at 1 m, plus `ew_25T` and `yheverstakaart` at 2 m.
- Use `tools/tms.py` with https://fotoladu.maaruum.ee/data/tms/aerofotod/GK/1959
  at zoom 11 for `aero1959.jpg`.
- Use `tools/relief.py` with the four 1 m DTM sheets listed in
  `tools/get_lidar.py` to produce `relief_vat.png`.

Run `python3 tools/make_tiles.py MAPDIR site/tiles` with Pillow, NumPy and
OpenCV installed. The relief tool also needs rasterio and SciPy. Leaflet
1.9.4 is distributed under the [BSD license](site/vendor/LICENSE).

## Evidence and comparisons

The evidence menu includes a separate searchable collection of accounts with
no reliable coordinates. Some refer to a wider area or overlap other records.
The catalogue builder keeps them off the map. A place can have both register
evidence and a scan table. The scan filter includes all 50 observations,
including those matched to a written history. See [field notes](research/atlas-checks.md).

The detail panel shows the same 160 m square in two surveys. For the portable
version on lower-memory devices, run
`python3 tools/standalone.py Kunda-mobile.html --compact`. It includes all
records and layers and limits native imagery to 2 m per pixel or coarser.

Additional historical WMS inputs for the tile builder are `of2012aero` and
`of2022aero` at 1 m and `kolmeverstakaart_alt` at 4 m, each saved as JPEG.
Use the alternate three-verst layer at this resolution. The standard layer
returns a blank image when requested beyond its supported scale.
