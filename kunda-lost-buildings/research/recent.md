# Thread "recent": buildings lost, abandoned or decaying in Kunda, 1945–2026

Notes to go with `recent.json` (55 entries). Written 31.12.2026.

**Status: the work was stopped early by a pause order.** The part on 1991–2026 demolitions is the strongest. The part on what the Soviet period (1945–1991) cleared away was hardly started – see "Not done" and "Unfinished leads".

## 1. What is in recent.json

| Group | Entries |
|---|---|
| Apartment houses pulled down or burned 2008–2023 | Aia tn 4 (gas explosion 2014, down 2015–16); Ehitajate tn 5 (KredEx grant, 2015); Jaama tn 5 (taken down by conscripts, Dec 2019); Mäe tn 27 (fatal fire Jan 2008); Mäe tn 23 (fire Oct 2015, cleared 2016); the corner house Loode/Mäe (two fires in May 2021); the three "barracks" Mäe tn 4, 4a, 6 (cleared 2018); Staadioni tn 5 (2020–21); Pargi tn 24 (gone by 2014) |
| Public and other buildings gone | bathhouse Sauna tn 2 (1913–2021); old bus station / police building Võidu tn 4 (Jan 2003); old cinema (July 2003); shooting range on Lähta tee (2010); border-guard watch tower (2006–07); old barracks of the cordon, Toolse tee 15 (2021); pump house Aia tn 2a |
| Small houses gone (register) | Rakvere mnt 3, 5, 7, 11; Selja tee 15, 3a; Lõuna tn 1; Lontova tee 14; port houses Sadama tn 1, 2, 3, 4 and Sadama tee 17; Posti tn 2; Jõe tn 3 |
| Ruins and foundations from the map database (today or until lately) | Lontova tee 8 (long wooden house, ruin); Jaama tn 15 / 17 (old works ruins, unidentified); Tööstuse tn 8/10 foundation; Lepiku tee 20 (dropped 2018); Mätliku, Raudteeääre (dropped 2022), Aiandi (Linnuse küla); Loarviku, Pisba-Hansu, Oru, Kooli (Kunda küla); Katku (Siberi küla) |
| Planned demolitions, endangered, reused | kiln line 4 of the works (permit July 2024); old switchgear building Tööstuse tn 4 (planned 2024); Koidu tn 13, former youth house from 1894 (sold Nov 2025); Lähta tee 2 garages (ownerless 2024); Toolse camp (reused 2017); hospital (now care home) |
| Cement works, cross-reference only | 80 m chimney (Nov 2020); slurry basins (2022–23) with a list of other cleared works buildings; gatehouse and concrete fence of the Jaama/Sauna quarter |
| Soviet period | Kunda prison camp of the builders of the new works (closed 1960) – one weak entry |

Coordinates are given for 41 entries. They come from two state sources only: the footprint polygon in the building register (EHR) or the building polygon in the ETAK map database. Each entry says which. Nothing was guessed. Entries without a register footprint have no coordinates.

## 2. How I searched

1. **Virumaa Teataja** (virumaateataja.postimees.ee). The site's own search answers plain requests: `https://virumaateataja.postimees.ee/search?query=<words>&page=<n>`. More than 40 search phrases, 1,279 article links saved, 51 article pages read and cached. Articles from about 2001–2010 and short news items are free in full. Newer feature stories are behind a paywall: only the headline, the lead and the photo captions can be read. Each `sources` entry says when only the lead was read.
2. **Viru-Nigula Valla Teataja** (municipal newsletter). Only the 2024–2026 issues are on https://viru-nigula.ee/vallaleht. I downloaded 25 PDFs (2024: Jan–Dec except July; 2025: Sept–Dec; 2026: Feb–Dec except July) and searched their text for lammut-, peremehetu, ohtlik, varisemis-, street names.
3. **Building register (EHR)**, public API without login. This was the richest source:
   - `https://livekluster.ehr.ee/api/building/v2/buildingData?ehr_code=<code>` – name, status (Olemas / Lammutatud / Kustutatud), address, first-use year, floors, area, footprint polygon (L-EST97).
   - `https://livekluster.ehr.ee/api/document/v1/document/building/<code>` – list of permits and notices with dates (demolition permit, "Ehitise täieliku lammutamise teatis", "Ehitise teatis ehitise likvideerimise kohta").
   - `https://livekluster.ehr.ee/api/arhiiv/v1/shrEhitis/<code>` – old inventory date.
   - `https://livekluster.ehr.ee/api/geoinfo/v1/getgeoobjectsbyaddress?address=<text>` – search by address, also finds demolished buildings (30 results at most).
   - Public page of a building: `https://livekluster.ehr.ee/ui/ehr/v1/building/<code>`.
   - In `recent.json` the "quote" of a register source is the register's own field values and document titles strung together (nimetus, seisund, esmane kasutus, document name with number and date), not a sentence.
   - Kunda's old register block is codes 108003901–108004536. I read all codes 108003850–108004650: 600 records with Kunda addresses, of them 44 "Lammutatud" (demolished) and 7 "Kustutatud" (deleted). Appendix A lists them, plus five such records that have no address.
4. **ETAK map database** of the Land Board, WFS `https://gsavalik.envir.ee/geoserver/ows`, layers `etak:e_401_hoone_ka` (buildings now; classes include "Vare" = ruin and "Vundament" = bare foundation) and `etak_ajalugu:e_401_hoone_ka_h` (all versions since February 2012). Note the bbox order for EPSG:3301 is northing, easting. From these: 170 ruin or foundation polygons within 4.6 km of the centre today; 534 building polygons dropped since 2012; 174 that changed class. Appendices B–D list the bigger ones. The date when a polygon is dropped is the date of a map update, not of the demolition – but it tells between which air photos to look.
5. **In-ADS address service** `https://inaadress.maaamet.ee/inaadress/gazetteer?address=…` and the reverse form `?x=<easting>&y=<northing>` – to put a plot name or address on each polygon.
6. **et.wikipedia** "Kunda" and "Kunda tsemenditehas" through WebFetch: almost nothing on demolitions; one line on the prison camp of 1957–1960.
7. The cement company's history page (kunda.heidelbergmaterials.ee/et/kolmas-tehas-0): the third works was stopped for good in 1965.

## 3. Not done, and what did not work

- `dea.digar.ee` and `register.muinas.ee` were not touched (bot challenge; the brief forbids going around it). So the old town paper "Meie Kodu" and the municipal newsletters before 2024, which are only there, were **not read**. This is the biggest hole for the years 1991–2023.
- `kunda.ee` does not answer. The municipal document register `atp.amphora.ee/virunigulavv` did not answer either, so no council or government acts were read directly; what I have of them comes from the newsletter.
- Not started because of the pause: Riigi Teataja acts; KredEx / EIS / ministry lists of supported demolitions; ERR, Delfi, Õhtuleht, Postimees, Kuulutaja (I only checked that their search pages answer); DIGAR book search for the Soviet period; the general plans of Kunda town and of Viru-Nigula municipality; Ajapaik, MUIS, Fotis for photos; urban-exploration pages and real-estate listings.
- **Soviet period 1945–1991:** I found no source at all that says which old houses were cleared for the new works and the new town districts, or when. The entries only hold Soviet-period buildings that are gone now.

