# Thread "civic" — notes

Status: **stopped early on the coordinator's order (work paused). Not finished.**
`civic.json` holds 79 entries, written from what I had read up to the stop.
Nothing in it was looked up after the stop order.

## 1. How to read civic.json

- Every quote in `sources` was checked by script against the saved copy of the
  source (208 quotes, all found, all 300 characters or less). Empty `quote` =
  Wikipedia, which I could only read as a summary through the fetch tool.
- `fate` is `unknown` for 63 of 79 entries. That is honest: I mostly found when
  a building was put up and what it was, not what became of it. Checking fates
  was the next step.
- Coordinates come in three kinds, always labelled in `coords_source`:
  1. stated on a web page (the two cemeteries, from viru-nigula.ee);
  2. the national address register (In-ADS) point for an address that a source
     names (church Mere 7, old school Jõe 2, cinema Jaama 18, Tondiloss
     Tammiku põik 2, water-tower house Kasemäe 17, German school Jaama 7);
  3. "APPROXIMATE": the Ajapaik pin of an old photo. This is where volunteers
     think the photographer stood, not the building. Use as a rough guide only.
- Notes mark my own reasoning as "MY CONCLUSION", "MY READING" or "MY GUESS".
- "not viewed" after a photo means I have only its caption. I looked at four
  images in all: three of the wooden church, one of the stone church.
- Page numbers of the 1968 book are printed pages; the digar viewer page is
  given too. (Viewer page minus 3 up to p. 96; minus 11 for pp. 97-204; minus
  26 from p. 209. Photo plates have no numbers.)

## 2. Sources I used, and how

| Source | How | Worth |
|---|---|---|
| "Punane Kunda 1870" (Eesti Raamat 1968), digar nlib-digar:651732 | Full page text pulled page by page (PDF download is refused, page text is not). Read ch. I-III, X and endnotes | Best single text: housing names, schools, clinic, clubs, shops, town plan 1960-62 |
| "…«Punane Kunda» 1871–1971" (Valgus 1971), nlib-digar:852018 | Same way | Thin: stadium 1970, shooting range, cinema |
| K. Jaik, "Eesti Evangeeliumi Luteriusu kirikud" (1939), nlib-digar:431438, pp. 71-72 | digar in-book search + page text | The wooden church 1904-1914, new church 1928 |
| Eesti Kirik 23.01.2008 | curl (https only) | Church: design 1921, site of wooden church "only guessable" |
| Kristlik Kaitsja 1924 nr 9, 1925 nr 5 (digar) | in-book search | Methodist meeting places, Lähta schoolhouse |
| viru-nigula.ee (history, sights, cemeteries, congregations, museums) | curl | Monument 1923/1998, cemetery points, Lontova, addresses |
| Ajapaik search "Kunda" (2786 captions, saved as a table) | JSON endpoint `/frontpage-async/?q=…&page=N` with header `X-Requested-With: XMLHttpRequest`; send `Accept-Language: et` and cookie `django_language=et` or the captions come machine-translated | Very rich. Includes 322 photos of **Kunda Tsemendimuuseum** with long local captions (quarter names, house numbers, uses) and pins |
| Fotis / meediateek.ee, fond Küngas, Kalju (EFA.497.0.150182–150257) | record pages `photo/view?id=158578…158653` | 76 repro photos of the inter-war settlement, short captions |
| In-ADS address register | `inaadress.maaamet.ee/inaadress/gazetteer?address=…` | Points for addresses named in sources; also says if a building is registered there |
| et.wikipedia (Kunda kirik, Kunda Vabadussõja mälestussammas, Kunda tänavate loend) | fetch tool only (curl gets 429) | Summaries only, no word-for-word quotes |
| Revalscher protestantischer Kalender 1906, 1913 (digar) | in-book search | Only: Port-Kunda telegraph station, works doctor, customs post |

