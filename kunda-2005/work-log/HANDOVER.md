# Handover

Last updated 2026-12-19, first research session.

## State

- All five packs installed. `python3 mobile.py check` reports 1,747 of 1,747 original files.
- Use the virtual environment: `.venv/bin/python kunda.py ...` (Pillow, shapely, pyproj, requests installed).
- Filed: H0409 Mäe tn 16 (present, model limit volume) and H0364 Mäe tn 20 (present, model limit partial_detail).
- Filed: H0417 Mäe tn 22 (present, model limit volume). South-east face known from a 2014 oblique (six balcony stacks, four entrances). North-west face not seen in any source. A loan of about 795,000 kroons was outstanding at the end of 2008 (ran to October 2018); what it paid for is open. Balcony railings renovated 2020.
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

1. H0417 is filed. Open leads: a view of its north-west face, the purpose of the pre-2009 loan, Russian-language searches (engine returned empty lists), the Orthodox congregation listed at the address. Frames 204_0476 and 204_0477 (3 October 2005) look WEST from behind Mäe 20 and show, left to right, Koidu 85 (H0402), Koidu 83 (H0330) and Koidu 81 (H0257): white panels, orange-red infill, blank north-east gables. An earlier note naming H0514 was wrong; H0514 (Koidu 87) is hidden in them.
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


## Session notes added later on 2026-12-19

- Filed so far: H0409, H0364, H0417, H0304 (Koidu 77 house), H0354 (Koidu 85a brick substation), H0288 (Koidu 79 house), H0268 (its outbuilding), H0290 (kindergarten shed, standing 2005, gone by 2009, model limit trace).
- New tools: `research/tools/frames.py E N RADIUS out.jpg [years]` lists indexed oblique frames near a point and makes a contact sheet (map points are unreliable, some show forest); `research/tools/rec.py` has helpers for writing records (see any w*.py pattern in the records: sources, findings F(), parts P(), objects O()).
- Best oblique frames for the Mäe/Koidu estate: 2014-05-16-10-53-53 (id 148083, nex7, looks north-west; crop x300–2100,y700–1500 shows Koidu 81 (top right, grey roof), Koidu 83 (centre, black roof), Koidu 85 (lower left, grey roof), the substation and Mäe 22; crop x0–1000,y1350–2050 shows Koidu 87, the pharmacy Mäe 18a, Mäe 18 and Mäe 22, saved in research/fotoladu/img), 2014-05-16-09-50-30 (id 143620, near-vertical, west up; kindergarten and Koidu 77/79), 2016-09-09-10-54-16 (id 1032957, a7r; kindergarten, Koidu 77/79, Mäe 20 area), 2014-05-16-09-56-06 (id 144039).
- New source: research/photobuildings/kunda-buildings.tsv, 76 catalogue rows with type-project codes per address (volunteer data, unconfirmed). Lead not reachable from this session: arhitektfoto.ee/gallery/387 (plans and photos of the Koidu–Mäe quarter). Try it first in a new session.
- The kindergarten at Koidu tn 75 is "lasteaed Kelluke" (H0265). Leads: lasteaedkelluke.ee, its Facebook page, a Yandex Maps gallery, et.wikipedia "Koidu tänav (Kunda)".
- Checker rules learnt: an object's `also_seen_from` list forces every listed, already filed record to carry the object id in `shared_object_refs` (status shows these as issues). When filing H0514, H0402, H0491, H0265, H0257 add the ids that name them: O-H0417-LANE-NW (H0402), O-H0417-COURT-SE and O-H0417-ROUND-PATCH (H0491), O-H0354-SLAB (H0330), O-H0290-SANDPITS (H0265). Validation `test` text must be at least 4 characters. The same sentence must not repeat across findings.
- Never list a search in a record unless it was actually run; one slip in H0290 was caught and replaced with the real query and result.

## Update: first survey square filed (G0314)

- G0314 filed as `limited`. Two discoveries registered: N0001 (small shed, Koidu tn 79 garden, 641735 E 6598977 N) and N0002 (grey roof north of kindergarten shed H0290, 641787 E 6598976 N, gone by 2009). Both need their own records.
- Area records: leave `shared_object_refs` empty. The checker wants a reciprocal link that a square cannot receive (`also_seen_from` accepts building IDs only). Name the member objects in the `shared_objects_and_landscape` finding instead. Objects owned by a square (O-G0314-MAIN-ROAD, O-G0314-MEADOW) work normally; add their IDs to the `shared_object_refs` of each building listed in `also_seen_from`.
- Aerial crop for a square is 496 px = 248 m (2 px per m); the square is the central 400 px. E = 641576 + px/2, N = 6599024 − py/2 for G0314.
- Open leads in G0314: pale object at about 641708 E 6598993 N; red-brown objects on the Koidu tn 81 lawn; small dark roof at about 641804 E 6598810 N just outside the east edge.

## Update: N0001, N0002 filed; kindergarten written sources

- N0001 filed `present`, trace only: small garden structure (greenhouse, frame or light shed) on the Koidu tn 79 plot. N0002 filed `uncertain`, omit: grey mass north of shed H0290, roof or tree not settled.
- `linked_ids` may hold only building and discovery IDs (H, L, N...), never a G square.
- New written period source in `research/kelluke/` (see its README): the kindergarten's development plan adopted 13 January 2005 (yard had a wire-mesh fence, building decaying, yard in poor state; roof repair planned 2005, windows and pool 2006, yard works 2005–2007) and the kindergarten history page (opened 17 March 1986, renovated 2006, playgrounds built summer 2008, new fence 2017). Use both when doing H0265. Riigi Teataja needs a browser: load the act page with Playwright, take the "Lisa" link, then curl the PDF.
- Other Kunda institutions probably have similar 2004–2006 development plans in Riigi Teataja (school, sports hall, library, club). Search "Kunda arengukava 2005" there for each public building.

## Update: water works filed (H0211, H0201), squares G0214, G0213

- H0211 Koidu tn 44a water treatment station: built 1999 (parish water plan) / first use 2000 (register); white silicate brick, hipped metal roof; filed partial_detail from 2019 air photo and 2024 ground photo. H0201 Koidu tn 44 old pump house: grey plaster, flat roof, older than 1999; filed volume.
- New source folder `research/kundavesi/` (README inside): Viru-Nigula water plan 2025–2037 with 2024 photos. Leads from it for later records: the Aia street well pump house was demolished in 2008 (stood in 2005); Jaama tn well house photo (fig4a); fire water tanks at Jaama tn 1, Tööstuse tn 8 and 10; Lontova/harbour wells at Lontova tee 8A, Sadama tee 27, Sadama tn 6. The plan also covers sewage pumping stations and the treatment plant (search uvka.txt for "reoveepump" and "reoveepuhasti").
- DuckDuckGo HTML throttles (HTTP 202, zero results) after many queries. Wait or use the session WebSearch tool; record the URL of the result actually used as `where`, since the checker wants an http address.
- `research/tools/gprep.py GID OUTDIR` prepares a survey square (4× image, comparison strip, px-to-map rule).

