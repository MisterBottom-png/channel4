# Real recordings

These diagnostics use full local recordings without event annotations. Files are held outside training, calibration and selection. There is no assumption that a changed count is a corrected error. Private results are identified by an arbitrary letter. No audio, file digest, private name, location or event trail is published.

## Native browser playback buffers

[Recording check](../../../../scripts/research/listening/response7/recording.mjs) · [Grouping](../../../../scripts/research/listening/response7/matches.mjs) · [Selection rules](DECISION.md)

Decode to 48 kHz stereo with Chromium's offline Web Audio context. Run the entire proposal and detection pass independently on the main thread and in a new worker. Compare both complete event arrays, with HTTP disabled. Check proposal counts. Either a thrown error, network request, fallback or different result fails the trial.

| Recording | Detector | Seconds | Proposals | Events | Kick | Snare | Cymbal | Single | K+S | K+C | S+C | Pairs | Triples | Equal browser runs | HTTP requests |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P | T6 | 202.973 | 10,235 | 437 | 221 | 105 | 111 | 405 | 0 | 13 | 3 | 16 | 0 | 2/2 | 0 |

Pairs and triples in the table are mutually exclusive and share one detected 5 ms tick. Of the 437 calls, 32 (7.32%) share their tick with one other class. A tick cannot establish exact sample-level coincidence.

| Recording | Detector | Adjacent pairs / triples | Within 25 ms | Within 50 ms |
|---|---|---:|---:|---:|
| P | T6 | 0 / 0 | 17 / 0 | 21 / 0 |

The second table uses only the singleton ticks from the first. Each column independently groups distinct classes in time order, without reusing a call, within the indicated span of the first call. These alternatives are not additive.

To reproduce locally with the repository's Chromium setup, provide a recording and an unused path outside the repository. Treat that path and its seal as private because they contain fingerprints and event locations.

```bash
node scripts/research/listening/response7/recording.mjs "$INPUT_FILE" "$PRIVATE_TRIAL"
```
