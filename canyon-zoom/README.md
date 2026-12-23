# Canyon zoom

A web page where you cut your way into a carved picture of a canyon. Drag with the mouse or a finger and the knife takes off shavings; go over a cut again and it breaks through. Under the wood is the same picture again, spot for spot, but alive: at sunset, frozen, under the sea, on fire or drawn in light, a different one each round. When the hole is big enough you are pulled in, the rest of the wood turns too, the picture gives way to a big real canyon, the shavings come alive around you, and from there you scroll down the river. Scrolling or pressing keys at the picture also cuts it open, slowly. The sun goes down on the way to a giant stone ring, and the haze behind it clears. You fly through the ring into the same land you saw from the river: mossy islands floating over a mirror lake, the Milky Way and a ringed planet, jellyfish, and lotus flowers that open as you come near. The next carving hangs in the middle of it, in the colours of the world behind it. Reaching it starts the next round.

There are five rounds, each in another world. What you cut open on the way comes with you through the stone ring. Leave it, and it stays away. Every round has one big moment in the dark, and just before it everything goes quiet for a few seconds.

1. **Sunset**: the one described above. A giant lotus rises out of the lake, opens as you come near, and lets out a stream of lights.
2. **Frozen**: ice runs down the canyon ahead of you, the river is solid, and the way leads through an ice cave full of icicles. A whale swims under the ice: cut along the ring to free it, and it jumps out of the lake later and swims over you. If you don't, the lake stays still.
3. **Under the sea**: the water rises over your eyes and you dive into a deep, dark trench. Cut the giant clam open and its pearl floats ahead of you and lights the deep all the way to the next carving. Without it the deep is dark. Coral, kelp, shoals of fish, and three whales passing over you.
4. **Fire**: the paper burns, the river is lava, and it carries you right past a volcano. Cut the glowing crack and lava pours out of the rock. Then the sun is hidden behind the moon, and if you let the lava out a dragon comes flying in from far away, circles above the stone ring, and swoops down breathing fire once you are through.
5. **Light**: black six-sided pillars with neon edges stand under a full moon, and the rings you fly through play a tune. Draw in the air and the line stays there, glowing. A few groups of pillars already stand in the lake. In the dark a whole city of them shoots up, and what you drew hangs in the sky above it.

After round five comes one last carving: all five of your holes, one inside the other, each with your own view of its world. You can save it as a picture or copy a link. Whoever opens the link flies through your holes: the knife follows the edge you cut, and what you set free and drew is there too. The whole journey is in the link itself (`#c-` and a few hundred letters), nothing is stored anywhere.

The knife stays with you: hold the mouse and draw, or draw sideways with a finger, and you cut whatever is there. Up and down still scrolls on a phone, except when you start on something that waits to be cut. In round 1 there is water behind a glowing crack in the cliff. Nothing has to be cut to go on, but the whale, the pearl and the dragon only come along if you do.