## North wetland squares (G0410, G0409, G0408) — filed limited
- North of the terrace wood the ground is open and wet, with a large still water body (near-black in 2005, bright green in 2009). Identified while filing G0407 as a coastal lagoon behind a reed spit on the open sea (Fotoladu 5932010, 8 May 2022; object O-G0407-LAGOON). Its name is still not found. The 2025 water plan (research/kundavesi/uvka.txt, section 1.3.4) lists the parish lakes and none fits. Next lead: a base map of about 2005 or the environmental register (EELIS) for the name and type.
- The earlier composite disagrees with 2005 in G0408 (pale textured surface where water is, dark where shore is). Open.
- Objects filed: O-G0410-WETLAND, O-G0410-CHANNELS, O-G0410-POOL-E.
- uvka.txt lines 1330–1352 list the town's open ditches and culverts (Koidu tn along the road opposite the kindergarten, end of Koidu tn after the water station, between Koidu tn and Astangu). Use for O-G0213-DITCH and later street squares. It is a 2025 list, so check each ditch on the 2005 image.
- gprep.py now handles clips made of several polygons.
- later.py (research/tools) builds an "excluded" record for a house built after 2005 on an unbuilt plot; each still needs its own look at the images, EHR and searches.
- G0407: white object at 641911 E, 6600266 N in all three image years, filed as O-G0407-BOULDER (inferred). Pale specks in the lagoon may be boulders too.
- fotoladu.py: second argument is the camera folder from the index path (a7r3 etc.), not K1/K2.

## Toolse tee 15 — station yard ("Kunda kordon"), filed 2026-12-19
- Notes and sources: research/kordon/README.md; shared record helpers in research/tools/kordon.py (2013 oblique source, lease-document source, web search entries).
- Filed: H0134 (store, 1962, roof re-covered after 2005), H0125 (long main building, no register record), H0131 (shed), square G0511 (objects O-G0511-ROAD, O-G0511-TOWER for symbol S1151, O-G0511-MAST for symbol S1153).
- Best view: Fotoladu 16680, 14 May 2013, 1920 px, from the west. East crop shows H0121 (grey roof by a red and white lattice mast), the two-storey blue-roofed building further east, the car park, and rubble where H0140 and a small box stood in 2005.
- Still to file in this yard: H0141, H0140, H0121, H0123 and others; add O-H0131-PAVED-YARD, O-H0125-LAWN, O-G0511-MAST etc. to their shared refs and to the owners' also_seen_from.
- In the 2005 image the red and white mast by H0121 shows as a long orange-and-white streak leaning north-east. Two red oblongs and two dark vehicles stand on the paved yard.
- Coast squares G0306–G0510 filed limited; straight ditch-like line O-G0509-LINE ends at the creek of O-G0510-POND. A second line from the lagoon shore to it is later than 2005 (seen 2009 only).
- frames.py lists frames by map point, which is NOT the scene centre for obliques; always view the contact sheet.

## Astangu tn / Toolse tee 19 new houses and squares G0411, G0412 — filed 2026-12-19
- All later outlines here are forest in the 2005 image and filed `excluded`: L0816, L0753, L0830, L0815, L0886, L0742, L0754, L0755, L0743 (earlier: L0760, L0875). The 2009 image shows the first buildings; L0755 is roofed in 2009 although the register says 2022.
- Written source: research/astangu/README.md. A 2026 Viru-Nigula planning paper says the "Toolse tee elamupiirkonna II osa" detailed plan was adopted in 2005 (month unknown). Still to find: the plan itself.
- later.py now accepts `ehr=None` for outbuildings with no register record; give the house's register record as `extra_sources` (copy its ehr.json into the evidence folder) because an exclusion needs one source besides the aerials.
- Address searches for "Astangu tn N" return only Tallinn. Not worth more than one ET and one RU query per house.
- G0411 object O-G0411-STRIP (open grass strip, later the sandy road); G0412 object O-G0412-OLD-RIDE (ride open before 2000, overgrown by 2005). Open points: grey-pink oval near 641815 E, 6599419 N; canopy hole near 641989 E, 6599373 N.

## Koidu tn 69 and 69a — filed 2026-12-19
- H0245 Koidu tn 69a: brick box 8.6 × 6.7 m with flat roof, probably a substation (wires from the north wall in 2018); no register record; address object ME02630930. Object O-H0245-PLOT (dug plot south of it in 2005; kindergarten car park there by 2009).
- H0236 Koidu tn 69: 60 flats, 1984, type 111-66-6 by PhotoBuildings. Entrance aprons on the south, stair bays on the north; six balcony stacks on the south. Annual reports 2009–2025 show no facade insulation (still waiting for the renovation loan in 2025), so the 2014/2018 obliques (Fotoladu 148083 and 1663416) stand in for the faces. Roof paler in 2005 than later; repair loans 2007/2008 unnamed.
- Objects owned by H0236: O-H0236-PARKING-N, O-H0236-TREE-ROW, O-H0236-YARD-S. When filing H0299 (Koidu tn 71) and H0255 (Koidu tn 73) add O-H0236-YARD-S to their shared refs and to its also_seen_from.
- Fotoladu 148083 (16 May 2014, nex7, from the south-east) covers the whole west estate; 1663416 (10 May 2018, a7r2, from the north) covers Koidu 69, 69a, 71, 73 and the kindergarten. 1032957 (9 Sep 2016, a7r) is a steep view of the kindergarten and Koidu 69a.
- The 2006 map draws a ditch 4–6 m wide north of the lane behind Koidu tn 69 (R2182, R3072); describe it in square G0413.

## Mäe tn 14, Mäe tn 33a and square G0413 (filed)

