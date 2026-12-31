# railport — notes (port, coast, railway)

State: work was stopped early by the coordinator. `railport.json` holds **41 entries**. Everything below is as found; unfinished leads are listed so that someone can pick them up.

## What is in railport.json

- Port (12): old harbour, the two piers, 1805 warehouse, coal stores, cement sheds, harbour office, rescue station (burned 1923), crane, 1805 beacon, 1859 leading marks, 1896 lighthouse, 1909 lighthouse (burned 1999).
- Lontova (8): settlement and its Clayhills dwellings, Neu London hotel (Lontova tee 12), customs house (Lontova tee 16?), officials' dwelling, Öpik house, Kaldaveski sawmill, second sawmill, "Köievabrik".
- Border guard (3): Estonian cordon in Lontova, later Kunda cordon (closed about 2009), Soviet watchtower on the beach (1992 photo).
- Railway (7): works-to-harbour narrow gauge, its riveted iron bridge (standing), its limestone arch bridge, Rakvere–Kunda broad-gauge line, 1939 station, old station, old depot.
- Bridges and other (11): factory bridge with horse railway on the turbine dam, "Sauka" bridge, Lontova bridge, log footbridge of 1927, the unsolved "Vrm." ruins, clay pit with trestle, Mätliku pit and horse railway, manor brickworks, 1941 house foundations, 1949 river swimming place, 1900 telegraph cable from Hogland.

Coordinates are given for 7 entries only, each from a source that states them (Wikipedia, Meremuuseum, WeskiWiki, Land Board address points). Nothing was guessed.

## Things that go against common accounts

1. **The 1896 Rakvere–Kunda line was broad gauge from the start.** No conversion from narrow gauge happened. The only narrow gauge was the works–harbour–clay pit line (1886, horses until 1905). Sources: 1968 works history, company history, M. Helme, Wikipedia, Trumm's captions, 1919 photos of the works' broad-gauge draisine.
2. **The narrow gauge did not simply die in 1944.** Helme: harbour and line wrecked by retreating Germans in 1944. The 1968 book: the internal narrow-gauge railway was finally removed in autumn 1958.
3. **Who built the port and when.** Meremuuseum: firm Thomas Clayhills & Son built it in 1805. Trumm (from archive maps): permit of 3 March 1805 went to the manor owner, an 1813 map shows no harbour works, building began in 1815. WeskiWiki gives 1803.
4. **When the port was destroyed.** "Trade ended 1940" (company text), "destroyed in 1941" (Eesti Entsüklopeedia), "wrecked in 1944" (Helme). The 1968 book is silent on it. Not settled.
5. **A horse railway existed before 1886**: a view of the late 1870s shows a bridge with the horse railway at the first factory (from the Mätliku pit).

## Sources searched and how

