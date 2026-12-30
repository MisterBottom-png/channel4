# Song-specific drum separation

**Research stopped.** [Final results, saved models and partial measurements](fifty/stopped/README.md). No larger detector was promoted.

[Acoustic approaches and sources](../../../scripts/research/listening/response7/LITERATURE.md) · [Study protocol](../../../scripts/research/listening/response7/PROTOCOL.md) · [Frozen T6 measurements](../TRANSFER.md) · [Research code](../../../scripts/research/listening/response7)

The working reference is the exact 10,000-byte T6 file. This is a separate offline research comparison. The playable Sundrift branch is unchanged.

## Increased size allowance

[Larger model results](fifty/RESULTS.md) · [50,000-byte capacity research and plan](fifty/RESEARCH.md) · [Selection rules](fifty/DECISION.md) · [Real recordings](fifty/RECORDINGS.md) · [Data and export contract](../../../scripts/research/listening/response7/fifty/CONTRACT.md)

The new budget is for the complete serialized experimental detector. The earlier 10,000-byte and 8,568-byte files remain frozen. No larger detector has been accepted or deployed.

## Current experiments

[Evaluation design](../../../scripts/research/listening/response7/EVALUATION.md) · [Jev advisory vote](advice.json)

The vote compares proposed checks for eliminating spurious recoveries. It has no role in the score and no access to the audio, labels or candidate model. It favors matched counterexamples, such as a recurring bass note heard both with and without a kick. A method can abstain if a source never appears independently.

### Bass versus kick

[All methods, costs, problem cases and commands](../../../scripts/research/listening/response7/bass/README.md) · [Replication data](bass-training.json)

On **128 paired training-source scenes**, T6 found a clean kick response on 70/128 additions (54.69%). Two matching references without subtraction reached 76/128 (59.38%). That method gained 12 true kicks across full recordings without displacing any existing hits or adding false calls. Subtraction reached 78/128 (60.94%) with 14 gains, **three lost hits** and one false call removed. These results were the same at both timing windows. A reference recording thought to be bass alone sometimes contained the original kick. The subtraction veto stays out of the conservative candidate.

### Quiet snares

[All masks, ablations, timings and commands](../../../scripts/research/listening/response7/snare/README.md) · [Data](snare-training.json)

On 240 quiet training targets, guarded subtraction raised matches from **59 to 83** (24.58% → 34.58%) at ±50 ms and **57 to 81** (23.75% → 33.75%) at ±25 ms. At ±50 ms, requiring the response to disappear in the removal control gives 48 → 72 (20% → 30%). On 120 further targets using training sources, matches rose by six. Neither trial introduced a new snare alarm. The separate 16-clip negative challenge retained all 26 T6 false calls. These figures do not establish independent transfer. The method missed most quiet contacts, made no gains over a ringing cymbal, and cost an additional 20.5% wall time on the first shared-host run.

### Simultaneous hits

[Matched controls, costs and commands](../../../scripts/research/listening/response7/overlap/README.md) · [Data from 400 recordings and the continuous test](overlap-training.json)

On **48 training triples** T6 found 20 complete groups. Subtracting the recurring waveforms alone found 22 without any extra false calls. Adding the spectral estimator still found 22 but introduced **five false cymbals**. Allowing slight speed drift in the attack raised the total to 23, also with those five false cymbals. At ±50 ms the full and rate-adjusted paths improved control-confirmed complete triples from 12 to 14 and 15. All target gains were on offset hits. Different takes showed no improvement.

Among the 24 precisely synchronous insertions, all three full paths completed six triples. Three of the six shared a tick and none landed exactly on the supplied reference tick. The detector's 5 ms proposal resolution does not establish exact timing. On a continuous three-minute test of reused strikes, the two full additions raised the match count by 11 and 14 without an extra false call. They consumed 2.08 and 6.74 additional CPU seconds on top of 22.49 for T6.

[Second advisory vote](contrast-advice.json) covers the test of quiet-snare evidence after removing a recurring kick. Only a general technical question was shared. The response is preserved as returned and does not choose a detector.

### Predicting the waveform on unseen blocks

