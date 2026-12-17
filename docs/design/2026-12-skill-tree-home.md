# Skill tree home: UX review and design

Status: implemented as a prototype for testing against the farm home. Date: 2026-12-13.

## At a glance

- **3D tree on Today.** The homepage shows a natural tree, real progress counts, and the next learning action. The detailed map and List view remain at `/tree`. Old `/?at=` links still open the corresponding catalog node.
- **Hierarchy.** Areas contain skills, skills contain topics where present, and concepts carry the evidence. The homepage rolls it up by branch.
- **Orchard retired (2026-12-14).** The old farm valley still redirects to `/`. The current 3D code renders the progress tree on Today.
- **Main change from the proposal PDF.** The PDF mockup showed one stem and a few labelled branches, which does not read as a tree. The tree is now drawn whole, with roots, trunk, limbs, twigs and a crown of foliage. Only the level being explored carries labels.
- **Growth lives on leaves.** Each concept shows its earned stage with the existing lifecycle. Today adds branch counts for practice, delayed recall and due checks.
- **One selection model.** The map, List view, breadcrumbs, search, recents and the side panel share one selected node, kept in `?at=`. Refresh, sharing and Back all work. Learner history never goes into the link.
- **Recently opened skills are ringed on the tree.** The PDF deferred leaf recency badges. The user's brief asked for them, so the tree adds a light dashed ring. The test plan should check whether it helps or adds noise.
- **Words shown to learners (fixed 2026-12-14).** Screens say Area › Skill › Topic › Concept, matching the skill bed and practice. Internally the levels are still area, subarea, topic and skill. A skill is the thing you plant, and a concept is the leaf you practise.
- **Fixes from the 2026-12-14 UX review.** Phones can now plant from List view. The header wraps onto two rows. When zoomed in, the foliage shrinks so branches stay visible. Unstarted leaves are a paler green. Signs name their level, small links have 24 px targets, and an empty check says when the next one opens.
- **Home layout redesign (2026-12-14).** What to do now is a dark Today card beside the tree on wide screens and above it on phones, replacing the full-width banner. It shows the plant it is about, such as the faintest due concept. The side column also holds Keep this garden and the demo clock, and no text is smaller than 13 px.
- **Info card, controls and soft prerequisites on `/tree` (2026-12-16, approved).** A selected concept opens a card left of the map from 1024 px (the modal sheet below): stage and meaning, Needs first and Opens next as links that select that concept, the next step and one action (Plant, Take the check, or Practise). One controls bar holds Zoom out, Zoom in, Reset view and Flat view (List). A concept not practised whose prerequisites are not either says "Needs <X> first" on its sign and card and stays openable. "Most faded" on the Today card names only a concept that had held a check and is due. Helpers: `lib/tree/relations.ts`.
- **3D tree back on Today (2026-12-17).** The lower "Your skill tree" card is rendered again beneath the next-step card, with pinch, trackpad-pinch and − / + zoom added (0.75× to 2.4×) and a closer branch focus; it is hidden until something is planted. It replaces the one-tree decision of 2026-12-16; the "By area" card stays and overlaps the card's "Explore areas", which is open.
- **Realistic, upright tree (2026-12-15).** Both Today trees now stand straight, with fissured bark, flared roots and lifelike blossoms and apples. A planted concept shows a small pale leaf bud instead of a seed, and a one-row key replaces the hero's legend panel and instructions. See the [design system](design-system.md#home-today-approved-2026-12-14).
- **Evidence status.** This design comes from a design review and code inspection. Gains in findability are hypotheses. The farm is gone, so the comparison below now uses a recorded baseline or a plain list.

## 3D progress tree on Today

