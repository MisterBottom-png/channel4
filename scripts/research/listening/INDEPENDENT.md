# Private, independent recordings

This is a research adapter. The game has no manifest, corpus access or upload step. Run from the Sundrift root in an isolated profile with the project's Node and Playwright installed. A recording that was already used to guide development is a diagnostic. Do not mix it with fresh transfers. No new set of 300 human-annotated recordings was provided. The included numerical check counts as zero independent performances.

## Registration

Register whole groups first, including collaborators, recordings of the same composition and alternate transfers. Check permission for the local audio and the annotations separately. Compare against all training, validation and diagnostic groups and the upstream model's known provenance. Exclude possible overlaps and report incomplete knowledge of pretrained-model training material. Supply pseudonyms, never musician names. The split check uses the provided lists and exact audio hashes. It cannot infer missing identity aliases, detect an unlisted cover, or prove that a declaration is true.

A private folder outside the repository holds a manifest in this format. Replace the digest fields with lowercase SHA-256 of the exact source file and the matching annotation file. Each identifier begins with T and four to eight decimal digits.

```json
{
  "version": 1,
  "cohort": "replication01",
  "origin": "retained-48k",
  "localResearchRights": true,
  "labelRights": true,
  "trainingHistoryReviewed": true,
  "excluded": {"artists": ["a0"], "works": ["w0"], "recordings": ["r0"], "audio": []},
  "rows": [{
    "id": "T0001", "source": "expert",
    "artists": ["a1"], "works": ["w1"], "recordings": ["r1"],
    "path": "T0001.flac", "audio": "<sha256>", "labels": "<sha256>"
  }]
}
```

`listener`, `expert`, `score` and `control` are separate cohorts. Use distinct manifests for different label definitions. Keep game inputs under a local audio directory. The decoder only receives a File. The root and relative path never enter the exported evaluation. No per-track tuning, reference alignment, chords or human tags enter the detector. Have a curator prepare T0001.json in a separate annotations folder. Register that digest before testing and keep the labels unavailable to the prediction process. The adapter checks hash and duration again at scoring.

### Label format

A JSON object with `version` 1 and `duration` in seconds from the first retained playback frame. Clocks after priming and padding correction must agree to 3 ms. Establish external transfer offsets independently before registering the references. All optional arrays are exhaustive over their stated domain. An omitted key means unmeasured, an empty array means no positives. Timestamps are ordered, unique seconds. Intervals [start, end) within a list do not overlap.

| Key | Contents | Score |
|---|---|---|
| beats, downbeats | Seconds, including lead-in only when a human marked it | ±30/70 ms. Raw navigation grid and heard beats separately. Complete bars exclude tail |
| meters | [start, end, numerator, denominator] rows | Exact time agreement on supplied spans |
| sections | Boundary seconds | 0.5 and 3 s, internal and with both endpoints. Also 5 s trim and dropped outer pair. Physical passages and structural proposals stay separate |
| roles | [start, end, function] rows | Duration with exact known role, no conversion of letters into functional classes |
| salience | Salient event times | Actual control releases, end of holds and physical crossings at ±70/150 ms separately |
| drums | Object mapping kick, snare and/or cymbals to times | Machine impact/strike/tick versus human timbre label at ±50 ms |
| activity | Object mapping instrument to [start, end] rows | Whole-song frames at 25 Hz, recall, precision, false-positive rate and Brier. Classes can overlap |
| lead | [seconds, Hz] rows, zero for explicitly unvoiced | Nearest 25 Hz sample, pitch and chroma within 50 cents, octave errors, voicing |
| chords | [start, end, code] rows | Duration agreement at 5 Hz. 0–11 major from C, 12–23 minor. −1 explicitly unknown or no chord |

Use the same trace and undecided settings as in the game. A soft vocal lane is an experimental measurement only. No person is identified. Pooled event metrics, per-item statistics and macro averages stay separate. Macro event P/R/F assign zero for empty denominators. Paired 95% resampling uses connected credit/work/transfer groups when at least ten paired groups remain. Failed inputs are reported and signal exit code 2. A score with any unresolved failure is incomplete. An empty set is marked unmeasured.

### Commands

All destinations must be fresh. For the smoke test only, create a private 15-second numerical fixture with a fresh path D. For real data set D to the manifest directory, replace the two input folder arguments and omit the first generator command.

```sh
S=scripts/research/listening
D=../sundrift-eval/private-check
node "$S/fresh-control.mjs" "$D"
node "$S/fresh-predict.mjs" ../sundrift-eval/control "$D" "$D/manifest.json" "$D/control.json"
node "$S/fresh-predict.mjs" . "$D" "$D/manifest.json" "$D/new.json"
node "$S/fresh-score.mjs" "$D/manifest.json" "$D" "$D/score.json" "$D/control.json" "$D/new.json"
```

Supply `quick` as the last argument to the predictor for a separate short scan. A failed or unsupported enhanced scan remains marked by its actual profile. The driver uses each checkout's own openFile, makeTrack, workers and verifier. Every variant is sealed before the first reference is read. Keep these raw results private. Share only redacted summaries under the appropriate terms.

The smoke run found a real limitation. Both builds placed 30 of 30 regular test impulses on a 31-point grid and asserted 26. Both interpreted the recurring five-impulse stress as groups of ten and matched only 3 of 6 starts. The 3.3 physical segmentation caught 1 of 2 changes within half a second. The new coarse chapter layer abstained on both, even though its physical passages still caught one. The example tests the adapter and uncertainty. It does not enter model selection or any real-song aggregate.