- G0413 filed (limited). Owns O-G0413-DITCH (ditch with tree belt north of the forest lane) and O-G0413-OLD-TRACK.
- H0447 (Mäe tn 33a) filed: brick box, probably a substation, flat felt roof, door on the east face, vent slot on the north face. Owns O-H0447-LAWN (triangular lawn east of the shop hall). West face never seen in light. Map label "el" lies 21 m south; meaning not settled.
- H0384 (Mäe tn 14) filed. KEY POINT: the association took a loan in 2006 and did a large, unnamed renovation in 2007. The yellow and dark red paint seen in 2010 and 2014 must NOT be used for 2005. The catalogue lists Mäe 14, 20, 22 and Koidu 69 as type 111-66-6 and Mäe 16 as 111-133-3, so Mäe 20 (photographed January 2005) is the best stand-in for Mäe 14's 2005 walls. Owns O-H0384-NORTH-GROUND and O-H0384-TREES-S.
- Useful for later records: Mäe tn 12 (H0361) had a near-white new roof in 2005. The shop hall Mäe tn 33 is listed in the catalogue as a shop of 1988, architect I. Jalas; it carried a Konsum sign in 2017 and its roof was near white in 2005 and dark by 2009. Fotoladu crops: frame 148083 x 1950–2650, y 1780–2200 (Mäe 14 south), frame 143293 x 2150–2900, y 2020–2480 (Mäe 14 north), frame 1307784 x 3500–4700, y 1700–2600 (hall yard and 33a).
- Fotoladu frames in the "own" folder (2009–2013) have no deep-zoom tiles; only the 1920 px copy at data/img/own/<month>/hd/<file> can be fetched.
- Lead not yet opened: viru-nigula.ee town paper PDF "mai_juuni2010.pdf" turned up in a search for Mäe 14.

## Mäe tn 31 and the kindergarten Koidu tn 75 (filed)

- H0426 (Mäe tn 31) filed: 1959 brick building with hipped sheet roof, seven flats and four service rooms on a corridor. Use in 2005 unknown. Owns O-H0426-DRIVE and O-H0426-TREES.
- H0265 (kindergarten Kelluke) filed. Renovated 2006, playgrounds 2008: the 2014 white walls, canopy, fire stairs and car park are NOT 2005. Roof near black in 2005 (roof repair was planned for 2005). Owns O-H0265-FORECOURT, -SOUTH-STRIP, -COURT, -EAST-YARD (H0245 carries the ref), -SOUTH-LAWN. Carries O-H0290-SANDPITS and O-H0304-BOUNDARY-E.
- New discovery N0003: play shelter in the kindergarten east yard, about 6 × 14 m, near 641877 E, 6598976 N, there before 2000, gone by 2009. Needs its own record (pattern: scratchpad wn2.py for N0002).
- H0384 south face settled from frame 1307784 (2017): single corner balcony stacks, double inner stacks, four doors with canopies.
- N0003 filed (present, trace). H0361 (Mäe tn 12) filed: large-block house of 1973 with a low pitched roof; roof near-white asbestos-cement sheets in 2005 and 2009, replaced dark under a 2013 loan. Entrances and glazed stair bays on the SOUTH (street) face, balconies on the north. Owns O-H0361-NORTH-LAWN and O-H0361-PATHS-S.

## Mäe tn 29 (filed)

- H0400 filed as present. Eight-flat timber house of 1960. Roof near white with six chimneys in 2005; green by 2009 (roof loan 2008, reports 80250834). Green roof in 2014/2017 photos is not for 2005.
- Not seen: doors, east and west sides, 2005 wall colour. Gables in 2014: white south (four windows per floor), pale grey north (two window columns).
- A sales advert on etuovi.com (eight-flat 1960 house on Mäe street, insulated facade, new roof) has no house number; not used. Like houses: Mäe 29, H0387 to its east, Tähe 2 to its south, H0434 and H0483 further south-east, so check it when filing H0445.
- Parts with status must not use the bare word "unknown" (checker rejects it); use "not seen in any source".
- H0426 wording fixed (roofs of Mäe 29 and Tähe 2 are low-pitched, not flat).

## Tähe tn 2 and the shed range north of it (filed)

- H0445 Tähe tn 2 filed as present: like Mäe 29; pale sheet roof in 2005 and 2009, replaced 2012, house insulated 2020 (reports 80337050). Walls in 2014/2017 are still the old bare beige plaster.
- H0415 filed as present (volume): yard shed range, grey stepped roof, about 3.3 m high. L0881 filed as duplicate of H0415 (later strip along its south side).
- Track O-H0400-TRACK-SE is shared by H0400 and H0415.
- Next in this yard: H0404 (small roof 4 m north-east of the sheds, gone by 2017?), H0387 and H0434 (like houses; H0434 still had its old pale sheet roof in 2017, a good guide to how all four roofs looked in 2005), L0812/H0457/H0472 (shed row south of the yard road), H0483 (house with garden).
- A two-pole power-line frame stands about 6 m east of the shed range in 2014/2017 (near 641975 E, 6598832 N); check for 2005 when filing H0404.

## Mäe tn 27 (H0387) and shed H0404 (filed)

- H0387 is Mäe tn 27 (register 108004430, eight flats, 1960, status demolished), not Tähe tn 2a. Standing in summer 2005 with a whole pale roof, ridge east–west; lawn by 2009. No photo found; demolition year open (2005–2009).
- H0404: small shed 6 × 3.6 m, there in 2005, gone by 2009; height unknown; filed as trace.
- Useful tool: `https://livekluster.ehr.ee/api/geoinfo/v1/getgeoobjectsbyaddress?address=Kunda%20M%C3%A4e%20tn%2027` finds register codes by address, also for demolished buildings that the brief lacks. Try it for every candidate without a register code.
- Source kinds allowed: aerial, photo, video, plan, map, register, scan, document, oral_history, other. Aerial/photo/map sources need a `visual_check` text.

## Tähe tn 4a and the shed row (filed)

- H0434 Tähe tn 4a filed as present: 1968, twin of the others; it kept its old corrugated asbestos-cement roof to 2017 (seven or eight brick stacks). Use its 2017 crop as the guide to how the roofs of Mäe 27, Mäe 29 and Tähe 2 looked in 2005. Doors still not seen on any of the twins.
- H0457 filed as present (volume): shed row of two registered sheds (120865245 of Tähe tn 2, 120865250 of Tähe tn 4a). L0812 is the later shape of the west shed: file as duplicate of H0457.
- Register codes found by address for the next ones: H0472 = puukuur 120798349 (Tähe tn 4); H0483 = elamu 108003940 (Tähe tn 4); H0464/H0474 = kuur 121440952 (Tähe tn 4d); H0408 = kuur 108004422 (Mäe tn 25a).
- Shared: O-H0445-YARD-ROAD (H0445, H0457, H0434); O-H0434-PATH-E.

## Koidu tn 71 (filed)

- H0299 filed as present: 60-flat panel block of 1986. Fully renovated under a 2014 loan (green facade by 2018). The May 2014 obliques (148083 south, 143293 north) still show the old state: white bands, red-brown window strips, four south doors with yellow canopies, six balcony stacks south, four stair bays with rear doors north. Outer doors renewed 2011, rear steps 2010.
- Shared: O-H0236-YARD-S (H0236, H0299), O-H0361-NORTH-LAWN (H0361, H0299). New objects O-H0299-PARKING-N, O-H0299-PATHS-S, O-H0299-LOOP-W.
- Next: H0255 Koidu tn 73 (catalogue type 111-66-0); carry O-H0236-YARD-S and add H0255 to its also_seen_from.

