# Tippy Island

A small 3D toy island in the sky that tips towards heavy things. It is a web
page for phone and computer. It has nothing to do with the Channel 4 game in
the rest of this repository.

**Now: step 2 of 6, "Chaos".** 6 things, 6 powers and 6 rules, in plain
colours. There is no sticky power, clay look, sound or sticker book yet.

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
| `src/data/things.ts`, `powers.ts` | The lists. A new thing or power is one entry |
| `src/world/` | Where everything is, and what just happened |
| `src/physics/` | Our own physics: `step` `bump` `tilt` `grab` |
| `src/rules/` | `burn` `wet` `squash` `smash` `eat` `panic`, plus `walk`, `refill` and `powers` |
| `src/looks/` | Plain shapes, flames and drops, shaders and the camera |
| `src/ui/`, `src/input.ts` | Shelf, buttons, finger and mouse |

Physics and rules never look at the screen, so they can be tested alone. three.js is only
the base for drawing.

## Changed from the plan

- **The island is a bit harder to tip** (`TILT_CURVE` in `numbers.ts`). A giant
  cow at the edge still tips it all the way.
- Something that has just burnt does not catch fire from others while it is
  black, or two animals would light each other for ever.

**Keep 30** and the numbers at the top are test tools.
