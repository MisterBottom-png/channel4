# T7 strict: fewer false hits

> Later round: [T7 snares](T7-SNARE.md) replaced T7 strict as the recommended T7.

**T7 strict makes 49 to 82% fewer false hits than the first T7 on music with drums, and finds 8 to 27% fewer real ones.** Against T6 the result is mixed: far fewer false hits on real recordings, neurofunk and E-GMD, about the same number on 60 rendered songs, and more on plain drum loops. It is a complete file of 9,690 bytes. T6, the first T7 and the live game are unchanged.

[Rule, written first](../../scripts/research/listening/t7/STRICT.md) · [Confirmation rule](../../scripts/research/listening/t7/strict/CONFIRM.md) · [Frozen hashes](../../scripts/research/listening/t7/strict/frozen.json) · [Scores](t7/strict/scores.json) · [Confirmation](t7/strict/confirm.json) · [75 recordings](t7/strict/drumless.json) · [Browser](t7/strict/browser.json) · [First T7 report](T7.md)

## Results, ±50 ms

False hits, with kick / snare / cymbal in brackets. The files and rules were frozen and pushed (`21a93cd`) before this test.

| Set | T6 | First T7 | **T7 strict** |
|---|---:|---:|---:|
| MDB, 23 real songs (second look) | 1,042 (643/183/216) | 1,703 (858/202/643) | **667** (387/34/246) |
| Neurofunk N15–N16 (second look) | 130 (33/49/48) | 169 (29/103/37) | **30** (11/11/8) |
| E-GMD mixtures (second look) | 1,486 (454/447/585) | 1,853 (592/314/947) | **942** (290/147/505) |
| Old control, 256 clips (second look) | 87 (25/14/48) | 293 (107/58/128) | **70** (32/11/27) |
| Slakh songs 1–30 (new) | 3,643 (2167/703/773) | 7,471 (3081/1035/3355) | **3,596** (1933/142/1521) |
| Slakh songs 31–60 (new, confirmation) | 4,729 (2867/752/1110) | not run | **4,777** (2625/254/1898) |
| IDMT drum loops, 95 (new) | **389** (25/293/71) | 1,600 (161/1322/117) | 682 (77/541/64) |
| New control, 256 clips (new) | **48** (21/12/15) | 162 (72/30/60) | 58 (33/10/15) |
| New control, 256 more (new, confirmation) | 49 (14/6/29) | not run | **33** (13/6/14) |
| 13 mixtures without drums (second look) | 95 | 41 | **8** |
| 75 recordings without drums, 354 min (second look) | 89 | 0 | **1** |

| Set | Real hits found: T6 | First T7 | **T7 strict** | F1: T6 | First T7 | **T7 strict** |
|---|---:|---:|---:|---:|---:|---:|
| MDB | 3,209 / 7,834 | 5,883 | **4,852** | 53.11 | 76.30 | **72.67** |
| Neurofunk | 964 / 2,331 | 2,132 | **1,962** | 56.29 | 92.06 | **90.77** |
| E-GMD | 6,759 / 13,808 | 10,161 | **7,461** | 61.30 | 78.70 | **67.18** |
| Old control | 3,909 / 4,593 | 4,482 | **4,286** | 91.02 | 95.69 | **95.79** |
| Slakh 1–30 | 18,955 / 36,984 | 29,381 | **23,943** | 63.63 | 79.58 | **74.22** |
| Slakh 31–60 | 14,865 / 32,921 | not run | **17,026** | 56.61 | not run | **62.22** |
| IDMT | 6,692 / 7,909 | 7,748 | **6,488** | 89.29 | 89.80 | **86.05** |
| New control | 3,131 / 3,639 | 3,561 | **3,433** | 91.85 | 96.74 | **96.30** |
| New control, more | 3,092 / 3,569 | not run | **3,373** | 92.16 | not run | **96.72** |

F1 at ±25 ms is within 0.5 points of these except on MDB (70.82) and E-GMD (60.11).

| T7 strict against T6 | Change in false hits, 95% interval | Change in F1, 95% interval |
|---|---:|---:|
| MDB | −375 (−671 to −100) | +19.56 (15.99 to 23.53) |
| E-GMD | −544 (−836 to −250) | +5.88 (3.19 to 8.53) |
| Slakh 1–30 | −47 (−972 to 963) | +10.59 (5.20 to 14.98) |
| IDMT | +293 (92 to 510) | −3.24 (−6.16 to −0.54) |

## What was not reached

