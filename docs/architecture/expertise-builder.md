# Expertise Builder

## At a glance

- **Purpose.** Create a reusable development specialist that maps professional competencies, diagnoses observed baseline behavior, routes competing causes and acquires only targeted knowledge or procedures before evaluating a candidate.
- **Host-native.** Use the same role and skill in Claude Code and Codex; the lead invokes the role on request. No new runtime, scheduled service, product UI, or automatic updates.
- **Evidence before adoption.** An untested package is a candidate. Validated status refers only to matched evaluations of a particular package and model; the founder decides adoption.
- **Gap-first diagnostic.** [Diagnostic contract](../../.agents/skills/expertise-builder/gap-diagnosis.md) and [UX diagnostic v2](../expertise/diagnostics/ux-gap-v2/report.md) identify observed item failures separately from causes and release validation. New candidate records use schema 2 with a linked diagnostic and justified targets; historic records remain readable.
- **Transfer comparison.** [Candidate v2](../expertise/packages/ux-review-v2.md) is a compact targeted revision of v1; [three-arm evaluation](../expertise/evaluations/ux-transfer-v2/evaluation.md) compares baseline, broad v1 and v2 on independently frozen new artifact prompts. Exploratory, no expert activation.
- **First pilot.** The UX [survey seed](../expertise/ux-pilot.md) led to an opt-in [UX review candidate v1](../expertise/packages/ux-review-v1.md) and [exploratory paired evaluation](../expertise/evaluations/ux-review-v1/evaluation.md). No human testing or founder adoption.

## Use it

When the task calls for a new domain expert or questions an existing expert's competence, the lead uses the [shared skill](../../.agents/skills/expertise-builder/SKILL.md) and delegates a bounded investigation to `expertise-builder`, following [agent workflow](../../.agents/skills/agent-workflow/SKILL.md). Give it a domain, audience, intended jobs, stakes, desired outcome, project constraints, and evidence standard; request a diagnostic first: identified behavioral misses, competing explanations, priority and discriminating probes. If justified, request a targeted candidate proposal; otherwise do not add redundant instructions. Example: “Assess whether our UX agent has the competencies to diagnose LearningTo's learner flows and propose an evidence-backed expert package; do not install or adopt it.” For portable use, copy the shared skill and its reference and adapt the role registration and checker to the host; the user's project-specific policies, source ledger and evaluations remain separate.

The lead defines the scope and arranges independent discovery scoring before acquiring expertise, and a separate release holdout before tuning the candidate. Distinguish discovered symptoms, untested areas and corroboration across independent scenario families from an inferred knowledge deficit. Assign the existing independent reviewer and, where needed, a qualified practitioner; use matched baseline and candidate cases, reserved holdout instances, recorded outputs and predeclared criteria. For each future materially changed candidate create a new version and retain prior evidence. Check the record:

```sh
node scripts/expertise-check.mjs docs/expertise/ux-pilot.json
node scripts/expertise-gap-check.mjs docs/expertise/diagnostics/ux-gap-v2/diagnostic.json
node --test scripts/expertise-check.test.mjs scripts/expertise-gap-check.test.mjs
```

See the [contract](../../.agents/skills/expertise-builder/references.md) for record fields, evidence and promotion. The checker validates declared structural constraints only: a dishonest or mistaken author can make a well-formed record with fabricated data; review actual evidence. The available builder is not proof of professionally expert outputs, an evaluation execution engine, or an unattended background service. It does not change approved product or design decisions.

## Boundaries

- It supplements rather than replaces existing product designers, specialists and independent review. It is called to build or assess knowledge, not to make ordinary feature decisions.
- It may discover external resources read-only, but the lead must evaluate licensing, security, applicability and approval before integrating them; no automatic third-party installation or script execution.
- Refer learning-related claims to [science-grounding](../../.claude/skills/science-grounding/SKILL.md). Assisted performance must not be reported as learning or delayed recall evidence.
- No founder approval is implied by candidate validation. Adoption is a subsequent change proposed through the existing pull-request process.
