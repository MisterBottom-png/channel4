# T7 on whole songs: better on songs, not accepted

> Later round: [T7 snares](T7-SNARE.md) replaced T7 strict as the recommended T7.

**The new network beats T7 strict on the song test: 27% fewer false hits and 7% more real ones on 19 real songs with unseen kits. It is not accepted, because it scores 89.58 on the old control and the rule, written before training, asks for 90.** T7 strict stays the recommendation. T6, both earlier T7 files and the live game are unchanged.

[Rule, written first](../../scripts/research/listening/t7/WHOLE.md) · [Frozen hashes](../../scripts/research/listening/t7/whole/frozen.json) · [Scores](t7/whole/scores.json) · [75 recordings](t7/whole/drumless.json) · [Browser](t7/whole/browser.json) · [Song credits](../../scripts/research/listening/t7/whole/credits.json) · [T7 strict report](T7-STRICT.md)

The file is 9,716 bytes. File, rule and answer key hash were frozen and pushed (`1970593`) before the one test run.

## The rule

| Condition | T7 strict | New network | |
|---|---:|---:|---|
| Main test: fewer false hits | 1,065 | **773** | Pass |
| Main test: more real hits found | 10,987 | **11,781** | Pass |
| MDB F1 at least 70 | 72.67 | 70.45 | Pass |
| Old control F1 at least 90 | 95.79 | **89.58** | **Fail** |
| Old control drumless calls at most 10 | 1 | 0 | Pass |
| Kick F1 at least T6's, MDB (69.30) | 79.63 | 80.66 | Pass |
| Kick F1 at least T6's, old control (93.78) | 98.07 | 96.21 | Pass |

On a new control made for this test it scores 91.68. The rule names no choice between the two controls, and the old one is the set the 90% target was set on, so the result counts as a fail.

## Results, ±50 ms

False hits, with kick / snare / cymbal in brackets.

| Set | T6 | First T7 | T7 strict | New network |
|---|---:|---:|---:|---:|
| **Real songs, unseen kits, 19 (new)** | 2,620 (882/500/1238) | 3,833 (952/334/2547) | 1,065 (308/35/722) | **773** (516/7/250) |
| Real songs, known kits, 16 (new) | 1,882 (685/318/879) | 3,897 (839/649/2409) | 1,378 (332/221/825) | **1,129** (365/38/726) |
| Slakh songs, unseen kit, 13 (new) | 425 (62/186/177) | 689 (213/102/374) | 230 (70/29/131) | **226** (83/5/138) |
| New control, 256 clips (new) | **32** (14/3/15) | 173 (71/31/71) | 40 (19/12/9) | 48 (16/4/28) |
| Slakh, 57 of the 60 older songs | 4,236 (2031/1053/1152) | 9,782 (3658/1182/4942) | **4,153** (1982/157/2014) | 4,594 (2195/63/2336) |
| MDB, 23 real songs | 1,042 (643/183/216) | 1,703 (858/202/643) | 667 (387/34/246) | **531** (352/13/166) |
| Neurofunk N15–N16 | 130 (33/49/48) | 169 (29/103/37) | 30 (11/11/8) | **16** (10/2/4) |
| E-GMD mixtures | 1,486 (454/447/585) | 1,853 (592/314/947) | 942 (290/147/505) | **836** (293/58/485) |
| Old control, 256 clips | 87 (25/14/48) | 293 (107/58/128) | **70** (32/11/27) | 90 (47/3/40) |
| IDMT drum loops, 95 | 389 (25/293/71) | 1,600 (161/1322/117) | 682 (77/541/64) | **304** (66/164/74) |
| 13 mixtures without drums | 95 | 41 | **8** | 15 |
| 75 recordings without drums, 354 min | 89 | 0 | 1 | 1 |

