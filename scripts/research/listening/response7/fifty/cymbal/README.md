# Testing quiet cymbal attacks against omissions

A kick and snare can both mask a cymbal, and another drum hit can make an old cymbal tail sound fresh. [Weyers and colleagues](https://archives.ismir.net/ismir2025/paper/000067.pdf) describe both types of error. This experiment asks whether an acoustic verifier can recognize a new cymbal while protecting the same mixtures with that strike omitted.

## Factorial comparison

All four heads have widths 96 → 69 → 18 → 1, two tanh stages and one linear logit. The binary cost is 7,884 INT8 weights, 704 bytes for per-output FP32 scales and biases, 192 bytes for column indices and eight header bytes. Each 8,788-byte head is an alternative. Training-only normalization is folded into the first affine map before simulated INT8 inference. The final nine of 18 epochs simulate row quantization.

| Training inputs | Weighted binary loss | Also rank against omissions |
|---|---|---|
| 96 acoustic measurements | `c50_audio` | `c50_audio_top` |
| 84 acoustic measurements and 12 local T6 scores | `c50_context` | `c50_context_top` |

The [selector](select_cymbal.py) uses five training panels. It draws balanced samples of closest cymbal contacts and distant negatives from all attacks, concurrent attacks and decay conditions. It also examines signed differences between 4,121 matched pairs, including 1,110 from a kick and snare to a full triple. Each step selects the column with the highest combined residual linear predictive value after accounting for the columns already chosen. No classifier decisions enter this screen.

The [trainer](fit_cymbal.py) streams all 14 training panels using the common verified feature loader. It retains 363,634 candidates including near-contact proposals, a reproducible background sample and all eligible paired regions. The ordinary loss emphasizes the closest proposal, soft contacts and simultaneous attacks, and reduces the penalty for borderline timing. All arms use the same labels, batch order, initialization, dropout sequence and optimizer. There is no teacher target or fixed logit skip. Only the two context arms receive T6 scores as network inputs.

The extra term adapts the top-ranking objective of [Li, Jin and Zhou](https://proceedings.neurips.cc/paper_files/paper/2014/file/1f1f37ef046902cfd7abecc00f2fc9af-Paper.pdf), equations 2–3. Each training step samples 24 eight-rendering groups. For each present view, take the highest response within 23 ms. For the omitted views, take the maximum within 50 ms across **all four** omissions, rejecting any proposal within 50 ms of a real cymbal. Missing regions contribute no fabricated proposal. A separate comparison uses the maximum among 24 background candidates per group, eight draws each from drumless clips, cymbal tails and other drum contacts. These negative strata can overlap.

The 1,120 training backgrounds yielded 4,479 nonempty present regions and 4,334 nonempty omission regions. All missing omission regions were from the mask with none of the three strikes. The wider omission window explains why the rank loss can use more cases than the nearest-proposal screen.

For a positive logit `p`, omitted maximum `o` and sampled background maximum `b`, the additional cost is the mean over available comparisons of

```
0.10 × [softplus(1.25 + o − p) + 0.45 × softplus(1.25 + b − p)]
```

This is a sampled nonlinear training objective. It provides no guarantee about the highest false score on another panel. Inference sees one candidate at a time with the existing mixed-signal measurements. Group labels, timing annotations and other renderings are absent.

## Development results

The [development probe](check_cymbal.py) masks every T6 cymbal candidate at or above 0.40, one point below the nominal 0.41 cutoff, and other candidates within 26 ms of those peaks. Each remaining proposal must have kick **or** snare support of at least 0.25 at or near the proposal, using the existing `Score` neighborhood. The maximum upward change of 5.5 log odds must be enough to reach the original cymbal threshold. This leaves 15,693 proposals across 12 development panels. A requirement for both other instruments would give a different population.

We compare T6 alone, each specialist alone, and each specialist logit plus half the T6 cymbal log odds. The [ranking counts](ranking.csv) stop immediately before the first proposal outside the timing tolerance of any cymbal. Multiple proposals for one strike count separately here. At ±25 ms the acoustic verifier's initial run of in-window proposals increased from 30 to 37 with the ranking term. The context verifier went from 22 to 34. T6's own ordering started with just one.

For a second check, take the highest 1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 256 or 512 eligible candidates across all panels. For each budget the cutoff comes from the ordered scores alone. A tie across a boundary is withheld. Apply only upward corrections, then re-run class suppression and the full-track one-to-one matcher at ±50 ms and ±25 ms. These are development diagnostics. No top-count rule is exported. Each head's score is evaluated in isolation from possible changes to kick and snare calls.

### Results at 32 candidates

The table gives changes from frozen T6 at **±25 ms**. Triple counts measure a matched cymbal among 384 triple backgrounds. The clean count also requires no cymbal alarm around the target in its matched kick-and-snare control. These measurements do not identify complete three-instrument recoveries or exact 5 ms coincidences.

| Ordering | Calls | Matches | Concurrent | Triple | Clean | Extra calls |
|---|---:|---:|---:|---:|---:|---:|
| T6 alone | +32 | +23 | +19 | +3 | +2 | +9 |
| Acoustic | +31 | +30 | +24 | +6 | +6 | +1 |
| Acoustic with ranking | +31 | +31 | +22 | +5 | +5 | 0 |
| Context | +31 | +30 | +29 | +7 | +7 | +1 |
| Context with ranking | +30 | +30 | +27 | +9 | +9 | 0 |
| Context plus half T6 log odds | +31 | +31 | +29 | +7 | +7 | 0 |

The context head with ranking gained five triple cymbals on the first kit and four on the second at each tolerance. At this budget its clean triple count rose from 187 to 196 at ±25 ms and 190 to 199 at ±50 ms. No panel had a net increase in active extras, drumless extras or omission alarms. Counts alone cannot prove that every individual assignment stayed the same. The gain depends on the operating point. At 16 candidates the ordinary context head added five clean triple cymbals and the ranked head added one. At 64 every ordering added false calls.

### Matched mixtures and ringing tails

The [omission comparisons](controls.csv) use the raw classifier scores before thresholding, even when a candidate fails the companion gate. For each triple, compare the largest score within 25 ms against the highest eligible response within 50 ms in mask 3, then separately against the highest across all four omission views. A proposal within 50 ms of another true cymbal is excluded on the omitted side. A missing proposal in an individual view cannot beat a scored proposal. All 384 groups had comparable triple and mask-3 measurements.

| Score | Above mask 3 | Above all omissions | Above all with previous cymbal 52–445 ms earlier |
|---|---:|---:|---:|
| T6 | 369/384 | 348/384 | 190/215 |
| Acoustic | 366/384 | 356/384 | 196/215 |
| Acoustic with ranking | 368/384 | 357/384 | 196/215 |
| Context | 364/384 | 347/384 | 189/215 |
| Context with ranking | 370/384 | 359/384 | 196/215 |

The combined ringing result hides different behavior by kit. In the first kit, the context head with ranking scored above every available omission for 95 of 106 ringing cases, down from T6's 102. In the second it reached 101 of 109, up from 88. This is evidence for an additional verifier at conservative operating points, with uncertainty about transfer. It does not show that the classifier has solved cymbal tails.

The [complete development table](development.csv) gives counts of admitted and in-window proposals. Columns from `calls` through `tripleKit` are changes after decoding, including the two kits separately. `panelsOverLimit` counts panels with additional net drumless extras, active extras or omission alarms. The [training table](training.csv) records eligible proposal counts and the balanced sample counts per side used by the selector. The [fit summaries](fits.csv) include byte counts and payload digests. The ordinary and ranked losses have different terms, so their absolute values are not comparable. All four models repacked identically from the saved training layers. Peak RSS including mappings was 1,170,836 KiB during fitting and 469,648 KiB during development.

Two generic Jev consultations covered [capacity allocation](jev.json) and [loss choice](jev-top.json). They informed experiment design only. The first favored a shared upper encoder, a separate architectural question from this specialist comparison. The second favored ranking against the hardest omissions and background candidates.

## Reproducing the trial

Run from the repository root in the prepared local research environment. Supply a verified training and development study root `T`, its temporary feature cache `U`, the T6 posterior cache `S` and a fresh output directory `X`. Writers create a seal for each file and refuse overwrites.

The original environment used Python 3.12.14, NumPy 2.3.5 and PyTorch 2.8.0+cpu.

```bash
source ../research/env.sh
export MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
export BLIS_NUM_THREADS=1 NUMEXPR_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
export NUMBA_CACHE_DIR="$X/jit"
W=scripts/research/listening/response7/fifty/cymbal
N=(c50_audio c50_audio_top c50_context c50_context_top)
nice -n 7 python3 "$W/select_cymbal.py" "$T" "$U" "$S" "$X/columns.json"
nice -n 7 python3 "$W/fit_cymbal.py" "$T" "$U" "$S" "$X/columns.json" "$X" "${N[@]}"
nice -n 7 python3 "$W/check_cymbal.py" "$T" "$U" "$S" "$X" "$X/check.json" "${N[@]}"
```

To refit one model, set `R` to an empty output directory, replace `name` with that model's name, and run the following in the same environment.

```bash
name=c50_audio_top
nice -n 7 python3 "$W/select_cymbal.py" "$T" "$U" "$S" "$R/columns.json"
nice -n 7 python3 "$W/fit_cymbal.py" "$T" "$U" "$S" "$R/columns.json" "$R" "$name"
cmp "$R/columns.json" "$X/columns.json"
cmp "$R/$name.json" "$X/$name.json"
cmp "$R/$name-fit.json" "$X/$name-fit.json"
```

Recreate and compare the five aggregate CSV files with a fresh empty directory `P`.

```bash
nice -n 7 python3 "$W/summarize.py" "$X" "$P"
for f in training fits ranking controls development; do
  cmp "$P/$f.csv" "$W/$f.csv"
done
```
