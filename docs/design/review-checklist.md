# UI review checklist

Status: active. Used by the visual-reviewer agent and by anyone reviewing a LearningTo screen. Date: 2026-12-14, heuristic review added 2026-12-18, plugin reviewers added 2026-12-23.

## At a glance

- **Review what rendered, live.** Judge screenshots and interactions captured with `scripts/ui-shot.mjs` and the recorded journeys from `scripts/ui-break.mjs`, never the implementer's description or the code alone. A full review records `live.source` and `live.evidence`; without a live run or video it is blocked, not passed.
- **Follow conventions learners know.** Each surface works like the products in [conventions.md](conventions.md) unless the spec says why not (heuristic 4).
- **Machines check the measurable.** `ui-shot.mjs` reports page errors, failed requests, stuck loading, sideways overflow, unnamed controls, missing focus indicators, small text, low contrast and small targets. A clean report does not mean the design is good.
- **People judge the rest.** Usability, hierarchy, consistency, craft and interaction quality need a reviewer's eyes, using the questions below and the ten heuristics, which every screen must pass.
- **Report by severity.** Surface the task outcome and serious findings first. Give each issue one ID, reproducible evidence, learner impact and a concrete next action.
- **Plugin reviewers advise.** A design critic, an accessibility auditor and browser measurements from two Claude Code plugins run before the recorded review when the change calls for one. They never replace it. See [Plugin reviewers](#plugin-reviewers).
- **Close the review.** Keep the reviewer's findings in the review record. A failed walkthrough or an unresolved Blocker or Major keeps the result open.
- **A screen with a target image must match it.** Below the target's minimum score, or below an 85% estimate by eye, is a Blocker.
- **Score the design, calibrated to the founder.** A full review scores design quality, originality, craft and function from 1 to 5 after reading the [calibration examples](../../design/calibration/README.md). Below 3 on any one, or below 3.5 weighted, is not ready. See [Design score](#design-score).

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
- Motion explains a change, respects reduced motion, and never delays the task. Each main navigation and panel change shows a short transition: a hard cut between pages is a finding. Judge motion from video (the CI break recordings or your own), never from stills.
- Every control survives the stress set: pressed twice, toggled back, double-clicked, after Back and after a reload, nothing is said or shown twice and nothing is lost ([quality loop](../../.agents/skills/quality-loop/SKILL.md#the-stress-set)).

**Learning integrity** (LearningTo-specific)
- Progress shown is earned and honest: practice with help never looks like unaided proof.
- Fading recall is visible without shaming. A lapse always shows the way back.
- Copy follows [learner-centered coaching](../../.agents/skills/learner-centered-coaching/SKILL.md): specific, kind, no false urgency.

**Generic patterns to question** (from the frontend-design skill)
- Middle-dot meta strings, ALL-CAPS monospace eyebrow labels, arrows appended to buttons, identical rounded cards for everything, gradient washes as decoration. Keep one only if the spec gives it a job.

## Plugin reviewers

Two community plugins, `ux-grandmaster` and `ux-ui-audit`, are named in [`.claude/settings.json`](../../.claude/settings.json). They look for problems our own reviewers can miss because they start from outside standards, not from our spec. The lead starts them: the visual reviewer has no tool to start another agent.

**When to run which**

| The change | Run | Give it |
| --- | --- | --- |
| A redesign or new screen, or a change to the learner's main task, first action or sequence | Agent `ux-grandmaster:design-critic` | The [review brief](../../.claude/skills/ui-design-loop/SKILL.md#review-brief), the design spec and the screenshots at 390 and 1440 px. Not your solution notes or verdict. |
| A new screen, or a change to colours, tokens, forms, focus or interactive controls | Agent `ux-grandmaster:accessibility-auditor` | The routes, the files changed, `apps/web/app/globals.css` and `report@<seed>.md`. |
| Either row above, and `node scripts/find-browser.mjs` finds a browser | Skill `ux-ui-audit` | `localhost:3100` from `scripts/review-stack.sh`, at 390 and 1440 px. Run its core, heuristics, perception, focus and left-to-right probes. |
| None of the above: copy, or a small fix | None | The short review is enough. |

Run every row that matches, each at most once per task, before the final visual review and the breaker, so fixes are in what gets reviewed. Tell both agents to read only: they have edit tools, and only the lead edits.

**No local browser** (most cloud sessions): give the agents the screenshots and recordings CI pushes to `ui-shots/pr-<number>` ([how to fetch them](../../.claude/agents/visual-reviewer.md#getting-a-real-browser)), check findings against those, and note that the measurements did not run.

**How to use the results**

1. Treat each result as a lead. Reproduce it on the running app, or in the CI recordings, before changing anything, and drop what does not hold.
2. Save the reports as `plugin-reviews.md` in `.reviews/<task>/`, with what you did about each serious finding. They are not a review record: the assigned reviewer writes `review.json`, and CI rejects a folder without one (or a `plan.json`). If the task has no record folder, summarise them in the pull request instead.
3. Judge severity by this checklist, not by the plugin's label. "Critical" is a Blocker only if it stops the main task or misleads about progress.
4. Approved rules in the [design system](design-system.md) and the [conventions](conventions.md) win. If a plugin makes a good case against one, record it as a Proposed change for the founder.
5. Never quote a contrast ratio or score that no tool computed.

**What to leave alone**

- `using-ux-grandmaster` and its framing, brief, concept, refining and handoff skills. Their descriptions ask to run on every design task, but they bring a second process, with its own gates and decision log. Here the [UI design loop](../../.claude/skills/ui-design-loop/SKILL.md) is the process and the design spec holds decisions.
- The `design` plugin's critique and accessibility skills on a screen these agents already reviewed. They cover the same ground. Its UX copy skill is still useful.
- The right-to-left and two-language probes: the app is English only.
- `probe-routes.js` against production. It requests every link on the page, so use it on the seeded stack only.

**Where they run**

- **Claude Code signed in with the founder's claude.ai account.** The plugins are on that account and download by themselves (terminal sessions need Claude Code 2.1.273 or later; [how account plugins load](https://code.claude.com/docs/en/plugins/loading#synced-plugins)). `claude plugin list` shows them as `ux-grandmaster@synced` and `ux-ui-audit@synced`. The settings entries keep them on in this repository; they do not download anything.
- **Anywhere else.** CI, Codex, and Claude Code on another account or an API key do not have them. Say "plugin reviewers not run" in the handoff and carry on. A missing plugin never blocks a task.
- **Do not install them from the authors' GitHub repositories to fill the gap** without the founder's yes. On 2026-12-23 those repositories differed from the versions on the account, and an installed copy replaces the account's copy.

## Design score

A clean checklist can still describe a dull or generic screen. For a full review (a redesign, or a change to the learner's main task), score the rendered screens on four criteria after the walkthrough and the heuristics.

**Why.** Anthropic's harness-design work found that a separate evaluator grading named criteria, with design quality and originality weighted above craft and function, pushed generated interfaces away from generic defaults, and that hard thresholds made "done" mean something ([Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)). Their frontend skill post names the defaults to avoid ([Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)).

1. **Read the calibration first.** Open every image in [`design/calibration/examples.json`](../../design/calibration/examples.json) with the founder's verdict and lesson. Name the examples you read in `design.calibration`.
2. **Score each criterion 1 to 5 with one reason.**

| Criterion | Weight | 5 looks like | 1 looks like |
| --- | --- | --- | --- |
| `quality`: one coherent whole with its own mood | 35% | The screen feels like one place; the plants and the one action lead; it feels alive where the spec calls for life. | Pieces fitted one by one (CAL-1), or chrome louder than the content (CAL-4). |
| `originality`: deliberate choices, not defaults | 25% | Choices you can only explain by this product's idea of growth and earned progress. | A template layout, identical rounded cards for everything, the generic patterns listed above. |
| `craft`: type, spacing, colour, alignment | 20% | Shared edges, the type scale, tokens, contrast and states all hold at every width. | Misaligned edges, arbitrary sizes, cramped or floating labels. |
| `function`: the learner understands and finishes the task | 20% | The first action is found in five seconds, the task finishes at 390 px and by keyboard, words never restate the picture. | The walkthrough fails, or the words mislead about progress (CAL-3's Majors). |

3. **Apply the bar.** Weighted score = 0.35 × quality + 0.25 × originality + 0.2 × craft + 0.2 × function. Any criterion below 3, or a weighted score below 3.5, is a Major and the verdict cannot be Ready. Say the numbers in the verdict line, for example "Needs changes: design 3.2 (quality 3, originality 2)".
4. **Predict the founder.** Add one line: would the founder pass this screen, judging by the calibration examples, and why. After his verdict, log both in [`agreement.md`](../../design/calibration/agreement.md).

Record the score in `review.json` (and a new one in `followup.json` after fixes):

```json
"design": {
  "quality": { "score": 4, "why": "One paper world; the planet is the one rich thing." },
  "originality": { "score": 4, "why": "Growth stages carry the progress; no generic cards." },
  "craft": { "score": 3, "why": "Card edges drift 8 px from the header at 1440." },
  "function": { "score": 4, "why": "Found Plant in two seconds; finished at 390 px." },
  "calibration": "CAL-1, CAL-2, CAL-3, CAL-4",
  "founderPrediction": "Pass: calm and alive like CAL-2, no chrome competing like CAL-4."
}
```

`node scripts/review-check.mjs` rejects a full visual review (reviewer role `visual-reviewer` with a `walkthrough`) without a score, with a criterion below 3, or with a weighted score below 3.5.

## Heuristic review (Nielsen's 10, required for every screen)

Machines cannot judge whether a screen explains itself. Before a screen is called done, the reviewer walks it at 1440 and 390 px against these ten heuristics and lists every breach in the report format below. The plant life cycle is the product's shared language, so most of these come down to one rule: **let the picture carry the meaning, and say each fact once.**

| # | Heuristic | What it means here | Typical breach |
| --- | --- | --- | --- |
| 1 | Visibility of system status | The learner can see what just happened and where each concept stands, from the plant. | A save or answer with no visible result. |
| 2 | Match with the real world | Growth reads as a plant: seed, sprout, sapling, blossom, fruit. No invented terms. | "Roots", "stability", "recall %" shown as numbers or jargon. |
| 3 | User control and freedom | Every flow has a clear way back and out. | A practice or check screen with no exit. |
| 4 | Consistency and standards | Inside LearningTo: one name, one look and one place for each thing on every page. Outside it: follow platform and industry conventions, so each surface works like the products learners already use ([conventions](conventions.md)); a departure needs a written reason in the spec. | The same stage called two names; two button styles for one job; a chat whose input or history is not where ChatGPT, Claude and Gemini put it, with no reason in the spec. |
| 5 | Error prevention | Hard-to-undo steps are confirmed; wrong taps are hard to make. | Adjacent answer buttons that submit on touch. |
| 6 | Recognition rather than recall | Options and state are visible, not remembered. | A rule explained once in text and needed later. |
| 7 | Flexibility and efficiency | The common path is short; returning learners reach today's task in one tap. | Three screens before the first problem. |
| 8 | Aesthetic and minimalist design | Each fact appears once, in its strongest form. Words never restate the picture. | The stage shown as plant, name, bar and sentence at once. |
| 9 | Help users recover from errors | A wrong answer or failed request says what happened and what to do. | "Something went wrong" with no next step. |
| 10 | Help and documentation | Help is available where it is needed, not printed on every screen. | Instructions repeated beside every control. |

Severity: **Blocker** stops the main task or misleads about progress. **Major** slows or confuses the main task. **Minor** is polish. Cite the heuristic number on each finding.

## Report format

Use the [review brief](../../.claude/skills/ui-design-loop/SKILL.md#review-brief) for the starting conditions. Return a short summary to the lead. Keep screenshots in `.ui-shots/<task>/` (not committed) and save the brief, `review.md`, `review.json` and `followup.json` in `.reviews/<task>/`, which is committed with the change so CI and the next agent can check it. The lead should be able to act using the summary and open evidence only when needed.

- Give the verdict, the observed first action, and the main task outcome.
- List every Blocker and Major once. Group repeated symptoms and keep polish in a short separate note.
- For each finding include the route, viewport, learner state, steps, impact, next action and evidence. Use the heuristic number where it applies.
- Link the mechanical report, note any gaps, and include the two target match numbers when applicable.

Record the walkthrough, findings, design score and, when the plan lists behaviours, a result for each in `review.json` before the lead changes the implementation. Include `reviewer` with `id` and `role`, and the `revision` inspected. Use lower-case severity values. An empty findings list is valid for a passed walkthrough.

```json
{
  "walkthrough": {
    "status": "failed",
    "evidence": "review.md#fresh-visit"
  },
  "findings": [
    {
      "id": "UX-1",
      "severity": "major",
      "observation": "The goal field appears only after opening a practice problem.",
      "impact": "A learner cannot describe what they want from the first screen.",
      "evidence": "before-390.png",
      "nextAction": "Put goal entry before skill selection."
    }
  ]
}
```

## Closing the review

The lead investigates each serious finding and owns the decision. After a fix, the reviewer reruns the affected scenario and records the result. If evidence shows that a finding does not apply, share the reproduction or rule that settles it and have the reviewer confirm the withdrawal. Keep the original report and record the confirmed resolutions in `followup.json` with their evidence. A dispute that still affects the primary task stays open.

```json
{
  "walkthrough": {
    "status": "passed",
    "evidence": "retest.md#fresh-visit"
  },
  "dispositions": [
    {
      "id": "UX-1",
      "status": "fixed",
      "evidence": "retest.md#ux-1"
    }
  ]
}
```

Run `node scripts/review-check.mjs .reviews/<task>/review.json .reviews/<task>/followup.json`. The equivalent `ui-review-check.mjs` command remains available. Omit the follow-up path when the first walkthrough passed and there are no serious findings. The check validates the written record and requires evidence for a passing walkthrough and every confirmed `fixed` or `withdrawn` disposition. The role of the check is to surface missing records. Read the linked evidence and run the product checks to establish what actually happened.
