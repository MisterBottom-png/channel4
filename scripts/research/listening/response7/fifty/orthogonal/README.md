# Testing whether a snare match is explained by another sound

**Training only.** The original paired method can find quiet snares by learning a repeated waveform from two high-confidence examples in the same recording. Trouble arises when those examples contain the same other attack. A strong match to the waveform can then be a correct observation of the wrong source. The [conditional energy comparison](../../../../../../reports/listening-3.4/response7/fifty/coupled-ambiguity.json) suggested by Jev was a hypothesis. The evidence below comes from the registered training mixtures.

## What failed

In the diagnostic background, five of the six possible snare references also contained a kick. The two references actually chosen each contained a synchronous snare, kick and bass pluck. The single eligible kick reference was insufficient to learn a recurring kick. Both new false snare sites contained a cymbal and a bass pluck. One followed successful subtraction of a different cymbal template. The other had no successful subtraction. Both errors repeated under all eight inclusion masks of the central intervention. There were **two distinct false locations**, accounting for 16 false calls.

The same mixed recording included an isolated bass onset with all T6 drum scores below 0.05. The apparent snare template explained 61.1% of the later energy at this bass-only site, with an attack correlation of 0.769. This supplies a direct test of the competing explanation. Labels were used to identify these sounds after the references, proposals and competitor had been chosen.

## Conditional comparison

The [filter](conditional.ts) accepts the original changes and can only discard a proposed snare. To avoid a second scan, pass the original iterative findings too, or call the standalone `propose(signal)` function. Every accepted location and score is preserved exactly. This is a separate experiment and leaves the registered detector intact.

1. Reconstruct the original [reference pair](atoms.ts). Rank candidate alternatives by their low-band attack energy relative to the preceding window, requiring less than 0.20 drum support in a ±70 ms neighborhood, an attack with more than twice the energy of the earlier window, and a first-difference energy below 8% of its raw power. Keep up to eight separated proposals outside both donor neighborhoods. The same 48 kHz mixed recording supplies them all.
2. Align the snare reference to each alternative. For the proposed target, use the alternative with the highest held reduction among candidates more than 250 ms away with positive gain, correlation above 0.30, contrast above 5 and held reduction above 0.04. Without such a candidate the filter leaves the snare unchanged. This search does not identify a bass instrument by name.
3. At the original proposed lag, form a basis from any eligible matched kick or cymbal and the aligned alternative. Use Gram–Schmidt on the first 1,440 samples alone. Apply those same coefficients on the following 1,920 samples. Let `x′` be the snare template after removing its projection on the basis, and `y′` the proposed location after removing its own projection. This is a nested least-squares comparison.
4. Fit `g = max(0, dot(x′, y′) / dot(x′, x′))` on the first block. On later samples measure `1 − sum((y′ − g x′)²) / sum(y′²)`. Retain the existing minimum of 0.035 across both later segments and require positive reduction separately on the first 720 and last 1,200 samples. No new classifier parameters, labels, alternate renderings or audio files enter inference.

The [illustration](illustration.csv) reports the reduction relative to the residual energy after fitting the competing sounds. On the first mask, the selected alternative left 40.79% of the snare reference's original attack energy outside the nuisance basis. At the two false locations the apparent snare reduction fell from 57.76% and 21.13% to 0.12% and −0.59%. On the two real snare additions it remained 43.57% and 12.86%. Every corresponding location gave the same result under all eight masks.

The later samples were excluded from fitting the gains, though the lag search reads some of them. The optional `afterSearch` column starts after the maximum possible lag-search read. Each of these four cases retains 239–598 samples for that check. The original proposal decision already uses the decay, so this is a sensitivity check on the same recording.

## Training results

The [training table](training.csv) compares 260 proposed snare additions across 151 renders of 23 backgrounds. The remaining training renders have no proposed snare to filter. Both the ±25 ms and ±50 ms whole-track matchers gave the following changes relative to the frozen T6 detector.

| Snare rule | Additional matches | New false calls | Gains at the intervention | Gains on full triples |
|---|---:|---:|---:|---:|
| Original paired method | 244 | 16 | 6 | 2 |
| Condition on matched drums alone | 244 | 16 | 6 | 2 |
| Include the rejected attack and require 0.035 later reduction | 244 | 0 | 6 | 2 |
| Also require positive reduction on both segments | 244 | 0 | 6 | 2 |
| Test only for positive reduction past the lag search when at least 192 samples remain | 244 | 8 | 6 | 2 |
| Raise the original minimum reduction to 0.60 | 93 | 0 | 0 | 0 |

No rule lost or moved an original T6 snare match. The last row is a post hoc comparison with an absolute cutoff chosen high enough to remove the stronger observed error. All other gains apart from the six interventions came from other locations in the same recordings. The full-triple column counts recovered snares in the three-instrument mixture, without making a claim about whether all instruments were detected.

**The evidence for the filter is narrow.** The alternative qualified on only 38 of the 260 proposals in just two backgrounds. Of those, 32 came from the case used to design this check. On the other six, the filter retained all genuine additions. The successful cases share one repeating bass sound. This training result cannot establish transfer to new instruments, recording conditions or performance styles.

On the 2,072.95 seconds of training audio with at least one proposed snare, the original scan consumed 27.39 CPU seconds. Computing the supplemental evidence and diagnostic controls took another 12.94 CPU seconds, about 6.24 ms per second of audio in this selected subset. With cache reconstruction, rendering, repeated scoring and assertions, the measurement loop consumed 95.86 CPU seconds. Peak process RSS was 265,012 KiB. These timings describe the single-threaded local probe. A caller that already has the original rows can pass them to `conditional(signal, edits, rows)`. Calling `conditional` with the edits alone scans the signal again if it contains a proposed snare.

## Reproduction

Use the prepared local environment with `LAB` pointing to the training study root, `Y` to the verified response study with its sealed training proposals and four `pairedT` training records, and `D` to an empty scratch directory. From the repository root run

```bash
source ../research/env.sh
export UV_THREADPOOL_SIZE=1 PYTHONDONTWRITEBYTECODE=1
O=scripts/research/listening/response7/fifty/orthogonal
run=(nice -n 8 node --single-threaded --v8-pool-size=1)
"${run[@]}" "$O/inspect.mjs" "$LAB" "$Y"
"${run[@]}" "$O/one.mjs" "$LAB" "$Y"
"${run[@]}" "$O/probe.mjs" "$LAB" "$Y" scene "$D/scene.json"
"${run[@]}" "$O/probe.mjs" "$LAB" "$Y" edits "$D/edits.json"
nice -n 8 python3 "$O/summarize.py" "$D/edits.json" "$D"
cmp "$D/illustration.csv" "$O/illustration.csv"
cmp "$D/training.csv" "$O/training.csv"
```

The first two commands explain the zero-mask example. The `scene` check covers all eight masks. The `edits` check alone suffices to regenerate both tables. It loads only the 151 training renders with at least one original snare proposal in the paired comparison. All other renders have an identical snare result under this filter. It verifies the original proposal and score for every change before computing the alternatives. No development or reserved examples are used.
