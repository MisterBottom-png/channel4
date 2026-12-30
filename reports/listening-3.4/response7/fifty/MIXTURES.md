# Testing corrections on longer clips

[Calibration scores](RESULTS.md) · [Study design](DECISION.md) · [Matched test procedure](../../../../scripts/research/listening/response7/EVALUATION.md) · [Reference waveform study](../README.md)

## Initial 51 neural configurations

[All methods and both windows](neural-development.csv) · [Kit, velocity and overlap](neural-development-subgroups.csv) · [Paired uncertainty](neural-development-paired.csv) · [192 background rows per measure](neural-development-groups.csv.gz) · [Multi-method job cost](neural-development-cost.csv)

The separate development set has **72,632 reference events** across 1,536 rendered clips. Each of the 192 backgrounds has its own eight versions. This makes 2,304 opportunities to verify whether an added strike leads to a new detection relative to exactly the same background without that strike. As [registered](../../../../scripts/research/listening/response7/EVALUATION.md), the interval resamples whole backgrounds within kit. The two kit families are familiar from the calibration data. The **51 comparisons** include action ablations and are exploratory. None of these data is an independent final accuracy test.

| Frozen policy, ±50 ms | F1 | New matches | Lost | New false | Removed false | Confirmed additions | Complete triples | Confirmed triples |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| T6 | 84.36% | 0 | 0 | 0 | 0 | 1,245 | 36 | 15 |
| Full sharing | 85.01% | 639 | 0 | 39 | 227 | 1,260 | 36 | 15 |
| Partial sharing | 84.98% | 679 | 0 | 112 | 203 | 1,267 | 37 | 15 |
| Paired ranking | 84.76% | 481 | 0 | 64 | 65 | 1,253 | 38 | 17 |
| Full sharing, only reject | 84.50% | 0 | 0 | 0 | 227 | 1,251 | 36 | 15 |
| Kick, lower-tail protection | 84.41% | 59 | 0 | 0 | 2 | 1,250 | 38 | 16 |
| Snare, separate classifier, only reject | 84.41% | 0 | 0 | 0 | 85 | 1,245 | 36 | 15 |
| Cymbal, separate classifier | 84.44% | 100 | 0 | 0 | 0 | 1,252 | 36 | 15 |

The calibration leader, partial sharing, reduced the total number of false calls from 6,998 to 6,907. It still **introduced 112 new false detections**. It gained 26 confirmed interventions while losing four previously confirmed ones. Its paired change in overall F1 was +0.623 points (95% interval +0.481 to +0.779). Both timing windows showed 112 new false calls. The full sharing and paired ranking alternatives fail the same safeguard. Changing thresholds using these failures would turn this screen into an extra calibration set. The failing policies stay out.

The kick and cymbal controls in the table passed both timing tolerances with positive paired lower bounds for the change in confirmed additions at 50 ms. The intervals in percentage points were +0.043 to +0.477 and +0.087 to +0.608 respectively. A rejection can improve an intervention by correcting an alarm in the removal version. Suppression and verification on the combined proposals still matter. The effect of one correction cannot be added arithmetically to a different correction.

## Waveform attribution

[Confirmation and methods](../../../../scripts/research/listening/response7/fifty/orthogonal/CONFIRMATION.md) · [Hit changes](../../../../scripts/research/listening/response7/fifty/orthogonal/confirmation.csv) · [Distinct sites](../../../../scripts/research/listening/response7/fifty/orthogonal/confirmation-sites.csv) · [Triples](../../../../scripts/research/listening/response7/fifty/orthogonal/confirmation-triples.csv) · [CPU](../../../../scripts/research/listening/response7/fifty/orthogonal/confirmation-time.csv)

The conditional filter checks whether adding a local snare waveform explains decay energy left after fitting another recurrent attack. It eliminated two distinct errors across 16 training renders. In development, it preserved **all 515 added snares at 84 distinct sites and 627 added cymbals at 100 sites**. No new false call, shifted match or lost reference appeared at either tolerance. Just one distinct snare site qualified for the competing-source comparison, and that was a correct call. The test establishes preservation on this set and gives little information about how often rejections will be right on new recordings.

The conditional check added 13.28 CPU seconds to the 67.32-second waveform scan on 8,088.48 seconds of affected audio. Diagnostic replays and bookkeeping are excluded from these two numbers. The 1.64 ms per audio second for the filter is conditional on a waveform proposal, not a standalone timing estimate for a full song.

### Counting the independent locations

[Event and location counts](neural-development-locations.csv) · [Changed positions in the generated mixtures](neural-development-positions.csv.gz)

The eight versions of each background can repeat the same success or mistake. At ±50 ms the partially shared model's 679 gains came from 99 sites in 66 backgrounds. Its 112 extra false detections came from only 16 sites in 16 backgrounds. Of these calls 96 were near a labelled bass attack. This is a timing association, insufficient to identify the cause.

The kick tail model recovered 59 calls at nine sites and removed two at two sites. The independent snare rejection rule removed 85 at 16 sites. The independent cymbal model recovered 100 at 19 sites. The shared rejection-only control removed 227 at 36 sites. For these four variants no extra or lost calls were observed at either tolerance. The counts measure repeated responses to the same context. Their effective sample size is much smaller than the number of predictions.
