---
name: ui-design-loop
description: Orchestrate any LearningTo UI work in apps/web or design/samples - a fix, a new state or component, a restyle, a new screen, a redesign, or making a screen look like a target image. Picks the maintenance or redesign track, leads a fresh learner walkthrough and delegates an independent review for redesigns or changes to the main task, verifies the rendered result with scripts/ui-shot.mjs on seeded data, gates target matches with scripts/ui-target-check.mjs, and records lasting decisions in docs/design/design-system.md.
---

# UI design loop

## At a glance

- **Pick the track first.** Maintenance keeps the approved design system. Redesign may challenge it. Get a direction approved before code, unless the founder asked for design and build in one request.
- **The spec is the source of truth.** [`docs/design/design-system.md`](../../../docs/design/design-system.md) holds journeys, principles, tokens and decisions. Approved rules bind; Proposed rules wait for the founder.
- **Nothing is done until the rendered result has been reviewed.** Use seeded screenshots, interaction states and the [review checklist](../../../docs/design/review-checklist.md).
- **Use the skill and an independent reviewer.** The lead defines and tests the learner's task. A separate reviewer tests the rendered result for redesigns and changes to the learner's main task.
- **Keep handoffs short.** Share the learner's goal, start state, success condition, routes and evidence. Record a disposition for each Blocker and Major before handing off.
- **A target image is a file in the repo, and the build is scored against it.** Targets live in [`design/reference/`](../../../design/reference/README.md). A screen built to a target is not done below its minimum score in `scripts/ui-target-check.mjs`, whatever the checklist says.
- **Score the design against the founder's taste.** The reviewer reads [`design/calibration/`](../../../design/calibration/README.md) and scores quality, originality, craft and function. A screen below the [design bar](../../../docs/design/review-checklist.md#design-score) is not ready, however clean the checklist is.
- **Agree done first, then try to break it.** A separate acceptance writer records scenarios with the stress set before code; the breaker reviewer drives the live app or watches the recorded journeys ([quality loop](../../../.agents/skills/quality-loop/SKILL.md)). Each surface follows the [conventions](../../../docs/design/conventions.md) learners know unless the spec says why not.
- **Review in a real browser.** A static render is not a review. Where no local browser runs (cloud sessions), use the CI `screens` artifact and its `ui-shots/pr-<number>` recordings (pull requests have no Vercel preview), as the [visual reviewer](../../agents/visual-reviewer.md#getting-a-real-browser) explains.
- **Use a separate reviewer in the current runtime.** Use the configured role where available. Pass its instructions to a separate reviewer when the runtime cannot load that role directly.

## Choose the track

| Maintenance | Redesign |
| --- | --- |
| A bug, copy, a new state, a small feature on an existing screen, a defect from the spec | A new screen, or a change to a screen's structure, hierarchy or look |
| Follow Approved rules exactly; fix Defects you touch; do not apply Proposed rules | Question any rule; every change becomes a Proposed decision until approved |
| Follow steps 1–2 and 5–9. Use a short separate review when the learner's main task, sequence and discoverability stay the same. | Follow all steps. Apply the founder's selected direction. |

Classify by learner impact. A change to discovery, the first action, task sequence, or completion requires independent review even if the diff touches a single file. Use the founder's direction when the request already supplies it. Ask only for a product choice that remains unresolved.

## Review brief

Keep a short brief in the current task's review folder, `.reviews/<task>/` (committed with the change; screenshots stay in `.ui-shots/`, which is not). Give the reviewer:

- The learner and the situation they are in.
- Their task in their own words, the starting route and state, and the observable result they should reach.
- Relevant constraints, required widths and any target reference.
- The route, seed or fixture, and how to open the rendered result. Link supporting evidence and the checklist.

Keep solution notes and the lead's verdict out of the initial brief. Have the reviewer first try the task without a tour of the implementation. Once they record that observation, use baseline captures and target references for the detailed review. Use one reviewer for a coherent flow. If one interaction could invalidate the design, ask that reviewer to try a focused prototype early and carry the same findings into the final review. Group repeated symptoms by cause and keep peripheral polish separate from the issues that affect completion.

## Workflow

1. **Understand.** Write the review brief before choosing a design. Name the learner, their state (new, growing, due, lapsed), the journey (J1–J5 in the spec), and what the learner should be able to do without a walkthrough. Inspect relevant product evidence and standards if the interaction is unfamiliar. Ask only if the goal is unclear. Use the science-grounding skill for learning claims.
   - **When the user gives a target image** (a picture to match, from chat, another tool or a model like Gemini), save it to `design/reference/<screen>/` and add it to `design/reference/targets.json` before anything else. A chat upload or scratch file is gone when the session ends, and helpers never see it. If the image is not reachable as a file, ask for it; never work from a description of it.
   - **List the conflicts.** Compare the target with the Approved rules and write every place they disagree (words, icons, controls, art style, layout method) in the screen's spec, with both options. Ask the founder which side wins before building. Do not quietly keep one side and call the rest an accepted gap.
2. **Inspect.** Run `bash scripts/review-stack.sh` in the background (web on `localhost:3100`, seeded throwaway data). Capture the current screen: `node scripts/ui-shot.mjs <routes> --seed=growing --states --label=before`. Read the spec's rules for this screen and look at the shots.
3. **Explore** (redesign only). Use the [agent workflow](../../../.agents/skills/agent-workflow/SKILL.md). Start independent frontend or backend feasibility checks alongside design exploration when they can proceed without a selected design. Ask the **product-designer** agent for three directions that differ in structure and in what the learner sees first, as mockups in `design/samples/<topic>/` with screenshots and trade-offs for learners. **When the founder asks for design and build in one request**, the lead may compare the directions in writing with wireframes and try the riskiest one in the running app.
4. **Select** (redesign only). Walk the main task on the proposed interaction before polishing it. For an unresolved direction, present the alternatives with screenshots and trade-offs, recommend one, and get the founder's choice before building. When the founder has already selected a direction, use it. When they asked for design and build in one request, pick the recommended direction and build it without waiting: record the alternatives, the reason and the status "Implemented for review". This never covers learning-evidence rules, which need their own approval. Record the choice in the spec.
5. **Implement.** Once the direction and any needed contract are settled, give the **frontend-engineer** agent the approved direction and write scope, or do the implementation yourself, using the existing tokens and components. Keep business logic, API contracts and learning rules unchanged.
6. **Test realistic scenarios.**
   - When the screen has a target: `node scripts/ui-target-check.mjs <name>`. It captures the route at the target's size, scores it from 0 to 100 and writes `.ui-shots/target/<name>-vs-target.png`.
   - `npm run typecheck` and `npm test` in `apps/web`.
   - `node scripts/ui-shot.mjs <routes> --seed=<new|growing|lapsed> --states --label=after`. Fix every failure in `report@<seed>.md`.
   - Run the main task yourself from its starting state, including a mistake or recovery where it matters. For flows that change, run `npm run test:e2e`, including approved visual baselines. Stop the review stack first because both use `.next`.
7. **Review independently.** For a redesign or a change to the learner's main task, delegate to a separate **visual-reviewer** using the brief and the checklist's report format. Use a fresh context when possible. The reviewer returns the result of the task, prioritized findings and links to evidence. For low-impact maintenance, give the separate reviewer one targeted check and accept a short response. The [review-work skill](../../../.agents/skills/review-work/SKILL.md) sets the shared review depth. If a separate reviewer is unavailable, complete the lead's own checks and report independent review as incomplete.
   - **Plugin reviewers first.** When the change calls for one, run it before this review and fix what holds up ([when and how](../../../docs/design/review-checklist.md#plugin-reviewers)). It never replaces this review.
8. **Resolve and repeat.** Keep the original review record. Reproduce each Blocker and Major, fix valid issues, and have the reviewer verify the fix. If a finding does not hold, show the exact evidence and ask the reviewer to confirm the correction to the report. Escalate a genuine product trade-off as a decision with the impact and evidence. For substantive UI reviews or reviews with a serious finding, run the [review record check](../../../docs/design/review-checklist.md#closing-the-review) before reporting ready. A brief reviewer reply and evidence suffice for low-impact maintenance with only Minor or no findings. The lead still owns the final verdict and discloses any unresolved or unverified result.
   - **With a target, two more conditions:** the target check passes, and the reviewer's own estimate of the match is 85% or more. Below either, the screen is not done. If three rounds do not move the score past the minimum, stop and tell the founder the score, the side-by-side and what blocks it (usually art style or layout method), rather than polishing further.
   - **Report the number.** Say "scores 68 of a minimum 80", never "close" or "matches" below the minimum, and never soften a reviewer's estimate.
9. **Record.**
   - Add lasting decisions to the spec's decision table, and move Proposed rules to Approved once the founder approves them.
   - After an approved visual change, refresh the baselines with `npm run test:visual:update` and commit them.
   - Report the learner's task outcome, serious findings and their resolutions, test results, and remaining limits. Link the before and after screenshots (`node scripts/ui-compare.mjs`) and the detailed record.

## Notes

- Use `http://localhost:3100`, not `127.0.0.1`: `next dev` blocks its dev assets for other origins, so the page never hydrates.
- `scripts/dev.sh` and `scripts/review-stack.sh` cannot run at the same time; both use `apps/web/.next`.
- States are defined in `scripts/ui-states.mjs`. Add one when a screen gains a state worth reviewing. States that record answers run only with `--mutating`; restart the review stack to reset the seed.
- Run this skill from the lead session. Start independent assignments together and wait only when the next step needs their output. Reviewers complete their assigned check directly.
- Use Figma tools when the user provides a Figma link, and to make art assets when the screen's spec approves painted art.
- The configured Claude Code roles use Opus for design and review. Use an available model in other runtimes and identify any review limitation that affects the result.
