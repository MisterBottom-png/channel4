# T7 protocol

Written before any T7 score on a blind set. T6 (`../triple/candidate.json`) is
read only. Nothing in `src/` changes and the game keeps its shipped detector.

## Artifact

One binary file of at most 10,000 bytes, holding every weight, bias, scale,
threshold, separation, normalization setting, layout byte and an integrity
digest. Source code holds generic arithmetic and fixed design constants only.
Any changed byte must stop the load.

## Data and separation

| Use | Material | Unit kept apart |
|---|---|---|
| Train | E-GMD train performances on 31 kits, two CC0 acoustic kits, guitar, voice and mixed-instrument backing, neurofunk N01-N12, code-only scenes with new seeds | performance, kit, player, song |
| Development | E-GMD validation performances on 6 other kits, one other CC0 kit, other players and clips, neurofunk N13-N14, code-only scenes from validation ranges with new seeds | same |
| Blind | MDB Drums; historical control (`first-reserve`, `broad-reserve`, `noise-reserve`); neurofunk N15-N16; E-GMD test performances on 6 further kits with unused backing | song, seed, song, kit and player |

Blind material is never used for fitting, thresholds, arm choice or stopping.
Kits and recordings opened as blind sets by earlier studies are not used for
training. E-GMD, GuitarSet, VocalSet and OpenMIC are CC BY 4.0. The added kits
are CC0. The neurofunk set belongs to the project owner.

**Exposure before the freeze.** T6 alone was scored on MDB Drums and the three
control panels, pooled totals only, to rebuild the quoted benchmark. No T7 arm
was. The MDB label map (kick, snare, hi-hat and cymbal; toms and other drums
absent from the reference) was known.

## Scoring

Maximum one-to-one matching per class (`../metrics.mjs`), windows of 50 ms and
25 ms. Pooled F1 over all events at 50 ms is primary. Precision, recall, class
and class-mean F1, song mean, false positives and calls on drumless clips are
always reported. Intervals are 95% paired bootstrap over songs, seeds, or kit
and player groups, 10,000 draws. Contacts under MIDI velocity 12 in E-GMD are
neither right nor wrong for any arm.

## Selection

Development score = 0.6 x mixture F1 + 0.4 x neurofunk F1, less 2 per point the
code-only control falls under 91, 0.25 per drumless control call above 8 and
0.01 per drumless mixture call above 60. The best grid thresholds of an arm set
its score. The final file then takes thresholds on a 1/32 grid from the middle
of the plateau within 0.05 of the best score, with the drumless limit tightened
from 8 to 5 calls. T6 makes 7 calls on 195 development clips and 7 on the 104
blind ones, so the blind panel is harder and needs the margin. Highest score that fits 10,000 bytes is frozen, together with a few
named ablations that are descriptive only.

## Gates

Real music (MDB) at least 70. Historical control at least 90. At most 10 calls
on the control's drumless clips. Kick F1 not below T6 on the control beyond one
point and not below T6 on MDB. File at most 10,000 bytes. Missing any gate keeps
T6 as the production recommendation.

## Clock

Every T6 candidate keeps its exact time. A 10 ms network frame is an extra
candidate only when no T6 candidate lies within 20 ms. A variant that uses the
T6 candidates alone is frozen beside the primary to show the effect.

Amendment before the blind run: arms are ranked with the thresholds they would ship
with. See `DECISION.md`.

The blind run happens once per frozen file. `blind.mjs` refuses to start unless
`frozen.json` is committed and matches the model bytes.

## Addendum after the blind run, before this check was run

The project's standing release check was missing from the gates above: 75 whole
recordings without drums, 354 minutes, never used here for training or selection.
The frozen T7 file is run on them once beside T6, by `drumless.mjs`. The caps are the
ones already in force: 196 calls on 39 piano pieces, 118 on 16 quartets, 314 in all.
The other 20 pieces are tracked without a cap. Going over any cap keeps T6 as the
production recommendation, whatever the other gates say.

The recordings are MusicNet items (Zenodo 5120004, CC BY 4.0), found again by
performer and length. T6's earlier total of 89 calls shows whether the set and the
conversion match.
