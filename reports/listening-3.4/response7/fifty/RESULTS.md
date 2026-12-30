# Which extra bytes helped?

[Separate longer mixtures](MIXTURES.md) · [Decision and calibration](DECISION.md) · [Research](RESEARCH.md) · [Offline browser trials on music](RECORDINGS.md) · [Reproduction](../../../../scripts/research/listening/response7/fifty/RUN.md)

The entries below are **development results**. All threshold selection used the 12 original panels. These 5,032 clips contain 21,719 reference events on the 188,607 original proposals. Separate numerical training, quantized inference in JavaScript and actual matching after suppression are different checks. The old 10,000-byte T6 and the playable detector remain unchanged.

## Independent acoustic heads

[All methods](first-specialists.csv) · [Precision and recall per instrument](first-specialists-family.csv) · [Panels](first-specialists-panels.csv) · [All changed clips](first-specialists-changes.csv) · [Triples](first-specialists-triples.csv) · [Gates](first-specialists-gates.csv) · [Thresholds](first-specialists-cuts.csv) · [JS agreement and bytes](first-specialists-parity.csv) · [Rank statistics](first-specialists-precision.csv) · [Calibrated settings](first-specialists-operating.csv) · [Full sensitivity grid](first-specialists-sensitivity.csv.gz) · [Job cost](first-specialists-cost.csv)

| Alternative, ±50 ms | Complete file | Matches gained | False calls removed | Precision | Recall | F1 | False calls/min |
|---|---:|---:|---:|---:|---:|---:|---:|
| Frozen T6 | 10,000 B | 0 | 0 | 90.04% | 65.53% | 75.85% | 9.13 |
| Kick, source anchors | 21,784 B | 3 | 16 | 90.13% | 65.55% | 75.90% | 9.04 |
| Kick, mined | 21,784 B | 7 | 11 | 90.10% | 65.56% | 75.90% | 9.06 |
| Kick, paired | 21,784 B | 13 | 18 | 90.15% | 65.59% | 75.93% | 9.02 |
| Kick, lower-tail protection | 21,784 B | 9 | 11 | 90.11% | 65.57% | 75.91% | 9.06 |
| Snare, ordinary | 25,624 B | 17 | 17 | 90.14% | 65.61% | 75.95% | 9.03 |
| Cymbal, ordinary | 21,800 B | 56 | 0 | 90.07% | 65.79% | 76.04% | 9.13 |
| Cymbal, hardest omission | 21,800 B | 82 | 0 | 90.09% | 65.91% | 76.13% | 9.13 |

No newly unmatched event or lost reference appeared for these alternatives at either tolerance. The 17 exported configurations include separate add-only and reject-only tests where both actions were available. All 17 passed the 27 safety checks. Like T6, each passed only two of 27 checks against the tighter nominal caps when the original cutoffs were perturbed. The maximum absolute difference between the JS and NumPy correction logits was below 4 × 10⁻¹⁴. These are measurements of the same quantized weights, not a comparison to float training.

The broad score reductions in the [kick experiment](../../../../scripts/research/listening/response7/fifty/kick/findings.md) failed. Requiring an isolated slot avoided those substitutions. Still, the source-anchor model removed just one of 31 stress errors nearest bass. The paired kick head removed two active stress errors but none of those 31. The snare head did not improve the 74/684 stress ghost-note count. One provisional quiet gain occurred elsewhere. All counts in the ranking and operating tables are candidate-level diagnostics. Event scores, including the 684-case ghost subset, come from the original JS matcher.

A 50,000-byte file may hold several independent heads. The table shows each in isolation. Summing improvements or file sizes would double count common components. Timing captures for multi-model evaluation include verification, screening and repeated calls. They do not predict end-user latency.

## Shared detector and context checks

[All methods](second-specialists.csv) · [Per instrument](second-specialists-family.csv) · [Panels](second-specialists-panels.csv) · [Changes](second-specialists-changes.csv) · [Triples](second-specialists-triples.csv) · [Gates](second-specialists-gates.csv) · [Thresholds](second-specialists-cuts.csv) · [JS agreement and bytes](second-specialists-parity.csv) · [Ranks](second-specialists-precision.csv) · [Operating points](second-specialists-operating.csv) · [Margin sensitivity](second-specialists-sensitivity.csv.gz) · [Job cost](second-specialists-cost.csv)

The 200 → 96 → 64 → 3 model has two shared hidden layers and three independent decisions. Its complete JSON file occupies **46,416 bytes**. At the nominal cutoffs, event F1 rose from 75.8547% to 76.3780% at ±50 ms and from 74.7249% to 75.2501% at ±25 ms. All 123 added calls met both windows. All 58 removals were false at both windows. This gave 14,356 matches and 1,517 false calls. In contrast to the provisional count, the stress subset remained at 74/684 quiet contacts.

