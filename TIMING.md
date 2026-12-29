# Pulse and free timing in Sundrift 2.1

Listen to how the bolt changes. Gold means the recording supports a regular beat. Mint means the attacks, energy and phrasing are carrying the ride. While the bolt is mint, a charged press works at any time.

In Setup, press **D** and choose **Inspect events → Timing** to see how the two kinds of timing meet. The chart keeps the original pulses available for inspection, even where they have no control over gameplay. A blue tick represents a beat and a mint tick represents an attack. Select a row to inspect the music and terrain together. The Boosts view after a ride shows the grade and signed error for each timed tap. Flow has no timing error.

## How the clocks agree

The earlier [local subdivision experiment](scripts/research/tactus/local/PROTOCOL.md) required long runs of unison and an integer ratio. It recovered a passage of one piano performance but also changed a correct 4/4 estimate to 2/4. It did not demonstrate a second piano improvement and a benefit on the transfer groups. Simply lowering its threshold was a poor bet. A well-aligned neural tracker can itself start following subdivisions.

The new tracker compares acoustic and neural evidence from the whole song before it lays out a course. It uses the existing local model. The acoustic path, including slow-tempo search and Flow, is also available on quick scan.

1. Search from 28 to 224 BPM acoustically. A very long autocorrelation lag has to beat plausible shorter lags. A quiet subdivision of a slow beat must show the same alternating attack contrast across the recording.
2. Compare the rate on either side of each possible change using six intervals per side. Count sustained changes of level independently. Withhold extra weight if the guide changes level more often. When local periods agree but the model repeatedly slips toward the midpoint, withhold its corrections inside that interval and mute its bar votes. Only give extra weight to a guide that also has phase agreement, high confidence and matches on both sides of the beat.
3. For an apparent excursion to twice or half speed, test the returning level and the disputed passage. Count seconds of support, so extra ticks get no extra votes. Require continuing evidence across a boundary. At double speed, look for aligned endpoints and a weak model midpoint. Restoring missing ticks requires actual attacks between anchors. A single edge needs stronger evidence across the entire disputed side. Keep the existing timing when the evidence is ambiguous. A constrained path through observed peaks rejoins the anchor points.
4. For a sustained 2:1 relation, check the durations of the intervals and their neural contrast in both halves. A single extra note can change the even/odd numbering of the finer clock. A real half-step in the guide disqualifies this alternative. Compare the bar boundaries in *seconds*. Preserve a stronger fine-resolution grouping only across matching boundaries and recount the pulses on the new clock.

When a guide contains extra speed changes and the acoustic pulse is steady, the acoustic clock retains control. A separate pairing check can still identify a regular subdivision on that grid. It needs a sustained 2:1 relation, agreement on the attack positions and weak midpoint evidence. A constrained search chooses a sequence of actual acoustic ticks. Nearby neural peaks can refine these positions. A path with a new doubling or halving is rejected. When the slower meter estimate abstains, earlier bar lines survive only with matching endpoints, strong accent evidence and independent downbeat support.

A disagreement cannot identify which clock moved. A weak, wandering acoustic path sometimes drifts half a beat away from repeated musical attacks. In this case only, the tracker can reconsider the earlier guide proposal after checking it against the recording. It looks for the same tempo before and after the disputed interval. Reinstating a beat requires a sounding attack. A proposed subdivision needs matching acoustic anchors on either side. An attack with strong downbeat support, or a stronger attack than its neighbours, argues against removing it. The correction must not introduce additional sustained speed changes.

In particular, filling every long interval from the whole-song median inserted beats inside genuinely slow sections. An acoustic tick with a real attack can fill a slot when the two clocks normally agree. Where that agreement is missing, an independent network peak must support it locally, even below the usual detection threshold. A true rest cannot supply the attack.

### Through rubato, rests and the return of a beat