- **The goal of fewer false hits than T6 for every drum on real songs.** Cymbals on MDB are 246 against 216.
- **Slakh:** as scored, no fewer false hits than T6 on 60 songs, 8,373 against 8,372. Much of that is the answer key, see the correction below. It finds 21% more real hits for the same number of false ones. More false cymbals and fewer false kicks and snares cancel out.
- **Plain drum loops (IDMT):** worse than T6 in false hits, in hits found and in F1. Most of the extra false hits are snares: 541 against 293.
- **Snares are now often missed.** Found on MDB: 32.6%, against 52.2% for the first T7 and 22.1% for T6. On Slakh, 41.8% and 26.4%, below T6's 44.4% and 31.1%.

## Correction: the Slakh answer key

Found after the test, by looking at the songs with the most false hits. The key lists only kicks, snares and cymbals. Hits on toms, congas, shakers and tambourines were therefore counted as false, although a drum was there. In one song, Track01564, the notes are also 0.32 seconds off from the sound. The tables above are left as they were scored. [This check](../../scripts/research/listening/t7/strict/key.py) takes both out:

| False hits | T6 | First T7 | T7 strict | Retrained |
|---|---:|---:|---:|---:|
| Songs 1–30, as scored | 3,643 | 7,471 | 3,596 | 3,413 |
| Songs 1–30, corrected | 1,592 | 3,930 | **1,462** | 1,697 |
| Songs 31–60, as scored | 4,729 | not run | 4,777 | 5,448 |
| Songs 31–60, corrected, one song left out | 1,914 | not run | **1,146** | 1,710 |

Corrected, T7 strict makes 2,608 false hits against T6's 3,506, which is 26% fewer. The correction was made after seeing the results, and in songs with constant shakers some truly false hits are excused by chance, so it is a softer number than the others. The choice between strict and retrained stays the same: retrained still makes more false hits.

## The original targets

| | Target | T7 strict |
|---|---:|---:|
| Complete file | ≤10,000 bytes | 9,690 |
| MDB F1 | ≥70% | 72.67% (second look) |
| Historical control F1 | ≥90% | 95.79% |
| Historical drumless false calls | ≤10 | 1 |
| Kick F1, MDB / control | not below 69.30 / 93.78% | 79.63 / 98.07% |

MDB is not blind evidence here. The network inside the file is `fin-a`, which was scored on MDB as `unguided` before this work. The rule that picked it used development data only.

## What changed

1. **Higher cutoffs**, set by a rule on development data: at most half of T6's false hits for each drum on mixtures.
2. **No hit in the last 40 to 50 ms of a file.** A ringing sound cut off there makes a click that was called a kick.
3. **A different network of the same design.** Of all trained long networks, only `fin-a` met the whole rule.

Training again with extra weight on wrong-drum errors did not help under the rule. Neither new network qualified at half of T6's false hits.

## The retrained network

One retrained network was frozen beside the primary for comparison, with looser cutoffs. In the first test it looked better on most sets. Changing the pick for that reason would be picking by test score, so a rule was committed first (`2266763`) and both met once more on 30 unused songs and new control clips. It scored higher there, 66.72 against 62.22% F1, but made more false hits, 5,448 against 4,777, and more than T6. The rule required no more false hits, so T7 strict stays. It is a fair starting point if finding more hits matters more later.

A milder set of cutoffs (`t7-mild.bin`) gave no clear gain: 720 false hits and 72.52% on MDB.

## Checks

- Six file tests pass, including refusal of every single damaged byte. The first T7's eight still pass.
- Python and TypeScript give the same 1,095 events on eight development scenes.
- Node and Chromium give the same decisions and network outputs on a three-minute program, with no network requests: 4.0 s and 3.2 s.
- A second scorer with separate code matches all 46 tables exactly.
- The type check passes. 164 of 165 repository tests pass. The one failure needs `Float16Array`, which this Node version lacks, and it fails the same way without this work.

## Test material

IDMT-SMT-Drums V2 (CC BY-NC-ND 4.0) and Slakh2100 (CC BY 4.0) were used for scoring only and are not in the repository. The Slakh songs are the lowest-numbered complete ones in the first 4 GB of the redux archive, without those it marks as omitted. Slakh is rendered from note files, so it is full music but not real recordings. The scorer of the confirmation run was written while the run was going, before any result was seen.

## Reproduce

From `scripts/research/listening/t7/strict`, with `run.mjs`'s config listing the dataset folders:

```
python slakh.py SLAKH_AUDIO SLAKH_MIDI SONGS
node run.mjs CONFIG.json OUT 0 1 && node score.mjs OUT scores.json
node confirm.mjs SONGS OUT2 0 1 && node confirm-score.mjs OUT2 confirm.json
node drumless.mjs AUDIO IDS.json OUT3 0 1 && node drumless.mjs OUT3 drumless.json
node --test strict.test.mjs && node browser.mjs browser.json
```
