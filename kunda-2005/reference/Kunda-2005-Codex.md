# Reconstructing Kunda in June 2005

## A working guide for Codex, with Mäe tn 20 as the reference case

All file paths are relative to Kunda-2005-Codex-Kit.zip. The PDF has plates and diagrams. This text contains the reconstruction instructions, measurements and direct source links.

## 01. Reconstructing Mäe 20 in June 2005

The target is June 2005 in Kunda, Estonia. Start from the house’s physical structure, then reconstruct the parts people could see from the two lawns. Keep a dated reason for each choice.

### Instructions for Codex

Open out/Mae20-June2005.html and inspect Swing, Compare and the courtyard. Read model.json, check the evidence on page 13 and reproduce the GLB before changing it. The model covers the exterior and its immediate site. Interior plans, exact reinforcement and the locations of buried foundations remain unknown.

| What to carry forward | How to use it on the next address |
| --- | --- |
| A method | Check identity, month and terrain. Fit each elevation, roof and entrance. Compare the result against photographs taken from repeatable viewpoints. |
| A working example | Reuse the coordinate conversion method, evidence columns, rendering code and tests. Solve the dimensions and finish of the new building independently. |
| An uncertainty record | Preserve observations, later measurements and visual guesses as separate fields. A convincing render can still show the wrong year. |

> The frame on the rear grass and the two metal rug-beating frames facing Mäe 16 are three separate objects. The viewer opens behind the building to make that distinction easy to check.

## 02. What the building is made of

Mäe tn 20 is a five-storey, four-stairwell apartment block completed in 1983. The 2012 energy auditor used the building inventory design and checked the construction on site. This gives unusually specific evidence for the original structure.

### Read the structure from the basement upwards

| Component | Building-specific evidence | Exterior modelling consequence |
| --- | --- | --- |
| Lower storey | A full unheated basement with concrete block walls extends below the first residential floor. | Keep the floor line level across the block. Expose a taller plinth where the terrain drops. Show cellar lights separately. |
| Floor decks | The intermediate floors are reinforced concrete panels. Living spaces have a clear height of 2.50 m. | Set the floor pitch from repeated sills and loggias. Clear height alone leaves out structural depth and finishes. |
| Long and end walls | The audit describes 300 mm lightweight concrete panels and cracks in joints. Its title identifies aerated concrete panels. | Use visible panel joints, reveals and surface finishes. Record the panel description as the auditor’s finding. |
| Roof deck | Reinforced concrete panels carry about 200–250 mm of aerated concrete insulating blocks and a roll covering. | Build a low parapet and an inward fall. The audit identifies SBS covering and internal drainage. Its stated build-up describes 2012. |
| Common spaces | The association records works to stairwells, rear laundry balconies, doors and handrails. | Keep communal landings separate from the recessed apartment balconies. The opposite elevations have different patterns. |

### Cross-checks for scale and occupancy

There were 60 flats, split into 10 one-room, 20 two-room, 20 three-room and 10 four-room units. The report lists 4,388.4 m² of enclosed net area, 3,705.3 m² heated and 3,274.1 m² residential. Its building volume is 15,257 m³. These quantities constrain a reconstruction but cannot determine the plan of each flat.

The later register extract classifies the wall as layered reinforced concrete panel. The audit is more specific about the external envelope. Keep both descriptions and the discrepancy in the record. A factory series, exact panel anchorage, footing type and load paths require original drawings.

> Termoproff OÜ, survey of 4–25 February 2012, issued 20 March 2012. See pp. 9, 16 and 18. The construction sequence above is an interpretation of the assemblies. No site diary or complete structural drawings were recovered.

## 03. Choose the month before the materials

Treat each alteration as an event with an earliest and latest possible date. Apply it only when the evidence places it before June. If it could fall on either side, retain both possibilities and describe the selected default.

