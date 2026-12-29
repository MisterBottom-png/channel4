# Release scope

The release was closed while the three-browser timing trial was running. The application and timing harness were unchanged after the full trial began. The earlier audio analysis studies stay identified with their measured source versions.

The plan originally included another cold import of the entire 98-recording comparison and six meter examples. At release close, we used a source and compiled-code check in place of that additional run. Consequently there is **no claim of a second full corpus replication** for this presentation change. The fresh browser timing comparison does cover the six bundled songs, with a different measurement process for the clock.

The [comparison](bundle.mjs) verifies hashes for the complete historical benchmark inputs and unchanged source files. It checks the entire decoder and file import source up to the playback class. It builds both browser benchmark entry points with minification disabled to keep generated identifiers readable. The only difference is the location of one 564-byte block containing a constant, mathematical helpers and a seeded random-stream factory. The new clock also imports the clamp function. Moving that exact block to the beginning makes the two generated JavaScript files identical, including worker code. This check covers the local analyzer and simulation. The playback API, sync panel and menus have changed and need separate tests.

The full cold comparison remains available in [equivalence.mjs](equivalence.mjs). With the old benchmark results in a separate directory and matching fresh results prepared with the new benchmark, run the following command. Filenames after the new prefix must match the keys listed in the script. The old directory is optional for the 21 project recordings and their quick scans.

```sh
node scripts/research/output/sync/equivalence.mjs ../runs/current- ../checks.json ../runs/measured
```

The timing test uses an independent software audio consumer. It shares CPU time with the operating system and release packaging on one host. The record includes all measured scheduling stalls, dropouts, clock-span errors and missing test signals. The measurements do not certify a particular graphics device or physical speaker.
