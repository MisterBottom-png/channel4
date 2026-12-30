# Quiet snares after the original detector

The question here is whether the most convincing remaining weak contact
can outrank every unsafe candidate. In the aggregate
[stress summary](../../../../../../reports/listening-3.4/response7/fifty/stress-weakness.csv),
607 of 684 quiet targets had neither a kick nor a cymbal within 50 ms.
This motivates a focused experiment on quiet, temporally isolated attacks.
The loader uses the 14 specified training panels only. All three models
are exported before the internal training check runs.

## What survives screening

Keep every proposal with no T6 snare within 14 frames (70 ms) at or above
the original cutoff minus 0.010001. A proposal is useful for ranking if
it is within 25 ms of a snare that has no such T6 proposal within 50 ms.
Every other candidate counts against it. This includes ambiguous 25–50 ms
positions that may still produce correct broad-tolerance matches.
No lower T6 score cutoff discards a potential false rival.

The weak designation uses the generator's explicit contact tag.
An isolated snare has no other drum class within 50 ms. The delayed
training targets are weak isolated snares preceded by another drum attack
between 50 and 260 ms earlier. These labels affect training only.
For missing-snare controls, the marked rival window is 50 ms around the
removed strike, excluding any position within 50 ms of a true background
snare. It includes the matched full-addition, wire and contrast families.

The [stress generator](../../../quiet/collisions.mjs) sets the ghost
peak scale to 0.103–0.299 of its foreground reference before the
mixture processing, roughly −19.7 to −10.5 dB. The hiss setting cannot
establish that a ghost is 85–90 dB below another strike. No invented
examples or extrapolated dynamic ranges enter the fit.

## Three training strategies

Hashing the training seed places all versions of a background on the
same side of a 40% / 40% / 20% split. The first two groups provide the
fitting data. Each trains a small provisional classifier for the other.
On the opposite group, take at most one top-scoring unsafe candidate
per clip, then retain the leading rivals. Keep the highest-scoring
proposal per delayed weak event and use the more credible half of those
events as positive examples for ranking. Neither the provisional models
nor their scores accompany the exported network.

| Model | Positive examples | Extra ranking loss |
|---|---|---|
| tailScreen | Useful proposals and oversampled delayed isolated weak contacts | None |
| tailRivals | Same as tailScreen | Compare 96 cross-fitted weak examples to the 32 highest scoring of 96 cross-fitted rivals per batch |
| tailGhost | Isolated weak and delayed isolated weak contacts | Same rivals, with only the 32 highest scoring of the 96 weak examples |

All three use binary cross-entropy against ordinary, high-prior,
removed-strike and ambiguous near-onset negatives. The two ranking fits
add 0.13 times the mean of `softplus(1.5 + rival − positive)` over
the batch comparisons. The aim of the last fit is high precision in
the upper tail. It can discard difficult but legitimate positives and
need not improve overall recall.

Each head has 150 fixed features, tanh layers with 64 and 16 units and
one linear output. The features include the original T6 scores and
neighboring evidence, short-envelope transitions, spectral renewal and
decay. Timings, generator tags, filenames and seed identities are absent
from the network inputs. Normalization is folded into the first affine
map. The final 245 of 1,050 updates simulate native-scale INT8 rounding.
Each head takes 11,596 binary bytes with all column indices, header,
per-output scales and biases.

## Training-only check

The loader retained 942,908 of 1,029,905 proposals after screening.
The two fitting partitions contained 754,455 rows. Their cross-fits
selected 1,823 positive anchors and 2,866 hard rivals. There were 34,636
marked removal candidates across all three partitions. The stress
panel contained 2,820 explicitly weak contacts with pre-mix peak levels
between 0.01065 and 0.18256, median 0.06651.

The remaining 188,453 rows contain 179,257 unsafe candidates. For each
eligible target, use the best proposal within 25 ms and count the unsafe
candidates with a score at least that high. The following counts are
targets that outscored **every** unsafe candidate. Denominators include
only missed references with a surviving positive proposal. Columns
overlap.

| Score | All available / 3,924 | Weak / 1,977 | Isolated weak / 1,061 | Stress weak / 442 | Recorded soft / 329 |
|---|---:|---:|---:|---:|---:|
| T6 log odds | 0 | 0 | 0 | 0 | 0 |
| tailScreen | 61 | 4 | 2 | 0 | 1 |
| tailRivals | 1 | 1 | 0 | 1 | 0 |
| tailGhost | 1 | 1 | 0 | 1 | 0 |

**The plain conditional fit ranked one recorded soft contact above all
unsafe proposals by 0.234 logit.** Neither ranking variant did so. The
best stress weak candidate for tailRivals led by just 0.058 logit and
the one for tailGhost by 0.030. Neither clears a 0.125 logit margin.
All three fits left at least one unsafe rival ahead of the best
*isolated* stress target. For those 370 targets the best rival counts
were 2 for T6, 4 for tailScreen, 14 for tailRivals and 1 for tailGhost.
The number with at most 100 rivals grew from 5 for T6 to 9, 14 and 15.
The specialist objectives improved this wider tail while losing much of
the ordinary snare recovery.

These are proposal ranks, without a selected threshold or a full-track
event assignment. They do not prove any extra call at zero false alarms.
The [complete training table](training.csv) also gives the counts above a
0.25 logit margin, the best gap above the strongest rival, and rank
statistics for the delayed subset. Peak RSS was 940,648 KiB on one CPU.
The largest finite-difference gradient discrepancy was below 0.000005.
The largest native INT8 folding discrepancy was below 0.000002 logits.

## Reproduce

From the repository root, set `U` to the verified temporary shared-memory
cache and use a fresh output directory. The model and training record
writers create sealed files exclusively.

```bash
source ../research/env.sh
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1
export NUMEXPR_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
W=scripts/research/listening/response7/fifty
K=../sundrift-eval/lab/responses7/fifty
X=../sundrift-eval/lab/triple
D="$K/tail"
mkdir -p "$D"
export NUMBA_CACHE_DIR="$D/jit"
nice -n 8 python3 "$W/tail/fit_tail.py" "$X" "$U/triple" "$U/fifty-research" "$D"
```

The output includes each sealed head, `training.json` with input and
source fingerprints, and `training.csv` with the internal rankings.
The checking partition remains part of the training archive. It can
share kit identities and the previously fitted T6 with the other training
groups. Scores on this partition cannot establish transfer or replace
subsequent threshold selection and replay.
