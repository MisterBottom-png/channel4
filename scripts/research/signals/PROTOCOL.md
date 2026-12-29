# Controlled tempo, grouping and missing-accent checks

These are engineering test signals with exact times, separate from evaluation on music. No songs, pitches, melodic passages or human labels are needed. A seeded generator writes mono 16-bit audio with asymmetric filtered-noise attacks, pickup pulses, weaker subdivisions, occasional silences, overlapping pulse streams and jitter. The analysis process receives only the resulting WAV files. The label file and scorer stay outside its input directory.

Use all 18 cases. The meter label states the intended grouping and nominal denominator. For 6/8 and 9/8 the reference marks dotted pulses. For 5/8, 7/8 and 11/8 it marks every eighth. The 7/8 grouping change preserves the underlying signature. Intended notation can be ambiguous from attacks alone. Stress cases deliberately include audible subdivisions and gaps, so report recall of audible ticks alongside the primary full-grid scores. Up to two seconds immediately after each actual tempo or signature switch is a separate subset. Continuous ramps have no instantaneous switch.

Match beat times and bar starts within 70 ms. Count the duration assigned the intended signature over the annotated measures. For tempo, calculate 60 divided by the estimated inter-beat interval that brackets each reference interval midpoint. Count it as correct when the estimate is within 4% of 60 divided by the reference interval. Missing estimates count as incorrect. Do not select half, double, compound, phase-adjusted or best-fitting alternatives. The estimate uses the actual selected gameplay grid rather than the tempo text displayed to players. A one-to-one near-switch hit means a measured board crossing within 150 ms of the true switch. Use the same full-song browser and ten-policy pipeline for every case.

The clocks, generator seed, cases and evaluator are frozen before prediction. This set is diagnostic and intentionally does not approximate a random draw from listening habits.

