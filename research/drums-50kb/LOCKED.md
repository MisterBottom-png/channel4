# Locked final test

Written on 2026-12-30, before any training. Nothing below may be used to train or tune.

## 1. Eight MDB Drums songs

Picked with a fixed random seed, see `splits/mdb_split.json`:

`numpy.random.default_rng(50000).choice(sorted 23 song names, size=8, replace=False)`

Locked songs: **80sRock, BebopJazz, Britpop, Country1, Grunge, Rock, SwingJazz, Zeppelin**

The other 15 songs are for training and tuning: Beatles, CoolJazz, Disco, FreeJazz, FunkJazz,
FusionJazz, Gospel, Hendrix, LatinJazz, ModalJazz, Punk, Reggae, Rockabilly, Shadows, SpeedMetal.

Note: all 23 songs were already run through T6 and ADTOF to reproduce the old numbers (Step 1),
so the locked songs are not perfectly clean for those two. No new model sees them before Step 5.

## 2. ENST-Drums (extra real, human-labelled set)

- Source: https://zenodo.org/records/7432188 (open download, no request needed).
- Licence: CC BY-NC-ND 4.0, research use only. Cite Gillet and Richard, ISMIR 2006.
- Three drummers, each on their own kit. Never used in this project before.
- No detector is run on ENST until Step 5. Only the loader and label mapping are written before.
- Label mapping is fixed in `data_tools/ENST.md` before any result is seen.

Fixed on 2026-12-30, after the loader was built and checked, still before any detector was run on ENST:

- Kick = `bd`. Snare = `sd`, `sd-` (snare drum with the wires off) and `rs` (rim shot).
  Cymbal = `chh`, `ohh` and every cymbal label. Toms, cross stick, cowbell, sweep, sticks are not scored.
  `sd-` as snare follows MDB Drums (its "no snares" label is in the snare class) and ADTOF's own label map.
- 4 labels that lie after the end of their audio file are left out.
- Cymbal labels closer than 30 ms count once (same rule as everywhere else). Kick and snare labels are not merged.
- Three ENST sets are scored:
  1. `full_mix`: the 64 "minus-one" tracks, 2/3 drums (wet mix) + 1/3 music, as in the papers (60.9 min). Main ENST number.
  2. `drum_only`: the wet drum mix of the same 64 tracks (main drum-only number), and also all 318 labelled tracks (reported next to it).
  3. `no_drums`: the 64 music files alone (60.9 min): false hits per minute on music without drums.
- Error ranges resample whole tracks; the three drummers play over the same 21 pieces, so ranges by piece are given too.
- Not known: whether ADTOF's public weights were trained on ENST or MDB Drums. Its ENST and MDB numbers may be too good.

## 3. Overlap clips ("kit-reserve")

Rebuilt from the public sounds marked "blind" in `scripts/research/listening/triple/sources.json`.
These clips were already looked at in earlier rounds, so they are a check, not a clean test.
They are never used for training or tuning here.

## Rules for the final run

One model file and its cutoffs are frozen first. Then the locked songs, ENST and the overlap
clips are run once. No change afterwards.
