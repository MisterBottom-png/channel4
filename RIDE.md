# Sundrift 3.3 • Riding the music

[Play online](https://sundrift.vitautas.eu/) · [Controls and offline play](README.md) · [Earlier handling](UPDATES.md)

**Try Afterglow first.** Hold downhill, release in the dip and dive again as the board starts to fall. Look for the gold beacon above the wave near 15 seconds. Hold through the dip, then release on the up arrow. On the way down, aim for the sloping water.

![Sol holds on the marked slope, releases on the up arrow and lifts off in Afterglow](reports/ride/crest33.webp)

## Reading the next wave

The 3.1 camera sits closer to the rider and looks farther along the wave. The board stays near the left third of the screen. On a marked liftoff the camera eases back toward the rider, then opens the view of the landing again. Reduced motion keeps the lens steady. The beacon sits above the moving crest. As you reach it, the symbol clears the helmet and stays the same size until you take off or miss the window.

| Beacon | Action |
| --- | --- |
| Two down chevrons | Keep holding past the valley. The inner ring fills as you climb. |
| Up arrow on solid gold | Let go now. The board is charged and the release window is open. |
| Checkmark | The release was accepted before the peak. Stay loose as the wave launches you. |

The arrow and **Release!** share the same signal. The change in shape works with reduced motion and requires no flashing. A release at or after the peak launches immediately, so you may never see a checkmark.

The crest under the board bends out to sea and rolls toward the camera. One water surface carries the sky reflection, wind ripples, travelling swell and breaking foam across the riding line. A narrow band of shaded water makes the bright contact edge visible against the reflected sun. Diamonds have dark edges and fade at the board’s nose. The gold section marks a liftoff opportunity. No camera movement or extra ripple changes the collision surface, timing or scoring.

In 3.3, a 256 × 256 crop of the live rider provides a light and dark outline around the whole silhouette, including the moving scarf. The camera, showroom and scoring rules stay the same. [Compare the day and night views](https://github.com/MisterBottom-png/channel4/blob/sundrift/footage/3.3/Sundrift-Visibility.jpg). In four 832 × 468 WebGL captures with Nyx, the outline added 20 draw calls and 34,760 triangles per frame. These counts include the silhouette pass. They do not measure phone frame rate.

For a level view at rest, the distance you can see along the riding line increases from about 37 to 57 metres at 16∶9 and from 20 to 30 metres at 412 × 851. Those are model measurements through the focus plane. Speed, height, pitch and waves change the visible distance during a ride. [Camera tests](tests/camera.test.ts) project the rider, showroom and visible water through Three.js across ten aspect ratios.

## Seven horizons

In each song, the islands nearest the board move past first. Behind them sit two rows of foothills, drifting mist and a much larger landmark anchored in its own mountain range. High clouds and the planets cross the view more slowly. Both the main view and the water reflection see the same landmark geometry. The closer islands, riding surface and camera are unchanged from 3.1.

| Music | Coast | What to look for |
| --- | --- | --- |
| Afterglow | Coral Strait | The **Meridian** orbital arch spans the setting sun. Release from the gold ramp near 0:15 and watch the light travel along its trusses. |
| Paper Skies | Bloom Gardens | At dawn **The Everflower** spreads its crown over the cliffs. Watch the canopy lift and the lights shine through the leaves. |
| Iron Tide | Ember Reaches | A black sun hangs over **The Crucible**. Bass and strong arrivals stir up embers above its lava channels. |
| Void Signal | Frost Drift | A low moon shines through **The Blue Vault**. Look up from its fractured ice to see the melody traced in the aurora. |
| Neon Current | Violet Spire | Elevated rings climb **The Zenith** opposite a ringed planet. Light spreads along its bridges as the music builds. |
| Wild Horizon | Copper Heights | Twin suns light **The Wind Harp**. Each sail catches a different part of the spectrum and bows between the masts. |
| Canopy | Tidal Shallows | **Pearl Cathedral** rises out of a moonlit reef. Sparks of light follow the spiral of its shell and reach out through the coral. |

The first six songs are built in. To see the reef, download the original [Canopy waltz](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/tests/holdout/canopy.mp3) or use `tests/holdout/canopy.mp3` from the source. Pick **Start ride → Music library → Load your music** and open the MP3. The game treats this file exactly like an import.

[See all seven horizons](reports/ride/worlds32.webp) · [Watch the seven rides](https://github.com/MisterBottom-png/channel4/tree/sundrift/footage/3.2) · [Download the interactive comparison](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.2/Sundrift-Worlds.html)

### Hearing a section return

Listen to **Paper Skies** at 0:30 and again at 1:10. The view returns to the same face of the tree. Look for a similar return on **Void Signal** at 0:56 and on **Neon Current** near 0:54 and 1:02. The game groups related passages by their sound, so these repeats can include an instrumental phrase or a verse. There is no fixed chorus timer.

A song’s spectrum and rhythmic profile determine its coast. Its musical fingerprint and the shape of its passages vary the structure, ridges and path around it. The game plans a direction, distance, turn, light and colour at each section entrance. Repeated motifs share these values. The view eases between them on the song clock. Strong arrivals and liftoffs change the glow and sky, and the foreground continues to scroll during a reprise. In reduced motion the view moves about a fifth as far. Planets hold their positions relative to the horizon, fast effects subside and the song still changes the lighting. Portrait layouts leave room for the score and waveform.

### What stayed the same

The [capture log](reports/ride/horizons.json) compares 3.1 and 3.2 with the same reference controls at 6.32 and 15.87 seconds on each of seven recordings. The two viewports were 392 × 850 and 864 × 486. All 28 pairs agreed on rider and board screen positions, timing mode, speed, score, momentum, contact, dive and liftoff. All seven courses passed preflight. The median change across the 28 pairs was four additional draw calls including reflections. These are controlled WebGL captures. Actual frame rates depend on the device.

The [horizon tests](tests/horizon.test.ts) check that every landmark has depth, remains within the mesh budget and reappears consistently after a seek or a repeated section. [The developer map](README.md#developer-view) identifies the landmark and sky. Its JSON export includes the planned views under `world.horizon`.

## How the ride changes

- **Speed.** Each passage has a current. Bass, energy, note density and the local tempo determine its pace. A clean line, good releases and well-timed boosts build momentum. Holding into an ordinary uphill slows you down. The gold ramp and its flight protect your momentum. The blue strip under the speedometer shows how much you’re carrying.
- **Waves.** The game plans the whole course before the ride. Strong accents, changes in the melody and returning phrases shape the long glides, linked slopes and steeper approaches. Quiet or spacious passages have room to coast. The same crest schedule applies at every skill level. You travel farther at speed as the moving current stretches the route. The water and the shoreline move with you.
- **Timing.** Crests and valleys have separate jobs. The crest stays with its musical event. The simulation also measures when the board actually reaches the bottom. Where a beat is reliable, the planner can shift the valley within safe slope limits and verify the whole course again. In free timing, a precise release follows the water. Use a charged mint bolt whenever it feels right.
- **Liftoff.** Holding or doing nothing for an entire song cannot earn one. After loading the board on a gold ramp, release from 240 ms before the marker to 210 ms after. An early valid release waits for the music. A late valid release takes off immediately. Missing the window leaves a regular wave. Steer in flight with the same dive control.
- **Coastline.** A song keeps one family of landforms. Pitch changes, energy, texture and attacks shape the ridges, gaps, water and falls. Where a refrain returns, its headland can reappear with the same silhouette. The aurora draws an evolving 32-point curve from the melody and energy on either side of the current time. Spectrum bands animate the falls. The camera, flying plumes, wake and waves share the ride clock. Reduced motion keeps the marker and scoring cues, with a calmer camera and lighting.

| Paper Skies | Iron Tide | Neon Current |
| --- | --- | --- |
| ![Bloom Gardens](assets/scene-1.webp) | ![Ember Reaches](assets/scene-2.webp) | ![Violet Spire](assets/scene-4.webp) |

## What earns points

Each clean landing and each liftoff adds one link. Every third link raises the multiplier by one up to 6×. A rough landing resets the streak. A flight keeps the streak and the multiplier active.

| Category | Points before the multiplier |
| --- | --- |
| Landings | 135 for smooth or 225 for perfect, plus up to 55 for the line |
| Releases | Up to 170 for releasing a loaded board in the valley |
| Speed | Up to 110 for carrying speed through the wave |
| Rhythm and boosts | Up to 95 for a precise musical release. A boost adds 215, 145 or 80 for Perfect, Great or Good. A Flow boost adds 145. |
| Liftoff | 705–950 for taking off at a marked crest |
| Airtime | 14 every completed tenth of a second of liftoff |
| Lift landings | 265 for smooth or 405 for perfect, on top of normal landing and speed points |

A normal wave pays up to 655 base points. A successful takeoff pays more even before the first airtime tick. A rough return keeps the points already earned. The flight counter includes the takeoff, airtime and return bonus. The smaller landing callout shows the separate ordinary contact points. The end screen sums all seven categories once. Earlier best scores remain available under **How you scored** and use a separate record.

With **Review your ride → Inspect events → Liftoffs**, compare the signed release error, takeoff award, flight duration, airtime points and return bonus for each marker. A passed marker has no flight. The standalone viewer also reads earlier version 3 and 4 exports.

## Measured differences

The same six recordings were decoded to stereo 48 kHz PCM. Both runs use the shipped analyzer, cached activations, course planner and 120 Hz physics of the corresponding version. The analyzer and activations were unchanged in this update. [Before](reports/ride/before.json) uses [2.3](https://github.com/MisterBottom-png/channel4/tree/3916d74dc97e4bf9b7b2881339f96a2bfaffcfc3). [After](reports/ride/after.json) uses 3.0. These are controlled simulations with no boosts. They measure playability and timing against the detected music. They do not measure human timing, speaker latency or beat detection accuracy.

Coasting uses no input. The reference rider decides at 60 Hz, dives on the descent and releases in the valley, except for 3.0's marked ramps. Mean speed uses integrated travel divided by elapsed time. Interval change measures how much the time between complete crests varies from one wave to the next. The press counts describe this controller. Players can skip waves.

| Song | 2.3 km/h coast / reference | 3.0 km/h coast / reference | Mean interval change in seconds, 2.3 → 3.0 | Dive presses/min, 2.3 → 3.0 |
| --- | ---: | ---: | ---: | ---: |
| Paper Skies | 53.5 / 53.6 | 62.2 / 83.9 | 0.34 → 0.79 | 17.7 → 12.8 |
| Wild Horizon | 65.5 / 65.6 | 76.0 / 103.4 | 0.15 → 0.69 | 14.1 → 17.1 |
| Neon Current | 68.2 / 68.2 | 74.9 / 101.2 | 0.07 → 0.79 | 15.9 → 15.9 |
| Afterglow | 75.7 / 75.8 | 79.4 / 105.8 | 0.02 → 1.14 | 15.4 → 14.9 |
| Void Signal | 81.5 / 81.6 | 91.1 / 124.1 | 0.01 → 0.58 | 17.5 → 18.1 |
| Iron Tide | 96.5 / 96.6 | 97.2 / 130.2 | 0.02 → 0.75 | 21.2 → 16.4 |

A second 3.0 rider delays grounded releases by 150 ms while continuing to steer. Both complete 149 clean landings. The delayed rider earns fewer points on every song. Some tracks have more short linked sections. Wild Horizon and Void Signal have higher reference press rates than before.

The first measurement column compares the new course immediately before and after the valley adjustment. It counts eligible reference releases within 70 ms of a trusted beat. The final column measures the largest error when the reference rider actually crosses a moving crest in 3.0, including in the air.

| Song | Close releases before → after fitting | Clean returns / gold crests | Clean landings reference / late | Points reference / late | Largest crest error, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Paper Skies | 3 → 12 of 17 | 3 / 3 | 20 / 20 | 66,204 / 52,773 | 5.7 |
| Wild Horizon | 6 → 23 of 28 | 1 / 1 | 28 / 28 | 81,023 / 58,672 | 4.9 |
| Neon Current | 5 → 15 of 20 | 2 / 2 | 22 / 22 | 68,075 / 53,141 | 4.3 |
| Afterglow | 10 → 21 of 24 | 1 / 1 | 25 / 25 | 71,479 / 53,023 | 3.3 |
| Void Signal | 4 → 26 of 27 | 1 / 1 | 28 / 28 | 89,789 / 66,789 | 2.9 |
| Iron Tide | 13 → 23 of 24 | 1 / 1 | 26 / 26 | 75,176 / 53,572 | 3.8 |

All six 3.0 courses passed without extra smoothing or fallback generation. No marked lifts were removed. The reference crossed 159 non-starting crests. Of 140 eligible releases, 120 were within 70 ms after fitting, up from 41 before fitting. The planner favors safe geometry over forcing a release onto a beat. The scores above are comparable within 3.0 only.

## Reproducing the comparison

Check out the earlier engine in a separate directory and supply the six decoded PCM files as described in [the project guide](README.md). Use one PCM directory for both commands. The harness imports each version's planner and physics and supplies the same audio features. A slight difference between a browser decoder and the PCM decoder can change a course. Record the decoder if comparing results.

```sh
node scripts/handling.mjs --engine ../sundrift-2.3 --pcm ../pcm --out ../before.json
node scripts/handling.mjs --pcm ../pcm --out ../after.json
node --test tests/ride-flow.test.ts tests/handling.test.ts
```

The previous measurement archive and checksums remain unchanged. The restoration helper uses a supplemental archive for files that were once identical to measured files and have since changed in 3.0. It verifies all file digests before writing a separate tree.
