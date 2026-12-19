# Kunda data dictionary

## Record system and provenance

The GeoPackage tables use EPSG 3301. The candidates layer corresponds to buildings.jsonl, the flat building-index.tsv and the WGS84 export buildings.geojson. Missing values are null or blank. Record IDs are the stable joins for this release. Map generalisation, image interpretation and a possible mismatch to a current building are separate sources of error.

H0001–H0977 are a north-to-south sequence of 977 historical polygons intersecting Kunda linn. All fall inside the 2005 boundary. The original source was Eesti põhikaart, MapInfo archive, area features named elu-/ühiskondlik hoone, kõrvalhoone, katusealune, vare, vundament and muu ehitis. They are translated as residential or public, ancillary or industrial, open shelter, ruin, foundation and other structure. The term ancillary or industrial groups many unlike things. It is not possible to determine the use of every garden roof from the category.

An L record is the later shape of an unassigned modern building, from the 914 ETAK records selected by a representative point within the 2005 perimeter. The L numbering follows the order of the 914 ETAK identifiers, so gaps are expected. L records are not a list of confirmed additions since 2005. Modern shapes linked to H can be seen in comparison_geometry alongside the 224 L records. Their source is the ETAK building dataset joined to Ehitisregister. The source archive is available through the REG catalogue, under the enhanced building GeoPackage download.

For each H polygon, candidates were compared when their intersection was larger than 1 m². Intersection over union (IoU) is the common area divided by the combined area. Attach the best candidate when its unrounded score is at least 0.35. This is a deliberately permissive survey heuristic. All 690 chosen matches were distinct. The other 287 H rows retain the historical geometry without modern building attributes. In 176 assigned cases the published three-decimal score is below 0.60. Treat these links especially carefully. A displayed score of 0.350 can fall on either side of the underlying threshold. Use etak presence to determine whether an H record received a link. The best overlap may represent a successor on the same plot.

The overlaps.json relationship table keeps links above 1 m² with IoU at least 0.08 or coverage greater than 35% on either footprint. Each row gives the H id, modern etak number, IoU, epk_fraction, modern_fraction and modern_shape_on (the record carrying that later geometry). A row in the relationship table is not necessarily the accepted match. Pairs below the secondary retention test are omitted. The additional-review.json check covers 30 L shapes with visible forms and no substantive plan overlap.

## Fields on candidates

| Field | Interpretation |
| --- | --- |
| id | Edition-specific key. Preserve the letter and four digits. |
| source, epk_year, sheet | MAP records use the historical shape and sheet date. For REG shapes, the historical year and sheet are null. The printed sheet date is not a date of construction. |
| zone | Approximate search area from coordinate partitions, with overrides for two garage districts and the two large works. No official boundaries are implied. |
| kind, etak_kind | English class of the drawn feature and Estonian class of the modern record. The meanings can differ. |
| e, n | Centroid easting and northing in metres. A concave footprint’s centroid can be outside the walls. |
| lon, lat | WGS84 centroid longitude and latitude in decimal degrees. |
| geometry_3301 | Polygon in absolute easting, northing metres in JSONL. The GeoPackage uses its geometry column. The GeoJSON uses longitude and latitude. Rings are closed. |
| long_m, short_m | Sides of a minimum-area enclosing rotated rectangle, metres. These are not measured wall runs. |
| area_m2 | Plan area of the source polygon, including any parts outside the study perimeter. |
| axis_deg | Long side bearing, clockwise from grid north modulo 180°. Orientation is unstable on near-square and circular shapes. |
| boundary_inside_pct | Percent of plan area within the 2005 municipality. Four later port outlines cross the historic boundary. |
| match_iou | Best overlap against the opposite source set, rounded to three decimals. Zero also covers intersections too small to test. |
| addr_now, parcel_now | Later ETAK address and the most overlapping present cadastral label if it covers over 50% of the polygon. These fields can describe a plot or transport land. |
| locator, locator_source | Search address, preferring ETAK then parcel. 819 use ETAK labels and 382 use parcel labels. The label does not prove a 2005 street number or use. |
| etak, ehr, ehr_url | Present topographic ID, register ID string and direct link if available. A current register link can change. |
| name_now, use_now, first_use | Current recorded name, main use and first-use year, kept where supplied. Historical tenants and opening dates need separate evidence. |
| levels_now, etak_h, ehr_h | Register maximum levels, topographic height and register height in metres. Do not mix the height definitions or infer a floor count from a stack. |
| reg_technical | One indicates that a separate technical return was obtained for this register code, even if a field is empty. Zero means no return was included. |
| roof_now, wall_now, finish_now | English glosses of KONS_KATUS, KONS_VSEIN and KONS_VALISV respectively. Multiple entries are separated by a slash. A registered material does not identify its age, paint or condition. |
| evidence05_facade | Reserved null field. No exact June 2005 façade survey is claimed. Use dated notes for the few faces with direct period evidence. |
| aerial05 | form indicates a compatible visible shape or fragment. unclear includes partial cover, displacement and ambiguous work. unresolved means no distinct corresponding form identified. These are screening judgments, not verified occupancy. |
| aerial_rgb, pixel_count, luma_iqr | Median red, green and blue of masked 2005 image pixels in HTML hex, count sampled, and interquartile brightness range on a 0–255 scale. See sampling notes below. |
| tile, view_m | 2005 tile under the centroid and approximate side of the visual-index crop in metres. The crop follows the bounding-box centre, which can differ from the centroid. |
| near_axis_m, near_axis_type | Minimum plan-edge distance to a selected mapped road line and its original class. Includes local and earth routes. This is neither a front-door setback nor a route distance. |
| als, lod_update | Source laser survey tag and later model update date. madal denotes low flight, kevad spring. |
| lod_h, ground_model_m, top_model_m | CityGML measuredHeight and lowest and highest vertex elevations, metres, from the later building model. No elevation datum conversion performed. |
| pitch_model_deg, roof_patches_model | Later dominant roof slope proxy in degrees and count of qualifying non-base facets, not the number of roofs. |
| action, refs, note | Editorial action, source IDs and case notes. See CODEX.md for the decision list and reference/sources.json or photos/catalogue.json for source links. |