| Date | Association evidence | June 2005 treatment |
| --- | --- | --- |
| 2001–03 | Roof repair in 2001–02. Eight outdoor handrails in 2003. | Include rails on both sides. Treat the outer roof covering as a maintained surface. |
| 2004 | Exterior doors and flashings replaced. Parking kerbs and crushed stone installed. | Use replacement entrance doors and a pale granular parking strip alongside the darker access lane. |
| 2005 | October paving gallery. Stairwell windows and lighting renewed during the year. | Keep the pre-paving surface. The month of the window and lighting works is unresolved. Flag those details. |
| 2007 | Balcony renovation and parking markings. February photographs precede the April change. | Use February to check forms missing from the winter 2005 photographs. Exclude the renewed fronts and later lines. |
| 2008–11 | Joint repairs, plinth insulation in stages, basement glazing, communication equipment and laundry balcony work. | Retain the older exposed plinth, cellar openings and uninsulated recesses. Check each alteration independently. |
| 2012 and 2018 | 2012 accounts document end insulation. August 2018 works include entrance ramps. | Retain the older end panel grid. Omit these ramps, which can hide the original steps. |

> By 2012, about 70% of window area had insulating glass and the plinth had about 50 mm of insulation. Do not copy those figures into 2005. Proposed façade insulation in an audit is a recommendation until completed work is documented.

## 04. Anchor the building and both lawns

The basic map identifies H0364 on a 2006 sheet. Its approximate rectangle measures 76.4 × 11.6 m and the actual mapped polygon covers 879.3 m². Its overlap score with the later ETAK 301545 outline is 0.943. EHR 108004494 and the 2005 orthophoto support the identity. Review the outline against the shadow and roof edges before adjusting it.

### Metres, axes and origin

The GLB is Y-up. Local X runs along the block towards the east-northeast. Positive Z faces the courtyard and Mäe 16. Negative Z faces the rear parking area. Use the record in model.json for full precision. Horizontal coordinates are L-EST97, EPSG 3301. The survey height is separate.

~~~
E = 641731.906583 + 0.970419057058 X + 0.241426704609 Z
N = 6598876.458968 + 0.241426704609 X - 0.970419057058 Z
survey elevation = 49.000 + local Y
town XYZ = (E - 643000, survey elevation, 6598500 - N)
~~~

Invert the horizontal orthogonal matrix using its transpose. Transform a known corner and both frame centres back to the site plan. A reversed northing can swap the lawns while leaving the overall size convincing. Check mesh winding and outward normals after any axis conversion.

> The site extends from X −58 to +58 and Z −33 to +23 m. The fitted wall envelope is about 76.6 × 12.4 m. Keep mapped polygons, visible wall faces, projecting slabs and coping edges separate. The model stops short of Mäe 16.

## 05. Reconstruct the slope before the stairs

A five-storey building can have different apparent heights on opposite sides. The floor levels stay fixed. The ground falls towards the rear and drops sharply at the northeast edge of this site.

### Read the height record

| Source | Values in metres | Interpretation |
| --- | --- | --- |
| 2009 laser | 66.28 − 49.73 = 16.55 | Subtract representative ground from the 95th percentile of building returns. Taller roof fixtures may rise above it. |
| Later 3D model | 65.99 − 49.12 = 16.87 | Different ground and roof definitions. Compare the underlying levels before accepting the difference. |
| Perimeter | 0.51 variation | A difference between ground percentiles. It does not measure a threshold or reveal the number of steps. |

### Build the 291 × 141 grid at 0.40 m spacing

Select ground classes 2 and 8. For each node find 5 nearby ground samples in 2009 and 2014, or 17 in 2019 and 2021. Retain samples within 0.25 m of their local median and downweight distant points. Estimate relative offsets from an overlapping road strip. Check that the strip itself was stable.

Subtract 0.1004, 0.0227, 0 and 0.0435 m in survey order. Use base weights 0.26, 0.32, 1 and 0.72, reduced according to distance and disagreement. Smooth the ground at 0.8 cells and grade the approaches. Keep the kerbs and steps as separate geometry. Soil beneath the house is interpolated.

> Run analysis/terrain_fit.py to reproduce all 41,031 nodes. The local corrections are specific to this site. Check each survey’s vertical reference before using another tile. The grid cannot resolve a tread.

## 06. Lay out each elevation independently

In block.py the 25 bay centre lines use X = 3.04 k, with k from −12 to +12. The two main wall faces lie near Z = ±6.17 m. This regular grid is a fit to Mäe 20. The clear room height in the audit is 2.50 m. The model repeats the visible floors every 2.84 m.

