# Kunda in June 2005

This is the mobile edition of the town research project. Follow AGENTS.md as the town-wide assignment. References to Codex mean the researcher working in this project. The historical standard and the queue apply to Claude Code. The single-house example is one iteration.

## Start here

1. Work in the directory containing this file. Keep the same project across sessions. Read AGENTS.md, RECORD-FORMAT.md and work-log/HANDOVER.md. Run `python3 kunda.py next`. The first run expands and checks the compressed data. No web access is needed for startup. Use Python 3.10+ and install missing dependencies from requirements.txt in a virtual environment for subsequent image and geometry operations.
2. On a new project, open FIRST-SITE.md and briefs/H0409.md. Inspect the clean 2005 image at records/H0409/inputs/aerial-2005.png. Inspect both comparison years and then the labelled index. Read the site packet and continue the unfinished record. Recheck H0364 next. Follow the queue on subsequent sessions.
3. The 2005 tiles are the original files at 0.5 m output spacing across town. Earlier and 2009 comparison windows are included for the first 12 default tasks. When a comparison is missing elsewhere, run `python3 mobile.py fetch` once if public map access is available, then reopen the ID. This requests up to eight documented public JPEG tiles. Newly fetched material is kept separately. Check dates, attribution and visual alignment. The offline alternative is the Comparison pack described below. Keep missing checks open if neither source is available.
4. Search the web individually in Estonian and Russian. Open the sources and inspect the actual images. Distinguish observed June conditions, observations at other dates, personal recollections, inferences and unresolved points. Do not equate present finishes with 2005 finishes. Every building, yard, industrial site, harbour structure, garage and outbuilding needs its own review. Follow the areas and new discoveries too.
5. Work on the actual records, run the prescribed checks and continue while the session permits. Save partial findings and the next concrete lead in work-log/HANDOVER.md. The queue is preparation for research. Never mark a case complete on the strength of the supplied brief, a source link or a model alone.

## Local evidence for the opening sites

Read reference/Kunda-2005-Codex.md and reference/examples/H0364/evidence.csv. The six photographs embedded in the larger viewer have already been extracted for you. Original links are in reference/sources/archive.tsv and the evidence table.

| Files | Use |
| --- | --- |
| reference/history/data/161_6119.JPG and 161_6121.JPG | 31 January 2005. Study the courtyard, balconies, windows, rug frame, plinth and steps. Snow limits riser evidence. |
| reference/analysis/204_0473.jpg, 204_0476.jpg and 204_0477.jpg | 3 October 2005. Check the rear swing frame, ground and paving work. Check whether each feature predates June. |
| reference/history/data/289_8979.JPG | 15 February 2007. Compare the west lawn and identify intervening changes. |

The resident recalls metal rug-beating frames, possibly on both sides of the shared lawn, a swing frame behind Mäe 20 and possibly unfinished end walls. Test these separately. Keep the rear distinct from the courtyard facing Mäe 16. Do not infer seats, exact step counts, June paint or a wall finish from memory alone. Record each shared object once.

## Optional files

The original README describes the full release. Start without any add-ons. To import a supplied pack run `python3 mobile.py add "/path/to/pack.zip"` from this project, substituting the actual file. Install each pack as it becomes available. Do not extract the starter over work in progress.

| Optional file | Contents |
| --- | --- |
| Kunda-Comparison.zip | Full historical 1993–2000 composite and 2009 mosaic, plus the three 2010 oblique photos. Run `python3 kunda.py open ID` to fill missing comparisons. |
| Kunda-Photos.zip | The remaining 37 oblique photos, from 2009 and 2013. All 126 catalogue links are in the starter. Check the catalogue for remote originals if needed. |
| Kunda-Mae20.zip | Offline 3D viewer, GLB, illustrated PDF and renders. Use the original photographs to evaluate the model. |
| Kunda-Technical.zip | Full GeoPackage, survey rasters and model inputs, cached tiles and an original progress map. The original map stays under phone/original/generated/ to avoid replacing progress. |

Use `python3 kunda.py refresh` to build the current offline working map from the included aerials. A map is a visual index. Inspect the native imagery for findings. Running `python3 mobile.py check` verifies starter sources and reports available add-ons. The original tools/selftest.py expects all local photos and comparison data. With all four packs installed, `python3 mobile.py restore ../Kunda-Original` can recover the 1,748 original files into a new directory. That historical copy excludes later research. Keep the working project.

The distribution preserves original checksums, all 1,201 candidate briefs, all 315 area briefs, heights, terrain, 2019 wall profiles and source geometry. Compressed text and numerical tables expand on first run. The mobile launcher supports missing comparison data without relaxing the original filing checks. See phone/original/kunda.py for the original launcher.
