# Acoustic kick verification under the 50 KB research budget

The study asks whether a larger acoustic model can distinguish kick attacks from bass notes at existing T6 proposals. No acoustic input to the verifier contains the T6 posterior. A coincident bass note is compatible with a real kick. The nearest-actor statistics are temporal associations and do not identify the source of a false alarm.

## Controls

[fit.py](fit.py) streams only the 14 permitted training panels through the shared [loader](../lab50.py). It samples two sets of proposals.

* Source anchors are the closest proposals within 23 ms of actual drum events or annotated actors, plus both sides of the available kick interventions. These anchors can include weak proposals that T6 rejects.
* Mined proposals have a frozen T6 kick score of at least 0.25.

The union contains 194,708 proposals. Training groups are a kick within 50 ms with or without simultaneous bass, a mistake closest to a bass attack within 50 ms, or another mistake. A nearby kick gets precedence. Divide proposal weights within each training panel and sampling set by the square root of the group count, apply the panel’s existing level weights and normalize each group to one quarter of total mass. Pairing uses only the 4,131 training interventions with both proposals available and no kick within 50 ms of the absent side. Other drums and accompaniment stay fixed within each intervention.

Every arm uses the same 124 features. Forward selection on the weighted training-anchor covariance adds the feature explaining the most remaining linear variation in kick presence after accounting for the features already selected. The candidate pool consists of the raw 361 fields, 112 distinct band summaries, 64 motion features, 64 colour features and 312 normalized short spectral measurements. The coefficient selection and centering statistics use source anchors alone.

| Arm | Objective |
|---|---|
| source | Weighted binary cross-entropy on the source anchors. The additional mined rows in each batch have zero loss weight. |
| mined | Give half the training weight to the mined set. |
| paired | Add a quarter-weight logistic ranking loss with a one-logit margin on the matched pairs. |
| tail | Also replace half the positive loss by the logarithm of its weighted mean exponential, to emphasize hard genuine examples. |

Initialization, minibatch shuffles and dropout share one seed across arms. Each model trains for 16 epochs with 64 tanh units. Input scaling folds into the first layer before the simulated INT8 forward pass in the final eight epochs. The exported signed linear output uses no skip. Each binary model occupies 8,776 bytes including an eight-byte header, 248 bytes of feature IDs, 8,000 one-byte weights and 520 bytes of per-output scales and biases.

## Reproduction

From the repository root, define `U` as the private cache root that contains the verified `triple` and `fifty-research` directories. Choose a new output directory for a fresh fit. Each saved JSON file has an integrity seal and existing outputs are never overwritten.

```bash
source ../research/env.sh
A=scripts/research/listening/response7/fifty/kick
R=../sundrift-eval/lab/triple
X=../sundrift-eval/lab/responses7/fifty/kick
test -n "$U" || exit 1
export MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
export NUMBA_NUM_THREADS=1 TORCH_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR="$X/jit"
nice -n 7 python3 "$A/fit.py" "$R" "$U/triple" "$U/fifty-research" "$X"
nice -n 7 python3 "$A/score.py" "$R" "$U/triple" "$U/fifty-research" "$X" "$X/kick50-scores.json"
```

Append any one of the arm names to the fit command to reproduce that network separately. The score script compares all four sealed networks. The model file is named `kick50-ARM.json`, with training counts, source hashes and diagnostics in `kick50-ARM-fit.json`. The [findings](findings.md) include the additional training-only recurrence screen and the command for exporting the aggregate CSV.

## What the diagnostics measure

[score.py](score.py) streams the 12 permitted development panels, with T6 fixed. It uses [measure6.Score](../../../triple/measure6.py) and independently reconstructs matched reference IDs and false proposal IDs after chronological peak replacement. The reconstruction must agree with the shared kernel on calls, matches, false alarms in clips without drums, and errors closest to bass. Doubling both clocks and the 70 ms suppression gap gives the 25 ms comparison after checking boundary cases.

The ranking diagnostic measures the probability that a genuine frozen 50 ms stress-panel kick outranks an unmatched one closest to bass. A second calculation restricts genuine kicks to those coinciding with any bass actor. Ranks are calculated for the acoustic output alone and with one or two copies of the frozen log odds added. The count below all genuine scores is a static diagnostic. A cut may still expose a neighboring proposal during peak selection.

Eight fixed downward interventions change the frozen kick log odds by a slope times the negative part of the acoustic score minus an offset. Correction magnitude is limited to 5.5. Indices 1–4 use slope 0.5 and offsets −2, −1, 0 and 1. Indices 5–8 repeat these offsets with slope 1. Index 0 leaves T6 untouched. `kick50-scores.json` contains all per-panel count tables at thresholds 0.50, 0.51 and 0.52, with the nominal 0.51 identity checks at both matching tolerances. An unchanged number of true or false calls alone cannot establish that the same references and false proposal IDs survived. The identities field counts these changes explicitly.

## Training measurements

Source sampling selected 171,136 proposals, mining selected 64,162, and 40,590 were in both sets. At the 0.51 T6 threshold before peak selection there were 44,128 real-kick proposals, of which 3,540 had bass nearby. Of 4,159 negative proposals at that threshold, 490 were closest to bass.

| Arm | Higher score on present side of pair | Median paired logit gap | Training AUC against bass mistakes among accepted proposals |
|---|---:|---:|---:|
| T6 | 4,058 / 4,131 | 5.67 | .8439 |
| source | 4,116 / 4,131 | 8.59 | .9762 |
| mined | 4,111 / 4,131 | 8.17 | .9954 |
| paired | 4,129 / 4,131 | 9.15 | .9956 |
| tail | 4,125 / 4,131 | 6.96 | .9948 |

These are in-sample measures, including correlated interventions on the same backgrounds. The mining label identifies plausible mistakes using a T6 score at the proposal level, before suppression and matching. All four fits ran sequentially in one process. Its reported elapsed time through the last export was 308.5 s with a peak resident set of 1,614.1 MiB.
