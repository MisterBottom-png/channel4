# Plan and rules, fixed before training

Written on 2026-12-30, before any network was trained. `LOCKED.md` lists the final test.

## Data roles

| Data | Role |
| --- | --- |
| 15 development MDB songs (drum only, full mix, stems) | Training and tuning, always split by song (5 folds of 3 songs) |
| Development kits: Gogodze (`add-dev`) and Wilkinson (`kit-dev`) clips | Tuning only, never training |
| Clips from the training kits (Big Rusty, Unruly, VCSL: `add-train` and new clip recipes) | Training |
| E-GMD, Slakh2100, IDMT-SMT-Drums | Training only (split by kit / track for sanity checks) |
| 8 locked MDB songs, ENST-Drums, kit-reserve overlap clips | Final test only, once |

The 5 song folds are made with `numpy.random.default_rng(50000)` on the sorted 15 development songs.
A model scored on a song has never seen that song (not its drum stem, not its full mix, not its other stems).

## How models are chosen

Development score **S = mean of three pooled F1 values** (one-to-one matching, 50 ms):

1. MDB development songs, drum only, scored out-of-fold
2. MDB development songs, full mix, scored out-of-fold
3. Development kit clips (Gogodze + Wilkinson pooled)

**False-hit limit (set now):** on the development songs with the drum stem removed
(sum of all other stems, scored out-of-fold) a model may make **at most 6.0 false hits per minute**.
For scale: T6 makes 24.6 per minute on this audio and ADTOF makes 0.3.
A model over the limit is not chosen, whatever its F1.

The old checks (no new false hit on any old panel) are reported but do not block a model.

Cutoffs (one per drum) and the minimum gap between hits are picked on development data only,
to get the best S inside the false-hit limit. They are stored in the model file.

Also reported for every main model, on development data: complete triples on the development kit
clips (all three drums found when they land together), split by "nothing ringing" and "cymbal ringing".

## Seeds

Every main experiment runs with seeds 1, 2, 3. Tables give the average and the worst seed.
The final model is the seed-1 model trained on all development data with the chosen recipe.

## Size rule

The whole saved file is at most 50,000 bytes, T6 part included when T6 is used.
Weights are INT8. Every reported score comes from the saved file read back from disk, not from the float model.

## Experiments

- E0 baselines: T6, T6 with a re-picked cymbal cutoff, ADTOF.
- E1 training data (network fixed at 361-84-40-3, no T6): real music only; clips only; both;
  then adding E-GMD and IDMT; then Slakh; then hard cases
  (ringing cymbals, quiet snares, bass without kick, music without drums).
- E2 design: (1) T6 plus specialists, (2) one new network, (3) the better one with 0.6 s and 1.0 s of sound before the hit.
- E3 size: 3, 10, 25 and 50 KB versions for the comparison with the Solshine detector
  (those models are trained without the MIREX 2017 test songs).
- If time allows: a small convolution network on a band spectrogram as a fourth design.
