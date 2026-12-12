# The look of Bellwick

Use the built-in ChatGPT image generator in Codex for character portraits, environments, story illustrations, props and materials. The four originals in masters are the visual references. Each exact prompt, size, reference relationship, bilingual description and SHA-256 digest is in manifest.json. Preserve the originals.

## Where art enters play

- Let the player hear Vera before seeing her. Her first portrait is a staff photograph in the log. It is never a live video feed.
- The receiver dominates the screen. The illustrated panoramas fit across the width of a log entry. Allow a tap to enlarge. Never force a landscape picture into a narrow full-height crop that loses either the bench or bus.
- Use the dry plate before a change. Release the matching changed picture only after the town has reported it. With large type or sound off, the captioned bulletin counts. Undo restores the previous plate and caption. Do not put the flooded plate on the game's opening screen.
- The log can show a different illustration of Vera when justified by a specific event. Never use an expression as a live relationship gauge. The player can close the log and understand everything from sound or captions.
- Keep the radio readable at night. Suggested colours are midnight #0C2024, dark enamel #183638, paper #F6F2E8, sea glass #A5DFCD and transmission orange #FF8658. Pair state colours with words or shapes. Use a condensed title, plain Cyrillic-capable body face and clear monospace numerals.

## Instructions to Codex for each image

Inspect the referenced master before sending it to ChatGPT image generation. For scenes and portraits make reference-based edits, naming exactly what should change. Use the same neutral master each time to limit drift. Create one file per finished asset. Keep the originals and avoid flattening interfaces into images. Generate no letters, words, route numbers, links, watermarks or UI. Draw text, symbols, needles, scales and buttons in code. Keep both spoken languages independent of the pictures.

If image generation is unavailable, record which assets remain, retain the supplied masters and continue independent development. Do not quietly substitute an external paid provider or a procedural picture. Once ready, generate the remaining pieces in priority order.

## Shared style prompt

Original illustrated northern European municipal radio drama, painted gouache and spare relief-print edges, fine paper grain, deep petrol shadows, misty jade, warm bone and small incandescent orange lights. Strong readable silhouettes and plausible working objects. Everyone looks as if they have just finished a shift. Everyday facts make the impossible detail frightening. Full bleed, no lettering or signatures, no horror clichés, no exaggerated faces, no digital glitches. Preserve the viewpoint and palette of the supplied reference.

## Production queue

Append the relevant instruction to the style prompt. The first six assets support the opening story. Items 7–10 extend the cast and material set.

| Order | Output ID | Reference and brief |
| --- | --- | --- |
| 1 | bellwick_orchard | Edit bellwick_dry. Keep the bench, bus, radio tower, houses and camera position. A small mature pear orchard now grows along the verge. One pear rests on the empty seat. No flood. |
| 2 | bellwick_raised | Edit bellwick_coast. Preserve the water and horizon. Raise the road as a stone causeway just above the waterline. The wheels are dry, the pier remains and the driver can finish the route. |
| 3 | bellwick_boat | Edit bellwick_coast. A modest orange workboat with the bus’s cream stripe serves the stop. Retain the bus and lamp as landmarks. The water still covers the road. |
| 4 | vera_warm | Edit vera_desk. Same age, face, silver streak, headphones, collar, lens, light and microphone. She is suppressing a private laugh. The change is in her eyes and the corner of her mouth. |
| 5 | vera_guarded | Edit vera_desk. Same framing and anatomy. Her eyes move off to the right as if someone has just entered the studio. The mouth tightens slightly. Keep her human. |
| 6 | ticket_two | New isolated transparent PNG using bellwick_dry for palette. A faded cream bus ticket with two small imperfect round punches close together. Leave its centre blank for a native overlay. No text. Generate actual transparency, inspect over dark and pale backgrounds. |
| 7 | driver | Use vera_desk for paint and light only. A different adult, the older bus driver, heavy moustache, faded orange scarf, short greying curls and a navy wool coat. One hand rests out of sight on the wheel. The expression is patient. A square staff portrait. |
| 8 | night_desk | Use vera_desk and bellwick_dry as style references. Wide quiet room in the same night light. On a desk are the microphone, a rolling pencil and an open notebook with a single page missing. The chair is empty. No readable writing. |
| 9 | ticket_paper | Tileable square, orthographic desaturated cream pulp paper. Low contrast, subtle short fibres, even illumination, no folds, borders, numbers or vignette. |
| 10 | radio_rubber | Match radio_enamel in grain scale. A flat square swatch of worn charcoal rubber with faint stippling, uniform lighting, no edging or cast shadows. Suitable for the push-to-talk key. |

## Delivery and quality checks

1. Save each master as masters/<id>_vNN.png. Append manifest data including the prompt, reference IDs, dimensions, checksum, usage trigger, English and Russian alt text. Use empty descriptions only on decorative textures.
2. Compare portraits side by side at a small size. Check the same face, temple streak, collar and headset. For the town, alternate the old and new plates. The bus stop, lamp and tower should stay put. Reject unrelated changes, stray type or inconsistent props.
3. Preview each material in a 3 × 3 repeat at 100% and on the receiver. The supplied enamel is a texture candidate. If any seam shows, use a single fitted panel until a regenerated tile passes.
4. Derive compact Android resources from selected originals. Target about 1440 px wide for landscapes, 768 px for portraits and 512 px for materials, preserving proportions. Inspect WebP or PNG output at actual display size. Use lossless alpha for cutouts and keep source files outside the packaged application.
5. Check every log entry with sound off, English and Russian, enlarged text, screen reader and in airplane mode. No state transition should depend exclusively on seeing an image.
