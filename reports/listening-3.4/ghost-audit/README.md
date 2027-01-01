# T7 Snares and ghost-note recall

**T7 Snares recovered 15 of 684 quiet snare hits (2.19%).** The game detector and T6 each recovered 74 (10.82%). The immediate predecessor, T7 Whole, found 8 (1.17%). The latest version recovers some of Whole’s losses but falls short of both the game and T6 on all six development comparisons. Its 78-song result measures all snares. Ghost-note recall on those songs remains unknown.

This is an audit of [T7 at 7614d19](https://github.com/MisterBottom-png/channel4/tree/7614d19426a40d183d89c63362de2d362c9378a1/scripts/research/listening/t7), using the frozen 9,722-byte Snares model. The game reference is byte-identical to [main’s 8,568-byte detector](https://github.com/MisterBottom-png/channel4/blob/d0ab02c5355dc908a7c94e7e01b73906612544da/sundrift/engine/detector.json). No retraining, selection, deployment or new blind evaluation took place.

## What changes when the snare is muted?

Each column uses a ±50 ms window. “Survive” counts matches that had **no false snare call in the same window with the quiet part muted**. This checks whether a kick, cymbal or other background sound could receive credit for a quiet hit. It is a stricter diagnostic than ordinary recall. It cannot prove which sound the detector heard.

| Frozen detector | 684 quiet hits | Survive | 707 soft strikes | Survive |
|---|---:|---:|---:|---:|
| Game | 74 (10.82%) | 61 (8.92%) | 263 (37.20%) | 172 (24.33%) |
| T6 | 74 (10.82%) | 61 (8.92%) | 267 (37.77%) | 173 (24.47%) |
| First T7 | 87 (12.72%) | 72 (10.53%) | 318 (44.98%) | 153 (21.64%) |
| T7 Strict | 36 (5.26%) | 34 (4.97%) | 125 (17.68%) | 92 (13.01%) |
| T7 Whole | 8 (1.17%) | 8 (1.17%) | 48 (6.79%) | 39 (5.52%) |
| **T7 Snares** | **15 (2.19%)** | **13 (1.90%)** | **92 (13.01%)** | **58 (8.20%)** |

- On the 684, Snares kept 8 of T6’s hits, lost 66 and gained 7. After muting, it lost 54 and gained 6. The difference after muting was **−7.02 percentage points** versus T6 (95% paired interval −9.23 to −4.95). Against Whole it was +0.73 points (−0.14 to +1.62). The latter interval includes no change.
- On the 707 sampled soft strikes, Snares fell **16.27 points** behind T6 after muting (−20.14 to −12.45), but beat Whole by **2.69 points** (+0.57 to +4.87).
- The tighter ±25 ms test gives the same direction. Snares, T6 and Whole found 12, 67 and 8 of the 684. The mute check left 12, 63 and 8. On the 707, the respective counts were 89, 258 and 48 before muting and 56, 176 and 39 after. A narrower window can remove an interfering call as well as a match.

## Where the losses occur

The registered detector proposed a time near **every one** of the 684 references. At ±50 ms, 666 scored below the snare cutoff, 3 passed it but lost during nearby peak suppression, and 15 matched. Low scores account for 99.55% of the 669 misses. The trace localizes the failure to the score and decision level. It does not isolate a training, feature or quantization cause.

Changing only the cutoff on the **same frozen Snares scores** illustrates the cost of accepting weaker evidence. These are sensitivity checks using existing numeric cutoffs from the four releases. They are separate from the actual four model comparisons above.

| Cutoff source | Cutoff | Quiet hits / 684 | Other snares / 952 | False snare calls across 240 clips |
|---|---:|---:|---:|---:|
| Whole | 2.25 | 11 | 324 | 30 |
| Snares as released | 1.84375 | 15 | 421 | 57 |
| Strict | 1.375 | 24 | 496 | 101 |
| First T7 | −0.75 | 104 | 746 | 400 |

All 66 hits lost against T6 fell below the Snares cutoff. Of those, 61 also scored below 1.375. Across all 684 targets that next lower value adds 9 quiet hits and 44 false snare calls. The lowest value clears 10% recall but adds 343 false calls. No cutoff was chosen from these data.

## Interference and false positives

On the sampled soft strikes, 34 of 92 latest matches also appeared in the absence condition. With a kick and cymbal together, **20 of 24** did. Without a competing drum, all 20 matches survived. Even there the latest model trailed T6, which found 49 of 115.

| Interference | Targets | Latest matches | Latest survive | T6 survive | Whole survive |
|---|---:|---:|---:|---:|---:|
| Kick | 118 | 21 | 15 | 34 | 10 |
| Kick and cymbal | 119 | 24 | 4 | 12 | 4 |
| Kick over a cymbal tail | 121 | 11 | 5 | 21 | 3 |
| Earlier kick, sometimes with a new cymbal | 123 | 5 | 3 | 18 | 1 |
| Earlier kick or cymbal | 111 | 11 | 11 | 39 | 11 |
| No other drum | 115 | 20 | 20 | 49 | 10 |

Each cell below shows **matched / survived**. The four versions of each kit strike share a background and count as one group for uncertainty estimates.

| Additional check | Targets | Game | T6 | First T7 | Strict | Whole | Snares |
|---|---:|---:|---:|---:|---:|---:|---:|
| Stronger strikes turned down | 707 | 229 / 140 | 231 / 139 | 307 / 142 | 115 / 84 | 37 / 27 | 79 / 49 |
| Overlap contrasts | 193 | 62 / 46 | 63 / 47 | 98 / 61 | 37 / 29 | 11 / 7 | 27 / 12 |
| Gogodze, 68 strikes × 4 | 272 | 97 / 74 | 97 / 74 | 148 / 66 | 77 / 59 | 22 / 18 | 75 / 43 |
| Wilkinson, 67 strikes × 4 | 268 | 66 / 55 | 66 / 55 | 126 / 80 | 59 / 54 | 26 / 26 | 64 / 44 |

For Wilkinson the muted difference versus T6 is uncertain (−4.10 points, interval −11.57 to +2.99). Across the two kits the latest model detected 40 of 135 soft targets without the added kick or cymbal after the mute check. With the kick added it detected 5 of 135. With both added it detected 8 of 135.

False snare calls varied widely across tests. The table covers **all clips** in each panel, including controls and regular snares. The detector emits a single snare class, so only overall snare precision can be measured.

| Panel | Game | T6 | Whole | Snares | T6 → Snares per minute |
|---|---:|---:|---:|---:|---:|
| Original stress | 87 | 87 | 11 | 57 | 4.16 → 2.72 |
| Soft, scaled and absent | 224 | 224 | 25 | 97 | 13.22 → 5.72 |
| Overlap contrasts | 188 | 184 | 43 | 122 | 15.06 → 9.99 |
| Gogodze | 174 | 173 | 159 | 466 | 6.07 → 16.36 |
| Wilkinson | 135 | 135 | 83 | 341 | 4.78 → 12.06 |

## What the real-song evidence supports

[The latest published results](https://github.com/MisterBottom-png/channel4/blob/7614d19426a40d183d89c63362de2d362c9378a1/reports/listening-3.4/t7/snare/scores.json) show strong **overall snare** gains. On 78 STAR mixtures, Strict found 1,210 of 5,414 (22.35%), T6 found 1,465 (27.06%) and Snares found 2,645 (48.85%). On MDB Drums Snares found 1,085 of 2,654 (40.88%). These are previously reported counts, not new runs.

[The Snares selection rules](https://github.com/MisterBottom-png/channel4/blob/7614d19426a40d183d89c63362de2d362c9378a1/scripts/research/listening/t7/SNARE.md) emphasized overall snare F1 and hits, kick errors and control performance. There was no quiet-note gate. The STAR scorer excludes velocities below 12 from its recall denominator and ignores remaining calls matching those notes. The later MDB runner keeps class labels without the SDG ghost subclass.

[The first T7 report](https://github.com/MisterBottom-png/channel4/blob/7614d19426a40d183d89c63362de2d362c9378a1/reports/listening-3.4/t7/TABLES.md) listed 129/790 MDB ghost hits, 133/288 Neurofunk weak hits and 460/1,233 E-GMD low-velocity hits. Those results belong to the first model. Its scorer independently paired the subset, which can credit an estimate already assigned to another snare. Here the entire reference is matched first.

The archive has no per-event outputs for the newer Snares song test. Those source recordings and local result shards were unavailable. The [annotation scorer](../../../scripts/research/listening/ghost-audit/songs.mjs) can check existing result shards without audio. Its pairing logic was tested on fixtures only. No latest real-song ghost recall can be inferred from these totals.

## Method and evidence

All four T7 binaries ran through their original decoders on the same 3,888 hash-checked development clips (106.83 minutes, 48 kHz mono). The game and T6 references use their signed prediction archives. Both were also rerun on all 120 drum-containing stress clips and matched the archived events exactly. Historical per-note decisions agree with the [existing ledger](../scores/dev-quiet.csv) at both tolerances. The samples and mixtures are development evidence. Kit and sound-bank overlap with prior work is possible. No blind files were opened.

The original 684 are low-level contacts following a louder hit. For the new mute test the verified generator rendered each of those 120 clips again, omitting only the quiet snare layer while preserving every random draw, other source and original normalization gain. The mix compressor and echoes respond to what remains. This removes the quiet layer together, not one hit at a time. The 707 soft strikes use recorded low-velocity layers, paired with stronger strikes aligned in onset and peak, on 96 common backgrounds. In the contrast panel the existing absent twin removes the full added part and each mix has its own normalization. The kit tests remove just the added snare from each combination.

All scored references of each class compete for detections in a one-to-one assignment, maximizing the number matched then minimizing absolute timing error. For mute checks, first assign the remaining regular hits, then look for an unmatched snare near the target. Excluding any nearby call instead yielded the same headline counts. Intervals are descriptive 95% percentiles of 10,000 paired resamples by background, with no multiple-comparison adjustment. They do not measure transfer to unfamiliar recordings.

[Recall and conditions](recall.csv) · [Paired changes and intervals](paired.csv) · [Per-note matches](notes.csv) · [Snare precision, recall, F1 and false calls](panels.csv) · [All 684 decision traces](trace.csv) · [Cutoff sensitivity](sensitivity.csv) · [Reproduction and checks](../../../scripts/research/listening/ghost-audit/README.md)
