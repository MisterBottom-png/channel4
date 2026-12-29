# The song and its coastline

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

## Measurements

The [capture procedure](scripts/research/coast/README.md) runs the production Ride and Three.js renderer from full preflight charts. Measurements cover all six tracks on desktop and a phone-shaped viewport. The latter is a virtual viewport. No physical phone was available. Software rendering and timing a blocking readback make these frame times much slower than interactive graphics on typical hardware. Compare stages on the same machine and read geometry counts alongside timing. CPU competition varied during the measurements.