| Part | Mäe 20 model rule | Detail to retain |
| --- | --- | --- |
| Windows | Sill level 52.02 + 2.84 j, with j from 0 to 4. Typical model height 1.415 m. | Opening widths vary from 1.335 to 2.075 m. Glass is about 0.19 m behind the façade. Include jambs, heads, mullions and sill flashings. |
| Courtyard | Recessed bays k = ±6, ±7, ±12. Slabs start at 51.106 + 2.84 j. | Six stacks give 30 apartment fronts. The inset wall sits near Z 4.85 m and the board fronts near Z 6.56 m. Model real depth. |
| Rear | Communal stacks k = ±2, ±9. Bases at 53.627 + 2.84 j for j from 0 to 3. | Four stacks with doors below. The October image 204_0478 supports a run of low glazing at the western end. Mullion counts are estimated. |
| End walls | Exposed panel grid above a contrasting plinth. | Preserve joints and weathering before later insulation. Check which end holds each plaque and service detail. |
| Roof | Surface falls from 66.042 near the edge to 65.848 at the centre. Coping top 66.265. | Use shallow falls towards internal drainage, a continuous lip and roll texture. The 22 rooftop features in work/vents.json are interpreted. |

> The GLB is a visual shell. Its solid core, 0.27 m face strips and 0.419 m end meshes control shadows and recesses. They do not specify physical wall thicknesses. Use the audit for construction evidence and the code for rendered dimensions.

## 07. Build eight entrances from local ground

The doors share four centre lines, one for each stairwell. At each one, sample a strip along the route a person would walk. Establish the top landing, foot and horizontal run separately. Treat each return as a point that might also hit a rail, kerb, planting or canopy.

| West to east | Door X | Front foot | Rise total | Rear foot | Rise total | Rear X |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | −27.360 | 49.746 | 0.553 | 49.188 | 1.098 | −26.723 |
| 2 | −6.080 | 49.761 | 0.538 | 49.180 | 1.106 | −5.443 |
| 3 | +6.080 | 49.797 | 0.502 | 49.185 | 1.101 | +5.443 |
| 4 | +27.360 | 49.718 | 0.581 | 49.154 | 1.132 | +26.723 |

All table values are model metres. The courtyard landing is at 50.299, the rear landing at 50.286. Front width is 2.314 m. From Z +7.790 to +8.428 the default has three risers and two 0.319 m treads. The alternate has four risers and extends the foot by one tread. Snow obscures the exact count.

On the rear, shift the flight 0.637 m towards the centre along X. Use width 1.415 m, Z −7.39 to −9.19, seven risers and six 0.30 m treads. For each flight, divide landing minus foot level by the number of risers. The top landing supplies the final walking surface.

### Why the counts stay provisional

For the rear, check.py compares 631 later readings along four strips. Median errors for six, seven and eight risers are 27.5, 30 and 30 mm. The corresponding 90th percentiles are 127, 102 and 93 mm. The tests favour different counts. Seven is an intermediate interpretation. The true 2005 count is unknown.

> For another raised entrance, model the land, plinth, slab, supports, open void, ramp and rails independently. Measure the underside as well as the walking surface. Check for suspended canopies before extruding a roof edge down to ground level.

## 08. Locate the swing in the photographs

The clearest view shows the whole metal frame on grass across the rear parking strip near the eastern end. It appears at the left of 204_0473 and at the right of 204_0476. The three photographs were taken within 80 seconds of one another. They establish one day in October.

### Fit a level beam and four independent feet

| Evidence or setting | Value used in the model |
| --- | --- |
| Point selection | In local coordinates, select abs(X − 21.8) < 2.5 and abs(Z + 27.7) < 2.4 m. Keep points over 0.25 m above the median of the five nearest classified ground returns. |
| Survey check | 16 returns in 2019 and 11 in 2021. Ten in each year fall above level 50.93 m. Their median levels are 51.055 m and 51.115 m. The points support a narrow crossbar. |
| Beam ends | (21.84, 51.069, −28.965) and (21.60, 51.069, −26.18). These triples are local X, absolute elevation and local Z. Subtract 49 m for GLB Y. |
| Size | About 2.8 m between leg pairs and 2.4 m above the mean of the four ground contacts. The uneven grass makes the legs different lengths. |
| Interpretation | Set the two feet at each end 1.622 m apart, across the beam. The 41 mm beam radius, 33 mm leg radius, paint wear and hanger details are model choices. |

The two rug frames are on the opposite lawn. Their estimated centres are X −25.28, Z +18.115 m and X +31.52, Z +15.29 m. Their modelled lengths are 4.07 and 4.04 m respectively.

