# Blood beat pad

A sampler, step sequencer and live looper for the browser, written in [Blood](https://blood-lang.org/).
Hold a pad to record a sound, tap pads to play them, record a beat, layer mic loops, and save the
track as a WAV file. Voices can be auto-tuned and turned into a choir. It has held effects, note repeat,
four patterns, loop layers and sample chopping, modelled on what hardware samplers and loop stations
do, and a guided tour. It can fix a
messy beat, finish one from a few hits, and turn any ringing sound into an instrument. On phones a harder tap is louder, and several fingers can play at once.

## Run it

`web/` is the finished page. Serve it and open the address it prints:

```sh
python3 -m http.server -d web 8000   # then open http://localhost:8000
```

The mic needs `localhost` or an `https://` address.

## Change it

Install Blood 0.0.27 and `wasm-ld` (part of LLVM's `lld`), then run `./build.sh`. It checks, tests
and rebuilds `web/pad.wasm`.

| File | Holds |
|---|---|
| `src/engine.blood` | clock, pads, repeat, patterns, chopping, mic loops, echo, output |
| `src/fx.blood` | the six effects that work while held |
| `src/groove.blood` | fixing a messy beat, and writing hats, bass and a fill around a few hits |
| `src/drummers.blood` | 388 grooves and 110 fills by real drummers, made by `tools/drummers.py` |
| `src/tune.blood` | finds the note in any sound, so it can be played in tune |
| `src/pitch.blood` | changes pitch without changing length |
| `src/hear.blood` | finds the sung note and every wave in a recording |
| `src/scale.blood` | keys, scales, harmony and guessing the key |
| `src/choir.blood` | auto-tune, extra singers and the room they stand in |
| `src/kit.blood` | the starter drum sounds and beat |
| `src/ops.blood` | what each button and slider does; trimming a recording |
| `src/project.blood` | project files and the WAV writer |
| `src/view.blood` | the page's controls, as HTML |
| `src/main.blood` | the functions the browser calls |
| `web/feel.js` | how hard a tap was: touch pressure, the motion sensor, or fingertip size |
| `web/rig.js`, `web/app.js` | taps, mic, speakers and files, which browsers only give to JavaScript |

The page holds one copy of the engine, and the audio thread holds another. Every change goes to the
page's copy first and then to the audio thread as the same numbered op, so both stay equal.

## Thanks

The drummers come from the [Groove MIDI Dataset](https://magenta.tensorflow.org/datasets/groove) by Google LLC,
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shortened and rewritten for this program. Jon Gillick,
Adam Roberts, Jesse Engel, Douglas Eck and David Bamman, "Learning to Groove with Inverse Sequence Transformations",
ICML 2019.
