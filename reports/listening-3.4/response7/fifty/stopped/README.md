# Drum detector research archive · 30 December 2026

**Work stopped before selecting a larger detector.** The public game uses the verified 8,568-byte detector. The 10,000-byte T6 file is the experimental reference. The larger files here are development candidates only. No replacement was nominated or tested on the new reserved kits. The 75 real negative recordings were not used for model selection.

[Game and source on main](https://github.com/MisterBottom-png/channel4/tree/main/sundrift) · [Research plan and papers](../RESEARCH.md) · [Decision rules](../DECISION.md) · [Full calibration tables](../RESULTS.md) · [New mixtures](../MIXTURES.md) · [Earlier transfer decision](../../../TRANSFER.md) · [Study code](../../../../../scripts/research/listening/response7/fifty)

## What the tests established

* On 5,032 development clips at ±50 ms, T6 reached 75.85% F1. The 46,732-byte learned-window model reached 76.66%, adding 201 matches and removing 72 false calls. It still found 74 of 684 quiet strikes. A different snare specialist found 76 (11.11%). These are separate models tested during calibration.
* On 192 matched development backgrounds rendered eight ways, the partially shared model moved F1 from 84.36% to 84.98%. Its net reduction of 91 false calls hid 112 new false detections. Those detections came from 16 distinct locations. Independent kick and cymbal models recovered 59 and 100 calls at nine and 19 sites respectively, with no new false or lost calls in that comparison.
* Rebuilding the shared, independent, kick-tail and three snare-tail networks reproduced the checked payloads byte for byte. This checks reproducibility, not generalization. [Runtime and byte tables](../temporal-parity.csv) and [per-class cuts](../one-sided-operating.csv) give the recorded values.
* The published [T6 evaluation](../../../TRANSFER.md) found unresolved regressions. None of the subsequent development work supersedes that decision.

## Exact stopping point

[Base exports](all-base-models) and [extension exports](all-extra-models) contain 19 and 14 fixed model files with metadata and checksums. The [four combinations](assemblies) were written before the comparison was interrupted. The interrupted run logged 10 of 12 panels and did not write a final score. The combinations range from 32,368 to 48,528 bytes.

[Extension results](mixtures) contain only the 18 complete, checksummed batches out of 24. They cover development IDs 0–103 and 128–167, or 144 of 192 backgrounds. Each gzip is generated-test data and records the applicable code and model digests. Never count the missing groups as zero or use these incomplete results to rank candidates. No training audio, personal recordings or personal event traces are included.

The code for a possible future lock, transfer, historical checks, negative veto, music controls and worker timing is archived as unfinished work. No new lock or transfer exists. The fresh source manifest remains unused. No further runs are scheduled.

## What shipped

Cloudflare Pages deployment `f55bcffa-665a-483b-95f0-241ce2f41964` serves [Sundrift 3.4](https://sundrift.vitautas.eu/). The 8,568-byte JSON has SHA-256 `c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38`. All 32 game assets match the verified preview. The homepage and offline worker reflect the production title, setup heading and inventory. The mobile browser check matched all 538 exported events on Afterglow, then started, dived and paused. After propagation, all 28 non-audio files matched individually on the domain and on the immutable deployment URL. The six bundled tracks were checked locally against the original game assets.
