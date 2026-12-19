# Kunda linn • June 2005
## Standing assignment for Codex

Research every individual building and its immediate surroundings inside the 2005 boundary of Kunda, Estonia. Start doing the research when this project is opened for work. Continue across every district, building type and survey square. A high standard on a small sample does not complete this assignment. Apply the same depth of investigation to the last shed as to the first apartment block. Let the evidence determine how much can be reconstructed.

**First objective** is a town-wide collection of building-specific historical research that another person can verify. **Second objective** is reliable input for a photorealistic 3D reconstruction. Prioritise finding and visually examining original evidence. Never spend the research pass generating generic buildings or filling an inventory with plausible descriptions. The existing Mäe 20 model demonstrates a method and remains open to correction.

## Start and keep going

Read README.md and RECORD-FORMAT.md in the project root. Read the worked example in reference/Kunda-2005-Codex.md and inspect the original photographs embedded in reference/out/Mae20-June2005.html. The single-address example in the old guide illustrates one iteration. This standing assignment covers the entire town and takes precedence over that example.

~~~
python kunda.py status
python kunda.py next
~~~

1. Take the returned ID. Read its individual brief in briefs/ and the files generated under records/ID/inputs/. On the first pass, start at H0409, Mäe 16, and recheck H0364, Mäe 20, from both sides of their shared lawn. Continue automatically to adjacent sites, every remaining zone and all coverage squares. These first two addresses are a starting point only.
2. Study the unmarked historical aerial first. Inspect sources and search beyond the files in the kit. Work in records/ID/record.json. Enter notes while investigating. Retain the actual search terms, sources opened, visual controls, useful negative results and conflicting observations. Keep exact links beside findings.
3. Run **python kunda.py check ID**. Correct errors at their source. When the evidence record is honest and complete, run **python kunda.py finish ID**. Inspect the resulting report. Then immediately run **python kunda.py next** and work on the next record. Keep going while time and access permit. Avoid stopping for a routine batch approval or a demonstration.
4. Save progress after each site and after a substantial source discovery. If interrupted, retain all partial work and leave a brief handover in work-log/HANDOVER.md with the current ID, next searches, relevant files and any obstacles. In the next session read it, run status, then next. Do not start over. Do not claim that work continues between sessions.
5. If a necessary archive or tool is inaccessible, try accessible equivalents, other languages, dated news, municipal copies, reverse views and adjacent records. When genuinely blocked, use **python kunda.py park ID "specific obstacle and proposed next source"**. Continue on other sites. Retry parked records before closing the town. If a whole source channel is unavailable, preserve offline progress, record the scope of the outage and leave affected online searches open. Never record a query as run when it was only proposed.

The project includes 977 older map shapes and 224 additional later outlines. These are 1,201 starting candidates. The number of real buildings must be established through research. The target is June 2005. Prefer a June capture or documented continuity across June. Search the whole 2003–2007 window. Earlier Soviet and post-Soviet photographs and plans, 2009 and later surveys, property listings and current street imagery are comparison evidence. No age of evidence automatically proves the target condition.

## Cover the entire town

