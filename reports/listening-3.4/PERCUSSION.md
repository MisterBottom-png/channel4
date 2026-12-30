# Generalizing drum detection without changing the riding clock

## Research before the third attack trial, December 30, 2026

**Most important distinction.** A bass hammer, piano transient and actual kick can trigger the same wideband onset detector. An accurate time and a correct type are different predictions. Count the cost of a new extra class even if one of several simultaneous hits was identified correctly. Preserve the existing rhythm, boost and scoring clocks. Permit an unknown source.

### Direct evidence

* Weber, Uhle, Müller and Lang, [STAR Drums, TISMIR 2025](https://transactions.ismir.net/articles/10.5334/tismir.244), and Weyers et al., [Understanding Performance Limitations, ISMIR 2025](https://archives.ismir.net/ismir2025/paper/000067.pdf), sections 5–6. On mixtures, removing weak hits or removing simultaneous hits improves their global F measure by roughly 5% each. Removing the melodic interference has the largest effect. Going from the full mix to the drum-only task gives 14.5% relative improvement, not 14.5 points of independent recognition accuracy. On identical-kit drum-only tests the model has very little trouble with isolated events. Their manual errors include bass guitar triggering a kick, and an earlier cymbal tail polluting a new hit. Training on frequent combinations can also hallucinate a second hit. Include simultaneous and isolated counterexamples, deliberately vary prominence within one trial, and keep a separate count of stray predictions when *no* drum is present.
* Zehren, Alunno and Bientinesi, [Synthetic-to-real transfer, 2407.19823](https://arxiv.org/abs/2407.19823), section 5.2. Timbral diversity, velocity/timing variation and accompaniment reduce transfer loss even when in-domain loss rises. The largest gain from adding a melodic instrument happens on the first one. More repetitions of the same kit saturate. Vary source identities, mix levels and overlaps. Reserve whole recording sources. Their [ISMIR 2024 error analysis](https://archives.ismir.net/ismir2024/paper/000119.pdf) also documents class mapping and annotation error. Report one-to-one strict matches and separate overlap/negative counts. Avoid a single forced label for a snare plus closed hat.
* Vogl, Widmer and Knees, [DAFx 2018, Towards multi-instrument drum transcription](https://arxiv.org/abs/1806.06676), sections 6–7. Balancing can change rare class recall at a cost. Their pseudo-confusion analysis recognizes that a missing hit can be masked, misclassified, or missing altogether. Keep false positives in the analysis even when a different true class is present. Jacques and Röbel, [Data augmentation, 1903.01416](https://arxiv.org/abs/1903.01416), section 4. Pitch effects differ by instrument and increasing recall may sacrifice precision, particularly on hats. Limit frequency shifts of metallic attacks and evaluate every class.
* [Melucci et al., 2601.09520](https://arxiv.org/abs/2601.09520) support curated diverse one-shot identities and more specific distinctions before mapping. Their isolated-drums comparison does not establish accuracy on mixed music. Our target vocabulary is three simultaneous acoustic families. An ambiguous sound, a tom or a mallet is not assigned to a kick or a snare by nearest frequency. [Separation for ADTOF](https://arxiv.org/abs/2509.24853) provides finer evidence but incurs an extra model and transform pipeline. Whole-stem generation and diffusion [refinement](https://arxiv.org/abs/2509.21739) do not meet the CPU, packaging and latency objectives of this branch. No such dependency included.

### Transfer of more general methods

* [Online hard example mining](https://arxiv.org/abs/1604.03540) selects informative high-loss cases from training. Adapt at the *event* level, not every nearby frame. Prefer a capped group-balanced set of errors on drumless probes so one instrument cannot consume the entire batch. Never mine a validation, diagnostic or reserve bank.
* [Effective-number balancing](https://arxiv.org/abs/1901.05555) saturates counts of repeated examples. [Focal loss](https://arxiv.org/abs/1708.02002) downweights easy examples. Both change score interpretation. Measure reliability separately with [logit scaling](https://arxiv.org/abs/1706.04599) and check the connection to [focal calibration](https://arxiv.org/abs/2002.09437). Candidate-level confidence is conditional on finding a peak. Measuring this does not excuse a missed onset. [Open-environment confidence calibration](https://arxiv.org/abs/2507.09606) uses ensemble evidence. Prefer validation-calibrated abstention for a small offline model.
* [Residual normalization](https://arxiv.org/abs/2111.06531) and [frequency-wise normalization](https://arxiv.org/abs/2206.12513) address device variation in acoustic scene analysis. Retain the original energy ratios as well as local band contrast. A single loud snare can be important even without a repeating pulse. Evaluate short-term temporal context without relying on kit identity or a 4/4 prior.

### Rights and splits

The [E-GMD documentation](https://magenta.withgoogle.com/datasets/e-gmd) describes 444 hours, 43 kits, a CC BY 4.0 release and a **sequence split in which every kit occurs in every partition**. Its [paper](https://arxiv.org/abs/2004.00188) connects velocity to listening judgments. [NSynth](https://magenta.withgoogle.com/datasets/nsynth) describes 305,979 single notes from 1,006 instruments at 16 kHz, CC BY 4.0. Its instrument grouping is useful for constructing negatives. The two serve here as research references. Neither recording collection was downloaded or used. STAR Drums combines multiple sources with different remix permissions, including MUSDB18 restrictions. Its article license does not grant blanket access to all the music. No STAR, E-GMD, NSynth, ADTOS, ADTOF, Slakh, MIDI, third-party model checkpoint or song download in this trial. No raw calibration samples in the game. Existing TimGM lab signals stay in the local diagnostic path.

Search included the ISMIR 2020–25 proceedings, the journal, DAFx, DataCite, Crossref and arXiv queries for onset classification, overlap, hard negatives, domain generalization, calibration and automatic drum transcription. The DAFx site returned HTTP 503. I read the conference paper through the authors' arXiv copy. The ISMIR proceedings page links and direct archive PDFs worked even when the parent directory and some repository mirrors were blocked. For the isolated laboratory sounds, verify the specific source dedication before any sample is used. Retain revision and sample digests with role, class and grouping, separate from the training and blind predictions.

## What changes a decision?

The old candidate stage proposes attacks on rising energy in six independent frequency bands at 200 Hz. We keep its timebase, spacing, 41 input values and every candidate. A callback during its 256-point transform collects one 18-byte summary every 10 ms. For each proposal the classifier sees five windows from 60 ms before the peak to 180 ms after it. These measure eight relative band energies, four positive spectral fluxes with a one-bin maximum filter in the upper bands and three pairs of spectral flatness and strongest-peak fraction. At three offsets a 48 ms local waveform window supplies a normalized autocorrelation maximum, lag weighted by that maximum, peak-to-RMS ratio and change in energy. Weak and silent windows cannot supply pitch evidence. The extra 102 features give the classifier a chance to hear the body and tail of an attack. This is possible because imports run before play.

The new research head has one shared hidden layer, three independent sigmoid outputs and no clock or file information. Kick, snare and cymbal can all be accepted together. Each output can abstain independently. Close proposals for the same class compete on support plus one fifth of acoustic strength. They retain the game's existing spacing of 70, 40 and 26 ms. A per-family affine correction can adjust the predicted probability before suppression. No model sets the rhythm, triggers a score or awards a launch.

### Source isolation

The [one-shot inventory](../../scripts/research/listening/percussion/banks.json) contains revisions and source digests for CC0 laboratory material. No sample audio is included. Each physical session and bank belongs to one fold. Variations in microphone, velocity or pitch count as the same source. The split uses separate physical instruments and synthetic designs. Shared distribution platforms and some shared producers remain. For 340 source files, a cross-fold duplicate audit made 34,191 comparisons at up to 20 ms displacement on the first 128 ms of the excitation. Maximum absolute normalized similarity was 0.905, below the prespecified 0.975 duplicate gate. This check can catch correlated copies. It cannot certify provenance by itself.

| Fold | Raw files | Source groups |
| --- | ---: | --- |
| Training | 187 | Big Rusty, Unruly, Emily guitar, Swag bass and VCSL piano, plucked, synth and mallet attacks |
| Calibration and development | 60 | Gogodze kit and Shiny guitar |
| Blind | 93 | Virtuosity kit, FreePats electronic percussion, Sonic Pi CC0 percussion collection and Black and Blue bass |

Missing pitched families in the latter two folds are represented by independently parameterized synthetic excitations. A strong result on these mixtures is evidence on sounds from unseen sources, with a large gap to field recordings. The blind example count does not equal the number of independent musicians or kits.

### Training and scoring

The earlier two impulse populations provide 96 examples each plus two 96-case training augmentations with pitched attacks. The mixed training bank adds 1,800 paired cases with 1,800 annotated drum events and another 720 negative-only cases. Paired versions remove accompaniment or augmentation without changing the instrument draws. Vary pitch, amplitude, sampled velocity, frequency response, nonlinear saturation, gain compression, ambient noise, short reflections and the level of each source. Positive targets use the first 5 ms frame with RMS at least 7.5% of the loudest 5 ms frame of the isolated, processed component. The earlier probes and TimGM retain their own previous event definitions. No time shift is fit to a test.

Mining takes the maximum of three prior detectors on training proposals. For each family, ignore a 50 ms radius around a real target. Keep the highest-support mistake above 0.20 in each 50 ms neighborhood, then multiply its loss by one plus twice that support in the default experiment. Other errors still enter training. Naming a nearby actor for a confusion report never enters the model. The six types of non-drum attack within 80 ms account for 724 piano, 764 guitar, 774 bass, 731 plucked, 779 synth and 904 mallet proposal-class pairs across the two physical training banks. The larger group of errors away from onset includes decays and background noise. Same-event errors can affect more than one class.

The CPU training program compares ordinary binary cross-entropy, square-root weighting, effective-number weights capped at six, and focal loss with exponent 1.5. Folding normalization into the input matrix avoids a second statistics pass during use. The INT8 variant has an independent scale for every output channel of each matrix and preserves its biases in float32. FP16 and FP32 are separate controls. For the 143-input 28-unit model the INT8 payload is 4,336 bytes, before operating-point metadata.

Optimize only the registered development criterion. Fit each probability correction on 300 separate calibration cases. Choose cutoffs on the 540 new development cases and the three legacy development banks. Recreate each shortlisted model in TypeScript, decode it with the game classifier and require equal per-class counts of references, predictions, matches at both tolerances and negative-only errors. Report reliability over **all proposed candidates** at ±23 ms with ten uniform probability bins. Event grading includes every reference, including those for which no candidate was proposed. ECE and Brier measure candidate probabilities, not confidence in the winning event after peak suppression. Dataset prevalence affects both.

The [rules](../../scripts/research/listening/percussion/DEVELOPMENT.md) separate development, familiar diagnostics and fresh blind tests. The identical 540-case **TimGM diagnostic** is different from the 540-case **development** collection. No sound from TimGM enters training or parameter selection. Its 233 drumless trials are the denominator for the historical 275-to-74 target. Counts on other sets cannot pass it.

## Registered result

I compared 43 training configurations with three weight encodings and two calibration options. Of 258 choices, 123 qualified for selection. The largest admissible development objective was computed before opening the test labels. As specified in [DEVELOPMENT.md](../../scripts/research/listening/percussion/DEVELOPMENT.md), I preferred the smallest model within 0.2 percentage points of that result. The selected network uses 137 inputs, 28 tanh units and three outputs. It omits six autocorrelation measurements, retaining spectral and temporal evidence. Its quantized payload weighs **4,168 bytes**. This excludes the input indices, calibration and program. The chosen operating points are 0.575, 0.425 and 0.450 after classwise logit calibration. I trained it again from the same inputs and reproduced the complete model file byte for byte.

The [sealed decision](../../scripts/research/listening/percussion/DECISION.json) in commit 72488e7 includes 28 counterfactuals and controls. The reported candidate remains that decision throughout. The "current" detector is Sundrift's 14-unit working head as of this study. The 28-unit detector that incurred 275 false alarms in the previous trial was rejected before this study. The improvement against the working detector in the same 233 drumless examples is **74 to 53**.

### Like-for-like counts

P, R and F pool typed events. Macro F averages three independently pooled F scores. An event must be of the correct type and within 50 ms, or 25 ms for F25. FP/min counts unmatched predictions over the entire input. The rightmost columns use only inputs with all three drum families absent. Some clips last less than three seconds. Rates can exceed 60 per minute.

| Test and detector | Trials | Hits / calls / truth | P | R | F | Macro F | F25 | All FP/min | Drumless FP / trials | Drumless FP/min |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Original dev, current | 32 | 1189 / 1230 / 1298 | 96.67 | 91.60 | 94.07 | 94.22 | 93.91 | 7.49 | 0 / 4 | 0 |
| Original dev, candidate | 32 | 1176 / 1239 / 1298 | 94.92 | 90.60 | 92.71 | 93.01 | 92.71 | 11.50 | 1 / 4 | 1.50 |
| Harder dev, current | 32 | 423 / 957 / 536 | 44.20 | 78.92 | 56.66 | 63.57 | 56.26 | 126.86 | 414 / 8 | 394.07 |
| Harder dev, candidate | 32 | 478 / 522 / 536 | 91.57 | 89.18 | 90.36 | 90.35 | 90.36 | 10.45 | 0 / 8 | 0 |
| New kit dev, current | 540 | 342 / 2493 / 540 | 13.72 | 63.33 | 22.55 | 32.02 | 19.39 | 98.38 | 701 / 216 | 80.77 |
| New kit dev, candidate | 540 | 457 / 534 / 540 | 85.58 | 84.63 | 85.10 | 84.96 | 84.54 | 3.52 | 20 / 216 | 2.30 |
| Original reserve, current | 64 | 2250 / 2321 / 2571 | 96.94 | 87.51 | 91.99 | 92.39 | 91.86 | 6.47 | 3 / 8 | 2.21 |
| Original reserve, candidate | 64 | 2255 / 2340 / 2571 | 96.37 | 87.71 | 91.83 | 92.31 | 91.75 | 7.75 | 0 / 8 | 0 |
| Harder reserve, current | 64 | 860 / 1958 / 1098 | 43.92 | 78.32 | 56.28 | 63.69 | 55.82 | 125.45 | 890 / 16 | 405.53 |
| Harder reserve, candidate | 64 | 978 / 1036 / 1098 | 94.40 | 89.07 | 91.66 | 91.67 | 91.66 | 6.63 | 1 / 16 | 0.46 |
| Ringing and pitch reserve, current | 128 | 700 / 1015 / 924 | 68.97 | 75.76 | 72.20 | 72.79 | 72.00 | 20.60 | 144 / 80 | 14.65 |
| Ringing and pitch reserve, candidate | 128 | 801 / 911 / 924 | 87.93 | 86.69 | 87.30 | 87.21 | 87.19 | 7.19 | 23 / 80 | 2.34 |
| Known TimGM, current | 540 | 171 / 677 / 366 | 25.26 | 46.72 | 32.79 | 31.19 | 28.19 | 18.49 | 74 / 233 | 6.27 |
| Known TimGM, candidate | 540 | 251 / 399 / 366 | 62.91 | 68.58 | 65.62 | 65.36 | 65.10 | 5.41 | 53 / 233 | 4.49 |
| Fresh sources, current | 1080 | 738 / 2435 / 1080 | 30.31 | 68.33 | 41.99 | 47.39 | 36.24 | 38.88 | 207 / 432 | 11.83 |
| Fresh sources, candidate | 1080 | 846 / 1072 / 1080 | 78.92 | 78.33 | 78.62 | 78.03 | 78.35 | 5.18 | 29 / 432 | 1.66 |
| Dense dev stress, current | 112 | 209 / 638 / 1118 | 32.76 | 18.69 | 23.80 | 21.86 | 19.36 | 44.85 | 69 / 56 | 14.26 |
| Dense dev stress, candidate | 112 | 251 / 377 / 1118 | 66.58 | 22.45 | 33.58 | 33.60 | 31.30 | 13.17 | 44 / 56 | 9.10 |

The original **development** floors are macro F at 50 ms. The candidate clears both floors narrowly. Its original pooled development F falls by 1.36 points. Its 32 negative-only historical development trials gained three false positives, from zero to 0.75 per minute. The original reserve also loses 0.16 pooled points. Both 64-case reserve groups were previously used for comparisons. The additional 128-case reserve used fresh seeds. These are separate from the independent source split. On the known diagnostic, every PCM and the three historical score controls matched. In the 233 drumless cases the old false alarms were 65 kicks, 9 snares and no cymbals. The new totals are 39, 0 and 14. A decrease in total errors can hide an increase for one class.

A paired 5,000 resample trial bootstrap gives a 95% interval of +27.60 to +37.86 points for the TimGM difference and +33.37 to +39.83 for the fresh split. These intervals describe variation among the trials with the **same sources**. With only three new drum groups, generalization to arbitrary kits or fully produced tracks remains uncertain.

### What transferred

| Blind slice | Trials | Current F | Candidate P | Candidate R | Candidate F |
|---|---:|---:|---:|---:|---:|
| Virtuosity acoustic session | 360 | 37.96 | 82.50 | 82.50 | 82.50 |
| FreePats synthesized percussion | 360 | 47.57 | 73.37 | 75.00 | 74.18 |
| Sonic Pi CC0 collection | 360 | 41.04 | 81.10 | 77.50 | 79.26 |
| Isolated drum | 144 | 34.81 | 78.79 | 90.28 | 84.14 |
| Drum with other excitations | 504 | 47.26 | 81.55 | 76.50 | 78.94 |
| Two or more target families | 360 | 49.91 | 82.91 | 79.04 | 80.93 |
| Melodic interference | 432 | 47.72 | 82.20 | 74.62 | 78.23 |
| Quiet or masked | 144 | 42.11 | 74.27 | 58.80 | 65.63 |

These slices overlap. A tail can come from an earlier strike. The machine-readable report separately requires two distinct drum onsets within 50 ms for its concurrent subset. The front end offered at least one nearby proposal for all 1,080 blind targets. This makes the recognition task easier than that on continuous recordings. In dense interference there were 867 missed attacks out of 1,118. Treating every salient transient as a drum would boost coverage at a substantial false-positive cost.

| Source and family | Hits / calls / truth | Current F | Candidate P | Candidate R | Candidate F |
|---|---:|---:|---:|---:|---:|
| Blind kick | 290 / 351 / 348 | 57.14 | 82.62 | 83.33 | 82.98 |
| Blind snare | 204 / 257 / 319 | 27.54 | 79.38 | 63.95 | 70.83 |
| Blind cymbals | 352 / 464 / 413 | 57.49 | 75.86 | 85.23 | 80.27 |
| TimGM kick | 111 / 190 / 120 | 50.00 | 58.42 | 92.50 | 71.61 |
| TimGM snare | 84 / 98 / 119 | 26.23 | 85.71 | 70.59 | 77.42 |
| TimGM cymbals | 56 / 111 / 127 | 17.33 | 50.45 | 44.09 | 47.06 |

The blind snare recall fell from 78.06% to 63.95%. The simultaneous improvement in precision from 16.72% to 79.38% explains the rise in F. TimGM cymbals still fall short of 50% F.

### Extra blind calls by nearest excitation

Each unmatched prediction is assigned to at most one nearest excitation within 50 ms. The associations below partition all 226 errors, including those on positive trials. Some correct hits have an additional incorrect prediction. Proximity does not prove which instrument caused the error. This rule leaves errors unassigned outside the tolerance.

| Nearest excitation | Instances | Extra kicks | Extra snares | Extra cymbals |
|---|---:|---:|---:|---:|
| Kick | 348 | 0 | 21 | 26 |
| Snare | 319 | 28 | 0 | 45 |
| Cymbal | 413 | 12 | 25 | 4 |
| Piano | 208 | 3 | 1 | 3 |
| Guitar | 162 | 2 | 1 | 2 |
| Bass | 211 | 10 | 1 | 2 |
| Plucked string | 186 | 2 | 1 | 0 |
| Synth | 175 | 1 | 1 | 21 |
| Mallet | 202 | 3 | 2 | 6 |
| No nearby excitation | — | 0 | 0 | 3 |

In the 432 strictly drumless blind trials the old 140 / 43 / 24 kick, snare and cymbal errors became 7 / 2 / 20. The major remaining melodic confusions were synth brightness near a cymbal call and low bass attacks near a kick. Of 23 extra calls near synth attacks across the entire blind split, 21 were cymbals.

### What helped and what did not

Each row uses its own permitted development operating point. The controlled family below uses ordinary cross-entropy, 28 units, the same seed and 32 epochs, unless marked otherwise. Compare each removal to the full 32-epoch cross-entropy run. Scores in the first two columns are macro. The remaining F values are pooled. The final column counts alarms in the 432 silent-of-drums trials, including loud non-drum sounds.

| Variant | Original | Hard | New dev | TimGM | Blind | Dense | Blind negative calls |
|---|---:|---:|---:|---:|---:|---:|---:|
| Acoustic rule | 69.27 | 52.89 | 53.10 | 44.68 | 53.21 | 36.58 | 662 |
| Previous rejected 28-unit | 93.93 | 91.38 | 44.95 | 38.04 | 50.03 | 25.32 | 521 |
| Restored piano-like negatives, previous inputs | 93.27 | 90.74 | 49.77 | 42.91 | 57.76 | 26.64 | 272 |
| Full cross-entropy | 93.47 | 90.22 | 81.75 | 64.12 | 74.84 | 33.75 | 18 |
| Effective-number weighting | 93.44 | 89.64 | 81.42 | 69.04 | 74.99 | 31.95 | 18 |
| Focal loss | 93.82 | 90.50 | 82.16 | 68.55 | 74.79 | 40.59 | 43 |
| Original 41 features only | 91.45 | 88.52 | 78.82 | 64.27 | 75.35 | 28.53 | 52 |
| Without hard mining | 93.58 | 90.05 | 83.24 | 68.97 | 77.45 | 37.89 | 27 |
| Without prior pitched augmentations | 91.62 | 89.81 | 78.47 | 66.18 | 66.45 | 34.39 | 16 |
| Without one-shot banks | 93.83 | 91.26 | 49.89 | 45.35 | 54.04 | 26.55 | 42 |
| Without extra negative-only set | 93.02 | 90.07 | 82.15 | 65.27 | 75.24 | 35.80 | 63 |
| Dry sound bank | 93.42 | 90.43 | 80.66 | 65.06 | 75.91 | 34.86 | 39 |
| Reduced accompaniment | 93.75 | 90.15 | 76.01 | 63.61 | 68.69 | 32.18 | 14 |
| Without periodicity and peak fraction | 93.18 | 91.07 | 82.50 | 66.67 | 77.06 | 34.21 | 23 |
| Without flatness | 93.00 | 90.54 | 82.13 | 65.80 | 74.60 | 35.05 | 34 |
| Without spectral flux | 92.68 | 89.59 | 80.12 | 72.04 | 72.90 | 30.42 | 24 |
| Without envelope and body cues | 91.35 | 88.71 | 79.25 | 69.53 | 72.04 | 30.84 | 27 |
| Without relative band power | 93.66 | 90.06 | 83.00 | 67.20 | 74.93 | 35.32 | 17 |
| Short temporal context | 91.78 | 88.75 | 79.76 | 63.52 | 78.69 | 31.09 | 56 |
| Rehearsal with hard continuous mixtures, longer fit | 93.03 | 90.48 | 81.10 | 60.70 | 74.55 | 52.63 | 31 |
| Frozen selection, longer fit | 93.01 | 90.35 | 85.10 | 65.62 | 78.62 | 33.58 | 29 |

Diversity of instrument identity and melodic accompaniment helped. Removing the older pitched negatives lost 8.39 blind points. Reducing accompaniment lost 6.15 points and reduced quiet/masked F from 62.43% to 45.43%. Adding the negative-only set reduced drumless false calls from 63 to 18. Mining concentrated on high-cost errors and cut those calls from 27 to 18, at the expense of 2.61 blind points. The longer context reduced false calls, although the shorter one scored better on pooled blind F than the full cross-entropy run. The continuous-mixture rehearsal showed a large density benefit, with a tradeoff on the blind bank. It cannot replace a registered choice retrospectively.

### Calibration and weight precision

A 48-epoch weighted model with all 143 features scored 76.35 on blind F. Removing local pitch autocorrelation raised it to 78.62 and reduced payload from 4,336 to 4,168 bytes. Identical 137-input weights in 32-bit and 16-bit representations used 15,804 and 7,902 bytes respectively and each scored 77.92 on the blind split and 66.94 on TimGM. The 8-bit encoding gave 78.62 and 65.62 respectively. Across uncalibrated development proposal probabilities the mean absolute deviation from float32 was 0.00115, maximum 0.11561 and 41 values changed side at 0.5. The pre-registered comparison used separately selected development cutoffs at each precision.

For 18,372 blind proposals per class, average ECE and Brier scores were 0.10418 and 0.09852 for the 14-unit detector, 0.01100 and 0.01598 for the new uncalibrated model and 0.00617 and 0.01490 with the fitted correction. Uncalibrated event F was 78.92, slightly above 78.62, with the same 29 drumless calls. Reliability improved even though event F did not. The 55,116 proposal-class pairs have a low positive base rate. These calibration scores are conditional on finding an attack. They do not measure confidence in the whole recording.

## Real-recording veto and cost

These performances have a known ensemble type and no drum part. The evaluation counts every prediction as a false call, including calls that could reflect pedal, breath, room or instrument-body noise. There are no human labels for bowing, technique or drum onsets on these performances. File bytes, analysis-stream identity, duration and three preceding detector counts are asserted in every case.

| Group | Recordings | Minutes | Current FP | Candidate FP | Current/min | Candidate/min | Candidate kick / snare / cymbal | Improved / equal / worse |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Piano | 39 | 81.46 | 488 | 27 | 5.99 | 0.33 | 20 / 6 / 1 | 39 / 0 / 0 |
| String quartet | 16 | 103.75 | 118 | 168 | 1.14 | 1.62 | 39 / 106 / 23 | 2 / 3 / 11 |
| Piano and strings | 20 | 168.88 | 282 | 169 | 1.67 | 1.00 | 50 / 92 / 27 | 12 / 0 / 8 |
| Total | 75 | 354.09 | 888 | 364 | 2.51 | 1.03 | 109 / 204 / 51 | 53 / 3 / 19 |

All eleven original gates passed. The quartet subset worsened, and the 19 recordings with extra false calls remain failures. The follow-up study adds a per-group veto. This detector is preserved as the frozen reference. The full packed JSON with coefficients and input positions for this head is 6,314 bytes, of which 4,168 are weight, scale and bias bytes before text encoding.

On the simultaneous subset with two distinct drum families within 50 ms, the working head scored 55.54 pooled F and the candidate scored 81.77 (P 84.04, R 79.63) on 288 trials. The 72 separated-tail examples moved from 34.81 to 77.19. In the 128-case ringing and pitched reserve, the first 64 generated examples scored 88.12 F compared with 72.43. The final 64 absent-drum probes had 17 candidate alarms. The aggregate above includes the 16 additional negative cases within the first group.

Chromium 156.0.8078.79 on the development host, offline, zero observed HTTP(S) requests. Timings in milliseconds. One cold invocation, then alternating paired calls on the exact decoded data. All 4,613 and 4,768 candidate frames respectively were identical across versions. Event type and time hashes were constant across all repetitions and modes for each respective head. These measurements cover the short transform, features and classifier only. Higher values in the slow path are from CDP throttling the main target. Touch and viewport simulation do not establish phone hardware performance.

| Recording and execution | Warm n | Current total | New front | New head | New total | New total p95 | New cold | µs per head call |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Afterglow, 105 s, worker | 20 | 636.90 | 1355.45 | 56.95 | 1429.65 | 1772.86 | 1342.00 | 12.35 |
| Touch worker | 20 | 640.65 | 1228.50 | 49.90 | 1279.25 | 1846.30 | 1589.50 | 10.82 |
| 3× main | 20 | 2965.70 | 5688.75 | 222.10 | 5883.90 | 7647.76 | 5568.80 | 48.15 |
| Iron Tide, 99 s, worker | 5 | 628.20 | 1322.60 | 58.60 | 1381.10 | — | 2213.50 | 12.29 |
| Touch worker | 5 | 368.50 | 748.50 | 32.80 | 775.40 | — | 1398.30 | 6.88 |
| 3× main | 5 | 1992.50 | 5767.00 | 244.00 | 6045.90 | — | 6338.80 | 51.17 |

Front, head and total are separate medians. Added typed storage for the 105 s file was 189,000 bytes for the spectral summary and 1,882,104 for feature growth at 4,613 proposals. The corresponding 99 s values were 178,200 and 1,945,344. These array estimates exclude the browser, JS objects, decoded audio and transient allocations. The research front end still computes six unused periodicity columns. Feature extraction dominates classifier time. Retain the spectra and avoid repeated autocorrelation in the next experiment.

The [complete evidence](percussion-comparison.json.gz) has the 43 fit descriptions, all development decisions, three precision encodings, registered methods, reliability bins, per-trial counts for the main comparisons, group and per-recording false calls, timings and provenance. The [reproducer](../../scripts/research/listening/percussion/REPRODUCE.md) requires the same authorized inputs. The player requires no lab assets.
