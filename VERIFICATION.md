# Sundrift verification

The default ride uses 16.2 dive presses per minute with the reference controller, down from 31.3. Median crest spacing grew from 1.91 to 3.53 seconds. Across 21 recordings the reference board crossed 371 of 371 scheduled moving crests within 70 ms. These are simulation results. Audio output latency and individual player timing are separate.

The clearest improvements are the timing of the ride and the reduction in repeated inputs. Detecting formal sections in jazz and inferring a written meter from audio are still difficult. Results below keep those failures visible.

## What was measured

- The browser decodes the complete recording using the local file picker path at 48 kHz. The regular run performs fresh inference and then executes the production analysis worker, terrain generator, safety checks, moving surface and rider. Audio, labels and model comparisons stay separate. The game caches only model evidence for the six bundled tracks.

- The previous release is rebuilt from the 19 hash-checked files in tests/baseline.json.gz. All runs use the same Playwright harness with networking disabled. Both versions use the same original audio bytes. Chromium 156.0.8078.79 ran the main test.

- Every F1 below uses ordered, one-to-one matches. Maximize the number of matches, then minimize total absolute error. Pool counts within each named set. No test-time search for a favorable beat phase, half tempo or lag. Beat and downbeat tolerances are ±70 ms. Structural changes exclude the start and use ±0.5 s or ±3 s. Events match by type within ±0.25 s. Meter is scored by song and by time under the exact written signature.

- The reference rider follows downhill faces and dives as vertical speed turns negative. Its decisions depend on the simulation, with no access to the labels. Press counts measure the workload of a reproducible scoring strategy. They are neither minimum input counts nor a human usability study. Boost is optional. Playback continues through every miss.

## Independent checks

### Archival jazz with human beat, downbeat, meter and form annotations

The 1917 recording of “Livery Stable Blues” matches the performance in Jazz Audio-Aligned Harmony (JAAH). Musicians supplied and reviewed its form, beats and meter. A separately transferred recording requires correcting the recording speed and the time origin. The transform was fixed from audio features and synthetic impulses, without using beat labels. A second candidate, “Dippermouth Blues,” failed the transfer check and was excluded.

| System | Beat F1 | Downbeat F1 | Meter | Sections ±0.5 s | Sections ±3 s |
| --- | --- | --- | --- | --- | --- |
| Previous release | 94.4% | 1.5% | 9/8 | 0.0% | 35.3% |
| Hybrid · shipped weights | 96.7% | 97.2% | 4/4 | 0.0% | 35.3% |
| Hybrid · fold 4 withheld | 96.0% | 97.2% | 4/4 | 0.0% | 35.3% |
| Beat This! · fold 4 | 95.2% | 95.8% | — | — | — |
| Beat This! · small0 | 98.9% | 98.4% | — | — | — |
| Beat This! · final0 | 98.4% | 97.6% | — | — | — |
| Bar-pointer adaptation | 95.0% | 6.3% | 2/4 | — | — |
| All-In-One | 74.6% | 75.1% | — | 21.1% | 42.1% |

The deployed small0 network saw JAAH during training. The fold 4 checkpoint excludes this song. That ablation changes the inference evidence only. 0/10 musician-marked boundaries matched within 0.5 s. A strong beat score does not establish an understanding of jazz form.

| Version | Presses/min | Scored / eligible | Crests | Pass on beat¹ | Pass on bar¹ | Form cues hit² | Meter by time | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 31.2 | 97/97 | 101 | 13.0% | 8.0% | 3/10 | 0.0% | No |
| Hybrid · shipped weights | 16.1 | 50/50 | 53 | 98.1% | 73.1% | 5/10 | 100.0% | No |
| Hybrid · fold 4 withheld | 16.1 | 50/50 | 53 | 98.1% | 73.1% | 5/10 | 100.0% | No |

¹ Precision of non-starting board crossings against annotated beats (±70 ms) and downbeats (±150 ms). ² Count of reference part changes actually crossed within ±150 ms. One archival performance cannot establish an average across jazz.

The transfer clock is 0.329107 + 1.011154297 × (label time − 0.185760) seconds. Median absolute residual on separate windows was 6.8 ms. Omitting the analysis-window centre gives 1.4% beat F1. See [the full sensitivity check](reports/archival.json) and [impulse calibration](reports/frame-centre.json).

### Second transfer with a separate performance and a different held-out fold

Bessie Smith and Louis Armstrong’s 1925 “St. Louis Blues” was added separately after the harmonic experiment. The same transfer check measured 0.508 chroma similarity and 14.0 ms median absolute residual. The affine clock was fixed from features before timing predictions were inspected.

The fourth and fifth parts have 63 and 49 beat entries in the original JAAH labels. The last of 212 positions is outside this transfer. The primary comparison uses the 209 corrected beats and 53 downbeats supplied with the Beat This! annotations. The alternative uses all 211 in-range original positions and counts bar starts from each part. Both use the same frame correction and the same tolerance.

| System | Corrected beat F1 | Corrected bar F1 | Original beat F1 | Original bar F1 | Meter | Sections ±0.5 s | Sections ±3 s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 56.5% | 0.0% | 63.8% | 0.0% | — | 0.0% | 0.0% |
| Hybrid · shipped weights | 70.5% | 53.5% | 79.1% | 55.1% | 4/4 | 0.0% | 0.0% |
| Hybrid · fold 7 withheld | 63.8% | 36.9% | 75.5% | 43.1% | 2/4 | 0.0% | 25.0% |
| Beat This! · fold 7 | 63.6% | 44.6% | 75.3% | 47.5% | — | — | — |
| Beat This! · small0 | 70.1% | 53.8% | 78.8% | 55.4% | — | — | — |
| Beat This! · final0 | 70.8% | 60.2% | 79.8% | 61.9% | — | — | — |
| Bar-pointer adaptation | 49.3% | 14.0% | 58.2% | 17.1% | 3/4 | — | — |
| All-In-One | 37.6% | 12.8% | 45.5% | 12.8% | — | 0.0% | 15.4% |

| Version | Presses/min | Clean contacts | Crests | Pass on beat | Pass on bar | Form cues hit | Clock p95 | Completed | Retries | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 31.2 | 97/97 | 100 | 7.1% | 5.1% | 1/4 | 218.10 ms | 10/10 | 0 | 0 |
| Hybrid · shipped weights | 16.4 | 50/50 | 53 | 61.5% | 78.8% | 4/4 | 1.28 ms | 10/10 | 0 | 0 |
| Hybrid · fold 7 withheld | 16.7 | 51/51 | 54 | 58.5% | 47.2% | 3/4 | 1.49 ms | 10/10 | 0 | 0 |

Both small0 and final0 have JAAH training overlap. Fold 7 excludes this performance. This comparison keeps any errors in its held-out predictions. A release using small0 and an ablation using the larger fold 7 network also differ in model size. Form uses four internal musician-marked part starts. [Scoring protocol](scripts/research/ARCHIVAL.md) · [Calibration and results](reports/blues.json).

### Independent classical piano performances

All 39 eligible Kimiko Ishizaka Open Well-Tempered Clavier I performances were processed in full. MusicNet provides musician-checked, automatically aligned notes. The score defines the pulse and meter. Derived positions include 3739 beats and 1104 downbeats supported directly by note attacks. Other positions use local interpolation. Treat these as score-derived targets with alignment uncertainty. The dual-meter BWV 860 prelude contributes only to playability.

| Subset | Version | Beat F1 | Downbeat F1 | Direct beat recall | Direct bar recall | Signature | Time correct | Pulse grouping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| All | Previous release | 51.5% | 23.9% | 85.8% | 22.1% | 8/38 | 18.8% | 8/38 |
| All | Hybrid | 61.3% | 47.6% | 85.8% | 63.3% | 8/38 | 15.7% | 14/38 |
| 4/4 | Previous release | 56.7% | 22.5% | 90.1% | 20.8% | 7/23 | 29.2% | 8/23 |
| 4/4 | Hybrid | 71.0% | 48.9% | 90.1% | 74.5% | 6/23 | 22.1% | 6/23 |
| Other meters | Previous release | 43.5% | 25.9% | 77.7% | 23.7% | 1/15 | 3.6% | 0/15 |
| Other meters | Hybrid | 47.8% | 45.6% | 77.7% | 49.3% | 2/15 | 6.3% | 8/15 |
| Preludes | Previous release | 43.7% | 30.9% | 77.7% | 33.6% | 4/20 | 21.2% | 4/20 |
| Preludes | Hybrid | 48.0% | 38.4% | 77.8% | 54.8% | 6/20 | 22.7% | 9/20 |
| Fugues | Previous release | 58.6% | 17.7% | 92.3% | 13.1% | 4/18 | 16.7% | 4/18 |
| Fugues | Hybrid | 75.2% | 55.2% | 92.2% | 70.0% | 2/18 | 9.4% | 5/18 |

| Version | Input/min | Pass on beat | Pass on bar | Pass error p95 | Clean contacts | Runs complete | Smoothing | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 31.4 | 6.6% | 10.7% | 255.08 ms | 2450/2450 | 390/390 | 0 | 0 |
| Hybrid | 16.1 | 64.8% | 31.6% | 2.03 ms | 1253/1253 | 390/390 | 0 | 0 |

Pass precision uses the derived pulse grid at ±70 ms and its downbeats at ±150 ms. A correctly scheduled crest may still correspond to a musically incorrect pulse. [Inspect every piece and its recording hash](reports/piano.json).

### What happens when the tracker follows subdivisions

The first hybrid often followed more attacks than the score-defined pulse. The frozen trial tests whether a mutually consistent lower neural pulse can explain regular faster attacks as subdivisions. Piano data now inform development. The string quartets were kept out of this choice. The pretrained checkpoints use their standard postprocessor on the same decoded PCM.

| System on 38 pieces | Beat F1 | Bar F1 | Other meters · beat | Other meters · bar | Direct beat recall | Direct bar recall | Detected / expected |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 51.5% | 23.9% | 43.5% | 25.9% | 85.8% | 22.1% | 2.04 |
| First hybrid | 53.4% | 47.6% | 43.5% | 46.5% | 85.9% | 66.1% | 1.93 |
| Subdivision trial | 61.3% | 47.6% | 47.8% | 45.6% | 85.8% | 63.3% | 1.55 |
| Shipping hybrid | 61.3% | 47.6% | 47.8% | 45.6% | 85.8% | 63.3% | 1.55 |
| Beat This! small0 | 73.0% | 47.6% | 63.7% | 48.6% | 91.2% | 84.2% | 1.23 |
| Beat This! final0 | 76.0% | 52.9% | 68.5% | 56.3% | 92.7% | 87.0% | 1.20 |

Other meters covers all 15 works outside 4/4. The estimates have no octave correction or phase rotation. Matching a pulse interval does not prove a written time signature. [Protocol](scripts/research/tactus/PROTOCOL.md) · [Subdivision trial](reports/tactus/trial.json).

### Where the piano beat discrepancy arises

The first two columns for each metric use the same Beat This! small0 outputs, first with the authors’ peak detector and then with Sundrift’s peak detector. The game column runs the complete browser pipeline, including its half-precision weights, pulse selection, timing refinement and meter inference. Each row keeps the same target clock across all three columns.

| Recordings | Beats · official | Beats · decoded | Beats · live | Bars · official | Bars · decoded | Bars · live | Change in beat count | Change in hits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bach piano · 38 | 73.0% | 73.4% | 61.3% | 47.6% | 48.0% | 47.6% | 1849 | -119 |
| Project development · 6 | 86.6% | 86.1% | 99.3% | 80.7% | 80.7% | 98.7% | 64 | 106 |
| Project diagnostic · 5 | 79.6% | 79.6% | 96.3% | 71.8% | 74.2% | 96.8% | 114 | 154 |
| 1917 jazz · 1 | 98.9% | 98.9% | 96.7% | 98.4% | 98.4% | 97.2% | 6 | -8 |
| 1925 blues · 1 | 70.1% | 70.5% | 70.5% | 53.8% | 53.8% | 53.5% | 0 | 0 |

The changes compare the live game to the intermediate decoder. Over the Bach pulse windows the game produced 1849 more predictions and 119 fewer correct matches. On the five project diagnostics, the same pipeline gained 154 hits. The jazz and blues recordings overlap with the original training set. They use the full small0 checkpoint here.

| Pulse path on Bach | Pieces | Decoder F1 | Live F1 | Better | Worse | Unchanged | Decoded beats | Live beats |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| spectral | 8 | 49.6% | 27.8% | 1 | 7 | 0 | 1256 | 2537 |
| neural | 16 | 83.7% | 84.4% | 7 | 0 | 9 | 2512 | 2548 |
| fusion | 14 | 72.9% | 60.7% | 2 | 12 | 0 | 2427 | 2959 |

These groups reflect the decisions of the released code. A track in the neural group already passed a confidence test, so the scores across groups do not establish which path would have worked best for a new song. [Stage results for each piece](reports/tactus/stages.json).

### Can the pulse survive a change in note density?

This trial lets a stable pulse continue across a sustained change in note density. It only acts if the existing test for a single subdivision fails. It uses the same model, board and audio as the release. All recordings had already been used in earlier experiments.

Of 98 tracks, 1 changed. On the 38 scoreable Bach performances, complete measures with correct beat spacing and both bar lines went from 126 to 126 out of 1502. Exact signatures went from 8 to 7 of 38.

The trial missed at least one of the conditions set in advance. The release keeps its original rule.

| Group | Tracks | Changes | Better | Worse | Live beat | Trial beat | Live bar | Trial bar | Live crest | Trial crest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Project development | 6 | 0 | 0 | 0 | 99.3% | 99.3% | 98.7% | 98.7% | 98.7% | 98.7% |
| Project diagnostic | 5 | 0 | 0 | 0 | 96.3% | 96.3% | 96.8% | 96.8% | 92.4% | 92.4% |
| Other game tracks | 10 | 0 | 0 | 0 | — | — | — | — | — | — |
| 1917 jazz | 1 | 0 | 0 | 0 | 96.7% | 96.7% | 97.2% | 97.2% | 98.1% | 98.1% |
| 1925 blues | 1 | 0 | 0 | 0 | 70.5% | 70.5% | 53.5% | 53.5% | 61.5% | 61.5% |
| Bach piano | 39 | 1 | 1 | 0 | 61.3% | 61.6% | 47.6% | 47.6% | 64.8% | 64.9% |
| Quartets¹ | 16 | 0 | 0 | 0 | 50.0% | 50.0% | — | — | 41.9% | 41.9% |
| Schubert¹ | 20 | 0 | 0 | 0 | 56.7% | 56.7% | — | — | 52.7% | 52.7% |

