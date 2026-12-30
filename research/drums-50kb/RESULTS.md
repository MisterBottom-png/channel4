# Drum detector in 50,000 bytes: results

Research only. Nothing here changes the game, `main`, `sundrift` or `sundrift-research`.
This file is kept up to date as work goes on. Last update: 2026-12-30.

## Status

| Step | What | State |
| --- | --- | --- |
| 1A | Overlap clips (kit-reserve): reproduce T6 | Done, every published number matches |
| 1B | Real songs (MDB Drums): reproduce T6 and ADTOF | Done, matches |
| 2 | Lock the final test | Done, see `LOCKED.md` (8 MDB songs + ENST-Drums + kit-reserve) |
| 3 | Re-pick the T6 cymbal cutoff on development data | Done: 0.06 instead of 0.41 |
| 4 | Train detectors up to 50,000 bytes | Running |
| 5 | Final test, once | Not started |

## Step 1A: overlap clips (kit-reserve)

The private clip files were gone, so the clips were rebuilt from the pinned public sounds
(711 sample files, every git blob id checked) with the unchanged `triple/mixtures.mjs`.

| T6 on kit-reserve (3,072 clips, 384 groups) | Rebuilt here | Published |
| --- | ---: | ---: |
| Hits found | 4776 of 6984 | 4776 of 6984 |
| False hits | 799 | 799 |
| All three drums found | 73 of 384 | 73 of 384 |
| ... with no earlier drum ringing | 48 of 140 | 48 of 140 |
| ... with an earlier cymbal ringing | 15 of 204 | 15 of 204 |
| ... with an earlier snare ringing | 10 of 40 | 10 of 40 |

Also equal: the per-group table (0 of 384 groups differ), the per-clip false-hit table (0 of 3,072 clips differ),
and the two development panels (Gogodze `add-dev`: 2619 of 3464, 304 false; Wilkinson `kit-dev`: 2450 of 3576, 277 false).
`python -m d50.kits verify` runs 408 checks against the published tables; all 408 match.
The clips cannot be proven bit-identical (no audio hash was ever published), but T6 sees them the same.

## Step 3: T6 cymbal cutoff, picked again on development data only

Data: the 15 development MDB songs and the two development kits (Gogodze, Wilkinson). Kick 0.51 and snare 0.57 stay.
S = mean of the three F1 values. "False cymbals" = cymbal hits with no label nearby.

| Cymbal cutoff | drum_only F1 | full_mix F1 | kit clips F1 | S | False cymbals: drum_only / full_mix / kits | False cymbals per minute on music without drums |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.41 (T6 as shipped) | 79.65 | 56.30 | 79.89 | 71.95 | 64 / 140 / 35 | 6.1 |
| 0.20 | 84.13 | 61.44 | 81.25 | 75.61 | 190 / 319 / 181 | 11.2 |
| 0.15 | 85.28 | 62.96 | 81.45 | 76.56 | 244 / 384 / 257 | 13.6 |
| 0.10 | 86.08 | 64.33 | 81.14 | 77.18 | 333 / 520 / 445 | 17.8 |
| **0.06 (best S)** | 87.14 | 65.12 | 80.29 | **77.52** | 436 / 704 / 735 | 23.9 |
| 0.04 | 87.44 | 65.37 | 79.00 | 77.27 | 516 / 870 / 1077 | 28.2 |

So the old cutoff was too strict: 0.06 gives +7.5 F1 on drum_only and +8.8 on full_mix.
The price is real: about 7 times more false cymbals on the songs (64 to 436 and 140 to 704),
20 times more on the kit clips (35 to 735), and 4 times more on music without drums (6.1 to 23.9 per minute).
On the kit clips alone the best cutoff is 0.15; below that the clips get worse.
"T6 with cymbal cutoff 0.06" is carried to the final test as an extra baseline.

## Step 4 so far (development data only; nothing here is a final number)

