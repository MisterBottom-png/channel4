# Sundrift · Should we change the drum detector?

**Keep the 8,568-byte detector.** The 10,000-byte experiment found six more complete triples on two unseen drum kits. Its weakest drum class gained three hits, with a confidence interval that still includes zero. It also made more false calls on both historical panels with drums. No change was made to the playable branch, game model or Cloudflare site for this experiment.

[All development results](SCORES.md) · [Test scores](scores/TESTS.md) · [Unseen kits](scores/FRESH.md) · [Drumless veto](scores/VETO.md) · [Quiet hits](scores/TRACE.md) · [All experiments](scores/EXPERIMENTS.md) · [Other music analysis](scores/MUSIC.md)

The [frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599) predates any predictions on these test panels. Inference saw only the current mixed buffer and fixed parameters. The control reproduced the archived forecasts on all ten historical and replication panels. The two new recording sessions were used once. No alternative setting was tried after seeing their results.

[Offline viewer and all CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Table guide](scores/README.md) · [Rebuild the model and verify the evidence](../../scripts/research/listening/triple-report/README.md)

## Two unseen kits

| Measure at ±50 ms | Frozen | Experiment |
| --- | ---: | ---: |
| Matched hits | 4756 | 4776 |
| False alarms | 803 | 799 |
| Precision | 85.55% | 85.67% |
| Recall | 68.10% | 68.38% |
| F1 | 75.84% | 76.06% |
| Lowest triple recall | 157/384 · 40.89% | 160/384 · 41.67% |
| Kick | 318/384 · 82.81% | 320/384 · 83.33% |
| Snare | 157/384 · 40.89% | 160/384 · 41.67% |
| Cymbal | 189/384 · 49.22% | 194/384 · 50.52% |
| Complete triples | 67/384 · 17.45% | 73/384 · 19.01% |
| Same timestamp | 24/384 · 6.25% | 26/384 · 6.77% |
| All three pass removal | 44/384 · 11.46% | 47/384 · 12.24% |

Out of 6,984 labels on 3,072 clips, the experiment gained 20 true hits and lost none at ±50 ms. It removed two false kicks and two false snares and introduced no new false calls. The paired F1 change was +0.22 pp with a 95% interval of 0.13 to 0.34 pp. Complete recovery increased by +1.56 pp with an interval of 0.52 to 2.86 pp. The lowest-class improvement had an interval of 0.00 to 1.82 pp. These bounds condition on two recording sessions. They do not estimate the accuracy of this detector on arbitrary music.

The 5,000 resamples preserve the eight versions of a background together. Triple intervals also preserve each kit’s share. Complete recovery needs all three reference matches, while same timestamp requires a single 5 ms output tick. Removal checks withhold credit if the detector already fired in a matched pair without the target strike.

## What blocked the change

| Measure | Frozen | Experiment | Goal |
| --- | ---: | ---: | ---: |
| False kicks near bass | 31 | 31 | ≤20 |
| 540 · F1 | 65.28% | 65.08% | ≥65.62% |
| 540 · cymbals | 25/127 · 19.69% | 25/127 · 19.69% | ≥56/127 · 44.09% |
| Historical 540 · active FP | 70 | 72 | ≤70 |
| 1,080 · snare recall | 46.39% | 46.39% | ≥63.95% |
| 1,080 · triple snares | 32/72 · 44.44% | 32/72 · 44.44% | ≥55/72 · 76.39% |
| Historical 1,080 · active FP | 102 | 105 | ≤102 |
| Weakest triple recall · lower 95% bound | 0 pp | 0 pp | >0 pp |

The 1,080 panel kept 62/72 triple kicks, 32/72 snares and 53/72 cymbals. It had 17 complete triples and six at one timestamp. These values did not change. At ±50 ms, the proposals covered all 72 groups. Every one of the 40 missed snares had a score below cutoff. On the 540 panel, 102 of 127 cymbals failed at that same step. The 540 and 1,080 are historical checks, never selection sets.

