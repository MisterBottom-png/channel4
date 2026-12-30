# Sundrift · Offline drum scores

**[Independent results and decision](TRANSFER.md)** · [Research](TRIPLE.md) · [Frozen control](GHOST.md) · [Playable version](https://github.com/MisterBottom-png/channel4/tree/sundrift) · [Numerical files](scores)

The comparison uses the frozen **8,568-byte** detector and a **10,000-byte** research export. These are development results on 5,032 clips with 21,719 labelled events. Multiple variants share a background. These scores describe controlled mixtures and do not estimate accuracy on complete songs. The playable version is unchanged.

[Every quiet snare and miss stage](scores/TRACE.md) · [One-time test on two unseen kits](scores/FRESH.md) · [All 114 saved fits and 17 export trials](scores/EXPERIMENTS.md)

[Music, melody and structure results](scores/MUSIC.md) · [Earlier eight-sheet workbook](scores/initial-results.xlsx) · [Single transfer protocol](../../scripts/research/listening/triple/TRANSFER.md)

[Offline viewer and all CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Browser timings](scores/BROWSER.md) · [Guide to every table](scores/README.md) · [Rebuild the model](../../scripts/research/listening/triple-report/README.md)

## What changed

| Pooled at ±50 ms | Frozen | Experiment | Difference |
| --- | ---: | ---: | ---: |
| Precision | 89.83% | 90.04% | +0.21 pp |
| Recall | 65.14% | 65.53% | +0.39 pp |
| F1 | 75.52% | 75.85% | +0.34 pp |
| Matched hits | 14148 | 14233 | +85 |
| Detections | 15750 | 15808 | +58 |
| False calls | 1602 | 1575 | -27 |
| False calls per minute | 9.28 | 9.13 | -0.16 |

## Development requirements

| Measure | Frozen | Experiment | Change | Goal |
| --- | ---: | ---: | ---: | ---: |
| Original · mean class F1 | 93.93% | 94.06% | +0.13 pp | ≥93% |
| Harder · mean class F1 | 92.11% | 92.30% | +0.19 pp | ≥90% |
| Development kit F1 | 86.56% | 86.73% | +0.17 pp | ≥85% |
| Kit snare precision | 89.94% | 89.94% | 0 pp | ≥79.38% |
| Kit snare recall | 80.34% | 80.34% | 0 pp | ≥75% |
| Dense F1 | 66.03% | 66.29% | +0.26 pp | ≥66.03% |
| Dense precision | 87.95% | 88.38% | +0.43 pp | — |
| Dense recall | 52.86% | 53.04% | +0.18 pp | ≥40% |
| Quiet mix F1 | 61.01% | 61.16% | +0.15 pp | — |
| Quiet snares | 74/684 · 10.82% | 74/684 · 10.82% | 0 | ≥74 |
| Dense false calls | 81 | 78 | -3 | ≤81 |
| Quiet panel · drumless | 29 | 28 | -1 | ≤29 |
| Quiet panel · with drums | 159 | 158 | -1 | ≤159 |
| False kicks near bass | 31 | 31 | 0 | ≤20 |

The bass count is based on the nearest annotated excitation. It cannot establish the cause. The recent experiment passed **27/27 · 100.00%** registered cutoff checks. Requiring all tighter nominal conditions simultaneously gave **2/27 · 7.41%**. [Every cutoff and failure](scores/cutoffs.csv)

## Three drums in the same mixture

Each of the 384 matched backgrounds is rendered eight ways. Complete means every added drum matched within the tolerance. Same tick means all three matched at one 5 ms proposal. A removal control requires the right hit to disappear when just that drum is taken out. The 136 synchronous additions form a narrower subset.

### ±50 ms

| Measure | Frozen | Experiment | Change | 95% interval, pp |
| --- | ---: | ---: | ---: | ---: |
| Kick | 296/384 · 77.08% | 302/384 · 78.65% | +1.56 pp | +0.52 to +2.86 |
| Snare | 192/384 · 50.00% | 197/384 · 51.30% | +1.3 pp | +0.26 to +2.6 |
| Cymbal | 185/384 · 48.18% | 193/384 · 50.26% | +2.08 pp | +0.78 to +3.65 |
| Lowest recall | 185/384 · 48.18% | 193/384 · 50.26% | +2.08 pp | +0.52 to +3.39 |
| Complete | 57/384 · 14.84% | 65/384 · 16.93% | +2.08 pp | +0.78 to +3.65 |
| Same tick | 15/384 · 3.91% | 16/384 · 4.17% | +0.26 pp | 0 to +0.78 |
| All three pass removals | 37/384 · 9.64% | 41/384 · 10.68% | +1.04 pp | +0.26 to +2.08 |
| Complete without extras | 45/384 · 11.72% | 53/384 · 13.80% | +2.08 pp | — |
| Kick passes removal | 269/384 · 70.05% | 275/384 · 71.61% | +1.56 pp | — |
| Kick fired when removed | 29/384 · 7.55% | 28/384 · 7.29% | -0.26 pp | — |
| Snare passes removal | 131/384 · 34.11% | 136/384 · 35.42% | +1.3 pp | — |
| Snare fired when removed | 62/384 · 16.15% | 62/384 · 16.15% | 0 pp | — |
| Cymbal passes removal | 182/384 · 47.40% | 190/384 · 49.48% | +2.08 pp | — |
| Cymbal fired when removed | 3/384 · 0.78% | 3/384 · 0.78% | 0 pp | — |
| Complete · synchronous | 25/136 · 18.38% | 29/136 · 21.32% | +2.94 pp | — |
| Same tick · synchronous | 7/136 · 5.15% | 7/136 · 5.15% | 0 pp | — |
| Kick · synchronous | 109/136 · 80.15% | 111/136 · 81.62% | +1.47 pp | — |
| Snare · synchronous | 71/136 · 52.21% | 74/136 · 54.41% | +2.21 pp | — |
| Cymbal · synchronous | 67/136 · 49.26% | 71/136 · 52.21% | +2.94 pp | — |

### ±25 ms

| Measure | Frozen | Experiment | Change | 95% interval, pp |
| --- | ---: | ---: | ---: | ---: |
| Kick | 295/384 · 76.82% | 301/384 · 78.39% | +1.56 pp | +0.52 to +2.86 |
| Snare | 189/384 · 49.22% | 194/384 · 50.52% | +1.3 pp | +0.26 to +2.6 |
| Cymbal | 182/384 · 47.40% | 190/384 · 49.48% | +2.08 pp | +0.78 to +3.65 |
| Lowest recall | 182/384 · 47.40% | 190/384 · 49.48% | +2.08 pp | +0.52 to +3.39 |
| Complete | 55/384 · 14.32% | 63/384 · 16.41% | +2.08 pp | +0.78 to +3.65 |
| Same tick | 15/384 · 3.91% | 16/384 · 4.17% | +0.26 pp | 0 to +0.78 |
| All three pass removals | 38/384 · 9.90% | 42/384 · 10.94% | +1.04 pp | +0.26 to +2.08 |
| Complete without extras | 43/384 · 11.20% | 51/384 · 13.28% | +2.08 pp | — |
| Kick passes removal | 274/384 · 71.35% | 280/384 · 72.92% | +1.56 pp | — |
| Kick fired when removed | 23/384 · 5.99% | 22/384 · 5.73% | -0.26 pp | — |
| Snare passes removal | 134/384 · 34.90% | 139/384 · 36.20% | +1.3 pp | — |
| Snare fired when removed | 56/384 · 14.58% | 56/384 · 14.58% | 0 pp | — |
| Cymbal passes removal | 179/384 · 46.61% | 187/384 · 48.70% | +2.08 pp | — |
| Cymbal fired when removed | 3/384 · 0.78% | 3/384 · 0.78% | 0 pp | — |
| Complete · synchronous | 24/136 · 17.65% | 28/136 · 20.59% | +2.94 pp | — |
| Same tick · synchronous | 7/136 · 5.15% | 7/136 · 5.15% | 0 pp | — |
| Kick · synchronous | 108/136 · 79.41% | 110/136 · 80.88% | +1.47 pp | — |
| Snare · synchronous | 71/136 · 52.21% | 74/136 · 54.41% | +2.21 pp | — |
| Cymbal · synchronous | 65/136 · 47.79% | 69/136 · 50.74% | +2.94 pp | — |

Intervals use 5,000 paired resamples of backgrounds within the two development kits. They exclude uncertainty from selecting the models or changing kits. Percentage points are abbreviated pp. An em dash marks a rate with no denominator or an uncomputed interval. Negative-only panels are judged by false calls. Changes use the unrounded scores.

## All clips by class

| ±ms | Class | Version | True events | Found | Missed | False | False/min | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | Pooled | Frozen | 21719 | 14148 | 7571 | 1602 | 9.28 | 89.83% | 65.14% | 75.52% |
| 50 | Pooled | Experiment | 21719 | 14233 | 7486 | 1575 | 9.13 | 90.04% | 65.53% | 75.85% |
| 50 | Kick | Frozen | 6220 | 4048 | 2172 | 578 | 3.35 | 87.51% | 65.08% | 74.65% |
| 50 | Kick | Experiment | 6220 | 4087 | 2133 | 557 | 3.23 | 88.01% | 65.71% | 75.24% |
| 50 | Snare | Frozen | 7668 | 4162 | 3506 | 887 | 5.14 | 82.43% | 54.28% | 65.46% |
| 50 | Snare | Experiment | 7668 | 4182 | 3486 | 882 | 5.11 | 82.58% | 54.54% | 65.69% |
| 50 | Cymbal | Frozen | 7831 | 5938 | 1893 | 137 | 0.79 | 97.74% | 75.83% | 85.40% |
| 50 | Cymbal | Experiment | 7831 | 5964 | 1867 | 136 | 0.79 | 97.77% | 76.16% | 85.62% |
| 25 | Pooled | Frozen | 21719 | 13936 | 7783 | 1814 | 10.51 | 88.48% | 64.17% | 74.39% |
| 25 | Pooled | Experiment | 21719 | 14021 | 7698 | 1787 | 10.36 | 88.70% | 64.56% | 74.72% |
| 25 | Kick | Frozen | 6220 | 4020 | 2200 | 606 | 3.51 | 86.90% | 64.63% | 74.13% |
| 25 | Kick | Experiment | 6220 | 4059 | 2161 | 585 | 3.39 | 87.40% | 65.26% | 74.72% |
| 25 | Snare | Frozen | 7668 | 4121 | 3547 | 928 | 5.38 | 81.62% | 53.74% | 64.81% |
| 25 | Snare | Experiment | 7668 | 4141 | 3527 | 923 | 5.35 | 81.77% | 54.00% | 65.05% |
| 25 | Cymbal | Frozen | 7831 | 5795 | 2036 | 280 | 1.62 | 95.39% | 74.00% | 83.35% |
| 25 | Cymbal | Experiment | 7831 | 5821 | 2010 | 279 | 1.62 | 95.43% | 74.33% | 83.57% |

### Gains and losses, counted separately

| ±ms | Class | Hits gained | Hits lost | False added | False removed | False retained |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | Kick | 39 | 0 | 3 | 24 | 554 |
| 50 | Snare | 20 | 0 | 5 | 10 | 877 |
| 50 | Cymbal | 27 | 1 | 0 | 1 | 136 |
| 25 | Kick | 39 | 0 | 3 | 24 | 582 |
| 25 | Snare | 20 | 0 | 5 | 10 | 918 |
| 25 | Cymbal | 27 | 1 | 0 | 1 | 279 |

## Individual panels

These panel rows pool class counts. The first two acceptance gates above instead average the three class F1 values equally. The development kit of 540 clips is separate from the historical 540.

### Development at ±50 ms

| Panel | Clips | Frozen hits | Test hits | Frozen F1 | Test F1 | Δ F1 | Frozen FP | Test FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 32 | 1160/1298 | 1163/1298 | 93.97% | 94.09% | +0.13 pp | 11 | 11 |
| Harder | 32 | 477/536 | 478/536 | 92.17% | 92.37% | +0.19 pp | 22 | 21 |
| Development kit | 540 | 441/540 | 441/540 | 86.56% | 86.73% | +0.17 pp | 38 | 36 |
| Dense mixes | 112 | 591/1118 | 593/1118 | 66.03% | 66.29% | +0.26 pp | 81 | 78 |
| Pitched negatives | 32 | — | — | — | — | — | 1 | 1 |
| String negatives | 96 | — | — | — | — | — | 15 | 15 |
| Quiet mixes | 240 | 1684/3648 | 1689/3648 | 61.01% | 61.16% | +0.15 pp | 188 | 186 |
| Calibration | 300 | 230/300 | 230/300 | 83.03% | 83.18% | +0.15 pp | 24 | 23 |
| Matched contrast | 288 | 1947/2825 | 1969/2825 | 77.32% | 77.93% | +0.61 pp | 264 | 259 |
| Snare wires | 288 | 2584/4414 | 2601/4414 | 70.17% | 70.50% | +0.33 pp | 367 | 364 |
| Gogodze additions | 1536 | 2600/3464 | 2619/3464 | 81.56% | 82.01% | +0.45 pp | 312 | 304 |
| Wilkinson additions | 1536 | 2434/3576 | 2450/3576 | 77.40% | 77.74% | +0.34 pp | 279 | 277 |

### Development at ±25 ms

| Panel | Clips | Frozen hits | Test hits | Frozen F1 | Test F1 | Δ F1 | Frozen FP | Test FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 32 | 1160/1298 | 1163/1298 | 93.97% | 94.09% | +0.13 pp | 11 | 11 |
| Harder | 32 | 477/536 | 478/536 | 92.17% | 92.37% | +0.19 pp | 22 | 21 |
| Development kit | 540 | 438/540 | 438/540 | 85.97% | 86.14% | +0.17 pp | 41 | 39 |
| Dense mixes | 112 | 580/1118 | 582/1118 | 64.80% | 65.06% | +0.26 pp | 92 | 89 |
| Pitched negatives | 32 | — | — | — | — | — | 1 | 1 |
| String negatives | 96 | — | — | — | — | — | 15 | 15 |
| Quiet mixes | 240 | 1626/3648 | 1631/3648 | 58.91% | 59.06% | +0.15 pp | 246 | 244 |
| Calibration | 300 | 230/300 | 230/300 | 83.03% | 83.18% | +0.15 pp | 24 | 23 |
| Matched contrast | 288 | 1909/2825 | 1931/2825 | 75.81% | 76.43% | +0.62 pp | 302 | 297 |
| Snare wires | 288 | 2511/4414 | 2528/4414 | 68.19% | 68.52% | +0.33 pp | 440 | 437 |
| Gogodze additions | 1536 | 2580/3464 | 2599/3464 | 80.93% | 81.38% | +0.46 pp | 332 | 324 |
| Wilkinson additions | 1536 | 2425/3576 | 2441/3576 | 77.12% | 77.46% | +0.34 pp | 288 | 286 |

## Calibrated experiments

Each line uses the best permitted low network for that upper network, including both timing guards. This is a joint development comparison. The [controlled trials](TRIPLE.md) hold other factors fixed. Improving one column alone cannot select an export. All choices use the same frozen comparison.

| Upper network | K / S / C of 384 | Minimum | Complete | Same tick | All removals | Quiet | Bass FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| veil_tail_top | 302 / 194 / 189 | 49.22% | 64/384 · 16.67% | 15/384 · 3.91% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| look_edge_top | 302 / 195 / 190 | 49.48% | 65/384 · 16.93% | 18/384 · 4.69% | 42/384 · 10.94% | 74/684 · 10.82% | 31 |
| subtle | 302 / 193 / 191 | 49.74% | 64/384 · 16.67% | 16/384 · 4.17% | 40/384 · 10.42% | 74/684 · 10.82% | 31 |
| look_diff_top | 302 / 196 / 190 | 49.48% | 65/384 · 16.93% | 16/384 · 4.17% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| simulated | 302 / 193 / 192 | 50.00% | 62/384 · 16.15% | 15/384 · 3.91% | 40/384 · 10.42% | 74/684 · 10.82% | 31 |
| look_normal_high | 302 / 199 / 189 | 49.22% | 64/384 · 16.67% | 15/384 · 3.91% | 43/384 · 11.20% | 74/684 · 10.82% | 31 |
| free_tail_high | 302 / 197 / 189 | 49.22% | 64/384 · 16.67% | 16/384 · 4.17% | 41/384 · 10.68% | 75/684 · 10.96% | 31 |
| mined | 302 / 198 / 191 | 49.74% | 68/384 · 17.71% | 16/384 · 4.17% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| dye_tail_top | 302 / 196 / 193 | 50.26% | 65/384 · 16.93% | 16/384 · 4.17% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| fade_tail_top | 302 / 197 / 190 | 49.48% | 68/384 · 17.71% | 16/384 · 4.17% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| dye_edge_top | 302 / 199 / 191 | 49.74% | 69/384 · 17.97% | 16/384 · 4.17% | 46/384 · 11.98% | 74/684 · 10.82% | 31 |
| dye_normal_high | 302 / 197 / 193 | 50.26% | 65/384 · 16.93% | 16/384 · 4.17% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| dye_diff_top | 302 / 196 / 191 | 49.74% | 65/384 · 16.93% | 15/384 · 3.91% | 42/384 · 10.94% | 74/684 · 10.82% | 31 |
| dye_time | 302 / 193 / 189 | 49.22% | 61/384 · 15.89% | 15/384 · 3.91% | 40/384 · 10.42% | 74/684 · 10.82% | 31 |
| dye_shine | 302 / 194 / 191 | 49.74% | 63/384 · 16.41% | 15/384 · 3.91% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| dye_lift | 301 / 195 / 187 | 48.70% | 61/384 · 15.89% | 16/384 · 4.17% | 40/384 · 10.42% | 75/684 · 10.96% | 31 |
| fade_time | 302 / 195 / 188 | 48.96% | 63/384 · 16.41% | 15/384 · 3.91% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| fade_shine | 302 / 195 / 189 | 49.22% | 65/384 · 16.93% | 16/384 · 4.17% | 42/384 · 10.94% | 74/684 · 10.82% | 31 |
| cx6-slope | 302 / 196 / 192 | 50.00% | 66/384 · 17.19% | 18/384 · 4.69% | 43/384 · 11.20% | 74/684 · 10.82% | 31 |
| cx6-slope-pair | 302 / 194 / 192 | 50.00% | 64/384 · 16.67% | 17/384 · 4.43% | 41/384 · 10.68% | 74/684 · 10.82% | 31 |
| cx6-wash | 301 / 196 / 190 | 49.48% | 65/384 · 16.93% | 19/384 · 4.95% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| cx6-wash-pair | 302 / 197 / 187 | 48.70% | 64/384 · 16.67% | 19/384 · 4.95% | 43/384 · 11.20% | 74/684 · 10.82% | 31 |
| sx6wire | 302 / 193 / 192 | 50.00% | 64/384 · 16.67% | 16/384 · 4.17% | 40/384 · 10.42% | 75/684 · 10.96% | 31 |
| sx6peak | 302 / 194 / 193 | 50.26% | 63/384 · 16.41% | 15/384 · 3.91% | 40/384 · 10.42% | 75/684 · 10.96% | 31 |
| sx6buzz | 302 / 195 / 193 | 50.26% | 63/384 · 16.41% | 15/384 · 3.91% | 40/384 · 10.42% | 74/684 · 10.82% | 31 |
| sx6bands | 302 / 194 / 192 | 50.00% | 63/384 · 16.41% | 16/384 · 4.17% | 40/384 · 10.42% | 74/684 · 10.82% | 31 |
| ex6_contact | 302 / 198 / 190 | 49.48% | 63/384 · 16.41% | 15/384 · 3.91% | 42/384 · 10.94% | 74/684 · 10.82% | 31 |
| ex6_peak | 302 / 195 / 190 | 49.48% | 64/384 · 16.67% | 15/384 · 3.91% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| ex6_pool | 302 / 197 / 191 | 49.74% | 66/384 · 17.19% | 16/384 · 4.17% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| ex6_full | 302 / 198 / 190 | 49.48% | 69/384 · 17.97% | 17/384 · 4.43% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| tx6_snare_labels | 302 / 195 / 192 | 50.00% | 63/384 · 16.41% | 16/384 · 4.17% | 39/384 · 10.16% | 74/684 · 10.82% | 31 |
| tx6_snare_student | 302 / 195 / 193 | 50.26% | 63/384 · 16.41% | 15/384 · 3.91% | 40/384 · 10.42% | 75/684 · 10.96% | 31 |
| tx6_cymbal_labels | 302 / 196 / 192 | 50.00% | 66/384 · 17.19% | 18/384 · 4.69% | 44/384 · 11.46% | 74/684 · 10.82% | 31 |
| tx6_cymbal_student | 302 / 195 / 192 | 50.00% | 65/384 · 16.93% | 17/384 · 4.43% | 42/384 · 10.94% | 74/684 · 10.82% | 31 |

## Earlier tests

These are the benchmarks of the frozen control. See the [transfer report](TRANSFER.md) for the comparison with the final experiment.

| Panel | Clips | Found | Precision | Recall | F1 50 | F1 25 | Drumless FP | Active FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 219/366 | 71.80% | 59.84% | 65.28% | 65.28% | 16 | 70 |
| Historical 1,080 | 1080 | 758/1080 | 87.43% | 70.19% | 77.86% | 77.76% | 7 | 102 |
| Original reserved | 64 | 2207/2571 | 99.15% | 85.84% | 92.02% | 92.02% | 0 | 19 |
| Harder reserved | 64 | 952/1098 | 98.14% | 86.70% | 92.07% | 92.07% | 0 | 18 |
| Pitched reserved | 128 | 738/924 | 93.54% | 79.87% | 86.16% | 86.16% | 7 | 44 |
| String recordings | 120 | — | — | — | — | — | 217 | 0 |
| Other kits | 480 | 3684/7379 | 83.50% | 49.93% | 62.49% | 61.78% | 240 | 488 |
| Sympathetic wire | 432 | 4101/6822 | 85.53% | 60.11% | 70.60% | 69.57% | 18 | 676 |
| Quiet repeat | 480 | 3397/7248 | 88.21% | 46.87% | 61.21% | 59.41% | 50 | 404 |
| Dense repeat | 224 | 1149/2269 | 84.61% | 50.64% | 63.36% | 61.98% | 27 | 182 |

### Export and reproducibility

Frozen 8568 bytes in JSON and 6358 bytes binary. Research export 10000 bytes in JSON and 7434 bytes binary. The complete file includes weights, feature identifiers, cutoff and quantization values, digest, text envelope and final newline. Budget used 100.00%.

The JavaScript evaluator reproduced 565,821 exported decisions from the independent numerical implementation with 0 threshold disagreements and a maximum score error of 2.331e-15. This is implementation parity. Converting float weights to INT8 can still change individual decisions.

Export SHA-256 `a2439b7457f889f3fde0149b7ea465d98e758207f10ba5dbe2c2e8da74e551f4`. The selected low and high networks are `bx6_motion_protect/hold2` and `dye_normal_high/hold2`. The original game files and frozen weights stay separate.

### Tables and research

[All panels and class metrics](scores/panels.csv) · [Subgroup recall](scores/recall.csv) · [Matched additions and removals](scores/paired-additions.csv) · [Miss stages](scores/stages.csv) · [27 cutoffs](scores/cutoffs.csv) · [Upper-head comparisons](scores/heads.csv) · [Historical versions](scores/history.csv) · [75 drumless recordings](scores/VETO.md) · [Earlier recording counts](ghost-veto.csv) · [Machine-readable comparison](scores/development.json.gz)

[Research sources](RESEARCH.md) · [Structure](STRUCTURE.md) · [Arrangement](ARRANGEMENT.md) · [Earlier analysis](EXPERIMENTS.md) · [Percussion](PERCUSSION.md) · [Quiet hits](QUIET.md) · [Previous control](GHOST.md) · [Simultaneous hits](TRIPLE.md)