- Use every part of the 2005 municipal boundary in reference/town/database/boundary-3301.json. Review the 315 clipped grid squares, including fragments, shoreline, wooded margins and areas with no assigned address. Each square has a separate task. At the edges check structures crossing the boundary. Keep out-of-town context distinct.
- Include detached homes, apartment blocks, all auxiliary buildings, sheds, greenhouses, agricultural and garden structures, saunas, cellars, shelters, garage complexes, commercial and civic buildings, utility structures, factories, industrial support buildings, port buildings, storage, silos, chimneys, tanks, warehouses, construction sites, abandoned structures, ruins and foundations. Check temporary and demolished objects as well as survivors. Classify them accurately.
- One address may cover several buildings. One physical building may have more than one map polygon, street number or historical name. Keep the original IDs and cross-reference every merge or split. Give independent buildings separate records through **python kunda.py add**. Never discard an uncertain candidate to improve completion statistics.
- Inventory every structure in a complex. A garage row needs an individual door-by-door and side-by-side schedule. Separate physically distinct units into child IDs when supported. For a common shell, preserve every distinguishable door, bay and phase in the parts list. Classify ancillary buildings inside fenced yards, even where their owners or original purposes are unknown.
- For each survey square, scan the clean aerial in overlapping quadrants from northwest to southeast, including a margin beyond the edge. Look for unexplained shadows, narrow strips of roof, tree cover, objects behind houses, short access tracks, concrete pads, missing map symbols, new works and pockets of open ground. Compare early, 2005 and 2009 images. Only then show the outlines. Reconcile all point leads, edge cuts and neighbouring squares. Add a new case for each possible missed structure. Give every new case the full building procedure.
- Keep the space between buildings in scope. Assign every shared object one stable owner and ID, then cross-link the sites from which it is visible. Check every connecting road, pavement, courtyard, parking area, embankment, public open space and route to the next junction. Maintain continuous surfaces and consistent relative positions on both sides of a boundary.

## Research each ID from scratch

### Locate and identify

Confirm the site using orientation, plot shape, roads, neighbouring roofs, landmarks and the building's footprint. Resolve 2005 street names, spelling variants, address changes, institution names, tenant names and older factory or housing names. Verify that a photograph actually depicts the correct structure, wing and side. Do this even if the filename contains the right address. Distinguish the foreground from a building visible behind the subject.

Check map production year, aerial capture period, cadastral outline, ETAK and Ehitisregister codes, first use, surviving buildings and redevelopment. Use the matched area percentage as an identity clue. Compare predecessors and successors explicitly. Treat a map year, a later registration year or an archive upload date separately from the date of construction or the date a photograph was taken.

### Search actively and inspect the originals

Use every relevant route below for every building. Log a useful negative result when a route is exhausted. For a site without an address, search landmarks, adjoining properties, street corners, historical businesses, image backgrounds and the whole complex. Never transfer one search outcome to a second building without checking that building in the source.

1. Open the unannotated 2005 orthophoto, the earlier composite and the later orthophoto at native resolution. Compare footprints, including shadows and roof displacement. Check the historical map, land classes, labels, lines, symbols and surrounding imagery. Document the features that can actually be resolved. A rooftop colour does not establish wall colour.
2. Search the web in Estonian and Russian. Try the full address, short form, older name, common spelling variants, nearby addresses, year variants and phrases for courtyards, repairs, gates, entrances, events, sport, shops, construction, transport or industry. Follow the links into the source. Search other languages where the owner, architect, industrial supplier or event suggests it.
3. Inspect museum collections, MuIS, Ajapaik, the National Archives and FOTIS, DIGAR, local papers such as Meie Kodu and Virumaa Teataja, municipal planning files, old directories, public library collections and dated event programmes. Search archived versions of former websites including image galleries and original image files. Try Kunda town, county and former building or company names.
4. Search housing association sites, business register reports, energy audits, permit records, engineering reports, inventory plans, advertisements, historical business registrations, renovation grants, procurement files, school and sports albums, port and factory annual reports. Search for dated evidence of completion of each relevant alteration. A planned renovation may never have taken place.
5. Search publicly accessible personal albums, community groups, local forums, event videos, home movies, street walks and photo collections. Follow the trail from thumbnails to better originals. Inspect individual video frames around turns, arrivals and departures. Record timestamps and viewpoint. Never contact anyone, request private-group access or publish private personal information on the user's behalf.
6. Inspect later street and oblique views, property photos, LiDAR, terrain and building models. Separate persistent geometry from alterations. Use these to recover obscured geometry, identify viewpoints and find older references. Check both ends of each street and views from opposite windows, adjacent balconies, school grounds and playing fields. Use sources in ways their access conditions permit.
7. For every promising original, record creator or archive, stable URL or file, image ID, capture date or range, date basis, page or timestamp, view direction, visible portion, landmark controls, occlusions, what is actually visible, and the limits of inference. Zoom the relevant part. Check multiple positions across the image. Save permitted excerpts with credits or give reproducible crop coordinates and an original link. A search snippet, filename, map icon or generated picture cannot substitute for looking.
8. Keep pursuing independent evidence until the critical questions are answered or the remaining leads have specific documented limitations. Multiple mirrors of one photograph count as one original. An image may support many buildings, with a different pinpoint, side and observation for each. Neighbouring photos can reveal a hidden rear stair, yard equipment or the outline of an outbuilding.

