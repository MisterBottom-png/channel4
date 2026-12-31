# registers — official lists, inventories and archive catalogues (notes)

Thread "registers" for the Kunda lost-buildings map. Everything here was read on 2026-12-31.
**The research was stopped early by the coordinator.** Parts 1, 2, 3 and 5 of the task are done to a usable level.
**Part 4 (National Archives finding aid) was not started.** Monument description texts and most of the acts that
declared the monuments were not found. Nothing below is invented: where a thing was not found, it says so.

## 1. Files written

| File | What it holds |
|---|---|
| `research/registers.json` | 210 entries, only the brief's fields (see counts below). The `notes` of every entry begin with a tag in square brackets: `[List: ...; number in the list: ...; type: ...; status: ...; N m from 59.50 N 26.53 E]`. |
| `research/registers.md` | This file. |
| `data/registers_index.json` | The same tag as a table: one row per entry of registers.json, in the same order (list, number, type, status, distance, coordinates, fate). For filtering by list. |
| `data/ehr_kunda.json` | Raw answer of the building register (EHR) search for 11 address searches: "Kunda linn" (1548 records), "Kunda küla" (60), "Viru-Nigula vald, Linnuse küla" (162), and Malla küla (148), Ojaküla (246), Siberi küla (75), Kabeli küla (70), Kaliküla (276), Kiviküla (50), Villavere küla (63), Simunamäe küla (53). 2733 different buildings. Each record: code, address, name, type, first-use year, state, footprint (L-EST97). |
| `data/registers_ehr_summary.json` | Made from the file above for Kunda linn + Kunda küla + Linnuse küla (1768 records): counts by state and by decade, all 105 records with a first-use year of 1945 or earlier (with coordinates), all 100 demolished or deleted records with their demolition documents, and the records named as ruins. |
| `data/registers_etak_ruins.geojson` | Footprints from the state topographic database (ETAK) within 4 km: 73 ruins ("Vare"), 61 foundations ("Vundament"), 30 cellars, and 74 footprints that left ETAK since February 2024. WGS84. Almost all have no name and no address. |
| `data/registers_plan_values.geojson` | From the new general plan's map service, within 5 km: 6 milieu-area polygons, 5 points of 20th-century architecture, 1 proposed heritage-culture object (the riveted railway bridge), 7 archaeologically sensitive areas. WGS84. |

Downloaded source files are **not** in the repository. They are in the scratch folder
`/tmp/claude-0/s/683972018912/scratchpad/registers/` (it can be wiped by a restart, so the list of web addresses below is the lasting record):

