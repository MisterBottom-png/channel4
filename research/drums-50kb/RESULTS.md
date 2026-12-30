# Drum detector in 50,000 bytes: results

Research only. Nothing here changes the game, `main`, `sundrift` or `sundrift-research`.
This file is kept up to date as work goes on. Last update: 2026-12-30.

## Status

| Step | What | State |
| --- | --- | --- |
| 1B | Real songs (MDB Drums): reproduce T6 and ADTOF | Done, matches |
| 1A | Overlap clips (kit-reserve): reproduce T6 | Running |
| 2 | Lock the final test | Done, see `LOCKED.md` |
| 3 | Re-pick the T6 cymbal cutoff on development data | Waiting for step 1A |
| 4 | Train detectors up to 50,000 bytes | Not started |
| 5 | Final test, once | Not started |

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
