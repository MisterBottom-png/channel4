# Additional recorded audio with independent meter labels

Before running any of these clips, take the three Meter2800 tables identified in PROTOCOL.md and keep each distinct FMA file identifier once. The authors describe manual repeated listening to the 30-second excerpts by experts in their [dataset paper](https://doi.org/10.1016/j.dib.2023.109736). Use only their meter field. There are no independent timestamps, section starts or meter denominators for these files. All files come from the [FMA medium selection](https://github.com/mdeff/fma), apart from any failed or missing joins that will be reported. This lookup uses IDs and the recording license, never the predictor output.

The three CSV tables contain 851 FMA rows, 849 distinct IDs. Two duplicate rows agree on meter. FMA metadata has 848 of the distinct IDs. Include every exact ID with either the author's Public Domain dedication, or CC0, in the FMA catalog and on the track. Exclude a recording with a Sound Recording Common Law qualification and a separate Public Domain Mark for a remix of old vinyl. The resulting list was fixed before opening any audio. Use only the six named public-domain or CC0 recordings. No mixed-license archive is copied. Do not select or substitute audio from the label distributor.

| FMA | Performer | Label | Catalog style |
| --- | --- | --- | --- |
| 011396 | Daniel Veesey | 3 | Classical |
| 011737 | Free Tim | 3 | Classical |
| 015488 | Veena Kinhal | 5 | International |
| 021999 | Katapulto | 3 | Pop |
| 133431 | TRG Banks | 3 | Instrumental |
| 143239 | TRG Banks | 3 | Instrumental |

Run the exact previous and released local-file pipelines, including full inference when enabled, from the FMA medium MP3 excerpts with no offset or cue metadata. Verify that every byte fingerprint, decoded duration and browser version match across builds. Score the predicted dominant numerator and the most frequent number of detected pulses per complete measure separately. Also report the fraction of time labeled with the annotated numerator, counting unknown and pickup time in the denominator. The meter label is assumed constant only in this last measurement. Unknown or free timing earns no match. Report a separate sensitivity check for 6 versus 3 as in PROTOCOL.md. No class remapping for the five-count excerpt. Include a constant-3 baseline and per-class recall. With five labels of 3, one of 5, and two pieces sharing an artist, percentages are descriptive and too small to support claims about any one genre. Evaluate inputs, simulated crest timing, fallback use, completion and landings separately.

Do not extend the earlier 98-recording comparison with these clips, change the shipped engine, or change any variant based on the results. Report results per case. The FMA audio, training clips and original files are excluded from the public build. This test stores only derived measurements in the source package.
