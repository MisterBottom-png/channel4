# Sundrift 3.1 gameplay

[Watch the latest ride](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.1/Sundrift-3.1.mp4) · [Compare the two views](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.1/Sundrift-Camera.mp4) · [Play](https://sundrift.vitautas.eu/) · [Camera and scoring guide](../RIDE.md)

Sol rides **Afterglow** from 0:12 to 0:20. Look past the gold marker to the following downhill, then follow the sunlight back across the water. In the comparison video the upper image shows 3.0. The lower image shows [3.1](https://github.com/MisterBottom-png/channel4/tree/47411f8b6bd05997d28c19208b8468533ed081fd), with the camera closer and the same swell extending on both sides of the board.

Both captures used the same keyboard sequence, recording and 30 fps capture clock. The [3.0](3.0/afterglow/inputs.json) and [3.1](3.1/afterglow/inputs.json) frame logs match byte for byte. The game generates new mono surf noise on each run. Subtracting the right channel from the left cancels that noise and leaves the same stereo difference signal within rounding error. The browser score and the [reference replay](3.1/afterglow/verification.json) agree for all 240 frames. Each view is 800 × 450. The comparison stacks the two views, labels them and plays the 3.1 game audio. Both videos have short audio fades at their endpoints.

The [touch check](3.1/browser.json) uses Chromium phone emulation. The [offline check](3.1/offline.json) plays a local import after the test server shuts down. These captures demonstrate the game with controlled inputs. Rendering time on physical phones varies.

## Sundrift 3.0 gameplay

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
