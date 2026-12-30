# Quiet snare under a repeated attack

This is a research-only addition to the signed 10,000-byte T6. It reads one
recording, builds a temporary bank of waveforms from that recording and
discards it after the call. It stores zero new fitted weights, scales or
audio examples. The TypeScript implementation and its working memory still
cost space and time. The saved T6 object is unchanged.

## What is subtracted

1. Use accepted kick, snare and cymbal proposals scoring at least 0.64,
   with all other drum scores at most 0.48 within 20 ms. Keep at most
   six per class. Require two snare examples and exclude donors less
   than 210 ms from the tested event.
2. For a kick or cymbal without an existing snare, align the salient
   waveform edges of each donor at the original 48 kHz sample clock.
   Verify correlation over the full local waveform and its differences.
   Estimate one positive gain per donor. Removing a matching kick also
   removes its repeated sympathetic snare response. When kick and cymbal
   coincide, refit each given the other estimate.
3. Measure the remaining attack relative to its local history and decay.
   Look for the same snare waveform elsewhere in the recording. The
   optional `rescore` callback asks the same frozen T6 to inspect the
   residual in ambiguous cases. A quiet remainder can receive an
   artificially high score when normalized on its own. The recheck
   therefore requires waveform agreement and initial snare evidence.
   A repeated waveform requires correlation score ≥0.64. The uncertain
   range [0.34, 0.64) can qualify only with snare prior >0.045,
   a fresh residual edge and a new T6 snare score >0.81. The residual
   has 168 ms of local waveform with fades at the edges and 120 ms of
   silence on each side.
4. Raise only a snare score at an existing proposal. Protect strong
   original peaks and apply the original classification and suppression
   rules. The other class scores, event clocks and PCM remain intact.

The independent entry point is `propose(signal)`. To enable the short
residual recheck, supply `propose(signal, x => analyse(x).signal)`.
No additional fitted parameters, other recordings, labels or filenames enter either
path. Waveform matching is phase-sensitive. Sparse clips, changed kit
articulations, different room responses and pitch drift can defeat it.

## Reproduce the training controls

Run Node 24 from the repository root with the pre-existing private,
hash-verified stock. Only training-fold isolated excitations are loaded.
The files below contain numerical diagnostics. No audio is saved. Use
fresh output names for another run.

```bash
A=scripts/research/listening/response7/snare
LAB=../sundrift-eval/lab
OUT=$LAB/responses7/snare/repeat
mkdir -p "$OUT"
CPU=$(awk '/^Cpus_allowed_list:/{split($2,a,"[-,]");print a[1]}' /proc/self/status)
run_snare_node() {
  nice -n 10 taskset -c "$CPU" node --single-threaded --max-old-space-size=384 "$@"
}
run_snare_node "$A/trials.mjs" "$LAB" "$OUT/matched.json" 24
run_snare_node "$A/negative.mjs" "$LAB" "$OUT/negative.json" 4
run_snare_node "$A/trials.mjs" "$LAB" "$OUT/additional.json" 12 24
```

The 24 training performances each have ten test positions at irregular
times. Render two versions with the same preceding hits, gain, room,
distortion, noise, pitched interference and repeated percussion. The
only difference is insertion of the ten actual low-velocity snare
recordings. No normal-velocity strike with its gain turned down counts
as a quiet target. Four backgrounds use clean, dirty, heavily buzzing or
standard kicks in each group of trials. Other factors include microphone,
kit, differing repetitions of the same articulation, small tuning and EQ
changes, and drum tails. Each clip also includes unrelated transients.
All observations are training diagnostics, including the ablations.

Match the full snare track once at each tolerance before reporting
the target subset. A clean recovery also requires no unmatched snare call
near that position in the absent rendition. Earlier snare hits are true
events in both versions. Compare unpaired alarms at the same tolerance
and count gains, losses and displaced peaks across both versions.

## What changed in these mixtures

