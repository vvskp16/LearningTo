# Expertise Builder

## At a glance

- **Purpose.** Create a reusable development specialist that investigates what practitioners know, discovers existing external resources, identifies missing capability, then proposes and evaluates expert packages.
- **Host-native.** Use the same role and skill in Claude Code and Codex; the lead invokes the role on request. No new runtime, scheduled service, product UI, or automatic updates.
- **Evidence before adoption.** An untested package is a candidate. Validated status refers only to matched evaluations of a particular package and model; the founder decides adoption.
- **First pilot.** The UX [survey seed](../expertise/ux-pilot.md) led to an opt-in [UX review candidate v1](../expertise/packages/ux-review-v1.md) and [exploratory paired evaluation](../expertise/evaluations/ux-review-v1/evaluation.md). No human testing or founder adoption.

## Use it

When the task calls for a new domain expert or questions an existing expert's competence, the lead uses the [shared skill](../../.agents/skills/expertise-builder/SKILL.md) and delegates a bounded investigation to `expertise-builder`, following [agent workflow](../../.agents/skills/agent-workflow/SKILL.md). Give it a domain, audience, intended jobs, stakes, desired outcome, project constraints, and evidence standard; request a candidate proposal with an explicit gap register. Example: “Assess whether our UX agent has the competencies to diagnose LearningTo's learner flows and propose an evidence-backed expert package; do not install or adopt it.” For portable use, copy the shared skill and its reference and adapt the role registration and checker to the host; the user's project-specific policies, source ledger and evaluations remain separate.

The lead defines the scope and arranges independent evaluation before tuning the candidate. Assign the existing independent reviewer and, where needed, a qualified practitioner; use matched baseline and candidate cases, reserved holdout instances, recorded outputs and predeclared criteria. For each future materially changed candidate create a new version and retain prior evidence. Check the record:

```sh
node scripts/expertise-check.mjs docs/expertise/ux-pilot.json
node --test scripts/expertise-check.test.mjs
```

See the [contract](../../.agents/skills/expertise-builder/references.md) for record fields, evidence and promotion. The checker validates declared structural constraints only: a dishonest or mistaken author can make a well-formed record with fabricated data; review actual evidence. The available builder is not proof of professionally expert outputs, an evaluation execution engine, or an unattended background service. It does not change approved product or design decisions.

## Boundaries

- It supplements rather than replaces existing product designers, specialists and independent review. It is called to build or assess knowledge, not to make ordinary feature decisions.
- It may discover external resources read-only, but the lead must evaluate licensing, security, applicability and approval before integrating them; no automatic third-party installation or script execution.
- Refer learning-related claims to [science-grounding](../../.claude/skills/science-grounding/SKILL.md). Assisted performance must not be reported as learning or delayed recall evidence.
- No founder approval is implied by candidate validation. Adoption is a subsequent change proposed through the existing pull-request process.
