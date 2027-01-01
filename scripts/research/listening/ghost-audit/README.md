# Reproducing the ghost-note audit

[Read the results](../../../reports/listening-3.4/ghost-audit/README.md). These scripts run under Node 24.22.3 in the research checkout. The game imports none of them.

## Public checks

Run from the root of `sundrift-research`. The two suites verify assignment on toy events, every published recall group, paired intervals and per-note decisions against the trace. They use no audio or model cache.

```sh
node --test --test-isolation=none scripts/research/listening/ghost-audit/*.test.mjs
```

The compact names in the CSV files are `live` for the game detector, `t6` for the 10,000-byte reference, then `t7`, `strict`, `whole` and `snare` in release order. SHA-256 for the Snares binary is `7a5f7fb6fbb3ad28b49d66f1af9d59d909b1ec185bf322c10126858a063e34bc`.

## Full local replay

The private development cache must be present. It contains the original prepared sources, SHA checks, annotations and archived reference calls. No audio or cache files are distributed with this audit. Use the existing lab directory containing the sibling folders `triple`, `quiet`, `percussion` and `ghost`. Set `LAB` to its absolute path. The recipe assumes the T7 revision is present locally.

```sh
set -eu
L=scripts/research/listening
Z="$L/ghost-audit"
X="${LAB:?Set LAB to the prepared lab directory}/triple"
D=$(mktemp -d)
T="$D/$L/t7"
Y="$D/predictions"
U="$D/report"
mkdir "$Y" "$U"
git archive 7614d19426a40d183d89c63362de2d362c9378a1 "$L/t7" reports/listening-3.4/t7/snare/scores.json | tar -xf - -C "$D"
for p in package.json src "$L/metrics.mjs" "$L/percussion" "$L/triple"
do
  ln -s "$PWD/$p" "$D/$p"
done
for arm in t7 strict whole snare
do
  node "$Z/forecast.mjs" "$X" "$T" "$Y" "$arm" stress-dev wire-dev contrast-dev add-dev kit-dev
done
node "$Z/mute.mjs" "$X" "$T" "$Y" live t6
node "$Z/mute.mjs" "$X" "$T" "$Y" snare whole
node "$Z/mute.mjs" "$X" "$T" "$Y" strict t7
node "$Z/stages.mjs" "$X" "$T" "$Y" "$U"
node "$Z/score.mjs" "$X" "$T" "$Y" "$U"
for f in "$U"/*.csv
do
  cmp "$f" "reports/listening-3.4/ghost-audit/${f##*/}"
done
```

- **forecast.mjs** enforces the published Snares freeze, including reader and model hashes and cutoffs. The original probes are rendered again and checked sample-for-sample by hash. Each detector sees PCM only.
- **mute.mjs** instruments the verified stress generator in memory. An omitted hit still draws its sample, consumes all random numbers, updates the timeline and renders to a discard buffer. The original peak normalization is reused. Each unmuted waveform must reproduce its original digest. Each muted digest must agree across the three passes. The game and T6 must also reproduce every archived event on the unmuted stress positives.
- **stages.mjs** reconstructs the Snares decisions, including the end guard, threshold, peak spacing and assignment. It rejects any difference from the public detector output. A row is classified as matched, missing a candidate, below threshold, suppressed, or already assigned to a competing reference. Each cutoff row in `sensitivity.csv` uses the latest weights. Its `name` gives only the source of the numeric cutoff.
- **score.mjs** checks the original per-hit ledger at both tolerances, signs off counts with the existing quiet scorer, and groups interventions by seed. The `clip_1based` and `snare_1based` columns count all clips and all snares within each clip, including regular ones. The value `muted` denotes the additional render of that same clip. Other numbers in `without_clip_1based` point to an existing control.
- **measure.mjs** assigns all snare references before filtering. The `hit` metric is ordinary recall. The `clean` metric also excludes detections with an unmatched snare call at the same target time in the removal control. A single control call can veto more than one overlapping window. The final column of `recall.csv` also excludes nearby calls assigned to a regular reference. In `panels.csv`, the last two columns cover all three drum classes. The other false-call columns are snare only.
- Each paired interval uses 10,000 draws with replacement of complete backgrounds containing a target, from xorshift seed 69749. Each draw uses the total difference in hits divided by the total number of target appearances. The sorted draws at indices 250 and 9750 give the bounds in percentage points.

## Scoring the separate real-song archive

The T7 branch contains aggregate Snares scores. The original local `snare-*.json` files from `t7/snare/run.mjs` are needed to measure its per-hit results. The older `events.json.gz` does not contain this model. With those result shards and annotation directories already present locally, the optional scorer needs no audio.

```sh
S="$D/reports/listening-3.4/t7/snare/scores.json"
node "$Z/songs.mjs" "$SHARDS" "$S" mdb "$MDB_ROOT"
node "$Z/songs.mjs" "$SHARDS" "$S" neuro "$NEURO_ROOT"
node "$Z/songs.mjs" "$SHARDS" "$S" egmd "$EGMD_MIX_METADATA"
node "$Z/songs.mjs" "$SHARDS" "$S" songs-new
```

The scorer checks the frozen digest, number of clips, unique IDs, all-snare denominators, matches and false calls for every detector at both tolerances. It accepts MDB subclass SDG, Neurofunk's weak snare labels or E-GMD velocities 12–44. In STAR the shards alone retain only the below-12 group separately. That group is counted from unused detections after normal matching and is **not** a label for ghost playing. The STAR quiet denominators are zero to indicate unavailable labels. The original result shards were unavailable in this run.
