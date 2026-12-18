# UI review checklist

Status: active. Used by the visual-reviewer agent and by anyone reviewing a LearningTo screen. Date: 2026-12-14, heuristic review added 2026-12-18.

## At a glance

- **Review what rendered.** Judge screenshots and interactions captured with `scripts/ui-shot.mjs`, never the implementer's description or the code alone.
- **Machines check the measurable.** `ui-shot.mjs` reports page errors, failed requests, stuck loading, sideways overflow, unnamed controls, missing focus indicators, small text, low contrast and small targets. A clean report does not mean the design is good.
- **People judge the rest.** Usability, hierarchy, consistency, craft and interaction quality need a reviewer's eyes, using the questions below and the ten heuristics, which every screen must pass.
- **Report by severity.** Blocker, Major or Minor, each with the screenshot, what is wrong, why it matters to a learner, and a concrete fix.
- **A screen with a target image must match it.** Below the target's minimum score, or below an 85% estimate by eye, is a Blocker.

## How to run a review

1. Start the seeded stack: `bash scripts/review-stack.sh` (web on `localhost:3100`, throwaway data).
2. Capture: `node scripts/ui-shot.mjs <routes> --seed=growing --states` and, for first-visit screens, `--seed=new`. Add `--seed=lapsed` for return-after-absence screens and `--widths=all` before approving a redesign.
3. Read `report@<seed>.md`, then look at every PNG. Use `--dpr=2 --mode=view` when judging type and alignment closely.
4. For a change, compare with `node scripts/ui-compare.mjs --before=.ui-shots/before --after=.ui-shots/after`.
5. Walk the main task with the keyboard and at phone width, using the states in `scripts/ui-states.mjs` or your own Playwright steps.

## Automated by ui-shot.mjs (fail the run)

| Check | Threshold |
| --- | --- |
| Page errors, console errors, failed requests, HTTP 4xx/5xx | None |
| Loading indicator still visible | Gone within 15 s |
| Sideways scrolling | None at any captured width |
| Interactive element without an accessible name | None |
| Focus stop without a visible indicator (outline or ring) | None |

## Automated by ui-shot.mjs (reported, judged by the reviewer)

| Check | Target from the design spec |
| --- | --- |
| Text under 13 px | None, except where the spec allows it for tabular or legend text |
| Contrast below WCAG AA | None. Text over gradients or images is not measured: check by eye |
| Targets under 24 × 24 px | None, except inline text links |
| Heading outline | One h1, no skipped levels |
| Tab order | Follows reading order. Primary action reachable early |

## Target match (when the screen has a target image)

| Check | Threshold |
| --- | --- |
| `node scripts/ui-target-check.mjs <name>` score | At least the target's `min` in [`design/reference/targets.json`](../../design/reference/targets.json) (80 for the tree) |
| Reviewer's own estimate of the match, from the side-by-side | At least 85% |

Either below its bar is a Blocker. Report the number in the verdict line, for example "Needs changes: target 68 of 80, estimate 60%". Never write "close" or "matches" below the bar. Places where the target breaks an Approved rule are judged against the screen's spec, not counted as misses.

## Judged by the reviewer

**Usability**
- Can a learner tell within five seconds what this screen is for and what to do next?
- Is there one primary action, and is it the right one for this learner's state (new, growing, lapsed)?
- Does every state (loading, empty, error, success, disabled) tell the learner what happened and what to do?
- Can the main task be finished at 390 px with a thumb, and with the keyboard alone?

**Hierarchy**
- One focal point per screen. Size, weight, color and position agree on what matters most.
- Secondary information is quieter, not just smaller. Nothing competes with the primary action.

**Visual consistency**
- Colors, type sizes, spacing and radii come from the tokens in `apps/web/app/globals.css` and the [design spec](design-system.md).
- The same thing looks and behaves the same on every screen: buttons, cards, chips, page width, header alignment.

**Craftsmanship**
- Edges align to a shared grid: header, page title and content share one left edge.
- Spacing follows the scale and groups related things. No orphaned words in headings, no cramped or floating labels.
- Illustrations, icons and text sit at deliberate sizes. Nothing looks stretched, clipped or accidental.

**Interaction quality**
- Hover, focus, pressed, selected and disabled states are distinct and look intentional. Disabled controls do not look active.
- Feedback arrives where the learner is looking, and says what changed.
- Motion explains a change, respects reduced motion, and never delays the task.

**Learning integrity** (LearningTo-specific)
- Progress shown is earned and honest: practice with help never looks like unaided proof.
- Fading recall is visible without shaming. A lapse always shows the way back.
- Copy follows [learner-centered coaching](../../.agents/skills/learner-centered-coaching/SKILL.md): specific, kind, no false urgency.

**Generic patterns to question** (from the frontend-design skill)
- Middle-dot meta strings, ALL-CAPS monospace eyebrow labels, arrows appended to buttons, identical rounded cards for everything, gradient washes as decoration. Keep one only if the spec gives it a job.

## Heuristic review (Nielsen's 10, required for every screen)

Machines cannot judge whether a screen explains itself. Before a screen is called done, the reviewer walks it at 1440 and 390 px against these ten heuristics and lists every breach in the report format below. The plant life cycle is the product's shared language, so most of these come down to one rule: **let the picture carry the meaning, and say each fact once.**

| # | Heuristic | What it means here | Typical breach |
| --- | --- | --- | --- |
| 1 | Visibility of system status | The learner can see what just happened and where each concept stands, from the plant. | A save or answer with no visible result. |
| 2 | Match with the real world | Growth reads as a plant: seed, sprout, sapling, blossom, fruit. No invented terms. | "Roots", "stability", "recall %" shown as numbers or jargon. |
| 3 | User control and freedom | Every flow has a clear way back and out. | A practice or check screen with no exit. |
| 4 | Consistency and standards | One name, one look and one place for each thing on every page. | The same stage called two names; two button styles for one job. |
| 5 | Error prevention | Hard-to-undo steps are confirmed; wrong taps are hard to make. | Adjacent answer buttons that submit on touch. |
| 6 | Recognition rather than recall | Options and state are visible, not remembered. | A rule explained once in text and needed later. |
| 7 | Flexibility and efficiency | The common path is short; returning learners reach today's task in one tap. | Three screens before the first problem. |
| 8 | Aesthetic and minimalist design | Each fact appears once, in its strongest form. Words never restate the picture. | The stage shown as plant, name, bar and sentence at once. |
| 9 | Help users recover from errors | A wrong answer or failed request says what happened and what to do. | "Something went wrong" with no next step. |
| 10 | Help and documentation | Help is available where it is needed, not printed on every screen. | Instructions repeated beside every control. |

Severity: **Blocker** stops the main task or misleads about progress. **Major** slows or confuses the main task. **Minor** is polish. Cite the heuristic number on each finding.

## Report format

```
Verdict: Ready | Needs changes | Blocked (with a target: score N of min, estimate N%)
Blocker / Major / Minor
- [screen @ width, state] What is wrong. Why it matters to a learner. Fix: concrete change. Evidence: <png path>
Automated report: <path to report.md>, failures: <n>
Not checked: <anything you could not capture>
```