A 100 Hz curve combines local regularity, acoustic confidence, beat-versus-midpoint contrast and sounding energy. Separate thresholds for entering and leaving a stable pulse prevent rapid switching. Filtering and crossfades suppress short isolated decisions. The Timing view calls weights through 0.14 Flow and weights from 0.86 Beat. The rest is Blend.

In Flow, local attack strength, spectral changes, changes in energy and voiced register turns provide landmarks independently of the beat. These feed the structure and phrase analysis before wave scheduling. The course still has to meet spacing, launch and slope limits and pass the simulated ride. Strong notes can steer a wave directly. Weaker gestures animate the scene and the small marker lights. An arbitrary grid under fully free music cannot change the course, landmarks, lights, speed or recharge.

The ocean, sky, board, spray, wildlife and scenery consume the same musical state. The periodic contribution fades in continuously. At fast tempi its broad visual component is attenuated. Reduced motion removes that component, leaves a small expressive response and keeps the HUD readable. The audio sync adjustment still shifts presentation and controls together. It has no effect on the analysis.

### Timing windows

A boost recharges over approximately one local swell. It can snap to a beat only when there is a trusted pulse at both ends. Once charging starts, the deadline stays fixed.

| Grade | Maximum distance to the beat when fully locked | Extra points before combo |
| --- | --- | ---: |
| Perfect | 7.2% of a beat, capped at 46 ms | 36 |
| Great | 13.4%, capped at 83 ms | 18 |
| Good | 19.5%, capped at 125 ms | 0 |
| Flow | Anywhere while charged in Flow or Blend | 18 |

All successful grades give the same physical push. On a steady fast grid, 39% of elapsed time is inside the outer window, down from a maximum of 59.6%. Perfect covers 14.4%. At 155 BPM the three boundaries are approximately ±28, ±52 and ±75 ms. The outer window tightens gradually when the pulse returns. An early or late miss leaves the charge intact.

A [2 ms sweep of the six bundled recordings](reports/timing/taps.json) compared the two tolerances on the same final clock. At 123 BPM and above with a fully locked clock, 105,617 of 177,237 sampled presses qualified under the former rules (59.59%). Now 69,056 qualify (38.96%), including 25,504 Perfect presses (14.39%). All 9,804 charged taps in Flow or Blend succeeded. We also checked 11,838 recharge deadlines. At the 11 changes of mode, the largest adjacent change in the 0–1 scene response was 0.00379, or 0.00013 with reduced motion. The renderer uses this control signal to drive several different effects.

## Validation

The original 2.0 measurements were saved first. Each [checkpoint](reports/timing/steps.json) replays the same full-song features and raw local model outputs through that revision of the tracker and meter solver. These checks are independent of course construction. We checked the intermediate results even when a change later proved harmful. We also ran [offline browser comparisons](reports/timing/project.json) through the production decoder, workers and preflight.

| Set | Songs | Beat F1 before → after | Downbeat F1 before → after |
| --- | ---: | ---: | ---: |
| Project development | 6 | 99.325% → 99.325% | 98.667% → 98.667% |
| Project diagnostics | 5 | 96.308% → 96.308% | 96.848% → 96.848% |
| Piano diagnostics | 38 | 61.308% → 64.271% | 47.637% → 50.555% |

Each timestamp can match one reference within 70 ms. Counts are pooled before calculating F1, with no phase adjustment or credit for another tempo level. The project tests use the original independent references. Piano beat and bar times are derived from independently annotated notes and scores. One further simultaneous-meter recording is for playability only. The sets are known development material. These are regression measurements, with no claim about unseen songs.

Rejecting every volatile guide without further analysis reduced piano beat F1 to 59.434%. Three performances lost otherwise helpful 2:1 evidence. The later constrained acoustic path restored them. In the finished replay, beat F1 rose on 10 of the 38 piano performances and held on 28. Downbeat F1 rose on nine and held on 29. Two illustrations of the change are 2200 (74.8% → 91.4% beat F1, retaining 4/4) and 2207 (49.2% → 97.6%). The result on 2225 is still weak at 44.3%. In 2239, beats improved to 97.8%, while the aligned bar fallback scored only 38.8% on downbeats. Reliable tempo need not mean reliable meter.

