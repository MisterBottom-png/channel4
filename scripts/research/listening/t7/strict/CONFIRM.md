# Strict or retrained?

Written after the strict test and before any detector was run on the songs below.

In the strict test the locked primary (`t7-strict.bin`) did what it was picked for. The
descriptive `retrained.bin` had about as many false hits and found more real ones on most
sets. Swapping on that evidence alone would be picking by test score. So both, already
frozen, meet once more on material no detector here has been scored on: the next 30
complete Slakh songs in number order, and 256 control clips with new held-out seeds
(6,000,000 up).

`retrained.bin` replaces `t7-strict.bin` as the recommendation only if all of these hold:

- new songs: no more false hits in total than `t7-strict.bin`, and fewer than T6
- new songs: higher F1 than `t7-strict.bin`, with the 95% paired interval above zero
- new control clips: F1 at least 90% and at most 10 calls on drumless clips

Otherwise `t7-strict.bin` stays.
