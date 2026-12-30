# Earlier music analysis results

This page preserves the music benchmarks from the [earlier eight-sheet workbook](initial-results.xlsx). The [current drum comparison](../SCORES.md) supersedes the initial drum trials in that workbook. None of the following measurements used the new drum correction.

## Song structure

Boundary F1 uses published chord features for the Billboard artist split and jazz transfer. The two endpoints are excluded except where explicitly included. No claim is made about the identical Harmonix evaluation or end-to-end accuracy on those recordings. [Structure tests and protocol](../STRUCTURE.md)

| Test | Earlier | Later | Change, pp | Evidence |
| --- | ---: | ---: | ---: | --- |
| Billboard ±0.5 s | 48.73% | 54.04% | +5.31 | 111 tracks, artist split |
| Billboard ±3 s | 63.83% | 66.29% | +2.46 | 111 tracks, artist split |
| Jazz ±0.5 s | 25.35% | 30.77% | +5.42 | 113 tracks, transfer test |
| Jazz ±3 s | 44.54% | 45.18% | +0.64 | Jazz recall fell from 54.59% to 48.22% |
| Billboard endpoints ±0.5 s | 58.63% | 63.22% | +4.59 | Includes two known endpoints per track |
| Billboard endpoints ±3 s | 70.81% | 73.02% | +2.21 | Includes two known endpoints per track |
| Jazz endpoints ±0.5 s | 41.35% | 47.28% | +5.93 | Includes two known endpoints per track |
| Jazz endpoints ±3 s | 56.42% | 58.26% | +1.84 | Includes two known endpoints per track |
| Synthetic changes ±0.5 s | 57.26% | 95.41% | +38.15 | 72 whole audio tests, 104 of 112 found |
| Synthetic changes ±3 s | 70.09% | 97.25% | +27.16 | 72 whole audio tests, 106 of 112 found |

## Pitch tracking and riding

These measurements separate synthetic tracking from real recordings. Simulated riding used 23 runs. Average absolute timing error for beat-aligned inputs changed from 34.9 to 29.0 ms. The 95th percentile rose from 163 to 167 ms. [Listening experiments](../EXPERIMENTS.md) · [Arrangement](../ARRANGEMENT.md)

| Measure | Earlier | Later | Change, pp | Evidence |
| --- | ---: | ---: | ---: | --- |
| Multiple pitches F1 | 88.01% | 96.13% | +8.12 | 640 synthetic mixes with up to four lines |
| Line identity F1 | 61.13% | 95.53% | +34.40 | Switches fell from 1,907 to 94 |
| Lead pitch in crossings | 65.86% | 99.22% | +33.36 | 192 trials with a clear lead-in |
| Quartet pitch F1 | 42.64% | 46.13% | +3.49 | Score-aligned real music |
| Sonata pitch F1 | 43.65% | 34.47% | -9.18 | Score-aligned real music |
| Piano pitch F1 | 56.91% | 47.03% | -9.88 | Score-aligned real music |
| Repeat timing F1 | 22.95% | 34.71% | +11.76 | Simulated releases at ±150 ms |
| Slope agreement on repeats | 65.20% | 71.40% | +6.20 | 30 repeated phrase pairs |

## Recognition beyond drums

The two columns measure the same compact instrument classifier on different audio. They measure transfer between sound sources. No human singing recall is established. The generated vocal proxy had 77.5% F1.

| Instrument F1 | Generated | New bank | Change, pp | Evidence |
| --- | ---: | ---: | ---: | --- |
| Bass | 73.00% | 16.30% | -56.70 | 1,344 generated vs 540 new mixtures |
| Guitar | 54.20% | 22.50% | -31.70 | 1,344 generated vs 540 new mixtures |
| Piano | 27.10% | 34.30% | +7.20 | 1,344 generated vs 540 new mixtures |
| Synth | 63.50% | 3.90% | -59.60 | 1,344 generated vs 540 new mixtures |
| Strings | 62.60% | 38.60% | -24.00 | 1,344 generated vs 540 new mixtures |
