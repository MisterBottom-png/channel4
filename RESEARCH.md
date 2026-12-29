# How Sundrift listens

Read [VERIFICATION.md](VERIFICATION.md) for all scores, denominators, timing tolerances, paired comparisons, misses and safety adjustments. Those tables are generated from saved runs. This note explains the design, references and how to repeat the research. Audio from personal files stays out of these experiments and the public package.

## Why combine methods

A repeating bass note can mark every pulse, every bar or just one syncopation. A change in that pattern can look like a sudden change in speed. In a long bowed passage, pitch can move while percussion almost disappears. A useful surfing game needs several different clocks.

- **Pulse and accent** drive local surface motion, lighting, boost windows and particles. A neural model supplies beat and downbeat evidence. The mathematical tracker can keep a fast subdivision, recover weak passages or reject an unsupported change of speed.
- **Bars and phrases** suggest the broader rhythm of a ride. A meter hypothesis needs support across several windows. Meter and tempo can change independently. A phrase can end between usual landmarks.
- **Musical sections and tension** locate opportunities for major changes in the environment. The generator can see an arrival in advance and shape the preceding trough. Large launches require evidence for an actual change in sound.
- **Motion and safety** determine which of those events can have their own wave. A board crossing a crest in time is a different measurement from whether the underlying beat is correct.

The latest build uses no remote inference. It ships a compact Beat This! checkpoint, a small temporal model for harmonic change, local DSP and a custom WebAssembly SIMD kernel. A complete song feeds the worker before play starts. The browser does not send an uploaded recording to an analysis provider.

## Literature and direct comparisons

### Beat This!

