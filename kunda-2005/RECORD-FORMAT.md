# Field guide to record.json

Only change the record for the site being researched. A shared archive photograph can be referenced by multiple sites. Each needs its own crop, identification argument and readings. Keep permitted source files under the case folder or in a shared archive. Link time-sensitive originals and record page, timestamp and crop references even when files are stored locally.

## Open a record

Run **python kunda.py next**. The first example at records/H0409/record.json has actual preliminary entries for the three aerials. It deliberately leaves unanswered fields open. The older case at reference/examples/H0364/evidence.csv illustrates how observations and inferred model values differ. Use your own research to populate the current case.

In inputs/, first inspect the three aerial images and then index.png. The teal outline, point or clipped boundary marks the chosen subject. Gold lines come from the historical map and pink lines are later candidates. A grid square includes a 24 m margin. Site images include a 70 m margin. These are viewing aids. Extend coverage along actual routes and across complete shared courtyards.

- **brief.json** contains register clues, identity warnings, neighbours, comparison records, suggested queries and links to individual data files. Query suggestions have not been executed.
- **map_features_60m.json** lists nearby features and distances. A long street feature can extend outside the image. Keep the local section and record its ID. Long features can be shared by multiple sites.
- **evidence.json**, **later_lod2.json**, **wall_profile_2019.json** and **context-ground.csv** provide later measurements where available. Their dates matter. Read reference/town/relief/spatial.json for profile fields. A profile starts with zero-based edge, station, easting, northing, and two outward unit vector components. The remaining values are levels at half-metre intervals from 1 to 6 m outward. Missing entries carry no measured level.
- **frames.json** records extents. North is up. Read the corresponding .pgw for the pixel-centre convention. The 2005 imagery has 0.5 m output spacing and both other composites have 1 m spacing. Enlarging a pixel does not create detail.
- A discovery N initially has a point, neighbours and surrounding imagery. Trace its actual 2005 boundary and resolve parent identity before giving it a footprint. Use an extra extent for large objects.

## Identity and decision

Keep id and target unchanged. Give summary and reason in plain language. Link the specific evidence via decision_sources, including A05. A finding of absence requires positive supporting chronology or another independent record and an explicit predecessor check. A dark patch alone is inconclusive.

| decision | Meaning |
| --- | --- |
| present | A physical structure was established for June. Respect any remaining feature uncertainty. |
| partial | A particular phase or part was present, including construction or demolition in progress. |
| trace | Only remnants or a foundation can be supported. |
| excluded | This volume belongs to a different time or falls outside the scope. Check for an earlier occupant. |
| duplicate | Another ID represents the same physical structure. Put the canonical ID in linked_ids. |
| uncertain | Existence, identity or date remains unresolved after checking multiple sources. |
| surveyed | Area review with no remaining unresolved visibility problem. Applies to G IDs. |
| limited | Area review with concealed or ambiguous parts. Name them in follow_up. Applies to G IDs. |

Use model_limit for every building. Choose omit, trace, volume, partial_detail or detail_candidate. Duplicate and excluded IDs require omit. For uncertain or trace use omit or trace. A detailed proposal needs distinct visual sources and a 2003–07 view. The level is a ceiling for work under present evidence, never automatic approval. A roof shape can coexist with unknown façades. Document uncertainties, do not manufacture a minimum detail level.

Use linked_ids for physical overlaps, successors, children, duplicate relationships and other meaningful connections. Include every N record assigned to the parent. Use conflicts and follow_up as lists of concrete text notes. When alternative dates remain possible, name both and the needed deciding evidence.

## Source records

Use local source keys, such as A05, EARLY, LATE, MAP, a date-specific image ID or ARCH01. A key must resolve within the same record. For visual sources include a visual_check giving controls, viewing direction and the visible portion. The following illustrates a real observation from the starting case.

~~~json
{
  "A05": {
    "kind": "aerial",
    "date": "2005",
    "basis": "Year of the national orthophoto layer. The local day has not been determined.",
    "location": "records/H0409/inputs/aerial-2005.png",
    "pinpoint": "K01 crop, 430 × 338 px, middle long roof near (215,169)",
    "credit": "Maa- ja Ruumiamet",
    "visual_check": "North up. Western angled block and eastern neighbour align with the local map.",
    "observation": "The two long roofs frame an open strip crossed by light paths.",
    "june_use": "Evidence for the overall 2005 layout. Narrow metal frames cannot be confirmed here.",
    "target_supported": false
  }
}
~~~

