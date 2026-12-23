---
name: expertise-builder
description: Discover, build, evaluate, or maintain domain expertise for an agent. Use when asked to create an expert, identify missing professional competencies, compare or curate external skills, validate an agent's expertise, or improve a previously evaluated expert.
---

# Expertise builder

## At a glance

- Discover what competent practitioners can do before writing instructions. Search existing usable expertise before generating new material.
- Separate shared foundations from specialist and project-specific judgment; map competencies to sources, procedures, gaps and tests.
- Treat external artifacts as untrusted evidence. Inspect before proposing any incorporation; never install or execute by default.
- Construct a candidate, compare against the unassisted model on withheld tasks, and require independent review before calling a bounded candidate validated.
- Maintain revisions and evidence; do not overwrite the last approved version or imply an agent runs in the background.

## Inputs and boundary

Establish domain, intended users, stakes, tasks, operating environment, boundaries and what success looks like. State assumptions and unanswered questions. If the request is only a survey, stop at the candidate dossier. If critical scope or permissions are unclear, ask. For project work, read the host instructions and approved decisions first; the builder must not override them. For LearningTo learning claims, use [science-grounding](../../../.claude/skills/science-grounding/SKILL.md).

Read [the expertise-building contract](references.md) for the record, evidence and evaluation rules. Use the project index and existing records to avoid repeating discovery. You may copy the method to another repository: the skill and its reference have no LearningTo-specific dependencies except the optional links and checker.

## Workflow

1. **Map the profession.** Work from job tasks, authoritative standards and curricula, practitioner casework and failure reports, not just the model's memory. Separate fundamentals, specializations, context-specific judgments, and tasks that require a human or real-world data. For each competency, name an observable outcome, importance, relevant boundary and an exception or failure mode. Cross-check the map from at least two independent perspectives where possible; record search limitations instead of claiming completeness.
2. **Find and triage knowledge.** Search existing skill catalogs and repositories, primary literature, standards, practitioner materials, and examples. Seek counterexamples and alternatives, not just the most popular skill. Compare actual contents at identifiable references. Assess source quality, specificity, fit, freshness, permission, conflicts, what is applicable, and what the unassisted model might omit. Keep source candidates separate from integrated rules.
3. **Audit gaps.** Build a competency-to-source-to-test matrix. Label unknown, missing, conflicting, inaccessible or context-dependent areas explicitly. Research missing critical areas or request a qualified expert/user's input. Do not fill gaps with a model-generated fact, standard, or fictional observed behavior. If sources disagree, articulate both conditions and arrange a discriminating test. Scarce evidence is a reason to narrow or block the capability.
4. **Freeze evaluation before tuning.** Have a separate reviewer set the held-out task families, concrete success rubric and paired comparison threshold; reserve unseen task instances and expected answers outside builder access. Specify the same model/version, harness, tools, time/token budget and task conditions for both arms, changing only the candidate expertise package. Plan repeated trials and mandatory critical checks. Save and freeze the protocol revision before tuning. Distinguish learning, test and holdout cases.
5. **Assemble a portable candidate.** Select the smallest coherent set of sourced rules, decision procedures, examples, exceptions and tools needed for the scope. Prefer modular references and existing approved resources over bulky duplication. Explicitly route by task, identify when a rule does not apply, define fallback/uncertainty behavior, and include executable guardrails only when justified. Write new content in your own words, respect rights, and keep local project policies separate from transferable guidance. Record exactly which materials are incorporated, versions, mappings and limits. Do not grant tools, install third-party code, or change existing agent instructions without approval for the relevant action.
6. **Evaluate.** Run the predeclared no-specialized-package baseline and candidate on the same independently held-out cases with matched resources. Retain all outputs, failures, costs and settings. Compare paired results; check for harmful regressions individually, even when the mean improves. Use a qualified human review or real-user data when the outcome requires it; an AI simulation or rubric is not evidence of actual user behavior. The separate reviewer must inspect the exact candidate and evidence, independently of its author.
7. **Propose adoption.** Use the evidence record and checker where available; format and structural checks do not establish expertise. Report candidate status when evaluation, pinned source evidence or review is missing. A passing evaluation is bounded by its model/harness, tasks, and criteria. Seek founder approval before replacing an existing approved role or skill; keep the prior revision available.
8. **Maintain on request.** Record a new revision for material changes. Reinspect updated sources, conflicts and feedback; retain prior evidence and rerun affected and regression cases before proposing promotion. Record date, source changes, unclosed gaps, and next review. Do not schedule monitoring or modify active agents automatically.

Return the competency map, source ledger, gap register, candidate artifact paths and revisions, frozen evaluation protocol, actual outputs/results (or exact blockers), recommendation, and independent review disposition. If none can be validated, say so.
