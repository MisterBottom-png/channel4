# Strings

A 3D art piece for the browser. A big white hand holds a small figure by forty
strings. You move the big hand with your own, through the camera or with touch
or mouse. The figure wakes up, and how you treat it decides the ending. It
remembers how you treated it the next time.

It stands on its own and has no link to the Channel 4 game.

## Run it

From this folder:

    npm start

Then open <http://localhost:8000>. There is no build step. Three.js is loaded
from a public server (jsDelivr), so you need to be online. Browsers allow the
camera only on `localhost` or `https`.

## Controls

| | |
|---|---|
| Camera | Hold one hand up, fingers to the ceiling. Move, lean and turn it. Curl a finger to pull its strings. |
| Mouse or touch | Drag the palm to move, the wrist to turn and tilt. Hold a finger button, or drag a finger down. |
| Keys | 1 to 5 for the fingers, space for all of them |

There are almost no words on screen: a moving ring or a drawn hand shows what to
do. The buttons in the corner step back when nobody moves.

## Gallery mode

Press "Gallery" on the start screen, or open the page with `#gallery` at the
end. It fills the screen and waits in low light. It begins when someone raises a
hand and starts over 10 seconds after they leave. Each visitor starts fresh. To
leave, press Esc, or move the mouse and press the cross. On a touch screen,
touch the top right corner first. Without a camera, visitors use touch.

Browsers start sound and full screen only after a press, so with `#gallery`
press any key once.

The camera picture is read on the device. It is never saved, sent or shown.

How you last treated the figure is kept in your own browser (`strings-bond` in
local storage) and goes nowhere else. Clear the site data to start fresh.

## Test it

    npm install
    npm test                         # logic, with simulated time
    npm run test:browser             # in a real browser, needs Playwright
    node tests/browser.cjs camera    # only the tests with "camera" in the name

Pictures from the browser tests land in `tests/pictures/`.

## Where things are

- `src/settings.js`: every number worth tuning.
- `src/play.js`: joins hand, figure, strings and story. No drawing.
- `src/bond.js`: what it remembers. `src/mind.js`: where it looks, and fear.
- `src/look.js`, `finish.js`: the scene, and the last touches on each picture.
- `src/guide.js`: shows what to do without words. `src/gallery.js`: gallery mode.
- `src/camera.js`, `tracker.js`, `handpose.js`: from the camera to a hand pose.
- `src/main.js`: starts everything and runs the frame loop.
- `models/`: made by `tools/build_models.py` from MakeHuman files. The first
  lines of that script say which files it needs.
- `vendor/`: the hand-tracking files. See the README there.

The design is in `../docs/superpowers/specs/2026-12-22-strings-design.md`.

## On a public claude.ai link

Visitors there do not get `vendor/hand_landmarker.task`, so the camera button is
hidden for them and they use touch or mouse.

## Credits

- Hand and figure: made from the MakeHuman base body, CC0.
- 3D drawing: [Three.js](https://threejs.org), MIT License.
- Hand tracking: MediaPipe by Google, Apache License 2.0 (`vendor/LICENSE.txt`).
