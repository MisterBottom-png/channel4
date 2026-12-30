# Fresh-kit test · simultaneous drums

**Keep the frozen control.** The weakest triple recall increased by three hits. Its paired 95% interval includes zero. A measurable increase in complete triples does not resolve that uncertainty. The historical 540 checks also found extra kicks. [All test panels](TESTS.md) · [Development results](../SCORES.md) · [Rules fixed before testing](../../../scripts/research/listening/triple/TRANSFER.md)

The worker made one sealed pass on 384 backgrounds containing material from two withheld kits. All eight on and off combinations of three drum classes were rendered on each background. There were 3,072 clips, 6,984 reference events and 384 full additions. Each session contributed 192 backgrounds. Prior decays and accompaniment were held constant inside a group. These are controlled mixtures of recorded sounds. Generalization to an arbitrary song or drum kit is unproven.

## Decision checks at ±50 ms

| Requirement | Measurement | Outcome |
| --- | ---: | ---: |
| Lower 95% bound for lowest recall above zero | 0 pp | Fail |
| Lower 95% bound for complete triples above zero | +0.52 pp | Pass |
| No drop in all-three removal controls | 44 → 47 | Pass |
| DRS triple hits, no class decreases | 2 / 2 / 2 | Pass |
| DRS missing-drum alarms, no class increases | 0 / 0 / 0 | Pass |
| Muldjord triple hits, no class decreases | 0 / 1 / 3 | Pass |
| Muldjord missing-drum alarms, no class increases | 0 / 0 / 0 | Pass |
| No active or drumless FP increase per kit and family | 0 of 6 worse | Pass |
| No drop in hits per kit and family | 0 of 6 worse | Pass |

K, S and C mean kick, snare and cymbal. The frozen control comes first. A shared tick requires three true matches at the identical detector timestamp. The removal control also asks whether each detection disappears when that drum is taken out of the mix. A complete triple without extras instead requires zero unmatched calls in the full clip.

## Triple additions at ±50 ms

| Kit | Backgrounds | K | S | C | Complete | Same tick | All pass removal | No extras |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combined | 384 | 318 → 320 | 157 → 160 | 189 → 194 | 67 → 73 | 24 → 26 | 44 → 47 | 45 → 50 |
| DRS | 192 | 139 → 141 | 71 → 73 | 82 → 84 | 19 → 22 | 10 → 11 | 11 → 12 | 15 → 17 |
| Muldjord | 192 | 179 | 86 → 87 | 107 → 110 | 48 → 51 | 14 → 15 | 33 → 35 | 30 → 33 |

### Paired results at ±50 ms

| Measure | Frozen | Export | Difference | 95% interval, pp |
| --- | ---: | ---: | ---: | ---: |
| Lowest recall | 157/384 · 40.89% | 160/384 · 41.67% | +0.78 pp | 0.00 to 1.82 |
| Kick | 318/384 · 82.81% | 320/384 · 83.33% | +0.52 pp | 0.00 to 1.30 |
| Snare | 157/384 · 40.89% | 160/384 · 41.67% | +0.78 pp | 0.00 to 1.82 |
| Cymbal | 189/384 · 49.22% | 194/384 · 50.52% | +1.3 pp | 0.26 to 2.60 |
| Complete triple | 67/384 · 17.45% | 73/384 · 19.01% | +1.56 pp | 0.52 to 2.86 |
| Same tick | 24/384 · 6.25% | 26/384 · 6.77% | +0.52 pp | 0.00 to 1.30 |
| Lowest after removal | 118/384 · 30.73% | 121/384 · 31.51% | +0.78 pp | 0.00 to 1.82 |
| Controlled snare | 118/384 · 30.73% | 121/384 · 31.51% | +0.78 pp | 0.00 to 1.82 |
| Controlled cymbal | 182/384 · 47.40% | 187/384 · 48.70% | +1.3 pp | 0.26 to 2.60 |
| All pass removal | 44/384 · 11.46% | 47/384 · 12.24% | +0.78 pp | 0.00 to 1.82 |
| Kick when absent | 18/384 · 4.69% | 18/384 · 4.69% | 0 pp | 0.00 to 0.00 |
| Snare when absent | 40/384 · 10.42% | 40/384 · 10.42% | 0 pp | 0.00 to 0.00 |
| Cymbal when absent | 9/384 · 2.34% | 9/384 · 2.34% | 0 pp | 0.00 to 0.00 |