- **Rendered again (2026-12-17).** The lower "Your skill tree" card described below (`components/tree/HomeGarden.tsx`, with its WebGL scene, 2D fallback, In focus list and `/?tree-style=1` preview) is back on Today after a one-day removal, now with pinch and − / + zoom. See the [design system](design-system.md#home-today-approved-2026-12-14).
- The homepage draws tapered bark, veins and layered foliage from the same catalog hierarchy as the detailed map. Active branches turn toward the learner and retain quieter neighboring branches for context. HTML branch buttons offer the same navigation with a keyboard and with the 2D fallback.
- Seeds, sprouts, blossoms and fruit use the recorded growth stage. Ambient foliage is decorative. In focus puts a due check, the next practice suggestion and recent concepts within reach. Recent concepts combine local opens and recorded attempts.
- The renderer loads on the client and draws when its view changes. The 2D silhouette remains available during load and if WebGL is unavailable. Rotation respects the system motion preference.
- Open `/?tree-style=1` to preview leaf, flower and fruit color and scale. The preview palette saves in that browser. Shared defaults and per-node color, scale, position and rotation overrides are in [`garden-art.ts`](../../apps/web/lib/tree/garden-art.ts).

## Earlier catalog design

![Detailed catalog tree overview for a returning learner](skill-tree-home.png)

## Review of the proposal PDF

| What the PDF gets right | Keep |
| --- | --- |
| Catalog membership defines the hierarchy. Prerequisite edges stay in the skill bed. | Yes. Tree edges mean "belongs to", never "learn this first". |
| Reveal one level at a time, with counts and breadcrumbs. | Yes. This addresses the risk that a large canopy recreates the scanning problem. |
| Search across all four levels, with each result's type and path. | Yes. |
| Due recall checks stay above the browser. | Yes. The Today card reuses the existing priority: due checks, then the suggested skill, then the next check. On wide screens it sits at the top of the side column, level with the tree. |
| List view with mobile parity and a bottom sheet for skill details. | Yes. |

| Gap in the PDF | Resolution |
| --- | --- |
| The tree is not recognizable as a tree. It shows one stem and two or three labelled branches over flat shapes, so the metaphor does not work at overview scale. | Draw the whole tree with roots, a tapered trunk, limbs, side twigs and layered foliage. Give every skill a visible leaf. The overview now shows the whole catalog at once. |
| When every node is labelled, a real tree would become too crowded. | Show labels only for the current level: the focus, its children and its parent. Every other part of the tree stays visible, without labels, as context. |
| Labels sit on the trunk instead of the part they name. | Place each area label partway between its fork and its leaves, so it sits on its part of the crown. |
| Leaves are labelled cards with nothing to see behind them. | Draw each leaf from its stage: seed, sprout, leaf, blossom or fruit. Fading health dulls its color. A help-coloured dot marks a due check. |
| Recent skills appear only in a side list. | Keep the list and add a dashed ring around recent leaves on the tree. |

## Design

### Hierarchy

| Node | Source in the API | Selecting it shows |
| --- | --- | --- |
| Root: All skills | the catalog | the areas, with counts of subareas, topics and skills |
| Area: Music | `SkillSpec.domain` (new) | its subareas, with counts |
| Subarea: Read sheet music | the skill a learner plants | its topics, counts, and Plant this skill or Open in skill bed |
| Topic: The staff | the skill's named `areas` | its skills, with stages |
| Skill: Treble clef notes | the concept | stage, recall status and actions |

If a skill has no named areas, it has no topic level. For example, Mental addition shows *Two-digit addition* directly under it, rather than repeating the skill name as a topic. Node IDs are prefixed by kind (`a-`, `s-`, `t-`, `k-`) and are stable across visits.

### Drawing the tree

- **Shape.** The trunk rises to a crown fork. Areas, subareas, topics and skills sit on widening arcs above it, so skills form the edge of the crown. Each branch gets a share of the arc in proportion to its skills, with a minimum share for small areas. Branch thickness grows with the square root of its skill count, so larger branches look larger without becoming exaggerated.
- **Organic look.** Branches curve out from their parent's direction and taper. A seeded generator adds side twigs and foliage clumps, so the same catalog always grows the same tree. Each clump has a shadow, a crown, a highlight and leaf marks.
- **Focus.** When a node is selected, the camera fits that node, its children and its parent. A selected skill frames its topic so neighbouring skills stay visible. The path to the selection turns dark green. Branches outside the focused part fade.
- **Signs.** Labels are HTML buttons over a decorative SVG. A small pass moves overlapping labels apart and keeps them inside the map. If a level has more than eight children, the overflow goes to a "N more · list" label.
- **Zoom.** Use the − and + buttons, Fit, drag, pinch, or Ctrl or trackpad pinch on the wheel. Ordinary scrolling still scrolls the page. Reduced motion turns off camera animation.

### Skill details

- Unplanted skills say **Not started** and offer **Plant ‹skill›**. After planting, the page opens the suggested first skill, which offers **Try a problem**.
- Planted skills show the earned stage, what earned it, a seven-step growth bar, and either "Recall check ready now · recall about N%" or the next check date.
- Actions follow current eligibility. Due skills offer Take the check and Practise. Other skills offer Practise or Try a problem, plus Check early when allowed. Open in skill bed goes to `/skills/<id>?c=<concept>`.
- The Today card keeps saffron for its single primary action. Skill-level primary actions use the dark deck button.

### Page layout (redesigned 2026-12-14)

- **Two columns on wide screens.** The tree takes the left column. The right column, 340 px wide, holds search above the Today card, then the group or skill panel, Recently opened, Keep this garden and the demo clock. Search and the Today card line up with the tree card's top.
- **One dark block.** The Today card uses the header's deck colour with the saffron button, so it is the page's focal point. It names the plant it is about, with its stage drawing, for example "Note values · Faintest · withering, recall about 59%". A new learner sees a seed and the first skill to plant.
- **Phones.** The order is title, search, Today card, browser, then the side panels. The map is shorter on phones (340–440 px), so the small tree is not lost in sky.
- **Text size.** Labels, counts, legends, signs and search results are at least 13 px. Level labels are in sentence case, not all caps.

### Find and return

- **Search.** An ARIA combobox searches titles, ancestor paths and summaries. Ranking is exact title, then prefix, word prefix, substring and all-words match. Ties put skills first, then follow catalog order. Use `/` to focus search, the arrow keys to move, Enter to show a result in the tree, and Escape to close. When nothing matches, the query stays and Clear search and Browse areas are offered.
- **Recently opened.** The panel shows up to three unique skills, newest first, with "Today · The staff". It is stored per learner in this browser. A skill counts when its details, practice or check is opened. It is omitted for new learners.
- **Return.** "View in skill tree" after practice returns to the same leaf (`/?at=k-<concept>`). The skill bed links back to its subarea.

### Mobile

Below 640 px, the page starts in List view unless the learner chose Tree before. The choice is remembered. Skill details open as a bottom sheet with a visible Close button. Escape or tapping the backdrop returns to the topic. The Orchard link is hidden in the phone header to keep navigation on one line.

![Skill details as a bottom sheet on a phone](skill-tree-mobile-sheet.png)

### States

| State | Behavior |
| --- | --- |
| New learner | Show the full tree with unstarted leaves. The Today card offers to plant the first catalog skill, and recents are hidden. |
| Returning learner | Show due checks first, then Up next, then You're caught up with a calendar link. |
| Stale link | Select All skills and explain the change. |
| Load failure | Show the existing problem state with Try again. |

![Selected skill with its stage, due check and actions](skill-tree-leaf.png)

## Implementation

| Part | File |
| --- | --- |
| Catalog hierarchy in the garden response | [`loop.py`](../../apps/api/learningto_api/services/loop.py) (`catalog[].domain`, `areas`, `outline`), [`items.py`](../../apps/api/learningto_api/content/items.py) (`SkillSpec.domain`, `named_areas`) |
| Tree model, counts and search | [`lib/tree/catalog.ts`](../../apps/web/lib/tree/catalog.ts) |
| Tree drawing, camera and sign placement | [`lib/tree/geometry.ts`](../../apps/web/lib/tree/geometry.ts) |
| Leaf status and recents | [`lib/tree/leaf.ts`](../../apps/web/lib/tree/leaf.ts), [`lib/tree/recent.ts`](../../apps/web/lib/tree/recent.ts) |
| Screens | [`SkillTreeHome.tsx`](../../apps/web/components/tree/SkillTreeHome.tsx), [`TreeMap.tsx`](../../apps/web/components/tree/TreeMap.tsx), [`TreeSearch.tsx`](../../apps/web/components/tree/TreeSearch.tsx), [`TreePanels.tsx`](../../apps/web/components/tree/TreePanels.tsx) |
| Tests | `lib/tree/*.test.ts`. The tree scenario is in [`workbench.spec.ts`](../../apps/web/e2e/workbench.spec.ts). |

## Open questions and validation

- **Comparison.** Run the PDF's test with 8–12 learners for formative testing, comparing the tree with a plain list (the farm valley was retired, so use its earlier recordings as a baseline if needed). Use three jobs: find a named skill, browse from an area to a related skill, and return to a due check or recent skill. Include mobile, keyboard and screen-reader sessions.
- **Proposed thresholds.** Treat these as prototype targets only. At least 85% should find a named skill without help. Median time to the correct skill should be at least 25% faster than the plain list. Recall-start success and time should match or beat the current flow.
- **Recency ring.** Check whether learners notice and use it, or mistake it for progress.
- **Scale.** Test a larger catalog with long labels and deep branches. Use a catalog of more than 60 skills to check crown density and the eight-sign limit.
- **Area labels.** "Music" and "Math" are new author-set `domain` values. Confirm them when the first real use case is chosen.
