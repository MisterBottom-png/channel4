# books — notes (thread: digitised books and magazines)

Status: **paused before the reading list was finished.** `books.json` holds 70 entries, all from items
I opened and read. About nine tenths of the reading list below is still unread.

## How DIGAR (www.digar.ee/arhiiv) was read

No PDF download is offered for most items, but the viewer's own text mode works with plain curl
(browser User-Agent plus header `X-Requested-With: XMLHttpRequest`):

- Item data: `https://www.digar.ee/viewer/et/api/object/{ID}` gives the file id, page list, text and image links.
- Page text: `https://www.digar.ee/viewer/text/{ID}/{FILE_ID}/page/{N}`.
- Search inside one item: `POST https://www.digar.ee/viewer/api/search/{ID}` with `term=Kunda` gives the pages with hits.
- Page image: `https://www.digar.ee/viewer/zoom/{FILE_ID}/page/{N}/{W}/{H}` (sizes are listed in the item data).
- Full-text search over the archive: `https://www.digar.ee/arhiiv/et/search/simple?search[content]=1&search[text]=QUERY&page=N&search[sort]=4`.
  It matches exact words only (no word endings); `Kunda*` works as a wildcard, quotes give a phrase.
- Link to cite a page: `https://www.digar.ee/viewer/et/nlib-digar:CODE/FILE_ID/page/N`.

"Viewer page" in the citations means this page number N; printed page numbers were checked for each quote.
The text layer is machine-read and has slips, so some quotes were checked against the page image (said in `notes`).
No OCR tool was at hand; nothing was read that DIGAR does not give as text or image.
`dea.digar.ee` was not touched.

Hit counts of the archive search (items, not pages): Kunda 8867, `Kunda*` 10093, Kundas 1694, "Punane Kunda" 665,
Port-Kunda 944, Кунда 809, Порт-Кунда 29, Lontova 219, "Kunda mõisa" 115, "Kunda sadama" 85, "Kunda alevi" 165,
"Kunda linna" 200, Zementfabrik Kunda 31. The whole `Kunda*` result list (10,093 items: 2,5 thousand books,
4 thousand magazine issues, 221 pictures) was saved as an index; see "Files" below.

## Items read

| Item | Year | DIGAR ID / link | Read | Use |
|---|---|---|---|---|
| O. Karma (ed.), *Punane Kunda 1870: ajaloost ja tänapäevast* (Eesti Raamat) | 1968 | 186907, https://www.digar.ee/arhiiv/et/raamatud/186907 | pp. 5–48, 65–67, 81–83, 97–107 and 209–232 in full, plus photo credits; the rest (pp. 49–96, 108–208) by keyword search only | **The main source.** Works, housing, schools, clinic, club, cinema, 1940–44. Notes give archive files. 57 of the 70 entries cite it. |
| *Ordeniga «Austuse märk» tsemenditehas «Punane Kunda» 1871–1971* (Valgus) | 1971 | 205876, https://www.digar.ee/arhiiv/et/raamatud/205876 | all 44 pages | Short version of the same history; photo of the ruins of the first cement mill; says second works closed 1913. |
| H. Joonuks, *Rakvere rajoon* (Eesti Raamat) | 1977 | 257336, https://www.digar.ee/arhiiv/et/raamatud/257336 | Kunda pages (pp. 34–42) | Protected monuments in 1977: Tööliskuur, museum at Jaama 9, Lammasmägi, graves. |
| *Eesti loots* (pilot book, General Staff) | 1927 | 67209, https://www.digar.ee/arhiiv/et/raamatud/67209 | pp. 62–64 and Kunda mentions | **Good.** Lighthouse, leading marks, port piers, crane, warehouses, with printed coordinates and drawings. |
| «Tsemendivabrik», *Nädal Pildis* no. 16 (126), 21 Aug 1940, pp. 443–445 (photos O. Viikholm; "to be continued") | 1940 | 103696, https://www.digar.ee/arhiiv/et/perioodika/103696 | the three Kunda pages | **Good.** State of the old kilns in 1940, barrack names «Klooster» and «Poolakate majad», 1937 buildings, ground-level photos. |
| Story of Olearius's journey, *Nädal Pildis* no. 11/12, 17 June 1940 | 1940 | 103686, https://www.digar.ee/arhiiv/et/perioodika/103686 | viewer pp. 42–43 | Old picture of the fortified "farmstead" at Kunda c. 1640. |
| *Virumaast ja virulastest: Rakvere ja Rakvere rajoon* (Perioodika) | 1987 | 266079, https://www.digar.ee/arhiiv/et/raamatud/266079 | all Kunda mentions | Thin: Lammasmägi, Parijõgi memorial stone 1971, customs officer's family. |
| *Port-Kunda tsemendi vabriku vabatahtliku tuletõrje seltsi põhikiri ja kodukord* | 1931 | 134244, https://www.digar.ee/arhiiv/et/raamatud/134244 | all 44 pages | Almost nothing on buildings: society registered 23 Jan 1926; six hand pumps and steam-pump men; § 32 names a "depoo" of fire gear, no address. |
| *Hapude maade parandamine lubjakivijahuga* (Tsemendivabrik Port-Kunda) | 1936 | 242469, https://www.digar.ee/arhiiv/et/raamatud/242469 | all 6 pages | Not useful: farming advice only. |
| «Кунда» (Управление строительства СХН ЭССР, as catalogued) | 1960 | 74909, https://www.digar.ee/arhiiv/et/pildimaterjal/74909 | the image | **It is a one-sheet recruiting poster, not a book.** Names Стройуправление № 3 треста «Газсланцестрой», hostel for single workers. |

