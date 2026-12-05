# Portfolio mascot

The homepage loads the desk scene when it enters view. The fallback is a transparent illustration at `images/mascot-fallback.png`, generated with the built-in image-generation tool from the supplied 3D reference. The original prompts are recorded below. Local Three.js modules render the interactive scene. [Three.js license](../vendor/three/LICENSE)

## Interaction

The character alternates between typing and resting a hand on its chin. During typing, each fingertip reaches a key and the keycap moves with the stroke. A quick mouse movement above 800 CSS pixels per second draws the eyes toward the pointer. After 360 milliseconds without another fast movement, the eyes ease back toward the laptop.

Rendering pauses when the scene is offscreen, the tab is hidden, or the visitor selects pause. Reduced motion uses the static illustration, as do browsers without JavaScript or WebGL. Touch input leaves the gaze on the laptop.

## Maintenance

- Adjust cycle timing, gaze sensitivity, colors, and the pixel-ratio cap in `mascot/config.mjs`.
- Keep physical key locations and keystroke timing in `mascot/keyboard.mjs` and `mascot/typing.mjs`. The character and workspace both use these positions.
- Run `node --test tests/mascot.test.mjs` to check animation, lifecycle, and budgets. The scene must stay below 180 mesh objects and 85,000 rendered triangles, including instanced geometry and key legends. The combined gzip size of the fallback, mascot modules, and vendored runtime must stay below 3 MB.
- Use the [cat preview](../dev/cats/) to inspect each sculpt from three angles or play its resting animation. Run `node --test tests/cats.test.mjs` to check paw contact, proportions, movement, and texture cleanup.
- The [before-and-after renders](mascot-review/cat-comparison.webp) and [angle study](mascot-review/cat-angles.webp) use fixed cameras and lighting. The individual pet photographs guided the shapes and markings.

## Final fallback prompt

Use case: stylized-concept. Asset: transparent fallback image for a procedural interactive 3D portfolio hero.
Use the most recent attached 3D reference as a style and composition reference only. Produce ONE single coding scene, not a diptych or comparison.
A cozy matte clay developer at a rounded light wood desk: warm yellow rounded cube head with two simple black oval eyes, dark muted plum hoodie (#483649) with ivory drawstrings and pocket, cream pants (#E9DECF), yellow block feet, silver and ivory over-ear headphones without any logos. Seated on a sage office chair. Both hands typing on a silver unbranded laptop, face visible above it.
Three distinct stylized clay cats: gray with white muzzle/chest/paws sleeping on the left of the tabletop; brown tabby with dark stripes and white paws resting on the right; fluffy golden-orange cat with cream chest curled underneath the desk. Small ceramic coffee mug with delicate steam, mushroom desk lamp with warm ivory shade, a small stack of pastel books, oatmeal oval rug.
Fixed front three-quarter view, camera slightly above tabletop, complete desk legs and rug visible. All elements softly rounded and matte with restrained fabric and wood texture, warm studio light, soft contact shadows. The small scene should be legible at 450px wide.
Transparent background, isolated scene, ample transparent margins. No walls, plants, sticky notes, writing, logos, watermark, thought bubble, or second panel.

### Cleanup edit prompt

Edit the most recently generated single-scene 3D developer fallback. Keep the exact character, three cats, furniture, colors, lighting, pose, and composition. Clean the transparency edges: remove the stray yellow/red speckles and white residue surrounding the outer silhouette, especially beneath the rug and around the desk and lamp. The scene must be cleanly isolated on genuinely transparent alpha, with smooth antialiased boundaries and no colored fringe or remaining background fragments. Do not add, remove, or redesign any scene object. No text or logos.