The first two timing columns are beat F1. The next pair is downbeat F1. Crest precision counts actual crossings within 70 ms of a reference pulse. ¹ These groups use score quarter notes. The changes column counts recordings with a changed grid, cue, wave or ride. Better and worse count changes in beat F1.

| Group | Live dives/min | Trial dives/min | Live retries | Trial retries | Live fallback | Trial fallback | Trial lifts removed | Finished |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Project development | 16.09 | 16.09 | 0 | 0 | 0 | 0 | 0 | 60/60 |
| Project diagnostic | 16.60 | 16.60 | 0 | 0 | 0 | 0 | 0 | 50/50 |
| Other game tracks | 16.11 | 16.11 | 0 | 0 | 0 | 0 | 0 | 100/100 |
| 1917 jazz | 16.07 | 16.07 | 0 | 0 | 0 | 0 | 0 | 10/10 |
| 1925 blues | 16.41 | 16.41 | 0 | 0 | 0 | 0 | 0 | 10/10 |
| Bach piano | 16.07 | 16.07 | 0 | 0 | 0 | 0 | 0 | 390/390 |
| Quartets¹ | 15.84 | 15.84 | 0 | 0 | 0 | 0 | 0 | 160/160 |
| Schubert¹ | 16.00 | 16.00 | 0 | 0 | 0 | 0 | 0 | 200/200 |

| Selection rule | Outcome |
| --- | --- |
| More than one Bach improvement | Fail |
| Higher Bach beat and crest precision | Pass |
| No loss on Bach bar starts | Pass |
| No loss on written signature | Fail |
| No loss on complete bars | Pass |
| All safety and preservation checks passed | Pass |
| Higher pulse F1 and crossing precision in another group | Fail |

| Group | Recording | Changes | Live beats | Trial beats | Live bars | Trial bars | Meter | Dives |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bach piano | 2200 | beats, downbeats, meter, cues, crests, policies | 74.8% | 91.0% | 28.6% | 28.6% | 4/4 → 2/4 | 30 → 30 |

[Frozen protocol](scripts/research/tactus/local/PROTOCOL.md) · [All groups and conditions](reports/tactus/local.json).

### Can the pulse stay in time?

A beat match at one instant gives no guarantee that the next interval is correct. The continuity metrics test both phase and period at the standard relative tolerance of 17.5%. Total counts all successful positions. Longest counts only the longest uninterrupted run, as a fraction of the comparison length. A single restart can cut that score sharply.

The first pair uses the annotated pulse level (CML). The second permits half tempo, double tempo or an offbeat (AML). The final column counts recordings where this freedom adds at least 25 percentage points to the total. These alternative levels are diagnostic only. Every result in this table is a mean over pieces, including F1 at 70 ms. The main F1 tables pool matches instead.

| Set | System | Mean beat F1 | CML total | CML longest | AML total | AML longest | Large changes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Project development | Previous release | 99.0% | 98.4% | 96.6% | 98.4% | 96.6% | 0/6 |
| Project development | Hybrid | 99.2% | 98.4% | 96.6% | 98.4% | 96.6% | 0/6 |
| Project development | Beat This! small0 | 86.8% | 74.5% | 61.2% | 74.5% | 61.2% | 0/6 |
| Project development | Beat This! final0 | 89.4% | 74.5% | 64.9% | 90.5% | 80.9% | 1/6 |
| Project diagnostic | Previous release | 71.0% | 63.2% | 62.3% | 63.2% | 62.3% | 0/5 |
| Project diagnostic | Hybrid | 94.4% | 94.7% | 88.6% | 94.7% | 88.6% | 0/5 |
| Project diagnostic | Beat This! small0 | 76.4% | 60.4% | 48.0% | 63.5% | 48.9% | 0/5 |
| Project diagnostic | Beat This! final0 | 78.8% | 57.4% | 32.4% | 62.5% | 34.4% | 1/5 |
| 1917 jazz | Previous release | 94.4% | 92.9% | 21.6% | 92.9% | 21.6% | 0/1 |
| 1917 jazz | Hybrid | 96.7% | 95.7% | 35.2% | 95.7% | 35.2% | 0/1 |
| 1917 jazz | Beat This! small0 | 98.9% | 98.2% | 37.1% | 98.2% | 37.1% | 0/1 |
| 1917 jazz | Beat This! final0 | 98.4% | 97.2% | 21.8% | 97.2% | 21.8% | 0/1 |
| 1925 blues | Previous release | 56.5% | 68.9% | 22.0% | 68.9% | 22.0% | 0/1 |
| 1925 blues | Hybrid | 70.5% | 87.2% | 23.7% | 87.2% | 23.7% | 0/1 |
| 1925 blues | Beat This! small0 | 70.1% | 86.4% | 23.5% | 86.4% | 23.5% | 0/1 |
| 1925 blues | Beat This! final0 | 70.8% | 86.5% | 23.3% | 86.5% | 23.3% | 0/1 |
| Bach piano | Previous release | 52.5% | 11.3% | 8.1% | 56.8% | 24.5% | 20/38 |
| Bach piano | Hybrid | 64.7% | 49.3% | 30.3% | 62.0% | 35.7% | 6/38 |
| Bach piano | Beat This! small0 | 72.4% | 62.3% | 33.4% | 67.2% | 35.6% | 2/38 |
| Bach piano | Beat This! final0 | 74.9% | 64.3% | 42.2% | 71.4% | 45.3% | 3/38 |
| Quartets¹ | Previous release | 35.1% | 22.3% | 1.9% | 28.0% | 2.8% | 0/16 |
| Quartets¹ | Hybrid | 45.7% | 31.0% | 2.7% | 41.0% | 3.5% | 2/16 |
| Schubert¹ | Previous release | 45.8% | 25.1% | 1.8% | 36.1% | 3.5% | 4/20 |
| Schubert¹ | Hybrid | 50.6% | 29.2% | 2.0% | 40.3% | 3.6% | 4/20 |

¹ These two sets use quarter-note timing from aligned scores. A different plausible conducting level can make a poor fixed-reference score. The distribution of uninterrupted runs also depends on piece length. Neutral grids remain in the comparison. [Per-recording continuity results](reports/tactus/continuity.json).

### Can the pulse grid and measure be right at the same time?

A label like 4/4 can receive credit when the detector groups four eighth notes into a cycle half a measure long. In this additional, exploratory check, a complete measure has two adjacent annotated bar starts and all expected pulses between them. The estimates must match consecutively, allowing 70 ms per timestamp. The original metrics above are unchanged.

| System | Complete measures | All pulses | Adjacent bar starts | Both | Both and signature |
| --- | --- | --- | --- | --- | --- |
| Previous release | 1502 | 169 | 103 | 8 | 8 |
| First hybrid | 1502 | 230 | 216 | 86 | 3 |
| Subdivision trial | 1502 | 553 | 195 | 126 | 43 |
| Shipping hybrid | 1502 | 553 | 195 | 126 | 43 |

I selected the slower pulse rule for its better beat alignment and fewer spurious pulses. Exact meter fell from 14 to 8 of 38 in the controlled subdivision comparison and direct bar recall fell. The number of fully aligned measures improved but remains low. [Selection rationale](scripts/research/tactus/DECISION.md) · [Per-piece results](reports/tactus/full-bars.json).

### New transfer to 16 public-domain string quartet movements

All 16 Musopen movements identified in the MusicNet metadata were held apart until the subdivision decision was frozen. This is a separate, fixed quarter-note test with 9931 targets. 9459 coincide with a score attack and 113 require interpolation beyond two adjacent units. The quarter note can differ from a performer’s tactus in compound or cut time. No exact meter, beat-tapping or downbeat claim follows from this set.

| System | Quarter F1 | Macro F1 | Precision | Recall | Direct recall | Predicted / grid | Crests on grid |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 36.9% | 35.1% | 32.6% | 42.6% | 43.4% | 1.30 | 17.4% |
| First hybrid | 50.0% | 45.7% | 45.2% | 55.9% | 57.1% | 1.24 | 42.0% |
| Subdivision trial | 50.0% | 45.7% | 45.2% | 55.9% | 57.1% | 1.24 | 42.0% |
| Shipping hybrid | 50.0% | 45.7% | 45.2% | 55.9% | 57.1% | 1.24 | 41.9% |

| Composer | Movements | Previous release | First hybrid | Subdivision trial | Shipping hybrid |
| --- | --- | --- | --- | --- | --- |
| Mozart | 6 | 44.6% | 55.3% | 55.3% | 55.3% |
| Dvorak | 6 | 32.4% | 53.7% | 53.7% | 53.7% |
| Haydn | 3 | 35.8% | 38.0% | 38.0% | 38.0% |
| Beethoven | 1 | 9.1% | 9.1% | 9.1% | 9.1% |

| Version | Presses/min | Clock p95 | Max error | Clean contacts | Runs complete | Adjusted waves | Smoothed | Fallback | Dropped lifts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 30.4 | 260.93 ms | 303.20 ms | 3054/3054 | 160/160 | 817/3228 | 0 | 0 | 0 |
| First hybrid | 15.8 | 2.28 ms | 6.68 ms | 1586/1586 | 160/160 | 509/1745 | 0 | 0 | 0 |
| Subdivision trial | 15.8 | 2.28 ms | 6.68 ms | 1586/1586 | 160/160 | 509/1745 | 0 | 0 | 0 |
| Shipping hybrid | 15.8 | 2.28 ms | 6.68 ms | 1586/1586 | 160/160 | 509/1745 | 0 | 0 | 0 |

The quarter-grid metric is measured against independent score alignment. The clock columns measure actual board motion against the generated crest schedule. These measure different errors. [All movement results, fingerprints and significant unpaired events](reports/tactus/quartet.json).

### Can the pulse tracker recover when the first estimate is uncertain?

A low-confidence recording remains playable on a neutral grid. That grid can pick up matches by chance. The first F1 column scores the playable grid, and the second excludes all predictions for a track with zero pulse confidence. This test asks if a neural proposal supported by local acoustic attacks can replace some neutral grids.

The first four cases prompted the experiment. I froze the test before acquiring all 20 Musopen Schubert piano movements in MusicNet. Their 18065 quarter-note positions include 15788 that align with an annotated note attack. These evaluate score time and do not establish the perceived beat or the first beat of the bar.

| Set | System | Neutral grid | Grid F1 | F1 excluding neutral | Direct recall | Board on grid | Presses/min | Clean contacts | Finished |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Motivating | Hybrid | 4/4 | 12.8% | 0.0% | 27.8% | 11.9% | 15.9 | 365/365 | 40/40 |
| Motivating | Recovery trial | 4/4 | 12.8% | 0.0% | 27.8% | 11.9% | 15.9 | 365/365 | 40/40 |
| New Schubert | Previous release | 1/20 | 50.6% | 50.6% | 55.7% | 16.7% | 31.0 | 5102/5102 | 200/200 |
| New Schubert | Hybrid | 1/20 | 56.7% | 56.8% | 63.3% | 52.7% | 16.0 | 2638/2638 | 200/200 |
| New Schubert | Recovery trial | 0/20 | 58.1% | 58.1% | 64.8% | 53.9% | 16.0 | 2638/2638 | 200/200 |

| Set | System | Crests | Adjusted | Smoothed courses | Fallback | Dropped lifts | Clock p95 | Worst error |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Motivating | Hybrid | 394 | 118 | 0 | 0 | 0 | 2.13 ms | 4.33 ms |
| Motivating | Recovery trial | 394 | 118 | 0 | 0 | 0 | 2.13 ms | 4.33 ms |
| New Schubert | Previous release | 5318 | 1774 | 0 | 0 | 0 | 261.48 ms | 309.71 ms |
| New Schubert | Hybrid | 2829 | 833 | 0 | 0 | 0 | 2.15 ms | 5.70 ms |
| New Schubert | Recovery trial | 2829 | 833 | 0 | 0 | 0 | 2.15 ms | 5.70 ms |

The trial recovered 1 of 1 neutral grids in the new set. I kept the existing free timing policy. Fewer than two independent recoveries. Both metrics did not improve on the motivating sample.

Of 8 nonmusical controls, 7 had zero pulse confidence in the released version. Nonzero evidence appeared on bursts. The trial introduced 0 new positive controls. [Decision criteria](scripts/research/free/PROTOCOL.md) · [Movement results, controls and fingerprints](reports/free/comparison.json).

### Does the rider pass a crest when a phrase resolves?

Giraud and colleagues independently marked musical events in Bach’s fugues. All 18 matching performances were included after model selection. The score starts of the first subjects agreed with MusicNet’s first attacks in every case. The primary check uses 77 cadences (55 direct attacks) and 208 later complete primary subject entries (156 direct attacks). Other timestamps were interpolated from the recorded note alignment. Repeated starts at an identical position count once. These performances were already used in development of the pulse detector.

| Event | System | Phrase | Section | Cue | Release / arrival | Rider | Launch |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cadence | Previous release | 29/77 | 16/77 | 18/77 | 16/77 | 9/77 | 0/77 |
| Cadence | First hybrid | 38/77 | 18/77 | 19/77 | 18/77 | 27/77 | 0/77 |
| Cadence | Subdivision trial | 39/77 | 18/77 | 19/77 | 18/77 | 33/77 | 0/77 |
| Cadence | Shipping hybrid | 38/77 | 18/77 | 19/77 | 18/77 | 33/77 | 0/77 |
| Returning subject | Previous release | 56/208 | 22/208 | 36/208 | 32/208 | 24/208 | 6/208 |
| Returning subject | First hybrid | 63/208 | 21/208 | 35/208 | 31/208 | 34/208 | 5/208 |
| Returning subject | Subdivision trial | 57/208 | 21/208 | 34/208 | 30/208 | 31/208 | 5/208 |
| Returning subject | Shipping hybrid | 56/208 | 21/208 | 34/208 | 30/208 | 29/208 | 5/208 |

Cells show matches / reference events. Phrase, section and cue starts use ±0.5 s. The typed column pairs cadences with releases, and returning subjects with arrivals. Actual crest crossings and automatic launches use ±0.15 s. These expert events are a subset of musical phenomena. A cadence may resolve harmonically with no change in level. A subject can enter against ongoing voices.