## Square G0414 (filed, limited)

- Owns O-G0414-MAE-STREET (refs carried by H0361, H0384, H0400, H0387) and O-G0414-SIDE-ROAD (H0400, H0445). When filing H0378 (Mäe tn 25), H0426-like neighbours or the shop hall, add them to these objects' also_seen_from and carry the ref.
- Open small items: white round objects on lawns (641961 E, 6598918 N and two south of the kindergarten), sandy patch near 641878 E, 6598899 N.

## Pargi tn 30 yard and the Tähe tn 1 garage row (filed)

- L0694 = whole garage-office building Pargi tn 30 (register 108004482): dark-roofed two-storey office (south 35 m of the west wing) and red-roofed garage wings in 2005. H0541 is the office part only and is filed as duplicate of L0694.
- H0494 = 46-box brick garage row Tähe tn 1 (register 108004220), 71 × 13.9 m; its 2006 map shape wrongly includes the red garage wings of Pargi tn 30.
- H0538 = long timber store shed (register 108004483, matched by footprint); H0524 = small block store (108004484, matched by footprint); H0561 = gate house (108004481), only a weak mark under trees in 2005.
- Shared object O-L0694-YARD (service yard) is carried by H0538, H0524, H0561.
- Frame 143293 (2014, from north) is the only view of the office's road side: pink lower floor, green upper band, entrance pad at the north end of the office. Whether this finish existed in 2005 is open.
- Useful lookup: `https://livekluster.ehr.ee/api/geoinfo/v1/getgeoobjectsbyaddress?address=Kunda%20Pargi%20tn%2030` lists every register object of an address, including ones with only a point.
- Open: building years of all five, the 2005 user of the office, door colours of the garage row in 2005, any ground photo 2003–2007.

## Pargi tn 26, Pargi tn 3 and 5 and the green land south of Pargi street (filed)

- L0752 (Pargi tn 26, business building of 2008): excluded. In 2005 the plot was a green with an orange-brown paved place and paths (objects O-L0752-PLACE, O-L0752-PATHS, O-L0752-PATH-W). What the paved place was is open.
- A pale-roofed block seen before 2000 at the west edge of that field (just east of the store shed H0538, about 641858 E, 6598727 N) was gone by 2005. Not a candidate; find its address and demolition date when square G0415 is surveyed.
- H0569 Pargi tn 5 and H0562 Pargi tn 3: twin 1960 timber houses, gable to the street. Pargi tn 5 kept its old asbestos-cement roof to 2017 (guide for 2005). Pargi tn 3: association from 19.06.2002; new roof 2009, apron 2009–2010, new outer doors 2010; wall insulation undated (2002–2009). Doors of both unseen.
- H0588 = brick shed of Pargi tn 5 (register 108004420 by size), dark roof in 2005, ruin by 2017. H0585 and H0582 = shed pair of Pargi tn 3; L0660 = later larger shape of H0585 (duplicate).
- H0581 and H0592 = roofless foundations (trace). H0609, H0603, H0602, H0596 = small sheds left from a longer row seen before 2000; H0609 gone by 2009.
- Unmapped in 2005: a pale mound with red-brown middle about 10 m south-east of H0596 (about 641957 E, 6598658 N); a white object at the south-west corner of H0592. Record with the square.
- Lead not yet opened: college thesis "Kunda linnas Pargi, Pargi põik ja Tähe tänavate teekatete rekonstrueerimise projekt", dspace.tktk.ee/handle/20.500.12863/2406 — may hold street photos and the pre-reconstruction state of these streets.
- Method note: positions in the 2017 oblique 1307784 for small sheds were matched by an affine fit through three known roofs, then by pattern; not measured.

## Tähe tn 4 plot (filed)

- H0483 house Tähe tn 4 (present, partial detail): register 108003940, first use 1931, log house with boards and a brick part. Pale asbestos-cement roof in 2005 and still in May 2014; black roof by June 2017 (do not use for 2005). Objects recorded here once: O-H0483-GARDEN (hedged garden), O-H0483-PATH-S (orange-brown path to Pargi street), O-H0483-TREE-ROW (hedge and tree row along Pargi street).
- H0472 woodshed (present, volume): register 120798349, 1931, boards and natural stone; L-shaped roof in 2005; black-roofed east part of 2017 is later.
- H0474 large shed and H0464 small shed (present, volume), address Tähe tn 4d. Open conflict: the only register shed there (121440952, 12.0 × 4.4 m, east–west) fits neither roof seen 2005–2017.
- L0812 (duplicate of H0457): west half of the shed row. Tähe tn 2 association built a new woodshed in 2020; place not stated.
- Web searches in Estonian and Russian found nothing on this address. Lead not yet followed: National Archives (ra.ee) plot plans of Kunda borough, 1930s.
- Next in queue: square G0415 (carry the leads listed above for it: demolished block east of H0538, pale mound, do not record the Pargi street tree row twice, it is O-H0483-TREE-ROW).

## Square G0415 (filed, limited)

- Owns O-G0415-PARGI-STREET.
- New finding: the 1993–2000 composite shows two more twin-type houses, gone by 2005: one north of Pargi street at about 641855–641873 E, 6598717–6598741 N (land parcel Pargi tn 28 today) and one south of it at about 641865–641884 E, 6598675–6598698 N (probably Pargi tn 7; nothing registered). Foundation H0581 lies inside the southern footprint; its record was amended. Enlarged crop: records/G0415/evidence/early-lost-houses-10x.png. Demolition years not known.
- Open: pale mound near 641959 E, 6598658 N; small red object at the street edge near 641867 E, 6598709 N.

## Pioneeri tn 4 and the shop hall Mäe tn 33 (filed)

