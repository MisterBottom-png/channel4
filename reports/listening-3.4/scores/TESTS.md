# Sundrift · Independent and historical scores

**Scoring in progress.** 6 of 11 test panels scored. · [Development results](../SCORES.md) · [Frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599)

[Unseen kits and intervals](FRESH.md) · [All development trials](EXPERIMENTS.md)

Each row compares the 8,568-byte frozen control and the single 10,000-byte export. Only the two fresh drum kits provide a new test. Historical scores, other reserves and replications never enter selection. The playable version is unchanged. Pairs in a cell show the control first. All differences use unrounded values.

## ±50 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |
| Historical 1,080 | 1080 | 1080 | 758 → 762 | 87.43% → 87.29% | 70.19% → 70.56% | 77.86% → 78.03% | 109 → 111 | 2.50 → 2.54 |
| Fresh kits | 3072 | 6984 | 4756 → 4776 | 85.55% → 85.67% | 68.10% → 68.38% | 75.84% → 76.06% | 803 → 799 | 14.20 → 14.13 |
| Original reserve | 64 | 2571 | 2207 → 2213 | 99.15% | 85.84% → 86.08% | 92.02% → 92.15% | 19 | 1.73 |
| Harder reserve | 64 | 1098 | 952 → 954 | 98.14% → 98.25% | 86.70% → 86.89% | 92.07% → 92.22% | 18 → 17 | 2.06 → 1.94 |
| Pitched reserve | 128 | 924 | 738 → 742 | 93.54% → 93.57% | 79.87% → 80.30% | 86.16% → 86.43% | 51 | 3.34 |

### Changes at ±50 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Historical 1,080 | +0.17 pp | -0.19 to 0.55 | 7 → 6 | 102 → 105 | 5 | 3 | 5 | 1 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 767 → 763 | 0 | 4 | 20 | 0 |
| Original reserve | +0.13 pp | 0.04 to 0.24 | 0 | 19 | 0 | 0 | 6 | 0 |
| Harder reserve | +0.15 pp | 0.00 to 0.32 | 0 | 18 → 17 | 0 | 1 | 2 | 0 |
| Pitched reserve | +0.27 pp | 0.06 to 0.51 | 7 | 44 | 0 | 0 | 4 | 0 |

### Each instrument at ±50 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |
| Historical 1,080 | Kick | 267/348 · 76.72% → 272/348 · 78.16% | 85.30% → 85.00% | 80.79% → 81.44% | 46 → 48 | 5 | 3 | 5 | 0 |
| Historical 1,080 | Snare | 148/319 · 46.39% | 84.09% | 59.80% | 28 | 0 | 0 | 0 | 0 |
| Historical 1,080 | Cymbal | 343/413 · 83.05% → 342/413 · 82.81% | 90.74% → 90.72% | 86.73% → 86.58% | 35 | 0 | 0 | 0 | 1 |
| Fresh kits | Kick | 1323/1536 · 86.13% → 1330/1536 · 86.59% | 88.85% → 89.02% | 87.47% → 87.79% | 166 → 164 | 0 | 2 | 7 | 0 |
| Fresh kits | Snare | 1286/2280 · 56.40% → 1290/2280 · 56.58% | 70.20% → 70.34% | 62.55% → 62.71% | 546 → 544 | 0 | 2 | 4 | 0 |
| Fresh kits | Cymbal | 2147/3168 · 67.77% → 2156/3168 · 68.06% | 95.93% → 95.95% | 79.43% → 79.63% | 91 | 0 | 0 | 9 | 0 |
| Original reserve | Kick | 633/719 · 88.04% → 637/719 · 88.60% | 99.84% | 93.57% → 93.88% | 1 | 0 | 0 | 4 | 0 |
| Original reserve | Snare | 632/744 · 84.95% | 98.90% | 91.40% | 7 | 0 | 0 | 0 | 0 |
| Original reserve | Cymbal | 942/1108 · 85.02% → 944/1108 · 85.20% | 98.85% | 91.41% → 91.52% | 11 | 0 | 0 | 2 | 0 |
| Harder reserve | Kick | 351/370 · 94.86% → 353/370 · 95.41% | 98.04% → 98.33% | 96.43% → 96.84% | 7 → 6 | 0 | 1 | 2 | 0 |
| Harder reserve | Snare | 288/350 · 82.29% | 99.31% | 90.00% | 2 | 0 | 0 | 0 | 0 |
| Harder reserve | Cymbal | 313/378 · 82.80% | 97.20% | 89.43% | 9 | 0 | 0 | 0 | 0 |
| Pitched reserve | Kick | 280/328 · 85.37% → 283/328 · 86.28% | 93.96% → 94.02% | 89.46% → 89.98% | 18 | 0 | 0 | 3 | 0 |
| Pitched reserve | Snare | 235/326 · 72.09% → 236/326 · 72.39% | 97.92% → 97.93% | 83.04% → 83.25% | 5 | 0 | 0 | 1 | 0 |
| Pitched reserve | Cymbal | 223/270 · 82.59% | 88.84% | 85.60% | 28 | 0 | 0 | 0 | 0 |

