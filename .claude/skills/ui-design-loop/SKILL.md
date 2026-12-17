---
name: ui-design-loop
description: Orchestrate any LearningTo UI work in apps/web or design/samples - a fix, a new state or component, a restyle, a new screen, a redesign, or making a screen look like a target image. Picks the maintenance or redesign track, uses the product-designer, frontend-engineer and visual-reviewer agents, verifies the rendered result with scripts/ui-shot.mjs on seeded data, gates target matches with scripts/ui-target-check.mjs, and records lasting decisions in docs/design/design-system.md.
---

# UI design loop

## At a glance

- **Pick the track first.** Maintenance keeps the approved design system. Redesign may challenge it, but needs approved directions before code.
- **The spec is the source of truth.** [`docs/design/design-system.md`](../../../docs/design/design-system.md) holds journeys, principles, tokens and decisions. Approved rules bind; Proposed rules wait for the founder.
- **Nothing is done until the rendered result has been reviewed.** Use seeded screenshots, interaction states and the [review checklist](../../../docs/design/review-checklist.md).
- **Separate roles for real changes.** The designer proposes, the engineer builds and the reviewer judges what rendered. The reviewer is never the one who built it.
- **A target image is a file in the repo, and the build is scored against it.** Targets live in [`design/reference/`](../../../design/reference/README.md). A screen built to a target is not done below its minimum score in `scripts/ui-target-check.mjs`, whatever the checklist says.
- **Design and review run on Opus.** The product-designer and visual-reviewer agents are set to `model: opus` because taste and fidelity judgements are where a smaller model falls short.

## Choose the track

| Maintenance | Redesign |
| --- | --- |
| A bug, copy, a new state, a small feature on an existing screen, a defect from the spec | A new screen, or a change to a screen's structure, hierarchy or look |
| Follow Approved rules exactly; fix Defects you touch; do not apply Proposed rules | Question any rule; every change becomes a Proposed decision until approved |
| Steps 2, 5, 6, 7 (self-review is enough for a one-file change), 8 | All steps; get approval after step 4 |

If a maintenance task turns out to need a structural change, stop and ask whether to switch tracks.

## Workflow

1. **Understand.** Name the learner, their state (new, growing, due, lapsed), the journey (J1–J5 in the spec) and the one thing the screen must make obvious. Ask only if the goal is unclear. Use the science-grounding skill for learning claims.
   - **When the user gives a target image** (a picture to match, from chat, another tool or a model like Gemini), save it to `design/reference/<screen>/` and add it to `design/reference/targets.json` before anything else. A chat upload or scratch file is gone when the session ends, and helpers never see it. If the image is not reachable as a file, ask for it; never work from a description of it.
   - **List the conflicts.** Compare the target with the Approved rules and write every place they disagree (words, icons, controls, art style, layout method) in the screen's spec, with both options. Ask the founder which side wins before building. Do not quietly keep one side and call the rest an accepted gap.
2. **Inspect.** Run `bash scripts/review-stack.sh` in the background (web on `localhost:3100`, seeded throwaway data). Capture the current screen: `node scripts/ui-shot.mjs <routes> --seed=growing --states --label=before`. Read the spec's rules for this screen and look at the shots.
3. **Explore** (redesign only). Ask the **product-designer** agent for three directions that differ in structure and in what the learner sees first, as mockups in `design/samples/<topic>/` with screenshots and trade-offs for learners.
4. **Select** (redesign only). Present the directions to the founder with their screenshots and trade-offs, and recommend one. Do not build until one is approved. Record the choice as a decision in the spec.
5. **Implement.** Give the **frontend-engineer** agent the approved direction, or do a maintenance change yourself, using the existing tokens and components. Keep business logic, API contracts and learning rules unchanged.
6. **Test realistic scenarios.**
   - When the screen has a target: `node scripts/ui-target-check.mjs <name>`. It captures the route at the target's size, scores it from 0 to 100 and writes `.ui-shots/target/<name>-vs-target.png`.
   - `npm run typecheck` and `npm test` in `apps/web`.
   - `node scripts/ui-shot.mjs <routes> --seed=<new|growing|lapsed> --states --label=after`. Fix every failure in `report@<seed>.md`.
   - `npm run test:e2e` when flows change. It includes the approved visual baselines; stop the review stack first, since they share `.next`.
7. **Review independently.** Ask the **visual-reviewer** agent to review the affected routes and states, giving it the before label and, when there is one, the target name. For a one-file maintenance change, review the screenshots yourself against the checklist instead.
8. **Resolve and repeat.** Fix every Blocker and Major finding, then capture and review again. Two or three rounds is normal. Stop when only Minor findings remain, and list them.
   - **With a target, two more conditions:** the target check passes, and the reviewer's own estimate of the match is 85% or more. Below either, the screen is not done. If three rounds do not move the score past the minimum, stop and tell the founder the score, the side-by-side and what blocks it (usually art style or layout method), rather than polishing further.
   - **Report the number.** Say "scores 68 of a minimum 80", never "close" or "matches" below the minimum, and never soften a reviewer's estimate.
9. **Record.**
   - Add lasting decisions to the spec's decision table, and move Proposed rules to Approved once the founder approves them.
   - After an approved visual change, refresh the baselines with `npm run test:visual:update` and commit them.
   - Report to the user with the before and after screenshots (`node scripts/ui-compare.mjs`), the review findings and the test results.

## Notes

- Use `http://localhost:3100`, not `127.0.0.1`: `next dev` blocks its dev assets for other origins, so the page never hydrates.
- `scripts/dev.sh` and `scripts/review-stack.sh` cannot run at the same time; both use `apps/web/.next`.
- States are defined in `scripts/ui-states.mjs`. Add one when a screen gains a state worth reviewing. States that record answers run only with `--mutating`; restart the review stack to reset the seed.
- Subagents cannot start other subagents, so this skill runs in the main session and calls each agent in turn.
- Use Figma tools when the user provides a Figma link, and to make art assets when the screen's spec approves painted art.
- The product-designer and visual-reviewer agents run on Opus. If the user asks for a smaller model for them, say once that design fidelity has dropped with smaller models here, then follow the user.