Add a pale section on one leg and use subdued metal elsewhere. No hanging seat or chains can be distinguished reliably in these views. Leave them absent in the default view. A June seat remains possible. Preserve the frame as the separate Swing_frame node in swing.py.

> The model assumes continuity from June to October and into the later scans. The installation date and any subsequent movement remain unknown.

## 09. Match the view before judging detail

### Use the full photograph and a detail view

Solve the camera using corners, kerbs, roof edges and objects on different depth planes. Set the image aspect ratio first. Fit focal length, pose and roll before moving a structural feature. Reserve a second photograph or several unpicked corners as an independent check.

For rear image 204_0477, analysis/camera_fit.py starts from the recorded 18 mm lens and 921 × 614 image. The fitted focal length is about 727 pixels. The camera is at local (39.081, 2.006, −10.530) m. The solver uses the corresponding absolute height of 51.006 m. The rotation order is YXZ in degrees, approximately (66.133, −11.242, −0.597).

The two picked beam ends are (701, 158) and (773, 158) pixels. They project to (699.5, 157.8) and (774.5, 157.1). The largest discrepancy on the four picked feet is about 6.5 pixels. The fit includes those same points and a kerb, so these numbers measure consistency with this image. They cannot establish centimetre accuracy in 2005.

### Preserve the visible irregularities

Record each balcony by stack and floor in data/balconies.csv. Use worn vertical boards, occasional exposed railings, different enclosures and a mixture of sash types. Warm-toned panels separate the window openings. Place water marks under ledges and around joints. Check marks in the photographs before repeating them.

The procedural appearance uses seed 494 and NumPy seed 954. Colours, sash splits, missing planks, curtains, turf, vehicles, shrubs and seasonal light are interpretations. Replace any of these with a dated observation when it becomes available. Do not copy their random pattern to another house.

> In the matched rear render the cars are hidden and distant buildings provide context. In the interactive GLB the cars are illustrative and the distant buildings are absent. Judge the frame, kerb, approach and slope inside the surveyed rectangle.

## 10. Prepare the next building in Kunda

The kit supplies 977 historical polygons and 224 unmatched later shapes. They include houses, industrial or ancillary structures, shelters, foundations and ruins. The 1,201 records are candidates to examine. A single ID may represent several parts or a later replacement.

~~~
python prepare_building.py --check
python prepare_building.py --find "Mäe tn 16"
python prepare_building.py H0409 --out cases/H0409
~~~

Run from the extracted kit root. The command keeps upstream decisions, collects linked evidence and leaves automatic placement disabled. It creates a new research folder. A missing value stays unknown. The first command checks the data joins. Historical appearance still requires visual research.

| Output | First action |
| --- | --- |
| candidate.json | Check ID, date, location, map year, survey coverage, later overlap, action and warnings. Review the timeline, notes on parts and geometry. Inspect splits and shared walls. |
| aerial-2005.png | Load with aerial-2005.pgw in EPSG 3301. The source pixel size is 0.5 m. Inspect the roof, attached wings, visible voids, trees and paths. Grey outside the source area means no data. |
| context-ground.csv | Plot the 2009 levels spaced every 5 m. Use them to understand the neighbourhood. Obtain denser local returns for kerbs, basement exposure or steps. |
| evidence.csv | Enter one attribute per source and location. Keep observation, inference, chosen value, unit, date, confidence, June relevance and conflicts separate. See examples/H0364 for completed entries. |

### Three different next steps

H0409, Mäe 16. The outline measures about 73.4 × 11.4 m. The later record gives first use in 1980. Its preliminary height is 15.97 m. Even with five storeys and a similar orientation, copying Mäe 20 would add three metres to the mapped length. Count the doors and openings afresh.

H0763, Kasemäe 13. Investigate the raised shopping frontage, retaining edge, canopy and access together. The preview height is deliberately empty. Preserve this status until the height and different parts are resolved.

L0175, Koidu 32. The later record gives first use in 2018. Preserve exclude_later for this structure. If a predecessor is visible in 2005, research and model it as a different object.

## 11. Decide what the evidence can support

Give each feature its own source date and confidence. A house may have a reliable footprint, a reasonably supported roof, a speculative rear wall and an unknown floor level at the same time.

