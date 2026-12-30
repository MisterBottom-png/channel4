# Last supervised refinement, before the held comparison

The second structure study has a strong short/long, multi-scale candidate with 109 channels of observations (`hdesc24`). Its existing 510-train / 119-validation split, 24-wide dual pathway, optimizer family, frame rate, measurements and controls stay fixed. No test matrices or labels for fitting or selection. Examine whether a frame loss over-penalizes a plausible neighboring peak or rewards a wide blob. Start from exactly the same development checkpoint for each comparison. Run ten extra epochs with lower learning rate, matched random order, time warp and noise.

* Base retains the weighted per-frame and semantic losses.
* Pool adds a tolerance-aware positive maximum and a penalty on local peaks away from the correct time. Exclude ambiguous flanks. Combine narrow and broad windows.
* Center aligns relative strength within a short neighborhood with the local smooth change target. A second close event can also receive probability.
* Joint includes both. Never move a reference time or give two credits for one prediction.

Run the same validation peak picker to choose the epoch. Compare the packed INT8 network with frozen, contextual and sequence decoding. Include the same simple 3:1 blend with the short/long convolutional control on any qualifying single-model improvement. Also test a claim of stability by varying the analysis lattice and scale on validation only (`phase-dev.mjs`). Costs must include repeated front ends. If a candidate ties within 0.2 percentage points on the registered selection score, prefer fewer passes and fewer weights. Preserve the earlier version and all negative results.
