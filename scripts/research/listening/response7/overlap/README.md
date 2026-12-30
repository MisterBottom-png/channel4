# Can a recurring attack explain a masked strike?

This is a research-only addition to the signed T6 detector. It receives one recording and its original detector scores. It neither fits a new global model nor saves a dictionary. It leaves the 10,000-byte T6 artifact, original playback PCM, proposal grid, cutoffs and per-class suppression intact. The implementation and per-recording working memory are additional costs.

## What the two paths measure

[propose](experiment.ts) only considers an existing T6 contact. A second class must have no competing threshold crossing in the surrounding 100 ms on either side. The detector never raises the source class to make its contact win a different time. It keeps at most twelve clear, isolated examples per class. A local fit excludes the current 250 ms neighborhood on either side.

* [Waveform recurrence](wave.ts) uses the stronger channel, pre-emphasis and a 60 ms observation. A sparse search tests relative lags within ±20 ms. Two isolated observations must agree. The method fits a positive gain, subtracts the strongest already accepted component and searches the signed residual again. Each missing class sees that same residual. The second example must also explain it. Complementary template sample indices check the fitted gain early and late. These measurements are correlated.
* [Spectral recurrence](spectrum.ts) uses five paired 512-sample Hann transforms at the selected sites. It estimates previous energy, attack and decay in 13 bands. For each class it forms a representative shape around a coherent example. Nonnegative coordinate descent fits the active shapes, with and without each missing class. The fitted gain must reduce error on the alternate bands left out of the fit, in both directions. The original component must remain supported. The spectral route abstains on kicks.
* The optional `proposeRate` adds [bounded within-attack alignment](elastic.ts) for upper-band templates. It searches for small changes in the spacing of samples between repeated attacks. This affects only the comparison of the two short observations. Both paths return the same kind of changes to the existing proposal scores. Run them separately.

## Training controls

[The renderer](stimuli.mjs) uses only existing training excitations from the two training kits, and the project's training-mode synthetic pitched interference. Irregularly spaced isolated impacts and pairs supply recording-local context. Each scene has one target, all eight subsets of three components and identical preceding tails, pitched interference, gain and processing across the eight mixes. The final limiter, if active, uses the same fixed transfer function throughout the group. Every call to the detector gets only one mixture. Extra nuisance-only renders contain no labeled drums.

The three conditions reuse exactly the same excitation within a class, vary its speed and high-frequency balance, or use distinct source performances on every strike within a scene. An earlier cymbal can continue to ring without a new hit. The simultaneous cases share a known 5 ms grid time. The offset cases have independent jitter up to 14 ms on each component. The pilot and follow-up use the same training source pool. A fresh seed does not make an independent kit.

[The scorer](measure.mjs) matches whole class tracks one-to-one at ±50 ms and ±25 ms before counting target hits. It reports a complete triple when all three target references match. A shared tick additionally requires all three detections at exactly the same 200 Hz proposal. For synchronous inputs it also checks whether that shared tick equals the annotated time, with no offset correction. A removal-controlled triple requires no near-target false call for each omitted class in the corresponding pair. Full-render gains and losses count the repeated background in each mix, so the intervention scene is the unit of comparison.

## What changed during the pilot

The initial, more permissive version increased cymbal matches on 48 training triples from 30 to 35 and complete matches from 18 to 20. It introduced two snare and two cymbal extras at ±50 ms. All four arose in a single repeated-sample scene. An isolated detector label can still contain another component. The final waveform check requires direct support from the second example on the same residual, and stronger correlation for low-energy contributions.

An intermediate spectral version recovered ten snares and one cymbal on the 180-second training signal. It also suggested a snare during a cymbal strike 141 ms before the next snare. The fitted snare gain was only 0.175 on one frequency partition. The final version requires both the new component and existing components to exceed a normalized gain of 0.20 on both partitions. The pilot also motivated replacing a second full-track transform pass with sparse paired windows. The continuous timing control was used in development.

## Fixed follow-up on new training seeds

The fixed comparison used seeds 48–63 in each of the three conditions. There were 48 scenes, 384 matched renders and 16 additional nuisance-only renders. Conditions share the same 16 schedules. Each triple cell counts matched kicks, snares and cymbals out of 48 each. Outcomes below agree at both ±50 and ±25 ms. The two rightmost columns count changes across the **entire** matched renders, including repeated context. No method lost or reassigned any existing match, moved an accepted contact or removed any false call.

| Method | Triple hits | All three | One tick | Added snares / cymbals | New false cymbals |
|---|---|---:|---:|---:|---:|
| T6 | 48 / 26 / 33 | 20 | 8 | 0 / 0 | 0 |
| Direct waveform comparison | 48 / 27 / 34 | 22 | 9 | 9 / 18 | 0 |
| Waveform after subtraction | 48 / 27 / 34 | 22 | 9 | 18 / 18 | 0 |
| Spectral fit, one sweep | 48 / 26 / 33 | 20 | 8 | 0 / 4 | 5 |
| Spectral fit, six sweeps | 48 / 26 / 33 | 20 | 8 | 49 / 8 | 5 |
| Light, both mechanisms | 48 / 27 / 34 | 22 | 9 | 55 / 26 | 5 |
| Rate-tolerant, both mechanisms | 48 / 27 / 35 | 23 | 9 | 68 / 44 | 5 |

