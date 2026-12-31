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
