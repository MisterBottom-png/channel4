# Strings: design

Date: 2026-12-22
Status: approved

## What it is

A web art piece in 3D. A big white hand on a black stand holds a small white
human figure by about 40 thin strings. The visitor moves the big hand with
their own hand. At first the figure is limp. As they play, it wakes up and
starts to pull back. How they treat it decides how it ends.

It is separate from the Channel 4 game. It shares the repository only.

It works if:

- a visitor understands that their hand moves the big hand within a few
  seconds, with no instructions beyond the start screen;
- the figure feels like it has weight;
- the moment it starts moving by itself is clearly noticed;
- both endings can be reached, and each feels like a result of what the
  visitor did.

## What happens

The numbers below are starting values. They live in one settings file and
will be tuned by playing.

| Stage | What the visitor sees | What moves it on |
|---|---|---|
| Start | The still sculpture in black, with two buttons | A button is pressed |
| Hanging | The figure is limp and only swings | Hand movement fills a "wake" value from 0 to 1. Hanging ends at 0.3 |
| Waking | It breathes and a hand closes. Its head follows the big hand, then also looks at the viewer. The orange glow rises with the wake value | Wake reaches 1, after about 20 seconds of active play in total |
| Dancing | The big hand rises and puts it on its feet. See "The dance" | Three tunes were played, or nobody plays along |
| Lifted | The strings take it up again, back to where it hung | After 3.6 seconds |
| Pulling back | It acts with purpose, one thing at a time: it looks at a string, reaches, grips it, hauls the big hand down, lets go and looks at the viewer. It also pushes with a leg, and pulls itself up with both arms | One of the two endings below |
| Set down | The hand lowers, the feet touch the floor, the strings fall off, it looks at the viewer, and it walks out of view with one look back | The walk ends |
| Broken | The last strings snap, and it falls limp to the floor | 4 seconds pass |
| Dark | Everything fades to black | 3 seconds pass, then back to Hanging |

Wake only grows while the hand moves. It never falls during a run.

If a finger is pulling one of its limbs, that limb is the one that fights back
next.

### How the ending is chosen

This happens only while the figure is pulling back.

- **Set down** happens when the hand is lowered until the feet touch the floor
  for 1.5 seconds, or when the hand stays calm for 8 seconds. A hand that has
  left the camera's view, or a visitor who has stopped touching the screen,
  counts as calm. This is how you "let go".
- **Broken** comes from force. Fast jerks and holding strings tight against
  the figure's pull fill a "strain" value. Calm movement lets it drop. Each
  time strain fills up, the tightest string snaps and strain drops by half.
  When 28 of the 40 strings are gone, the rest snap together.
- Strings that have snapped stay snapped. The visitor can still turn gentle
  after some have gone and reach the "Set down" ending.
- If both would happen at the same moment, "Set down" wins.

### What it remembers

A value called trust goes from -1 to 1 and starts at 0. Breaking the figure
sets it to -0.5, and to -1 the second time. Each gentle ending adds 0.6. It is
kept in the visitor's own browser, or until the page closes when that is not
allowed.

| Trust | What changes |
|---|---|
| Low | Up to 12 strings are still torn. It wakes later, breathes faster, looks at the viewer only briefly, and curls up when the hand moves fast or comes close. The glow is dark red |
| High | It wakes sooner, looks at the viewer early and for longer, does not startle, and needs less stillness to trust the hand. The glow is golden |

### What it notices

- Awake, its head follows the finger that pulls, or else the big hand. Then it
  looks at the viewer, a little to the side their hand is on.
- When the hand holds still while it fights, it stops, holds out a hand and
  looks at the viewer.
- After 8 and 18 snapped strings it stops, lifts both hands and looks at the
  viewer. The visitor can still turn gentle.

## Controls

The start screen has two buttons, "Camera" and "Mouse" (or "Touch"), a small one
for the gallery, and one line saying that the camera picture stays on this
device. During play there are no words. Touch and mouse get a small row at the
bottom: five buttons shaped like fingers, a fist for all of them, and a turn
slider. Two small round buttons switch camera and sound. They fade back after 3
seconds without a mouse move or touch.

**What to do is shown, not written.** For touch, a ring moves on the big hand:
first across the palm, then down a finger, then along the wrist. For the camera,
a faint drawn hand asks for a raised hand, then curls a finger. Each part goes
once it was done, or after three showings. Screen readers still get the words.
Only problems are written on screen, such as a refused camera.

Both ways of playing produce the same data, so the rest of the piece does not
know which is in use:

```
HandPose {
  x, y      -1 to 1, position
  tilt      -1 to 1, roll of the hand
  turn      -1 to 1, how far the hand is turned around the post
  curls     five numbers, 0 straight to 1 curled, thumb first
  present   true when a hand is seen or a pointer is down
}
```

