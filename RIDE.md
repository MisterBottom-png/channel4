# Sundrift 3.1 • Riding the music

[Play online](https://sundrift.vitautas.eu/) · [Controls and offline play](README.md) · [Earlier handling](UPDATES.md)

**Try Afterglow first.** Hold downhill, release in the dip and dive again as the board starts to fall. Look for two gold arrows above the wave near 15 seconds. Stay down through the dip on that wave. Follow the gold meter and release at the crest. On the way down, aim for the sloping water.

![The gold ramp and the next downhill as seen from the 3.1 camera](reports/ride/slope31.webp)

## Reading the next wave

The 3.1 camera sits closer to the rider and looks farther along the wave. The board stays near the left third of the screen. On a marked liftoff the camera eases back toward the rider, then opens the view of the landing again. Reduced motion keeps the lens steady. Gold arrows face the camera so the release signal stays round even on the next ridge.

The crest under the board bends out to sea and rolls toward the camera. One water surface carries the sky reflection, wind ripples, travelling swell and breaking foam across the riding line. The narrow bright edge tracks contact. The gold section marks a liftoff opportunity. No camera movement or extra ripple changes the collision surface, timing or scoring.

For a level view at rest, the distance you can see along the riding line increases from about 37 to 57 metres at 16∶9 and from 20 to 30 metres at 412 × 851. Those are model measurements through the focus plane. Speed, height, pitch and waves change the visible distance during a ride. [Camera tests](tests/camera.test.ts) project the rider, showroom and visible water through Three.js across ten aspect ratios.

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
