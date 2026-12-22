# Canyon zoom

A web page that flies into a carved picture of a canyon. As you scroll, the picture opens into a canyon built from stacked paper sheets, which slowly turns into real rock. It ends at a giant stone ring on a lake, shaped like the carving at the start.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves. The sheets' colours are in the `vL.z>2.25` part of `rockFS`. Where they give way to rock is baked into `canyon.json`.
- `data/L0.webp` to `L4.webp`: the picture, cut into depth layers
- `data/canyon.json`, `scene.json`: the 3D canyon, with its light already baked in
- `data/bed.png`: river depth and the direction the water flows
- the other files in `data/`: rock, pebble, sky, water and tree images

## Credits

Rock scans, rock and pebble textures, trees and sky: Poly Haven (CC0). Water ripples and 3D library: three.js (MIT).
