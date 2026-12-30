# ENST-Drums: loader notes

ENST-Drums is the **locked final test set** of this study (see `LOCKED.md`).
Never train or tune on it. No detector, onset detector or model was run on it to write this note.
Everything below comes from the label files, the wav headers and plain level checks.

- Source: https://zenodo.org/records/7432188, file `ENST-drums-audio.tar.bz2` (md5 `654108e1e82e7dd88f79732eaa54b564`).
- Licence: CC BY-NC-ND 4.0, research use only, no commercial use (read on the Zenodo record page).
  Do not share the audio or any mix made from it. Nothing of it is in this repo.
- Cite: O. Gillet and G. Richard, "ENST-Drums: an extensive audio-visual database for drum signals
  processing", ISMIR 2006. This paper is the only documentation: the archive holds no README and no licence text.
- Code: `data_tools/build_enst.py` (unpack, build, checks), `d50/enst.py` (label mapping and reader).

## How to rebuild

From `research/drums-50kb/`:

```
/home/user/drums-data/venv/bin/python -I data_tools/build_enst.py unpack   # about 7 minutes, one core, done once
/home/user/drums-data/venv/bin/python -I data_tools/build_enst.py build    # about 10 seconds, writes manifests and prints all numbers
/home/user/drums-data/venv/bin/python -I data_tools/build_enst.py align    # file check on 5 fixed files
/home/user/drums-data/venv/bin/python -m d50.enst                          # reader self-check, label counts only
```

Audio is unpacked to `/home/user/drums-data/enst/ENST-drums-public/` (9.5 GB).
Manifests go to `/home/user/drums-data/manifests/enst_*.json`; all printed numbers are also in `enst_report.json` there.

## What is in the archive

Three drummers (`drummer_1`, `drummer_2`, `drummer_3`), each on his own kit. Per drummer: `annotation/`
(one text file per track, lines `time label`) and `audio/` with one folder per microphone or mix:
`wet_mix`, `dry_mix`, `accompaniment`, `kick`, `snare`, `hi-hat`, `tom_1`, `tom_2` (drummer 3 also has `tom_3`),
`overhead_L`, `overhead_R`. Every labelled track has a wav file in every folder.
318 label files, 3296 wav files, all 44.1 kHz and 16 bit: the two mixes and the accompaniment are stereo, the microphone files are mono.

Track types (from the file name `number_type_words`):

| type | what | drummer 1 / 2 / 3 | minutes |
|---|---|---|---|
| hits | single strokes with silence between | 29 / 31 / 48 | 36.5 |
| phrase | short drum pattern, no music | 42 / 49 / 44 | 38.1 |
| solo | drum solo, no music | 5 / 3 / 3 | 7.4 |
| minus-one | played on top of recorded music | 9 / 10 / 9 | 34.0 |
| MIDI-minus-one | played on top of synthetic (MIDI) music | 12 / 12 / 12 | 26.9 |

## The three manifests

| manifest | what | tracks | minutes |
|---|---|---|---|
| `enst_drum_only` | every labelled track, audio = `wet_mix` | 318 | 142.92 |
| `enst_full_mix` | the minus-one and MIDI-minus-one tracks: 2/3 `wet_mix` + 1/3 `accompaniment` | 64 | 60.88 |
| `enst_no_drums` | the same 64 `accompaniment` files alone, gain 1.0, `has_drums` false, no events | 64 | 60.88 |

- No track lacks a `wet_mix`, so `dry_mix` is never used.
- `id` = `enst/<kind>/<drummer>/<file name>` (the `'` in `rock'n'roll` becomes `-`), `group` = `enst/<drummer>`, `kit` = drummer.
- `tags`: `type`, `minus_one` (true/false), `drummer`, `track` (number), `words` (all words of the file name),
  and the words by meaning: `style`, `complexity`, `tempo`, `sticks`, or `instrument`, `sticks`, `count` for hits.
- In `enst_drum_only`, pick `tags.minus_one == true` to get the drum part of the 64 minus-one tracks
  (this is what papers call "ENST solo" or "drums only").

### The 2/3 + 1/3 mix

Drum-transcription papers mix the ENST minus-one tracks as **2/3 drums + 1/3 accompaniment**. Read in the papers themselves:

