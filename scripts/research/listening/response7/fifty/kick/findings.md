# Stress-panel kick ranking and its limits

All four acoustic verifiers ranked genuine kicks ahead of bass-associated false calls more often than T6. **None of the eight fixed downward interventions per model preserved all genuine matches and avoided new false calls.** These are development diagnostics. A conservative operating point would need a separate check.

## Ranking frozen T6 calls

At 50 ms, T6 matched 441 of its 518 stress-panel kick calls. Of the 77 unmatched calls, 31 were closest to bass. Of the 441 genuine calls, 32 also had a bass attack within 50 ms. AUC is the probability that a randomly selected genuine call scores above a randomly selected one of the 31 errors, with half credit for ties.

| Score | AUC for 441 true | AUC for 32 with bass | Errors below every stress true score | Errors below every true score across all panels |
|---|---:|---:|---:|---:|
| Frozen T6 | .7209 | .6058 | 0 | 0 |
| Source anchors | .9045 | .8831 | 1 | 1 |
| Add proposal mining | .9217 | .8992 | 0 | 0 |
| Add paired ranking | .9158 | .9042 | 0 | 0 |
| Add lower-tail protection | .9239 | .8851 | 1 | 0 |

The paired objective gave the strongest ranking on simultaneous kick and bass. The broader lower-tail objective raised overall AUC, but genuine kicks occupied the same low-score range as the errors. Restricting decisions to scores below every true call leaves at most one removable error for these four raw score functions. Even that count ignores changes to which nearby proposal wins peak selection.

## Event-level checks

The mildest fixed intervention, probe 1, reduced the kick log odds by half the acoustic logit shortfall below −2, with a maximum reduction of 5.5. The first column below is the remaining number of errors closest to bass on the stress panel at 50 ms. The other columns count *individual* changes across all 12 development panels, in 50 ms / 25 ms order.

| Verifier | Stress errors | Genuine references lost | Fresh false proposal IDs | Net false call change |
|---|---:|---:|---:|---:|
| Source | 29 | 12 / 12 | 3 / 3 | −39 / −39 |
| Mined | 23 | 49 / 48 | 12 / 14 | −118 / −119 |
| Paired | 21 | 54 / 56 | 17 / 20 | −140 / −137 |
| Tail | 26 | 15 / 15 | 9 / 9 | −60 / −60 |

Reducing a proposal score can expose a weaker neighbor. At 50 ms the paired probe removed 157 previous false calls and introduced 17, including two on clips without drums. It lost 54 genuine references and gained one elsewhere. Aggregate changes alone would conceal those substitutions.

## Can distant attacks resolve the ambiguous cases?

[Wang et al.](https://arxiv.org/abs/2008.02791) used labeled examples and learned distances for few-shot drum transcription. Their approach motivated a cheaper [training-only check](anchors.py) with automatic references and fixed acoustic distances. This check required no new model bytes or changes to decoding.

Consider T6 winners scoring at or below zero under the source verifier. A strong kick reference needs a winning T6 proposal with probability at least 0.9. A pitched reference needs probability at most 0.1, a low-band rise, at least one quarter of peak energy in the bottom two bands and at least half the low-frequency mass in a narrow line after 69 ms. Each reference must lie at least 350 ms from the query. Test recurrence only if both groups have at least ten qualifying examples and at least 10% coverage.

| Training queries | Neither | Kick alone | Pitched alone | Both available |
|---|---:|---:|---:|---:|
| Mistake closest to bass | 79 | 1 | 91 | 43 |
| Genuine kick within 50 ms | 33 | 0 | 37 | 148 |

For the eligible cases, compare the nearest squared distances to each reference group. Average the low-pitch trajectory, onset fields and short low-band descriptors with equal weight per feature bank. The score is the pitched distance minus kick distance, divided by their sum. Replace the references with those from a different source seed within the same panel for the control. One case had no such control.

The same-clip AUC was **.5676** on 148 genuine and 42 error cases. Swapping contexts gave .4468. Both settings placed **zero** errors below all 148 genuine scores. Strong kick references had a genuine kick nearby in 16,211 of 16,391 cases. Among 195,362 low-confidence pitched references, 12,092 had no kick nearby and bass as their nearest actor. Another 17,627 had a kick nearby. These figures count proposals before applying the query-distance exclusion. Training labels use proximity here, so these counts do not measure independently matched detections. Short clips, variable reference counts and related renderings further limit interpretation. These results did not justify development evaluation of this auxiliary signal.

## Aggregate measurements

The [aggregate CSV](probes.csv) includes training diagnostics, ranks, all eight probes per arm and the unchanged comparator at both tolerances and three cutoffs. Blank identity cells outside 0.51 mean that only aggregate counts were checked there. A protected pass requires every panel to satisfy all aggregate checks across the full threshold and timing set. The separate identity flag applies to both nominal windows. The rank variants `+T6` and `+2T6` add one and two copies of the frozen log odds respectively. Reproduce the scores using the [training and scoring instructions](README.md), then run the following commands.

```bash
nice -n 7 python3 "$A/anchors.py" "$R" "$U/triple" "$U/fifty-research" "$X"
nice -n 7 python3 "$A/aggregate.py" "$X" > "$A/probes.csv"
```

[Three generic Jev questions](jev.json) informed the experiment design. The first bundled the objective and architecture. The second compared architectures under common objectives, and the third considered local acoustic recurrence. Their confidence and probability fields are preserved as returned. They are design suggestions, independent of the measured results.
