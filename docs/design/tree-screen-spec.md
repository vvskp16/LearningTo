# Skill tree screen spec (`/tree`)

Status: Proposed, waiting for the founder's decisions below. Date: 2026-12-17. Until each decision is made, the Approved rules in the [design system](design-system.md) stand.

## At a glance

- **Target.** The founder's minimum target is [`design/reference/tree/minimum-target.webp`](../../design/reference/tree/minimum-target.webp) (1344x756, 2026-12-17). The ideal ("more curves and blue apple") and the 2026-12-16 Gemini image are not in the repo yet; see [design reference](../../design/reference/README.md#missing-images).
- **Gate.** `node scripts/ui-target-check.mjs tree` must score 80 or more before the screen is reported as matching. On 2026-12-17 production scored 57 and the best PR #13 build 68.
- **Two decisions come first:** painted or drawn art, and a fixed hand-placed layout or the layout engine. They decide most of the score; the rule conflicts below decide little of it.
- **Six rule conflicts need a side chosen.** Padlock, Wilted, the Turn and Pan controls, percentages, Mastered and streaks. Each row gives both options.

## Decision 1: painted or drawn art

| Option | What it means | Cost |
| --- | --- | --- |
| A. Painted | Trunk, boughs and stage plants are painted images made to match the target (generated, then cut out), with the clickable SVG and HTML labels, rings and hit areas on top. | Breaks "Plants are drawn from shapes by `components/plant/engine.ts`" and "Plants are drawn in code, not from stock imagery or photos" in the design system. Needs an image set per stage and a way to regenerate it. Faded and Needs first become image variants, not colour filters. |
| B. Drawn | Keep code-drawn SVG and CSS art, as now. | Four review rounds on 2026-12-17 stayed at 60 to 65% by eye against this target, mainly the painterly trunk, twisting branches and glossy leaves. Expect the gate to be hard to pass without a much richer drawing. |

## Decision 2: fixed layout or layout engine

| Option | What it means | Cost |
| --- | --- | --- |
| A. Fixed composition | One hand-placed tree per skill view, like the target and the [tree-look mockup](../../design/samples/tree-look/README.md) (which scored 71 while production scored 57). Concepts fill named slots on the boughs. | Needs a rule for more concepts than slots: for example the selected topic's concepts take the slots and the rest stay in the mini-map and List view. Slots are authored per skill. |
| B. Layout engine | Keep `lib/tree/geometry.ts` and `components/tree/treePaint.ts`, which grow the tree from the catalog ("the same catalog always paints the same tree"). | Works for any catalog without authoring, but cannot reproduce a composed picture. |

## Rule conflicts

Each row is something the target shows that an Approved rule forbids or replaces. Option A keeps the rule; option B follows the target.

| # | Target shows | Approved rule now (source) | A. Keep the rule | B. Follow the target |
| --- | --- | --- | --- | --- |
| 1 | Padlock and "Seed · Locked" on Intervals | "Needs first" greys the drawing and adds an arrow badge, "never a padlock"; the concept can still be opened ([design system](design-system.md), glyph set, 2026-12-16) | "Seed · Needs Bass clef notes first" with the arrow badge | Lock icon and "Locked"; decide whether a locked concept can still be opened |
| 2 | "Wilted · Check ready" with a drooping flower and a watering can | "Faded" not "Wilted"; faded only dulls the stage colours so the stage still reads (2026-12-16 tree-look decision) | Dulled blossom, "Faded · Check ready", no watering can | Drooping plant art, "Wilted", watering-can icon for a ready check |
| 3 | Turn, Pan, Reset view, Flat view, zoom | `/tree` is a flat map; "Rotate is not built"; the bar holds Zoom out, Zoom in, Reset view and Flat view (2026-12-16 info card and controls decision) | Keep the four controls | Add Turn (rotate the tree) and Pan as modes, which needs a turning view on `/tree` |
| 4 | Percentages ("In Progress 42%", "100% Retained"), in the 2026-12-16 Gemini image | No % until a check has held; Today shows no memory percentages ("Honest health"; tree-look wording mapping) | Stage words and "Stages earned of 7" | Show a percentage, and define what it measures honestly |
| 5 | "Mastered", in the 2026-12-16 Gemini image | "Ripe fruit · Held a month"; no Mastered (2026-12-16 tree-look decision) | Keep "Held a month" | Say "Mastered" for ripe fruit |
| 6 | Streak, canopy maturity and "Water Tree", in the 2026-12-16 Gemini image | No streaks, no loss framing (design principle 4, Forgiving return) | "Stages earned" and "N checks ready" | A streak or maturity meter |

The minimum target already uses "Ripe fruit · Held a month" and "Green fruit · Held a week", so rows 4 to 6 only matter if the Gemini image becomes a target. Rows 1 to 3 change small areas of the picture, so either choice moves the score by a point or two; decisions 1 and 2 move it by tens.

## Also open

- The target's bar reads "5 of 7 stages earned"; the Gemini image said 8. `GROWTH_STAGES` has 7.
- The target has no sapling plant; the app has one (Practised). Keep it or fold it into seedling.
- Phone layout is not in the target. The tree-look `phone.html` mockup is the only reference.

## Decisions

| Date | Decision | Status |
| --- | --- | --- |
| 2026-12-17 | Spec opened with the target, the gate and the conflicts above | Proposed |