## 4. Cautions, and where the records go against the usual story

1. **Register status "Olemas" (exists) cannot be trusted.** Lontova tee 8, Posti tn 2 and Jõe tn 3 are "existing" in the register, but the map shows a ruin, a bare foundation and nothing. The reverse also happens: several buildings (Pargi tn 24, Rakvere mnt 3 and 7) got their "liquidation notice" in one batch on 05.03.2014, perhaps years after they had gone.
2. **"First use 1948" is probably not a building year.** Jaama tn 3 and 5, Posti tn 2, Jõe tn 10a and the ten-flat log house Sadama tn 4 all carry 1948, and the press calls Jaama tn 5 "an old workers' house of the works". It looks like the year of a post-war inventory. The same doubt holds for "1959–1962" on the wooden houses of the Mäe tänav area. Treat these years as "not later than".
3. **Only one demolition is proven to have had state support:** Ehitajate tn 5 in 2015 (KredEx, 70% of 24,480 euros). For Mäe tn 4, 4a, 6 (2018) and Staadioni tn 5 (2020–21) I found no word on who paid. Aia tn 4 was paid by insurance, Jaama tn 5 was taken down for free by conscripts as an exercise.
4. **Jaama tn 5:** a photo caption of January 2020 says the conscripts "blew up" the house; the report of December 2019 describes taking it apart with machines. The report is the better source.
5. **Border-guard tower:** in 2004 the paper said the Kunda tower was taken off the scrap list for the museum; in 2007 it reported that the tower in Kunda town had been dismantled under a 2006 contract.
6. **Mäe tänav fires:** the fatal fire of 2 November 2016 cannot have been in Mäe tn 23, because the register closed that house's demolition on 3 October 2016. Which house it was is open. Press reports of the Mäe tänav fires never give house numbers; my matching of fires to houses rests on register dates and is marked as my conclusion in each entry.
7. **The hospital is not lost.** The Soviet-period hospital closed soon after 1991 and is a care home now (VT 2017).
8. **Addresses changed.** By reverse geocoding, the plots of Mäe tn 4, 4a and 6 are today addressed Kalda tn 9, 7 and 11. The burned corner house of 2021 has no address in the register; the nearest address point today is Loode tn 3.

## 5. Unfinished leads (most promising first)