| Alternative, ±50 ms | Complete file | Matches gained | False calls removed | Precision | Recall | F1 | False calls/min |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cymbal, with context | 21,800 B | 37 | 1 | 90.07% | 65.70% | 75.98% | 9.12 |
| Cymbal, context and ranking | 21,800 B | 28 | 1 | 90.06% | 65.66% | 75.95% | 9.12 |
| Snare, with context | 25,500 B | 16 | 22 | 90.17% | 65.61% | 75.95% | 9.00 |
| Snare, detailed spectra | 25,624 B | 28 | 7 | 90.09% | 65.66% | 75.96% | 9.09 |
| Snare, attack and tail auxiliary | 25,624 B | 8 | 4 | 90.06% | 65.57% | 75.89% | 9.11 |
| Fully shared acoustic model | 46,416 B | 123 | 58 | 90.44% | 66.10% | 76.38% | 8.79 |

| Shared output | Matches gained | False calls removed | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|
| Kick | 40 | 31 | 88.70% | 66.35% | 75.91% |
| Snare | 13 | 27 | 83.07% | 54.71% | 65.97% |
| Cymbal | 70 | 0 | 97.80% | 77.05% | 86.19% |

Original mean class F1 moved from 94.06% to 94.15%, harder from 92.30% to 92.50%, development kit F1 from 86.73% to 87.20%, and dense F1 from 66.29% to 66.67%. Dense extras fell from 78 to 74. Stress errors fell from 28 to 26 on drumless clips and from 158 to 155 in active mixtures. Of the 31 false kicks associated with bass on the stress panel, 28 remained. The desired maximum is 20. The 31 removals in the kick row above span **all panels**, including other kinds of errors.

In the 384 legacy triple groups complete recovery at ±50 ms rose from 65 to 69. Same-tick triples rose from 16 to 19. Removal-confirmed triples rose from 41 to 45. The triple snare itself stayed at 197/384 raw and 136/384 confirmed. The system gained kicks and cymbals on those triples. All 21 exported comparisons passed 27/27 safety settings, with 2/27 strict checks. The largest numerical difference from quantized NumPy inference was below 3 × 10⁻¹⁴. These data precede independent transfer.

## Shared features with separate output layers

[Whole study](sharing.csv) · [Per instrument](sharing-family.csv) · [Panels](sharing-panels.csv) · [Changes](sharing-changes.csv) · [Triples](sharing-triples.csv) · [Gates](sharing-gates.csv) · [Cutoffs](sharing-cuts.csv) · [Bytes](sharing-parity.csv) · [Ranks](sharing-precision.csv) · [Operating points](sharing-operating.csv) · [Sensitivity](sharing-sensitivity.csv.gz) · [Job cost](sharing-cost.csv)

The partially shared model uses the same 200 measurements for every instrument, 88 shared responses and three separate layers with 24, 48 and 24 units for kick, snare and cymbal. Each of the three training objectives below used a **47,484-byte file**, including T6. These figures are for the twelve calibration panels. The three fully separate controls are individually measured in the linked table.

| Method | New matches | Removed false calls | Precision | Recall | F1 | Complete triples | Same tick | Confirmed triples |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| T6 | 0 | 0 | 90.04% | 65.53% | 75.85% | 65 | 16 | 41 |
| Ordinary class loss, private output layers | 147 | 57 | 90.45% | 66.21% | 76.45% | 80 | 24 | 50 |
| Rank against paired removal | 91 | 36 | 90.30% | 65.95% | 76.23% | 88 | 25 | 54 |
| Rank against hardest removal | 59 | 14 | 90.15% | 65.80% | 76.08% | 75 | 23 | 46 |

At both 25 and 50 ms the ordinary training objective gained 67 kicks, 55 snares and 25 cymbals and removed 14 false kicks and 43 false snares. The stricter window reached 75.33% F1. No new false call, lost reference or shifted match appeared at either tolerance. The 27 original safety checks passed, while only two of the 27 tighter checks passed, as for T6. Stress drumless errors fell from 28 to 26, active errors from 158 to 156, and bass-associated kicks from 31 to 29. Dense F1 reached 66.85% and extra calls fell to 73. The paired ranking objective recovered more triples but contributed **zero** extra true snares in the 384 full triple recordings.

### Why the 684 weak snares remain difficult

[Weak-contact trace](stress-weakness.csv) · [By competing rank](stress-weakness-rank.csv) · [Diagnostic design](ghost-gate.json) · [Independent snare probes](../../../../scripts/research/listening/response7/fifty/snare/FINDINGS.md) · [Bass contamination of a repeated snare](../../../../scripts/research/listening/response7/fifty/orthogonal/README.md)

T6 found 74 at ±50 ms and 67 at ±25 ms. Of the 610 missed at ±50 ms, 583 had a proposal within that window, 544 had one within 25 ms and 523 had enough separation from any protected original snare proposal. All 523 had eligible evidence under the ordinary partially shared model. None cleared its safety margin. Even the strongest missed contact scored below 231 potentially unsafe addition proposals on the calibration panels. For the context snare specialist, the best case had two such competitors and the median had 11,263. These ranks describe candidates before suppression. They are not predicted event-level false alarm counts.

