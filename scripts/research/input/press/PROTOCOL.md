# How often does the reference rider actually need to press?

After pooling the 98 original and public-domain recordings, six of the release rider's inter-press intervals were strictly shorter than 1.5 s. Another three were equal. Two of those equalities had initially counted as short due to double precision subtraction of elapsed time. Count exact boundaries consistently with the project sensitivity test, with 10 ns of tolerance. Inspect all short and equal pairs, including the additional boundary case. This is a retrospective engineering check, separate from identifying the musical pulse.

Run each released recording from the source audio. Use the actual browser and production decodeFile, worker, prepare, board and logger. Require the exact same crests, launches, beat times and reference score, contacts and timing as the earlier ten-policy cold runs. Use each original apex press schedule, fixed in time, no boosts or adaptive retries. Test the following actions separately.

* **Close pair**. Delete the earlier press and release for every gap of 1.5 seconds or less. Log the exact affected times, including ties. Make no changes to any other inputs.
* **Skip brief holds**. Drop all complete holds shorter than 200 ms, except for a final hold, which could be truncated by the end of the song. Check whether each omitted hold included an automatic launch.
* **Maximum cadence**. Begin with the brief holds omitted. Enforce at least 2, 3, 4, 5 or 6 seconds between retained presses. Always take the first eligible press, without optimizing over results or selecting by score.

For each condition report actual button starts and gaps, hold fraction, score relative to each recording's baseline, missed and clean contacts, near-crest contacts, scheduled and executed launches, crossing errors and completed runs. Distinguish the median per-recording share of points retained from the pooled percentage. The exercise only estimates the effort of a few fixed strategies. It cannot establish the fewest necessary inputs or human playability. The production course and controller remain frozen.