1. **Uno Trumm's series on the workers' settlement** – "Kunda tsemendivabriku töölisasula kujunemine", Virumaa Teataja 05.10.2021 (paywalled; article id 7353442). Its photo caption names "Borodino" and "Kiviküla" ("Vaade idast üle jõe Borodinile ja Kivikülale. Foto: Kunda Linna Arhiiv") – from the context, parts of the workers' settlement (not checked). The full text should say which barracks rows stood where and when they went. Same author: "Tsemendivabrik Eesti vabariigis (1920–1940)", VT 30.12.2021 (id 7419247). Read on paper or through a library login.
2. **Municipal newsletters 2018–2023 and "Meie Kodu" 1991–2017** (on dea.digar.ee, to be read by a person in a browser). Look up: Mäe tn 4 / 4a / 6 in 2018, Staadioni tn 5 in 2020–21, Sauna tn 2 in 2020–21, the port houses Sadama tn 1–4 in 2020–23, Toolse tee 15 in 2021, the Loode/Mäe corner house 2017–21 ("four years of trying to demolish"), Pargi tn 24, the cinema and the bus station in 2002–03.
3. **Maie Pihlamägi, Acta Historica Tallinnensia 2013, 19, pp. 115–146** (https://kirj.ee/public/Acta_hist/2013/issue_1/acta-2013-19-115-146.pdf, not opened) – cited by et.wikipedia for the prison camp and the building of the new works 1957–1960; likely to describe the camp, the builders' barracks and the new housing. Also Otto Karma 1966 (kirj.ee PDF cited by et.wikipedia, not opened).
4. **The unfinished swimming pool** – "Aastaid seisnud Kunda ujula saab viimaks valmis" and related items (VT ids 2303939, 2303697, 2303733, 2303933, 151620, 2325609, 2325629; found, not read). A building that stood unfinished for years.
5. **Old cinema:** find the address of the Grossi (OG Elektra) shop in Kunda and the cinema's name and building year; then a 1990s air photo gives the footprint.
6. **Boiler houses:** VT ids 1111934, 1102944, 2655138, 3353205, 3635963, 4390421, 6427312, 6416800 (found, not read) – the old town boiler house and what became of it.
7. **Fires since 1991 not yet read:** VT ids 482628 (fuel-store fire 2011), 519758 and 520288 (waste store 2011), 1100770 (several fires in a row), 3707085 / 3708415 (shed), 3934285 (garage 2016), 4175235 / 4176185 (sheds set on fire 2017), 8185177 / 8216393 (garage 2025), 8424742 (port warehouse, Feb 2026), 78710 (2009). The 2001 report says homeless people caused "a couple of fires a year" and that one in 2000 killed a person – those houses are not identified.
8. **Police house / cordon:** "Kundas suletakse politseimaja", VT 05.08.2021 (id 7308378, paywalled) – same day as the start notice for demolishing the old barracks at Toolse tee 15. Also ids 8143473 (2024) and 1316228 (2013) on the Kunda cordon.
9. **Schools, music school, sports hall:** VT ids 2404023, 2294877, 2407075, 7777715 (found, not read) – may tell which old school buildings were left.
10. **Jõe tn 14** – a municipal property that failed to sell again and again (newsletter Nov 2025, Aug 2026). I did not find out what building stands there.
11. **Võidu tn 2 "saun"** – a two-storey bathhouse of 880 m2 still "existing" in the register, with a bare foundation mapped beside it. State not checked.
12. **Jaama tn 18a** – a 468 m2 polygon classed as residential or public was dropped from the map in July 2017 where the register now has a repair workshop (permit 2016). Rebuilt or replaced? Not checked.
13. **Soviet monuments and the war cemetery:** VT ids 7596661 (2022), 6715520 (2019), not read.
14. **KredEx / EIS lists** of supported demolitions and the Riigi Teataja acts were not searched at all.
15. ERR photo gallery of the chimney demolition (https://www.err.ee/1191319/galerii-kundas-lammutatakse-tsemenditehase-korstent) – found, not opened.

## 6. Handoff to the other researchers

**Cement works**
- Third works (1912) stopped for good in 1965 (company history page; et.wikipedia).
- Demolitions on the works site 2013–2025 with register codes and map coordinates: see the entry "Tsemenditehase lobribasseinid" and Appendix B (rows "Jaama tn 2").
- 80 m chimney taken down from 23 November 2020 by OÜ Otike.
- Kiln line 4 and the "cold-end" building: permit of July 2024 (Demolit OÜ, project by Haustec OÜ).
- Ruins mapped at Jaama tn 15 and 17, between Sauna tänav and the river: 731, 259, 75 and 263 m2 – which works buildings are these?
- A 932 m2 ruin at x 643524.8, y 6598380.8 (L-EST97) was dropped from the map on 10.02.2022.
- The 1999 detail plan of the Jaama/Sauna quarter named a worn-out chimney to be demolished and a boiler house.
- The bathhouse at Sauna tn 2 (first use 1913) was demolished in June–July 2021.
- Jaama tn 5 (works' workers' house, down Dec 2019) and its standing twin Jaama tn 3.

**Manor, mill, hydro plant**
- The manor's industrial complex (watermill with canals, distillery, hydro plant, threshing barn, old mill ruin) was made a monument in April 2024; the hydro plant last made power in the late 1980s (VT 22.04.2024, id 8005836, paywalled lead).
- Newsletter April 2026: an opinion piece says the Environmental Board wants the Kunda hydro dam removed.
- Ruins mapped on the manor plots in Linnuse küla (Mõisa, Mõisamäe, Mõisavahe, Mõisatalu, Õuevare): 1,065, 892, 352, 336, 333, 225, 181, 177, 124, 61 and 26 m2 – coordinates in Appendix D. One more, 338 m2 on plot Linnu (x 643243.3, y 6596685.0), was dropped from the map on 01.02.2023. Three changed class lately: etak 300181 (336 m2) became a ruin on 07.10.2026, etak 309960 (124 m2) a ruin on 05.12.2025 and etak 6497646 (119 m2) a bare foundation on 05.12.2025 – the decay is going on now.

**Port and Lontova**
- The whole row of port houses Sadama tn 1–4 was cleared 2020–2023, among them a house of 1910 and a ten-flat log house (entries with coordinates).
- Register records deleted without a fate: tavern building "kõrtsihoone" Sadama tee 6 (216 m2), boat shed "paadikuur" Sadama tee 26 (163 m2; 59.519795 N, 26.542241 E from the register footprint), smokehouse "suitsutuskoda" Sadama tee 2 (40 m2) – all inventoried on 11.09.1995, register codes 108004531–533.
- Garage and weigh-house Uus-Sadama tee 4 (built 2009, demolished 2019–21, code 120570823).
- Lontova tee 8: long wooden house of 530 m2, a ruin; Lontova tee 14 gone; a shop building is registered at Lontova tee 10.
- A building by the railway on plot Raudteeääre (752 m2), a ruin in 2012, cleared by 2022.

**Town before 1945**
- Houses with pre-war first-use years lost since 1991: Rakvere mnt 3 (1928), 5 (1930), 7 (1927), 11 (1930, two-storey brick); Selja tee 15 (1931); Sadama tn 2 (1910); Sadama tn 1 (1940); Sauna tn 2 bathhouse (1913).
- Koidu tn 13: register says first use 1894; it was the youth house and was sold in November 2025. What was it built as?
- Plot "Kooli" in Kunda küla with a bare foundation of 162 m2 – the village school site?
- VT 07.10.2008 (free): the mayor said the town centre had moved west from the river; a hundred years ago it was by today's museum.

**Outside the area**
- Malla manor (18 ruin polygons) was left out as out of scope. Ojaküla (49 ruin and foundation polygons), Kiviküla, Villavere, Kaliküla and Kabeli were not worked through; their polygons are only in `etak_ruins_now_geo.json`.

## 7. Photos

Ground-level photos were found only in Virumaa Teataja, and only for: Aia tn 4 (three, 2014–15), Jaama tn 5 (two, of the demolition in December 2019), the Loode/Mäe corner house (two, of the fire and the ruin, May 2021), Ehitajate tn 5 (one, credited "Internet", not checked), a Mäe tänav fire of November 2016 (one, house not checked), Toolse camp (2010 and 2017), the former hospital (2017) and the works chimney (2020). The photo given with the shooting range shows the new waste-station building, not the range. **For every other entry no photo was found – no photo of any of these houses while they were still lived in.** Photo archives (Ajapaik, MUIS, Fotis, the cement museum) were not searched before the pause.

## 8. Where my working files are

All in `/tmp/claude-0/s/683972018912/scratchpad/recent/` (a scratch folder – it can be wiped by a cleanup or restart, so copy what is needed):

- `dl/` – 51 cached article pages (HTML) from Virumaa Teataja and a few others; file name `a<article id>.html`.
- `vnt/` – 25 municipal newsletter PDFs with text versions (`*.raw.txt`).
- `ehrcache/` – 958 raw answers of the building register API.
- `wfs/` – the four ETAK layers as GeoJSON (buildings now, building history, and the two EHR-joined layers).
- `vt_hits.json` – 1,279 search hits (link, date, search phrases).
- `ehr_sweep_a.json` – the 771 register records of the code sweep; `ehr_demolished.json`, `ehr_extra.json` – details and document dates for the buildings used.
- `etak_ruins_now_geo.json` – the 170 ruins and foundations with plot names; `etak_hist_analysis.json` – dropped and re-classed polygons since 2012; `revgeo_cache.json` – reverse-geocoding answers.
- `tools/` – my scripts; `entries/*.py` and `build.py` – the source from which `recent.json` is built.

Downloaded files are untrusted data and were kept out of the repository, as the brief asks.



## Appendix A. Building register (EHR): Kunda buildings with status demolished or deleted

From the sweep of register codes 108003850–108004650, read December 2026. Coordinates are footprint centroids in L-EST97 (EPSG:3301): x = easting, y = northing. "Lammutatud" = demolished, "Kustutatud" = record deleted. Document dates are given where I fetched them. Later register codes (12xxxxxxx) were not swept; the ones I met are in the entries.

| EHR code | Name | Address | First use | Floors | m2 | Status | x, y | Register documents |
|---|---|---|---|---|---|---|---|---|
| 108004092 | ladu | (no address) | – | 1 | 146.0 | Lammutatud | 643064.9, 6598530.8 | – |
| 108004267 | kuur | (no address) | – | 1 | 90.0 | Kustutatud | – | – |
| 108004425 | elamu 8-korteriline | (no address) | 1960 | 2 | 254.0 | Kustutatud | 642120.4, 6598876.7 | – |
| 108004426 | kuur | (no address) | – | 1 | 87.0 | Kustutatud | – | – |
| 108004432 | kuur | (no address) | – | 1 | 85.0 | Kustutatud | – | – |
| 108004256 | pumbamaja nr.1 | Aia tn 2a | – | 1 | 58.0 | Lammutatud | 642453.5, 6598604.4 | Ehitusloa taotlus ehitise lammutamiseks 11.09.2008; Ehitusluba ehitise lammutamiseks 14.09.2008 |
| 108004215 | elamu 18-korteriline | Aia tn 4 | 1960 | 3 | 330.0 | Lammutatud | 642465.4, 6598686.7 | Ehitusloa taotlus ehitise lammutamiseks 17.06.2015; Ehitusluba ehitise lammutamiseks 17.06.2015; Ehitise täieliku lammutamise teatis 03.10.2016 |
| 108004366 | elamu 16-korteriline | Ehitajate tn 5 | 1960 | 2 | 472.0 | Lammutatud | 641689.4, 6598680.7 | Ehitusloa taotlus ehitise lammutamiseks 20.02.2015; Ehitusluba ehitise lammutamiseks 20.02.2015; Ehitise täieliku lammutamise teatis 06.10.2015 |
| 108004302 | kuur | Jaama tn 3 | – | 1 | 90.0 | Lammutatud | – | – |
| 108004303 | kuur | Jaama tn 3 | – | 1 | 52.0 | Lammutatud | – | – |
| 108004304 | kuur | Jaama tn 3 | – | 1 | 23.0 | Lammutatud | – | – |
| 108004305 | elamu 6-korteriline | Jaama tn 5 | 1948 | 2 | 244.0 | Lammutatud | 643483.9, 6598585.0 | Ehitise täieliku lammutamise teatis 09.01.2020 |
| 108004306 | kuurid | Jaama tn 5 | – | 1 | 85.0 | Lammutatud | 643470.3, 6598603.6 | – |
| 108004049 | kuur | Koidu tn 9a | – | 1 | 49.0 | Lammutatud | – | – |
| 108004062 | elamu | Lontova tee 14 | – | 1 | 121.0 | Lammutatud | 644274.9, 6599614.2 | Ehitusloa taotlus ehitise lammutamiseks 23.08.2010; Ehitusluba ehitise lammutamiseks 30.08.2010; Ehitise täieliku lammutamise teatis 28.04.2017 |
| 108004131 | kuur | Lontova tee 4 | – | 1 | 30.0 | Lammutatud | 643835.3, 6599555.4 | – |
| 108004188 | elamu | Lõuna tn 1 | 1962 | 2 | 91.0 | Lammutatud | – | Ehitise teatis ehitise likvideerimise kohta 22.04.2009 |
| 108004404 | raamatukogu | Mäe tn 11 | 1962 | 2 | 453.0 | Kustutatud | 642374.9, 6598790.7 | – |
| 108004405 | kuur | Mäe tn 11 | 1962 | 1 | 43.0 | Lammutatud | – | – |
| 108004423 | elamu 8-korteriline | Mäe tn 23 | 1960 | 2 | 255.0 | Lammutatud | 642050.8, 6598871.4 | Ehitise täieliku lammutamise teatis 03.10.2016 |
| 108004430 | elamu 8-korteriline | Mäe tn 27 | 1960 | 2 | 258.0 | Lammutatud | 641970.8, 6598856.3 | Ehitusloa taotlus ehitise lammutamiseks 03.02.2008; Ehitusluba ehitise lammutamiseks 05.03.2008; Ehitise teatis ehitise likvideerimise kohta 24.03.2008 |
| 108004362 | elamu 8-korteriline | Mäe tn 4 | 1959 | 1 | 314.0 | Lammutatud | 642708.1, 6598615.3 | Ehitise täieliku lammutamise teatis 25.09.2018 |
| 108004222 | elamu 8-korteriline | Mäe tn 4a | 1959 | 1 | 318.0 | Lammutatud | 642728.1, 6598643.9 | Ehitise täieliku lammutamise teatis 25.09.2018 |
| 108004363 | elamu | Mäe tn 6 | 1959 | 1 | 314.0 | Lammutatud | 642664.6, 6598645.0 | Ehitise täieliku lammutamise teatis 25.09.2018 |
| 108004379 | kuur | Pargi tn 20 | – | 1 | 87.0 | Kustutatud | – | – |
| 108004226 | elamu 8-korteriline | Pargi tn 24 | 1959 | 2 | 254.0 | Lammutatud | – | Ehitise teatis ehitise likvideerimise kohta 05.03.2014 |
| 108003975 | hoone | Rakvere mnt 11 | 1930 | 2 | 93.0 | Lammutatud | 642985.6, 6598223.4 | Ehitise täieliku lammutamise teatis 02.09.2016 |
| 108004090 | ladu | Rakvere mnt 23 | – | 1 | 149.0 | Kustutatud | – | – |
| 108003970 | elamu | Rakvere mnt 3 | 1928 | 1 | 116.0 | Lammutatud | – | Ehitise teatis ehitise likvideerimise kohta 05.03.2014 |
| 108003971 | kuur | Rakvere mnt 3 | – | 1 | 35.0 | Kustutatud | – | – |
| 108003972 | elamu | Rakvere mnt 5 | 1930 | 1 | 96.0 | Lammutatud | 642950.5, 6598076.1 | Ehitise teatis ehitise likvideerimise kohta 14.11.2014; Ehitusloa taotlus ehitise lammutamiseks 18.11.2014; Ehitusluba ehitise lammutamiseks 18.11.2014 |
| 108003973 | garaaž | Rakvere mnt 5 | – | 1 | 41.0 | Lammutatud | – | – |
| 108003974 | laut | Rakvere mnt 5 | – | 1 | 25.0 | Lammutatud | – | – |
| 108003967 | elamu | Rakvere mnt 7 | 1927 | 1 | 60.0 | Lammutatud | – | Ehitise teatis ehitise likvideerimise kohta 05.03.2014 |
| 108004124 | elamu | Sadama tee 17 | 1959 | 1 | 70.0 | Lammutatud | 643805.3, 6600027.8 | Ehitusloa taotlus ehitise lammutamiseks 11.09.2007; Ehitusluba ehitise lammutamiseks 11.09.2007; Ehitise täieliku lammutamise teatis 30.08.2021 |
| 108004533 | suitsutuskoda | Sadama tee 2 | – | 1 | 40.0 | Kustutatud | – | – |
| 108004532 | paadikuur | Sadama tee 26 | – | 1 | 163.0 | Kustutatud | 643879.6, 6600746.9 | – |
| 108004531 | kõrtsihoone | Sadama tee 6 | – | 1 | 216.0 | Kustutatud | – | – |
| 108004191 | elamu | Sadama tn 1 | 1940 | 1 | 57.0 | Lammutatud | 643905.2, 6600611.0 | Ehitise täieliku lammutamise teatis 05.08.2021 |
| 108004513 | üksikelamu | Sadama tn 2 | 1910 | 1 | 144.0 | Lammutatud | 643948.0, 6600602.6 | Ehitise täieliku lammutamise teatis 25.05.2022 |
| 108004341 | elamu | Sadama tn 3 | 1968 | 1 | 116.0 | Lammutatud | 643972.6, 6600605.7 | Ehitise täieliku lammutamise teatis 02.02.2021 |
| 108004342 | kuur | Sadama tn 3 | – | 1 | 42.0 | Lammutatud | 643962.6, 6600613.5 | – |
| 108004343 | saun | Sadama tn 3 | – | 1 | 26.0 | Lammutatud | 643970.3, 6600617.3 | – |
| 108004344 | elamu 10-korteriline | Sadama tn 4 | 1948 | 1 | 545.0 | Lammutatud | 644008.6, 6600559.3 | Ehitise täieliku lammutamise teatis 25.10.2023 |
| 108004345 | kuur | Sadama tn 4 | – | 1 | 70.0 | Lammutatud | 643989.4, 6600552.9 | – |
| 108004346 | kuur | Sadama tn 4 | – | 1 | 38.0 | Lammutatud | 644006.4, 6600586.7 | – |
| 108004347 | kuur | Sadama tn 4 | – | 1 | 35.0 | Lammutatud | 644024.5, 6600536.4 | – |
| 108004299 | saun | Sauna tn 2 | 1913 | 2 | 475.0 | Lammutatud | 643734.3, 6598443.7 | Ehitise täieliku lammutamise teatis 20.07.2021 |
| 108004300 | kuur | Sauna tn 2 | – | 1 | 26.0 | Lammutatud | – | – |
| 108003995 | elamu | Selja tee 15 | 1931 | 2 | 80.0 | Lammutatud | 642211.6, 6597828.7 | Ehitusloa taotlus ehitise lammutamiseks 10.12.2015; Ehitusluba ehitise lammutamiseks 10.12.2015; Ehitise täieliku lammutamise teatis 13.07.2016 |
| 108003996 | kuur | Selja tee 15 | – | 1 | 22.0 | Lammutatud | 642230.68, 6597827.01 | – |
| 108003997 | laut | Selja tee 15 | – | 1 | 72.0 | Lammutatud | 642194.9, 6597800.0 | – |
| 108003998 | laut | Selja tee 15 | – | 1 | 26.0 | Lammutatud | 642219.0, 6597802.4 | – |
| 108004338 | elamu | Selja tee 3a | 1962 | 2 | 66.0 | Lammutatud | 642826.3, 6598067.0 | Kirjalik nõusolek väikeehitise lammutamiseks 03.12.2014; Kirjaliku nõusoleku taotlus väikeehitise täielikuks lammutamiseks 03.12.2014; Ehitise teatis ehitise likvideerimise kohta 27.02.2015 |
| 108004383 | elamu 8-korteriline | Staadioni tn 5 | 1962 | 2 | 257.0 | Lammutatud | 642860.2, 6598836.2 | Ehitise täieliku lammutamise teatis 20.07.2020; Ehitise täieliku lammutamise teatis 09.08.2021 |
| 108004500 | politseijaoskond | Võidu tn 4 | – | 1 | 158.0 | Lammutatud | – | – |

## Appendix B. ETAK map database: building polygons dropped from the map 2012–2026

Polygons of 120 m2 or more within 2.7 km of the town centre that are in the history layer but not in today's map. "Dropped" is the date of the map update (so the building went some time before it). Class names: "Elu- või ühiskondlik hoone" = dwelling or public building, "Kõrval- või tootmishoone" = outbuilding or production building, "Vare" = ruin, "Vundament" = bare foundation, "Ehitatav hoone" = under construction. A dropped polygon can also mean a redrawn outline, so each row needs a look at the air photos. Plot names without a street number come from reverse geocoding.

| Dropped | m2 | Address or plot | Class history | x, y (L-EST97) | etak_id | EHR code |
|---|---|---|---|---|---|---|
| 2013-04-23 | 286 | Mäe tn 27 | Elu- või ühiskondlik hoone (2012-02-02) | 641971.7, 6598856.8 | 468502 | – |
| 2013-04-23 | 149 | Kasemäe tn 19 | Kõrval- või tootmishoone (2012-02-02) | 642228.3, 6598380.8 | 305229 | – |
| 2013-04-24 | 171 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643088.8, 6597840.2 | 4300144 | – |
| 2013-04-24 | 765 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643015.1, 6598093.9 | 738807 | – |
| 2013-04-24 | 211 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 642940.8, 6597770.8 | 296893 | – |
| 2013-04-24 | 280 | Lähta tee 1 | Kõrval- või tootmishoone (2012-02-02) | 642910.7, 6598873.6 | 463949 | – |
| 2013-04-25 | 461 | Jaama tn 21 | Kõrval- või tootmishoone (2012-02-02) | 644341.4, 6598865.9 | 4300157 | – |
| 2013-04-25 | 327 | Mikumaa | Kõrval- või tootmishoone (2012-02-02) | 644653.6, 6597628.2 | 6110245 | – |
| 2013-08-14 | 129 | Kunda linn: Toolse tee 12 | Kõrval- või tootmishoone (2012-02-02) | 642472.2, 6599152.8 | 4299482 | – |
| 2015-01-26 | 127 | Mikumaa | Kõrval- või tootmishoone (2012-02-02) | 644696.6, 6597625.3 | 4299504 | – |
| 2015-08-18 | 163 | Lepiku tee 8 | Kõrval- või tootmishoone (2012-02-02) | 642535.2, 6599233.3 | 4299503 | – |
| 2016-02-10 | 495 | Ehitajate tn 5 | Elu- või ühiskondlik hoone (2012-02-02) | 641690.3, 6598680.6 | 505129 | 108004366 |
| 2016-09-14 | 140 | Rakvere mnt 11 | Kõrval- või tootmishoone (2012-02-02) | 642978.1, 6598211.9 | 4299495 | – |
| 2016-10-05 | 378 | Aia tn 4 | Elu- või ühiskondlik hoone (2012-02-02) | 642465.4, 6598686.7 | 470422 | 108004215 |
| 2017-01-19 | 411 | Sadama | Kõrval- või tootmishoone (2012-02-02) | 643956.5, 6601052.6 | 5888041 | – |
| 2017-01-19 | 147 | Lontova tee 5 | Kõrval- või tootmishoone (2012-02-02) | 644183.1, 6599675.2 | 4298785 | – |
| 2017-07-05 | 468 | Jaama tn 18a | Elu- või ühiskondlik hoone (2012-02-02) | 643729.6, 6598464.4 | 6128974 | – |
| 2017-11-17 | 2257 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643217.5, 6597957.6 | 4300166 | – |
| 2017-11-22 | 1226 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643324.9, 6598314.2 | 298350 | – |
| 2017-11-22 | 1391 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643302.8, 6598292.0 | 305255 | – |
| 2018-08-31 | 267 | Kunda linn: Lepiku tee 20 | Kõrval- või tootmishoone (2012-02-02) → Vare (2013-04-18) | 642710.1, 6599379.1 | 313263 | – |
| 2018-08-31 | 142 | Aia tn 8 | Kõrval- või tootmishoone (2012-02-02) | 642555.7, 6598817.1 | 312560 | – |
| 2018-08-31 | 284 | Kunda linn: Mäe tn 23 | Elu- või ühiskondlik hoone (2012-02-02) → Vundament (2016-10-05) | 642050.8, 6598871.4 | 470061 | – |
| 2018-09-13 | 163 | Loarviku/1 | Elu- või ühiskondlik hoone (2012-02-02) | 644681.5, 6597931.8 | 4307017 | 108043821 |
| 2018-09-13 | 120 | Malla küla: Linnaserva | Vundament (2012-02-02) | 645082.4, 6598032.4 | 4305479 | – |
| 2019-01-16 | 341 | Kunda linn: Kalda tn 9 | Elu- või ühiskondlik hoone (2012-02-02) | 642708.1, 6598615.3 | 468509 | – |
| 2019-02-05 | 162 | Kunda linn: Ehitajate tn 8 | Vare (2012-02-02) | 641741.4, 6598617.1 | 300708 | – |
| 2019-05-13 | 254 | Jaama tn 2 | Kõrval- või tootmishoone (2018-05-31) | 643313.7, 6598115.6 | 7396567 | 120843842-8 |
| 2020-02-13 | 283 | Kunda linn: Jaama tn 5 | Elu- või ühiskondlik hoone (2012-02-02) | 643478.5, 6598583.9 | 462140 | – |
| 2020-07-16 | 139 | Kunda linn: Tähe tn 2a | Kõrval- või tootmishoone (2012-02-02) | 641957.6, 6598832.0 | 474177 | – |
| 2020-09-22 | 201 | Hiiemäe | Kõrval- või tootmishoone (2012-02-02) | 643892.3, 6598211.9 | 472717 | – |
| 2020-10-19 | 264 | Uus-Sadama tee 4 | Kõrval- või tootmishoone (2012-02-02) | 643895.1, 6600941.4 | 5888133 | 120570823 |
| 2021-01-18 | 130 | Jaama tn 14 | Kõrval- või tootmishoone (2012-02-02) | 643694.8, 6598384.3 | 6121822 | – |
| 2021-03-01 | 184 | Kunda linn: Sadama tn 3 | Elu- või ühiskondlik hoone (2012-02-02) | 643972.2, 6600608.2 | 468136 | – |
| 2021-08-23 | 504 | Kunda linn: Sauna tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643730.9, 6598442.5 | 291745 | – |
| 2021-09-23 | 284 | Kunda linn: Staadioni tn 5 | Elu- või ühiskondlik hoone (2012-02-02) | 642860.2, 6598836.2 | 303760 | – |
| 2021-10-28 | 609 | Kunda linn: Toolse tee 15 | Kõrval- või tootmishoone (2012-02-02) | 642162.7, 6599427.6 | 294985 | – |
| 2022-02-10 | 932 | Kunda linn: Jaama tn 2 | Vare (2012-02-02) | 643524.8, 6598380.8 | 294721 | – |
| 2022-02-11 | 326 | Kunda linn: Kalda tn 7 | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2018-09-13) | 642727.3, 6598644.0 | 465070 | – |
| 2022-02-11 | 322 | Kunda linn: Kalda tn 11 | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2013-04-24) | 642664.1, 6598645.0 | 465069 | – |
| 2022-06-03 | 752 | Linnuse küla: Raudteeääre | Vare (2012-02-02) → Vundament (2013-04-29) | 642724.8, 6596747.5 | 306041 | – |
| 2022-06-16 | 145 | Kunda linn: Sadama tn 4 | Kõrval- või tootmishoone (2012-02-02) | 643990.0, 6600553.0 | 319557 | – |
| 2022-06-16 | 169 | Kunda linn: Sadama tn 2 | Elu- või ühiskondlik hoone (2012-02-02) | 643948.0, 6600602.6 | 306266 | – |
| 2023-02-01 | 149 | Ojaküla: Aasametsa | Vare (2012-02-02) | 641229.8, 6598376.6 | 296066 | – |
| 2023-02-01 | 338 | Linnuse küla: Linnu | Vare (2012-02-02) | 643243.3, 6596685.0 | 474435 | – |
| 2023-02-01 | 237 | Jaama tn 2 | Kõrval- või tootmishoone (2017-11-22) | 643161.6, 6598165.6 | 7245767 | 120844712 |
| 2023-03-28 | 302 | Kunda linn: Loode tn 3 | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2021-09-24) | 642120.4, 6598876.7 | 501023 | – |
| 2023-03-28 | 205 | Kalmistu tee | Kõrval- või tootmishoone (2012-02-02) | 641726.3, 6598524.7 | 474176 | – |
| 2023-03-28 | 459 | Pargi põik 3 | Kõrval- või tootmishoone (2012-02-02) | 641772.4, 6598539.8 | 473519 | 108004518 |
| 2023-03-29 | 135 | Kalda tn 7 | Kõrval- või tootmishoone (2012-02-02) | 642704.7, 6598664.2 | 505128 | – |
| 2023-03-29 | 243 | Pargi tn 6 | Kõrval- või tootmishoone (2012-02-02) | 642289.6, 6598779.4 | 465066 | – |
| 2023-03-29 | 297 | Jõe tn 3 | Elu- või ühiskondlik hoone (2012-02-02) | 643884.9, 6598337.7 | 296658 | 108004286 |
| 2023-04-17 | 4056 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643326.7, 6598313.5 | 294993 | 120844683 |
| 2023-05-30 | 5459 | Kunda linn: Uus-Sadama tee 2 | Ehitatav hoone (2023-04-12) | 643989.0, 6601073.1 | 8899489 | – |
| 2024-02-09 | 531 | Jaama tn 2 | Kõrval- või tootmishoone (2012-02-02) | 643151.4, 6598296.4 | 301206 | 120846445 |
| 2024-09-17 | 214 | Kunda linn: Toolse tee 27 | Vundament (2023-03-29) | 641808.8, 6599470.0 | 8889149 | – |
| 2025-10-23 | 593 | Kunda linn: Sadama tn 4 | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2022-06-16) | 644008.6, 6600559.3 | 312028 | – |
| 2025-12-04 | 161 | Kunda linn: Lontova tee 14 | Kõrval- või tootmishoone (2012-02-02) → Vundament (2013-04-18) | 644274.7, 6599613.0 | 298701 | – |
| 2025-12-04 | 230 | Kunda küla: Saunakünka | Vundament (2012-02-02) | 644683.6, 6597724.1 | 296698 | – |
| 2026-10-07 | 206 | Jõe tn 4 | Kõrval- või tootmishoone (2012-02-02) | 643963.4, 6598344.2 | 471170 | – |

