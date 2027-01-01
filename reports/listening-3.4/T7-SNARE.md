# T7 snares: more than twice the snares, no more false kicks

**Accepted. On 78 new real songs T7 snares finds 2,645 of 5,414 snares, against 1,210 for T7 strict, with 359 false kicks against 366 and 27% fewer false hits in total.** It replaces T7 strict as the recommended T7. It is a complete file of 9,722 bytes. T6, the earlier T7 files and the live game are unchanged.

[Rule, written first](../../scripts/research/listening/t7/SNARE.md) · [Frozen hashes](../../scripts/research/listening/t7/snare/frozen.json) · [Scores](t7/snare/scores.json) · [75 recordings](t7/snare/drumless.json) · [Browser](t7/snare/browser.json) · [Song credits](../../scripts/research/listening/t7/whole/credits.json) · [Previous round](T7-WHOLE.md)

File, rule and answer key hash were frozen and pushed (`e893971`) before the one test run.

## The rule

| Condition, against T7 strict | T7 strict | T7 snares | |
|---|---:|---:|---|
| New songs: more snares found | 1,210 | **2,645** | Pass |
| New songs: no more false kicks | 366 | **359** | Pass |
| New songs: no more false hits | 1,391 | **1,017** | Pass |
| New songs: F1 not lower | 68.21 | **76.09** | Pass |
| MDB: more snares found | 865 | **1,085** | Pass |
| MDB: no more false kicks | 387 | **257** | Pass |
| MDB F1 at least 70 | 72.67 | **74.95** | Pass |
| Old control F1 at least 90 | **95.79** | 93.11 | Pass |
| Old control drumless calls at most 10 | 1 | 1 | Pass |
| Kick F1 at least T6's, MDB (69.30) | 79.63 | **81.80** | Pass |
| Kick F1 at least T6's, old control (93.78) | **98.07** | 96.98 | Pass |

## Results, ±50 ms

Only the 78 songs and the new control are unseen. All other sets were scored in earlier rounds and are a second look.

False hits, with kick / snare / cymbal in brackets:

| Set | T6 | First T7 | T7 strict | Whole songs | **T7 snares** |
|---|---:|---:|---:|---:|---:|
| **78 new songs (main test)** | 2,635 (1105/741/789) | 4,680 (1228/666/2786) | 1,391 (366/129/896) | 1,020 (428/24/568) | 1,017 (359/144/514) |
| Real songs, kits never trained on, 19 | 2,620 (882/500/1238) | 3,833 (952/334/2547) | 1,065 (308/35/722) | 773 (516/7/250) | 717 (399/88/230) |
| Real songs, known kits, 16 | 1,882 (685/318/879) | 3,897 (839/649/2409) | 1,378 (332/221/825) | 1,129 (365/38/726) | 1,060 (310/77/673) |
| Slakh songs, kit never trained on, 13 | 425 (62/186/177) | 689 (213/102/374) | 230 (70/29/131) | 226 (83/5/138) | 203 (34/10/159) |
| Slakh, 57 older songs | 4,236 (2031/1053/1152) | 9,782 (3658/1182/4942) | 4,153 (1982/157/2014) | 4,594 (2195/63/2336) | 3,751 (1298/315/2138) |
| MDB, 23 real songs | 1,042 (643/183/216) | 1,703 (858/202/643) | 667 (387/34/246) | 531 (352/13/166) | 439 (257/40/142) |
| Neurofunk N15–N16 | 130 (33/49/48) | 169 (29/103/37) | 30 (11/11/8) | 16 (10/2/4) | 18 (2/4/12) |
| E-GMD mixtures | 1,486 (454/447/585) | 1,853 (592/314/947) | 942 (290/147/505) | 836 (293/58/485) | 813 (204/113/496) |
| Old control, 256 clips | 87 (25/14/48) | 293 (107/58/128) | 70 (32/11/27) | 90 (47/3/40) | 61 (14/15/32) |
| New control, 256 clips (new) | 34 (13/3/18) | 187 (68/31/88) | 43 (25/4/14) | 57 (26/0/31) | 52 (16/6/30) |
| IDMT drum loops, 95 | 389 (25/293/71) | 1,600 (161/1322/117) | 682 (77/541/64) | 304 (66/164/74) | 568 (80/428/60) |
| 13 mixtures without drums | 95 | 41 | 8 | 15 | 14 |
| 75 recordings without drums, 354 min | 89 | 0 | 1 | 1 | 3 |

