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
