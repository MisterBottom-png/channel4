# Reproducing the within-recording comparison

Use the repository's Node 24, Python 3 and NumPy. Keep the T6 lab inputs in a private directory with the [original experiment's](../triple/PROTOCOL.md) sealed inventory, development sources, archived proposals, tags and results. The lab is never a runtime dependency. Use a fresh results directory. The scripts reject altered hashes and write new evidence without overwriting existing files.

```bash
J=scripts/research/listening/response7
LAB=../sundrift-eval/lab
ROOT=$LAB/triple
Y=$(mktemp -d)
O=$(mktemp -d)
export OPENBLAS_NUM_THREADS=1
node --test --test-isolation=none "$J/controls.test.mjs" "$J/bass/projection.test.mjs"
node "$J/development.mjs" "$ROOT" "$Y/base-dev.json"
node "$J/legacy.mjs" test "$ROOT" - "$Y"
node "$J/legacy.mjs" score "$ROOT" - "$Y"
python3 "$J/legacy_report.py" "$Y" "$O"
node "$J/cache.mjs" "$LAB" "$Y" train 0 24
node "$J/screen.mjs" "$LAB" "$Y" train 0 24 pilot07
python3 "$J/report.py" "$Y" "$O" pilot07
node "$J/cache.mjs" "$LAB" "$Y" validation 0 192
for ((i=0;i<192;i+=24)); do
    end=$((i+24))
    node "$J/screen.mjs" "$LAB" "$Y" validation "$i" "$end" "central-$i-$end"
done
python3 "$J/report.py" "$Y" "$O" central development validation 192 24
```

For the legacy test, replacing `-` with the original T6 cache location reuses the full precision scores after a successful PCM replay. Regenerated clips, feature banks, proposal positions, scores and hit lists must match. The new mixture cache stores digests, frame features sufficient for peak selection and scores. Rendering, mutation protection and T6 equality checks run separately from the inference being tested. Durations on the busy development host are diagnostic. Do not compare summed overlapping branch costs with runtime in the isolated browser.

## Reading the reports

* Each row of the main table covers a method and tolerance, for one family or all families pooled. `ref`, `hits`, `fp` and `miss` cover complete renders. `gain`, `lost` and `moved` track reference identities. `introduced`, `removed` and `retained` use the same one-to-one pairing on false calls. T6 is the comparison in every row. Positive precision, recall and F1 deltas mean improvement. Lower absent and false-positive rates are better.
* There are four pairs per family per background. `targets` counts them. `raw` counts target matches and `recovered` additionally requires no false call at the same location in the corresponding recording without that component. `falseResponse` counts such false responses irrespective of the matched side. `plus` and `minus` track changed clean responses. `targetGain` and `targetLost` cover the matched side only. `targetNew` and `targetRemoved` cover the absent side. `contextGain` and `contextLost` are the changes elsewhere.
* `triple`, `controlled` and `absent` count individual components at the full three-way addition, with reference hits, clean hits and absent-side false responses respectively. The all-family rows also give group totals. `complete` means all three matched. `confirmed` additionally requires three clean removals. `same`, `adjacent`, `nearby` and `loose` partition complete triples by detected span of zero ticks, one tick, 2–5 ticks and more than 5 ticks. Each tick lasts 5 ms. The `sync` subgroup describes the **inserted** timing and is independent of the output ticks.
* `quietN`, `quietHit` and `quietClean` count only the low-level snare pairs. `quietThree` and `quietTrioN` cover the corresponding full triples. The legacy 684 ghost notes use their original definition. Never merge these denominators.
* `-subgroups` slices by source, background, timing, level, earlier tail and kit by level. `-paired` reports percentile intervals for changes in percentage points with 5,000 deterministic paired resamples of entire backgrounds stratified by kit. This estimates uncertainty conditional on these kits. It cannot measure variation over new instruments or eliminate model selection bias. Blank values are undefined. `-groups` contains the anonymized per-background counts in gzip CSV. No audio, labels or waveform examples are included.
* `-cost` lists whole-job wall time, process CPU and Linux peak RSS. The named clocks measure the shared branch that produces one or more ablations. The `compute` total includes mutation checks and combination logic. It is not the cost of a single detector.

## Additional phase tests

The paired-reference experiment runs separately. The optional cached legacy route uses the fully verified first screen above and checks every change to nominal, lower and higher cutoffs. The reference route works without a shared-memory cache.

```bash
node --test --test-isolation=none "$J/matched.test.mjs"
node "$J/rival-run.mjs" "$LAB" "$Y" train 0 24 rivalT-0-24
python3 "$J/report.py" "$Y" "$O" rivalT rival-training train 24 24
node "$J/proof.mjs" "$ROOT" - "$Y" rival-legacy rival-run.mjs
python3 "$J/legacy_report.py" "$Y" "$O" rival-legacy
for ((i=0;i<192;i+=48)); do
    end=$((i+48))
    node "$J/rival-run.mjs" "$LAB" "$Y" validation "$i" "$end" "rivalV-$i-$end"
done
python3 "$J/report.py" "$Y" "$O" rivalV rival-development validation 192 48
```

The time correction and low-frequency witnesses have a separate pilot and development run. The two-voice comparison also uses the additional training backgrounds. The second cache range starts where the pilot ends.

```bash
node "$J/synchronous-run.mjs" "$LAB" "$Y" train 0 24 syncT-0-24
python3 "$J/report.py" "$Y" "$O" syncT sync-training train 24 24
node "$J/cache.mjs" "$LAB" "$Y" train 24 96
for spec in 'synchronous sync' 'paired paired'; do
    read -r runner stem <<< "$spec"
    node "$J/proof.mjs" "$ROOT" - "$Y" "$stem-legacy" "$runner-run.mjs"
    python3 "$J/legacy_report.py" "$Y" "$O" "$stem-legacy"
    for ((i=0;i<192;i+=48)); do
        end=$((i+48))
        node "$J/$runner-run.mjs" "$LAB" "$Y" validation "$i" "$end" "${stem}V-$i-$end"
    done
    python3 "$J/report.py" "$Y" "$O" "${stem}V" "$stem-development" validation 192 48
done
for ((i=0;i<96;i+=24)); do
    end=$((i+24))
    node "$J/paired-run.mjs" "$LAB" "$Y" train "$i" "$end" "pairedT-$i-$end"
done
python3 "$J/report.py" "$Y" "$O" pairedT paired-training train 96 24
```
