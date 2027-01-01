# Sundrift · Research

**[T7 Snares ghost-note audit](reports/listening-3.4/ghost-audit/README.md)** · The latest version caught 15 of 684 quiet snare hits. The game and T6 each caught 74. The report separates quiet-note recall, matched removal controls and false calls.

**Archived on 30 December 2026.** [Conclusions, measurements and unfinished work](reports/listening-3.4/response7/fifty/stopped/README.md) · [Current game files on main](https://github.com/MisterBottom-png/channel4/tree/main/sundrift) · [Play Sundrift 3.4](https://sundrift.vitautas.eu/)

[Song-specific separation study](reports/listening-3.4/response7/README.md) · [T6 reference and controls](scripts/research/listening/response7/PROTOCOL.md)

**[Decision and all requirements](reports/listening-3.4/TRANSFER.md)** · **[Current scores and downloadable tables](reports/listening-3.4/SCORES.md)** · **[Latest playable branch](https://github.com/MisterBottom-png/channel4/tree/sundrift)** · [Research changes since the playable build](https://github.com/MisterBottom-png/channel4/compare/baeafde4164744d57af862ade539256d2e9777ab...sundrift-research) · [Drum experiments and results](reports/listening-3.4/TRIPLE.md) · [Frozen comparison](reports/listening-3.4/GHOST.md)

[Download all scores and CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Offline viewer only](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/scores/Sundrift-Scores.html) · [Browse the tables](reports/listening-3.4/scores/README.md) · [Rebuild the detector from weights](scripts/research/listening/triple-report/README.md)

The playable download still uses the frozen 8,568-byte detector. The 10,000-byte model is a research experiment. [Browser measurements](reports/listening-3.4/scores/BROWSER.md) compare local inference time, memory and event agreement.

**[Unseen kits](reports/listening-3.4/scores/FRESH.md)** · The locked experiment found 20 more hits and removed four false alarms in 3,072 clips. Complete triples rose from 67 to 73 of 384. The weakest class gained just three hits and its interval includes zero. [Historical and replication tests](reports/listening-3.4/scores/TESTS.md) include a regression on the 540 clips. **Keep the frozen detector.** [All development trials](reports/listening-3.4/scores/EXPERIMENTS.md) · [Earlier music benchmarks](reports/listening-3.4/scores/MUSIC.md)

**Simultaneous hits.** The 10,000-byte development experiment found all three drums in 65 of 384 matched mixtures, up from 57. Across 5,032 clips F1 rose from 75.52% to 75.85% and extra calls fell from 1,602 to 1,575. Quiet snare recall stayed at 74/684 and false kicks near bass stayed at 31. See the [scorecard](reports/listening-3.4/SCORES.md) for all subgroups, harder timing checks and current evaluation status. [Selection rules](scripts/research/listening/triple/PROTOCOL.md) · [Development safeguards](scripts/research/listening/triple/FOLLOWUP.md) · [Sources](scripts/research/listening/triple/SOURCES.md)

## Play Sundrift

**Earlier preview** · [Download the offline game](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/downloads/3.4-drums-preview/Sundrift.html) · [Frozen detector and build instructions](https://github.com/MisterBottom-png/channel4/tree/sundrift/downloads/3.4-drums-preview) · [Play the preview](https://6113e161.sundrift-8fo.pages.dev/)

Drum preview 3 includes the frozen 8,568-byte detector and instrument data in JSON exports. The standard 3.3 downloads remain available below.

[Play online](https://sundrift.vitautas.eu/) · [Seven horizons](RIDE.md#seven-horizons) · [Speed, waves and scoring](RIDE.md) · [Menu and setup](SETUP.md) · [Living coasts](COASTS.md) · [Pulse and free timing](TIMING.md) · [Handling and worlds](UPDATES.md) · [1.0 verification](VERIFICATION.md) · [Research and reproducibility](RESEARCH.md)

Surf one song at a time through a luminous ocean. A song’s pulse, melody and texture shape the current and coastline. Ride an eclipse past volcanic islands, skim past garden waterfalls at dawn or import a recording to discover its world.

[Download the offline game, Cloudflare build or interactive results](https://github.com/MisterBottom-png/channel4/tree/sundrift/downloads) · [Watch gameplay](https://github.com/MisterBottom-png/channel4/tree/sundrift/footage) · [Original WAV files](https://github.com/MisterBottom-png/channel4/tree/sundrift/soundtrack)

![Flying past the falls under Meridian in Afterglow](reports/ride/horizon32.webp)

**Seven horizons.** In each world, one giant landmark stays in view beyond the islands. Watch an ice arch catch the moonlight in **Void Signal**, or ride under the flowering tree in **Paper Skies** and see it return with the refrain. [See the seven designs](reports/ride/worlds32.webp) and [find the matching songs](RIDE.md#seven-horizons).

**New in 3.3** · The [crest beacon](RIDE.md#reading-the-next-wave) stays above the board. Hold for two down chevrons and release on the gold up arrow. A fine outline separates the rider from the scenery, and the foamy edge of the wave stays visible in sunlight. Open **Music library** in Setup to browse tracks or load your own.

## A first ride

Choose **Start ride**. In **Ride setup**, pick a rider and a song, then press **Ride**. The first song is Afterglow. Next time, press Enter twice to play with the same rider and the last bundled song.

Press the song cover to listen. Use the arrows beside it to switch songs, or select **Music library** to see all six covers and import a local file. **Back** keeps your choices. The first time you ride a song, the game prepares its waves during a loading screen. Back cancels that work and returns to Setup. Restart goes straight into the same ride.

Use **Preview trick** to see how each rider moves. Sol unfolds solar wings above Corona. Nyx twists into a fox spin on Eclipse. Kai dives low over Riptide for a tidal roll. Each pilot has a distinct silhouette, airborne trail and animation. They share the same board physics.

**Ordinary wave**  Hold as your board points downhill. Let go in the valley to build speed and arc over the next crest. Press again at the top of your flight to aim into the descending face. The blue bar below your score shows the speed you’ve built up.

**Gold wave**  Look for two down chevrons above the wave. Keep holding past the valley as the thin ring fills. Let go when the beacon changes into a gold up arrow and **Release!** appears. A checkmark means the game has accepted your release and is waiting for the musical peak. You earn points at takeoff, every tenth of a second in the air, and again for a clean landing. An early release still lets you glide. Try the first gold crest in Afterglow at about 15 seconds.

For a relaxed ride, let smaller waves pass and dive on the longer slopes. If the board is already lifting off, you can skip a quick tap. Try Paper Skies and then Iron Tide to feel the difference between gentle swells and fast currents.

Every three clean landings or earned liftoffs raise the multiplier by one, up to 6×. A precise release, a good line and sustained speed all count. A rough landing costs speed and breaks the streak. Music keeps playing. Tap the charged gold bolt on a beat. Perfect, Great and Good give the same kick with different timing bonuses. A mint **Flow boost** works whenever charged. Follow the notes, swells and phrases until the regular pulse returns.

Open **How you scored** at the finish to see all seven categories, your boosts and longest flight. Previous high scores stay on your device and appear there separately. Restart plays the same chart again.

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Start a ride | Enter on the main menu and Enter in Setup | Start ride → Ride |
| Browse songs | L in Setup, arrows and Enter | Music library |
| Switch song | Left / right on song controls | Arrows by the title |
| Select a rider | 1–3, or left / right outside the song controls | Rider card or swipe in the showroom |
| Watch a trick | B in Setup | Preview trick |
| Choose a menu action | Tab or up / down, then Enter | Tap an action |
| Go back one screen | Escape | Back or Close |
| Dive | Hold Space, S or ↓ | Hold the play area |
| Glide | Release | Release |
| Liftoff | Hold, release on the up arrow | Hold, release on the up arrow |
| Boost | Shift, B or ↑ | Right click or tap the bolt |
| Pause and resume | P or Esc | Pause button |
| Sound | M | Speaker |
| Full screen where supported | F | Expand button |
| How to play | H on the main menu | Settings → How to play |
| Reduce motion and flashes | Open Settings and use Tab and Space | Settings → Reduce motion and flashes |
| Compare your last run | D on the results screen | Review your ride |

## Adjusting audio sync

Open **Settings → Audio sync**. Press **Play ticks**. If the light comes first, move the picture later. If the tick comes first, move it earlier. The test plays quiet local ticks even when game sound is muted. It never uses a microphone.

Use **Save timing** to keep a setting in this browser. Closing the panel discards the adjustment. Either action returns to Settings. Use **Reset to auto** and save to remove it. Check again if you change headphones or output devices. This setting moves the presentation and input clocks together. It leaves the music, analysis and course unchanged.

## Own music and privacy

Choose **Start ride → Music library → Load your music** or drop a local file on the main menu or Setup. Use an audio format the browser can play, such as MP3 or WAV. Previewing a new song needs only the decoded audio. Press **Ride** to analyze it on this device. The estimated BPM becomes available after analysis, or the game reports free or mixed timing. A spectral fallback runs automatically if the neural engine cannot start.

The app has no audio upload endpoint, telemetry service or cloud inference. The hosted version fetches its own static files. Imported audio and file names are not saved to local storage. Preferences and scores may use local storage if available. Reopening the browser requires choosing the local file again. The private packaging tool below creates an exception by embedding a copy of the requested MP3 in a separate file.

If the audio output cannot start, try it again, return to the menu or choose **Ride muted**. While riding silently, use the speaker button or **M** to reconnect at the current position. Starting a muted ride this way leaves your saved sound preference unchanged.

### Keeping the game offline

On the secure website, choose **Start ride → Music library** and press **Save offline** at the bottom of the library. Wait for **Saved offline** before disconnecting. Reopen the same URL with the same browser and profile. If using a home-screen web app with its own storage, save from that app. The six tracks, riders and both analysis paths are included. The browser may reclaim site storage. The standalone HTML is another way to keep a permanent copy.

The public site installs its service worker only after this request. A fixed inventory and SHA-256 integrity checks cover the game files. A failed install cannot replace a working set. Saved versions switch once their older tabs close. **Remove** asks for confirmation, removes only this game's offline files and keeps scores. The browser may still keep standard HTTP cache entries. No local recording, song map or review is added to the offline store.

| Built-in track | Genre | Tempo | Generated coast |
| --- | --- | --- | --- |
| Afterglow | Synthwave | 128 BPM | Coral Strait |
| Paper Skies | Pop | 96 BPM | Bloom Gardens |
| Iron Tide | Metal | 168 BPM | Ember Reaches |
| Void Signal | Techno | 138 BPM | Frost Drift |
| Neon Current | Electro house | 124 BPM | Violet Spire |
| Wild Horizon | Rock | 110 BPM | Copper Heights |

To see **Pearl Cathedral** in Tidal Shallows, open the original [Canopy waltz](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/tests/holdout/canopy.mp3) from **Music library → Load your music**. The MP3 is also in `tests/holdout/` in the source.

## Run and build

Use Node.js 24 and npm. The package lock pins the build and test dependencies. Compiled analysis binaries, model parameters, packaged song data and exported riders are included. A normal build requires neither Python nor Blender.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

- **dist/index.html**, **dist/sundrift-sw.js** and **dist/assets/** form the public static build. Include the supplied **_headers** at the hosting root on Cloudflare Pages. The relative base also works in a subdirectory. Keep the public HTML byte-for-byte unchanged for offline integrity checks. Exclude the standalone file, repository and scratch recordings from public hosting.
- **dist/play.html** is the self-contained build. Keep it as a single file for offline play. Use a WebGL 2 browser with Web Audio. Some managed browsers and mobile file viewers restrict JavaScript or local HTML. Use a local static server on those devices.
- WebAssembly SIMD and workers accelerate the local beat model. The mathematical analysis can run without them. Very long files require more memory for the decoded waveform. Full-screen support and speaker latency depend on the device.
- The build embeds dependency notices in the public and single-file HTML. No CDN is needed.

## Developer view

In Setup, press **D** to open **Song map** for the selected song. It uses the same loading screen and analysis as Ride. Escape returns to Setup. This keyboard shortcut keeps the analysis tools off the player screens. Scrub or zoom through form, phrases, bars, beats, the spectrum, estimated pitch, tension, releases, detected events, the course and expected dive holds. The displayed form letters group similar textures. They do not assert official verse and chorus labels. The melody curve follows a dominant pitch and may follow an accompaniment or go unvoiced in dense mixes.

In **Inspect events → Timing**, blue marks show beats and mint marks show independent note attacks. The continuous curve shows how much the beat steers the ride. The table shows ranges of Flow, Blend and Beat, plus any timing disagreements between the trackers. Select a time to hear it in context.

The **World** view names the landmark and sky and follows the full route. The `world.horizon.stops` array in its JSON export gives the planned viewing angles, distance and lighting over time. Scrub across the purple skyline to see when nearby rocks, offshore islands, carved waterfalls and musical arrivals appear. Energy changes height, melodic contours lift the ridges and local rhythm sets spacing. In Flow, land follows attacks and phrasing. Look for gathering clouds before strong arrivals. Reduced motion keeps a stable camera angle and suppresses travelling flashes. Open the detail table for musical events, geometry limits and the reference rider. Jump to a row to inspect a moment. The displayed reference uses the same moving course, 120 Hz physics and 60 Hz reference inputs including releases at marked crests as preflight. It is a simulated run, separate from the human player's inputs. Download the JSON for timing arrays, marker distances, safety decisions, the reference contacts and the generated terrain. Version 4 exports also include scenery parameters and half-second current speeds with their interpolation method. Current exports add timing spans, attack and expression data, clock decisions and boost verdicts. Exported maps can contain the track title and derived musical data.

### Exporting instrument detections

In **Song map** or **Review your ride**, choose **Export JSON**. Open `analysis.instruments` for a summary of all nine parts and an `events` list ordered by attack time. A kick, snare and cymbal can share the same instant. Bass, guitar, piano, synth, strings and possible vocals appear as longer gestures. The time origin matches playback, including any gapless trim. Only the explicit download writes a file. Imported filenames, audio, pitch fingerprints and raw model arrays stay out of it.

* `summary` gives counts by instrument and status. If `available` is false the analysis path did not measure that family. Zero detections alone cannot establish silence.
* Each event has `instrument`, `status`, `start`, `peak` and `end` in seconds. Use `peak` for the attack. Intervals exclude their end. Filter on `status === "detected"` for accepted estimates. Weaker gestures stay `tentative`. Vocal detection is experimental, so all vocal events stay `tentative` and cannot identify a singer.
* `confidence` is evidence for that event. `onset` is the attack strength, `sustain` the mean of the 25 Hz sustain lane during the gesture or drum decay, and `prominence` an estimate of foreground strength. These values run from 0 to 1. Confidence scores are specific to the detector and do not imply a measured probability on your song.
* To see which signals informed a wave, match `source` and `origin` with `analysis.listening.events`, then use that musical event's `id` in `analysis.plan.decisions`. An instrument can be audible without causing a wave. Phrase leaders and changes remain in `analysis.listening.phrases` and `handovers`.

The instrument section has its own version (1). It is optional in version 5 maps. Earlier files still work in the offline ride viewer and do not gain estimated detections that were never saved.

### Reviewing your run

Select **Review your ride** after a song. **Your ride** uses the actual fixed-step physics trace, including dive holds, accepted and missed boost attempts, landing grades and crossings in the air. Switch to **Reference** to compare timings on the same waves. The Liftoffs table shows which gold crests you took, release offsets, airtime and return points. The Boosts table shows timing grades and signed errors. A Flow boost has no beat error. The Rider table reports signed crossing offsets and the point on the wave where a landing took place. Green holds, white clean landings, pink misses and gold boosts share the music timeline. A harmonic marker indicates a phrase supported by the learned change detector.

After a ride, **Export JSON** includes the player's trace plus the unchanged reference, even if the reference is selected. Export before restarting or returning to the main menu. The trace is kept in memory only. Closing the review returns to the original results.

Open **Sundrift-Results.html** and select **Your ride** to compare your actions and the reference on parallel lanes. Drag the exported JSON onto the report or press **Open ride JSON**. Select a landing, dive, launch, missed contact, crossing or boost to inspect its timing. The 8 and 16 second windows follow the selected event. You can also view the whole song. Press **Clear and show example** to discard your data. The example is a scripted browser playthrough of Afterglow with intentionally varied timing.

Use the export from the results screen. An export from Setup contains the analysis and reference alone. The comparison viewer reads files of up to 128 MB in memory. It never needs the song, an account or a connection.

## Verification

For 3.3, the [beacon tests](tests/ride-flow.test.ts) exercise charging, releasing, waiting for launch and missing the window. [Camera tests](tests/camera.test.ts) check the marker against the helmet at multiple screen sizes. [Watch the same launch in 3.2 and 3.3](https://github.com/MisterBottom-png/channel4/tree/sundrift/footage/3.3).

The [3.2 horizon comparison](RIDE.md#what-stayed-the-same) covers seven recordings on desktop and phone layouts. See [the 3.0 comparison](RIDE.md) for momentum, spacing, release timing and the new point system. The [2.3 menu comparison](SETUP.md) includes desktop and phone screenshots. [Living coasts](COASTS.md) documents the five visual changes in 2.2. See [Pulse and free timing](TIMING.md) and `reports/timing/` for 2.1. The [2.0 comparison](UPDATES.md) uses 2.0 and the [1.0 source](https://github.com/MisterBottom-png/channel4/tree/126457e99ec7d577bdd3a89afd0fa8bd5effa620). Those measurements live in `reports/riding/`. The remaining studies in VERIFICATION.md and RESEARCH.md describe the earlier release and its research history. Use separate output paths to keep these results reproducible. The [release notes](scripts/research/output/sync/RELEASE.md) describe the playback update and its scope. The Timing tab of the offline results includes the measured crossing times for each tested audio output.

The full command-line benchmark runs Chromium offline and invokes the same local-file decoder, production worker and course generator used by gameplay. It loads labels only after simulation. Set CHROMIUM_PATH to an installed executable, use /usr/bin/chromium, or install the matching Playwright browser. The UI checks and video capture also need FFmpeg.

```sh
npm test
npm run build
npm run browser -- --out ../checks --sync
npm run test:offline -- dist ../offline-check --break-first
npm run benchmark -- --baseline --save ../previous-run.json
npm run benchmark -- --quick --save ../quick-run.json
npm run benchmark -- --cadence --save ../game-run.json
node scripts/research/compare.mjs reports/predictions ../models.json reports/game.json
node scripts/liftoff.mjs 100 ../liftoff.json
node scripts/stress.mjs 3000 ../stress.json
node scripts/stress.mjs 1500 ../stress-mixed.json --timing
node scripts/verification.mjs
node scripts/report/build.mjs ../Sundrift-Results.html
node scripts/report/test.mjs ../Sundrift-Results.html
```

The **--baseline** switch rebuilds the historical prototype from its frozen files. Use the 1.0 checkout above to reproduce the first release. Add **--cadence** to the full benchmark for additional replays with skipped dives. The regular run verifies that the neural path ran. Add **--allow-fallback** for hardware without SIMD. A run with **--report** regenerates VERIFICATION.md and reports/validation.json against the other result files already present. The optional analyses described in RESEARCH.md have separate inputs and test scopes.

The interactive report works as an offline file. **Pulse** shows the 2.1 timing study. Adjust the BPM to try the boost windows or choose Flow. **Handling** shows 2.0 speed and release measurements. Timing, Music and Course show the original 1.0 study. In Timing, compare an individual rider policy and track, then scrub through actual crossing errors. In Music, switch among the independent references, controls and diagnostic recordings. Course lists adjustments and the events without their own crest. The report embeds numeric measurements and artwork. It contains no recording. The example for **Your ride** can be regenerated with `node scripts/report/example.mjs ../example-ride.json ../example-export.json` after building the game. The second argument is optional and saves the complete example for testing the file picker.

The browser tests can also target Firefox and WebKit through TEST_ENGINE. Use a graphical session with HEADFUL=1 if the headless graphics backend does not support WebGL 2. Playback requires an audio output, which may be a virtual sink in CI. The hosted offline test opens and closes an ephemeral loopback server and checks a new local file in a fresh tab. The **--break-first** test intentionally damages an analysis-model response during the initial offline installation.

To inspect one local file, use separate output paths outside the public directory.

```sh
npm run benchmark -- --recording "../my-song.mp3" --chart ../chart.json --save ../run.json
npm run benchmark -- --recording "../my-song.mp3" --labels ../human.json --save ../scored.json
npm run benchmark -- --corpus ../recordings --save ../batch.json --resume
```

For external annotations, give strictly increasing seconds measured from the first decoded sample. Include any subset of the fields below. The optional audioSha256 field checks the exact file transfer. Start and end select a half-open scoring interval. Meter accepts a string or non-overlapping intervals. Structural boundaries exclude the recording start. No automatic tempo multiple, offset or bar rotation is fitted to improve a result.

```json
{
  "start": 0,
  "end": 18,
  "beats": [0.2, 0.8, 1.4, 2.0, 2.6, 3.2],
  "downbeats": [0.2, 2.0],
  "meter": [{"start": 0, "end": 18, "meter": "3/4"}],
  "sections": [9.2],
  "phrases": [5.6, 9.2, 12.8],
  "events": [5.6, 12.8],
  "launches": [12.8]
}
```

These example times illustrate the schema. Use complete lists for every field being scored, or narrow the evaluation interval to the marked excerpt. The machine-readable audit distinguishes musical accuracy from board timing, input workload and safety. See [the report](VERIFICATION.md) for definitions, effect sizes and weak results.

## Personal copy

To build an offline-only version with a particular MP3 already selected, first run the full single-file benchmark above and then package the original audio with its chart. Use a private path outside this project. The tool verifies the recording hash, duration, preflight result and crest times.

```sh
node scripts/personal.mjs "../my-song.mp3" ../chart.json ../run.json ../personal.html
```

This output **contains the music**. Keep it separate from the public version. The supplied web and source packages omit private uploads.

## Capture a gameplay clip

To recreate the [seven-horizon film](https://github.com/MisterBottom-png/channel4/tree/sundrift/footage/3.2), use a separate folder. The first command generates four seconds per song with the actual renderer, reference dives and decoded stereo music. The HUD is hidden. The second command adds the labels below the gameplay, encodes the clips at 30 fps and checks the frame count, chapters and stereo audio. Install Chromium for Playwright and FFmpeg with libx264 and FreeType. Allow extra time for software rendering.

```sh
node scripts/postcards.mjs ../takes --film
node scripts/horizon-film.mjs ../takes ../Sundrift-Worlds.mp4
```

Omit `--film` from the first command to generate the six library thumbnails and their capture times. Use a fresh folder in either case.

For a recording with the HUD and sound effects, use the capture script below. It opens Setup and prepares the selected song through Song map before starting the capture clock. It drives the same application with deterministic keyboard events. It steps rendering, compares the displayed score against a separate Ride, and renders the stereo Web Audio mix at 48 kHz. The preview represents gameplay at the declared sampling rate. It cannot measure GPU frame rate. Set SOFTWARE=1 for software WebGL in an isolated test environment. Choose an empty output folder. The positional arguments are path, width, height, fps, start time, duration, track index and rider index. Indices start at zero.

```sh
node scripts/capture.cjs ../frames 1280 720 30 10 9 0 0
ffmpeg -framerate 30 -i ../frames/frame%05d.jpg -f f32le -ar 48000 -ac 2 -i ../frames/sound.f32 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest ../sample.mp4
```

The output includes inputs.json with the button changes and telemetry, and timing.json with clip metadata. Set PERSONAL to a private file made by the packaging tool to capture that version offline. Use track index zero in that case. The captured files also contain the soundtrack.

To check a 30 fps capture of a bundled song against the current simulation, export the matching 48 kHz stereo samples with the Chromium decoder. Replay all inputs and compare every frame’s position, height, contact state, dive state and score. For the Afterglow example, run

```sh
node scripts/research/pcm.mjs ../stereo assets/afterglow.mp3
node scripts/check-capture.mjs ../stereo ../frames ../clip-check.json
```

For a private capture set `PERSONAL` to the same personal HTML during verification. The checker reads the embedded chart and the recording digest directly from the file. The report includes the local track name and timing, so keep it private.

```sh
PERSONAL=../personal.html node scripts/check-capture.mjs . ../frames ../private-check.json
```

The historical side-by-side film compares the same nine seconds of Afterglow. Use the **1.0 checkout** for the following commands. The two sets of 60 Hz decisions and 30 Hz telemetry are included in `reports/clips`. To verify them without rendering any pictures, use the Afterglow PCM export from above and run

```sh
node scripts/research/camera/legacy.mjs ../stereo reports/clips/earlier ../previous-replay.json
node scripts/check-capture.mjs ../stereo reports/clips/surf-0 ../current-replay.json
```

The original edit also uses both sets of frame images, the current Web Audio mix and the two typefaces. If you have those raw captures, place them with the logs in a separate folder. Its `earlier` and `surf-0` subfolders should include `frame00000.jpg` through `frame00269.jpg`. The latter also needs `sound.f32`. Put `outfit.ttf` and `saira.ttf` in its `edit` subfolder. Use FFmpeg with drawtext, Python, NumPy and SciPy.

```sh
python3 scripts/research/camera/compare.py ../clips ../comparison.mp4
python3 scripts/research/camera/verify.py ../clips ../comparison.mp4 ../camera.json
```

Frame images and mixed audio are excluded from the source archive. The event logs, checksums and film verification results are included. A single tap can fall between consecutive pictures. The ribbon counts the press, while the caption reports the state on the displayed frame.

## Code map

| Area | Files |
| --- | --- |
| Playback, input, menus | src/main.ts, src/sound.ts, src/interface.ts |
| Whole-song analysis | src/analysis.ts, src/music/, src/analyzer.worker.ts, src/beat.worker.ts |
| Optional neural inference | engine/, src/music/beat-model.ts, src/music/mel.ts, src/music/inference.ts |
| Terrain and motion | src/terrain.ts, src/swell.ts, src/flow.ts, src/course.ts |
| Controller, contacts and preflight | src/physics.ts, src/prepare.ts, src/audit.ts |
| Developer view and ride review | src/song-map.ts, src/song-plot.ts, src/ride-log.ts |
| Optional hosted offline support | offline/, scripts/offline.mjs, scripts/offline-test.mjs |
| Track identity and scenery | src/music/identity.ts, src/visual/world.ts, src/visual/route.ts, src/visual/resonance.ts, src/visual/staging.ts, src/visual/landforms.ts, src/visual/weather.ts |
| Sky, far ridges, landmarks and weather | src/visual/sky.ts, src/visual/horizon/, src/shaders/ |
| Ocean, wildlife, islands and particles | src/visual/, src/shaders/ |
| Test code and data | tests/, scripts/, reports/ |

The three Blender riders have articulated board, torso, limb and helmet pivots. Open **blender/Sundrift.blend** to inspect them. Running the following command rebuilds the GLBs from the procedural source. It overwrites the exported models. Omit the final flag to regenerate the .blend file too.

```sh
blender -b --factory-startup --python blender/riders.py -- --web-only
```

## Credits

The original instrumental soundtrack and test recordings were generated for this project with Sound. Three.js renders the game. Outfit and Saira are distributed through Fontsource. Beat This! is credited to the Institute of Computational Perception, JKU Linz. See [the model license](engine/Beat-This-LICENSE.txt) and [the research notes](RESEARCH.md) for data sources, methods, scope and acknowledgments.