### Work out what changed

Build a chronology of each façade, roof, sign, entrance and surrounding surface. Include construction, additions, demolition, repairs, cladding, insulation, replacement windows, balcony alterations, new ramps, parking, surfacing, removed trees and changing tenants. Record the last confirmed older state, first confirmed newer state, and what the interval means for June. If evidence brackets the year but leaves the month ambiguous, preserve alternatives. Never silently backdate a modern appearance.

Separate four questions for every feature. Did it exist in June? Where was it? How large was it? What did it look like? Record confidence and evidence for each. A later measurement may constrain size without establishing June presence. A photograph may prove existence while leaving colour or dimensions unresolved. Treat eyewitness memories as search leads and attributed testimony, including uncertainty in the recollection. Keep material disagreements visible.

## Inspect all external parts

Give every exposed side a name and a measured or estimated bearing. Describe the front, back, both ends, courtyard walls, annexes, returns, recesses, roofs and visible undersides. For irregular structures index every exposed wall segment. Exclude party walls only with a reason. Keep a diagram or local placement key so another person can reproduce the observations.

| Subject | What to resolve separately |
| --- | --- |
| Mass and construction | Actual wall outline, projections, plan dimensions, height above ground at each side, absolute levels, storeys, basement, plinth, clear room height, floor-to-floor spacing, structural system, visible construction joints, material changes and wings. |
| Façades | Establish a local origin and number bays left to right with the viewing direction stated. For each floor and bay identify panels, brickwork or boards, texture, colour under comparable light, trims, seams, cracks, peeling paint, repairs, staining, graffiti, rain streaks and exposure. |
| Openings | Count and place every visible window, frame, pane, sash, grille, reveal, sill, flashing, basement light, vent, shopfront, security shutter, door, handle, number plate and canopy. Preserve mismatched replacements. Record repetitions only after checking exceptions. |
| Balconies and galleries | Count stacks and individual fronts. Measure depth, slab edges and offsets. Record railings, boards, enclosures, improvised glazing, doors, screens, missing parts, visible supports and underside clearance. Distinguish laundry balconies from private loggias. |
| Roof | Distinguish ridge, parapet, pitch, covering, colour, eaves, edge flashings, internal or external drainage, gutters, downpipes, roof lights, lift housings, chimneys, flues, vents, tanks, antennas and later additions. Preserve multiple roof levels. |
| Entrances | Assign each door an ID. Trace the approach, foot, risers, treads, landing, threshold, wall offset, handrails, basement access, roof cover, supports and any ramp. Resolve shared entries on both sides independently. Record doors above street level even if the steps are hidden. |
| Technical and commercial details | Cable routes, insulators, exposed pipes, lights, utility cabinets, loading bays, plaques, actual shop names and languages, lettering, sign positions, posters, adverts and operating dates. Keep unreadable text unknown. |
| Industrial and port structures | Resolve each hall, tower, stack, gantry, open conveyor, pipeline, tank, silo, berth structure, crane, rail connection, gate and apron. Check which phases were built, active or under construction. Do not extrude open equipment into solid walls. |

## Inspect the surrounding place with equal care

Walk the site virtually from every exit to its destination. Study the verge to the kerb, full plot, opposite frontage, shared yard, routes to neighbouring buildings and the next junction. A 60 m spatial lookup is a first search aid. Continue beyond it wherever a route, shared space or important sightline continues.

