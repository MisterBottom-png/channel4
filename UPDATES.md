# Sundrift 2.0

[Play online](https://sundrift.vitautas.eu/) · [Controls and offline play](README.md) · [First release](https://github.com/MisterBottom-png/channel4/tree/126457e99ec7d577bdd3a89afd0fa8bd5effa620)

## Try two very different rides

Choose **Start ride → Music library** and pick Paper Skies. Press the cover’s play button to hear it. Try a full run, then switch to Iron Tide. The eclipse, volcanic islands and faster water on the second ride come from that recording. The same generator handles local files. The music plays at its original speed.

| | | |
| --- | --- | --- |
| ![Coral Strait](assets/scene-0.webp) | ![Bloom Gardens](assets/scene-1.webp) | ![Ember Reaches](assets/scene-2.webp) |
| Afterglow · Coral Strait | Paper Skies · Bloom Gardens | Iron Tide · Ember Reaches |
| ![Frost Drift](assets/scene-3.webp) | ![Violet Spire](assets/scene-4.webp) | ![Copper Heights](assets/scene-5.webp) |
| Void Signal · Frost Drift | Neon Current · Violet Spire | Wild Horizon · Copper Heights |

The library covers are stills from the live renderer. In Setup, select a rider and use **Preview trick** to see a solar flip, fox spin or tidal roll. Sol folds the solar wings into a dive. Nyx moves the ears and three tails independently. Kai leans forward over the jets of a heavier-looking board. All three use the same simulation, contact tolerances and scoring. Trails appear in flight and board spray takes over on contact.

## What changes with the music

- The generator ranks seven sets of coastal features using pulse density, tempo, bass balance, energy, brightness, voicing and roughness. The coastline can include stone arches, floating gardens, volcanic calderas, glacial spires, towers, sail formations or reefs. The choice does not use a filename, artist, genre tag or song index.
- A seed sampled from the source audio bytes sets the arrangement of islands, weather, moons, orbits and landmarks. Common MP3 tags are skipped. This keeps placement stable if you rename a file or two decoders differ slightly. Re-encoding a song can change the layout. Records with similar musical features can share a family of coasts.
- Each section selects a secondary coast. The blend depends on novelty and launches. The bass, melodic movement, tension, release and brightness alter the view. Cliffs have 3D geometry, moving reflections and breaking water. The shoreline, particles and wildlife occupy different depths.
- A 3.2-second window combines confident local tempo with transients and energy. The current is sampled every half second and smoothly interpolated. The exact integral drives the displacement of the ocean. Fast music stretches wave faces, so the board travels farther relative to the water as well as over the ground. Phrases and accents still schedule the crests.
- Press **D** in Setup for the developer map. **World** shows the secondary coast, mix, energy, current, course pace and lift for each section. The version 4 JSON includes the world parameters and the velocity curve. Exported ride reviews contain derived musical data and input timing. The offline viewer also accepts version 3 ride reviews.

## What changed when you release

The first version kept a charged board on the rising face until halfway up the wave. It also kept applying a dive correction after a brief press during some musical launches. The new release point moves closer to the valley as the rider pumps the slope. In the air, releasing pressure lifts the nose and changes the trajectory, including during automatic launches. A brief press still steers down.

Input transitions advance the board to the audible time of each press and release. A held key and two fingers can overlap. Releasing one no longer releases all the others. Pointer cancellation, loss of capture, pause and focus changes are covered separately. In a Chromium test with no animation frames between changes, all five expected holds were preserved, including two 50 ms taps. The largest edge difference was 3.34 ms or less on a controlled clock. This test excludes display, speaker and physical input latency.

## Controlled comparison

The same six recordings and rule for diving were used on both versions. The rider makes decisions at 60 Hz and the board runs at 120 Hz. The controller dives on descending faces and as the board starts falling. It never boosts. Results describe simulations. They cannot establish how the controls will feel on an individual phone or audio output.

| Song | Mean ground speed, km/h | Mean speed over water, km/h | Median release to takeoff, ms | Dive presses per minute |
| --- | ---: | ---: | ---: | ---: |
| Paper Skies | 49.8 → 53.6 | 33.1 → 34.4 | 867 → 133 | 16.46 → 17.07 |
| Wild Horizon | 54.7 → 65.6 | 37.9 → 41.5 | 1,125 → 192 | 14.12 → 14.12 |
| Neon Current | 53.2 → 68.2 | 36.5 → 41.9 | 1,000 → 175 | 14.55 → 15.21 |
| Afterglow | 56.0 → 75.8 | 39.3 → 46.7 | 1,017 → 167 | 15.43 → 15.43 |
| Void Signal | 57.7 → 82.0 | 40.9 → 50.6 | 892 → 150 | 16.84 → 17.46 |
| Iron Tide | 59.3 → 96.7 | 42.6 → 57.3 | 733 → 117 | 20.61 → 21.21 |

Release to takeoff measures the remaining time on the water after releasing in a valley. It includes the motion up the slope. Each speed is distance divided by full song duration. Ground speed includes the current. Speed over water counts horizontal board travel relative to the waves.

Across 591.35 seconds the mean ground speed rose from 55.2 to 73.7 km/h and the mean speed over water rose from 38.4 to 45.4 km/h. Both versions recorded 154 clean contacts out of 154 scored returns. Perfect landings rose from 118 to 133 overall. Paper Skies lost one perfect landing.

The board spent more time in flight, from 52.9% to 68.5%. The controller made four additional presses across the six songs, raising its rate from 16.34 to 16.74 per minute. This is the behavior of one controller. Players can skip waves.

A separate paired experiment used eight synthetic musical launches. At the top of each arc one rider held a dive and the other released after 175 ms. Releasing added a median 492 ms of flight in 2.0, versus zero in 1.0. In 2.0, 100 ms after release the board had a median 1.34 m/s more vertical velocity and a 22.45° higher pitch than the held board.

## Checks and reproduction

[1.0 handling](reports/riding/handling-v1.json) · [2.0 handling](reports/riding/handling-v2.json) · [Rapid inputs](reports/riding/controls-chromium.json) · [Generated courses](reports/riding/stress.json)

The generated stress suite passed 3,000 courses on the first attempt. No fallback or launch removal was needed. This is a separate procedural stress test. Ordinary width and slope limits still apply during generation. The worst measured crest error in the suite was 21.89 ms.

Use Node 24, npm and Chromium from the source directory. The old engine directory in the following commands is a checkout of the linked first release. The comparison supplies both simulations with the same decoded samples and verified library model outputs. The local-file benchmark in the README runs the complete analysis again.

```sh
npm ci
npm test
npm run build
node scripts/research/pcm.mjs ../stereo assets/*.mp3
node scripts/handling.mjs --engine ../sundrift-1 --pcm ../stereo --out ../handling-v1.json
node scripts/handling.mjs --pcm ../stereo --out ../handling-v2.json
node scripts/stress.mjs 3000 ../stress-v2.json
SOFTWARE=1 node scripts/controls.cjs ../controls.json
node scripts/postcards.mjs ../coasts
```

The interactive report’s **Handling** page visualizes the six paired rides. The original Timing, Music and Course studies remain under their 1.0 labels. The historical results are not measurements of the new controls.
