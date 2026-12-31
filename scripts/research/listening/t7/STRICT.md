# T7 strict: fewer false hits

Written before the training and scoring below. The owner's request: T7's false hits are
too many. T6 and the frozen T7 stay as they are. The game stays as it is.

## Goal

Fewer false hits than T6, in total and for every drum on real songs, and in total on the
historical control, while still finding more real hits than T6.

## Rule for cutoffs and for picking the network

Development data only. Among cutoffs on a 1/32 grid, take the highest
0.6 x mixture F1 + 0.4 x neurofunk F1 that meets all of these:

- mixtures: false hits of each drum at most **50%** of T6's
- neurofunk and code-only control: total false hits at most **75%** of T6's
- drumless control clips: at most 5 false hits
- mixtures: kicks found at least as often as T6

The network with the highest score under this rule is frozen. The 50% is stricter than
needed on paper because T7's earlier blind run showed development underrating false
cymbals: 1.6 times T6's there, 3.0 times on MDB. That is the only use of a blind result.

## What is tried

Training again from the first long network, with the loss for a drum weighted up at
moments when a different drum is hit, because that is where most false hits land.
The existing networks compete under the same rule.

## Test

MDB and the old control have been scored with T7 once already, so they are a second look,
not a blind test. New material, never scored by any detector here, is added:
control clips from the held-out ranges with new seeds, and E-GMD test performances that
were not picked before, on the six blind kits. One run after the freeze is committed.

## Changes made while training ran, before any scoring on test material

**End of file.** A look at the code-only development clips showed T7 calling a kick on the
click made when a ringing sound is cut off at the end of a file. The strict detector
gives no hit in the last 40 to 50 ms. It has its own `strict/detector.ts`, so the frozen T7
code keeps its hashes.

**Test material.** Only 11 E-GMD test performances were left, too few to say much. They are
replaced by two sources never used in this project: IDMT-SMT-Drums V2 (Zenodo 7544164,
CC BY-NC-ND, scoring only), 95 loops from real, sampled and electronic kits, and the first
30 songs of the Slakh2100 redux archive (CC BY 4.0 at its source), full arrangements with
exact drum notes. Side-stick and clap notes in Slakh are neither right nor wrong. The new
control clips stay as planned.

**A milder second version.** Fewer calls also means fewer real hits found. The same network
is frozen a second time with 75% instead of 50% on the mixtures and every other limit
the same. It is there to show the trade. The 50% version is the primary, and the
result decides nothing about which one was primary.

**Also frozen beside them:** the first T7, and the older long network with the strict
cutoffs, which shows how much comes from the cutoffs and how much from the new training.