Iterative subtraction recovered nine more context snares than direct waveform comparison. They had the same triple counts. Six spectral sweeps improved context recovery but retained five false cymbals. **Only waveform-based comparisons increased complete triple counts.** The waveform-only path after subtraction matched the light path's triple result without introducing errors on these renders. It is reproducible with `changes(signal, evidence(signal, 'phase'), 'phase')`.

**Exact versus near.** Of the 24 exactly synchronous input triples, all three main paths found six complete triples. Three of the six shared one 5 ms detection tick. None shared the exact annotated tick. The increase from eight to nine one-tick detections overall came from an offset input. The counts for complete triples detected across different ticks were 12 for T6, 13 for light and 14 for rate-tolerant. These results do not demonstrate improved timing on synchronous inputs.

**Removal controls.** At ±50 ms, the all-three removal-controlled counts were 12, 14 and 15 for T6, light and rate-tolerant respectively. At ±25 ms they were 13, 15 and 16. The tighter window counts fewer pre-existing near-target false alarms in the corresponding two-hit observation. Across the four present/absent comparisons per class per scene, the 192 present cases yielded 190 / 127 / 131 hits for T6, 190 / 130 / 133 for light and 190 / 131 / 135 for rate-tolerant. Near the omitted strike all three had the same 25 / 6 / 14 false calls at ±50 ms and 19 / 6 / 14 at ±25 ms.

**Counterexamples.** On repeated samples the complete counts were 6 → 8 → 8 of 16. On rate- and color-varied strikes they were 6 → 6 → 7. On distinct takes they stayed at 8 of 16 with unchanged triple hits in every class. In scenes with a previous ringing cymbal, triple cymbal matches stayed at 13 of 24. The five added false calls were all spectral at the same background contact, 1.970 s into seed 55, in four repeated and one varied render. The nearest true cymbal was 730 ms away. This disagreement arose outside the intervention window. Counting only the removal control would miss it.

Across all matched renders T6 had 169 / 160 / 87 false calls by class at ±50 ms and 169 / 168 / 87 at ±25 ms. Both combined paths increased the cymbal count to 92, leaving the other classes unchanged. Both therefore **fail a no-increase requirement for cymbals**. On the additional drumless renders, all paths retained the three false kicks and added no calls. The 400 renders totaled 2,706.75 seconds, with 47,568 proposals. In the single-core run T6 used 393.20 seconds of wall time, light added 24.83 seconds and rate-tolerant added 60.31 seconds. The high-water mark was 232,944 KiB for the whole process.

## Uninterrupted 180-second training control

[The scaling probe](scale.mjs) uses one irregular 48 kHz input with a fixed set of three training excitations. Every third scene varies their speed and spectral balance. No division into scenes is supplied to the detector. The final signal produced 2,021 candidates and 550 T6 detections for 557 reference strikes.

| Method | Kick, snare, cymbal hits at ±50 ms | Hits at ±25 ms | Wall seconds | CPU seconds |
|---|---|---|---:|---:|
| T6 | 181 / 156 / 193 | 181 / 152 / 193 | 30.84 | 22.49 |
| Light | 181 / 166 / 194 | 181 / 162 / 194 | +2.96 | +2.08 |
| Rate-tolerant | 181 / 169 / 194 | 181 / 165 / 194 | +10.70 | +6.74 |

Neither path lost a match at either tolerance. False calls stayed at 12 / 6 / 2 at ±50 ms and 12 / 10 / 2 at ±25 ms. Each addition was timed independently from the original T6 output including the revised peak selection. These single observations used Node 24.22.3 pinned to one logical CPU on a busy Linux host. The process high-water mark was 202,260 KiB including rendering, T6 and both comparisons. It does not isolate transient memory per method. The results describe this control and host only.

## Reproduction

Use the prepared local training stock with the original sealed inventory. Run from the repository root in Node 24. Choose one available CPU in the current affinity set. The example uses logical CPU 2. Use a fresh output directory. No audio or dictionaries are written to disk.

```bash
W=scripts/research/listening/response7/overlap
STOCK=../sundrift-eval/lab/percussion/stock
OUT=$(mktemp -d ../sundrift-eval/lab/responses7/overlap/run.XXXXXX)
run_overlap() {
  nice -n 5 taskset -c 2 node --v8-pool-size=1 --max-old-space-size=480 "$@"
}
run_overlap node_modules/typescript/bin/tsc --ignoreConfig --noEmit --strict --allowImportingTsExtensions --moduleResolution bundler --module ESNext --target ES2022 --skipLibCheck "$W/experiment.ts"
run_overlap "$W/check.mjs" "$STOCK"
run_overlap "$W/scale.mjs" "$STOCK" "$OUT/scale.json" 180
run_overlap "$W/measure.mjs" "$STOCK" "$OUT/confirm.json" 48 16 --trace
```

The optional [diagnostic](diagnose.mjs) inspects training proposals before final matching. Use `run_overlap "$W/diagnose.mjs" "$STOCK" "$OUT/diagnostic.json" 16 all` for the pilot seeds under the current implementation. The score files record the source hashes, detector digest and Node version. The short invariants check zero and short input, deterministic output, channel cancellation, and preservation of existing calls at nominal and perturbed cutoffs on the selected probes. They do not replace the complete operating-point audit.
