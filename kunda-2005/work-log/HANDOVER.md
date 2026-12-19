# Handover

Last updated 2026-12-19, first research session.

## State

- All five packs installed. `python3 mobile.py check` reports 1,747 of 1,747 original files.
- Use the virtual environment: `.venv/bin/python kunda.py ...` (Pillow, shapely, pyproj, requests installed).
- Filed: H0409 Mäe tn 16 (present, model limit volume) and H0364 Mäe tn 20 (present, model limit partial_detail).
- Current: H0417 Mäe tn 22. Opened and prepared, record not yet written. Its register record and all annual reports of association 80113853 are saved in records/H0417/evidence. The reports contain no narrative of works. The register lists the wall finish as render, so the block was insulated or rendered at some later date that still has to be found.
- Everything else is open: 1,198 structures and 315 squares.

## New town-wide resources made this session

- `research/fotoladu/index.json` — index of 18,305 state oblique aerial photographs over Kunda, 2009–2024, with map point, date, folder and file name. None is earlier than 2009. The map point is only roughly the scene centre. The view direction is not given, so pick frames from a contact sheet.
- `research/tools/fotoladu.py` — fetches any region of a 2014-or-later frame at full resolution (6000 px and up) through the archive's tile service. Frames from 2009–2013 exist only at 1920 px: `https://fotoladu.maaruum.ee/data/<dir>/hd/<file>`.
- 16 May 2014 frames that cover the western estate well: 143293 (looking south), 148083 (looking north-west), 144039 (looking east). File stems are in the H0409 record.
- Building register API that works without login: `https://livekluster.ehr.ee/api/building/v2/buildingData?ehr_code=<code>`.
- Business register: `https://ariregister.rik.ee/est/api/autocomplete?q=<address>` finds a housing association and its former names. Annual report PDFs download from the company page; the management report on page 3 lists the year's works.

## Access problems seen from this session

- web.archive.org: connection reset by the proxy on every attempt. This blocks the kundamae20.ee galleries and work list. Retry first thing next session.
- dea.digar.ee: HTTP 403. kv.ee and kinnisvara24.ee listings: HTTP 403.
- The check command needs a real URL in `where` for web searches. `https://html.duckduckgo.com/html/?q=...` works and can be fetched with requests.

## Next steps

1. H0417 Mäe tn 22. No 2005 wall view found yet. Frames 204_0476 and 204_0477 (3 October 2005) look WEST from behind Mäe 20, but by bearing they show the Koidu street blocks H0514 and H0402 (white panels, orange-red infill, blank north-east gables), which makes them dated 2005 wall views for those two records. Mäe 22 is hidden behind Mäe 20 in them.
2. Reopen H0409 when a 2003–2007 wall photograph turns up. Its follow-up list has the concrete leads.
3. H0384 Mäe 14: it is hidden behind Mäe 20 in the October 2005 frames. Frame 204_0473 looks EAST and shows the next block of the northern row east of Mäe 20, not Mäe 14. It was repainted with colour fields by June 2010.
4. Then continue with `kunda.py next` through H0384 Mäe 14, H0491 Mäe 18, H0417 Mäe 22, the hall H0479 and so on. For each: register record, association reports, the three aerials, a north and a south 2014 frame, then searches in Estonian and Russian.

## Findings worth carrying to neighbours

- Mäe 16 differs from Mäe 20: eight balcony stacks on the south face and no communal balcony stacks on the north face. Do not copy one block onto the other.
- The large hall south of Mäe 16 (H0479, Mäe 33) had a near-white roof in 2005 and a dark roof by 2009. The Mäe 16 association calls its south side "the shop side".
- Mäe 14 already had painted colour fields by June 2010. Its 2005 state needs its own check.

## Checker rules learnt

- `where` must be an http(s) address for the photo, archive, construction and street-view search routes. For a local file, give the original address and say in `query` that the local copy was opened.
- A finding marked `observed` needs at least one source with `target_supported` true.
- A parts or objects entry cannot use the status `unknown`. Leave the part out and note it in `follow_up`.
- `research/tools/websearch.py "query"` runs a search with a recordable address and retries.

## H0417 notes so far (not yet in its record)

- 2005 orthophoto (records/H0417/inputs/aerial-2005.png, viewed at 4×): grey flat roof, long axis about 49°. North-west side has a lane with parked cars. South-east side has four entrance paths and a courtyard with a round sand patch and trees, shared with Mäe 18. Mäe 18 has a dark roof with pale patches and a separate grey-roofed part at its south-west end.
- Register 108004496: "elamu 60-korteriline", first use 1983, 5 storeys, 151 rooms, polygon 76.3 × 11.5 m.
- 2019 ground: north-west side 48.48 m at 1 m, south-east side about 48.9 m, so the site falls to the north-west.
- Frame 144039 (16 May 2014, looking east) shows only roofs and south-west gables of Mäe 22 and Mäe 18. A frame looking north-west or south-east is still needed for the long faces. Run `research/tools/prep.py ID <dir>` first for each new building; it gathers register, association, heights and aerial sheets in one step.