| Evidence type | What it establishes at Mäe 20 | How to record it |
| --- | --- | --- |
| Observed | The frame is visible in the October 2005 gallery. The eastern rug frame is visible that January. | Record image ID, date, side and where to look. A blank patch behind a tree is obscured evidence. |
| Measured later | Laser points support a short high bar at the rear. The 2012 audit describes the slab system. | Preserve collection date, coordinate system, sample statistic, extent and any adjustments. |
| Inferred | The frame probably stood there in June. The west rug frame is supported by a 2007 view and later points. | Name the time gap and the assumption of continuity. Link the evidence that could disprove it. |
| Illustrative | Board colour, chain hangers, grass wear and car choices add visual detail. | Use editable named nodes or parameters. Keep such details out of the verified inventory. |
| Unknown | Exact June riser count, threshold heights and individual window replacement dates. | Keep the historical field null. Put any necessary display value in a separate model field. |

### Review gates for every export

1. Confirm existence. Compare the 2005 aerial, the map production year and at least one dated independent record where available. Overlap is a clue. Scores below 0.60, multiple matches or a later first-use date require a closer identity check. Keep excluded or unresolved candidates out of the historical scene.

2. Confirm geometry. Compare an orthographic plan and both long elevations, then each end. Test roofline, skyline, openings, plinth and grade from eye level. Measure errors in metres and pixels. Record fit controls separately from unused checks. Keep discrepancies visible when the source resolution is insufficient.

3. Walk the site. Check paved routes, each threshold, landings, rails, exposed slab edges, pipes, supports and undercrofts. Reject floating feet, buried windows, crossing rails and a roof mistaken for a solid building. Preserve holes and openings in walls and raised structures.

4. Confirm the date. Compare the proposed scene with the alteration log. Review hidden alternatives in the exported GLB. If only a footprint and height are known, deliver a labelled volume. Postpone detailed façades until the missing elevations have support.

## 12. Reproduce the model and hand it on

### Run the reference build in a fresh copy

~~~
python -m pip install -r requirements.txt
python analysis/terrain_fit.py
python analysis/camera_fit.py
python check.py
python main.py
python validate_model.py
~~~

The ground script compares four survey extracts with work/site.npz. The camera script recreates the selected returns and reports projections. check.py compares rear stair counts. main.py writes the viewer mesh and the default export. validate_model.py checks named parts, alternate states, frame size, stairs and the original file hash.

| File or stage | Where to work |
| --- | --- |
| model.json | Use the transform, dimensions, evidence keys, known exclusions and unknown fields. See sources/sources.json for archived URLs and data hashes. |
| block.py and entry.py | Solve the shell, roof, loggias, glazing and eight entrances. Keep the two façade patterns independent. Study the functions before adapting them. |
| land.py and extras.py | Use the fitted grid, hard surfaces and kerbs. Check vehicle, tree and lamp positions against period evidence. |
| frames.py and swing.py | Two rug frames, concrete planters and a separate rear swing. Regrade local wear patches if positions change. |
| geom.py and materials.py | Use metre-scale meshes and deterministic surface variation. Export named parts and keep the attribution files. |
| render.py and bundle.py | Re-render changed comparison views. Rebuild the viewer with work/app.js and work/ui.html. README.md lists the Blender and npm commands. |

### Instruction to paste into Codex

> Read Kunda-2005-Codex.md and README.md. Reproduce Mäe 20 as a test, then prepare H0409, Mäe tn 16, in a new folder. Use June 2005 as the target. Find and inspect original 2003–07 photos, register data and later surveys. Resolve each change by date. Produce an evidence table, verified site placement, editable geometry, orthographic plans, an eye-level comparison and an offline viewer. Make uncertain details switchable. Keep unresolved fields null. List what would change your conclusion. Preserve the reference build and all exclusions.

Deliver the source, a GLB in metres, a geographic transform, dated links and validation results together. A historical claim must be traceable even if the viewer and the guide are separated.

## 13. Primary sources and working files

Album titles and image metadata give the capture dates. Web archive timestamps refer to saved copies. The offline viewer includes six comparison photographs.

### KÜ Kunda Mäe 20   /   archive photographs

