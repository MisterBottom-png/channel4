# Offline browser measurements

Chromium 156.0.8078.79 on a Linux cloud host, with network access blocked in each context. 96 detector passes made 0 HTTP requests. All runs reproduced the candidate clock. For each detector and track, all detailed event digests matched across the tested modes. All 48 frozen runs also matched the published 8,568-byte detector. All four modes completed on both recordings.

The phone viewport is 393 × 873 with touch enabled on this computer. The desktop viewport is 1280 × 800. The 3× mode uses Chromium’s CPU slowdown on the foreground thread. None of these measurements represents a physical phone.

## Wall time, CPU and peak memory

Pairs give the frozen control first, followed by the new experiment. Each detector used two fresh browser contexts per track and mode. Order reversed in the second cycle. Each context ran once cold and twice warm. Warm values are medians of four runs. Peak memory uses the maximum over all six passes. Wall time and CPU use seconds. Private memory uses MiB.

| Track | Mode | Warm s | Change | Renderer CPU s | Peak private | Peak rise | Max gap ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Afterglow | Phone worker | 4.24 → 4.24 | -0.10% | 4.89 → 5.12 | 167.5 → 169.5 | 49.6 → 35.4 | 113 |
| Afterglow | Desktop worker | 3.70 → 4.68 | 26.47% | 4.50 → 5.50 | 165.8 → 172.8 | 34.4 → 40.1 | 380 |
| Afterglow | Main thread | 3.87 → 5.25 | 35.55% | 4.45 → 6.13 | 179.9 → 166.4 | 57.3 → 57.9 | 143 |
| Afterglow | Main thread 3× | 11.97 → 13.21 | 10.37% | 13.87 → 15.38 | 156.4 → 165.7 | 48.7 → 58.3 | 162 |
| Iron Tide | Phone worker | 4.18 → 3.52 | -15.81% | 5.07 → 4.46 | 163.9 → 168.7 | 32.2 → 35.4 | 129 |
| Iron Tide | Desktop worker | 3.50 → 4.40 | 26.01% | 4.18 → 5.15 | 164.4 → 165.7 | 42.5 → 48.0 | 140 |
| Iron Tide | Main thread | 3.87 → 4.26 | 10.34% | 4.64 → 5.19 | 162.4 → 167.9 | 56.1 → 55.3 | 112 |
| Iron Tide | Main thread 3× | 12.86 → 14.84 | 15.37% | 14.63 → 17.33 | 164.4 → 165.7 | 46.6 → 50.3 | 400 |

| Track | Mode | Cold s | Export ms/min audio | Audio length / time |
| --- | ---: | ---: | ---: | ---: |
| Afterglow | Phone worker | 4.31 → 4.82 | 2420.31 | 24.8× |
| Afterglow | Desktop worker | 4.85 → 5.58 | 2674.09 | 22.4× |
| Afterglow | Main thread | 3.40 → 4.83 | 3001.20 | 20.0× |
| Afterglow | Main thread 3× | 11.48 → 11.94 | 7551.40 | 7.9× |
| Iron Tide | Phone worker | 3.73 → 4.47 | 2133.30 | 28.1× |
| Iron Tide | Desktop worker | 3.37 → 4.33 | 2669.33 | 22.5× |
| Iron Tide | Main thread | 4.00 → 3.78 | 2584.58 | 23.2× |
| Iron Tide | Main thread 3× | 13.19 → 13.56 | 8992.42 | 6.7× |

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
| Afterglow | Desktop worker | Frozen | 4.85 | 3.70 | 4.50 | 441.90 | 1481.80 | 1812.45 | 2114.46 |
| Afterglow | Desktop worker | Export | 5.58 | 4.68 | 5.50 | 385.00 | 1609.20 | 2606.70 | 2674.09 |
| Afterglow | Main thread | Frozen | 3.40 | 3.87 | 4.45 | 411.30 | 1489.15 | 2025.90 | 2214.14 |
| Afterglow | Main thread | Export | 4.83 | 5.25 | 6.13 | 409.50 | 1890.65 | 2951.95 | 3001.20 |
| Afterglow | Main thread 3× | Frozen | 11.48 | 11.97 | 13.87 | 887.30 | 3720.50 | 7183.30 | 6842.03 |
| Afterglow | Main thread 3× | Export | 11.94 | 13.21 | 15.38 | 1307.15 | 3784.10 | 8189.20 | 7551.40 |
| Iron Tide | Phone worker | Frozen | 3.73 | 4.18 | 5.07 | 401.10 | 1743.65 | 2120.80 | 2533.97 |
| Iron Tide | Phone worker | Export | 4.47 | 3.52 | 4.46 | 314.95 | 1328.40 | 2135.95 | 2133.30 |
| Iron Tide | Desktop worker | Frozen | 3.37 | 3.50 | 4.18 | 344.10 | 1316.45 | 1780.60 | 2118.42 |
| Iron Tide | Desktop worker | Export | 4.33 | 4.40 | 5.15 | 365.85 | 1551.60 | 2531.25 | 2669.33 |
| Iron Tide | Main thread | Frozen | 4.00 | 3.87 | 4.64 | 368.65 | 1464.55 | 1963.10 | 2342.42 |
| Iron Tide | Main thread | Export | 3.78 | 4.26 | 5.19 | 351.55 | 1431.90 | 2466.30 | 2584.58 |
| Iron Tide | Main thread 3× | Frozen | 13.19 | 12.86 | 14.63 | 1431.60 | 5171.60 | 6350.25 | 7794.61 |
| Iron Tide | Main thread 3× | Export | 13.56 | 14.84 | 17.33 | 1516.05 | 5445.90 | 8273.00 | 8992.42 |

Wall time starts with the decoded stereo buffers and includes conversion, feature extraction, proposals, detector setup, correction, peak handling and final events. It excludes browser startup, file decoding, game rendering and the final integrity checksum. Medians of the separate steps need not add to the median total.

## Bytes

| Item | Original | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Exported detector | 10000 | 7513 | 7493 |
| Two-detector test program without model data | 49890 | 20704 | 18170 |

The 10,000-byte limit applies to the full serialized detector, without compression. The comparison program is a separate test bundle containing both decoders and the shared input pipeline. The shipped game is unchanged.

[All trials](browser-trials.csv) · [Measured summaries](browser-summary.csv) · [Relative changes](browser-deltas.csv) · [Timing and memory snapshots](browser.json.gz) · [Scores](../SCORES.md)