- H0489 Pioneeri tn 4 (present, partial detail): timber eight-flat house of 1961, register 108004252, no association found. Near-white roof in 2005 and 2009; black bitumen roof with five rendered chimneys by May 2014. One east door near the middle. Objects: O-H0489-PLAY-PATCH (brown patch south-west, playground later), O-H0489-PATHS.
- H0479 shop hall (present, partial detail): register 108004525 "Männiku kauplus". Catalogue card photobuildings.com/object/193676 (saved in evidence): project 1985, built 1988, architect I. Jalas, two sales halls, café-bar, bottle point. Roof near white in 2005, grey 2009, dark grey 2014. Yellow walls, Konsum sign and yellow board fence are shown only from 2014; the 2005 sign and colours are OPEN. Objects: O-H0479-YARD, O-H0479-WEST-FRONT. Carries O-H0409-TREES-S and O-H0447-LAWN.
- H0475 and H0503 (duplicates of H0479): yard canopies under the hall roof.
- Fotoladu crops: hall in 1307784 x 3380–4320, y 1700–2380; in 148083 x 1340–1900, y 1940–2400; in 143293 x 2880–3480, y 1780–2300. Pioneeri tn 4 in 1307784 x 3050–3650, y 1560–1940; in 143293 x 3400–3740, y 2000–2280.
- In frame 1307784 (x 2000–5000, y 1200–3000 at half scale) the school buildings south-west of the hall, the pink-white building with a new metal roof and the car park with stalls are all in view, useful for the Pioneeri tn 1/1a records.

## Mäe tn 18 (filed)

- H0491 (present, partial detail): panel block of 1981, register 108004493, association 80113362. KEY POINT: fully renovated May–December 2018; end walls, plinth and stairwells were still unrepaired in 2010–2013. So the May 2014 and June 2017 obliques show the old walls: pale panels, six balcony stacks (1, 2, 2, 1) with dark red-brown fronts and four canopied doors on the south-east, four recessed stair bays with rear steps on the north-west. Near-black patched felt roof in 2005. Owns O-H0491-PARKING-SE; carries O-H0417-COURT-SE and O-H0417-ROUND-PATCH.
- The pharmacy Mäe tn 18a (L0750) joins its south-west end: blue-grey flat roof about 22 × 18 m in 2005; one storey, shop front with blue sign and arched porch in 2017. Not yet filed. Fotoladu crops: 1307784 x 2100–3450, y 1150–1600; 143293 x 3560–4500, y 2180–2560.

## Market place Pioneeri tn 1 / 1a (filed)

- In 2005 a small market stood south of the shop hall: a paved court with three red-roofed stalls in a row (H0565 west, H0566 middle, new find N0004 east), a box cabin on the grass strip (H0558, plot Pioneeri tn 1a, still there 2014–2017) and a white kiosk further north (new find N0005, gone by 2017). The stalls were there before 2000 and gone by May 2014. O-H0565-COURT is owned by H0565.
- No register records (both plots hold no buildings) and no web source on the Kunda market. Leads: town council street-trading rules of 2008 and 2016 on riigiteataja.ee; town paper viru-nigula.ee "mai_juuni2010.pdf".
- Still unrecorded small things on the court in 2005: a white roof about 3 × 4 m near 641748.5 E, 6598706 N and a cream object about 2 × 3 m just south of it (described inside O-H0565-COURT only).
- Discoveries are added with `python3 kunda.py add PARENT_ID E N "label" "why"` (the first argument is the parent record, not the new ID), then `open N000x`.
- Next in queue: L0750 (pharmacy Mäe tn 18a).

## Pharmacy Mäe tn 18a (filed)

- L0750 filed as present / partial_detail (it stood in 2005; it is not a duplicate of H0491 although the 2006 map joins the two). Register 108033285; catalogue card photobuildings.com/object/193756 saved: project 1980 (Eesti Maaehitusprojekt, architect E. Hein), finished 1986, cellar rooms.
- 2005: blue-grey flat roof with about ten dark dots, hard strip before the street front, road round the south-west end to a low rear yard (object O-L0750-SERVICE-ROAD). Ground falls about 2.3 m front to rear.
- Front details (shop bay, arched porch, red-brown door, small windows) come only from 2014/2017 obliques. Open: 2005 sign and firm, frames, whether the porch is original; the 1980 project drawings. Searches in Estonian and Russian found nothing.

## Ehitajate tn 9 (filed)

- H0549 filed as present / partial_detail. Register 108004239, first use 1959, one-storey plastered brick works building of five parts (hall, south lean-to, east wing, west wing with chimney, north-west annex). Catalogue card photobuildings.com/object/196606 files it as a boiler plant used as car workshops, with no dates; the use in 2005 is open.
- 2005 roofs: hall and east wing blue-grey, west wing and lean-to dark, annex near white; dark grey felt by 2014. Wall colour (pale yellow-cream) known only from 2014.
- The playground patch north-east of it is the object O-H0489-PLAY-PATCH (owned by H0489; H0549 added to its also_seen_from). New objects: O-H0549-POST-ROW (fence posts), O-H0549-YARD-SW.
- Leads: what the building was built as in 1959; ground photo of the east face.

## Ehitajate tn 4 (filed)

- H0584 filed as present / partial_detail: a two-storey white rendered house 33.8 × 14.8 m with a tall hipped roof of pale square tiles. It stood in 2005, 2009 and May 2014 (Fotoladu 148083, 143293) and was gone by June 2017 (1307784, bare soil). No register record exists (address query returns only utility networks), so year and use are open.
- Leads: demolition date 2014–2017 (town paper, council decisions); what the house was; a ground photo.

## Ehitajate tn 8 (filed)

- H0617 filed as present / partial_detail. Register 108004253, 1959, two-storey plastered brick house of 16 flats, C-shaped plan. Association 80204490 was founded in 2004 as "Ehitajate 3" (older house number).
- Full rebuilding 2011 to summer 2012 (roof, insulation, all windows and doors), so the 2014 obliques (pink walls, blue-grey metal roof) do not show 2005. 2005: near-white asbestos-cement hipped roof with about six ridge stacks. Walls, entrances and colours of 2005 are open.
- Objects: O-H0617-EAST-LAWN, O-H0617-WEST-GARDEN (also seen from H0584; H0584 refiled with the reference).
- Leads: photo before 2011; reconstruction project drawings; scanned reports 2005–2010 (no text layer) not read; date of renumbering 3 → 8.

## Ehitajate tn 7 (filed)

- H0601 filed as present / partial_detail. Register 108004359 (no year; now a guest house), one-storey plastered brick house 29.7 × 12.8 m, hipped roof with cross gables. 2005 roof near-white asbestos cement; reroofing in dark brown caught half-done in May 2014 (Fotoladu 148083/143293), finished by 2017.
- Object O-H0601-LOOP-TRACK lists H0597 in also_seen_from: when H0597 is filed, put 'O-H0601-LOOP-TRACK' in its shared_object_refs.
- Catalogue card photobuildings.com/object/195882 ("Ehitajate, 7", fire depot, type project TD-3, now car workshops) most likely describes H0597 (Ehitajate tn 7a), which has a tower in the 2014 view.
- Leads: use in 2005; photo before 2014; building year.

## Ehitajate tn 7a (filed)

