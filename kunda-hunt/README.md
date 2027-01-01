# Walk into wartime Kunda

A walking map in the style of a treasure hunt. You pick one of 38 places in and around Kunda, Estonia, and get walking directions. On the way today's map turns into the pre-war map, the year counts back where a date is known, and the route becomes a dashed red line to an X.

It is in English and Russian. The address is https://treasure.vitautas.eu.

## The WWII archive

[Read it in English](research/README.md) · [Читать по-русски](research/russian.md) · [Open the live timeline](https://treasure.vitautas.eu/#archive)

The archive contains 69 entries. Use a year, subject, evidence type or search term, then open a record for its sources and related walks. The subject filters overlap. A record can describe several years. The **Research** filter isolates nine studies of undated features. Four entries have no location precise enough for a stop. The [location notes](research/stops.md) explain the 16 added landmarks.

- [7 August 1941](https://treasure.vitautas.eu/#archive/west-bridge) links the division diary to the Toolse crossing as a candidate. The [works bridge](https://treasure.vitautas.eu/#archive/works-bridge) is a separate account.
- [Forced labour and remembrance](https://treasure.vitautas.eu/#archive?topic=memory) includes the Taarde family, the cement works, Vanamõisa and the evidence about the camp guards.
- [The railway battery](https://treasure.vitautas.eu/#archive/blucher), [the defences](https://treasure.vitautas.eu/#archive/defences) and [the pits](https://treasure.vitautas.eu/#archive/pits) have separate records. The builders and date of the pits remain unknown.
- [The gallery](https://treasure.vitautas.eu/#photos) includes 11 museum photographs and 11 documents and figures for offline study. [The October 1944 survey](https://treasure.vitautas.eu/#photos/1944) links to 20 individual originals in the Estonian National Archives. [Credits and captions](research/pictures.md) accompany both sets.
- Compare [1942](https://treasure.vitautas.eu/#map-1942) and [1944](https://treasure.vitautas.eu/#map-1944) with the modern map. Four [registered extracts](research/sheets.md) cover parts of the area. A slider controls opacity. The app shows a year in a stop’s story only when the pin falls within a scan. These are historical references. The route and restrictions always come from modern data.
- The [research library](https://treasure.vitautas.eu/#maps) links the source studies, measurements, field atlas and original archive records. Online links need a connection. Map views, the two languages, saved visits and archive text remain on the device.

## Woodland surveys

The original place list comes from “Soldiers in wartime Kunda”. The **Woods** filter brings up the two undated Ojaküla sites. Select [Northern pits](https://treasure.vitautas.eu/#ojakyla-camp) or [Southern pits](https://treasure.vitautas.eu/#ojakyla-south) and choose **View scans**. Both walks end on forest tracks. The old northern identifier keeps previous visits and walks intact. No wartime date is assigned to these features.

[Research, sources and offline field atlas](https://github.com/MisterBottom-png/channel4/tree/claude/funny-mayer-ndx5lw/kunda-lost-buildings/research/woodland/investigation)

The two field maps compare 2019 and 2021 LiDAR against 2014 and 2025 orthophotos. The measurement readout always refers to 2021, rounded to 0.1 m. These woodland layers use data from Maa- ja Ruumiamet. The 16 main features and 13 narrower or additional forms are observations. Their use remains uncertain. The striped parcel containing G is private. The overlays do not give permission to enter, collect finds or dig.

## How it is put together

- `public/` is the website. It is plain files, and any web server can show it.
  - `js/places.js` pins, full English texts, sources, and the year each walk ends in
  - `js/stories.js` one short line for every story in both languages, and the full Russian texts
  - `js/chronicle.js` and `js/war-sources.js` hold dated records, interpretations, uncertainties and citations.
  - `js/war-stops.js` builds walks from those same entries. `js/archive.js` handles filters, deep links, gallery and library.
  - `js/edition.js` and `js/sheets.js` align the four scans and test which sheets contain a given stop.
  - `js/exhibits.js` and `js/museum.js` link original titles, dates, source identifiers and credits to images.
  - `js/text.js` contains bilingual walking controls and directions.
  - `js/tokens.js` the small drawings: map tokens, arrows, the X
  - `js/geo.js` GPS degrees to map metres (Estonian grid, EPSG:3301)
  - `js/routes.js` way finder and turn-by-turn steps. It runs on the phone, so it needs no signal.
  - `js/land.js` yards and fenced ground: is this point inside, does this line cross
  - `js/woodland.js` and `js/plates.js` draw the two field maps and their labels
  - `js/map.js` draws today's map from shapes and the pre-war map from tiles, inside the torn circle
  - `js/app.js` screens, the walk, position, compass
  - `sw.js` saves everything on the phone. **Raise `V` in it whenever you change any file except the map tiles**, or people keep the old version.
- `worker.js` serves the versioned page files through its ASSETS binding and the pre-war tiles through TILES in KV storage
- `tools/` makes the map files again from the source data:
  - `node tools/research_index.mjs` rebuilds the two GitHub editions and the gallery index. Run it with `--check` to verify they match the app.
  - `python3 tools/wwii_media.py /path/to/museum /path/to/woodland` uses ImageMagick, the 11 original JPEGs named by key in [museum.csv](research/museum.csv) and the [research branch](https://github.com/MisterBottom-png/channel4/tree/claude/funny-mayer-ndx5lw/kunda-lost-buildings/research/woodland). It verifies museum checksums before conversion. See [the sheet instructions](research/sheets.md) for GDAL, NumPy and pyproj.
  - `python3 tools/woodland.py /path/to/investigation` regenerates the woodland layers from the research branch with Pillow. Keep label positions in `js/woodland.js` in sync if the bounds change.
  - `python3 tools/fetch_etak.py DATA` downloads today's map (also save the settlement borders layer `ehak:asustusyksuste_piirid` as `DATA/ehak.json`)
  - `node tools/build_now.mjs DATA public` makes `now.json` and `roads.json`
  - `python3 tools/fetch_fences.py FENCES` downloads fences, gates, yards and land plots (no names or addresses are kept)
  - `python3 tools/build_land.py FENCES DATA ROADS public` makes `land.json` and closes the paths that lead through yards. `ROADS` is a copy of `roads.json` as `build_now.mjs` made it, so run this after it.
  - `python3 tools/build_old.py CACHE public` cuts the pre-war map into tiles
- `tests/`
  - `node --test tests/archive.test.mjs` checks the records, bilingual numbers, archive references, media, sheet coverage and distinction between flights and pit dates.
  - `node tests/archive.e2e.cjs` checks navigation, search, filters, map fading, the viewer and offline access in Playwright. It uses the same server as the walking tests.
  - `node --test tests/routes.test.mjs` checks positions and routes. `SHOW=toolse-battery node tests/routes.test.mjs` prints the steps to a pin.
  - `node tools/make_site.mjs && node --test tests/worker.test.mjs` checks the asset URLs, cache policy, redirects and tile routing.
  - `node tests/walk.e2e.cjs` walks through the page with a fake GPS. `node tests/woodland.e2e.cjs` checks both languages, narrow screens, offline use, registered measurements and saved progress. Serve `public/` at `localhost:8123` and install Playwright. Set `CHROMIUM_PATH` to use an existing browser executable.

## Putting it online

It runs on Cloudflare as the Worker `treasure`, at treasure.vitautas.eu. The first address, on workers.dev, sends people there. With a token made from the "Edit Cloudflare Workers" template:

    node tools/make_site.mjs
    npx wrangler deploy
    # only when the map tiles changed:
    npx wrangler kv bulk put dist/tiles.json --binding TILES --remote

The build writes a public URL table with ETags and content-addressed binaries under `dist/assets/`. The Worker always runs first. This keeps the original response headers and allows the page and its offline scans to deploy together. The separate `dist/tiles.json` never ships with the page.

To try the same thing locally, run `npx wrangler kv bulk put dist/tiles.json --binding TILES --local`, then `npx wrangler dev --port 8123`.

## Rules the page follows

- Big roads count as much longer than they are, so walks keep to paths and small roads.
- Walks use the current path network. The 16 new stops are viewpoints. A walk finishes on the mapped path even if the historical landmark is beyond it. Other walks may include a final approach shown with a dotted line.
- 16 stops are approximate areas. Their X marks the middle of the area, and their token has a broken rim. Nobody has to leave the path there: within 45 m of the X, or at the end of the path, counts as found.
- Walks keep out of house yards, small house plots, work yards and ground that a fence closes in. The state map leaves out fences around homes in built-up areas, and does not mark gates, so every house yard counts as fenced, and a path over a fence line on private land counts as a gate. The page shows this ground with red stripes.
- Other private land is not avoided. In Estonia people may walk there unless it is fenced or marked.
- An X inside a yard or fence: the walk ends on the path outside, and nothing points further in.
- Five stops associated with detention, deportation or remembrance have a quiet ending with no X or stamp.
- The pre-war map is not exact to the metre. "Today's map" shows the modern map in the middle of a walk.

## Data

Today's map, paths and pre-war maps: Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), open data. The credit must stay visible on the map. Typefaces: Sofia Sans and Sofia Sans Extra Condensed, SIL Open Font License.

The map cannot know about signs, or about fences and gates that the state map leaves out. The page tells people to turn back there.
