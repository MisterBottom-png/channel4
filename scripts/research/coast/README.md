# Replaying the coast comparison

Run from the game directory with Node 22.18+ and Chromium. Pick a private output directory outside this repository. A chart contains derived information about a recording and need never leave this computer.

```sh
out="$(mktemp -d)"
mkdir -p "$out/charts"
for file in assets/*.mp3; do
  name="$(basename "$file" .mp3)"
  node scripts/benchmark.mjs --recording "$file" --chart "$out/charts/$name-chart.json" --save "$out/$name-result.json"
done
node scripts/research/coast/run.cjs "$out" final --hero --pair
node scripts/research/coast/table.mjs "$out" final
```

Generate each chart once. It must come from the normal browser decoder, full scan, planner and preflight with zero missed reference crossings. Use the same charts, Chromium binary, hardware, flags and output directory for each revision. The script runs Vite against the actual game modules, with network requests intercepted in memory. It uses the game's reference holds in a fresh Ride for each song.

An optional song key after the flags limits the run to that chart. The two optional flags add larger captures and low/high pairs. Intermediate stages omit those extra captures. To reproduce the first measurement, copy this harness into a separate checkout of the pre-coast revision, using the same charts and the label `before`. Other labels are `bands`, `vents`, `route`, `depth`, and `final`. Pass just the directory to table.mjs for the complete comparison.

The diagnostic pass writes a region ID into alpha in the opaque land and sky materials. It leaves RGB and the depth test in place. Transparent objects which cover those pixels may remove a pixel from the comparison. Render a regular frame first. Keep its song time, position, camera and generated world. Then supply zero and maximum visual signals. Keep the original rhythm confidence lane. Use the shared pixels of both masks for the brightness result, and their symmetric difference over the union for silhouette change. A missing region has no score.

These figures describe a deliberately synchronized renderer test. A single-pixel readback waits for the driver on every timed frame. The first draw, image encoding, audio analysis and file access are outside the seven-frame samples. Frame time on a software GPU cannot predict the rate on a phone. Heap and retained geometry buffers overlap and must not be added together.
