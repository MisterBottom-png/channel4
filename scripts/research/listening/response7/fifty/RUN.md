# T7 research reproduction

These experiments live outside the game. Use Node 24, the installed project dependencies and a local scientific Python environment with NumPy, SciPy, Numba, PyTorch CPU and soundfile. For the private data prerequisites see the [T6 guide](../../triple-report/README.md) and [original matched mixture guide](../REPRODUCE.md). The repository contains the code, aggregate scores and model integrity data. It does not redistribute recordings, gated research sources or the private feature archives.

Use a new private directory for outputs. Labels for held sources are unavailable to the training and calibration scripts. The scripts reject absent seals, wrong hashes, incorrect split names and unexpected model dimensions. Run training on one CPU thread. Timings and resource use vary by host.

```bash
J=scripts/research/listening/response7
W=$J/fifty
LAB=../sundrift-eval/lab
X=$LAB/triple
U=$CACHE/triple
V=$CACHE/fifty-research
K=$Y/fifty
M=$O/fifty
umask 077
mkdir -p "$K" "$M"
export OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
export NUMBA_CACHE_DIR=$K/jit
node "$W/prior.mjs" "$X" "$U" "$V"
python3 "$W/lab50.py" "$X" "$U" "$V"
python3 "$W/columns.py" "$X" "$U" "$V" "$K/shared"
python3 "$W/train.py" "$X" "$U" "$V" "$K/shared" unified private separate paired hardest neighbours residual fixed windows
node --test --test-isolation=none "$J"/{matched.test.mjs,controls.test.mjs,bass/projection.test.mjs} "$W/offline.test.mjs"
```

Set `CACHE` to the parent of the private numerical cache used for T6. `Y` is the matched-trial directory and `O` a new report directory from the matched mixture guide. The prior producer checks all development probabilities against their previously verified binary64 tables. It regenerates the first 19 context columns using the real T6 posterior. The acoustic masks are determined on training rows only. Do not copy the temporary output folder into the project.

## Specialists

Use the [kick](kick/README.md), [snare](snare/README.md) and [cymbal](cymbal/README.md) training instructions. Use separate private output directories at `$K/kick`, `$K/snare` and `$K/cymbal`. Check the 8,776-byte kick, 11,656 or 11,564-byte snare and 8,788-byte cymbal payloads against the [contract](CONTRACT.md). Each head is individually serialized with per-unit INT8 scales. The pooled shared models use [joint.py](joint.py). Auxiliary training-only projections are omitted.

## Extraction, operating points and measured events

This Bash function recalculates the private development grid and the public aggregates. `--expand` measures separate add-only and reject-only configurations as well as a shared model's individual outputs. All are generated before matching. The common-input separate control exports three independent experts. Treat the results per instrument unless a combined model is explicitly evaluated.

```bash
evaluate_sundrift_heads() {
    local group=$1 label=$2 expansion=$3
    shift 3
    local sources=("$@") names=()
    local name
    for name in "${sources[@]}"; do names+=("${name##*/}"); done
    python3 "$W/population.py" "$X" "$U" "$V" "$K" "${sources[@]}" &&
    python3 "$W/calibrate.py" "$K" "$group" "${names[@]}" &&
    python3 "$W/draft.py" "$K" "$group-models" "$group" $expansion &&
    node "$W/sweep.mjs" "$X" "$U" "$Y" "$K" "$group-models" "$label" &&
    python3 "$W/publish.py" "$Y" "$M" "$group" "$group-models" "$label"
}
first=(kick/kick50-{source,mined,paired,tail} snare/snPlain cymbal/c50_audio{,_top})
second=(cymbal/c50_context{,_top} snare/sn{Fresh,Detail,Context} shared/unified)
common=(shared/{private,separate0,separate1,separate2,paired,hardest})
evaluate_sundrift_heads starter first-specialists --expand "${first[@]}"
evaluate_sundrift_heads specials second-specialists --expand "${second[@]}"
evaluate_sundrift_heads sharing sharing '' "${common[@]}"
```

The global cutoff grid is described in the [decision record](../../../../../reports/listening-3.4/response7/fifty/DECISION.md). Candidate-level discrimination, estimated valid additions, sensitivity at alternative margins and the final post-suppression event counts are separate tables. A quiet candidate can be in any panel. The historical 684-ghost-note count is computed only on the designated stress panel. A zero-useful cutoff is excluded from a mixed payload. When every cutoff has zero use, the diagnostic may still evaluate one inert policy.

## Matched mixtures

Once the 192 validation proposal packets have been generated, the verification matrix replays each clip from PCM. The extent is 610,381 × 696 FP32 measurements, about 1.70 GB of private development data. The production-style runtime does not use this matrix. It reuses the live T6 spectral features of one recording, storing only selected measurements and bounding the extra table to 64 MiB with an explicit reference fallback. The matrix producer verifies input hashes, clock, original probabilities, peak-selection fields and event hashes before reusing a recording.

```bash
node "$W/matrix.mjs" spec "$K" "$V/clock" "${first[@]}" "${second[@]}"
node "$W/matrix.mjs" generate "$LAB" "$Y" "$V/clock" 0 192
```

Sealed prior artifacts and completed matrix shards are reusable. Use a fresh output name for a new ablation. Do not overwrite any historical, held or reference data.

## Weak-contact audit

After the first three calibration sweeps, run the following in a fresh study directory with those frozen outputs available. The first command preserves each reference identity and proposal range. The second computes ranks against all eligible rival proposals.

```bash
node "$W/weak.mjs" "$X" "$U" "$K"
python3 "$W/weak.py" "$K" "$M/stress-weakness.csv" starter specials sharing
```

See also the [separate snare training](snare/README.md) and [conditional waveform study](orthogonal/README.md).