- H0597 filed as present / partial_detail. Register 108004367 "pesumaja" (laundry), no year; catalogue card 195882 files a fire depot of type project TD-3 (now car workshops). Hall 38.8 × 17.7 m with a tower about 13.7 m high and a flat annex at the north end; the tower and its shadow are clear in 2005.
- Run-down grey render and black felt roof in 2014/2017. Use in 2005, building year and hall eaves height are open. Object O-H0597-YARD-W; shared ref O-H0601-LOOP-TRACK (reciprocal done).
- Lead: municipal paper "Meie Kodu" November 2014 (viru-nigula.ee) has a piece on 100 years of the Kunda fire brigade that may name the old depot.

## Shed row at Ehitajate tn 8 (filed)

- H0633 filed as present / volume: shed row 25 × 7 m, whole before 2000, half-ruined in 2005 (north 10 m roofed, south 15 m roofless), same in 2009, cleared to bare earth by May 2014 (Fotoladu 143293). No register record. Shares O-H0617-EAST-LAWN.
- The 2014 frame 143293 (crop x 3300–4300, y 700–1500) also shows Ehitajate tn 2 (H0660) still unrenovated: beige walls, grey sheet roof with many chimneys; and the long garage row with red doors east of the street.

## Old polyclinic plot, Ehitajate tn 5 (filed)

- H0642 main house (present / partial_detail): register 108004369, 1959, outline labelled "end. polikliinik"; now social and health centre. 2005 and 2009 near-white hipped roof with a small east cross gable; green metal roof by May 2014. Use in June 2005 not confirmed. Objects O-H0642-TREE-ROW-E, O-H0642-YARD-W (also H0622, H0645), O-H0642-SQUARE-E.
- H0622 garage-workshop 5/2 (108004373, 1959), H0645 cellar 5/3 (121266656, no year), H0647 shed registered at Ehitajate tn 3 (108004370, 1959): all present / volume.
- Not yet registered as discoveries: a small pale-roofed hut about 4 × 3 m at 641580, 6598597 (object O-H0647-HUT-SW) with a second smaller pale object south of it. Add with `kunda.py add H0647 641580 6598597 ...` if it is to get its own record.
- Lead from the searches: Ehitajate tn 1a is a care home (Health Board papers) – useful for H0695.
- Script for this plot: scratchpad w5.py (helper aux() for registered outbuildings).

## Square G0315 (filed, limited)

- Bbox 641600–641800 E, 6598600–6598800 N. All 18 member shapes filed; no unlisted building roof in 2005. Owns O-G0315-STREET-MID (street south between Ehitajate tn 7 and 4; reciprocal refs added to H0601, H0584, H0642, which were refiled).
- Map symbol S1443 (cellar, 641696 E, 6598651 N) not confirmed: under tree crowns west of Ehitajate tn 8 in all three years. Open lead.
- Square naming: first two digits step east by 200 m (G03 = 641600 E), last two step south (15 = 6598600–6598800 N). G0314 is north, G0415 east; G0215 (west) and G0316 (south) are not yet read.
- Scripts edited by hand after their script ran (rerunning the script would drop these): H0584, H0601, H0642 shared_object_refs; H0489 also_seen_from.

## Square G0215 and discovery N0006 (filed)

- G0215 (641400–641600 E, 6598600–6598800 N) filed as limited. Holds Koidu tn 87 with road loop and car park, the open slope up to the old polyclinic yard, household garden plots and the tree belt on the valley side. Owns O-G0215-VALLEY-PATH, O-G0215-SLOPE-PATHS, O-G0215-ROADEND-BOX.
- Ground steps (2009 levels): valley path 41.3–43.6 m, Koidu tn 87 and car park about 44.7–44.9 m, then a bank of about 6 m up to 51–53.5 m at the fire depot and polyclinic yard.
- N0006: greenhouse-like structure about 4 × 5.5 m at 641516 E, 6598608 N among dug beds; present 2005, gone 2009; filed present/trace. Owns O-N0006-BEDS.
- Open: a second such structure at 641513.6 E, 6598593.3 N (south of the square; still there 2009) for the square to the south; turquoise object at the road end (641507.5, 6598735); white rectangle at 641519, 6598705; white object at 641570, 6598637; map fence line west of the polyclinic yard not seen in 2005.
- `kunda.py add` and `refresh` need the venv Python (shapely): `.venv/bin/python kunda.py add ...`.

## Ehitajate tn 3, old hospital (H0698, filed present/partial_detail)

- Register 108004368, first use 1959, now general care home. 2006 map labels it "hgl" (hospital) and the house north of it "amb" (H0642). Use in June 2005 most likely hospital; not confirmed by a dated text.
- 2005: near-white hipped roof, stepped east side (two wings), paved strip west and south, fenced garden with bush rows, pale forecourt at the north-east. New blue-grey seamed metal roof by May 2014 (frame 143293, crop x4650–5450, y950–1550); east and south faces in June 2017 (frame 1307784, crop x0–1000, y2350–3150).
- Blue-grey shrubs at the south wall in 2005 stand where lilac-blue flowering shrubs stand on 15 June 2017: a hint that the 2005 flight was in late May to mid-June. Worth testing at other sites with lilacs.
- House numbers in the quarter have changed (association of Ehitajate tn 8 was first "Ehitajate 3"); treat old addresses with care.
- Objects: O-H0698-GARDEN, O-H0698-FORECOURT (H0683 should reference it when filed), O-H0698-SHRUBS-S.
- Searches ET ×2 and RU ×1 found no history or photo. Leads: Virumaa Teataja on the hospital's closing; register documents for the roof works.

## Square G0216 and discoveries N0007, N0008 (filed)

- G0216 (641400–641600 E, 6598400–6598600 N) filed as limited: hospital in the north-east corner, the rest meadow, an overgrown ditch (2006 map, 2–4 m) and three clusters of household garden plots. Owns O-G0216-UFRAME, O-G0216-DITCH, O-G0216-SOUTH-PLOTS, O-G0216-RINGS, O-G0216-FENCE-PATH.
- N0007: garden hut about 3 × 5.5 m at 641513.6 E, 6598593.3 N; present 2005 and 2009. Shares O-N0006-BEDS.
- N0008: four light garden structures near 641521 E, 6598510 N (long narrow row 3 × 19 m, white hut, two covers) as parts of one record; structures there before 2000 and in 2009 too. Owns O-N0008-BEDS.
- Correction made: in this image tile shadows fall north-north-east (sun in the south-south-west, early afternoon). G0215, G0315 and H0597 said north-north-west and were corrected and refiled.
- Open: white rings at 641562/641566 E, 6598449/6598444 N; U-shaped frame at 641494 E, 6598515 N; tilled strip at the south-east edge continues east; square to the south unread.

