# Canyon zoom

A web page that flies into a carved picture of a canyon. As you scroll, the picture opens layer by layer into a canyon built from stacked paper sheets, which slowly turns into real rock. The sun goes down on the way to a giant stone ring, and a doorway into the night opens inside it. Behind it: paper islands floating over a mirror lake, a ringed planet, glowing jellyfish, lotus flowers that open as you come near, and a whale full of stars that jumps out of the lake and swims over you. The carving hangs in the middle of it. Flying into it starts the next round.

There are five rounds, each in another world, then they repeat:

1. **Sunset**: the one described above.
2. **Frozen**: ice runs down the canyon ahead of you. The river is solid, the waterfalls hang still, and a whale swims under the ice until it breaks through.
3. **Under the sea**: the water rises over your eyes and the whole canyon is drowned. Coral, kelp, shoals of fish, and three whales passing over you.
4. **Fire**: the paper burns, the river is lava, and a dragon comes out of it.
5. **Light**: everything is drawn in glowing lines, and the rings you fly through play a tune.

Everything answers to a tap or click: flowers and jellyfish light up and play a note, the whale sings, the dragon roars, water makes rings, ice cracks, and paper butterflies fly up from the rock.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves. `RING` is where day turns into night and `END` is where the ride loops; `sound.js` uses the same two numbers, so change both. `ROUNDS` lists the rounds: the name, the number of whales and what falls from the sky. Every shader is built once per round with `WORLD` set to its number (0 to 4); `mat` makes them and `warm` prepares the next round in advance. `touch` decides what a tap does. The sheets' colours are in the `vL.z>2.25` part of `rockFS`. Where they give way to rock is baked into `canyon.json`.
- `looks.js`: what the sky, air, rock and water look like in rounds 2 to 5
- `worlds.js`: the things that live there: icicles, fir trees, crystals, coral, kelp, fish, flames, lanterns, the dragon, the rings
- `night.js`: the night world. `ISLES` places the islands, `FALLS` the waterfalls, `path` is the way the camera flies, and `JUMP`, `SEA` and `COIL` are the ways of the whale, the whales under the sea and the dragon. `BREACH` is the moment it breaks the surface. `POD` places the extra whales.
- `sound.js`: the sound, off until someone taps the button. `mix` sets how loud each sound is along the ride. `note`, `splash`, `whale`, `crack` and `roar` are the sounds that play once.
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
