# Quiet drum attacks and string confusions

## Research before changing the detector, 30 December 2026

**Question.** Can a small browser model recognize a ghost note under another sound, without treating a change of bow direction or a strongly plucked string as a snare? Separate useful evidence from extra false triggers. Previous study, recording-level veto and [frozen model](../../scripts/research/listening/percussion/DECISION.json) remain intact.

### Why use continuous mixtures?

* Weyers, Uhle, Müller and Lang, [Understanding Performance Limitations in Automatic Drum Transcription](https://archives.ismir.net/ismir2025/paper/000067.pdf), ISMIR 2025, §§5.5–6. On mixtures the reported *relative* increases after removing weak or simultaneous onsets were 5.5% and 5.1%. Removing the accompaniment gave about 14.5% across variants. Their examples include soft jazzy snares, false kick hits on a bass accent and apparent cymbal restrikes over an earlier cymbal tail. Keep old cymbal decays under a different new hit. Use both lone and paired strikes with the quieter partner alternately present and absent. Measure each instrument independently.
* Zehren, Alunno and Bientinesi, [ADTOS](https://archives.ismir.net/ismir2026/paper/000029.pdf), ISMIR 2026, and the [2024 manuscript](https://arxiv.org/abs/2407.19823), §5.2. These versions share a title. Preset diversity and realistic dynamics mattered beyond merely increasing the number of examples. Adding piano made a large difference. Subsequent voices showed diminishing benefit and the paper points to simplistic overlaps. Use asynchronous accompaniment, close double attacks, a loud sustained source across several unrelated events and variable foreground/background ratios. Use new physical instruments for transfer. No MIDI, performances, ADTOS or STAR Drums recordings obtained from these papers.
* A previous internal rehearsal using continuous, independent impact processes lifted dense F from 33.58 to 52.63 while losing blind generalization. That result cannot be chosen retrospectively. All later model selection will use training and development sources only. A single pass against previously seen diagnostics and a new source lock will decide admission.

### Separating a quiet attack from a moving tonal peak

* Stowell and Plumbley, [Adaptive Whitening for Improved Real-Time Audio Onset Detection](https://github.com/danstowell/onsetsds/blob/master/doc/mainpage.dox), ICMC 2007. The original host returned its departmental page or an error. I verified the citation and algorithm against [the author's 2007 reference implementation](https://github.com/danstowell/onsetsds/blob/master/src/onsetsds.c) and the [aubio reference](https://aubio.org/doc/latest/awhitening_8h.html). Keep a quickly rising, slowly relaxing magnitude for each spectral bin and limit gain with a floor. A very loud cymbal should not set a full-song threshold in every channel. A floor that is too low amplifies hiss. The two references differ in the exact release rule. No source code or GPL dependency from either project is included.
* Böck and Widmer, [SuperFlux, DAFx 2013](https://phenicx.upf.edu/system/files/publications/Boeck_DAFx-13.pdf), especially §2 and Figures 2–3, [reference](https://github.com/CPJKU/SuperFlux) and [Librosa example](https://librosa.org/doc/0.11.0/auto_examples/plot_superflux.html). Compare each peak to a neighborhood maximum at an earlier time before summing positive increases. This follows a gently shifting partial through vibrato. Their quarter-tone scale supports a constant-width filter. Our existing 21.3 ms linear transform needs a frequency-dependent neighborhood, especially at bass frequencies. A large maximum can swallow a real simultaneous snare, so retain independent unfiltered energy and transient cues. The paper's false-alarm reduction in string material is a motivation, not an expected number for this application.
* Wang et al., [PCEN](https://arxiv.org/abs/1607.05666), §§2–3, [Lostanlen et al.](https://arxiv.org/abs/1905.08352), [Per-Channel Energy Normalization](https://doi.org/10.1109/LSP.2018.2878620) and [Librosa 0.11](https://librosa.org/doc/0.11.0/generated/librosa.pcen.html). A smoothed per-channel reference divides out background level before stabilized root compression. The floor depends on amplitude units and hop duration. Use short and longer references to distinguish a new contact from stationary energy. Measure whether normalization finds real weak hits or just quiet noise. These studies concern speech and acoustic events, so the transfer must be tested here.
* [Onset strength](https://librosa.org/doc/0.11.0/generated/librosa.onset.onset_strength.html) and [multiband onset strength](https://librosa.org/doc/0.11.0/generated/librosa.onset.onset_strength_multi.html). Preserve distinct bass, mid, snare-noise and cymbal opportunities before combining classes. Explicitly center the local transform at decoded time. Do not copy a centered-spectrum padding correction onto peaks that are already sample-aligned.

### Why a new string note is not automatically a drum

* Wang et al., [VioTech](https://archives.ismir.net/ismir2026/paper/000092.pdf), ISMIR 2026, §§1 and 6.4.2, and Ducher and Esling, [Folded CQT](https://archives.ismir.net/ismir2019/paper/000086.pdf), ISMIR 2019, §3. Pizzicato can have an extremely short attack. Bow changes need longer context on both sides. Staccato and spiccato differ in bow action and tremolo repeats an envelope. Test those separately. A short staccato, a measured tremolo texture, a resynthesized level dip and two adjacent recorded bow strokes have different evidence. Do not label a fall and recovery as a human-annotated bow reversal.
* [Spectral inharmonicity](https://essentia.upf.edu/reference/std_Inharmonicity.html), [partial selection](https://essentia.upf.edu/reference/std_HarmonicPeaks.html) and [Librosa harmonic interpolation](https://librosa.org/doc/0.11.0/generated/librosa.f0_harmonics.html). Compare the spacing of strong peaks with multiples of supported pitches. Harmonic energy persisting on both sides of an attack, with a small frequency tolerance, suggests a string. Avoid using the lowest peak as a universal fundamental in a chord. Unpitched residuals and previously absent components may be a genuine concurrent drum.
* [Log attack time](https://essentia.upf.edu/reference/std_LogAttackTime.html) and [strong decay](https://essentia.upf.edu/reference/std_StrongDecay.html). Capture relative energy in a short onset, the previous floor and later body, along with concentration and decay. Local transient-to-sustain ratios complement the old peak amplitude. They cannot alone distinguish a pizzicato from a ringing membrane.
* Fitzgerald, [median filtering](https://arrow.tudublin.ie/argcon/67/), DAFx 2010, Driedger, Müller and Disch, [extended HPSS](https://archives.ismir.net/ismir2014/paper/000127.pdf), ISMIR 2014, §§2–3, and [Librosa HPSS](https://librosa.org/doc/0.11.0/generated/librosa.decompose.hpss.html). Horizontal stability suggests a tonal bed. Energy across neighboring frequencies suggests a transient. Margins leave unresolved material in a residual. Use these as local evidence. No stems, inverse transform or alteration to playback. A loud chord can be broadband and a real bass drum can ring. Never veto either from a single ratio.

The full articles, reference pages and public metadata were used during development only. No weights or external code from these sources run in the player. The original ICMC PDF and some Zenodo mirrors were inaccessible. The research record distinguishes those cases from the conference PDFs read directly.

## First failure trace

I replayed the exact candidate detections on the development inputs before testing new features. All outputs had to match the original stored predictions, including class and sample time. The 112 dense examples include 56 entirely drumless cases. The identified 1,118 events include simultaneous sources and the classwise results below. A nearby proposal can be generated by a different excitation.

| Development subset | References | Correct | No proposal ±50 ms | Invalid features | Under 0.10 | Between 0.10 and cutoff | Suppressed | Collision |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dense | 1118 | 251 | 4 | 0 | 549 | 313 | 1 | 0 |
| Kick | 382 | 86 | 1 | 0 | 211 | 84 | 0 | 0 |
| Snare | 355 | 85 | 3 | 0 | 164 | 103 | 0 | 0 |
| Cymbal | 381 | 80 | 0 | 0 | 174 | 126 | 1 | 0 |
| Two classes within 50 ms | 576 | 135 | 2 | 0 | 271 | 167 | 1 | 0 |
| Attack gain at or below 0.15 | 277 | 17 | 4 | 0 | 218 | 38 | 0 | 0 |
| Kit development | 540 | 457 | 0 | 0 | 19 | 64 | 0 | 0 |
| Its masked and quiet trials | 108 | 68 | 0 | 0 | 11 | 29 | 0 | 0 |

1,101 of 1,118 dense attacks have proposals even with a 23 ms window. The weak-score group had median peak global rise 0.294 versus 0.754 on recognized events. The local contrast difference was smaller, 0.481 versus 0.733. This supports testing local references. The 0.10 split is descriptive. All-zero or invalid feature vectors were absent. This cannot tell us whether information was lost during feature encoding. Controlled ablations are needed.

| Fixed cutoff for all three classes | Dense P | Dense R | Dense F | Extra drumless calls | Dev kit P | Dev kit R | Dev kit F |
|---|---:|---:|---:|---:|---:|---:|---:|
| Registered per class | 66.58 | 22.45 | 33.58 | 44 | 85.58 | 84.63 | 85.10 |
| 0.40 | 63.74 | 25.94 | 36.87 | 63 | 81.14 | 86.85 | 83.90 |
| 0.20 | 56.18 | 38.64 | 45.79 | 142 | 67.73 | 94.44 | 78.89 |
| 0.10 | 48.91 | 50.36 | 49.63 | 280 | 56.26 | 96.48 | 71.08 |
| 0.05 | 41.21 | 59.93 | 48.83 | 484 | 46.38 | 98.52 | 63.07 |
| 0.025 | 34.74 | 68.34 | 46.07 | 718 | 38.12 | 99.81 | 55.17 |

[Full stage counts and class curves](drum-misses.json.gz). Only one dense miss involved suppression. Lowering all cutoffs makes the pitched false-positive problem worse. The primary hypotheses are weak local evidence, mismatch in the training mixtures and missing cross-frame harmonic evidence.

## Source separation

Before fitting, I checked 246 additional isolated, nonmusical excitations from seven banks against each other and the earlier 340. This gave 106,631 cross-fold comparisons including prior pairs, maximum absolute normalized attack correlation 0.905 within a ±20 ms lag. No pair exceeded the duplicate threshold of 0.975 and there were no exact recording duplicates. These checks complement instrument, family and session separation. They cannot establish independence from every possible source. The [inventory](../../scripts/research/listening/quiet/sources.json) specifies each file, source revision, role, content identity and rights record. SM Drums by Scott McLean, Tod Stillwell and Suleiman Ali is listed as public domain by the [distributor](https://sfzinstruments.github.io/drums/sm_drums/). The other six groups have CC0 1.0 notices at their specific repository revisions.

Training adds 72 VSCO chamber attacks and 12 Ergo electric upright recordings. The development group is 38 separately recorded cello attacks. The reserve contains 45 SM Drums, 45 Swirly brush attacks, 22 Meatbass acoustic double-bass and 12 Pastabass Bass VI attacks. Several products have distributors or performers in common. None of the 75 piano, quartet and sonata recordings enter model development. No field recording is labelled by playing technique. All time-based technique probes are either isolated, technique-tagged sounds or explicit laboratory approximations.

## Reproducing the string problem independently

The original 75 recordings stay outside this experiment. [Source sampler](../../scripts/research/listening/quiet/collisions.mjs) and [control](../../scripts/research/listening/quiet/reference.mjs) repeat six conditions on 192 training and 96 independent development clips with no drum. Each cell below shows **kick / snare / cymbal** errors. The training figures describe what the learner can see. They do not measure transfer.

| Condition | Training, frozen reference | Other cello, working game | Other cello, frozen reference |
|---|---:|---:|---:|
| Pizzicato | 45 / 10 / 83 | 29 / 8 / 1 | 25 / 0 / 44 |
| Spiccato in training, staccato in development | 1 / 20 / 71 | 0 / 8 / 2 | 1 / 4 / 18 |
| Tremolo recording in training, amplitude modulation in development | 2 / 0 / 23 | 6 / 7 / 0 | 0 / 2 / 11 |
| Bow reversal approximation | 0 / 3 / 20 | 1 / 3 / 0 | 0 / 2 / 4 |
| Two to four nearly simultaneous string attacks | 8 / 7 / 18 | 4 / 0 / 0 | 2 / 2 / 4 |
| Bowed | 0 / 0 / 21 | 2 / 10 / 4 | 0 / 1 / 4 |
| Total | 56 / 40 / 236 | 42 / 36 / 7 | 28 / 11 / 85 |

A bow reversal here is a local dip with variable friction added to a sustained sample. Only one reference cymbal call coincided within 50 ms of the 112 simulated turns in the development fold. The remaining five were elsewhere in these clips. Tremolo in the development fold is 9–19 Hz envelope modulation. The multiple condition uses independent onset offsets within about 13 ms of a common trigger, followed by measured sample rise. Bright short contacts, especially pizzicato, are more concerning than the bow reversal hypothesis in this test. The result cannot identify which exact articulation occurred in a quartet recording.

In a separate group of 120 matched development pairs (240 unmetered mixtures, 3,648 true attacks), the working and frozen heads respectively obtained 38.39 / 21.98 / 27.96 and 71.38 / 21.05 / 32.51 P/R/F. All unmatched calls per minute fell from 61.51 to 14.72, but drumless calls rose from 101 to 135. Of 684 intentionally weak snare strikes at 10.3–29.9% of the preceding attack gain, 134 matched with the working head, only eight with the frozen one. Snare precision on the full panel changed from 35.53 to 68.19. These low-gain strikes are controlled proxies for ghost notes. A match can occur by chance in a dense mix.

## Candidate design

The proposal detector, transform and family spacing stay fixed. For every original candidate, the first 137 features reproduce the selected inputs of the 4,168-byte head. [The feature experiments](../../scripts/research/listening/quiet/fields.ts) use a 19-frame ring at 10 ms spacing for a decaying binwise maximum, smoothed-energy divisive gain, adjacent-bin maximum-filtered changes, a short median-based harmonic/percussive mask and frame-to-frame coherence. An additional hypothesis compares partials with two possible harmonic series and measures deviations. These compact quantities are inspired by adaptive whitening, PCEN, SuperFlux and HPSS. They use the existing linear-frequency transform. No pitch, source isolation or harmonic estimate is treated as ground truth.

Five windows spanning 70 ms before to 300 ms after the proposal summarize 34 additional measurements. Six overlapping time scales in each of six frequency/energy views compare the initial rise, preceding bed, body, ringing and longer tail. All development experiments use the same event matcher and false-alarm definitions as the [previous study](PERCUSSION.md). Learned gains and centering are folded into the first affine layer. Per-output signed INT8 weights, float32 scales and biases, input mask, shape header, family calibration, thresholds and transport bytes all count toward the size audit.

### Integrity checks on the control

The first replication attempt revealed five candidate-label pairs falling across the strict 23 ms training cutoff when the distance was converted to float32. This affected one or more labels on three training splits. No stored target or predictor changed. I excluded those pilots, restored the exact binary64 seconds in [the training reader](../../scripts/research/listening/quiet/local.py) and repeated the comparisons. [The control audit](../../scripts/research/listening/quiet/audit.py) now checks all 3,951 fitted values, class gains, 11 loss checkpoints, the entire 4,168-byte INT8 payload, the probability correction and event counts against the previously sealed artifacts. All matched.

Two head transports (re-thresholded control and matched string/dense training) were independently decoded by [TypeScript](../../scripts/research/listening/quiet/response.ts). Float32-written probabilities differed from the worker implementation by less than 3 × 10⁻⁸ across the 270,291 proposal/class pairs per head in seven development panels. All classwise counts, including strict hits and negative calls, agreed. This checks the arithmetic. A separate offline worker test is required to establish browser cost.

| Training change with 137 inputs, 28 tanh units | Original macro F | Harder macro F | Dev kit F | Dense F / R | Dense drumless | Cello calls | Other mixed F | Other mixed drumless |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Frozen at its original cutoffs | 93.01 | 90.35 | 85.10 | 33.58 / 22.45 | 44 | 124 | 32.51 | 135 |
| Same model, new development objective | 93.30 | 90.49 | 84.06 | 34.82 / 23.70 | 44 | 110 | 33.47 | 128 |
| Only additional strings | 92.68 | 90.54 | 83.46 | 26.90 / 16.91 | 33 | 9 | 22.99 | 62 |
| Only 240 continuous training cases | 92.53 | 90.76 | 85.01 | 60.16 / 51.25 | 36 | 99 | 58.39 | 122 |
| Both | 92.27 | 89.88 | 82.82 | 57.06 / 46.78 | 35 | 46 | 56.51 | 75 |

These are separate optimized operating points with the same probability calibration procedure, not identical thresholds. Each additional training population changes both exposure and number of optimization steps at 48 epochs. String examples alone can train away the very attacks of interest. Including dense positives restored recall but did not yet preserve the primary scores. In the last row, 17/684 ghost snares matched. The nearly simultaneous string group still caused 19 false kicks. No entry in this table qualifies for admission.

## Matched mixtures and a playable development snapshot

In [paired counterexamples](../../scripts/research/listening/quiet/counter.mjs) I held the interfering hits, tuning, non-drum attacks, room and effect settings fixed and rendered two versions, with and without a particular extra drum. The pair is jointly split, never one half in training and the other in validation. There are 432 training and 144 validation pairs. A ranking term compares proposals nearest to each introduced event on the two mixtures. Peak normalization is applied per render, not per component after mixing. An improvement can therefore also reflect robust handling of dynamics. The analysis is blind to the mixing variables and the training code never imports the test recordings.

The preview uses a single 28-unit tanh network fed by 235 observations. It uses the two extra windows closest to the strike and 30 local level comparisons. Independent per-family cutoffs are 0.57, 0.70 and 0.63 at float32 precision. It takes 7,003 binary bytes or **9,428 serialized bytes** with the integrity digest, JSON and newline. The exact payload digest is `a03ea006ae7d3bc14d883851c74b7ce097a12a5154e22ea31c0b4b5520999dc4`. Its worker path and main-thread fallback both replace the small classifier, using the mathematical detector if the payload fails validation. The project’s default release is kept separate. The [preview builder](../../scripts/research/listening/quiet/preview-build.mjs) verifies the byte budget, 270,291 TypeScript probability comparisons and absence of the old head in its output.

| Development only | Frozen 4,168-byte control | Preview |
|---|---:|---:|
| Original macro F | 93.01 | 93.09 |
| Harder macro F | 90.35 | 90.42 |
| Single held development kit F | 85.10 | 85.10 |
| Dense F / R | 33.58 / 22.45 | 65.32 / 53.31 |
| Dense unmatched calls, all / drumless | 126 / 44 | 111 / 21 |
| New continuous mixtures F / R | 32.51 / 21.05 | 61.92 / 48.60 |
| New continuous unmatched, all / drumless | 308 / 135 | 306 / 36 |
| Ghost snares in that panel | 8 of 684 | 19 of 684 |
| Independent cello clips, 96 | 124 false calls | 20 false calls |
| Additional paired mixtures F | 64.47 | 78.10 |

Only 19 ghost notes were recovered in 684 deliberately difficult examples. In the 144 separate pairs the raw score crossed the snare, kick or cymbal threshold within 23 ms on 118/388 weak introduced events, up from 66. At the same instants with those events removed this dropped from 35 to 26 false activations. These are pre-suppression local tests, not one-to-one recognized hits. The newer stress test also shows why the drumless total is insufficient. Its unmatched predictions on positive cases alone rose from 173 to 270, despite a two-call decrease across the complete panel. Treat the preview as an experiment.

For the next training-only contrast, [47 snare and 15 cymbal excitations](../../scripts/research/listening/quiet/excitation.json) from [VCSL](https://github.com/sgossner/VCSL/tree/7f9e4b50cf48d03092cbcb8091c77bc67cd81409) stay on the same side as all other VCSL material (CC0 1.0, single unpitched strikes only). Checking all 648 lab excitations yields 126,161 comparisons across the different folds, maximum 0.905, no duplicates. In each arm, 2,148 additional examples carry the same 15,326 event labels by count. The generator changes the source snare and cymbal waveforms, which can move the measured physical onset within the short window and the set of available proposals. Only the original training kicks and interfering sources are used.

## Additional controls before the ghost-note study

The [reproduction table](../../scripts/research/listening/quiet/fits.json) records 103 deterministic development fits, 24 training blocks and 15 threshold comparisons. Every stored fit and table passed its digest check. I repeated 16 fits including the preview and two full threshold searches in a second directory using the same feature inputs. All outputs were byte-identical. This establishes repeatability in one software environment. It does not imply 103 independent sources. [The command generator](../../scripts/research/listening/quiet/replicate.py) follows model dependencies and does not have a mode for tuning against any test bank.

The last development rounds compared a three-window spectral residual including complex phase prediction, teacher ensembles, fewer competing positive proposals per attack, extra pre/post energy measurements, and same-clip hard negative pairs. No phase estimator met the joint false-positive budgets. The best mass of extra recall often comes with extra attacks. The 47/684 hit version, for example, added 458 unmatched events to positive mixtures and 41 to negative ones. The joint development F and recall figures include all foreground and matched negative trials, with the original 50 ms one-to-one matcher.

[Threshold sensitivity](../../scripts/research/listening/quiet/margins.py) showed that a global threshold triple satisfying the pooled and drumless ceilings could still lose on positive trials. The selected preview had only two qualifying triples on its 1% grid. Keeping both error populations at or below their own references eliminated all qualifying triples in the tested unadjusted curves. The diagnostic led to a [local risk test](../../scripts/research/listening/quiet/pressure.py) based on preceding sound, subsequent decay, and the probability of a competing family. In the exported two-coefficient variant the simultaneous class penalty is zero. It could erase real simultaneous hits. The only other coefficients multiply evidence from the early background and later sustain, applied as a subtraction from the log odds. The [TypeScript decoder](../../scripts/research/listening/quiet/fair.ts) reads the two extra coefficients inside the checksummed bytes.

| Development comparison | Original / harder F | Kit F | Snare P / R on kit | Dense F / R | Negative extras | Positive extras | Weak snare hits / 684 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Preview | 93.09 / 90.42 | 85.10 | 86.93 / 85.96 | 65.32 / 53.31 | 36 | 270 | 19 |
| One prominent proposal, 7,003 binary bytes | 93.13 / 91.41 | 85.71 | 86.10 / 90.45 | 64.90 / 52.59 | 40 | 268 | 23 |
| Extra pre/post measurements, raw | 93.19 / 91.29 | 85.91 | 86.49 / 89.89 | 65.42 / 53.40 | 18 | 290 | 26 |
| Same weights plus local adjustment, 9,960 serialized bytes | 93.35 / 91.33 | 85.91 | 85.71 / 91.01 | 58.61 / 43.83 | 17 | 173 | 14 |

Negative and positive extras refer to the 120+120 continuous stress set. The dense F and recall refer to the separate, identical 112-case check. These tests are not interchangeable. The last two rows compare the same hidden weights with different threshold policies. The adaptive option also reduced the 96 cello controls to 8 false calls, but made weak-hit recovery worse. No production change, no further preview deployment and no opening of the held banks. See [the next study](GHOST.md) for all 684 individual traces.
