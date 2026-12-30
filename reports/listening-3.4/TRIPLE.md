# Recovering simultaneous drums

[Design and holdout rules](../../scripts/research/listening/triple/PROTOCOL.md) · [Frozen comparison](../../scripts/research/listening/ghost/NOMINATION.json) · [Previous evaluation](GHOST.md)

## Sources checked before implementation

* Weyers et al., [Understanding Performance Limitations in Automatic Drum Transcription](https://publica-rest.fraunhofer.de/server/api/core/bitstreams/8ba1133f-f534-4bd2-9151-a76dcb9f9a28/content), ISMIR 2025 §§5.3 and 5.6. Removing simultaneous onsets increased mixed-recording F by 0.03–0.05 in that experiment. The qualitative cases include a cymbal retrigger over a different onset, missing hats with snare, a snare triggering a hat, and accented bass guitar triggering a kick. Test paired additions and removals, stale cymbal energy, drumless bass and low-velocity contacts individually. Do not equate reported scores on other corpora with Sundrift performance.
* Southall et al., [Player vs Transcriber](https://archives.ismir.net/ismir2018/paper/000024.pdf), ISMIR 2018 §§4.2–4.4. The learned augmenter actively placed samples over other drums and non-drum attacks. Its largest relative gain was for snares. The authors also observed underfitting from broadening the sample collection. Use training-only hard negatives, source disjointness and a factorial design where adding a single hit is the controlled intervention. The new kits are useful as transfer tests.
* [A Frequency-Structured Dilated Conformer Architecture](https://www.mdpi.com/2076-3417/16/13/6746), Applied Sciences 2026 §§3.5–3.6 and Table 8. The decoding uses per-class cutoffs and peak picking. Reported ordered gains include 0.271 for closed hats, 0.050 for open hats, 0.073 for ride and 0.188 for crash, under an eight-class ENST experiment. Distinct gains motivated separate treatment of local high-frequency attack and decay. The game recognizes a single cymbal class. Evaluate types independently before drawing conclusions. Its existing inference already has three independently thresholdable probabilities, with 70/40/26 ms same-class peak suppression. Test that fact directly, including the case of a tie.
* Hsu et al., [Separate-and-Detect](https://arxiv.org/abs/2608.01093), §3, Tables 3 and 4 and §§5.2–5.3. Onset supervision on the hidden representation is removed at inference. The onset-only auxiliary variant had the best mean F1 in its ablation. The paper also reports degradation on some broadband cymbals and high diffusion cost. Adapt the training-only task to onset versus continued resonance in controlled mixtures. All inference is on a mixed stream. No sampler, neural separation or latent diffusion is shipped.
* Kumar et al., [Implicit Rate-Constrained Optimization](https://proceedings.mlr.press/v139/kumar21b.html), ICML 2021 §3 and eq. 5. A separate implicit threshold for each false-positive constraint can guide training. [The earlier study](GHOST.md) found that improving one smooth rate could damage another. Recompute the actual counts at fixed thresholds after class suppression and pairing. No surrogate loss licenses a false-positive overrun.
* [StemGMD, part 1](https://zenodo.org/records/7860223) via the [DataCite record](https://api.datacite.org/dois/10.5281/zenodo.7860223) and [LarsNet documentation](https://github.com/polimi-ispl/larsnet). Zenodo returned 403. The DOI record describes CC BY 4.0, nine canonical instruments, ten sampled kits and ten single-hit velocities between 30 and 127. Multiple renders can share the same source performance. Keep all variants together. Only the documentation informed this work. No MIDI, musical recording, stem or commercial sample set was obtained from this dataset.

## Reproduction before the new fits

[Full panel totals](triple-baseline.json.gz) · [Per-event attribution](triple-baseline-events.json.gz) · [diagnosis](../../scripts/research/listening/triple/diagnosis.mjs) · [capacity tests](../../scripts/research/listening/triple/capacity.test.mjs)

Restored the original JSON line (SHA-256 `c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38`). Recomputed **394,302 / 394,302** probabilities exactly, and every event on **1,960** development clips. The 131,434 candidates belong to ten heterogeneous panels, some deliberately matched with each other. These pooled counts locate failure modes. They are not independent performances or a claim about a new instrument.

| Window | Instrument | Targets | Available | With spacing | With cutoffs and spacing | Matched | Recall |
|---|---|---:|---:|---:|---:|---:|---:|
| ±50 ms | Kick | 4,684 | 4,678 | 4,678 (99.87%) | 2,831 | 2,830 | 60.42% |
| | Snare | 5,420 | 5,341 | 5,334 (98.41%) | 2,708 | 2,708 | 49.96% |
| | Cymbal | 4,575 | 4,565 | 4,564 (99.76%) | 3,576 | 3,576 | 78.16% |
| ±25 ms | Kick | 4,684 | 4,671 | 4,671 (99.72%) | 2,814 | 2,807 | 59.93% |
| | Snare | 5,420 | 5,262 | 5,261 (97.07%) | 2,677 | 2,671 | 49.28% |
| | Cymbal | 4,575 | 4,522 | 4,522 (98.84%) | 3,497 | 3,453 | 75.48% |

The upper bounds are one-to-one assignments with access to the true times. A usable proposal does not imply the drum is audible. For spacing, accept the earliest proposal that fits the next equal-width time interval and is sufficiently far from the last accepted proposal. Exchanging a later first match with the earliest one leaves at least as much room for the rest. The test compares this count to exhaustive subset search at both tolerances and all three minimum spacings. Column six additionally restricts the available proposals to actual class scores at or above the operating point. The final assignment uses the unmodified game's ordering and strength-dependent peak replacement.

For an individual miss we instead ask where its best **local** proposal disappeared. Some targets share the same proposal, so these rows need not equal the differences of the upper bounds.

| ±50 ms | No proposal | Invalid | Below .10 | .10 to cutoff | Suppressed | Used by neighbor | Matched |
|---|---:|---:|---:|---:|---:|---:|---:|
| Kick | 6 | 0 | 548 | 1,299 | 1 | 0 | 2,830 |
| Snare | 76 | 0 | 861 | 1,761 | 8 | 6 | 2,708 |
| Cymbal | 10 | 0 | 331 | 658 | 0 | 0 | 3,576 |
| 684 quiet snare subset | 27 | 0 | 328 | 251 | 4 | 0 | 74 |
| Triple kick | 0 | 0 | 30 | 141 | 0 | 0 | 417 |
| Triple snare | 0 | 0 | 43 | 226 | 0 | 0 | 319 |
| Triple cymbal | 0 | 0 | 56 | 143 | 0 | 0 | 389 |

On the 684, **579 / 610 (94.92%)** misses had a valid score below cutoff. At ±25 ms the same subset gave 67 missing, 550 below cutoff and 67 matched. Every missed triple drum (639 targets) was below threshold at ±50 ms. Of 588 three-class groups, all 588 admitted one common candidate even accounting for spacing between groups. At ±25 ms, 572 did. Only 123 and 122 respectively had a common proposal with all three scores high enough. Exactly 46 groups had precisely simultaneous target attacks. None happened to fall exactly on a proposal's 5 ms clock tick. Counting complete matches in-window allows three different output times. Counting a same-tick match requires a single shared output instant.

| Controls on the 588 groups | Kick / snare / cymbal | Complete 50 | Same tick 50 | Complete 25 | Same tick 25 |
|---|---:|---:|---:|---:|---:|
| Actual 8,568 bytes | 417 / 319 / 389 | 134 | 60 | 131 | 60 |
| Precompression float | 407 / 331 / 381 | 127 | 59 | 126 | 59 |
| Precompression INT8 | 413 / 328 / 387 | 132 | 57 | 128 | 57 |
| Single winner per proposal | 312 / 194 / 218 | 3 | 0 | 3 | 0 |
| Extra suppression between classes | 255 / 161 / 167 | 0 | 0 | 0 | 0 |

The first two precision controls restore the earlier floating or INT8 networks with the conditional expert and cutoff settings fixed. Compared with the compressed version, these also change the refitted output weights. They are not a pure quantization ablation. The last two controls remove independence in only one step, either logits at a proposal or class peak exclusivity within 25 ms. Preserve independent scoring and peak suppression and concentrate on evidence for an added hit.

Within each clip the event ledger `path` is ordered by drum and then target index. Each row gives the candidate count, best probability in millionths (−1,000,000 for none), passing class bits at that candidate and the stage index in `source.stages`. The groups give the three class-local target indices. The errors field separately pairs extra calls at the same tolerance.

## Matched mixtures

[Sources, license terms and partition](../../scripts/research/listening/triple/SOURCES.md) · [generator](../../scripts/research/listening/triple/mixtures.mjs) · [paired measures](../../scripts/research/listening/triple/effect.mjs)

The stock check verified 196 additional isolated sounds alongside 772 earlier ones. It found no duplicate blobs or normalized signals. The highest absolute normalized cross-correlation among 343,440 comparisons across groups was 0.90577 or less (flag at >0.975). Both blind kits share a supplier and remain together. This check can find edits of the same sample, but cannot prove independent recording conditions.

Each group uses one unmetered instance of all eight kick / snare / cymbal subsets. Holding a fixed background includes the previous attack when the trial includes a tail. Any preceding attack remains a **labelled** hit in all eight variants. A zero mask denies a new hit. Only a genuinely empty reference qualifies as drumless. Tone and room processing happen once per component. The gain comes from the extremal sum over all eight combinations. The final saturation curve, if any, is also identical across combinations. Relative offsets, dynamics, room, ringing type and nuisance timbre vary **between** groups. Each detector sees its own independent mixture and none of these labels. Scoring uses both tolerances, a full-clip assignment and no corrections for lag.

Training has 1,120 groups (8,960 clips), including 445 distinct scenes with a quiet recorded snare contact. Among the 13,440 possible single-component comparisons there were 12,390 whose two clips both had an actual proposal within 23 ms of the added contact. Restrict only the ranking loss to those pairs. The ordinary loss still trains with the remaining available rows. The development arms each have 192 disjoint groups (1,536 clips). Gogodze is familiar from previous development, Wilkinson is new.

| Frozen detector at ±50 ms | Full triples | Kick | Snare | Cymbal | All | Same output tick | All without the missing-drum alarm |
|---|---:|---:|---:|---:|---:|---:|---:|
| Gogodze | 192 | 137 | 111 | 93 | 31 | 8 | 20 |
| Wilkinson | 192 | 159 | 81 | 92 | 26 | 7 | 17 |
| Combined | 384 | 296 | 192 | 185 | 57 | 15 | 37 |

Remove each hit in turn. On the three resulting pair controls, the missing kick, snare and cymbal still triggered 29, 62 and 3 false calls in the target window, respectively. Require a correct match and absence of such a false alarm and the per-class counts fall to 269, 131 and 182. Of 57 apparent successes, only **37 / 384 (9.64%)** survive that test for all three classes. This measures a response to an intervention under fixed processing, without assuming perceptual identifiability.

## First exported corrections

Eight incremental fits used the same training cases. Start with independent binary losses and shared hidden units. Then add ranking on matched changes, a missing-hit penalty with invariance for absent classes, training-only false-positive mining, a sub-band attack representation, a decay representation, training-only fresh versus continued onset supervision and simulated per-output INT8 quantization. Feature and loss changes are detailed in [variants](../../scripts/research/listening/triple/variants6.py) and [optimization](../../scripts/research/listening/triple/learn6.py). A separate kick model has six hidden units. Only 438,532 sampled training proposals, 8,259 snare/cymbal and 4,131 kick pairs contributed to each relevant fit. The classifier sees just one mixed signal. None of the matched partners, labels or group IDs are present in inference.

[The export](../../scripts/research/listening/triple/wire6.mjs) prefixes the correction with the frozen 6,358-byte stream. A 24-input, 24-unit, two-output network needs 624 signed weight bytes and 208 bytes for float scales and biases. The header (25), feature indices (24) and these 832 bytes yield a 7,239-byte binary. Its complete JSON line is 9,740 bytes. The additional 19-input kick network adds 176 bytes plus 19 feature indices and gives 7,434 binary bytes and exactly 10,000 saved bytes. Both include the text envelope, checksum and newline.

The first development search evaluated 1,317 possible signed corrections for each output on each of 14 trained models. Evaluate nominal false alarms separately for each instrument on clips with and without drums. For the threshold stress test use the worst of three independent displacements per class. For example, pooled F1 ≥ f is equivalent to the sum of 2 × matches − f × (calls + references) being nonnegative across the classes. The worst sum is the sum of the three classwise minima. This equivalence requires independent class decisions. After export recheck the complete 27 combinations using the original scoring code.

On all 5,032 development clips the two selected exports each reproduced all 565,821 independent probability calculations with maximum absolute error below 1.6 × 10⁻¹⁵, no cutoff disagreements and identical matched counts. On the 384 matched triples, the first two-output correction (mined, no kick correction) yielded 296 / 194 / 185 contacts. Adding the kick correction (lowpair) preserved those hits, reducing bass-adjacent false kicks on the development quiet set from 31 to 29. Both retained 74 quiet snares and 66.03% dense F. Both passed 27/27 previously registered safety checks but just 1/27 with all stricter nominal goals imposed simultaneously. No change in complete triples (57), common output instants (15) or all-three recovery with matched removals (37). This is a feasibility result. The hardest class and complete recovery did not improve.

## Context and protection across groups

[Training-only feature selection](../../scripts/research/listening/triple/screen6.py) alternates among source-balanced ordinary, ambiguous, overlapping, lingering and matched-difference observations. It uses residual linear information after conditioning on the columns already chosen. No classifier sees another variant of a matched trial. In a separate [kick trial](../../scripts/research/listening/triple/envelope6.py), add the already observed level ratios, spectral centroid and harmonic-comb spacing, and increase the loss near bass attacks **in training only**. All 14 low heads kept the best bass error count at 27 or more before combining with other heads. Sixteen experiments with only downward shifts when competing drums were weak or missing all left the 31 bass errors unchanged.

The [context trial](../../scripts/research/listening/triple/rivals6.py) compares either drum, the weaker of the two, the geometric mean of the two, and a reduction for nearby existing activity in the same class. The pre-correction scores are frozen at this step. For each measure a separate trial uses only the current frame versus including nearby candidates. All learned and operating-point values still have to fit in the single exported line. The selector byte reserves the integer part of the context field for the operation. [The accelerated comparison](../../scripts/research/listening/triple/join6.py) reproduced all counts and choices from [the original](../../scripts/research/listening/triple/choose6.py) on the feature-selection trial, covering 8,785,842 combinations. Record three further views, requiring no net true-positive reduction on any individual panel and no increase in matched missing-hit errors, then no reduction in full-triple recall for either kit, then none across all the individual broader overlap panels. Preserving counts cannot rule out displacing an individual match.

| Stage · development 50 ms | Full triples K / S / C | Complete / same tick / after removals | Quiet | Dense F | Extra kicks near bass | Panel/class net losses S / C |
|---|---:|---:|---:|---:|---:|---:|
| Frozen | 296 / 192 / 185 | 57 / 15 / 37 | 74 | 66.03% | 31 | 0 / 0 |
| More loss and band combinations | 296 / 194 / 187 | 57 / 20 / 37 | 74 | 66.14% | 29 | 6 / 0 |
| Two-rival context | 296 / 202 / 195 | 71 / 20 / 48 | 74 | 66.03% | 31 | 6 / 12 |
| Two-rival context with no panel losses | 296 / 192 / 192 | 61 / 16 / 40 | 74 | 66.03% | 29 | 0 / 0 |

All four denominators are 384 per full triple class and 684 for quiet snares. Net losses sum negative changes only, without offsetting them against gains on other panels. For the third row, snare losses were 4 original, 1 dense and 1 quiet-mix. Cymbal losses were 2 original, 2 broad, 5 development-kit and 3 calibration. Removal controls gave 29 / 63 / 3 missing-hit alarms, against 29 / 62 / 3 frozen. The conservative trial lowered these to 29 / 62 / 2. This second view preserved counts across both kits and broader overlap splits. The latter two experiments passed 27/27 registered safety combinations and one of 27 under the tighter nominal constraints. Both had zero classification changes on export over 565,821 cross-language scores per model (maximum absolute error < 9 × 10⁻¹⁶). This is an INT8 implementation parity result. Float versus quantized fits are a different comparison. These are development results only.

## Separating the two support decisions

Each upper network can use different evidence before allowing a snare and before allowing a cymbal. The [union](../../scripts/research/listening/triple/union6.py) holds both layers and the learned weights fixed. It merges the previously tested operating points for each output, discarding duplicates only if all three threshold count tables agree. The size stays at 10,000 bytes.

| Development comparison | Kick / snare / cymbal of 384 | All three / same time / after removals | Quiet of 684 | Dense F | False kicks near bass | Snare / cymbal panel losses |
|---|---:|---:|---:|---:|---:|---:|
| Frozen | 296 / 192 / 185 | 57 / 15 / 37 | 74 | 66.03% | 31 | 0 / 0 |
| Independent support, highest minimum | 297 / 195 / 195 | 60 / 15 / 45 | 75 | 66.03% | 30 | 10 / 12 |
| Independent support, every overlap panel protected | 297 / 196 / 192 | 61 / 16 / 40 | 75 | 66.22% | 30 | 0 / 0 |

For the protected row, dense extra events decreased from 81 to 80. Quiet-mix false calls remained 29 / 159. The two exports matched all 565,821 independent scores per candidate to within 1.8 × 10⁻¹⁵, with no cutoff disagreements. Both passed all 27 original safety checks. Only one and two respective perturbations passed all of the more restrictive nominal requirements. The higher minimum of the second row does not outweigh its losses elsewhere. The protected version still misses the target of 20 bass confusions. All findings here are in-sample for operating-point selection. No fresh kits or historical regression sets have been opened for this comparison.

## Guarding both timing windows

The protected result above introduced seven kick errors at ±25 ms. The [additional eligibility check](../../scripts/research/listening/triple/narrow6.py) excludes operating points that would lose hits in any class on any development panel or gain false calls in either drumless or active trials at this tighter tolerance. Both clock tolerances and the clock origin were retained. All 12 × 3 control count vectors matched the JavaScript evaluation. The [transfer plan](../../scripts/research/listening/triple/TRANSFER.md) records the separate requirements.

For the first 8 shared upper networks and 22 kick alternatives, the stricter search found 296 / 193 / 192 on the triples. There were 61 complete (59 at ±25), 15 at the identical instant and 40 passing all removal controls. It retained 74 quiet snares and 66.07% dense F. The 30 remaining bass errors still exceed 20. Both full and stricter windows protected the nominal per-panel counts. It passed 27/27 safety and 2/27 nominal perturbation checks. Replaying all 565,821 scores yielded no cutoff disagreements and maximum absolute error below 4 × 10⁻¹⁶.

| Tolerance | Added and removed false kicks | Added and removed false snares | Added and removed false cymbals | Newly matched / displaced hits K, S, C |
|---|---:|---:|---:|---|
| ±50 ms | 0 / 4 | 2 / 3 | 0 / 1 | 1 / 1, 20 / 0, 23 / 0 |
| ±25 ms | 1 / 5 | 2 / 5 | 0 / 1 | 1 / 1, 22 / 0, 23 / 0 |

Counts of all individual gains and losses span 5,032 clips. The matched-triple example rate is based on 384 backgrounds. A paired stratified bootstrap of those backgrounds gave a 95% difference interval of +0.26 to +2.08 percentage points for complete triples and 0 to +1.82 points for complete removal-controlled triples. These intervals describe development sampling. They do not account for searching many operating points.

## Checking clock displacement and simultaneous recovery

The [timestamp protection study](../../scripts/research/listening/triple/PRESERVE.md) used the same 5,032 development clips. Blocking a positive change to a strong score can preserve the original peak during suppression. Compare doing this at the single proposal versus throughout the same-class minimum spacing. Downward corrections and both matching windows stay unchanged. These controls cost only spare bits in the existing header. There is no input from a reference at inference time.

| Fit at ±50 ms | Full triples K / S / C | Complete / same tick / pass all removals | Same tick on 136 synchronous | Dense F | Quiet matches | False kicks near bass |
|---|---:|---:|---:|---:|---:|---:|
| Frozen | 296 / 192 / 185 | 57 / 15 / 37 | 7 | 66.03% | 74 | 31 |
| Inter-band motion | 296 / 196 / 193 | 63 / 12 / 40 | 5 | 66.07% | 74 | 30 |
| Protect strong scores, no recalibration | 296 / 196 / 193 | 63 / 15 / 40 | 7 | 66.07% | 74 | 31 |
| New low verifier and protect upper scores | 301 / 197 / 193 | 65 / 15 / 41 | 6 | 66.14% | 74 | 31 |
| Cymbal attack comparison with earlier low head | 296 / 196 / 192 | 65 / 18 / 43 | 7 | 66.03% | 74 | 30 |
| Snare buzz comparison with earlier low head | 296 / 195 / 193 | 62 / 15 / 40 | 6 | 66.07% | 74 | 30 |

The denominator for each of the first six outcome counts is 384, and the quiet denominator is 684. These are selection results. For the upper-only timing trial, the count of 15 shared timestamps looks unchanged. Relative to the reference it lost one on the truly simultaneous additions and gained one on the other additions. For that reason the final comparison also checks the synchronous subset. The upper-only trial added five false snares and removed ten at ±50 ms. It gained 27 cymbal matches and displaced one. The cymbal attack comparison gained 29 individual cymbal matches with none lost. It gained and lost one kick each. Two extra snare errors replaced two others.

### Controlled fits

* [Kick verification](../../scripts/research/listening/triple/bass-experiment.md) compared original and low-frequency motion descriptors with three objectives per bank. Scoring only the best contact in [each group](../../scripts/research/listening/triple/bag-experiment.md) gave four further fits. High ranking accuracy was insufficient to separate all the real kicks with concurrent bass. The per-group loss with the previous posterior improved the best retained bass error count from 31 to 29. Without the posterior it worsened from 30 to 31.
* [Soft strikes](../../scripts/research/listening/triple/snare-experiment.md) compared four matched-control losses. The best setting by the triple objective kept 263 of 707 genuine soft strikes. One absent-control rejection increased the number passing paired controls without recovering a soft strike. The band variant did recover one additional genuine soft strike under a kick and cymbal. The 88 kick-adjacent snare errors persisted.
* [Cymbal attacks](../../scripts/research/listening/triple/cymbal-experiment.md) crossed two input selections with ordinary or reweighted paired examples. With the earlier low head, weighting full mixtures more heavily reduced the number of matched cymbals on both feature sets. Repeated examples are not extra independent observations.
* [Event training](../../scripts/research/listening/triple/EVENTS.md) compared four fits on the same 8,259 training pairs. On the addition side the nearest proposal was below threshold when another eligible one was above for 167 of 4,138 snare pairs and 109 of 4,121 cymbal pairs. The corresponding absent-side counts were 31 and 8. The control continues the shared classifier on the original proposal, then the alternatives choose the highest original probability or train through a max over the whole region. A fourth comparison increases the weight of the three-drum cases. The final parameter count stays the same.

### Single decision before transfer

The final selection used 56 kick fits and 34 joint snare and cymbal fits, represented by 282 operating tables. The last [margin study](../../scripts/research/listening/triple/margin-experiment.md) reached a minimum of 30 false kicks near bass under both tolerances. The [student study](../../scripts/research/listening/triple/student-experiment.md) improved teacher agreement but gave inconsistent gains between initializations. Moving protection before calibration did not displace the selected pair. No other fits are permitted by the [last development plan](../../scripts/research/listening/triple/SCREEN.md).

The selected pair is `bx6_motion_protect` with `dye_normal_high`. It suppresses an upward change near a same-class contact already above the stored cutoff. Negative corrections remain possible. At ±50 ms the pair found 302 kicks, 197 snares and 193 cymbals on 384 triples. Complete triples rose from 57 to 65, common timestamps from 15 to 16 and removal-controlled triples from 37 to 41. On 136 exactly synchronous additions, common timestamps stayed at seven. [Detailed development results](SCORES.md) include all 27 cutoff checks and both timing windows. The stricter nominal goals hold for just 2 of 27 cutoff combinations. The separate target of at most 20 false kicks near bass is missed with 31.

Independent refitting of both heads produced byte-identical records and an identical complete [10,000-byte export](../../scripts/research/listening/triple/candidate.json). The first 6,358 binary bytes are the frozen model. The correction occupies 1,076 additional binary bytes and all 1,432 remaining serialized bytes. All 40 deliberate damage cases were rejected. A separate numerical implementation reproduced the exported decision on all 565,821 development scores with a maximum absolute difference of 2.34 × 10⁻¹⁵ or less. An 80-clip rehearsal used only development backgrounds.

The [signed-off decision](../../scripts/research/listening/triple/DECISION6.json) pins inputs, source files, objectives and export before testing. Its SHA-256 is `c6435189b05571131ded37783100850c6a7a44061c4a4b1e572635b8a868f9cd`. The [transfer rules](../../scripts/research/listening/triple/TRANSFER.md) permit one detector against the control. The playable version stays frozen.

### What happened after freezing

The [one-time comparison](TRANSFER.md) found 73 of 384 complete triples on the two fresh kits, compared with 67 before. Snare, the least recovered instrument, improved from 157 to 160. Its lower 95% bound remained at zero. The active false-call count increased on both the 540 and the 1,080 historical panels. The [75-recording check](scores/VETO.md) improved by one false kick. Keep the 8,568-byte control. No post-test adjustment or deployment followed.

[All numerical evidence](scores/README.md) · [Test panels](scores/TESTS.md) · [Public byte verification](../../scripts/research/listening/triple-report/README.md)
