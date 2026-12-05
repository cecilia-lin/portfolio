# Portfolio mascot

Home uses a native ES module and locally vendored **Three.js 0.181.2**. No React, build step, remote runtime, GIF, or GLB download is required. The models are procedural rounded geometry, with shared materials and small generated wood/rug textures.

## Files and behavior

- `mascot/config.mjs`: palette, 12-second timing, eye sensitivity, pixel-ratio cap.
- `mascot/character.mjs`, `cats.mjs`, `workspace.mjs`, `geometry.mjs`: independently named head, eyes, headphones, arm joints, three cats, and workspace objects.
- `mascot/animation.mjs`: deterministic pose blending and delta-time eye damping.
- `mascot/scene.mjs`: fixed camera, lighting, ambient animation, projection, resource cleanup.
- `mascot/controller.mjs`: lazy initialization, pause/resume, motion preferences, window-level pointer tracking, visibility, context recovery, teardown.
- `mascot/index.mjs`: optional WebGL renderer, capped at 1.5 device pixel ratio.

The cycle codes for six seconds, blends into thinking for one second, holds for three seconds, blends back for 1.2 seconds, then resumes coding. The thinking elbow's 0.13-unit joint radius reaches the 1.94-unit tabletop. Eyes retain their local oval geometry and move independently of head poses, including when the pointer is over the introduction.

The canvas never captures pointer input or scroll. Fine-pointer tracking is disabled on touch devices. Rendering stops off-screen, in hidden tabs, and while explicitly paused. With reduced motion, JavaScript disabled, failed initialization, or lost WebGL context, the static fallback remains available. Preference changes and page disposal release listeners, observers, geometry, textures, materials, shadow resources, and the renderer.

## Assets and verification limits

`images/mascot-fallback.png` is a transparent static illustration created with the built-in image-generation tool using the supplied 3D reference. It matches the subject and palette; it is **not a screenshot of the procedural meshes**. The interactive models are a simpler clay interpretation, rather than the reference's detailed fur/fabric render. The three cats follow the reference's gray/white, tabby/white, and golden/cream descriptions; no individual pet photographs were provided in this request.

The procedural scene has 131 meshes and approximately 62,000 triangles. The fallback plus compressed Three.js modules stay below 3 MB. Tests cover timing continuity, blink and eye damping, named geometry, joint contact, projection, lazy loading, visibility, user pause, reduced motion, touch behavior, failed initialization, async cancellation, context recovery, cleanup, and transfer size. A browser/GPU visual review was unavailable in this session; appearance, shadows, and device performance still need a browser review.

Three.js is MIT licensed; the unmodified vendored files and license are in `vendor/three/`. The npm archive's integrity was checked before copying those files. API references: [renderer](https://threejs.org/docs/pages/WebGLRenderer), [installation](https://threejs.org/manual/pages/installation.html).

## Final fallback prompt

Use case: stylized-concept. Asset: transparent fallback image for a procedural interactive 3D portfolio hero.
Use the most recent attached 3D reference as a style and composition reference only. Produce ONE single coding scene, not a diptych or comparison.
A cozy matte clay developer at a rounded light wood desk: warm yellow rounded cube head with two simple black oval eyes, dark muted plum hoodie (#483649) with ivory drawstrings and pocket, cream pants (#E9DECF), yellow block feet, silver and ivory over-ear headphones without any logos. Seated on a sage office chair. Both hands typing on a silver unbranded laptop, face visible above it.
Three distinct stylized clay cats: gray with white muzzle/chest/paws sleeping on the left of the tabletop; brown tabby with dark stripes and white paws resting on the right; fluffy golden-orange cat with cream chest curled underneath the desk. Small ceramic coffee mug with delicate steam, mushroom desk lamp with warm ivory shade, a small stack of pastel books, oatmeal oval rug.
Fixed front three-quarter view, camera slightly above tabletop, complete desk legs and rug visible. All elements softly rounded and matte with restrained fabric and wood texture, warm studio light, soft contact shadows. The small scene should be legible at 450px wide.
Transparent background, isolated scene, ample transparent margins. No walls, plants, sticky notes, writing, logos, watermark, thought bubble, or second panel.

### Cleanup edit prompt

Edit the most recently generated single-scene 3D developer fallback. Keep the exact character, three cats, furniture, colors, lighting, pose, and composition. Clean the transparency edges: remove the stray yellow/red speckles and white residue surrounding the outer silhouette, especially beneath the rug and around the desk and lamp. The scene must be cleanly isolated on genuinely transparent alpha, with smooth antialiased boundaries and no colored fringe or remaining background fragments. Do not add, remove, or redesign any scene object. No text or logos.

