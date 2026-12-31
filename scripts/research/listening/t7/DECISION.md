# Freeze decision

Made on development data only. No T7 file had been scored on any blind set.

**Primary: `t7.bin`**, 9,625 bytes, arm `fin-g`.

| Long arm | Bytes | Registered score, limit 8 | Score at shipping thresholds, limit 5 | Drumless calls, 195 clips |
|---|---:|---:|---:|---:|
| fin-a, step 1.25 | 9,690 | **82.54** | 82.16 | 5 |
| fin-c, same, second seed | 9,695 | 82.09 | 81.91 | 5 |
| fin-b, step 2, more weights | 9,555 | 81.41 | 81.02 | 5 |
| fin-d, same, second seed | 9,587 | 81.08 | not settled | – |
| fin-e, fin-a continued | 9,629 | 81.88 | 81.55 | 5 |
| **fin-g, fin-a continued with averaged fin-a and fin-c targets** | 9,625 | 82.38 | **82.46** | 4 |
| T6 | 10,000 | 61.82 | – | 7 |

**Change of rule.** The protocol ranks arms by the first column, which favours fin-a
by 0.16. That column uses thresholds that would not ship. Ranked in the form that ships,
fin-g leads by 0.30 and makes fewer drumless calls. Both gaps are below the seed-to-seed
spread of about 0.5 to 1. The rule was changed after seeing development scores and
before any blind score. fin-a is frozen beside the primary as `unguided`, so the effect
of this choice is visible in the blind table.

**Descriptive arms** in `arms/`, never eligible for promotion: the T6 clock alone, the
second seed, the coarser network, the 1,800-step base and its single-factor ablations.
Several of these are a few hundred bytes over the limit.
