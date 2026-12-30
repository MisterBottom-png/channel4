# Training the kick verifier on groups of candidates

The [previous verifier](bass-experiment.md) ranked true contacts well on average, yet some true contacts had very low scores. One kick can generate several nearby proposals. Training each of them as a required positive could protect a weak or late proposal that does not need to be accepted. This experiment asks whether supervising the strongest candidate for the event helps the final detector.

## What stays fixed

The [four fits](experiment_bag6.py) reproduce the same training-only selection of 19 acoustic columns as the motion verifier. All use six hidden units, identical initialization and minibatch order, the same regularization and INT8 schedule, and the same 195-byte budget. At inference each prediction uses just the original mixed input and the existing candidate path. The correction format and decoder do not change.

The comparison crosses two choices.

* **Frame or bag.** In the frame condition each event's weight is shared equally across its eligible proposals. The bag condition assigns the weight to the proposal with the largest score for the event. This also applies to negatives, so the strongest false response gets the loss.
* **Sound or prior.** The score is either the verifier logit alone or its sum with the original clipped kick log odds. The latter lets the frozen detector help decide which candidate can realistically win. The existing skip field stores this choice.

For each approach the positive loss is the logarithm of the weighted mean exponential logistic loss. The two negative populations use weighted mean logistic loss. Each contributes a quarter of the total objective, with the remaining half on positive events. The same candidate sets, weights and labels enter the corresponding frame and bag runs.

## Constructing groups in training

1. Apply the registered lower bound on log odds for candidates that could cross the most permissive cutoff at maximum upward correction. Assign each surviving proposal to its nearest true kick within 50 ms first. The same proposal cannot be credited to two different kicks.
2. With no nearby kick, group proposals by the nearest excitation within 50 ms. Use separate negative populations for bass and for all other confusions. A proposal with no nearby excitation still counts as a negative. Split a negative group when a proposal is at least 70 ms after its first proposal, because a second kick could survive the existing suppression rule.
3. Keep groups containing at least one frozen kick probability of 0.25 or more. This uses the same training anchor as the earlier experiment, and permits weaker eligible candidates for the same event. When the 25 ms subset is different and also contains an anchor, share the onset's weight equally between the two tolerances. Otherwise use the whole group.
4. Weight each observation by its original panel weight divided by the square root of the number of events in that training panel and target population. Normalize within each population. Neither trial partners nor grouping labels enter inference.

The candidate groups are a training approximation. The actual detector still applies the existing cutoffs, strength-based peak replacement and independent one-to-one pairing at both tolerances. A high score within a group does not guarantee a recovered event.

The original 64,074 anchor proposals led to 104,283 eligible slots, used in 53,200 groups after including the narrower views of applicable kicks. The largest group contained nine slots. The table counts a kick shared across two timing views as one event and assigns each view half the event weight when counting multi-candidate groups. This precedes panel and class balancing.

| Population | Events | Event weight on groups with multiple candidates |
|---|---:|---:|
| Kick within 50 ms | 26,767 | 20,844 |
| Nearest excitation was bass with no kick nearby | 1,004 | 720 |
| Other negatives | 8,057 | 5,653 |

The training feature selector reproduced all 19 motion columns in the original order. A constructed check verified that singleton losses agree, multiple proposals for one real hit stay together, negatives are split at the suppression distance and the max operation sends a gradient only to the winning proposal.

## Development comparison

The original placement and search rules were held fixed. Each coarse run tried 11,251 policies. The first count is after the standard shortlist, including its limit of 110 entries. The second count is after both timing checks. Within each set, the fewest bass errors and most triple kick matches can come from different policies.

| Model | Retained at 50 ms | Fewest bass errors | Most triple kicks | Retained at both | Fewest bass errors | Most triple kicks |
|---|---:|---:|---:|---:|---:|---:|
| `gx6_sound_frame` | 86 | 29 | 299 | 32 | 30 | 299 |
| `gx6_sound_bag` | 110 | 30 | 301 | 76 | 31 | 300 |
| `gx6_prior_frame` | 4 | 30 | 296 | 2 | 31 | 296 |
| `gx6_prior_bag` | 110 | 28 | 298 | 41 | 29 | 296 |

With the earlier posterior included, event supervision improved the best retained bass count from 31 to 29. Without it, the count worsened from 30 to 31. Neither approach met 20. The broader comparison with `dye_normal_high` selected `gx6_sound_bag` at indices 42 / 31 / 49 for the three classes. That combination had 300 / 196 / 193 matches per 384 triples, 273 kick recoveries after the missing-kick control and 31 bass errors. Across all panels, kick matches rose by 18 and extra kicks fell by 19 at each tolerance.

For comparison, `gx6_prior_bag` index 7 retained 296 triple kick matches and 269 after the missing-kick control. At each tolerance this setting had 29 bass errors, four additional net kick matches and 21 fewer extra kicks. Combined with the same upper settings, both examples passed 27 of 27 registered safety combinations and two of 27 stricter checks using the count tables. All four heads passed the byte-budget and independent weight-packing checks. These are development counts from the selector. They do not establish preservation of every individual detection or replace a full JavaScript replay of a finalist.

## Reproduction

Use the project research environment. Set `A` to this source directory, `X` to the prepared private training/development directory, `U` to its feature cache and `R` to a separate empty refit directory. The fixed upper comparator needs its strict table and head in `X`. Run each command after the previous one finishes. For a different refit, substitute any name in the table for `gx6_sound_bag`.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
nice -n 10 python "$A/experiment_bag6.py" "$X" "$U" "$X"
nice -n 10 python "$A/pitch6.py" "$X" "$U" "$X" coarse gx6_{sound,prior}_{frame,bag}
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" gx6_{sound,prior}_{frame,bag}
nice -n 10 python "$A/join6.py" "$X" "$X" "$X/gx6_choice.json" strict gx6_{sound,prior}_{frame,bag} dye_normal_high
nice -n 10 python "$A/experiment_bag6.py" "$X" "$U" "$R" gx6_sound_bag
cmp "$X/gx6_sound_bag-head.json" "$R/gx6_sound_bag-head.json"
```