[All ten paths, two timing windows and three drum classes](phase-training.csv) · [Code](../../../scripts/research/listening/response7/counterpart.ts)

A separate training screen used 24 backgrounds, each rendered eight ways, with 9,096 total labelled events. Fit timing and amplitude on alternating 5 ms blocks, test on the other blocks, and compare the improvement with predictions shifted to incorrect phases. The first rule increased the hit count by 195 at ±50 ms but **added 146 false calls**. The stricter rule (`quorum`) requires two supporting examples and T6 evidence of at least half the normal cutoff. It added 81 matches with zero new alarms on this training panel.

The intervention result is considerably smaller. Only **184 → 185 of 288** additions (63.89% → 64.24%) met the removal check. Many background attacks occur again in all eight versions. Treating every gained hit as independent would exaggerate the evidence. The following comparisons use complete backgrounds for uncertainty estimates.

## Comparing the methods

[Replay proof and thresholds](replay.json) · [Evaluation commands](../../../scripts/research/listening/response7/REPRODUCE.md)

The complete T6 replay recovered **all 565,821 original scores** from 188,607 proposal positions on 5,032 clips (10,352.38 seconds). The nominal, lower and higher cutoff event lists all matched. At ±50 ms there were 14,233 matches from 15,808 detections on 21,719 references. All 27 standard safety checks passed. Only 2 of those 27 cutoff combinations met the additional strict caps. The nominal configuration was one of those two. Counts include repeated backgrounds. Those figures certify the reference for comparison and do not establish eligibility to ship.

[Training summary](training.csv) · [Subgroups](training-subgroups.csv) · [Paired uncertainty](training-paired.csv) · [Timing](training-cost.csv) · [Background counts](training-groups.csv.gz)

The first common screen includes T6 and 18 alternatives. It used the **same 24 training backgrounds** as the waveform pilot above. For example, `limited` improved whole-clip F1 from 88.34% to 89.43% at ±50 ms, gained 186 matches, added 22 false calls and recovered two more clean interventions. `bassDirect` added 70 matches and **174 false calls** under more challenging bass overlap, despite working well on its own training examples. `overlapWave` gained 81 background matches and zero extra false calls without recovering any more clean interventions. The whole-clip and intervention scores answer different questions.

### Original development panels

[Results](legacy.csv) · [Per-family totals](legacy-family.csv) · [Per-panel totals](legacy-panels.csv) · [Every change](legacy-changes.csv) · [Triples](legacy-triples.csv) · [Gates](legacy-gates.csv) · [All cutoffs](legacy-cuts.csv) · [Cost](legacy-cost.csv)

The 5,032 clips contained few independent occurrences of exactly the same sound. Excluding T6, **12 of 18** methods passed the nominal comparison. All 18 passed the original 27 safety checks, which have looser bounds. Each of the six rejected methods added an unwanted cymbal to two harder clips and found one extra real cymbal elsewhere. A net change in F1 of less than 0.001 percentage points hid these two errors.

Only the bass methods increased the number of matches without introducing another false call on this suite. They found one more kick in a wire-resonance test, at both tolerances. Pooled F1 moved from **75.85472% to 75.85803%** at ±50 ms. None improved the 74/684 quiet snare matches, the 31 false kicks near bass or the dense results. The short clips alone give insufficient evidence to approve a recording-specific method.

### Matched development recordings

[All 19 results](development.csv) · [Subgroups](development-subgroups.csv) · [Paired uncertainty](development-paired.csv) · [Cost](development-cost.csv) · [All 192 background counts](development-groups.csv.gz)

The initial study covered 21,241.21 seconds of mixture audio from two development kits. Each of 192 backgrounds appeared in eight different renders. These are development results. They should not be read as a test of a selected winner.

| Metric at ±50 ms | T6 | Repeated waveform only |
|---|---:|---:|
| Precision | 89.25% | 89.40% |
| Recall | 79.98% | 81.24% |
| F1 | 84.36% | 85.12% |
| False calls per minute | 19.77 | 19.77 |
| Clean responses out of 2,304 | 1,245 | 1,277 |
| Absent responses out of 2,304 | 207 | 207 |
| Clean quiet snares out of 384 | 74 | 77 |
| Complete triples out of 192 | 36 | 41 |
| Three clean removals out of 192 | 15 | 20 |
| All three on a single 5 ms tick | 10 | 11 |

