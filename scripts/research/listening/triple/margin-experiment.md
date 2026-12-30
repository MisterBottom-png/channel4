# Training a kick correction at the frozen decision margin

The [training implementation](experiment_margin6.py) reuses the [candidate groups](bag-experiment.md), the training-only motion column selection, and the same minibatches, seed, optimizer and quantization schedule for all four fits. The 19-input, six-unit network predicts a signed correction to the original kick log odds. Its output weights and bias start at zero, so the initial decision is unchanged. The output is stored as a residual with zero skip. No threshold, normalizer or new evidence field is added to the 195-byte low head.

## Loss and controls

For each real or negative event group, compute the largest frozen log odds relative to the stored 0.51 kick threshold. Add the predicted correction to each proposal's log odds, bounded to ±5.5, then take the largest resulting margin. The winning proposal can change. Padding is excluded from both maxima. Before fitting, a gradient check constructs such a change of winner and checks both negative populations and the treatment of an already missed positive.

The positive loss measures how far the best corrected score falls short of the registered upper perturbation, 0.52. The negative loss measures excess above the lower perturbation, 0.50. Both use a smoothed hinge in log odds. Its smoothing length is half the distance between the two perturbations. Use the actual binary32 cutoffs, normalized training group weights and an equal split of total weight between positive and negative risks. Compute the nearest-bass and other negative means separately.

| Fit | Only change from preceding fit |
|---|---|
| `mx6_margin` | Start with mean positive shortfall across all true groups and equal weights on both negative populations. |
| `mx6_stay` | Protect only real kick groups whose best frozen proposal already meets the nominal cutoff. |
| `mx6_guard` | Use root mean square positive shortfall, placing more weight on larger losses. |
| `mx6_bass` | Give the bass mean twice the weight of the other negative mean while preserving total negative weight. |

This is an approximation to event risk before chronological peak replacement and one-to-one matching. A group can cross the cutoff without winning the final match. The standard development search still applies the existing calibration and context choices, and the second check repeats the tighter timing requirements. No training label or grouped observation is needed at inference.

## Development comparison

The training pool contained 104,283 eligible proposals and 53,200 group observations. Before suppression, 40,708 positive groups, 392 bass negatives and 2,830 other negative groups reached the frozen cutoff. A single event can have both a wide and narrow training observation.

The first two result columns use the 50 ms shortlist. The next two use the subset passing the additional 25 ms checks. The final column gives the highest number of recovered kicks on the 384 matched development triples in that subset. The counts include a no-change option for every head.

| Head | Retained at 50 ms | Fewest bass errors | Retained at both | Fewest bass errors | Most triple kicks at both |
|---|---:|---:|---:|---:|---:|
| `mx6_margin` | 39 | 30 | 17 | 30 | 296 |
| `mx6_stay` | 44 | 30 | 33 | 30 | 297 |
| `mx6_guard` | 57 | 28 | 33 | 30 | 296 |
| `mx6_bass` | 45 | 29 | 35 | 30 | 297 |

Two illustrative rows each recovered 297 triple kicks and 270 after the missing-kick control, with 30 bass-associated errors. At each tolerance, `mx6_stay` strict index 3 gained ten net true kick matches and reduced extra kicks by ten across development panels. The corresponding changes for `mx6_bass` strict index 11 were four more true matches and 21 fewer extras. These are net selector counts before combining with an upper head. No operating point in this comparison established the target of 20, and emphasizing bass did not improve the lowest strict bass count.

## Reproduction

Use the project research environment. Set `A` to this source directory, `X` to the prepared training/development directory, `U` to its feature cache and `R` to an independent empty refit directory. Existing files are sealed. Run each command after the previous one finishes. For another refit, substitute its name in the last two commands.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
nice -n 10 python "$A/experiment_margin6.py" "$X" "$U" "$X"
nice -n 10 python "$A/pitch6.py" "$X" "$U" "$X" coarse mx6_{margin,stay,guard,bass}
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" mx6_{margin,stay,guard,bass}
nice -n 10 python "$A/experiment_margin6.py" "$X" "$U" "$R" mx6_bass
cmp "$X/mx6_bass-head.json" "$R/mx6_bass-head.json"
```