**Camera.** MediaPipe Hand Landmarker finds 21 points on one hand, left or
right. The view is mirrored, so moving right moves the big hand right.
Distance from the camera is ignored, because one camera judges it badly.
Place and lean are read from where the points are in the picture. Bends and turn
come from three very small trained nets that judge together (`reader.js`). They
learned from about 80,000 pictures of our own 3D hand in random poses from all sides,
where the right answers are known (`tools/reader/`). Rules by hand were not good
enough: sideways, fingers hide each other, and the turn used to flip.

**Judge by real hands.** The drawn hand alone misled us: tuned on it, a closed
ring finger of real people did not pull fully in half of all cases. So the scale
is now set by 6,400 webcam pictures of 3,100 people (HaGRID), tuned on half of
them and checked on the other half. The nets count 60 percent, the distance from
fingertip to wrist 40. Of the people not used for tuning:

| | thumb | index | middle | ring | little |
|---|---|---|---|---|---|
| closed, but did not pull fully, before | 15% | 3% | 6% | 50% | 24% |
| now | 3% | 2% | 3% | 4% | 5% |
| open, but pulled, now | 2% | 2% | 0% | 0% | 1% |

Smoothing was set on 15,000 pictures from videos of real people signing (NSL23).
Photos with exactly known joints (FreiHAND, research only, nothing of it is in
this project) confirmed it, in every view. When the drawn hand and real hands
disagree, real hands win.


- It works from the front, with palm or back to the camera, and turned fully
  sideways. In puppet mode the figure turns as far as the hand.
- A finger takes its neighbours along, whether one wants it or not. That part is
  taken off, except in a closing fist.
- **Fingers up and down.** A finger that goes up at its knuckle lifts its string,
  counted from how this visitor holds a loose hand. The angle between finger and
  palm shows it best. While the hand turns no finger lifts, because heights then
  change by themselves. On real photos this measure is much weaker than closing. A finger
  that goes down counts as closing: seen from the front, the tracker draws a
  straight lowered finger like a half closed one, so the two cannot be told apart.
- Measured on our filmed 3D hand from 8 sides that were not used for tuning: down
  was read right in 29 of 40 cases, up in 14 of 40. Up is not seen when the open
  palm looks straight at the camera, because the finger then moves away from it.
- Known limit: fully sideways, middle, ring and little finger cannot always be
  told apart, because the camera does not see them.

**Touch or mouse.** Drag the palm or empty space to move the hand. Drag the
wrist sideways to turn it, up or down to tilt it. The slider, the scroll wheel
and a two-finger twist also turn it. Hold a finger button to curl that finger,
or slide across the buttons to gather several. "All" curls all five. Dragging
a finger of the hand down works too, and dragging it up raises it. Fingers straighten when released. Keys 1
to 5 and space do the same as the buttons.

**How the big hand answers.** The wrist stays fixed to the stand, as in the
reference pictures. Up and down makes the post longer or shorter. Left and
right turns the hand around the post and leans the post a little, so that the hand
clearly goes that way. A separate turn goes up to 65 degrees each way. Tilt rolls it. Curling a finger takes in its strings and
lifts what hangs from them. Movement is smoothed, and its speed is
capped so bad tracking cannot fling the figure.

## The dance

There was too little to do, so the middle of the piece is something to play with.

- **A string puppet.** On its feet it answers every move of the big hand:
  stepping, lifting, crouching, turning, bowing, and each finger moves a limb.
  It is placed by hand and not by physics, so it answers at once and does not
  shake.
- **An instrument.** From the first second every pulled finger plays a note, A C
  D E G from thumb to little finger. Quicker is louder and brighter. While it
  dances there is a slow beat and a bass, which grow with what they do together.
- **Tunes.** After 10 to 20 seconds of free play it pulls one finger of the big
  hand itself, then two, then three. Each time it waits for the same fingers, in
  any order. A ring marks the next one. Answered, it leaps and spins. Not
  answered, it plays the tune once more, and if there was never an answer it
  stops asking.
- **Then the strings take it up again.** That is why it fights.

The view moves too: nearer when it wakes, wide for the dance, low for the
fight, down to the floor when it breaks, far back when it walks away. With
reduced motion it only changes between two still views.

## Puppet mode

Only the playing, without the story. The view is from the front, the stand is
gone, and the big hand floats above with its fingers toward the viewer.

- **A real string puppet.** Physics alone moves him, nothing is posed. He has no
  will: he does not look around, step or breathe by himself.
- **Nine strings,** as on a real one: two to the head, two to the shoulders, one
  to the lower back, one to each hand and knee. The palm holds head, shoulders
  and back, so he hangs from it, turns with it and leans with it.
