# Canyon zoom

A web page that flies into a carved picture of a canyon. As you scroll, the picture opens layer by layer into a canyon built from stacked paper sheets, which slowly turns into real rock. The sun goes down on the way to a giant stone ring, and a doorway into the night opens inside it. Behind it: paper islands floating over a mirror lake, a ringed planet, glowing jellyfish, lotus flowers that open as you come near, and a whale full of stars that jumps out of the lake and swims over you. The carving hangs in the middle of it. Flying into it starts the next round.

There are four rounds, then they repeat: the first one, winter with snow, green with petals and two whales, and red with sparks and three whales.

Everything answers to a tap or click: flowers and jellyfish light up and play a note, the whale sings, water makes rings, and paper butterflies fly up from the rock.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves. `RING` is where day turns into night and `END` is where the ride loops; `sound.js` uses the same two numbers, so change both. `ROUNDS` sets the colours, the number of whales and what falls from the sky in each round. `touch` decides what a tap does. The sheets' colours are in the `vL.z>2.25` part of `rockFS`. Where they give way to rock is baked into `canyon.json`.
- `night.js`: the night world. `ISLES` places the islands, `FALLS` the waterfalls, `path` is the way the camera flies, and `WAY` is where the whale swims. `BREACH` is the moment it breaks the surface. `POD` places the extra whales.
- `sound.js`: the sound, off until someone taps the button. `mix` sets how loud each sound is along the ride. `note`, `splash` and `whale` are the sounds that play once.
- `data/river`, `lake`, `falls`, `wind`, `birds`, `paper`, `chimes` (`.mp3`): the looping sounds
- `data/whale.mp3`: the whale's song
- `data/music.mp3`: the soft guitar music
- `data/L0.webp` to `L4.webp`: the picture, cut into depth layers
- `data/canyon.json`, `scene.json`: the 3D canyon, with its light already baked in
- `data/night.json`: the shapes of the islands and the whale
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
- Glass chimes: Glass Wind Chimes Jangling in a Soft Breeze, bassimat (867567)
- Whale: LowWhalesong, RebekahDay (171945), a voice slowed down to sound like a whale
- Music: Ambient Meditative Guitar Glowin Soundscape, bassimat (880102)