## ±25 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |
| Historical 1,080 | 1080 | 1080 | 757 → 761 | 87.31% → 87.17% | 70.09% → 70.46% | 77.76% → 77.93% | 110 → 112 | 2.52 → 2.57 |
| Fresh kits | 3072 | 6984 | 4737 → 4757 | 85.21% → 85.33% | 67.83% → 68.11% | 75.53% → 75.75% | 822 → 818 | 14.53 → 14.46 |
| Original reserve | 64 | 2571 | 2207 → 2213 | 99.15% | 85.84% → 86.08% | 92.02% → 92.15% | 19 | 1.73 |
| Harder reserve | 64 | 1098 | 952 → 954 | 98.14% → 98.25% | 86.70% → 86.89% | 92.07% → 92.22% | 18 → 17 | 2.06 → 1.94 |
| Pitched reserve | 128 | 924 | 738 → 742 | 93.54% → 93.57% | 79.87% → 80.30% | 86.16% → 86.43% | 51 | 3.34 |

### Changes at ±25 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Historical 1,080 | +0.17 pp | -0.19 to 0.55 | 7 → 6 | 103 → 106 | 5 | 3 | 5 | 1 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 786 → 782 | 0 | 4 | 20 | 0 |
| Original reserve | +0.13 pp | 0.04 to 0.24 | 0 | 19 | 0 | 0 | 6 | 0 |
| Harder reserve | +0.15 pp | 0.00 to 0.32 | 0 | 18 → 17 | 0 | 1 | 2 | 0 |
| Pitched reserve | +0.27 pp | 0.06 to 0.51 | 7 | 44 | 0 | 0 | 4 | 0 |

### Each instrument at ±25 ms

| Panel | Family | Matches and recall | Precision | F1 | False | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | Kick | 110/120 · 91.67% | 67.48% → 66.27% | 77.74% → 76.92% | 53 → 56 | 3 | 0 | 0 | 0 |
| Historical 540 | Snare | 84/119 · 70.59% | 87.50% | 78.14% | 12 | 0 | 0 | 0 | 0 |
| Historical 540 | Cymbal | 25/127 · 19.69% | 54.35% → 55.56% | 28.90% → 29.07% | 21 → 20 | 0 | 1 | 0 | 0 |
| Historical 1,080 | Kick | 266/348 · 76.44% → 271/348 · 77.87% | 84.98% → 84.69% | 80.48% → 81.14% | 47 → 49 | 5 | 3 | 5 | 0 |
| Historical 1,080 | Snare | 148/319 · 46.39% | 84.09% | 59.80% | 28 | 0 | 0 | 0 | 0 |
| Historical 1,080 | Cymbal | 343/413 · 83.05% → 342/413 · 82.81% | 90.74% → 90.72% | 86.73% → 86.58% | 35 | 0 | 0 | 0 | 1 |
| Fresh kits | Kick | 1320/1536 · 85.94% → 1327/1536 · 86.39% | 88.65% → 88.82% | 87.27% → 87.59% | 169 → 167 | 0 | 2 | 7 | 0 |
| Fresh kits | Snare | 1272/2280 · 55.79% → 1276/2280 · 55.96% | 69.43% → 69.57% | 61.87% → 62.03% | 560 → 558 | 0 | 2 | 4 | 0 |
| Fresh kits | Cymbal | 2145/3168 · 67.71% → 2154/3168 · 67.99% | 95.84% → 95.86% | 79.36% → 79.56% | 93 | 0 | 0 | 9 | 0 |
| Original reserve | Kick | 633/719 · 88.04% → 637/719 · 88.60% | 99.84% | 93.57% → 93.88% | 1 | 0 | 0 | 4 | 0 |
| Original reserve | Snare | 632/744 · 84.95% | 98.90% | 91.40% | 7 | 0 | 0 | 0 | 0 |
| Original reserve | Cymbal | 942/1108 · 85.02% → 944/1108 · 85.20% | 98.85% | 91.41% → 91.52% | 11 | 0 | 0 | 2 | 0 |
| Harder reserve | Kick | 351/370 · 94.86% → 353/370 · 95.41% | 98.04% → 98.33% | 96.43% → 96.84% | 7 → 6 | 0 | 1 | 2 | 0 |
| Harder reserve | Snare | 288/350 · 82.29% | 99.31% | 90.00% | 2 | 0 | 0 | 0 | 0 |
| Harder reserve | Cymbal | 313/378 · 82.80% | 97.20% | 89.43% | 9 | 0 | 0 | 0 | 0 |
| Pitched reserve | Kick | 280/328 · 85.37% → 283/328 · 86.28% | 93.96% → 94.02% | 89.46% → 89.98% | 18 | 0 | 0 | 3 | 0 |
| Pitched reserve | Snare | 235/326 · 72.09% → 236/326 · 72.39% | 97.92% → 97.93% | 83.04% → 83.25% | 5 | 0 | 0 | 1 | 0 |
| Pitched reserve | Cymbal | 223/270 · 82.59% | 88.84% | 85.60% | 28 | 0 | 0 | 0 | 0 |

