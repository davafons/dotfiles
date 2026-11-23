---
name: painted-art
description: David's recipe for hand-made-looking painted web art (the oil-painting hero of Shirabe, December 2026) generated with Codex image generation, keyed to real alpha and exported for the web. Covers the prompts, the light and moonlit-dark pair, chroma keying with despill, cutting a sky out to alpha, animating a painting with CSS (a passing cloud shadow, hotaru), the phone art-directed crop, AVIF/WebP export, placement CSS and the owner review gallery. Use when making more art in the same style (heroes, footers, section dividers, illustrations, empty states, OG images) or any generated raster art for a web page.
---

# Painted art (the Shirabe oil hero recipe)

This is the method that produced Shirabe's home-page hero in December 2026: an oil landscape, painted plein-air with a palette knife, with a temple, pines and terraced hills, and a cumulus cloud bank at the bottom. The owner ranked oil first out of six styles. The others, in order, were woodblock (Hiroshige), sumi-e ink and mist, and paper-cut. Generate new assets in the same style with these prompts, so they read as one series.

The owner reviews art visually and reacts in a few words. Show real mocks on the real page early, and keep prose short.

## What the owner liked and disliked

- **Liked:** real-medium texture (canvas weave, thick impasto, palette-knife ridges); muted, chalky, matte colour; Wada palette 333/343; a calm, nearly empty sky where text and the search box sit; the temple and pines on the right as the focal point.
- **Disliked:**
  - clouds that "take too much space";
  - a bottom that ends in a straight line;
  - a hard cut-out silhouette without any fade ("there should be a bit of fade so they merge better").

  The current direction: the clouds thicken into a solid cloud tone, and the next page section takes that colour, so the painting becomes the page.
- **Anything AI-looking is rejected:** glossy light, lens effects, airbrushed gradients, hyperdetail mush.

## Pipeline

All of it runs from a scratch folder. Keep the masters somewhere durable, such as the app workspace's gitignored `tmp/`, because the scratchpad gets wiped.

1. **Generate with Codex** (image generation through `codex exec`).
   - `scripts/gen.sh <name> "<cloud colour>"` fills `prompts/common.txt` (the brief: composition bands, palette, "not AI" rules) followed by `prompts/<name>.txt` (the style). Run several styles in parallel with `&` and `wait`.
   - Codex writes 1536x1024 PNGs. Ask it to copy the file to an exact path and reply with only the path. Its originals also land in `~/.codex/generated_images/`.
   - **The style prompt:** `prompts/oil2.txt`, a plein-air study in the manner of Levitan or the Meiji yoga painter Kuroda Seiki. `prompts/oil.txt` is the first, looser take.
2. **Repaint against a reference** for each change, so the painting stays the same painting.
   - Attach the previous image with `-i ref.png`, and in the prompt say "repaint the SAME oil painting (same palette, same impasto, same hills, temple, pines, sky) but…".
   - `prompts/oilfinal.txt` is the repaint with painted cloud undersides. `prompts/oilthin.txt` is the shallower cloud band.
   - gen_ref.sh was gen.sh with the common brief swapped for this reference prompt; it wasn't saved.
