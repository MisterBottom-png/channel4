# The song and its coastline in 2.2

For the current terrain, phrase-shaped waterfalls, returning landmarks and earned flights, see [Sundrift 3.0](RIDE.md). The measurements and images below describe the earlier build.

Sundrift renders the islands, eroded ridges, creatures and water in the same Three.js scene. The soundtrack stays on the device. Only the analysed chart, the verified course and a seed derived from audio affect the world. File names, titles, artists, genres and library positions never select scenery.

## Playing the land

The game samples the same score clock as the ocean. Sixteen frequency lanes from 50 to 5,350 Hz feed the land. Island depth selects a lane which stays fixed as you travel. The broad colours follow a smoothed envelope of energy and instrument levels. A smaller travelling gleam reaches close, distant and mountain faces 0, 92, 203 and 302 ms after a musical gesture.

The source is `rhythm` and `scenePulse`. With a confident pulse the edge follows the beat. With free timing it follows expression, attacks and releases. The same continuous confidence curve blends the two. Above three beats a second, the wide gleam uses the slower expressive envelope. Reduced motion disables displacement and light fronts, and uses a wider, quieter frequency envelope. No per-frame filter must warm up after a seek.

Bass raises rock spires. Midrange moves sewn sails between their stays. High frequencies open flowers around their stems, lift ice facets and catch on spray and the edges of the swimming rays. A rising melodic contour leans the skyline and lifts floating islands. Individual bands light windows, chambers and diffraction edges. The island base stays fixed. Land, mirrored land and the shadow depth pass run the same vertex calculation. Crater plumes follow the active summit.

## Volcanic rock

Floating basalt and thin fins have a dark crust with two scales of intersecting fractures. Bass and the local instrument heat the seams while their edges stay attached to the original surface. Only the crater interior and narrow downhill streams use the liquid material. The glow remains narrow even on a small screen.

## One continuous route

The section endpoints use the verified Course and its current displacement. The generator samples that distance curve every half second and at exact section boundaries. It places each island once in world coordinates. A forward offset for its depth lets the camera look towards it at the intended passage. Player input can change the moment it crosses the screen.

Energy changes height, roughness narrows and sharpens rock, and melody lifts the ridgeline. Trusted tempo and attack density set target spacing in metres. In free time, attacks and expression take over. Each placement has a deterministic seed, heading, height and width. A bounded group of three-dimensional specimens can share a mesh across a long recording. The same section returning later gets a fresh arrangement.

Three depth ranges store sliced coast contours in horizontal strips with one neighbouring texel copied to each edge. Long routes use more rows, up to 11 per range, then use a coarser scale. The shoreline shader uses the same metre positions and span. Foam jets are sorted along the route, so the GPU draws a moving range. The static waterline includes every vertex of a face which can intersect it.

In Song map, open Inspect events and choose World. Scrub along the skyline, compare the section table and open the exported JSON for the actual site inventory. Version 4 exports retain all prior fields. The new route is additive, and the offline review reader still accepts earlier ride files.

## Depth and device load

Occasional outcrops and small arches at 14–19 m and stacks at 119–137 m stand on their own waterline slices. Even the nearest face stays behind the rider, markers and riding surface. HUD elements remain in a separate layer. A shared, world-coordinate mist field passes across the sea and cliffs. Sun-facing rock, cool gullies and weathered ledges stay visible through the more distant banks.

The existing adaptive resolution controller now also lowers reflection, refraction and shadow costs. In the lowest tier the ocean omits alternate depth rows far from the board using a prebuilt range of indices. Both tiers share every wave sample in the riding lane and the same physics, timing and scoring code.

## Anticipating strong arrivals

The renderer reads existing launch sections and arrival cues from the full scan. A sustained rise in measured energy and low frequencies must support the cue. Novelty, onset strength and the authority of the local beat or note attack scale it. Quiet entries, unsupported transients and falls to silence do not get a substitute spectacle.

Clouds gather over the destination during the measured build. At the arrival a suspended landmark opens and a band of light crosses the surrounding air, cliffs and ocean. The light changes illumination only. Camera heading, pitch and framing ease between section profiles in score time. Reduced motion keeps the stable angle, leaves landmarks open and disables the travelling light, gathering clouds and camera lift.

## Measurements

The [capture procedure](scripts/research/coast/README.md) runs the production Ride and Three.js renderer from full preflight charts. Measurements cover all six tracks on desktop and a phone-shaped viewport. The latter is a virtual viewport. No physical phone was available. Software rendering and timing a blocking readback make these frame times much slower than interactive graphics on typical hardware. Compare stages on the same machine and read geometry counts alongside timing. CPU competition varied during the measurements.

### Stage comparison

