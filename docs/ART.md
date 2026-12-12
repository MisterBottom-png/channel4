# Bellwick artwork

The four supplied PNGs remain unchanged. The ten new masters were generated during development using built-in ChatGPT image generation. [The manifest](../art/manifest.json) records the exact accepted prompts, references, native PNG dimensions, hashes, bilingual image descriptions and reveal conditions. Rejected drafts included a driver wearing studio headphones, two separate notebooks and two room scenes in place of material swatches. The selected replacements use the original references.

## Reproduce the Android resources

The app ships 14 WebPs (2,132,434 bytes total before packaging) in `app/src/main/res/drawable-nodpi`. Drawables share the manifest IDs. The source PNGs and prompts stay outside the app. No image generation or download is required at runtime.

From the repository root, use Python 3 and ImageMagick 7 with WebP support.

```sh
python3 scripts/check_handoff.py
python3 scripts/art.py --check --preview /tmp/channel4-art
```

The check regenerates each WebP in a temporary directory, compares bytes with the checked-in drawable, and tests both punch holes, background and paper opacity. Encoder versions can affect byte comparisons. This set used ImageMagick 7.1.1-43 Q16. Use `python3 scripts/art.py` to update drawables after an intentional master change.

## Visual review

- The five town views retain the same framing at 1440 × 654. Compared the lamp, bench, bus and mast across dry, flooded, orchard, causeway and boat views. Keep the whole picture visible before zoom. The studio shares the panorama format.
- Compared Vera’s three portraits at 240 px side by side. The streak, headphones, microphone and collar remain in place. The faces ship at 768 × 768. Show Vera in the private log after her introduction. Use each expression only for its story event.
- Checked the 768 × 349 lossless ticket over both midnight and paper backgrounds. Both holes and the silhouette show the underlying colour. Keep the centre clear for any native text.
- Inspected all three 512 px materials in 1536 × 1536 repeat previews. Faint variation recurs across tiles. Use single fitted panels for enamel, rubber and paper. Omit decorative textures from screen reader output.

## Device checks

These previews cover individual resources. Verify the running app separately with sound off, TalkBack, large text and airplane mode in both languages. Begin at the dry stop. Check that agreeing leaves the plate unchanged until the first relevant bulletin. Enlarge the picture, undo and confirm the earlier art and captions return. Repeat for the orchard and both coast repairs. Verify that leaving and reopening the log never opens the mic.
