# Paired event training before transfer

The original pair loss uses the closest proposal in each rendering. In the actual game any sufficiently strong proposal can win, including one closer to another instrument. Compare these supervision rules with exactly the same 24 columns, 24 units, two outputs, INT8 training simulation and exported correction. Use the existing training source groups only. Leave input timing, suppression and the two evaluation windows intact. Re-fit the initialization too, should this trial supply the selected export.

* **Contact** continues from the inter-band development comparator with the two nearest training proposals.
* **Peak** uses the strongest *frozen* proposal near each addition and in its missing-hit control.
* **Pool** chooses the strongest current output in each region during training, letting the weight updates move to another slot. Hold all of the other windows and training terms constant.
* **Full** uses the same pooled targets with extra weight on the three-way comparisons.

Use the same 8,259 snare/cymbal comparisons in each arm. Take all proposals within 23 ms of the new hit, and all missing-side candidates within 50 ms excluding any adjacent true hit of that class. Always include the original pair. The ranking objective uses the log odds after a bounded additive update to the original estimate. This training approximation does not replace the export calibration. Retain the ordinary multi-label loss and an anchor to the original network away from the additions. Equalize optimization steps and random draws across the trials. No additional learned values at inference.

Quantify how often the nearest slot was a poor proxy for a peak on training data. Then score each actual export on development with the existing search and both timing checks. This additional trial cannot alter any independent gate. A negative result is still reported.