- [Album index](https://web.archive.org/web/20131106014521id_/http://kundamae20.ee/fotod/) — Dates and groupings for the gallery, including the 3 October paving work.

- [161_6119](https://web.archive.org/web/20160420050725id_/http://kundamae20.ee/wp-content/gallery/elamu-eestvaade-31-01-05/161_6119.JPG) — 31 January 2005. Courtyard, balcony fronts, glazing and the eastern rug frame.

- [161_6121](https://web.archive.org/web/20160420012130id_/http://kundamae20.ee/wp-content/gallery/elamu-eestvaade-31-01-05/161_6121.JPG) — 31 January 2005. Doors, covered landing, steps and railing.

- [204_0473](https://web.archive.org/web/20160419013232id_/http://kundamae20.ee/wp-content/gallery/parkla-asfalteerimine/204_0473.jpg) — 3 October 2005, 09:22:04. Swing at the left edge.

- [204_0476](https://web.archive.org/web/20160417175929id_/http://kundamae20.ee/wp-content/gallery/parkla-asfalteerimine/204_0476.jpg) — 3 October 2005, 09:22:59. Swing leg at the right.

- [204_0477](https://web.archive.org/web/20160417164414id_/http://kundamae20.ee/wp-content/gallery/parkla-asfalteerimine/204_0477.jpg) — 3 October 2005, 09:23:24. Best full view of the frame on the rear lawn.

- [204_0478](https://web.archive.org/web/20160315035141id_/http://kundamae20.ee/wp-content/gallery/parkla-asfalteerimine/204_0478.jpg) — October 2005. Rear basement glazing and adjacent planting.

- [204_0479](https://web.archive.org/web/20160420130110id_/http://kundamae20.ee/wp-content/gallery/parkla-asfalteerimine/204_0479.jpg) — October 2005. End panels and exposed plinth.

- [289_8979](https://web.archive.org/web/20160418172038id_/http://kundamae20.ee/wp-content/gallery/elamu-rodud-15-02-07/289_8979.JPG) — 15 February 2007. Second rug frame on the west side of the courtyard.

- [289_8995](https://web.archive.org/web/20160420005916id_/http://kundamae20.ee/wp-content/gallery/elamu-rodud-15-02-07/289_8995.JPG) — 15 February 2007. Older balcony boards and eastern rug frame.

- [302_0284](https://web.archive.org/web/20160419191918id_/http://kundamae20.ee/wp-content/gallery/uued-rodud-30-04-07/302_0284.JPG) — 30 April 2007. Change of balcony fronts after the target date.

### Building records   /   construction and alterations

- [Energy audit](https://web.archive.org/web/20161025140539id_/http://kundamae20.ee/wp-content/uploads/2012/03/M%C3%A4e-20-Energiaauditi-aruanne.pdf) — Termoproff OÜ, 20 March 2012. See pp. 9, 16 and 18 for quantities, survey basis, materials and existing conditions.

- [Works 2000–2011](https://web.archive.org/web/20160315103952id_/http://kundamae20.ee/wp-content/uploads/2012/01/Tehtud-t%C3%B6%C3%B6d-2000-2011.doc) — Association maintenance list. Entries 2–11, 23, 30, 33–34, 38 and 42–43.

- [2012 accounts](https://ariregister.rik.ee/est/company/80121539/file/9001087105) — Annual report, page 3. End wall insulation.

- [2018 accounts](https://ariregister.rik.ee/est/company/80121539/file/9006270351) — Annual report, page 3. Entrance ramps in August.

- [EHR 108004494](https://livekluster.ehr.ee/ui/ehr/v1/building/108004494) — Building register. Separate current data from the earlier condition.

### Maa- ja Ruumiamet   /   mapping and elevation

- [2005 orthophoto](https://kaart.maaamet.ee/wms/ajalooline?request=GetCapabilities&service=WMS&version=1.1.1) — Layer of2005. Exact requests in town/maps/tiles.json. Local tile K01.

- [Eesti põhikaart](https://geoportaal.maaruum.ee/index.php?andmetyyp=ajaloolised&dl=1&f=EPK_Mapinfo_1996-2007.zip&kaardiruut=0&lang_id=1&page_id=612&plugin_act=otsing) — Historical map archive. Target outline H0364 is from a 2006 sheet.

- [2019 laser tile](https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=598641&andmetyyp=lidar_laz_madal&dl=1&f=598641_2019_madal.laz&page_id=614) — Square 598641. All four laser download links and hashes in sources/sources.json.

- [2021 laser tile](https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=598641&andmetyyp=lidar_laz_madal&dl=1&f=598641_2021_madal.laz&page_id=614) — See also town/reference and sources/Maa-2025-licence.pdf for terms.

Local recollections guided the searches for the frames and the earlier end walls. All reconstructions are interpretations. The original photographs and maps retain their source credits.
