# Design reference images

Status: active. Date: 2026-12-17.

## At a glance

- **Targets live here, in the repo.** A screen that is built to match a picture needs that picture in this folder before any work starts. A chat upload or a session's scratch folder disappears when the session ends, and every later session and helper then works from a description.
- **Each target has an entry in [`targets.json`](targets.json)**: the image, the route and seeded learner to capture, the size, the minimum score, where it came from, and the spec that settles any conflict with the design rules.
- **`node scripts/ui-target-check.mjs` checks the build against the target.** It captures the route at the target's size, scores the match from 0 to 100, writes a side-by-side with an overlay, and fails below the minimum. See the [UI design loop](../../.claude/skills/ui-design-loop/SKILL.md).
- **A target is a picture, not a rule book.** Where it shows something the [design system](../../docs/design/design-system.md) forbids, the screen's spec records which side wins. Until the founder decides, the Approved rule stands.

## Targets

| Screen | Image | Route | Minimum | Spec |
| --- | --- | --- | --- | --- |
| Skill tree | [`tree/minimum-target.webp`](tree/minimum-target.webp) (1344x756) | `/tree?at=k-treble-notes`, learner "growing" | 80 | [tree-screen-spec.md](../../docs/design/tree-screen-spec.md) |

## Missing images

These were shared in chat but are not in the repo. Add each one under the file name given, then add it to `targets.json` if it is a target.

| Expected file | What it is | Where it was seen |
| --- | --- | --- |
| `tree/ideal-target.webp` | The founder's ideal tree: "the image with more curves and blue apple" (2026-12-17). Not reachable as a target with code-drawn art alone. | First image of the founder's message in the tree session of 2026-12-17 |
| `tree/gemini-target.webp` | The Gemini redesign the 2026-12-16 tree-look mockup was matched to. It uses Mastered, percentages, Locked and a streak. | Named in [`design/samples/tree-look/README.md`](../samples/tree-look/README.md), never committed |
| `tree/few-leaves.webp` | The founder's leaf-density reference: "keep only few leaves ... opaque, just stay in background" (2026-12-16) | Product improvement sprint session, 2026-12-16 |

## Adding a target

1. Save the image here as `<screen>/<name>.webp` or `.png`, at the size it was made.
2. Add an entry to `targets.json`. Start `min` at 80: on the tree target, faithful rebuilds score 89 to 99, a mirrored or 10% zoomed layout 63 to 70, and an unrelated screen under 10.
3. List each place the image breaks an Approved design rule in the screen's spec, with both options, and ask the founder to choose before building.
