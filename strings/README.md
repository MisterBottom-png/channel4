# Strings

A 3D art piece for the browser. A big white hand holds a small figure by forty
strings. You move the big hand with your own, through the camera or with touch
or mouse. The figure wakes up, and how you treat it decides the ending. It
remembers how you treated it the next time.

It stands on its own and has no link to the Channel 4 game.

## Run it

**As one file.** `npm run build` makes `dist/Strings.html`, about 17 MB. Open it
with a double click in Chrome or Edge. Everything is inside: it needs no server
and no internet, and the camera works.

**To work on it.** From this folder:

    npm start

Then open <http://localhost:8000>. There is no build step. Browsers allow the
camera only on `localhost`, `https` or a file opened from disk.

## Controls

| | |
|---|---|
| Camera | Hold one hand up, fingers to the ceiling. Move, lean and turn it. Curl a finger, or lower it, to pull its strings. Raise a finger to lift them. |
| Mouse or touch | Drag the palm to move, the wrist to turn and tilt. Hold a finger button, or drag a finger down or up. |
| Keys | 1 to 5 for the fingers, space for all of them |

Every pulled finger plays a note. Once the figure is awake, the big hand puts it
on its feet and you work it like a string puppet:

| The big hand | The figure |
|---|---|
| Sideways | steps along |
| Up, down | is lifted off the floor, crouches |
| Turn, tilt | turns round, bows or leans back |
| Thumb | lifts its left arm |
| Index, middle finger | left knee, left foot. Both together: a kick |
| Ring, little finger | the same on the right |

Then it plays short tunes and waits for you to pull the same fingers.

There are almost no words on screen: a moving ring or a drawn hand shows what to
do. The buttons in the corner step back when nobody moves.

## Puppet mode

Press "String puppet" on the start screen, or open the page with `#puppet` at
the end. The figure faces you, with no story and no ending. He is a real string
puppet: nine strings hold him, his body and head are hard blocks, his arms and
legs hang loose, he has weight, and he does nothing by himself.

| Your hand | The puppet |
|---|---|
| Thumb, little finger | the arm on that side |
| Index, ring finger | the leg on that side |
| Middle finger | lets his head and shoulders down: he bows |
| Sideways, up | trails along, hangs and swings in the air |
| Down | his knees give way and the strings go loose |
| Turn | turns with your hand |
| Rock from side to side, or index and ring finger in turn | walks |

Close a finger, lower it, or raise it at its knuckle: all three pull its string.
Raising the middle finger lifts his head a little instead of letting it down.

It works like a mirror, with either hand. Without a camera it works with mouse,
touch and keys. Press Esc or the cross to leave.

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
- `src/front.js`: puppet mode: its strings, and which hand is up. What the puppet
  is made of is `WOODEN` in `src/settings.js`.
- `src/dance.js`: the figure on its feet, in the story. `src/duet.js`: the tunes.
- `src/view.js`: where the view stands in each part of the story.
- `src/files.js`: where the files are. `tools/build_one_file.mjs`: the one-file version.
- `src/guide.js`: shows what to do without words. `src/gallery.js`: gallery mode.
- `src/camera.js`, `tracker.js`, `reader.js`, `handpose.js`: from the camera to a
  hand pose. `tools/reader/`: how the reader was filmed and trained.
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
- Set to real hands with [HaGRID](https://github.com/hukenovs/hagrid) by
  A. Kapitanov, A. Makhlyarchuk and K. Kvanchiani, CC BY-SA 4.0. `tests/people.json`
  holds hand points from it, under the same licence.
