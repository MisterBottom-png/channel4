# Sundrift · Results and data

[Download the offline viewer and all CSV files](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/Sundrift-Results.zip) · [Viewer only](https://github.com/MisterBottom-png/channel4/raw/refs/heads/sundrift-research/reports/listening-3.4/scores/Sundrift-Scores.html) · [Decision](../TRANSFER.md) · [Research branch](https://github.com/MisterBottom-png/channel4/tree/sundrift-research)

**The playable detector remains 8,568 bytes.** The 10,000-byte experiment found all three drums in 73 of 384 unseen mixtures, up from 67. Snare recall in those triples rose from 40.89% to 41.67%. Its 95% interval includes zero improvement. Extra calls rose on both historical tests containing drums.

Open `Sundrift-Scores.html` in a recent browser after downloading. The viewer runs locally with no network. Use **Results** to compare a drum family at ±50 ms or ±25 ms. **Triples** separates the two unseen kits. **Quiet hits** shows all 684 soft snares. **Checks** covers release requirements, recordings, performance and earlier music results. **All data** can search, sort and save filtered CSV rows. Separate CSV files are in the ZIP if your browser lacks gzip support.

## Where to look

| Question | Report | Downloadable tables |
| --- | --- | --- |
| What passed or failed? | [Decision](../TRANSFER.md) | [Every target](targets.csv) |
| What improved in development? | [Scores](../SCORES.md) | [Panels](panels.csv) · [Recall](recall.csv) · [Cutoffs](cutoffs.csv) · [Changes per clip](dev-changes.csv) |
| What happened on previously unheard drum kits? | [DRS and Muldjord](FRESH.md) | [Kits](fresh-panels.csv) · [Intervals](fresh-intervals.csv) · [Groups](fresh-groups.csv) · [Subgroups](fresh-strata.csv) · [Removal tests](fresh-controls.csv) |
| How did older tests change? | [Eleven test panels](TESTS.md) | [Panels](transfer-panels.csv) · [Changes](transfer-changes.csv) · [Each clip](transfer-clips.csv) · [Uncertainty](transfer-deltas.csv) · [Groups](transfer-groups.csv) · [Overlap](transfer-overlaps.csv) · [Subsets](transfer-subsets.csv) |
| How often were all three matched? | [Triple contacts](TESTS.md#what-the-two-historical-checks-reveal) | [Development](dev-triples.csv) · [Tests](transfer-triples.csv) · [Additions](paired-additions.csv) |
| Where did hits disappear? | [Trace](TRACE.md) | [Quiet snare ledger](dev-quiet.csv) · [Development stages](dev-flow.csv) · [Overlaps](dev-misses.csv) · [Miss stages](transfer-causes.csv) · [Theoretical ceilings](transfer-capacity.csv) |
| Did the export change any scores? | [Quantization](TRACE.md) | [Development](dev-quantization.csv) · [Transfer](transfer-quantization.csv) · [Retained hit offsets](dev-timing.csv) |
| Can it distinguish sympathetic wire buzz? | [Wire comparison](TESTS.md#snare-wire-interference) | [Every condition](transfer-wire.csv) |
| What happened on the 75 recordings with no drums? | [Regression check](VETO.md) | [Per recording](veto-per-recording.csv) · [All families](veto-changes.csv) · [Totals](veto-totals.csv) |
| How much did offline analysis cost? | [Browser timings](BROWSER.md) | [Summary](browser-summary.csv) · [Differences](browser-deltas.csv) · [All passes](browser-trials.csv) |
| What else was tried? | [Development experiments](EXPERIMENTS.md) | [Training fits](fits.csv) · [Operating points](screen.csv) · [Combinations](combinations.csv) · [Replays](replays.csv) · [Upper models](heads.csv) |
| How accurate were earlier music systems? | [Music, pitch and rhythm](MUSIC.md) | [Earlier detector history](history.csv) · [Music](music.csv) · [Section boundaries](structure.csv) · [Earlier workbook](initial-results.xlsx) |

## Reading a comparison

* **Frozen** is the control. **Experiment** or **Export** is the sole 10,000-byte decision. **Float correction** is a precision audit of this same model.
* **Precision** gives the share of predictions that matched a label. **Recall** gives the share of labels found. **F1** is their harmonic mean. Rates compare changes in percentage points, abbreviated pp. Differences use unrounded inputs.
* **TP** is a matched hit and **FP** is an unmatched prediction. Each instrument is paired separately with one-to-one assignment. An error in an active clip and a false call in a drumless clip have different consequences, so both counts are retained.
* A **new** or **removed** false call compares unmatched predictions within the same recording, family and window. A **gained** or **lost** hit compares the unique labelled contacts. The data preserve substitutions even if the total stays constant.
* The 12 development panels include matched controls. The 11 test panels include 10 already-used panels and one fresh test comprising two recording sessions. Co-occurring backgrounds, per-class rows, both time tolerances, repeated subsets and related model versions must not be added as independent trials.
* The 75 real performances constitute a separate negative-only check. They can establish false-call counts, with no positive drum labels for measuring recall. The earlier song-structure and pitch figures have their own protocols.
* A header-only [timing table](dev-timing.csv) means no retained reference match moved at the recorded microsecond precision. Gains and losses still occurred.

[Reproduce the export and verify the tables](../../../scripts/research/listening/triple-report/README.md) · [Scientific references and methods](../TRIPLE.md) · [Frozen control](../GHOST.md) · [Latest playable branch](https://github.com/MisterBottom-png/channel4/tree/sundrift)
