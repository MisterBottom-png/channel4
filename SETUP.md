# Sundrift 3.3 · From the menu to the water

[Play online](https://sundrift.vitautas.eu/) · [All controls](README.md) · [Living coasts](COASTS.md) · [Timing](TIMING.md)

Select **Start ride**, choose a rider and a song together, then select **Ride**. The first visit starts with Sol and Afterglow. Press Enter twice on a later visit to ride again with the saved choices.

## Music library

![Ride setup with Music library below the song and Ride underneath](reports/setup/setup33.webp)

Choose **Music library** under the current song or press **L**. Select a cover to use it immediately. **Load your music** opens your device’s file picker. On the hosted game, **Save offline** keeps all six bundled songs on the device. Escape closes the library.

![Landscape phone library showing song durations and a check on the selected track](reports/setup/library33.webp)

The comparison images below document the 2.3 menu update. For current controls, liftoff and scoring, see the [riding guide](RIDE.md).

## Desktop

| Before · 2.2 | After · 2.3 |
| --- | --- |
| ![Old menu with a library, rider and song controls](reports/setup/before-desktop-home.webp) | ![The two-button main menu](reports/setup/after-desktop-home.webp) |
| ![Old Riders showroom](reports/setup/before-desktop-setup.webp) | ![Ride setup with rider cards and a song](reports/setup/after-desktop-setup.webp) |
| ![Previous Settings](reports/setup/before-desktop-settings.webp) | ![Settings including How to play and Audio sync](reports/setup/after-desktop-settings.webp) |

## Phone portrait

| 2.2 · Menu | 2.3 · Menu | 2.2 · Riders | 2.3 · Setup |
| --- | --- | --- | --- |
| ![Old phone menu](reports/setup/before-phone-home.webp) | ![New phone menu](reports/setup/after-phone-home.webp) | ![Old phone showroom](reports/setup/before-phone-setup.webp) | ![New phone setup](reports/setup/after-phone-setup.webp) |

| 2.2 · Settings | 2.3 · Settings | 2.3 · Preparing the ride |
| --- | --- | --- |
| ![Old Settings](reports/setup/before-phone-settings.webp) | ![New Settings](reports/setup/after-phone-settings.webp) | ![Song and loading progress](reports/setup/after-phone-loading.webp) |

## Preparing a ride

![The new loading screen with the chosen song and rider](reports/setup/after-desktop-loading.webp)

- The title screen has two actions. The sound and fullscreen controls stay in the corner where supported. How to play and Audio sync both return to Settings. Motion and flash reduction has one switch.
- Setup reuses the 3D showroom. The three cards, swipe and 1–3 take effect immediately. Press **B** for a trick. Left and right change the song when a song control has focus. Elsewhere in Setup they change the rider. Tab visits each control. Back keeps the choices.
- The six bundled songs use their measured BPM and in-game cover photos before analysis. Their background uses the same scene photo behind a live 3D rider. A new local file has neutral artwork until the first course is ready. Its chart supplies the tempo summary, world palette and wave shapes afterwards. A passage with no trustworthy pulse can report free timing.
- The cover plays audio directly. If the selected course already exists, the preview can also show the reference rider. Choosing another song, opening the library, leaving Setup or pressing Ride stops the preview. The preview earns no points.
- Choose **Music library** or press **L** to open the library. It contains **Load your music** and, on the website, **Save offline**. Drop a file on the menu or Setup to open it directly. The browser decodes the file for playback and checks its length. Saved preferences contain the rider and the bundled song index. They never contain the imported song’s title or audio.
- On the first **Ride**, the loading screen follows opening the song, finding rhythm and preparing the course. Progress reflects stages and completed analysis windows. It is an estimate, with no artificial delay. **Back** cancels the request. A cancelled worker cannot start playback. Replay and Restart reuse the completed course.
- Gameplay, score keys, landing rules, audio sync and the generated world use the same code as 2.2. The game still uses the full-song preflight. It handles missing neural support automatically.

## More layouts

| 844 × 390 | 1024 × 430 |
| --- | --- |
| ![Landscape menu](reports/setup/after-landscape-home.webp) | ![Short desktop menu](reports/setup/after-short-home.webp) |
| ![Landscape setup](reports/setup/after-landscape-setup.webp) | ![Short desktop setup](reports/setup/after-short-setup.webp) |
| ![Landscape Settings](reports/setup/after-landscape-settings.webp) | ![Short desktop Settings](reports/setup/after-short-settings.webp) |

## Developer checks

Press **D** in Setup to inspect the selected song. This developer shortcut builds the same verified course and returns to Setup on Escape. Analysis options have no buttons in the game. The command-line benchmark still supports the spectral path with `--quick`. The maintained capture, timing and controls scripts prepare a course before taking control of the audio clock.

The release was exercised with Chromium 156 on Linux using software WebGL. The screenshots use 1440 × 900 and 390 × 844 plus the two shorter landscape views above. The phone views use simulated dimensions. No physical phone or hardware frame-rate measurement was available.

The offline website check rejected a damaged initial install, saved all 33 resources, then reopened on a fresh page with the local server stopped. It prepared a different bundled song and a new local recording, completed a ride, opened review and removed the saved copy. The local recording never entered the offline cache.
