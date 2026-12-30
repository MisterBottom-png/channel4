# Drum detector in 50,000 bytes: results

**Status: training is running. The final test has not been run yet.**

Code is in [`research/drums-50kb/`](../drums-50kb/). The rules were written before training: [PROTOCOL.md](../drums-50kb/PROTOCOL.md). Data and licences: [DATA.md](../drums-50kb/DATA.md).

## Step 1: the old numbers can be repeated

| Test | Asked for | We got |
| --- | --- | --- |
| Overlap clips, T6 | 4776 of 6984 hits, 799 false, all three drums 73 of 384 | the same |
| Overlap clips, T6, nothing ringing before | 48 of 140 | the same |
| Overlap clips, T6, a cymbal already ringing | 15 of 204 | the same |
| MDB drum_only / full_mix, T6 | 76.2 / 54.0 | 76.2 / 53.9 |
| MDB drum_only / full_mix, ADTOF | 88.6 / 82.9 | 88.6 / 82.8 |

## Step 2: what is locked

* 8 MDB songs, drawn with seed 20260850: 80sRock, Beatles, Britpop, CoolJazz, Gospel, Grunge, ModalJazz, Zeppelin.
* Extra real dataset for the final claim: **ENST-Drums**, three real drummers. Its authors put an open copy on Zenodo in 2026, so no request was needed. It is only opened in the final test.
* Overlap clips from the DRS and Muldjord kits.
* False-hit limit, set before training: at most 10 false hits per minute on music without drums.

## Step 3: a looser cymbal cutoff for T6

Picked on development data only (15 songs, Gogodze and Wilkinson clips). The best value is **0.06**. Anything from 0.05 to 0.10 is about as good.

| Cymbal cutoff | drum_only F1 | full_mix F1 | Clips F1 (mean of 2 kits) | False hits per minute, music without drums |
| --- | --- | --- | --- | --- |
| 0.41 (now) | 73.7 | 54.5 | 79.9 | 26.4 |
| 0.10 | 81.3 | 63.4 | 81.2 | 40.0 |
| **0.06** | **82.5** | **64.2** | **80.3** | **46.8** |

Extra false cymbals with 0.06 instead of 0.41: 25 → 353 on drum_only, 129 → 664 on full_mix, 35 → 736 on the clips. Overall F1 still goes up a lot, because many more real cymbals are found.

T6 is over the false-hit limit with either cutoff. Most of that comes from kicks: 16 false kicks per minute on music without drums.
