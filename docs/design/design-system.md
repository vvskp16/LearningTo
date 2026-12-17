# LearningTo design system

Status: living specification, v0.1. Approved items describe what the app does today and should keep. Proposed items await the founder's approval. Date: 2026-12-14.

## At a glance

- **Two kinds of rule.** **Approved** rules bind all UI work now. **Proposed** rules are recommendations: maintenance work must not apply them, and a redesign may adopt them only after approval. **Defect** marks something that breaks an approved rule; fix it when you touch that screen.
- **Purpose.** Help self-directed adults build skills they can still use after time away. Every screen serves one of five journeys, and the unaided check is the moment that matters most.
- **Feel.** Calm, competent and honest. Progress is earned, a lapse is forgiven, and nothing pressures the learner to keep a streak.
- **Keep.** Plant illustrations that encode real learning state, one saffron primary action per screen, a separate help colour, Space Grotesk with IBM Plex Sans, the focus ring, and reduced-motion support.
- **Improve (proposed).** One page width and canvas colour, a fixed type scale with 16 px body text, three radii and three elevations, disabled states that do not rely on opacity, and retiring generic treatments (monospace caps eyebrows, middle-dot strings, arrow-suffixed buttons).
- **Home is Today (approved).** One `AppHeader`, then today's mission beside the rotating 3D tree, which shows one earned stage per planted concept. The mission is the page's h1 and holds its only saffron action, chosen from the learner's state (`lib/home/mission.ts`); a concept whose last check missed is offered for relearning first. The hero holds the page's only tree, with a ring on markers whose check is ready. Progress (the action card, progress by area with a link to `/tree`, next checks) and skill beds follow. The catalog map and List view live at `/tree`. See [Home: Today](#home-today-approved-2026-12-14).
- **One stage vocabulary (approved).** Every screen takes stage words from `apps/web/lib/plant/stage-words.ts`: a picture name plus what it proves. See [Stage vocabulary](#stage-vocabulary-approved-2026-12-16).
- **Known defects.** Several labels are 11–12 px. Fixed 2026-12-16: the skill tree (`/tree`) now uses the header's 72rem container and the app's one canvas colour.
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

**Defect (fixed 2026-12-16).** `app/tree.css` overrode `--color-canvas` (`#f4f6f1`) on the skill tree. The override is gone, so every screen uses `#eef2f3`.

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

**Defect (fixed 2026-12-16).** The skill tree's `.tree-frame` was 78rem against the header's `max-w-6xl` (72rem). It now uses the same container and gutters, so at 1280 px the logo and the page title both sit at x≈88.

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

- **One header, one mission (2026-12-16, implemented for review).** Today opens with the approved `AppHeader` (Today, Skill tree, How plants grow) and a skip link ("Skip to today's task"). The hero has no brand, nav, task badge, avatar, evidence dialog or footer of its own, and sits inside `<main>`.
  - **Mission.** `todayMission()` in `lib/home/mission.ts` picks one of six states; "practise next" has a relearn variant. Its heading is the page's only h1 and comes first in reading order, with the date above it. Its button is the page's one saffron action, at least 44 px tall.
    - First visit: "Start a skill you can keep", one plain line about the product, and "Choose a skill", which scrolls to the first session and focuses its heading. A link that arrives as `/#first-h` or `/#skills-h` (such as the empty check's "Choose a skill") does the same once Today has loaded, smoothly unless reduced motion is on.
    - Lapsed with checks due: "Welcome back", what faded, that everything earned is kept, and "Start N checks".
    - Checks due: "N checks ready", the concepts by name, and "Start N checks".
    - Nothing due, and a check missed with no practice since: "Relearn <concept>", "Your last check missed this one. A few problems with help now; the next check opens a day after you practise.", and "Try a problem". It comes before any new concept (journey J4). A concept that is due again goes to the checks instead. `suggestedNext()` in `lib/home/today.ts` returns it with the reason `relearn`; the API's suggestion has the reason `next`.
    - Nothing due but checks scheduled: "Practise <concept>", when the next check opens, and "Try a problem".
    - Planted but no check yet: "Start with <concept>", saying the first check opens a day after the learner last practises it. It never says checks are clear.
    - Nothing due and nothing to practise: "Nothing to check today", when the next check opens, and "See your skills".
  - **Copy.** Sentence case, no arrow suffixes. Due checks are always "N checks ready" and "Start N checks", with the same count in the mission and the card below. The action card's buttons are secondary.
  - **Layout.** The hero content uses the page container (72rem) and, from 1024 px, the main column plus a 360 px side column: the tree and its key on the left, the mission and the selected-branch panel on the right. Below 1024 px the order is mission, tree, key, then the branch panel.
  - **Sizes and keys.** Hero text is at least 13 px and mission body text is 16 px. Desktop text is never smaller than phone text. Customize and Reset view are real buttons, 36 px tall on desktop and 44 px on phones. The branch labels and the concept markers are each one Tab stop; arrow keys, Home and End move within them and turn the tree. The live region announces only the selected concept or branch, with the branch's ready checks.
  - **3D tree restored (2026-12-17).** The founder found Today a downgrade without the real 3D tree, so the lower "Your skill tree" card (`components/tree/HomeGarden.tsx`, a WebGL scene) is back under the next-step card, beside the painted hero tree. It turns with drag or the rotate buttons, zooms with a two-finger pinch, a trackpad pinch or the − / + buttons (0.75× to 2.4×), and flies into a branch when an area, concept or "In focus" item is chosen: a concept's leaf is centred and magnified, an area framed more loosely ("All areas" or Reset view returns). It is not shown to a learner with nothing planted, whose "Your first session" already offers the same choice. The 2D silhouette remains the fallback without WebGL. The earlier one-tree decision (2026-12-16) is superseded; the "By area" card stays for now and overlaps its "Explore areas" list, which is open for the founder to settle. The "By area" card sits at the top of the side column: each area links to `/tree?at=`, says "N of M practised" (or "N concepts, not planted"), and adds "N recalled later" and "N checks ready" when non-zero. "Open the full skill tree" links to `/tree`.
  - **Timing words, one source (2026-12-16).** Every sentence on Today that names when a check opens reads `checkOpensAt` (`lib/api/garden.ts`): the later of the scheduler's `due_at` and a day after the last practice or answer seen, as the API schedules it. Words come from `opensWhen` and `nextCheckLine` (`lib/home/today.ts`): "Next check: tomorrow from 8:56 AM", "Saturday 19 Dec" (weekday said once). The rule is stated as a consequence ("Practising first can move it later, to a day after you practise"; "no sooner than a day after you last practise it") and never promises "a day after" when the real date is later.
  - **Hero details (2026-12-16).** The tree opens on the branch of the mission's concept, else the first planted branch. Hyphenated concept names do not break in the mission heading. The mission panel shares the page container's width at every size. Below 576 px Customize and Reset view sit in a strip under the tree, clear of branches and rotate arrows. With nothing due, the action card names the concept to practise without repeating the mission's "Try a problem" button. Day/Night is the plant-drawing look only (`LookSwitch`), not a page theme: the hero deck is always dark and Today has no night surface tokens.
  - **Check ready on the tree.** A marker whose check is ready carries a static 2 px ring in illustration saffron (`--th-due`, the blossom centre, not the `action` token) with a dark halo. Its name says "check ready", its label adds "Check ready" where labels show, and the branch panel says how many checks are ready on that branch and that their markers are ringed. The key adds "Check ready" with the ring drawing while any check is due. Nothing animates.
  - **Labels clear the controls.** As the tree turns, a branch label that would come within 24 px across or 8 px down of Customize or Reset view steps below (top corner) or above (bottom corner) it.
- **Opening view.** The supplied mockup guides the teal layout. The canvas projects a three-dimensional tree beside the learner’s mission. The key is one row of marker drawings with one or two words each (Not planted, Planted, Practised, Recalled, Held a week, Held a month) and no usage instructions; the rotate arrows and branch labels show how to use the tree. The tree itself says Planted, not Seed. On phones the key sits directly under the tree. Drag horizontally for a continuous turn. Hover or select a branch label to bring it forward. Arrow keys turn the focused canvas by one branch. Reduced motion disables inertia and animated focus.
- **Realistic wood (2026-12-15).** The Today tree stands upright with a slight sway. Bark has lengthwise fissures between weathered plates, forks are shaded, roots flare into the ground over a soft contact shadow, and bare side shoots carry no markers. Blossoms have cupped petals and stamens, apples a blush with streaks, and leaves a toothed margin.
- **Tree appearance.** Customize adjusts branch thickness, offshoot density, and the color and size of growth markers. Appearance preferences cannot add or remove progress. This browser stores the settings locally. Reset view returns to the initial angle and zoom. Reset all styles restores the palette and growth display without changing any learner records.
- **Concepts.** On phones the panels follow the tree and a picker replaces the small concept labels. Branches come from catalog topics or a skill without topics. Each open tip represents an unplanted concept. Planting gives it a small, pale, still-folded leaf bud (the "seed" stage in the lifecycle). Practice opens it into a full leaf. Unaided checks earn a blossom after a day, green fruit after a week and ripe fruit after a month. Selecting a marker shows the concept, its stage and the evidence required.
- **A living overview.** The 3D tree shows earned progress by skill, topic and concept, and the "By area" card says it in words. Learners can browse it with buttons or by selecting a branch in the scene. The [skill tree design](2026-12-skill-tree-home.md#3d-progress-tree-on-today) has the history of the tree on Today.
- **Checks first in the action card.** When any check is due, the card lists each due concept with its plant, skill, and stage and health in words, plus a secondary "Start N checks" (the hero mission holds the saffron one). The next concept (help allowed) follows as an optional "Afterwards, if you like"; a concept to relearn says "Relearn <concept>" and the relearn line there too.
- **Nothing due.** The card says so, names when the next check comes, and offers the next concept to practise ("Up next", or "Relearn <concept>" after a missed check).
- **First visit.** The first-session card explains the session in three steps. It takes the main column from 1024 px (so skill names and Plant stay on one line) and comes first on phones; "By area" follows in the side column. The learner chooses a skill from radio cards, and Plant stays disabled until they do; the app never plants a skill the learner did not choose.
- **Welcome back.** Shown in the hero mission when 14 days or more have passed since the last attempt or review. Every fact in it comes from the learner's data, and it says earned stages are kept.
- **Your skills.** One bed per planted skill, with concepts grouped by topic as tiles (plant, stage and health in words, next check date, Check ready tag). Unplanted skills appear as dashed beds with Plant. "See them as a tree" opens `/tree`.
- **Main and side columns.** Under "Your progress" the main column holds the action card (or the first session). The side column holds By area, Next checks by day, Recently opened, Keep this garden and the demo clock. Each section hides when it is empty. On phones it stacks below.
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

## Stage vocabulary (approved, 2026-12-16)

**Approved.** One module, `apps/web/lib/plant/stage-words.ts`, names every growth stage. No screen writes its own stage word.

| Stage | Picture name | Meaning (key word) | What it proves |
| --- | --- | --- | --- |
| none | (open ring) | Not planted | The skill is not in the garden yet. |
| Seed | Seed | Planted | You chose to learn it. |
| Sprout, Seedling, Sapling | same | Practised | You tried it, solved it with help, or solved a similar one alone. No check yet. |
| Blossom | Blossom | Recalled | You recalled it alone on an unseen problem a day or more later. |
| Green fruit | Green fruit | Held a week | It held for a week. |
| Ripe fruit | Ripe fruit | Held a month | It held for a month. |

- **Compact places** (both tree keys, status lines, search results, tiles) use the meaning on its own: "Recalled, holding well". **Detail places** (the concept panel, plant card, "How plants grow", the check log) use both: "Blossom — recalled".
- **One key.** Today's hero and `/tree` draw the same entries in the same order: Not planted, Planted, Tried not solved yet, Practised, Recalled, Held a week, Held a month, Faded, then Check ready for the ring (Today) or blue dot (`/tree`). Both trees list every marker they draw.
- **Next step is a goal.** "To reach Blossom: recall it on your own at least a day after you last practised it." Never past tense.
- **Honest health.** Until a check has held, nothing says "holding well" and no recall figure is shown: the words are "Practised, no check held yet". Health words and the recall gauge appear from Blossom on. Today shows no memory percentages.
- **Check counts.** "N checks ready" and "Start N checks" everywhere; no arrow suffix.
- **Tried is not practised.** A concept with only missed attempts reads "Tried, not solved yet" and does not count towards "N of M practised"; the count starts at the first solve (seedling).
- **One glyph set (approved, 2026-12-16).** `components/tree/StageGlyph.tsx` draws every stage as flat 2D art from the plant tokens, with a different silhouette per stage: open ring (not planted), seed on soil, sprout (two round leaves), seedling (stem with leaf pairs), sapling (small tree), blossom (flower on a stem), green fruit (small round apple), ripe fruit (large apple with a shine). The tree map, both keys, search, panels, concept lists and the check log all use it, so a stage looks the same everywhere. No animation, no glow.
  - **Faded** (thirsty, wilting, withering, dormant) only dulls the colours, so the stage still reads. **Needs first** (`needsFirst`) greys the drawing and adds a small arrow badge; it points to the earlier concept and is never a padlock, and the concept can still be opened.
  - `StageIcon` is hidden from assistive tech next to its stage word; with `named` it takes its name from `glyphName()` in `stage-words.ts`.
- Words only: the rules that earn a stage stay in `lifecycle.ts`.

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
| 2026-12-16 | Tree look matched to the founder's target image (`design/samples/tree-look/`): on Today and `/tree`, a smooth warm-brown tapered tree with few opaque, muted leaves drawn behind the wood; stage plants as gradient art (`components/tree/PlantArt.tsx`) sized about 70 px at 1280; a white name plus one stage-coloured line ("Blossom · Recalled") beside each plant, going name-only or hidden rather than drifting; area names that yield to labels; a thin warm-to-cyan lit path from the trunk to the selected plant; a teal halo and ring on the selected plant; glass card, controls bar and (on `/tree`) a mini-map. On phones `/tree` opens a non-modal peek sheet that expands with More. This supersedes the bark fissures in the 2026-12-15 realistic-wood rule and the "no glow" note on the glyph set: a static glow on the path and halo is allowed, with no animation loops or particles | Approved (founder) | The founder judged the first build far from the target and asked to fix the look itself, then set leaf density: "keep only few leaves ... opaque, just stay in background giving full tree feeling". Our stage words, "Needs X first" (no padlocks) and "Faded" (not Wilted) stay; no %, Mastered or streaks. |
| 2026-12-16 | One stage vocabulary from `lib/plant/stage-words.ts` (picture name plus meaning), one key for both trees, next steps worded as goals, no recall claim before a check holds | Approved (founder task) | The same stage had different names on Today, `/tree`, `/skills`, `/garden` and in the check log, and practice alone read as proof of recall. |
| 2026-12-16 | `/tree` takes in the approved redesign items: an info card left of the tree from 1024 px (the modal sheet on phones) with stage and meaning, "Needs first", "Opens next", the next step and one action; one controls bar (Zoom out, Zoom in, Reset view, Flat view) over the tree's bottom-right from 640 px and under it on phones, 44 px targets; soft "Needs <X> first" on the card and sign for an unpractised concept, never a lock; "Most faded" on the Today card only for a concept that had held a check and is now due | Approved (founder, redesign brief) | The founder approved the outside redesign's inspector, controls and soft prerequisites, adapted to our rules. Rotate is not built: `/tree` is a flat map with no turning view. Prerequisites come from planted skills only, so an unplanted concept shows none. |
| 2026-12-16 | One 2D stage glyph set (`components/tree/StageGlyph.tsx`): a distinct flat silhouette per stage, a gentle faded colour treatment and a muted "needs first" arrow badge (never a padlock), used by the tree map, both keys, search, panels, concept lists and the check log. A concept with only missed attempts reads "Tried, not solved yet" and is not counted as practised | Approved (founder, redesign brief) | The founder approved distinct stage drawings and soft prerequisites from the outside redesign. Review found `/tree` drew Not planted as a leaf outline while Today drew an open ring, and Today counted "1 of 4 practised" beside "Practised, not solved yet". Follow-up: the Today hero tree draws its markers as these same glyphs (HTML on the marker buttons, not canvas art), and both keys come from one list, `KEY_ENTRIES` in `stage-words.ts`: Not planted, Planted, Tried not solved yet (sprout), Practised (seedling and sapling), Recalled, Held a week, Held a month, Faded (dulled sapling), then Check ready as a ring around any marker (a state, not a stage). Marker names sit clear of the selection ring; on phones a tap on a marker scrolls the info card into view. Leaf, flower and fruit colours in Customize no longer change markers (sizes still do). |
| 2026-12-16 | Today hero takes in the approved redesign items: the branch panel is an info card (concept name, stage word and meaning, "Needs first", "Opens next", one outlined secondary action; the mission keeps the only saffron action); the selected and check-ready concepts show name and stage beside their marker; branch labels and marker labels steer clear of every marker and of each other; Rotate, Reset view, Customize and Flat view (`/tree?view=list`) sit in one controls bar (bottom-right over the tree, a strip under it on phones, 44 px targets). Copy: "faded" only for concepts that had held a check, otherwise "N checks are ready"; the action card is "Today's checks"; concept names stay unbroken in the hero line | Approved (founder, redesign brief) | Review findings: "faded" was claimed for concepts that never held a check, "3 checks ready" was both the h1 and a card h2, "clef notes" orphaned, and a branch label covered a check-ready marker. Prerequisites come from `lib/tree/concept-links.ts`; they never lock a concept. |
| 2026-12-17 | `/tree` takes the founder's second target image as its floor: on screens 1024px and wider the scene runs edge to edge under the app header, with the title kept for screen readers and the search, "Stages earned N of M" progress and a "N checks ready" chip inside the glass bar; the canopy is dense and glossy (bright layered greens with highlights and veins, about a fifth of leaves crossing in front of the wood), the wood warmer with a stronger grain and a slimmer trunk; the selected label keeps the short status line (the long qualifier lives on the info card); plants are drawn larger (72px from 1100px wide) with wider spacing, below 1360px the bar's breadcrumb keeps the first crumb, the parent and the current page, and on wide screens the info card comes before the map in reading order with the next-step card after it. Supersedes "few opaque, muted leaves" from the 2026-12-16 tree look. Second pass, side by side with the target: on a wide screen the app header gives way to the glass bar itself, which now carries the brand, breadcrumb, search, progress, checks chip and a round menu to Today, Skill tree and How plants grow (the List switch moves to the controls' Flat view); the scene starts at the top of the window and the camera zooms in so boughs reach every edge; boughs bend in their own curves and long bare boughs sweep to each side; leaves are slim and teal-green; the lit path is faint; the card's back and close sit in the breadcrumb, its labels read "Builds on" and "Open skill", Practise is a quiet blue; the controls are Reset view, Flat view and square − / +. The app's "never a padlock" rule for needs-first seeds stays, so those keep their arrow badge. A third pass after an independent side-by-side review: the bar is 54px with a roomier menu list (Escape closes only the menu), the info card floats over the scene, fewer and larger leaves, five thicker tapering scenery boughs and a wider trunk, a glowing teal selection ring, a lighter mini-map viewport and a brighter area name on the wood. A fourth pass added thin curving forks with leaf tufts, plants at 82px, always-visible names for the selected concept's "Builds on" and "Opens next" concepts, a label keep-out around the selection ring, and a phone camera that leaves room for the controls column. A fifth pass cleared foliage from a corridor around every concept name, put names to the right of their plants by default, thickened concept boughs so plants sit on wood, and kept names clear of the amber check-ready rings. A sixth pass made concept boughs thicker still and halved the hairline side twigs, so plants sit on wood and the tree is less busy. On a phone the key is hidden while the detail sheet is open, and check-ready names only take priority on wide screens (on a phone they collided with their neighbours). Not built: the target's Turn/Pan modes (the map is a 2D pan and zoom), its painterly swirling-light render and the padlock. | Approved | Founder request, 2026-12-17: the curvier painted target is out of reach in code, this one is the minimum. |
| 2026-12-17 | Bring the 3D "Your skill tree" card back on Today and add pinch, trackpad-pinch and − / + zoom: the founder judged the painted-only Today a downgrade (not realistic, no 3D motion, no phone zoom, no branch focus). Supersedes the 2026-12-16 one-tree decision. | Approved | Founder request, 2026-12-17. Open for the founder: Today now has two trees (the lower one is sparser and keeps its own selection), and "By area" overlaps "Explore areas". |
| 2026-12-16 | Today has one header and one mission: remove the hero's own header, nav, task badge, avatar, evidence dialog and footer; make the state-aware mission the h1 and the only saffron action; align the hero to the page container. Follow-up the same day: relearn a missed check first, one tree (the lower tree card replaced by "By area"), a check-ready ring on hero markers, branch labels clear of the stage controls | Implemented for review | Founder direction keeps the 3D tree and daily mission. The 2026-12-16 audit found that Today read as two products with two navs and two primary actions, and that the hero's text, targets and keyboard order were below the approved rules. |
| 2026-12-15 | Draw a planted concept as a small leaf bud, not a seed; replace the hero legend panel and footer hints with a one-row key; make the trees upright with realistic bark, roots, blossoms and fruit | Approved | Founder requested it: a bud reads as the leaf to come, and the tree should explain itself without instructions. The lifecycle keeps its "seed" stage name in data and other screens. |
| 2026-12-15 | Show one earned marker per planted concept in both Today trees | Approved | Every marker represents learner progress. Only branch structure may be decorative. |
| 2026-12-14 | Start Today with the illustrated tree and mission | Implemented for review | Match the supplied mockup while keeping the existing progress and practice tools accessible below. |
| 2026-12-14 | Skill tree replaces the farm valley as home | Superseded (tree kept at `/tree`) | [Skill tree home](2026-12-skill-tree-home.md) |
| 2026-12-14 | Approved/Proposed/Defect labels; maintenance vs redesign rules | Approved | Lets small fixes stay consistent while a redesign can still question the system |
| 2026-12-14 | P1–P9 above | Proposed | From the 2026-12-14 environment audit and screen measurements; awaiting the founder |
| 2026-12-14 | Home is the pilot screen for the new design workflow | Approved | It is seen on every visit and decides whether a learner starts a due check (J3, J4) |
| 2026-12-14 | Home pilot direction: a mix of B (today first) and C (skill beds as "Your skills"); the tree moves to `/tree`, one link away | Approved | Founder chose the mix after the [pilot directions](../../design/samples/pilot-home/README.md). Supersedes the skill tree as home; the tree itself stays |
| Latest home direction | Put the interactive 3D progress tree on Today beside the next action | Approved | Founder requested the natural 3D tree with configurable leaves, blossoms and fruit. The catalog and List view stay at `/tree`. |