## Appendix C. ETAK: buildings re-classed as ruin or bare foundation since 2012

Polygons of 60 m2 or more within 3.2 km that are still on the map and whose class changed to ruin or foundation.

| m2 | Plot | Class history | x, y (L-EST97) | etak_id |
|---|---|---|---|---|
| 69 | Kunda linn: Sadama tee 17 | Elu- või ühiskondlik hoone (2012-02-02) → Vundament (2013-04-18) | 643805.4, 6600028.1 | 315664 |
| 125 | Ojaküla: Koprakalda | Vare (2012-02-02) → Vundament (2013-04-23) | 640266.4, 6598029.4 | 305136 |
| 89 | Kunda linn: Selja tee 15 | Elu- või ühiskondlik hoone (2012-02-02) → Vundament (2013-04-23) | 642210.1, 6597829.6 | 300895 |
| 88 | Kunda linn: Posti tn 2 | Elu- või ühiskondlik hoone (2012-02-02) → Vundament (2013-04-24) | 643339.0, 6598608.8 | 302727 |
| 189 | Malla küla: Vabriku | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2013-04-25) | 646386.5, 6598770.6 | 471107 |
| 267 | Kunda küla: Loarviku | Kõrval- või tootmishoone (2012-02-02) → Vare (2013-04-25) | 644679.9, 6597937.3 | 294730 |
| 576 | Linnuse küla: Mätliku | Kõrval- või tootmishoone (2012-02-02) → Vare (2013-04-29) | 643778.8, 6596561.9 | 301207 |
| 326 | Siberi küla: Katku | Kõrval- või tootmishoone (2012-02-02) → Vare (2013-04-29) | 645337.0, 6596451.2 | 296703 |
| 1581 | Kunda linn: Tööstuse tn 8 | Kõrval- või tootmishoone (2012-02-02) → Vundament (2013-04-29) | 642602.3, 6596959.3 | 466396 |
| 66 | Kunda linn: Selja tee 15 | Kõrval- või tootmishoone (2012-02-02) → Vundament (2018-08-31) | 642192.3, 6597802.9 | 301485 |
| 185 | Kunda linn: Lontova tee 8 | Kõrval- või tootmishoone (2012-02-02) → Vare (2018-09-13) | 644080.7, 6599598.1 | 295083 |
| 85 | Malla küla: Kaevutamme | Kõrval- või tootmishoone (2012-02-02) → Vundament (2019-01-21) | 645578.6, 6598014.4 | 505144 |
| 79 | Ojaküla: Siilitalu | Kõrval- või tootmishoone (2012-02-02) → Vare (2023-02-01) | 641406.2, 6597768.2 | 304919 |
| 81 | Kunda küla: Oru | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2023-02-01) | 644728.8, 6596971.4 | 300110 |
| 566 | Kunda linn: Lontova tee 8 | Elu- või ühiskondlik hoone (2012-02-02) → Vare (2023-04-12) | 644046.7, 6599621.1 | 301550 |
| 124 | Linnuse küla: Mõisavahe | Kõrval- või tootmishoone (2012-02-02) → Vare (2025-12-05) | 643082.2, 6596627.8 | 309960 |
| 119 | Linnuse küla: Mõisa | Kõrval- või tootmishoone (2013-04-29) → Vundament (2025-12-05) | 643297.7, 6596824.9 | 6497646 |
| 169 | Malla küla: Mikkeri | Kõrval- või tootmishoone (2012-02-02) → Vare (2026-10-07) | 646001.9, 6597918.0 | 303268 |
| 336 | Linnuse küla: Mõisa | Kõrval- või tootmishoone (2012-02-02) → Vare (2026-10-07) | 642999.5, 6596650.2 | 300181 |
| 74 | Kunda linn: Mere tn 5b | Kõrval- või tootmishoone (2012-02-02) → Vare (2026-10-09) | 643571.2, 6598932.1 | 473517 |

