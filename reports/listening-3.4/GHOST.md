# Quiet snare detection in dense music

## Start with the failures

[Protocol](../../scripts/research/listening/ghost/PROTOCOL.md) · [diagnostic predictor](../../scripts/research/listening/ghost/pathway.py) · [one-to-one trace](../../scripts/research/listening/ghost/pathway.mjs) · [previous development](QUIET.md)

At the request to improve ghost notes I first traced every one of the 684 weak snares in the existing 240-case development set. No test bank or performance veto was used. Of 684 contacts, 657 had a proposal within ±50 ms, 611 within an absolute distance of 23 ms (strictly less). All 657 had finite usable features. A nearby proposal can belong to a different source. **41** contacts coincided with a kick, **50** with a cymbal, **294** with a non-drum attack at the wider tolerance. These groups can overlap. In other cases the previous event may still be ringing.

| Configuration | No candidate | Invalid | Below .10 | .10 to cutoff | Suppressed | Other match | Accepted | INT8 loss / gain vs FP32 | Drumless / positive extras |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Frozen 4,168-byte prior | 27 | 0 | 601 | 41 | 5 | 2 | 8 | 0 / 0 | 135 / 173 |
| Playable preview | 27 | 0 | 363 | 271 | 4 | 0 | 19 | 0 / 0 | 36 / 270 |
| One prominent proposal | 27 | 0 | 375 | 255 | 3 | 1 | 23 | 1 / 1 | 40 / 268 |
| Previous two-stage | 27 | 0 | 480 | 130 | 14 | 2 | 31 | 0 / 3 | 93 / 559 |
| Higher recall, rejected | 27 | 0 | 515 | 82 | 13 | 0 | 47 | 11 / 0 | 41 / 458 |
| Prior dense leader, 607 matches / 729 calls | 27 | 0 | 442 | 185 | 4 | 1 | 25 | 3 / 0 | 42 / 306 |
| Cautious adjustment | 27 | 0 | 540 | 100 | 2 | 1 | 14 | 0 / 0 | 17 / 173 |

The arbitrary .10 analysis split only locates scores. Suppressed means some candidate cleared the operating threshold but no snare remained in the matching window. Other match means a candidate survived and was matched to a different ground-truth onset. Precision comparisons hold the threshold and calibration fixed and repeat the entire suppression and matching process. In the two-stage control only the added stage changes precision, with the original INT8 base fixed. The official events and reference TypeScript outputs agree for each trace. Quantization matters for some configurations, yet the 634 rejected foreground contacts in the preview still need better evidence. Removing suppression alone cannot solve the problem.

## Research and design decisions before training

