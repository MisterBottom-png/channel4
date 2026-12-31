# Rules for this study

Written before any training. Dates and changes are in the git history.

## Fixed tests

* Hits match one-to-one within 50 ms. F1 is pooled over kick, snare and cymbal (hi-hat + all cymbals). [score.py](score.py) is the only scorer.
* **Overlap clips**: `kit-reserve` from the DRS and Muldjord kits (3,072 clips, 384 groups). Never used for training or for any choice.
* **Locked songs**: 8 of the 23 MDB songs, drawn with seed 20260850, in [locked-songs.json](locked-songs.json). Not used again until the final test. The only scores seen for them are the whole-dataset totals in Step 1.
* **Extra real dataset**: see the data list in [DATA.md](DATA.md). It is only opened for the final test.

### Extra real dataset: ENST-Drums (rules written before opening any of its sound)

* The 64 or so "minus-one" recordings: three real drummers playing along to music. This is the part most papers use.
* Drums alone = the `wet_mix` file. Full mix = 2/3 drums + 1/3 music, the usual recipe. Music without drums = the `accompaniment` file alone.
* Labels: `bd` is kick. `sd`, `sd-` and `rs` are snare. All hi-hat and cymbal labels are cymbal, merged within 30 ms. A cross stick (`cs`) is neither right nor wrong. Toms, cowbell and sticks are not labels, so a hit there is a false hit.

### 95% ranges

4,000 random redraws of whole songs, or of whole clip groups (8 clips each). The same redraws are used for all detectors, so differences can be compared directly.

## Development data (the only data used for choices)

* The other 15 MDB songs, drum_only and full_mix. When a model trains on MDB songs, it is scored on songs it did not train on ([folds.json](folds.json), split by song).
* Overlap clips from two other kits: Gogodze (`add-dev`) and Wilkinson (`kit-dev`), 1,536 clips each.
* Music without drums: the 15 development songs with the drum track left out, 14.3 minutes.

**Development score** = the mean of three F1 values: drum_only, full_mix, and the clip F1 (mean of the two kits).

## False-hit limit (set before training)

* At most **10 false hits per minute** on the drumless development music, all three drums together. For scale: T6 makes 26.4 per minute there and ADTOF 0.5.
* Precision on the development clips of at least **80%**.

A model over either limit is reported, but it can not be chosen.

## Seeds and choices

* Every main experiment uses at least 3 seeds. We report the average and the worst.
* Cutoffs are picked on development data only.
* The score always comes from the saved INT8 file, read back from disk. The whole file counts, including any T6 part.
* One model is frozen before the final test. The final test runs once. Nothing changes afterwards.

## Comparison with tiny-drum-onset-detector

That model trained on part of MDB Drums. So the comparison uses only the 11 MIREX 2017 test songs. Some of those songs are in our development set, so this comparison uses separate copies of our models that never saw any MIREX 2017 test song. They run in the final step, after the freeze.

## Changes after the first training runs

* 2026-12-31: the owner gave us 16 neurofunk songs with exact labels and asked to train on them. N01–N12 are training data. N13–N14 are an extra check that is reported next to the development score but is not part of it. N15–N16 were not opened and join the final test. No locked data had been used when this was added.