The `overlapWave` improvement was **+0.766 percentage points** in F1 (paired 95% interval +0.574 to +0.989), **+1.389 points** in clean responses (+0.738 to +2.127) and **+2.604 points** in three clean removals (+0.521 to +5.208). The 32 extra clean responses occurred on 16 backgrounds. Eight were snares and 24 were cymbals. No added kick passed a removal check. Splitting by kit gives 21 gains on Gogodze and 11 on Wilkinson. Splitting by recurrence gives 18 on exact repeats, 14 on coupled attacks, **zero** on pitch variations and **zero** on unfamiliar takes. There were 13 gains on simultaneous targets, 17 on small offsets and two on the wider offsets. Complete groups with simultaneous references rose from 16 to 18, but the count sharing one output tick stayed at five.

At ±25 ms, F1 improved from 83.81% to 84.55% but **16 new calls missed the tighter window**. A snare on background 44 and a cymbal on background 137 each repeated in all eight versions. Both were matched at ±50 ms. This is a timing failure. Across whole recordings, 918 newly matched references at ±50 ms do not constitute 918 independent interventions.

Simply merging proposals reached 1,310 clean responses and 47 complete triples at ±50 ms, but introduced 416 new false calls. Direct low-band kick matching added 127 false calls and the guarded snare experiment added 86. Those paths are rejected. The remaining experiments test how to avoid mistiming a quiet attack while keeping the clean-response improvement.

### Can the new strike predict its own decay?

[Training data](rival-training.csv) · [Subgroups](rival-training-subgroups.csv) · [Confidence intervals](rival-training-paired.csv) · [Timing](rival-training-cost.csv) · [Background counts](rival-training-groups.csv.gz) · [Implementation](../../../scripts/research/listening/response7/rival.ts)

The second experiment learns a **pair of matching examples** from one recording. A regularized filter searches for a common delay in the first 30 ms, including 10 ms of pre-roll. The same fitted amplitude must predict the next 40 ms. A separate comparison measures whether the proposed instrument explains the remaining sound better after subtracting known percussion. For kicks the body and the initial low-frequency motion must agree too.

On the first 24 training backgrounds, the direct comparison gained 103 matches without new alarms at ±50 ms. Removing an independently observed masker first gained 120. The 17 additional matches were snares. The stronger check raised clean interventions from 184 to 186. At ±25 ms one new error appeared. Choosing the nearest existing proposal to the estimated delay recovered that event without changing any T6 event. The number of complete triples at ±25 ms rose from three to four, but one fewer shared the same tick than with the version that always uses the other instrument's timestamp. The permissive version introduced 16 extra false kicks at ±50 ms. These measurements describe training sources only.

The [legacy comparison](rival-legacy.csv) found no event changes for any of the ten decay variants across all 5,032 clips. Both timing windows and all 27 original safety combinations matched. [Per-class](rival-legacy-family.csv) · [Panels](rival-legacy-panels.csv) · [Thresholds](rival-legacy-cuts.csv) · [Gates](rival-legacy-gates.csv) · [Triples](rival-legacy-triples.csv) · [Cost](rival-legacy-cost.csv)

## Timing and masking experiments

[Timing and low-band variants](sync-development.csv) · [Paired uncertainty](sync-development-paired.csv) · [Subgroups](sync-development-subgroups.csv) · [Pilot](sync-training.csv) · [Decay and subtraction ablations](rival-development.csv) · [Uncertainty](rival-development-paired.csv) · [Subgroups](rival-development-subgroups.csv)

The two errors that repeated across all eight versions of their backgrounds came from assuming the missing instrument shared the other attack's timestamp. The measured waveform delay now chooses the closest **existing** 5 ms proposal. No T6 timestamp moves. In these development mixtures this resolves the 16 timing failures at ±25 ms. Discarding all delays beyond 10 ms also prevented those errors but recovered just 22 additional clean responses instead of 32.

