# Canyon zoom

A web page that flies into a carved picture of a canyon. As you scroll, the carving slowly turns into a real 3D canyon.

## Run it

From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection, because the 3D library (three.js) loads from a CDN.

## What is in here

- `index.html`: the page
- `main.js`: camera, drawing and shaders. `KEY` sets how fast the camera moves, and `uCarve` sets where carved turns into real.
- `data/L0.webp` to `L4.webp`: the picture, cut into depth layers
- `data/canyon.json`, `scene.json`: the 3D canyon, with its light already baked in
- the other files in `data/`: rock, sky, water and tree images

## Credits

Rock scans, rock textures, trees and sky: Poly Haven (CC0). Water ripples and 3D library: three.js (MIT).
