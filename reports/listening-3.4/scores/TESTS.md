# Sundrift · Independent and historical scores

[Decision and remaining limits](../TRANSFER.md) · [Development results](../SCORES.md) · [Frozen decision](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599)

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
| String clips | 120 | 0 | 0 | — | — | — | 217 | 20.69 |
| Other kits | 480 | 7379 | 3684 → 3705 | 83.50% → 83.60% | 49.93% → 50.21% | 62.49% → 62.74% | 728 → 727 | 17.38 → 17.36 |
| Quiet repeat | 480 | 7248 | 3397 → 3411 | 88.21% → 88.16% | 46.87% → 47.06% | 61.21% → 61.37% | 454 → 458 | 10.84 → 10.93 |
| Dense repeat | 224 | 2269 | 1149 → 1152 | 84.61% → 84.77% | 50.64% → 50.77% | 63.36% → 63.51% | 209 → 207 | 10.96 → 10.86 |
| Wire resonance | 432 | 6822 | 4101 → 4141 | 85.53% → 85.93% | 60.11% → 60.70% | 70.60% → 71.15% | 694 → 678 | 27.16 → 26.53 |

### Changes at ±50 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Historical 1,080 | +0.17 pp | -0.19 to 0.55 | 7 → 6 | 102 → 105 | 5 | 3 | 5 | 1 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 767 → 763 | 0 | 4 | 20 | 0 |
| Original reserve | +0.13 pp | 0.04 to 0.24 | 0 | 19 | 0 | 0 | 6 | 0 |
| Harder reserve | +0.15 pp | 0.00 to 0.32 | 0 | 18 → 17 | 0 | 1 | 2 | 0 |
| Pitched reserve | +0.27 pp | 0.06 to 0.51 | 7 | 44 | 0 | 0 | 4 | 0 |
| String clips | — | — | 217 | 0 | 2 | 2 | 0 | 0 |
| Other kits | +0.25 pp | 0.14 to 0.36 | 240 → 236 | 488 → 491 | 11 | 12 | 22 | 1 |
| Quiet repeat | +0.15 pp | 0.05 to 0.27 | 50 → 49 | 404 → 409 | 11 | 7 | 15 | 1 |
| Dense repeat | +0.15 pp | -0.03 to 0.34 | 27 | 182 → 180 | 2 | 4 | 4 | 1 |
| Wire resonance | +0.54 pp | 0.32 to 0.79 | 18 | 676 → 660 | 2 | 18 | 40 | 0 |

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
| String clips | Kick | — | 0.00% | — | 161 | 2 | 2 | 0 | 0 |
| String clips | Snare | — | 0.00% | — | 45 | 0 | 0 | 0 | 0 |
| String clips | Cymbal | — | 0.00% | — | 11 | 0 | 0 | 0 | 0 |
| Other kits | Kick | 1240/2055 · 60.34% → 1256/2055 · 61.12% | 70.57% → 70.88% | 65.06% → 65.64% | 517 → 516 | 8 | 9 | 16 | 0 |
| Other kits | Snare | 895/3333 · 26.85% → 900/3333 · 27.00% | 90.86% → 91.09% | 41.45% → 41.66% | 90 → 88 | 1 | 3 | 6 | 1 |
| Other kits | Cymbal | 1549/1991 · 77.80% | 92.75% → 92.64% | 84.62% → 84.58% | 121 → 123 | 2 | 0 | 0 | 0 |
| Quiet repeat | Kick | 897/2023 · 44.34% → 906/2023 · 44.78% | 84.46% → 84.83% | 58.15% → 58.62% | 165 → 162 | 1 | 4 | 9 | 0 |
| Quiet repeat | Snare | 1059/3231 · 32.78% → 1064/3231 · 32.93% | 82.99% → 82.61% | 46.99% → 47.09% | 217 → 224 | 10 | 3 | 6 | 1 |
| Quiet repeat | Cymbal | 1441/1994 · 72.27% | 95.24% | 82.18% | 72 | 0 | 0 | 0 | 0 |
| Dense repeat | Kick | 301/767 · 39.24% → 302/767 · 39.37% | 80.05% → 80.75% | 52.67% → 52.94% | 75 → 72 | 0 | 3 | 2 | 1 |
| Dense repeat | Snare | 378/753 · 50.20% → 379/753 · 50.33% | 78.42% → 78.31% | 61.21% → 61.28% | 104 → 105 | 2 | 1 | 1 | 0 |
| Dense repeat | Cymbal | 470/749 · 62.75% → 471/749 · 62.88% | 94.00% → 94.01% | 75.26% → 75.36% | 30 | 0 | 0 | 1 | 0 |
| Wire resonance | Kick | 1580/2406 · 65.67% → 1609/2406 · 66.87% | 89.22% → 89.74% | 75.65% → 76.64% | 191 → 184 | 1 | 8 | 29 | 0 |
| Wire resonance | Snare | 876/2655 · 32.99% → 884/2655 · 33.30% | 64.65% → 65.29% | 43.69% → 44.10% | 479 → 470 | 1 | 10 | 8 | 0 |
| Wire resonance | Cymbal | 1645/1761 · 93.41% → 1648/1761 · 93.58% | 98.56% | 95.92% → 96.01% | 24 | 0 | 0 | 3 | 0 |

