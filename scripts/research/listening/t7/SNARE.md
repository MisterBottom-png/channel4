# T7, more snares without more false kicks

Written after the song test (`T7-WHOLE.md`) and before any training of this round. T6, the first
T7, T7 strict and the live game stay as they are. File within 10,000 bytes, same network
design, same reader (`strict/detector.ts`).

## What was seen on the choosing songs

- On songs most missed snares fall together with a cymbal. The cymbal is called, the snare is not.
- Most false kicks fall on a real snare or cymbal hit.
- The earlier limit "kicks found on the mix panel at least as often as T6" forces a loose kick
  cutoff, and with it false kicks. It works against this round's goal and is **replaced**, not
  kept: false kicks are now limited directly, and the kick is judged by F1.

## Training

Same material as `WHOLE.md`. New in the loss (`fit.py`): `both`, more weight on a snare that falls
together with another drum, and `kneg`, more weight on "no kick" where another drum is hit.

## Rule for cutoffs and network, choosing songs only

Against T7 strict, on each of the six panels (mix, neurofunk, control, Slakh, STAR, other drums):

- no more false kicks
- no more false hits in total

and also: kick F1 on mix and control at least T6's, control F1 at least 95, at most 5 calls on
drumless control clips. Among cutoffs that meet all of it, the highest mean of overall F1 and snare
F1 over mix, neurofunk, Slakh, STAR and other drums wins. Networks are compared by that number.
The networks of `WHOLE.md` take part.

Looked at before training: none of them meets the rule. `whole-d2` misses one limit only, kick F1 on
the mix panel (67 at best, T6 has 73.4). If after training still none meets it, that one limit, and no
other, changes to: mean kick F1 over mix, neurofunk, Slakh and STAR at least T7 strict's.

## Final test

New songs that no detector has been run on and no training has used (`snare/fetch.py`): STAR Drums
built on MTG-Jamendo tracks that are **not** plain CC BY (scoring only, no "no derivatives" tracks),
played on the eight test kits, by artists who appear nowhere in the training or choosing songs, at
most one song per artist, drawn by a fixed seed. The eight kits were scored once before, never
trained or chosen on. One run after the freeze is committed.

**Accepted as the new recommendation only if**, against T7 strict:

1. on the new songs it finds more snares, makes no more false kicks and no more false hits in total, and overall F1 is not lower;
2. on MDB it finds more snares and makes no more false kicks;
3. MDB F1 is at least 70, the old control at least 90 with at most 10 drumless calls, and kick F1 on both at least T6's.

The other earlier sets are shown as a second look.

**The new songs as built** (`refs.py`), before any detector ran on them: 78 songs, 78 artists.
Two of the 80 drawn have no notes in the dataset. Answer key sha256 `6638cacd2464a68ffbfa3d2fab641da05f8cfde68e94f310b28defb0f25187b5`.

**First training (`wave14.json`): no network meets the rule.** With the second form of the kick
limit, `snare-a` misses one limit, control F1 at least 95. The control clips had been only 4% of
its training (26% for T7 strict). It is continued for 4,500 steps with 13% (`wave15.json`). The
rule stays as written.

**Follow-up (`wave15.json`): one network meets the rule.** The first search stepped over a narrow
valid range of the kick cutoff, so every cutoff on the 1/32 grid is now tried, for every network of
this round and the last. None meets the first form of the kick limit. With the second form, only
`snare-d` does: cutoffs -0.4375, 1.84375, 0.90625, 9,722 bytes, 65.0 against 61.6 for T7 strict by
the number that compares networks. The margin is thin: mean kick F1 83.49, needed 83.47. Six
blends were tried and failed. `snare-d` is frozen as the one candidate.
