# Skill tree screen spec (`/tree`)

Status: Decided 2026-12-17, not built yet. The founder set the goals instead of rules: "I want efficient, beautiful design which can scale for multi users". Where this spec differs from the [design system](design-system.md), this spec wins for `/tree`.

## At a glance

- **Target.** The founder's minimum target is [`design/reference/tree/minimum-target.webp`](../../design/reference/tree/minimum-target.webp) (1344x756, 2026-12-17). The ideal ("more curves and blue apple") and the 2026-12-16 Gemini image are not in the repo yet; see [design reference](../../design/reference/README.md#missing-images).
- **Gate (retired 2026-12-18).** The island planet replaced this tree, and the founder retired the score check. It once read: `node scripts/ui-target-check.mjs tree` must score 80 or more before the screen is reported as matching. On 2026-12-17 production scored 57, the best PR #13 build 68 and the hand-placed tree-look mockup 71.
- **Approach.** Painted art kit, placed by the layout engine. One shared set of painted images (backdrop, bark, leaf clusters, a plant per stage) that every learner downloads once, and the existing engine decides where each piece goes for any catalog. Clickable labels stay HTML on top.
- **Conflicts.** Each of the six is settled below on the three goals: efficient, beautiful, scales to many learners.

## The three goals, as tests

| Goal | Test |
| --- | --- |
| Beautiful | The target check scores 80 or more, and the visual reviewer estimates 85% or more. |
| Efficient | All painted art for `/tree` is 300 KB or less as WebP, served with a long immutable cache. The tree's text and buttons render before the art loads. One DOM button per visible concept, and concepts outside the view are not rendered. |
| Scales to many learners | The tree's shape comes from the catalog, which every learner shares; a learner's own data only picks which stage image each concept shows. Adding a skill to the catalog needs no new art and no hand placement. |

## Decision 1: painted art kit (chosen)

The target's look comes from painted texture: the bark, the glossy leaves and the soft light. Code-drawn SVG never got close: four review rounds stayed at 60 to 65% by eye, and even the hand-placed drawn mockup scored 71. So the art is painted.

A single painted picture of the whole tree would not scale: the tree's shape changes whenever a skill is added to the catalog, and the view zooms to any concept. So the painting is a kit of parts that the engine places:

| Part | What it is | Notes |
| --- | --- | --- |
| Backdrop | Sky, hills and ground, one image per breakpoint (desktop, phone) | Same for every learner and every view |
| Bark | A tileable bark texture and a shading overlay | Fills the trunk and branch shapes that `lib/tree/geometry.ts` already computes, as an SVG pattern |
| Leaf clusters | 4 to 6 cutout clusters | Stamped along branches by the engine, with the seeded random it already uses, so the same catalog always looks the same |
| Stage plants | One cutout per stage (Seed to Ripe fruit), plus a wilted variant and a needs-first variant | A learner's progress picks the image; nothing is drawn per learner |
| Icons | Lock, watering can | Small cutouts in the same atlas |

All cutouts sit in one sprite atlas. The art is generated to match the target's palette and light, then cleaned up and cut out, and saved under `apps/web/public/tree-kit/` with its source prompt in `design/reference/tree/kit.md` so it can be regenerated.

Risk: a textured trunk drawn from code may still read flatter than a painting. The first build does one view (`/tree?at=k-treble-notes`) and runs the target check. If it stays under 80 after three rounds, the next step is to paint the trunk base and main boughs as fixed pieces and let the engine place only the outer branches.

## Decision 2: layout engine (chosen)

Keep `lib/tree/geometry.ts` and `components/tree/treePaint.ts` for placement. A hand-placed tree per skill would need new authoring each time the catalog grows, which fails the scale goal. The engine gets tuned toward the target's shape (fewer, thicker, more curved boughs; plants on the ends of branches) and its output is drawn with the kit above.

## Rule conflicts (settled)

The old rules came from earlier redesign notes; the founder said on 2026-12-17 that he has no fixed rules. Each row is now decided on the three goals.

