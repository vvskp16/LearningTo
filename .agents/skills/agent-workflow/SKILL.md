---
name: agent-workflow
description: Run substantive LearningTo goals through one lead, parallel specialist assignments, and independent verification. Use when a user task benefits from distinct professional scopes or needs an early review before costly implementation.
---

# Agent workflow

## At a glance

- The lead loads the relevant skills and owns the outcome. Send independent questions to scoped specialists early, then continue the lead work.
- Select specialists from the shared role catalog. They read and advise by default; at most one branch writes, with named paths and its own worktree.
- Agree "done" before building as a short list of testable behaviours in `plan.json`; the reviewer passes each one. For learner-facing work, a separate acceptance writer also records scenarios with the stress set in `acceptance.json` before the first product commit ([quality loop](../quality-loop/SKILL.md)).
- Integrate evidence and get a separate review of the deliverable. Check the written handoff before reporting ready.

## Run the task

1. **Frame.** Read the [development agent architecture](../../../docs/architecture/development-agents.md) and the relevant entries in [roles.json](../../roles.json). State the user goal, observable success condition, the testable behaviours that make it done, and constraints. Load each selected specialist’s required skills, plus any optional one the task calls for, so the lead can evaluate their work. Save the plan and run the plan check before dispatch. For anything a learner can press, toggle or revisit, start the [acceptance writer](../../../.claude/agents/acceptance-writer.md) with the goal and the founder's words, and commit its `acceptance.json` before writing product code.
2. **Dispatch in parallel.** For each independent question, send the named specialist a concise scope, the goal and acceptance condition, expected deliverable, relevant evidence, and its boundary: read-only by default, or, for the one writing branch, the paths it owns and its own worktree. Start the branches before waiting on their results. Continue with work that has no pending dependency. When there is no independent branch, explain the dependency or narrow scope. Keep quick tasks on the [short review path](../review-work/SKILL.md#choose-the-depth).
3. **Review risky assumptions before implementation.** For consequential work, ask the reviewer to challenge the riskiest assumption while it is still cheap to revise. The lead and specialists can continue independent exploration while that check runs. Record the result and pass the build check before committing to the approach.
4. **Integrate.** When work depends on a branch, wait at that dependency. Open the evidence only when necessary to resolve a decision. Challenge unsupported claims and reconcile conflicting recommendations against the same goal. Keep a single owner for each edit. The lead owns the working result and runs the primary verification.
5. **Review.** Use the [review-work skill](../review-work/SKILL.md). Have a separate reviewer test the integrated deliverable against the original goal. Give them the artifact and success condition without a tour of the chosen implementation. Reuse the visual reviewer for substantive UI work, and add the [breaker](../../../.claude/agents/breaker.md) for anything stateful: both judge a live run or its recorded video, never stills alone.
6. **Handoff.** Record the status of every planned branch and the reviewed revision. Invoke the workflow checker for substantive work. Reconcile all serious findings and rerun affected checks as required. If host restrictions or unavailable agents leave a required step open, disclose it and complete the work that can be verified.

Choose a native role where the host exposes it. When the host only offers a general subagent, dispatch that worker with the exact shared role file and skills in its brief. Request the named parallel assignments explicitly. Specialists complete their scoped task directly and do not reproduce this lead workflow.