Francesco Foscarin, Jan Schlüter and Gerhard Widmer, [Beat This! Accurate Beat Tracking Without DBN Postprocessing](https://arxiv.org/abs/2407.21658), ISMIR 2024. [Reference implementation and released weights](https://github.com/CPJKU/beat_this).

The paper uses convolution, time and frequency attention with rotary position information, separate beat and downbeat logits and a loss tolerant of small time displacements. Minimal postprocessing selects local maxima and associates downbeats with beats. This removes a rigid final meter restriction. Especially on weaker passages it can leave gaps or inconsistent timesteps.

I ran the original Python small0 and final0 checkpoints on stereo PCM decoded by the game browser, using the released minimal postprocessor. The roughly 81 MB full checkpoint had no consistent downbeat advantage over the roughly 8.4 MB small checkpoint on the diagnostic material. The smaller model can be packed into 4,198,960 bytes of parameters. It provides *evidence* to the game. It does not impose a beat count on every measure.

The 22.05 kHz frontend uses a centered 1024-sample Hann transform with 441-sample hops, 128 mel filters and log compression. The audio adapter preserves the impulse origin through polyphase conversion. The 50 Hz model runs on overlapping windows, with six frames of edge context. Local workers return raw logits in order. The compact kernels use blocked multiplication, tiled time and frequency attention and the original rotary frequencies. The stored parameters are float16 and accumulated in float32. Low precision and resampling can change individual logits. Tests check the implementation against a reference, and the scored browser runs exercise the packed version.

The filter coefficients and the two chunks of the small0 checkpoint are independent of any song. A complete missing or unsupported SIMD path falls back to the mathematical tracker. Built-in audio can reuse previously evaluated logits from the same model. The six-file cache is keyed by size and SHA-256 on secure origins. The production library and uploaded files still undergo musical interpretation and preflight. There is no chart lookup for imported audio.

### All-In-One

Taejun Kim and Juhan Nam, [All-In-One Metrical and Functional Structure Analysis with Neighborhood Attentions on Demixed Audio](https://arxiv.org/abs/2307.16425), WASPAA 2023. [Code](https://github.com/mir-aidj/all-in-one) and [Harmonix checkpoints](https://huggingface.co/taejunkim/allinone).

The approach separates the recording into four stems and learns how local and longer contexts relate. Neighborhood attention handles rhythm, section changes and functional labels together. I ran HTDemucs with a deterministic shift followed by all eight released Harmonix folds. The harness adapts the CPU NATTEN function names and legacy library imports, then calls the released model and postprocessing. It includes a comparison after trimming edge predictions because this model explicitly labels track openings and endings.

Separation, checkpoints and multi-stem inference add substantial cost and dependency complexity on a phone. The reference metrical postprocessor also uses three- or four-beat bar candidates. The game keeps the useful idea of analyzing rhythm and larger changes together. Its frequency bands are overlapping parts of the mix, without a claim of source separation. Form letters group recurring textures. No hardcoded verses, choruses or song-specific edits are required.

### Tracking the Odd

Andre Holzapfel, Florian Krebs and Ajay Srinivasamurthy, [Tracking the “Odd” — Meter Inference in a Culturally Diverse Music Corpus](https://www.cp.jku.at/research/papers/Holzapfel_etal_ISMIR_2014.pdf), ISMIR 2014. [Study page](https://compmusic.upf.edu/ismir-2014-odd) and [BayesBeat](https://github.com/flokadillo/bayesbeat).

The paper models position within a repeating rhythmic cycle, tempo and meter. Several possible accent groupings can describe the same written meter. That is particularly useful for asymmetric cycles and avoids deciding the bar line from the loudest kick in a short excerpt.

The reproducible adaptation in **scripts/research/odd.py** uses the published 82-band table, two spectral-flux channels split at 250 Hz, 50 updates per second, 1,600 ticks per whole note and emissions at 64th-note resolution. A 7/8 bar therefore spans 1,400 ticks. Moving one extra tick per update changes quarter-note tempo by 7.5 BPM. The tempo prior favors staying at the present rate with smaller steps to either neighbor. Accent patterns can switch at bar boundaries.

The original trained fold-specific observation models were unavailable. The comparison fits observations to each unlabeled song and states its priors explicitly. It is an adaptation. Its scores cannot be attributed to the authors’ original system. It holds the meter fixed for the track in the comparison. The game's own meter path instead supports changes, compound subdivision, competing phases and unmetered stretches.

## Where the old timing failed

1. **Canopy, orchestral waltz.** A strong low accent recurred approximately once a second. Treating this broad envelope as the pulse collapsed three smaller steps into one. The new path checks whether coherent faster events persist and uses neural evidence for the missing attacks. A human listener could still prefer to conduct such a passage in one.
2. **Parallax, 7/8.** The 0.28 s unit and 0.98 s grouping are different descriptions of the same 1.96 s cycle. A change of orchestration pushed the old dynamic path toward the slower interpretation. A common subdivision now needs support on both sides of an apparent tempo change. Genuine accelerations remain possible.
3. **Azul, Afro-Cuban jazz.** Syncopated low accents led to a plausible pulse but an incorrect bar phase. Multiband rises and consistent downbeat evidence carry more weight. A transient alone is insufficient to flip the bar. The labels were left fixed.
4. **Systematically early crests.** The old controller retained a positive speed term while correcting positional drift with a finite gain. Integrating that controller put the board ahead of its target. The measured median across the original 132 non-starting crests was around 175 ms early. The new fixed step compares against the previous target position and preserves extra momentum principally between crests. It reduces residual error near the moving lip. Actual signed crossings are interpolated between successive relative positions. Be careful to distinguish an actual horizontal passage from a landing, which should occur farther down the next face.

## From waveform to ocean

The independent mathematical input uses a phase-safe stereo downmix and low-pass decimation to 12 kHz. A 100 Hz set of onset, energy and frequency envelopes is combined with 25 Hz spectral, pitch-class, register and timbre descriptors. Candidate pitches follow a continuity path with an unvoiced state. This is a predominant contour estimate, especially uncertain in polyphonic, percussive and noisy passages. A tension curve describes changing intensity, texture, register and harmonic context. There are no independent human emotion labels here.

The engine compares local periodicities and whole-song continuity. It estimates changing tempi, refines phase against the sound, tests alternative metrical groupings and weighs repeated evidence against isolated accents. It can leave the written meter unspecified. The virtual pulse grid extends briefly past the end for safety. The developer view distinguishes neural support from the inferred timeline.

For structure, multiscale contrasts measure persistence around an event. Similarity along time diagonals identifies a returning gesture. Candidate phrase cycles are assessed in whole bars without assuming a fixed signature. This draws on the recurrence ideas in Brian McFee and Daniel Ellis, [Analyzing Song Structure with Spectral Clustering](https://labrosa.ee.columbia.edu/~dpwe/pubs/McFeeE14-structure.pdf), ISMIR 2014. The implementation uses bounded lag windows to avoid allocating a full quadratic matrix. Arrangement changes, arrivals and releases are distinct outputs.

**The controller** chooses candidates under a flexible spacing cost. The working wave interval is 2.30–4.62 s with a 3.42 s preferred duration. Launch events take priority. Phrase boundaries and strong changes outrank isolated beats. There are hard guards for pace, width and slope. The course and the renderer share a moving contact surface. A 4.65 m/s current carries the whole surface relative to the shore. Crests and troughs independently shift in horizontal position and height over time. The crest-relative displacement passes through zero at its scheduled time.

A charged jump forecasts where the moving downhill face will be. An early dive and a late dive aim at different parts of the landing zone. A large lift can clear an intervening crest. Its final approach is left to the integrator. Held controls continue to steer, while automatic lifts require a recent input for scoring. The game does not teleport the board, pause the music on misses or apply a blanket delay. Every course is simulated before it becomes playable. A failed trial can trigger smoothing and then lift suppression. A course still failing the safety conditions is refused.

Surface motion is distinct from the smaller shader effects. The wave texture samples the same course the board hits. Three-dimensional swells continue into the distance. Shoreline distance fields, island geometry, breakers, foam and wind-blown spray are coupled to wave height. The rider's light trail disappears at water contact and is replaced by spray.

## Reference material and test boundaries

The web build and the private play file use the production browser code. A research replay may deliberately isolate a component. The following distinctions matter.

| Material | What the reference represents | What can be tested |
| --- | --- | --- |
| Sundrift originals | Independently prepared machine references reviewed from the waveform, musical accents and listening | Direct model comparisons and complete gameplay on exactly the same bytes |
| Jazz Audio-Aligned Harmony | Human timing, metre and part annotations | Two verified raw transfers, plus harmonic analysis on all 113 feature files |
| MusicNet and Open WTC | Musician-checked automatic note alignments and score signatures | Waveform to gameplay, with score-derived pulses on 38 of 39 performances |
| MusicNet and Musopen | Musician-checked note alignments | Separate quarter-note grids on 16 string quartet movements and 20 Schubert piano movements |
| Algomus and MusicNet | Expert markings of cadences and subjects mapped to timed score events | Crossing accuracy in 18 of the 39 piano recordings |
| GTZAN Rhythm | Independently annotated beat times and positions in the bar | Timing decoder on 999 published activation files, with 14,163 complete measures across ten genres |
| McGill Billboard | Experts’ form labels and harmonic descriptors | Harmonic boundaries, with duplicates grouped before training and testing the new detector |

None of the reference labels are imported by the application. No music, chords, lyrics, artist names, timing references or evaluation data from these external collections are needed to play. Individual research inputs have their own licensing terms. The package includes measurements, code, the project’s own recordings and the weights needed for local play.

### Original project recordings

Six development files and five later diagnostic files have a reference set in **tests/annotations** and **tests/holdout-labels**. They were prepared using outside analysis with madmom’s RNN/DBN, listening and inspection of onsets and spectral changes, with explicit edits for musical groupings, section and event times. They are AI-reviewed labels. They cannot establish accuracy against a panel of independent listeners. The JSON files preserve both the raw detector times and the reviewed version. The first runs and file hashes predate this revision. After studying their errors I treated all eleven as diagnostics.

The earlier runtime is frozen in **tests/baseline.json.gz**. The benchmark checks the archived sources against **tests/pipeline.sha256**, then imports the earlier decoder, analysis, generator and physics in an isolated browser. The same test harness and metric definitions apply to each version. The six playable library tracks and four other fixtures contribute to course safety and workload. They have no independently measured full beat and form grids.

### External timing and form annotations

- [GTZAN Rhythm](https://www.ismir2015.uma.es/LBD/LBD20.pdf) and the [annotated beat data](https://github.com/superbock/ISMIR2019). The timing files used here are the versions distributed in [Beat This! annotations](https://github.com/CPJKU/beat_this_annotations/tree/fd9fcc0896cb78730bae735102c8753ef3a3badd), snapshot fd9fcc0. The comparison uses [MD-BeatThis](https://github.com/fosfrancesco/md_beat_this/tree/ab0011254b12c5fcaa4ae157506e912ddf41b257), snapshot ab00112, results/gtzan/run1. Francesco Foscarin, Filip Korzeniowski and Richard Vogl, [Masked Diffusion Enables Coherent Beat Tracking](https://arxiv.org/abs/2608.04624). Its released output and 50 Hz logits are for research. The decoder sees only the numerical activations. The weights behind those activations differ from the small0 model in Sundrift. There is no GTZAN audio, training or commercial MD-BeatThis dependency in this project.
- [Jazz Audio-Aligned Harmony](https://zenodo.org/records/1290737) and the [JAAH dataset](https://github.com/MTG/JAAH/tree/6fec3f6dd1d60c21cf9af855ea173be38e6d7243), snapshot 6fec3f6. The structure test uses published pitch-class features and the first beat of every part after the opening part. The complete waveform test uses the [1917 Original Dixieland Jass Band performance](https://commons.wikimedia.org/wiki/File:ODJB_Livery_Stable_Blues_1917.ogg). The [1923 King Oliver transfer](https://commons.wikimedia.org/wiki/File:Dippermouth_Blues_-_KING_OLIVER%27S_JAZZ_BAND.flac) failed the same-performance check. No score was computed on the rejected match.
- [MusicNet](https://zenodo.org/records/5120004), Thickstun, Harchaoui and Kakade. All eligible Kimiko Ishizaka WTC I entries in the fixed [metadata index](https://raw.githubusercontent.com/musicnet-inspector/musicnet-inspector.github.io/61fd965d7f6436e61e65494ea08e07c397fa86bb/musicnet_metadata.csv) form the piano set. This uses the [CC0 Open Well-Tempered Clavier performances](https://www.prnewswire.com/news-releases/kimiko-ishizaka-releases-the-open-well-tempered-clavier-300053401.html) and printed meter metadata from [Open WTC Book I](https://commons.wikimedia.org/wiki/File:J.S._Bach_-_The_Well-Tempered_Clavier,_Book_1_-_OpenWTC.pdf). The transfer and label identifiers refer to [MusicNet snapshot 15078b3](https://huggingface.co/datasets/DreamyWanderer/MusicNet/tree/15078b3037afe83bdcacb9cea14232e4debffd2b/data). File hashes are in **reports/piano.json**.
- [McGill Billboard Project](https://ddmal.ca/research/The_McGill_Billboard_Project_%28Chord_Analysis_Dataset%29/), version 2.0. John Ashley Burgoyne, Jonathan Wild and Ichiro Fujinaga, *An Expert Ground Truth Set for Audio Chord Recognition and Music Analysis*, ISMIR 2011. See also Jordan B. L. Smith and colleagues, *Design and Creation of a Large-Scale Database of Structural Annotations*, ISMIR 2011. The files used are the CC0 index, numeric Chordino descriptors and SALAMI-style annotations. The scripts keep only times of explicitly named form blocks, excluding the opening. The network receives changes in tonal similarity, without chord names or individual pitch tracks. The test focuses on changes of form. It does not evaluate functional labels.

### Why the jazz clocks need care

The archival disc and the transfer used by the annotators have a different lead-in and playback speed. An unconstrained alignment against reference beats could make any detector look good. Instead **scripts/research/sync.py** compares normalized, tuning-adjusted pitch-class features without access to any labels or predictions. It obtains a global coarse rate and offset. Alternating five-second windows refine the two parameters. The other windows check residual agreement. These windows participate in the initial coarse search. They are a diagnostic on a single transfer.

The [feature writer](https://github.com/seffka/pychord_tools/blob/master/pychord_tools/third_party.py) indexes rows at multiples of 2,048 samples, while [NNLS Chroma](https://github.com/c4dm/nnls-chroma/blob/4c5f214a75cb354f8d8c933e161377c5b4d83713/NNLSBase.cpp) uses a 16,384-sample window. The unpadded window's centre is 8,192 samples later than its first sample. I verified this offset independently using five isolated synthetic tones through the plugin, without any music or labels. The same constant applies to the whole collection. A centre timestamp is **row × 2048 / 44100 + 8192 / 44100**. When converting a label to a centred archival waveform using a mapping originally fitted to uncentred row indices, subtract that half window before applying the rate and offset. The initial result using frame starts alone is retained for comparison.

The shipped Beat This! checkpoint was trained with JAAH. The song is assigned to fold 4 in **human/jaah/8-folds.split**. The separate withheld-fold test substitutes the corresponding released checkpoint’s logits while keeping all downstream processing intact. The model size and the numerical implementation also change in that comparison.

### What the piano targets mean

MusicNet aligns score events to a particular recorded performance. The attack coordinates may have alignment errors. A note attack can coincide with a beat, lie between beats, or be absent altogether at a beat. **piano-labels.py** estimates the unit of each timing file from symbolic duration tags, maps simultaneous attacks to their median time, then interpolates between adjacent score positions. A simple pulse follows the written denominator. Compound meters use dotted beats. The script includes no game predictions and fits no offsets. Its output SHA-256 is fixed in **piano.mjs**.

The evaluation reports strict pulse and downbeat F1, direct-attack recall and meter separately. It also checks the modal number of pulses between downbeats. Competing pulse levels can both sound musical. The printed denominator is particularly hard to infer from sound alone. For example, a pair of dotted pulses or three simple pulses can span the same six smaller notes. The exact signature metric counts an incorrect denominator as an error. One performance with simultaneous meters is omitted from the unique-meter and timing comparisons and kept for all ride checks.

### A smaller detector for changes of form

The original recurrence method raised recall at the cost of many extra proposals. The experiment in **scripts/research/structure** draws on [Ullrich, Schlüter and Grill, 2014](https://grrrr.org/pub/ullrich_schlueter_grill-2014-ismir.pdf) and [Grill and Schlüter, 2015](https://www.ofai.at/~jan.schlueter/pubs/2015_eusipco.pdf). The articles demonstrate the value of temporal context and multiple views of a transition.

The protocol was written after the original aggregate component scores were known. The training code grouped the 890 index entries by identical feature hashes and normalized artist credits. It kept the 740 distinct inputs together within their associated partitions. This catches exact repeats and shared normalized credits. Aliases, covers and differently credited collaborations could still connect partitions.

The model reads 41 transposition-invariant change features every 250 ms. It looks at local consistency and the beginnings and endings of repeated material at several time scales. A pointwise projection and four residual temporal blocks with dilated convolutions produce a boundary estimate. The model has 8,497 parameters. It uses no source separation, audio fingerprint, absolute track position, recording identity or title. It trained only on CC0 numeric descriptors from 510 songs. Checkpoint and threshold were selected using the 119-song validation partition, by weighting strict F1 by 0.66 and broad F1 by 0.34.

The saved epoch and threshold were fixed before testing on 111 songs from 68 other artist groups. JavaScript matched the validation scores. The test uses a minimum proposal spacing of eight seconds, strict and broad matching tolerances and paired resampling by artist group. All JAAH material was excluded from training and selection. Its analysis is a separate transfer experiment. A further test measures how well the method works with Sundrift's own chroma extractor instead of precomputed descriptors. See [the frozen protocol](scripts/research/structure/PROTOCOL.md), [split hashes](reports/detector/partitions.txt) and [component results](reports/detector/test.json).

### What reaches the waves

A high score on supplied harmonic descriptors does not make every proposal a true section. I compared the first hybrid, a version that added structural boundaries, and a version that let the same detector support internal phrase boundaries. The [first proposed deployment](reports/detector/archive-sections.json) added five false boundaries on the 11 annotated project recordings. I then wrote a [second decision rule](scripts/research/structure/ROLE.md) before testing the phrase use. Both ideas and the [complete comparison](reports/detector/roles.json) remain reproducible.

In the shipping version, a high local maximum can support a phrase only near a credible bar. Candidates must remain at least eight seconds from section edges and one another. The phrase planner may ignore a candidate. Accepted harmonic support and cadence use the stronger of their two scores when assigning wave priority. Neither can introduce an automatic launch. Full-song frequency changes, tension and the arrival tests decide that separately. The optional quick scan skips both learned stages.

On the first jazz recording the phrase option improved actual board alignment to part starts. It reduced alignment to downbeats. All 21 original tracks kept their scheduled crest times and lifts. The resulting 1917 jazz example is useful for diagnosis, with development exposure. The original model's held-out research numbers describe boundary proposals only. The deployed model can also support a smaller musical phrase where there is no formal section label.

### Pulse level and style transfer

The perceived beat and the written beat can differ by an integer factor. [Grosche, Müller and Sapp, ISMIR 2010](https://www.audiolabs-erlangen.de/content/05_fau/professor/00_mueller/03_publications/2010_GroscheMuellerSapp_BeatError_ISMIR.pdf) examine this ambiguity in expressive piano performances. [“The Ambiguous Tactus”](https://online.ucpress.edu/mp/article-abstract/28/5/433/62507/The-Ambiguous-Tactus-Tempo-Subdivision-Benefit-And) discusses how tempo and subdivision affect beat perception. These findings motivated a constrained test of a slower pulse when the two analysis paths disagree. The [predeclared experiment](scripts/research/tactus/PROTOCOL.md) takes two, three or four subdivisions seriously only when the slower pulse is coherent, metrical evidence confirms it and intermediate attacks have little independent beat support. All measured scores use the fixed labels, without retrospective octave shifts.

The 16 performances credited as “Museopen” string quartets in the MusicNet metadata belong to the [Musopen public-domain Kickstarter release](https://musopen.org/blog/musopen-kickstarter-project-1-complete/). They cover movements by Mozart, Haydn, Dvořák and Beethoven. I froze the rule and the [quarter-note comparison](scripts/research/tactus/quarter.py) before testing this new set. Positions aligned with notated attacks are identified separately. These score-aligned labels have timing uncertainty and supply no judgment about a conductor’s preferred pulse. The measurements retain the quarter-note unit even in cut and compound time.

A second archival check uses [Bessie Smith and Louis Armstrong’s 1925 recording](https://commons.wikimedia.org/wiki/File:Bessie_Smith_and_Louis_Armstrong_-_The_St._Louis_Blues_(1925).mp3). [Duke’s Center for the Study of the Public Domain](https://cspd.law.duke.edu/publicdomainday/2026) identifies this recording and its publication status. The same global transfer check passed without consulting an annotated beat. The references differ near a partial bar. The [evaluation protocol](scripts/research/ARCHIVAL.md) keeps both clocks visible. A model trained on JAAH is separated from a test of the network for fold 7, which excluded this performance.

The [subdivision decision](scripts/research/tactus/DECISION.md) was made before opening the quartet results. It prioritizes the improved pulse clock and records the lower written-meter accuracy. A separate complete-bar diagnostic checks whether two consecutive bar starts and **all** consecutive pulses between them align. This diagnostic was added after the initial piano observations. The game still has difficulty deciding between a half-measure and a whole measure in the score.

### Expert labels for musical events

The [Dezrann corpus catalogue](https://doc.dezrann.net/status) points to the Algomus analysis from Mathieu Giraud, Richard Groult, Emmanuel Leguy and Florence Levé, [“Computational Fugue Analysis,” Computer Music Journal 39(2), 2015](https://doi.org/10.1162/COMJ_a_00300). These independent ODbL annotations identify the **score positions** of cadences and subject entries. The MusicNet attacks supply the times of those positions in the corresponding public-domain recordings. The event check uses all 18 overlapping fugues. All 18 opening subject positions agreed with the respective first score attack. There is no alignment to predicted beats.

The [protocol](scripts/research/fugue/PROTOCOL.md) describes the exact inclusion rules and the complete-measure rotation control. It was written after the pulse experiments, before matching these new event labels to detector or rider outputs. These examples test correspondence to selected analytical events. The algorithm has no fugue-specific instrument, theme recognizer or harmonic cadence classifier.

## Reproducing the external comparisons

To reproduce the earlier research against its exact source manifest, start from the [restored measurement version](#playback-timing-for-the-release). Use the current project for the follow-up device timing commands.

Run the commands in [README.md](README.md) to reproduce all gameplay measurements on the included songs. The package also contains external-model predictions on the eleven labelled project recordings. **scripts/research/compare.mjs** can rescore them without installing the scientific software. For a fresh model run use an isolated research directory outside the web root. Paths below assume the shell starts in the project directory and keeps the same exported variables. Create a clean workspace for a different version of a recording because intermediate results are cached by file stem.

```sh
export PROJECT="$PWD"
export R="$PWD/../research"
mkdir -p "$R"/{models,odd,predictions,pd,net,structure}
```

The measured Linux CPU environment used Python 3.12, NumPy 2.3.5, SciPy 1.17.0, torch and torchaudio 2.8 CPU, soxr 1.2.0, beat_this 1.1.0, allin1 1.1.0, demucs 4.0.1, NATTEN 0.17.5, madmom 0.16.1, numba 0.68.1 and soundfile 0.14.0. NATTEN was compiled for CPU. Legacy Python packages may need a compatible build environment. The harness adapts the changed NATTEN operator names. The **frame-centre.py** validation also needs vamp 1.1.0 and the NNLS Chroma plugin visible on VAMP_PATH. Sync and video checks require FFmpeg.

### Model artifacts

Put the Beat This! **small0.ckpt**, **final0.ckpt**, **fold4.ckpt** and **fold7.ckpt** files, the eight All-In-One **harmonix-fold*.pth** files and HTDemucs **955717e8-8726e21a.th** under **$R/models**. Obtain the [82-band filter table](https://github.com/flokadillo/bayesbeat/blob/9242b64085a5e205913b6f92a45c505a5d8f8bc1/src/@Feature/filterbank82_sb.mat) as **$R/odd/filterbank82_sb.mat**. Use trusted upstream artifacts and verify the included hashes before loading them.

```sh
(cd "$R" && sha256sum -c "$PROJECT/reports/research-resources.sha256")
node scripts/research/pcm.mjs "$R/pcm"
(
  cd "$R"
  S="$PROJECT/scripts/research"
  labels="crossing current foundry haze ion lantern azul canopy clay ember parallax"
  python "$S/beat.py" small0 final0
  python "$S/odd.py" $labels
  python "$S/separate.py" $labels
  python "$S/all_in_one.py" $labels
)
node scripts/research/compare.mjs "$R/predictions" "$R/models.json" reports/game.json
```

To rebuild the browser binaries, use the same small checkpoint and soxr version, with the **ziglang 0.14.1** Python distribution for compilation. Make a separate copy of the project when experimenting with these files.

```sh
python engine/export.py "$R/models/small0.ckpt" engine/small0.bin --split
python engine/filter.py
bash engine/build.sh
node engine/library.mjs "$R/pcm"
npm test
npm run build
```

### Human timing references and transfer calibration

Place the three linked repository snapshots under **$R/human** for Beat This! annotations, **$R/md** for MD-BeatThis and **$R/jaah** for JAAH. Use only the numerical research files. The archive comparison uses the original public-domain transfers identified above in **$R/pd**, named **livery_stable_blues.ogg** and **dippermouth_blues.flac**.

The [grouping audit](scripts/research/grouping.mjs) was added after examining the reference class sizes. It reports the most frequent group size by clip, breaks ties in favor of the smaller number and gives each reference class equal weight for balanced recall. The four-pulse baseline receives no timing score. For an individual complete measure, the two edges must match adjacent predicted downbeats. All the intervening pulses and the endpoints must also match consecutive predicted beats. A transition requires a change in the number of pulses from one annotated bar to the next. The strict test needs the entire pair to be correct. It cannot establish a written time signature or a tempo unit.

```sh
node scripts/research/activation-benchmark.mjs "$R" "$R/activations.json"
python scripts/research/frame-centre.py > "$R/centre.json"
node scripts/research/chroma-benchmark.mjs "$R/jaah" "$R/chroma.json"
(cd "$R" && python "$PROJECT/scripts/research/sync.py")
track="$R/pd/livery_stable_blues.ogg"
node scripts/research/pcm.mjs "$R/pd/pcm" "$track"
(
  cd "$R"
  S="$PROJECT/scripts/research"
  export PCM=pd/pcm PREDICTIONS=pd/predictions DEMIX=pd/demix SPEC=pd/spec
  python "$S/beat.py" fold4 small0
  python "$S/odd.py"
  python "$S/separate.py"
  python "$S/all_in_one.py"
)
npm run benchmark -- --recording "$track" --baseline --save "$R/earlier.json"
npm run benchmark -- --recording "$track" --save "$R/latest.json"
npm run benchmark -- --recording "$track" --evidence "$R/pd/predictions/livery_stable_blues-fold4.logits" --save "$R/withheld.json"
node scripts/research/archival.mjs "$R" "$R/earlier.json" "$R/latest.json" "$R/archival.json" "$R/withheld.json"
```

### An independent meter label and a full audio comparison

Abimbola, Kostrzewa and Kasprowski describe assigning an overall meter class through repeated expert listening in the [Meter2800 paper](https://doi.org/10.1016/j.dib.2023.109736). The [original dataset](https://doi.org/10.7910/DVN/0CLXBQ) has classes 3, 4, 5 and 7. The [tables used here](https://huggingface.co/datasets/pianistprogrammer/meter2800/tree/5e05c06acc1a169814bbae595477f6a2b998f25b) preserve original track IDs. Save the three **data_SPLIT_4_classes.csv** metadata files as **$R/meter/SPLIT.csv** with SPLIT set to train, test and val. The [join](scripts/research/meter/evaluate.mjs) verifies each hash. The extra column named alt_meter is ignored. No Meter2800 recording is needed.

For the [GTZAN cross-check](scripts/research/meter/PROTOCOL.md), only the independent clip labels are new. The numeric predictions, model, annotated beat positions, and mode calculation are unchanged. A modal pulse group describes how the timing reference represents the beat. A listener can assign a different class. The sensitivity check accepts a pulse group of six in place of class three and two in place of four. It deliberately keeps five and seven separate. Differences are evidence about the measurement, not permission to move a beat, ignore a recording or swap the primary annotation.

The [separate six-clip study](scripts/research/meter/REAL.md) uses original public-domain FMA excerpts. See Defferrard, Benzi, Vandergheynst and Bresson, [FMA, a Dataset for Music Analysis](https://github.com/mdeff/fma). The original **fma_metadata.zip** belongs in **$R/meter**. The official catalog and the raw recording license URLs agree. Two FMA rows occur twice in the meter tables with the same labels. Counting IDs once, the catalog has 848 of 849. The FMA medium directory contains 846 of the 849 after normalizing leading zeros. All six selected IDs occur in both. The [catalog](scripts/research/meter/catalog.json) identifies the author's license page and exact file fingerprint for each recording. The external catalog's broad genre names are retained.

Use the six matching 30-second medium excerpts from a local library under **$R/meter/waves**, each with its six-digit ID and an MP3 extension. No new audio ships in the game or source package. Run once from the project root for the release, baseline, and [external comparison](scripts/research/meter/MODELS.md). A SHA-1 value below is used only to match the original authors' published metadata archive checksum. The excerpt checksums use SHA-256.

```sh
sha256sum -c reports/meter/protocol.sha256
sha256sum -c reports/meter/real.sha256
sha256sum -c reports/meter/models.sha256
python scripts/research/meter/verify.py "$R"
node scripts/research/activation-benchmark.mjs "$R" "$R/activations.json" "$R/meter/cross.json"
node scripts/benchmark.mjs --corpus "$R/meter/waves" --baseline --save "$R/meter/previous.json"
node scripts/benchmark.mjs --corpus "$R/meter/waves" --save "$R/meter/game.json"
node scripts/research/meter/recorded.mjs "$R" "$R/meter/previous.json" "$R/meter/game.json" reports/meter/recorded.json
node scripts/research/pcm.mjs "$R/meter/pcm" "$R"/meter/waves/*.mp3
(
  cd "$R" || exit 1
  export PCM=meter/pcm DEMIX=meter/demix PREDICTIONS=meter/predictions SPEC=meter/spec
  python "$PROJECT/scripts/research/beat.py"
  python "$PROJECT/scripts/research/odd.py"
  python "$PROJECT/scripts/research/separate.py"
  python "$PROJECT/scripts/research/all_in_one.py"
)
node scripts/research/meter/models.mjs "$R/meter" reports/meter/models.json
```

The cross-check refuses to combine new labels with different decoder measurements. The recording comparison checks the source pipeline, exact file bytes and browser version. The external models consume the same decoded length before the game's four-to-one analysis resampling. All timing markers in this test are internal to model or game output. None of the clip labels annotates an individual beat, downbeat, section or point of launch.

The only class-5 example deserves special care. In a [2008 post about his father’s composition](https://www.rasikas.org/forums/viewtopic.php?p=112800), Sreeni Rajarao identifies Veena Kinhal's performance on her tribute album as Ādi tāḷa. The [ISMIR tutorial on Carnatic music](https://mtg.github.io/IAM-tutorial-ismir22/indian_art_music/carnatic-music.html) explains cycle length, subdivision and the displacement of a musical entry relative to the start of the cycle. Ādi has an eight-count cycle, organized as 4 + 2 + 2. Meter2800 only supplies an overall class and records 5. The labels were frozen first. Both versions’ 4/4 answers count as misses, and neither is evidence of correctly identifying that broader cycle. The clip cannot establish whether the game can follow a genuine change to a five-count meter.

### Second archival recording

Use the verified transfer from the link above as **$R/pd/st_louis_blues.mp3**. The first archival calibration, rejection and impulse check must already be present. The two archival tests use different held-out models. Research-only inference data and separated stems stay in the local research directory.

```sh
track="$R/pd/st_louis_blues.mp3"
(cd "$R" && python "$PROJECT/scripts/research/sync.py" pd/st_louis_blues.mp3)
node scripts/research/pcm.mjs "$R/stlouis/pcm" "$track"
(
  cd "$R"
  S="$PROJECT/scripts/research"
  export PCM=stlouis/pcm PREDICTIONS=stlouis/predictions DEMIX=stlouis/demix SPEC=stlouis/spec
  python "$S/beat.py" fold7 small0 final0
  python "$S/odd.py" st_louis_blues
  python "$S/separate.py" st_louis_blues
  python "$S/all_in_one.py" st_louis_blues
)
npm run benchmark -- --recording "$track" --baseline --save "$R/old-blues.json"
npm run benchmark -- --recording "$track" --save "$R/new-blues.json"
npm run benchmark -- --recording "$track" --evidence "$R/stlouis/predictions/st_louis_blues-fold7.logits" --save "$R/withheld-blues.json"
node scripts/research/archival.mjs "$R" "$R/old-blues.json" "$R/new-blues.json" "$R/blues.json" "$R/withheld-blues.json"
```

### Piano comparisons

Use the linked metadata index as **$R/net/metadata.csv**. Select the 39 Open WTC rows with source Kimiko Ishizaka and the hashes in **reports/piano.json**. Put the matching transfer files under **$R/net/waves/ID.wav** and the timing metadata under **$R/net/reference/ID.csv**. The dual-meter recording stays in both full-corpus runs.

```sh
python scripts/research/piano-labels.py "$R/net" "$R/piano-truth.json"
npm run benchmark -- --baseline --corpus "$R/net/waves" --save "$R/piano-before.json" --resume
npm run benchmark -- --corpus "$R/net/waves" --save "$R/piano-current.json" --resume
node scripts/research/piano.mjs "$R/piano-truth.json" "$R/piano-before.json" "$R/piano-current.json" "$R/piano.json"
```

### McGill Billboard and the temporal detector

Place the CC0 releases **billboard-2.0-index.csv**, **billboard-2.0-chordino.tar.xz** and **billboard-2.0-salami_chords.tar.gz** in **$R/structure**. The parser verifies the exact archive hashes before extracting numerical features. The first detector evaluation reads the development partition for parity. The second runs the frozen evaluation. For exact replay with the provided model use **reports/detector** in place of **$R/detector** for the three Node calls following training. Training on a different CPU or numerical library can yield a different checkpoint.

```sh
S=scripts/research/structure
sha256sum -c reports/detector/protocol.sha256
python scripts/research/billboard.py "$R/structure"
node scripts/research/billboard.mjs "$R/structure/compact" "$R/billboard.json"
python "$S/split.py" "$R/structure" "$R/structure/eval"
node "$S/cache.mjs" "$R/structure"
OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python "$S/train.py" "$R/structure" "$R/detector"
node "$S/evaluate.mjs" "$R" "$R/detector" "$R/dev.json" --dev
node "$S/evaluate.mjs" "$R" "$R/detector" "$R/test.json"
node "$S/transfer.mjs" "$R" "$R/detector" "$R/waveform.json"
```

### Isolated experiments

The browser harness can replay seven hash-verified code snapshots from **tests/research-snapshots.gz**. They share the original assets and inference binaries, and each compiles its own production decoder, worker, rider and measurement entry point. The first hybrid is called **initial** here. The **--baseline** flag on the standard benchmark always selects the earlier pre-hybrid release. These are separate comparisons.

```sh
S=scripts/research
track="$R/pd/livery_stable_blues.ogg"
for variant in initial sections phrases
do
  node "$S/replay.mjs" "$variant" --save "$R/$variant.json"
  node "$S/replay.mjs" "$variant" --recording "$track" --save "$R/$variant-jazz.json"
  node "$S/replay.mjs" "$variant" --recording "$track" --evidence "$R/pd/predictions/livery_stable_blues-fold4.logits" --save "$R/$variant-withheld.json"
  node "$S/archival.mjs" "$R" "$R/earlier.json" "$R/$variant-jazz.json" "$R/archive-$variant.json" "$R/$variant-withheld.json"
done
node "$S/structure/roles.mjs" "$R/roles.json" "$R/initial.json" "$R/archive-initial.json" "$R/sections.json" "$R/archive-sections.json" "$R/phrases.json" "$R/archive-phrases.json"
```

For the independent classical comparisons use the same release of the numeric timing files and the verified public-domain transfers. Place the 16 string-quartet WAVs and CSVs in **$R/quartet/waves** and **$R/quartet/reference**. The label builders verify the intended metadata selection. The frozen graders verify label digests. The piano neural comparison only needs Web Audio decoding and the corresponding published checkpoints.

```sh
S=scripts/research
python "$S/piano-labels.py" "$R/net" "$R/piano-truth.json"
node "$S/pcm.mjs" "$R/net/pcm" "$R"/net/waves/*.wav
(cd "$R" && PCM=net/pcm PREDICTIONS=net/predictions python "$PROJECT/scripts/research/beat.py" small0 final0)
node "$S/tactus/piano-models.mjs" "$R/piano-truth.json" "$R/net/predictions" "$R/piano-models.json"
python "$S/tactus/quarter.py" "$R" "$R/quartet-truth.json"
for dir in net quartet
do
  audio="$R/$dir/waves"
  npm run benchmark -- --baseline --corpus "$audio" --save "$R/$dir-previous.json" --resume
  node "$S/replay.mjs" initial --corpus "$audio" --save "$R/$dir-initial.json" --resume
  node "$S/replay.mjs" subdivision --corpus "$audio" --save "$R/$dir-trial.json" --resume
  npm run benchmark -- --corpus "$audio" --save "$R/$dir-final.json" --resume
done
node "$S/piano.mjs" "$R/piano-truth.json" "$R/net-previous.json" "$R/net-trial.json" "$R/piano-trial.json"
node "$S/piano.mjs" "$R/piano-truth.json" "$R/net-previous.json" "$R/net-final.json" "$R/piano-final.json"
node "$S/tactus/full-bars.mjs" "$R/piano-truth.json" "$R/full-bars.json" "$R/net-previous.json" "$R/net-initial.json" "$R/net-trial.json" "$R/net-final.json"
node "$S/tactus/evaluate.mjs" "$R/quartet-truth.json" "$R/quartet-previous.json" "$R/quartet-initial.json" "$R/quartet-trial.json" "$R/quartet-results.json" "$R/quartet-final.json"
```

For the event comparison, use the .dez analysis files named in [the annotation index](scripts/research/fugue/catalog.json) with their listed filenames. The join checks all source hashes before generating research-only timing data.

```sh
python "$S/fugue/join.py" "$R/fugues" "$R/net/reference" "$R/piano-truth.json" "$R/fugue-events.json"
node "$S/fugue/evaluate.mjs" "$R/fugue-events.json" "$R/fugue-metrics.json" "$R/net-previous.json" "$R/net-initial.json" "$R/net-trial.json" "$R/net-final.json"
```

### Formal structure in three Mozart quartet movements

The [Algomus sonata project](https://www.algomus.fr/sonata/) provides human interpretations of musical form. The [Dezrann catalog](https://algomus.fr/dezrann/dezrann-catalog.json) credits Laurent Feisthauer as analyst for these movements. See [Allegraud et al., 2019](https://doi.org/10.5334/tismir.27). Annotations are available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The [manifest](scripts/research/sonata/catalog.json) gives the annotation URLs for the three available movements and identifies three missing analyses without using other recordings as substitutes.

The score and recording differ in a pickup, one change of meter and an exposition repeat. I checked the alignment using the timing of note attacks and their repetitions. This crosswalk requires neither model predictions nor a comparison of the predicted and annotated events. The [protocol](scripts/research/sonata/PROTOCOL.md) records the conventions before scoring. The six best-supported anchors are also reported on their own. Note that a game “section” can mark a short-lived textural change within a much larger development. The game has no learned labels for sonata form.

Place the three matching **-ref.dez** files in **$R/catalogs/sonata** with their original file names. Use the same quartet inputs as the transfer study above. Only analysis annotations and the pre-existing, independent timing data are required for this step.

```sh
sha256sum -c reports/sonata/protocol.sha256
python "$S/sonata/join.py" "$R" "$R/quartet-truth.json" "$R/sonata-truth.json"
node "$S/sonata/evaluate.mjs" "$R/sonata-truth.json" "$R/quartet-previous.json" "$R/quartet-initial.json" "$R/quartet-final.json" "$R/sonata-scores.json"
cmp "$R/sonata-scores.json" reports/sonata/structure.json
```

### Unusual bar lengths and frequent meter changes

The [Uncommon Meter Beat Dataset](https://github.com/anime-song/uncommon-meter-beat-dataset) distributes measure timing and related metadata. The [test design](scripts/research/odd-grid/PROTOCOL.md) separates reading a clock from detecting it in music. It tests earlier and released course planning, a control with equally weighted pulse units and a condition giving extra priority to every reported meter change. The test visits every map, with a single neutral set of signal values and no extra launches, phrase annotations or manufactured audio. It uses preflight and the real 120 Hz physics in both systems. The source does not specify a second human verification pass. This does not test tempo, beat or meter detection.

Use the [fixed repository archive](https://codeload.github.com/anime-song/uncommon-meter-beat-dataset/tar.gz/318d1f23b953c6e4329e9f4e21092a5f5a170aee) as **$R/irregular/timing.tgz**. Extract its **parsed_beats** folder into **$R/irregular**. The report retains numerical counts and hashes. [License](scripts/research/odd-grid/LICENSE-data.txt) courtesy of the contributors.

```sh
sha256sum -c reports/odd-grid-protocol.sha256
node scripts/research/odd-grid/evaluate.mjs "$R/irregular" reports/odd-grid.json
```

### Controlled changes in tempo and meter

These 18 cases are artificial pulse signals. They test the entire path from WAV decoding to riding and keep analytical beat times separate from the independent musician annotations. See [the definitions](scripts/research/signals/PROTOCOL.md).

```sh
node scripts/research/signals/make.mjs "$R/impulses" "$R/impulse-truth.json"
npm run benchmark -- --baseline --corpus "$R/impulses" --save "$R/impulse-before.json"
npm run benchmark -- --corpus "$R/impulses" --save "$R/impulse-after.json"
npm run benchmark -- --quick --corpus "$R/impulses" --save "$R/impulse-quick.json"
node scripts/research/signals/evaluate.mjs "$R/impulse-truth.json" "$R/impulse-before.json" "$R/impulse-after.json" "$R/impulse-metrics.json" "$R/impulse-quick.json"
```

### Conflicting evidence for the start of the bar

The swing and gap cases exposed a disagreement about which beat starts a bar. Both analysis paths found the pulse. The strongest neural phase caused the hybrid to choose the next beat throughout. Complementary cues in [Durand et al.](https://perso.telecom-paristech.fr/grichard/Publications/2015-durand-icassp.pdf) and the [DBDR MIREX description](https://www.music-ir.org/mirex/abstracts/2016/DBDR2.pdf) motivated a check for unusually strong contrary evidence. The [experiment](scripts/research/phase/PROTOCOL.md) keeps the neural period evidence and conditionally withholds its preferred phase. The current model and this isolated trial share exactly the same other pipeline files. The second test generator was written after the phase change was frozen. It includes deliberately misleading accents.

```sh
sha256sum -c reports/phase/protocol.sha256
node scripts/research/replay.mjs phase --corpus "$R/impulses" --save "$R/phase-first.json"
node scripts/research/phase/evaluate.mjs "$R/impulse-truth.json" "$R/impulse-after.json" "$R/phase-first.json" reports/phase/motivating.json
node scripts/research/phase/generate.mjs "$R/extra" "$R/extra-labels.json"
npm run benchmark -- --corpus "$R/extra" --save "$R/phase-release.json"
node scripts/research/replay.mjs phase --corpus "$R/extra" --save "$R/phase-test.json"
node scripts/research/phase/evaluate.mjs "$R/extra-labels.json" "$R/phase-release.json" "$R/phase-test.json" reports/phase/extra.json
```

### When a recording has no confident pulse

The app shows **Free timing** if neither analyzer can establish a stable pulse. A neutral clock keeps the course playable. Some neutral ticks may coincide with real beats by chance. The [experiment](scripts/research/free/PROTOCOL.md) therefore scores the complete playable grid and a second version that counts no detections in this state. It tests a rule requiring the neural grid to explain local acoustic attacks over most of the song. [Zapata and colleagues](https://mtg.upf.edu/node/2556) motivate testing agreement as an indication of reliability. This specific threshold and combination of evidence are experimental.

The four examples that motivated the experiment are excluded from the new music test. The additional recordings comprise every solo piano entry credited to “Museopen” in the same MusicNet metadata. All twenty are Schubert movements from the [Musopen public-domain project](https://musopen.org/blog/musopen-kickstarter-project-1-complete/). Their CSV alignments supply score quarter notes at original playback speed. As with the quartets, these are derived clocks. They do not establish which metrical level a listener would tap. The eight synthetic controls include silence, stationary and moving noise and unmetered bursts.

Use the paths from the earlier isolated experiments. Put the Schubert audio under **$R/schubert/waves** with the corresponding metadata under **$R/schubert/reference**. Start in a fresh test directory. The regular run produces the main performance data, including all ten simulated players.

```sh
S=scripts/research
W="$R/checks"
mkdir -p "$W/unclocked"
sha256sum -c reports/free/freeze.sha256
cp "$R/net-final.json" "$W/piano-final.json"
cp "$R/quartet-final.json" "$W/quartet-final.json"
cp "$R/piano-truth.json" "$W/piano-truth.json"
cp "$R/quartet-truth.json" "$W/quartet-labels.json"
ln -s "$R/net/waves/2300.wav" "$R"/quartet/waves/{1789,2105,2451}.wav "$W/unclocked/"
python "$S/free/references.py" "$R" "$W/schubert-labels.json"
node "$S/free/controls.mjs" "$W/unmetered" "$W/control-hashes.json"
cmp "$W/control-hashes.json" reports/free/noise.json
node "$S/replay.mjs" free --corpus "$W/unclocked" --save "$W/unclocked-free.json"
npm run benchmark -- --corpus "$W/unmetered" --save "$W/unmetered-game.json"
node "$S/replay.mjs" free --corpus "$W/unmetered" --save "$W/unmetered-free.json"
audio="$R/schubert/waves"
npm run benchmark -- --baseline --corpus "$audio" --save "$W/schubert-previous.json" --resume
npm run benchmark -- --corpus "$audio" --save "$W/schubert-game.json" --resume
node "$S/replay.mjs" free --corpus "$audio" --save "$W/schubert-free.json" --resume
node "$S/free/evaluate.mjs" "$W" reports/free/comparison.json "$R"
```

For the pooled controller and safety results, use the same release runs and the same earlier release runs, including the 1917 and 1925 transfers. The reporting script rejects repeated recording hashes, changed source pipelines, incomplete input sets and mismatched durations. It includes neutral grids in the controller test. It never uses the different types of music annotation to calculate a single musical accuracy number.

```sh
cp "$R/net-previous.json" "$W/piano-previous.json"
cp "$R/quartet-previous.json" "$W/quartet-previous.json"
cp "$R/earlier.json" "$W/livery-before-v4.json"
cp "$R/latest.json" "$W/archival-latest.json"
cp "$R/old-blues.json" "$W/stlouis-previous.json"
cp "$R/new-blues.json" "$W/stlouis-latest.json"
node "$S/courses.mjs" "$W" reports/all-courses.json
```

### Separating the neural network from the choice of pulse

The [stage comparison](reports/tactus/stages.json) uses the small Beat This! checkpoint twice on the same saved frame logits. The first run uses its standard postprocessor and the second uses the game's peak decoder. The last column uses the complete release on the recording. It includes both the packed model and decisions that use the independent onset signal. The diagnostic keeps its own fixed target level even when a different pulse would be a plausible conducting choice. The three groups in the piano breakdown were selected by the release algorithm, so the results by path are descriptive.

Use the prediction folders from the checkpoint tests above. Keep the two original score-label and clock-calibration files. The script checks against both the existing model table and the game scores.

```sh
node "$S/tactus/stages.mjs" "$W" "$R" reports/tactus/stages.json
python "$S/tactus/continuity.py" "$W" "$R" reports/tactus/continuity.json
```

The second check uses [mir_eval 0.8.2](https://mir-eval.readthedocs.io/latest/api/beat.html) and reports the total fraction as well as the longest run of correct predictions. It follows the distinction between an error of level and a loss of continuity discussed by [Ahn et al.](https://arxiv.org/abs/2605.12287). The original pulse level stays fixed for the primary measures. The alternate score is a separate sensitivity test. It permits half and double time or a phase offset at the halfway point of a beat. No first-five-second trimming is applied, in order to include the same opening as the main study. The 25-point difference flag in the table is descriptive.

On the piano diagnostics the fraction of correct intervals at the score level rose from 11.3% to 49.3%. Allowing the other interpretations brings those figures to 56.8% and 62.0%. The smaller difference between the two systems after this relaxation suggests that the change of metrical level accounts for much of the gain. This comparison also shows how recording length can matter. A few brief failures in a long movement can leave a low longest-run score even when most individual beats are correctly placed.

### When note density changes within a piece

A sustained run of faster notes can produce clear attacks twice as often while the underlying pulse stays at the same speed. The released test for a faster subdivision looks for a single relationship between the two beat grids across the recording. The [local trial](scripts/research/tactus/local/PROTOCOL.md) also considers sustained passages at equal rates, separated by a passage with a stable integer ratio. It requires evidence from both sound and the neural model. The two pulse levels must agree at the ends of the intervals. Alternating short and long groups should fail this test.

The candidate was frozen before its comparison. Each of the 98 recordings has already played a role in this investigation. These transfers check for side effects and supporting evidence. They cannot establish generalization to entirely new music. The comparison uses the same fixed pulse levels, separately supplied beat times, complete-measure checks and ten simulated riding styles. A quarter-note position in the quartet and Schubert data can differ from the beat that a musician would conduct.

Use the variables, folders and release results from the preceding comparisons. The full-bar check keeps all four earlier passes, including the production release, alongside the additional run. The two archival performances retain the transfer corrections measured before scoring.

```sh
sha256sum -c reports/tactus/local-freeze.sha256
npm run benchmark -- --save "$W/latest-game.json"
node "$S/replay.mjs" piecewise --save "$W/varied-latest-game.json"
node "$S/replay.mjs" piecewise --recording "$R/pd/livery_stable_blues.ogg" --save "$W/varied-archival-latest.json"
node "$S/replay.mjs" piecewise --recording "$R/pd/st_louis_blues.mp3" --save "$W/varied-stlouis-latest.json"
node "$S/replay.mjs" piecewise --corpus "$R/net/waves" --save "$W/varied-piano-final.json" --resume
node "$S/replay.mjs" piecewise --corpus "$R/quartet/waves" --save "$W/varied-quartet-final.json" --resume
node "$S/replay.mjs" piecewise --corpus "$R/schubert/waves" --save "$W/varied-schubert-game.json" --resume
node "$S/tactus/full-bars.mjs" "$R/piano-truth.json" "$W/extra-full-bars.json" "$R/net-previous.json" "$R/net-initial.json" "$R/net-trial.json" "$R/net-final.json" "$W/varied-piano-final.json"
node "$S/tactus/local/evaluate.mjs" "$W" "$R" "$W/extra-full-bars.json" reports/tactus/local.json
```

### Removing the fastest presses

The [close-pair study](scripts/research/input/press/PROTOCOL.md) repeats the entire browser import and tracks the real board using the end-of-song observer. The controls are from the prior reference run. No score, timing or musical judgment enters the algorithm. It first checks every gap of 1.5 seconds or less, then all brief holds, then a range of minimum elapsed times between presses. It holds all other press times fixed, which is deliberately less flexible than adapting to the new trajectory.

```sh
sha256sum -c reports/press-protocol.sha256
node "$S/input/press/run.mjs" "$W" "$R" "$W/press-cold.json"
node "$S/input/press/evaluate.mjs" "$W/press-cold.json" reports/press.json
```

### Measuring the bar correction on recordings

The [transfer check](scripts/research/phase/TRANSFER.md) uses all 98 recordings, without choosing cases by tempo or by preliminary results. The 21 project recordings include 11 with diagnostic references. Both historical performances have independent bar annotations. The Bach set includes 38 performances with derived pulse and bar times and one with conflicting score meters. The other 36 classical movements have quarter-note tests only. The comparison checks actual control outcomes as well as chart and cue changes.

```sh
sha256sum -c reports/phase/transfer.sha256
npm run benchmark -- --save "$W/latest-game.json"
node "$S/replay.mjs" phase --save "$W/music-phase-latest-game.json"
cp "$R/latest.json" "$W/archival-latest.json"
cp "$R/new-blues.json" "$W/stlouis-latest.json"
node "$S/replay.mjs" phase --recording "$R/pd/livery_stable_blues.ogg" --save "$W/music-phase-archival-latest.json"
node "$S/replay.mjs" phase --recording "$R/pd/st_louis_blues.mp3" --save "$W/music-phase-stlouis-latest.json"
node "$S/replay.mjs" phase --corpus "$R/net/waves" --save "$W/music-phase-piano-final.json" --resume
node "$S/replay.mjs" phase --corpus "$R/quartet/waves" --save "$W/music-phase-quartet-final.json" --resume
node "$S/replay.mjs" phase --corpus "$R/schubert/waves" --save "$W/music-phase-schubert-game.json" --resume
node "$S/phase/transfer.mjs" "$W" "$R" reports/phase/transfer.json
```

### Checking the contour on a changing upper voice

The [pitch diagnostic](scripts/research/contour/PROTOCOL.md) compares the released chroma, register movement and centroid from Chromium-decoded samples with the MusicNet score alignments. It includes all 39 piano recordings. The strongest pitch class can correspond to any active note. For a direction test, the change in the uppermost active note provides one reproducible proxy for a perceived line. Overlapping windows have dependent outcomes. Directional recall counts abstentions as misses, and the separate coverage column shows how often the contour exceeded the fixed threshold. Rotating the estimate within the same recording is a control for pitch and direction preferences. No model or application parameter depends on this comparison.

```sh
sha256sum -c reports/contour-protocol.sha256
node scripts/research/contour/evaluate.mjs "$R/net" reports/contour.json
```

### Decode timing across browsers

Browsers differ in how they present MP3 encoder delay and padding. WebKit on the tested Linux setup returned every MPEG frame for four tagged files, placing the first audio samples 23–25 ms late relative to a gapless FFmpeg decode. Chromium and Firefox already removed the delay. The game examines an explicit Xing or Info frame, a recognized encoder timing tag and the exact decoded sample count before acting. It compensates for encoder delay and the 529-sample synthesis delay used in [FFmpeg's MP3 demuxer](https://github.com/FFmpeg/FFmpeg/blob/master/libavformat/mp3dec.c). Unsupported layouts and streams with existing trimming retain their browser timing. This correction applies before analysis and playback.

The check below correlates PCM from the first four seconds with the independent decoder on a common 48 kHz clock. The two generated files are resampled noise-pulse diagnostics from the preceding section. The results are in [the decoder audit](reports/decoders.json). The browser harness reads only local files in an isolated page.

```sh
ffmpeg -v error -i "$R/impulses/asym.wav" -t 7.583 -ar 44100 -ac 2 -c:a libmp3lame -b:a 144k "$R/lag44.mp3"
ffmpeg -v error -i "$R/impulses/asym.wav" -t 7.583 -ar 48000 -ac 2 -c:a libmp3lame -b:a 144k "$R/lag48.mp3"
for browser in chromium firefox webkit
do
  node scripts/lag.mjs "$browser" "$R/lag-$browser.json" assets/afterglow.mp3 tests/holdout/ember.mp3 "$R/lag44.mp3" "$R/lag48.mp3"
done
```

### Replay sensitivity and output clocks

The [protocol](scripts/research/input/PROTOCOL.md) fixes the delays, seed count, input budgets, frame sampling and device timestamp cases. Start from the saved 21-file previous and hybrid benchmarks. The runner verifies the browser version, source snapshot, file hashes and exact chart and replay agreement. It uses the library path on the six original songs and the import path on the other 15. It saves results incrementally in a local scratch file so an interrupted experiment can resume. Use an empty target for a new run.

```sh
sha256sum -c reports/input-protocol.sha256
node scripts/research/input/run.mjs ../input-sensitivity.json
node scripts/research/input/evaluate.mjs ../input-sensitivity.json reports/input.json
node scripts/verification.mjs
node scripts/report/build.mjs ../Sundrift-Results.html
```

In the closed-loop main benchmark the simulator adapts to changes in the rider's trajectory. In this supplementary open-loop replay only the input times change. It answers a different question about forgiveness. For the frame test the recording is decoded normally and the audio hardware is simulated. The actual Sound.start call sets the time origin. The test samples the first frame where the board reaches each crest. The more precise crossing between physics steps can precede this frame. No physical device or end-to-end delay measurement is implied.

### Clock observations in three browser engines

The browser clock probe produces silence and records only time values. Run it on a separate Linux PulseAudio null sink at 48 kHz stereo. The engine names refer to Playwright browser builds on Linux. Use a graphical session or Xvfb with `HEADFUL=1` for Firefox when needed.

```sh
for engine in chromium firefox webkit
do
  TEST_ENGINE="$engine" node scripts/research/input/clock-probe.mjs "$R/clock-$engine.json"
done
node scripts/research/input/clock-results.mjs "$R" reports/clock-probe.json
```

The [Web Audio definition](https://webaudio.github.io/web-audio-api/#dom-audiocontext-getoutputtimestamp) links the output sample to the performance clock. The game extrapolates only from recent, plausible timestamps and clamps its time monotonically. [Base latency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency) and [output latency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency) refer to different parts of the path. They do not measure display latency. I recorded both alongside the timestamp ages. The inter-clock difference depends on browser implementation and is not a reliable measure of output latency. The [observations](reports/clock-probe.json) show why a single hardcoded correction would be risky.

### Testing the time of the audio output

The [independent timing test](scripts/research/output/PROTOCOL.md) takes a second measurement outside the browser. The test drives an isolated local PulseAudio server with a single bounded pipe sink. A separate program consumes one millisecond of stereo samples at a time, independently of Web Audio. It records only the timestamps of synthetic markers. A fresh PulseAudio runtime, cookie, socket and FIFO are created for each invocation. No recording or microphone reaches the sink. Linux, a C compiler, PulseAudio with module-pipe-sink, pactl and the corresponding Playwright browser engines are required. If the PulseAudio modules are in a nonstandard folder, set PULSE_PLUGIN_DIR to the directory containing them.

Use an idle machine. A pilot is a transport check only. Pass a different JSON destination to a full run. Each run resumes its own incomplete set if interrupted. Scores require the same protocol and the same measured versions of the game and research scripts in every browser.

The pilot exposed accumulated clock error when the test reader restarted its clock after every scheduling gap over 5 ms. Before the full run, the reader was changed to keep absolute one-millisecond deadlines. When late it catches up with waiting samples, except after an interruption longer than 250 ms such as a browser restart. It records the actual observation time, never an earlier deadline. Stalls count excess time for inter-block gaps more than 5 ms beyond the requested interval. They need not equal endpoint drift. A difference in sample count between the two markers reveals interruptions or adjustments upstream of the reader. These diagnostics are reported without correcting the measured offsets.

```sh
O=scripts/research/output
sha256sum -c reports/output-protocol.sha256
bash "$O/isolated.sh" chromium "$R/pilot-chromium.json" --pilot
bash "$O/isolated.sh" chromium "$R/device-run-chromium.json"
HEADFUL=1 xvfb-run -a bash "$O/isolated.sh" firefox "$R/device-run-firefox.json"
bash "$O/isolated.sh" webkit "$R/device-run-webkit.json"
node "$O/evaluate.mjs" "$R/device-run" reports/output.json
```

The entire song goes through the library loader. After analysis, the output receives a short signal at each scheduled crest during the first 42 seconds and two extra signals to check elapsed time. The measured rider uses the browser clock, game physics and the standard dive rule. A minimal indicator replaces the scene to isolate the timing of the first frame callback at or beyond each crest. A marker mismatch invalidates the pairing for that run. The report retains the counts, stalls, consumer drift, decoding differences and missing cases. The result cannot predict GPU draw time, display latency, speaker latency or a player's response on a different device.

### Playback timing for the release

The [follow-up](scripts/research/output/sync/PROTOCOL.md) compares automatic timing with a single optional adjustment per browser obtained from a separate series of clicks. See the [release scope](scripts/research/output/sync/RELEASE.md) for what changed, the tests that ran and how to repeat the code comparison.

Scripts that check the source manifest of **reports/game.json**, including the initial output test above, should run in the restored measurement project. From the current project, choose a new directory outside the source tree. The restoration command verifies each file and refuses to replace an existing directory.

```sh
node scripts/research/output/sync/restore.mjs ../sundrift-measured
(cd ../sundrift-measured && npm ci && npm test && npm run build)
node scripts/research/output/sync/bundle.mjs ../sundrift-measured ../comparison.json
```

For the new output test, use the current build on Linux with the same dependencies as the earlier virtual-output check. Choose an existing output directory for R. Use a separate directory for each repetition.

```sh
O=scripts/research/output
sha256sum -c reports/sync/protocol.sha256
sha256sum -c reports/sync/transport.sha256
bash "$O/isolated-sync.sh" chromium "$R/device-compare-chromium.json"
HEADFUL=1 xvfb-run -a bash "$O/isolated-sync.sh" firefox "$R/device-compare-firefox.json"
bash "$O/isolated-sync.sh" webkit "$R/device-compare-webkit.json"
node "$O/sync/evaluate.mjs" "$R/device-compare" "$R/output.json"
node "$O/sync/panel.mjs" chromium "$R/panel"
```

### Interpretation

The benchmarks measure a game and a set of musical estimators on finite material. The score for any one set has its own sampling limits. The per-song results, alternate postprocessors, failures and raw adjustment counts matter more than an average across mismatched tests. For a meaningful new comparison, freeze the current source, choose recordings and independent labels before inspecting predictions, verify the transfers and keep human ride tests separate from simulated input timing.