## Could not open

- *Kunda piimaühingu 10 a. tegevuse ülevaade* (Kunda Piimaühing, 1934), item 12874,
  https://www.digar.ee/arhiiv/et/raamatud/12874 — the item has no files behind it (empty list, also in a real browser).
  Worth reading for the dairy building; try the National Library reading room.
- Lists of lights and sea marks 1922–1937 (items 75469, 44952, 75470, 75471, 75472, 75473): opened, but the text layer
  has no hit for Kunda; the pages must be read as images. They would settle the position of the Kunda leading marks.

## What does not match common accounts

1. **September 1944: the works was not burned or blown up.** Karma 1968, pp. 104–105: the German squad rolled burning
   wagons between the buildings; engine driver Ernst Koidu and Rudolf Rästa pulled them away to Kivimägi.
2. **A Soviet air raid damaged the works on 31 August 1942** (damage put at 21,955 marks) — same book, p. 104.
3. **The community house (rahvamaja) was about 60 per cent destroyed in the war** and repaired in 1944–45 (p. 223).
4. The second works: closed "1913" (1971 booklet) against worker tables for 1914–15 and plans of 1916 (1968 book),
   and "still working in 1913" (1940 magazine). Four of its kilns served as the oil-shale dryer in 1940.
5. The 1960 «Кунда» item is a poster; the liming booklet has no works description.
6. The founder and the railway: 1940 magazine says he finished it; the 1968 book says he opposed it and died on the opening day, 26 Nov 1896.

## Leads not finished (most promising first)

1. **The rest of the 1940 *Nädal Pildis* report** — the article ends "(järgneb)"; the next issue (no. 17, late Aug 1940)
   should carry part two with more photos by O. Viikholm. Other *Nädal Pildis* issues with Kunda hits were indexed but not read.
2. **Trade and address books** for shops, inns, pharmacy, post office, dairy, societies by name:
   *Eesti aadress-raamat 1929–1930* (173346), *Garfield's directory 1926/27* (138340), *Eesti tööstus, kaubandus ja pangad* 1924 (138346),
   *Eestlaste adress-kalender* 1906 and 1909 (84515, 84513), Ploompuu *Eesti aadress-kalender* 1924–1933 (84470, 84472, 84475, 84478, 84479),
   post-office lists 1929 and 1934 (111579, 19505).