## Appendix D. ETAK: ruins and bare foundations on today's map

All polygons of class "Vare" (ruin) or "Vundament" (foundation) in Kunda linn, Linnuse küla, Kunda küla and Siberi küla, read December 2026. Small ones may be cellars, sheds or new foundations. Other settlements within 4.6 km, not listed here: Ojaküla 49 polygons, Malla küla 18, Kiviküla 12, Villavere 8, Kaliküla 7, Kabeli 7, Kutsala 2, Simunamäe 1, Paasküla 1, Toolse 1 (all in `etak_ruins_now_geo.json`).


**Kunda linn**

| Class | m2 | Plot | x, y (L-EST97) | lat, lon | etak_id | Map updated |
|---|---|---|---|---|---|---|
| Vare | 21 | Hiiemäe | 644839.4, 6598401.2 | 59.498428, 26.557604 | 4295587 | 2025-12-04 |
| Vare | 83 | Jaama tn 1 | 643273.8, 6598534.4 | 59.500156, 26.530074 | 8889504 | 2023-03-29 |
| Vare | 731 | Jaama tn 15 | 643859.9, 6598515.4 | 59.499787, 26.5404 | 472126 | 2023-03-29 |
| Vare | 259 | Jaama tn 15 | 643864.7, 6598479.4 | 59.499462, 26.540462 | 740574 | 2018-03-02 |
| Vare | 75 | Jaama tn 15 | 643875.5, 6598525.7 | 59.499874, 26.540684 | 8889558 | 2023-03-29 |
| Vare | 263 | Jaama tn 17 | 643856.2, 6598386.7 | 59.498634, 26.54025 | 462139 | 2023-03-29 |
| Vare | 21 | Jaamajõe | 644044.7, 6598577.6 | 59.500282, 26.543703 | 7481144 | 2026-10-07 |
| Vundament | 99 | Jõe tn 10a | 644048.7, 6598450.9 | 59.499144, 26.543689 | 8585522 | 2023-03-29 |
| Vundament | 25 | Jõe tn 6a | 643996.1, 6598352.2 | 59.498276, 26.542694 | 462935 | 2019-01-21 |
| Vundament | 56 | Kasemäe tn 22 | 642176.3, 6598559.9 | 59.500755, 26.510727 | 307692 | 2018-02-28 |
| Vundament | 265 | Kunda metskond 222 | 642818.9, 6599488.3 | 59.508865, 26.522681 | 4299462 | 2018-03-06 |
| Vare | 39 | Linna mets 1 | 643310.3, 6598916.3 | 59.503569, 26.530972 | 474220 | 2018-09-06 |
| Vare | 32 | Lontova tee 11 | 644239.6, 6599709.1 | 59.510364, 26.5479 | 7478297 | 2025-12-04 |
| Vare | 566 | Lontova tee 8 | 644046.7, 6599621.1 | 59.509641, 26.544437 | 301550 | 2023-04-12 |
| Vare | 185 | Lontova tee 8 | 644080.7, 6599598.1 | 59.509423, 26.545022 | 295083 | 2020-05-14 |
| Vare | 74 | Mere tn 5b | 643571.2, 6598932.1 | 59.503622, 26.535585 | 473517 | 2026-10-09 |
| Vundament | 88 | Posti tn 2 | 643339.0, 6598608.8 | 59.500801, 26.531273 | 302727 | 2018-03-01 |
| Vundament | 46 | Rakvere mnt 25a | 643097.5, 6598601.4 | 59.500816, 26.527007 | 291400 | 2025-12-05 |
| Vundament | 22 | Raudkatku tn 2 | 644603.0, 6598539.6 | 59.499751, 26.553527 | 4295552 | 2018-02-28 |
| Vare | 17 | Raudkatku tn 2 | 644794.3, 6598566.2 | 59.499923, 26.55692 | 4295553 | 2018-09-06 |
| Vundament | 69 | Sadama tee 17 | 643805.4, 6600028.1 | 59.513373, 26.540451 | 315664 | 2018-03-02 |
| Vundament | 89 | Selja tee 15 | 642210.1, 6597829.6 | 59.494193, 26.510841 | 300895 | 2018-07-25 |
| Vundament | 66 | Selja tee 15 | 642192.3, 6597802.9 | 59.493959, 26.51051 | 301485 | 2018-09-03 |
| Vare | 18 | Staadioni tn 9 | 642814.7, 6598814.9 | 59.502827, 26.522159 | 6495934 | 2020-05-17 |
| Vundament | 193 | Toolse tee 27 | 641808.6, 6599470.2 | 59.509043, 26.504841 | 9672600 | 2025-12-05 |
| Vundament | 75 | Tööstuse tn 4 | 642831.8, 6597946.3 | 59.49503, 26.521886 | 9672937 | 2025-12-05 |
| Vundament | 1581 | Tööstuse tn 8 | 642602.3, 6596959.3 | 59.486255, 26.517184 | 466396 | 2018-02-28 |
| Vundament | 110 | Võidu tn 2 | 642791.6, 6598602.7 | 59.500931, 26.521612 | 4299490 | 2018-09-06 |

