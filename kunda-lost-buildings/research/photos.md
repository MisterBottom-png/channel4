# photos — index of old photographs, postcards, drawings and plans of Kunda

Thread "photos". Written at the pause as it stands. Data file: `photos.json` (one JSON array, 4440 records).
Everything below was made from collection listings and record pages saved on 31 Dec 2026. **No picture was opened and looked at**; see "How to read the file".

## 1. Counts

- Records: **4440**. With a geotag: **1668** (1656 from Ajapaik, 12 are Fotoladu sheet centres). With a camera direction (azimuth): **941**.
- Records that have an Ajapaik page: 2085.
- By date given on the record: before 1945: 1183; 1945-1991: 1870; 1992 and later: 409; no date given: 978.
- By `view`: ground 4021; elevated 144; aerial 29; drawing 117; plan 106; map 23.
- Records whose caption names no building (`shows` empty): 924.

| Collection (how the record entered the index) | records | geotagged | with azimuth | before 1945 | 1945-1991 | 1992+ | undated |
|---|---|---|---|---|---|---|---|
| MUIS (museum records) | 2568 | 929 | 498 | 760 | 1172 | 186 | 450 |
| National Archives, Meediateek (ex-Fotis) | 1372 | 421 | 189 | 397 | 677 | 217 | 81 |
| Ajapaik only (source is Facebook album of the Kunda Cement Museum, EPAM, heritage register, DIGAR, Europeana, or a MUIS/Fotis record I did not harvest myself) | 365 | 306 | 254 | 5 | 5 | 0 | 355 |
| National Library archive (DIGAR) | 42 | 0 | 0 | 10 | 4 | 3 | 25 |
| Wikimedia Commons | 81 | 0 | 0 | 11 | 0 | 3 | 67 |
| Fotoladu (photo-plan sheets) | 12 | 12 | 0 | 0 | 12 | 0 | 0 |

Counts per holder (the `holder` field), 20 largest:

- Virumaa Muuseumid SA (MUIS): 1543
- Rahvusarhiiv (Meediateek, ex-Fotis): 1372
- Kunda Tsemendimuuseum (published on Ajapaik): 305
- Eesti Rahva Muuseum (MUIS): 292
- Eesti Ajaloomuuseum SA (MUIS): 111
- Eesti Arhitektuurimuuseum SA (MUIS): 110
- Eesti Meremuuseum SA (MUIS): 109
- Tallinna Linnamuuseum (MUIS): 83
- Wikimedia Commons: 81
- Eesti Vabaõhumuuseum SA (MUIS): 70
- Eesti Tuletõrjemuuseum (MUIS): 60
- Eesti Rahvusraamatukogu (DIGAR arhiiv): 42
- Eesti Kunstimuuseum SA (MUIS): 25
- Eesti Rahva Muuseum: 25
- Rahvusraamatukogu: 24
- Tartu Kunstimuuseum SA (MUIS): 22
- Tallinna Tehnikaülikooli Muuseum (MUIS): 16
- Maa- ja Ruumiamet (Fotoladu): 12
- SA Virumaa Muuseumid: 10
- Eesti Maanteemuuseum (MUIS): 10

Ajapaik itself: 2,076 geotagged photos lie within 6.5 km of 59.50 N, 26.53 E; **1,656 within 4.2 km are in the file** (all of them, whatever the subject). Of those in the file, source collections are MUIS 1,100+, Meediateek/Fotis 540, the Kunda Cement Museum negatives 249, the rest DIGAR, the heritage register, EPAM and Europeana. A further 411 Ajapaik photos without a geotag are in the file because their caption says Kunda.

## 2. How to read the file