## Square G0116 (filed, limited)

- Triangle of valley forest west of G0216; no building. Owns O-G0116-BRIDGE (pale plank footbridge about 4.5 × 1 m at 641382 E, 6598475 N) and O-G0116-STREAM (watercourse, 2006 map 4–6 m wide). The small white object noted in G0216 as lying west of its edge is this bridge.
- Lead outside the survey: pale ruin or rubble with wall lines near 641211–641227 E, 6598385–6598395 N.

## Squares G0117 and G0217 (filed, limited)

- G0117: only an 800 m² sliver inside the survey; trees and grass, nothing built.
- G0217 (641400–641600 E, 6598200–6598400 N): meadow, forest and the southernmost garden plots; no roof in 2005. Owns O-G0217-PLOT (fenced plot; a white hut stands there by 2009, not in 2005) and O-G0217-LINES (two straight ditch-like lines).
- For the square to the east: small pale-roofed hut near 641620 E, 6598296 N, pale heap near 641610 E, 6598309 N, pale-brown strip near 641608 E, 6598340–6598360 N.

## Squares G0218 and G0318 (filed, limited)

- G0218: forest triangle, nothing built; the wood was open and crossed by a pale line before 2000.
- G0318 (641600–641800 E, 6598000–6598200 N): forest, meadow and the south end of a farm garden; no roof inside. Owns O-G0318-PATCH, O-G0318-WHITE-ROW (beehives or stones), O-G0318-GREY-MASS (unidentified, 641698 E, 6598174 N).
- For the square to the north (G0317): the farmstead buildings near 641715–641750 E, 6598205–6598220 N, and a violet-blue flowering shrub at about 641770 E, 6598200 N (second lilac hint for the flight date).

## H0845 (Kalmistu tee 2c garden hut) — filed

- Present, model limit volume. Pale roof 5.6 × 4.4 m in 2005 on the 2006 outline; white shapes before 2000, same roof 2009, hut with pale sheet roof and dark red board wall in oblique 142189 (16 May 2014). No register record, no height.
- Tool note: `research/tools/frames.py E N RADIUS out.jpg` lists oblique frames near a point. Frame 142189 (`2014-05-16-09-29-34`, nex7) covers the whole allotment field, cemetery and old hospital: north is up-right, about 7 px/m at full size.
- Leads: unlisted hut 27 m north-west at about 641619.7 E, 6598309 N (2005, 2009, 2014) — register with G0316/G0317. White object at about 641628.5, 6598290 not identified. Web searches (ET, RU) on the allotments found nothing.

## H0863 + H0867 (farm at Maakoha tee 8) — filed

- H0867 house: register 108003943, 1948, timber, asbestos-cement roof, 12.7 × 8.3 m plus south annex; present, partial_detail. H0863 barn 20 × 7.2 m: present, partial_detail; register cowshed 108003944 (74 m²) and shed 108003945 (54 m²) have no outline and most likely are this one roof (inference).
- Obliques used: 143619 (2014-05-16), 1021248 (2016-08-28), 1033171 (2016-09-09), all looking south-west. Nothing older than 2014; ET and RU searches found nothing.
- Shared: O-H0867-TRACK (H0863 refers to it). Objects at the barn: greenhouse, white rounded object (unidentified), two ploughed plots. Open: windows/doors of both, wall colours 2005, pale curved strip west of the house.
- Lead for G0317: separate hut group about 40 m north-west of the barn (about 641670–641700 E, 6598230–6598250 N) with a long white structure, no outlines.

## G0317 + N0009–N0015 (allotment field, south-west part) — filed