## Image and model measurements

The colour survey uses the national historical orthophoto service layer of2005 and the full 10,800 × 10,800 working mosaic at 0.5 m per output pixel. The upper-left outer corner is E 641000, N 6601800. The approximate pixel position is u = 2 × (E − 641000) and v = 2 × (6601800 − N). North is up. Visual screening used contact sheets with an outline and district-scale views. Each square covers roughly 1.54 times the largest axis-aligned footprint extent, with a minimum side of 18.48 m. Review the unoutlined original before assigning a feature.

The image sample uses an inward buffer of one metre, falling back to the full polygon if the buffer collapses. Its per-channel medians can represent different pixels. Brightness is computed as 0.299 R + 0.587 G + 0.114 B. The interquartile range indicates variation, not roof condition. The ground polygon can miss a leaning roof. Sampling also includes vegetation, foundations, water or pavement. Values are not calibrated surface reflectance or wall colours.

For the later 3D proxy, take the area vector of each exterior face using the polygon cross-product sum. Drop faces with less than 1 m² horizontal projection or mean elevation below the model minimum plus 0.45 m. The unsigned face angle from horizontal is weighted by horizontal projected area. The reported value is its weighted median. Obstructions and attached buildings can bias it. 852 models carry 2019 tags and 30 carry 2022 tags. No dated 2005 height follows from these calculations.

Of 524 available register links, technical data were sought for buildings without a recorded first-use year or with first use through 2007. The public service returned 485 matching numeric records. Five compound codes did not return usable data and 34 newer records were outside this follow-up. EHR-technical.json contains the returned construction keys in Estonian and is keyed by the string code. No resident information was collected.

## Context and map layers

| GeoPackage layer | Count | Interpretation |
| --- | ---: | --- |
| boundary_2005 | 1 | Multipart polygon, local government 0345. Includes all parts. |
| candidates | 1,201 | 977 historical source shapes and 224 separate comparisons. |
| comparison_geometry | 914 | Modern outlines for cross-checking. linked_id joins the corresponding candidate. |
| land | 1,106 | Historical non-building area features, clipped. |
| lines | 4,294 | Clipped line network including street edges and axes, footpaths, trees, fences, embankments, watercourses and railway. Omits repeated building edges, power lines and buried pipeline features. |
| symbols | 1,526 | Map symbols including vegetation indicators, chimneys, cellars and monuments. |
| labels | 113 | Original map text, including road-width strings and functional abbreviations. |
| circular_tops | 7 | Visual centre and approximate diameter of the seven larger tank-like tops by the port. Positions are roof-centre estimates. Five lie inside the perimeter. The two outside it are context only. |

Use kirjeldus for the Estonian class, tekst for the original label and year_hint for the sheet date by representative point. A clipped feature may have several parts. igds_color is a cartographic style code. It does not describe the real paint. See context-totals.json for all classes, counts and lengths or areas. Lines were measured after clipping. No overlap de-duplication, carriageway pairing or conversion to statutory street mileage was applied.

Common map terms include tänava telg (street axis), tänava/platsi serv (edge of street or square), jalgrada (footpath), pinnastee (earth road), lai raudtee (broad-gauge rail), kapitaalne piirdeaed (substantial fence), kiviaed (stone wall), puittaimede rida (row of trees or shrubs), korsten (chimney), kelder (cellar), mets (forest), aed (garden), eraõu (private yard), tootmisõu (industrial yard) and haljasala (green area). A symbol may indicate the dominant ground cover rather than the precise location of a physical object.