digar.ee/arhiiv recipe (works with curl): object data
`https://www.digar.ee/viewer/et/api/object/<id>`; search inside a book by POST
`term=…` to `https://www.digar.ee/viewer/api/search/<id>`; page text
`https://www.digar.ee/viewer/text/<id>/<fileid>/page/<n>`.

## 3. What failed or was not reachable

- register.muinas.ee and dea.digar.ee: left alone, as the brief says.
- Wikipedia/Commons by curl: 429. No page "Kunda kultuurimälestiste loend".
- meediateek.ee full-size images: redirect to a dead address (Ajapaik has
  thumbnails for the few Küngas photos that are on Ajapaik).
- baltictrails.eu page on the church: empty answer.
- digar full-text search across the archive is loose (it seems to OR the
  words); searching inside a known book works well.
- dspace.ut.ee (a thesis on the Kunda school) and www.kunda.ee: no answer.

## 4. Not found (plain)

- **Orthodox church or prayer house**: none found. Only the present
  "Moskva Patriarhaadi Eesti Õigeusu Kiriku Kunda Kogudus" in the municipality
  list, with no building data. EAÕK sources were not reached before the stop.
- **Baptists and other free churches**: nothing found.
- **Methodist prayer house of their own before 1940**: none found (they used
  the Lähta schoolhouse, then a works room).
- **Cemetery chapel, mortuary, gates**: nothing found.
- **Lenin monument or other Soviet statues**: no mention in anything I read.
- **Police station, lock-up, militia**: nothing found.
- **Town hall as a separate building**: not found (see the poorhouse entry).
- **Hose-drying tower; older water tower**: nothing found.
- **Slaughterhouse; savings bank building; hotel inside the settlement;
  orphanage; temperance society house; bandstand before 1963**: nothing found.
- **Dairy**: only the manor dairy (manor thread) and a 1934 booklet of the
  Kunda dairy cooperative that I did not open.

## 5. Things that do not match the usual short accounts

1. Kunda had a **wooden church from 1904**, built by the works, that **burned
   in 1914 under artillery fire** (Jaik 1939). Three photos of it survive. The
   museum places it on Kukerpallimägi by the river. Only one source for 1914.
2. The stone church: architect written "Künter" (Eesti Kirik) and "Kühnert"
   (Wikipedia, Architecture Museum); design "1921" against building 1927-28;
   an archive photo of an "opening ceremony" is dated 1925.
3. War of Independence memorial: the municipality gives no year for its
   destruction ("by local communists"); Wikipedia (summary) says 1960.
4. The 1928 school-and-people's-house on Rahvamaja tänav appears to be
   **demolished** (museum caption) — a main public building of the town, gone.
5. Kunda's first cinema (1945) was in a **former production building of the
   second cement works** that had been the society house and fire brigade
   rooms (my joining of three sources).
6. The 1968 book contradicts itself on the hospital (finished July 1959 on
   p. 150; built 1961-63 on p. 222) and on Lontova (18 dwellings / 17 houses).

## 6. Unfinished leads, best first

1. **Address and telephone books in digar** — never opened. They should name
   shops, pharmacy, inns, bank, post, police, doctors, societies with
   addresses: Eesti aadress-kalender 1923 (kollektsioonid 84687) and 1924
   (raamatud 84470); Eesti aadress-raamat 1932 (koll 78653) and 1938-39
   (koll 78678); Telefoniabonentide nimestik 1937 (koll 86636); Rakvere
   address books 1935-38 (83139, 83154, 78766); Rakvere telephone list 1946
   (113881).
2. **Kunda Tsemendimuuseum photo set on Ajapaik** (photo ids 216480–216801,
   253088–9). I used the captions but did not look at the pictures. Viewing
   them would confirm buildings and give ground-level views of the school,
   sauna, barracks, post office, hospital, streets. A caption cites a memoir
   **"Borudini poisid"** — not found; ask the museum (Jaama tn 11).