F1:

| Set | T6 | First T7 | T7 strict | Whole songs | **T7 snares** |
|---|---:|---:|---:|---:|---:|
| **78 new songs (main test)** | 58.37 | 76.23 | 68.21 | 73.66 | 76.09 |
| Real songs, kits never trained on, 19 | 53.75 | 71.48 | 60.80 | 64.31 | 66.11 |
| Real songs, known kits, 16 | 47.82 | 62.16 | 51.58 | 62.24 | 64.94 |
| Slakh songs, kit never trained on, 13 | 65.86 | 85.77 | 81.45 | 81.48 | 85.82 |
| Slakh, 57 older songs | 63.60 | 81.19 | 72.71 | 80.67 | 83.43 |
| MDB, 23 real songs | 53.11 | 76.30 | 72.67 | 70.45 | 74.95 |
| Neurofunk N15–N16 | 56.29 | 92.06 | 90.77 | 87.70 | 90.18 |
| E-GMD mixtures | 61.30 | 78.70 | 67.18 | 62.15 | 67.17 |
| Old control, 256 clips | 91.02 | 95.69 | 95.79 | 89.58 | 93.11 |
| New control, 256 clips (new) | 92.63 | 96.40 | 96.62 | 91.24 | 94.13 |
| IDMT drum loops, 95 | 89.29 | 89.80 | 86.05 | 81.10 | 81.42 |

Snares found / kicks found:

| Set | T6 | First T7 | T7 strict | Whole songs | **T7 snares** |
|---|---:|---:|---:|---:|---:|
| **78 new songs (main test)** | 27.1% / 74.5% | 47.9% / 83.5% | 22.3% / 72.7% | 28.6% / 82.8% | 48.9% / 81.3% |
| Real songs, kits never trained on, 19 | 23.7% / 66.5% | 48.7% / 72.6% | 20.2% / 62.4% | 23.9% / 74.6% | 39.8% / 71.7% |
| Real songs, known kits, 16 | 13.0% / 57.9% | 28.3% / 67.2% | 10.9% / 58.5% | 17.1% / 72.8% | 27.5% / 70.3% |
| Slakh songs, kit never trained on, 13 | 32.7% / 98.9% | 47.8% / 99.4% | 33.2% / 99.1% | 39.7% / 99.8% | 48.8% / 99.8% |
| Slakh, 57 older songs | 37.7% / 85.6% | 61.0% / 87.6% | 35.0% / 85.0% | 45.5% / 90.8% | 64.7% / 86.8% |
| MDB, 23 real songs | 22.1% / 75.2% | 52.2% / 90.3% | 32.6% / 82.8% | 26.3% / 83.0% | 40.9% / 80.8% |
| Neurofunk N15–N16 | 27.6% / 93.5% | 73.4% / 100.0% | 59.7% / 100.0% | 47.4% / 99.8% | 55.5% / 98.8% |
| E-GMD mixtures | 46.4% / 61.5% | 65.1% / 81.1% | 47.6% / 75.0% | 22.0% / 71.6% | 39.5% / 68.4% |
| Old control, 256 clips | 81.4% / 89.8% | 96.6% / 99.2% | 93.2% / 98.4% | 77.0% / 95.8% | 88.2% / 95.1% |
| New control, 256 clips (new) | 84.6% / 91.2% | 97.3% / 99.7% | 93.7% / 98.8% | 81.2% / 97.5% | 89.3% / 97.2% |
| IDMT drum loops, 95 | 91.9% / 95.5% | 98.5% / 98.3% | 88.5% / 92.8% | 37.2% / 96.0% | 79.9% / 89.1% |

