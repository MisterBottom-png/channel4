# Offline browser measurements

Chromium 156.0.8078.79 on a Linux cloud host, with network access blocked in each context. 24 detector passes made 0 HTTP requests. All runs reproduced the candidate clock. For each detector and track, all detailed event digests matched across the tested modes. All 12 frozen runs also matched the published 8,568-byte detector. The remaining modes are still running.

The phone viewport is 393 × 873 with touch enabled on this computer. The desktop viewport is 1280 × 800. The 3× mode uses Chromium’s CPU slowdown on the foreground thread. None of these measurements represents a physical phone.

## Wall time, CPU and peak memory

Pairs give the frozen control first, followed by the new experiment. Each detector used two fresh browser contexts per track and mode. Order reversed in the second cycle. Each context ran once cold and twice warm. Warm values are medians of four runs. Peak memory uses the maximum over all six passes. Wall time and CPU use seconds. Private memory uses MiB.

| Track | Mode | Warm s | Change | Renderer CPU s | Peak private | Peak rise | Max gap ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Afterglow | Phone worker | 4.24 → 4.24 | -0.10% | 4.89 → 5.12 | 167.5 → 169.5 | 49.6 → 35.4 | 113 |
| Iron Tide | Phone worker | 4.18 → 3.52 | -15.81% | 5.07 → 4.46 | 163.9 → 168.7 | 32.2 → 35.4 | 129 |

| Track | Mode | Cold s | Export ms/min audio | Audio length / time |
| --- | ---: | ---: | ---: | ---: |
| Afterglow | Phone worker | 4.31 → 4.82 | 2420.31 | 24.8× |
| Iron Tide | Phone worker | 3.73 → 4.47 | 2133.30 | 28.1× |

The private peak includes the browser renderer, resident audio and script. Peak rise is the largest within-run increase from its starting value, after file decoding and payload transfer. Samples of the renderer processes were taken about every 50 ms. The longest actual gap is reported because sampling can miss brief peaks. CPU time comes from the renderer processes and includes overhead outside detector wall time. These short runs vary with host load and browser scheduling. A shorter median is not evidence that a bigger model reduces computation.

## Output agreement

| Track | Seconds | Proposals | Frozen K / S / C | Frozen total | Export K / S / C | Export total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Afterglow | 105.0 | 4613 | 237 / 54 / 186 | 477 | 237 / 54 / 186 | 477 |
| Iron Tide | 99.0 | 4768 | 501 / 88 / 52 | 641 | 503 / 88 / 52 | 643 |

The two built-in tracks have no reference labels. Counts here check determinism and implementation parity. They do not measure correctness. Worker and main-thread event sequences are required to match exactly within each detector.

## Where time goes

| Track | Mode | Detector | Cold s | Warm s | CPU s | Input ms | Proposals ms | Scoring ms | ms/min audio |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Afterglow | Phone worker | Frozen | 4.31 | 4.24 | 4.89 | 416.15 | 1502.80 | 2385.65 | 2422.83 |
| Afterglow | Phone worker | Export | 4.82 | 4.24 | 5.12 | 359.75 | 1521.90 | 2646.10 | 2420.31 |
| Iron Tide | Phone worker | Frozen | 3.73 | 4.18 | 5.07 | 401.10 | 1743.65 | 2120.80 | 2533.97 |
| Iron Tide | Phone worker | Export | 4.47 | 3.52 | 4.46 | 314.95 | 1328.40 | 2135.95 | 2133.30 |

Wall time starts with the decoded stereo buffers and includes conversion, feature extraction, proposals, detector setup, correction, peak handling and final events. It excludes browser startup, file decoding, game rendering and the final integrity checksum. Medians of the separate steps need not add to the median total.

## Bytes

| Item | Original | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Exported detector | 10000 | 7513 | 7493 |
| Two-detector test program without model data | 49890 | 20704 | 18170 |

The 10,000-byte limit applies to the full serialized detector, without compression. The comparison program is a separate test bundle containing both decoders and the shared input pipeline. The shipped game is unchanged.

[All trials](browser-trials.csv) · [Measured summaries](browser-summary.csv) · [Relative changes](browser-deltas.csv) · [Timing and memory snapshots](browser.json.gz) · [Scores](../SCORES.md)
