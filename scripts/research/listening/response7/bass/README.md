# Within-recording evidence for a kick under bass

The [experiment](experiment.ts) tests whether an independently recurring low attack is still present after projecting out a sustained note. It returns kick score changes at existing T6 proposals only. The original waveform, other scores, 200 Hz clock, thresholds and peak selection stay unchanged. No model parameters, external references or persistent state are added. This is an offline, whole-recording method. It can use later occurrences in the same recording.

The frozen 10,000-byte T6 line has SHA-256 `a2439b7457f889f3fde0149b7ea465d98e758207f10ba5dbe2c2e8da74e551f4`. The candidate routine has SHA-256 `2f89e51a9f2543516375d49d4d83b66b67e77bcd497d953ca671922a5f2033c5`.

## What makes a change possible

1. Low-pass the 12 kHz mono stream at 400 Hz, retain every sixth sample and remove slow drift. A second centered 125 Hz low-pass reduces interference from snare bodies. A proposal lands at an exact multiple of ten samples on these 2 kHz views.
2. Find source examples within this recording. A kick example must be an accepted T6 kick scoring at least halfway from the cutoff to one, with attack power significantly above the previous and later windows. A pitched example requires low T6 kick support, a clear rise and a sustained periodic return at a lag between 3.5 and 28 ms. No true labels are used. Select at most 24 examples of each kind with at least 240 ms between examples. Exclude every example within 320 ms of the proposal under examination.
3. Use only 104–212 ms after the proposal to align a possible bass note on the wider view. Search ±16 ms, refine to 0.5 ms, then solve the signed least-squares fit between adjacent samples. For reference samples `u` and neighbour differences `v`, the interpolation fraction maximizing squared correlation to `x` is `(<x,v><u,u> − <x,u><u,v>) / (<x,u><v,v> − <x,v><u,v>)` when the fraction is interior. Compare both valid neighbours with the integer solution. This handles gain and polarity changes without fitting the initial attack.
4. Require the projected reference to explain at least 90% of the tail energy. Reuse its exact gain and delay on the lower view from −12 to +84 ms. A reduction in energy leaves a residual to test. If the note already explains at least 90% of the attack, and the residual lacks an independent recurring kick, reduce the original above-cutoff vote in proportion to the unexplained energy. Truncated tails are ineligible.
5. Test the residual, or the original attack when cancellation is unavailable, against the independently accepted kick examples. Require two examples, each explaining at least 75% of the attack and at least half the energy on each side of +26 ms with one shared gain. Use the second-best explained fraction as the proposed score. Only a local maximum of at least 0.005 with no accepted kick inside its 70 ms suppression interval can be promoted. This score measures waveform agreement and is not a calibrated probability.

All numerical choices above are fixed signal-processing and decision rules. Trusted references can be wrong. The time exclusions limit self-matching and do not guarantee distinct physical sources. Repeated bass notes always struck with the same drum are particularly difficult to disentangle.

## Controlled comparisons

The [generator](probes.mjs) uses only the existing isolated training inventory through `instruments(stock, 'train')`. That filter runs before waveform reads. The available training stock includes 16 kicks from each of Rusty and Unruly and 14 bass attacks from Swag. No songs, additional sources, held-out rows or performance negatives are used. No audio is written.

Each unmetered scene has eight irregularly separated slots. Three kick and three bass examples vary in level and overlapping percussion, a further slot adds other drums and one slot is the intervention. Order, sub-frame position, recording choice, level and room vary across scenes. Within a pair a single kick is introduced at a known isolated-component onset defined by a 5 ms RMS rise to 7.5% of peak. Both renders have identical interference, echo and noise, the same nonlinear transfer where applicable and one common final gain computed across both renders. Each render is analyzed alone. The target level takes four values across both kits. Previous examples are labelled and scored as ordinary events in both renders.

The [study](study.mjs) calls the frozen [adapter](../signal.mjs) and re-decodes every alternative with the original peak competition. It asserts exact preservation of both non-kick classes. In each clip it pairs the complete set of kick calls against all true kick events by maximum cardinality and minimum absolute timing error. Only then does it check whether the inserted kick matched. A clean recovery also requires no unmatched kick in its window in the absent render. Unmatched calls are themselves paired between versions at the same tolerance to expose additions and removals. Bass proximity in this local diagnostic means any bass within 50 ms, distinct from a nearest-excitation attribution.

* **Single** and **direct** use one or two agreeing kick examples, respectively, with no bass projection.
* **Integer** uses the complete procedure at integer 2 kHz shifts. **Wide** applies the complete procedure to the 400 Hz view alone.
* **Full** uses two kick examples, both views and fractional alignment. An initial training-source pilot revealed that snare energy in the wider view masked weak kicks. The lower view was introduced before the additional randomized comparison. No inference rule changes across those comparison scenes.