The 684 quiet snare contacts stayed at 74 detections. Of 610 misses, 579 were below the cutoff, 27 had no proposal and four were suppressed. A repeat gained one out of 1,406, and the separate earlier reserve kits lost one of 1,429. On the wire recordings, real soft hits increased from 388 to 389 of 1,092. Snare alarms near kicks increased from 248 to 249 of 802. Aggregate gains did not remove these weaknesses.

The [75 drumless recordings](scores/VETO.md) passed their historical vetoes, with 90 → 89 false calls across 354.09 minutes. Q10 lost one false kick. No other performance changed in count. The short string panel separately stayed at 217 false calls with two introduced and two removed.

## Coverage and precision

The development panels have 5,032 clips and 21,719 hits. The 11 test panels have 6,684 clips, 36,741 labelled events and 5.02 hours. These are counts of controlled mixtures, including multiple variants per background. The independent veto recordings are separate. A single combined percentage would give the larger sets more weight, so results stay separated by panel.

The control occupies 6,358 binary bytes. The correction adds 1,076 binary bytes including both networks, routing, scales and metadata. The complete JSON file grew from 8,568 to exactly 10,000 bytes. Both selected networks and the full export were independently refitted and rebuilt byte for byte. All 40 deliberate damage cases were rejected.

The exported JavaScript probabilities reproduced all 565,821 development threshold decisions from the independent numerical implementation. Quantization itself moved one development score across cutoff. On the 11 test panels, six of 1,131,495 scores crossed it between the float and exported corrections, four kicks and two snares. The fresh-kit float correction matched 4,778 hits to the export’s 4,776. Only exported results are used for the decision.

## Browser performance

Offline Chromium 156.0.8078.79 completed 96 detector passes with no HTTP requests. All event hashes agreed within a model across browser modes, including the fallback. Phone dimensions and artificial slowdown are software proxies. Physical handset performance remains unmeasured. [Time, CPU, peak memory and bytes](scores/BROWSER.md)

## Every recorded requirement

Here the original and harder development tests use the mean of the three class F1 values. Other panels use one score over all their detections. The 27 registered threshold perturbations passed. A separate stricter diagnostic would preserve the entire nominal margin for only 2/27 combinations. Both are tabulated in [the cutoff file](scores/cutoffs.csv). These requirements overlap and must be considered separately.

