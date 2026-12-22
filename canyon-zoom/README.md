# Canyon zoom

A web page that flies into a carved picture of a canyon. As you scroll, the picture opens into a canyon built from stacked paper sheets, which slowly turns into real rock. At the end of the lake you fly through a giant stone ring and come out at night, under northern lights, among paper lanterns. The carving hangs there like a moon. Flying into it starts the ride again, so it never ends.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves. `RING` is where day turns into night and `END` is where the ride loops; `sound.js` uses the same two numbers, so change both. The sheets' colours are in the `vL.z>2.25` part of `rockFS`. Where they give way to rock is baked into `canyon.json`.
- `sound.js`: the sound, off until someone taps the button. `mix` sets how loud each sound is along the ride.
- `data/river`, `lake`, `falls`, `wind`, `birds`, `paper` (`.mp3`): the nature recordings
- `data/music.mp3`: the soft guitar music
- `data/L0.webp` to `L4.webp`: the picture, cut into depth layers
- `data/canyon.json`, `scene.json`: the 3D canyon, with its light already baked in
- `data/bed.png`: river depth and the direction the water flows
- the other files in `data/`: rock, pebble, sky, water and tree images

## Credits

Rock scans, rock and pebble textures, trees and sky: Poly Haven (CC0). Water ripples and 3D library: three.js (MIT).

Sounds, all from Freesound (CC0), trimmed and looped:

- River: Ambiance_River_Flow_Medium_Loop_Stereo, Nox_Sound (479322)
- Waterfalls: Ambiance_Waterfall_Big_Skogafoss_Far_Loop_Stereo_02, Nox_Sound (690223)
- Lake: Water lapping at shore on McClintock Bay, SoundsLikeYukon (758708)
- Wind: Wind blowing into some cactus spine, Freesound 156414
- Birds: Isolated Swift Calls, Kinoton (478455)
- Paper: Paper Flutter, mickdow (320913)
- Music: Ambient Meditative Guitar Glowin Soundscape, bassimat (880102)