3. **Maps and plans to place the quarters**: ra.ee/kaardid records 104663,
   369438, 103879, 369459, 131587, 365734 (a 1930 Kunda plan is said to show
   street names); digar maps 72895 "Kunda: Virumaa 1935 a.", 74903 and 74909
   "Kunda" 1960; German map 1942 (saved, not examined).
4. **Viru-Nigula Valla Teataja 2024–2026**: seven issues saved as text, not
   searched at all (history columns, demolitions). Older town paper:
   `viru-nigula.ee/documents/7609076/18954901/mai_juuni2010.pdf/…` not opened.
5. **MUIS records** for the Rakvere museum photos named in the entries: dates
   and descriptions via `https://www.muis.ee/rdf/object/<id>` (tested, works).
6. Wooden church 1914: newspapers of autumn 1914 (by hand, since dea.digar.ee
   must not be automated); Viru-Nigula parish papers.
7. Monument: "Vabadussõja Tähistel" 1934 nr 6 (digar perioodika 54101);
   ERM photos Fk 2813 (captions do not name Kunda).
8. Methodists: "Koduteel" 2011-2013 (digar 44070, 44061, 40588, 40584);
   O. Pärnamets "Elu armu arvel" (digar 79098); metodistikirik.ee Kunda page.
9. Not opened: "Kunda piimaühingu 10 a. tegevuse ülevaade" 1934 (digar
   raamatud 12874); "Eesti Tuletõrje juubelialbum" 1934 (perioodika 80569);
   digar postcards pildimaterjal 6406–6432 and 67649; books 46806, 118578,
   118579, 121543; kodu.ut.ee/~nbahh/kunda.html; digar downloads 194061, 192361.
10. Fire Museum photos TTM F 5584–5643 (Kunda fire brigade, on Ajapaik).

## 7. Photo leads not tied to an entry (captions only, not viewed)

- Housing: TTÜM F 1022:7–9 "Tööliste elamu Kunda alevis"; TTÜM F 1022:10
  "Kaevanduse juhtkonna elamu Kundas"; EFA.412.0.229541–4 "Kunda vanad
  elamud"; RM F 135:27–28; RM F 552:7 "Tööliselamud Kundas"; RM F 646:9.
- Streets: AM N 6903 and N 6905 "A. Tisleri tänava nurk" (28.8.1951);
  AM N 6904 "Noormetsa tänav"; AM N 6906; RM F 900:3, F 269:3, F 251:3 "Mere
  tänav"; RM F 945:3; RM F 931:6 "vaade Jaama tänavale".
- Other: RM F 939:9 "Eduard Vilde mälestussammas" (place not known);
  RM Fn 1543:5120–5130 "Kunda pesumaja"; RM Fn 1543:5623 "Kasemäe kauplus";
  RM F 1175:74 "Kunda raamatukauplus"; RM Fn 1012 series (public buildings of
  the Soviet town, photographer Helmut Joonuks by one record).

## 8. Names worth keeping

- Old street names: Jaama tänav = "Piima uulits"; Kasemäe tänav = 1. Mai
  puiestee; Kalevi tänav = Alice Tisleri tänav; Pargi põik = Komsomoli tänav;
  Rakvere maantee = Rakvere tänav; Toolse tee = Toolse tänav (Wikipedia street
  list, read as a summary); a stretch of Jõe tänav = "Sitapaju".
- Quarters and nicknames: Ülejõe, Sillaküla, Takuküla, Kivimajad / Klooster,
  IV liin, Vana and Uus Borodin ("Borudin"), punased majad, Kassarm,
  Tähetorn, Põdrakuur, allpohlaka, Köievabrik, Tondiloss, Roosa mõis,
  Rannamõis, direktorimõis, Lähta lage, Lähta männik, Aasu, Kanavi mets,
  Kukerpallimägi, Siberi-Liiva (Siberiküla), Lontova (Blücher, Neu London),
  ehitajate linnaosa; works buildings Ait, Kivikuur, "Paks Margareta",
  saunasild, Sauka sild, Raudsild.

