# Soft strikes against matched controls

The [snare experiment](experiment_snare6.py) extends the training objective of
[simulated](variants6.py). It keeps the same 438,532 sampled training proposals,
8,259 snare and cymbal addition pairs, ordinary binary losses, onset and
resonance supervision, hidden width, random seed, dropout sequence and
simulated quantizer. One extra loss compares the recorded soft contact with
the corresponding clip in which that contact is absent. A separate sampler
draws 96 pairs per optimization step. Each clip is scored independently.

The extra term is 0.12 times the weighted mean of
`softplus(1.3 + absent − soft) + 0.75 × softplus(absent)` on the two snare
logits, with mean weight normalized to one. The second term penalizes a high
absolute score when there is no strike. Neither the gain-matched louder
recording nor any label is an extra predictor input. Each control proposal
must be more than 50 ms from any actual reference snare, including a previous
anchor in the same clip.

| Fit | One change in training | Eligible pairs of 2,169 strikes |
|---|---|---:|
| sx6wire | Add the contrast using the nearest proposal within 23 ms on each side | 1,881 |
| sx6peak | Change the proposal rule to the strongest frozen snare response within 23 ms on the strike and 50 ms on the control | 1,965 |
| sx6buzz | Give triple weight to 937 pairs involving kick wire buzz, a kick with a cymbal, or a kick over a cymbal tail | 1,965 |
| sx6bands | Replace four input columns with prior cymbal activity and upper-band motion | 1,965 |

The 937 pairs include 557 contacts with a dirty kick, 395 with a kick and
cymbal together and 352 with a kick over a wash. These categories overlap.
All comparisons use the existing 192 input candidates and the same 24 × 24 × 2
network. The correction has 832 bytes of learned parameters including scales
and biases. Its 24 column indices and the detector header are also charged in
the complete export.

## Development results

The strict search combines each upper fit with the same set of admissible
`lowpair` kick corrections. The rows use the `allOverlaps` choice for each
fit, before any additional protection for moving peaks. The denominators
are 384 matched triple groups and 684 quiet snare references. A clean
triple requires all three hits and no corresponding alarm in any of the
three matched removal controls.

| At ±50 ms | Kick / snare / cymbal | Complete / same tick / clean | Quiet | Drumless / mixed extras | Dense F1 | Dense extras |
|---|---|---|---:|---|---:|---:|
| Frozen | 296 / 192 / 185 | 57 / 15 / 37 | 74 | 29 / 159 | 66.03% | 81 |
| sx6wire | 296 / 193 / 192 | 63 / 14 / 40 | 75 | 29 / 158 | 66.07% | 80 |
| sx6peak | 296 / 194 / 193 | 62 / 15 / 40 | 75 | 29 / 158 | 66.07% | 80 |
| sx6buzz | 296 / 195 / 193 | 62 / 15 / 40 | 74 | 29 / 158 | 66.07% | 80 |
| sx6bands | 296 / 194 / 192 | 62 / 17 / 40 | 74 | 29 / 159 | 66.03% | 81 |

| At ±25 ms | Kick / snare / cymbal | Complete / same tick / clean | Quiet |
|---|---|---|---:|
| Frozen | 295 / 189 / 182 | 55 / 15 / 38 | 67 |
| sx6wire | 295 / 190 / 189 | 61 / 14 / 41 | 68 |
| sx6peak | 295 / 191 / 190 | 60 / 15 / 41 | 67 |
| sx6buzz | 295 / 192 / 190 | 60 / 15 / 41 | 67 |
| sx6bands | 295 / 191 / 189 | 60 / 17 / 41 | 67 |

All four rebuilt to 10,000 saved bytes. The original safety checks passed
27/27 times per row on the calibrated count tables. Requiring all nominal
goals at every perturbation gave 1, 2, 2 and 1 of 27 respectively. Each fit
had 30 bass-adjacent false kicks, one below the frozen 31 and still above
20. The weakest class improved most with sx6peak and sx6buzz. The
registered tie breakers selected sx6buzz. This choice lost two same-tick
triples on Wilkinson and gained two on Gogodze. The nearest-pair alternative
lost a same-tick match overall. The [timing safeguard](PRESERVE.md)
addresses changes in peak location separately.

### Real soft contacts and false wire responses

In the 96 matched development backgrounds, each of 707 target positions
receives a real soft contact, a louder contact scaled down to the same peak,
or no added snare. Score each rendition once against its own full track.
A clean soft match also requires no unmatched snare call in the same window
of the absent rendition. The development kick source is the standard kit.
These results cannot establish transfer to a new wire-coupled kick.

| At ±50 ms | Real soft / clean soft | Scaled | False snares with direct strike absent | Of these, near kick |
|---|---|---:|---:|---:|
| Frozen | 263 / 172 | 229 | 135 | 88 |
| sx6wire | 263 / 172 | 229 | 135 | 88 |
| sx6peak | 263 / 173 | 230 | 134 | 88 |
| sx6buzz | 263 / 173 | 230 | 134 | 88 |
| sx6bands | 264 / 173 | 229 | 135 | 88 |

For sx6buzz the one additional match came from a scaled strike. The
increase in clean soft matches accompanied one fewer absent-control
alarm. For sx6bands one real soft snare was recovered with both kick and
cymbal present. In that condition the 119 soft targets gave 52 → 53
matches, 12 → 13 clean at ±50 ms and 13 → 14 clean at ±25 ms. Across all
conditions at ±25 ms the same model changed 254 → 255 real soft and
175 → 176 clean. The other three fits left those counts unchanged.
No fit reduced the 83 kick-adjacent false calls at the tighter window.
The targeted training term gave little evidence of solving wire confusion.

The counts for the three matched development panels were checked by
passing the independent quantized scores through the unchanged
[decoder](../../../../src/music/transients.ts), [matched controls](effect.mjs)
and [wire scorer](../ghost/evidence.mjs). Both tolerances reproduced the
search tables. The combined sx6buzz result also passed the full exported
JavaScript replay on development.

## Reproduction on prepared training and development features

Run from the repository root with the lab's Python environment, one CPU thread,
and paths `X` (lab metadata and outputs) and `U` (private feature cache).
All output names must be new. For a refit, use an empty directory for the third
path to the first command and supply the selected name only. The common
development control is the frozen detector, and the low head is `lowpair`.

```bash
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
A=scripts/research/listening/triple
heads=(sx6wire sx6peak sx6buzz sx6bands)
nice -n 10 python "$A/experiment_snare6.py" "$X" "$U" "$X" "${heads[@]}"
nice -n 10 python "$A/rivals6.py" "$X" "$U" "$X" core-1234 "${heads[@]}"
nice -n 10 python "$A/union6.py" "$X" "$X" "${heads[@]}"
nice -n 10 python "$A/narrow6.py" "$X" "$U" "$X" "${heads[@]/%//union}"
nice -n 10 python "$A/join6.py" "$X" "$X" "$X/sx6join.json" strict lowpair "${heads[@]}"
```

For an individual refit of the upper network selected here, use the same
environment and an empty directory `R`. Verify equality of the complete
head record including the float weights, quantized bytes and input digests.

```bash
nice -n 10 python "$A/experiment_snare6.py" "$X" "$U" "$R" sx6buzz
cmp "$X/sx6buzz-head.json" "$R/sx6buzz-head.json"
cmp "$X/sx6buzz-head.json.seal" "$R/sx6buzz-head.json.seal"
```