- `dl/` — map-service answers: `gs_kpo_malestised.json` (monuments, 125 features in a 12 x 12 km box), `gs_kpo_kaitsevoondid.json` (protection zones), `gs_pk_objekt_metsas.json` (heritage culture, 185), `gs_etak_ehr_hooned.json` and `gs_etak_ehr_hooned_h.json` (topographic buildings and their history), `gs_planeeringud_*.json`, `gs_knr_*.json` (place names), `gs_huvipunkt_*.json` and `gs_hp_kultuurilugu.json` (points of interest), `gs_all_caps.xml` (list of all 1035 layers), `xgis_km_config.json`, EHR samples `ehr_*.json`.
- `dl/plans/` — the general plans: `kunda_up2001.pdf/.txt`, `vn_up2007_seletuskiri.pdf/.txt`, `up2026_seletuskiri.pdf/.txt`, `up2026_lisa5_ylevaade.pdf/.txt`, `up2026_lisa7_kultuurivaartused.xlsx`, `up2026_lisa10_arheo.pdf/.txt` (not read), `up2026_mka_2021.pdf/.txt` (Heritage Board's letter, only searched), `up2026_joonis3.pdf` (map "values and restrictions", not looked at), `up2026_lisa11_shp.7z` and `shp/` (plan layers; no heritage layers inside), `skpk_vp_5..9.json` (plan map service answers). `3452001_sel.pdf` and `9022001_sel.pdf` are error pages, not plans.
- `dl/rt/` — Riigi Teataja acts as HTML text (`rt_<id>.html`). The `.pdf` files there are empty shells, ignore them.
- `dl/web/` — four ERR news pages. `monumentide_koond_2022.pdf` is an error page (the host refused).
- `out/` — `ehr_docs.json` (documents of the 122 removed buildings in the 11 searches), `up2026_lisa7.json` (the plan's Lisa 7 table as JSON), `skipped.json` (the Malla objects left out), `registers_full.json` (registers.json with the list tag as a separate key).
- `scripts/` — `build.py` + `manual.py` (make registers.json), `make_data.py` (make the three derived data files; `build.py` also writes `data/registers_index.json`), `gen_md.py` (this file), `wfs_get.py`, `ehr_pull.py`, `ehr_docs.py`, browser scripts `*.js`.

## 2. Counts per list

| List | In registers.json | Notes |
|---|---|---|
| Protected monuments (kultuurimälestis), register read through the state map service | 60 | 14 buildings, structures and memorial sites + 46 archaeological. Within 4 km, plus Lammasmägi (4.3 km, named in the brief). 17 Malla manor monuments within 4 km are left out (brief: out of scope) and listed in section 3.5. |
| Heritage-culture objects (pärandkultuur, RMK inventory) | 80 | Within 4 km. 9 Malla manor objects left out, listed in section 5. |
| Building register: demolished or deleted main buildings | 54 | Kunda linn, Kunda küla, Linnuse küla. The register has 77 "Lammutatud" and 23 "Kustutatud" records; sheds, wells and privies are named in the notes of the main building or only in `data/registers_ehr_summary.json`. |
| New general plan: milieu-value areas | 4 | Areas 1, 5, 15, 16. Area 12 (Kunda watermill complex) is merged into monument 31165. |
| Inventory of 20th-century architecture (as copied into the new plan) | 4 | Lontova port buildings, Lasteaia tn 2, Kasemäe tn 17, the church. Two more (railway station, Kunda-Malla parish house) are merged into their heritage-culture entries. |
| New general plan: proposed heritage-culture object | 1 | Riveted railway bridge to the port. |
| Buildings and quarters named only in the text of the 2001 town plan | 5 | Borodino quarter (demolished), Jõe street barrack houses, Lontova barracks, club house (1888), community house (1928). |
| Manor sites marked only on the state base map | 2 | Strandhof manor (Rakvere mnt 1) and Villavere cattle manor. |
| **Total** | **210** | 184 with coordinates, 26 without (the register gave no footprint, or the source gave no place). |

Fates given in the file: standing 91, demolished 61, ruin 34, standing-altered 16, unknown 5, abandoned 3.
For archaeological monuments "standing" only means "the protected object exists".

## 3. Protected monuments (part 1)

### 3.1 How it was read
- The Heritage Board's own register `register.muinas.ee` was **not opened** (the brief says it refuses automated access). So there are **no description texts** in this file.
- The register's geometry and names are served openly by the state GeoServer (Maa- ja Ruumiamet). This is the service behind the Land Board heritage map app.
  - All layers: `https://gsavalik.envir.ee/geoserver/ows?service=WFS&version=1.0.0&request=GetCapabilities`
  - Monuments in a box (order: minEast,minNorth,maxEast,maxNorth in L-EST97 / EPSG:3301; this box is 12 x 12 km around Kunda):
    `https://gsavalik.envir.ee/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=muinsuskaitse:kpo_malestised&outputFormat=application/json&bbox=637270,6592517,649270,6604517`
  - One monument by number: `https://gsavalik.envir.ee/geoserver/muinsuskaitse/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=muinsuskaitse:kpo_malestised&outputFormat=application/json&CQL_FILTER=vk_registrinumber=%2728731%27`
  - Protection zones: same request with `typeName=muinsuskaitse:kpo_kaitsevoondid`.
  - Fields: `vk_registrinumber`, `nimi`, `tyyp_nimi`, `nahtuse_liik_nimi`, `register_url`. No address, no description, no date of protection.
- The map app itself: settings at `https://xgis.maaamet.ee/xgis2/config/app/kultuurimalestised`; it reads the same data through `https://xgis.maaamet.ee/xgis2/service/9pu7gb?` (layers `kpo_malestised_241` = single monuments, `kpo_malestised_242` = heritage conservation areas; `GetFeature` works there, `GetCapabilities` is refused).
- Estonian Wikipedia has a copy of the register made on 20 April 2011 (read with WebFetch): `https://et.wikipedia.org/wiki/Vikipeedia:Vikiprojekt_Kultuuripärand/Kunda_kultuurimälestised` (39 rows) and `.../Viru-Nigula_valla_kultuurimälestised` (337 rows). It gives addresses and 2011 coordinates. These are project pages, not articles; pages named "... kultuurimälestiste loend" do not exist.
- The new general plan copies the register as of 20 and 21.11.2019 (Lisa 5, Tables 9-11: numbers, names, addresses) and has a later undated table with the register's condition words (Lisa 7). See section 4.
- Wikidata was not queried (stopped before that).

### 3.2 Buildings, structures and memorial sites (14)

| No. | Name in the register layer | Type | Address | Condition | lat, lon | Fate given here |
|---|---|---|---|---|---|---|
| 15700 | Kunda tuletorn | Ehitismälestis | Kunda linn, Sadama tn 5 (plan annex, Table 11, register state 21.11.2019) | Rahuldav | 59.518479, 26.544182 | standing-altered |
| 27125 | Vabadussõja mälestussammas | Ajaloomälestis | Kunda linn, Uus kalmistu (plan annex); 'Kunda uue kalmistu kõrval Korismäel', Kalmistu tee ääres (2014 cemetery regulation) | Rahuldav | 59.496111, 26.508364 | standing |
| 28726 | Kunda tsemendivabriku hüdroelektrijaama hoone, tamm ja algne turbiin koos ülekandemehhanismiga | Ehitismälestis | Kunda linn (plan annex gives no street address); building register: Jõe tn 21 | Rahuldav | 59.502773, 26.542321 | standing |
| 28727 | Kunda tsemendivabriku 19/20 saj. vahetuse tsemendiklinkri šahtahju korstnate alused. | Ehitismälestis | Kunda linn, Jaama tn 12a and Jaama tn 2 (plan annex, Table 11, register state 21.11.2019) | Rahuldav | 59.499661, 26.534717 | ruin |
| 28728 | Kunda tsemendivabriku pudelahi ja pudelahjude alused | Ehitismälestis | Kunda linn, Jaama tn 15 (plan annex, Table 11, register state 21.11.2019) | Halb | 59.499288, 26.539959 | ruin |
| 28729 | Kunda tsemendivabriku Dietz-ahju korsten nr. 1 . | Ehitismälestis | Kunda linn, Jaama tn 15 (plan annex, Table 11, register state 21.11.2019) | Halb | 59.499907, 26.539913 | abandoned |
| 28730 | Kunda tsemendivabriku Dietz-ahju korsten nr 2. | Ehitismälestis | Kunda linn, Jaama tn 15 (plan annex, Table 11, register state 21.11.2019) | Halb | 59.499937, 26.540691 | abandoned |
| 28731 | Kunda tsemendivabriku klinkerveski hoone | Ehitismälestis | Kunda linn, Jaama tn 15 (plan annex, Table 11, register state 21.11.2019) | Halb | 59.499735, 26.540558 | ruin |
| 28732 | Kunda tsemendivabriku tünnivabrikuhoone | Ehitismälestis | Kunda linn, Jaama tn 1 (plan annex, Table 11, register state 21.11.2019) | Rahuldav | 59.500037, 26.529520 | standing |
| 28733 | Kunda tsemendivabriku kontori hoone | Ehitismälestis | Kunda linn, Jaama tn 11 (plan annex, Table 11, register state 21.11.2019) | Rahuldav | 59.500703, 26.536460 | standing |
| 28734 | Kunda tsemendivabriku direktori elamu | Ehitismälestis | Kunda linn, Klubi tn 2 (plan annex, Table 11, register state 21.11.2019) | Rahuldav | 59.500380, 26.539740 | standing |
| 28735 | Kunda tsemendivabriku ametnike elamu. | Ehitismälestis | Kunda linn, Mere tn 1 (plan annex, Table 11, register state 21.11.2019) | Halb | 59.501174, 26.536103 | standing |
| 31165 | Kunda mõisa tööstushoonete kompleks | Ehitismälestis | Linnuse küla, Mõisa (building register address of the hydro plant standing on the monument), on the Kunda river below the manor | not in the table | 59.485348, 26.530539 | ruin |
| 5768 | Kunda vana kalmistu | Ajaloomälestis | Kunda linn, between Kasemäe tn and Kalmistu tee (3.18 ha per the 2014 cemetery regulation) | hea | 59.499889, 26.505600 | standing |

"Condition" is the register's own word as copied into the plan's table (Lisa 7): hea = good, rahuldav = fair, halb = bad.
Monument 28727 is called "Kunda tsemendivabriku korstna alus" in the plan tables; the map layer still has the long 2011 name.
The Kunda church building and the manor main house are **not** protected monuments. 23 art objects kept in the church are (nos. 28083–28105 in the 2011 list; movable, not on the map).

### 3.3 Removed from protection, added, renamed
- **Removed: no. 5767 "Vabadussõjas ja II maailmasõjas hukkunute ning terroriohvrite ühishaud"** (historical monument; mass grave with memorial).
  It is in the 2011 list (59.5062033218, 26.5363041502), in the 2014 Kunda cemetery regulation ("Rakvere maantee ääres Kukerpallimäe kõrval asub ... ühishaud, registrinumber 5767"), in the new plan's table of 20.11.2019 and in its Lisa 7 table (condition "hea").
  On 2026-12-31 a search of the whole monument layer for 5767 gave nothing. ERR, 19.08.2022: the war graves commission decided to rebury 22 graves, among them "20. Viru-Nigula, Kunda Kukerpallimägi". The RMK heritage-culture record 903:MAL:004 (same name, same point, dated 08.02.2025) says "Hävinud, objektist pole maastikul jälgi säilinud".
  So the grave was moved and the memorial taken away between August 2022 and February 2025 — this is a conclusion from those three sources. **Not found:** the reburial report and the act that ended protection. The culture minister's order no. 196 of 02.12.2024 for Lääne-Virumaa (RT III, 18.12.2024, 8) was read in full and does not name 5767.
  It is in registers.json under its heritage-culture record (the tag in its notes says `former_monument_no: 5767`).
- **Added since 2011: no. 31165 "Kunda mõisa tööstushoonete kompleks"** (architectural monument, polygon of about 1.36 ha on the river below the manor). It is not in the plan's tables of 20 and 21.11.2019 nor in Lisa 7, so it was probably added to the register after that (my conclusion). Act and date not found.
- **Renamed since 2011:** 28731 was "I perioodi klinkriveski hoone varemed koos säilinud sisseseade osadega", now "klinkerveski hoone"; 28732 was "tünnivabrikuhoone koos saeveskiga", now "tünnivabrikuhoone"; 10290 is now "Ohvrikoht Hiiemägi" with the type "Arheoloogia-, ajalooline looduslik pühapaik"; some cup-marked stones are now called "Lohukivi" (10854, 10855, 10856 "Urikivi").
- **On the register but lost or not found on the ground** (condition words in Lisa 7): cup-marked stone 10793 (Ojaküla, Kadaka) "hävinud"; cup-marked stones 10772 and 10773 (Siberi küla) "asukoht tuvastamata"; stone grave 10798 (Paasküla, Aru) "avariiline".
- The Kunda lighthouse (15700): the 2001 town plan says "Kunda majakas, mis on käesoleval hetkel hävinud ja vajab taastamist"; the later table says condition "Rahuldav", "Kasutusel päevamärgina". It is in the 2011 list, in the 2019 table and in today's register.

### 3.4 Archaeological monuments (46)
By name: Kultusekivi 30, Kivikalme 8, Lohukivi 3, Asulakoht 1, Kiviaja asulakoht 1, Muistsed põllud 1, Kiviaja esemete leiukoht 1, Ohvrikoht Hiiemägi 1.

| No. | Name | Place (2011 list) | Condition | lat, lon | m from centre |
|---|---|---|---|---|---|
| 10289 | Kivikalme | Kunda linn, Selja tee 11 (2011 list); 'linna lõunaosas' (2001 town plan) | halb | 59.493788, 26.518528 | 862 |
| 10290 | Ohvrikoht Hiiemägi | Hiiemäe | halb | 59.496890, 26.547975 | 1076 |
| 10684 | Kivikalme | Kabeli küla, Pargi | hea | 59.482085, 26.520414 | 2040 |
| 10685 | Kivikalme | Kabeli küla, Kirsi; Kabeli küla, Pargi | rahuldav | 59.481497, 26.520161 | 2100 |
| 10686 | Kultusekivi | Linnuse küla, Järvepõhja | rahuldav | 59.475330, 26.526462 | 2756 |
| 10687 | Kultusekivi | Kabeli küla, Jaanimäe | hea | 59.473807, 26.529129 | 2919 |
| 10688 | Kultusekivi | Kabeli küla, Kivinuka | hea | 59.476443, 26.522418 | 2659 |
| 10689 | Kultusekivi | Ojaküla küla, Käbi | hea | 59.482744, 26.513193 | 2145 |
| 10690 | Kultusekivi | Kabeli küla, Pargi | hea | 59.482372, 26.518130 | 2076 |
| 10691 | Kultusekivi | Kabeli küla, Kirsi | hea | 59.480891, 26.517888 | 2237 |
| 10692 | Kultusekivi | Kabeli küla, Kirsipuu | halb | 59.480481, 26.515993 | 2315 |
| 10697 | Kultusekivi | Ojaküla küla, Kalda | rahuldav | 59.490720, 26.470610 | 3519 |
| 10698 | Kultusekivi | Kiviküla küla, Liblika | rahuldav | 59.489756, 26.467598 | 3715 |
| 10699 | Kultusekivi | Kiviküla küla, Liblika | rahuldav | 59.489484, 26.467226 | 3744 |
| 10700 | Muistsed põllud | Kiviküla küla, Liblika; Kiviküla küla, Sarapiku; Ojaküla küla, Arulageda; Kalda; Orgu | rahuldav | 59.492415, 26.468168 | 3277 |
| 10767 | Kultusekivi | Kutsala küla, Künnapea | hea | 59.487812, 26.587703 | 3540 |
| 10768 | Kultusekivi | Kutsala küla, Künnapea | hea | 59.487793, 26.586615 | 3484 |
| 10769 | Kultusekivi | Kutsala küla, Kapi | hea | 59.483161, 26.588002 | 3784 |
| 10770 | Kultusekivi | Kutsala küla, Keldrioru | rahuldav | 59.484001, 26.592063 | 3943 |
| 10771 | Kultusekivi | Kutsala küla, Kapi | hea | 59.483291, 26.582393 | 3504 |
| 10772 | Kultusekivi | Siberi küla, Katkupõllu | asukoht tuvastamata | 59.484736, 26.579254 | 3268 |
| 10773 | Kultusekivi | Siberi küla, Lõperaja | asukoht tuvastamata | 59.480561, 26.582802 | 3694 |
| 10775 | Asulakoht | Linnuse küla, 17157 Kunda mõis-Sämi tee; Linnuse küla, Aasa; Miili; Mikumaa; Pääsuniidu; Vahtra | rahuldav | 59.478147, 26.529919 | 2301 |
| 10776 | Kiviaja asulakoht "Lammasmägi" | Linnuse küla, 17157 Kunda mõis-Sämi tee; Linnuse küla, Janese; Linnuse küla, Lammasmäe | hea | 59.461377, 26.539944 | 4279 |
| 10777 | Kiviaja esemete leiukoht | Linnuse küla, Saviaugu | rahuldav | 59.486217, 26.541631 | 1671 |
| 10778 | Kultusekivi | Linnuse küla, Järvepõhja | rahuldav | 59.475704, 26.529006 | 2707 |
| 10779 | Kultusekivi | Linnuse küla, Järvepõhja | rahuldav | 59.476650, 26.531091 | 2602 |
| 10780 | Kultusekivi | Linnuse küla, Järvepõhja | rahuldav | 59.476231, 26.530264 | 2648 |
| 10781 | Kultusekivi | Linnuse küla, Vahtra | rahuldav | 59.476689, 26.530546 | 2597 |
| 10782 | Kultusekivi | Linnuse küla, Vahtra | hea | 59.476725, 26.529974 | 2593 |
| 10787 | Kultusekivi "Mustkivi" | Malla küla, Kruusimäe | rahuldav | 59.499231, 26.599683 | 3948 |
| 10788 | Kivikalme | Ojaküla küla, Gaasitalu; Ojaküla küla, Kadaka | halb | 59.483025, 26.476980 | 3525 |
| 10789 | Kivikalme | Ojaküla küla, Kadaka | rahuldav | 59.484949, 26.482836 | 3140 |
| 10790 | Kivikalme | Ojaküla küla, Kadaka | rahuldav | 59.484517, 26.484105 | 3107 |
| 10791 | Kultusekivi | Ojaküla küla, Gaasitalu | hea | 59.482637, 26.477418 | 3552 |
| 10792 | Kultusekivi | Ojaküla küla, Liivakure | rahuldav | 59.481714, 26.477467 | 3607 |
| 10793 | Kultusekivi | Ojaküla küla, Kadaka | hävinud | 59.484489, 26.470989 | 3763 |
| 10794 | Kultusekivi | Ojaküla küla, Kalda | halb | 59.487409, 26.472068 | 3569 |
| 10795 | Kultusekivi | Ojaküla küla, Kalda | halb | 59.487602, 26.471941 | 3567 |
| 10796 | Kultusekivi | Ojaküla küla, Oja | hea | 59.482015, 26.492444 | 2923 |
| 10797 | Kultusekivi | Ojaküla küla, Oja | hea | 59.482869, 26.491535 | 2897 |
| 10798 | Kivikalme | Paasküla küla, Aru | avariiline | 59.484994, 26.465320 | 3982 |
| 10799 | Kivikalme | Paasküla küla, Aru | halb | 59.484301, 26.466775 | 3974 |
| 10854 | Lohukivi | Siberi küla, Katkuvõsa | hea | 59.481223, 26.564165 | 2850 |
| 10855 | Lohukivi | Kunda küla, Mikumaa | hea | 59.491393, 26.554826 | 1702 |
| 10856 | Lohukivi "Urikivi" | Kunda küla, Urikivi talu | hea | 59.485759, 26.556770 | 2195 |

### 3.5 Left out of registers.json
- Malla manor (brief: out of scope), 17 monuments within 4 km, number, name and metres from the centre point: 16010 Malla mõisa peahoone (3396 m); 16011 Malla mõisa park (2701 m); 16013 Malla mõisa kaev (3445 m); 16014 Malla mõisa teenijatemaja (3451 m); 16016 Malla mõisa kelder 1 (3453 m); 16017 Malla mõisa kelder 2 (3344 m); 16018 Malla mõisa tõllakuur (3341 m); 16019 Malla mõisa tall (3321 m); 16020 Malla mõisa meierei (3164 m); 16021 Malla mõisa valitsejamaja (3152 m); 16022 Malla mõisa kelder 3 (3186 m); 16023 Malla mõisa rehi (3025 m); 16024 Malla mõisa kuivati (2987 m); 16025 Malla mõisa tuuleveski (2913 m); 16026 Malla mõisa karjakastell (3000 m); 16027 Malla mõisa riistakuur (3303 m); 16028 Malla mõisa piirdemüürid (3215 m).
- In the 12 x 12 km box but more than 4 km away and left out: 48 monuments (Lammasmägi, at 4.3 km, is kept), among them 10597 "Linnus" (4.2 km) and 10598 "Linnus Ussimägi" (4.6 km), 15951 Toolse castle ruins (5.2 km), Andja manor, and settlement site 10693 (4.2 km). They are in the scratch file `dl/gs_kpo_malestised.json`.

### 3.6 Acts
- Riigi Teataja is now a script-drawn site, but it has an open interface that curl can read:
  text of an act `https://www.riigiteataja.ee/public-api/api/v1/akt/<id>/blob-html`, its header data `https://www.riigiteataja.ee/public-api/api/v1/akt/<id>?leiaKehtiv=false&otsiTolkeSeos=true`. The `<id>` is the number in the usual address `https://www.riigiteataja.ee/akt/<id>`.
- Read: Kunda Linnavolikogu määrus 15.12.2014 nr 19 "Kunda linna kalmistute kasutamise eeskiri" (id 431122014017) — names 5768 ("1997. aastal registreeritud kui ajaloomälestis"), 27125 ("Kunda uue kalmistu kõrval Korismäel") and 5767; culture minister's order 02.12.2024 no. 196 (id 318122024008) — nothing on Kunda town.
- **Not done:** a search of Riigi Teataja for the acts that declared the Kunda monuments. The search form is at `https://www.riigiteataja.ee/et/otsing/algtekstid` (fields `#searchField`, `#additionalSearch` behind the "Täpsem otsing" button, button `#otsing-otsi-button`); my browser script `scripts/rt_search.js` failed because the second field is hidden until that button is pressed.
- Lead, from a search-engine snippet only, source not opened: the hydro plant (28726) is said to have been declared by the culture minister's order no. 368 of 04.09.2008 "Kultuurimälestiseks tunnistamine ja kultuurimälestiseks olemise lõpetamine". The cement-works monuments have numbers 28726–28735 in a row, so they were probably declared together (a guess). More unopened search results on this are in section 11.

## 4. Planning inventories (part 2)

### 4.1 Documents found
All on the municipality's page `https://viru-nigula.ee/uldplaneering` (the link stored in the state plan register, `.../kehtivad_uldplaneeringud`, is dead).
- **Kunda linna üldplaneering**, in force since 21.06.2001 (Kunda Linnavolikogu määrus nr 20). Text, 16 pages: `https://viru-nigula.ee/sites/default/files/documents/2025-12/KUNDA%20LINNA%20%C3%9CLDPLANEERING%20%28kehtestatud%20Kunda%20linnavolikogu%2021.06.2001%20m%C3%A4%C3%A4rusega%20nr%2020%29.pdf`. Its map, `KUNDA LINNA ÜLDPLAAN.gif` (4.91 MB, `https://viru-nigula.ee/sites/default/files/2025-12/KUNDA%20LINNA%20%C3%9CLDPLAAN.gif`), was **not downloaded**; the text says the monuments' protection areas are drawn on it.
- **Viru-Nigula valla üldplaneering**, in force since 22.11.2007 (date in the state plan register; the old rural municipality around the town; covers Kunda küla, Linnuse, Siberi). Text, 82 pages: `https://viru-nigula.ee/sites/default/files/documents/2025-12/Viru-Nigula%20%C3%BCldplaneeringu%20seletuskiri.pdf`. Its map PDF (7.13 MB) was not downloaded.
- **New Viru-Nigula valla üldplaneering** (whole merged municipality, Kunda town included). Accepted ("vastu võetud") by the council on 29.12.2022, decision no. 72; the files on the page are dated 2026-11; the page still lists the 2001 and 2007 plans under "Kehtiv üldplaneering", so the new plan does not seem to be in force yet. Read: `Viru-Nigula_ÜP_seletuskiri.pdf` (95 pages), `Lisa 5. Ülevaade Viru-Nigula vallast` (90 pages; tables copied from the registers on 18–21.11.2019: Table 9 historical monuments 20.11, Table 10 archaeological 21.11, Table 11 built monuments 21.11, Table 12 20th-century architecture 20.11, Table 13 rural architecture 21.11), `Lisa 7. Kultuuriväärtuste tabel.xlsx` (92 built and 277 archaeological monuments with the register's condition words).
- The plan's web map: `https://gis.skpk.ee/portal/apps/webappviewer/index.html?id=29fd6339952141fb92c51b8912856c84`. The map service behind it can be queried openly:
  `https://gis.skpk.ee/arcgis/rest/services/Viru_Nigula_VP_WEB_2/MapServer/<layer>/query?where=1%3D1&outFields=*&outSR=4326&f=json`
  with layer 2/3 = monuments, 4 = protection zones, 5 = archaeologically sensitive areas, **6 = 20th-century architecture, 7 = military heritage, 8 = proposed heritage-culture objects, 9 = milieu-value areas**. Layer list: `https://gis.skpk.ee/arcgis/rest/services/Viru_Nigula_VP_WEB_2/MapServer?f=json`.
- On the same page, not opened: reviews of the Kunda town plan ("ülevaatamised: 2003 | 2006 | 2010 | 2014"), the new plan's `Lisa 8. Riiklike looduskaitse ja kultuuriväärtuste kaart.pdf` (786.82 KB), drawings Joonis 1, 2 and 4, and the letters of the state agencies (the Heritage Board's letter of 13.12.2021 was downloaded and only searched).
- The state plan register (`planeeringud:yld_plan_ala` on the state GeoServer) lists the plans; its layers for local heritage (`planeeringud:yld_plan_kovkultparand`) and milieu areas (`planeeringud:yld_plan_vaartmiljoo`) have **no features** around Kunda.

### 4.2 Every building or area the plans name, in or near Kunda

| Source | Object | Address | What the document says about age | What it says about state |
|---|---|---|---|---|
| New plan, milieu area 1 | Kunda endise tsemendivabriku kompleks (about 23 ha) | both river banks: Jaama, Jõe, Mere, Klubi tn, town park | — | "Kunda tsemendivabriku varemed"; names monuments 28731, 28729, 28730, 28733, church (1729), 28735, 28734, 28726 and "Jõe ja Mere tn äärsed elamud ning Kunda linnapark"; keep limestone and wooden exterior details |
| New plan, milieu area 5 (2007 plan: 2.2) | Kunda mõisakompleksi pae- ja maakiviehitised (piirded, hooned), about 5.9 ha | "Kunda külas" (manor centre) | — | walls lack a protective capping; "Kunda mõisa varemed vajavad konserveerimist" |
| New plan, milieu area 12 (2007 plan: 3.1) | Kunda vesiveski kompleks, about 12.7 ha | river below the manor | — | "Kunda mõisa endised tootmishooned (sh veskihoone, veskivare), unikaalne pargiarhitektuur ning kanalite ja tiikide süsteem" (table cell, put together from the PDF's columns); keep as far as possible; footnote 28: water permit for damming at the dam "Kunda IV" refused on 15.10.2020, upheld by the courts (in force 12.04.2022), so the owner must end the damming |
| New plan, milieu area 15 (2007 plan: 5.1) | Kunda ridaküla koos paekivist hoonestusega, about 6.6 ha | Kunda küla | "mõisaaegsest töölismajade ehitusstiilist" | in use; new houses must follow the old |
| New plan, milieu area 16 (2007 plan: 5.2) | Siberi ridaküla koos paekivist hoonestusega, about 4.6 ha | Siberi küla | same words | same |
| New plan, milieu area 10 (2007 plan: 2.7) | Malla mõisakompleks | Malla küla | — | out of scope; polygon is in the data file |
| 20th-century architecture no. 1119 | Lontova sadama hoonestus | Lontova tee | Tsaariaeg | Elumaja |
| 20th-century architecture no. 1171 | Kunda raudteejaam | Jaama 6 | Vabariik | Kasutusel |
| 20th-century architecture no. 1206 | Elamu | Lasteaia 2 | Vabariik | Ei kasutata |
| 20th-century architecture no. 1246 | Veetorn-elamu | Kasemäe 17 | Nõukogude | Elumaja |
| 20th-century architecture no. 1729 | EELK Kunda Kolmekuninga kirik | Mere tn 7 | Vabariik | Sakraalhoone |
| 20th-century architecture no. 1110; rural architecture (parish houses) ID 78 | Kunda-Malla vallamaja | Malla | Tsaariaeg | Elumaja |
| New plan, proposal for the heritage-culture inventory | "Kunda sadamasse viiv needitud raudteesild" | 59.514099, 26.536769 (plan map) | — | — |
| 2001 town plan | Borodini linnaosa | "praeguse tehase ja jõe vahel" | "Ajalooline" | "on praeguseks lammutatud"; timber yards on the site |
| 2001 town plan | barrack-type houses, Jõe tänav | east of the river | "sajandi algusest pärinevad" | standing in 2001 (listed as housing) |
| 2001 town plan | barracks at Lontova | foot of the cliff | — | "mõned halvas seisukorras barakid" |
| 2001 town plan | family houses along Sadama tänav | Sadama tn | "mõnikümmend aastat tagasi rajatud" | — |
| 2001 town plan | about ten separate farmsteads | "Lähta Lageda", north of the centre | — | standing in 2001; new family houses planned there once the sewage works' zone shrinks |
| 2001 town plan | apartment blocks on Võidu tänav | Võidu tn | — | need rebuilding; inside the cement works' sanitary zone |
| 2001 town plan | 5-storey apartment blocks | west part of town | built "10-15 aastat tagasi" (so about 1986–1991) | — |
| 2001 town plan | ruins of the first cement works | Jaama tn, river valley | works from 1870; "Vana tehas suleti 1964.a." | "varemetes hoonekompleks", should be conserved as a tourist and open-air event site |
| 2001 town plan | limestone buildings across Jaama tn | same river bank | "sajandi esimesel poolel rajatud paekiviehitised" | in use as production buildings |
| 2001 town plan | Kunda klubihoone | (Lasteaia tn 4) | "pärineb 1888.aastast ning on ehitatud klubiks 1954.a." | in use |
| 2001 town plan | hydro plant | river bend | "eelmise sajandi II poolest Eesti ala vanim hüdroelektrijaam" | — |
| 2001 town plan | museum building | corner of Jaama and Tammiku tn | "möödunud sajandi lõpul rajatud hoone" | museum |
| 2001 town plan | church and memorial (the mass grave, later no. 5767) | Mere tn | church and museum "ehitatud möödunud sajandi lõpus" | "kaks kultuurimälestist"; memorial "paarsada meetrit edasi" |
| 2001 town plan | old railway bridge | where Uussadama tee crosses the Kunda river | "vana raudteesild" | "tehnikamälestisena ajalooline väärtus" |
| 2001 town plan | Kunda majakas (lighthouse) | by the port | — | "käesoleval hetkel hävinud ja vajab taastamist" |
| 2001 town plan | Kunda II Keskkooli hoone (former rahvamaja) | Rahvamaja tn | "ehitati 1928.a. linna rahvamajaks" | "Kohaliku tähtsusega kultuurimälestis"; plot planned for business use |
| 2001 town plan | I keskkool | Kasemäe 22 | "ehitatud 1962.a." | "vajab remonti" |
| 2001 town plan | lasteaed Kelluke | Koidu tn | "valminud 1986. aastal" | — |
| 2001 town plan | Muusikakool | Mere tn | in that building "alates 1960. aastast" | — |
| 2001 town plan | police station plot | Võidu tn | — | inside the works' sanitary zone (the register now has "politseijaoskond", Võidu tn 4, as demolished) |
| 2001 town plan | old cemetery; memorial near the new cemetery | south-west part of town | — | "Kaitsealused piirkonnad"; both cemeteries have a 100 m sanitary zone |
| 2001 town plan | stone grave; sacrificial site Kunda Hiiemägi | south and south-east of town | "väheuuritud kivikalme" | protected |

Also in the 2001 plan: "Kunda linna vanim osa on Lontova, mille teke on seotud sadama rajamisega Kunda jõe suudmesse alates 1805.aastast"; workers first lived in Lontova, later a workers' settlement grew beside the works; railway Kunda–Rakvere finished 1896 (the new plan's Lisa 5 says 1905); borough rights 1920, town rights 1938 with 1992 inhabitants; new works begun 1957–58. It also says: first written mention of Kunda ("Gundas") 1241; named as a manor in 1443; the cement mill started in 1870 and by 1895 was a factory with 700 workers. Older plans named: general-plan corrections by AS Eesti Projekt of 1982 and 1993 (the latter approved by the town council on 30 May 1995).
The new plan's archaeologically sensitive areas near Kunda (7 polygons, in the data file) include the old village cores "Kunda" (first mentioned 1241), "Ojaküla" (1241), "Villavere" (1560) and "Kutsala" (1241), and the manor centre.
Military heritage in the new plan: nothing in Kunda (Aseri and Letipea border-guard sites only). The 2007 plan also proposed as a milieu object the underground structures of the rocket base at Kutsala (its no. 8.2).

### 4.3 Other official map layers that name old sites
- Points of interest of the state base map, layer `huvipunkt:kultuurilugu` (source field: "Maa- ja Ruumiamet. Eesti põhikaart", data of 26.11.2024), same request form as in 3.1. Manor points within 4 km: **Strandhof mõis** ("mõisa asukoht", Kunda linn, Rakvere mnt 1; 59.4941312, 26.521637 - named in no other list), Kunda mõis ("mõisa peahoone", Linnuse küla, Mõisamäe; 59.4819768, 26.5254288), Lontova poolmõis (alias "Blücher", "mõisa peahoone", Lontova tee 12; 59.5094915, 26.5475658), Ojaküla karjamõis (59.497729, 26.483151), Villavere karjamõis (alias "Willafer"; 59.4870824, 26.58984), Malla mõis. Further out: Kaliküla, Toolse and Ernemaa cattle manors, Toolse castle, Andja manor.
- Place names register (`knr:*` layers): Kunda kirik, Hiiemägi, Lammasmägi, Kunda sadam, Urikivi, Mustkivi, "Kunda põlispuud".
- Points taken from the topographic database (layers `huvipunkt:rajatis`, `huvipunkt:sild`, `huvipunkt:muuseum`, data of 30.11.2026): chimneys (28 m at Linnuse küla, Mõisa, 59.4850772, 26.5284214; 20 m at "Linnuse meierei"; 30 m and 29 m at Jaama tn 15, on the spots of monuments 28729 and 28730), bridges named Tehase, Kukerpalli, Ranna and Kunda sild, and an unnamed bridge at Uus-Sadama tee (59.514098, 26.5367819) on the very spot of the plan's riveted railway bridge; museum point "Kunda Tsemendimuuseum", Jaama tn 11.

### 4.4 Not found
- **Heritage-protection special conditions (muinsuskaitse eritingimused) for Kunda:** none found. Kunda has no heritage conservation area in the register layer. Not searched further.
- **Lääne-Viru inventory of valuable 20th-century architecture:** only its rows as copied into the new plan (above). The plan says it took them from `https://register.muinas.ee/public.php?menuID=architecture` (state 04.05.2021 in the plan text, 20.11.2019 in Lisa 5); that site was not opened. So no texts, photos or dates beyond the period word.
- **Industrial-heritage inventory:** not searched (stopped before that).
- The plans give no list of single valuable houses for Kunda town beyond what is in the table.

## 5. Heritage-culture objects (part 3)

- The RMK inventory is served by the state GeoServer as layer `eelis:pk_objekt_metsas` ("Pärandkultuuri objektid metsas"):
  `https://gsavalik.envir.ee/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=eelis:pk_objekt_metsas&outputFormat=application/json&bbox=637270,6592517,649270,6604517`
  One object by code: `https://gsavalik.envir.ee/geoserver/eelis/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=eelis:pk_objekt_metsas&outputFormat=application/json&CQL_FILTER=kood=%27903:KOK:001%27`
- Fields: `kood`, `nimi`, `tyyp`, `seisund` (condition class), `parimused` (lore), `markused` (remarks), `varasemkir` (earlier records), `invent` and `invent_kpv` (who recorded it and when), `foto` (photo address).
- In the 12 x 12 km box: 185 objects; within 4 km: 89; 80 are in registers.json (9 Malla manor objects left out).
- By condition class: well kept 33, 20-50% left 17, 50-90% left 14, under 20% left 11, destroyed, no traces 5.
- **Photos:** 161 of the 185 records carry a photo address of the form `https://pk.rmk.ee/parandkultuur/XX/XXnnn.jpg`. The server answered 403 from here, so no photo was seen and their dates are not known (the records are dated 2009–2026). Two remarks name where photos came from: "Fotod E. Saaberg" for the cement-works sauna (903:KOK:001) and "Foto Muinsuskaitseamet" for the mass grave (903:MAL:004) - these may be older pictures. The addresses are in the `photos` field of each entry.
- A copy of the inventory as of 09.02.2022 is also in the plan's service `https://gis.skpk.ee/arcgis/rest/services/Viru_Nigula_EELIS_2025/MapServer` (layers 17–20); not queried.
- Left out (Malla manor): 902:MKT:003 Munakivitee (Munakiviteed, 3039 m); 902:MNT:002 Malla-Villavavere vana tee (Maanteed, 3379 m); 902:MOA:002 Malla mõis (Mõisaarhitektuuri objektid, 3404 m); 902:MOM:003 Moonakamaja (Moonakamajad, 3246 m); 902:MOM:004 Moonakamaja (Moonakamajad, 3306 m); 902:POE:002 Kauplus Mallas (Poed, 3455 m); 902:TUV:005 Tuuleveski (Tuuleveskid, 2915 m); 902:VKK:008 Malla metsavahikoht (Vahtkondade kordonid, 3491 m); 903:MAL:008 Malla külade mälestuskivi (Mälestuskivid, 3413 m).
- The check "is this stone already a protected monument" (same point within 30 m) matched nothing, so cup-marked stones may appear twice, once from each list.

| Code | Name | Type | Condition class | lat, lon | Recorded |
|---|---|---|---|---|---|
| 903:AST:002 | Laane talukoht | Asundustalud | under 20% left | 59.483121, 26.535259 | 2023-01-19 |
| 903:AST:003 | Uustalu talukoht | Asundustalud | under 20% left | 59.481200, 26.563509 | 2023-01-19 |
| 903:ALL:001 | Kunda küla allikas | Hiie- ja raviallikad | well kept | 59.485930, 26.555370 | 2018-10-27 |
| 903:ALL:002 | Kasemäe allikas | Hiie- ja raviallikad | well kept | 59.501055, 26.519490 | 2018-04-26 |
| 902:KEL:004 | Kelder | Keldrid | 50-90% left | 59.484605, 26.531872 | 2009-09-15 |
| 902:AED:001 | Sammastega kiviaed | Kiviaiad, tarad | 50-90% left | 59.483452, 26.526467 | 2009-10-02 |
| 902:KIS:006 | Raudsild | Kivisillad ja -truubid, rippsillad, puitsillad | well kept | 59.484732, 26.531829 | 2009-04-14 |
| 902:KIS:007 | Kivisild | Kivisillad ja -truubid, rippsillad, puitsillad | 50-90% left | 59.480862, 26.490240 | 2009-04-14 |
| 903:KOK:001 | Kunda tsemenditehase saun | Kodukultuuri näited eelmises iseseisvusajast | 50-90% left | 59.499179, 26.538167 | 2020-05-26 |
| 903:KOK:002 | Hotell Neu London | Kodukultuuri näited eelmises iseseisvusajast | 50-90% left | 59.509526, 26.547561 | 2024-10-21 |
| 902:KOO:005 | Liivaküla vana kool ja mälestuskivi | Koolihooned | 50-90% left | 59.488573, 26.554826 | 2009-09-15 |
| 902:KAR:003 | Järvekriidi karjäär | Kruusa-, liiva-, savi- ja fosvoriidikarjäärid | 20-50% left | 59.482566, 26.543971 | 2009-09-15 |
| 902:KAT:003 | Küla- ja karjatänav | Külatänavad, karjatanumad | 20-50% left | 59.480527, 26.483516 | 2009-09-23 |
| 902:MEI:004 | Meierei | Meiereid | 50-90% left | 59.482291, 26.526545 | 2009-09-15 |
| 902:MUP:002 | Muinaspõllud | Muinaspõllud | 20-50% left | 59.480556, 26.482816 | 2009-09-23 |
| 902:MTH:003 | Villavere karjamõis | Muud mõisaaegsed tootmishooned | 50-90% left | 59.487279, 26.589346 | 2009-09-14 |
| 903:MTH:001 | Kunda vana sadama laod | Muud mõisaaegsed tootmishooned | destroyed, no traces | 59.520545, 26.540218 | 2024-10-21 |
| 345:MAL:001 | Kunda tsemenditehase tähiskivi | Mälestuskivid | well kept | 59.499186, 26.527531 | 2014-06-28 |
| 345:MAL:002 | Kunda linna tähiskivi | Mälestuskivid | well kept | 59.500334, 26.520107 | 2014-06-28 |
| 902:MAL:002 | Mälestuskivi kirjanik Jüri Parijõe sünnikohas | Mälestuskivid | well kept | 59.474394, 26.554577 | 2014-06-28 |
| 903:MAL:004 | Vabadussõjas ja II maailmasõjas hukkunute ning terroriohvrite ühishaud | Mälestuskivid | destroyed, no traces | 59.506195, 26.536286 | 2025-02-08 |
| 902:MOA:003 | Kunda mõisa peahoone | Mõisaarhitektuuri objektid | 20-50% left | 59.482021, 26.525607 | 2009-09-15 |
| 902:MOA:004 | Ojaküla karjamõis | Mõisaarhitektuuri objektid | destroyed, no traces | 59.497729, 26.483151 | 2014-06-28 |
| 903:MOA:003 | Lontova poolmõis | Mõisaarhitektuuri objektid | 50-90% left | 59.509721, 26.544430 | 2015-04-05 |
| 903:MOA:004 | Kaliküla karjamõis | Mõisaarhitektuuri objektid | under 20% left | 59.493883, 26.465545 | 2016-05-26 |
| 902:OKU:001 | Varulennuväli | Okupatsiooniaja objektid | 50-90% left | 59.499049, 26.570673 | 2009-08-12 |
| 902:PAM:004 | Kunda-Aru paemurd | Paemurrud | 20-50% left | 59.474289, 26.487673 | 2009-09-15 |
| 902:PNL:004 | Aiandi koht | Pärandkultuuri märgid NL ajast | 20-50% left | 59.491165, 26.525153 | 2009-09-15 |
| 903:KIV:018 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.483377, 26.476440 | 2026-01-07 |
| 903:KIV:019 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.492553, 26.506550 | 2026-01-07 |
| 903:KIV:020 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.490551, 26.513592 | 2026-01-07 |
| 903:KIV:021 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.489797, 26.517810 | 2026-01-07 |
| 903:KIV:022 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.488866, 26.517176 | 2026-01-07 |
| 903:KIV:023 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.489657, 26.510064 | 2026-01-07 |
| 903:KIV:024 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.485693, 26.512563 | 2026-01-07 |
| 903:KIV:025 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.491979, 26.506985 | 2026-01-07 |
| 903:KIV:026 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.473625, 26.527862 | 2026-01-07 |
| 903:KIV:028 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.497407, 26.560153 | 2026-01-07 |
| 903:KIV:029 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.493117, 26.562250 | 2026-01-07 |
| 903:KIV:030 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.489006, 26.567187 | 2026-01-07 |
| 903:KIV:031 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.488785, 26.563303 | 2026-01-07 |
| 903:KIV:032 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.487299, 26.564445 | 2026-01-07 |
| 903:KIV:033 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.488496, 26.573101 | 2026-01-07 |
| 903:KIV:034 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.480645, 26.583633 | 2026-01-07 |
| 903:KIV:035 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.479372, 26.580782 | 2026-01-07 |
| 903:KIV:036 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.478367, 26.574720 | 2026-01-07 |
| 903:KIV:041 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.496029, 26.597978 | 2026-01-07 |
| 903:KIV:042 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.497438, 26.576973 | 2026-01-07 |
| 903:KIV:047 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.481997, 26.574712 | 2026-01-07 |
| 903:KIV:128 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.497659, 26.590028 | 2026-01-07 |
| 903:KIV:132 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.483763, 26.586818 | 2026-01-07 |
| 903:KIV:142 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.482400, 26.586662 | 2026-01-07 |
| 903:KIV:143 | Kultusekivi | Pärimustega kivid, ohvri- ja kultusekivid | well kept | 59.489180, 26.510577 | 2026-01-07 |
| 902:MET:001 | Vana tee | Põlised metsateed, jalgrajad, hobuseteed | 20-50% left | 59.491780, 26.571295 | 2009-07-17 |
| 902:TAK:011 | Talukoht | Põlised talukohad | under 20% left | 59.480796, 26.483298 | 2009-09-23 |
| 902:TAK:012 | Talukoht | Põlised talukohad | under 20% left | 59.480241, 26.483646 | 2009-09-23 |
| 902:TAK:013 | Talukoht | Põlised talukohad | under 20% left | 59.479538, 26.483277 | 2009-09-23 |
| 902:TAK:014 | Talukoht | Põlised talukohad | 20-50% left | 59.477880, 26.483103 | 2009-09-23 |
| 902:TAK:015 | Talukoht | Põlised talukohad | 20-50% left | 59.476941, 26.483388 | 2009-09-23 |
| 902:TAK:016 | Talukoht | Põlised talukohad | under 20% left | 59.475693, 26.482398 | 2009-09-23 |
| 902:TAK:017 | Kureliiva talukoht | Põlised talukohad | under 20% left | 59.482183, 26.472998 | 2009-09-23 |
| 903:TAK:001 | Lõpe talukoht | Põlised talukohad | under 20% left | 59.477557, 26.581722 | 2020-10-28 |
| 903:TAK:006 | Vandsimäe talukoht | Põlised talukohad | under 20% left | 59.474705, 26.572749 | 2020-10-28 |
| 902:RTR:001 | Hoburaudtee tamm | Raudteerajatised | 20-50% left | 59.492129, 26.536963 | 2009-09-15 |
| 903:RTR:001 | Kunda raudteejaam | Raudteerajatised | 50-90% left | 59.499913, 26.531773 | 2026-12-21 |
| 902:REE:008 | Hansu rehielamu Ojakülas | Rehielamud | 20-50% left | 59.482480, 26.496805 | 2009-09-23 |
| 903:SAT:001 | Tellisetehas | Savitööstused, savitöngid, telliseahjud | destroyed, no traces | 59.509110, 26.535089 | 2021-04-06 |
| 902:MMS:001 | Sakslaste kasarmu koht | Sõjalised objektid I ja II Maailmasõjast, Vabadussõjast | under 20% left | 59.490514, 26.571821 | 2009-07-17 |
| 903:TVK:001 | Turbavõtukohad | Turbavõtukohad | 20-50% left | 59.467102, 26.507306 | 2019-02-08 |
| 902:VKK:009 | Raudkaktku metsavahikoht | Vahtkondade kordonid | 20-50% left | 59.511185, 26.575891 | 2009-10-02 |
| 902:VKK:010 | Kunda metsavahikoht | Vahtkondade kordonid | 50-90% left | 59.466650, 26.555092 | 2009-07-11 |
| 902:VKK:011 | Tigapõllu metsavahikoht | Vahtkondade kordonid | 20-50% left | 59.516492, 26.477027 | 2009-08-12 |
| 903:VKK:001 | Tigapõllu metsavahikoht | Vahtkondade kordonid | well kept | 59.496749, 26.490837 | 2022-11-08 |
| 902:VAL:001 | Kunda-Malla vallamaja | Vallamajad | well kept | 59.494807, 26.570008 | 2009-09-14 |
| 902:KON:001 | Siberi küla | Vanad kohanimed | destroyed, no traces | 59.470602, 26.553711 | 2009-09-15 |
| 345:MEM:001 | Meremärk | Vanad meremärgid | 20-50% left | 59.498435, 26.557598 | 2009-07-17 |
| 345:MEM:002 | Meremärk | Vanad meremärgid | 20-50% left | 59.499931, 26.556914 | 2009-07-17 |
| 902:MTI:001 | Metsataimla | Vanad metsataimlad | 50-90% left | 59.511465, 26.574464 | 2009-08-12 |
| 902:VEV:007 | Vesiveski | Vesiveskid, veskitammid | 20-50% left | 59.485420, 26.531103 | 2009-04-14 |
| 902:VEV:008 | Vesiveski | Vesiveskid, veskitammid | 50-90% left | 59.485173, 26.529936 | 2009-09-15 |

## 6. Building register (part 5)

### 6.1 How to pull it (no login needed)
- Search, one page of at most 100 records:
  `POST https://livekluster.ehr.ee/api/building/v2/buildingSearchPageable` with `Content-Type: application/json` and the body
  `{"lastRegisteredDocumentType":[],"buildingName":"","buildingLocation":"Kunda linn","buildingType":[],"buildingStates":[],"firstUseDate":{"from":"","to":""},"firstUseMissing":false,"ownershipType":[],"heritage":[],"purposeOfUse":[],"ocurringPurposeOfUse":[],"page":1,"pageSize":100}`
  The answer has `total` and `data[]`; raise `page` until all are read. `pageSize` above 100 is refused. For Kunda küla use `"buildingLocation":"Kunda küla"`. "Linnuse küla" alone returns villages of that name in other counties; use `"Viru-Nigula vald, Linnuse küla"`.
- Each record: `ehrCode`, `buildingAddress[]`, `buildingName`, `buildingType` (hoone / rajatis), `firstUseDate` (year), `buildingState`, `underArea`, `floorCount`, `heritage[]` (monument number if the register links one), `purposeOfUse`, `geometry` (footprint, L-EST97).
- One building in detail: `GET https://livekluster.ehr.ee/api/building/v3/buildingData?ehr_code=<code>`
- Its documents (building permits, demolition notices, with dates): `GET https://livekluster.ehr.ee/api/document/v1/document/building/<code>`
- Data carried over from the old register: `GET https://livekluster.ehr.ee/api/arhiiv/v1/shrEhitis/<code>`
- Public page of a building: `https://livekluster.ehr.ee/ui/ehr/v1/building/<code>`; search page: `https://livekluster.ehr.ee/ui/ehr/v1/detailsearch/BUILDINGS_SEARCH`
- Needs a login (answers 401/403): `buildingSecureData`, `arhiiv/ehitisToimik` (the scanned building files), `arhiiv/hrEhitis`.
- The bulk open-data service (`https://livekluster.ehr.ee/api/av/v1/reports`, described at `/api/av/v1/spec`) sends files to an e-mail address; not used.
- The same buildings, already joined to the topographic map, are on the state GeoServer as `etak_tuletis:etak_ehr_hooned` (fields `tyyp_tekst`, `nimetus`, `esmane_kasutus`, `seisund`, `taisaadress`, `ehr_url`), and their history since 2024 as `etak_tuletis_ajalugu:etak_ehr_hooned_h` (fields `alates`, `kuni`). Same request form as in section 3.1.

### 6.2 What it shows (Kunda linn + Kunda küla + Linnuse küla, 1768 records)
- By state: Olemas 1497, Kavandatav 97, Lammutatud 77, Püstitamisel 73, Kustutatud 23, Realiseerimata 1. All 77 "Lammutatud" are in Kunda linn. Kunda küla has 1 "Kustutatud" and no demolished record; Linnuse küla has none of either.
- **There is no "ruined" state in the register.** Four records are named as ruins: "Varemed" (Jaama tn 2, first use 1909, 963.5 m2), "Kunda tsemendivabriku korsta alus ja varemed" (Jaama tn 2, 1909), "varemed" (Linnuse küla, Kivitoa), "vare" (Linnuse küla, Sillaotsa).
- **Ruins come from the topographic database instead:** within 4 km it has 73 ruins, 61 foundations and 30 cellars, nearly all without name or address (`data/registers_etak_ruins.geojson`). 74 more footprints left the database between February 2024 and December 2026 (Vare 5, Kõrval- või tootmishoone 61, Vundament 8).
- First-use years: 800 records have one, 968 have none. By decade: 1840s 1, 1870s 3, 1880s 2, 1890s 9, 1900s 6, 1910s 6, 1920s 28, 1930s 45, 1940s 56, 1950s 66, 1960s 195, 1970s 66, 1980s 43, 1990s 49, 2000s 100, 2010s 74, 2020s 51.
- **Caution:** the years are the register's claim. 1948 is given to the director's house (monument 28734), to the railway station (Jaama tn 6, dated "Vabariik" by the inventory) and to eleven Jõe street houses that the 2001 plan dates to the beginning of the century. 1948 looks like the date of a post-war inventory, not of building (my conclusion).

Oldest first-use years (1917 and earlier):

| First use | Address | Name | State | EHR code |
|---|---|---|---|---|
| 1844 | Kunda linn, Koidu tn 11 | seltsimaja | Olemas | 108004083 |
| 1870 | Kunda linn, Jaama tn 15 | pudelahi ja pudelahjude alused | Olemas | 120270577 |
| 1870 | Kunda linn, Jaama tn 15 | veski | Olemas | 120270587 |
| 1870 | Kunda linn, Jaama tn 16 | tootmishoone | Olemas | 120270584 |
| 1888 | Kunda küla, Uuetoa | elamu | Olemas | 108022118 |
| 1888 | Kunda linn, Lasteaia tn 4 | klubi | Olemas | 108004326 |
| 1890 | Kunda linn, Jõe tn 2 | elamu | Olemas | 108004257 |
| 1890 | Kunda linn, Mere tn 1 | elamu | Olemas | 108004323 |
| 1893 | Kunda linn, Jõe tn 21 | Äravoolu kanal | Olemas | 220804228 |
| 1893 | Kunda linn, Jõe tn 21 | Äravoolu tunnel | Olemas | 220804236 |
| 1893 | Kunda linn, Jõe tn 21 | Kivipais koos ülevoolu ja põhjalasuga | Olemas | 220804257 |
| 1893 | Kunda linn, Jõe tn 21 | Juurdevoolu kanal | Olemas | 220804272 |
| 1893 | Kunda linn, Jõe tn 21 | Paisjärv | Olemas | 220804307 |
| 1893 | Kunda linn, Jõe tn 21 | Kivitrepp | Olemas | 220804311 |
| 1894 | Kunda linn, Koidu tn 13 | Eluhoone | Olemas | 108004084 |
| 1900 | Kunda linn, Raudkatku tn 3 | elamu | Olemas | 108003991 |
| 1905 | Kunda linn, Rakvere mnt 35 | üksikelamu | Olemas | 108004402 |
| 1906 | Kunda linn, Koidu tn 9a | üksikelamu | Olemas | 108004047 |
| 1909 | Kunda linn, Jaama tn 2 | Varemed | Olemas | 120846727 |
| 1909 | Kunda linn, Jaama tn 2 | kaevumaja | Olemas | 120853871 |
| 1909 | Kunda linn, Jaama tn 2 | Kunda tsemendivabriku korsta alus ja varemed | Olemas | 220864066 |
| 1910 | Kunda linn, Sadama tn 2 | üksikelamu | Lammutatud | 108004513 |
| 1912 | Kunda linn, Jaama,Tammiku põik,Uus-Sadama tee | kanal. kollektor | Olemas | 220553657 |
| 1913 | Kunda linn, Kalevi-Rahvamaja | veetrass | Olemas | 220553617 |
| 1913 | Kunda linn, Rahvamaja tn 7 | elamu | Olemas | 108003983 |
| 1913 | Kunda linn, Sauna tn 2 | saun | Lammutatud | 108004299 |
| 1917 | Kunda linn, Kalmistu põik 1 | Leinamaja | Olemas | 108004061 |

### 6.3 Demolished and deleted main buildings (54 entries in registers.json)
"End" comes from the newest demolition document in the register ("Ehitise täieliku lammutamise teatis", "Ehitise teatis ehitise likvideerimise kohta", "Ehitusluba ehitise lammutamiseks"); "after YYYY" means only a demolition permit is listed. The dated documents run from 2008 to 2025, and 19 of the 54 entries have no date at all, so the register says almost nothing about buildings lost before about 2005.

| EHR code | Address | Name in the register | First use | State | End (from documents) |
|---|---|---|---|---|---|
| 120844683 | (no address) 120844683 | Lobribasseinid | 1960 | Lammutatud | 2023 |
| 120846445 | (no address) 120846445 | Angaar | 1979 | Lammutatud | 2024 |
| 220847319 | (no address) 220847319 | Korsten2 | 1959 | Lammutatud | 2022 |
| 108004256 | Kunda linn, Aia tn 2a | pumbamaja nr.1 | unknown | Lammutatud | after 2008 |
| 108004215 | Kunda linn, Aia tn 4 | elamu 18-korteriline | 1960 | Lammutatud | 2016 |
| 108004366 | Kunda linn, Ehitajate tn 5 | elamu 16-korteriline | 1960 | Lammutatud | 2015 |
| 108033849 | Kunda linn, Jaama tn 12 | katlamaja | unknown | Lammutatud | 2008 |
| 108033867 | Kunda linn, Jaama tn 12 | õlipumpla | unknown | Lammutatud | 2008 |
| 108043638 | Kunda linn, Jaama tn 12 | Soojusvarustuse pumbamaja | 2003 | Lammutatud | 2008 |
| 120844712 | Kunda linn, Jaama tn 2 | Olmehoone | 1982 | Lammutatud | 2025 |
| 108004305 | Kunda linn, Jaama tn 5 | elamu 6-korteriline | 1948 | Lammutatud | 2020 |
| 120280239 | Kunda linn, Kasemäe tn | R-Kiosk 3314 | 1995 | Kustutatud | no date |
| 120310906 | Kunda linn, Koidu tn, Koidu/Loode ristmik | Jaotuskapp, sidekanalisatsioon | 2006 | Kustutatud | no date |
| 108004062 | Kunda linn, Lontova tee 14 | elamu | unknown | Lammutatud | 2017 |
| 108004188 | Kunda linn, Lõuna tn 1 | elamu | 1962 | Lammutatud | 2009 |
| 221365144 | Kunda linn, Madala | Ülemine liitsihimärk | 1994 | Kustutatud | no date |
| 221365149 | Kunda linn, Madala | Alumine liitsihimärk | 1994 | Kustutatud | no date |
| 108004404 | Kunda linn, Mäe tn 11 | raamatukogu | 1962 | Kustutatud | no date |
| 108004423 | Kunda linn, Mäe tn 23 | elamu 8-korteriline | 1960 | Lammutatud | 2016 |
| 108004430 | Kunda linn, Mäe tn 27 | elamu 8-korteriline | 1960 | Lammutatud | 2008 |
| 108004362 | Kunda linn, Mäe tn 4 | elamu 8-korteriline | 1959 | Lammutatud | 2018 |
| 108004222 | Kunda linn, Mäe tn 4a | elamu 8-korteriline | 1959 | Lammutatud | 2018 |
| 108004363 | Kunda linn, Mäe tn 6 | elamu | 1959 | Lammutatud | 2018 |
| 108004226 | Kunda linn, Pargi tn 24 | elamu 8-korteriline | 1959 | Lammutatud | 2014 |
| 108042685 | Kunda linn, Pargi tn 9 | Grillkiosk | unknown | Kustutatud | no date |
| 108003975 | Kunda linn, Rakvere mnt 11 | hoone | 1930 | Lammutatud | 2016 |
| 108004090 | Kunda linn, Rakvere mnt 23 | ladu | unknown | Kustutatud | no date |
| 120559682 | Kunda linn, Rakvere mnt 23 | Kauplus | unknown | Kustutatud | no date |
| 108003970 | Kunda linn, Rakvere mnt 3 | elamu | 1928 | Lammutatud | 2014 |
| 108003972 | Kunda linn, Rakvere mnt 5 | elamu | 1930 | Lammutatud | 2014 |
| 108003967 | Kunda linn, Rakvere mnt 7 | elamu | 1927 | Lammutatud | 2014 |
| 120542760 | Kunda linn, Ranna tee | rannamaja | 2003 | Kustutatud | no date |
| 108043315 | Kunda linn, Ranna tee 1 | ranna kiosk | unknown | Kustutatud | no date |
| 108004124 | Kunda linn, Sadama tee 17 | elamu | 1959 | Lammutatud | 2021 |
| 108040135 | Kunda linn, Sadama tee 18 | Suvila | 1948 | Lammutatud | 2021 |
| 108004533 | Kunda linn, Sadama tee 2 | suitsutuskoda | unknown | Kustutatud | no date |
| 108004532 | Kunda linn, Sadama tee 26 | paadikuur | unknown | Kustutatud | no date |
| 220522866 | Kunda linn, Sadama tee 27 | vesivarustuse torustik 475 m | unknown | Kustutatud | no date |
| 108004531 | Kunda linn, Sadama tee 6 | kõrtsihoone | unknown | Kustutatud | no date |
| 108004191 | Kunda linn, Sadama tn 1 | elamu | 1940 | Lammutatud | 2021 |
| 108004513 | Kunda linn, Sadama tn 2 | üksikelamu | 1910 | Lammutatud | 2022 |
| 108004341 | Kunda linn, Sadama tn 3 | elamu | 1968 | Lammutatud | 2021 |
| 108004344 | Kunda linn, Sadama tn 4 | elamu 10-korteriline | 1948 | Lammutatud | 2023 |
| 108004299 | Kunda linn, Sauna tn 2 | saun | 1913 | Lammutatud | 2021 |
| 108033887 | Kunda linn, Sauna tn 4 | väävelhappe ladu | unknown | Kustutatud | no date |
| 108003995 | Kunda linn, Selja tee 15 | elamu | 1931 | Lammutatud | 2016 |
| 120790953 | Kunda linn, Selja tee 15 | Külalistemaja | unknown | Lammutatud | no date |
| 108004338 | Kunda linn, Selja tee 3a | elamu | 1962 | Lammutatud | 2015 |
| 108004383 | Kunda linn, Staadioni tn 5 | elamu 8-korteriline | 1962 | Lammutatud | 2021 |
| 121350993 | Kunda linn, Toolse tee 15 | Vana kasarmu | 1990 | Lammutatud | 2021 |
| 108040168 | Kunda linn, Uus-Sadama tee 2a | kiirtoitlustus- ja müügikiosk | 1997 | Lammutatud | no date |
| 120570823 | Kunda linn, Uus-Sadama tee 4 | Garaaz-kaalumaja | 2009 | Lammutatud | 2021 |
| 220274777 | Kunda linn, Uus-Sadama tee 8 | Kuivlasti ( E) terminal | 2005 | Kustutatud | no date |
| 108004500 | Kunda linn, Võidu tn 4 | politseijaoskond | unknown | Lammutatud | no date |

## 7. National Archives finding aid (part 4) — NOT DONE
Nothing was queried in `ais.ra.ee` or `www.ra.ee/kaardid`. No fund, series or file is listed here, and no claim about what the archives hold should be read into this file.
What to look for there (none of it checked, so it is not known what exists): funds of the Kunda borough and town governments, of the cement company and of Kunda manor; fire-insurance and 1920s–30s real-estate valuation files; war-damage acts of 1941 and 1944; town plans and cadastral maps.
One loose lead, not opened: a web search for the manor's industrial complex returned the map-register page `https://www.ra.ee/kaardid/index.php/en/map/view?id=361190` (title shown: "Detailed description"; what map it is, is not known).

## 8. What was refused or failed
- `register.muinas.ee` and `dea.digar.ee`: not tried, as the brief orders.
- Wikipedia: readable only with WebFetch; the reader would not copy raw wiki text but did give the tables as rows.
- `pk.rmk.ee` photos: 403. `s3.documentcloud.org` (government overview of Soviet monuments, 23.11.2022, which may name the Kunda grave): 403. Not retried.
- `https://www.maaamet.ee/detailid/legendid/3452001_sel.pdf` and `.../9022001_sel.pdf` (plan texts named in the plan register): 404.
- Riigi Teataja pages and `.pdf` addresses give an empty shell to curl; the open interface in section 3.6 works.
- EHR bulk open data needs an e-mail address.
- The plan's layer archive (`Lisa 11`, 7z) has land-use layers only, no heritage layers.

## 9. Contradictions found
- Railway Kunda–Rakvere finished: 1896 (2001 town plan) or 1905 (new plan, Lisa 5).
- Church: "Vabariik" period (inventory table) against "ehitatud möödunud sajandi lõpus" (2001 plan, said of church and museum together).
- Railway station: "Vabariik" (inventory) against first use 1948 (building register, where the building is called "Kohvik").
- Director's house (28734): first use 1948 in the building register.
- Jõe street houses: "sajandi algusest" (2001 plan) against 1948 (building register).
- Works sauna: built 1914 (RMK) or first use 1913 (building register); the register says demolished, the RMK record of 2020 describes it as standing with 50–90% left. Both are in registers.json and point at each other.
- Lighthouse: "destroyed" in 2001, "fair, used as day mark" in the later table.
- Lontova semi-manor: the RMK point (59.509721, 26.544430) and the base-map point "Lontova poolmõis", Lontova tee 12 (59.5094915, 26.5475658) are about 180 m apart.
- Mass grave 5767: "Rakvere tee" (2011 list), "Rakvere maantee ääres Kukerpallimäe kõrval" (2014 regulation), but the 2001 plan and the coordinates put it about 260 m north of the church on Mere tn.
- Manor centre: "Kunda külas" in the plan text, Linnuse küla in the state address data.
- Monument 5767 is still in the new plan's tables although it is gone from the register.

## 10. Old photographs, plans and maps
- **No old photograph or postcard was found by this thread.** The official lists do not carry any.
- Photos named by the lists, none seen, dates not known: Wikimedia Commons files named in the 2011 list for 28726, 28728, 28729, 28731, 28733, 27125, 10290 (one file name ends in "2007"); RMK inventory photos for 68 entries (refused, see section 5). All are in the `photos` field with that warning.
- Plans and maps met on the way, none opened as images: the 2001 town plan map (gif, see 4.1), the 2007 plan map, the new plan's "Joonis 3. Väärtused ja piirangud" (downloaded, not looked at), and the one map-register address in section 7.

## 11. Unfinished leads, best first
1. **National Archives finding aid (ais.ra.ee, www.ra.ee/kaardid)** — the whole of part 4. It is the most likely place to find the lost quarters house by house and to place the Borodino quarter, which no register lists. Things to look for (not checked whether they exist): town plans and cadastral maps, real-estate valuation and fire-insurance files of the 1920s–30s, war-damage acts of 1941 and 1944, the funds of the cement company, the manor and the town government.
2. **Match the 73 ruins and 61 foundations of the topographic database to names.** They are real footprints of lost buildings with exact positions but no names. Overlay `data/registers_etak_ruins.geojson` on the old maps and on the cadastral layer (`kataster:ky_kehtiv` is listed on the same GeoServer; it was not queried, but it should give the plot name for each point). The same file also holds 74 footprints that left the map since February 2024.
3. **Acts and register texts for the monuments:** search Riigi Teataja (open interface in 3.6) for the order of 04.09.2008 no. 368 and for the act that ended protection of 5767; ask the Heritage Board or use a person at a browser for the register.muinas.ee pages (descriptions, 20th-century inventory entries 1119, 1171, 1206, 1246, 1729, and the date of monument 31165).
4. The 2001 town plan map (gif, one file) and the older general-plan corrections of 1982 and 1993 named in it (AS Eesti Projekt) — they may show the Borodino quarter and the barracks. Also the plan reviews of 2003–2014 on the municipality page.
5. EHR detail and document lists for old standing houses (only the removed ones were pulled); the scanned building files need a login.
6. The plan's `Lisa 10. Arheoloogiapärandi analüüs` (downloaded, not read) for Lammasmägi and Hiiemägi.
7. Wikidata and Commons for the monuments (not queried).

### Search results seen but not opened
These came up in web searches. Only the titles and the search tool's own summaries were seen, so nothing here is confirmed.
- Cement-works hydro plant (28726). The summaries said: declared by the culture minister's order no. 368 of 04.09.2008; "1893. aastal rajatud esimene vee jõul töötav hüdroelektrijaam kogu Baltikumis"; the Heritage Board holds that the complex must stay whole and must not be pulled down; a Supreme Court ruling of 26.02.2026 found that the Environmental Board rightly refused a permit to restart the plant. Pages: `https://www.err.ee/982828/ametnikud-vaidlevad-kunda-hudroelektrijaama-saatuse-ule`, `https://www.err.ee/1609969952/anita-staub-onnelikud-kalad-voi-kasutuses-kultuuriparand`, `https://viru-nigula.ee/documents/7609076/8642005/SEISUKOHT_KALAPAAS_KUNDA_I_PAIS.pdf/68b6c283-16f8-4673-a443-f9c9e3c1fd98`, `https://kliimaministeerium.ee/sites/default/files/documents/2021-06/Kunda%20j%C3%B5e%20KMH%20aruanne.pdf` (impact assessment for the Kunda river; should describe every dam), `https://www.riigikohus.ee/et/printpdf/40187`, and court decisions at `https://www.riigiteataja.ee/public-api/api/v1/kohtuteave/kohtulahendid/<n>/file` with n = 437479605, 437654817, 101614798, 357958219, 104470791.
- Lighthouse (15700). A summary said a 2026 detailed plan for the port calls it a monument and says it "hävis 1999. a tulekahjus". The result list had `https://viru-nigula.ee/sites/default/files/documents/2026-04/Eskiis%20%28aprill%202026%29%20seletuskiri.pdf`, which may be that plan.
- Mass grave 5767. `https://www.err.ee/1608670063/muinsuskaitse-eksperte-uhendav-organisatsioon-taunib-sojahaudade-muinsuskaitseta-jatmist` (about ending heritage protection of war graves; the summary said it does not name Kunda). Several files titled "Kultuurimälestiseks olemise lõpetamine" and one "Teavituskiri_Omanikud_Laane-Viru_MK.pdf" on the copy site `adr-docs.karlerss.com` (it seems to copy a public document register; one file there is named `318122024008.pdf`, which is the Riigi Teataja number of the order of 02.12.2024 that was read; the others were not looked at).
- Writing on Kunda's industry and manor: a library record "Kunda piirkonna tööstusmaastik" (`https://hds.hebis.de/herder/Record/HEB051607417/Details`); two files in the Academy of Arts library (`https://digiteek.artun.ee/download/newwin-download/oid-8446/?what=orig`, `.../oid-9329/?what=orig`); `https://tidsskrift.dk/fabrikogbolig/article/download/150593/193311/331942`; `https://mois.ee/english/viru/kunda.shtml` (the summary said: estate first mentioned in 1443).
