---
name: review-work
description: Use for every user task in LearningTo to define success, test the work inline, and obtain a separate review. Review consequential assumptions early and verify the result before handoff. Applies to code, research, writing, data and design.
---

# Review work

## At a glance

- **Own the goal.** The lead loads relevant domain skills, sets an observable success condition, and verifies the result.
- **Get a second pass.** Ask a separate reviewer to check the main task or claim. Scale the depth to the risk and review expensive assumptions before committing to them.
- **Close serious findings.** Preserve the original evidence and record the confirmed disposition. Report anything still open.

## Choose the depth

| Work | Separate review |
| --- | --- |
| Narrow, reversible change or short answer | A brief check of the highest-impact claim or change against the source, rendered result, or a small test. |
| Substantive deliverable | Test the main outcome and a plausible edge case before handoff. Look at what the user actually receives. |
| Costly to undo, uncertain, or consequential | Review the riskiest assumption, draft, or prototype before substantial work. Reuse the brief for the final check and revisit only the parts that changed. |

Use the relevant domain reviewer where available. The [UI design loop](../../../.claude/skills/ui-design-loop/SKILL.md) supplies the UI probes and reporting details. Its independent review fulfills this step. Use the [independent reviewer](../../../.claude/agents/independent-reviewer.md) for other work. Give a separate agent the role instructions and brief when the host cannot load that role directly. If a separate reviewer is unavailable, do the lead's checks and disclose that independent review could not run.

## Workflow

This is the verification part of the [agent workflow](../agent-workflow/SKILL.md). The lead runs substantive specialist work across independent branches early, then sends their integrated result for review. One independent review of that result covers the delegated outputs.

1. **Frame.** Capture the user's outcome, constraints, and the evidence that would demonstrate success. Load only the applicable skills. For consequential work, send the reviewer the assumption most likely to make the work wrong or expensive to redo. Ask for a counterexample or a cheaper way to test it.
2. **Build and verify.** The lead does the work and runs the primary task, test, or source check. Keep the user's existing work and agreed constraints intact.
3. **Review independently.** Send a short brief with the goal, constraints, artifact or revision, and how to verify it. Leave out the lead's verdict and interpretation until the reviewer has made an initial observation. Ask for a short verdict, every distinct Blocker or Major, grouped Minor issues, and any verification gaps. Link the detailed evidence so the lead can open it when needed.
4. **Resolve.** Reproduce each serious finding. Fix confirmed defects and have the reviewer check the affected outcome. If evidence overturns a finding, get the reviewer to confirm the withdrawal. Keep unresolved disagreements visible and involve the user when a real product decision remains. Report verified outcomes, decisions, and limits at handoff.

For a narrow change, the reviewer reply and test output are enough. Use a written record for substantive reviews, especially work with several findings or a second pass. The lead owns one review cycle per user task, including delegated outputs. Use one reviewer unless there are clearly independent workstreams. Reviewers complete their assigned check directly.

## What to test

| Deliverable | Primary evidence and useful challenge |
| --- | --- |
| Code or API | Run the affected behavior. Check its contract and one meaningful error, replay, or compatibility case. |
| Data or migration | Compare invariants before and after on a disposable copy. Check retry or partial failure when relevant. |
| Research or analysis | Follow the key claim to its source. Verify the strongest counterevidence, calculation, or assumption that could change the conclusion. |
| Writing or documentation | Read as the intended audience. Check the main claim, required actions, and any instructions or links a reader must follow. |
| UI | Use the primary flow from its starting state and test recovery, as described in the UI design loop. |

## Review record

For a written review, use a folder under `.reviews/`. Interface work may use its existing capture folder. Keep the original `review.json` and add a separate `followup.json` for later evidence. A Blocker prevents the requested outcome or risks a serious wrong result. A Major materially weakens it. A Minor can remain visible at handoff.

The original record contains `verification` with `status` (`passed`, `failed`, or `blocked`) and `evidence`. It contains `findings` with stable IDs, severity, what failed, why it matters, a reproduction or source, and the next action. If the primary check failed, the follow-up includes a passing `verification` from a rerun. For each serious finding, the follow-up contains a `dispositions` entry with the same `id`, status `fixed` or `withdrawn`, and the reviewer's confirming `evidence`. The [UI checklist](../../../docs/design/review-checklist.md#closing-the-review) has an example using its equivalent `walkthrough` field.

Run `node scripts/review-check.mjs <review.json> [followup.json]`. It checks for a passing verification and a resolution with evidence for every serious finding. For a substantive parallel workflow, the shared handoff check also matches the reviewer and final revision to the workflow record. Read the linked evidence and run the domain tests to establish the result. The checker validates the record's completeness.