Everything answers to a tap or click: flowers and jellyfish light up and play a note, the whale sings, the dragon roars, water makes rings, ice cracks, and paper butterflies fly up from the rock.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves. `RING` is where day turns into night and `END` is where the next carving begins; `sound.js` uses the same two numbers, so change both. `ROUNDS` lists the rounds: the name, the number of whales and what falls from the sky. Every shader is built once per round with `WORLD` set to its number (0 to 4); `mat` makes them and `warm` prepares the next round in advance. `touch` decides what a tap does. The sheets' colours are in the `vL.z>2.25` part of `rockFS`. Where they give way to rock is baked into `way0.json` to `way4.json`.
- Loading, also in `main.js` (`start`): the picture comes first and is shown at once (`buildPicture`). You can already cut it while the canyon loads (`buildCanyon`); until that is done only light shows through the hole. What lives in rounds 2 to 5 is only fetched and built while the round before it is running (`warm`, `prepare`, and `make` in `worlds.js`). Phones take the pictures in `SMALL` from `data/s`. `due` is how many bytes the loading bar expects: change it if the files change.
- Keeping it fast, also in `main.js`: `adapt` lowers the sharpness if a device can't keep up and raises it again when it can. The canyon is drawn in pieces of about ten metres, near ones first. The mirror in the water uses the light version of the shapes (`twin`, `uLite`). Near the stone ring the canyon is drawn first, so the land behind it only costs what the rock leaves open.
- Light versions of the shapes: the mirror draws them on every device, phones also use them for what is far away (`FARTHER` in `main.js` for the canyon, `dress` for the scans, `isles` in `night.js`). `twin` swaps them. `data/light.json` holds the ones for the scans and the islands; `tools/light.mjs` makes that file.
- Never throw pixels away (`discard`) in a shader for rock or anything else big and solid: a phone then can't skip what is hidden behind it. What lies under the water is kept out of the mirror by `reflect`, which lays the near side of the mirror's view along the water.
- `rest.js`: the next round is built while you ride through the one before, in bites of a few milliseconds. Anything slow that is added to the building should `await rest()` in its loop, or the ride freezes.
- Add `#fps` to the address to see how well a device keeps up: pictures a second, the longest wait between two, the sharpness, and the graphics chip.
- The canyon and the land behind the stone ring, also in `main.js`: two scenes, one place. `shift` says how far apart their numbers are. From 128 m on both are drawn into the same picture (`joined` in `frame`), and `behind` clears the haze, the canyon's far mountains and its water beyond the ring. If you change `path` in `night.js` near the ring, the height is fitted by `placeNight`.
- One sky from start to end: both sides of the ring use the same sky shader (`skyFS` in `main.js`), which goes from day to night with `uDark`. In `looks.js`, `heaven` draws the planet, moon and stars of round 1 and `hills` the mountains on the horizon. The rough mountains around the canyon show only in the round of light; in the other rounds `uSink` lowers the canyon's last rocks into the lake and `uMeet` sets how gradually the river turns into the lake.
- `carve.js`: the wood. A small map holds how deep each spot is cut (`cut` writes it, `up` finds pieces that have come loose and drops them), and `WOOD` draws the grooves, the layers and the torn edge from it. `KNIFE` is how wide a cut is and `ENOUGH` how much must be open before you are pulled in. The shavings are here too, and what they turn into in each round. In `main.js`, `enterWood` moves you from the picture into the ride (`phase`: wood, pull, ride), and `wallFS` is the dark wall around the picture: it slides out of view as you fly in (`RIMZ`), with light from the picture falling on it (`SPILL`).
- `alive.js`: the picture come to life. `live` turns each spot of the picture into rock, water, sky or bushes for this round (`data/alive.webp` says which is which), and `giveWay` lets the big world take over while you fly in.
  `FACE` is the picture before each round: `face` gives it the colours of the world behind it and carves in what lives there (`uFace` says which one, `data/shapes.webp` holds the outlines).