**Linnuse küla**

| Class | m2 | Plot | x, y (L-EST97) | lat, lon | etak_id | Map updated |
|---|---|---|---|---|---|---|
| Vare | 194 | Aiandi | 643036.3, 6597541.7 | 59.491332, 26.525224 | 466136 | 2018-03-03 |
| Vundament | 332 | Jõeääre | 643047.6, 6597081.9 | 59.487204, 26.525117 | 7711175 | 2019-05-15 |
| Vundament | 30 | Kruusaaugu | 644025.3, 6597591.8 | 59.491446, 26.5427 | 4298758 | 2018-02-28 |
| Vare | 576 | Mätliku | 643778.8, 6596561.9 | 59.482292, 26.537665 | 301207 | 2020-05-14 |
| Vare | 352 | Mõisa | 643393.1, 6596739.1 | 59.484012, 26.530982 | 309152 | 2018-02-28 |
| Vare | 336 | Mõisa | 642999.5, 6596650.2 | 59.483348, 26.523983 | 300181 | 2026-10-07 |
| Vare | 333 | Mõisa | 643245.9, 6596776.2 | 59.484395, 26.528412 | 295692 | 2018-02-28 |
| Vare | 177 | Mõisa | 643103.1, 6596663.0 | 59.483428, 26.525818 | 308969 | 2018-03-01 |
| Vundament | 119 | Mõisa | 643297.7, 6596824.9 | 59.484814, 26.529358 | 6497646 | 2025-12-05 |
| Vare | 61 | Mõisa | 643250.8, 6596879.9 | 59.485324, 26.528567 | 294551 | 2018-03-03 |
| Vare | 1065 | Mõisamäe | 643095.5, 6596504.9 | 59.482012, 26.525579 | 301542 | 2018-02-28 |
| Vare | 225 | Mõisamäe | 643035.2, 6596424.6 | 59.481312, 26.524463 | 303265 | 2018-09-07 |
| Vare | 26 | Mõisatalu | 643226.6, 6596602.2 | 59.482841, 26.527956 | 4298748 | 2018-03-03 |
| Vare | 181 | Mõisavahe | 643045.0, 6596609.2 | 59.482964, 26.524757 | 303945 | 2018-02-28 |
| Vare | 124 | Mõisavahe | 643082.2, 6596627.8 | 59.483119, 26.525427 | 309960 | 2025-12-05 |
| Vare | 892 | Õuevare | 642930.5, 6596650.8 | 59.483376, 26.522766 | 313643 | 2018-02-28 |