| Method on the 192 development backgrounds | F1 ±50 ms | F1 ±25 ms | New false calls ±50 / ±25 | Clean gains / losses ±50 | Clean quiet hits / 384 | Clean triples / 192 |
|---|---:|---:|---:|---:|---:|---:|
| T6 | 84.36% | 83.81% | 0 / 0 | 0 / 0 | 74 | 15 |
| Waveform on the other attack's tick | 85.12% | 84.55% | 0 / 16 | 32 / 0 | 77 | 20 |
| Nearest proposal | 85.12% | 84.58% | 0 / 0 | 32 / 0 | 77 | 20 |
| Nearest with strict extra kick evidence | 85.29% | 84.75% | 0 / 0 | 32 / 0 | 77 | 20 |
| Two reference attacks, direct | 85.25% | 84.64% | 0 / 41 | 46 / 0 | 80 | 19 |
| Subtract known components | 85.35% | 84.73% | 8 / 57 | 55 / 0 | 82 | 23 |
| Also subtract the strongest new explanation | 85.35% | 84.73% | 8 / 57 | 56 / 0 | 83 | 24 |
| Same with nearest proposal | 85.35% | 84.81% | 8 / 8 | 56 / 0 | 83 | 24 |

The stricter kick check required a recurring low waveform and two positive, independently aligned broadband attack and decay matches. Its 204 new correct kicks were all in the surrounding material. It earned no new clean intervention. The last row's 56 additional clean interventions were 23 snares and 33 cymbals. All eight new errors were kicks. The 56 gains comprised 40 repeated and 16 coupled examples. Changing the take or its pitch and tone still produced zero intervention gains. The permissive version that also considered isolated attacks reached 85.65% F1 at ±50 ms but introduced 192 false calls. Its pooled score is a poor criterion for selection.

