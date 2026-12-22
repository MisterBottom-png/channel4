# Strings: build plan

Date: 2026-12-22
Spec: [Strings: design](../specs/2026-12-22-strings-design.md)
Status: steps 1 to 4 built, waiting for the first look

Each step ends with passing tests and its own commit. Logic is written test
first. Everything goes in `strings/`, and no Channel 4 file changes.

## Fixed choices

| Part | Choice |
|---|---|
| Drawing | Three.js 0.187.0, from the jsDelivr CDN |
| Hand tracking | `@mediapipe/tasks-vision` 1.2.3 and `hand_landmarker.task`, kept in `strings/vendor/` with their license files |
| Models | MakeHuman `base.obj`, `default.mhskel`, `default_weights.mhw` and two adult body shape files (CC0), from commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` |
| Model script | Python 3 with numpy |
| Tests | `node --test`, and the installed Playwright |

The versions are a few weeks old on purpose, not the newest. The tracking files
come to about 22 MB. They load only after "Use my camera" is pressed.

## What passes between the parts

```
HandPose     { x, y, tilt, curls[5], present }
HandState    { anchors[40] {x,y,z}, speed, jerk }      hand.js -> puppet, story
PuppetState  { points, tension[40], cut[40], feetDown } puppet.js -> story, figure, sound
StoryState   { stage, wake, strain, move, cutNext }    story.js -> puppet, look, sound
```

`hand.js` keeps its math separate from its drawing, so that the math can be
tested without a browser.

## Steps

### 1. Models

- `tools/build_models.py` takes the folder with the MakeHuman files, keeps only
  the `body` faces, and removes face detail and anatomy.
- It writes `figure.glb` (whole body, about 20 joints) and `hand.glb` (left
  hand and forearm, closed at the cut, made denser and smoothed). The source
  hand has only about 1,600 points, so it needs this.
- **Check:** joint names and point weights are valid, there are no holes at the
  cut, and each file is under 3 MB. Pictures of both from four sides.
- **Decision point:** if the hand looks poor up close, switch to the WebXR hand
  named in the spec.

### 2. Still scene

- `index.html`, `look.js`, `settings.js`, and a first `main.js`: hand, post,
  base, figure in its hanging pose, 40 strings, light, shadows and glow.
- **Check:** pictures at wake 0 and wake 1, in wide and tall windows, next to
  the two reference pictures. No errors in the browser console.

### 3. Physics

- `puppet.js`: points, links, joint limits, strings that can go slack, cutting,
  the floor, and muscles that pull toward a target pose.
- `figure.js`: moves the skin to follow the points.
- **Tests:** strings stretch less than 2%, a limp figure settles within 5
  seconds, a cut string has no pull, joints stay in their limits, a bad number
  causes a reset, and the same input always gives the same result.

### 4. Touch, mouse and the big hand

- `pointer.js` and `hand.js`: moving, tilting and curling, smoothing, the speed
  cap, the post that changes length, and the string tie points.
- **Tests:** each input gives the right HandPose, and wild input stays under the
  speed cap. In the browser, a finger drag lifts the right strings.

**First look:** publish a private page here. The figure is limp and you can
swing it. Movement and weight get fixed now, before the story depends on them.

### 5. Story

- `story.js`: stages, wake, strain, string snaps, both endings and the restart.
- Movements in `puppet.js`: twitch, head turn, pull back, set down, walk away.
- **Tests:** wake grows only with movement and never falls, 8 calm seconds or
  1.5 seconds with feet down gives "Set down", force gives "Broken", turning
  gentle after some snaps still gives "Set down", and "Set down" wins a tie.

### 6. Sound

- `sound.js`: low tone, creaks, breathing, snaps, and the sound button.
- **Tests:** sound starts only after a press, one snap plays per cut string, and
  sound stops when the tab is hidden. A short recording is checked for
  silence and for clipping.

### 7. Camera

- `camera.js`: finds the hand and turns its 21 points into a HandPose. Add the
  start screen, the camera button and the messages for when it fails.
- **Tests:** saved points for an open hand, a fist and each single curled
  finger, for left and right hands. In the browser, a fake camera showing a
  hand picture moves the big hand. A refused camera leads to touch.

### 8. Finish

- Slow-device steps, reduced motion, tab pause, and the message for browsers
  without 3D.
- Play both endings from start to finish in the browser and compare each stage
  with the spec. Measure the frame rate.
- `strings/README.md`: how to run it, how to test it, and credits.
- Publish the full version to the same private page, with the camera allowed.
- Store the models in a file type that also loads for visitors on a public link.
  The host does not give those visitors `.glb` files.

**Second look:** you play it with your real hand. Then the numbers in
`settings.js` are tuned from what you say.

## How tests are run

- Logic tests use simulated time, so a 45-second scene takes well under a
  second. Test files run side by side.
- Browser tests are split by topic: look, touch, story and camera. They run at
  the same time, as many as the machine can handle. A test-only setting starts
  the piece at a chosen stage. The two full play-throughs still run from the
  start.
- `python3 scripts/check_handoff.py` runs before every push, to show that the
  Channel 4 files are still fine.

## Main risks

| Risk | Answer |
|---|---|
| The big hand looks rough up close | Decided in step 1, with a second model ready |
| The figure shakes or looks like rubber | Physics is built and tested alone in step 3 and tried by you after step 4 |
| Walking looks clumsy | The hips are guided along a path. If it still looks poor, the light fades sooner, so it walks into the dark |
| Real hands track worse than test pictures | Smoothing and the speed cap, then tuning at the second look |
| This machine has no graphics card | Frame rates measured here will be low, so real speed is judged on your device |