| T7 snares against T7 strict | Change in false hits, 95% interval | Change in F1, 95% interval |
|---|---:|---:|
| **78 new songs (main test)** | −374 (−636 to −144) | +7.88 (6.45 to 9.33) |
| Real songs, kits never trained on, 19 | −348 (−710 to −52) | +5.31 (2.09 to 8.92) |
| Real songs, known kits, 16 | −318 (−854 to 124) | +13.36 (7.67 to 19.61) |
| Slakh songs, kit never trained on, 13 | −27 (−102 to 51) | +4.37 (1.62 to 7.88) |
| Slakh, 57 older songs | −402 (−1,153 to 262) | +10.72 (8.13 to 13.81) |
| MDB, 23 real songs | −228 (−454 to −39) | +2.28 (−0.57 to 5.18) |
| Neurofunk N15–N16 | −12 (−24 to 0) | −0.59 (−1.16 to 0.01) |
| E-GMD mixtures | −129 (−284 to 3) | −0.01 (−2.71 to 2.67) |
| Old control, 256 clips | −9 (−29 to 11) | −2.68 (−3.41 to −2.00) |
| New control, 256 clips (new) | +9 (−8 to 27) | −2.49 (−3.20 to −1.83) |
| IDMT drum loops, 95 | −114 (−291 to 51) | −4.63 (−7.63 to −1.83) |

## Where it is worse than T7 strict

- **False kicks on the 19 songs of the previous test:** 399 against 308. On the new songs, MDB, Slakh, E-GMD and neurofunk they are fewer. On the drum loops they are 80 against 77.
- **Plain material:** IDMT drum loops and both control sets lose F1. Snares found on the loops, E-GMD, the controls and neurofunk are fewer.
- **Without drums:** 14 false hits against 8 on the 13 mixtures, 3 against 1 on the 75 recordings, 7 drumless calls against 0 on the new control.
- **False snares on the new songs:** 144 against 129.
- **Half of all snares on the new songs are still missed.**

## How it was made

- **Why snares were missed.** On songs most missed snares fall together with a cymbal. In training such snares now weigh more, and so does "no kick" where another drum is hit.
- **A limit was replaced.** The previous rule asked for as many kicks found as T6 on one panel, which forces a loose kick cutoff. The new rule limits false kicks directly and judges the kick by F1. This was written before training.
- **The fallback form was needed.** No network met the first form of the kick limit. The second form, also written before training, is met by two of ten networks: `snare-d`, which scores 65.04 by the number that compares networks, and the older `whole-b` with 61.84. `snare-d` passes by a thin margin on the choosing songs (mean kick F1 83.49, needed 83.47). Six blends failed.
- **The cutoff search was corrected.** Its first pass stepped over the narrow valid range, so every cutoff is now tried.
- **Correction to the frozen rule file.** It says this fine search had covered every network and that only `snare-d` passed. Before the test it had covered six networks. The other four and the blends were searched after the test, which is when `whole-b` was found to pass too. It scores lower, so the choice does not change.
- **Training material** is that of the [previous round](T7-WHOLE.md), with its credits.
- **Checks:** same file on two exports, 688 of 688 events equal between the Python and TypeScript readers, same decisions in Node and Chromium on 1,351 events, every damaged file refused, and a second scorer written apart agrees on all 180 counts.

## The new test songs

78 songs by 78 artists from STAR Drums (Weber, Uhle, Müller, Lang 2025), built on MTG-Jamendo tracks under NC or SA licences: scoring only, not in this repository. The artists appear nowhere in training or choosing. The drum parts were replayed by that dataset on eight kits that were never trained or chosen on, though the previous test had scored them. Real recordings with live drums are covered only by MDB.