All models below are one network 361-84-40-3 on T6's 361 input features, INT8, 47,520 bytes, scored from the saved file,
3 seeds, 5 song folds. Cutoffs are picked for the best S with at most 6 false hits per minute on music without drums.

| Training data | S mean (worst) | drum_only | full_mix | kit clips | False hits/min, no drums |
| --- | ---: | ---: | ---: | ---: | ---: |
| T6 as shipped (for scale; it breaks the limit) | 71.95 | 79.65 | 56.30 | 79.89 | 24.6 |
| Clips only | 59.12 (57.52) | 67.12 | 34.08 | 76.16 | 5.8 |
| Real songs only (MDB) | 65.05 (64.49) | 82.39 | 59.61 | 53.15 | 5.7 |
| Both | 73.19 (72.44) | 83.57 | 59.45 | 76.55 | 5.8 |
| Both + IDMT | 74.44 (73.54) | 86.36 | 60.26 | 76.71 | 5.9 |
| Both + E-GMD | 76.47 (75.40) | 88.93 | 63.11 | 77.38 | 5.9 |

With a loose cutoff of 0.5 the "both + E-GMD" model scores 91.0 / 73.5 / 83.9, but then it makes 32 false hits per minute
on music without drums. So the false hits on other instruments (guitar strums, bass notes, voices) are the main problem now.
Slakh (many hours of music without drums) and the hard-case mixes are being added next.

## Step 1B: real songs (MDB Drums, 23 songs)

Scoring: hits are matched one-to-one within 50 ms, per drum. F1 is pooled over kick, snare and cymbal
(all true hits, false hits and misses are added up first). KD = kick, SD = snare, HH and CY = cymbal;
cymbal labels closer than 30 ms count as one. Toms and other percussion are not scored.

| Detector | drum_only F1 | full_mix F1 | Target from the task |
| --- | ---: | ---: | --- |
| T6 (10,000 bytes) | 76.24 | 53.95 | 76.2 / 54.0 |
| ADTOF (default cutoffs, hi-hat + cymbal merged) | 88.64 | 82.85 | 88.6 / 82.9 |

Both match.

What it took to match T6: the songs are 44.1 kHz and T6 needs 48 kHz. The resampler matters.
With `soxr` (quality HQ) and the two stereo channels kept apart, the numbers match.
With ffmpeg's default resampler T6 gets 75.82 / 53.68. With a mono downmix T6 gets 55.67 on full_mix.
All later work uses `soundfile` + `soxr` HQ + stereo, see `d50/audio.py`.

ADTOF details: classes 35 (kick), 38 (snare), 42 (hi-hat) and 49 (cymbal). Hi-hat and cymbal hits
closer than 30 ms count as one cymbal hit. Tom hits (47) are dropped.

## How to repeat

```bash
# one-time setup (data lives outside the repo, in /home/user/drums-data)
python3 -m venv /home/user/drums-data/venv && . /home/user/drums-data/venv/bin/activate
pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
pip install numpy scipy soundfile soxr librosa mir_eval pretty_midi
cd /home/user/channel4 && npm ci

# MDB Drums (CC BY-NC-SA 4.0) and ADTOF-pytorch
curl -L -o mdbdrums.zip https://codeload.github.com/CarlSouthall/MDBDrums/zip/refs/heads/master   # unzip to /home/user/drums-data/mdb
curl -L -o adtof.zip https://codeload.github.com/xavriley/ADTOF-pytorch/zip/refs/heads/main      # unzip, then: pip install -e ADTOF-pytorch-main

cd research/drums-50kb
PYTHONPATH=. python data_tools/build_mdb.py                                   # writes the MDB manifests
PYTHONPATH=. python extract.py /home/user/drums-data/manifests/mdb_drum_only.json   # runs T6, saves hits + features
PYTHONPATH=. python extract.py /home/user/drums-data/manifests/mdb_full_mix.json
PYTHONPATH=. python run_adtof.py /home/user/drums-data/cache/adtof_mdb.json    # runs ADTOF on all songs
```