| Set | Real hits: T6 | First T7 | T7 strict | New | F1: T6 | First T7 | T7 strict | New |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Real songs, unseen kits** | 9,815 / 24,087 | 15,528 | 10,987 | 11,781 | 53.75 | 71.48 | 60.80 | 64.31 |
| Real songs, known kits | 6,304 / 18,182 | 9,957 | 6,797 | 8,724 | 47.82 | 62.16 | 51.58 | 62.24 |
| Slakh, unseen kit | 3,857 / 7,431 | 6,097 | 5,264 | 5,264 | 65.86 | 85.77 | 81.45 | 81.48 |
| New control | 3,082 / 3,511 | 3,464 | 3,337 | 3,012 | 93.04 | 96.92 | 96.89 | 91.68 |
| Slakh, 57 older songs | 33,214 / 66,994 | 52,462 | 40,644 | 48,396 | 63.60 | 81.19 | 72.71 | 80.67 |
| MDB | 3,209 / 7,834 | 5,883 | 4,852 | 4,549 | 53.11 | 76.30 | 72.67 | 70.45 |
| Neurofunk | 964 / 2,331 | 2,132 | 1,962 | 1,833 | 56.29 | 92.06 | 90.77 | 87.70 |
| E-GMD | 6,759 / 13,808 | 10,161 | 7,461 | 6,603 | 61.30 | 78.70 | 67.18 | 62.15 |
| Old control | 3,909 / 4,593 | 4,482 | 4,286 | 3,799 | 91.02 | 95.69 | 95.79 | 89.58 |
| IDMT | 6,692 / 7,909 | 7,748 | 6,488 | 5,602 | 89.29 | 89.80 | 86.05 | 81.10 |

| New network against T7 strict | Change in false hits, 95% interval | Change in F1, 95% interval |
|---|---:|---:|
| Real songs, unseen kits | −292 (−631 to −3) | +3.51 (0.70 to 6.83) |
| Real songs, known kits | −249 (−824 to 216) | +10.66 (5.81 to 16.28) |
| Slakh, unseen kit | −4 (−59 to 57) | +0.03 (−2.84 to 3.05) |
| Slakh, 57 older songs | +441 (−281 to 1,228) | +7.96 (5.59 to 10.68) |
| MDB | −136 (−280 to 10) | −2.22 (−5.40 to 0.71) |
| Old control | +20 (−3 to 42) | −6.21 (−7.06 to −5.38) |
| E-GMD | −106 (−261 to 33) | −5.03 (−8.13 to −1.99) |
| IDMT | −378 (−554 to −222) | −4.95 (−7.39 to −2.41) |

The first T7 has the best F1 on the main test, 71.48, but makes five times as many false hits as the new network.

## What was not reached

- **Snares are missed.** Found on MDB: 697 of 2,654 (26.3%), against 32.6% for T7 strict. On the main test: 23.9% against 20.2%, with only 7 false ones.
- **More false kicks on the main test**, 516 against 308. The gain in false hits comes from cymbals.
- **Worse outside whole songs.** Neurofunk, E-GMD, IDMT and both controls all lose F1.
- **Teaching the other drums** did not clearly help on songs: 185 false hits fall on another drum on the main test, 167 for T7 strict. On the choosing scenes with added percussion false hits fell from 1,867 to 257, mostly through stricter cutoffs.

## How it was made

- **Training material:** 1,782 one-minute pieces of Slakh songs, 154 real CC BY songs with replayed drums in four masterings each, 325 CC BY songs with the drums replayed on CC0 kits in four versions each, and CC0 percussion laid over the earlier scenes. Two rounds missed the kick limit on the choosing songs. The third, with more of the earlier practice mixes, met every limit with one of two networks.
- **Choosing** used development songs only. Its mean F1 there was 65.4 against 69.4 for T7 strict.
- **Three test songs were left out** before any detector ran, because their notes do not line up with the sound.
- **Checks:** same file on two exports, 663 of 663 events equal between the Python and TypeScript readers, same decisions in Node and Chromium on 1,360 events, every damaged file refused, and a second scorer written apart agrees on all 132 counts.
- The song test is now opened. It can't serve as an unseen test again.

## Sources

Slakh2100 redux (Manilow et al. 2019, CC BY 4.0). STAR Drums (Weber, Uhle, Müller, Lang 2025); training used only its CC BY tracks, [credited one by one](../../scripts/research/listening/t7/whole/credits.json). VCSL (Versilian Studios, CC0). The MUSDB18-based STAR songs and IDMT are non-commercial and were used for scoring only. No audio or reference annotation is in this repository.
