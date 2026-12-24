# Development agent architecture

## At a glance

- **One lead with parallel specialists.** The lead uses the same domain skills as its specialists. Send scoped work as soon as it can progress independently.
- **One role catalog across hosts.** Codex and Claude Code use the same role bodies and skills. The host loads its own registration format.
- **Expertise construction.** Invoke the expertise builder for a new professional domain or an expertise gap; it proposes candidates and cannot independently validate or adopt them.
- **Separate verification.** A reviewer who did not build the deliverable checks it against the original goal. Costly assumptions get an earlier review.
- **Done is agreed before the build, by someone else.** For learner-facing work an acceptance writer records the scenarios and their stress set before the first product commit, and a breaker reviewer tries to break the running app, from a live browser or recorded video ([quality loop](../../.agents/skills/quality-loop/SKILL.md)).
- **Enforcement boundary.** Records in `.reviews/<task>/` are committed with the change. CI's `records` job runs the checkers on every pull request, and a pull request that changes learner-facing UI needs a passing record or a stated reason to skip. A new task folder in such a pull request also needs `acceptance.json` committed before the first change under `apps/`. The host still controls dispatch and execution.
- **Code reaches main through a pull request.** Docs-only changes may go straight to main. CI's `main-via-pr` job flags a direct push that changes code, because branch protection is not available on this GitHub plan.

## Roles and skills

Start at the checkout root and load [AGENTS.md](../../AGENTS.md). [CLAUDE.md](../../CLAUDE.md) imports it for Claude Code. In a cloud session starting one directory above the checkout, select the checkout as the project directory. If that is unavailable, explicitly open these instructions and use a generic worker with the shared role brief when native roles are absent from the host. Changing the shell tool’s working directory alone may leave the host’s loaded instructions unchanged.

The [role catalog](../../.agents/roles.json) maps each role to its required `skills` and any `optionalSkills`. For every specialist it assigns, the lead loads the required ones. Specialist and lead load an optional one only when the task calls for it, and the checker does not demand it. The role bodies are under `.claude/agents/` so Claude Code can load them natively. The project entries in `.codex/agents/` tell Codex to read those same bodies and skills. A host without native role selection can still run a scoped specialist in a separate context by supplying the same role file and skill paths in the dispatch brief. A worker inherits the host’s tool and permission policies.

| Role | Skills (required; optional) | Deliverable |
| --- | --- | --- |
| [Product designer](../../.claude/agents/product-designer.md) | [product-design](../../.agents/skills/product-design/SKILL.md); optional: [science-grounding](../../.claude/skills/science-grounding/SKILL.md) | Learner journey, design alternatives, prototype evidence and trade-offs |
| [Frontend engineer](../../.claude/agents/frontend-engineer.md) | [web-engineering](../../.agents/skills/web-engineering/SKILL.md); optional: [product-design](../../.agents/skills/product-design/SKILL.md) | Web feasibility or an owned implementation with browser evidence |
| [Backend engineer](../../.claude/agents/backend-engineer.md) | [api-engineering](../../.agents/skills/api-engineering/SKILL.md) | API contract, migration or owned implementation with test evidence |
| [Learning researcher](../../.claude/agents/learning-researcher.md) | [science-grounding](../../.claude/skills/science-grounding/SKILL.md); optional: [documentation-maintenance](../../.agents/skills/documentation-maintenance/SKILL.md) | Evidence and limits for a learning claim |
| [Visual reviewer](../../.claude/agents/visual-reviewer.md) | [product-design](../../.agents/skills/product-design/SKILL.md), [review-work](../../.agents/skills/review-work/SKILL.md) | Independent check of the rendered learner task |
| [Breaker](../../.claude/agents/breaker.md) | [review-work](../../.agents/skills/review-work/SKILL.md), [product-design](../../.agents/skills/product-design/SKILL.md); optional: [quality-loop](../../.agents/skills/quality-loop/SKILL.md) | A review of the live app or its recorded video, done twice, back and forth, after Back and reload; blocked without a live run |
| [Acceptance writer](../../.claude/agents/acceptance-writer.md) | [quality-loop](../../.agents/skills/quality-loop/SKILL.md); optional: [product-design](../../.agents/skills/product-design/SKILL.md) | `acceptance.json`: Given/When/Then scenarios with the stress set, committed before the build; never the lead |
| [Expertise builder](../../.claude/agents/expertise-builder.md) | [expertise-builder](../../.agents/skills/expertise-builder/SKILL.md); optional: [documentation-maintenance](../../.agents/skills/documentation-maintenance/SKILL.md) | Evidence and gap map, bounded candidate package and paired evaluation plan; see [Expertise Builder](expertise-builder.md) |
| [Independent reviewer](../../.claude/agents/independent-reviewer.md) | [review-work](../../.agents/skills/review-work/SKILL.md); optional: [documentation-maintenance](../../.agents/skills/documentation-maintenance/SKILL.md) | Independent check of an assumption, source, test, or deliverable |