- Wu and Lerch, ISMIR 2015: "The accompaniments are mixed with their corresponding drum tracks using a scaling
  factor of 1/3 and 2/3", to copy the setting of Paulus and Klapuri 2009.
- Southall, Stables and Hockman, ISMIR 2016: same ratios, "as in" Gillet and Richard 2008, Paulus and Klapuri 2009, Wu and Lerch 2015.
- Vogl et al., ISMIR 2017 use the **wet** mixes of the 64 minus-one tracks ("ENST solo" and "ENST acc."); that paper does not print the ratio.
- The review of Wu et al. 2018 could not be opened from this machine, so it is not checked here.

Checked for all 64 tracks: `wet_mix` and `accompaniment` have the same sample rate (44.1 kHz), both are stereo, and
they have exactly the same number of samples (difference 0 for every track).
The gains add up to 1, so the mix cannot clip before resampling. After the 48 kHz resample values can go a little
above 1.0 (1.045 in the one item tried), because the wet mixes are limited hard to full scale (117 of 318 peak at 0.999 or more).
The wet mix of that same track alone (gain 1.0, as in `enst_drum_only`) goes to 1.23 after the resample. Keep the audio as float; do not clip it.
Drum level against music level inside the mix (RMS over the whole file): from -8.7 dB to +11.2 dB, middle +1.9 dB.

## Label mapping (fixed on 2026-12-30, before any detector result)

Rule, in `d50/enst.py` (`label_class`):

- `bd` -> **kick**
- `sd`, `rs`, `sd-` -> **snare**
- `chh`, `ohh` and every cymbal (`c`, `cr`, `rc`, `ch`, `spl` followed by the cymbal number) -> **cymbal**
- everything else -> **other** (kept in the events, never scored)

Every label found (27 labels, 45,704 label lines). Meaning is from Table 2 of the paper and from the names of the 'hits' files.

| label | meaning | class | total | drummer 1 | drummer 2 | drummer 3 | in the 64 minus-one tracks |
|---|---|---|---|---|---|---|---|
| sd | snare drum | snare | 11276 | 2965 | 4226 | 4085 | 6678 |
| bd | bass drum | kick | 10686 | 3244 | 3413 | 4029 | 6451 |
| chh | closed hi-hat (also closed with the pedal) | cymbal | 9899 | 2843 | 3580 | 3476 | 6645 |
| ohh | open hi-hat (also half open) | cymbal | 4345 | 882 | 1340 | 2123 | 2573 |
| rc3 | ride cymbal | cymbal | 1851 | 0 | 523 | 1328 | 992 |
| lt | low tom | other | 1189 | 419 | 452 | 318 | 260 |
| mt | mid tom | other | 1160 | 438 | 356 | 366 | 289 |
| c1 | "other cymbal" 1 (the crash of drummer 1) | cymbal | 776 | 776 | 0 | 0 | 459 |
| cs | cross stick | other | 773 | 198 | 173 | 402 | 391 |
| rc4 | ride cymbal | cymbal | 759 | 0 | 759 | 0 | 340 |
| cb | cowbell | other | 680 | 489 | 110 | 81 | 271 |
| rc2 | ride cymbal | cymbal | 608 | 608 | 0 | 0 | 377 |
| sd- | snare drum with the snare wires off | snare | 484 | 286 | 138 | 60 | 44 |
| lmt | low-mid tom | other | 232 | 0 | 0 | 232 | 69 |
| lft | lowest tom | other | 177 | 0 | 0 | 177 | 68 |
| cr1 | crash cymbal | cymbal | 176 | 0 | 176 | 0 | 108 |
| c4 | "other cymbal" 4 (second ride of drummer 3, also played as a crash) | cymbal | 172 | 0 | 0 | 172 | 121 |
| cr2 | crash cymbal | cymbal | 157 | 0 | 0 | 157 | 87 |
| rs | rim shot | snare | 130 | 130 | 0 | 0 | 130 |
| cr5 | crash cymbal | cymbal | 52 | 0 | 0 | 52 | 22 |
| ch5 | china cymbal | cymbal | 37 | 0 | 37 | 0 | 7 |
| ch1 | china cymbal | cymbal | 31 | 0 | 0 | 31 | 12 |
| spl2 | splash cymbal | cymbal | 28 | 0 | 28 | 0 | 9 |
| sweep | brush sweep | other | 7 | 0 | 7 | 0 | 0 |
| sticks | sticks hit together | other | 7 | 0 | 0 | 7 | 0 |
| ltr | low tom, hit on the rim | other | 6 | 6 | 0 | 0 | 2 |
| mtr | mid tom, hit on the rim | other | 6 | 6 | 0 | 0 | 6 |

