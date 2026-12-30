# Drumless recording checks

The 75 recordings were used only to check for regressions after freezing the model. Every drum call counts as a false alarm. Stable anonymous IDs match the [previous study](../ghost-veto.csv). The three caps are historical maximum counts. The direct comparison is against the frozen 8,568-byte detector. The experiment is 10,000 bytes.

**1 recording improved, 74 tied and 0 worsened.** The total changed from 90 to 89 over 5.90 hours. All historical aggregate limits passed.

| Group | Files | Minutes | Frozen | Export | Change | Frozen FP/min | Export FP/min | Cap | Status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Piano | 39 | 81.46 | 2 | 2 | 0 | 0.0246 | 0.0246 | 196 | Pass |
| Quartets | 16 | 103.75 | 50 | 49 | -1 | 0.4819 | 0.4723 | 118 | Pass |
| Piano and strings | 20 | 168.88 | 38 | 38 | 0 | 0.2250 | 0.2250 | — | Tracked |
| All recordings | 75 | 354.09 | 90 | 89 | -1 | 0.2542 | 0.2513 | 314 | Pass |

| Group | Fewer | Same total | More | Worse % | New FP | Removed FP | Retained FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Piano | 0 | 39 | 0 | 0.00% | 0 | 0 | 2 |
| Quartets | 1 | 15 | 0 | 0.00% | 0 | 1 | 49 |
| Piano and strings | 0 | 20 | 0 | 0.00% | 0 | 0 | 38 |
| All recordings | 1 | 74 | 0 | 0.00% | 0 | 1 | 89 |

## Individual changes

No recording had an increase in the total false-call count.

These recordings had at least one removal or substitution. None exchanged one false call for another at the same total.

| ID | Group | Frozen | Export | Change | Kick | Snare | Cymbal | New | Removed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Q10 | Quartets | 19 | 18 | -1 | -1 | 0 | 0 | 0 | 1 |

## By recording type and family

| Group | Drum | Frozen | Export | Change | Retained | New | Removed | Files with more |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Piano | Kick | 2 | 2 | 0 | 2 | 0 | 0 | 0 |
| Piano | Snare | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Piano | Cymbal | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Quartets | Kick | 49 | 48 | -1 | 48 | 0 | 1 | 0 |
| Quartets | Snare | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Quartets | Cymbal | 1 | 1 | 0 | 1 | 0 | 0 | 0 |
| Piano and strings | Kick | 38 | 38 | 0 | 38 | 0 | 0 | 0 |
| Piano and strings | Snare | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Piano and strings | Cymbal | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| All recordings | Kick | 89 | 88 | -1 | 88 | 0 | 1 | 0 |
| All recordings | Snare | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| All recordings | Cymbal | 1 | 1 | 0 | 1 | 0 | 0 | 0 |

Calls are paired within the same recording and family at ±50 ms here. The downloadable counts include ±25 ms. Matching affects which calls are retained, never the number of predictions on a drumless recording. The veto measures false positives only. It cannot measure drum recall or prove what playing technique caused an error.

[All recordings and prior versions](veto-per-recording.csv) · [Every class and recording](veto-changes.csv) · [Summary counts and rates](veto-totals.csv) · [Test panels](TESTS.md) · [All scores](../SCORES.md)