Worked:
- **Meediateek** (www.meediateek.ee, National Archives photos; old Fotis links land here). Needs a normal session cookie from the home page, then search pages load. All 1,684 hits for "Kunda" were listed; about 58 images were downloaded and viewed. Best finds: harbour photos of 1911 and of the Küngas collection (archive date 1940), "Kunda sadama kontor", "Kunda sadama tollihoone", cement sheds, clay pit with trestle (1897, 1940), "vana raudteejaam" and depot (1920s), bridges (1925–30, 1940, Oct 1944), Soviet watchtower (1992), lighthouse (1960s), port rebuilding (1993–94).
- **digar.ee/arhiiv** full-text search with curl, and the viewer's text API (object, search and page-text calls) for whole books. Read in full: *Punane Kunda 1870* (1968) and *Letipea ja Lood* (2018).
- **Finnish newspapers** (digi.kansalliskirjasto.fi search API): "Port Kunda" plus keywords. About 1,660 hits, mostly shipping lists. Useful: 1910 notice to mariners on the Port Kunda light, storm losses, customs, the 1900 telegraph cable.
- **WebFetch** for Estonian Wikipedia (Kunda sadam, Kunda raudteejaam, Rakvere–Kunda raudtee, Kunda tuletorn, Lontova), raudtee.eu (M. Helme) and kundasadam.ee, which all refuse curl.
- Plain curl: Heidelberg Materials Kunda history pages (Uno Trumm's Lontova article), viru-nigula.ee, entsyklopeedia.ee, meremuuseum.ee, erm.ee, weskiwiki.ee, Visionest Journal, Virumaa Teataja (site search works).
- **Land Board address search (In-ADS)** and the **public building register (EHR)**: give address points and register data for Lontova tee houses. Register "first use" years (1948, 1961) are not building dates for old houses.

Failed or limited:
- Virumaa Teataja pieces of 2018–2023 are behind a paywall; only opening lines and photo captions were read (not got around).
- dea.digar.ee and register.muinas.ee were not used, as the brief says.
- knc.ee history pages are gone (404); the text survives on the Heidelberg site and in a 2010 blog copy.
- archive.org full-text search call gave an error; sailing directions were not reached.
- Some Meediateek images do not download (ids 276884, 158611, 923041, 923070, 923044).
- margid.ee stamp page gave an error; the filateelia.ee forum page was used instead.

Not started when work stopped: Ajapaik, MUIS, the National Archives map register (ra.ee/kaardid), Land Board historic maps, etm.ee, Transpordiamet navigation marks, kundasadam.ee PDFs, Russian and German Wikipedia, sailing directions and lists of lights (German, Russian, English), "Eesti Loots" 1927 itself, the other digar books listed below.

## Unfinished leads (most promising first)

1. **The "Vrm." ruins near the port.** Not solved. View the two 1927 photos "kivivaremete taustal / juures" (Meediateek ids 738881, 738984; EAA.1770.1.112.76 and .109) and open the 1930s topographic sheet. Candidates: rescue station burned in 1923, sawmill ruins, stone bases of the 1893 leading marks, a coal store. Another researcher's file `data/registers_etak_ruins.geojson` may hold ruin points near the port; I did not open it.
2. **The two harbour-railway bridges.** Full text of Virumaa Teataja 6.11.2020 and 18.11.2020 (paywalled) says where each bridge was; Uno Trumm and Mehis Helme are the people who know. Karl Orviku's photos ERA.5152.1.133.58, .59a, .61 show bridges with rails (images did not download).
3. **Old maps of Port Kunda**: EAA.4924.1.4292 sheet 2 "Special Karte des vom Gute Kunda abgetheilten Landstückes Port Kunda" and sheet 1 "Charte von dem Nürrüschen Wald zu Kunda. 1817" (named by WeskiWiki), the 1813 bay map and the 1888 map shown there. They should name every harbour building.
4. Survey file ERA.T-2.4-1.6921 (1977 photos of Lontova tee 12, ids 1059022–1059029): likely a survey of the old hotel.
5. The whole 1927 Veljesto set EAA.1770.1.112 (ground-level photos at Kunda beach: river bridge, log footbridge, a railway wagon, ruins).
6. Remaining Küngas collection photos EFA.497.0.150191–150250 and the Kunda glass negatives (KLA Fn1, exhibition "Kunda ajalugu klaasnegatiividel"; second Visionest article "…vol2").
7. Port destruction date: look in wartime sources (1941 Soviet retreat, 1944 German retreat) for the piers.
8. 1923 newspaper story of the fight between a German crew and the Kunda cordon ("Saksa meremeeste vägivallategu Kundas") for the cordon's place.
9. Soviet border guard: Wikipedia/Wikiwand "NSV Liidu piirivalve Eestis" and militaar.net thread "Vene Rajatised Virumaal" (forum: lead only) for the post, radar and towers.
10. Finnish papers of 24–28 July 1900 for the full telegraph-cable notice (e.g. Kristinestads Tidning 28.7.1900 p. 2).
11. Lighthouse lists and sailing directions for exact data on the 1859 marks, the 1896 tower and any leading lights; kundasadam.ee navigation-marks plan for today's lights.
12. Station: podrapubi.ee, Virumaa Teataja 11.12.2018 "Reisirong läks Kundasse teisipäeval, laupäeval ja tarwidust mööda", Õhtuleht 27.03.1998, the register record no. 1171 linked from Wikipedia. Still missing: a period photo of the 1939 station, end date of passenger trains, goods sheds, water tower, turntable.
13. digar books found by search but not read: Toolse ja Lood (2022), Eesti linnad ja kaubandus (H. Sepp 1937), Eesti majandusajalugu I (1937), Laevandus ja Kalandus 7/8 1933, Loodus 5/1924, Õpereiside juht 1924, Eesti: maa, rahvas, kultuur 1926, Virumaast ja virulastest (1987), Eesti NSV majandusgeograafiline ülevaade (1956), address and telephone books 1921/1934/1940, postcard "[Kunda sadam]" by Odamees 1930 (digar viewer nlib-digar:70752), Hando Mugasto's print "Kunda sadam".
14. «Baltische Wochenschrift» 1864, pp. 805–807 (cited in the 1968 book).

## Rich sources that deserve a closer read

- *Punane Kunda 1870* (Eesti Raamat 1968): full text saved locally. Only port and railway words were searched; it is full of named buildings of the works and town.
- Uno Trumm's writings (Lontova article 2021; captions to the glass negatives).
- Mehis Helme's page on raudtee.eu and his photos.
- Meediateek list of all Kunda hits (saved as a table).
- The book "Kunda tsement – 140" (quoted by Virumaa Teataja 2014) for the 1993–94 port.

## Ground-level period photos

Found: harbour and piers (1911, 1920s–30s), harbour office, customs house, cement sheds, lighthouse (1960s, and in a harbour view), clay pit, old station and depot (1920s), factory bridge (1925–30, 1940, 1944), Sauka bridge, Lontova bridge (1994), watchtower (1992), Lontova tee 12 (1977, not viewed).
None found: 1939 station building, Estonian cordon building, rescue station, first lighthouse, leading marks (one doubtful postcard), Kaldaveski, coal stores (doubtful), Öpik house (modern picture only), iron and arch bridges as period views, Köievabrik.

## Handoff (outside my thread)

- **Cement works**: Sillaküla workers' settlement at the east end of the factory bridge; "Poolakate maja" and "Poissmeeste kasarm" (Trumm caption); sawmill and barrel factory of 1885–86 at the corner of Rakvere maantee and Jaama tänav (Trumm caption); first director's house (one storey, two-storey wing 1877); "Paraboolkuur"/"Tööliskuur", the vaulted workers' hall of 1917; mill and bakery of the consumers' society (1917); new engine depot 1964–66; ring railway in the roof-tile shop 1954; works office with clock tower in many photos; Meediateek refs EFA.436.3.x, EFA.297.0.548xx, EFA.497.0.150xxx.
- **Hydro plant and river**: plant of 1893, dam 6.4 m, worked to 1943, 1959–1971 and 2000–2007 (Virumaa Teataja 31.01.2016, 20.09.2018); three dams and two water intakes inside the town; small hydro plant of 2003 under the road bridge.
- **Manor**: brickworks of the early 1860s (1968 book, printed p. 230); photo "Hoone varemed Kunda mõisa pargis jõe ääres" 1905–1910 (EFA.602.10.112543); 11 manor dwellings with 57 flats given to the borough after land reform.
- **Town buildings**: school (older part 1895, extension 1906); "saksakool" of 1893; firemen's house (former school); director Hansen's two-storey house turned into the Workers' House in 1940; summer garden with stage of 1963; house foundations of 1941 by the harbour road; photo "Elumaja Kunda lähedal, endine hobupostijaam" 1934–38; photo of the Kukerpalli branch shop of the consumers' society (EFA.436.3.9098); old ETKVL shop in Lontova.
- **Wars**: landings at Kunda harbour on 23 December 1918 and 10–11 January 1919 with naval gun fire (1968 book, printed pp. 64–65); Wehrmacht observation post in the lighthouse, August 1941, with H. Raebirger's drawing; attempt to burn the works with fire wagons in autumn 1944, stopped by engine driver Ernst Koidu and Rudolf Rästa (viewer p. 116); October 1944 photo series EFA.217.0.1751xx; book "Wiru wäerind wabadussõjas I" (1923) on digar.
- **Recent demolitions**: Virumaa Teataja / Postimees piece "Kunda tööstuslinna nägu on kadumas" (seen in search, not read).
- **Outside the 4 km area**: Letipea (first lighthouse 1815–16, rescue station 1930, concrete lighthouse 1936 destroyed 1941, radar station, 1976 memorial), Toolse and Mahu cordons (photos), Ubja halt and oil-shale branch, Aru station and quarry.
- A cement statue of Girard de Soucanton stands in the port (2006, Viru-Nigula page).

## Where my downloaded files are

All under `/tmp/claude-0/s/683972018912/scratchpad/railport/` (a scratch folder: it can be cleared, so copy what is needed).

- `dl/digartxt_186907.txt` — full text of *Punane Kunda 1870* (287 viewer pages); `dl/digartxt_96648.txt` — *Letipea ja Lood*; `dl/digarpages/` — page files.
- `dl/mt_union.tsv` — 1,684 Meediateek hits for Kunda (id, reference, date, caption).
- `img/mt_<id>.jpg` — 58 archive photos; `img/sheet*.jpg` — contact sheets.
- `kk/pk_*.tsv` — Finnish newspaper hits for "Port Kunda" with fyr, båk, lots, tull, brygga, cement, jernväg, storm; `kk/page_*.txt` — three page texts.
- `dl/` also holds saved web pages (Trumm article, company history copy, Viru-Nigula page, encyclopedia, Virumaa Teataja pieces, WeskiWiki, Visionest) and building-register records `dl/ehr_*.json`.
- `batches/*.json` — the entry batches; `scripts/` — helpers (`mt.py`, `mtimg.sh`, `digar.py`, `digartext.py`, `kk.py`, `kk2.py`, `kkpage.py`, `ads.py`, `ehr.py`, `fetch.py`, `sheet.py`, `localtext.py`, `upsert.py`) and the two generators `b02_port.py`, `b03_rail.py` that rebuild the entries.

Downloaded files are untrusted; none are in the repository.