- `end.js`: the last carving. `VIEW` says how many metres into each round its view is kept (`snap`), `set` stacks the holes and `show` opens them one after the other. In `main.js`, `theEnd`, `atEnd` and `again` run it, `photo` makes the picture to save.
- `link.js`: squeezes a journey into a link (`pack`) and reads it back (`unpack`, which gives null for a broken link). If you change how it is written, old links stop working. `guide` in `carve.js` makes the knife follow someone else's hole.
- `blade.js`: the knife during the ride. `extend` draws a cut and `cutFS` is what it looks like in each round. `read` finds the spot under the pointer from the depth of the picture on the screen. `T` holds the big thing to cut in each round: where its crack runs (`pts`), from where to where you can cut it (`range`, in metres), what the hint says (`say`), and what happens after (`open`, then `move`). `cuts` in `scene.json` says where water and lava come out of the rock.
- `real.js`: what makes the rounds look like a photograph. `SUNLIT` is how the low sun and the sky light a surface there: warm sun, blue shade, measured from a photographed sunset. In `main.js`, `lens` lets very bright colours turn white, as in a camera, but never in front of the wood.
- Scans, also in `real.js`: `build` places them. Slabs of cliff go on the walls (never over the roof of a cave, and never near `avoid`), boulders and stones where the river meets the rock. The edges of a slab are bent back into the wall (`uSlab`). Each shape is drawn once for every 24 metres. Rounds 2 to 5 use the same shapes: `REAL` in `main.js` says what each gets (`heaps`: drifts of snow or sand, `loose`: stones on the bottom, `lip`: stones and sand along the edge where the sea floor drops off, `weeds`: plants along the walls, `trees`: real bushes instead of the flat ones near the way, `arch`: stones packed along the small arch under the sea). What they are made of there is up to `coat` (rock), `heap` (drifts) and `leafy` (bushes) in `looks.js`.
- `falls.js`: the waterfalls. `pour` in `main.js` hangs them: water in the first round, lava (`LAVA`) in round 4, water in neon light (`NEON`) in round 5. `freeze` makes the frozen ones of round 2. `front` finds how far forward the rock comes, `drape` lays one sheet of water over it: it clings, falls free below edges, parts around bumps and turns white where it lands (`hit`), with a thinner sheet of spray in front. In `main.js`, `uFoot` is the churned water (or the hot pool) where they land, `sheet` puts a fall together with its mist and the drops it throws up (`DROPVS`), `stream` hangs the one you cut open yourself in rounds 1 and 4 (`uPour` is how far down it has come), and the rock beside them is wet, wider towards the foot (`uFall` in `rockFS`).
- `shore.js`: a map of where rock stands in the river, made once for rounds 1 and 4 by looking at the canyon from straight above. It says how far it is to the nearest rock, whether a rock up the river sends its wake here, and which way and how fast the current runs. `waterFS` draws the foam, the small waves round the boulders and the current from it. The lava uses it to set hard along the banks.
- Lava: its colour always comes from how hot a spot is (`ember` in `looks.js`). In the river (`ground`, round 4) the middle moves as one piece under a crust of plates, some smooth with folds, some rough. It is torn open between the middle and the cold banks and behind boulders, and now and then a plate sinks and a new skin grows. Where it falls (`LAVA` in `falls.js`) it creeps over ledges in folds and is drawn out into strands, with a cooled rim on both sides. The air over it trembles (`outFS`).
- `rocks.js`: the rock towers in the bay around the stone ring. Move, add or resize them in `LEFT` and `RIGHT`. `fall` finds where water runs down one.
- `looks.js`: what the sky, air, rock and water look like in rounds 2 to 5, and the rock of the islands in round 1. `rounded` keeps suns and moons round near the edge of a wide screen. `uGem` is the light of the pearl. `gGrit` and `gLean` add the fine detail of a rock photo to each round's own rock, and `neon` is the glow of all the neon round about in round 5. `SETS` in `main.js` lists the photographed materials each round wears; `fetchSet` loads the next round's while you are still in this one.
- `worlds.js`: the things that live there: icicles, frozen waterfalls, slabs of ice, fir trees, crystals, corals, kelp, fish, manta rays, flames, lanterns, the dragon, the rings. `fly` is the dragon's own clock: it moves with time, not with scrolling, and only hurries a little to be in time for you. `spring` makes running water start in a cleft below the top of the rock, `cascade` shapes plain running water that leaps from ledge to ledge (`tiers`), where nothing is draped over real rock.
- `beasts.js`: reads the models of the dragon and the whale, and moves and colours the dragon. Its body bends along `NS` points, `GAP` apart.
- `night.js`: the night world. `ISLES` places the islands, `FALLS` the waterfalls, `path` is the way the camera flies, and `JUMP`, `SEA` and `COIL` are the ways of the whale, the whales under the sea and the dragon's swoop. `BREACH` is when the big moment of a round begins and `QUIET` when it goes quiet before it (`hush`). `free` says whether what you cut open came along. `lotusVS(true)` is the giant lotus, `pillarVS` the pillars, `lines` hangs your drawing in the sky. `POD` places the extra whales.
- Shadows, all in `main.js`. There are three kinds:
  - The canyon's own: `castStill` draws rock and trees once at the start of each round, from where `FROM` says that round's light is. `shade(p)` in the shaders reads them: sharp close to what throws the shadow, soft far away.
  - Live ones: `cast` (or `throws` in `worlds.js`) makes a thing throw a shadow. `castLive` draws all of them for every picture into the strip above the canyon's own shadows, and `live(p)` reads them.
  - Close ones, where things touch and in every fold: `closeFS` works them out from how far away each spot in the picture is, at half size, `softFS` smooths them and the last pass lays them over the picture. `TINT` sets their colour and strength for each round.
  - Phones look up each soft shadow fewer times (`TAPS`, `LOOK`), and draw the live ones for every other picture.
  - The light under the sea is written down twice: `SEALIGHT` in `main.js` and `SEA` in `looks.js`. Change both.