## ±25 ms

| Panel | Clips | Hits in labels | Matched | Precision | Recall | F1 | False | False/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | 540 | 366 | 219 | 71.80% → 71.34% | 59.84% | 65.28% → 65.08% | 86 → 88 | 3.14 → 3.22 |
| Historical 1,080 | 1080 | 1080 | 757 → 761 | 87.31% → 87.17% | 70.09% → 70.46% | 77.76% → 77.93% | 110 → 112 | 2.52 → 2.57 |
| Fresh kits | 3072 | 6984 | 4737 → 4757 | 85.21% → 85.33% | 67.83% → 68.11% | 75.53% → 75.75% | 822 → 818 | 14.53 → 14.46 |
| Original reserve | 64 | 2571 | 2207 → 2213 | 99.15% | 85.84% → 86.08% | 92.02% → 92.15% | 19 | 1.73 |
| Harder reserve | 64 | 1098 | 952 → 954 | 98.14% → 98.25% | 86.70% → 86.89% | 92.07% → 92.22% | 18 → 17 | 2.06 → 1.94 |
| Pitched reserve | 128 | 924 | 738 → 742 | 93.54% → 93.57% | 79.87% → 80.30% | 86.16% → 86.43% | 51 | 3.34 |
| String clips | 120 | 0 | 0 | — | — | — | 217 | 20.69 |
| Other kits | 480 | 7379 | 3642 → 3663 | 82.55% → 82.65% | 49.36% → 49.64% | 61.78% → 62.03% | 770 → 769 | 18.38 → 18.36 |
| Quiet repeat | 480 | 7248 | 3297 → 3308 | 85.61% → 85.50% | 45.49% → 45.64% | 59.41% → 59.51% | 554 → 561 | 13.22 → 13.39 |
| Dense repeat | 224 | 2269 | 1124 → 1128 | 82.77% → 83.00% | 49.54% → 49.71% | 61.98% → 62.18% | 234 → 231 | 12.27 → 12.11 |
| Wire resonance | 432 | 6822 | 4041 → 4081 | 84.28% → 84.69% | 59.23% → 59.82% | 69.57% → 70.11% | 754 → 738 | 29.50 → 28.88 |

### Changes at ±25 ms