3. **War books**: H. Lindmäe, *Suvesõda Virumaal 1941* (88986); *Eesti rahva kannatuste aasta* II, 1943 (189461);
   H. Ojalo, *Rakvere Teises maailmasõjas* (281693); *Eesti põhjarannik Teises maailmasõjas* (274269); *Eesti riik ja rahvas Teises maailmasõjas* 6 (179884).
   These should say what burned in Kunda in 1941 and 1944.
4. Special histories that should name Kunda buildings: H. Gustavson, *Linna- ja alevitapamajad Eestis 1918–1940* (238417, slaughterhouse);
   *Eesti Tuletõrje Korpus* (114502) and 30 issues of *Eesti Tuletõrje* (fire station, fires); *Eesti Evangeeliumi Luteriusu kirikud* 1939 (182056);
   *Eesti Baptisti koguduste ajaloolik album* 1911 (182140); *Sadamad: varia* 2015 (67612, 67614); *Eesti sadamad … 1923/1924* (108377);
   *Viiskümmend aastat Eesti energiasüsteemi* (173562); *SA Virumaa Muuseumid toimetised 2012* (51661); *Muinsuskaitse aastaraamat 2008* (61798);
   *100 ehitist – sada aastat* (117966); TTÜ *Lääne-Virumaa: Rakvere, Vinni, Rägavere, Sõmeru, Kunda* 2002 (46806); *Viru Malev 1935* (182077).
5. Guide books and descriptions: J. Haho, *Viru suvitusrand* 1923 (140548); *Touren-Buch von Estland* 1897 (14474); C. F. Schmidt, *Exkursion durch Estland* 1897 (18521);
   *Auto-Führer durch Estland* 1931 (19004); *Eestin opas* 1929 (73023); *Eesti kuurordid ja suvituskohad* 1934 (14492); Ü. Jeret, *Mööda tööstuslikku Põhja-Eestit* 1965 (128960);
   K. Laigna, *Mööda Eestimaad* 1979 (232844) and *Linnast linna* 1977 (195755); H. Joonuks, *Tallinn–Narva* 1979 (196175); M. Kesamaa, *Mehed ja kivid* 1962 (126792);
   V. Sein, *Muinasmere varalaegas* 1968 (188303); J. Parijõgi, *Alutaguse metsades* 1937 (17130).
6. River, mills and power: F. Müller, *Beiträge zur Orographie und Hydrographie von Estland* II, 1871 (144606); A. Velner, *Eesti hüdrograafia ülewaade* 1922 (81042);
   *Sisevete uurimise aastaraamat* 1928–29 and 1930–32 (109869, 109870).
7. Local collections: *Toolse ja Lood* 2022 (186644); *Letipea ja Lood* 2018 (96648); *Virumaa ajalugu: varia* 1988 (104953);
   Rakvere rajoon kodu-uurijate seminar 1967 (259580); *Rakvere 1226–1976* (192657); Lääne-Viru Maavalitsuse aastaraamat 2011–2015 (50179, 50180, 50181, 68985, 68984).
8. Town statistics and town rights: R. Pullat, *Linnad kodanlikus Eestis* (254206); *Virumaa määrused* 1938 (178604); *Linnad ja Alevid* (17 issues with hits);
   *Maaomavalitsus* (24 issues); *Eesti Statistika*; *Riigi Teataja Lisa* (538 issues with hits — company and society notices).
9. Magazines with many Kunda hits, not read: *K. L. Viru Malevlane* (220 issues), *Eesti Loodus* (171), *Eesti Majandus* (141), *Eesti Politseileht* (134),
   *Kaubandus-tööstuskoja Teataja* (246), *Eesti Mets* (85), *Horisont* (58), *Meremees* (49), *Laevandus* (22), *Tööliste Hääl* (18).
10. Pictures in DIGAR, found in the index but **not opened** (so not put into `photos`): "Gruß aus Kunda: Cementfabrik", 1907 (item 6418);
    "[Kunda tsemendivabrik]", 191-? (6431, 6432); "Kunda", 192-? (6411, 6422); "[Kunda]", 193-? (6406). Links: `https://www.digar.ee/arhiiv/et/pildimaterjal/ID`.
11. Not started at all: *Virumaa* (1924 collection), the "Eesti. Maadeteaduslik … kirjeldus" series, archive.org and Google Books
    (German and Russian works on Port-Kunda), Russian address-calendars of Estland province before 1917.