- **One finger, one part.** Thumb and little finger pull the arms, index and ring
  finger the knees. The middle finger lets out the strings of head and
  shoulders: he bows. Half a curl lifts half way. A finger that goes up lifts
  too, straight on the big hand.
- **Weight** (`WOODEN` in `settings.js`). Next to that hand he is small, so he
  falls and swings nearly four times as strongly as the figure of the story. His
  joints are loose and his feet heavy. Let down, his knees give way and strings
  go loose. Arms, legs and body do not go through each other.
- **Two blocks.** Belly and chest are one hard block with one joint at the waist,
  which bends about 20 degrees. Neck and head are another. Waist and neck rub a
  little, elbows and knees are hinges, and arms and legs hang loose. He bows from
  the hips with a straight back. The figure of the story stays soft, as a person.
- **Walking** is up to the visitor: rock the hand, or curl index and ring finger
  in turn. A foot that lands knocks on the floor, louder when it lands harder.
- Shoulders are ball joints with a round opening. Three separate angles, as in
  the story, tip over when an arm points straight up and threw it about.
- **A mirror.** The visitor's thumb and the big hand's thumb are on the same
  side of the picture. For that the finished picture is flipped for a right
  hand. If the other hand comes up for 1.5 seconds, it changes in a short dark
  moment. Without a camera it is a right hand.
- The glow and the beat follow how lively he is. The memory is not touched.

## Gallery mode

For a room with a big screen. One press starts it, full screen where allowed.

| State | What happens |
|---|---|
| Waiting | Low light. The big hand drifts a little, the figure never wakes. The drawn hand invites |
| Visit | Begins when a hand is seen for 0.6 seconds. The light comes up and the story runs as always |
| Leaving | No hand for 10 seconds before the fight: it fades out and starts over |

- While it fights, a lowered hand still means letting go, so that ending plays.
- It remembers a visitor who stays for another round, and forgets them when they
  leave. The memory of normal play is not touched.
- If the camera is lost, it tries again every 10 seconds, without a word.
- Without a camera, visitors use touch.

## Look

- Matte white hand and figure. The figure is a smooth, plain mannequin with no
  face details or anatomy, lying on its back in the air as in the pictures.
- Black post and open, angled base on a dark, polished wooden table that mirrors
  the scene softly.
- One soft key light with shadows. Creases are darker, and thin edges glow when
  the light is behind them. Strings shine when they are tight.
- The background goes from black to an orange glow low behind the stand, driven
  by the wake value. As it grows, so does a big soft shadow of hand and figure
  on the wall.
- A little dust in the light, a soft bleed around bright spots, darker corners
  and a trace of film grain.
- The camera drifts very slightly. This is off when the device asks for
  reduced motion.
- Works in wide and tall windows. In tall windows the view moves back so the
  whole sculpture fits.

## Sound

All sound is made in code with Web Audio, with no sound files. It starts from
the start button, because browsers require a press.

- The strings are worked out as real ones (`tones.js`): a pluck runs up and down
  the string and loses its high part first, on a wooden body. A pitch never
  slides, because that sounds like rubber. Harder is louder and clearer. The
  same string plucked again stops and starts anew.
- A low tone throughout, which gets slightly warmer with wake.
- Dry wood creaks when the pull changes. Tight strings sing very quietly, as if
  stroked with a bow: tighter is clearer, never higher.
- Under the dance and in puppet mode: a deep drum, a bass string and long soft
  tones.
- Breathing, from the Waking stage on, in time with the chest that moves. It
  speeds up with strain.
- A short dry snap for each broken string, and a thud when the figure falls.
- When it is set free: a soft tick for each string that lets go, then its steps.
- Silence at the end.
- A small button switches the sound off and on. It stops while the tab is hidden.

## How it is built

Plain JavaScript modules, with no build step, using Three.js for drawing.

```
strings/
  index.html
  src/
    main.js       starts everything and runs the frame loop
    settings.js   every number that needs tuning
    camera.js     the camera: start, stop, messages
    tracker.js    finds the hand, in a worker
    handpose.js   21 points -> HandPose, and who leads: camera or touch
    reader.js     the trained nets: bends and directions (reader-data.js: their numbers)
    pointer.js    touch and mouse -> HandPose
    controls.js   finger buttons, turn slider and keys
    handmath.js   HandPose -> big hand, post and string tie points
    hand.js       hand math -> the hand's skin
    strings.js    which point of the figure hangs from which point of the hand
    puppet.js     physics of the figure and strings
    figure.js     body parts -> the figure's skin
    math.js       small vector and rotation helpers
    story.js      stages, wake, strain and endings
    moves.js      what the figure does by itself, standing up and walking
    ropes.js      strings after they are cut
    mind.js       where the figure looks, and fear
    bond.js       what it remembers from one time to the next
    play.js       joins hand, puppet and story into one step
    shown.js      blends steps, so movement is even on any screen
    front.js      puppet mode: its strings, and which hand is up
    dance.js      the figure on its feet
    duet.js       the tunes: whose turn it is
    view.js       where the view stands in each part
    guide.js      the ring and the drawn hand that show what to do
    gallery.js    gallery mode: who is there, full screen
    look.js       lights, glow, floor and view
    finish.js     bleed of light, corners, film grain
    tones.js      the sounds themselves: strings, wood, the room
    sound.js      plays them
    pixels.js     the raw camera picture, turned into colours
  models/         hand.json, figure.json (glTF), rig.json (joints and tie points)
  vendor/         MediaPipe files and hand model
  tools/          script that makes the two models
  tests/
```