A separate upper-voice trial therefore keeps kick as an explanation for a masking sound but disables both new kick decisions. [Jev's independent preference](fifty/selection-unit.json) was consistent with this comparison. All the above measurements are on development sources. They do not establish precision on new kits.

[Timing check against the 5,032 legacy clips](sync-legacy.csv) · [Thresholds](sync-legacy-cuts.csv) · [All safety gates](sync-legacy-gates.csv) · [Cost](sync-legacy-cost.csv)

All thirteen timing and kick witness variants returned identical events to T6 on the legacy clips. Each preserved 27/27 safety checks and the same two stricter passes. The recurrent waveform technique needs evidence within a recording. The short legacy recordings provide little.

## Masked snares and cymbals

[Development](paired-development.csv) · [Paired uncertainty](paired-development-paired.csv) · [Subgroups](paired-development-subgroups.csv) · [Training](paired-training.csv) · [Training subgroups](paired-training-subgroups.csv) · [Code](../../../scripts/research/listening/response7/paired.ts)

Using only the upper two outputs kept the 56 clean gains and eliminated all eight new false calls at both tolerances on these 192 development backgrounds. Removing the dominant sound before evaluating a new voice accounted for nine of the gains. The final iterative step gained just one further clean response and one further clean triple. In this experiment a clean triple means that all three components match and that removing each one prevents a corresponding false response.

| Matched development result | T6 | Direct | Remove known sounds | Also remove newly inferred sounds |
|---|---:|---:|---:|---:|
| F1 ±50 ms | 84.36% | 85.23% | 85.31% | 85.31% |
| F1 ±25 ms | 83.81% | 84.69% | 84.76% | 84.76% |
| New true matches in all renders at either window | 0 | 1,051 | 1,141 | 1,142 |
| Clean interventions ±50 ms out of 2,304 | 1,245 | 1,291 | 1,300 | 1,301 |
| Quiet snare interventions out of 384 | 74 | 80 | 82 | 83 |
| Complete triples ±50 ms out of 192 | 36 | 41 | 45 | 46 |
| Of those on the exact same 5 ms tick | 10 | 11 | 12 | 12 |
| Clean triples ±50 ms | 15 | 19 | 23 | 24 |
| Clean triples ±25 ms | 13 | 17 | 21 | 22 |

The gain was 2.43 percentage points for clean responses (95% paired interval 1.56–3.43) and 4.69 points for clean triples (2.08–7.81). The 1,142 new matches include unchanged context repeated across eight versions. Treating them as independent examples would overstate the evidence.

**Counterexample.** The expanded 96-background training comparison uncovered 16 additional snare errors on both timing windows. The same two cymbal-only sites in one coupled background triggered the response in each of the eight renders. The central target was unaffected. Five of six candidate snare examples in the recording also contained a kick. This is a risk for automatic reference selection even when the matched intervention count improves. The cymbal-only output added 120 correct training matches and eight clean responses without those errors. No option is cleared for deployment by these numbers.

The [legacy version of the upper-voice trial](paired-legacy.csv) produced identical hits to T6 for all six variants. [Class results](paired-legacy-family.csv) · [Gates](paired-legacy-gates.csv) · [All cutoffs](paired-legacy-cuts.csv)

## Larger acoustic specialists

[Kick findings and failures](../../../scripts/research/listening/response7/fifty/kick/findings.md) · [221 aggregate rows](../../../scripts/research/listening/response7/fifty/kick/probes.csv) · [Jev review](../../../scripts/research/listening/response7/fifty/kick/jev.json)

Four 8,776-byte kick specialists improved the ordering of genuine hits relative to 31 stress-development errors close to bass. AUC rose from 0.721 to 0.924 overall and from 0.606 to 0.904 on genuine kicks with simultaneous bass, with different best models. All 32 attempts at reducing the scores of questionable kicks either exposed fresh false calls or lost genuine strikes. One apparently attractive result removed 157 false calls but introduced 17 different ones and lost 54 genuine matches. These broad reductions failed. The conservative approach checks isolated slots separately.

[Cymbal ablations](../../../scripts/research/listening/response7/fifty/cymbal/README.md) · [Development ranking](../../../scripts/research/listening/response7/fifty/cymbal/development.csv) · [Removal controls](../../../scripts/research/listening/response7/fifty/cymbal/controls.csv)

Four 8,788-byte cymbal heads compare acoustic input with local T6 context and ordinary loss with an extra penalty against the most convincing missing-cymbal example. In the 32-proposal development screen the context and ranking combination added 30 matches, 27 concurrent matches and nine clean triple cymbals at both windows. The same model beat the strongest missing counterpart on 359 of 384 comparisons against 348 for T6. Ringing-tail results diverged by kit (102 to 95 out of 106 and 88 to 101 out of 109). Choosing the best 32 candidates across all recordings is a ranking diagnostic. That procedure cannot be used at runtime.

## Before the experiments

[All 96 browser measurements](../scores/BROWSER.md) had identical event sequences for each detector and song between the worker and foreground, including the emulated phone and 3× CPU slowdown. The score reader ran offline at 1280 × 920, 390 × 844, 320 × 568 and 844 × 390. The reader contains 44 tables and 38,522 data rows. All 17 detector tests passed. Rebuilding the model from the two published weight records reproduced its exact bytes. Rebuilding the [offline tables and viewer](../Sundrift-Results.zip) from the Git snapshot reproduced the full ZIP.

A [separate preflight](../../../scripts/research/listening/response7/audio-check.mjs) exported each decoded stereo buffer to a 48 kHz IEEE float WAV in memory, reopened it with Web Audio, compared every sample, and ran the locked T6 worker on that result offline. [Recorded results](audio-check.json) include both the original proposal clock and full event digests. No browser application, download UI or stem quality is evaluated here.

| Song | WAV bytes | Frames | Changed samples | Proposals | Kick | Snare | Cymbal | All events |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Afterglow | 40,320,044 | 5,040,000 | 0 | 4,613 | 237 | 54 | 186 | 477 |
| Iron Tide | 38,016,044 | 4,752,000 | 0 | 4,768 | 503 | 88 | 52 | 643 |

All 19,584,000 channel values and all 1,120 T6 events matched. There were zero HTTP requests. Neither song has verified hit labels. This confirms faithful replay only. The precise recording of Overdue was unavailable, so no event count or bass attribution for it has been confirmed.

With repository dependencies and Chromium installed, run the preflight from the repository root.

```bash
node scripts/research/listening/response7/audio-check.mjs
```
