# Walk into wartime Kunda

A walking map in the style of a treasure hunt. You pick one of 21 wartime places in and around Kunda, Estonia, and get walking directions. On the way today's map turns into the pre-war map, the year counts back, and the route becomes a dashed red line to an X.

It is in English and Russian. The address is https://treasure.vitautas.eu.

The places, English texts and sources come unchanged from the map "Soldiers in wartime Kunda".

## How it is put together

- `public/` is the website. It is plain files, and any web server can show it.
  - `js/places.js` pins, full English texts, sources, and the year each walk ends in
  - `js/stories.js` one short line for every story in both languages, and the full Russian texts
  - `js/text.js` all other words on the page, in both languages
  - `js/tokens.js` the small drawings: map tokens, arrows, the X
  - `js/geo.js` GPS degrees to map metres (Estonian grid, EPSG:3301)
  - `js/routes.js` way finder and turn-by-turn steps. It runs on the phone, so it needs no signal.
  - `js/land.js` yards and fenced ground: is this point inside, does this line cross
  - `js/map.js` draws today's map from shapes and the pre-war map from tiles, inside the torn circle
  - `js/app.js` screens, the walk, position, compass
  - `sw.js` saves everything on the phone. **Raise `V` in it whenever you change any file except the map tiles**, or people keep the old version.
- `worker.js` serves the site on Cloudflare: the page files are packed into it, the pre-war map tiles come from KV storage
- `tools/` makes the map files again from the source data:
  - `python3 tools/fetch_etak.py DATA` downloads today's map (also save the settlement borders layer `ehak:asustusyksuste_piirid` as `DATA/ehak.json`)
  - `node tools/build_now.mjs DATA public` makes `now.json` and `roads.json`
  - `python3 tools/fetch_fences.py FENCES` downloads fences, gates, yards and land plots (no names or addresses are kept)
  - `python3 tools/build_land.py FENCES DATA ROADS public` makes `land.json` and closes the paths that lead through yards. `ROADS` is a copy of `roads.json` as `build_now.mjs` made it, so run this after it.
  - `python3 tools/build_old.py CACHE public` cuts the pre-war map into tiles
- `tests/`
  - `node --test tests/routes.test.mjs` checks positions and routes. `SHOW=toolse-battery node tests/routes.test.mjs` prints the steps to a pin.
  - `node tests/walk.e2e.cjs` walks through the page with a fake GPS. It needs Playwright and `public/` served at `localhost:8123`.

## Putting it online

It runs on Cloudflare as the Worker `treasure`, at treasure.vitautas.eu. The first address, on workers.dev, sends people there. With a token made from the "Edit Cloudflare Workers" template:

    node tools/make_site.mjs
    npx wrangler deploy
    # only when the map tiles changed:
    npx wrangler kv bulk put dist/tiles.json --binding TILES --remote

In a Claude cloud session the token is a network secret, so wrangler needs a dummy `CLOUDFLARE_API_TOKEN`, and `NODE_USE_ENV_PROXY=1`. Cloudflare's plain static assets do not work from there: their upload sends a second token, which the network secret overwrites.

To try the same thing locally, run `npx wrangler kv bulk put dist/tiles.json --binding TILES --local`, then `npx wrangler dev --port 8123`.

## Rules the page follows

- Big roads count as much longer than they are, so walks keep to paths and small roads.
- A walk goes along paths as close to the X as they get. A dotted line shows the rest.
- 12 places are known only roughly. Their X marks the middle of the area, and their token has a broken rim. Nobody has to leave the path there: within 45 m of the X, or at the end of the path, counts as found.
- Walks keep out of house yards, small house plots, work yards and ground that a fence closes in. The state map leaves out fences around homes in built-up areas, and does not mark gates, so every house yard counts as fenced, and a path over a fence line on private land counts as a gate. The page shows this ground with red stripes.
- Other private land is not avoided. In Estonia people may walk there unless it is fenced or marked.
- An X inside a yard or fence: the walk ends on the path outside, and nothing points further in.
- Three places where people were held prisoner or brought for deportation get a quiet ending, with no X and no stamp.
- The pre-war map is not exact to the metre. "Today's map" shows the modern map in the middle of a walk.

## Data

Today's map, paths and pre-war maps: Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), open data. The credit must stay visible on the map. Typefaces: Sofia Sans and Sofia Sans Extra Condensed, SIL Open Font License.

The map cannot know about signs, or about fences and gates that the state map leaves out. The page tells people to turn back there.
