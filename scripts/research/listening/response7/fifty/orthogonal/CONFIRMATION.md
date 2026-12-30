# Conditional snare filter on development mixtures

**The filter preserved all 515 snare and 627 cymbal additions.** It made no change to the original two-instrument rule on this development set. Its proposed competing sound qualified at just one snare location across eight versions of the same background. All eight were real snare matches. Consequently this test provides little evidence about how often the filter would prevent a false snare on a new recording.

## Coverage and matching

The [confirmation script](confirm.mjs) used four sealed development summaries covering 192 backgrounds and 1,536 renders. It reconstructed only the 586 renders in 82 backgrounds where the registered `upperIterate` method changed a snare or cymbal score. A filter that can only reject those additions has no effect on the remaining renders. The script checked each affected waveform digest and original T6 output, regenerated the exact registered edits, and reran the original classifier and full-track one-to-one matcher at ±25 and ±50 ms. It verified that the aggregate changes in the original rule agreed with the sealed scores. The [filter](conditional.ts), its cutoffs and the baseline were unchanged. No fitting took place.

A [site](confirmation-sites.csv) is a background and a 5 ms detection frame for one instrument. Repetitions across masks at the same frame count once for this measure. Different frames can refer to the same physical attack. The number of renders or sites should not be read as a count of independent recordings.

| Instrument | Proposed additions | Renders | Sites | Backgrounds | With competing evidence | Rejected |
|---|---:|---:|---:|---:|---:|---:|
| Snare | 515 | 329 | 84 | 50 | 8 proposals at 1 site | 0 |
| Cymbal | 627 | 347 | 100 | 52 | Filter applies only to snare | 0 |

## Event outcomes

The [event table](confirmation.csv) includes comparisons of each method against T6 and of the filter against the original rule. Both methods reached the same totals. Existing false calls remained, with zero introduced or removed and zero lost or moved original matches in either class at either tolerance.

| Window | Instrument | References | T6 matches | Matches with either method | False calls before and after |
|---|---|---:|---:|---:|---:|
| ±25 ms | Snare | 24,360 | 20,616 | 21,131 | 5,281 |
| ±25 ms | Cymbal | 24,256 | 19,466 | 20,093 | 782 |
| ±50 ms | Snare | 24,360 | 20,641 | 21,156 | 5,256 |
| ±50 ms | Cymbal | 24,256 | 19,706 | 20,333 | 542 |

At both tolerances, 24 snare gains and 33 cymbal gains were at the intervention itself. Of these, seven and twelve respectively occurred with all three target instruments present. The rest of the 1,142 gains included many repeats of other hits in the same background. Neither method introduced or removed an alarm at an omitted target.

[Complete triples](confirmation-triples.csv) increased by nine at ±25 ms and ten at ±50 ms. The subset with all three detections at exactly the same 5 ms frame increased by two at each tolerance. This tests agreement of detected frames. It does not require the three underlying reference times to coincide exactly.

For the additional snare matches, median signed and absolute timing errors were both 3.667 ms and the 95th percentile absolute error was 7.479 ms. For cymbals these were 2.542, 2.667 and 12.333 ms respectively. Positive signed errors denote a later detection. Both windows gave the same timing results on newly gained events.

## Cost and interpretation

The [single-threaded measurement](confirmation-time.csv) covered 8,088.48 seconds of affected audio, including 4,533.56 seconds with at least one proposed snare. The original waveform scan consumed 67.32 CPU seconds. Filtering with the original findings supplied took 13.28 additional CPU seconds, an increase of 19.7% relative to that scan on this selected subset. This corresponds to 1.64 ms per second of affected audio. The separate evidence audit used 13.82 CPU seconds. Total verification cost including reconstruction and scoring was 220.57 CPU seconds, with a peak process RSS of 259.6 MiB. This does not measure the cost of the full game or an average over unaffected recordings.

The [training illustration](README.md) showed two erroneous locations corrected in one background. Here the original additions already had no new false calls. Keeping the filter would therefore be a precaution based on the training failure and its acoustic explanation, with measured cost and limited independent coverage.

## Reproduction

Run from the repository root in the prepared local research environment. Supply `LAB` as the study root, `Y` as the verified response study with sealed `pairedV` summaries and proposal caches, and `R` as a fresh output directory. The script refuses to overwrite results. CPU and memory measurements vary between runs.

```bash
source ../research/env.sh
export UV_THREADPOOL_SIZE=1
O=scripts/research/listening/response7/fifty/orthogonal
nice -n 8 node --single-threaded --v8-pool-size=1 --max-old-space-size=164 --max-semi-space-size=4 \
  "$O/confirm.mjs" "$LAB" "$Y" "$R"
for name in confirmation confirmation-sites confirmation-triples; do
  cmp "$O/$name.csv" "$R/$name.csv"
done
```