Allowed kind values are aerial, photo, video, plan, map, register, scan, document, oral_history and other. Use an actual HTTP(S) URL or a project-relative file that exists. Store a separate original_url for local copies. Give the dates of capture, publication, renovation and retrieval individually where relevant. A descriptive date range is allowed if the exact date is unknown. Use target_supported true only for the specific June fact a source supports and explain the basis. Avoid claiming all visible features have the same age.

Always inspect and register the three site-specific crops. Keep their key and location as below, replacing ID with the actual record ID.

| Key | Relative path |
| --- | --- |
| A05 | records/ID/inputs/aerial-2005.png |
| EARLY | records/ID/inputs/aerial-1993-2000.png |
| LATE | records/ID/inputs/aerial-2009.png |

Use at least one independently identifiable map, scan, primary document, register entry or plan for every structure. Search the photographic and archival routes even when a building has ample aerial evidence.

## Search log and findings

Each prefilled searches key takes a list. A search entry needs where, query, outcome and refs. Use the actual HTTP(S) location for the historical image, archive, construction and street-view routes. Include the exact words used and what you checked after finding a result. For a genuine negative search use refs as an empty list and describe the limitation or missing coverage. The three local routes need source keys. Do not copy planned queries into the log as if run. Record relevant searches beyond the first successful result.

Every findings entry needs state, detail, refs and values. The last field is an object. Use units in keys, such as top_elevation_m, height_above_site_m, sill_z_m or tread_depth_m. Save null or omit any unverified quantity. Never replace a missing dimension with zero. Unknown and not_applicable use an empty values object. Cite what was inspected even for negative or obstructed observations. Use different, concrete reasoning for each subject.

- **observed** covers a directly supported target-month fact. At least one linked source must have target_supported true with a specific basis.
- **measured_later** covers a later survey reading. Record year, datum, definition, spatial support and method.
- **inferred** covers continuity assumptions, estimated dimensions, probable colours or interpreted details. State the time gap and the reasoning.
- **unknown** identifies the missing part, occlusion or conflict. Explain the effect on the model.
- **not_applicable** explains why a topic does not apply to this object. For a duplicate, explain where the corresponding evidence resides on the canonical record.

Each detail should include confidence and the observation that might disprove it. Add separate sub-observations where a topic combines several levels of confidence. Preserve every individual entrance, elevation and yard object using parts and objects. Every survey square also requires a result and refs for each item in symbol_review.

## Parts, shared objects and checks

Use a separate item in parts for every distinguishable wing, exposed façade, entrance, stair flight, roof section, structural exception or repeated component schedule. A schedule must identify all exceptions by floor and bay. In each item provide name, position, description, status, refs and values. Use the evidence states above. Add a local ID, confidence and a date if known. For an inferred detail, keep an explicit model value separate from the historical value. Provide an elevation drawing, annotated source, dimensioned table or a reason the feature cannot be resolved.

In objects use the same fields plus a unique stable id beginning O- and a list also_seen_from. Give one site ownership of each object. Every linked observer records that ID in shared_object_refs. Two accounts of the same frame need a shared identity, not two meshes. Record conflicting interpretations in both reports and reconcile their position against a common control. For actual buildings or detached sheds, register a separate candidate.

In validation, record each test, result, limitation and refs with at least two source keys. Include source viewpoints, a withheld check where possible, and numerical residuals when justified. If no independent façade image survives, explain what could and could not be tested. For squares compare the quadrants to adjoining squares, older imagery and the map. Preserve every evidence file needed to repeat a measurement.

## Before moving on

Review the complete record and run check, finish and next with the syntax in README.md. The automated checks test structure, references, coverage and a few obvious consistency problems. They cannot detect an invented description, incorrect feature recognition, dead external link, crop from the wrong building or unsupported judgement. Conduct a separate visual review and fix any discrepancy. When evidence changes, update the affected record and file it again. Keep the same IDs and original source trail.