- Fields are exactly those asked for, plus one extra key: `ajapaik_url` (the photo's page on Ajapaik, empty if it is not there). `url` is the holder's own record page where there is one.
- One image = one record. Where the same image is on Ajapaik and in MUIS or Meediateek, the record is merged: title, date, holder, reference, licence come from the holder; geotag and azimuth come from Ajapaik (`geotag_source` = "Ajapaik").
- `coords` are only given when a collection states them. Nothing is guessed. Ajapaik geotags are made by volunteers and mark where the camera stood, not the building.
- `azimuth` is Ajapaik's camera direction in degrees clockwise from north. Ajapaik stores some as negative numbers; I turned them into 0-360.
- `shows` is **read from the words of the caption and the record description, not from the picture.** A portrait whose caption says "director under whom the church and hospital were built" will list church and hospital. Treat `shows` as "the caption mentions", and check the picture before relying on it.
- `view`: "aerial" and "elevated" come from Ajapaik's viewpoint flags or from caption words (aerofoto, õhust, korstnast...). "drawing", "plan", "map" come from the museum's object type and title words. **"ground" is the default when nothing says otherwise**; it was not checked picture by picture.
- `date` is the date the record gives (MUIS: the "Dateering" field or the dated event, photographing first; Meediateek: the "Aeg" column; DIGAR: year of publication). Years that only appear inside a caption were not copied into `date`, because they often date the building and not the photo. Most Ajapaik-only records have no date in the listing.
- `notes` always starts with "Mine:" and says the picture was not opened. It also carries the listed author, Ajapaik flags (interior, people), the MUIS object type when it is not a photo, and the record's own description text.
- For the 12 Fotoladu records `coords` is the centre of a map sheet, not a camera position (`geotag_source` says so).

## 3. How each collection was queried (to repeat it)

### Ajapaik (ajapaik.ee)
- JSON behind the front page: `GET https://ajapaik.ee/frontpage-async/?order1=closest&lat=59.5&lon=26.53&page=N` with header `Accept-Language: et`. 50 photos a page, sorted by distance. Each has id, display_text, source {name, url}, latitude, longitude, azimuth, date_text, distance, full_image (IIIF link). Pages 1-42 reach 6.5 km.
- Flags: same call plus `aerial_viewpoint_elevation=1` (13 near Kunda), `raised_viewpoint_elevation=1` (142), `interiors=1` (425), `people=1` (274). `ground_viewpoint_elevation=1` and `exteriors=1` simply return everything not flagged otherwise.
- Text search: `GET https://ajapaik.ee/frontpage-async/?q=Kunda&page=N` (57 pages, 2,786 different photos). Album search: `GET https://ajapaik.ee/frontpage-async-albums/?page=1&q=Kunda` (19 albums, not followed).
- One photo: `GET https://ajapaik.ee/api/v1/photo/state/?id=<id>` (title, date, author, source, latitude, longitude, azimuth). Tried on one photo only.
- What was kept and left out: geotag within 4.2 km, kept: 1656; geotag at Malla manor cluster (3.3-3.5 km east), left out: 58; geotag 4.2-6.5 km from centre (Toolse castle, Letipea etc.), left out: 362; text hit "Kunda", no geotag, kept: 429; text hit "Kunda" without geotag, caption has no Kunda place word, left out: 40; text hit "Kunda" but geotagged more than 6.5 km away, left out: 624; text hit "Kunda" without geotag, caption names another place, left out: 2.
- **Not done:** the other word searches. `q=Port-Kunda` matched 42,371 photos (the hyphen splits the words) and was stopped at page 165 with nothing saved. Lontova, tsemendivabrik, Kunda mõis, Kunda sadam, Кунда were not run. Per-photo dates were not fetched (only 161 of the 2,076 near photos carry a date in the listing).

### MUIS (www.muis.ee)
- The search form at `https://www.muis.ee/search` posts through script, so it was driven with Playwright: fill `#searchName` (Nimetus), `#searchDescription` (Kirjeldus) or `#textfield` (Koht), click `#submitSearch`, switch to 100 per page (link `...pageitemcountevent/100`), then follow the links `/search.pagination:page/N`.
- Totals: Koht=Kunda 3,063; Nimetus=Kunda 2,605; Kirjeldus=Kunda 2,073; Port-Kunda 142 (name) / 202 (description); Punane Kunda 240 / 241; Lontova 2 / 7; Lähta 3 / 9; Кунда 5 / 24; Kunda-Aru 22 / 11; Aru-Lõuna 3 / 123. Together 4616 different objects.
- Record pages are plain HTML: `https://www.muis.ee/museaalview/<id>`. 3091 pages of picture-type objects were read (foto, fotonegatiiv, postkaart, slaid, digitaalne kujutis, kavand/joonis/eskiis, joonistus, graafika, maal, kaart). Objects of other types (documents, tools, textiles, finds: about 1,480) were not read.
- RDF for one object: `curl -L -H "Accept: application/rdf+xml" https://opendata.muis.ee/object/<id>`. It has no search.
- Kept and left out: no Kunda place word in title, description or place (old-parish villages, chance hits), left out: 373; kept, not on Ajapaik: 1399; matched to an Ajapaik photo (merged): 1124; object type not a picture, left out: 87; title names another place, left out: 54; ship named Kunda, left out: 8; place field is somewhere else and no Kunda building word, left out: 20; picture of finds or artefacts, left out: 5; postmark drawings, greeting and visiting cards, left out: 21.
- 45 Ajapaik photos point to MUIS records that my searches did not return; they are in the file with Ajapaik's data only (note says so).

### National Archives photographs: Fotis is now Meediateek
- `www.ra.ee/fotis` redirects to `https://www.meediateek.ee/`. Search: `GET https://www.meediateek.ee/photo/search?l=&d=<caption words>&df=&dt=&pl=<place>&p=&pa=&s=&f=&fid=&re=&r=&rf=&rd=&raf=&rpg=&rp=&rr=&ct1id=&fgid=&di=&a=&per-page=100&page=N`. It needs the session cookie from `/site/index` and a `Referer` header from the same site; without a Referer the server answers with a redirect to a dead address.
- Totals: d=Kunda 1,458; pl=Kunda 645; d=Port-Kunda 67; d="Port Kunda" 77; d="Punane Kunda" 325; d=Lontova 9; pl=Lontova 9; d=Кунда 1; d=Lähta gave no result page. Together 1519 different records. Toolse (317 / 31 by place), Malla (81) and place Viru-Nigula (134) were fetched and not used.
- Record page: `https://www.meediateek.ee/photo/view?id=<id>`. Only one was read; captions, dates, places, authors and reference codes in the file come from the search listing.
- Kept and left out: kept, not on Ajapaik: 821; matched to an Ajapaik photo (merged): 544; caption names another place, left out: 11; picture of finds or artefacts, left out: 94; place field names another place, left out: 28; no Kunda place word in caption or place (Kunda-Malla, Kunda culture etc.), left out: 21.

### National Library archive (www.digar.ee/arhiiv)
- `https://www.digar.ee/arhiiv/et/search/simple?utf8=✓&search[source]=&search[available]=1&search[content]=1&search[text]=<words>&search[scope]=graphics&page=N` (scope "graphics" = picture material; 10 a page).
- Totals: Kunda 220; "Port Kunda" 18; Port-Kunda 4; Lontova 21; Кунда 29; Kunde 13; tsemendivabrik 23; Cementfabrik 4; Zementfabrik 6 (Toolse 37 and Malla 25 fetched, not used). 285 different items; **42 with Kunda in the title are in the file** (about 28 postcards and photos 1907-1930s, the rest sea charts, plans and maps 1805-1999). The others are country-wide maps that only mention Kunda.
- Record pages (`/arhiiv/et/pildimaterjal/<n>`) were **not** read, except one (6425: type, keywords, permanent link `http://www.digar.ee/id/nlib-digar:70734`, cover image). So type and keywords are missing and `view` for these is a guess from the title.
- 24 Ajapaik photos come from DIGAR (holder "Rahvusraamatukogu", reference "nlib-digar:..."). I could not match them to the 42 listing entries (two different numbering schemes), so up to 24 postcards may be in the file twice.

### Wikimedia Commons
- curl gets HTTP 429 here; the API was read through WebFetch: `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=Category:<name>&cmlimit=500&format=json&cmtype=subcat|file`.
- Categories read: Kunda; Buildings in Kunda; Kunda cement factory; Kunda Church; Kunda manor; Kunda lower hydroelectric power plant; Kunda River; Port of Kunda; Kunda Nordic Tsement; Monument to the War of Independence in Kunda. ("Kunda Station" is a station in Japan.) Not read: Kunda hiiemägi, Estonian Cell, People of Kunda, Kunda culture, Kunda Peninsula, Ships registered in Kunda.
- 81 file names are in the file. **File pages were not read**, so date, licence, author and any coordinates are missing. Most are photos from 2007 onwards of buildings that still stand. By file name the old ones are: "Kunda mõis 1912.tif", "Kunda mõis, Sprengler.jpg", "Kunda jõujaam, 1910.jpg", "Kunda sadam, 1910.jpg", "Kunda tsemendivabrik, 1910.jpg", "Riigivanem Konstantin Päts saabub maanaiste suvepäevadele Kundas, 1934.jpg", and four pictures of the works' Orenstein & Koppel locomotives.

### Fotoladu, the state air-photo store (fotoladu.maaamet.ee, now fotoladu.maaruum.ee)
- Oblique air photos: `GET https://fotoladu.maaruum.ee/paring_db_cluster.php?l=avaleht&a_lat=<south>&a_lng=<west>&u_lat=<north>&u_lng=<east>&m=14` returns GeoJSON (id, date, dir, file, point). Within 4 km of 59.50 N, 26.53 E there are **15855 oblique photos, 2009-2024**. Per year: 2009: 17, 2010: 24, 2011: 12, 2012: 14, 2013: 118, 2014: 1865, 2015: 284, 2016: 797, 2017: 319, 2018: 876, 2019: 2212, 2020: 2008, 2021: 2649, 2022: 2901, 2023: 1554, 2024: 205. They are not in photos.json (too many, and all recent).
- Flight days with more than 200 photos: 2014-05-16 (1865), 2015-04-22 (284), 2016-08-21 (218), 2016-09-09 (319), 2017-06-15 (260), 2018-05-06 (255), 2018-05-10 (317), 2018-10-11 (240), 2019-04-20 (215), 2019-04-21 (1816), 2020-05-30 (1515), 2020-06-12 (472), 2021-04-22 (2032), 2021-09-30 (617), 2022-04-30 (485), 2022-05-03 (250), 2022-05-08 (1437), 2022-05-13 (258), 2022-10-24 (295), 2023-04-17 (313), 2023-05-09 (236), 2023-09-07 (245), 2023-09-12 (576).
- **No oblique photo is older than 2009** near Kunda, although the store starts in 2006. Nothing from 2003-2007.
- Photo plans (air-photo mosaics on map sheets): `GET https://fotoladu.maaruum.ee/paring_db_arhiiv.php?aasta=&a_lat=..&a_lng=..&u_lat=..&u_lng=..&m=11&fotoplaan`. Sheets whose centre is within 4.4 km (these 12 are in photos.json):
  - sheet c5927Ag3, years "1984|1986", id 198644, foto nr 5150, centre 59.5041 N 26.6041 E (4209 m from centre)
  - sheet c5927Av3, years "1969|1982", id 198642, foto nr 5148, centre 59.5041 N 26.4791 E (2912 m from centre)
  - sheet c5927Av4, years "1974|1982", id 198643, foto nr 5149, centre 59.5041 N 26.5416 E (794 m from centre)
  - sheet c5927Va2, years "1969|1984", id 198926, foto nr 49, centre 59.4624 N 26.5416 E (4208 m from centre)
  - sheet o3517Bg4, years "1955|1955", id 195264, foto nr 4212, centre 59.5204 N 26.4665 E (4238 m from centre)
  - sheet o3517Gb2, years "1951|1953", id 195319, foto nr 4312, centre 59.4790 N 26.4653 E (4331 m from centre)
  - sheet o3517Gb2, years "1951|1953", id 195320, foto nr 4312, centre 59.4790 N 26.4661 E (4295 m from centre)
  - sheet o3518Av4, years "1953|1955", id 195265, foto nr 4214, centre 59.5208 N 26.5912 E (4152 m from centre)
  - sheet o3518Va1, years "1951|1953", id 195321, foto nr 4313, centre 59.4796 N 26.5291 E (2254 m from centre)
  - sheet o3518Va1, years "1951|1953", id 195322, foto nr 4313, centre 59.4795 N 26.5298 E (2263 m from centre)
  - sheet o3518Va2, years "1951|1952", id 195323, foto nr 4314, centre 59.4787 N 26.5916 E (4206 m from centre)
  - sheet o3518Va2, years "1951|1952", id 195324, foto nr 4314, centre 59.4789 N 26.5915 E (4181 m from centre)
  - The 1950s sheets cover the land south of 59°30' (manor, quarries) and the east and west edges. **No 1950s sheet was returned for the town, works and port north of 59°30'** (the sheet that would sit between o3517Bg4 and o3518Av4). The 1974|1982 sheet c5927Av4 does cover the town.
- Single historical frames (years offered: 1939, 1947, 1948, 1950, 1951, 1955, 1959, 1960, 1962-1992): the map query `paring_db_arhiiv.php?aasta=<year>&...&arhiiv` returned nothing around Kunda for 1947, 1950, 1959, 1972, 1984 and for all years together. The page says only frames with an exact position are on the map and the rest must be found with "Üksikute kaadrite otsing" (`otsing_arhiiv.php?foto_nr=&aasta=&kaardileht=&lennu_nr=...`). **That search was not done.**
- Historical mosaics ("Ajalooline aerofotomosaiik", 100 layers 1939-1996 from `tms_aerofotod.php`) and flight index sheets ("koosseaded", 65 layers from `tms_koosseaded.php`): I asked each layer for the tile over four Kunda points (works, town, port, manor) at zoom 10. **None returned a tile.** The tile arithmetic was checked on the layer "19440921 Rakvere" at Rakvere, where it works at zooms 5-12. So no mosaic seems to cover Kunda; for the index sheets the test is weaker, because I did not check that they have zoom 10 at all.
- Linking (taken from the page's own address-bar code, **not tested in a browser**): `https://fotoladu.maaruum.ee/?basemap=<base map>&zlevel=<zoom>,<lon>,<lat>&overlay=<year or avaleht>`; add `&foto=<id>` for an oblique photo, `&fotoarhiiv&arhiiv=<id>` for a historical frame, `&fotoarhiiv=fotoplaan&arhiiv=<id>` for a photo plan; `&minimap=<layer name>` picks a mosaic layer. The map works in L-EST97 (EPSG:3301), zoom 0-15.

### Not started
Finna.fi, Bildarchiv Foto Marburg / Herder-Institut, the railway museum and maritime museum outside MUIS, Europeana mirrors (no answer from here), Russian pre-1917 postcard sites, EPAM (only what Ajapaik mirrors).

## 4. Licence statements

- **MUIS:** each image on a record page carries its own statement; it is copied into `license`. Among the pages read: CC BY-NC-SA 4.0 ("Autorile viitamine - mitteäriline eesmärk - jagamine samadel tingimustel") 675; "Kasutusõigused määramata" (rights not set) 601; "Kaitstud autoriõigustega" (in copyright) 568; CC BY ("Autorile viitamine") 459; "Teosele ei rakendu teadaolevalt autoriõigustega seotud piiranguid" (no known copyright restriction) 380; CC BY-NC 181; "Kasutamine piiratud (muu põhjus)" 41. The RDF header says: "Metadata can be used according to CC0 licence; usage of digital images may be subject to restrictions".
- **Meediateek (ex-Fotis):** the one record page I saved shows no licence statement; the search listing has none. `license` = unknown.
- **Ajapaik:** the listing gives no licence per photo. The site links to `/terms/`, which I did not read. For merged records the holder's statement is used.
- **DIGAR:** the one record page read shows no licence statement, only "Kättesaadav välisvõrgus" (open on the public network). `license` = unknown.
- **Wikimedia Commons:** each file page states its own licence; not read. `license` = unknown.
- **Fotoladu:** the page footer says "Maa- ja Ruumiamet. Kõik õigused kaitstud" (all rights reserved). I did not read the terms behind the "ⓘ & API" link.

## 5. By building: the best pictures

Picked by a rule, not by eye: geotagged first (with azimuth better), old before new, the building named in the title before only in the description, portraits and interiors pushed down. Up to five each. "records" counts every record whose caption names the building. Names are caption words turned into a label; several labels are loose ("elamud", "kool", "muuseum").

### I vabrik / first cement works — 17 records, 5 geotagged
- "Kunda vaade. Tagaplaanil tsemenditehase Port-Kunda 1. vabrik." — 1920 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9133; ground; geotag 59.49864, 26.54087, azimuth 327.1° — https://www.meediateek.ee/photo/view?id=276922 · Ajapaik: https://ajapaik.ee/photo/180423/
- "Kunda hüdroelektrijaama paissild ja tsemendivabrik „Port Kunda“ silla taga saun, ees paremal esimese vabriku pudelahi." — 1925 - 1930; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54868; ground; geotag 59.49878, 26.54108, azimuth 279.3° — https://www.meediateek.ee/photo/view?id=136047 · Ajapaik: https://ajapaik.ee/photo/940475/
- "Kunda I tsemendivabrik" — 1875; Virumaa Muuseumid SA RM F 64; ground; geotag 59.49652, 26.52951 — https://www.muis.ee/museaalview/2141402 · Ajapaik: https://ajapaik.ee/photo/324635/
- "Kunda vaade" — 1923; Virumaa Muuseumid SA RM F 89:5; ground; geotag 59.49813, 26.53777, azimuth 70.5° — https://www.muis.ee/museaalview/2021572 · Ajapaik: https://ajapaik.ee/photo/106059/
- "Kunda tsemenditehase 1. vabrik, vaade jõe poolt." — umbes 1890 - umbes 1900; Eesti Ajaloomuuseum SA AM N 5910; ground — https://www.muis.ee/museaalview/2080170

### II vabrik / second cement works — 6 records, 5 geotagged
- "Kunda. Depoo (noorematele Lokomo garaaž) ja kivikuur. Pildistatud ehk jaama perroonilt. Taamal Aida hoone ja II vabriku korstnad." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216733; ground; geotag 59.50031, 26.53467, azimuth 88.0° — https://ajapaik.ee/photo/216733/
- "Kunda. Teise vabriku hoone, mille katusel on kellatorn. Hiljem kasutati seda hoonet seltsimajana ja sinna majja ehitati ka Kunda esimene kino. Hoon..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216491; ground; geotag 59.49916, 26.53986, azimuth 313.3° — https://ajapaik.ee/photo/216491/
- "Vaade Kundale Hiiemäelt. Esiplaanil nn punased majad, need olid ühekordsed tööliselamud, mille puitvooderdised olid rootsipunasega värvitud. Tagapl..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216492; ground; geotag 59.49700, 26.54593, azimuth 286.8° — https://ajapaik.ee/photo/216492/
- "Vaade Kundale Hiiemäe Malla poolsest otsast. Esiplaanil nn punased majad, need olid ühekordsed tööliselamud, mille puitvooderdised olid rootsipunas..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216493; elevated; geotag 59.49847, 26.54952, azimuth 272.2° — https://ajapaik.ee/photo/216493/
- "Kunda I tsemendivabrik" — 1875; Virumaa Muuseumid SA RM F 64; ground; geotag 59.49652, 26.52951 — https://www.muis.ee/museaalview/2141402 · Ajapaik: https://ajapaik.ee/photo/324635/

### III vabrik / third cement works — 28 records, 27 geotagged
- "Tsemenditehase Port-Kunda 3.vabriku pöördahjude ruum." — 1930 - 1939; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9106; elevated; geotag 59.49949, 26.53533, azimuth 260.2° — https://www.meediateek.ee/photo/view?id=276895 · Ajapaik: https://ajapaik.ee/photo/180404/
- "Kunda tehase välisvaade, Rakvere-Kunda raudtee ja kolmanda vabriku hooned. Pildi keskosas näha ladustatud lumeväravad." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216501; ground; geotag 59.49357, 26.52251, azimuth 65.7° — https://ajapaik.ee/photo/216501/
- "Kunda tehase välisvaade, kolmas vabrik." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216512; ground; geotag 59.49948, 26.53491, azimuth 261.3° — https://ajapaik.ee/photo/216512/
- "Vaade Kunda III vabrikule. Tsemendihoidla, katlamaja ja ahjude korstnad." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216496; ground; geotag 59.49938, 26.53147, azimuth 85.0° — https://ajapaik.ee/photo/216496/
- "Vaade Kunda kolmandale vabrikule. Vasakul uus jaamahoone, edasi raudteerong raudteel ja tsemendihoidla, katlamaja ja ahjude korstnad." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216498; ground; geotag 59.49922, 26.52897, azimuth 85.0° — https://ajapaik.ee/photo/216498/

### pudelahi / bottle kiln — 19 records, 6 geotagged
- "Kunda hüdroelektrijaama paissild ja tsemendivabrik „Port Kunda“ silla taga saun, ees paremal esimese vabriku pudelahi." — 1925 - 1930; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54868; ground; geotag 59.49878, 26.54108, azimuth 279.3° — https://www.meediateek.ee/photo/view?id=136047 · Ajapaik: https://ajapaik.ee/photo/940475/
- "Kunda I tsemenditehase pudelahjude varemed" — 1967; Virumaa Muuseumid SA RM F 566:71; ground; geotag 59.49987, 26.53985, azimuth 177.1° — https://www.muis.ee/museaalview/1862488 · Ajapaik: https://ajapaik.ee/photo/647123/
- "Vaade Kundale Hiiemäelt. Vasakul poissmeeste kasarm, keskel pudelahjud." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216480; ground; geotag 59.49827, 26.54487, azimuth 290.5° — https://ajapaik.ee/photo/216480/
- "Vaade pudelahjudele. Paremal Sillaküla elamud" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216482; ground; geotag 59.49693, 26.53754, azimuth 46.2° — https://ajapaik.ee/photo/216482/
- "Kunda Tsemendivabriku pudelahjud, kaks D-ahju, üks R-ahi, tsemendiveski ja sepapada. Esiplaanil olevatesse hoonetesse ehitati hiljem töölistele kor..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216483; elevated; geotag 59.49885, 26.54144, azimuth 314.4° — https://ajapaik.ee/photo/216483/

### šahtahjud / shaft kilns — 1 records, 1 geotagged
- "Kunda II tehas" — 1900 - 1920; Virumaa Muuseumid SA RM F 1324:1; ground; geotag 59.49955, 26.53802, azimuth 83.7° — https://www.muis.ee/museaalview/1420416 · Ajapaik: https://ajapaik.ee/photo/30135/

### Dietzi ahi / Dietz kiln — 15 records, 7 geotagged
- "Kunda" — 1913; Eesti Rahva Muuseum ERM Fk 2977:70; ground; geotag 59.50174, 26.53640, azimuth 194.4° — https://www.muis.ee/museaalview/2677221 · Ajapaik: https://ajapaik.ee/photo/20784/
- "Kunda tsemenditehas" — umbes 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:69; ground; geotag 59.49605, 26.53904, azimuth 327.8° — https://www.muis.ee/museaalview/2677220 · Ajapaik: https://ajapaik.ee/photo/21131/
- "Kunda vaade" — umbes 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:449; ground; geotag 59.49918, 26.54109, azimuth 263.4° — https://www.muis.ee/museaalview/2684726 · Ajapaik: https://ajapaik.ee/photo/21035/
- "Kunda vabrik, tsemenditööstus" — 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:390; ground; geotag 59.49996, 26.53725, azimuth 261.6° — https://www.muis.ee/museaalview/2684378 · Ajapaik: https://ajapaik.ee/photo/20925/
- "Kunda tsemendivabriku Dietz-ahju korsten nr 1" — no date given; Europeana / Muinsuskaitseamet | Estonian National Heritage Board /2020711/DR_28729; ground; geotag 59.49935, 26.53973, azimuth 0.9° — https://www.europeana.eu/item/2020711/DR_28729 · Ajapaik: https://ajapaik.ee/photo/251715/

### korsten / chimney — 78 records, 48 geotagged
- "Kunda tehase katlamaja korsten" — 01.1920; Virumaa Muuseumid SA RM F 541:74; ground; geotag 59.49943, 26.53473, azimuth 85.2° — https://www.muis.ee/museaalview/1854295 · Ajapaik: https://ajapaik.ee/photo/129574/
- "Tsemenditehase Port - Kunda korsten." — 1920 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9103; ground; geotag 59.50002, 26.53589, azimuth 113.4° — https://www.meediateek.ee/photo/view?id=276892 · Ajapaik: https://ajapaik.ee/photo/251704/
- "Tehase Punane Kunda tsemendiahju korsten." — 05.1960; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.251.0.22804; ground; geotag 59.49796, 26.52958, azimuth 206.1° — https://www.meediateek.ee/photo/view?id=100873 · Ajapaik: https://ajapaik.ee/photo/251703/
- "Kunda vaade, majad, korsten." — 22.04.1991; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.0.258356; ground; geotag 59.50174, 26.52586, azimuth 134.5° — https://www.meediateek.ee/photo/view?id=432832 · Ajapaik: https://ajapaik.ee/photo/1003674/
- "Kunda. Lapsed jalgratastega tänaval, taga korstnad." — 07.1991; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.0.259211; ground; geotag 59.50118, 26.52305, azimuth 113.8° — https://www.meediateek.ee/photo/view?id=438904 · Ajapaik: https://ajapaik.ee/photo/1004236/

### klinkritsehh, klinkriveski / clinker shop, clinker mill — 88 records, 33 geotagged
- "Tsemenditehase Punane Kunda klinkritsehhi juhataja asetäitja Kuldar Kildmaa (vasakul) ja tsemenditsehhi insener Tõnu Pakspuu - põlevkivi transportö..." — 06.1965; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.250.0.46060; ground; geotag 59.49679, 26.52733, azimuth 319.6° — https://www.meediateek.ee/photo/view?id=125200 · Ajapaik: https://ajapaik.ee/photo/977781/
- "Kunda" — 1913; Eesti Rahva Muuseum ERM Fk 2977:70; ground; geotag 59.50174, 26.53640, azimuth 194.4° — https://www.muis.ee/museaalview/2677221 · Ajapaik: https://ajapaik.ee/photo/20784/
- "Kunda tsemenditehas" — umbes 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:69; ground; geotag 59.49605, 26.53904, azimuth 327.8° — https://www.muis.ee/museaalview/2677220 · Ajapaik: https://ajapaik.ee/photo/21131/
- "Kunda vaade" — umbes 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:449; ground; geotag 59.49918, 26.54109, azimuth 263.4° — https://www.muis.ee/museaalview/2684726 · Ajapaik: https://ajapaik.ee/photo/21035/
- "Kunda vabrik, tsemenditööstus" — 1920 - 1939; Eesti Rahva Muuseum ERM Fk 2977:390; ground; geotag 59.49996, 26.53725, azimuth 261.6° — https://www.muis.ee/museaalview/2684378 · Ajapaik: https://ajapaik.ee/photo/20925/

### tünnivabrik / barrel factory — 18 records, 7 geotagged
- "Vaade Kunda Tünnivabrikule" — umbes 1898 - umbes 1900; Virumaa Muuseumid SA RM F 1703:6; ground; geotag 59.50012, 26.53167, azimuth 272.0° — https://www.muis.ee/museaalview/1272316 · Ajapaik: https://ajapaik.ee/photo/30103/
- "Kunda tsemenditehase tünnivabrik" — 02.10.1938; Virumaa Muuseumid SA RM Fn 1040:1111; ground; geotag 59.49959, 26.53140, azimuth 307.2° — https://www.muis.ee/museaalview/2165490 · Ajapaik: https://ajapaik.ee/photo/579942/
- "Pärast tulekahju Kunda tsemenditehase tünnitsehhi kuivatis." — 1920-ndad; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54862; elevated; geotag 59.49981, 26.52920, azimuth 313.8° — https://www.meediateek.ee/photo/view?id=136041 · Ajapaik: https://ajapaik.ee/photo/215751/
- "V. R. Ü. Kunda tsemendivabriku tünnitegemise töökojas" — umbes 1930; Iisaku Kihelkonna Muuseum SA IM F 1450; ground; geotag 59.50000, 26.52891 — https://www.muis.ee/museaalview/445316 · Ajapaik: https://ajapaik.ee/photo/590497/
- "Kunda tünnivabrik? Töölauad ketassaagide ja rihmajamitega" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216660; ground; geotag 59.49999, 26.52859, azimuth 80.9° — https://ajapaik.ee/photo/216660/

### paberkottide tsehh / paper-bag shop — 5 records, 5 geotagged
- "Tsemenditehase Port-Kunda paberkottide valmistamise tsehh." — 1937 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9142; ground; geotag 59.50010, 26.52945, azimuth 258.2° — https://www.meediateek.ee/photo/view?id=276931 · Ajapaik: https://ajapaik.ee/photo/180426/
- "Kunda tündrivabrik oma tootmis- ja laohoonetega. 1950ndatel oli veel töös vasakul asuvas tootmishoones paberkottide valmistamise liin. Paremal näha..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216540; elevated; geotag 59.49957, 26.53319, azimuth 284.8° — https://ajapaik.ee/photo/216540/
- "Kunda. Uue jaamahoone ehitus. Taamal kotivabriku ja saekaatri hoone ja puidukuivatid." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216597; elevated; geotag 59.49990, 26.53431, azimuth 275.6° — https://ajapaik.ee/photo/216597/
- "Tsemenditehase Punane Kunda kotitsehhi masinist Heldur Tander." — 01.03.1957; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.0.10699; ground; geotag 59.49666, 26.52966 — https://www.meediateek.ee/photo/view?id=92342 · Ajapaik: https://ajapaik.ee/photo/985141/
- "Theodor Hansen (1884–1969) oli Kunda vabriku peadirektor aastatel 1920–1940. Tema juhtimise ajal mindi kivisöelt üle põlevkivi kütusele, valmis tse..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216548; ground; geotag 59.49585, 26.52738 — https://ajapaik.ee/photo/216548/

### kontor, administratiivhoone / office building — 69 records, 43 geotagged
- "Kunda Tsemenditehase vana kontorihoone" — umbes 1898 - umbes 1910; Virumaa Muuseumid SA RM F 1703:5; ground; geotag 59.50035, 26.53706, azimuth 301.2° — https://www.muis.ee/museaalview/1272311 · Ajapaik: https://ajapaik.ee/photo/106050/
- "Kunda tsemenditehase kontorihoone" — 1920 - 1939; Virumaa Muuseumid SA RM F 1336:46; ground; geotag 59.50052, 26.53677, azimuth 297.1° — https://www.muis.ee/museaalview/1367558 · Ajapaik: https://ajapaik.ee/photo/30948/
- "Kunda, Jaama tänav. Tagaplaanil tsemendivabriku kontor, paremale jäävad tsemendivabriku tootmishooned ja vasakule vabriku ametnike elamud. 1929" — 1929; Eesti Ajaloomuuseum SA AM _ 3592 F 3797; ground; geotag 59.49979, 26.52959, azimuth 82.8° — https://www.muis.ee/museaalview/2485246 · Ajapaik: https://ajapaik.ee/photo/398250/
- "Kunda postkontori hoone" — 1943; Virumaa Muuseumid SA RM F 945:4; ground; geotag 59.50220, 26.53031, azimuth 338.5° — https://www.muis.ee/museaalview/1625641 · Ajapaik: https://ajapaik.ee/photo/27909/
- "Kunda tsemenditehase peakontor." — 10.1944; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.217.0.175110; ground; geotag 59.50116, 26.53668, azimuth 207.8° — https://www.meediateek.ee/photo/view?id=232797 · Ajapaik: https://ajapaik.ee/photo/215772/

### direktori maja / director's house — 32 records, 20 geotagged
- "Kunda, tehase direktori maja" — 1900 - 1911; Virumaa Muuseumid SA RM F 1306:23; ground; geotag 59.50200, 26.54320, azimuth 269.8° — https://www.muis.ee/museaalview/1403904 · Ajapaik: https://ajapaik.ee/photo/30960/
- "Kunda Tsemenditehase direktori maja" — [1351, 1911]; Virumaa Muuseumid SA RM F 237:1; ground; geotag 59.50169, 26.53975, azimuth 70.8° — https://www.muis.ee/museaalview/2000208 · Ajapaik: https://ajapaik.ee/photo/145952/
- "Kunda 1951.a. Endine vabriku direktori maja, milles praegu asub lasteaed" — 28.08.1951; Eesti Ajaloomuuseum SA AM _ 4047 F 4245; ground; geotag 59.50213, 26.54022, azimuth 105.3° — https://www.muis.ee/museaalview/2508950 · Ajapaik: https://ajapaik.ee/photo/1094138/
- "Kunda. Endine vabriku direktori maja, milles asub lasteaed" — 28.08.1951; Eesti Ajaloomuuseum SA AM N 6896; ground; geotag 59.50214, 26.54028, azimuth 91.8° — https://www.muis.ee/museaalview/2764093 · Ajapaik: https://ajapaik.ee/photo/525840/
- "Kunda Tsemendivabriku direktori häärber, tänane Kunda Linna Klubi" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216585; ground; geotag 59.50172, 26.53968, azimuth 75.3° — https://ajapaik.ee/photo/216585/

### tööliselamud, kasarmud / workers' housing, barracks — 33 records, 11 geotagged
- "Kunda tsemenditehase töölismajad." — 10.1944; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.217.0.175098; ground; geotag 59.49761, 26.53415, azimuth 128.4° — https://www.meediateek.ee/photo/view?id=232785 · Ajapaik: https://ajapaik.ee/photo/215767/
- "Tööliselamud Kundas" — 1967; Virumaa Muuseumid SA RM F 552:7; ground; geotag 59.49890, 26.53962, azimuth 248.5° — https://www.muis.ee/museaalview/1858279 · Ajapaik: https://ajapaik.ee/photo/646979/
- "Kunda algkooli hoone (Jõe 2), tagapool poissmeeste kasarm." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216539; ground; geotag 59.49748, 26.54093, azimuth 32.6° — https://ajapaik.ee/photo/216539/
- "Vaade Kundale Hiiemäelt. Esiplaanil nn punased majad, need olid ühekordsed tööliselamud, mille puitvooderdised olid rootsipunasega värvitud. Tagapl..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216492; ground; geotag 59.49700, 26.54593, azimuth 286.8° — https://ajapaik.ee/photo/216492/
- "Vaade Kundale Hiiemäelt. Vasakul poissmeeste kasarm, keskel pudelahjud." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216480; ground; geotag 59.49827, 26.54487, azimuth 290.5° — https://ajapaik.ee/photo/216480/

### ametnike elamud / officials' houses — 4 records, 4 geotagged
- "Kunda, Jaama tänav. Tagaplaanil tsemendivabriku kontor, paremale jäävad tsemendivabriku tootmishooned ja vasakule vabriku ametnike elamud. 1929" — 1929; Eesti Ajaloomuuseum SA AM _ 3592 F 3797; ground; geotag 59.49979, 26.52959, azimuth 82.8° — https://www.muis.ee/museaalview/2485246 · Ajapaik: https://ajapaik.ee/photo/398250/
- "Kuna tehase ametnike elamu (Tammiku põik 2). Ehitamine venis tavalisest pikemaks ja poolelioleva ehitise seinte vahel vilistas tuul, sestap hakati ..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216532; ground; geotag 59.50139, 26.53424, azimuth 33.9° — https://ajapaik.ee/photo/216532/
- "Kunda tehas" — 1900 - 1920; Virumaa Muuseumid SA RM F 1324:2; ground; geotag 59.50171, 26.53637, azimuth 169.3° — https://www.muis.ee/museaalview/1420417 · Ajapaik: https://ajapaik.ee/photo/30118/

### elamud / houses — 229 records, 62 geotagged
- "Kunda, tehase direktori maja" — 1900 - 1911; Virumaa Muuseumid SA RM F 1306:23; ground; geotag 59.50200, 26.54320, azimuth 269.8° — https://www.muis.ee/museaalview/1403904 · Ajapaik: https://ajapaik.ee/photo/30960/
- "Kunda Tsemenditehase direktori maja" — [1351, 1911]; Virumaa Muuseumid SA RM F 237:1; ground; geotag 59.50169, 26.53975, azimuth 70.8° — https://www.muis.ee/museaalview/2000208 · Ajapaik: https://ajapaik.ee/photo/145952/
- "Kunda tsemenditehase direktori elumaja" — 1914; Virumaa Muuseumid SA RM F 541:9; ground; geotag 59.50179, 26.54001, azimuth 72.5° — https://www.muis.ee/museaalview/1827279 · Ajapaik: https://ajapaik.ee/photo/31055/
- "Gustav Remmaki maja ehitus Kundas" — 1925; Virumaa Muuseumid SA RM F 892; ground; geotag 59.50074, 26.52427, azimuth 80.2° — https://www.muis.ee/museaalview/1660728 · Ajapaik: https://ajapaik.ee/photo/153818/
- "Kunda, Jaama tänav. Tagaplaanil tsemendivabriku kontor, paremale jäävad tsemendivabriku tootmishooned ja vasakule vabriku ametnike elamud. 1929" — 1929; Eesti Ajaloomuuseum SA AM _ 3592 F 3797; ground; geotag 59.49979, 26.52959, azimuth 82.8° — https://www.muis.ee/museaalview/2485246 · Ajapaik: https://ajapaik.ee/photo/398250/

### tänav / street view — 107 records, 36 geotagged
- "Kunda tehase ambulatoorium Mere tänaval" — 1900 - 1920; Virumaa Muuseumid SA RM F 900:1; ground; geotag 59.50259, 26.53658, azimuth 123.3° — https://www.muis.ee/museaalview/2564311 · Ajapaik: https://ajapaik.ee/photo/30995/
- "Kunda, Mere tänav" — 1911; Virumaa Muuseumid SA RM F 900:3; ground; geotag 59.50360, 26.53626, azimuth 7.7° — https://www.muis.ee/museaalview/1639868 · Ajapaik: https://ajapaik.ee/photo/31057/
- "Mere tänav Kundas" — 1912; Virumaa Muuseumid SA RM F 269:3; ground; geotag 59.50232, 26.53658, azimuth 189.6° — https://www.muis.ee/museaalview/1881494 · Ajapaik: https://ajapaik.ee/photo/651031/
- "Kunda, Jaama tänav. Tagaplaanil tsemendivabriku kontor, paremale jäävad tsemendivabriku tootmishooned ja vasakule vabriku ametnike elamud. 1929" — 1929; Eesti Ajaloomuuseum SA AM _ 3592 F 3797; ground; geotag 59.49979, 26.52959, azimuth 82.8° — https://www.muis.ee/museaalview/2485246 · Ajapaik: https://ajapaik.ee/photo/398250/
- "Kunda. A.Tisleri tänava nurk" — 28.08.1951; Eesti Ajaloomuuseum SA AM N 6903; ground; geotag 59.50203, 26.52879, azimuth 333.2° — https://www.muis.ee/museaalview/2080246 · Ajapaik: https://ajapaik.ee/photo/130150/

### Kunda raudteejaam / railway station — 55 records, 38 geotagged
- "Kunda, Jaama tänav. Tagaplaanil tsemendivabriku kontor, paremale jäävad tsemendivabriku tootmishooned ja vasakule vabriku ametnike elamud. 1929" — 1929; Eesti Ajaloomuuseum SA AM _ 3592 F 3797; ground; geotag 59.49979, 26.52959, azimuth 82.8° — https://www.muis.ee/museaalview/2485246 · Ajapaik: https://ajapaik.ee/photo/398250/
- "Vaade Kunda III tsemenditehasele ja vanale raudteejaamale (ees vasakul). Paremal depoo ja keskel kontorihoone." — 1920-ndad; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54882; elevated; geotag 59.49647, 26.52911 — https://www.meediateek.ee/photo/view?id=136061 · Ajapaik: https://ajapaik.ee/photo/700774/
- "Kunda jaamahoone ehitus. Kaasajal hoones Põdra pubi. Hoone ehitamisel peeti silmas, et see oleks igati rentaabel. Jaama muuseumi poolsesse osasse e..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216598; ground; geotag 59.49990, 26.53250, azimuth 277.0° — https://ajapaik.ee/photo/216598/
- "Kunda priitahtlikud (?) pritsimehed kinomaja (Jaama 18) saunapoolse seina ääres." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216577; ground; geotag 59.49939, 26.53909, azimuth 72.0° — https://ajapaik.ee/photo/216577/
- "Kunda välisvaade, nn Piima uulits, praegu Jaama tänav. Mõisast toodi hobustega Kunda töölistele piima. Tagaplaanil kontor, praegune muuseumi hoone...." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216517; ground; geotag 59.50022, 26.53341, azimuth 80.8° — https://ajapaik.ee/photo/216517/

### raudtee, vedurid / railway, locomotives — 150 records, 89 geotagged
- "Vaade Kunda sadamaraudtee sillale" — 1914; Virumaa Muuseumid SA RM F 541:65; ground; geotag 59.50780, 26.53406, azimuth 45.7° — https://www.muis.ee/museaalview/1853434 · Ajapaik: https://ajapaik.ee/photo/129577/
- "Inimesed rongkäigus Kundas" — 1917; Virumaa Muuseumid SA RM F 1393:51; ground; geotag 59.49882, 26.53654, azimuth 81.2° — https://www.muis.ee/museaalview/1363318 · Ajapaik: https://ajapaik.ee/photo/129779/
- "Port-Kunda tööliste rongkäik" — 01.05.1917; Virumaa Muuseumid SA RM F 766:1; ground; geotag 59.49880, 26.53657, azimuth 79.1° — https://www.muis.ee/museaalview/1709561 · Ajapaik: https://ajapaik.ee/photo/153820/
- "Tööliste rongkäik 1. mail Kundas" — 01.05.1917; Virumaa Muuseumid SA RM F 766:2; ground; geotag 59.50000, 26.53659, azimuth 210.6° — https://www.muis.ee/museaalview/1709573 · Ajapaik: https://ajapaik.ee/photo/438827/
- "Kunda raudtee tsemendivabrikus" — 1920 - 1940; Virumaa Muuseumid SA RM F 74:30; ground; geotag 59.49887, 26.53383, azimuth 78.9° — https://www.muis.ee/museaalview/2622427 · Ajapaik: https://ajapaik.ee/photo/106052/

### Kunda sadam / port — 263 records, 107 geotagged
- "Kunda sadam" — 1904; Virumaa Muuseumid SA RM F 135:19; ground; geotag 59.52075, 26.53638, azimuth 62.3° — https://www.muis.ee/museaalview/1907850 · Ajapaik: https://ajapaik.ee/photo/649546/
- "Vaade Kunda sadamakaile" — 1911; Rannarahva Muuseum SA IKM F 472 F; ground; geotag 59.52163, 26.54219, azimuth 10.1° — https://www.muis.ee/museaalview/3538531 · Ajapaik: https://ajapaik.ee/photo/761525/
- "Vaade Kunda sadamaraudtee sillale" — 1914; Virumaa Muuseumid SA RM F 541:65; ground; geotag 59.50780, 26.53406, azimuth 45.7° — https://www.muis.ee/museaalview/1853434 · Ajapaik: https://ajapaik.ee/photo/129577/
- "Kunda sadam." — umbes 1920 - umbes 1940; Eesti Meremuuseum SA MM F 1704/23; ground; geotag 59.51988, 26.54188, azimuth 18.8° — https://www.muis.ee/museaalview/2833185 · Ajapaik: https://ajapaik.ee/photo/31004/
- "Mootorpaadid Kunda sadamas" — 1920-ndad - 1930-ndad; Rahvusarhiiv (Meediateek, ex-Fotis) EAA.2111.1.15285.1; ground; geotag 59.52079, 26.54358, azimuth 358.9° — https://www.meediateek.ee/photo/view?id=700892 · Ajapaik: https://ajapaik.ee/photo/1067123/

### sadamasild, kai / harbour pier, quay — 33 records, 17 geotagged
- "Vaade Kunda sadamakaile" — 1911; Rannarahva Muuseum SA IKM F 472 F; ground; geotag 59.52163, 26.54219, azimuth 10.1° — https://www.muis.ee/museaalview/3538531 · Ajapaik: https://ajapaik.ee/photo/761525/
- "Kunda sadam" — 1909; Virumaa Muuseumid SA RM F 570:6; ground; geotag 59.52220, 26.54268, azimuth 359.0° — https://www.muis.ee/museaalview/1865114 · Ajapaik: https://ajapaik.ee/photo/647137/
- "Kunda sadama kai" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216642; elevated; geotag 59.52259, 26.54289, azimuth 19.7° — https://ajapaik.ee/photo/216642/
- "Kunda vaade" — 1908; Virumaa Muuseumid SA RM F 89:6; ground; geotag 59.52378, 26.54292 — https://www.muis.ee/museaalview/2021648 · Ajapaik: https://ajapaik.ee/photo/833293/
- "Purjelaevad seismas Mahu sadamas sadamasilla ääres. Rannas seisab kaks sõjaväelast" — 1917 - 1920; Eesti Meremuuseum SA MM F 12/2; ground — https://www.muis.ee/museaalview/134162

### tuletorn, tulepaak / lighthouse, beacon — 41 records, 17 geotagged
- "Kunda tuletorn" — 1910 - 1940; Eesti Meremuuseum SA MM F 14/14; ground; geotag 59.51855, 26.54433, azimuth 243.3° — https://www.muis.ee/museaalview/144615 · Ajapaik: https://ajapaik.ee/photo/30947/
- "Kunda tuletorni remontimisel osalenud inimesed" — 1936; Eesti Meremuuseum SA MM F 725/24; ground; geotag 59.51832, 26.54401, azimuth 35.8° — https://www.muis.ee/museaalview/1339577 · Ajapaik: https://ajapaik.ee/photo/104015/
- "Kunda sadama tuletorn, vaade. Arhitekt Paul Alisch" — 1974; Eesti Arhitektuurimuuseum SA EAM Fk 8832; ground; geotag 59.52770, 26.54651, azimuth 74.0° — https://www.muis.ee/museaalview/2634880 · Ajapaik: https://ajapaik.ee/photo/238708/
- "All Lontova sild. Paremal tulevane Blücheri kohvik. Silmapiiril majakas." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216641; ground; geotag 59.50920, 26.53922, azimuth 31.3° — https://ajapaik.ee/photo/216641/
- "Kunda sadam. Taustal paistab puidust tuletorn, mis hävis tulekahjus." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216646; ground; geotag 59.52103, 26.54123, azimuth 146.2° — https://ajapaik.ee/photo/216646/

### ladu / warehouse — 19 records, 7 geotagged
- "Tsemenditehase Punane Kunda suure lao esimeste sammaste püstitamine." — 04.1960; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.0.34814; ground; geotag 59.49569, 26.52576, azimuth 242.8° — https://www.meediateek.ee/photo/view?id=113878 · Ajapaik: https://ajapaik.ee/photo/215780/
- "Õli ja põlevkivi ladu" — 1965; Eesti Ajaloomuuseum SA AM F 18833:26; ground; geotag 59.49202, 26.52277, azimuth 61.8° — https://www.muis.ee/museaalview/2058519 · Ajapaik: https://ajapaik.ee/photo/154678/
- "Kunda vabriku ladu ehk ait. Pildistatud hobusetalli (jõe) poolt." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216515; ground; geotag 59.50019, 26.53989, azimuth 275.0° — https://ajapaik.ee/photo/216515/
- "Kunda. Tänasel Rahvamaja tänaval lammutatud koolimaja vastas(?) 50-ndatel oli seal kooperatiivi ladu ja jääkelder. Jää saeti talvel jõelt pumbamaja..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216629; ground; geotag 59.50693, 26.53666, azimuth 290.6° — https://ajapaik.ee/photo/216629/
- "Kunda tehas. Tagaplaanil direktorimaja ja esiplaanil ladu ehk ait hoovipoolsest küljest." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216516; elevated; geotag 59.49984, 26.53605, azimuth 81.6° — https://ajapaik.ee/photo/216516/

### Kunda mõis / manor — 281 records, 112 geotagged
- "Kunda mõisa jahuveski" — 1900 - 1930; Virumaa Muuseumid SA RM F 700:5; ground; geotag 59.48498, 26.52962, azimuth 61.9° — https://www.muis.ee/museaalview/1703134 · Ajapaik: https://ajapaik.ee/photo/123680/
- "Kunda mõis" — 1916; Virumaa Muuseumid SA RM F 641:80; ground; geotag 59.48246, 26.52458, azimuth 111.6° — https://www.muis.ee/museaalview/1745864 · Ajapaik: https://ajapaik.ee/photo/145957/
- "Kunda mõisahoone." — 1916; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.293.0.55114; ground; geotag 59.48474, 26.52998, azimuth 116.4° — https://www.meediateek.ee/photo/view?id=136293 · Ajapaik: https://ajapaik.ee/photo/594419/
- "Kunda mõisa algkool Kunda-Malla vald" — 1922; Virumaa Muuseumid SA RM F 105:62; ground; geotag 59.48840, 26.55498, azimuth 333.2° — https://www.muis.ee/museaalview/1302015 · Ajapaik: https://ajapaik.ee/photo/115236/
- "Kunda mõisa härrastemaja" — 1930 - 1940; Virumaa Muuseumid SA RM F 100:52; ground; geotag 59.48213, 26.52523, azimuth 112.1° — https://www.muis.ee/museaalview/951225 · Ajapaik: https://ajapaik.ee/photo/30980/

### viinavabrik / distillery — 45 records, 35 geotagged
- "Kunda mõisa viinavabrik" — 1934; Virumaa Muuseumid SA RM F 569:1; ground; geotag 59.48508, 26.52910, azimuth 274.7° — https://www.muis.ee/museaalview/1865070 · Ajapaik: https://ajapaik.ee/photo/111613/
- "Kunda mõisas. "Kunstkärestik" Viinavabriku taga" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216746; ground; geotag 59.48549, 26.52830, azimuth 150.2° — https://ajapaik.ee/photo/216746/
- "Kunda mõisas. Kunstkärestik Viinavabriku taga" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216752; ground; geotag 59.48541, 26.52796, azimuth 151.3° — https://ajapaik.ee/photo/216752/
- "Kunda viinavabriku varemed." — 20.05.2015; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.697.10.6251; ground; geotag 59.48520, 26.52924, azimuth 266.3° — https://www.meediateek.ee/photo/view?id=812680 · Ajapaik: https://ajapaik.ee/photo/965175/
- "Vaade Kunda mõisa katuselt. Silmapiiril vabriku korstnad. Paremal puude kohal paistab ka viinavabriku korstna ots" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216655; elevated; geotag 59.48191, 26.52570, azimuth 22.6° — https://ajapaik.ee/photo/216655/

### ait / granary, storehouse — 9 records, 6 geotagged
- "Kunda vabriku ladu ehk ait. Pildistatud hobusetalli (jõe) poolt." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216515; ground; geotag 59.50019, 26.53989, azimuth 275.0° — https://ajapaik.ee/photo/216515/
- "Kunda. Aida ja Sauna vahel olnud purskkaevu bassein?" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216620; ground; geotag 59.49989, 26.53850, azimuth 147.1° — https://ajapaik.ee/photo/216620/
- "Kunda. Betoonitööde kursustest osavõtjad? Nende tehtud olid mitmed kõnniteed Aida juures." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216788; ground; geotag 59.49985, 26.53600, azimuth 29.2° — https://ajapaik.ee/photo/216788/
- "Kunda. Depoo (noorematele Lokomo garaaž) ja kivikuur. Pildistatud ehk jaama perroonilt. Taamal Aida hoone ja II vabriku korstnad." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216733; ground; geotag 59.50031, 26.53467, azimuth 88.0° — https://ajapaik.ee/photo/216733/
- "Kunda tehas. Tagaplaanil direktorimaja ja esiplaanil ladu ehk ait hoovipoolsest küljest." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216516; elevated; geotag 59.49984, 26.53605, azimuth 81.6° — https://ajapaik.ee/photo/216516/

### meierei / dairy — 33 records, 3 geotagged
- "Kunda meierei" — 2006; Eesti Vabaõhumuuseum SA EVM N 434:501; ground; geotag 59.48233, 26.52588, azimuth 88.1° — https://www.muis.ee/museaalview/994420 · Ajapaik: https://ajapaik.ee/photo/356620/
- "Kunda meierei vesiveski varemed." — 20.05.2015; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.697.10.6233; ground; geotag 59.48512, 26.53042, azimuth 272.7° — https://www.meediateek.ee/photo/view?id=812662 · Ajapaik: https://ajapaik.ee/photo/202665/
- "Kunda Piimatööstus" — 1920 - 1940; Eesti Piimandusmuuseum SA EPiM FK 290:118; ground — https://www.muis.ee/museaalview/1135538 · Ajapaik: https://ajapaik.ee/photo/663126/
- "Lokomobiil-aurukatel Kunda Piimatööstuses" — 1920 - 1940; Eesti Piimandusmuuseum SA EPiM FK 290:119; ground — https://www.muis.ee/museaalview/1131179 · Ajapaik: https://ajapaik.ee/photo/76949/
- "Kunda. Meierei? sisevaade" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216708; ground; geotag 59.48226, 26.52654 — https://ajapaik.ee/photo/216708/

### Kunda hüdroelektrijaam / hydro power station — 38 records, 17 geotagged
- "Kunda hüdroelektriaam" — umbes 1900 - umbes 1920; Eesti Ajaloomuuseum SA AM N 5641:153; ground; geotag 59.50292, 26.54164, azimuth 110.0° — https://www.muis.ee/museaalview/2076531 · Ajapaik: https://ajapaik.ee/photo/85595/
- "Kunda hüdroelektrijaam ja pais" — umbes 1905 - umbes 1920; Eesti Ajaloomuuseum SA AM N 5641:99; ground; geotag 59.50305, 26.54122, azimuth 98.6° — https://www.muis.ee/museaalview/2076239 · Ajapaik: https://ajapaik.ee/photo/31001/
- "Kunda hüdroelektrijaam Kunda jõel." — umbes 1912; Eesti Ajaloomuuseum SA AM N 5641:155; ground; geotag 59.50203, 26.54135, azimuth 42.6° — https://www.muis.ee/museaalview/2076533 · Ajapaik: https://ajapaik.ee/photo/30973/
- "Kunda hüdroelektrijaama paissild ja tsemendivabrik „Port Kunda“ silla taga saun, ees paremal esimese vabriku pudelahi." — 1925 - 1930; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54868; ground; geotag 59.49878, 26.54108, azimuth 279.3° — https://www.meediateek.ee/photo/view?id=136047 · Ajapaik: https://ajapaik.ee/photo/940475/
- "Kunda alevi hüdroelektrijaam." — 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.497.0.150189; ground; geotag 59.50268, 26.54219, azimuth 294.8° — https://www.meediateek.ee/photo/view?id=158585 · Ajapaik: https://ajapaik.ee/photo/202722/

### elektrijaam, katlamaja / power station, boiler house — 67 records, 48 geotagged
- "Kunda elektrijaam" — 1900 - 1910; Virumaa Muuseumid SA RM F 1200:1; ground; geotag 59.50234, 26.54149, azimuth 40.8° — https://www.muis.ee/museaalview/1538297 · Ajapaik: https://ajapaik.ee/photo/30972/
- "Kunda tsemendivabriku jõujaam" — 1912; Virumaa Muuseumid SA RM F 681:2; ground; geotag 59.50271, 26.54224, azimuth 286.6° — https://www.muis.ee/museaalview/1843192 · Ajapaik: https://ajapaik.ee/photo/133162/
- "Kunda tehase katlamaja korsten" — 01.1920; Virumaa Muuseumid SA RM F 541:74; ground; geotag 59.49943, 26.53473, azimuth 85.2° — https://www.muis.ee/museaalview/1854295 · Ajapaik: https://ajapaik.ee/photo/129574/
- "Tsemenditehase Port-Kunda katlamaja laiendamine." — 1920 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9117; ground; geotag 59.49923, 26.53683, azimuth 275.0° — https://www.meediateek.ee/photo/view?id=276906 · Ajapaik: https://ajapaik.ee/photo/180412/
- "Tsemenditehase Port-Kunda katlamaja." — 1920 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9104; ground; geotag 59.49917, 26.53645, azimuth 352.4° — https://www.meediateek.ee/photo/view?id=276893 · Ajapaik: https://ajapaik.ee/photo/180402/

### tamm / dam — 56 records, 36 geotagged
- "Kunda hüdroelektrijaam ja pais" — umbes 1905 - umbes 1920; Eesti Ajaloomuuseum SA AM N 5641:99; ground; geotag 59.50305, 26.54122, azimuth 98.6° — https://www.muis.ee/museaalview/2076239 · Ajapaik: https://ajapaik.ee/photo/31001/
- "Kunda elektrijaama pais" — 1927; Virumaa Muuseumid SA RM F 1383:36; ground; geotag 59.48536, 26.53087, azimuth 94.4° — https://www.muis.ee/museaalview/1356957 · Ajapaik: https://ajapaik.ee/photo/126609/
- "Kunda, elektrijaama tamm" — 1933; Virumaa Muuseumid SA RM F 74:26; ground; geotag 59.50298, 26.54171, azimuth 121.9° — https://www.muis.ee/museaalview/2121245 · Ajapaik: https://ajapaik.ee/photo/63498/
- "Kunda elektrijaama tamm" — umbes 1893 - umbes 1900; Eesti Ajaloomuuseum SA AM N 6895; elevated; geotag 59.50292, 26.54177, azimuth 113.8° — https://www.muis.ee/museaalview/2764092 · Ajapaik: https://ajapaik.ee/photo/30997/
- "Vaade üle Kunda jõe ja tammi Kunda tsemenditehasele" — 1922; Tallinna Linnamuuseum TLM F 11762; elevated; geotag 59.49888, 26.54120, azimuth 274.7° — https://www.muis.ee/museaalview/3395917 · Ajapaik: https://ajapaik.ee/photo/303234/

### sild / bridge — 75 records, 32 geotagged
- "Kunda vaade, keskel sild" — 1880 - 1890; Virumaa Muuseumid SA RM F 136:14; ground; geotag 59.49936, 26.54177, azimuth 257.2° — https://www.muis.ee/museaalview/2563226 · Ajapaik: https://ajapaik.ee/photo/649638/
- "Kunda hüdroelektrijaama paissild ja tsemendivabrik „Port Kunda“ silla taga saun, ees paremal esimese vabriku pudelahi." — 1925 - 1930; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54868; ground; geotag 59.49878, 26.54108, azimuth 279.3° — https://www.meediateek.ee/photo/view?id=136047 · Ajapaik: https://ajapaik.ee/photo/940475/
- "Eesti üliõpilaste seltsi "Veljesto" suvepäevad Kunda rannas. Suplejad silla juures vees" — 1927; Rahvusarhiiv (Meediateek, ex-Fotis) EAA.1770.1.112.113; ground; geotag 59.48442, 26.53225, azimuth 311.5° — https://www.meediateek.ee/photo/view?id=738989 · Ajapaik: https://ajapaik.ee/photo/946645/
- "Kunda elektrijaama sild" — 1911; Virumaa Muuseumid SA RM F 638:6; elevated; geotag 59.50323, 26.54259, azimuth 243.9° — https://www.muis.ee/museaalview/1803734 · Ajapaik: https://ajapaik.ee/photo/646104/
- "Kunda sadama raudteesilla puhastamine" — 1920 - 1929; Virumaa Muuseumid SA RM F 898:2; ground; geotag 59.52568, 26.54416 — https://www.muis.ee/museaalview/1639626 · Ajapaik: https://ajapaik.ee/photo/412132/

### kirik, kabel, palvemaja / church, chapel, prayer house — 51 records, 32 geotagged
- "Kunda kirik" — 1900 - 1910; Virumaa Muuseumid SA RM F 1261:7; ground; geotag 59.50623, 26.53640, azimuth 68.0° — https://www.muis.ee/museaalview/1442933 · Ajapaik: https://ajapaik.ee/photo/129783/
- "Vaade Kunda kirikule" — 1911; Virumaa Muuseumid SA RM F 541:63; ground; geotag 59.50623, 26.53933, azimuth 289.2° — https://www.muis.ee/museaalview/1853423 · Ajapaik: https://ajapaik.ee/photo/129572/
- "Kunda kirik I Maailmasõja päevil" — 1914; Virumaa Muuseumid SA RM F 541:2; ground; geotag 59.50625, 26.53759, azimuth 354.3° — https://www.muis.ee/museaalview/1827031 · Ajapaik: https://ajapaik.ee/photo/129591/
- "Kunda alevi kirik." — 1925 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.497.0.150226; ground; geotag 59.50403, 26.53653, azimuth 254.8° — https://www.meediateek.ee/photo/view?id=158622 · Ajapaik: https://ajapaik.ee/photo/957700/
- "Kunda kirik." — 14.09.1986; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.683.0.205569; ground; geotag 59.50378, 26.53526, azimuth 77.2° — https://www.meediateek.ee/photo/view?id=41289 · Ajapaik: https://ajapaik.ee/photo/1187959/

### luteri kirik / Lutheran church — 3 records, 1 geotagged
- "Kunda luteri kirik, vaade idast. Arhitekt Ernst Kühnert" — 1992; Eesti Arhitektuurimuuseum SA EAM Fk 8701; ground; geotag 59.50376, 26.53626, azimuth 283.7° — https://www.muis.ee/museaalview/2640544 · Ajapaik: https://ajapaik.ee/photo/242109/
- "Kunda evangeelne luteri kirik.jpg" — no date given; Wikimedia Commons File:Kunda evangeelne luteri kirik.jpg; ground — https://commons.wikimedia.org/wiki/File:Kunda_evangeelne_luteri_kirik.jpg
- "Kunda evangeelse luteri kiriku esifassaad.jpg" — no date given; Wikimedia Commons File:Kunda evangeelse luteri kiriku esifassaad.jpg; ground — https://commons.wikimedia.org/wiki/File:Kunda_evangeelse_luteri_kiriku_esifassaad.jpg

### õigeusu kirik / Orthodox church — 1 records, 0 geotagged
- "Tehas "Punane Kunda"" — 14.06.1961; Virumaa Muuseumid SA RM F 646:311; ground — https://www.muis.ee/museaalview/1823700

### kalmistu / cemetery — 9 records, 3 geotagged
- "Kunda, vennaskalmistu" — 1972; Virumaa Muuseumid SA RM Fn 1012:20; ground; geotag 59.50672, 26.53679, azimuth 222.9° — https://www.muis.ee/museaalview/2438900 · Ajapaik: https://ajapaik.ee/photo/1185272/
- "Kunda vaade" — umbes 1921 - 1924; Eesti Rahva Muuseum ERM Fk 2977:447; ground; geotag 59.49852, 26.52288, azimuth 87.4° — https://www.muis.ee/museaalview/2684724 · Ajapaik: https://ajapaik.ee/photo/21137/
- "Nikifor Vavilovi kalm Kunda kalmistul" — 1973; Virumaa Muuseumid SA RM F 894:5; ground; geotag 59.49770, 26.50575 — https://www.muis.ee/museaalview/1639237 · Ajapaik: https://ajapaik.ee/photo/412111/
- "Fašismiohvrite ümbermatmine Kunda vennaskalmistule" — 1945; Virumaa Muuseumid SA RM F 924:4; ground — https://www.muis.ee/museaalview/1617726 · Ajapaik: https://ajapaik.ee/photo/411956/
- "Põldtsiitsitaja (Emberiza hortulana juv.) pesakonna tegevuspaik Kunda kalmistu juures." — 19.07.1948; Rahvusarhiiv (Meediateek, ex-Fotis) ERA.5107.1.125495; ground — https://www.meediateek.ee/photo/view?id=884417

### kool / school — 270 records, 118 geotagged
- "Sarapiku koolimaja. Kunda k, Viru-Nigula khk" — 1909; Eesti Rahva Muuseum ERM Fk 1523:154; ground; geotag 59.49341, 26.46627, azimuth 300.8° — https://www.muis.ee/museaalview/756420 · Ajapaik: https://ajapaik.ee/photo/592153/
- "Kunda alevi algkool" — 1913; Virumaa Muuseumid SA RM F 568:1; ground; geotag 59.49778, 26.54062, azimuth 81.1° — https://www.muis.ee/museaalview/1865039 · Ajapaik: https://ajapaik.ee/photo/647127/
- "Kunda alevi algkooli hoone" — 1922; Virumaa Muuseumid SA RM F 105:9; ground; geotag 59.49809, 26.54198, azimuth 252.9° — https://www.muis.ee/museaalview/1294996 · Ajapaik: https://ajapaik.ee/photo/30961/
- "Kunda mõisa algkool Kunda-Malla vald" — 1922; Virumaa Muuseumid SA RM F 105:62; ground; geotag 59.48840, 26.55498, azimuth 333.2° — https://www.muis.ee/museaalview/1302015 · Ajapaik: https://ajapaik.ee/photo/115236/
- "Kunda, Lähta koolimaja" — 1924; Virumaa Muuseumid SA RM F 1306:34; ground; geotag 59.50164, 26.52299, azimuth 325.5° — https://www.muis.ee/museaalview/1404004 · Ajapaik: https://ajapaik.ee/photo/128237/

### lasteaed / kindergarten — 20 records, 7 geotagged
- "Kunda 1951.a. Endine vabriku direktori maja, milles praegu asub lasteaed" — 28.08.1951; Eesti Ajaloomuuseum SA AM _ 4047 F 4245; ground; geotag 59.50213, 26.54022, azimuth 105.3° — https://www.muis.ee/museaalview/2508950 · Ajapaik: https://ajapaik.ee/photo/1094138/
- "Kunda. Endine vabriku direktori maja, milles asub lasteaed" — 28.08.1951; Eesti Ajaloomuuseum SA AM N 6896; ground; geotag 59.50214, 26.54028, azimuth 91.8° — https://www.muis.ee/museaalview/2764093 · Ajapaik: https://ajapaik.ee/photo/525840/
- "Tsemenditehase Punane Kunda lasteaed." — 08.1954; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.0.6191; ground; geotag 59.50164, 26.53883, azimuth 99.1° — https://www.meediateek.ee/photo/view?id=88597 · Ajapaik: https://ajapaik.ee/photo/817586/
- "Kunda Lastepäevakodu" — 1972; Virumaa Muuseumid SA RM Fn 1012:4; ground; geotag 59.50219, 26.53661, azimuth 64.3° — https://www.muis.ee/museaalview/2438884 · Ajapaik: https://ajapaik.ee/photo/1185257/
- "Nääripidu Kunda lastepäevakodus nr 1" — 1977; Virumaa Muuseumid SA RM Fn 943:22; ground; geotag 59.50489, 26.50477 — https://www.muis.ee/museaalview/2379114 · Ajapaik: https://ajapaik.ee/photo/1184847/

### rahvamaja, klubi / community house, club — 64 records, 23 geotagged
- "Kunda Keskkooli õpilase Rahvamaja tänava heakorrastustöödel" — 1959; Virumaa Muuseumid SA RM F 174:16; ground; geotag 59.50292, 26.52864, azimuth 44.4° — https://www.muis.ee/museaalview/1941788 · Ajapaik: https://ajapaik.ee/photo/131695/
- "Kunda tsemenditehase a/ü klubi kino hoone" — 1963; Virumaa Muuseumid SA RM F 411:1; ground; geotag 59.49924, 26.53962, azimuth 305.3° — https://www.muis.ee/museaalview/1874257 · Ajapaik: https://ajapaik.ee/photo/31060/
- "Kunda Tsemenditehase aü klubi" — 1972; Virumaa Muuseumid SA RM Fn 1012:8; ground; geotag 59.50180, 26.53996, azimuth 73.2° — https://www.muis.ee/museaalview/2438888 · Ajapaik: https://ajapaik.ee/photo/1185261/
- "Kunda Tsemendivabriku direktori häärber, tänane Kunda Linna Klubi" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216585; ground; geotag 59.50172, 26.53968, azimuth 75.3° — https://ajapaik.ee/photo/216585/
- "Kunda välisvaade, Kunda Tsemendivabriku direktori häärber, katusel tuvimaja. Tänane Kunda Linna Klubi." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216536; ground; geotag 59.50168, 26.53950, azimuth 76.6° — https://ajapaik.ee/photo/216536/

### kino / cinema — 8 records, 4 geotagged
- "Kunda tsemenditehase a/ü klubi kino hoone" — 1963; Virumaa Muuseumid SA RM F 411:1; ground; geotag 59.49924, 26.53962, azimuth 305.3° — https://www.muis.ee/museaalview/1874257 · Ajapaik: https://ajapaik.ee/photo/31060/
- "Kunda kino Areng" — 1972; Virumaa Muuseumid SA RM Fn 1012:16; ground; geotag 59.50017, 26.51918, azimuth 297.2° — https://www.muis.ee/museaalview/2438896 · Ajapaik: https://ajapaik.ee/photo/1104672/
- "Kunda priitahtlikud (?) pritsimehed kinomaja (Jaama 18) saunapoolse seina ääres." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216577; ground; geotag 59.49939, 26.53909, azimuth 72.0° — https://ajapaik.ee/photo/216577/
- "Kunda. Teise vabriku hoone, mille katusel on kellatorn. Hiljem kasutati seda hoonet seltsimajana ja sinna majja ehitati ka Kunda esimene kino. Hoon..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216491; ground; geotag 59.49916, 26.53986, azimuth 313.3° — https://ajapaik.ee/photo/216491/
- "Kunda kinohoone" — 09.1971; Virumaa Muuseumid SA RM Fn 1543:2471; ground — https://www.muis.ee/museaalview/2276552

### haigla / hospital — 21 records, 7 geotagged
- "Kunda tehase ambulatoorium Mere tänaval" — 1900 - 1920; Virumaa Muuseumid SA RM F 900:1; ground; geotag 59.50259, 26.53658, azimuth 123.3° — https://www.muis.ee/museaalview/2564311 · Ajapaik: https://ajapaik.ee/photo/30995/
- "Kunda haigla hoone" — 1972; Virumaa Muuseumid SA RM Fn 1012:10; ground; geotag 59.50118, 26.50097, azimuth 234.7° — https://www.muis.ee/museaalview/2438890 · Ajapaik: https://ajapaik.ee/photo/1185263/
- "Kunda haigla, hilisem Muusikakool Mere tänaval" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216604; ground; geotag 59.50259, 26.53655, azimuth 130.5° — https://ajapaik.ee/photo/216604/
- "Kunda. Susla kiriku lähedal(?) Taamal paistev hoone tundub olevat nakkushaigla (hilisema gaasikontori) hoone." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216592; ground; geotag 59.50381, 26.53407, azimuth 11.2° — https://ajapaik.ee/photo/216592/
- "Füsioteraapia kabineti õde Leida Ong seab töökorda lühilaineaparaate Kunda äsjaavatud 50 voodikohaga haiglas." — 11.1963; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.250.0.49985; ground; geotag 59.50089, 26.50165 — https://www.meediateek.ee/photo/view?id=129131 · Ajapaik: https://ajapaik.ee/photo/979734/

### apteek / pharmacy — 8 records, 1 geotagged
- "Vaade Kundas Rakvere maanteele" — 1935; Virumaa Muuseumid SA RM F 945:3; ground; geotag 59.50189, 26.52977, azimuth 261.6° — https://www.muis.ee/museaalview/1625587 · Ajapaik: https://ajapaik.ee/photo/31058/
- "Raudsepp poisi ja tüdrukuga, (Kunda apteek)." — 07.07.1932; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.215.3.33366; ground — https://www.meediateek.ee/photo/view?id=902089 · Ajapaik: https://ajapaik.ee/photo/1137503/
- "Kunda apteegi nurgakivi panek" — 16.11.1984; Virumaa Muuseumid SA RM F 1322:1; ground — https://www.muis.ee/museaalview/1420412 · Ajapaik: https://ajapaik.ee/photo/324357/
- "Kunda linna apteegi nr. 59 müügisaal." — 11.1986; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.383.0.148740; ground — https://www.meediateek.ee/photo/view?id=157136 · Ajapaik: https://ajapaik.ee/photo/947860/
- "Kunda linna apteegi nr. 59 välisvaade" — 11.1986; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.383.0.148739; ground — https://www.meediateek.ee/photo/view?id=157135

### kauplus, turg / shop, market — 38 records, 17 geotagged
- "ETKVL-i Kunda kaubamaja välisvaade." — 1963; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.364.0.88059; ground; geotag 59.50126, 26.52323, azimuth 283.0° — https://www.meediateek.ee/photo/view?id=28905 · Ajapaik: https://ajapaik.ee/photo/991937/
- "Kunda Tarbijate Kooperatiivi kaubamaja" — 1972; Virumaa Muuseumid SA RM Fn 1012:1; ground; geotag 59.50165, 26.52261, azimuth 199.1° — https://www.muis.ee/museaalview/2438881 · Ajapaik: https://ajapaik.ee/photo/1185254/
- "Kunda Tarbijate Kooperatiivi restoran" — 1972; Virumaa Muuseumid SA RM Fn 1012:17; ground; geotag 59.49980, 26.52133, azimuth 66.8° — https://www.muis.ee/museaalview/2438897 · Ajapaik: https://ajapaik.ee/photo/1185269/
- "Kunda kaubamaja" — 1976; Virumaa Muuseumid SA RM F 1175:76; ground; geotag 59.50136, 26.52339, azimuth 267.6° — https://www.muis.ee/museaalview/2308702 · Ajapaik: https://ajapaik.ee/photo/31005/
- "Kauplus Kundas, vaade. Arhitekt Ilmar Jalas" — 1985; Eesti Arhitektuurimuuseum SA EAM Fk 12178; ground; geotag 59.50300, 26.50287, azimuth 92.9° — https://www.muis.ee/museaalview/2640470 · Ajapaik: https://ajapaik.ee/photo/242077/

### söökla, kõrts, võõrastemaja / canteen, inn, hotel — 23 records, 11 geotagged
- "ETKVL-i restorani "Viru" välisvaade Kundas." — 1963; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.364.0.88058; ground; geotag 59.50001, 26.52172, azimuth 78.0° — https://www.meediateek.ee/photo/view?id=28904 · Ajapaik: https://ajapaik.ee/photo/991936/
- "Vaade tsemenditehasele "Punane Kunda" ja restoran-sööklale "Viru" (vasakul)." — 02.1964; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.364.0.88070; ground; geotag 59.50010, 26.52174, azimuth 101.6° — https://www.meediateek.ee/photo/view?id=28916 · Ajapaik: https://ajapaik.ee/photo/991948/
- "Kunda Tarbijate Kooperatiivi restoran" — 1972; Virumaa Muuseumid SA RM Fn 1012:17; ground; geotag 59.49980, 26.52133, azimuth 66.8° — https://www.muis.ee/museaalview/2438897 · Ajapaik: https://ajapaik.ee/photo/1185269/
- "All Lontova sild. Paremal tulevane Blücheri kohvik. Silmapiiril majakas." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216641; ground; geotag 59.50920, 26.53922, azimuth 31.3° — https://ajapaik.ee/photo/216641/
- "Kunda vaade" — umbes 1921 - 1924; Eesti Rahva Muuseum ERM Fk 2977:447; ground; geotag 59.49852, 26.52288, azimuth 87.4° — https://www.muis.ee/museaalview/2684724 · Ajapaik: https://ajapaik.ee/photo/21137/

### saun / sauna — 11 records, 10 geotagged
- "Kunda hüdroelektrijaama paissild ja tsemendivabrik „Port Kunda“ silla taga saun, ees paremal esimese vabriku pudelahi." — 1925 - 1930; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.297.0.54868; ground; geotag 59.49878, 26.54108, azimuth 279.3° — https://www.meediateek.ee/photo/view?id=136047 · Ajapaik: https://ajapaik.ee/photo/940475/
- "Kunda Keskkooli saun ja sepikoda" — 1960; Virumaa Muuseumid SA RM F 174:11; ground; geotag 59.50448, 26.52930, azimuth 24.0° — https://www.muis.ee/museaalview/1941783 · Ajapaik: https://ajapaik.ee/photo/131692/
- "Kunda aurusaunahoone. Vasakpoolsest uksest sai nn sakste sauna, mis oli mõeldud ametnikele. Seal oli riietusruum, pesuruum ja leiliruum. Pesuruumis..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216506; ground; geotag 59.49893, 26.53799, azimuth 45.7° — https://ajapaik.ee/photo/216506/
- "Kunda priitahtlikud (?) pritsimehed kinomaja (Jaama 18) saunapoolse seina ääres." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216577; ground; geotag 59.49939, 26.53909, azimuth 72.0° — https://ajapaik.ee/photo/216577/
- "Kunda saunahoone. Vasakpoolsest uksest sai nn sakste sauna, oli mõeldud ametnikele. Seal oli riietusruum, pesuruum ja leiliruum. Pesuruumis oli lis..." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216507; ground; geotag 59.49897, 26.53806, azimuth 45.7° — https://ajapaik.ee/photo/216507/

### tuletõrjedepoo / fire station — 30 records, 6 geotagged
- "Kunda vabriku vabatahtlik tuletõrje selts u 1932" — 1932; Virumaa Muuseumid SA RM F 1362:2; ground; geotag 59.49590, 26.52744 — https://www.muis.ee/museaalview/2232925 · Ajapaik: https://ajapaik.ee/photo/324578/
- "Kunda silla ehitust kaitsev tamm. Ülal vasakul saun. Otse ees kalda all vana pritsimaja jäänused" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216774; ground; geotag 59.49877, 26.53954, azimuth 316.6° — https://ajapaik.ee/photo/216774/
- "Kunda tuletõrjujad" — 1935; Virumaa Muuseumid SA RM F 564:6; ground; geotag 59.50081, 26.53519, azimuth 8.8° — https://www.muis.ee/museaalview/1862019 · Ajapaik: https://ajapaik.ee/photo/58418/
- "Kunda tuletorni põlemine. Tuletõrjeauto torni esisel teel." — 1999; Eesti Meremuuseum SA MM F 1967/1; ground; geotag 59.51847, 26.54390, azimuth 63.9° — https://www.muis.ee/museaalview/128771 · Ajapaik: https://ajapaik.ee/photo/123081/
- "Kunda. Tammi ehitamise ajaks vee ärasuunamise kanal. Vasakul vana pritsimaja varemed." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216799; elevated; geotag 59.49901, 26.53959, azimuth 267.5° — https://ajapaik.ee/photo/216799/

### postkontor / post office — 16 records, 3 geotagged
- "Kunda postkontori hoone" — 1943; Virumaa Muuseumid SA RM F 945:4; ground; geotag 59.50220, 26.53031, azimuth 338.5° — https://www.muis.ee/museaalview/1625641 · Ajapaik: https://ajapaik.ee/photo/27909/
- "Postkontori hoone" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216630; ground; geotag 59.50213, 26.53028, azimuth 352.3° — https://ajapaik.ee/photo/216630/
- "Kunda postkontor, fotokoopia" — 1920 - 1939; Eesti Rahva Muuseum ERM PM Fk 172:73; ground — https://www.muis.ee/museaalview/4179677
- "Kunda sidejaoskonna asejuhataja Alendina Korasteljova" — 21.02.1997; Eesti Rahva Muuseum ERM PM Fk 36:83; ground — https://www.muis.ee/museaalview/4172119
- "Kunda sidejaoskonna endine hoone (kuni 23. detsembrini 1996)" — 21.02.1997; Eesti Rahva Muuseum ERM PM Fk 36:88; ground — https://www.muis.ee/museaalview/4172125

### linna- või vallavalitsus / town or parish office — 15 records, 3 geotagged
- "Kunda Mõisa abihooned. Parempoolses on olnud „Rahu Tee“ kolhoosi kontor ja Kunda Küla RSN Täitevkomitee." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216691; ground; geotag 59.48352, 26.52475, azimuth 203.0° — https://ajapaik.ee/photo/216691/
- "Purjepaadid Kunda sadamas" — 1910 - 1923; Eesti Meremuuseum SA MM F 1614/148; ground; geotag 59.52568, 26.54415 — https://www.muis.ee/museaalview/150848 · Ajapaik: https://ajapaik.ee/photo/71597/
- "Kunda alevivalitsus" — 1935; Virumaa Muuseumid SA RM F 571:2; ground — https://www.muis.ee/museaalview/2373298 · Ajapaik: https://ajapaik.ee/photo/412695/
- "Kunda-Malla vallamaja" — no date given; Virumaa Muuseumid SA RM F 74:18; ground; geotag 59.49507, 26.56983, azimuth 141.6° — https://www.muis.ee/museaalview/2119626 · Ajapaik: https://ajapaik.ee/photo/833510/
- "Alfred Valdsak, kommunistliku partei liige alates 1922.a. Peale 1940.a. juunisündmusi valiti Kunda linnavanemaks. 1941.a. Virumaa TSN Täitevkomitee..." — 1940; Rahvusarhiiv (Meediateek, ex-Fotis) ERAF.2.1.9541.1; ground — https://www.meediateek.ee/photo/view?id=376890

### piirivalve, politsei / border guard, police — 15 records, 2 geotagged
- "Kunda vaade" — umbes 1921 - 1924; Eesti Rahva Muuseum ERM Fk 2977:447; ground; geotag 59.49852, 26.52288, azimuth 87.4° — https://www.muis.ee/museaalview/2684724 · Ajapaik: https://ajapaik.ee/photo/21137/
- "Piirivalve Kunda jaoskonna piirivalvur Jaak Kõu (VR III/3 1924.aastast)" — 1938; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.651.0.399917; ground — https://www.meediateek.ee/photo/view?id=838479
- "Rakvere Siseasjade Osakonna Kunda miilitsapunkti piirkonnainspektor Endel Jõgi." — 11.1986; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.383.0.148741; ground — https://www.meediateek.ee/photo/view?id=157137 · Ajapaik: https://ajapaik.ee/photo/947861/
- "Kunda" — 1992 - 1992; Virumaa Muuseumid SA RM F 1572:23; ground; geotag 59.52568, 26.54416 — https://www.muis.ee/museaalview/967815 · Ajapaik: https://ajapaik.ee/photo/121685/
- "Nõukogude Armee piirivalve torn Kunda plaažil." — 1992; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.332.0.159346; ground — https://www.meediateek.ee/photo/view?id=216966 · Ajapaik: https://ajapaik.ee/photo/1224318/

### karjäär, savivõtukoht / quarry, clay pit — 104 records, 16 geotagged
- "Tsemenditehase Port-Kunda karjäär." — 1920 - 1940; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.436.3.9146; ground; geotag 59.50785, 26.53511, azimuth 115.5° — https://www.meediateek.ee/photo/view?id=276935 · Ajapaik: https://ajapaik.ee/photo/215791/
- "Vaade Kunda Tsemenditehase paekarjäärile" — 1898 - 1899; Virumaa Muuseumid SA RM F 1703:4; ground; geotag 59.51028, 26.52875 — https://www.muis.ee/museaalview/1272294 · Ajapaik: https://ajapaik.ee/photo/85575/
- "Kunda. Savikarjäär Kukerpalli mäe all" — 1976; Virumaa Muuseumid SA RM F 1175:66; ground; geotag 59.51028, 26.53580, azimuth 111.1° — https://www.muis.ee/museaalview/2308399 · Ajapaik: https://ajapaik.ee/photo/326493/
- "Savikarjäär Kukerpallimäel" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216652; ground; geotag 59.50755, 26.53545, azimuth 163.0° — https://ajapaik.ee/photo/216652/
- "Tsemenditehase Punane Kunda lubjakivi vagunid toorainetsehhi laadimispunkri ees." — 02.1961; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.204.1.2541; ground; geotag 59.49655, 26.52957 — https://www.meediateek.ee/photo/view?id=249396 · Ajapaik: https://ajapaik.ee/photo/1015728/

### veetorn / water tower — 3 records, 1 geotagged
- "Veetorn-elamu Lääne-Viru maakond Kunda linn Kasemäe 17" — no date given; XX sajandi arhitektuur oai:MUINAS:28733; ground; geotag 59.50019, 26.51292, azimuth 104.4° — https://register.muinas.ee/?menuID=architecture&action=view&id=1246 · Ajapaik: https://ajapaik.ee/photo/84280/
- "Kunda, veetorn-elamu" — 1972; Virumaa Muuseumid SA RM Fn 1012:11; ground — https://www.muis.ee/museaalview/2438891
- "Kunda vaade" — 1970; Virumaa Muuseumid SA RM Fn 1543:2293; ground — https://www.muis.ee/museaalview/2258183

### talu, taluhooned / farm buildings — 37 records, 0 geotagged
- "Treiali talu rahvas lõunatab heinamaal" — 1928; Virumaa Muuseumid SA RM F 1489:9; ground — https://www.muis.ee/museaalview/1211464
- "Kunda, esiplaanil Vahtramäe talu kiik ja kiikujad (tagaplaanil männik)" — umbes 1925; Eesti Rahva Muuseum ERM Fk 1523:2798; ground — https://www.muis.ee/museaalview/761459
- "Kunda mõisa kaalumaja, laut, tall." — 1934 - 1938; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.279.A.716.101; ground — https://www.meediateek.ee/photo/view?id=1132718
- "Kunda mõisa laut." — 1934 - 1938; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.279.A.716.103; ground — https://www.meediateek.ee/photo/view?id=1132720
- "Kunda mõisa tõllakuur ja laut." — 1934 - 1938; Rahvusarhiiv (Meediateek, ex-Fotis) EFA.279.A.716.104; ground — https://www.meediateek.ee/photo/view?id=1132721

### mälestussammas / monument — 28 records, 10 geotagged
- "Kunda Vabadussõja mälestusmärk" — umbes 1923 - umbes 1940; Eesti Rahva Muuseum ERM Fk 2813:677; ground; geotag 59.49591, 26.50865, azimuth 295.9° — https://www.muis.ee/museaalview/541546 · Ajapaik: https://ajapaik.ee/photo/33585/
- "Kunda, vabadussõjas langenute mälestusmärk" — [1923]; Virumaa Muuseumid SA RM F 1520:43; ground; geotag 59.49564, 26.50932, azimuth 315.3° — https://www.muis.ee/museaalview/963911 · Ajapaik: https://ajapaik.ee/photo/106058/
- "Kunda vennashaua mälestusmärk" — 28.08.1951; Eesti Ajaloomuuseum SA AM N 6902; ground; geotag 59.50627, 26.53613, azimuth 185.1° — https://www.muis.ee/museaalview/2764099 · Ajapaik: https://ajapaik.ee/photo/525846/
- "Vennashaud mälestussambaga Kundas" — 1976; Virumaa Muuseumid SA RM F 947:12; ground; geotag 59.50644, 26.53598, azimuth 212.6° — https://www.muis.ee/museaalview/1639601 · Ajapaik: https://ajapaik.ee/photo/412126/
- "Kunda, mälestussammas nõukogude võimu eest langenutele" — 1980 - 1989; Virumaa Muuseumid SA RM F 1329:14; ground; geotag 59.50626, 26.53623, azimuth 210.6° — https://www.muis.ee/museaalview/1421198 · Ajapaik: https://ajapaik.ee/photo/30971/

### Lammasmägi, kaevamiskoht / Lammasmägi excavation site — 88 records, 0 geotagged
- "Arheoloogiline leid. Kunda leid - kolm harpuuni otsa." — umbes 1900 - umbes 1925; Eesti Ajaloomuuseum SA AM N 7032:2; ground — https://www.muis.ee/museaalview/2078228 · Ajapaik: https://ajapaik.ee/photo/360681/
- "Arheoloogilised väljakaevamised Kuura kivikalmel Kunda lähistel" — 06.1935; Rahvusarhiiv (Meediateek, ex-Fotis) EAA.2073.1.116.385; ground — https://www.meediateek.ee/photo/view?id=933762 · Ajapaik: https://ajapaik.ee/photo/691201/
- "Läänemeremaade muinasteadlaste ekskursioon Kunda Lammasmäel" — 12.08.1935; Eesti Rahva Muuseum ERM Fk 3076:91; ground — https://www.muis.ee/museaalview/4308499 · Ajapaik: https://ajapaik.ee/photo/772896/
- "Foto Kunda Lammasmäe ümbruse kaardist" — 1920.-1930. aastad; Rahvusarhiiv (Meediateek, ex-Fotis) ERA.5152.1.133.17; ground — https://www.meediateek.ee/photo/view?id=922918
- "Foto geoloogilisest joonisest: Kunda jõe org, Lammasmägi, vanad bleke augud, Iiemägi" — 1920.-1930. aastad(Oletatav); Rahvusarhiiv (Meediateek, ex-Fotis) ERA.5152.1.133.15; ground — https://www.meediateek.ee/photo/view?id=922916

### Hiiemägi / Hiiemägi hill — 31 records, 13 geotagged
- "Kunda, vaade Hiiemäe poolt" — 1912 - 1913; Virumaa Muuseumid SA RM F 657:1; ground; geotag 59.49600, 26.54780, azimuth 287.9° — https://www.muis.ee/museaalview/1835133 · Ajapaik: https://ajapaik.ee/photo/645702/
- "Hiiemäe tagune" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216726; ground; geotag 59.48792, 26.53637, azimuth 56.8° — https://ajapaik.ee/photo/216726/
- "Kunda. Vaade Hiiemäelt Borudinidele pildi vasakul keskkohas saun." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216502; ground; geotag 59.49296, 26.53985, azimuth 337.0° — https://ajapaik.ee/photo/216502/
- "Kunda. Vaade Hiiemäelt Takukülale, Kivimajadele ja Borudinile." — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216503; ground; geotag 59.49228, 26.54081, azimuth 308.5° — https://ajapaik.ee/photo/216503/
- "Vaade Kundale Hiiemäelt" — no date given; Kunda Tsemendimuuseum (published on Ajapaik) Ajapaik photo 216481; ground; geotag 59.49708, 26.54597, azimuth 295.6° — https://ajapaik.ee/photo/216481/

## 6. Buildings looked for and not found

I did not search building by building. This is a word check across the captions and descriptions of all 4440 records: which kinds of building does no caption name? "Period" means dated before 1992 or undated, leaving out Commons.

**No caption at all:**
- lubjaahi (lime kiln)
- tellisetehas (brickworks)
- pastoraat (parsonage)
- bussijaam (bus station)
- köisraudtee (aerial ropeway)
- supelmaja, rannahoone (bathing house)
- turuhoone, turg (market)
- pagariäri (bakery)
- tapamaja (slaughterhouse)
- õlletehas, pruulikoda (brewery)
- gaasi- või hapnikujaam
- tselluloosi- või paberivabrik

**One or two period captions only (thin):**
- võõrastemaja, hotell (guest house, hotel) — 1 period caption(s), 1 geotagged
- õigeusu kirik (Orthodox church) — 1 period caption(s), 0 geotagged
- palvemaja (prayer house) — 1 period caption(s), 0 geotagged
- vallamaja (parish house) — 2 period caption(s), 2 geotagged
- piirivalvekordon (border guard station) — 2 period caption(s), 2 geotagged
- laager, sõjavangilaager (camp, POW camp) — 2 period caption(s), 0 geotagged
- vaestemaja (poorhouse) — 1 period caption(s), 1 geotagged
- seltsimaja (society house) — 1 period caption(s), 1 geotagged
- jääkelder, kelder (cellar) — 1 period caption(s), 1 geotagged
- valitsejamaja (steward's house) — 2 period caption(s), 1 geotagged
- alajaam (substation) — 1 period caption(s), 0 geotagged
- bensiinijaam (petrol station) — 0 period caption(s), 0 geotagged

Also found nothing for: any ground-level photograph of Kunda dated 2003-2007 beyond 35 records (7 geotagged); any picture titled Lähta/Lehta; the 1950s air photo plan of the town north of 59°30'.
A word check cannot prove a building was never photographed: general views ("Kunda vaade", "Kunda", 300+ records) and the 924 records with no building word may well show these.

## 7. Most useful finds for lost buildings

- **Kunda Cement Museum negatives on Ajapaik** (305 records, 249 geotagged, 202 with azimuth; high-resolution IIIF images). The captions were written by people who know the town and name lost buildings: the second works building with a clock tower, later society house and Kunda's first cinema (Ajapaik 216491); the wooden lighthouse at the port "which was destroyed by fire" (216646); the bachelors' barracks and bottle kilns seen from Hiiemägi (216480); the red one-storey workers' houses (216492, 216493); Sillaküla houses (216482); the engine shed and stone shed by the station (216733); the bag factory, sawmill and timber dryers behind the new station under construction (216597); the manor distillery (216698, 216700) and a view from the manor roof (216655).
- **First works:** "Kunda I tsemendivabrik", dated 1875 (Virumaa Muuseumid RM F 64, geotagged); "1. vabrik, vaade jõe poolt", c. 1890-1900 (Ajaloomuuseum AM N 5910).
- **Barrel factory:** "Vaade Kunda Tünnivabrikule" c. 1898-1900 (RM F 1703:6, geotag + azimuth); "Pärast tulekahju Kunda tsemenditehase tünnitsehhi kuivatis", 1920s (EFA.297.0.54862).
- **Plans, not opened:** "Plaan, Kunda Tsemendivabrik" 1892, 1895, 1896, 1898 (Virumaa Muuseumid, RM _ 2409 Ar1 629:...); "Plaan, tsemendivabriku Port-Kunda elumajad" 1924 (RM _ 2409 Ar1 629:41); "Kaart, Kunda alev 1930" (RM _ 2276 Ar1 627); "Kunda sadama plaan" 1880-1910 and 1914 (RM _ 3132 Ar1 818:13 and another); Rummel's 1903 port survey sheets (Meremuuseum); DIGAR "План губы Кунды по изысканиям 1900 г." (1901), "Kunda" by Generalstab des Heeres (1942), two "Kunda / Кунда" sheets of 1960.
- **Air views before the war:** "Kunda tsemenditehas ja ümbrus ... 500m kõrguselt tehtud aerofoto", 12.02.1937 (EFA.67.0.167489); "Vaade õhust Kunda linnale", 1930-1940, from the 1st Air Division (ERA.624.1.227.1.1, geotagged on Ajapaik with azimuth 231°).
- **Oldest view:** W. S. Stavenhagen, "Kunda in Estland" 1859, as a reproduction (Haapsalu ja Läänemaa Muuseumid HM _ 3831:35 K); a second copy is in the Maritime Museum ("Neues album Baltischer Ansichten. Kunda in Estland").

## 8. Leads not finished

1. **Open the pictures.** Nothing was viewed. The first to open are the 305 Cement Museum negatives and the pre-1945 geotagged set (336 records): confirm what stands in each, fix `shows` and `view`, and read the Ajapaik comment threads, where locals often date and correct captions.
2. **Open the plans** listed above (works plans 1892-1898, the 1924 housing plan, the 1930 town map, port plans, 1942 and 1960 sheets). They should let the mapper place lost buildings that photographs only show from afar.
3. **Fotoladu single frames.** Search "Üksikute kaadrite otsing" by map sheet for Kunda (the O-35-18 sheets) for 1947-1992 frames, and look for the missing 1950s town sheet. Also not done: the 15,855 obliques were not searched for the earliest one over each ruin.
4. Ajapaik word searches other than "Kunda" (Lontova, tsemendivabrik, Kunda mõis, Kunda sadam, Кунда, "Port Kunda" as a phrase), the 19 Kunda albums, and per-photo dates.
5. DIGAR record pages for the 42 items (type, keywords, permanent links) and matching them to the 24 DIGAR postcards already on Ajapaik.
6. Commons file pages (dates, licences, coordinates) and the unread categories.
7. MUIS objects without "Kunda" in name, description or place cannot be found by my searches; the Arhitektuurimuuseum set (110 records: 1960s-70s buildings by named architects) and Tuletõrjemuuseum set (60) deserve a read for dates of building.
8. Meediateek record pages: the listing cuts nothing, but the "Märkused" and "Märksõnad" fields were not read.
9. Collections not started: Finna.fi, Foto Marburg / Herder-Institut (manor), railway museum, Russian postcard sites.

## 9. Where the downloaded files are

All in the scratch folder (not in the repository; it can be cleared by a reboot):

- `/tmp/claude-0/s/683972018912/scratchpad/photos/aj/near_all.json` — Ajapaik, 2,076 photos within 6.5 km, as returned
- `/tmp/claude-0/s/683972018912/scratchpad/photos/aj/q_Kunda.json` — Ajapaik, text search "Kunda", 2,786 photos
- `/tmp/claude-0/s/683972018912/scratchpad/photos/aj/near_aerial.json` — Ajapaik flag lists; also near_raised.json, near_interior.json, near_people.json, near_exterior.json, near_ground.json in the same folder
- `/tmp/claude-0/s/683972018912/scratchpad/photos/muis/all_listing.json` — MUIS, 4,616 objects from all searches (id, title, number, type, collection, which search found it)
- `/tmp/claude-0/s/683972018912/scratchpad/photos/muis/details.jsonl` — MUIS, 3,091 parsed record pages (fields, events, licences, image ids)
- `/tmp/claude-0/s/683972018912/scratchpad/photos/fotis/d_kunda.json` — Meediateek listings, one file per query (d_*.json by caption, pl_*.json by place) in the same folder
- `/tmp/claude-0/s/683972018912/scratchpad/photos/digar/g_kunda.json` — DIGAR picture-material listings, one file per query (g_*.json) in the same folder
- `/tmp/claude-0/s/683972018912/scratchpad/photos/fotoladu/obl_all.json` — Fotoladu oblique photos in the box 59.464-59.536 N, 26.459-26.601 E (18,965 points)
- `/tmp/claude-0/s/683972018912/scratchpad/photos/fotoladu/fp_all.json` — Fotoladu photo-plan sheets, wider box
- `/tmp/claude-0/s/683972018912/scratchpad/photos/fotoladu/tms_aero_cover.json` — tile test of the 100 mosaic layers; tms_koos_cover.json for the 65 index layers
- `/tmp/claude-0/s/683972018912/scratchpad/photos/build_full.json` — the built index with working fields (key, flags, full caption text)
- `/tmp/claude-0/s/683972018912/scratchpad/photos/build_dropped.json` — MUIS records left out, by reason, for checking
- `/tmp/claude-0/s/683972018912/scratchpad/photos/build_stats.json` — all counts used in this note
- `/tmp/claude-0/s/683972018912/scratchpad/photos/scripts/build_photos.py` — builds photos.json from the files above (no network); the other harvest scripts are in the same folder: aj_fetch.py, muis_search.js, muis_detail.py, fotis_fetch.py, digar_fetch.py, fotoladu_layers.py, md_groups.py, make_md.py

The Commons category lists were read through WebFetch and are only kept inside `build_photos.py`. No image files were downloaded.
