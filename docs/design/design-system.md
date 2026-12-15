# LearningTo design system

Status: living specification, v0.1. Approved items describe what the app does today and should keep. Proposed items await the founder's approval. Date: 2026-12-14.

## At a glance

- **Two kinds of rule.** **Approved** rules bind all UI work now. **Proposed** rules are recommendations: maintenance work must not apply them, and a redesign may adopt them only after approval. **Defect** marks something that breaks an approved rule; fix it when you touch that screen.
- **Purpose.** Help self-directed adults build skills they can still use after time away. Every screen serves one of five journeys, and the unaided check is the moment that matters most.
- **Feel.** Calm, competent and honest. Progress is earned, a lapse is forgiven, and nothing pressures the learner to keep a streak.
- **Keep.** Plant illustrations that encode real learning state, one saffron primary action per screen, a separate help colour, Space Grotesk with IBM Plex Sans, the focus ring, and reduced-motion support.
- **Improve (proposed).** One page width and canvas colour, a fixed type scale with 16 px body text, three radii and three elevations, disabled states that do not rely on opacity, and retiring generic treatments (monospace caps eyebrows, middle-dot strings, arrow-suffixed buttons).
- **Home is Today (approved).** The page title comes first, then the rotating tree with one earned stage per planted concept beside today’s mission, then the Today card and skill beds. Today has one tree. The shared app header is the only header. The catalog map and List view live at `/tree`. See [Home: Today](#home-today-approved-2026-12-14).
- **Known defects.** Home page width (78rem) does not match the header (72rem), so their left edges differ. Home uses a different canvas colour from every other screen. Several labels are 11–12 px.
- **References.** For maintenance, the running app plus the approved baselines in `apps/web/e2e/visual.spec.ts-snapshots/`. Farm, orchard and valley studies are historical and are not design references.

## How to use this spec

| Work type | What the spec asks |
| --- | --- |
| **Maintenance** (a fix, a new state, copy, a small feature on an existing screen) | Follow **Approved** rules and existing components exactly. Fix a **Defect** on the screen you touch. Do not apply **Proposed** rules. |
| **Redesign** (a new screen, or a deliberate change of a screen's structure or look) | Start from the journeys and principles. You may challenge any rule, including approved ones. Record each change as a decision below, marked Proposed until the founder approves it. |

When this spec and the code disagree, the approved rule wins and the code is a defect. When the spec is silent, use the frontend-design skill's judgement and add the decision here.

## Product, learners and journeys

**Learner.** An adult learning on their own who wants to keep a checkable capability, such as naming notes on a staff or adding two-digit numbers in their head, weeks later ([product vision](../strategy/product-vision-and-strategy.md)).

**Job.** "When I study something I want to use later, help me practise it, find out what I can still do without help, and know when to revisit it."

| Journey | Screens | What must be obvious |
| --- | --- | --- |
| J1 First visit: find and plant a skill | `/` (first session), `/skills/[id]` | What LearningTo does, and the one first step |
| J2 Practise with help | `/practice/[concept]` | The problem, the choices, and that help is allowed and costs nothing |
| J3 Return for an unaided check | `/` → `/check` | That checks are ready, what a check proves, and that it is one answer with no help |
| J4 Come back after a lapse | `/`, `/check` | What faded, that nothing earned is lost, and the way back |
| J5 Browse and understand progress | `/` (Your skills), `/tree`, `/skills/[id]`, `/garden` | Where each capability stands and what to tend next |

The **check** is the product's proof. Its success measure is 30-day unaided success, so any screen that leads to a due check should make returning easy, without false urgency.

## Design principles

1. **Honest growth.** Show only progress the learner earned, and keep practice with help visibly separate from unaided proof. *Evidence:* the [recall product](../strategy/2026-12-recall-product.md) separates assistance from evidence.
2. **One next step.** Each screen has one primary action, chosen from the learner's state (new, growing, due, lapsed).
3. **Quiet during the task.** Practice and checks remove decoration and keep attention on the problem. *Evidence:* [motivation notes](../science/notes/motivation_metaphor_load.md), cognitive load and seductive details.
4. **Forgiving return.** Fading is shown gently and always paired with the way back. No streaks, no loss framing. *Evidence:* same notes, streaks and loss aversion.
5. **The metaphor carries information.** Plants and the tree show real state (stage, health, due). Their value as a progress aid is a hypothesis under test, so they must never hide plain-language status.

## Visual identity

**Approved.**
- Plants are drawn from shapes by `components/plant/engine.ts`, from the learner's real lifecycle state. They are the product's distinctive element.
- Saffron (`action`) is reserved for the single primary action on a screen.
- Help uses its own teal-blue (`help`, `help-bg`), so asking for help never looks like the main action.
- Space Grotesk for display headings, IBM Plex Sans for everything else.

**Proposed.**
- **P1. Reconsider the deep-teal "deck" header.** The palette header comment says it was "carried over from TestAutopsy". The header is the strongest colour on every screen but says nothing about learning or growth. A redesign should test a quieter header that lets plants and the primary action lead.
- **P2. Retire generic treatments, keep their information.** These would be replaced:
  - monospace ALL-CAPS eyebrows ("PRACTICE · HELP ALLOWED")
  - middle-dot meta strings ("1 skill · 3 topics · 12 concepts")
  - arrows appended to buttons
  - one card style for everything

  The practice-versus-check mode label does a real job for honest growth, so it stays, in a stronger and more readable form.

## Tokens

Tokens live in `apps/web/app/globals.css` (`@theme`). Use Tailwind utilities generated from them (`bg-canvas`, `text-ink-2`, `font-display`). Add a token before inventing a value.

### Colour (approved roles)

| Token | Role |
| --- | --- |
| `canvas`, `surface`, `sunk` | Page background, raised panels, recessed areas (figures, inputs) |
| `ink`, `ink-2`, `ink-3` | Primary, secondary and tertiary text. `ink-3` is the lightest allowed on `canvas` |
| `rule`, `rule-strong` | Hairlines and dividers; control borders |
| `deck`, `deck-2`, `deck-rule`, `on-deck`, `on-deck-2` | Header band and dark surfaces (see P1) |
| `action`, `action-edge`, `on-action` | The one primary action |
| `help`, `help-bg` | Help ladder and hints |
| `link` | Text links |
| `grow` | Earned growth and success |
| `attn` | Needs attention: fading, errors the learner can fix |
| `--leaf-*`, `--soil-*`, `--fruit-*`, … | Illustration only. Never use for UI controls or text |

**Defect.** `app/tree.css` overrides `--color-canvas` (`#f4f6f1`) for home only; every other screen uses `#eef2f3`.

**Proposed.**
- **P3. One canvas colour across the app.** Chosen in the pilot.
- **P4. Add semantic status tokens.** `success` (alias of `grow`), `warning` (alias of `attn`) and `danger` (new, for errors the learner cannot fix), each with a `*-bg` tint. Status must never be shown by colour alone.

### Typography

**Approved.**
- Display font only for h1 and h2.
- Body and UI text use IBM Plex Sans.
- Monospace only for numbers that are compared (recall %, days, the garden link).

**Measured today.**
- Up to 12 sizes appear on one page (11 to 44 px).
- `text-sm` (14 px) is the most common body size (61 uses).
- `text-[11px]` appears 14 times.

**Proposed.**
- **P5. Fixed type scale.** Every size comes from this scale; no arbitrary `text-[Npx]`.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Caption (legends, metadata) | 13 / 18 | 400–500 |
| Small (secondary UI) | 14 / 20 | 400–500 |
| Body | 16 / 24 | 400 |
| Lead | 18 / 28 | 400 |
| Title (h3, card titles) | 20 / 28 | 600 |
| Heading (h2) | 24 / 32 | display 700 |
| Page title (h1) | 32 mobile, 40 desktop / 1.1 | display 700 |

Nothing under 13 px. Body copy that a learner reads in full (problems, feedback, explanations) is 16 px.

### Spacing (approved)

- Tailwind's 4 px scale.
- Use steps 1, 2, 3, 4, 6, 8, 12 and 16 (4 to 64 px). Today's code already concentrates on 1–6.
- Related items sit 8–12 px apart, groups 24 px, sections 48–64 px.
- No arbitrary spacing values.

### Radius and elevation

**Measured today.**
- Radii: 4, 6, 8, 9, 14 px and full.
- Seven distinct shadows.

**Proposed.**
- **P6. Three radii and three elevations.**
  - Radii: `sm` 6 px (controls, chips), `md` 12 px (panels), `full` (pills, avatars).
  - `flat`: border only, for panels on the canvas.
  - `raised`: popovers, the search list and map labels.
  - `overlay`: bottom sheets and dialogs.
  - Hierarchy comes from size and spacing first, then elevation.

## Layout and responsive behaviour

**Approved.**
- Mobile first.
- Review widths: 390, 768, 1280 and 1440 px.
- At 640 px the header nav joins the top row. The skill tree (`/tree`) starts in Tree view from 640 px and in List view below it.
- Main content plus a 320–360 px side column is the pattern for home, practice and check.

**Defect.** The header container is `max-w-6xl` (72rem) but home's `.tree-frame` is 78rem. At 1280 px the logo sits at x≈88 and the page title at x≈40. Header and page must share one left edge.

**Proposed.**
- **P7. One page container.** Add a `--page-max` token (72rem) with 16 px gutters (24 px from 640 px), used by the header and every page.
- **P8. Grids by width.**
  - 390 px: one column.
  - 768 px: one column with a wider measure.
  - 1024 px and up: main plus side column.
  - Reading text never wider than about 70 characters.

## Navigation and components

**Approved components.**
- `AppHeader`: Today, Skill tree and How plants grow, plus the Day/Night plant switch where plants are drawn.
- Breadcrumbs.
- `lib/ui.ts` buttons:
  - `primary`: saffron, one per screen.
  - `secondary`.
  - `help`.
  - `quiet` (text).
- `Choices`: radio group with letter keys.
- `HelpLadder`: smallest hint first.
- `PlantCard`.
- `TreeMap` and List view: one shared selection in `?at=`.
- `TreeSearch`: combobox, `/` shortcut.
- `Loading` and `Problem` (`components/app/States.tsx`).

**Approved rules.**
- Reuse these components before writing new ones.
- No component library: the stack is Tailwind tokens plus local components.
- Icons are simple custom SVG at 16 or 20 px with `aria-hidden`, next to a text label.

**Proposed.**
- **P9. Disabled controls stop using opacity alone.** They use `sunk` fill, `rule` border and `ink-3` text. "Check answer" at 45 % saffron still reads as an active button.

## Home: Today (approved 2026-12-14)

The founder approved a mix of pilot directions B and C ([pilot directions](../../design/samples/pilot-home/README.md)). Code: `apps/web/components/home/`, helpers in `apps/web/lib/home/today.ts`.

- **Opening view.** Under the shared app header and the page title, the supplied mockup guides the teal tree band. It has no header of its own. The canvas projects a three-dimensional tree between the growth legend and the learner’s mission. Drag horizontally for a continuous turn. Hover or select a branch label to bring it forward. Arrow keys turn the focused canvas by one branch, and only the front branch's growth markers are in the Tab order. The band keeps to the page width, so its panels line up with the header and title. Concept names move apart when tips are close and wrap rather than run under a panel. On phones the mission card comes straight after the tree, the marker key folds under "What the markers mean", and the how-it-works footer is hidden. After 14 days away, the mission opens with the welcome-back message. Text in the band is at least 13 px. The mission's action is an outline button, so the Today card keeps the one saffron action. Reduced motion disables inertia and animated focus.
- **Tree appearance.** Customize adjusts branch thickness, offshoot density, and the color and size of growth markers. Appearance preferences cannot add or remove progress. This browser stores the settings locally. Reset view returns to the initial angle and zoom. Reset all styles restores the palette and growth display without changing any learner records.
- **Concepts.** On phones the panels follow the tree and a picker replaces the small concept labels. Branches come from catalog topics or a skill without topics. Each open tip represents an unplanted concept. Planting gives it one seed. Practice replaces that seed with a leaf. Unaided checks earn a blossom after a day, green fruit after a week and ripe fruit after a month. Selecting a marker shows the concept, its stage and the evidence required.
- **One tree.** The rotating tree is the only tree on Today. Learners browse it by dragging, with the arrow keys, or by selecting a branch label. The catalog map and List view at `/tree` give the full hierarchy. The [skill tree design](2026-12-skill-tree-home.md#rotating-tree-on-today) has the details.
- **Checks first in the action card.** When any check is due, the card lists each due concept with its plant, skill, and stage and health in words, plus one primary "Start N checks". A link above the tree takes phone users to the card. The next concept (help allowed) follows as an optional "Afterwards, if you like".
- **Nothing due.** The card says so, names when the next check comes, and offers the next concept to practise.
- **First visit.** The first-session card sits under the tree band at full width, with the steps beside the skill choice on wide screens. It explains the first session in three steps. The learner chooses a skill from radio cards, and Plant stays disabled until they do; the app never plants a skill the learner did not choose.
- **Welcome back.** Shown when 14 days or more have passed since the last attempt or review. Every fact in it comes from the learner's data, and it says earned stages are kept.
- **Your skills.** One bed per planted skill, with concepts grouped by topic as tiles (plant, stage and health in words, next check date, Check ready tag). Unplanted skills appear as dashed beds with Plant. "See them as a tree" opens `/tree`.
- **Side column.** Next checks by day, Recently opened, Keep this garden and the demo clock. Each section hides when it is empty. On phones it stacks below.
- **Tokens added.** `--text-caption` (13/18). The stage-glyph colours (`--tree-leaf-*`, `--tree-stage-bg`) moved to `:root` so glyphs draw outside the tree.

## Feedback and states

| State | Approved convention | Proposed change |
| --- | --- | --- |
| Loading | `Loading` with `role="status"` and a pulsing dot | Skeletons only where layout shift is visible |
| Empty | Say why it is empty and when that changes; offer the next step ("Nothing to check yet… first check opens a day later") | — |
| Error | `Problem` with `role="alert"`; say what to do next | Use `danger` for errors the learner cannot fix (P4) |
| Success | Inline at the place of action. Growth is shown on the plant, in words and drawing | — |
| Hover | Darken or tint the surface; never the only signal | — |
| Focus | 3 px `deck` outline, 2 px offset, on every focusable element | Keep, even if P1 changes the header |
| Disabled | `opacity-45` | P9 |
| Planted (Today) | After planting, the card says "<Skill> is planted" and takes focus, and a polite announcement confirms it; if checks are due, focus goes to the new skill's heading in Your skills | — |
| Selected / pressed | `aria-pressed` or `aria-current` plus a visible change other than colour | — |

Feedback on an answer appears at the choices, not in a toast. Announcements use `role="status"` (polite) or `role="alert"` (needs action).

## Accessibility (approved, WCAG 2.2 AA)

- Contrast:
  - 4.5:1 for text.
  - 3:1 for large text, control borders and focus indicators.
- Text sizes as in the type scale.
- Targets 24 × 24 px minimum. The primary action on phones is at least 44 px tall.
- Every control has an accessible name. Every page has one h1 and no skipped heading levels.
- Full keyboard use, with visible focus and a logical tab order.
- Plants and stages always have a text equivalent. Colour is never the only signal.
- `prefers-reduced-motion` is respected (`useReducedMotion`).
- `scripts/ui-shot.mjs` checks most of these mechanically (see the [review checklist](review-checklist.md)).

## Illustration and motion

**Approved.**
- Illustration shows state: stage, health and due.
- Plants are drawn in code, not from stock imagery or photos.
- During a task, the only illustration is the concept's own plant beside the problem.
- Motion explains a change (growth after an earned stage, a panel opening) and is skipped under reduced motion.
- No looping or ambient animation.

## Approved references

- **The running app.** Capture it with `scripts/review-stack.sh` and `scripts/ui-shot.mjs --seed=growing`.
- **Approved visual baselines.** `apps/web/e2e/visual.spec.ts-snapshots/` (Today and the tree for a new learner, the garden and the empty check, at 390 and 1280 px).
- **Recall-cycle flow.** [`design/samples/recall-cycle.html`](../../design/samples/recall-cycle.html) for the order of steps, not for visual style.
- **Historical, not references.**
  - [`design/samples/field.html`](../../design/samples/field.html)
  - [`design/samples/orchard.html`](../../design/samples/orchard.html)
  - [`valley-in-app.png`](valley-in-app.png)
  - `apps/web/public/orchard-*`

  They record the retired farm and orchard. Keep them for history; do not match them.

## Decisions

| Date | Decision | Status | Rationale |
| --- | --- | --- | --- |
| 2026-12-15 | Today keeps one tree: the rotating tree band. The three.js progress tree card and its dependency are removed | Approved | The founder chose it after review. Two trees stacked on one page had different legends and repeated the same controls |
| 2026-12-15 | Show one earned marker per planted concept in both Today trees (superseded: one tree) | Approved | Every marker represents learner progress. Only branch structure may be decorative. |
| 2026-12-15 | One header on Today, title before the tree band, first session at full width, band text at least 13 px | Implemented (maintenance) | The band's own header duplicated the app header and its My Progress link led to an empty anchor; the side column squeezed the skill cards. Fixes approved rules on text size, targets and one saffron action |
| 2026-12-15 | Start Today with the illustrated tree and mission | Implemented for review | Match the supplied mockup while keeping the existing progress and practice tools accessible below. |
| 2026-12-14 | Skill tree replaces the farm valley as home | Superseded (tree kept at `/tree`) | [Skill tree home](2026-12-skill-tree-home.md) |
| 2026-12-14 | Approved/Proposed/Defect labels; maintenance vs redesign rules | Approved | Lets small fixes stay consistent while a redesign can still question the system |
| 2026-12-14 | P1–P9 above | Proposed | From the 2026-12-14 environment audit and screen measurements; awaiting the founder |
| 2026-12-14 | Home is the pilot screen for the new design workflow | Approved | It is seen on every visit and decides whether a learner starts a due check (J3, J4) |
| 2026-12-14 | Home pilot direction: a mix of B (today first) and C (skill beds as "Your skills"); the tree moves to `/tree`, one link away | Approved | Founder chose the mix after the [pilot directions](../../design/samples/pilot-home/README.md). Supersedes the skill tree as home; the tree itself stays |
| 2026-12-15 | Put the interactive 3D progress tree on Today beside the next action | Approved | Founder requested the natural 3D tree with configurable leaves, blossoms and fruit. The catalog and List view stay at `/tree`. |