The first 12 backgrounds informed the method. An early version triggered
on high T6 residual scores without requiring an independent waveform
match to the snare. It found 43 of 120 targets at ±50 ms, up from 35,
but introduced six false snares. The implementation above checks the
waveform, refits joint masks and checks attack and decay. The tables
below cover all 24 backgrounds, including that pilot material.

Each timing cell gives **target matches / clean target matches** out of
240, then **additional true hits / new false calls** across both clips
of each pair. The full tracks contain 576 snare references including
the other kit examples. No configuration displaced a prior T6 peak,
lost a true hit or removed a prior false alarm here.

| Method | ±50 ms targets | ±50 ms additions | ±25 ms targets | ±25 ms additions |
|---|---:|---:|---:|---:|
| T6 | 59 / 48 | 0 / 0 | 57 / 47 | 0 / 0 |
| Accept snare score ≥0.25 at examined positions | 112 / 82 | 63 / 58 | 109 / 81 | 62 / 59 |
| Test unmodified waveform, no subtraction or refit | 63 / 52 | 14 / 5 | 61 / 51 | 12 / 7 |
| Omit final attack and decay check | 90 / 77 | 45 / 1 | 88 / 77 | 41 / 5 |
| Subtract, require repeated waveform | 77 / 66 | 26 / 0 | 75 / 65 | 26 / 0 |
| Subtract with guarded T6 recheck | 83 / 72 | 32 / 0 | 81 / 71 | 32 / 0 |

With the recheck at ±50 ms, T6's 347 full-track matches increased to
379. Existing false alarms remained at 62 across both versions, including
15 near kicks in the absent clips. At ±25 ms the corresponding counts
were 345 → 377 matches, 64 false alarms and 11 near kicks. The method is
additive. It does not repair false calls already emitted by T6.

| ±50 ms mask | Targets | T6 / with recheck | Clean T6 / with recheck |
|---|---:|---:|---:|
| Kick | 48 | 15 / 23 | 14 / 22 |
| Cymbal | 48 | 20 / 24 | 19 / 23 |
| Kick and cymbal | 48 | 11 / 18 | 3 / 10 |
| Kick over prior snare | 48 | 6 / 11 | 6 / 11 |
| Kick over ringing cymbal | 48 | 7 / 7 | 6 / 6 |

The largest gain came on stable repetitions, 18 → 33 of 80, followed by
alternate takes, 14 → 22 of 80. Small pitch and EQ variations gave only
27 → 28 of 80. On backgrounds permitting isolated references from the
same soft layer, the gain was 37 → 57 of 120. With only louder isolated
snare examples it was 22 → 26. The experiment leaves most soft targets
undetected, particularly under a continuing cymbal wash.

In the separate no-snare challenge, 16 stereo recordings contain 543
training excitations and no new or earlier snare strikes. The two
proposed paths both retained T6's 26 false snares. Counts were 8 on
wire kicks, 9 on stale cymbal tails, 9 on overlapping pitched attacks
and kicks, and zero on pitched-only controls. No residual qualified
for a second T6 pass on those recordings.

### Additional training backgrounds

The last command repeats the test on indices 24–35, using the same stock,
different draws and the unchanged detector. Of 120 soft targets at ±50 ms,
T6 gave 22 matches and 17 clean. Subtraction alone gave 26 and 21. The
guarded recheck gave 28 and 23. At ±25 ms the three pairs were 21 / 18,
25 / 22 and 27 / 24. Across both renditions the guarded method added
nine true matches and introduced no new false alarms or losses at either
tolerance. The 46 existing false snares at ±50 ms and 47 at ±25 ms
remained. This is a repeat using training source identities. Generalization
to different recordings still needs an independent test.

## Cost

One CPU under shared machine load, 48 clips totalling 597.99 s. The T6
adapter and input integrity checks took 64.28 s wall time. Waveform
matching, optional rescoring and revision together took another 13.15 s
(20.5%). Median and 95th percentile additional times were 250 and 541 ms
per clip. There were 28 residual calls totalling 1.09 s. Peak process
RSS was 190,264 KiB for the whole Node experiment, including sample stock,
baseline and all ablations. These are local research costs, with no
browser, phone or production timing claim.
