# Tree art kit

The painted pieces the /tree map is drawn with (see `docs/design/tree-screen-spec.md`, decision 1). The layout
engine places every piece, so one kit serves every learner and every catalog size; no art is made per skill.

Source: Figma file "LearningTo tree art kit", made with Figma's image tool on 2026-12-17. Three generated sheets:

| Sheet (Figma node) | Grid | What it holds |
| --- | --- | --- |
| plants (1:2), 1536 x 864 | 4 x 2 | seed (acorn on soil), sprout, seedling, sapling, blossom, green apple, red apple, wilted flower |
| leaves (1:3), 1536 x 864 | 5 x 2 | five single leaves (mint, medium green, teal, yellow green, dark), a 3-leaf cluster, a 2-leaf cluster, gold padlock, copper watering can, white sparkle |
| bark (1:4), 1024 x 1024 | 1 | seamless vertical wavy bark grain |

The prompts asked for: glossy, softly lit cartoon game art in the style of the target image
(`minimum-target.webp`), one object per cell, centred, on a transparent background, no text, no shadows on the
ground outside the object, warm light from the upper left. The bark asked for a warm mid-brown with smooth
wavy vertical grain that tiles on all four edges.

## Making the files

1. In Figma, export each sheet as PNG at full size (the plugin `node.screenshot({ scale: 1 })` works too).
2. `python3 scripts/tree-kit/cut_kit.py <dir-with-the-pngs> apps/web/public/tree-kit` cuts each cell, trims the
   halo, pads it to a square standing on the bottom edge, and writes WebP: plants at 192 px, leaves and icons at
   128 px, bark at 256 px.

The whole kit is 19 files and about 128 KB, under the spec's 300 KB budget. The files never change in place:
a new look gets new file names, so they can be cached forever.

## Where each piece is used

| File | Used for |
| --- | --- |
| seed ... ripe-fruit | the concept's stage, on the map's signs and as small marks on unsigned twigs |
| wilted + watering-can | a concept that is fading (conflict 2 in the spec) |
| lock | a concept that needs another first (conflict 1) |
| leaf-1 ... leaf-5 | leaves along every bough, picked by the engine's seeded leaf variant |
| cluster-2, cluster-3 | leaves at bough tips, drawn in front of the wood |
| bark | a pattern fill on the engine's trunk and bough shapes |
| sparkle | the selected concept's glow |
| trunk | the skill view on wide screens: a painted trunk and boughs, 1536 x 864, made with Figma's image tool in the file "LearningTo tree trunk art" (node 1:2). Plants stand on the slots listed in `TRUNK_ART` in `apps/web/components/tree/kit.ts`, snapped to the top edge of the wood. The whole tree, an area, and phones keep the engine-drawn wood. |