## 9. Handoff to other threads

- **Cement works**: first director's house with office and lab — is it the
  later office, now the museum at Jaama 11? Second-works building with bell
  tower (Jaama 18). Kivikuur (roof tiles), depot, Ait, cement store "Paks
  Margareta", barrel / bag factory and sawmill, pump house, power station,
  mechanics' shop (today "Kunda Mobil"), old mill behind the office, 1964
  office-and-lab building — all named in the museum captions on Ajapaik.
- **Manor**: "Kunda mõisakooli müürid" and memorial stone (EVM N 434:503–504);
  manor outbuilding that held the "Rahu Tee" kolkhoz office and the village
  soviet (Ajapaik 216691); manor dairy (EVM N 434:501; EFA.697.10.6233
  "Kunda meierei vesiveski varemed"); Virumaa Rahvaülikool in the manor house;
  «Rannamõis» and two farmhands' houses; Malla manor (school in the manor
  house; EFA.497.0.150222, 150242).
- **Port**: Londoni hotell / "Valge maja", customs house, port office
  (EFA.497.0.150191, 150197); wooden lighthouse that burned (Ajapaik 216646);
  port tavern (RM F 544:10); Öpik house; footbridge at the river mouth
  (216765, 216770); cement stores at the port (EFA.497.0.150220).
- **Railway**: old station (216594, 216596); new station 1939 by E. G.
  Kühnert with bank and shop (216598, 216497); broad- and narrow-gauge depots
  (216595, 216656); weigh house on the port line (216593, 216740); Raudsild
  (216778–9); horse railway to the manor (216488).
- **Wars and fires**: wooden church burned 1914 by shelling; people's house
  about 60% wrecked in the Second World War; schoolhouse left wrecked in
  autumn 1944; memorial of 1923 broken up; housing foundations of 1941.
- **Recent demolitions**: the school on Rahvamaja tänav (date?); Soucanton
  figure at the bus station; a house on Jaama tänav that "has not survived".
- **Photo archives**: Küngas collection EFA.497 (meediateek ids
  158578–158653); cement museum set on Ajapaik; Rakvere museum series RM F 174
  (school), RM Fn 1012 (1960s town), RM Fn 1543; Fire Museum TTM F 5584–5643.

## 10. Where my files are

Scratch folder (may be wiped by a restart): 
`/tmp/claude-0/s/683972018912/scratchpad/civic/`

- `dl/digar_186907.txt` — full text of the 1968 book, with page markers.
- `dl/digar_205876.txt` — text of the 1971 album.
- `dl/digar_cache/` — saved digar pages (Jaik 1939, Kristlik Kaitsja, etc.).
- `dl/ajapaik/kunda_et.tsv` — 2786 Ajapaik captions for "Kunda" (id, date,
  lat, lon, holder, holder's link, caption). `dl/ajapaik/ktm.txt` — the cement
  museum captions only.
- `dl/fotis/` and `dl/fotis_all.tsv` — Fotis records 158572–158700.
- `dl/vnt/` — Viru-Nigula Valla Teataja 2024–2026, PDF and text (unsearched).
- `dl/vn_*.html` — municipality pages. `dl/eestikirik_kunda2008.html`.
- `dl/digar_115642.pdf` — German General Staff map "Kunda" 1942 (unexamined).
- `dl/img/` — the four church photos I looked at.
- `scripts/` — my helper scripts; `scripts/build/` — the files that produce
  `civic.json` (`build.py` re-checks every quote; run with `python3 -I`).

## 11. Checks run

- `python3 -c "import json;print(len(json.load(open('civic.json'))))"` → 79.
- Build script: 79 entries, 208 quotes, 0 not found in the saved sources,
  0 over 300 characters, no duplicate names, all fields present.
- Not checked: present-day state of any building on the ground or on a current
  map; any photo beyond the four named above.