| Panel | F1 change | 95% interval, pp | Drumless FP | Active FP | New FP | Removed FP | Gained hits | Lost hits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical 540 | -0.19 pp | -0.60 to 0.19 | 16 | 70 → 72 | 3 | 1 | 0 | 0 |
| Historical 1,080 | +0.17 pp | -0.19 to 0.55 | 7 → 6 | 103 → 106 | 5 | 3 | 5 | 1 |
| Fresh kits | +0.22 pp | 0.13 to 0.34 | 36 | 786 → 782 | 0 | 4 | 20 | 0 |
| Original reserve | +0.13 pp | 0.04 to 0.24 | 0 | 19 | 0 | 0 | 6 | 0 |
| Harder reserve | +0.15 pp | 0.00 to 0.32 | 0 | 18 → 17 | 0 | 1 | 2 | 0 |
| Pitched reserve | +0.27 pp | 0.06 to 0.51 | 7 | 44 | 0 | 0 | 4 | 0 |
| String clips | — | — | 217 | 0 | 2 | 2 | 0 | 0 |
| Other kits | +0.25 pp | 0.15 to 0.36 | 240 → 236 | 530 → 533 | 12 | 13 | 21 | 0 |
| Quiet repeat | +0.1 pp | 0.01 to 0.20 | 50 → 49 | 504 → 512 | 14 | 7 | 12 | 1 |
| Dense repeat | +0.2 pp | 0.05 to 0.39 | 27 | 207 → 204 | 2 | 5 | 4 | 0 |
| Wire resonance | +0.54 pp | 0.32 to 0.80 | 18 | 736 → 720 | 2 | 18 | 40 | 0 |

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
| String clips | Kick | — | 0.00% | — | 161 | 2 | 2 | 0 | 0 |
| String clips | Snare | — | 0.00% | — | 45 | 0 | 0 | 0 | 0 |
| String clips | Cymbal | — | 0.00% | — | 11 | 0 | 0 | 0 | 0 |
| Other kits | Kick | 1223/2055 · 59.51% → 1238/2055 · 60.24% | 69.61% → 69.86% | 64.17% → 64.70% | 534 | 9 | 9 | 15 | 0 |
| Other kits | Snare | 873/3333 · 26.19% → 879/3333 · 26.37% | 88.63% → 88.97% | 40.44% → 40.69% | 112 → 109 | 1 | 4 | 6 | 0 |
| Other kits | Cymbal | 1546/1991 · 77.65% | 92.57% → 92.46% | 84.46% → 84.41% | 124 → 126 | 2 | 0 | 0 | 0 |
| Quiet repeat | Kick | 885/2023 · 43.75% → 893/2023 · 44.14% | 83.33% → 83.61% | 57.37% → 57.78% | 177 → 175 | 2 | 4 | 8 | 0 |
| Quiet repeat | Snare | 1033/3231 · 31.97% → 1036/3231 · 32.06% | 80.96% → 80.43% | 45.84% → 45.85% | 243 → 252 | 12 | 3 | 4 | 1 |
| Quiet repeat | Cymbal | 1379/1994 · 69.16% | 91.14% | 78.64% | 134 | 0 | 0 | 0 | 0 |
| Dense repeat | Kick | 298/767 · 38.85% → 300/767 · 39.11% | 79.26% → 80.21% | 52.14% → 52.59% | 78 → 74 | 0 | 4 | 2 | 0 |
| Dense repeat | Snare | 376/753 · 49.93% → 377/753 · 50.07% | 78.01% → 77.89% | 60.89% → 60.95% | 106 → 107 | 2 | 1 | 1 | 0 |
| Dense repeat | Cymbal | 450/749 · 60.08% → 451/749 · 60.21% | 90.00% → 90.02% | 72.06% → 72.16% | 50 | 0 | 0 | 1 | 0 |
| Wire resonance | Kick | 1563/2406 · 64.96% → 1592/2406 · 66.17% | 88.26% → 88.79% | 74.84% → 75.83% | 208 → 201 | 1 | 8 | 29 | 0 |
| Wire resonance | Snare | 835/2655 · 31.45% → 843/2655 · 31.75% | 61.62% → 62.26% | 41.65% → 42.06% | 520 → 511 | 1 | 10 | 8 | 0 |
| Wire resonance | Cymbal | 1643/1761 · 93.30% → 1646/1761 · 93.47% | 98.44% | 95.80% → 95.89% | 26 | 0 | 0 | 3 | 0 |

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

## Quiet hits on the repeat panels

The one-hit gain on the repeated development kit did not transfer to the earlier reserve kits. The brush group instead lost one quiet contact. The two earlier kits here are separate from the newly tested DRS and Muldjord sessions.

| Panel | Kit | Clips | Soft strikes | Found | Recall | Drumless FP | Active FP | Active FP change K / S / C |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Quiet repeat | All | 480 | 1406 | 170 → 171 | 12.09% → 12.16% | 50 → 49 | 404 → 409 | -2 / 7 / 0 |
| Other kits | All | 480 | 1429 | 133 → 132 | 9.31% → 9.24% | 240 → 236 | 488 → 491 | 3 / -2 / 2 |
| Other kits | Kit | 240 | 701 | 77 | 10.98% | 120 → 117 | 232 → 238 | 4 / 0 / 2 |
| Other kits | Brush | 240 | 728 | 56 → 55 | 7.69% → 7.55% | 120 → 119 | 256 → 253 | -1 / -2 / 0 |