The brightness values are percentage points of full display range, using the same tagged pixels at zero and maximum visual input. Each song contributes three samples at 20, 45 and 70 seconds. Empty masks do not count. The outline column is the percentage of island pixels visible in just one render, divided by the union. Motion can reveal or cover objects behind a moving silhouette.

| Stage | Sky | Mountains | Islands | Floating | Island outline |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before | 7.95 | 0.01 | 2.10 | 1.94 | 14.4% |
| Music bands | 8.07 | 14.87 | 18.53 | 17.84 | 45.4% |
| Cracked lava | 8.07 | 14.87 | 18.50 | 17.31 | 45.4% |
| Full route | 8.03 | 14.49 | 18.51 | 17.45 | 41.0% |
| Depth | 8.04 | 8.97 | 10.82 | 12.26 | 36.5% |
| Staged arrivals | 5.60 | 8.85 | 10.75 | 12.35 | 36.1% |

The cracked-lava measurement isolates the material change. An additional tapered underside and shards were added after seeing a close-up of the rock. They appear in all subsequent stages.

| Stage | Generate ms | First draw ms | Desktop ms | Phone ms | Desktop calls | Phone calls | Desktop triangles | Phone triangles | Heap MiB | Geometry MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 1841 | 4396 | 2547 | 1827 | 86 | 61 | 309034 | 227522 | 66.81 | 35.24 |
| Music bands | 1624 | 3275 | 1707 | 1400 | 97 | 69 | 343700 | 252861 | 67.32 | 35.58 |
| Cracked lava | 1555 | 3041 | 1510 | 1280 | 97 | 69 | 343700 | 252861 | 67.24 | 35.58 |
| Full route | 1208 | 2887 | 1277 | 1154 | 92 | 69 | 287660 | 230979 | 56.5 | 26.47 |
| Depth | 980 | 3039 | 1609 | 1377 | 99 | 73 | 301847 | 238324 | 58.8 | 28.69 |
| Staged arrivals | 973 | 2574 | 1554 | 1255 | 97 | 73 | 299292 | 238324 | 58.62 | 28.68 |

Seven frames per song and aspect at full detail. Desktop was 576 × 324, portrait 306 × 544. Generation includes the first Ride, scene assembly and a draw with driver submission suppressed. Heap is Chromium’s post-collection JS heap. Geometry counts unique CPU buffers retained by the scene. The two memory figures overlap. Texture and driver allocations are outside the geometry count.

Load on the host was particularly high for the original comparison and first track. The timing trend alone does not demonstrate a speedup. See [measurements for each song and moment](reports/coasts/measurements.json) and the [course and route inventory](reports/coasts/route.json). The score, course and audio code did not change during the five scene steps. Full-scan preflight remained verified on all six tracks with 155 landings and zero misses.

| Track | World | Metres | Sections | Sites | Staged arrivals | Checked landings |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Afterglow | Coral Strait | 2209 | 6 | 76 | 1 | 26 |
| Paper Skies | Bloom Gardens | 1462 | 7 | 44 | 2 | 26 |
| Iron Tide | Ember Reaches | 2654 | 6 | 112 | 1 | 33 |
| Void Signal | Frost Drift | 2178 | 4 | 82 | 1 | 26 |
| Neon Current | Violet Spire | 1718 | 7 | 60 | 2 | 21 |
| Wild Horizon | Copper Heights | 1855 | 6 | 62 | 1 | 23 |

## Motion and long recordings

A 401-second ride covered 9,949 m across 13 sections and 433 sites including approach and exit scenery. Crossing 1,984 m at 79.2 s gave no visible reset. All 23,544 checks of the texture borders agreed. The maximum coordinate discrepancy across 1,184,040 sampled positions was less than a nanometre. Revisiting the same point restored the same positions. A second 7,275 m song produced nine sections, 305 sites and no staged arrival.

The long run sampled scene updates at 5 Hz with separate rendered checkpoints. Geometry stayed at 56.69 MiB. The post-collection JS heap went from 107.64 to 108.52 MiB, peaking at 113.87 MiB after the motion capture. Renderer geometry uploads rose from 105 to 222 as new objects became visible, out of 289 prebuilt geometries. The 95th percentile of each long section's CPU updates stayed below 9 ms. Two late intervals had outliers of 72 and 88 ms. This method cannot establish stutter-free real-time playback on hardware.

Three consecutive-frame captures at 15 fps covered a strong arrival, a transition out of free timing and the former loop boundary. The largest frame-to-frame changes in average image brightness were 4.12, 0.57 and 1.48 percentage points, respectively. The attack and first large visual change in Void Signal both landed on frame 21 counting from zero. These short samples do not certify every possible flash pattern. Phone checks used browser viewports on the same host, without a physical phone.
