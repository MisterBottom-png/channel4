# Hand tracking files

Both parts are by Google, under the Apache License 2.0 (`LICENSE.txt`).

| File | From |
|---|---|
| `vision_bundle.mjs`, `vision_wasm_module_internal.js`, `.wasm` | npm package `@mediapipe/tasks-vision` 1.2.3 (only the source map comment is removed) |
| `hand_landmarker.task` | `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` |

The library tries to send usage reports to Google. `src/tracker.js` runs it in a
worker that can only load this page's own files, so nothing is sent.