| Event | Measure | Predictions¹ | Median error¹ | Markers in full bars² | Observed² | Expected² | Rotation range² |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cadence | Phrase | 465 | 37.3 ms | 64 | 30 | 13.9 | 8–20 |
| Cadence | Section | 122 | 49.3 ms | 64 | 11 | 2.8 | 0–6 |
| Cadence | Cue | 183 | 38.1 ms | 64 | 12 | 4.5 | 1–9 |
| Cadence | Release / arrival | 51 | 49.3 ms | 64 | 11 | 0.8 | 0–3 |
| Cadence | Rider | 703 | 35.6 ms | 64 | 27 | 16.3 | 10–23 |
| Cadence | Launch | 47 | — | 64 | 0 | 0.8 | 0–3 |
| Returning subject | Phrase | 465 | 335.9 ms | 208 | 56 | 44.8 | 35–55 |
| Returning subject | Section | 122 | 323.0 ms | 208 | 21 | 10.9 | 5–17 |
| Returning subject | Cue | 183 | 298.2 ms | 208 | 34 | 16.8 | 10–24 |
| Returning subject | Release / arrival | 132 | 144.8 ms | 208 | 30 | 13.3 | 7–19 |
| Returning subject | Rider | 703 | 33.0 ms | 208 | 29 | 21.2 | 14–29 |
| Returning subject | Launch | 47 | 19.4 ms | 208 | 5 | 2.1 | 0–5 |

¹ All matched performances in the latest run. Timing uses absolute error among unique matches. ² Reference markers inside complete measures only. The control rotates markers within their piece by every nonzero number of whole measures, preserving their metrical phase. The expected count sums per-piece means. Intervals describe the middle 95% of 5,000 independent draws, without testing for significance or selecting a model. [Protocol and citation](scripts/research/fugue/PROTOCOL.md) · [All predictions and controls](reports/fugue/tests.json).

### Can the game locate the main parts of a sonata?

Musicologists at Algomus marked the structure of three Mozart quartet movements. The timings come from MusicNet’s alignment of notes in Musopen performances. The join used independent attack patterns to account for a repeat, pickup and change of meter. Every one of the 11 main boundaries has a timed attack. These are expert score labels mapped to performances.

The release found 86 internal changes of texture, with 0 within half a second of a main division and 2 within three seconds. The broader list includes 39 internal starts, including secondary thematic zones. The small number of works limits this comparison.

Sections and phrases have different roles. A brief change of instruments can create a game section within the same part of a sonata. A theme can return without a strong acoustic change. Phrase and cue matches use ±0.5 s. Planned and actual crest matches use ±150 ms. Each count uses the same one-to-one pairing as the main study.

| Scope | Version | Marks | Sections | Hits ±0.5 s | F1 ±0.5 s | Hits ±3 s | F1 ±3 s | Phrases | Cues | Planned | Crossed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Major divisions | Previous release | 11 | 83 | 0 | 0.0% | 2 | 4.3% | 2 | 3 | 1 | 1 |
| Major divisions | First hybrid | 11 | 86 | 0 | 0.0% | 2 | 4.1% | 5 | 3 | 2 | 2 |
| Major divisions | Shipping hybrid | 11 | 86 | 0 | 0.0% | 2 | 4.1% | 5 | 3 | 2 | 2 |
| With secondary zones | Previous release | 39 | 83 | 4 | 6.6% | 15 | 24.6% | 13 | 8 | 6 | 7 |
| With secondary zones | First hybrid | 39 | 86 | 5 | 8.0% | 16 | 25.6% | 14 | 9 | 11 | 11 |
| With secondary zones | Shipping hybrid | 39 | 86 | 5 | 8.0% | 16 | 25.6% | 14 | 9 | 11 | 11 |

| Shipping hybrid | Major divisions | Game sections | Hits ±0.5 s | Hits ±3 s | Phrases | Cues | Planned | Crossed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K. 465 I | 4 | 32 | 0 | 0 | 2 | 1 | 1 | 1 |
| K. 465 IV | 3 | 23 | 0 | 0 | 1 | 2 | 0 | 0 |
| K. 421 I | 4 | 31 | 0 | 2 | 2 | 0 | 1 | 1 |

The six strongest anchors have clear rhythmic repetitions or gaps in note attacks. The earlier and later rows test mapping uncertainty by moving every main mark one score quarter. 4 earlier positions fell in long gaps and were omitted. The primary results keep the original mapping. Cadences and selected anchors measure overlap only.

| Scope | Version | Marks | Hits ±0.5 s | Hits ±3 s | Phrases | Cues | Planned | Crossed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Strong anchors | Previous release | 6 | 0 | 1 | 0 | 3 | 0 | 1 |
| Strong anchors | First hybrid | 6 | 0 | 1 | 2 | 3 | 1 | 1 |
| Strong anchors | Shipping hybrid | 6 | 0 | 1 | 2 | 3 | 1 | 1 |
| Cadences | Previous release | 83 | 14 | 30 | 26 | 14 | 22 | 20 |
| Cadences | First hybrid | 83 | 15 | 32 | 35 | 15 | 21 | 22 |
| Cadences | Shipping hybrid | 83 | 15 | 32 | 35 | 15 | 21 | 22 |
| One quarter earlier | Previous release | 7 | 0 | 2 | 1 | 0 | 1 | 1 |
| One quarter earlier | First hybrid | 7 | 0 | 2 | 0 | 0 | 0 | 0 |
| One quarter earlier | Shipping hybrid | 7 | 0 | 2 | 0 | 0 | 0 | 0 |
| One quarter later | Previous release | 11 | 0 | 1 | 2 | 3 | 3 | 3 |
| One quarter later | First hybrid | 11 | 0 | 1 | 4 | 3 | 3 | 3 |
| One quarter later | Shipping hybrid | 11 | 0 | 1 | 4 | 3 | 3 | 3 |