- Under the sea, in `looks.js`: `mood` is the colour of the water, `roof` the waves seen from below, `shafts` the sunbeams and `net` the moving light on the sand. The bubbles are in `weatherVS` in `night.js`.
- `sound.js`: the sound, off until someone taps the button. `mix` sets how loud each sound is along the ride.
  - Sounds with a place: `spot` makes one come from somewhere (left or right, quieter, duller and with more echo when far away) and follows it while it moves. In `main.js`, `from` turns a spot in the world into right, up and back as the camera sees it, and `pouring` lists the falling water, lava or neon water around you. `source` in `night.js` says where the whale, the dragon and the lotus are.
  - `OWN` is the recording that belongs to one round only. It is loaded during the round before and thrown away afterwards.
  - `ROOMS` is the echo of each place: canyon, ice cave, sea, fire, light and the open lake.
  - `low` is for the deepest tones. A phone can't play those, so it adds overtones and the ear fills in the rest.
  - `note`, `splash`, `whale`, `crack`, `roar`, `flame` and `snap` are sounds that play once, `carve` is the knife in the wood, `bits` and `birds` are the small ones that come now and then, never twice the same.
  - `buzz` shakes the phone a little at the biggest moments (Android only, and not with reduced motion).
- `data/river`, `lake`, `falls`, `wind`, `paper`, `chimes` (`.mp3`): the looping sounds of the whole ride. `pour`: a waterfall close by
- `data/singing`, `deep`, `lava`, `hum` (`.mp3`): the looping sounds of rounds 2 to 5
- `data/whale.mp3`: three pieces of a humpback whale's song (`SONGS` in `sound.js` says where each begins). `birds`: swifts, played in short pieces. `drips`: seven drops in a cave
- `data/music.mp3`: the soft guitar music
- `data/L0.webp` to `L4.webp`: the picture, cut into depth layers
- `data/shapes.webp`: the outlines of a whale, a dragon and some fish, carved into the pictures. Drawn from the same models and photos the rounds use. Grey 127 is the edge, brighter is inside.
- `data/layers.json`: how deep each spot of the picture lies
- `data/way0.json` to `way4.json`: the land of each round, with its light already baked in: rock, trees, how deep the river is and where it flows (`bed`). Every piece has its triangles twice, in full and light. `cells` says where each piece starts, how many it has, and its middle and size. `landOf` in `main.js` loads one, `buildLand` builds it.
- `data/scene.json`: what the rounds share, and `ways`: the line you fly in each round, one number every 2 m from 10 m before the start (`c` middle, `w` half the width, `h` how high you fly, `f` the ground).
- `data/night.json`: the shapes of the islands
- `data/dragon.json`, `whale.json`: the two models. Both were prepared in Blender: the dragon got bones, was straightened from sitting to flying, its mouth was cut open and given teeth, and it went from 800,000 triangles to 61,000 with the fine scales baked into `dragonN.webp`; the whale was straightened and its flippers spread.
- `data/dragon`, `dragonN`, `whale`, `whaleN` (`.webp`): their skins and the bumps in them
- `data/isle`, `moss`, `ice`, `snow`, `reef`, `sand`, `lava`, `burnt` (`.webp`): the materials of the rounds. The ones ending in `N` hold the bumps: red and green say which way the surface leans, blue how open it is.
- `data/skyIce`, `skyStorm`, `stars`, `moon`, `jupiter` (`.webp`): the skies. The first three cover 4 radians across and 1.5 up from the horizon.
- `data/volcano.webp`: a mountain worn down by simulated rain, made for this page. Top half: light from the sky, light from the side, where the mountain is. Bottom half: heat of the lava, how far it has run, its glow on the rock. `volcano` in `looks.js` turns it into the moving picture and adds the ash, the lightning and the fountain.
- `data/coral.webp`, `coralN.webp`: eight scanned corals, their colour and which way their surface points
- `data/fish.webp`: four fish, cut out of photos
- `data/sea.json`: the shapes of the corals (one with detail, one light for far away) and how thick the fish are
- `data/real.json`: the shapes of the scanned cliffs, boulders and stones, made much lighter. `data/real.webp` and `realN.webp` are their skins on one sheet: colours, and bumps with how open each spot is in blue
- `data/light.json`: light versions of the scanned shapes and the islands: only the triangles, they use the points of the full ones
- `data/leaf.webp`: the leaves and twigs of the two scanned bushes (their shapes are in `real.json`). They stand on ledges close to the way; far off the flat ones from `trees.webp` are enough
- `data/fir.webp`: two snowy fir trees, drawn from a scanned tree
- `data/s/`: smaller versions of the big pictures, for phones
- the other files in `data/`: rock, pebble, sky, water and tree images

