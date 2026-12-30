# Two acoustic tests for isolated kick rejections

A bass note and a kick can occur together. The [training experiment](guard.py) asks whether a verifier can require *both* clear bass evidence and weak kick evidence before issuing a strongly negative score. The final model uses the same decoder and column IDs as [the other 50 KB experiments](../CONTRACT.md). No waveform, timing or cutoff changes are made.

## Data and isolation

Only the 14 permitted training panels enter the experiment. Keep proposals with T6 kick probability at least 0.25, the closest available proposal within 23 ms of each annotated kick, and the same near each annotated bass attack. Flag an isolated slot when the proposal is the only kick candidate at or above the frozen cutoff minus 0.010001 within 14 ticks on either side. Each tick is 5 ms. The same-class occupancy rule matches [actions.ts](../actions.ts).

The labels give precedence to a genuine kick within 50 ms. Split genuine cases by whether bass is also nearby. Split the remaining cases by whether the nearest actor within 50 ms is bass. Each group gets equal total weight. Within each panel and group divide the existing level weights by the square root of the group count, and triple the weight of an isolated candidate. Bass presence is a training label. The neural model sees only 120 acoustic values, comprising 12 low/body descriptors, four noise estimates, two low-band summaries of 16 fields each, eight upper-band flux measures and 64 low-pitch features.

## Models

All three fits use the same initialization, minibatch order, training duration and quantization schedule.

* **Direct** predicts a kick logit `u` using one 64-unit tanh layer.
* **Conjunction** adds an auxiliary logit `v` predicting bass absence through the same 64 units. It combines them as `4 × (tanh(u/4) + tanh(v/4))`. Scores below −4 require both a negative kick logit and a negative bass-absence logit. The two nonlinearities and fixed sum fit into the standard second hidden layer and scalar readout.
* **Guard** also optimizes the recoverable fraction of isolated bass errors. Each step samples 256 isolated genuine proposals and 64 isolated bass mistakes with replacement. A smooth lower bound on the minimum genuine score is `m = −0.25 × logsumexp(−4 × genuine)`. Each negative receives soft credit `sigmoid((m − 0.25 − score) / 0.65)`. After the first three epochs, add 0.20 times the negative logarithm of mean credit to the training loss. This rewards separating a subset when the two populations overlap.

Use weighted binary cross-entropy for the kick signal and half that weight for the auxiliary task. Center and scale using the current fit's training inputs. Fold this transform into the first affine layer before simulated INT8 quantization. No separate normalizers enter the payload. The same scale applies at rehearsal and export because the second layer divides both weight and bias by four.

## Training-only comparison

Three entire training panels are excluded during initial fitting. Pool their isolated proposals for an ordinal check and report individual families separately. This split checks transfer between panel generators. It does not establish independence of the underlying sound sources. Count a negative ahead of all genuine proposals only if its score is strictly below every genuine score, with ties counted against rejection. Also measure how many have at most one, five or ten genuine proposals below or tied with them. These are ranks, with no operating threshold fitted.

A conjunctive fit qualifies for full retraining only if at least one error strictly precedes every genuine proposal and it improves over direct in the first or fifth rank count, or ties the first count with better simultaneous-kick AUC. The direct fit qualifies only if at least two errors and 5% of the error population strictly precede every genuine proposal. These checks precede any evaluation by the shared selection procedure.

[The generic Jev question and reply](jev.json) informed the experiment design. The experimental measurements determine whether to advance.

The initial fit excludes `stress-train`, `contrast-train` and `wire-train`. These three panels together contain 4,428 genuine isolated candidates, including 305 simultaneous with bass, and 39 isolated bass-associated mistakes. There are 22, 7 and 10 such mistakes in the three panels respectively. A score in the extreme tail is relevant because the shared rejection procedure protects even the lowest-scoring genuine candidate. AUC averages over all genuine candidates and can favor a different model.

| Model | AUC | AUC on simultaneous subset | Errors ahead of all genuine candidates | At most 1 below or tied | At most 5 | At most 10 |
|---|---:|---:|---:|---:|---:|---:|
| T6 | .8739 | .8525 | 0 | 0 | 0 | 0 |
| Direct | .9628 | .9642 | 3 | 3 | 5 | 6 |
| Conjunction | .9659 | .9446 | 6 | 6 | 9 | 11 |
| Guard | .9698 | .9536 | 2 | 2 | 16 | 21 |

**Conjunction separated the most mistakes under the strict comparison.** The extra guard loss improved the overall ranking and increased separation around the fifth-lowest genuine score, but fewer errors preceded *all* genuine scores. Direct had the highest AUC among simultaneous kicks. All three passed the predeclared ranking screen and qualified for full-data refits.

The [training table](training.csv) separates the initial checks from in-sample refit diagnostics. Panel-specific rank counts use the lowest genuine scores in that panel and therefore need not add up to the pooled value. No score threshold was chosen here. The small number of bass mistakes, repeated source material, global threshold rounding, and any subsequent blending with T6 limit what these ranks say about future decisions.

## Refit checks

The full training set retained 80,389 proposals. Of these, 10,805 isolated candidates were within 50 ms of a kick and 193 were nearest to bass without a kick nearby. These counts describe the training proposals before independent event matching. The three exported models are compatible with the standard INT8 single-class format.

| Model | Binary bytes | In-sample errors ahead of all genuine proposals |
|---|---:|---:|
| `bassguard-direct.json` | 8,512 | 7 / 193 |
| `bassguard-conjunction.json` | 8,594 | 2 / 193 |
| `bassguard-guard.json` | 8,594 | 178 / 193 |

The guard loss separated nearly every in-sample mistake but only two of 39 in the initial check. These fits use different training subsets, yet the gap warrants particular caution about overfitting. The conjunction model also had only two errors ahead of all true proposals after pooling the full refit population, so its early rank improvement is tentative. The run used one thread and peaked at 776.5 MiB. All model digests, binary sizes, feature IDs and training-file seals were checked.

## Reproduction

From the repository root set `U` to the verified temporary cache root, and choose a fresh `X` directory. Existing JSON outputs have integrity seals and cannot be overwritten.

```bash
source ../research/env.sh
A=scripts/research/listening/response7/fifty/bassguard
R=../sundrift-eval/lab/triple
X=../sundrift-eval/lab/responses7/fifty/bassguard
test -n "$U" || exit 1
export MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
export NUMBA_NUM_THREADS=1 TORCH_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR="$X/jit"
mkdir -p "$X"
nice -n 9 python3 "$A/guard.py" "$R" "$U/triple" "$U/fifty-research" "$X"
nice -n 9 python3 "$A/report.py" "$X" > "$A/training.csv"
```