### All eight combinations at ±50 ms

| Kit | Class | Precision | Recall | F1 | Drumless FP | Active FP | Hits gained / lost | FP new / removed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combined | Kick | 88.85% → 89.02% | 86.13% → 86.59% | 87.47% → 87.79% | 3 | 163 → 161 | 7 / 0 | 0 / 2 |
| Combined | Snare | 70.20% → 70.34% | 56.40% → 56.58% | 62.55% → 62.71% | 33 | 513 → 511 | 4 / 0 | 0 / 2 |
| Combined | Cymbal | 95.93% → 95.95% | 67.77% → 68.06% | 79.43% → 79.63% | 0 | 91 | 9 / 0 | 0 / 0 |
| Combined | All | 85.55% → 85.67% | 68.10% → 68.38% | 75.84% → 76.06% | 36 | 767 → 763 | 20 / 0 | 0 / 4 |
| DRS | Kick | 87.96% → 88.35% | 77.08% → 77.99% | 82.17% → 82.85% | 3 | 78 → 76 | 7 / 0 | 0 / 2 |
| DRS | Snare | 69.85% → 69.92% | 52.95% → 53.13% | 60.23% → 60.38% | 12 | 244 | 2 / 0 | 0 / 0 |
| DRS | Cymbal | 94.04% → 94.07% | 68.06% → 68.38% | 78.97% → 79.19% | 0 | 69 | 5 / 0 | 0 / 0 |
| DRS | All | 84.85% → 84.99% | 65.19% → 65.60% | 73.74% → 74.05% | 15 | 391 → 389 | 14 / 0 | 0 / 2 |
| Muldjord | Kick | 89.58% | 95.18% | 92.30% | 0 | 85 | 0 / 0 | 0 / 0 |
| Muldjord | Snare | 70.50% → 70.70% | 59.74% → 59.91% | 64.68% → 64.86% | 21 | 269 → 267 | 2 / 0 | 0 / 2 |
| Muldjord | Cymbal | 97.96% → 97.97% | 67.47% → 67.73% | 79.91% → 80.09% | 0 | 22 | 4 / 0 | 0 / 0 |
| Muldjord | All | 86.21% → 86.30% | 71.00% → 71.17% | 77.87% → 78.01% | 21 | 376 → 374 | 6 / 0 | 0 / 2 |

### Subgroups with a decline at ±50 ms

No decrease in triple matches, removal-controlled matches or shared-tick counts, and no increase in missing-drum calls for the listed types of mixture. Individual call changes are still tabulated separately.

## Triple additions at ±25 ms

| Kit | Backgrounds | K | S | C | Complete | Same tick | All pass removal | No extras |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combined | 384 | 316 → 318 | 154 → 157 | 189 → 194 | 64 → 70 | 24 → 26 | 44 → 47 | 43 → 48 |
| DRS | 192 | 139 → 141 | 70 → 72 | 82 → 84 | 19 → 22 | 10 → 11 | 11 → 12 | 15 → 17 |
| Muldjord | 192 | 177 | 84 → 85 | 107 → 110 | 45 → 48 | 14 → 15 | 33 → 35 | 28 → 31 |

### Paired results at ±25 ms

| Measure | Frozen | Export | Difference | 95% interval, pp |
| --- | ---: | ---: | ---: | ---: |
| Lowest recall | 154/384 · 40.10% | 157/384 · 40.89% | +0.78 pp | 0.00 to 1.82 |
| Kick | 316/384 · 82.29% | 318/384 · 82.81% | +0.52 pp | 0.00 to 1.30 |
| Snare | 154/384 · 40.10% | 157/384 · 40.89% | +0.78 pp | 0.00 to 1.82 |
| Cymbal | 189/384 · 49.22% | 194/384 · 50.52% | +1.3 pp | 0.26 to 2.60 |
| Complete triple | 64/384 · 16.67% | 70/384 · 18.23% | +1.56 pp | 0.52 to 2.86 |
| Same tick | 24/384 · 6.25% | 26/384 · 6.77% | +0.52 pp | 0.00 to 1.30 |
| Lowest after removal | 119/384 · 30.99% | 122/384 · 31.77% | +0.78 pp | 0.00 to 1.82 |
| Controlled snare | 119/384 · 30.99% | 122/384 · 31.77% | +0.78 pp | 0.00 to 1.82 |
| Controlled cymbal | 182/384 · 47.40% | 187/384 · 48.70% | +1.3 pp | 0.26 to 2.60 |
| All pass removal | 44/384 · 11.46% | 47/384 · 12.24% | +0.78 pp | 0.00 to 1.82 |
| Kick when absent | 11/384 · 2.86% | 11/384 · 2.86% | 0 pp | 0.00 to 0.00 |
| Snare when absent | 36/384 · 9.38% | 36/384 · 9.38% | 0 pp | 0.00 to 0.00 |
| Cymbal when absent | 9/384 · 2.34% | 9/384 · 2.34% | 0 pp | 0.00 to 0.00 |