## What the two historical checks reveal

The 1,080-case result gained five true kicks but lost one true cymbal. It introduced five false kicks and removed three. None of the 72 tagged triple groups improved. All 40 missed snares in those groups had a candidate below cutoff. Snare recall across that entire panel stayed at 148/319. In the 540 clips, all 102 missed cymbals had a proposal but its best local score did not reach cutoff. Increasing sensitivity is risky because the control already made 86 errors on that panel.

| Panel | ms | Method | Tagged clips | Tagged kick | Tagged snare | Tagged cymbal | True groups | Common proposal | All pass on one proposal | Complete | Same tick |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 50 | Frozen | 90 | 30/32 · 93.75% | 16/29 · 55.17% | 9/29 · 31.03% | 3 | 3 | 0 | 0 | 0 |
| Historical 540 | 50 | Export | 90 | 30/32 · 93.75% | 16/29 · 55.17% | 9/29 · 31.03% | 3 | 3 | 0 | 0 | 0 |
| Historical 540 | 25 | Frozen | 90 | 30/32 · 93.75% | 16/29 · 55.17% | 9/29 · 31.03% | 3 | 3 | 0 | 0 | 0 |
| Historical 540 | 25 | Export | 90 | 30/32 · 93.75% | 16/29 · 55.17% | 9/29 · 31.03% | 3 | 3 | 0 | 0 | 0 |
| Historical 1,080 | 50 | Frozen | 72 | 62/72 · 86.11% | 32/72 · 44.44% | 53/72 · 73.61% | 72 | 72 | 12 | 17 | 6 |
| Historical 1,080 | 50 | Export | 72 | 62/72 · 86.11% | 32/72 · 44.44% | 53/72 · 73.61% | 72 | 72 | 12 | 17 | 6 |
| Historical 1,080 | 25 | Frozen | 72 | 62/72 · 86.11% | 32/72 · 44.44% | 53/72 · 73.61% | 72 | 72 | 12 | 17 | 6 |
| Historical 1,080 | 25 | Export | 72 | 62/72 · 86.11% | 32/72 · 44.44% | 53/72 · 73.61% | 72 | 72 | 12 | 17 | 6 |

The 540 panel labels 90 clips by trial type. Only three time neighborhoods actually contain all three drum families. In contrast all 72 tagged triples in the 1,080 panel have a kick, snare and cymbal. A complete triple can match on several nearby proposals. Same tick requires the identical timestamp for all three matches.

## Reading the numbers

A false call is a detection left after class-specific one-to-one matching of the full clip. FP changes compare unmatched calls of the same family within the same tolerance. A changed timestamp inside that window may remain paired. A gained or lost hit compares the reference match, independently of false alarms. A dash marks recall and F1 when a panel has no positive labels. Durations use seconds and rates use false calls per minute.

Uncertainty uses 5,000 paired resamples of whole clusters, preserving matched backgrounds. Confidence intervals are conditional on the sound sources. Clips with the same sound libraries are not independent recordings. Test panels with distinct class distributions stay separate. Input timestamps lying exactly on the grid, a common candidate within tolerance, and a common matched output are separate measures. The historical 1,080 target uses mode/triple in the subgroup file, not every three-way coincidence.

All files are anonymous. Frozen and Export are the official comparison. Float correction changes only the additional weights. The original prediction path and calls are checked against saved records for every historical panel. The latest status is based on sealed scores only.

[Panels, timings and class rates](transfer-panels.csv) · [Paired uncertainty](transfer-deltas.csv) · [All class changes](transfer-changes.csv) · [Per clip](transfer-clips.csv) · [Quantization differences](transfer-quantization.csv)

[Where hits were lost](transfer-causes.csv) · [Candidate capacity](transfer-capacity.csv) · [Three-way contacts](transfer-triples.csv) · [Groups](transfer-groups.csv) · [Recall slices](transfer-subsets.csv) · [Machine-readable results](transfer.json.gz)