* Cheshire, Stables and Hockman, [AES 148, paper 10382, 2020](https://aes.org/publications/elibrary-page/?id=20799), publisher abstract and [Cheshire's doctoral study](https://www.open-access.bcu.ac.uk/14945/), chapter 4, especially table 4.3 and §§4.4–4.5. The 2020 manuscript link required authentication. The thesis contains the experiment and the author explicitly cautions against generalizing the measured values from one physical snare. At comparable loudness the weaker strikes there had slightly faster attack, shorter decay, higher relative brightness and a different fundamental. The substantial difference near 570–840 Hz helps motivate measuring the middle body independently of broadband wire noise. No fixed 20 Hz correction or instrument-specific band threshold is assumed. The [follow-up on recording transformations](https://www.open-access.bcu.ac.uk/13985/) also points to drum choice, damping and microphone as confounds.
* [E-GMD](https://magenta.withgoogle.com/datasets/e-gmd) provides velocity annotations with 43 kits under CC BY 4.0. Its sequence split reuses kits. Even with lawful local inputs a sound-generalization test needs an additional kit split. I used the documentation only. Whole musical performances and MIDI are excluded. [Unruly Drums manual](https://github.com/sfzinstruments/karoryfer.unruly-drums/blob/9bf75c2a1392f190cd1c264645653629f0b3a097/Unruly_Drums_user_guide_1000.pdf) describes the same kick with all wires off, surrounding snares on, and additional wires attached to the kick. Those are different recorded hits. Pair an identical recorded kick and room response with or without an actual low-layer contact. [Frankensnare manual](https://github.com/sfzinstruments/karoryfer.frankensnare/blob/9151c2d79fcbb73c65d63f78918d4ba7abc91a81/Frankensnare_user_guide_2000.pdf), pp. 8 and 23, describes two different kick drums surrounded by snares for intentional sympathetic buzz. Even if the sound is marketed as a snare, the physical excitation there is a kick. Do not equate the filename with a directly struck snare. Use only these separate sessions. Other groups in this catalog reuse a drum from Unruly. Both source licenses explicitly dedicate the samples to the public domain via CC0 1.0.
* Weyers et al., [ISMIR 2025](https://archives.ismir.net/ismir2025/paper/000067.pdf), §§5–6, on weakness, simultaneous impulses, accompaniment and unfamiliar kits. Rerunning on the same interfering sound with the target removed asks whether the detection really depended on that target. The test should also include strong simultaneous attacks and a separate sustained tail. Stronger negative penalties that suppress both members of the pair do not solve the task.
* Weyers et al., [ICASSP 2026 AASP-P31.2](https://www.cmsworkshops.com/ICASSP2026/view_paper.php?PaperNum=3202), [DOI](https://doi.org/10.1109/ICASSP55912.2026.11462709). The official program, page range and author record verified the paper. The manuscript link did not return text. I could verify the detailed formulation from its team's open [2024 precursor](https://www.audiolabs-erlangen.de/content/05_fau/professor/00_mueller/03_publications/2024_WeberUML_DrumFewShot_IoS.pdf), §§II–IV, and [Few-Shot Drum Transcription in Polyphonic Music](https://arxiv.org/abs/2008.02791). Prototype similarity, competing negative prototypes and attention to examples are useful principles. Examples supplied by an annotator differ from automatically trusted detections. In Sundrift test whether a small song-local summary can help, retain independent nonexclusive classes, and abstain if a support set is absent. Never leak a hit into its own reference. No claim to implement or match the details of the 2026 system that I could not verify.
* [FMP NMF](https://www.audiolabs-erlangen.de/resources/MIR/FMP/C8/C8S3_NMFbasic.html), [spectral factorization](https://www.audiolabs-erlangen.de/resources/MIR/FMP/C8/C8S3_NMFSpecFac.html), Vande Veire, De Boom and De Bie, [Sigmoidal NMFD](https://doi.org/10.3390/electronics10030284). Inspect whether a nonnegative snare activation can explain a short time-frequency patch already fit with kick, cymbal and background. Compare a static column and a time-varying strike/body/tail dictionary. Extra bases can only improve an unpenalized optimum. A reliable feature needs to quantify the gain, reject small accidental improvements, constrain time alignment and compare false triggers. No stem reconstruction, external model or GPL code.
* Shrivastava, Gupta and Girshick, [online hard-example mining](https://arxiv.org/abs/1604.03540), motivates selecting difficult wrong predictions without filling a batch with neighboring windows of the same error. Its experiments concern object detection. Test its transfer, do not rely on that result alone. Kumar, Narasimhan and Cotter, [ICML 2021](https://proceedings.mlr.press/v139/kumar21b.html), §§3–4, differentiate through a threshold that depends on a target rate. Compare a soft constraint and an ordinary classification objective. Preserve separate operating limits for empty and drum-containing mixtures. A smooth constraint cannot establish compliance after one-to-one pairing and dead time. The discrete TypeScript output decides.

## Additional sources and the velocity ablation

The [CC0 register](../../scripts/research/listening/ghost/contacts.json) pins each repository, revision, rights notice, unpitched one-shot path, length and git blob. A separate [verification and measurement pass](../../scripts/research/listening/ghost/velocity.py) checked all 124 new isolated waveforms against all 648 earlier inputs. Zero identical raw blobs, zero identical decoded digests, zero normalized cross-split onset correlations above the pre-existing 0.975 screen among 176,905 comparisons. Maximum absolute correlation 0.905 within ±20 ms at 6 kHz. This checks duplicates, not all possible shared musicians or equipment. Only training and development snares entered the following comparison.

Median of six center strikes per group, lowest two vs highest two velocity layers, measured directly on the isolated, downmixed and peak-normalized inputs. Attack time runs from the first 1 ms window above 7.5% of maximum RMS to maximum RMS. Duration measures the 10–90% energy spread within the first 400 ms. Spectral proportions use overlapping 30 ms Hann windows in the initial ~100 ms. Small groups include two mic perspectives. They are illustrative, not estimates of population effects.

| Source | Attack ms, low / high | Spread ms | 570–840 Hz | ≥4 kHz |
|---|---:|---:|---:|---:|
| Unruly 13″ | 6.67 / 9.64 | 25.83 / 41.17 | 1.39 / 2.15% | 0.58 / 0.30% |
| Unruly 14″ | 9.03 / 2.72 | 38.06 / 43.67 | 0.61 / 1.08% | 0.79 / 0.23% |
| Rusty | 6.28 / 3.21 | 22.79 / 32.02 | 3.34 / 6.58% | 2.77 / 1.98% |
| Gogodze (development) | 5.29 / 4.70 | 46.03 / 40.38 | 2.34 / 5.63% | 35.04 / 23.02% |

All four groups showed more relative high-frequency energy at low velocity and less in the 570–840 Hz band. Attack and decay directions did not transfer reliably. Mic choice, articulation and filtering also affect these quantities, and the large difference in absolute brightness between instruments is itself a serious generalization issue. Avoid a fixed bright-snare rule.

### False calls on the positive half of the same panel

The [complete 684-row trace](ghost-trace.json.gz) also contains the [false-call audit](../../scripts/research/listening/ghost/misfires.mjs). In the preview, 251 of the 270 extra calls fell within ±50 ms of an actual drum. Nearest drum first, then other attacks, then ringing (50–140 ms). Among the 37 extra kicks, 15 were near snares, 10 near cymbals and 12 near other instruments. Among 140 extra snares, 75 were near kicks, 63 near cymbals, one near a pitched attack and one following another snare. Among 93 extra cymbals, 17 were near kicks, 55 near snares, 16 close to another already-matched cymbal and five near other instruments. Temporal co-occurrence does not establish cause. This motivates testing explicitly competing families and same-background interventions over lowering a universal cutoff.

## Matched interventions

[Construction](../../scripts/research/listening/ghost/coupling.mjs) · [new measurements](../../scripts/research/listening/ghost/patch.ts) · [reference fit](../../scripts/research/listening/ghost/dictionary.py) · [evidence test](../../scripts/research/listening/ghost/evidence-test.py)

Unmetered trials have three treatments sharing the exact same interference samples, gains, onset time, room responses, source shaping parameters and final gain. The added signal is absent, a true bottom-two-layer snare contact, or a peak-matched highest-layer snare contact. Match the 7.5% short-time RMS onset after filtering. The recorded kick, with or without real wire coupling, is the same in all three copies. Real wire configurations are different physical strikes and are **not** themselves an exact counterfactual. Include near-simultaneous cymbals and kick, separate ringing tails and accompaniment. Some trials contain other unrelated snare anchors. 288 training triplets, 2,169 inserted positions, 96 independent-kit development triplets, 707 inserted positions. The development kit lacks a verified isolated kick-to-wire session. It tests transfer to real soft layers and masking. A different **reserved** coupled recording is necessary to test the physical resonance claim. Varying the interventions does not vary the unchanged 684-event or 112-mix benchmarks.

For an explanatory test, estimate one normalized signature per family from training-only near-isolated contacts, weighting panels equally, then quantize to 195 stored bytes. Compute the positive change over a 15–75 ms prior, combining raw magnitude, noise floor and local flux. For the short-template fit, retain five ordered slices (from 15 ms before the proposal to 90 ms after), with 13 frequency bands at 48 kHz. A static comparison averages across the slices. For both, solve the nonnegative ridge fit on all active subsets of kick, snare and cymbal after local bed subtraction. In particular ask how much more energy the optimum explains when also permitting snare. Compare with the unexplained energy before the addition. This is a local time-locked dictionary ablation inspired by NMFD. It does not learn independent convolutional offsets. Across 120 numerical tests including zero and near-collinear cases, disagreement with SciPy NNLS on coefficients or squared gains was below 8×10⁻¹⁴.

Compare the strongest snare score at the same position in both copies (within 23 ms, missing proposals count as zero). AUC is across all 707 positives versus all 707 negatives per treatment, ignoring pairing. Win/loss fractions directly compare corresponding positions. These are separate evidence tests, **not** event F or human annotations.

| Single score | Real low AUC | Real wins / losses | Scaled AUC | Scaled wins / losses |
|---|---:|---:|---:|---:|
| Previous neural score (crispBody2) | .692 | .880 / .078 | .681 | .853 / .102 |
| Static spectral gain | .549 | .457 / .214 | .560 | .519 / .154 |
| Static spectral gain relative to residual | .563 | .518 / .153 | .572 | .560 / .113 |
| Time-ordered gain | .570 | .505 / .211 | .579 | .535 / .178 |
| Time-ordered relative gain | .576 | .554 / .161 | .584 | .557 / .156 |
| Song-adapted relative gain | .580 | .505 / .314 | .588 | .528 / .297 |

For the exploratory adaptive score, use up to 12 high-confidence (>.81, margin ≥.24) first-pass supports per family from the **same file**. Separate supports by 90 ms, remove every support within ±300 ms of the tested position and shrink estimates to the training prototype. No usable support gives the fixed estimate. This test used the unchanged development network to build references. The adapted score's small AUC increase coincided with more paired losses. A gain in explained spectral energy alone is weak evidence of a true snare. The single-score test is distinct from a later constrained classifier that can combine the features.

## What changed when trained on soft contacts

[Training](../../scripts/research/listening/ghost/learn.py) · [velocity, mining and rate controls](../../scripts/research/listening/ghost/cycles.py) · [template trials](../../scripts/research/listening/ghost/variants.py) · [event assignment](../../scripts/research/listening/ghost/grid.py)

I first compared individual changes without moving the probability cutoff. All columns below use a fixed **0.60** on every family, rounded to binary32 before detection. This point is for diagnosis. Later comparisons choose thresholds separately. Candidate calibration can move without improving discrimination. The middle two columns always refer to the unchanged 120 matched pairs, one column per half. “Inserted” is the sum of recovered direct soft and scaled contacts in the additional 96 triplets, out of 1,414. “Triplet FP” includes every unmatched kick, snare and cymbal call in those triplets. The chart below retains failed experiments.

| Training or inference variant | Ghost /684 | Drumless | Extra in mixes | Dense F % | Dense FP | Inserted | Triplet FP |
|---|---:|---:|---:|---:|---:|---:|---:|
| withoutWire | 49 | 50 | 377 | 65.89 | 156 | 634 | 519 |
| wireBed | 40 | 37 | 337 | 64.83 | 133 | 585 | 469 |
| rescaled | 49 | 43 | 384 | 65.79 | 165 | 691 | 558 |
| genuine | 43 | 41 | 334 | 64.95 | 142 | 649 | 484 |
| paired | 54 | 39 | 385 | 64.33 | 160 | 751 | 549 |
| errorReplay | 50 | 37 | 363 | 64.86 | 157 | 735 | 556 |
| targetWeak | 77 | 47 | 409 | 63.02 | 173 | 816 | 593 |
| challenge | 87 | 53 | 442 | 64.90 | 204 | 825 | 669 |
| rateAware | 80 | 31 | 423 | 65.14 | 180 | 830 | 620 |
| pairedRate | 80 | 33 | 421 | 64.86 | 176 | 822 | 610 |
| column | 97 | 53 | 525 | 66.90 | 211 | 930 | 728 |
| columnAdapt | 94 | 55 | 536 | 67.17 | 213 | 920 | 718 |
| sequence | 91 | 54 | 453 | 66.26 | 196 | 898 | 683 |
| sequenceAdapt | 91 | 54 | 473 | 66.40 | 204 | 898 | 688 |
| moving | 38 | 40 | 264 | 62.94 | 134 | 768 | 503 |
| movingAdapt | 116 | 48 | 516 | 65.91 | 186 | 895 | 719 |

* The first five runs share the prior, schedule, update count and random seed. They differ in eligible triplet members. Within the new examples, adding only interference reduced false calls at the cost of nine quiet matches. Replacing turned-down loud contacts with real soft layers reduced active extras by 50 and lost six ghost matches. The mixed training improved recall but still generated 385 active extras. This is evidence against relying on volume scaling alone. It does not show that low-velocity input always raises recall.
* Compare errorReplay with paired. The miner takes the hardest nonmatching proposal in a 50 ms neighborhood of each error for each class. It reweights training observations only. Both false-call counts fell, but the model lost four ghost matches. The next four models separately test the contrastive pair loss and two soft rate constraints against the same weakness-weighted objective. For each family, find the threshold that meets each soft negative budget by bisection and use the implicit derivative of the sigmoid mass with respect to the threshold. Compare the positive miss rates at those thresholds. The training constraint reduced drumless errors in this example but actually increased errors on the other half. It cannot certify any event-level constraint.
* The last six compare three fixed networks to the same networks with song-local support. Each adaptive variant has identical classifier weights to the row above. The static and temporal gain models gained 0.27 and 0.14 dense F points respectively, both with **more** false calls on positive mixtures. The moving network was also trained with support withheld in half its trials. It gained 78 weak calls at the cost of 252 more active extras. Reject those operating points. Snare-wire energy and useful hit evidence are confusable, especially on unfamiliar cymbals.
* The score on the 684 weak events is deliberately separate from performance on explicitly tagged low-velocity layers. The first test mixes weak contacts after larger ones at random levels. The second asks if adding an actual soft strike to an identical background changes the answer. Neither substitutes for human labels in complete performances.

## Combining compact detectors

[Layer compression](../../scripts/research/listening/ghost/nibbles.py) · [channel scaling](../../scripts/research/listening/ghost/equalize.py) · [operating points](../../scripts/research/listening/ghost/family.py) · [expert](../../scripts/research/listening/ghost/special5.py) · [inference](../../scripts/research/listening/ghost/duet.ts)

Two distinct views of attacks shared one stream of candidate frames. Each network uses the legacy 12 kHz evidence, with additional measurements from the 48 kHz playback channels as selected by its feature mask. The full-band observer keeps five spectra and a 64-frame ring of band measurements. Each 512-point transform is executed at most once per 240 samples, independent of how many proposals need nearby evidence. There is no stem audio. A mean of two uncompressed outputs was an exploratory control that would exceed the cap, so it was excluded from nomination.

I quantized the first layer to signed four-bit integers by minimizing activation error under the training covariance. One version also stores a two-bit gain per input column. Both preserve the training feature mean with a bias correction and refit the INT8 readout to the original network on the **training** population. For example, on the same pair (singleSource and widerAir), the 1/36 operating grid with the legacy development floors and both false-call caps gave 68 quiet matches, 26 drumless, 169 active extras and 63.07% dense F at 9,304 bytes. With the extra gain codes it gave 75, 22, 171 and 64.83% at 9,448 bytes. Both missed the dense requirement.

I tested direct refitting of both readouts against activity, negatives and quiet contacts. An example recovered 171 of 684 but produced 405 extra calls in drum mixes and 169 false hits on the density panel. Its 61.46% dense F failed, even though its 27 drumless errors looked good. Another recovered 253 but caused 774 extra hits in positive mixes. These are rejected. The alternative was a small, separately trained snare-only readout using the hidden activations and acoustic context. It can revise one family, including declining a weak vote at a strong rival onset. It has no way to change the original candidate times or overwrite kick or cymbal decisions.

For the context check, summarize local disagreement, competing attacks, preceding decay, relative strength and a same-file trusted timbre estimate. Remove the tested neighborhood from the reference set. The summary resets for each input. A missing template contributes zero. The [margin test](../../scripts/research/listening/ghost/MARGIN.md) also checks estimates with the auxiliary readout disabled. The compact format stores at most one snare expert, its weight scale, bias and gain terms, with every correction coefficient quantized **before** selection. The largest tried deployable payload stayed within 10,000 bytes including the canonical JSON line and digest. Larger hypotheses in the comparison are expressly marked ineligible. Byte counts are the serialized model, separate from the JS arithmetic, decoded working buffers and profiling harness.

## One decision before any new test scores

[Pressure test](../../scripts/research/listening/ghost/MARGIN.md) · [last development extension](../../scripts/research/listening/ghost/RESIDUAL.md) · [pair test](../../scripts/research/listening/ghost/witness.mjs)

A higher-recall setting met the nominal comparison with 88 quiet notes but passed only 2 of 27 independent ±0.01 cutoff variations. This is a poor margin on an already familiar panel. I favored operating stability and real low-velocity evidence. The two principal finalist policies and the additional pitch veto on the second all passed the 27 development combinations. These variations share cases. They are **not** 27 independent datasets.

| Policy | Ghost /684 | Drumless | Extra | Dense F | Dense FP | Stress F | Other kit snare recall | Soft detected without a corresponding false call /707 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Frozen 4,168-byte prior | 8 | 135 | 173 | 33.58 | 126 | 32.51 | 82.58 | 61 |
| Current drum preview | 19 | 36 | 270 | 65.32 | 111 | 61.92 | 85.96 | 114 |
| Wider air + paired rate | 71 | 20 | 169 | 66.48 | 79 | 63.18 | 75.84 | 156 |
| Active noise + single source | 74 | 29 | 159 | 66.03 | 81 | 61.01 | 80.34 | 172 |
| Same plus pitch veto | 74 | 27 | 155 | 66.33 | 79 | 61.36 | 80.34 | 172 |

The chosen active-noise point has **10.82%** weak recall, with 610 of 684 still missed. Its 86.56% overall kit F and 80.34% kit snare recall give more margin than the first pair on the snare requirement. It retains 172 clean matches in the matched soft intervention, with 263 hits on real soft layers and 229 on level-matched loud attacks. This comparison favors the second pair for soft snare evidence and active false calls. The first pair was better for drumless calls, ordinary recovery and the separate contrast panel.

There are material regressions. Relative to the preview the chosen point detects 517 instead of 595 snares on the stress test, so the improvement on the 684 comes with fewer detections of louder notes. The stress test's active extras by family are **55 / 86 / 18** (kick / snare / cymbal) versus 32 / 126 / 15 for the frozen reference and 37 / 140 / 93 for the preview. Comparing the unchanged missing-contact treatment, false snare matches with a nearby cymbal went from 9 to 25, even as the joint-kick-and-cymbal case fell from 60 to 41. On the separate 112-case density panel the chosen detector retained 591 matches versus 607 for the best preceding dense run. The F gain there is primarily a reduction in false alarms.

I tested a kick-only harmonic guard with 44 quantized coefficients for successive low-frequency shapes and pitched continuity. It reduced bass-adjacent false kicks by just one (31 to 30), and decreased kit kick matches from 116 to 105. The same guard without harmonic inputs reached 33 such errors. I rejected the change. Nearest-in-time association is not a causal instrument label.

The final residual experiment used an 11-unit 981-byte net to predict corrections from an estimated decaying background, four bands of fresh energy, a noise and pitched-body comparison, competing activity and a spectral reference from high-confidence contacts excluding the target's ±250 ms neighborhood. In the fixed 0.25 blend at the selected cutoffs, the full residual gave 84 ghost matches, 36 drumless and 285 active extras. Removing the prototype gave 87 / 36 / 290. Stronger quiet weighting reached 94 / 34 / 313. The extra active errors are too high. Recalibration did not establish a simultaneous robust gain on both the independent false-call counts and quiet evidence. No pitch veto or residual classifier is in the nominee.

For the selected detector, canonical prefix coding saved 518 and 450 binary bytes from the two input matrices. Store 8 bytes of code lengths per matrix, included in those savings. The chosen **6,358-byte binary** is **8,568 bytes** as serialized JSON including all parameters, base64, checksum and newline, versus 9,856 previously. Reversing the coding gave the same input matrices and subsequent parameters byte for byte. All 394,302 proposal probabilities in the TypeScript implementation agreed with the independent numerical calculation within 6 × 10⁻¹⁵, with zero changes in decision or matched counts. The coded and uncoded TypeScript predictions were identical on ten development panels. All 20 malformed, oversized or damaged inputs in the integrity probe were rejected. A from-scratch rerun reproduced the backbone, compressed layers and auxiliary weights and the selected serialized bytes. The separately explored calibration fits also reproduced their learned parameters. A correction to tuple handling changed an evaluator source hash there, so those two side-study metadata files are not identical.

## One-shot transfer results

The single [8,568-byte nomination](../../scripts/research/listening/ghost/NOMINATION.json) was frozen at commit `c04b151` before scoring the reserved material. Its JSON line has SHA-256 `c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38`. All 27 threshold perturbations passed the registered development checks. **Rejected for production.** Five of 28 numerical checks failed. The earlier opt-in preview was the 9,428-byte alternative. The later explicit request to play this 8,568-byte experiment was fulfilled with a separate preview only.

[Counts, operating points, paired changes and class reports](ghost-comparison.json.gz) · [Ablations, curves and all 684 decisions](ghost-ablations.json.gz) · [Performance negatives, every file](ghost-veto.csv) · [Comparison code](../../scripts/research/listening/ghost/book.mjs)

P, R and F are pooled typed precision, recall and F1 in percent. F25 changes only the tolerance. For the original and harder tests the required **mean of class F1s** is 93.93% and 92.11%. Rates below are errors per minute of the specific kind of clip. A test with no true events only informs false alarms. No positive score here is a ground-truth estimate on expert-labelled complete musical performances.

| Panel | P | R | F50 | F25 | Drumless | /min | Extra with drums | /min |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Original development | 99.06 | 89.37 | 93.97 | 93.97 | 0 | 0 | 11 | 2.29 |
| Harder development | 95.59 | 88.99 | 92.17 | 92.17 | 0 | 0 | 22 | 6.96 |
| Development kit | 92.07 | 81.67 | 86.56 | 85.97 | 5 | 0.58 | 33 | 2.50 |
| Development dense | 87.95 | 52.86 | **66.03** | 64.80 | 16 | 3.31 | 65 | 13.75 |
| Development quiet | 89.96 | 46.16 | 61.01 | 58.91 | **29** | 2.77 | **159** | 15.20 |
| Original reserved | 99.15 | 85.84 | 92.02 | 92.02 | 0 | 0 | 19 | 1.98 |
| Harder reserved | 98.14 | 86.70 | 92.07 | 92.07 | 0 | 0 | 18 | 2.74 |
| Pitched reserved | 93.54 | 79.87 | 86.16 | 86.16 | 7 | 0.71 | 44 | 8.06 |
| Historical 540 | 71.80 | 59.84 | 65.28 | 65.28 | 16 | 1.36 | 70 | 4.50 |
| Historical 1,080 | 87.43 | 70.19 | 77.86 | 77.76 | 7 | 0.40 | 102 | 3.90 |
| Quiet repeat, same kit | 88.21 | 46.87 | 61.21 | 59.41 | 50 | 2.39 | 404 | 19.29 |
| Dense repeat, same kit | 84.61 | 50.64 | 63.36 | 61.98 | 27 | 2.81 | 182 | 19.24 |
| New recorded kits | 83.50 | 49.93 | 62.49 | 61.78 | 240 | 11.46 | 488 | 23.30 |
| New strings only | — | — | — | — | 217 | 20.69 | — | — |
| New sympathetic recordings | 85.53 | 60.11 | 70.60 | 69.57 | 18 | 12.74 | 676 | 28.00 |

### Where the gain holds and where it fails

* **Development.** The 4,168-byte prior, earlier playable preview and new detector found 8, 19 and 74 of the identical 684 quiet snare contacts (1.17%, 2.78%, 10.82%). Their error pairs were 135/173, 36/270 and 29/159. The new detector clears the 10% goal but misses the 25% stretch. On these quiet mixtures, unmatched calls were 24/1/4 without drums and 55/86/18 with drums, in kick/snare/cymbal order. Of 610 misses, 27 had no candidate, 328 fell under 0.10, 251 were above that diagnostic split but below cutoff, and 4 were suppressed. Restoring both original backbones to INT8 yielded 78 matches. Restoring float yielded 80 and reduced dense F to 64.56%. The last comparison changes quantization **and** the refitted output weights, keeping the auxiliary expert and operating point fixed.
* **Unseen schedules on the same instruments.** 170 of 1,406 quiet snares (12.09%) vs 12 previously, but 404 positive extras vs 402. Dense F improved from 34.39% to 63.36%, short of the nominal development result. Dense drumless errors decreased 82 to 27 and positive extras **increased 153 to 182**. Thus even the change in random placement matters. On the first quiet panel, the paired 95% resampling interval for the recall gain is +7.24 to +12.03 percentage points. The active false-call change spans −46 to +18. The suggested reduction on that half alone is not reliable.
* **Unseen kit sessions.** Recorded kits in controlled mixtures improved from 38.34% to 62.49% F and 12/1,429 to 133/1,429 (9.31%) quiet snares. SM went from 3/701 to 77/701, Swirly from 9/728 to 56/728. On SM, empty errors fell from 196 to 120 and positive extras increased from 227 to 232. On Swirly, empty fell from 200 to 120 and extras increased from 232 to 256. Pooled drumless kick/snare/cymbal errors changed from 106/31/259 to 207/13/20 and positive errors from 229/146/84 to 310/77/101. Active extras increased 459 to **488**, a failed safeguard. The paired change interval spans −33 to +93. On isolated string probes, false calls fell from 392 to 217 but kick errors increased 144 to 161 and snare errors 28 to 45. The intervals use 4,000 deterministic clustered resamples and describe variation **within** these kits only.
* **Actual low-velocity strikes and interference.** In the 144 reserved matched triplets, adding an actual soft snare produced 388/1,092 matches vs 282 with a peak-matched loud strike. The corresponding figures for the prior were 348 and 276. Require no paired snare false alarm without the added hit and the results are 193 (17.67%) vs 86 (7.88%), up from 112 and 44. There were 201 snare false calls at the missing-hit sites vs 240 previously. Of 802 kick-with-wire contacts, 248 still coincided with false snares, down from 269. On the previous development pairs, clean recoveries increased from 61 to 172 of 707 real soft contacts, while total active extras rose. A raw ghost-match total can reflect competing onsets.
* **Known diagnostic 540.** F fell 65.62% to **65.28%** despite reducing both types of false calls. Cymbals fell from 56 to 25 of 127. Kick recall was 110/120, snare 84/119. Drumless and active false calls were 15/1/0 and 38/11/21, respectively.
* **Historical 1,080.** Overall F fell 78.62% to **77.86%**. Broad overlap F fell 78.94% to **76.08%**. Snare precision improved 79.38% to 84.09% while recall fell from 204/319 (63.95%) to **148/319 (46.39%)**, missing the 75% target. Drumless and active false calls were 1/0/6 and 45/28/29. On the 72 tagged triples, true calls fell from 67/55/65 to 62/32/53. This is the motivation for the separate [triple study](TRIPLE.md).

### The 75-recording veto

On 354.09 minutes of whole performances without drums, the original detector produced 888 false hits, the 4,168-byte prior 364, and this one 90. Its 89 kick calls and one cymbal are all errors. The test only measures false positives. No parameter was selected on these recordings.

| Set | Original | Prior | Candidate | Candidate/min | Limit |
|---|---:|---:|---:|---:|---:|
| 39 piano | 488 | 27 | 2 | 0.025 | 196 |
| 16 quartets | 118 | 168 | 50 | 0.482 | 118 |
| 20 piano and strings | 282 | 169 | 38 | 0.225 | — |
| All | 888 | 364 | 90 | 0.254 | 314 |

Compared to the prior, 48 recordings improved, 25 tied and two worsened. Q16 gained one cymbal (0 → 1). PS17 gained ten kicks (0 → 10, vs 3 in the original). Q12 improved from 30 to 12 but exceeded the original 7. These are all the recordings with a higher **total** against either control. [Per-class ledger](ghost-veto.csv) also retains shifts inside a recording. The mark represents a distinct anonymous file in the frozen ordering, never a training tag.

## Playback and resource measurements

The [optional research build](../../scripts/research/listening/ghost/preview-build.mjs) substitutes only the sealed detector. It keeps the standard production build and earlier releases separate. Afterglow import in the running game produced 477 hits (237 kick, 54 snare, 186 cymbal), matching the offline detector. The game used 128 BPM, 25 waves, verified playback, touch diving and pause. That is an integration check. Neither track supplies drum annotations.

[Offline browser evidence](ghost-performance.json.gz) has timing, event digests, counts, CPU readings and memory samples. In Chromium 156.0.8078.79 on the Linux cloud host every variant produced exactly the same event digest for its own 27 runs per track. Each browser context blocked network access, with zero observed network requests. Desktop worker and phone-viewport worker medians use six warm repetitions per mode after a first call, alternating model order. The 3× throttle is a separate **main-thread** experiment. The viewport is a software proxy. The game cannot infer actual handset time, energy or thermal performance from this.

| Input | Desktop worker | Phone viewport | 3× main | Reference → candidate renderer CPU | Highest candidate private / increment |
|---|---:|---:|---:|---:|---:|
| Afterglow · 105 s | 3.48 s | 4.42 s | 13.96 s | 2.65 → 6.26 s | 166.6 / 40.1 MiB |
| Iron Tide · 99 s | 3.64 s | 3.64 s | 15.12 s | 2.80 → 5.31 s | 165.8 / 34.3 MiB |

Separate isolated workers ran twice in opposite orders, each with a cold run then two warm runs. Median warm renderer CPU rose by 136% and 90% compared to the 4,168-byte prior. Maximum sampled incremental private memory for that prior was 44.8 and 48.0 MiB. The measurement spans detector computation **after** decode, includes other activity in the same renderer group and may miss peaks (largest inter-sample gap in a candidate run 152 ms). The opt-in whole game additionally transfers 31,200 bytes of full-band observations per second. It has a real performance cost. Passing this parity check does not override the failed transfer tests.

Generate a single-file, no-network comparison including both tolerances, operating points, paired observations and the entire anonymized 75-performance ledger with the following commands at project root. Supply an unused output path and existing scratch directory.

```sh
Q=scripts/research/listening/ghost
node "$Q/display.mjs" reports/listening-3.4 "$OUT/drums.html"
node "$Q/brief-check.mjs" "$OUT/drums.html" "$OUT" report-test
```