12. The Russian edition of the 1971 booklet (205877) is the same text; skipped.

## Sources named in the 1968 book and worth finding (not opened by me)

- E. Leuthold, manuscript **"Ein Säculum in Port-Kunda 1823–1923"**, Tallinn City Archives (note 5, p. 230).
- Port-Kunda company files: RAKA (now National Archives, Tartu) f. 4396; Clayhills firm f. 4924; Kunda-Malla township f. 3881;
  Kunda town f. 2008; Port-Kunda workers' elders f. 1748; factory inspector f. 206.
- «Perekonnaleht» 1913, no. 47, pp. 388–391 (Kunda life before the war); «Kiir», 2 July 1913 and 1917 (hostels «Põdrakuur», «Tähetorn»);
  «Olevik», 15 July 1897 (first concert in the cement shed); «Virumaa Teataja», 8 Dec 1939.
- K. Koppel, "Mõningaid jooni Kunda tsemenditehase tööliste elust-olust aastatel 1870–1917", *Ajalooalaseid töid*, Tartu 1962, pp. 104–120.
- A. Vassar, *Töölisliikumise esimesed sammud Eestis*, Tallinn 1954, pp. 98–125 (1883 strike, barracks).
- J. Parijõgi, *Jutte*, Tallinn 1958, pp. 39–43 ("Meie küla" = Siberi village).
- A works photo album made in 1933, owned by the works in 1968 (photo credits of the 1968 book).

## Named in the books but outside the 4 km area (not made into entries)

- Aru limestone quarry: two barracks for 90 workers (1913); quarries at Aru and Aluvere.
- Vanamõisa: mine dwellings taken over in 1941; "Vanamõisa concentration camp", whose Jewish and Roma prisoners worked at the works and the Ubja mine in 1943 (1968 book, p. 104).
- Ubja oil-shale mine (1926 in the books; "1920" in the 1940 magazine); Karepa: pioneer camp of 1941 in Girard's summer house.
- Letipea: "former cordon house" seen from the sea (Eesti loots 1927, p. 63). Malla: mill, tower of the settlement house, former township granary given to the Malla fire brigade in 1914.
- The works' pavilion at the Moscow exhibition of 1882 (architect W. Gürtler, St Petersburg).

## Gaps in what was found

- Almost no end dates: the books say what was built, rarely when it went. 61 of 70 entries have fate "unknown".
- No street addresses before 1957 except "maja nr. 5" (1917) and Jaama 9 (museum, 1977).
- No church, chapel, cemetery, railway station, dairy, pharmacy building or inn is described in the items read.
- Photos found are book and magazine plates only (50, all listed with page links). 37 entries have no picture; each says so in `notes`.
- Coordinates: only two are printed in a source (lighthouse and pier end, 1927). The printed position of the leading marks looks like a misprint and was left out.

## Files (outside the repository; this scratch folder may be cleared)

`/tmp/claude-0/s/683972018912/scratchpad/books/`

- `txt/{ID}/pNNNNN.txt` — page texts as given by DIGAR (114 items; complete for 186907, 205876, 134244, 242469; hit pages for the rest).
- `dl/` — page images used for checking (186907 p. 253; 67209 pp. 95–96; poster 74909).
- `search/harvest_kunda.jsonl` — index of all 10,093 DIGAR items matching `Kunda*` (id, type, title, author, year), in relevance order.
- `search/scan_tule.jsonl` — Kunda passages from 102 issues of *Eesti Tuletõrje*, *Linnad ja Alevid*, *Maaomavalitsus*, *Nädal Pildis*, *Tööliste Hääl* (stopped early; only 13 issues gave text).
- `search/obj_{ID}.json` — item data; `digest/` — two reading digests.
- `scripts/` — `digar.py` (search, text, in-item search), `rd.py` (read Kunda passages of one item), `scan.py`/`show.py` (batch),
  `e_works.py`, `e_town.py`, `e_zz_more.py`, `bk.py`, `build.py` (these build `books.json` and check every quote against the page text).