The panel with 120 short string clips retained its total of 217 false calls. Two new false kicks replaced two others at ±50 ms. These are independent of the [75 full recordings](VETO.md).

## Snare-wire interference

Each of the 144 backgrounds has three renders. One omits the added snare, one includes a soft recorded strike and one substitutes a peak-matched louder strike. A controlled hit only counts if the detector was quiet at that instant in the first version. Extra snares near kicks indicate a timing association. Their acoustic cause remains uncertain.

| Background | Real soft | Scaled loud | Controlled soft | Controlled scaled | False without strike | Extra snare near kick |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 388/1092 · 35.53% → 389/1092 · 35.62% | 282/1092 · 25.82% → 286/1092 · 26.19% | 193/1092 · 17.67% → 194/1092 · 17.77% | 86/1092 · 7.88% → 89/1092 · 8.15% | 201/1092 · 18.41% → 202/1092 · 18.50% | 248/802 · 30.92% → 249/802 · 31.05% |
| Kick | 79/176 · 44.89% | 61/176 · 34.66% | 23/176 · 13.07% | 2/176 · 1.14% | 62/176 · 35.23% | 62/176 · 35.23% |
| Joint | 91/184 · 49.46% → 92/184 · 50.00% | 79/184 · 42.93% → 82/184 · 44.57% | 17/184 · 9.24% → 18/184 · 9.78% | 7/184 · 3.80% → 9/184 · 4.89% | 74/184 · 40.22% → 75/184 · 40.76% | 74/184 · 40.22% → 75/184 · 40.76% |
| Cymbal tail | 70/178 · 39.33% | 59/178 · 33.15% → 60/178 · 33.71% | 16/178 · 8.99% | 5/178 · 2.81% → 6/178 · 3.37% | 54/178 · 30.34% | 54/178 · 30.34% |
| After kick | 27/185 · 14.59% | 16/185 · 8.65% | 19/185 · 10.27% | 8/185 · 4.32% | 8/185 · 4.32% | 33/185 · 17.84% |
| Separated | 46/184 · 25.00% | 15/184 · 8.15% | 43/184 · 23.37% | 12/184 · 6.52% | 3/184 · 1.63% | 25/79 · 31.65% |
| No kit | 75/185 · 40.54% | 52/185 · 28.11% | 75/185 · 40.54% | 52/185 · 28.11% | 0/185 · 0.00% | — |

The one additional controlled soft hit is accompanied by one more false snare near a kick. Across all clips in this panel, extra calls fell by 16. The overall reduction does not extend to every condition. [All 144 matched triplets by condition, source and window](transfer-wire.csv)

## Reading the numbers

A false call is a detection left after class-specific one-to-one matching of the full clip. FP changes compare unmatched calls of the same family within the same tolerance. A changed timestamp inside that window may remain paired. A gained or lost hit compares the reference match, independently of false alarms. A dash marks recall and F1 when a panel has no positive labels. Durations use seconds and rates use false calls per minute.

Uncertainty uses 5,000 paired resamples of whole clusters, preserving matched backgrounds. Confidence intervals are conditional on the sound sources. Clips with the same sound libraries are not independent recordings. Test panels with distinct class distributions stay separate. Input timestamps lying exactly on the grid, a common candidate within tolerance, and a common matched output are separate measures. The historical 1,080 target uses mode/triple in the subgroup file, not every three-way coincidence.

All files are anonymous. Frozen and Export are the official comparison. Float correction changes only the additional weights. The original prediction path and calls are checked against saved records for every historical panel. The latest status is based on sealed scores only.

[Panels, timings and class rates](transfer-panels.csv) · [Paired uncertainty](transfer-deltas.csv) · [All class changes](transfer-changes.csv) · [Per clip](transfer-clips.csv) · [Quantization differences](transfer-quantization.csv)

[Where hits were lost](transfer-causes.csv) · [Candidate capacity](transfer-capacity.csv) · [Three-way contacts](transfer-triples.csv) · [Groups](transfer-groups.csv) · [Recall slices](transfer-subsets.csv) · [Quiet and concurrent hits in each group](transfer-overlaps.csv) · [Machine-readable results](transfer.json.gz)
