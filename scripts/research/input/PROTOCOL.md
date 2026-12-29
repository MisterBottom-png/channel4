# Input and presentation sensitivity

This is a supplementary engineering experiment, specified after the release and the original ten-policy benchmark. No results of this study are used to adjust the game. Both versions use their production Web Audio decoder, analysis, terrain and physical controller. The previous release is hash checked. The library test exercises the bundled asset path, including the cached neural output on the release. All other recordings follow the local input path. Compare resulting wave times and an undisturbed input replay to the independent cold runs in the main report. Report disagreements separately. Use the same 21 complete recordings and no user uploads or musical labels.

## Changing the controls

The measured apex controller on each version supplies its own time-ordered button changes. Replay the same *times* throughout a test case. Call Ride.advance with the existing hold state just before each change, as the application does. No boost, retry, replanning of inputs, or reference labels. Clamp to the start and end. Use these perturbations across every track.

* Shift presses and releases by −300, −150, 0, +150 or +300 ms.
* At zero and at +150 ms, independently disturb each edge by up to 70 ms. Use a uniform distribution with four fixed, paired seeds. Preserve the edge ordering if two changes coincide. This models input variation and does not estimate a population's reaction time.
* Keep all, 4/5, 2/3, 1/2, 1/3, 1/4 or none of the complete holds by evenly spaced index. Retain the first hold for nonzero budgets. The partial hold at song end counts as one. No selection by score or musical salience. If skipping a held input changes a flight, later inputs remain fixed.

Pool points relative to the zero-delay strategy on the same recordings and version. Also report retained scores per song, inputs/min, clean and perfect landings, misses, early tip contacts and clock accuracy. Divide by the seed count for rates. Skipping and timing perturbations do not give a global optimum. Getting to the end of the song requires no input, while earning a high score requires timely dives.

## Clock and frame sampling

The active game reads Sound.time and advances Ride before drawing. Drive these same functions from a known synthetic audio device. Source start time is taken from the call to the mock buffer source, never fitted by searching frame times. Measure the first frame with the board at or beyond the moving crest versus the ideal audible marker. Include both computed sign and p95 absolute error. Also measure first visible drop dispatch and cumulative score. Use the reactive controller sampled at the end of each frame. Modes are 60 and 30 frames/s with a 120 ms output buffer, 60 frames/s with zero or 240 ms buffer, one in every 100 frames delayed by 180 ms at 60 frames/s and 120 ms buffer, 60 frames/s with a 120 ms buffer but no output timestamp, and the same with a stale 800 ms stamp. Good stamps are 24 ms old. No extra compositor delay. A 120 ms queue can produce an early displayed crest if only the graph clock is available. The final callback is on the first frame at the end of the song.

These are controlled simulations. The clock assessment covers application-side frame sampling and timestamp handling. Actual speaker delay, browser timestamp accuracy, GPU throughput, controller hardware and display scanout are outside its scope. It must not be reported as a physical synchronization measurement.
