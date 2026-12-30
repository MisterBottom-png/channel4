# Reproducing the third drum transfer experiment

The game needs none of these research dependencies. All steps run locally. Use the repository root, Node 24, a private output directory and **the exact original inputs**. Keep the .seal files beside their JSON. The scripts reject inconsistent sources or changed predictions. Never copy a recording or its local filename to a shared result. The public report contains trial counts, calibration statistics and model comparisons. It contains no sample audio.

## Resources

* Use the environment in the top-level evaluation manifest. The training replay used a single CPU thread per process with Python 3.12.14, Torch 2.8.0+cpu, NumPy 2.3.5, SciPy 1.17.0, SoundFile 0.14.0, libsndfile 1.2.2 and soxr 1.2.0. Reporter, front end and classifier use JavaScript. A different math library, CPU or audio decoder can invalidate a bit comparison.
* Keep the private reference lab intact. Use a fresh child in that lab. Existing synthetic inputs include burst1-train, burst1-validation, burst-final-reserve, broad-train, broad-validation, broadR-reserve, noise-validation, tough and wide. The original prediction sets noise-net and broad-net are needed to reproduce negative mining and old detectors. Restore any losslessly archived files before reproduction. The sealed heldBank, broad-bank, broad-bank-score, broad-transfer and transferB-{net,quartet,schubert} products are needed only for the historical diagnostics. An experiment without matching sources is a different experiment.
* Put the authorized CC0 **single excitations and license documents only** from banks.json into the private child at cc0/GIT_BLOB_ID, and the identified FreePats archive at free.7z. inventory.py verifies the license record, length and source revision and runs the duplicate audit. No download step is built into the tools. Original providers retain independent terms on other material. Keep commercial sample collections, musical performances and unknown-license inputs out of the calibration set.
* On the original host the TimGM probe used FluidSynth with the locally installed TimGM6mb.sf2. Its required digest is in soundbank.py. It is an already existing single-excitation benchmark. No instrument bank or generated audio is distributed here. The performance specificity trial uses the authorized local study library and FFmpeg. Its sources must match every previously audited performance and PCM hash.

## Development only

Set LAB to the private reference lab root first. In these examples use bash with a new directory for each experiment. No step updates the versioned registry or ground truth.

```bash
set -eu -o pipefail
export OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
S=scripts/research/listening/percussion
D="$LAB/percussion-replay"
# Prepare the authorized private inputs as above before continuing.
python3 "$S/inventory.py" "$D" "$D/stock"
node "$S/generated.mjs" "$LAB" "$D" first-train broad-train tough-train wide-train first-validation broad-validation noise-validation
node "$S/mixes.mjs" "$D/stock" "$D" room-train dry-train solo-train silent-train calibrate select
node "$S/targets.mjs" "$D" - first-train broad-train tough-train wide-train first-validation broad-validation noise-validation room-train dry-train solo-train silent-train calibrate select
for set in density-train density-check; do
    node "$S/density.mjs" "$D" "$set" observations
    node "$S/density.mjs" "$D" "$set" labels
done
python3 "$S/replay.py" "$D"
python3 "$S/replay.py" "$D" --fit
python3 "$S/replay.py" "$D" --verify
```

The first invocation prints the exact command list. The second runs the 43 configurations in the recorded order, recomputes 258 decisions, exports the fixed shortlist and verifies the counts through the TypeScript implementation. The last audits existing results without training. fits.json records the actual settings, including the six density rehearsals. Training and model selection have no access to the blind data path. Reusing these results for a new selection would turn the transfer tests into development data. Preserve the versioned registry even when a different model scores higher on a transfer test.

## Fixed evaluation

```bash
K="$S/DECISION.json"
node "$S/generated.mjs" "$LAB" "$D" first-reserve broad-reserve noise-reserve
node "$S/mixes.mjs" "$D/stock" "$D" hidden
node "$S/forecast.mjs" "$D" "$K" "$D/blind-output.json" held
node "$S/targets.mjs" "$D" "$D/blind-output.json" hidden first-reserve broad-reserve noise-reserve
node "$S/score.mjs" "$D" "$K" "$D/blind-output.json" "$D/blind-score.json"
node "$S/stress.mjs" "$D" "$K" "$D/stress.json"
node "$S/stress.mjs" "$D" "$K" "$D/stress.json" "$D/stress-score.json"
python3 "$S/../soundbank.py" inputs "$LAB/timbre-lab" "$BANK" 60 | node "$S/diagnostic.mjs" "$D" "$K" "$D/known.json"
node "$S/diagnostic-score.mjs" "$D" "$K" "$D/known.json" "$D/known-score.json"
node "$S/classical.mjs" "$LIBRARY" "$D" "$K" "$D/classical.json"
node "$S/admit.mjs" "$D" registered-score blind-score known-score classical "$D/admission.json"
```

Set BANK and LIBRARY to the authorized local bank and performance library respectively. The reproducer for the prior diagnostic checks all 540 byte identities as well as three old detectors at two tolerances. The reserve labels cannot be attached without the registered observations and the matching locked forecasts. The density check is supplemental development stress testing. It does not constitute a fourth blind kit.

## Timing

Run one job at a time on an otherwise idle host. Set CHROMIUM_PATH only if the browser binary is available there. This test isolates input preparation, front end and head. It compares alternating order after one cold invocation per version. The worker tests use an off-network context with in-memory scripts. The throttled path is a main-thread proxy, since main-target throttling need not apply to a worker.

```bash
node "$S/micro.mjs" "$K" assets/afterglow.mp3 "$D/price-afterglow.json" 20 desktop-worker touch-worker slow-main
node "$S/micro.mjs" "$K" assets/iron-tide.mp3 "$D/price-iron.json" 5 desktop-worker touch-worker slow-main
node "$S/evidence.mjs" "$D" "$D/evidence.json" price-afterglow price-iron
```

For direct scoring of an additional authorized file, the private evaluation manifest supports independent typed onset references. Never combine exploratory, unlabeled, rehearsal and fresh human-test results. A model promotion requires all checks in admit.mjs and the gameplay checks in the project protocol. Successful completion of this script by itself does not mean promotion.