## Results on 128 new training-source scenes

The two tolerances, ±50 and ±25 ms, gave identical aggregate counts. Each row has 128 paired insertion trials. Overall matched and false events include the reference examples in both clips. A gain or loss counts an individual reference event changing status. No matched kick moved to another time in these runs.

| Version | Target hits | Alarm without target | Clean | All hits | Gained / lost | False | Added / removed | False near bass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| T6 | 76 | 7 | 70 | 932 | 0 / 0 | 63 | 0 / 0 | 43 |
| Single | 82 | 7 | 76 | 944 | 12 / 0 | 66 | 3 / 0 | 45 |
| Direct | 82 | 7 | 76 | 944 | 12 / 0 | 63 | 0 / 0 | 43 |
| Integer | 86 | 7 | 80 | 945 | 16 / 3 | 62 | 0 / 1 | 42 |
| Wide | 77 | 7 | 71 | 929 | 4 / 7 | 63 | 1 / 1 | 43 |
| Full | 84 | 7 | 78 | 943 | 14 / 3 | 62 | 0 / 1 | 42 |

| Context, 16 pairs each | T6 clean | Full clean | Full gains / losses across both clips |
|---|---:|---:|---:|
| Repeated source, changed level and interference | 9 | 11 | 2 / 0 |
| Same sources with speed, EQ, decay and saturation changes | 6 | 9 | 3 / 0 |
| Every strike from a different isolated recording | 8 | 8 | 0 / 0 |
| Every low reference pairs kick and bass | 7 | 8 | 6 / 2 |
| Bass references without kick examples | 11 | 11 | 0 / 0 |
| Kick references without bass, target under snare | 12 | 12 | 0 / 0 |
| Another bass attack during the tail | 9 | 9 | 0 / 0 |
| Reversed target polarity on kick and bass | 8 | 10 | 3 / 1 |

The full procedure earned nine clean recoveries and displaced one. Eleven proposed promotions came from ordinary waveform matches and three followed subtraction. Six downward proposal changes removed only one false call. The direct two-example control protected existing hits better here. The integer-shift variant slightly exceeded fractional alignment on recoveries, so this comparison does not establish a benefit from fractional shifts. These observations are conditional on the same limited training inventory. Some scene backgrounds are deliberately represented twice. No improvement was observed when every strike used a different recording.

The [individual loss replay](losses.mjs) found two distinct problems. In coupled scene 5, a real kick at 1.772 seconds disappeared in both renders. The supposed bass example at 3.920 seconds actually contained another kick. It explained 99.44% of the tail and removed the repeated drum along with the note. In polarity scene 11, the example at 1.875 seconds was genuine bass with no nearby kick. Its 99.38% tail fit still drove the score on the inserted kick at 1.276 seconds from 0.572 to 0.054. A small residual can contain a true weak attack. These losses argue against deploying a downward veto solely on the strength of the projected bass fit.

## Runtime

On the shared Linux host, the low-priority single-process run covered 1,322.23 seconds of generated input in 256 clips. T6 took a median 371.76 ms per clip. The full routine added a median 10.94 ms, 95th percentile 27.34 ms and total 2.70 ms per second of audio. The routine timing excludes re-decoding and scoring. The enclosing process with T6, all controls, data generation and scoring took 132.30 seconds, with a peak resident set of 198,088 KiB. These timings include scheduling delays and do not estimate phone performance. Only the summary and its integrity seal are saved.

## Reproduction

Run from the repository root with Node 24, the project TypeScript compiler and the existing sealed private training stock. The numerical tests exercise a signed fractional alignment, zero-energy degeneracies and abstention. The last two arguments to the study set the number of pairs per condition and the independent generator block. The eight-condition comparison uses 16 pairs per condition. Use an unused JSON filename to seal summary counts, timing and source hashes. The loss replay uses that same file.

```bash
A=scripts/research/listening/response7/bass
LAB=../sundrift-eval/lab
OUT="$LAB/responses7/bass/reproduce.json"
nice -n 10 node --max-old-space-size=512 --v8-pool-size=1 node_modules/typescript/bin/tsc --ignoreConfig --target es2022 --module esnext --moduleResolution bundler --allowImportingTsExtensions --noEmit --noUnusedParameters --noUnusedLocals --strict --skipLibCheck "$A/experiment.ts"
nice -n 10 node --max-old-space-size=512 --v8-pool-size=1 "$A/projection.test.mjs"
nice -n 10 node --max-old-space-size=512 --v8-pool-size=1 "$A/study.mjs" "$LAB" "$OUT" 16 1
nice -n 10 node --max-old-space-size=512 --v8-pool-size=1 "$A/losses.mjs" "$LAB" "$OUT"
```
