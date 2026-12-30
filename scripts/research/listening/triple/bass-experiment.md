# Verifying predicted kicks near pitched bass

The [six training fits](experiment_bass6.py) ask whether a classifier trained on plausible kicks can identify a mistaken vote from acoustic evidence alone. The conditional sample consists of 64,074 training proposals at or above 0.25 on the frozen kick score. Of these, 51,831 had a real kick within 50 ms, 1,383 lacked one and were closest to bass, and 10,860 were other negatives. At the frozen 0.51 cutoff those counts were 43,946, 508 and 3,626. These are proposals before matching. Several can refer to one event.

Within each training panel and target group, divide existing observation weights by the square root of the group count. Normalize each target group across panels. Select 19 acoustic columns using regularized conditional covariance, keeping equal total weight on positives and negatives and splitting the negative weight equally between the two kinds of mistakes. Exclude all 19 posterior and relative context columns. The original descriptors and low-motion bank each get a separate column selection, fixed across three fits.

* **Mean** averages logistic loss on positives and the two negative groups.
* **Protect** replaces the positive mean with the logarithm of the weighted mean exponential loss within a batch. For positive logit `s`, this is `log(1 + mean(exp(-s)))`. Very low scores on true kicks carry more weight.
* **Bass** keeps that protection and uses only bass-associated negatives in the loss. All three use the same selected columns, including information from the broader negative population.

Every model has six tanh units. Quantize to INT8 for the second half of training. The feature IDs take 19 bytes, the weights 120 and the scales and biases 56. [Independent checks](experiment_bass6_check.mjs) reconstructed each quantized verifier and checked that adding it to the paired upper head yielded exactly 7,434 binary bytes and a 10,000-byte JSON line. No new runtime feature, learned normalization, clock cue or extra cutoff is required.

## What the verifier scores explain

On the frozen stress development panel, 31 unmatched kick calls were closest to bass. Eight came from drumless clips and 14 had a snare or cymbal within 50 ms. The errors span 19 backgrounds and 26 distinct background/onset pairs. Of 437 true kick matches, 32 had any bass attack within 50 ms of the detection. Proximity does not establish cause.

Pairwise AUC compares the verifier score at already accepted true kicks with the score at each of the 31 wrong calls. The last column counts errors with a score strictly below the lowest of the 437 true scores. No operating point was derived from these diagnostics.

| Bank | Objective | All 437 | With bass, 32 | Below all true scores |
|---|---|---:|---:|---:|
| Original | Mean | .8043 | .6310 | 5 |
| Original | Protect | .8137 | .6502 | 6 |
| Original | Bass | .8959 | .7188 | 5 |
| Motion | Mean | .8728 | .7792 | 0 |
| Motion | Protect | .8764 | .7762 | 0 |
| Motion | Bass | .9531 | .8448 | 0 |

Motion improved average ranking in all three comparisons. Every motion model also assigned at least one true kick a lower or equal score than every bass error. A high average rank therefore gives no assurance that a standalone cutoff is safe. Event-level selection uses the full detector and registered safeguards.

## Development operating points

The [registered search](scan6.py) scored 11,251 policies for each fit. The columns count distinct retained settings, including the unchanged detector. The standard shortlist caps retained count tables at 110 before the [second timing check](narrow6.py). Each minimum refers to the fewest bass-associated false kicks at ±50 ms in the corresponding shortlist. The last column independently maximizes matched kicks out of 384 development triples.

| Bank | Objective | Retained at 50 ms | Minimum | Retained at both | Minimum | Maximum triple kicks at both |
|---|---|---:|---:|---:|---:|---:|
| Original | Mean | 52 | 31 | 44 | 31 | 296 |
| Original | Protect | 46 | 30 | 34 | 31 | 296 |
| Original | Bass | 16 | 31 | 14 | 31 | 296 |
| Motion | Mean | 76 | 27 | 36 | 31 | 299 |
| Motion | Protect | 110 | 30 | 61 | 30 | 301 |
| Motion | Bass | 8 | 30 | 6 | 30 | 296 |

The predeclared [ordering](join6.py) with the fixed upper comparator `dye_normal_high` chose Motion Protect setting 6. This gave 301 / 196 / 193 matches, compared with 296 / 192 / 185 frozen. Removing each kick from the same background left 274 qualifying kick recoveries, up from 269. The kick decision gained 13 net matches and cut 24 false detections across all panels at **each** tolerance. Bass errors stayed at 31. The alternative Motion Protect setting 2 reached 30 with 298 triple kicks and 271 qualifying recoveries. A downward-only Motion Bass correction also reached 30, removing 15 net false calls at both tolerances with unchanged kick match counts. None of the retained settings met the target of 20.

All comparisons concern development data, with placement of positive corrections unchanged. The wide search and heavily reused backgrounds make these counts unsuitable as evidence for transfer. Any positive correction on a frozen probability below 0.25 also extrapolates outside the verifier's conditional training sample.

## Reproduction

Use the project research environment. Set `A` to this source directory, `X` to a prepared private training/development directory, `U` to its feature cache and `R` to a separate empty refit directory. Existing outputs are sealed and never overwritten. The fixed upper comparator must already have its strict table and head in `X`.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
nice -n 10 python "$A/experiment_bass6.py" "$X" "$U" "$X"
nice -n 10 python "$A/scan6.py" "$X" "$U" "$X" coarse bx6_base_{mean,protect,bass}
nice -n 10 python "$A/pitch6.py" "$X" "$U" "$X" coarse bx6_motion_{mean,protect,bass}
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" bx6_{base,motion}_{mean,protect,bass}
nice -n 10 python "$A/join6.py" "$X" "$X" "$X/bx6-choice.json" strict bx6_{base,motion}_{mean,protect,bass} dye_normal_high
nice -n 10 node "$A/experiment_bass6_check.mjs" "$X" "$U"
nice -n 10 node "$A/experiment_bass6_check.mjs" "$X" "$U" --replay
nice -n 10 python "$A/experiment_bass6.py" "$X" "$U" "$R" bx6_motion_protect
cmp "$X/bx6_motion_protect-head.json" "$R/bx6_motion_protect-head.json"
```