### All eight combinations at ±25 ms

| Kit | Class | Precision | Recall | F1 | Drumless FP | Active FP | Hits gained / lost | FP new / removed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Combined | Kick | 88.65% → 88.82% | 85.94% → 86.39% | 87.27% → 87.59% | 3 | 166 → 164 | 7 / 0 | 0 / 2 |
| Combined | Snare | 69.43% → 69.57% | 55.79% → 55.96% | 61.87% → 62.03% | 33 | 527 → 525 | 4 / 0 | 0 / 2 |
| Combined | Cymbal | 95.84% → 95.86% | 67.71% → 67.99% | 79.36% → 79.56% | 0 | 93 | 9 / 0 | 0 / 0 |
| Combined | All | 85.21% → 85.33% | 67.83% → 68.11% | 75.53% → 75.75% | 36 | 786 → 782 | 20 / 0 | 0 / 4 |
| DRS | Kick | 87.96% → 88.35% | 77.08% → 77.99% | 82.17% → 82.85% | 3 | 78 → 76 | 7 / 0 | 0 / 2 |
| DRS | Snare | 69.49% → 69.57% | 52.68% → 52.86% | 59.93% → 60.07% | 12 | 247 | 2 / 0 | 0 / 0 |
| DRS | Cymbal | 93.87% → 93.90% | 67.94% → 68.25% | 78.83% → 79.04% | 0 | 71 | 5 / 0 | 0 / 0 |
| DRS | All | 84.66% → 84.81% | 65.05% → 65.45% | 73.57% → 73.88% | 15 | 396 → 394 | 14 / 0 | 0 / 2 |
| Muldjord | Kick | 89.22% | 94.79% | 91.92% | 0 | 88 | 0 / 0 | 0 / 0 |
| Muldjord | Snare | 69.38% → 69.58% | 58.79% → 58.97% | 63.65% → 63.84% | 21 | 280 → 278 | 2 / 0 | 0 / 2 |
| Muldjord | Cymbal | 97.96% → 97.97% | 67.47% → 67.73% | 79.91% → 80.09% | 0 | 22 | 4 / 0 | 0 / 0 |
| Muldjord | All | 85.72% → 85.81% | 70.59% → 70.77% | 77.43% → 77.57% | 21 | 390 → 388 | 6 / 0 | 0 / 2 |

### Subgroups with a decline at ±25 ms

No decrease in triple matches, removal-controlled matches or shared-tick counts, and no increase in missing-drum calls for the listed types of mixture. Individual call changes are still tabulated separately.

## How to interpret the intervals

The paired intervals resample complete backgrounds 5,000 times within each kit. The lowest recall is recalculated in every draw. The two kits are held fixed, so the intervals describe variation among backgrounds within those kits. No tests were used to choose another model. A lower bound of zero fails the requirement of a strictly positive lower bound. Subgroups overlap and cannot be summed.

The table on all combinations includes earlier attacks and tails that add reference events. Counts in the triple table score only the three added contacts. In the separate all-panels file, three-way groups may be found anywhere in the reference by timing. That count need not match the controlled additions.

[Paired intervals](fresh-intervals.csv) · [Per-kit rates](fresh-panels.csv) · [Every matched group](fresh-groups.csv) · [Kit, velocity, timing, cymbal type, accompaniment and tails](fresh-strata.csv) · [All addition controls](fresh-controls.csv) · [Machine-readable report](fresh.json.gz)

Sealed prediction SHA-256 `2b668d0b51850b1e303c65cba1cea5db750599e6490c885e236dda3b0ad67975`. Test result SHA-256 `7a74aaed95320c38dba5cb9743ce7d0d697cf514ae22f72fb3738180ecb27438`.
