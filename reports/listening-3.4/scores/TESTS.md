# Sundrift · Independent and historical scores

**Scoring in progress.** 1 of 11 test panels are scored. · [Development results](../SCORES.md) · [Frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599)

Each row compares the 8,568-byte frozen control and the single 10,000-byte export. Only the two fresh drum kits provide a new test. Historical scores, other reserves and replications never enter selection. The playable version is unchanged. Pairs in a cell show the control first. All differences use unrounded values.

## ±50 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |

### Changes at ±50 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |

### Each instrument at ±50 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |

## ±25 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |

### Changes at ±25 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |

### Each instrument at ±25 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |

## Reading the numbers

A false call is a detection left after class-specific one-to-one matching of the full clip. FP changes compare unmatched calls of the same family within the same tolerance. A changed timestamp inside that window may remain paired. A gained or lost hit compares the reference match, independently of false alarms. A dash marks recall and F1 when a panel has no positive labels. Durations use seconds and rates use false calls per minute.

Uncertainty uses 5,000 paired resamples of whole clusters, preserving matched backgrounds. Confidence intervals are conditional on the sound sources. Clips with the same sound libraries are not independent recordings. Test panels with distinct class distributions stay separate. Input timestamps lying exactly on the grid, a common candidate within tolerance, and a common matched output are separate measures. The historical 1,080 target uses mode/triple in the subgroup file, not every three-way coincidence.

All files are anonymous. Frozen and Export are the official comparison. Float correction changes only the additional weights. The original prediction path and calls are checked against saved records for every historical panel. The latest status is based on sealed scores only.

[Panels, timings and class rates](transfer-panels.csv) · [Paired uncertainty](transfer-deltas.csv) · [All class changes](transfer-changes.csv) · [Per clip](transfer-clips.csv) · [Quantization differences](transfer-quantization.csv)

[Where hits were lost](transfer-causes.csv) · [Candidate capacity](transfer-capacity.csv) · [Three-way contacts](transfer-triples.csv) · [Groups](transfer-groups.csv) · [Recall slices](transfer-subsets.csv) · [Machine-readable results](transfer.json.gz)
