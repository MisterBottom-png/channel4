# Kunda atlas checks

## Map dates

The [historical WMS](https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetCapabilities)
lists publication ranges for whole series. For the local sheets I queried
GetFeatureInfo on the corresponding metadata layers in EPSG:3301. The
request frame was 640500,6595500,646500,6601700 at 600 × 620 pixels.

| Metadata layer | Pixel x,y | Sheet | Year |
| --- | --- | --- | --- |
| kolmeverstakaart_info | 270,210 and 255,495 | III-6 | 1867 |
| ew_25T_info | 270,210 | II-37 | 1930 |
| ew_25T_info | 255,495 | III-37 | 1931 |

The one-verst and Soviet metadata queries returned no feature at the sampled
positions. Their labels and the date of the 1990s aerial photography follow
the earlier project research. The WMS groups the latter as 1994–2000.
The three-verst map is useful for roads and settlements. Its symbols cannot
determine precise building footprints.

## Cross-checks

* **Elias chapel.** The [parish account](https://e-kirik.eelk.ee/2022/koguduse-lugu-kunda-kogudus/)
  explicitly gives 23 December 1918 and describes foundations cut by a trench.
  The wartime sources collected in warfire.json also give 1918. The 1914 date
  remains in the original civic notes. Accounts differ about the cause.
* **Old station.** The indexed text of [Postimees, 7 September 1938, p. 3](https://dea.digar.ee/cgi-bin/dea?a=is&oid=postimeesew19380907&type=staticpdf#page=3)
  describes the cooperative shop and baggage room under the same roof. It
  reports a partial rescue. The 1939 station is a separate location.
* **Cinema.** EHR 108004456 (kino, first use 1965) and 120273031 (shop,
  first use 2005) share Kasemäe 12. The retailer [lists that address](https://grossitoidukaubad.ee/kauplused/).
  The July 2003 demolition report in recent.json and the aerial change support
  the identification despite the cinema's register status. The pin follows the
  1996 building, not the larger replacement footprint.
* **Schools.** The [school garden history, p. 35](https://viruinstituut.ee/wp-content/uploads/2018/03/Uurimist%C3%B6%C3%B6de-kokkuv%C3%B5tted-2017.pdf#page=35)
  distinguishes Rahvamaja and Kasemäe streets. The 1978 school symbol, the
  parcel and the 1996 photograph identify the old complex. Its disappearance
  is bracketed by the 1996 and 2012 imagery. EHR 108004411 gives first use
  in 1962 for the newer school at Kasemäe 22.
* **Department store.** [Punane Täht, 19 June 1962, p. 3](https://www.etera.ee/api/oai2/download/104255.pdf#page=3)
  reports the opening. The Koidu 9 marker is a tentative link to the
  registered department store, not an address stated by the newspaper.
* **Jõe 3 and Ehitajate 1b.** Both roofs are visible in 2012 and absent
  in 2022. This agrees with the 2018–2022 change in classified laser returns.
  In both cases the register still described an existing structure.

The laser tables use the checked-in lidar_confirmed.json measurements.
The extraction uses a 1 m grid, class 6 returns over 1.8 m and morphological
closing. Coverage is the share of the candidate mask with a building signal.
Heights are the 90th percentile of positive cell maxima. A survey gap
is distinct from a measured zero. Changes may reflect temporary structures
or classification differences. No field inspection was performed.

## Bare-earth review

The local relief layer uses the four Maa- ja Ruumiamet 1 m terrain sheets
64943, 64944, 74041 and 74042. Subtracting a Gaussian-smoothed surface
(7 m sigma) from a lightly smoothed one (0.7 m sigma) emphasises short
changes in height. Colours saturate at ±1 m. Slopes, banks, interpolation
and misclassified objects also produce strong signals.

The automated screen found 1,725 candidate locations. This is a count of
shapes, not structures. It searched for compact contours at ±0.18, 0.45
and 0.95 m, screened out known building locations and nearby atlas records,
and suppressed nearby repeats. I visually checked a subset against older
relief, topographic maps and available photographs. Examples rejected
include the mapped basins at the treatment site, the middle of a
roundabout, obvious ditch segments, and repeated lips of the same quarry.
Two additional wall-like outlines were traced by inspection near detected
depressions. The 29 published interpretations are in terrain_review.json.
The 1978 sheet and modern state map are context, not proof of absence.
No use, construction date or excavation depth is assigned from relief.

Measurements in data/terrain.json compare medians in a 3 m radius and
a concentric 12–18 m ring. Two elevation models can share input flights.
The separate LAZ measurements use class 2 ground returns, with at least
4 centre and 30 ring points per flight. The files used are listed per
record. The 75 usable site/flight comparisons include 28 locations with
two or more flights. The square rise at E 641788 has only one qualifying
flight. Agreement between flights supports a terrain difference, not
a particular interpretation. For example, the middle bay at E 645079
is about 1.1–1.2 m below the ring in 2012, 2018 and 2022. The ring may
include banks, adjacent pits or roads.

### Regeneration

Use the input folder from the relief build. Add the four
`_dem_1m_2017-2020.tif` sheets and the classified flights below, available
from the same geoportal as the ground models. Each LAZ file is named
`<square>_<year>_<type>.laz`.

* 2012_tava and 2024_mets for 598645, 599643, 597644, 598644,
  598643, 597640, 599642 and 598642.
* 2018_tava and 2022_tava for those eight squares plus 597645, 599644,
  599640, 596643, 598640, 599641, 596641 and 598641.

Run the commands below from the project directory with NumPy, OpenCV,
SciPy, rasterio, laspy, lazrs, Pillow and pyproj available.
The screen uses the existing catalogue as an exclusion mask and ignores
terrain pins. Review candidate matches again if source grids change.

```sh
python3 tools/terrain.py MAPDIR
python3 tools/point_checks.py MAPDIR
python3 tools/make_tiles.py MAPDIR site/tiles local
python3 tools/build_places.py
```
