# Kunda • town-wide research project

Unpack the complete folder into a persistent Codex workspace. Start in the folder containing AGENTS.md and kunda.py. Keep the whole project between sessions. A restart can pick up the next unfinished case. A ZIP or an open HTML map cannot run remote research on its own.

## First message for Codex

> Follow AGENTS.md for every building and surrounding space in Kunda in June 2005. Read RECORD-FORMAT.md and the handover, run python kunda.py next, and start actual visual and archival research now. Start at Mäe 16, cross-check Mäe 20, and continue through all districts, boundary squares and new discoveries. Search the web individually in Estonian and Russian, inspect the original images, record the evidence for each feature and verify the date. Continue after each record. Keep uncertain details explicit and save partial work before the session ends.

## Start or resume

Use Python 3.10 or later. To install the two research dependencies, run the first line once when they are missing.

~~~
python -m pip install -r requirements.txt
python kunda.py status
python kunda.py next
~~~

Open generated/Kunda-2005-Research-Map.html in a browser to inspect coverage. Search for Mäe 20, H0409, a district or G0314. Select Town and Grid for the full sweep. Toggle Both, 2005 aerial and Plan to compare unmarked photography with the overlays. Drag, pinch or use the zoom buttons. Overlapping shapes can also be found by ID. The downloaded copy is a snapshot. Running **refresh** in the project rewrites the map inside generated/.

Mäe 16 is started with a preliminary local aerial comparison. It is still due for external historical research. The older Mäe 20 investigation and GLB are preserved in reference/. Neither entry has passed this project's full review. The previous 13-page guide describes the reference reconstruction. Its page 12 prompt is for one iteration. AGENTS.md supplies the current town-wide scope.

## What is ready

| Material | Purpose |
| --- | --- |
| 1,201 individual briefs in briefs/ | Site identification, map dimensions, evidence flags, location-specific checks, nearby IDs, contextual features and suggested searches. These are preparation, not finished research. |
| 315 area briefs in the same folder | A clipped 200 m grid covers the entire 10.084 km² multipart boundary. It includes 167 squares with no known outline touching them. Search these for missing structures. |
| 7,046 map features | Historical land, street lines, paths, vegetation, fences, symbols, labels and seven circular-top leads. The 60 m lookup finds 41,564 nearby feature links. Shared links can refer to the same physical feature. |
| data/photos/ | A catalogue of 126 oblique image references, with 40 local comparison photos. Check date and view. A regional lead does not guarantee visibility of the target. |
| data/dates/ and reference/town/maps/ | Earlier composite, 2005 orthophotos at 0.5 m output spacing and 2009 comparison. Map preview graphics are downsampled. Inspect original crops to make observations. |
| data/relief/ and reference/town/relief/ | Terrain, sample support, roof and 2019 wall profiles. These are later survey data. Methods.md describes the original supplement and mentions other files from that earlier release. |
| data/context/ | GeoPackage, later model faces, EHR technical fields, transport context, map lines, land, labels, symbols and approximate circular tops. |
| reference/ | Previous Mäe 20 kit, sources, evidence table, working model, construction guide and controls. The earlier atlas files and full-town terrain viewer remain separate deliverables. |
| records/ | Writable case folders. Inputs are generated when a case opens. The record and manually collected evidence persist. Submitted reports are regenerated from structured records. |
| work-log/ | Handover, registered discoveries, validated submissions and parked items. Preserve this directory between sessions. |
| generated/ | Derived status map, queue, open questions, shared objects and filed cases. Rebuild with refresh. |

The included files come from the earlier Kunda-2005, Kunda-Relief and Mäe 20 Codex packages. The two versions of the central building register were checked for identical content. See reference/town/database/Fields.md, reference/town/reference/sources.json, data/photos/catalogue.json and reference/town/reference/elevation-downloads.json for sources and methods. Geographic attribution belongs to Maa- ja Ruumiamet, Republic of Estonia Land and Spatial Development Board. Preserve its terms in reference/town/reference/Maa-2025-licence.pdf. Historical photos and publications retain their own credits.

## Routine commands

Run these in the project root. Replace the ID with the current task.

~~~
python kunda.py find "Mäe tn 16"
python kunda.py open H0409
python kunda.py check H0409
python kunda.py finish H0409
python kunda.py next
python kunda.py refresh
python kunda.py audit
~~~

- **next** gives priority to started or edited work, then offers the first open ID in spatial order. A building and its surroundings are one task. The area sweep adds an independent check.
- **open ID** writes clean images and a separate index to the inputs folder. Use **open ID --margin 130** to request a wider area. The margin is measured in metres beyond the bounding box. It saves the extra view separately in context-130m/ and preserves the original references.
- **check ID** tests the format. **finish ID** files a validated record and produces report.md, queue, map and summary updates. Editing record.json makes a submitted case due for rechecking. Record entries and referenced materials are the authority. Editing a generated report alone will not update the data.
- **park ID "why and next lead"** saves an obstacle. **retry ID** reopens it. Parked work stays visible. Use **status** for a text summary. Run **refresh** after new discoveries or changes in earlier evidence.
- **add PARENT EAST NORTH "locator" "reason"** registers a newly spotted structure, with EPSG 3301 metres. Choose a point inside the historical boundary. Check for an existing ID before adding. The new N number joins the same workflow. Link it from the parent and obtain the true extent. Make a separate child entry only for a distinct physical building. Do not count a portion twice.
- **audit** reports incomplete coverage, existing contradictions in ID links and incompatible object ownership. A passed audit means the inventory has been processed under these structural checks. It does not certify historical accuracy. Inspect unresolved items and the reliability of the primary sources separately.

The assignment deliberately has no per-session quota, automatic search substitute or generated research completion. The first run should lead to actual photo and archive searches. Unavailable evidence should remain visible. Re-run the workflow as long as needed.

## Reproducibility

The distributed index and briefs are already generated. Development utilities in tools/ can recompute them from the source release. build_index.py computes boundary coverage, membership, nearby features and distances using Shapely. write_briefs.py writes site prompts. navigator.py prepares base images for the offline map. selftest.py checks the ledger in a temporary directory. Rebuilding the initial index or briefs is unnecessary during ordinary research. No network request is made by the ledger, and no data are sent by the map. Web research is the responsibility of the working Codex session.