- G0317 limited. About 85 unlisted garden structures of 2005 filed in seven discovery records, each structure a part with place, size and roof tone: N0009 (14, west of field road, north), N0010 (13, west, south), N0011 (hut on the bushy strip 27 m NW of H0845, model limit volume), N0012 (15, east, north), N0013 (15, east, middle), N0014 (21, dense block north of the junction), N0015 (5, garden group 35 m NW of the Maakoha tee 8 barn, inside that farm's yard).
- New tool `research/tools/blobs.py GID SCRATCH E0 N0`: lists pale roof-like blobs in the 4× crop from gprep.py and writes a numbered index image. It needs scipy (`.venv/bin/pip install scipy`; not in requirements.txt). The list is only an index: soil strips and road surface must be dropped by eye. Scratch script `wallot.py` (function `block`) writes an allotment-block discovery record from a list of (E, N, width, length, tone, note).
- H0863 record.json was patched directly after its script ran (conflict text and link to N0015); rerunning `w863.py` would drop that.
- Single huts cannot be followed between 1990s, 2005, 2009 and 2014 at this scale; say so rather than guess.
- Open: allotment blocks continue in G0316 (north), G0417 and G0416 (east) — roofs east of 641800 E were not listed. Two pale patches south of the road bend unidentified (O-G0317-PATCHES). Field road surface in 2005 (gravel or earth).

## H0660 (Ehitajate tn 2) — filed

- Present, partial_detail. Register 108004240: 1958, brick, 16 flats, asbestos-cement tile roof. Bracket plan with two west wings. Same roof 1990s, 2005, 2009; empty and boarded by May 2014 (obliques 143293, 1032956, 1033182, 1307784 — all four sides seen between them). Occupancy in June 2005 not established; photobuildings 195883 says abandoned, undated, no photo.
- Useful frames for the old quarter: 1033182 (2016-09-09-10-58-32, a7r) looks south over the whole quarter (top = south, left = east); 1032956 (2016-09-09-10-54-15) looks from the west-north-west. In both, the pink house with the new white metal roof north of H0660 is its twin Ehitajate tn 8 (H0617, rebuilt 2011–2012). Correction: an earlier version of this note and of the H0660 record called that twin Ehitajate tn 1; Ehitajate tn 1 (H0683) is the bracket-shaped house south-west of H0660 with wings to the north.
- Open: when the house emptied; door in north end wall (flat or cellar); east side window count.

## H0669 (Pargi põik 1 garage) — filed

- Present, partial_detail. Register 108040167 "34-place car garage", two levels, no year. Built into a 2.5 m step: lower boxes open north, upper boxes open south; about ten dark red doors per side in obliques 143293 (2014), 1033182 (2016), 1307784 (2017). Roof ridge one third in from the north; flat asbestos-cement sheets.
- Open: door count against the 34 places, year, 2005 door colour, object at the north-east corner. Objects: O-H0669-YARD (shared in fact with H0701 Pargi põik 3 — link it there), O-H0669-TRACK-E.

## H0683 Ehitajate tn 1 — filed (present, partial_detail)

- Two-storey brick house of 1958, 16 flats, bracket plan with wings to the NORTH. Old pale roof in 2005; white metal roof and plastic windows by May 2014. Association reports 2010–2012 only say a loan was taken in 2008–2009; what it paid for is not stated.
- Not seen for 2005: wall colour (grey bare render in 2014–2017, twins are ochre), window frames, chimneys.
- Position fix for the next IDs: H0702 is the narrow shed 5 m SOUTH of the house (about 641649–641670 E, 6598538–6598545 N; grey tiled gable roof in 2016). H0695 "Ehitajate tn 1a" is the hipped house about 641700, 6598550 (dark new roof by 2014), not the small roof near H0660 noted earlier. Red-striped garage row at about 641730, 6598515–6598545 is probably H0710.
- Objects: O-H0683-RECESS, O-H0683-WEST-GROUND (shared ground toward Ehitajate tn 5), O-H0683-NORTH-DRIVE, O-H0683-SOUTH-BUSHES.
- Searches run (ET, RU): nothing on this house.

## H0695 Ehitajate tn 1a — filed (present, volume)

- Single-storey brick block about 21 × 23 m, today a care home (register 108004514, no first-use year). 2005: pale low roof (north and west wings plus lower south-east part), pale concrete yard on the east, white van-size vehicle at the NW corner. Converted between 2005 and May 2014 (dark brown roof, cream walls).
- OPEN: what the building was in 2005 (searches ET, RU and plain address found nothing). Council permits or the town paper would say.
- Objects: O-H0695-YARD-E, O-H0695-PLOT-S, O-H0695-VEHICLE, O-H0695-ISLAND (junction island; H0716/H0669/H0701 may share it).
- Next neighbours confirmed on the index: H0710 = small hipped roof 3 m south; H0716 = red and pale garage row along the lane; H0702 = shed south of Ehitajate tn 1.

## H0701 Pargi põik 3 warehouse — filed (present, partial_detail)

- Register 108004518 "ladu" found by address lookup (brief had no match). 37.0 × 12.4 m, one storey, brick, low gable roof, covered loading platform about 1 m high along the WEST side. Whole roof in 2005 and 2009; derelict with sheets missing in 2014–2017. No 2019 model.
- Shares O-H0669-YARD (garage yard) and O-H0695-ISLAND (junction island); both source records were rerun from their scripts with H0701 added.
- OPEN: user in 2005, door count on the platform, eaves height.

## H0702 shed of Ehitajate tn 1 — filed (present, partial_detail)

- Unregistered shed row 22.8 × 6.8 m on the house plot, on a 1 m bank south of the house; pale gable roof in 2005, mossy diamond tiles in 2016; one door seen in the east gable (2017). Long sides never seen. Shares O-H0683-SOUTH-BUSHES.

## H0710 Ehitajate tn 1b — filed (present, partial_detail)

- Register 108004244 found by address lookup: "ladu /end raadioamatöör.klubi/" (warehouse, former radio amateurs' club). Square 9.5 × 10 m, one storey, steep hipped roof (top 6 m), white render in 2014; decaying by 2016.
- OPEN: when the club used it; a thin dark line north of it in 2005 (O-H0710-LINE-N) may be a mast shadow. Searches ET and RU for a Kunda radio club found nothing; try erau.ee history pages directly.
- Shares O-H0695-YARD-E.

## H0716 garage row on Maakoha tee — filed (present, partial_detail)

- About ten separate sheet-metal box garages, 33 × 6 m strip, doors east to the lane. 2005 roofs from the north: cream, red-brown, red-brown, cream, white, red-brown, white, dark gap, pale. Unregistered. Shares O-H0695-ISLAND.
- Objects: O-H0716-LANE, O-H0716-PLOT-SW (tilled plot; belongs to the allotment squares G0316/G0317 edge).

## G0316 survey square — STOPPED PART-WAY (19 Dec 2026), nothing filed yet

Square 641600–641800 E, 6598400–6598600 N. Opened with `kunda.py next`; no record written, no discovery registered.

Done so far:
- All eight buildings in the square are filed: H0660, H0669, H0683, H0695, H0701, H0702, H0710, H0716 (H0642 and H0698 touch the edge).
- 2005 image read at 4× (`research/tools/gprep.py G0316 <scratch>`; E = 641576 + px/8, N = 6598624 − py/8).
- `research/tools/blobs.py G0316 <scratch> 641576 6598624` listed 113 pale blobs; the list is saved as `work-log/scratch-G0316/G0316-blobs.json` (rows: E, N, area m², width, length). Blobs 0–23 are the known building roofs.
- Seen by eye in the 2005 image (not yet in any record): rough meadow with bushes south of H0683/H0698; tilled plot about 641697–641718 E, 6598459–6598509 N; lane from the junction south past the garages to a cross path at about N 6598420; road curving south-east past H0701; a white round object about 4 m across at about 641721.5, 6598473 (tank-like, not identified); allotment strips with huts and greenhouses.

Planned, NOT yet done:
- Three new allotment-block discoveries (register with `kunda.py add G0316 E N ...`, then `refresh`, `open`):
  1. West row along the tilled plot, about 641684–641702 E, 6598437–6598498 N: blobs 28, 30, 32, 33, 36, 47, 54, 56, 57, 58, 59.
  2. Strip north of the cross path in the south-west, about 641619–641683 E, 6598414–6598436 N: blobs 61 and 65 (long narrow white strips, maybe film tunnels), 66–71, 73; plus 77, 78, 81, 83, 85 just south of the path (north of N0009's box).
  3. Block east of the lane, about 641722–641800 E, 6598400–6598510 N: blobs 25, 29, 31, 34, 37, 40–42, 44–46, 49, 53, 55, 60, 62–64, 72, 74–76, 79; plus 82, 84 south of the cross path (north of N0012's box). Blob 41 is a pale mass about 7 × 21 m, not one roof.
  Each blob still needs a check by eye, a tone (white / grey / blue-grey) and a look at the 1993–2000 and 2009 images and at Fotoladu frame 142189 (May 2014) to see whether it covers these blocks. Roofs east of 641800 E belong to G0416.
- Then the G0316 square record itself (same pattern as G0317: quadrant findings, decision 'limited'), with shared objects O-H0695-ISLAND, O-H0716-LANE, O-H0716-PLOT-SW, O-H0701-ROAD-SE, and new objects for the meadow, the cross path and the white round object.
- Small unassigned items: blob 24 (about 641704.5, 6598514.6, 2 m), blobs 26, 27, 50, 51 at the west edge near 641588–641608 E (check against G0216).
- After that: `kunda.py check G0316`, `finish`, `status`, commit, push, `kunda.py next`.
