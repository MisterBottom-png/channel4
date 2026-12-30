# Transferring two specialist outputs into one compact detector

The [student fit](experiment_student6.py) uses the snare logit of [sx6buzz](experiment_snare6.py) and the cymbal logit of [cx6-slope](experiment_cymbal6.py). Both source files are pinned by SHA-256, including their float initializations. The teachers score the same training proposals through their stored INT8 matrices and scales. The fit reads only training features, training labels and the two local fits. Neither development annotations nor a tuned operating point enters the training objective.

The experiment continues each source twice, using only that source's 24 inputs, 24 hidden units and two outputs. Within each pair, the label control and student share initialization, example weights, minibatches, paired draws, dropout, optimizer and quantization simulation. Both use the ordinary multi-label loss, paired addition ranking and absent-class penalties. The earlier training-only auxiliary heads are discarded. All six additional epochs simulate INT8 weights, with seed 916702 and an initial AdamW rate of 0.0016.

The student alone adds weighted binary cross-entropy against the two independent teacher targets. It divides both teacher and undropped student logits by 2, applies a sigmoid to each teacher logit and multiplies the extra loss by 0.7 × 2². Both targets can be high at the same instant. Teachers supply no runtime input. Each exported network uses the same 832 bytes for its matrices, scales and biases.

## Training check

All arms used 438,532 examples and 8,259 matched comparisons. Mean absolute logit differences from the corresponding INT8 teachers decreased on both outputs. Starting from the snare head, the snare and cymbal differences went from 0.415 and 0.638 in the control to 0.196 and 0.579 in the student. Starting from the cymbal head, they went from 0.758 and 0.096 to 0.576 and 0.061. This measures agreement on the training proposals. Only the subsequent development comparison tests whether that agreement helps recover hits.

## Strict development results

The same search selected each arm's operating point with the existing `lowpair` kick control. Counts cover 384 full triples from two development kits. Each cell gives the kick, snare and cymbal matches in that order. The removal check excludes a hit when the corresponding two-hit observation already had a false call near that strike.

| Start and objective | ±50 ms | ±25 ms | ±50 ms with removal check |
|---|---|---|---|
| Frozen comparison | 296 / 192 / 185 | 295 / 189 / 182 | 269 / 131 / 182 |
| Snare, labels | 296 / 195 / 192 | 295 / 192 / 189 | 269 / 134 / 190 |
| Snare, student | 296 / 195 / 193 | 295 / 192 / 190 | 269 / 134 / 191 |
| Cymbal, labels | 296 / 196 / 192 | 295 / 193 / 189 | 269 / 135 / 190 |
| Cymbal, student | 296 / 195 / 192 | 295 / 192 / 189 | 269 / 134 / 189 |

The selected snare-initialized student gained one cymbal over its label control at each tolerance. At ±50 ms the two kits went from 95 and 97 cymbals to 96 and 97. The weakest class reached 193/384 (50.26%). The cymbal-initialized student lost one snare and one removal-controlled cymbal compared with its control. Better teacher agreement gave no consistent advantage across starting points.

The selected table indices were `[8,49,62]`. At ±50 ms, dense F1 was 66.0704%, quiet snare matches were 75/684, stress extras were 29 drumless and 158 active, and bass-associated false kicks were 30. Relative to the frozen comparison, net false calls stayed at or below the corresponding class and panel limits at both tolerances. Compared with the snare label control, the student had two more active snare extras and one more active cymbal extra across all panels at ±50 ms. The unchanged kick gave the same triple matches with 31 bass-associated errors. These per-class tables cannot establish complete triples, same-tick matches or preservation of individual contacts.

## Reproduction

Use the prepared local research environment. Set `X` to a study folder with the sealed inputs, source heads and `lowpair-strict` control and `U` to the corresponding private numerical cache. Run from the repository root with fresh output names. Commands run sequentially.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR="$X/tx6_numba"
A=scripts/research/listening/triple
S='tx6_snare_labels tx6_snare_student'
C='tx6_cymbal_labels tx6_cymbal_student'
nice -n 10 python "$A/experiment_student6.py" "$X" "$U" "$X" "$X" $S $C
nice -n 10 python "$A/rivals6.py" "$X" "$U" "$X" core-1234 $S
nice -n 10 python "$A/dye6.py" "$X" "$U" "$X" core-1234 $C
nice -n 10 python "$A/union6.py" "$X" "$X" $S $C
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" tx6_snare_labels/union tx6_snare_student/union tx6_cymbal_labels/union tx6_cymbal_student/union
nice -n 10 python "$A/join6.py" "$X" "$X" "$X/tx6_join-strict.json" strict lowpair $S $C
```

### Isolated teacher and student refits

Use the same versions of Python, NumPy and PyTorch as in the stored records. The third directory selects the output location. The fourth directory of the student command selects where it reads both teachers. To reproduce one student, substitute its name for `$S $C` in the last fit and compare only that record.

```bash
R=$(mktemp -d "$X/tx6_refit.XXXXXX")
nice -n 10 python "$A/experiment_snare6.py" "$X" "$U" "$R" sx6buzz
nice -n 10 python "$A/experiment_cymbal6.py" "$X" "$U" "$R" cx6-slope
for f in sx6buzz cx6-slope; do
  cmp "$X/$f-head.json" "$R/$f-head.json"
  cmp "$X/$f-head.json.seal" "$R/$f-head.json.seal"
done
nice -n 10 python "$A/experiment_student6.py" "$X" "$U" "$R" "$R" $S $C
for f in $S $C; do
  cmp "$X/$f-head.json" "$R/$f-head.json"
  cmp "$X/$f-head.json.seal" "$R/$f-head.json.seal"
done
```
