# Working in LearningTo

## At a glance

- **Start here.** Open the [Project Index](docs/README.md) before exploring product, research, design, or implementation.
- **Read in layers.** Find the topic in the index, scan the linked file's `At a glance` section, then read the sections, source code, or tests needed for the task.
- **Lead and delegate in parallel.** For substantive goals, use the [agent-workflow skill](.agents/skills/agent-workflow/SKILL.md). Load the shared domain skills, start scoped specialists early when their work is independent, and continue the lead task until you need their results.
- **Own and review the outcome.** Follow the [review-work skill](.agents/skills/review-work/SKILL.md) for every user task. The lead verifies the result and owns one review cycle, including any delegated outputs. Review costly assumptions before building.
- **Maintain the route.** Update the document's summary and its index entry when its scope, status, decisions, or path change.
- **Code goes through a pull request.** Push code, agent instructions, skills, scripts and CI changes to a branch and open a pull request; the founder decides when it merges. Docs-only changes (`docs/`) may go straight to main. Commit the task's `.reviews/<task>/` record with the change.
- **Production changes wait for a merge.** Apply a database migration to production only after its pull request has merged, with the founder's yes.
- **Only main deploys.** Vercel builds `main` alone (`git.deploymentEnabled` in `apps/web/vercel.json` and `apps/api/vercel.json`); pull requests and other branches get no preview, because previews from parallel agents used up the free plan's 100 deployments a day on 2026-12-22 and 2026-12-23 and blocked production (founder's choice, 2026-12-23). Test a branch on its own throwaway copy instead: `scripts/review-stack.sh`, CI's browser tests and the `ui-shots/pr-<number>` recordings.

## Which source to use

- For product intent, start with [Product Vision and Strategy](docs/strategy/product-vision-and-strategy.md). Use the relevant requirements document for feature detail and the [roadmap](docs/strategy/product-roadmap.md) for sequencing and decision gates.
- For evidence, follow the research links. Preserve each finding's evidence grade, population, and limits. Treat hypotheses, historical notes, and drafts according to their stated status.
- For current behavior, check the relevant code and tests. When implementation differs from product intent, record the gap and the source for each.

## How to carry out a task

- **Build expertise deliberately.** When asked to build, reassess or maintain a domain expert, use the [expertise-builder skill](.agents/skills/expertise-builder/SKILL.md) and route a scoped investigation to the expertise builder role. Validate candidate improvements independently before proposing adoption.
- Use the [role catalog](.agents/roles.json) to route work. Explicitly delegate independent branches to the named specialists and launch them before waiting on any one. If a named role is unavailable, pass its shared role file and the skills the task needs to a separate worker. Share the goal and acceptance condition, and reserve a separate reviewer for the integrated artifact.
- Run the [workflow record checks](docs/architecture/development-agents.md#check-the-workflow-record) for substantive tasks. Review consequential assumptions before committing to the approach. Brief tasks use the short review in the review-work skill.

- State the user's goal, one observable success condition and, for substantive work, the testable behaviours that make it done, before choosing how to build. Specialists read and advise by default; the lead edits. Load the skills that apply, including any skill explicitly required by the workflow.
- Keep one lead responsible for the result. Give a separate reviewer a short brief with the outcome, constraints, artifact and expected evidence. Use a specialist reviewer when the domain has one. Keep detailed evidence in linked artifacts and make serious findings explicit before handoff.
- Anything a learner can press, toggle or revisit gets an acceptance test that does it repeatedly (twice, back and forth, after a reload) and finds nothing said or shown twice; a bug report gets a failing test before the fix ([testing](docs/architecture/testing.md)).
- **Quality loop.** Follow the [quality-loop skill](.agents/skills/quality-loop/SKILL.md): a separate acceptance writer agrees done before the build, the breaker reviewer judges the live app or its video, and every problem the founder finds first goes in the [escape log](docs/quality/escapes.md) with the guard its fix added. The escape rate, not the number of practices in place, is how this setup is scored.
- Run the primary task from a fresh starting state. Fix and recheck what fails. When feedback challenges a decision, reproduce the reported issue, compare the evidence and either correct the work or explain why the decision still holds.

## Design and UI work

- **Process.** For any change in `apps/web` or `design/samples`, follow the [UI design loop skill](.claude/skills/ui-design-loop/SKILL.md). The lead applies it inline and runs the primary user task. Use the visual reviewer for the independent pass. Ask for the full UI walkthrough on redesigns or changes to the main task. A report with unresolved Blocker or Major findings cannot receive a ready verdict.
- **Conventions.** Each surface works like the products learners already use ([conventions](docs/design/conventions.md)) unless the design spec gives a written reason to depart.
- **Targets.** A picture the screen must look like is saved in [`design/reference/`](design/reference/README.md) and listed in its `targets.json` before work starts. Build to the file, never to a description of it. `node scripts/ui-target-check.mjs` scores the build, and a screen with a target is not done below its minimum. No screen has one now: the tree targets were retired on 2026-12-18.
- **Priority when design guidance conflicts.**
  1. The user's request for this task.
  2. Approved rules in the [design system](docs/design/design-system.md). A redesign may propose changes, which wait for approval.
  3. The UI design loop skill, for process.
  4. The `frontend-design` skill, for visual judgement where the spec is silent and when exploring a redesign.
  5. The plugin reviewers below and the `design` plugin's review skills (accessibility, critique, UX copy), as advice.
- **Plugin reviewers.** Two Claude Code plugins give UI work a second opinion: `ux-grandmaster` and `ux-ui-audit`. The lead runs them on the rendered screen, once per task, before asking for the final review. Details, limits and what to do when they are missing: [plugin reviewers](docs/design/review-checklist.md#plugin-reviewers).
  - Redesign, new screen, or a change to the main task: the `ux-grandmaster:design-critic` agent.
  - New screen, or a change to colours, tokens, forms, focus or controls (not copy): the `ux-grandmaster:accessibility-auditor` agent.
  - Run every line that matches. In either case, add the `ux-ui-audit` skill's measurements on `localhost:3100` when a local browser runs.
  - They advise. The visual reviewer and the breaker still do the recorded review, approved rules win, and the UI design loop stays the process, so do not start `using-ux-grandmaster` or its framing, brief, concept, refining or handoff skills here.
- **Not for this app's UI.** `brand-guidelines`, `theme-factory`, `canvas-design`, `algorithmic-art` and `web-artifacts-builder` style other artifacts, not LearningTo screens.
- **Chat style stays in chat.** Formatting preferences for chat replies, such as visual-first answers, short labels and collapsed details, apply to replies only. They never shape product UI, copy or layout. Repository documents follow the documentation rules below.

## Documentation rules

1. In project-authored Markdown, put `## At a glance` after the title and any status or date. Keep required frontmatter above the title. Use short bullets, one per important decision, finding, or open question. Include qualifiers that change how the reader should act.
2. Give every document a relative link in the [Project Index](docs/README.md). Use the filename and a one-line takeaway that helps someone choose it. A topic with more detail belongs in its owning document. Link that document from related files.
3. For additions, moves, and substantive edits, update the summary, index entry, and affected links in the same change. Check for missing or stale entries, confirm changed links resolve, and run `git diff --check`.
4. Use the [documentation-maintenance skill](.agents/skills/documentation-maintenance/SKILL.md) when changing documentation or skills. The [skill section in the Project Index](docs/README.md#skills-and-repository-instructions) explains when to use each skill.