| Group | Measure | Frozen | Experiment | Goal | Outcome |
| --- | ---: | ---: | ---: | ---: | ---: |
| Development | Original mean class F1 | 93.93% | 94.06% | ≥93.00% | Pass |
| Development | Harder mean class F1 | 92.11% | 92.30% | ≥90.00% | Pass |
| Development | Development kit F1 | 86.56% | 86.73% | ≥85.00% | Pass |
| Development | Kit snare precision | 89.94% | 89.94% | ≥79.38% | Pass |
| Development | Kit snare recall | 80.34% | 80.34% | ≥75.00% | Pass |
| Development | Dense F1 | 66.03% | 66.29% | ≥66.03% | Pass |
| Development | Dense recall | 52.86% | 53.04% | ≥40.00% | Pass |
| Development | Dense false calls | 81 | 78 | ≤81 | Pass |
| Development | Quiet snares | 74/684 · 10.82% | 74/684 · 10.82% | ≥74/684 · 10.82% | Pass |
| Development | Quiet panel · drumless | 29 | 28 | ≤29 | Pass |
| Development | Quiet panel · active | 159 | 158 | ≤159 | Pass |
| Development | False kicks near bass | 31 | 31 | ≤20 | Fail |
| Development | Kick matches | 4048 | 4087 | ≥4048 | Pass |
| Development | Cutoff combinations | 27/27 · 100.00% | 27/27 · 100.00% | 27/27 | Pass |
| Development | Class and panel FP limits ±50 ms | 72 | 72 | 72 / 72 | Pass |
| Development | Class and panel FP limits ±25 ms | 72 | 72 | 72 / 72 | Pass |
| Historical 540 | 540 · F1 | 65.28% | 65.08% | ≥65.62% | Fail |
| Historical 540 | 540 · cymbals | 25/127 · 19.69% | 25/127 · 19.69% | ≥56/127 · 44.09% | Fail |
| Historical 540 | Historical 540 · drumless FP | 16 | 16 | ≤16 | Pass |
| Historical 540 | Historical 540 · active FP | 70 | 72 | ≤70 | Fail |
| Historical 1,080 | 1,080 · snare recall | 46.39% | 46.39% | ≥63.95% | Fail |
| Historical 1,080 | 1,080 · triple snares | 32/72 · 44.44% | 32/72 · 44.44% | ≥55/72 · 76.39% | Fail |
| Historical 1,080 | Historical 1,080 · drumless FP | 7 | 6 | ≤7 | Pass |
| Historical 1,080 | Historical 1,080 · active FP | 102 | 105 | ≤102 | Fail |
| Recordings | Piano FP | 2 | 2 | ≤196 | Pass |
| Recordings | Quartet FP | 50 | 49 | ≤118 | Pass |
| Recordings | 75 recordings · FP | 90 | 89 | ≤314 | Pass |
| Unseen kits | Weakest triple recall · lower 95% bound | 0 pp | 0 pp | >0 pp | Fail |
| Unseen kits | Complete triples · lower 95% bound | 0 pp | +0.52 pp | >0 pp | Pass |
| Unseen kits | All three pass removal | 44 | 47 | ≥44 | Pass |
| Unseen kits | DRS triple kick | 139/192 · 72.40% | 141/192 · 73.44% | ≥139/192 · 72.40% | Pass |
| Unseen kits | DRS false kick on removal | 9 | 9 | ≤9 | Pass |
| Unseen kits | DRS triple snare | 71/192 · 36.98% | 73/192 · 38.02% | ≥71/192 · 36.98% | Pass |
| Unseen kits | DRS false snare on removal | 21 | 21 | ≤21 | Pass |
| Unseen kits | DRS triple cymbal | 82/192 · 42.71% | 84/192 · 43.75% | ≥82/192 · 42.71% | Pass |
| Unseen kits | DRS false cymbal on removal | 0 | 0 | ≤0 | Pass |
| Unseen kits | Muldjord triple kick | 179/192 · 93.23% | 179/192 · 93.23% | ≥179/192 · 93.23% | Pass |
| Unseen kits | Muldjord false kick on removal | 9 | 9 | ≤9 | Pass |
| Unseen kits | Muldjord triple snare | 86/192 · 44.79% | 87/192 · 45.31% | ≥86/192 · 44.79% | Pass |
| Unseen kits | Muldjord false snare on removal | 19 | 19 | ≤19 | Pass |
| Unseen kits | Muldjord triple cymbal | 107/192 · 55.73% | 110/192 · 57.29% | ≥107/192 · 55.73% | Pass |
| Unseen kits | Muldjord false cymbal on removal | 9 | 9 | ≤9 | Pass |
| Unseen kits | No active or drumless FP increase per kit and family | 0 of 6 worse | 0 of 6 worse | 0 of 6 worse | Pass |
| Unseen kits | No drop in hits per kit and family | 0 of 6 worse | 0 of 6 worse | 0 of 6 worse | Pass |
| Export | Full serialized bytes | 8568 | 10000 | ≤10000 | Pass |
| Export | Independent implementation cutoff disagreements | — | 0 | 0 | Pass |
| Export | Independent refit | — | Identical | Identical | Pass |
| Export | Deliberately damaged exports | — | 40 rejected | All 40 rejected | Pass |
| Offline | Browser HTTP requests | — | 0 | 0 | Pass |
| Offline | Browser event replays | — | 96 matched | 96 matched | Pass |

[Download targets](scores/targets.csv) · [All per-clip changes](scores/transfer-clips.csv) · [Test panel rates](scores/transfer-panels.csv) · [Research and sources](TRIPLE.md) · [Methods](../../scripts/research/listening/triple/PROTOCOL.md)