Decisions:

1. **`sd-` -> snare.** This label is not in the paper's label table. In all three drummers the 'hits' files named
   `snare-drum-no-snare` use it, so it is a stroke on the snare drum with the snare wires switched off.
   It goes to snare because (a) it is the snare drum, (b) MDB Drums, the other real test set of this study, puts its own
   "snare drum, no snares" label (SDNS) in its snare class, and (c) the ADTOF code maps ENST `sd-` to snare too.
   Size of the choice: 484 of 11,890 snare labels (4.1 %) in `enst_drum_only`, 44 of 6,852 (0.6 %) in `enst_full_mix`.
   To score it as 'other' instead, take `"sd-"` out of `SNARE` in `d50/enst.py` and rebuild. Do that only before any detector is run.
2. **Labels are used as they are.** A few 'hits' files show that the labels are not fully regular: the 5 brush sweeps of
   drummer 1 (track 012) and the 5 rim shots of drummer 3 are labelled `sd`; one "no snare" file of drummer 2 (track 015) is labelled `sd`.
   The brush "snare-drum-shuffle" file of drummer 3 (track 021) has 44 `sd` labels, while the file with the same name of
   drummer 2 (track 014) is labelled `sweep`. All 130 `rs` labels are in one track (drummer 1, track 113, charleston).
   Nothing was changed by hand.
3. **Labels after the end of the file are left out** (no sound can be there): 4 labels, kept in `tags.labels_outside_audio`:
   drummer 1 track 028 (`cb` at 14.719 s, file 14.680 s), drummer 1 track 137 (`bd` at 34.119 s, file 34.080 s),
   drummer 2 track 146 (`bd` at 35.764 s and `rc3` at 35.766 s, file 35.760 s).
4. **Close labels.** The reader `d50.enst.labels(item)` counts cymbal labels closer than 30 ms once
   (`d50.match.merge_close`, same result as `d50.data.labels`). Kick and snare labels are not merged.
   No two kick labels are closer than 30 ms. For snare, 70 labels (55 in the full mix, 43 of them drummer 2) follow
   another snare label by 9 to 30 ms (flams and drags). `d50/mdb.py` would merge those too; `d50/data.py` does not.

## Numbers

Events in the manifests (after decision 3). "cymbal merged" is what the scorer sees.

| manifest | part | tracks | minutes | kick | snare | cymbal | cymbal merged | other |
|---|---|---|---|---|---|---|---|---|
| enst_drum_only | all | 318 | 142.92 | 10684 | 11890 | 18890 | 17843 | 4236 |
| | drummer_1 | 97 | 42.06 | 3243 | 3381 | 5109 | 4827 | 1555 |
| | drummer_2 | 105 | 50.10 | 3412 | 4364 | 6442 | 6169 | 1098 |
| | drummer_3 | 116 | 50.75 | 4029 | 4145 | 7339 | 6847 | 1583 |
| enst_full_mix | all | 64 | 60.88 | 6449 | 6852 | 11751 | 11069 | 1356 |
| | drummer_1 | 21 | 20.00 | 2305 | 2349 | 3551 | 3337 | 582 |
| | drummer_2 | 22 | 21.05 | 1897 | 2280 | 4013 | 3849 | 339 |
| | drummer_3 | 21 | 19.83 | 2247 | 2223 | 4187 | 3883 | 435 |
| enst_no_drums | all | 64 | 60.88 | 0 | 0 | 0 | 0 | 0 |
| | drummer 1 / 2 / 3 | 21 / 22 / 21 | 20.00 / 21.05 / 19.83 | | | | | |

The 64 minus-one tracks (track numbers; the styles are the same for the three drummers):