3. **Dark mode is an edit of the light image,** never a new generation. The lobes and composition then stay pixel-identical, so switching theme doesn't shift anything.
   - Use `scripts/gen_dark.sh` or `prompts/oilfinal-dark.txt`.
   - The night look: a flat, very dark greyish navy sky (#121a22) with soft strokes, hills and terraces in dark blue-green with faint cool moonlight on the edges, clouds in cold moonlight, a tiny warm lit window, low contrast so white text reads.
4. **Key to real alpha** wherever the art must show the page through it.
   - In the prompt, make everything that isn't art a perfectly flat chroma green, #00B140: "NO texture, NO strokes, NO shading, no green spill on the clouds".
   - `scripts/chroma.py in.png out.png`:
     - flood-fills the green region from the bottom edge, so green-ish terraces stay;
     - turns greenness into soft alpha and unmixes the key colour from edge pixels;
     - despills (green no higher than the larger of red and blue);
     - feathers the cut with a 0.8px blur.
   - **Check for halos** with `scripts/checkbg.sh`: flatten on white and on #0d0d0d at 4x. A halo or fringe means the key failed.
   - `key.sh` (an ImageMagick floodfill with fuzz, not saved) was enough for flat-colour styles like woodblock and sumi-e. Oil's soft edges need chroma.py.
   - **For a blend into a solid page colour, skip keying:** prompt the bottom 15–25% as one flat colour, then set it to the exact token hex in post, so the seam is invisible.
5. **Export:** `scripts/export.sh src.png name`.
   - Lanczos up to 2400w, then WebP and AVIF with a quality ladder that steps down until each is under ~250 KB, plus a 1200w WebP.
   - No PNG fallback: textured 2400px PNGs come out at 1.5–2.4 MB, so WebP is the fallback for AVIF.
   - Results: the light AVIF was 139 KB and the WebP 194 KB; dark was 105 and 134 KB.
   - `scripts/finalize.sh` crops to a common height first.
6. **Phone crop:** `scripts/phonecrop.py`.
   - A separate art-directed 3:4 crop at 1200x1600 of the side with the focal point (the temple), not a downscale.
   - It pads transparent rows on top, so the focal point lands under the search box.
   - Its own top fade is baked into the alpha. Phone files came out at 52–65 KB.
7. **Place it:** see `scripts/placement.css` and `scripts/hero-art.html`.
   - Two `<picture>` elements, one per theme, each with a `media="(max-width: 639px)"` source for the phone crop. Both are `loading="lazy"`, so the hidden theme is never downloaded; an edge-cached page can't choose the theme on the server.
   - `.hero-art` is `position: absolute`, `z-index: -1`, `pointer-events: none`, anchored to the bottom (`object-position: 90% 100%` keeps the temple at tablet widths).
   - **Gotchas:**
     - The hero must not be a stacking context (no isolation, z-index, transform, filter or opacity) and must not set `overflow: hidden`, or the art can't pass behind the next section.
     - Use `display: contents` and two-class selectors. A `.hero-art picture { display: block }` rule beat the theme's hide rule and loaded both themes.
   - In Shirabe the files live in `app/assets/images/hero/` and the partial is `app/views/home/_hero_art.html.erb`.
8. **Review gallery:** mock the art onto the real running page with Playwright. Inject the CSS, then shoot 1440x900, 768x1024 and 390x844 in light and dark.
   - Keep the review local unless David approves an upload. If approved, use a private artifact with one hash tab per option and republish in patch mode to preserve earlier rounds.
   - Measure WebKit smoke timing before and after building it in. The GPU-less CI WebKit has a 5s limit.

## An animated painting: the footer (December 2026)

Shirabe's footer is the hero's bookend: an oil lake with a torii, a village and paddies, in the same style, that moves a little. The reference was a looping AI-video cinemagraph (several MB); the owner took CSS over two stills instead. Files: `prompts/footer/` and `scripts/footer/`. In Shirabe: `app/views/components/layout/_footer_art.html.erb`, `app/helpers/footer_helper.rb`, the `.footer-art` rules in `application.css`.

1. **A new scene in the same style:** attach the hero master with `-i` as a style reference only ("paint a NEW scene by the same painter"), with `footer-common.txt` plus a scene file. Four takes in parallel; the owner picked the lake over the river, which was a close second.
2. **Motion comes from edits, not from new paintings.** Each moving state is a Codex edit of the base, so it stays registered to the pixel. Check by overlaying the two at 50%: no ghosting.
   - `edit-shade.txt`: the same scene in cloud shadow. Over the sunlit base, its `mask-image` (a soft band in a mask wider than the element) slides with `mask-position`, so a cloud's shadow drifts across.
   - `edit-dark.txt`: the moonlit version for dark. The owner rejected a light sweep at night ("not that good"). Night got hotaru instead: 30 CSS dots from a fixed seed (stable across renders and morphs), each drifting on `transform` and blinking on `opacity` with its own timings. Slow is right: blink 9 to 15s with long dark spells, drift 18 to 30s; 3.5 to 6.5s read as twitching.
   - Hide both loops below the `system` motion tier, so the still painting stays.
3. **Cut the sky out instead of fading it.** A CSS fade over a painted sky looked fake ("too fake"), and a page band in the sky's colour was rejected ("it should follow the color of the page"). `scripts/footer/skymask.py ref.png mask.png 0.96` keeps every pixel at least 96% of the top sky's lightness that is connected to the top edge, so gaps between pine branches go too. It pulls the edge 1.5px into the land (no sky fringe), feathers it and adds a faint haze on the farthest ridge. Make the mask from the light painting (the highest sky contrast) and apply it to every registered layer, the moonlit one included. Shave the canvas edge off first (`-shave 6x6`); paintings come with a pale border. 0.98 left a strip of sky; a per-column ridge scan cut the pale far hills into blocks.
4. **Placement:** the link text sits on the plain page and the painting starts below it, with room above the ridge ("leave a bit more of top space"). Size the crop so the ridge, not the middle of the hills, is the top edge. The bar's text over the painting needs a measured contrast: `scripts/footer/barcontrast.py` composites the ink over the strip it sits on and prints the 5th percentile and median ratios. The footer must start below the first screen on every page, even a short one.
5. **The rejected ideas:** a full-width CTA band above the footer (keep the page-width card), a footer band in the paintings' sky colour, a navy sky fading into a neutral page.

## Prompt rules that mattered

- **Bands by percentage:**
  - top 40%: a calm, flat sky with no sun disc, birds or text;
  - middle: scenery kept to the left and right thirds;
  - bottom: the clouds.

  The search box and text need the empty upper centre.
- **Palette:** name the hexes. Wada 333/343: Vandar Poel's Blue #064F6E, Blue #006EB8, Ivory Buff #EBD3A2, Burnt Sienna #AE5224, Cobalt Green #96D1AA, Deep Grayish Olive #635A3A, and at most a touch of Lemon Yellow #F8ED43.
- **"It must look like a real hand-made artwork":** no glossy lighting, lens effects, 3D look or airbrushed gradients, and an honest texture of the medium.
- **Every prompt ends** with: no people, text, signature, seal, border or watermark.
- **Generation is stochastic:** run 2 or 3 takes in parallel and pick one. A Codex run takes a few minutes, so do other work meanwhile.

## Files

`prompts/` holds the exact prompts. `scripts/` holds the generation, keying, export, phone-crop and background-check scripts, plus the placement CSS and markup. Run the shell scripts with `bash` from your own scratch directory. Keep `codex` on `PATH`. `prompts/footer/` and `scripts/footer/` hold the footer variants. Python needs numpy and Pillow (`skymask.py` also scipy: `uv run --with pillow --with numpy --with scipy python ...`); export needs ImageMagick `magick`, `cwebp` and `avifenc`.