Host documentation describes [Codex project subagents](https://developers.openai.com/codex/subagents) and [Claude Code subagents](https://code.claude.com/docs/en/sub-agents).

## Work and dependencies

The [agent-workflow skill](../../.agents/skills/agent-workflow/SKILL.md) supplies the lead’s procedure. For a feature that changes both the learner journey and persistence, the designer can test the journey, the backend engineer can bound the contract, and the lead can map acceptance cases at the same time. An implementation that needs the agreed contract waits for it. Specialists work read-only by default: they read, test and advise, and the lead makes the edits. At most one specialist branch may write at a time, and it names the paths it owns and its own worktree; the plan check rejects anything else. Why: Cognition found that parallel writers make conflicting hidden decisions, while helpers that only read and a single writer work ([Multi-Agents: What's Actually Working](https://cognition.com/blog/multi-agents-working)).

The lead receives the recommendation, highest-impact findings, and evidence links. Reviewers take the primary task from its start state and report serious findings. The lead joins the work and verifies the integrated result once per user task, then sends that revision for independent verification. For consequential decisions, use the same success condition in an early review of the assumption and in final review.

## Check the workflow record

Keep one folder per substantive task under `.reviews/` and commit it with the change, without screenshots (link `.ui-shots/` or the CI `screens` artifact). Committed records let CI check them and let an agent on another machine, Codex or Claude Code, see what was planned and reviewed. The lead uses three checks:

| Command | Input and required result |
| --- | --- |
| `node scripts/agent-workflow.mjs plan <folder>` | A goal, success condition, the testable behaviours that make it done, lead, reviewer role and scoped branch assignments in `plan.json`. Give a reason if no branch can run independently. If `acceptance.json` is present, it is checked too: written by the acceptance writer, not the lead, with the stress set on every scenario. |
| `node scripts/agent-workflow.mjs build <folder>` | The plan is valid. For consequential work, a separate reviewer records that the riskiest assumption was reviewed and work can proceed in `early.json`. Run before committing to that approach. |
| `node scripts/agent-workflow.mjs handoff <folder>` | The plan and early review pass, every planned specialist returned evidence, the lead verified the result, and an independent reviewer checked the same final revision, passed every planned behaviour with evidence, and left no unresolved serious finding. Every acceptance scenario needs a passing result too, and a review of the running UI needs `live` evidence. |

A substantive plan can start like this:

```json
{
  "depth": "substantive",
  "goal": "Let a learner resume after a conversation attempt times out.",
  "success": "Retry preserves the goal and creates one saved turn.",
  "lead": {
    "id": "lead",
    "skills": [
      ".agents/skills/web-engineering/SKILL.md",
      ".agents/skills/api-engineering/SKILL.md"
    ]
  },
  "reviewRole": "visual-reviewer",
  "behaviours": [
    { "id": "B1", "check": "After a timed-out answer, Retry shows the same goal and the thread has one saved turn." },
    { "id": "B2", "check": "Retrying the same request twice still leaves one saved turn (API test)." }
  ],
  "branches": [
    {
      "id": "web",
      "role": "frontend-engineer",
      "task": "Trace the pending and error states.",
      "deliverable": "Affected components and the smallest recovery test",
      "boundary": "Read-only"
    },
    {
      "id": "api",
      "role": "backend-engineer",
      "task": "Check replay and idempotency.",
      "deliverable": "Existing retry contract and relevant test evidence",
      "boundary": "Read-only"
    }
  ]
}
```

For consequential work, `early.json` contains `reviewer` with `id` and the chosen `role`, the `assumption` examined, `status` set to `proceed` after resolution, and `evidence`. Use stable, distinct worker IDs from the host where available.

Record lead verification and the specialist results in `handoff.json`:

```json
{
  "revision": "retry-fix-v2",
  "leadEvidence": "tests.md#retry-flow",
  "results": [
    {"id": "web", "agent": "web-specialist", "evidence": "web-notes.md"},
    {"id": "api", "agent": "api-specialist", "evidence": "api-notes.md"}
  ]
}
```

**Done is agreed before building.** `behaviours` lists what must be true when the task is done, each as a check someone else can run. The reviewer records a result for each in `review.json` (or `followup.json` after fixes): `"behaviours": [{ "id": "B1", "status": "passed", "evidence": "retest.md#b1" }]`. Why: Anthropic's harness had builder and evaluator agree a list of testable behaviours before each sprint, each with a hard threshold ([Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)).

Use the existing [review record](../../.agents/skills/review-work/SKILL.md#review-record) for `review.json`, including `reviewer` with `id` and `role`, and the `revision` inspected. Add the same two fields to `followup.json` when a fix needs review. The latest inspected revision must match the handoff revision. A new revision needs its own passing verification and evidence in the follow-up. Use a commit or a named artifact snapshot that changes when the deliverable changes. Keep unresolved issues visible and retain the original report.

## What the host enforces

- **Repository instructions** define the default working path. Codex and Claude Code decide when and how to call their tools under the active host policies.
- **The workflow checker** deterministically rejects incomplete or inconsistent records. CI tests its behavior and runs it on the records each pull request adds (`scripts/check-pr-records.mjs`). The checker consumes agent reports, so a passing exit is evidence of record completeness, not of quality.
- **The Stop hook** (`scripts/hooks/ui-review-gate.sh`) asks a Claude Code session once for screenshots when UI files changed after the last capture.
- **CI on main** flags code that reached main without a pull request (`main-via-pr`). It cannot stop the push; it makes it visible.
- **Enforced orchestration** requires a host hook, CI check or runner that owns the relevant boundary. For control over dispatch, overlap and stage order, that runner must start the workers, keep execution events and gate the next stage or publication. This repository currently uses host delegation and local checks. It contains no LangGraph or equivalent multi-agent runtime.

These instructions govern development work. The [in-app learning architecture](interactive-learning-architecture.md) covers the teacher, exercises, scoring, and progress separately.