**Kunda küla**

| Class | m2 | Plot | x, y (L-EST97) | lat, lon | etak_id | Map updated |
|---|---|---|---|---|---|---|
| Vundament | 162 | Kooli | 644687.5, 6597375.6 | 59.489281, 26.554235 | 6206694 | 2018-09-06 |
| Vare | 267 | Loarviku | 644679.9, 6597937.3 | 59.494322, 26.554479 | 294730 | 2018-09-06 |
| Vare | 144 | Nurga | 644781.3, 6597266.3 | 59.488268, 26.555817 | 303417 | 2018-03-05 |
| Vare | 81 | Oru | 644728.8, 6596971.4 | 59.485642, 26.554691 | 300110 | 2023-02-01 |
| Vare | 249 | Pisba-Hansu | 644670.0, 6598003.7 | 59.494921, 26.554348 | 302203 | 2018-03-06 |
| Vundament | 63 | Saarekopli | 644814.3, 6597035.5 | 59.486187, 26.556243 | 4298787 | 2018-03-02 |

**Siberi küla**

| Class | m2 | Plot | x, y (L-EST97) | lat, lon | etak_id | Map updated |
|---|---|---|---|---|---|---|
| Vundament | 278 | Allikapõllu | 645792.9, 6595794.5 | 59.47472, 26.57266 | 309149 | 2018-03-07 |
| Vundament | 106 | Allikapõllu | 645794.6, 6595837.4 | 59.475104, 26.572719 | 304445 | 2018-03-01 |
| Vundament | 55 | Allikapõllu | 645817.8, 6595813.6 | 59.474883, 26.573111 | 4301646 | 2018-02-28 |
| Vare | 326 | Katku | 645337.0, 6596451.2 | 59.480767, 26.565067 | 296703 | 2018-03-06 |
| Vundament | 189 | Katkumetsa | 645510.2, 6596367.0 | 59.479952, 26.568063 | 302331 | 2018-09-07 |
| Vundament | 249 | Katkuvõsa | 645243.4, 6596498.5 | 59.481224, 26.563448 | 291766 | 2018-09-07 |
| Vundament | 72 | Kunda metskond 265 | 646110.1, 6596057.1 | 59.476967, 26.578431 | 4305482 | 2018-03-01 |
| Vundament | 71 | Kunda metskond 265 | 646290.9, 6596088.0 | 59.477181, 26.581638 | 429970 | 2018-03-02 |
| Vundament | 86 | Liiva | 644550.5, 6595275.7 | 59.470492, 26.55041 | 296058 | 2023-01-31 |
| Vundament | 31 | Lume | 644760.1, 6595302.0 | 59.470657, 26.554123 | 309887 | 2018-03-02 |
| Vare | 253 | Lõperaja | 646388.2, 6596203.6 | 59.478184, 26.583432 | 294071 | 2018-03-02 |
| Vare | 246 | Lõperaja | 646295.8, 6596128.6 | 59.477543, 26.581753 | 304778 | 2018-02-28 |
| Vundament | 112 | Lõperaja | 646400.1, 6596188.7 | 59.478046, 26.583632 | 4305476 | 2018-09-07 |
| Vundament | 51 | Udu | 644757.2, 6595593.3 | 59.47327, 26.554266 | 4306275 | 2018-03-06 |
