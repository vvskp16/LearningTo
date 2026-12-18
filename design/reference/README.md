# Design reference images

Status: active, no targets. Date: 2026-12-18.

## At a glance

- **Targets live here, in the repo.** A screen that is built to match a picture needs that picture in this folder before any work starts. A chat upload or a session's scratch folder disappears when the session ends, and every later session and helper then works from a description.
- **No screen has a target now.** The founder retired the painted-tree score on 2026-12-18, when the island planet replaced the tree. The scoring tool stays for future targets, and there is no CI check.
- **Each target has an entry in [`targets.json`](targets.json)**: the image, the route and seeded learner to capture, the size, the minimum score, where it came from, and the spec that settles any conflict with the design rules.
- **`node scripts/ui-target-check.mjs` checks the build against the target.** It captures the route at the target's size, scores the match from 0 to 100, writes a side-by-side with an overlay, and fails below the minimum. See the [UI design loop](../../.claude/skills/ui-design-loop/SKILL.md).
- **A target is a picture, not a rule book.** Where it shows something the [design system](../../docs/design/design-system.md) forbids, the screen's spec records which side wins. Until the founder decides, the Approved rule stands.

## Retired targets

Kept for reference only; nothing scores against them. Their entries are under `retired` in `targets.json`.

| Screen | Image | Route | Minimum | Spec |
| --- | --- | --- | --- | --- |
| Skill tree | [`tree/minimum-target.webp`](tree/minimum-target.webp) (1344x756), sent again on 2026-12-17 as `sheet-music-tree.png` | `/tree?at=k-treble-notes`, learner "growing" | 68, set on 2026-12-17 as a floor at the painted trunk's score; the exact branch shapes of this image are what keep it from 80 | [tree-screen-spec.md](../../docs/design/tree-screen-spec.md) |
| Skill tree, Gemini look | [`tree/gemini-target.webp`](tree/gemini-target.webp) (1344x756), `gemini-systems-cpp-tree.png` | `/tree?at=k-treble-notes`, learner "growing": the catalog has no Systems & C++ skill, so this scores the frame and the look, not the words | 60, set on 2026-12-17 as a floor at the painted trunk's score | [tree-screen-spec.md](../../docs/design/tree-screen-spec.md) |

## Missing images

These were shared in chat but are not in the repo. Add each one under the file name given, then add it to `targets.json` if it is a target.

| Expected file | What it is | Where it was seen |
| --- | --- | --- |
| `tree/ideal-target.webp` | The founder's ideal tree: "the image with more curves and blue apple" (2026-12-17). Not reachable as a target with code-drawn art alone. | First image of the founder's message in the tree session of 2026-12-17 |
| `tree/few-leaves.webp` | The founder's leaf-density reference: "keep only few leaves ... opaque, just stay in background" (2026-12-16) | Product improvement sprint session, 2026-12-16 |

## Other references

- [`tree/state-spec-sheet.webp`](tree/state-spec-sheet.webp) (`gemini-spec-sheet.png`, 2026-12-17): the plant states (seed, sprout, flower, fruit, wilted bud), the inspector card, the branch picker with mini-map, and the camera controls. Not a screen, so it has no route or score. Its words (Locked, Mastered, XP, percentages) follow the tree spec's conflict rules.
- The Gemini look above has a blue apple and more curved boughs, so it is probably also the "ideal" image listed below; that is not confirmed.

## Adding a target

1. Save the image here as `<screen>/<name>.webp` or `.png`, at the size it was made.
2. Add an entry to `targets.json`. Start `min` at 80: on the tree target, faithful rebuilds score 89 to 99, a mirrored or 10% zoomed layout 63 to 70, and an unrelated screen under 10.
3. List each place the image breaks an Approved design rule in the screen's spec, with both options, and ask the founder to choose before building.
