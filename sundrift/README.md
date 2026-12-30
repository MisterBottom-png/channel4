# Sundrift 3.4

**[Play online](https://sundrift.vitautas.eu/)** · [Download the standalone game](https://raw.githubusercontent.com/MisterBottom-png/channel4/main/sundrift/Sundrift.html) · [Hosted build](web/) · [Research archive](https://github.com/MisterBottom-png/channel4/tree/sundrift-research/reports/listening-3.4/response7/fifty/stopped)

Surf a course shaped by one song. Pick a rider, play any of the six included tracks, or load a local file from **Start ride → Music library**. The first run analyses the song on your device. Sundrift never uploads your music.

## Play

Download **Sundrift.html** and open the saved file in a browser with WebGL 2 and Web Audio. If GitHub shows the HTML source, use **Download raw file**. The file includes the music, fonts, art, WebAssembly and models. For an offline copy of the hosted game, open **Music library → Save offline** while online. Close every Sundrift tab to allow an installed update to activate.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Start with the last rider and bundled song | Enter twice | Start ride → Ride |
| Choose a song or load a file | L in Setup | Music library |
| Choose a rider | 1, 2 or 3 | Rider card |
| Dive | Hold Space, S or ↓ | Hold the play area |
| Glide | Release | Release |
| Boost | Shift, B or ↑ | Right click or tap the bolt |
| Pause | P or Esc | Pause button |
| Sound and fullscreen | M and F | Corner controls |

On an ordinary wave, dive downhill and release in the valley. For a marked liftoff, hold until the beacon changes into a gold up arrow. Settings includes How to play, reduced motion and audio sync.

In Setup, press **D** to open the song map and choose **Export JSON**. The `analysis.instruments` field includes drum and instrument estimates. Tentative events carry less evidence. Recorded detections are estimates.

## Build from source

Use Node.js 24 and npm. From the repository root run

```sh
cd sundrift
npm ci
npm test
npm run build
```

Use `npm run dev` for local development. The build runs the typecheck, packages the web game, creates `dist/play.html` and prepares the offline worker. For a static host, publish the contents of [web/](web/) at the site root. The release includes the Cloudflare Pages `_headers` file. No server-side inference or runtime downloads of external models are needed.

The page and worker both use the same [8,568-byte frozen detector](engine/detector.json). Its SHA-256 is `c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38`. The [release hashes](SHA256SUMS) cover the standalone game, hosted files and decoder. Verify them inside this directory with `sha256sum -c SHA256SUMS`. The experimental detectors and their measurements are on the research branch.

## Credits

The bundled instrumentals were made for Sundrift with Sound. Rendering uses Three.js. Fonts are Outfit and Saira from Fontsource. The offline beat model uses Beat This! by Foscarin, Schlüter and Widmer, ICP, JKU Linz. See the [MIT license](engine/Beat-This-LICENSE.txt). The shipped game includes the third-party notices. The detector was fitted with generated controls and licensed isolated sounds. No training recordings are distributed here.
