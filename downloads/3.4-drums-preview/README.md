# Sundrift · Drum preview 3

[Play the Cloudflare preview](https://6113e161.sundrift-8fo.pages.dev/) · [Download the standalone game](https://raw.githubusercontent.com/MisterBottom-png/channel4/sundrift/downloads/3.4-drums-preview/Sundrift.html) · [Frozen detector](detector.json) · [Evaluation](../../reports/listening-3.4/GHOST.md)

Download **Sundrift.html** and open it in a browser with Web Audio and WebGL 2. The game already includes the detector and six original tracks. Local songs and exports stay on your device. Some managed browsers restrict local HTML or audio playback.

This snapshot includes the 8,568-byte frozen drum detector and the new instrument data in **Export JSON**. Choose **Start ride**, select a song, and press **D** to open the analysis map. You can also export from the ride review. The `analysis.instruments` field includes drum hits, instrument activity, confidence and timing. Tentative events are estimates. Vocal evidence always stays tentative.

## Rebuild

With Node.js 24 and the pinned dependencies, run the following from the repository root.

```sh
npm ci
npm run typecheck
npm run build:frozen
```

Open `dist-frozen/play.html` or serve the static files in `dist-frozen/`. The builder verifies the [frozen model and source digests](../../scripts/research/listening/ghost/NOMINATION.json) and checks that the build contains those exact weights. Use a fresh output directory for a second build, for example `npm run build:frozen -- ../drum-preview-copy`. The usual `npm run build` keeps the standard detector. Later simultaneous-hit experiments stay in the research folder.

## Files

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| Sundrift.html | 33,439,354 | `0aba7ee1bed19905079eac7620677b230738830f405f0360d270888437ddf71e` |
| detector.json | 8,568 | `c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38` |

The detector size includes the serialized envelope, checksum and newline. The packed binary inside is 6,358 bytes. Software and model notices are embedded in the game. [Training sources and terms](../../scripts/research/listening/ghost/PROTOCOL.md) are recorded separately. No training recordings are in the download.

## Known limitations

The frozen detector improved quiet snare matches and reduced errors on the 75 drumless recordings. It also missed some cymbals and simultaneous hits on historical tests. It can cost more CPU during analysis. This is a separate preview for comparison with the [3.3 release](../3.3/).
