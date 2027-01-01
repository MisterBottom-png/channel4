# The German maps over Kunda

[Open the 1942 sheet](https://treasure.vitautas.eu/#map-1942) · [Open the 1944 sheets](https://treasure.vitautas.eu/#map-1944) · [Explore the records](https://treasure.vitautas.eu/#archive)

These are four wartime **printed map extracts** registered against the modern walking grid. The ink records what the cartographer chose to include. An edition date says when the map appeared. Roads and buildings may have been copied from much earlier surveys. These sheets cannot show individual pits reliably.

| Edition | Sheet and source | What is in this extract |
| --- | --- | --- |
| 1942 | [Ostland O-35-18 Kunda, Generalstab des Heeres, 1∶100,000](https://www.digar.ee/viewer/et/nlib-digar:384915) · National Library of Estonia, 115642 | Town, port, manor and the eastern approaches. The lower margin lists Russian and Estonian base maps from before the war. The western edge cuts off Ojaküla. |
| 1944 | [O-35-17-B Karepa](https://igrek.amzp.pl/details.php?id=11847921) · Deutsche Heereskarte, Berkeley collection C052570373 via Mapster | Toolse, the coast and the north edge of the forest |
| 1944 | [O-35-17-D Wesenberg](https://www.digar.ee/viewer/et/nlib-digar:408669) · National Library of Estonia, 127894 | Selja, Tigapõllu and Ojaküla near the top of the sheet |
| 1944 | [O-35-18-A/B Kunda](https://kaardid.ra.ee/index.php/et/map/view?id=69383) · Rahvusarhiiv, EAA.2072.10.374 | Harbour, Lontova and the northern edge of town |

All three 1944 extracts are at 1∶50,000. The south-east quadrant below the Kunda sheet stays on the modern map. Select 1942 to see the older view of those streets. The gaps and neatlines in the extracts are intentional. The original walking animation still uses Estonia’s pre-war maps.

## Registration and limits

The four maps meet or cross the meridian at 26°30′ E. The three 1944 sheets meet at latitude 59°30′ N. Each projected overlay uses a separate affine fit to the printed kilometre grid. The source datum is uncertain. We use relative grid steps, a local Gauss–Krüger approximation (EPSG 28405) and a geographic tie at the common intersection to transform into L-EST97 (EPSG 3301). On the 1942 map the tie on the western edge is interpolated. Pixel coordinates, cut lines, source hashes and calculations are in [the build script](../tools/wartime_sheets.py).

| Sheet | Grid fit RMS | Separate landmark checks, rounded to the nearest metre |
| --- | ---: | --- |
| Kunda 1942 | 17 m | Lontova bridge 23 m, manor bridge 21 m |
| Karepa | 10 m | Toolse castle 11 m |
| Wesenberg | 10 m | Selja road at the Toolse 149 m, upstream crossing 98 m |
| Kunda 1944 | 5 m | Lontova bridge 56 m |

A small grid residual describes how well a printed grid fits a plane. The landmark checks compare visible marks with independently mapped places. They also reflect changes to roads, the choice of crossing, symbol size and draughtsmanship. The largest observed discrepancy is no upper bound elsewhere. A 6 m hollow would be 0.12 mm wide at 1∶50,000.

The 254th Division diary gives a distance west of Kunda without naming the river. The road crossing on the Toolse is a geographical candidate. The map alone could never identify which bridge the soldiers meant. The 1941 and 1944 flight plots in the research are index diagrams. None of these maps is a wartime aerial photograph.

## Rebuilding the overlays

Use the linked archives for the original scans. Extract the single embedded JPEG from each DIGAR PDF with `pdfimages -j`, using `ost42` and `Wesenberg` as the respective prefixes. Save the [Berkeley scan](http://maps.mapywig.org/m/German_maps/series/050K_WWII_UdSSR_x1/Ostland_50K_O-35-17-B_Karepa_II.1944_uniberk_C052570373.jpg) as `karepa.jpg` and the Rahvusarhiiv viewer image as `kunda44.jpg` (the 5000 × 5642 rendition at quality 90 requested with WID=5424). All inputs are checksum-checked so a different scan cannot silently receive these control points.

Run `python3 tools/wartime_sheets.py /path/to/inputs`. GDAL cuts and compresses the four local extracts. The browser applies their affine transforms at draw time and clips them to the map frame. Retain the source credits with these adapted extracts.
