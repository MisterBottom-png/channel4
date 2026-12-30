# Manifest format (one JSON file per dataset part)

Every dataset loader writes a manifest: a JSON list of items. All later steps
(feature extraction, training, scoring) read only manifests, so every dataset looks the same.
Manifests and audio live OUTSIDE the repo, under `/home/user/drums-data/` (never commit audio).

```json
{
  "id": "egmd/acoustic-kit/drummer1_session1_12",   // unique, file-system safe ([A-Za-z0-9._/-]), '/' makes folders
  "dataset": "egmd",                                // short dataset name
  "group": "egmd/acoustic-kit",                     // unit that must stay together in a split (song, kit, clip group)
  "kit": "acoustic-kit",                            // drum kit / drummer / song name, if known (else null)
  "audio": [{"path": "/abs/file.wav", "gain": 1.0}],// files summed sample by sample after resampling to 48 kHz
  "start": null, "duration": null,                  // optional cut in seconds (applied to every file)
  "length": 31.2,                                   // length of the item in seconds
  "has_drums": true,                                // false = music or noise without any drum (all hits are false hits)
  "events": [[0.512, "kick", "KD", 97], ...],       // [time s, class, original label, velocity or null], sorted by time
  "tags": {}                                        // anything else (carry, mask, split from the source, style ...)
}
```

Rules
- `class` is one of `kick`, `snare`, `cymbal`, or `other` (toms, cowbell, side stick ... kept for analysis, never scored).
- `cymbal` = hi-hats (closed, open, pedal) + ride + crash + splash + china.
- `snare` = normal, ghost, flam, drag, rim-shot and brush HITS. Side stick / cross stick = `other` (MDB Drums does the same).
- Times are seconds from the start of the (cut) audio. Do NOT merge close labels here; the scorer merges cymbal labels within 30 ms.
- Stereo files stay stereo. Files are read with `soundfile` and resampled with `soxr` quality HQ (this is what reproduces the T6 numbers).
- Write `licence` and `source` once per manifest in a sibling file `<name>.info.json`.