On the 11 project recordings, all signature estimates and 305 complete bars were retained. Section matches remained 29 of 32 within 500 ms with one fewer extra boundary. Musical cue matches remained 32 of 39 within 250 ms with one fewer extra cue. The rider still reached 32 of 39 annotated events within 150 ms. Crossings within 70 ms of a labelled beat went from 139 of 145 to 138 of 143. Crossings within 150 ms of a downbeat went from 107 to 105. The number of crests changed because a finishing event can now shape the final face. In two recordings this allowed the course to end with one fewer playable crest. The fraction near a labelled beat increased from 95.86% to 96.50% while the number of matches fell by one.

### Checks on longer recordings

The first, less selective timing correction cost one beat and one complete bar on the archival jazz performance of *Livery Stable Blues*. The guide had high average confidence but a local phase conflict. Requiring a stable phase before increasing its influence restored beat F1 to 96.742%, with all 120 complete bars retained. On *St. Louis Blues*, beat F1 held at 70.476% and downbeat F1 at 53.543%. These comparisons use the existing transfer calibration.

The first version of the veto also treated an unstable network as proof that the acoustic grid was right. On one string quartet movement, that reduced agreement with the score from 74.34% to 52.09%. In one long passage, the acoustic grid was consistently on the intervening notes. The new comparison above distinguishes an unsteady reference from an established pulse. The same problem can run in the other direction. In one Schubert movement the model switched to alternate notes for more than 40 seconds. Always requiring a local neural peak to restore a heard note cost a full percentage point, even when both clocks agreed over the song. Accepting a tick supported by the shared level and a real attack restored those notes. A third issue was in the tempo search itself. An early penalty for long lags began at 1.08 seconds. That penalized plausible 54 and 55 BPM candidates along with the new slow range. In one quiet rubato passage the path jumped from about 56 to about 109 BPM and added nine pulses, taking score agreement from 25.68% to 25.43%. The prior now begins beyond the longest interval accepted by the old search. This restored the slower passage. Across the 101 cached recordings the change affected the acoustic path on only two, with no beat loss on either. Both versions struggle on this movement because many score quarters are slower than the search range.

The [transfer checks](reports/timing/transfer-steps.json) on 16 string-quartet movements and 20 Schubert piano sonata movements compare score quarters interpolated from note alignments. Those can differ from a listener’s beat. The project, piano, archival and score-alignment groups stay separate. Giving each recording equal weight, mean agreement rose from 45.72% to 46.11% on the quartets and from 50.60% to 50.69% on the sonatas. Seven and five movements improved respectively, with no beat loss on the others. Sustained changes of pulse level fell from 53 to 29 on the quartets and 38 to 26 on the sonatas. This count cannot tell us whether an individual change was musical.

### Independent checks on the two paths

[Quick scan and short excerpts](reports/timing/scans.json) cover two more cases. Without the neural worker, beat F1 remained 99.157% on the development recordings and 80.539% on the diagnostics. Downbeat F1 remained 98.000% and 64.085% respectively. Quick scan is useful when time or memory is limited. On the difficult recordings the full analysis did better. All 21 quick scans passed preflight and all 210 controller runs completed.

The six short Meter2800 excerpts have listening labels for the number of pulses in a bar. They have no beat timestamps. Full analysis matched two of six by numerator in each version. The most frequent bar length also matched two of six. Outcomes on the [existing meter study](scripts/research/meter/REAL.md) remain a limitation, particularly with competing groupings.

### Course safety

The six bundled songs had 155 clean reference landings. The worst scheduled crest error was 6.86 ms. All six passed on the first attempt, with no emergency course and no lost initially aligned event. Local limits still affected 58 waves. Average reference inputs rose slightly from 16.74 to 16.94 dives per minute. This is the rate of that controller, not a requirement for a human player. All ten policies finished each song.