- Record actual ground levels and slope changes. Map retaining walls, drainage, ditches, banks, exposed foundations, cellar wells, changes in road height, kerbs, potholes, patched asphalt, gravel, paving slabs, steps, worn tracks and transitions between materials.
- Check parked and moving vehicles, entrances, turning areas, parking angles, bay markings, loading activity, bus stops, traffic signs, rail tracks, bollards, lamppost shapes, overhead wires, poles, manholes, hydrants and utility installations.
- Check every fence segment, gate, boundary hedge, bin store, bench, clothesline, rug-beating frame, playground, swing frame, suspended seat, slide, sandbox, climbing bars, goal, bicycle stand, shed, greenhouse and informal sitting area. Check both ends of each lawn and behind every building. Treat a frame and its hanging parts as distinct questions.
- Record trees individually where distinguishable, approximate crown size, height, grouping, shade, grass wear, bare patches, shrubs, flowers and seasonal foliage. Check for trees added or removed after 2005. Distinguish observed permanent features from a passing car or a particular day's activity. Explain any summer interpretation derived from winter photos.
- Give every object position, orientation, dimensions, relation to stable landmarks, material, condition, date evidence and confidence. Where survey coordinates are unavailable use measured offsets, a location description and an uncertainty range. Do not force an exact point. Preserve stable object IDs across neighbouring reports.

## Reconstruct measurements responsibly

Use L-EST97, EPSG 3301, for horizontal positions. Record elevation source, datum, observation year, units and whether a level is absolute or relative. Town coordinates in metres are X = E − 643000, Y = absolute survey elevation, Z = 6598500 − N. The Mäe 20 model has a different local origin and rotation in reference/model.json. Never reuse that transform for the whole town.

Compare ground samples away from the building with near-wall profiles. Use representative ground beneath each approach and roof samples that exclude tree crowns and unrelated equipment. Keep floors level through a sloping site. Calculate local exposure rather than tilting a whole building to fit terrain. Track the accuracy and support distance of every sample. Reconcile vertical datums before combining years.

For each flight record the bottom ground and top landing separately. Compare the number of visible riser faces against independent photos, laser profiles and feasible layouts. For a straight flight ending at a landing, n risers often have n − 1 separate treads. Check the convention in the source. A difference in perimeter ground heights is not a stair count. Preserve multiple solutions if the evidence cannot discriminate. Record raised walks, pillars, voids, canopies and overhead links as separate parts. Never fill an open underside to the ground without evidence.

Estimate dimensions from multiple independent controls where possible. Match camera position, direction, roll, lens and stable features at different depths before judging geometry. Compare a withheld view or unused landmarks. Express residuals in metres or pixels, separately from dating confidence. An excellent alignment to the points used for fitting does not verify the year.

## Deliverables and quality review

For each ID produce a source log, individual structured findings, a human-readable report, plan and location references, a change timeline, a part schedule, surroundings with shared object links, visual comparisons, unresolved questions and a reconstruction recommendation. Keep permitted annotated plans, original references, image crops or timecodes, measurements and diagrams beside the record. Where evidence supports it, include elevation drawings and matched views. Preserve separately what was observed, measured later, inferred, unknown and inapplicable. Leave unknown numeric fields null or absent. Never invent completion, exact colours, sign text, windows, entrances, step counts or historical dates.

For the whole town keep the queue, geographic coverage, unresolved questions and shared-object catalogue current. Use **python kunda.py refresh** to update the offline map. Recheck adjacent reports whenever one contradicts another. Review all earlier cases when a later archival discovery changes them. Resolve duplicate physical IDs, shared objects and continuous surfaces. Create a final district-by-district research index and illustrated report from the actual records, with source links, a map of uncertain areas and counts of surveyed, unconfirmed, merged, missing and later-only candidates. List physical buildings separately from input shapes. Include the machine-readable records and georeferenced assets for the next modelling stage.

Use **python kunda.py audit** to check inventory coverage. It checks structure and traceability. Independently inspect the historical evidence. An unknown can be an honest outcome after deep investigation. A field filled with an unsupported guess is a failure. Never equate a filed report with visually verified 3D accuracy. Keep insufficiently supported buildings at documented footprint, trace or massing level, or omit as appropriate. Reuse measurement and verification methods. Derive geometry and finishes afresh for every physical structure.
