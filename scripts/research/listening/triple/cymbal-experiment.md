# Cymbal renewal in a three-way overlap

This development experiment holds the frozen posteriors, proposals, detector cutoffs, suppressor and matching rules fixed. It uses the two-output 24 × 24 head and existing inter-band measurements. No paired rendering or onset annotation is an inference input.

The training-only `add-train` screen compared the nearest valid proposal in mask 3 with mask 7, and in mask 5 with mask 7 for snares. Of 1,110 usable cymbal comparisons, 566 had a previous cymbal in the missing-hit view's ringing interval. The two views in [experiment_cymbal6.py](experiment_cymbal6.py) keep 20 shared columns. The **slope** view uses cross-band contrast, lower partials and attack shape for the remaining four. **Wash** replaces those four with upper-band decay, diffuse rise, flux renewal and change in the share of high frequencies from attack to tail.

Each view has a control using the existing paired objective and a **pair** variant changing only how often the trainer draws an existing matched comparison. A 3-to-7 cymbal comparison receives weight 2, plus 2 if the cymbal was ringing in the missing-hit observation and 2 if the present posterior is below its frozen cutoff or the missing posterior reaches 0.04. Every other pair has weight 1. All four use the same 438,532 ordinary multi-label observations and number of updates. Weighting changes the draw pool from 8,259 to 11,783 slots for the two output classes. The 3,524 extra slots repeat the same training examples.

## Development comparison

These are per-instrument matches on the same 384 full triples, using the strict search tables and the existing `lowpair` kick control. Each row uses its own selected operating point. Each cell lists kick, snare and cymbal counts in that order. The removal check counts a matched instrument only if the corresponding two-hit observation had no false call for that instrument near the intended strike.

| Fit | ±50 ms | ±25 ms | ±50 ms with removal check |
|---|---|---|---|
| Frozen | 296 / 192 / 185 | 295 / 189 / 182 | 269 / 131 / 182 |
| Slope | 296 / 196 / 192 | 295 / 193 / 189 | 269 / 135 / 189 |
| Slope, weighted pairs | 296 / 194 / 192 | 295 / 191 / 189 | 269 / 133 / 189 |
| Wash | 296 / 196 / 190 | 295 / 193 / 187 | 269 / 135 / 188 |
| Wash, weighted pairs | 296 / 197 / 187 | 295 / 194 / 184 | 269 / 136 / 185 |

Slope raised the weakest ±50 ms recall from 185/384 (48.18%) to 192/384 (50%). The two development kits went from 93 to 96 and 92 to 96 cymbals respectively. The four additional snare matches came from the second kit. Weighting the full cymbal pairs did not improve the weakest score in either view. This comparison alone cannot establish performance specifically during ringing tails.

At both tolerances, Slope gained 7 overlapping snares and 29 overlapping cymbals across the twelve panels. There were four fewer kick extras on clips with drums. No panel or class had more false calls on either active or empty clips. These are net counts. They cannot establish whether an individual peak moved or whether all three attacks matched together.

At nominal ±50 ms, dense F1 was 66.0335% with 81 extras, quiet snares were 74/684, and mixed stress had 29 drumless and 159 active extras. Bass-associated false kicks fell from 31 to 30 with the kick control, short of the target of 20. The unchanged kick also gave Slope the same triple counts. Applying the existing safety function to each selected fit's tables passed 27/27 cutoff checks. Only 1/27 met all tighter nominal criteria.

The exporter reconstructed all four 832-byte quantized heads from the stored floats. With the original detector, all metadata and final newline, the serialized size was 9,740 bytes for the upper correction alone and 10,000 bytes with the kick correction. The selected Slope combination uses strict indices `[8,62,32]`. These are development results before a separate check of timing protection, exact coincidences and complete triples.

## Reproduction

Use the prepared local research environment with the training and development feature caches and the sealed `lowpair-strict` control. Set `X` to the prepared study folder and `U` to its private feature cache. Run from the repository root in a fresh destination with the prepared inputs. The research writers refuse to overwrite existing files.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR="$X/cx6-numba"
A=scripts/research/listening/triple
N='cx6-slope cx6-slope-pair cx6-wash cx6-wash-pair'
nice -n 10 python "$A/experiment_cymbal6.py" "$X" "$U" "$X" $N
nice -n 10 python "$A/dye6.py" "$X" "$U" "$X" core-1234 $N
nice -n 10 python "$A/union6.py" "$X" "$X" $N
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" cx6-slope/union cx6-slope-pair/union cx6-wash/union cx6-wash-pair/union
nice -n 10 python "$A/join6.py" "$X" "$X" "$X/cx6-join-strict.json" strict lowpair $N
nice -n 10 node "$A/wire6.mjs" "$X" "$X" cx6-join-strict cx6-join-strict-wire
```

For an individual refit, use the same environment and prepared inputs with an empty output directory. Compare the complete head and seal with the originals. The file records the training inputs, configuration, source hashes and quantized payload.

```bash
R=$(mktemp -d "$X/cx6-refit.XXXXXX")
nice -n 10 python "$A/experiment_cymbal6.py" "$X" "$U" "$R" cx6-slope
cmp "$X/cx6-slope-head.json" "$R/cx6-slope-head.json"
cmp "$X/cx6-slope-head.json.seal" "$R/cx6-slope-head.json.seal"
```