- drummer_1 (21): 107 salsa, 108 rock-60s, 109 metal, 110 musette, 111 funky, 112 funk, 113 charleston, 114 celtic-rock, 115 bossa;
  MIDI: 121 bigband, 123 blues-102, 125 country-120, 127 disco-108, 129 funk-101, 131 grunge, 133 nu-soul, 135 rock-113,
  137 rock'n'roll-188, 139 soul-120-marvin-gaye, 141 soul-98, 143 fusion-125.
- drummer_2 (22): 115 salsa, 116 rock-60s, 117 metal, 118 musette, 119 funky, 120 funk, 121 charleston, 122 celtic-rock,
  123 celtic-rock-better-take, 124 bossa; MIDI: 130, 132, 134, 136, 138, 140, 142, 144, 146, 148, 150, 152 (same 12 styles, same order).
- drummer_3 (21): 126 salsa, 127 rock-60s, 128 metal, 129 musette, 130 funky, 131 funk, 132 charleston, 133 celtic-rock, 134 bossa;
  MIDI: 140, 142, 144, 146, 148, 150, 152, 154, 156, 158, 160, 162 (same 12 styles, same order).

Track lengths: 30.4 s to 77.5 s, mean 57.1 s.

Against printed numbers:

- 64 minus-one tracks split 21 / 22 / 21: same as Wu and Lerch 2015, Southall et al. 2016 and Vogl et al. 2017.
- Total length 60.88 min, mean 57.1 s. Vogl et al. 2017 print "61 s average, 1 h total", Southall et al. 2016 print "55 seconds" average. Close, not equal (they also differ from each other).
- Southall et al. 2016 print 22,410 kick, snare and hi-hat labels in the 64 tracks. Here `bd + sd + chh + ohh` = 22,347 (63 fewer).
  It is exactly 22,410 when `sd-` (44) and the china labels `ch1`, `ch5` (19) are added. That they counted this way is a guess.
- Paper Table 1, strokes in the 'hits' tracks: 139 / 180 / 283. Label files: 139 / 180 / **288** (drummer 3 has 5 more than printed).
- Paper Table 1 lists 143 / 151 / 162 tracks per drummer for the whole database. The public part has 97 / 105 / 116.

## File problems and things to know

- 4 labels lie after the end of their file (decision 3). No other label problem: no line that cannot be read, no label twice, all files in time order.
- `accompaniment/` has a file for every track, but 254 of 318 are fully silent. Only the 64 minus-one tracks hold music.
- Junk in the archive, not used: two `.DS_Store` files and `drummer_2/audio/wet_mix/041_phrase_disco_complex_slow_sticks.wav.filepart`
  (a broken part file; the full wav of that track is there too).
- In 10 of the 108 'hits' tracks the number in the file name (`x5` = 5 strokes) is not the number of labels. Not checked further.
- **The same music is used three times.** The three drummers played on the same 21 pieces of backing music (cut a little differently,
  so the 64 files are all different). `enst_no_drums` is 61 minutes but only about 20 minutes of different music, and full-mix items of
  different drummers share their music. `tags.style` names the piece.
- **What the labels do not cover** (paper, section 3.5.2): ghost notes are labelled; quiet strokes played only to keep time and
  moves that make almost no sound are not labelled. A detector that hears those gets false hits.
- **Label timing** (file check on 5 fixed files, plain signal energy only): the files and labels line up. In the two long tracks the
  average energy rises 0 ms and +2 ms from the label. In the three 'hits' files, 9 of 14 single strokes start at the label (0 ms)
  and 5 start 10 to 16 ms after their label. So some labels are a little early; no label was late.
  (The first stroke of two of these files is too close to the file start for this check. A second check of the same 5 files
  with a shorter window measured all 16 strokes: 9 start at the label, 7 start 10 to 14 ms after it.)
- Not checked: in drummer 2 track 055 (phrase, afro, complex, fast) the last label is at 19.9 s but the file is 30.2 s long.
  All other phrase, solo and minus-one tracks end at most 8 s after their last label. Whether these last 10 s are silent was not looked at.
- Other models may have been trained on ENST. The ADTOF training code has setups that use ENST (wet mix and mix with music).
  Which data the released ADTOF weights saw was not checked here; check it before comparing with ADTOF on ENST.
