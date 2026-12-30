# Where the detector loses hits

These traces cover 21,719 labelled hits across 5,032 development clips at both tolerances. The three columns in the event file are the 8,568-byte control, the full-precision correction, and its shipped-format INT8 representation in the separate 10,000-byte experiment. No song or feature vectors are included. [Development results](../SCORES.md) · [Test panels](TESTS.md)

Comparing the independent numerical and JavaScript implementations of the INT8 correction gave 0 cutoff disagreements in 565,821 scores. In contrast, quantizing the correction moved 0 scores above cutoff and 1 below. The largest quantization change was 0.030135. See [quantization by class](dev-quantization.csv).

## Quiet snare contacts at ±50 ms

| Method | N | No proposal | Invalid | Below 0.1 | 0.1 to cut | Suppressed | Neighbor | Matched | Recall | Below cut / misses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Frozen | 684 | 27 | 0 | 328 | 251 | 4 | 0 | 74 | 10.82% | 94.92% |
| Float correction | 684 | 27 | 0 | 328 | 251 | 4 | 0 | 74 | 10.82% | 94.92% |
| Export | 684 | 27 | 0 | 328 | 251 | 4 | 0 | 74 | 10.82% | 94.92% |

## All classes at ±50 ms

| Family | Method | N | Candidate ceiling | Spaced ceiling | Above cut ceiling | Below cut | Suppressed | Neighbor | Found | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kick | Frozen | 6220 | 6214 | 6214 | 4049 | 2165 | 1 | 0 | 4048 | 65.08% |
| Kick | Float correction | 6220 | 6214 | 6214 | 4088 | 2126 | 1 | 0 | 4087 | 65.71% |
| Kick | Export | 6220 | 6214 | 6214 | 4088 | 2126 | 1 | 0 | 4087 | 65.71% |
| Snare | Frozen | 7668 | 7589 | 7582 | 4166 | 3412 | 12 | 6 | 4162 | 54.28% |
| Snare | Float correction | 7668 | 7589 | 7582 | 4186 | 3392 | 12 | 6 | 4182 | 54.54% |
| Snare | Export | 7668 | 7589 | 7582 | 4186 | 3392 | 12 | 6 | 4182 | 54.54% |
| Cymbal | Frozen | 7831 | 7821 | 7820 | 5938 | 1883 | 0 | 0 | 5938 | 75.83% |
| Cymbal | Float correction | 7831 | 7821 | 7820 | 5964 | 1857 | 0 | 0 | 5964 | 76.16% |
| Cymbal | Export | 7831 | 7821 | 7820 | 5964 | 1857 | 0 | 0 | 5964 | 76.16% |

Matched timestamps shifted on 0 retained contacts. Newly recovered and lost contacts are separate in the per-clip file.

## Quiet snare contacts at ±25 ms

| Method | N | No proposal | Invalid | Below 0.1 | 0.1 to cut | Suppressed | Neighbor | Matched | Recall | Below cut / misses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Frozen | 684 | 67 | 0 | 328 | 222 | 0 | 0 | 67 | 9.80% | 89.14% |
| Float correction | 684 | 67 | 0 | 328 | 222 | 0 | 0 | 67 | 9.80% | 89.14% |
| Export | 684 | 67 | 0 | 328 | 222 | 0 | 0 | 67 | 9.80% | 89.14% |

## All classes at ±25 ms

| Family | Method | N | Candidate ceiling | Spaced ceiling | Above cut ceiling | Below cut | Suppressed | Neighbor | Found | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kick | Frozen | 6220 | 6207 | 6207 | 4032 | 2175 | 12 | 0 | 4020 | 64.63% |
| Kick | Float correction | 6220 | 6207 | 6207 | 4071 | 2136 | 12 | 0 | 4059 | 65.26% |
| Kick | Export | 6220 | 6207 | 6207 | 4071 | 2136 | 12 | 0 | 4059 | 65.26% |
| Snare | Frozen | 7668 | 7507 | 7506 | 4129 | 3378 | 8 | 0 | 4121 | 53.74% |
| Snare | Float correction | 7668 | 7507 | 7506 | 4149 | 3358 | 8 | 0 | 4141 | 54.00% |
| Snare | Export | 7668 | 7507 | 7506 | 4149 | 3358 | 8 | 0 | 4141 | 54.00% |
| Cymbal | Frozen | 7831 | 7776 | 7776 | 5842 | 1934 | 47 | 0 | 5795 | 74.00% |
| Cymbal | Float correction | 7831 | 7776 | 7776 | 5868 | 1908 | 47 | 0 | 5821 | 74.33% |
| Cymbal | Export | 7831 | 7776 | 7776 | 5868 | 1908 | 47 | 0 | 5821 | 74.33% |

Matched timestamps shifted on 0 retained contacts. Newly recovered and lost contacts are separate in the per-clip file.

The one-to-one ceiling includes neighboring targets of the same family. The spaced ceiling also enforces 70, 40 and 26 ms separations for kick, snare and cymbal. The stage of a miss uses the best local proposal and can share it with another target. A remaining unmatched output inside a target window means a neighbor took the match. These local failure counts need not equal differences between ceilings.

[All development clips](dev-changes.csv) · [Per class](dev-flow.csv) · [Overlaps and quiet contacts](dev-misses.csv) · [684 soft snares](dev-quiet.csv) · [Three-way contacts](dev-triples.csv) · [Timestamp changes](dev-timing.csv) · [All labelled contacts](dev-ledger.json.gz)

In the quiet table, the passes mask uses bit 1 for kick, 2 for snare and 4 for cymbal. A value of 7 passes all three thresholds on that proposal. Maximum scores are rounded to six decimals after the stage decision. Matched offsets are relative to the label. In the compressed ledger, offsets are in microseconds, class order is kick, snare and cymbal, and the contacts in each clip are grouped by class and ordered by reference time.