Of the 610 misses, **537 had neither a kick nor a cymbal reference within 50 ms**. Overlapping decay and melodic interference are still possible. Removing simultaneous kicks and cymbals alone leaves most of the problem unresolved. The new snare gains in the table come from other contacts.

## Neighboring drum estimates and decay checks

[Scores](extras.csv) · [Per instrument](extras-family.csv) · [Panels](extras-panels.csv) · [Changes](extras-changes.csv) · [Triples](extras-triples.csv) · [Gates](extras-gates.csv) · [Cutoffs](extras-cuts.csv) · [Sizes and parity](extras-parity.csv) · [Ranks](extras-precision.csv) · [Operating points](extras-operating.csv) · [Sensitivity](extras-sensitivity.csv.gz) · [Job cost](extras-cost.csv)

| Input or loss change | New matches | Removed false calls | Precision | Recall | F1 | Complete triples | Confirmed triples |
|---|---:|---:|---:|---:|---:|---:|---:|
| Hardest paired omission, acoustic inputs | 59 | 14 | 90.15% | 65.80% | 76.08% | 75 | 46 |
| Replace 22 inputs with T6 context | 78 | 83 | 90.56% | 65.89% | 76.28% | 70 | 45 |
| Also add a fixed T6 prior | 70 | 42 | 90.32% | 65.85% | 76.17% | 78 | 50 |
| Single snare model, auxiliary residual targets | 6 | 9 | 90.09% | 65.56% | 75.89% | 65 | 41 |

Context removed more incorrect calls overall while recovering fewer complete triples than the acoustic control. Only one of the removed calls was among the 31 stress false kicks near bass. Adding the fixed prior increased complete triples relative to context alone and lost most of that false alarm advantage. The separate [snare experiment](../../../../scripts/research/listening/response7/fifty/snare/FINDINGS.md) uses paired reconstruction during training. It is not a third architecture result. All three new variants passed 27/27 broad safety checks and stayed at 74/684 quiet stress contacts. None lost a matched reference or introduced a new unmatched detection on the 12 calibration panels.

### Focusing on the most difficult errors

The [snare follow-up](../../../../scripts/research/listening/response7/fifty/tail/README.md) held out 188,453 of 942,908 screened training proposals by group, used two disjoint folds to mine hard negatives, then tested three 11,596-byte snare heads. Both ranking methods put a single additional stress-weak target above the strongest adverse proposal in this internal check. Neither gap reached 0.125 logit. [Training table](../../../../scripts/research/listening/response7/fifty/tail/training.csv)

The [bass follow-up](../../../../scripts/research/listening/response7/fifty/bassguard/README.md) held out three training panels. Requiring evidence of bass alongside weak kick evidence ranked 6 of 39 isolated false kicks below all 4,428 genuine candidates, ahead of the direct classifier (3), the extra guard loss (2) and T6 (0). The guard loss appeared much better on the same samples it had just seen during fitting. Only the separate held-out comparison is evidence about its ranking on unfamiliar inputs. These are ranks, not committed changes to detected music events. [Training table](../../../../scripts/research/listening/response7/fifty/bassguard/training.csv)

## Learning the time windows

[Scores](temporal.csv) · [Thresholds](temporal-operating.csv) · [Model bytes and numeric parity](temporal-parity.csv) · [Safety](temporal-gates.csv) · [Triples](temporal-triples.csv) · [Instrument changes](temporal-family.csv) · [Per panel](temporal-panels.csv)

On the original 5,032 clips, letting the model learn the time contrast over eight windows increased new matches from **97 to 201** and removed false calls from **11 to 72**, at the same 46,732 bytes including T6. F1 went from 76.20% to **76.66%**. The cost was fewer complete triples (81 to 75) and fewer triples passing all three omission checks (51 to 48). T6 had 65 complete and 41 confirmed. All values in this paragraph use ±50 ms.

The learned version reached 94.06% original, 92.40% harder and 87.54% kit F1. Dense F1 reached 66.82% with 74 false calls. Snare precision and recall were 90.06% and 81.46%. Stress had 25 drumless and 148 active false calls including 28 kicks near bass. The 74/684 quiet notes did not improve. It passed 27 standard and only 2 stringent threshold settings. Across five exports the largest absolute difference from the independent logit calculation was below 4e-14.

## Mining the difficult errors

[Scores](one-sided.csv) · [Model bytes and parity](one-sided-parity.csv) · [Thresholds](one-sided-operating.csv) · [Safety](one-sided-gates.csv) · [Triples](one-sided-triples.csv) · [Per panel](one-sided-panels.csv)

The snare model trained against rival explanations (tailRivals) recovered **76/684 quiet notes (11.11%)**, two more than T6. It added four matches overall and removed six false calls. The other two snare variants remained at 74. Requiring corroborating bass evidence (bassguard-guard) added 23 matches and removed 34 false calls. False kicks near bass fell only from 31 to 29. None reached the goal of 20. Both experiments used development labels to select operating points. Results on new mixtures are reported [separately](MIXTURES.md).