Allegraud et al., [Learning Sonata Form Structure on Mozart’s String Quartets](https://doi.org/10.5334/tismir.27) (2019). [Algomus annotations](https://www.algomus.fr/sonata/) · [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) · [Alignment protocol](scripts/research/sonata/PROTOCOL.md) · [Per-movement scores](reports/sonata/structure.json).

### Does the pitch display follow the score?

The same browser-decoded recordings and released feature code were used for all 39 Open WTC performances. The first test checks whether the strongest estimated pitch class belongs to any active score note, ignoring octave. The uniform control accounts for the number of active classes. The rotation control shifts estimates by each nonzero fifth of the same piece.

| Pitch class | Frames | Matches | Uniform | Rotated |
| --- | --- | --- | --- | --- |
| All eligible frames | 117714 | 89.2% | 21.0% | 29.7% |
| One active note | 8406 | 74.1% | 8.3% | 11.7% |
| Several active notes | 109308 | 90.4% | 22.0% | 31.1% |

The second test asks whether the displayed curve goes up or down with the top of the score. It uses two overlapping 0.6-second windows and requires a one-semitone change in the mean upper voice. A response smaller than 0.1 counts as an abstention and a miss. Coverage is the share with a response. Balanced recall weights rising and falling windows equally. The final column averages balanced recall across pieces that contain both directions.

| Context | Estimate | Windows¹ | Coverage | Correct if answered | All windows | Balanced | Per piece | Pieces |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| All eligible frames | Game contour | 68039 | 87.7% | 63.1% | 55.3% | 55.4% | 56.0% | 39 |
| All eligible frames | Rotated contour | 68039 | 78.4% | 50.2% | 39.4% | 39.4% | 39.2% | 39 |
| All eligible frames | Spectral centroid | 68039 | 100.0% | 60.6% | 60.6% | 60.7% | 61.3% | 39 |
| One active note | Game contour | 2439 | 92.0% | 86.2% | 79.3% | 79.2% | 80.4% | 24 |
| One active note | Rotated contour | 2439 | 78.1% | 49.9% | 39.0% | 39.0% | 42.7% | 24 |
| One active note | Spectral centroid | 2439 | 100.0% | 69.6% | 69.6% | 69.4% | 70.4% | 24 |

¹ Rotations use the same windows four times. Frames and overlapping windows are correlated. The musician-checked alignment supplies active notes, but the highest one need not be the melody that a listener would choose. The centroid is an independent brightness comparison. It has no magnitude threshold. [Method](scripts/research/contour/PROTOCOL.md) · [Counts by performance](reports/contour.json).

### Can the course follow unusual bar lengths?

The 114 public timing maps contain 14148 bar starts in 17 signatures. Removing the open-ended final measure leaves 14034 complete measures. This test begins with supplied downbeats. It measures the wave planner and board. It cannot establish how well a detector would hear the meter.

Both releases receive the same complete measures with evenly spaced denominator units inside them. There is no audio, added phrase, launch or spectral change. The grid-alone control removes the extra weight for bar starts. The last condition gives each of the 1215 internal meter changes the priority of a section boundary.

The first crest is excluded. On bar counts actual crossings within 70 ms of a supplied bar start. Change coverage counts the share of meter changes with a crossing within 150 ms. The timing columns compare the board to its generated wave in milliseconds. There is no fitted phase or correction for human reaction time.

| Input | Finished | Crests | Dives/min | On bar | Changes | Coverage | Clock median | Max \|ms\| |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 114/114 | 12999 | 31.55 | 0.0% | 140/1215 | 11.5% | -171.41 | 252.84 |
| Hybrid · grid alone | 114/114 | 7213 | 17.59 | 30.3% | 113/1215 | 9.3% | -0.58 | 1.79 |
| Hybrid · bars | 114/114 | 7077 | 17.26 | 81.0% | 528/1215 | 43.5% | -0.54 | 2.51 |
| Hybrid · mark changes | 114/114 | 7112 | 17.34 | 79.9% | 857/1215 | 70.5% | -0.54 | 4.65 |

| Input | Clean | Missed | On schedule | Adjusted | Smoothed | Fallback | Changes lost on revision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 12995 | 0 | 0/12999 | 918/13113 | 0 | 0 | 0 |
| Hybrid · grid alone | 7213 | 0 | 7213/7213 | 0/7327 | 0 | 0 | 0 |
| Hybrid · bars | 7077 | 0 | 7077/7077 | 217/7191 | 0 | 0 | 0 |
| Hybrid · mark changes | 7112 | 0 | 7112/7112 | 379/7226 | 0 | 0 | 0 |

| Written meter | Measures | Grid only | On bar | Bar-aware | Mark changes | Changes caught | If marked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4/4 | 2477 | 28.3% | 929/1092 | 85.1% | 81.0% | 61/154 | 83.1% |
| 3/4 | 2207 | 63.0% | 737/745 | 98.9% | 98.5% | 24/46 | 89.1% |
| 5/4 | 2105 | 31.3% | 917/1030 | 89.0% | 86.9% | 59/144 | 66.7% |
| 6/8 | 1623 | 31.8% | 637/881 | 72.3% | 71.3% | 54/124 | 74.2% |
| 6/4 | 1578 | 24.6% | 716/921 | 77.7% | 76.0% | 73/183 | 77.0% |
| 7/8 | 1374 | 12.8% | 563/710 | 79.3% | 79.5% | 63/160 | 45.6% |
| 7/4 | 1020 | 25.3% | 564/828 | 68.1% | 71.7% | 57/126 | 86.5% |
| 5/8 | 911 | 38.8% | 390/415 | 94.0% | 89.2% | 82/139 | 56.8% |
| 9/8 | 392 | 22.2% | 116/281 | 41.3% | 43.5% | 8/24 | 75.0% |
| 8/8 | 270 | 14.2% | 131/136 | 96.3% | 91.9% | 21/45 | 24.4% |
| 2/4 | 25 | 33.3% | 8/8 | 100.0% | 100.0% | 8/22 | 100.0% |
| 8/4 | 23 | 13.3% | 8/17 | 47.1% | 95.7% | 6/21 | 95.2% |
| 4/8 | 22 | 12.5% | 11/11 | 100.0% | 100.0% | 10/20 | 100.0% |
| 2/8 | 3 | — | 0/0 | — | 100.0% | 0/3 | 100.0% |
| 3/8 | 2 | 0.0% | 1/1 | 100.0% | 100.0% | 1/2 | 100.0% |
| 9/4 | 1 | 100.0% | 1/1 | 100.0% | 100.0% | 1/1 | 100.0% |
| 13/16 | 1 | 0.0% | 0/0 | — | 100.0% | 0/1 | 100.0% |

A crossing close to the downbeat belongs to the incoming measure even if the board reached it a little early. Other crossings use the current measure. A dash means no relevant denominator. The number of 7/8 measures here excludes final measures of unknown length. The 13/16 row tests a supplied clock outside the automatic signature inventory. The source does not establish a human check of each time. [Timing collection](https://github.com/anime-song/uncommon-meter-beat-dataset/tree/318d1f23b953c6e4329e9f4e21092a5f5a170aee) · [Test design](scripts/research/odd-grid/PROTOCOL.md) · [Full results](reports/odd-grid.json).

### Controlled changes of tempo, grouping and missing attacks

These 18 WAV files contain generated noise bursts with known sample clocks. They exercise pickup notes, odd groupings, overlapping rhythms, gaps, tempo changes and meter changes. They use the full browser pipeline. They are engineering diagnostics and carry no human annotations. Tempo accuracy is the fraction of inter-pulse estimates within 4% of the actual interval tempo. The change window covers the two seconds after each discrete jump.

| System | Beat F1 | Bar F1 | Audible recall | Tempo | After change | Meter by time | Bar at change | Rider at change | Crests on pulse |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 98.8% | 94.5% | 98.9% | 98.5% | 100.0% | 88.1% | 10/10 | 1/10 | 11.0% |
| Hybrid | 98.0% | 79.9% | 99.0% | 97.1% | 100.0% | 88.5% | 10/10 | 6/10 | 99.6% |
| Quick scan | 98.8% | 94.5% | 98.9% | 98.5% | 100.0% | 88.1% | 10/10 | 7/10 | 99.3% |

| Case | Requested | Detected | Beat F1 | Bar F1 | Tempo | Meter by time | Crests on pulse | Clock p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Continuous acceleration | 4/4 | 4/4 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 2.83 ms |
| Continuous deceleration | 3/4 | 3/4 | 99.5% | 100.0% | 98.1% | 100.0% | 100.0% | 1.74 ms |
| Faster then slower in five | 5/4 → 5/4 → 5/4 | 5/4 | 99.7% | 100.0% | 100.0% | 100.0% | 100.0% | 1.60 ms |
| Variable timing and repeated rubato | 3/4 | 6/8 | 65.8% | 31.4% | 32.6% | 0.0% | 92.9% | 1.34 ms |
| Same pulse group, 3 to 2 tempo ratio | 4/4 → 4/4 → 4/4 | 4/4 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 1.54 ms |
| Three, five, three | 3/4 → 5/4 → 3/4 | 3/4 | 99.7% | 95.0% | 100.0% | 92.3% | 100.0% | 2.25 ms |
| Seven, five, seven in eighths | 7/8 → 5/8 → 7/8 | 7/8 | 99.8% | 100.0% | 100.0% | 100.0% | 100.0% | 1.63 ms |
| Meter and tempo move together | 4/4 → 3/4 → 4/4 | 4/4 | 100.0% | 23.0% | 100.0% | 67.5% | 100.0% | 1.19 ms |
| Five eighths with a 3 + 2 grouping | 5/8 | 5/8 | 99.7% | 100.0% | 100.0% | 100.0% | 100.0% | 1.93 ms |
| Seven eighths with rotating subgroups | 7/8 → 7/8 → 7/8 | 7/8 | 99.8% | 100.0% | 100.0% | 100.0% | 100.0% | 1.01 ms |
| Eleven eighths with a short last group | 11/8 | 11/8 | 99.7% | 100.0% | 100.0% | 100.0% | 100.0% | 1.93 ms |
| Five quarters with pickup and missing attacks | 5/4 | 5/4 | 99.5% | 100.0% | 100.0% | 100.0% | 100.0% | 0.91 ms |
| Two pulses with triple subdivision | 6/8 | 6/8 | 99.2% | 100.0% | 100.0% | 100.0% | 100.0% | 0.81 ms |
| Three pulses with triple subdivision | 9/8 | 9/8 | 99.3% | 100.0% | 100.0% | 100.0% | 100.0% | 0.83 ms |
| Unequal offbeats | 4/4 | 4/4 | 99.5% | 0.0% | 100.0% | 98.9% | 100.0% | 1.17 ms |
| Several quiet gaps | 4/4 | 4/4 | 99.6% | 0.0% | 100.0% | 99.1% | 100.0% | 2.03 ms |
| Independent three against two pattern | 4/4 | 4/4 | 99.5% | 100.0% | 100.0% | 100.0% | 100.0% | 1.24 ms |
| Wide dynamics and jitter at high speed | 3/4 | 6/8 | 99.5% | 67.9% | 100.0% | 0.0% | 100.0% | 1.55 ms |

| System | Presses/min | Clock p95 | Clean landings | Runs complete | Adjusted waves | Smoothed | Fallback | Dropped lifts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 31.9 | 289.97 ms | 511/511 | 180/180 | 278/535 | 0 | 0 | 0 |
| Hybrid | 17.3 | 2.00 ms | 272/272 | 180/180 | 89/291 | 0 | 0 | 0 |
| Quick scan | 17.3 | 2.01 ms | 273/273 | 180/180 | 90/291 | 0 | 0 | 0 |

Crest alignment uses ±70 ms against the intended pulse grid. Ride changes count a crest crossing within ±150 ms of a discrete switch. Clock error compares the actual rider with the generated crest schedule. [Controlled signal protocol](scripts/research/signals/PROTOCOL.md) · [All profiles, cases and unpaired events](reports/signals.json).

### Can strong attacks overrule a misplaced bar line?

On two of the original 18 signals, the shipping hybrid found a steady pulse in 4/4 yet moved the bar line one pulse late. Quick scan placed the bar correctly. An isolated experiment withheld the neural phase preference only when repeated low-frequency and broadband emphasis and the unreinforced acoustic model agreed. I froze the rule before creating the next 36 signals, including counterexamples to the assumption that the first beat must be loudest.

| Signal family | Files | Beat F1¹ | Bar F1 released | Bar F1 trial | Meter released | Meter trial | Rider released² | Rider trial² |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diagnostics | 18 | 98.0% | 79.9% | 94.2% | 88.5% | 90.0% | 69.2% | 78.4% |
| New signals | 36 | 97.4% | 59.8% | 62.4% | 86.0% | 86.0% | 56.3% | 58.4% |
| Coincident accents | 6 | 98.6% | 80.0% | 96.0% | 100.0% | 100.0% | 78.1% | 90.6% |
| Missing accents | 6 | 98.6% | 96.0% | 96.0% | 100.0% | 100.0% | 93.3% | 93.3% |
| Louder high frequencies off phase | 6 | 98.7% | 74.1% | 74.1% | 77.5% | 77.5% | 63.6% | 63.6% |
| Louder bass off phase | 6 | 98.7% | 14.9% | 14.9% | 77.1% | 77.1% | 15.6% | 15.6% |
| Louder in both bands off phase | 6 | 98.6% | 14.9% | 14.9% | 77.1% | 77.1% | 6.5% | 6.5% |
| Shifted attacks | 6 | 91.2% | 84.6% | 84.6% | 84.3% | 84.3% | 81.3% | 81.3% |

¹ Both versions have identical beat arrays. ² Fraction of non-starting board passages within 150 ms of a known bar start. Meter uses time coverage. There were 1 changed bar grids and 1 changed courses among the new signals. The follow-up passed the synthetic guard. This alone does not establish an improvement on recorded music.

The test required higher aggregate downbeat F1 and a loss of at most two percentage points per counterexample group. Every counterexample group stayed within the loss limit. [Experiment](scripts/research/phase/PROTOCOL.md) · [Original signals](reports/phase/motivating.json) · [Counterexamples](reports/phase/extra.json).

#### Transfer to complete recordings

| Set | Files | Changed downbeats | Changed courses | Released bar F1 | Trial bar F1 | Released board | Trial board | Trial runs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Development | 6 | 0 | 0 | 98.7% | 98.7% | 98.7% | 98.7% | 60/60 |
| Diagnostic | 5 | 0 | 0 | 96.8% | 96.8% | 92.4% | 92.4% | 50/50 |
| Other game tracks | 10 | 0 | 0 | — | — | — | — | 100/100 |
| 1917 jazz | 1 | 0 | 0 | 97.2% | 97.2% | 98.1% | 98.1% | 10/10 |
| 1925 blues | 1 | 0 | 0 | 53.5% | 53.5% | 61.5% | 61.5% | 10/10 |
| Bach | 39 | 0 | 0 | 47.6% | 47.6% | 64.8% | 64.8% | 390/390 |
| Quartets | 16 | 0 | 0 | — | — | 41.9% | 41.9% | 160/160 |
| Schubert | 20 | 0 | 0 | — | — | 52.7% | 52.7% | 200/200 |

The board columns use an independently timed beat or score quarter note at ±70 ms. Only the two archival performances and 38 of the Bach performances have independent bar targets. The project rows use separate diagnostic targets. Of 98 actual recordings, 0 changed bar starts and 0 changed courses. No independently timed recording gained downbeat accuracy. I kept the released phase rule. [Transfer design](scripts/research/phase/TRANSFER.md) · [All comparisons](reports/phase/transfer.json).

### Ten genres with human timing references

The GTZAN check uses public, held-out MD-BeatThis run 1 activations and the independently marked beat positions. No recordings were obtained. This isolates the JavaScript decoder. It cannot measure the browser frontend, the shipped small0 weights, hybrid pulse selection, terrain or physics.

| Output | Clips | Beat F1 | Downbeat F1 | Modal grouping |
| --- | --- | --- | --- | --- |
| Published output | 999 | 90.1% | 78.2% | 901/993 |
| Local peaks | 999 | 89.7% | 77.8% | 901/993 |
| Sundrift evidence decoder | 999 | 89.7% | 77.8% | 899/993 |

| Genre | Clips | Beat F1 | Downbeat F1 | Modal grouping |
| --- | --- | --- | --- | --- |
| blues | 100 | 86.2% | 67.8% | 84/100 |
| classical | 100 | 69.9% | 53.5% | 54/100 |
| country | 100 | 95.9% | 94.2% | 96/100 |
| disco | 100 | 93.8% | 90.3% | 98/100 |
| hiphop | 100 | 94.3% | 86.1% | 100/100 |
| jazz | 100 | 88.0% | 75.2% | 79/94 |
| metal | 100 | 89.1% | 78.5% | 97/100 |
| pop | 100 | 95.7% | 94.0% | 99/100 |
| reggae | 99 | 92.3% | 65.8% | 95/99 |
| rock | 100 | 91.9% | 81.7% | 97/100 |

The local decoder is slightly below the authors’ released output. Grouping is the modal number of pulses per bar on clips with usable bar positions. These labels do not resolve a written denominator. [Counts, macro scores and five-second sensitivity](reports/activations.json).

#### How much of the grouping score comes from four-pulse music?

Four pulses dominate 930 of 993 clips. A constant guess of four beats the isolated decoder on overall grouping accuracy. Giving each group size equal weight changes that comparison from 25.0% to 50.0%. Only 2 clips have a five-pulse majority.

| Method | Correct clips | Clip accuracy | Balanced recall | 2 pulses | 3 pulses | 4 pulses | 5 pulses |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Always guess four | 930/993 | 93.7% | 25.0% | 0/7 | 0/54 | 930/930 | 0/2 |
| Published output | 901/993 | 90.7% | 50.1% | 2/7 | 43/54 | 856/930 | 0/2 |
| Local peaks | 901/993 | 90.7% | 50.1% | 2/7 | 43/54 | 856/930 | 0/2 |
| Sundrift evidence decoder | 899/993 | 90.5% | 50.0% | 2/7 | 43/54 | 854/930 | 0/2 |

This additional audit uses the same held-out model outputs. Each complete measure begins and ends on independently annotated bar lines. The grid requires every annotated beat including both endpoints to match consecutive predicted beats within 70 ms. Bar edges must map to consecutive predicted bar lines within the same tolerance. A complete match requires both.

| Pulses | Measures | Grid | Bar edges | Both | Both % | Published % |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | 182 | 77 | 50 | 7 | 3.8% | 3.8% |
| 3 | 928 | 610 | 581 | 551 | 59.4% | 60.7% |
| 4 | 13019 | 10614 | 9522 | 9337 | 71.7% | 72.1% |
| 5 | 34 | 20 | 0 | 0 | 0.0% | 0.0% |
| All | 14163 | 11321 | 10153 | 9895 | 69.9% | 70.3% |

Of 47 changes in group length across 15 clips, 19 shared bar lines were detected. 0 changes had two completely correct measures, one on either side. An annotated change of group size can be an individual irregular bar. No seven-pulse measure occurs in this set. These tests evaluate the published activations and their decoder. The full game also uses acoustic attacks and recurring harmony to choose meter.

#### How much do two human meter references agree?

Meter2800 assigns a single class to each clip by listening. GTZAN Rhythm supplies positions within each bar. We counted the most frequent group size in the latter source. Of 911 shared identifiers, 1 lacked a timing file and 5 more lacked a full measure. The two human references agree numerically on 872 of 905 clips. Neither supplies a common written denominator.

| Output compared to Meter2800 | Matches | Balanced recall | 3 | 4 | 5 | 7 | Allow 6 and 2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Human pulse groups | 872/905 | 48.6% | 38/54 | 832/841 | 2/8 | 0/2 | 874 |
| Always four | 841/905 | 25.0% | 0/54 | 841/841 | 0/8 | 0/2 | 841 |
| Published output | 867/905 | 47.0% | 49/54 | 818/841 | 0/8 | 0/2 | 885 |
| Local peaks | 867/905 | 47.0% | 49/54 | 818/841 | 0/8 | 0/2 | 885 |
| Sundrift evidence decoder | 865/905 | 46.9% | 49/54 | 816/841 | 0/8 | 0/2 | 884 |

Of the 10 examples labeled five or seven by Meter2800, 8 have a most frequent count of four in the other annotation. The isolated Sundrift decoder matches 0 of these 10 labels. The final column allows a group of six for class three and two for class four. Balanced recall weights each class equally.

| Human references | Clips | Decoder matches pulse count | Matches class | Beat F1 | Downbeat F1 |
| --- | --- | --- | --- | --- | --- |
| Same count | 872 | 846 | 846 | 92.5% | 81.7% |
| Different count | 33 | 7 | 19 | 65.3% | 48.9% |

Timing F1 still uses the original human timestamps. A difference in the two counts can reflect meter interpretation, pulse level or annotation error. The second study has no beat times. The recorded music was unavailable for this comparison. [Method](scripts/research/meter/PROTOCOL.md) · [Totals by label](reports/meter/cross.json).

### Six new recordings with human meter classifications

Six additional 30-second excerpts have independent Meter2800 labels. Each public-domain MP3 ran through the complete browser pipeline from the first audio sample, including course construction and ten riding strategies. These cases are separate from the 98 longer and project recordings. The annotations cover meter class only. They provide no reference timestamps, written denominators or section boundaries.

| ID | Artist | FMA genre | Label | Old meter | Live meter | Old group | Live group | Live time |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 011396 | Daniel Veesey | Classical | 3 | Free | 3/4 | — | 3 | 56.8% |
| 011737 | Free Tim | Classical | 3 | 6/8 | 3/4 | 6 | 3 | 98.5% |
| 015488 | Veena Kinhal | International | 5 | 4/4 | 4/4 | 4 | 4 | 0.0% |
| 021999 | Katapulto | Pop | 3 | 6/8 | 6/8 | 6 | 6 | 0.0% |
| 133431 | TRG Banks | Instrumental | 3 | 12/8 | 6/8 | 12 | 6 | 0.0% |
| 143239 | TRG Banks | Instrumental | 3 | 4/4 | 2/4 | 4 | 2 | 0.0% |

| System | Numerator | Balanced recall | Relaxed | Time | Group | Relaxed group |
| --- | --- | --- | --- | --- | --- | --- |
| Previous release | 0/6 | 0.0% | 2 | 0.0% | 0/6 | 2 |
| Live game | 2/6 | 20.0% | 4 | 25.9% | 2/6 | 4 |

The label is compared separately with the predicted numerator and the most frequent number of pulses between consecutive bar starts. Duration coverage counts pickup and uncertain time in the denominator. The relaxed columns also allow a six for a three. Free timing earns no match. A constant three gets 5 of 6 right. With one five-count example and two tracks by one artist this sample cannot rank systems by genre.

For Veena Kinhal’s performance, Meter2800 says five. Sreeni Rajarao, the composer’s son, identifies the piece and performance as Ādi tāḷa, an eight-count cycle. Both releases report 4/4. The table keeps the published five as the target and counts both as misses. A four-pulse group is insufficient evidence for the eight-count cycle or its internal divisions. [Performance identification](https://www.rasikas.org/forums/viewtopic.php?p=112800) · [Carnatic rhythm and tāḷa](https://mtg.github.io/IAM-tutorial-ismir22/indian_art_music/carnatic-music.html).

| System | Finished | Dives/min | Clean | Missed | Within 70 ms | Median ms | Limited | Retried | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 60/60 | 32.0 | 89 | 0 | 1/90 | -166.23 | 13/96 | 0 | 0 |
| Live game | 60/60 | 16.7 | 44 | 0 | 45/45 | -0.56 | 17/51 | 0 | 0 |

Crest timing compares actual simulated horizontal crossings with the game’s own schedule. Input counts and contacts use the reference rider. Completion includes all ten policies. No beat F1 can be inferred from these measurements.

[Selection before measurement](scripts/research/meter/REAL.md) · [Per-clip measurements](reports/meter/recorded.json).

#### Do the other approaches count the same number of pulses?

Each value is the most common number of detected pulses per complete measure. A dash means insufficient bar positions. Beat This! supplies beats and bar starts. All-In-One’s standard metrical step supports three or four. The adapted bar-pointer model explicitly predicted 5/8, 3/4, 2/4, 3/4, 2/4, 3/4 in table order. The original paper used different fitted weights.

| ID | Class | Previous | Small | Full | All-In-One | Bar pointer | Live |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 011396 | 3 | — | 3 | 3 | 4 | 5 | 3 |
| 011737 | 3 | 6 | 3 | 3 | — | 3 | 3 |
| 015488 | 5 | 4 | 4 | 4 | 4 | 2 | 4 |
| 021999 | 3 | 6 | 6 | 6 | 3 | 3 | 6 |
| 133431 | 3 | 12 | 3 | 3 | 3 | 2 | 6 |
| 143239 | 3 | 4 | 3 | 5 | 3 | 3 | 2 |
| Exact matches |  | 0 | 4 | 3 | 3 | 3 | 2 |
| Allow 6 for 3 |  | 2 | 5 | 4 | 3 | 3 | 4 |

[Method](scripts/research/meter/MODELS.md) · [Per-clip results](reports/meter/models.json).

### Formal sections from independent jazz harmonic features

The component check uses 113 JAAH chroma tracks and 676 independently marked internal part starts. Both methods run on the same centre-corrected frames with the same time origin. Only structure candidates are tested here. Most proposed changes are not major form boundaries.

| Proposal method | Candidates | Hits ±0.5 s | Precision | Recall | F1 | F1 ±3 s |
| --- | --- | --- | --- | --- | --- | --- |
| Local novelty | 1596 | 80 | 5.0% | 11.8% | 7.0% | 23.6% |
| Novelty + recurrence | 2087 | 123 | 5.9% | 18.2% | 8.9% | 28.7% |

Harmonic recurrence finds more boundaries and overproduces candidates. Full Sundrift also uses rhythm, energy, timbre and longer-term phrasing. Do not equate this isolated test with its accuracy. [Per-track results](reports/chroma.json).

### Structural recognition on the McGill Billboard data

Independent human form labels and CC0 chromagrams provide a second test of the harmonic component. Chart entries can repeat recordings. The distinct set uses one row per unique input matrix. The comparison uses the original timestamps and the same frozen code as the JAAH check.

| Sample | Songs¹ | Changes | Proposed | Precision² | Recall² | F1 ±0.5 s | F1 ±3 s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chart entries | 890 | 7814 | 17214 | 10.2% | 22.6% | 13.2% → 14.1% | 35.9% → 38.7% |
| Distinct inputs | 740 | 6479 | 14320 | 10.3% | 22.8% | 13.4% → 14.2% | 35.8% → 38.6% |
| 1950s | 21 | 139 | 295 | 11.9% | 25.2% | 8.7% → 16.1% | 33.2% → 41.9% |
| 1960s | 216 | 1622 | 3328 | 11.2% | 23.0% | 14.0% → 15.1% | 35.6% → 40.4% |
| 1970s | 260 | 2218 | 5237 | 9.5% | 22.4% | 13.6% → 13.3% | 34.0% → 35.9% |
| 1980s | 213 | 2208 | 4798 | 10.2% | 22.2% | 12.6% → 14.0% | 37.2% → 39.5% |
| 1990s | 30 | 292 | 662 | 12.4% | 28.1% | 15.4% → 17.2% | 42.1% → 41.5% |

¹ The first row counts every chart entry. ² Proposal counts, precision and recall refer to the combined detector at ±0.5 s. Arrows compare novelty alone with novelty plus repetition. The 1970s subset worsened at strict tolerance. This test precedes the separate learned detector experiment below. [Raw results and sensitivity analysis](reports/billboard.json).

### Testing a more selective boundary detector

After examining the published-feature baseline I froze a new experiment. I split the 740 unique Billboard inputs by artist credit, then fitted a small temporal convolutional network on 510 and selected its checkpoint and threshold on 119. The remaining 111 inputs from 68 separate artist groups were reserved for evaluation. The model receives changes in tonal similarity and repetition at multiple time scales. It has no access to the underlying recording, title or artist. No JAAH or Sundrift recording entered training or checkpoint selection.

| Evaluation | Component | Proposed | Reference | Precision | Recall | F1 ±0.5 s | F1 ±3 s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Billboard test artists | Local novelty | 1529 | 894 | 8.4% | 14.4% | 10.6% | 31.5% |
| Billboard test artists | Novelty + recurrence | 2106 | 894 | 9.5% | 22.4% | 13.3% | 36.3% |
| Billboard test artists | Temporal detector | 893 | 894 | 35.8% | 35.8% | 35.8% | 57.1% |
| JAAH transfer | Local novelty | 1596 | 676 | 5.0% | 11.8% | 7.0% | 23.6% |
| JAAH transfer | Novelty + recurrence | 2087 | 676 | 5.9% | 18.2% | 8.9% | 28.7% |
| JAAH transfer | Temporal detector | 930 | 676 | 18.3% | 25.1% | 21.2% | 41.7% |

The 95% paired bootstrap interval for the change in micro F1 versus novelty plus recurrence was 18.1 to 27.6 percentage points at ±0.5 s and 16.4 to 26.0 at ±3 s. Samples resampled whole artist groups. JAAH is a separate transfer test. [Protocol](scripts/research/structure/PROTOCOL.md) · [Evaluation](reports/detector/test.json).

#### Transfer to the browser’s waveform features

This separate check substitutes chromagrams from the actual waveform analyzer for the published music descriptors. It tests the proposal stage without the other signals used by gameplay. It measures the risk of taking a model trained with a different feature extractor into production.

| Set | Local novelty | Combined | Temporal | Temporal ±3 s | Temporal count | Reference count |
| --- | --- | --- | --- | --- | --- | --- |
| Development six | 11.4% | 20.5% | 31.3% | 56.3% | 16 | 16 |
| Diagnostic five | 14.8% | 21.1% | 26.1% | 52.2% | 7 | 16 |
| Archival jazz | 9.5% | 8.0% | 28.6% | 85.7% | 11 | 10 |

See [waveform comparison](reports/detector/waveform.json) and the deployment decision in [RESEARCH.md](RESEARCH.md).

#### How the detector affects a playable course

The same frozen temporal network was tried in two roles. The first promoted accepted changes inside sustained passages to sections. The second allowed them to strengthen a possible internal phrase. Both required a confident nearby bar, left eight seconds between cues and preserved the energy rules for launches. The latter is a follow-up test after observing the first result.

| Role | Proposals used¹ | Sections² | F1 ±0.5 s | F1 ±3 s | Actual event hits | Courses with different crests | Dives/min | Clean | Finished | Fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First hybrid | 0 | 32 | 90.6% | 96.9% | 32/39 | 0 | 16.2 | 348/348 | 210/210 | 0 |
| Extra sections | 10 | 37 | 84.1% | 89.9% | 32/39 | 1 | 16.2 | 348/348 | 210/210 | 0 |
| Phrase candidates | 10 | 32 | 90.6% | 96.9% | 32/39 | 0 | 16.2 | 348/348 | 210/210 | 0 |

¹ Accepted harmonic cues, crest changes and ride outcomes count all 21 tracks. ² Sections, F1 and event matches use the 11 diagnostic tracks. Actual event hits are matched one-to-one within 150 ms against 39 marked events.

| Role on 1917 jazz | Form as section | Form as phrase | Form at board | On beat | On bar | Crests | Inputs/min | Clean | Adjusted waves | Retries |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First hybrid | 0/10 | 2/10 | 3/10 | 98.2% | 83.9% | 57 | 17.3 | 54/54 | 17 | 0 |
| Extra sections | 2/10 | 4/10 | 4/10 | 98.1% | 77.4% | 54 | 16.4 | 51/51 | 17 | 0 |
| Phrase candidates | 0/10 | 4/10 | 5/10 | 98.1% | 73.1% | 53 | 16.1 | 50/50 | 17 | 0 |

Form as a section or phrase counts hits at ±0.5 s. Board passage uses ±150 ms for form and bar, ±70 ms for beats. The extra sections introduced false boundaries. The selected phrase role preserved the diagnostic cue and launch results. It produced more crossings on formal changes in this jazz performance, but fewer crossings on a downbeat. The 1917 example informed this choice. [Decision rule](scripts/research/structure/ROLE.md) · [All three results](reports/detector/roles.json).

## Diagnostic recordings and model comparisons

The eleven original instrumentals have separate references prepared outside the game using madmom, spectrum and onset inspection, listening and AI review. They are **not human ground truth**. Six were used in development. Five were held out for the previous release, then investigated during the redesign. Both sets are now diagnostic. Their first-run records and the unchanged labels remain in tests/.

### Timing, meter, structure and detected events

| Set | System | Beat F1 | Downbeat F1 | Meter | Time correct | Sections ±0.5 s | Sections ±3 s | Typed event F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diagnostic five | Previous release | 70.0% | 44.7% | 3/5 | 46.7% | 62.1% | 89.7% | 50.0% |
| Diagnostic five | Quick scan | 80.5% | 64.1% | 3/5 | 59.3% | 58.1% | 96.8% | 51.4% |
| Diagnostic five | Hybrid | 96.3% | 96.8% | 5/5 | 95.3% | 83.9% | 96.8% | 68.6% |
| Development six | Previous release | 99.2% | 98.0% | 6/6 | 99.7% | 97.0% | 97.0% | 97.6% |
| Development six | Quick scan | 99.2% | 98.0% | 6/6 | 99.7% | 97.0% | 97.0% | 92.7% |
| Development six | Hybrid | 99.3% | 98.7% | 6/6 | 99.8% | 97.0% | 97.0% | 92.7% |

Time correct is the duration of correctly labeled bars divided by annotated time. Uncovered pickups remain in the denominator. The old and current figures below always use the same reference for each recording.

| Recording | Genre | Truth | Old → new meter | Beat F1 | Downbeat F1 | Section F1 ±0.5 s | Typed events F1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| crossing | Jazz quintet | 5/4 | 5/4 → 5/4 | 99.6% → 99.6% | 100.0% → 100.0% | 100.0% → 100.0% | 100.0% → 100.0% |
| current | Chamber orchestra | 4/4 | 4/4 → 4/4 | 100.0% → 100.0% | 100.0% → 100.0% | 100.0% → 100.0% | 100.0% → 100.0% |
| foundry | Rock | 4/4 | 4/4 → 4/4 | 97.9% → 98.8% | 96.7% → 100.0% | 100.0% → 100.0% | 100.0% → 100.0% |
| haze | Pop | 4/4 | 4/4 → 4/4 | 99.4% → 99.4% | 97.8% → 97.8% | 100.0% → 100.0% | 100.0% → 100.0% |
| ion | Techno | 4/4 | 4/4 → 4/4 | 100.0% → 100.0% | 98.1% → 98.1% | 100.0% → 100.0% | 100.0% → 100.0% |
| lantern | Acoustic waltz | 3/4 | 3/4 → 3/4 | 98.2% → 98.2% | 96.4% → 96.4% | 85.7% → 85.7% | 85.7% → 57.1% |
| azul | Afro-Cuban jazz | 4/4 | 4/4 → 4/4 | 72.5% → 72.5% | 0.0% → 76.2% | 40.0% → 66.7% | 0.0% → 50.0% |
| canopy | Orchestral waltz | 3/4 | 2/4 → 3/4 | 21.0% → 100.0% | 2.8% → 100.0% | 100.0% → 100.0% | 85.7% → 85.7% |
| clay | Acoustic jig | 6/8 | 4/4 → 6/8 | 98.5% → 100.0% | 66.7% → 100.0% | 66.7% → 66.7% | 57.1% → 57.1% |
| ember | Melodic metal | 4/4 | 4/4 → 4/4 | 100.0% → 100.0% | 100.0% → 100.0% | 28.6% → 85.7% | 28.6% → 57.1% |
| parallax | Asymmetric electronica | 7/8 | 7/8 → 7/8 | 63.1% → 99.7% | 38.5% → 98.0% | 80.0% → 100.0% | 80.0% → 100.0% |

### The three timing failures

- **Orchestral and 7/8 omissions.** 236 of 260 missing beats (90.8%) came from Canopy and Parallax. A bass-led clock heard about 61 broad pulses per minute in the waltz and discarded subdivisions. In the 7/8 track, seven 0.28 s pulses and two 0.98 s groups both span about 1.96 s. An accent change moved the estimator to the slower pulse. Local neural evidence now competes with the mathematical path. A common subdivision is retained when supported on both sides of the change. Missed beats on these two tracks fell from 236 to 0.

- **Jazz downbeat phase.** The pulse was plausible, but syncopated bass accents displaced the start of the bar. The new meter path weighs simultaneous rises in several bands and consistent neural bar evidence. Azul matched 0/21 before and 16/21 after. 5 still went unmatched.

- **Early crossings.** A constant forward term in the old horizontal controller survived the position correction. It created a stable lead, even on a perfectly timed chart. The replacement compares the board against the preceding fixed step, lets player momentum act between waves and increases position feedback near a moving crest. It does not delay the music or shift the reference labels.

### Actual crossings on the diagnostic five

| System | Early | Measured | Signed median | Median absolute | p95 absolute | Maximum absolute | Missing |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 132 | 132 | -175.40 | 175.40 | 237.97 | 268.55 | 0 |
| Quick scan | 63 | 67 | -0.48 | 0.48 | 1.78 | 5.45 | 0 |
| Hybrid | 62 | 67 | -0.45 | 0.47 | 1.55 | 2.11 | 0 |

All errors in this table are milliseconds. Negative means early. A sub-millisecond negative value still counts as early. Crossing times use signed separation between board and moving crest before and after the frame. The first crest at t = 0 is excluded. No nearest-crest reassignment is allowed.

### Same recordings, alternative estimators

| Set | Method | Beat F1 | Downbeat F1 | Pulse grouping | Sections ±0.5 s | Sections ±3 s | Trimmed ±0.5 s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Five | Previous release | 70.0% | 44.7% | 2/5 | 62.1% | 89.7% | 62.1% |
| Five | Beat This! small0 | 79.6% | 71.8% | 4/5 | — | — | — |
| Five | Beat This! final0 | 80.5% | 71.1% | 4/5 | — | — | — |
| Five | All-In-One ensemble | 68.2% | 43.4% | 3/5 | 32.3% | 45.2% | 43.5% |
| Five | Odd-meter bar pointer¹ | 83.4% | 51.9% | 1/5 | — | — | — |
| Five | Hybrid | 96.3% | 96.8% | 5/5 | 83.9% | 96.8% | 83.9% |
| Six | Previous release | 99.2% | 98.0% | 6/6 | 97.0% | 97.0% | 97.0% |
| Six | Beat This! small0 | 86.6% | 80.7% | 4/6 | — | — | — |
| Six | Beat This! final0 | 90.4% | 81.7% | 4/6 | — | — | — |
| Six | All-In-One ensemble | 66.1% | 71.5% | 4/6 | 23.5% | 35.3% | 32.0% |
| Six | Odd-meter bar pointer¹ | 60.7% | 30.0% | 1/6 | — | — | — |
| Six | Hybrid | 99.3% | 98.7% | 6/6 | 97.0% | 97.0% | 97.0% |

¹ A song-adapted implementation of the bar-pointer method in Tracking the Odd. Its observation model differs from the original fitted model. The two Beat This! checkpoints and All-In-One ran their released weights offline. A dash means that the method supplies no corresponding output. Trimmed scores omit boundaries within 0.5 s of track edges. This helps separate All-In-One silence labels from arrangement changes.

Modal grouping counts the most frequent number of pulses between downbeats. The 6/8 jig has two dotted pulses and the 7/8 example has seven units. Correct grouping alone does not establish meter or phase. See [research notes](RESEARCH.md) and [model outputs](reports/models.json).

### Independently marked events versus scheduled and actual play

| Set | Version | Typed hits ±250 ms | Crests ±150 ms | Rider ±150 ms | Launch / arrival | Launch clock |
| --- | --- | --- | --- | --- | --- | --- |
| Five | Previous release | 8/19 | 10/19 | 5/19 | 2/13 | 3/3 |
| Five | Quick scan | 9/19 | 8/19 | 8/19 | 2/13 | 3/3 |
| Five | Hybrid | 12/19 | 14/19 | 14/19 | 2/13 | 2/2 |
| Six | Previous release | 20/20 | 19/20 | 9/20 | 7/15 | 7/7 |
| Six | Quick scan | 19/20 | 18/20 | 18/20 | 5/15 | 6/6 |
| Six | Hybrid | 19/20 | 18/20 | 18/20 | 5/15 | 6/6 |

The typed column requires a matching arrival or release. The crest and rider columns count any reference event with a corresponding crest or actual crossing. The fourth count measures triggered dramatic launches against marked arrivals. It intentionally has lower coverage. Launch clock checks the actual physics event against its own scheduled lift within one 120 Hz step. On the development six, typed event F1 moved from 97.6% to 92.7%.

## Riding the generated courses

The main playability set contains the six bundled songs, four varied recordings used for stress cases, and the eleven labeled instrumentals. All 1374.3 s are included. Physics integrates at 120 Hz with inputs sampled at 60 Hz. Each controller must reach the end with finite state, forward motion and no terrain escape.

| Version | Crests¹ | Median gap | Dives/min | Held time | Clean / scored | Near crest² | Lifts | Clock median | Max \|error\| |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 728 | 1.91 s | 31.30 | 40.4% | 677/677 | 0/677 | 28 | -165.36 ms | 295.44 ms |
| Quick scan | 392 | 3.51 s | 16.15 | 42.4% | 347/347 | 0/347 | 23 | -0.53 ms | 5.45 ms |
| Hybrid | 392 | 3.53 s | 16.20 | 42.4% | 348/348 | 0/348 | 22 | -0.53 ms | 3.13 ms |

¹ Includes one starting crest per song. ² Within the nearest 18% of the adjacent face on either side of the crest, measured at first contact following more than 210 ms in the air. Crossing a crest in flight and landing on its tip are different events.

### Input sensitivity

| Controller | Finished | Dives/min | Held time | Boost attempts/min | Smooth¹ | Miss | Near crest | Contact phase² | p95 \|error\| | Crossings ±70 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| apex | 21/21 | 16.2 | 42.4% | 0.0 | 348 | 0 | 0/348 | 40.9% | 1.80 ms | 371/371 |
| early | 21/21 | 17.6 | 55.1% | 0.0 | 349 | 0 | 0/349 | 28.1% | 1.84 ms | 371/371 |
| late | 21/21 | 16.1 | 28.5% | 0.0 | 348 | 0 | 0/348 | 63.0% | 1.60 ms | 371/371 |
| boost | 21/21 | 16.2 | 41.3% | 17.1 | 348 | 0 | 0/348 | 42.3% | 2.84 ms | 371/371 |
| clock | 21/21 | 17.1 | 51.1% | 0.0 | 348 | 0 | 0/348 | 35.6% | 1.60 ms | 371/371 |
| alternate | 21/21 | 14.1 | 15.1% | 0.0 | 173 | 71 | 15/346 | 50.7% | 3.23 ms | 371/371 |
| relaxed | 21/21 | 16.2 | 25.7% | 0.0 | 347 | 1 | 3/348 | 58.1% | 1.61 ms | 371/371 |
| random | 21/21 | 74.1 | 52.4% | 80.6 | 326 | 17 | 26/343 | 34.0% | 5.39 ms | 371/371 |
| held | 21/21 | 0.9 | 100.0% | 0.0 | 0 | 0 | 0/22 | 31.5% | 6.49 ms | 371/371 |
| idle | 21/21 | 0.0 | 0.0% | 0.0 | 0 | 0 | 1/343 | 74.5% | 3.82 ms | 371/371 |

¹ Smooth includes perfect landings. Contacts that never engaged the scoring controls are excluded from both scored categories. ² Median location on the downhill face. Negative positions are on the uphill side. The idle and held controllers finish the song. Their respective scores across this set are 0 and 0.

The early and late controllers dive at vertical speeds below +4 and −5 m/s. Relaxed uses a steeper ground threshold and −4 m/s in flight. Alternate skips landing opportunities. Clock follows the scheduled face. Random toggles at seeded intervals and tries boosts. Boost attempts use the actual rhythm and recharge logic.

### Per recording

| Track | Crests old → new | Dives/min old → new | Launches | Perfect | Smooth¹ | Miss | Signed median ms | Max \|ms\| | Adjusted waves |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| afterglow | 56 → 28 | 31.4 → 15.4 | 1 | 24 | 26 | 0 | -0.28 | 1.14 | 3 |
| iron-tide | 49 → 35 | 29.1 → 20.6 | 1 | 27 | 33 | 0 | -1.48 | 2.35 | 3 |
| neon-current | 48 → 24 | 31.7 → 14.5 | 2 | 17 | 21 | 0 | -0.32 | 2.06 | 7 |
| paper-skies | 50 → 29 | 29.3 → 16.5 | 3 | 13 | 25 | 0 | -0.80 | 2.13 | 11 |
| void-signal | 56 → 28 | 34.9 → 16.8 | 1 | 19 | 26 | 0 | -0.49 | 2.39 | 6 |
| wild-horizon | 47 → 25 | 27.1 → 14.1 | 1 | 18 | 23 | 0 | +0.06 | 1.70 | 20 |
| acoustic | 33 → 16 | 36.0 → 15.3 | 2 | 5 | 13 | 0 | -0.80 | 1.58 | 3 |
| complex | 29 → 15 | 30.0 → 15.0 | 1 | 12 | 13 | 0 | -0.21 | 1.16 | 2 |
| irregular | 27 → 15 | 30.0 → 16.2 | 1 | 7 | 13 | 0 | -0.57 | 2.55 | 3 |
| orchestral | 35 → 18 | 31.4 → 15.7 | 1 | 10 | 16 | 0 | -0.60 | 1.49 | 6 |
| crossing | 25 → 12 | 27.6 → 13.2 | 1 | 10 | 10 | 0 | -0.14 | 1.31 | 6 |
| current | 28 → 15 | 29.5 → 15.3 | 1 | 5 | 13 | 0 | -0.57 | 1.52 | 7 |
| foundry | 29 → 15 | 35.5 → 17.1 | 1 | 13 | 13 | 0 | -0.70 | 1.90 | 2 |
| haze | 23 → 16 | 25.4 → 17.3 | 1 | 9 | 14 | 0 | -0.87 | 1.79 | 5 |
| ion | 26 → 13 | 31.3 → 16.3 | 0 | 11 | 12 | 0 | -0.39 | 0.79 | 1 |
| lantern | 30 → 16 | 38.8 → 17.5 | 2 | 8 | 13 | 0 | -1.48 | 3.13 | 8 |
| azul | 24 → 14 | 30.0 → 16.3 | 1 | 6 | 11 | 0 | -0.52 | 1.81 | 3 |
| canopy | 30 → 17 | 32.1 → 18.2 | 0 | 6 | 16 | 0 | -1.17 | 2.11 | 7 |
| clay | 25 → 14 | 33.2 → 17.9 | 0 | 6 | 13 | 0 | -0.54 | 0.96 | 2 |
| ember | 31 → 14 | 35.8 → 16.2 | 0 | 10 | 13 | 0 | -0.27 | 0.50 | 4 |
| parallax | 27 → 13 | 32.4 → 14.4 | 1 | 8 | 11 | 0 | -0.30 | 1.14 | 5 |

### How much time is there between presses?

I reran both browser applications’ production audio and riding code with the six bundled songs on the library path and the other 15 files on the import path. The cold run in the main report analyzes every file as an import. In this experiment a matching replay requires equal total points, clean landings, perfect ratings and misses with the original input times.

| System | Same crests | Matching replay | Gap p05 (s) | Median gap (s) | Median hold (s) | Gaps under 1.5 s |
| --- | --- | --- | --- | --- | --- | --- |
| Previous release | 21/21 | 21/21 | 1.47 | 1.90 | 0.77 | 42/696 |
| Hybrid | 21/21 | 21/21 | 2.87 | 3.67 | 1.52 | 0/350 |

The same reference actions were then shifted in time, randomly displaced or thinned out without reacting to the new trajectory. Ratios compare points to that version’s own unchanged controls. No boosts. The previous and revised courses have different numbers of available points. The two variation rows average four fixed seeds.

| Input change | Dives/min old → new | Points old → new | Clean old → new | Miss old → new | Near a crest old → new | New crossings ±70 ms |
| --- | --- | --- | --- | --- | --- | --- |
| Original controls | 31.3 → 16.2 | 100.0% → 100.0% | 677 → 348 | 0 → 0 | 0 → 0 | 371/371 |
| 300 ms early | 31.3 → 16.2 | 6.1% → 77.0% | 91 → 349 | 265 → 0 | 126 → 1 | 371/371 |
| 150 ms early | 31.3 → 16.2 | 91.1% → 88.6% | 677 → 349 | 0 → 0 | 88 → 0 | 371/371 |
| 150 ms late | 31.2 → 16.2 | 103.6% → 102.2% | 676 → 348 | 0 → 0 | 0 → 0 | 371/371 |
| 300 ms late | 31.2 → 16.2 | 108.4% → 102.1% | 674 → 348 | 0 → 0 | 3 → 0 | 371/371 |
| ±70 ms variation | 31.3 → 16.2 | 100.4% → 99.0% | 677 → 348 | 0 → 0 | 2 → 0 | 371/371 |
| 150 ms late ±70 ms | 31.2 → 16.2 | 103.3% → 102.2% | 676 → 348 | 0 → 0 | 0 → 0 | 371/371 |
| Keep 4 in 5 | 25.4 → 13.5 | 80.3% → 91.1% | 611 → 340 | 44 → 1 | 123 → 2 | 371/371 |
| Keep 2 in 3 | 21.1 → 11.2 | 74.6% → 87.3% | 604 → 342 | 43 → 0 | 169 → 4 | 371/371 |
| Keep 1 in 2 | 15.8 → 8.3 | 57.6% → 81.7% | 536 → 338 | 70 → 1 | 225 → 5 | 371/371 |
| Keep 1 in 3 | 10.7 → 5.7 | 21.8% → 26.9% | 295 → 223 | 92 → 48 | 102 → 2 | 371/371 |
| Keep 1 in 4 | 8.1 → 4.5 | 10.4% → 15.7% | 205 → 174 | 92 → 53 | 60 → 0 | 371/371 |
| No presses | 0.0 → 0.0 | 0.0% → 0.0% | 0 → 0 | 0 → 0 | 0 → 1 | 371/371 |

At zero dives a song can finish without a score. A thinned sequence can leave the next jump poorly prepared. These examples show sensitivity to missing inputs, without finding an optimal minimum or predicting human scores.

### Clock at the first displayed crossing

The same application playback clock and physics ran against a controlled virtual audio device. The device reports an output timestamp 24 ms old, omits it or supplies a stale timestamp 800 ms old. Each value compares the first sampled frame with the board beyond the crest to the scheduled time on the simulated audible clock. The stall case adds 180 ms every 100th frame.

| Synthetic timing | Median old → new | p95 absolute old → new | Within 70 ms old → new | Lifts within 70 ms old → new |
| --- | --- | --- | --- | --- |
| 60 Hz · no queue | -150.80 → +14.21 | 225.91 → 22.00 | 4/707 → 371/371 | 28/28 → 22/22 |
| 60 Hz · 120 ms | -270.80 → +10.87 | 345.91 → 18.67 | 0/707 → 371/371 | 0/28 → 22/22 |
| 60 Hz · 240 ms | -390.80 → +7.54 | 465.91 → 15.33 | 0/707 → 371/371 | 0/28 → 22/22 |
| 30 Hz · 120 ms | -264.13 → +20.07 | 338.61 → 34.14 | 0/707 → 371/371 | 0/28 → 22/22 |
| 60 Hz · 120 ms + stalls | -265.53 → +12.00 | 350.47 → 102.23 | 5/707 → 349/371 | 1/28 → 22/22 |
| 60 Hz · 120 ms, no stamp | -270.80 → -105.79 | 345.91 → 112.66 | 0/707 → 0/371 | 0/28 → 0/22 |
| 60 Hz · 120 ms, stale stamp | -270.80 → -105.79 | 345.91 → 112.66 | 0/707 → 0/371 | 0/28 → 0/22 |

Times are milliseconds. Simulation step crossings can be closer than the first frame showing them. In this initial test a missing or stale timestamp left the game using the graph clock. The board could appear early by the audio queue length. These are engineering simulations. Physical speaker delay, browser timestamp error, compositor latency and device frame rates remain unmeasured. [Protocol](scripts/research/input/PROTOCOL.md) · [Results](reports/input.json).

### What the browsers reported

A second test ran an actual Web Audio context with a silent source on an isolated Linux virtual output. Each row represents one run. The game requests interactive mode. Playback is a comparison. The graph gap is the median difference between the context clock and the estimated output time after the same validity checks used in the original hybrid. Times are milliseconds.

| Engine | Request | Sample rate | Accepted stamps | Base latency | Output latency | Stamp age | Graph gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.79 | interactive | 44100 | 163/165 | 11.61 | 32.00 | 8.20 | 33.29 |
| chromium 156.0.8078.79 | playback | 44100 | 165/166 | 23.22 | 64.00 | 10.40 | 77.80 |
| firefox 153.0 | interactive | 48000 | 169/169 | 0.00 | 62.50 | 62.50 | 0.00 |
| firefox 153.0 | playback | 48000 | 188/188 | 0.00 | 62.50 | 62.50 | 0.00 |
| webkit 26.5 | interactive | 44100 | 0/203 | 2.90 | 0.00 | -3137.00 | — |
| webkit 26.5 | playback | 44100 | 0/205 | 2.90 | 0.00 | -3164.00 | — |

These APIs can disagree. Firefox reported a nonzero output latency and no median gap. WebKit returned times far enough in the future to trip the validity check. In that case the initial hybrid used the graph clock. A shared correction for all engines would have no basis in these readings. The test did not time a loudspeaker. [Clock observations](reports/clock-probe.json).

### Crossing time against an independent audio output before device adjustment

A second test followed the first 42 seconds of each bundled course at browser animation-frame cadence. Both versions first loaded the complete recording normally. Only the playback buffer was then replaced with brief test signals at the scheduled crest times. A separate 48 kHz consumer timed the signals as they arrived through a private PulseAudio FIFO. The comparison uses the first browser callback at or beyond each crest. Negative means early. All times are milliseconds.

| Browser | System | Complete tracks | Matched / scheduled | Median | p95 absolute | Within 70 ms | Early | Typical callback interval | Worst p95 interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium | Previous release | 6/6 | 125/125 | -192.28 | 235.28 | 0/125 | 125 | 16.70 | 18.41 |
| chromium | Hybrid | 6/6 | 69/69 | +11.82 | 37.78 | 68/69 | 6 | 16.70 | 18.80 |
| firefox | Previous release | 6/6 | 125/125 | -183.93 | 238.74 | 0/125 | 125 | 17.00 | 19.00 |
| firefox | Hybrid | 6/6 | 69/69 | -32.35 | 41.91 | 69/69 | 69 | 17.00 | 19.00 |
| webkit | Previous release | 6/6 | 125/125 | -240.76 | 298.19 | 0/125 | 125 | 16.00 | 20.00 |
| webkit | Hybrid | 5/6 | 58/69 | -92.48 | 107.52 | 10/58 | 58 | 16.00 | 20.00 |

The test counts missing and surplus signals separately. It scores only complete sequences, with no offset correction. Clock span error compares the 42.5 seconds between the two additional markers with elapsed time at the output. Sample error uses output frame numbers. Stalls include consumer delays longer than five milliseconds. Each diagnostic column reports the worst complete run.

| Browser | System | All signals received / expected | Cold crest times ±1 ms | Clock span error | Sample error | Accumulated stalls | Timer discrepancy¹ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| chromium | Previous release | 137/137 | 6/6 | 234.04 | 234.67 | 725.67 | 0.01 |
| chromium | Hybrid | 81/81 | 6/6 | 447.99 | 448.00 | 965.12 | 0.40 |
| firefox | Previous release | 137/137 | 6/6 | 618.68 | 618.67 | 614.12 | 0.00 |
| firefox | Hybrid | 81/81 | 6/6 | 726.05 | 725.33 | 1180.06 | 0.03 |
| webkit | Previous release | 137/137 | 0/6 | 20.24 | 20.17 | 1302.33 | 0.01 |
| webkit | Hybrid | 80/81 | 5/5 | 39.55 | 323.40 | 1591.72 | 0.03 |

¹ Difference of host real-time and monotonic elapsed time at the separate consumer. A small indicator replaces the 3D scene so software rendering speed does not dominate the clock test. This is a measurement of browser and virtual output behavior on one host. It cannot determine physical sound or display latency, actual GPU performance or a universal device correction. [Procedure](scripts/research/output/PROTOCOL.md) · [Per-crest measurements](reports/output.json).

### Device timing and the optional adjustment

The automatic clock checks whether the browser subtracted the same output latency from both coordinates of its timestamp. Projecting such a pair to the current frame would cancel the reported delay. If a pair is unusable, the game accepts a credible explicit output latency. Otherwise it keeps the graph clock. There are no browser names or device-specific corrections in the game.

Before any song trials, the virtual listener compared separate test clicks with the first callback showing each flash. It applied the negative median to the nearest 5 ms, exactly once per browser. The adjustment stayed fixed for six recordings. Only the player can save a setting in the game. A positive value delays the picture. The listed values belong to this test machine only.

| Engine | Attempts | Incomplete onsets | Complete pairs | Test median | Adjustment | Earlier median | Auto median | Adjusted median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium | 1 | — | 12 | +11.64 | -10.00 | +11.82 | +10.65 | -0.20 |
| firefox | 1 | — | 12 | -4.41 | +5.00 | -32.35 | +7.46 | +7.98 |
| webkit | 2 | 11/12 | 12 | -99.90 | +100.00 | -92.48 | -91.54 | +4.50 |

| Engine | Clock | Complete runs | Matched / scheduled | Median | Absolute p95 | Within 70 ms | Early | Typical callback interval | Worst p95 interval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium | Automatic | 6/6 | 69/69 | +10.65 | 32.37 | 69/69 | 5 | 16.70 | 19.40 |
| chromium | From clicks | 6/6 | 69/69 | -0.20 | 24.51 | 69/69 | 35 | 16.70 | 19.59 |
| firefox | Automatic | 6/6 | 69/69 | +7.46 | 35.25 | 67/69 | 16 | 17.00 | 21.00 |
| firefox | From clicks | 6/6 | 69/69 | +7.98 | 31.28 | 68/69 | 20 | 17.00 | 23.00 |
| webkit | Automatic | 5/6 | 55/69 | -91.54 | 106.37 | 14/55 | 54 | 16.00 | 25.00 |
| webkit | From clicks | 5/6 | 58/69 | +4.50 | 16.85 | 56/58 | 13 | 16.00 | 29.00 |

| Engine | Clock | All onsets | Cold crests ±1 ms | Clock span error | Sample error | Accumulated stalls | Timer discrepancy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| chromium | Automatic | 81/81 | 6/6 | 490.70 | 490.67 | 1575.69 | 0.00 |
| chromium | From clicks | 81/81 | 6/6 | 810.68 | 810.67 | 1387.97 | 0.03 |
| firefox | Automatic | 81/81 | 6/6 | 1212.78 | 1216.00 | 1823.58 | 0.07 |
| firefox | From clicks | 81/81 | 6/6 | 1194.64 | 1194.67 | 2166.43 | 0.03 |
| webkit | Automatic | 80/81 | 5/5 | 31.19 | 474.42 | 2506.45 | 0.00 |
| webkit | From clicks | 77/81 | 5/5 | 40.68 | 40.17 | 2527.84 | 0.00 |

Times are milliseconds. As above, each condition has one playback per recording. A missing or extra onset disqualifies that entire playback for matching. No latency is fitted to any song. The timing goals fixed before the new runs were met. These estimates use an independent software endpoint and a small visual indicator. No listener was asked to tune the game. Actual displays and speakers can behave differently. [Plan](scripts/research/output/sync/PROTOCOL.md) · [Test clicks](scripts/research/output/sync/CALIBRATION.md) · [Full timing results](reports/sync/output.json).

### Scope of the playback update

The original recording studies use their measured game version. During the release check, both builds emitted 6920474 bytes for the unminified browser benchmark. Moving one unchanged 564-byte block of math definitions to the start made the code identical. This includes file analysis, course generation, the simulation and its workers. The last update changes playback and the interface. We did not repeat the full 98-recording study and the six meter excerpts for this update. See the [release notes](scripts/research/output/sync/RELEASE.md) and [code comparison](reports/sync/bundle.json).

### Gameplay footage

The six chapters use the real browser game, with scripted controls and stepped time at 30 frames per second. The score was checked during capture. I replayed every frame against the released implementation, including board height and water contact. The final film was then decoded and compared to the source pictures and Web Audio. These tests check fidelity, without estimating real-world frame rate.

| Chapter | From | Frames replayed | Score | Contact | Dive | Max position error¹ | Audio lag L / R² | Audio correlation L / R | Video offset³ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Synthwave · Afterglow / Sol | 10 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9984 / 0.9983 | 0 |
| Metal · Iron Tide / Kai | 6 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9986 / 0.9987 | 0 |
| Pop · Paper Skies / Nyx | 5 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9995 / 0.9987 | 0 |
| Rock · Wild Horizon / Kai | 2 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9979 / 0.9978 | 0 |
| Techno · Void Signal / Sol | 51 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9999 / 0.9999 | 0 |
| Electro House · Neon Current / Nyx | 10 s | 270 | 270 | 270 | 270 | 0.000000 | 0 / 0 | 0.9890 / 0.9885 | 0 |

¹ Maximum absolute difference in world coordinates or clearance above water. ² Samples at 48 kHz, excluding chapter fades. ³ Best grayscale frame alignment over a ±3-frame search, excluding the added captions. [Checks and chapter metadata](reports/capture.json).

### Matched passage in the comparison film

Both panels follow Sol through seconds 10–19 of Afterglow with the same control strategy. The ribbon shows each press sampled at 60 Hz. The Dive or Glide caption follows the visible game state at 30 Hz. A brief tap entirely between pictures still counts in the ribbon. These are scripted examples, so five presses and two presses describe just this clip.

| Panel | Presses | Frames replayed | Correct captions | Max cursor error (px) | Worst picture MAE¹ | Frame offset |
| --- | --- | --- | --- | --- | --- | --- |
| previous | 5 | 270 | 270 | 0.99 | 0.53 | 0 |
| current | 2 | 270 | 270 | 0.99 | 0.52 | 0 |

¹ Compared with the original 1280 × 720 game captures reduced to 160 × 90 grayscale. Average absolute difference in 8-bit levels for the worst frame. The audio follows the lower panel. Its left and right channel offsets were 0 and 0 samples at 48 kHz. [Film checks](reports/camera.json) · [Control logs](reports/clips).

### Matched launch experiment

Both releases generated their own terrain for 100 identical synthetic musical charts. Pair by chart ID, launch ordinal and controller. The table uses completed flights present in both versions. Every dive policy starts with the same approach, then varies the in-flight response.

| Flight inputs | Pairs | Near crest old → new | Uphill old → new | Middle of face old → new |
| --- | --- | --- | --- | --- |
| Press after 650 ms, hold through contact | 294 | 139 → 0 | 287 → 0 | 0 → 294 |
| Press on descent | 294 | 1 → 0 | 0 → 0 | 293 → 294 |
| Press below −6 m/s | 294 | 0 → 0 | 1 → 0 | 216 → 294 |
| Do not dive in flight | 294 | 0 → 0 | 272 → 0 | 0 → 294 |
| Hold throughout flight | 294 | 0 → 0 | 294 → 0 | 0 → 294 |
| Random flips, p=.13 at 60 Hz | 294 | 127 → 0 | 243 → 0 | 8 → 294 |
| Try on-beat boost after .48 s, otherwise apex | 294 | 0 → 0 | 0 → 0 | 294 → 294 |
| Try after 2.9 s, otherwise apex | 294 | 1 → 0 | 0 → 0 | 293 → 294 |

Middle means 18% to 82% down the descending face. The assisted flight path gives a deliberately broad safe range. Correct dive timing and board angle still affect perfect landings and points. [Launch data](reports/liftoff.json).

## Safety adjustments and sacrificed musical events

A geometry guard limits dimensions while building the first course. Smoothing is a separate retry after a failed simulation. A fallback can suppress dramatic launches. A regular clock can replace unverified wave times. These counts distinguish first-pass decisions from later safety interventions.

| Version | Courses | First-pass guarded | Adjusted waves | Operations | Retried | Smoothing 1 / 2 | Regular clock | Fallback | Dropped lifts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Previous release | 21 | 21 | 167/728 | 237 | 0 | 0 / 0 | 0 | 0 | 0 |
| Quick scan | 21 | 21 | 121/392 | 158 | 0 | 0 / 0 | 0 | 0 | 0 |
| Hybrid | 21 | 21 | 114/392 | 153 | 0 | 0 / 0 | 0 | 0 | 0 |
| Synthetic stress | 3000 | 2626 | 19313/45754 | 23981 | 0 | 0 / 0 | 0 | 0 | 0 |

The hybrid applied 30 pace, 50 width, 37 height-change, 36 slope limits. Multiple limits can affect a single wave.

| Detected landmark | Count | Within 70 ms | 70–320 ms | Farther away | Lost on retry |
| --- | --- | --- | --- | --- | --- |
| bar | 739 | 297 | 5 | 437 | 0 |
| phrase | 251 | 202 | 0 | 49 | 0 |
| arrival | 53 | 52 | 0 | 1 | 0 |
| section | 75 | 74 | 0 | 1 | 0 |
| lift | 22 | 22 | 0 | 0 | 0 |
| release | 29 | 27 | 0 | 2 | 0 |

These are distances from each internally detected landmark to the nearest final crest, so coincident landmarks can share a crest. Independent event scores above require one-to-one matches. Fewer waves leave many bars and shorter phrases without a dedicated crest. They still feed the water, lighting and particle effects.

### Significant landmarks more than 70 ms from a crest

| Track | Event | At (s) | Nearest crest minus cue (s) | Cause |
| --- | --- | --- | --- | --- |
| complex | arrival | 2.001 | +1.960 | Initial spacing / priority |
| complex | section | 2.001 | +1.960 | Initial spacing / priority |
| complex | release | 7.420 | +0.497 | Initial spacing / priority |
| ion | release | 17.974 | +0.467 | Initial spacing / priority |

The [machine-readable report](reports/validation.json) includes every unpaired phrase in gameplay.outliers. All bars, guard operations and initial offsets are in [game.json](reports/game.json).

### Unusual inputs and synthetic stress

A deterministic generator created 3000 synthetic charts with uneven cue spacing, varying meters, pitch changes and wide energy contrasts. It measured 42751 moving crest crossings and 34088 scored landings. Maximum absolute crossing error was 9.00 ms. 0 courses failed. This checks the generator over a finite sample. No inference accuracy is implied. [Stress output](reports/stress.json).

### Complete release comparison across recordings

The same 98 recordings went through both versions. The reference controller used fewer presses on 98, the same number on 0 and more on 0. 980 of 980 new runs finished. The chart tests include uncertain music on a neutral grid. All results in this comparison use the full analysis.

The median interval between presses rose from 1.90 to 3.65 seconds. Intervals under 1.5 seconds fell from 364 of 11767 to 6 of 6030. Exactly 1.5 seconds occurred 29 and 3 times respectively. Equality uses a tolerance of ten nanoseconds for floating-point arithmetic.

For 6359 moving crests after the start, the signed median board error was -0.65 ms compared with -189.64 ms on the earlier courses. This is measured in simulation time against the generated layout.

These tables pool only physics and course decisions. The references for musical timing differ by collection. The last row is weighted by duration for input rates and by individual crossings for timing. The long classical performances contribute most of the time. This set should not be treated as a sample of the typical player’s music library.

| Set | Files | Minutes | Old dives/min | New dives/min | Files with fewer dives | Clean landings | Crests ±70 ms | Worst ms | New runs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Project | 21 | 22.9 | 31.3 | 16.2 | 21 | 348/348 | 371/371 | 3.13 | 210/210 |
| 1917 jazz | 1 | 3.2 | 31.2 | 16.1 | 1 | 50/50 | 52/52 | 2.84 | 10/10 |
| 1925 blues | 1 | 3.2 | 31.2 | 16.4 | 1 | 50/50 | 52/52 | 1.62 | 10/10 |
| Bach piano | 39 | 81.5 | 31.4 | 16.1 | 39 | 1253/1253 | 1346/1346 | 5.47 | 390/390 |
| String quartets | 16 | 103.8 | 30.4 | 15.8 | 16 | 1586/1586 | 1729/1729 | 6.68 | 160/160 |
| Schubert piano | 20 | 168.9 | 31.0 | 16.0 | 20 | 2638/2638 | 2809/2809 | 5.70 | 200/200 |
| All recordings | 98 | 383.3 | 31.0 | 16.0 | 98 | 5925/5925 | 6359/6359 | 6.68 | 980/980 |

| Set | Neutral grids | Adjusted waves | Retried | Fallback | Suppressed lifts | Lost events | Early near-top after lift |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Project | 0 | 114/392 | 0 | 0 | 0 | 0 | 0/22 |
| 1917 jazz | 0 | 17/53 | 0 | 0 | 0 | 0 | 0/2 |
| 1925 blues | 0 | 2/53 | 0 | 0 | 0 | 0 | 0/2 |
| Bach piano | 1 | 403/1385 | 0 | 0 | 0 | 0 | 0/93 |
| String quartets | 3 | 509/1745 | 0 | 0 | 0 | 0 | 0/141 |
| Schubert piano | 1 | 833/2829 | 0 | 0 | 0 | 0 | 0/170 |
| All recordings | 5 | 1878/6457 | 0 | 0 | 0 | 0 | 0/430 |

With the early-dive policy, 489 of 494 launch landings were near a crest in the previous release, compared with 0 of 430 now. Each version chose its own launch points. These are different sets of landings. The controlled launch test uses shared musical transitions.

| Internal cue | Detected | Within 70 ms | 70–320 ms | Farther away | Lost on revision |
| --- | --- | --- | --- | --- | --- |
| Bars | 6300 | 2075 | 27 | 4198 | 0 |
| Phrases | 4075 | 2930 | 30 | 1115 | 0 |
| Arrivals | 1025 | 1008 | 0 | 17 | 0 |
| Sections | 1235 | 1234 | 0 | 1 | 0 |
| Releases | 580 | 574 | 0 | 6 | 0 |
| Launches | 430 | 430 | 0 | 0 | 0 |

The original planner intentionally leaves many cues without their own crest. Loss on revision counts a removed event or an initially aligned event displaced by a subsequent safety pass. Adjacent cues can share a crest. [Per-track adjustments, off-grid phrases, major cues and every loss](reports/all-courses.json).

### Do the fastest presses contribute?

There were 6 intervals strictly below 1.5 s and 3 ties at exactly 1.5 s. Omitting the earlier press in each pair changed the score on 7 recordings. 7 improved and 0 lost points. These are measurements of fixed button schedules. They do not measure a person’s reaction time or establish a minimum number of presses.

The next test removes 98 holds shorter than 200 ms, excluding the last hold in each song because the ending could cut it short. 98 of those holds overlapped an automatic launch. Each following row also keeps a minimum gap between presses. Surviving presses and releases keep their exact times.

All 98 cold browser loads reproduced the released beat times, crests and automatic launch decisions. Replaying the original presses reproduced each reference score, miss count and clean landing count. Every scenario uses the actual moving course. The score columns report the pooled share of reference points and the per-song median and tenth percentile.

| Press rule | Dives | Per min | Min gap (s) | Held | Points | Median | p10 | Worse | Better |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reference | 6128 | 15.99 | 1.33 | 41.8% | 100.0% | 100.0% | 100.0% | 0 | 0 |
| Skip first of close pair | 6119 | 15.96 | 1.52 | 41.8% | 100.0% | 100.0% | 100.0% | 0 | 7 |
| Skip brief holds | 6030 | 15.73 | 1.72 | 41.8% | 100.6% | 100.0% | 100.0% | 0 | 42 |
| At least 2 s | 6027 | 15.72 | 2.32 | 41.7% | 100.6% | 100.0% | 100.0% | 0 | 42 |
| At least 3 s | 5710 | 14.90 | 3.00 | 40.0% | 99.6% | 100.0% | 96.7% | 53 | 24 |
| At least 4 s | 3697 | 9.64 | 4.00 | 27.1% | 92.3% | 92.1% | 83.8% | 93 | 4 |
| At least 5 s | 3246 | 8.47 | 5.00 | 23.7% | 89.0% | 88.3% | 76.8% | 97 | 1 |
| At least 6 s | 3030 | 7.90 | 6.00 | 21.7% | 84.7% | 84.5% | 75.7% | 98 | 0 |

| Press rule | Completed | Clean | Perfect | Misses | Contacts | Near crest | Lifts | Crests ±70 ms | Worst ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reference | 98 | 5925 | 3233 | 0 | 5925 | 0 | 430 | 6359/6359 | 6.68 |
| Skip first of close pair | 98 | 5925 | 3240 | 0 | 5925 | 0 | 430 | 6359/6359 | 6.68 |
| Skip brief holds | 98 | 5925 | 3314 | 0 | 5925 | 0 | 430 | 6359/6359 | 6.68 |
| At least 2 s | 98 | 5925 | 3312 | 0 | 5925 | 0 | 430 | 6359/6359 | 6.68 |
| At least 3 s | 98 | 5925 | 3178 | 0 | 5925 | 28 | 430 | 6359/6359 | 6.68 |
| At least 4 s | 98 | 5892 | 2330 | 7 | 5922 | 75 | 430 | 6359/6359 | 8.48 |
| At least 5 s | 98 | 5843 | 2001 | 12 | 5920 | 101 | 430 | 6359/6359 | 8.48 |
| At least 6 s | 98 | 5620 | 1875 | 17 | 5921 | 91 | 430 | 6359/6359 | 9.68 |

A contact includes an unscored landing. The last three columns measure launch count and timing of the board against the generated layout. A release can lead into a clean glide without a scored landing.

| Set | Recording | First press (s) | Gap ms | Hold ms | Lift (s) | Points change | Perfect change | Miss change |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Schubert piano | 1749 | 192.900 | 1500.0 | 66.7 | 192.960 | 760 | 1 | 0 |
| Schubert piano | 1755 | 170.017 | 1366.7 | 33.3 | 170.040 | 760 | 1 | 0 |
| Schubert piano | 1758 | 79.783 | 1366.7 | 83.3 | 79.854 | 0 | 0 | 0 |
| String quartets | 1789 | 114.867 | 1500.0 | 33.3 | 114.900 | 760 | 1 | 0 |
| String quartets | 1824 | 238.100 | 1500.0 | 66.7 | 238.160 | 760 | 1 | 0 |
| String quartets | 1918 | 233.100 | 1333.3 | 33.3 | 233.120 | 0 | 0 | 0 |
| String quartets | 1931 | 34.800 | 1483.3 | 50.0 | 34.840 | 760 | 1 | 0 |
| Bach piano | 2201 | 66.650 | 1483.3 | 133.3 | 66.770 | 760 | 1 | 0 |
| Bach piano | 2307 | 15.533 | 1350.0 | 16.7 | 15.540 | 475 | 1 | 0 |

The last table covers every affected recording. The score change compares omission of the first press against the complete sequence. [Protocol](scripts/research/input/press/PROTOCOL.md) · [Measurements](reports/press.json).

## MP3 timing across browser engines

I measured cross-correlation with the first four seconds of a local FFmpeg reference at 48 kHz. A positive offset means the browser retained extra samples at the start. Only tagged MPEG-1 Layer III streams with a matching full padded frame count are trimmed. Silence is never used to detect padding.

| Engine | File | Native samples late | Native delay | Corrected samples late | Correlation | Corrected duration |
| --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.79 | afterglow.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 105.00000 s |
| chromium 156.0.8078.79 | ember.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 52.00000 s |
| chromium 156.0.8078.79 | lag44.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 7.58298 s |
| chromium 156.0.8078.79 | lag48.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 7.58300 s |
| firefox 153.0 | afterglow.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 105.00000 s |
| firefox 153.0 | ember.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 52.00000 s |
| firefox 153.0 | lag44.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 7.58300 s |
| firefox 153.0 | lag48.mp3 | 0 | 0.00 ms | 0 | 1.00000 | 7.58300 s |
| webkit 26.5 | afterglow.mp3 | 1105 | 23.02 ms | 0 | 1.00000 | 105.00000 s |
| webkit 26.5 | ember.mp3 | 1105 | 23.02 ms | 0 | 1.00000 | 52.00000 s |
| webkit 26.5 | lag44.mp3 | 1203 | 25.06 ms | 0 | 0.99714 | 7.58300 s |
| webkit 26.5 | lag48.mp3 | 1105 | 23.02 ms | 0 | 1.00000 | 7.58300 s |

This measures the decoded file clock. It excludes speaker delay, display latency and touch response. [Measurements](reports/decoders.json).

## Browser checks

Playwright exercised the production and single-file builds. Touch checks use a phone viewport with emulated touch and software WebGL. They do not measure physical handset performance or speaker latency.

| Engine | Mode | Adjustment in ms | Requests¹ | Library path | Local path | Review | Errors | Rejected requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.79 | desktop | -200 | 25 | fusion | fusion | Passed | 0 | 0 |
| chromium 156.0.8078.79 | offline | 90 | 1 | fusion | fusion | Passed | 0 | 0 |
| chromium 156.0.8078.79 | touch | 400 | 15 | fusion | spectral | Passed | 0 | 0 |
| chromium 156.0.8078.79 | unavailable | 0 | 19 | fusion | fusion | Passed | 0 | 0 |
| firefox 153.0 | offline | 90 | 1 | fusion | fusion | Passed | 0 | 0 |
| webkit 26.5 | offline | 90 | 1 | fusion | fusion | Passed | 0 | 0 |

¹ HTTP requests seen by the isolated local route handler, including the page. Standalone checks allow no external traffic. Chromium and Firefox also disable the network after loading the HTML. Playwright’s WebKit offline switch disables local file and Blob reads as well, so WebKit uses the route restriction alone. Firefox and WebKit use a local virtual audio output. These Linux builds are distinct from the native iOS browser.

The touch test disables WebAssembly for the local upload to verify the spectral fallback. The unavailable-output test holds audio startup in a suspended state, exercises the voluntary muted ride and then replays with audio available. The review test checks the actual ride trace, the independent reference, and return to the same score. Desktop profiles check exported data.

### The listening control

The single-file game opens the sync panel from Help. The test starts and stops the local signal with the game muted, saves a change, cancels another, resets to automatic timing and checks reduced motion. Widths include portrait and landscape phone sizes.

| Engine | Sizes | Requests | Test clicks | Save | Cancel | Mute retained | Reset | Keys | Reduced motion | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.79 | 6 | 1 | Passed | Passed | Passed | Passed | Passed | Passed | Passed | 0 |
| firefox 153.0 | 3 | 1 | Passed | Passed | Passed | Passed | Passed | Passed | Passed | 0 |
| webkit 26.5 | 3 | 1 | Passed | Passed | Passed | Passed | Passed | Passed | Passed | 0 |

### Save offline and reopen

With a clean browser profile, I deliberately damaged one neural weight file during the first download. I then retried with the intact build, closed the server and opened a fresh page. The test switched tracks, imported a temporary file, finished a ride, checked its review and removed the offline copy. Cache inspections compared the asset list before and after the import.

| Engine | Offline files | Tracks | Corrupt model rejected | Server stopped | Ride and review | Upload cached | Removed | Errors | External requests |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium 156.0.8078.79 | 27 | 6 | Yes | Yes | Yes | No | Yes | 0 | 0 |
| firefox 153.0 | 27 | 6 | Yes | Yes | Yes | No | Yes | 0 | 0 |
| webkit 26.5 | 27 | 6 | Yes | Yes | Yes | No | Yes | 0 | 0 |

The test covers a saved copy in the same profile. A browser can later reclaim storage. The standalone HTML keeps everything required for the six original tracks in one file. [Test script](scripts/offline-test.mjs).

## Reproduce the checks

Run the commands in [README.md](README.md) using the included recordings. For the article comparisons, sources, exact model versions and calibration procedure see [RESEARCH.md](RESEARCH.md). The source archive includes results and the replay scripts. External reference corpora, personal uploads and third-party recordings are excluded.