## Credits

Rock scans, rock and pebble textures, trees and sky: Poly Haven (CC0). Water ripples and 3D library: three.js (MIT).

Materials of the rounds:

- Poly Haven (CC0), scans for the first round: namaqualand_cliff_01, namaqualand_cliff_02, namaqualand_boulder_02, namaqualand_boulder_03, namaqualand_boulder_04, namaqualand_boulder_06, namaqualand_rocks_01, namaqualand_stones_01
- Poly Haven (CC0), bushes for the first round: searsia_lucida, wild_rooibos_bush
- Poly Haven (CC0): aerial_rocks_02, aerial_grass_rock, snow_02, coral_mud_01, sand_03, fir_sapling_medium, and the skies rocky_ridge_puresky and approaching_storm
- ambientCG (CC0): Ice003, Lava001, Rock030
- Smithsonian Open Access (CC0), 3D scans from the National Museum of Natural History: Acropora palmata (USNM 3968), Madrepora cytherea (USNM 229), Pseudodiploria strigosa (USNM 1137708), Pocillopora meandrina (USNM 89696), Pocillopora damicornis (USNM 46926), Leptoseris gardineri (USNM 93447), Porites compressa divaricans, Madrepora formosa (USNM 292)
- iNaturalist (CC0) fish photos: Lutjanus kasmira (photos/537379969), Chaetodon auriga (photos/638004925), Abudefduf vaigiensis (photos/479258042), Caranx melampygus (photos/608831849)
- NASA: the moon (LROC color map, NASA's Scientific Visualization Studio), the Milky Way (Deep Star Maps 2020, NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC) and Jupiter (PIA07782, NASA/JPL/Space Science Institute)

Models:

- Dragon: Red Dragon, grab3d.com (CC0)
- Whale: Humpback Whale, mint.gg (CC0)

Sounds, trimmed, cleaned and looped. From Freesound (CC0):

- River: Ambiance_River_Flow_Medium_Loop_Stereo, Nox_Sound (479322)
- Waterfalls: Ambiance_Waterfall_Big_Skogafoss_Far_Loop_Stereo_02, Nox_Sound (690223)
- Lake: Water lapping at shore on McClintock Bay, SoundsLikeYukon (758708)
- Wind: Wind blowing into some cactus spine, Freesound 156414
- Birds: Isolated Swift Calls, Kinoton (478455)
- Paper: Paper Flutter, mickdow (320913)
- Glass chimes: Glass Wind Chimes Jangling in a Soft Breeze, bassimat (867567)
- Music: Ambient Meditative Guitar Glowin Soundscape, bassimat (880102)
- Crackle in the lava: kilauea-lava-01, e__ (172630)

Public domain:

- Whale: humpback whale recorded in Alaska, NOAA Pacific Marine Environmental Laboratory, Acoustics Program (akhumphi1x)
- Singing ice: Yellowstone Lake Sings, National Park Service / Jennifer Jerrett
- Bubbling lava: Fountain Paint Pot, a mud pot in Yellowstone, slowed down, National Park Service / Jennifer Jerrett
- Under the sea: Galatas, Crete, underwater, alas23/sala (archive.org, aporee_44518_50613)
- Waterfall close by: Siklawica waterfall, Zakopane, alas23/sala (archive.org, aporee_70170_81768)
- Drips: a lava cave in Takapuna, Auckland, eleanor.l.cooper (archive.org, aporee_51675_58977)
- Electric hum: transformer house in Weißwasser, Peter Cusack (archive.org, aporee_33854_38945)
