# Reproducing the simultaneous-hit results

The [decision](../../../../reports/listening-3.4/TRANSFER.md) keeps the 8,568-byte detector. The experiment is a separate 10,000-byte file. It has no import path into the playable build. The [study lock](../triple/DECISION6.json) and all files in [the signed study directory](../triple) were frozen in [c169bc1](https://github.com/MisterBottom-png/channel4/commit/c169bc1811ce1a22e8a386d650ab2edbde20a599) before the one-time transfer. All subsequent files here summarize or verify that choice.

## Rebuild and verify from GitHub

Use Node 24.22.3 from the repository root with the locked dependencies already installed (`npm ci` on a connected build machine, or `npm ci --offline` with a populated local cache). The verification command reads only the repository and installed packages, including the game’s `@noble/hashes` integrity helper. It does not need the recordings, a model service, or Python.

```bash
B=scripts/research/listening/triple-report
node "$B/verify.mjs"
```

An optional final argument writes the regenerated detector to a previously unused path, after all checks have passed. The two files under [export-proof](export-proof) are training records for the **same** low and upper branches used in the test. They contain both prequantization weights and their expected quantization, source and feature digests, calibration configuration and training counts. They are verification material. Neither record is loaded by the detector. The [exporter](../triple/wire6.mjs) recomputes the signed weights, per-unit scales, bias storage, routing and text wrapper. The comparison checks the original training-record digests against the pre-test decision, equality with [candidate.json](../triple/candidate.json), equality of the frozen binary prefix, and rejection of the 40 damage cases. The only model required for this experiment is the candidate file itself.

The same command independently recounts the matches and false calls in [the anonymized ledger](../../../../reports/listening-3.4/scores/dev-ledger.json.gz). It reconstructs the paired 95% intervals from [the 384 public rows at each tolerance](../../../../reports/listening-3.4/scores/fresh-groups.csv), checks subgroup totals across the 11 test panels and verifies the repeated browser event digests. It cannot verify the musical labels against audio that is absent from the repository.

## Rebuild the viewer and archive

The publisher uses Python 3.12 and the standard library only. Use the committed CSV and compressed JSON evidence. The viewer has no imports, analytics or remote content. Modern browsers use a local gzip stream to open a selected table. Standalone CSV copies are also included in the ZIP.

```bash
B=scripts/research/listening/triple-report
O=reports/listening-3.4
python3 "$B/music-tables.py" "$O"
python3 "$B/portable.py" "$O" "$O/scores/Sundrift-Scores.html"
python3 "$B/publish.py" "$O"
```

Publishing checks all cells embedded in the offline reader, class-specific and pooled reference counts, precision, recall, F1, per-clip false substitutions and gained or lost targets. It also checks the ZIP after writing it. Each included file has a content digest in `SHA256SUMS`. Browser tests additionally use the project’s local Playwright and Chromium installation. The screenshot folder must exist.

```bash
node "$B/reader-check.mjs" "$O/scores/Sundrift-Scores.html" "$FIGURES" local
```

## From prepared training inputs

The input notes describe the [first study](../percussion), [quiet hits](../quiet/PROTOCOL.md), [wire and control design](../ghost/PROTOCOL.md), [isolated sounds and licenses](../triple/SOURCES.md) and [this round](../triple/PROTOCOL.md). The repository does not redistribute recordings, private inputs, instrument samples, protected material or an audio cache. Raw training and retrospective scoring need the matching authorized local inventories and saved sidecars. Public tables and their digests cannot substitute for them.

In the commands below `X` is the prepared private numerical study folder. The previous `percussion`, `quiet`, `heldBank` and `ghost` folders are its siblings. `U` is the independent temporary feature cache with sibling caches selected by [feed.mjs](../triple/feed.mjs). Both trees keep training, validation and test subsets distinct. Use empty output names for new work. Never change the existing references or their digests. The frozen implementation checks source, vector, precision and target provenance before consumption.

The final fits used Python 3.12.14, NumPy 2.3.5 and PyTorch 2.8.0+cpu, deterministic CPU kernels and one thread. The numerical search also uses SciPy and Numba. Benchmarks used Node 24.22.3. Bit equality across versions and CPU architectures is unverified.

```bash
A=scripts/research/listening/triple
B=scripts/research/listening/triple-report
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1
R=$(mktemp -d)
python3 "$A/experiment_bass6.py" "$X" "$U" "$R" bx6_motion_protect
python3 "$A/dye6.py" "$X" "$U" "$R" --fit dye_normal_high
for arm in bx6_motion_protect dye_normal_high
do
  cmp "$B/export-proof/$arm-head.json" "$R/$arm-head.json"
  cmp "$B/export-proof/$arm-head.json.seal" "$R/$arm-head.json.seal"
done
```

Both complete training records matched after independent refits. The low branch trained on 64,074 observations, the two-output branch on 438,532 observations and 8,259 matched comparisons. [Training ablations](../../../../reports/listening-3.4/scores/EXPERIMENTS.md) describe all 114 saved fits. The specialist studies cover [soft strikes](../triple/snare-experiment.md), [cymbal decay](../triple/cymbal-experiment.md), [low motion](../triple/bass-experiment.md), [grouped decisions](../triple/bag-experiment.md), [event loss](../triple/EVENTS.md), [margins](../triple/margin-experiment.md) and [distillation](../triple/student-experiment.md).

## Selection record

The registered objective maximized the weakest of three recalls on the development triples. [choose6.py](../triple/choose6.py) implements the per-class cutoff constraints. [narrow6.py](../triple/narrow6.py) checks the strict timing window. [placement6.py](../triple/placement6.py) protects the existing strong peaks. [early6.py](../triple/early6.py) also compares applying protection before calibration. [slots6.py](../triple/slots6.py) computes actual candidate timestamps per operating point. [simul6.py](../triple/simul6.py) combines admissible class decisions and checks shared-tick, complete, removal-controlled and simultaneous groups. It uses no test panel. Recorded potential tuple counts are products before pruning.

The exact selection is `premiere`, with the `allOverlaps` choice. The three stored table indices are 2, 32 and 46. The signed cutoff inputs round to 0.51, 0.57 and 0.41 for kick, snare and cymbal. The 70, 40 and 26 ms same-class separations are unchanged. The finalists passed an independent numerical calculation, the exported JavaScript decoder, all 27 registered threshold perturbations, the timing check and corruption testing. The specific labels and study files were pinned before the subsequent transfer. Reopening the test kits to select a different setting would invalidate that separation.

## Recreate tables from the private sealed results

The commands below read saved scores and predictions. They never rerun the unseen kits. `trace.mjs` uses probability buffers in `U`, and the other reports read numerical records in `X`. The timing command checks two tracks, four modes and two execution orders against the earlier published event digests. All evidence is checked against the exact selected export and existing decision. Local timing is expected to vary.

```bash
O=reports/listening-3.4
node "$B/scores.mjs" "$X" "$O" premiere resultFinal transfer
node "$B/experiments.mjs" "$X" "$O"
node "$B/trace.mjs" "$X" "$O" "$U"
node "$B/transfer-tables.mjs" "$X" "$O" --complete
node "$B/fresh.mjs" "$X" "$O"
node "$B/veto.mjs" "$X" "$O"
node "$B/browser.mjs" "$X" "$O" --complete
node "$B/decision.mjs" "$X" "$O" --browser
```

## New timing measurements

Use a new local measurements directory. The script runs only the detector portion on built-in tracks with networking disabled. It includes proposal generation and the local model but excludes browser startup, file decoding, game rendering and the final integrity checksum. It records wall time, process CPU, sampled renderer memory and full event digests. There is no physical handset in this test.

```bash
A=scripts/research/listening/triple
MEASUREMENTS=$(mktemp -d)
for profile in phone-worker desktop-worker main slow-main
do
  for track in afterglow iron-tide
  do
    node "$A/bench6.mjs" "assets/$track.mp3" \
      "$MEASUREMENTS/resource-$track-$profile.json" 3 2 "$profile"
  done
done
```

## Publishing future measurements

Report both the frozen comparison and the new detector, include negative results, distinguish repeats from a genuinely fresh evaluation and keep changes by class and panel. Publish the evidence with each numerical update on `sundrift-research`. The default branch, playable branch and production site are separate. Continue to exclude private files, samples, feature caches, credentials and personal paths.
