# Sundrift 3.0 gameplay

[Watch or download the 23-second clip](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.0/Sundrift-3-Gameplay.mp4) · [Play](https://sundrift.vitautas.eu/) · [Ride guide and measurements](../RIDE.md)

| Film | Song and rider | Song time | What to watch | Capture check |
| --- | --- | --- | --- | --- |
| 0:00 | Afterglow (Synthwave) · Sol | 0:12–0:20 | Hold to the gold lip and boost in flight. | [Replay](3.0/afterglow/verification.json) |
| 0:08 | Iron Tide (Metal) · Kai | 0:15–0:22 | Link quick downhill faces and carry speed. | [Replay](3.0/iron-tide/verification.json) |
| 0:15 | Paper Skies (Pop) · Nyx | 0:09–0:17 | Ride a longer launch and steer the return. | [Replay](3.0/paper-skies/verification.json) |

These are three runs of [the published game](https://github.com/MisterBottom-png/channel4/tree/9c99a27eb3166d103c902dd1d320eff21f86ca73). They use the bundled recordings and stereo game audio. The only edits are cuts between songs and short audio fades at those cuts.

The capture sends scripted keyboard inputs to the production build and advances its Web Audio clock in steps. The video plays at 30 frames per second at 800 × 450. Rendering offscreen can take longer. These clips show actual game output with controlled inputs and carry no claim about hardware frame rates or human precision.

The browser's displayed score matched a separate simulation on all 690 frames. Each folder includes the control sequence, frame telemetry, capture settings and an independent replay through the same analysis and board code. The verifier compares scores, contact, input, board position and clearance. Follow [the capture guide](../README.md#capture-a-gameplay-clip) to rerun it with the original 48 kHz stereo samples.

The [browser run](3.0/browser.json) covers desktop, single-file, touch emulation and audio device failure. The [offline run](3.0/offline.json) opens a fresh tab with the test server shut down and completes a ride with a newly imported file. Both use Chromium. Older films and stills remain alongside this directory for comparison.