| # | Target shows | Earlier rule | Decision | Why |
| --- | --- | --- | --- | --- |
| 1 | Padlock and "Seed · Locked" on Intervals | Arrow badge, never a padlock | **Follow the target.** A lock icon and "Locked · Needs Bass clef notes first". A tap still opens the card, which says what to do first. | A lock reads at a glance at any zoom; the card keeps the way forward one tap away. |
| 2 | "Wilted · Check ready", drooping flower, watering can | "Faded", colours dulled only | **Follow the target.** A wilted plant image and a watering-can icon for a ready check. | It's one more image in the kit, and it shows what to do without words. |
| 3 | Turn, Pan, Reset view, Flat view, zoom | Flat map; no rotate | **Pan and zoom yes, Turn no.** Bar: Zoom out, Zoom in, Pan, Reset view, Flat view. | Pan is needed once catalogs grow. Painted art is flat, so turning would mean a 3D tree and far more art for little gain. |
| 4 | Percentages ("In Progress 42%") | No % until a check has held | **Show a % only in the concept card, and only when a check backs it.** No % on the tree itself. | A number on every plant crowds the tree as it grows; the card has room to say what the number means. |
| 5 | "Mastered" | "Held a month" | **Follow the target.** The last stage reads "Mastered". | Clearer word, no cost. |
| 6 | Streak, canopy maturity, "Water Tree" | No streaks | **Leave off `/tree`.** | Not part of this screen; whether the app has streaks at all is a separate product question. |

Rows 4 to 6 come from the Gemini image only. Rows 1 to 3 move the target score by a point or two each; decisions 1 and 2 move it by tens.

## Also open

- The target's bar reads "5 of 7 stages earned"; the Gemini image said 8. `GROWTH_STAGES` has 7, so the bar follows the app: 7.
- The target has no sapling plant; the app has one (Practised). The kit keeps a sapling image so every stage has its own picture.
- Phone layout is not in the target. Phones use the same kit with the phone backdrop; the tree-look `phone.html` mockup is the layout reference.
- Who makes the art: the founder hasn't said yet whether to generate the kit with an image tool or supply it.

## Decision 3: island planet (proposed)

On 2026-12-17 the founder saw the painted tree in production and said "this is like patch work, the main tree looks ugly and focus tree looks dead". After three prototypes he picked "Island planet": each skill area is an island on a small globe you can turn, and each skill is a plant on its island that grows from seed to fruit tree as it is learned. His last notes on the prototype were that every stage looked the same size ("how will fruit exist without a tree") and that the island should be seen at an angle, not straight from above. Both are built in.

- **Where it lives.** `lib/planet` turns the catalog into islands and plants (pure, tested). `components/planet/PlanetScene.ts` draws and animates the globe in one SVG; `IslandPlanet.tsx` connects it to the page. `SkillTreeHome` uses it in place of `TreeMap`.
- **Scales.** Islands are sized and spaced from the number of areas, so 3 or 15 fit the same globe. All art is vector drawn in code, so there is nothing extra to download.
- **Calm by default.** The globe only animates while something moves, stops when the tab is hidden, and honours reduced motion.
- **Gate.** The `tree` and `tree-systems-style` targets in `design/reference/targets.json` score against painted-tree images and no longer fit this design. If the founder approves, those targets should be replaced with a planet reference; until then this design will score low on them.
- **Left in place.** `TreeMap`, `treePaint`, `treeLayout` and the kit are still used by the home garden, so they stay. They can go once nothing uses them.


| Date | Decision | Status |
| --- | --- | --- |
| 2026-12-17 | Spec opened with the target, the gate and the conflicts above | Superseded |
| 2026-12-17 | Founder: "I dont have a rule, I want efficient, beautiful design which can scale for multi users". Painted art kit placed by the layout engine; conflicts settled as above | Decided, not built |
| 2026-12-17 | Founder picked "Island planet" after the painted tree; plants grow from seed to fruit tree and the island is seen at an angle | Proposed, on a branch |
