# Sundrift 3.3 • Crest beacon

[Play online](https://sundrift.vitautas.eu/) · [Watch the launch side by side](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.3/Sundrift-Crest.mp4) · [See the visual changes](3.3/Sundrift-Visibility.jpg)

The same Afterglow ride plays on both sides from 13.50 to 17.00 seconds. In 3.3, the down chevrons above the crest mean **hold**. The filled gold up arrow means **let go**. The signal stays above the helmet as Sol passes the falls.

![Hold, release and liftoff in Afterglow](../reports/ride/crest33.webp)

The [recorded inputs](3.3/afterglow/inputs.json) and [frame comparison](3.3/afterglow/alignment.json) cover 105 frames at 30 fps. The board position, height above the water, hold, contact and score match the [3.2 ride](3.2/afterglow/inputs.json) at every sampled time. The [separate replay](3.3/afterglow/verification.json) checks the capture against the simulation. The video uses the 3.3 game mix, including the board and boost effects.

The [visual comparison](3.3/Sundrift-Visibility.jpg) includes the release window, Nyx against the towers of Neon Current, a bright stretch of Wild Horizon and the phone Setup screen. The views are cropped from game captures. The [offline check](3.3/offline.json) covers all six bundled songs, a new local recording, results and removal. Captures used Chromium with software WebGL and simulated phone dimensions.

To record this launch on a fresh production build, run

```sh
node scripts/capture.cjs ../crest 392 850 30 13.5 3.5 0 0
```

## Sundrift 3.2 • Seven horizons

[Watch all seven worlds](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.2/Sundrift-Worlds.mp4) · [Watch the phone ride](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.2/Sundrift-Phone.mp4) · [Download the interactive comparison](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.2/Sundrift-Worlds.html) · [Play](https://sundrift.vitautas.eu/)

![Seven horizons, with the songs that generated each landscape](3.2/Sundrift-Worlds.jpg)

## Follow the music

In the **phone ride**, Sol plays Afterglow from 0:06 to 0:18. Look just under the waveform. The orbital arch stays in view as a waterfall passes in front of it. The game signals a launch near 0:15. This clip shows the controls and uses the game’s stereo mix, including the water and boost effects.

The **wide film** removes the HUD to make the terrain and horizons easier to see. It runs in chapters of four seconds each. Labels sit below the frame. The audio comes from the same decoded sections as the visuals, with short fades at the cuts. The clips contain music only.

| Film time | Song | Start in song | Rider | Horizon |
| --- | --- | --- | --- | --- |
| 0:00 | Afterglow | 13.5 s | Sol | Meridian |
| 0:04 | Void Signal | 4.5 s | Nyx | The Blue Vault |
| 0:08 | Iron Tide | 10 s | Kai | The Crucible |
| 0:12 | Paper Skies | 4.5 s | Nyx | The Everflower |
| 0:16 | Neon Current | 60.5 s | Nyx | The Zenith |
| 0:20 | Wild Horizon | 18 s | Sol | The Wind Harp |
| 0:24 | Canopy | 4.5 s | Kai | Pearl Cathedral |

To play the seventh world, download [Canopy](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/tests/holdout/canopy.mp3) and choose **Start ride → Music library → Load your music**. This original track is part of the project’s offline test collection. The other six songs are in the library.

## Compare the views

[See the phone comparison](3.2/Sundrift-Phone.jpg) or [follow the returning section in Paper Skies](3.2/Sundrift-Refrain.jpg). For all seven songs, save **Sundrift-Worlds.html** and open it in a browser. It works offline. Pick a world, a layout and a song time, then drag the divider or use the arrow keys to compare 3.1 with 3.2. The [capture log](../reports/ride/horizons.json) contains the matching states at 6.32 and 15.87 seconds.

## Capture method

The [wide takes](3.2/takes.json) use the preflight reference dives. A separate simulation matched the time, score and contact state on 840 of 840 frames. The [portrait ride](3.2/afterglow/timing.json) runs the production build locally at 392 × 850 with a controlled clock, keyboard events and boosts. [Replay data](3.2/afterglow/inputs.json) and [verification](3.2/afterglow/verification.json) cover 360 frames. Both movies play at 30 fps. Rendering was done frame by frame on a software GPU. Frame rate on a physical phone depends on its GPU and browser.

The [touch check](3.2/browser.json) uses Chromium phone emulation. The [offline check](3.2/offline.json) starts a new ride after the test server shuts down. See the [capture instructions](../README.md#capture-a-gameplay-clip) to recreate the footage. For the phone view run

```sh
node scripts/capture.cjs ../mobile 392 850 30 6 12 0 0
```

## Sundrift 3.1 gameplay

[Watch the 3.1 ride](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.1/Sundrift-3.1.mp4) · [Compare the two views](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/footage/3.1/Sundrift-Camera.mp4) · [Play](https://sundrift.vitautas.eu/) · [Camera and scoring guide](../RIDE.md)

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
