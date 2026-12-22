# Tippy Island

A small 3D toy island in the sky that tips towards heavy things. It is a web
page for phone and computer. It has nothing to do with the Channel 4 game in
the rest of this repository.

**Now: step 5 of 6, "Sound".** 6 things, 7 powers, 6 rules, glue that joins
things into lumps, the clay look, and a voice for every thing that its powers
change. There is no ice or sticker book yet.

```sh
npm install
npm run dev     # play it; also prints an address for a phone on the same Wi-Fi
npm test        # the automatic checks, no graphics needed
npm run build   # plain files in dist/, and one file: dist/tippy-island.html
```

Needs Node 22.18 or newer.

## Where things are

| Place | Job |
| --- | --- |
| `src/data/numbers.ts` | All numbers to tune |
| `src/data/things.ts`, `powers.ts` | The lists. A new thing or power is one entry (a thing also needs a recipe in `looks/shapes.ts` and a voice in `sound/voices.ts`) |
| `src/world/` | Where everything is, and what just happened |
| `src/physics/` | Our own physics: `step` `bump` `tilt` `glue` `grab` |
| `src/rules/` | `burn` `wet` `squash` `smash` `eat` `panic`, plus `lumps`, `walk`, `refill` and `powers` |
| `src/looks/shapes.ts`, `clay.ts` | Recipes of balls and sticks, and what melts them into clay while the page loads |
| `src/looks/mainShader.ts` | The clay with its layers: soot, wet, slime, fire |
| `src/looks/cast.ts` | Draws each thing, with eyes, mouth, wings and glue strings |
| `src/looks/` (the rest) | `ground`, `sky`, `light`, `flames`, `water`, `puffs`, the camera (`view`), and `slow` for slow phones |
| `src/sound/voices.ts`, `effects.ts` | Recipes for voices and for all other sounds. No sound files |
| `src/sound/ears.ts` | Watches the game and decides what there is to hear |
| `src/sound/mixer.ts` | Plays it: at most 12 sounds, powers that bend a voice, a limiter |
| `src/ui/`, `src/input.ts` | Shelf, buttons, finger and mouse |

Physics and rules never look at the screen, so they can be tested alone. three.js is only
the base for drawing.

## Changed from the plan

- **The island is a bit harder to tip** (`TILT_CURVE` in `numbers.ts`). A giant
  cow at the edge still tips it all the way.
- Something that has just burnt does not catch fire from others while it is
  black, or two animals would light each other for ever.

Gaps the plan leaves open, filled in `numbers.ts` under "Step 3":

- Animals glued together pull across the line between them, so they spin. One
  animal alone in a lump leads it, and balances what it carries.
- In a lump, holding still gives you a part's newest power first. Hold on a
  little longer and you get the part itself.
- Hungry things never eat a part of their own lump.

And in step 4:

- Whatever is hungry gets a face, so a hungry rock, tree or house now stands
  upright and turns its mouth to where it hops.
- A slow phone first draws fewer pixels, then half the puffs, then no sun
  shadows (the soft round ones stay). Physics and rules never change.
- The strong blur for computers, which the plan calls optional, is not built.

And in step 5:

- Sounds are worked out by our own code (one for each picture, right after the
  page opens), and Web Audio plays them. Powers change how they are played, so
  a voice also changes in the middle of a word.
- Slow motion is a quarter of the speed, but sounds go to half (`SLOW_PITCH`).
  At a quarter a phone could no longer play a moo.
- Giant voices are also louder. What has no mouth whistles when it falls off.
- The Play button is here, because phones need a tap before any sound. The
  ghost hand that shows the first move is not built yet.

**Keep 30** and the numbers at the top are test tools.
