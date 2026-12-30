# Sundrift · Independent and historical scores

**Scoring in progress.** 2 of 11 test panels scored. · [Development results](../SCORES.md) · [Frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599)

[Unseen kits and intervals](FRESH.md) · [All development trials](EXPERIMENTS.md)

Each row compares the 8,568-byte frozen control and the single 10,000-byte export. Only the two fresh drum kits provide a new test. Historical scores, other reserves and replications never enter selection. The playable version is unchanged. Pairs in a cell show the control first. All differences use unrounded values.

## ±50 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |
| Fresh kits | 3072 | 6984 | 4756 → 4776 | 85.55% → 85.67% | 68.10% → 68.38% | 75.84% → 76.06% | 803 → 799 | 14.20 → 14.13 |

### Changes at ±50 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 767 → 763 | 0 | 4 | 20 | 0 |

### Each instrument at ±50 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |
| Fresh kits | Kick | 1323/1536 · 86.13% → 1330/1536 · 86.59% | 88.85% → 89.02% | 87.47% → 87.79% | 166 → 164 | 0 | 2 | 7 | 0 |
| Fresh kits | Snare | 1286/2280 · 56.40% → 1290/2280 · 56.58% | 70.20% → 70.34% | 62.55% → 62.71% | 546 → 544 | 0 | 2 | 4 | 0 |
| Fresh kits | Cymbal | 2147/3168 · 67.77% → 2156/3168 · 68.06% | 95.93% → 95.95% | 79.43% → 79.63% | 91 | 0 | 0 | 9 | 0 |

## ±25 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |
| Fresh kits | 3072 | 6984 | 4737 → 4757 | 85.21% → 85.33% | 67.83% → 68.11% | 75.53% → 75.75% | 822 → 818 | 14.53 → 14.46 |

### Changes at ±25 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 786 → 782 | 0 | 4 | 20 | 0 |

### Each instrument at ±25 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |
| Fresh kits | Kick | 1320/1536 · 85.94% → 1327/1536 · 86.39% | 88.65% → 88.82% | 87.27% → 87.59% | 169 → 167 | 0 | 2 | 7 | 0 |
| Fresh kits | Snare | 1272/2280 · 55.79% → 1276/2280 · 55.96% | 69.43% → 69.57% | 61.87% → 62.03% | 560 → 558 | 0 | 2 | 4 | 0 |
| Fresh kits | Cymbal | 2145/3168 · 67.71% → 2154/3168 · 67.99% | 95.84% → 95.86% | 79.36% → 79.56% | 93 | 0 | 0 | 9 | 0 |

## Reading the numbers

A false call is a detection left after class-specific one-to-one matching of the full clip. FP changes compare unmatched calls of the same family within the same tolerance. A changed timestamp inside that window may remain paired. A gained or lost hit compares the reference match, independently of false alarms. A dash marks recall and F1 when a panel has no positive labels. Durations use seconds and rates use false calls per minute.

Uncertainty uses 5,000 paired resamples of whole clusters, preserving matched backgrounds. Confidence intervals are conditional on the sound sources. Clips with the same sound libraries are not independent recordings. Test panels with distinct class distributions stay separate. Input timestamps lying exactly on the grid, a common candidate within tolerance, and a common matched output are separate measures. The historical 1,080 target uses mode/triple in the subgroup file, not every three-way coincidence.

All files are anonymous. Frozen and Export are the official comparison. Float correction changes only the additional weights. The original prediction path and calls are checked against saved records for every historical panel. The latest status is based on sealed scores only.

[Panels, timings and class rates](transfer-panels.csv) · [Paired uncertainty](transfer-deltas.csv) · [All class changes](transfer-changes.csv) · [Per clip](transfer-clips.csv) · [Quantization differences](transfer-quantization.csv)

[Where hits were lost](transfer-causes.csv) · [Candidate capacity](transfer-capacity.csv) · [Three-way contacts](transfer-triples.csv) · [Groups](transfer-groups.csv) · [Recall slices](transfer-subsets.csv) · [Machine-readable results](transfer.json.gz)