Each frame goes in one direction:

```
camera or pointer -> play (hand -> puppet -> story) -> figure, look, sound
```

`story.js` sends its wishes for the figure (how awake, which movement) to
`puppet.js` for the next frame. `puppet.js` and `story.js` do not use Three.js
or the page, so they can be tested alone.

### Physics

A small solver written for this piece: 17 solid body parts joined at the
joints, with limits on how each joint bends. The floor and the post are solid.
Body parts do not collide with each other. Strings are links that can go slack but
cannot stretch. The solver runs at a fixed rate, separate from the drawing
rate.

This is chosen over a general physics library because the piece needs exact
string tightness for the story and sound, bend limits on every joint, and an
easy way to cut strings. It needs little else that a library offers.

The figure "wakes" through muscles: each joint is pulled toward a target pose
with a strength that comes from the wake value. At strength 0 it is limp.
Standing up and walking away are set movements that replace the physics for that
part. In the walk the hips glide forward at a steady speed. Each foot is
planted, rolls from heel to toe, lifts and swings to its next place, and the legs
bend to reach their feet.

Everything it does by itself starts and stops slowly, with no trembling. The
physics runs in fixed steps, and each picture is a blend of the last two steps,
so movement looks even on any screen.

### Models

Both models come from the MakeHuman base body, whose data is released under
CC0 (free for any use). The script in `tools/` poses it, smooths away fine
detail, cuts off a larger, denser hand and forearm, and saves two glTF files.
The finished files are committed. The MakeHuman program code, which has a
different license, is not used or copied.

If the hand looks poor at large size, the fallback is the MIT-licensed
`generic-hand` model from the WebXR Input Profiles project.

## Privacy

The camera picture is read in the browser. It is never saved, sent or shown.
A small drawing of dots and lines shows where the hand is. The MediaPipe
library tries to send usage reports to Google, so it runs in a worker that can
load only this page's own files.
The camera starts only after its button is pressed, and stops when it is
turned off or the page closes. How the figure was last treated is one small
number in the visitor's own browser. It is never sent.

## When something goes wrong

| Problem | What happens |
|---|---|
| Camera refused, missing or not allowed here | A short message, then touch or mouse |
| Allowing the camera reloads the page | The start screen shows again, and the next press works |
| Hand lost from view | The big hand holds for half a second, then eases to rest |
| Touch used while the camera is on | Touch takes over until 2 seconds after release |
| Tracking files fail to load | Same as camera refused |
| The host keeps the tracking files back (public links) | The camera is not offered |
| Long play | Memory stays level: camera pictures are copied, not drawn (drawing them fills the memory in some browsers), and every sound goes away at its end |
| A mistake in the code | Shown in the console; the picture goes on |
| Tab hidden | Physics, story and sound pause |
| Physics gives a bad number | The figure resets to its hanging pose |
| 3D drawing not available | A plain message says the browser cannot show it |
| Slow device | Shadows and mirror get simpler first, then the bleed of light goes, then the mirror, then resolution. Below that it plays slower, but never stops |

## Testing

- **Automatic tests** with Node's built-in test runner: strings never stretch
  beyond a small limit, a limp figure comes to rest, cut strings stop pulling,
  wake grows only with movement, both endings are reachable, gentle play after
  some snaps still ends in "Set down", and hand points turn into the right
  curls and position.
- **Browser tests** with Playwright: play both endings with scripted input,
  check the camera-refused path, and take pictures of each stage in wide and
  tall windows to compare with the reference pictures.
- **Camera test** with a recorded or still hand image fed in as a fake camera.
- **By a person**: how it feels with a real hand and camera. This cannot be
  tested automatically and is needed before it is called finished.

Speed goal: 60 frames a second on an ordinary laptop, 30 on a recent phone.

## Where it is opened

It is published as a private claude.ai page that only its owner can see until
they share it. It also runs from any plain web server.

The camera does not work inside the Claude phone app, so touch is used there.

## Not included

VR headsets, two hands at once, several visitors at once,
recording or sharing a video, and any link to the Channel 4 game.
