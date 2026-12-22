# Tippy Island

A small 3D toy island in the sky that tips towards heavy things. It is a web
page for phone and computer. It has nothing to do with the Channel 4 game in
the rest of this repository.

**Now: step 1 of 6, "Grey toy".** Physics, tipping, drag and throw, with plain
grey balls and blocks. There are no powers, rules, sound or stickers yet.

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
| `src/data/things.ts` | The list of things: weight, size, balls |
| `src/world/` | Where everything is, and what just happened |
| `src/physics/` | Our own physics: `step` `bump` `tilt` `grab` |
| `src/looks/` | Grey shapes, shaders and the camera |
| `src/ui/`, `src/input.ts` | Shelf, test buttons, finger and mouse |

Physics never looks at the screen, so it can be tested alone. three.js is only
the base for drawing.

## Only for step 1

- **Giant cow** is a ready-made thing. In step 2 it becomes cow + giant power.
- **Trees** are loose and stand up by themselves. In step 2 they are fixed to
  the ground until something smashes them.
- **Keep 30 things** and the numbers at the top are test tools.
