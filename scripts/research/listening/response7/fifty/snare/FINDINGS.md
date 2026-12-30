# What the extra snare capacity recovered

**The extra spectral detail helped overlapping snares. None of the
1,146 development probes recovered an additional weak stress snare,
recorded soft contact or dense-panel snare without an additional false
call somewhere.** This includes the matched acoustic reconstruction
experiment. These comparisons cover the bounded, addition-only scorer
described in the [method and replay instructions](README.md).

## Development results at ±50 ms

The frozen T6 predictions matched 4,182 of 7,668 snare references across
the 12 panels, with 882 unmatched snare calls. The panels include repeated
versions of the same background. Treat these totals as descriptive
counts, with no claim that the observations are independent. Of particular
interest were 74/684 weak stress hits, 176/355 dense hits, 267/707 recorded
soft contacts and 231/707 louder contacts scaled down. Among 384 full
triple additions, T6 recovered 197 snare attacks, 136 of them clean.
The controls with the snare removed contained 62 alarms near the insertion.

The table gives gains over the same T6 prediction. Each cell reports
**additional true matches / additional false calls** at the best pooled
count within the column's alarm allowance. The last three columns probe
the tradeoff and violate a strict zero-increase rule whenever they incur
an alarm.

| Head | Zero extra | Up to 5 | Up to 20 | Up to 100 |
|---|---:|---:|---:|---:|
| Lower T6 cutoff | 0 / 0 | 5 / 5 | 27 / 18 | 78 / 82 |
| snPlain | 13 / 0 | 42 / 5 | 118 / 15 | 327 / 90 |
| snFresh | 3 / 0 | 36 / 5 | 102 / 18 | 289 / 78 |
| snDetail | **26 / 0** | 43 / 4 | 90 / 18 | 257 / 77 |
| snContext | 13 / 0 | 44 / 5 | 100 / 16 | 321 / 99 |
| snResidual | 4 / 0 | **53 / 5** | 112 / 20 | 319 / 97 |

At zero additional alarms, snDetail point 41 recovered 13 more snares
overlapping another drum. It recovered one clean triple snare on each
of the two addition panels. A clean triple **snare** here requires the
snare in the full mixture and no snare alarm at the corresponding
position on its removal. Whether the kick and cymbal are also recovered
is a separate result. snDetail's 26 gains comprised one on the first
panel, one on the broad panel, two nonweak stress hits, four contrasts,
three background hits on the wire panel, six on add-dev and nine on
kit-dev. snContext recovered one clean triple snare and one scaled contact.

## What did the extra supervision contribute?

- **Attack and prior decay.** With inputs, sampling, initial weights and
  dropout held fixed, the zero-alarm gain fell from 13 to 3 with snFresh.
  At 18 added alarms its selected probe gained 5 dense hits and 4 real
  soft contacts. The strict comparison provides no evidence for adopting
  that loss.
- **Matched reconstruction.** The snResidual loss trained on 6,722 aligned
  pairs. Its zero-alarm gain was 4 versus 13 for the replayed control.
  With exactly five false calls it gained 53 hits versus 42 for snPlain.
  Neither five-alarm operating point gained a real soft contact.
  snResidual added two scaled contacts and one false snare on a wire
  background with the direct strike absent. Recovering a scaled contact
  does not establish recovery of a low-velocity articulation.
- **Masker context.** The closest weak-hit tradeoff was snContext point
  101. It gained 21 matches overall, including one weak hit, one dense
  hit and one full-triple snare. Its extra false call was on add-dev
  with the snare removed. The clean triple-snare count stayed flat.
  At point 156 the real-soft gain reached two, with five additional false
  calls overall and one fewer clean triple snare.

## Scope and reproducibility

[The CSV](probes.csv) includes all six controls or heads and 191 points
per row family. Point 0 keeps T6 unchanged. Other points use unit upward
gain, no downward change and no context gate. The proposed logit change
is the positive part of `head − rate × T6_log_odds − hi`, capped at 5.5.
The lower-cutoff control uses T6 log odds as its head. The CSV displays
`hi` to seven decimals. The point number selects its exact value in
`rank.py`. Every delta is against T6. Positive alarm deltas are worse.
The best-at-budget column identifies the points used in the table.

These are development comparisons with a 40 ms protected neighborhood.
They cannot certify zero false calls on new recordings, and they do not
supersede the central 70 ms screen, final calibration, stricter timing
checks or independent replay. Each fit used one seed. The experiment
establishes which scores were observed under the specified sweep, without
establishing the best possible threshold or a population effect.
