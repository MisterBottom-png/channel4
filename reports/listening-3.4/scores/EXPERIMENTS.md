# Detector experiments on development data

The final search compared **90 fits** from a total of 114 saved fits in this round. The last pool included 56 kick networks and 34 joint snare and cymbal networks. Earlier experiments included 5 other kick fits and 19 other joint fits. No reserved result appears in this search. [Development comparison](../SCORES.md) · [Test scores](TESTS.md)

## Exported trials

All rows below replay the actual exported weights on the same 5,032 clips at ±50 ms. K, S and C use 384 full additions each. A controlled triple loses credit for any drum already falsely detected in its matching pair. Gains and losses compare reference events, while new and removed errors compare unmatched calls. Several searches can select identical bytes. Each quiet count is out of 684. Bass FP counts false kicks near bass.

| Search | Arm | K / S / C | All / same tick / controlled | F1 | Gains / losses | New / removed FP | Quiet | Bass FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| exp1 | selected | 296 / 194 / 185 | 57 / 15 / 37 | 75.55% | 8 / 0 | 0 / 0 | 74 | 29 |
| exp1 | withoutKick | 296 / 194 / 185 | 57 / 15 / 37 | 75.54% | 7 / 0 | 0 / 0 | 74 | 31 |
| exp4 | selected | 296 / 194 / 187 | 57 / 20 / 37 | 75.61% | 24 / 7 | 4 / 22 | 74 | 29 |
| exp4 | conservative | 296 / 192 / 187 | 57 / 16 / 37 | 75.59% | 19 / 1 | 1 / 9 | 75 | 29 |
| exp6 | selected | 296 / 202 / 195 | 71 / 20 / 48 | 75.71% | 71 / 25 | 17 / 37 | 74 | 31 |
| exp6 | conservative | 296 / 192 / 192 | 61 / 16 / 40 | 75.62% | 29 / 1 | 0 / 6 | 74 | 29 |
| interlock1 | selected | 297 / 195 / 195 | 60 / 15 / 45 | 75.69% | 96 / 56 | 13 / 30 | 75 | 30 |
| interlock1 | allOverlaps | 297 / 196 / 192 | 61 / 16 / 40 | 75.74% | 68 / 1 | 2 / 4 | 75 | 30 |
| care1 | allOverlaps | 296 / 193 / 192 | 61 / 15 / 40 | 75.67% | 44 / 1 | 2 / 8 | 74 | 30 |
| care2 | allOverlaps | 296 / 196 / 193 | 63 / 12 / 40 | 75.70% | 45 / 2 | 4 / 21 | 74 | 30 |
| guarded1 | allOverlaps | 301 / 197 / 193 | 65 / 15 / 41 | 75.77% | 60 / 1 | 5 / 35 | 74 | 31 |
| cxProof | allOverlaps | 296 / 196 / 192 | 65 / 18 / 43 | 75.65% | 37 / 1 | 2 / 6 | 74 | 30 |
| sxProof | allOverlaps | 296 / 195 / 193 | 62 / 15 / 40 | 75.68% | 44 / 1 | 0 / 9 | 74 | 30 |
| broadLab | selected | 302 / 197 / 196 | 68 / 23 / 45 | 75.81% | 86 / 21 | 7 / 45 | 74 | 30 |
| broadLab | allOverlaps | 302 / 199 / 193 | 66 / 15 / 42 | 75.90% | 92 / 3 | 7 / 52 | 75 | 30 |
| concertB | allOverlaps | 302 / 197 / 193 | 65 / 16 / 41 | 75.85% | 86 / 1 | 8 / 35 | 74 | 31 |
| resultFinal | allOverlaps | 302 / 197 / 193 | 65 / 16 / 41 | 75.85% | 86 / 1 | 8 / 35 | 74 | 31 |

The best number of complete triples alone is not the selection rule. Compare the losses on other hits, the class and panel deficits, the two timing windows and the checks on exactly simultaneous additions in [all export replays](replays.csv). The last two searches selected the same export.

## Timing protection

Plain uses no extra protection. Upper applies protection to snare and cymbal, and all applies it to the three classes. Level 1 withholds upward changes to an already strong proposal. Level 2 extends that to proposals within the minimum class separation. Early applies level 2 before calibration on the prespecified subset. Open preserves class and panel safeguards. Protected additionally checks shared timestamps, complete groups, removal-controlled groups and synchronous additions at both tolerances. The synchronous column uses only the 136 exactly synchronous input triples.

| Policy | Timing guard | Upper model | K / S / C | All / same / controlled | Sync all / same | All hits | All FP | Bass FP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| plain | protected | dye_tail_top | 301 / 196 / 193 | 65 / 16 / 41 | 28 / 7 | 14208 | 1587 | 31 |
| plain | open | dye_normal_high | 301 / 196 / 193 | 64 / 13 / 40 | 28 / 5 | 14204 | 1565 | 31 |
| upper1 | open | dye_normal_high | 301 / 197 / 193 | 65 / 15 / 41 | 29 / 6 | 14207 | 1572 | 31 |
| upper1 | protected | dye_normal_high | 301 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14207 | 1587 | 31 |
| all1 | open | dye_normal_high | 301 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14207 | 1572 | 31 |
| all1 | protected | dye_normal_high | 301 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14207 | 1572 | 31 |
| upper2 | open | dye_normal_high | 301 / 197 / 193 | 65 / 15 / 41 | 29 / 6 | 14207 | 1572 | 31 |
| upper2 | protected | dye_normal_high | 301 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14207 | 1587 | 31 |
| all2 | open | dye_normal_high | 302 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14233 | 1575 | 31 |
| all2 | protected | dye_normal_high | 302 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14233 | 1575 | 31 |
| earlyUpper | open | dye_normal_high | 301 / 197 / 193 | 65 / 15 / 41 | 29 / 6 | 14207 | 1572 | 31 |
| earlyUpper | protected | dye_normal_high | 301 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14207 | 1587 | 31 |
| earlyAll | open | dye_normal_high | 302 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14233 | 1575 | 31 |
| earlyAll | protected | dye_normal_high | 302 / 197 / 193 | 65 / 16 / 41 | 29 / 7 | 14233 | 1575 | 31 |

The final choice used the lowest class recall as the primary objective. A tie across methods does not imply a gain from the more complex method. These are development results after extensive search. The 282 tables contain 24,450 retained class settings including repeated no-change options. Potential tuple counts are Cartesian products before pruning. Record inspections count improving feasible contenders considered in the search. They do not measure independent trained models.

[All fits](fits.csv) · [Class settings](screen.csv) · [All joint comparisons](combinations.csv) · [Export replays](replays.csv) · [Machine-readable search](search.json.gz)

In the class table, maxima and minima in different columns can come from different settings. The training objective column in fits is meaningful only within an identical definition of the loss. Weight byte counts exclude the common model, routing and text encoding. The 10,000-byte budget is checked on the actual serialized detector.