A skipped-input replay exposed a terminal crest 2.8 ms before the recording ended. At 120 Hz, the last simulation step landed 7.8 ms before the end. The rider finished the song without ever crossing that crest. Events inside the final 80 ms now shape the end of the last wave without scheduling a new crossing. That margin covers the full 70 ms tolerance and one physics step. Preflight requires every scheduled crossing, including the last one. The seven input schedules on this recording all finished with 86 of 86 non-starting crests crossed.

Another ending exposed a difference between recording an intended press and observing the board. The audio had 3.25 ms left. The benchmark counted an 18th press while the board processed 17. Preflight and all the benchmark policies now log an edge after the board processes it, with the time of the start of that step. The hold total uses elapsed simulation time. The benchmark compares the reference hold edges with preflight and its independent playback observer. A resumed run also checks the measurement script version.

A further [1,500 mixed-timing](reports/timing/stress-mixed.json) and [3,000 regular](reports/timing/stress.json) synthetic courses passed on their first attempt. The largest reference crossing error across the 63,890 crossings was 22.18 ms or less. Local adjustments affected 13,178 of 22,726 mixed-timing waves and 21,569 of 45,664 regular waves. Before reserving the ending, the same simulations crossed 64,036 of 64,041 scheduled crests. All 63,890 scheduled crossings now occurred. These tests exercise safety and do not measure music recognition.

### Browser checks

The 2.1 release passed 85 automated tests. In Chromium we played through the standalone build, exported a ride review and measured short, overlapping keyboard, mouse and touch inputs between frames. The largest error in a press or release was 3.34 ms or less. We also inspected the approach to a steady passage on desktop and a phone-sized viewport. The last 1.42 seconds of the transition used Flow until beat confidence returned. Reduced motion kept the boost animation at zero. The timing study used browser emulation and software rendering. No physical phone was used.

## How to reproduce the measurements

Use Node 22.18 or later. Run the 2.0 and 2.1 checkouts separately, with the same Chromium build and audio files. Keep all output paths outside the source trees. Never replace the frozen references or recording manifests.

```sh
npm run typecheck
npm test
npm run build
node scripts/research/timing/slow.mjs ../v2
node scripts/research/timing/slow.mjs
node scripts/stress.mjs 1500 ../stress-mixed.json --timing
node scripts/stress.mjs 3000 ../stress.json
npm run benchmark -- --cadence --save ../new/project.json
node scripts/research/timing/compare.mjs ../old ../new ../comparison.json
node scripts/research/timing/scans.mjs ../old ../new
node scripts/benchmark.mjs --recording assets/afterglow.mp3 --chart ../song.json
node scripts/research/timing/taps.mjs ../song.json
node scripts/research/timing/inspect.cjs "$LOCAL_FILE" ../frames
node scripts/research/timing/inspect.cjs "$LOCAL_FILE" ../reduced --portrait --reduced
```

Generate each `project.json` in its own checkout. The extra scan check reads `quick.json` from the same benchmark with `--quick` in place of `--cadence`, plus `meter.json` from the six-clip meter corpus with full analysis. For the extended comparison also provide the runs as `archival.json`, `blues.json`, `bach.json`, `quartets.json` and `schubert.json` in both directories and append the label directory and research directory to the comparison command. The source recordings and external labels require the original local research inputs. See [Research](RESEARCH.md) for attribution and limits on reuse. The sampler needs a decodable file with a long free passage leading into a steady section. It discovers the transition from the finished analysis, simulates reference dives, tries a midpoint boost and a timed boost, and checks the HUD. Its images can contain a title. Keep them private.

The [slow-tempo controls](reports/timing/steps.json) use 45-second synthetic streams. Each rate is tested both without and with soft intervening notes. Each printed row gives the intended BPM, pattern, detected BPM, pulse count, confidence, reference landings, misses and percentage of the requested beat period covered by the fully locked timing window. All 14 controls from 30 to 52 BPM changed from double speed to the intended rate. Both versions followed the 204 BPM control at 102 BPM. Sparse clicks alone can have several plausible interpretations.
