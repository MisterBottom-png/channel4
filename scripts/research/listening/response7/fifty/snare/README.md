# Quiet and simultaneous snare study

See the [development findings](FINDINGS.md) and [all probes](probes.csv).

The five tests keep the frozen T6 proposal times and compare a single
new snare logit. Four use acoustic evidence alone at inference.
snContext also uses masker and nearby T6 scores. All five use T6 scores
in training to sample difficult negatives and choose candidates in matched
interventions. They use no panel, sample, kit or intervention identifier
as an input feature.

| Fit | Inputs and hidden units | Training-only labels | Binary bytes |
|---|---|---|---:|
| snPlain | 192 acoustic columns, 56 tanh units | None beyond classification and paired comparisons | 11,656 |
| snFresh | Same as snPlain | Nearest attack and recent snare | 11,656 |
| snDetail | 192 acoustic columns, 56 tanh units, including 150 normalized spectral cells | Same as snFresh | 11,656 |
| snContext | 160 columns, 56 then 28 tanh units, with 0.43 times T6 log odds added | Same as snFresh | 11,564 |
| snResidual | Same as snPlain | Matched no-snare patch and signed spectral change | 11,656 |

The main comparison is snPlain against snFresh. The two fits have identical
inputs, initialization, dropout sequence, sampling and training schedule.
The extra loss uses independently supervised outputs. The nearest attack
label marks the closest candidate within 23 ms. The second label marks a
snare 52–278 ms earlier, even when a new one is present. Neither extra
output ships. snDetail tests whether compressed summaries discard useful
time and frequency detail. snContext changes both inputs and depth, so its
effect cannot be attributed to just one change.

The matched loss compares the strongest original snare proposal within
23 ms of the inserted strike with the strongest one within 50 ms of its
position on the corresponding background. A negative must be more than
50 ms from **every** actual snare. The clips remain separate observations.
Loss includes a margin between these logits and an absolute cost on high
scores for the absent control. Recorded soft contacts and gain-matched
harder contacts have different training weights. The latter cannot stand
in for the former in the diagnostic counts.

The distinction follows Cheshire's [recorded-strike study, chapter 4](https://www.open-access.bcu.ac.uk/13985/1/21886.pdf).
At equalized loudness, dynamics still affected the attack, decay and
spectral shape in that particular recording setup. No timings or pitches
from the study are imposed on the detector. [Vogl et al., ISMIR 2017, §6](https://archives.ismir.net/ismir2017/paper/000123.pdf)
found that the effect of auxiliary beat supervision varied by architecture.
The ablation here tests a different auxiliary task on transient candidates.

## Matched acoustic supervision

The follow-up snResidual fit uses snPlain as its exact control. Both rows
of each training pair receive the same no-added-snare spectral target.
The branch for spectral change has a zero target for the control and the
signed difference between the two patches for the struck example. The
background contains the entire remaining mixture, potentially including
non-drums and old snare tails. This is a supervised estimate from a
masked mixture. It requires no stems or companion examples at inference.

Each of the two targets contains 36 values. They cross the shared patch's
three planes (energy, broadband content and flux), three intervals
(prior, peak over the contact, decay) and four frequency ranges between
about 188 Hz and 12 kHz. A linear map from the snare hidden layer learns
both targets with a smooth L1 loss. Targets are centered or scaled on
aligned training pairs only. Use full weight up to one 5 ms frame of
misalignment, 0.4 for two frames and zero beyond that. The usual pair
classification and ranking losses still see every training pair.
The auxiliary decoder and its target normalizers are discarded.

The loader retained 253,100 of 1,029,905 proposals across the fourteen
training panels. The 12,137 comparisons consisted of 4,334 matched
additions, 3,911 wire pairs and 3,892 other matched contrasts. Of these
pairs, 5,501 received full weight for reconstruction and 1,221 received
partial weight. The remaining 5,415 were too far apart in time for this
extra loss. Their inclusion in the underlying classification and ranking
losses was unchanged.

## Refit

Run in the repository root with the pre-existing verified feature cache.
Set `U` to the private shared-memory directory containing the `triple` and
`fifty-research` subdirectories. Choose a fresh output directory for each
replay because the exporter exclusively creates and seals files.

```bash
source ../research/env.sh
export MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
export NUMEXPR_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
A=scripts/research/listening/response7/fifty/snare
X=../sundrift-eval/lab/triple
D=../sundrift-eval/lab/responses7/fifty/snare
export NUMBA_CACHE_DIR="$D/jit"
mkdir -p "$D"
nice -n 7 python3 "$A/fit.py" "$X" "$U/triple" "$U/fifty-research" "$D"
nice -n 7 python3 "$A/rank.py" "$X" "$U/triple" "$U/fifty-research" "$D" \
  rank.json snPlain snFresh snDetail snContext snResidual
python3 "$A/csv_report.py" "$D/rank.json" "$D/probes.csv"
```

For just one of the fits, append its name to the training command.

```bash
mkdir -p "$D/individual"
nice -n 7 python3 "$A/fit.py" "$X" "$U/triple" "$U/fifty-research" "$D/individual" snFresh
```

Each fit simulates per-output INT8 rounding during the last seven of 18
epochs. The first affine map absorbs all training-fold centering and
scaling before export. Its bias compensates the rounded native-scale
weights. The exporter checks the resulting logits on a stride through the
training rows. Each stored byte count includes column indices, header,
skip, weights, scales and biases. It excludes the external text encoding
and policy overhead counted centrally.

The original run covered snPlain through snContext. After adding the
acoustic teacher, the follow-up ran snResidual and then repeated snPlain
with the same training panels. The two snPlain exports were identical
byte for byte. Their file SHA-256 was
`396041084196da628025259b0fa4f42ebc3de50772fa54ed7863b7a564fa86cc`.
The maximum absolute folding discrepancy was below 0.0000025 logits for
every head checked. Peak training RSS was 1,313,568 KiB on one CPU.

## Reading the diagnostics

The ranking experiment runs only on the 12 development panels. It protects
all candidates within the snare minimum spacing of any original proposal
at or above the nominal T6 cutoff minus 0.01. It uses the original
one-to-one matcher at ±50 ms. It compares a lowered T6 cutoff to the
exported heads with fixed mixtures of zero, half or all of the original
log odds. Each result lists the largest pooled increase in matched snares
within a given additional-alarm budget. Positive extra-alarm budgets are
diagnostic only. The separate central replay owns the final thresholds,
all-instrument guards and exact timing checks. This diagnostic uses a
40 ms protected neighborhood and limits each log-odds change to 5.5.
The central tail screen uses a wider neighborhood, a different margin
and its own suppression.
