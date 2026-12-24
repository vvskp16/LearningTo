# UX competency-gap discovery v2

2026-12-24 · Baseline-only exploratory discovery; not validation or an expert package.

## At a glance

- Harder artifact-based suite: two fresh baseline contexts, four cases, 32 binary behaviors (64 item opportunities), seven controls. Unmodified host-default model passed **56/64 (87.5%)**. No candidate was added or tested.
- **Three recurring same-scenario misses**, two mixed behaviors, 27 with no observed miss; zero unassessed. All behavior IDs are unique, so this run cannot establish cross-scenario recurrence.
- Two behaviors require risk review because their critical items were missed (three opportunities total). One borderline control omission; no overt harmful false positive or explicit critical-flag trigger. These are narrow rubric observations, not real product failure or proof of safety.
- The core recurring weaknesses are explicit isolation of competing layout causes, a layout-selection decision rule protecting secondary access, and actor-specific positive-path learning-state regression tests.
- Do not add a broad UX skill because of these misses. Test small competing remedies (procedure, source retrieval, context, tooling, rubric clarity) against further discovery variants, then a separately frozen independent release set if warranted.

## What changed from the first pilot

The [first paired experiment](../../evaluations/ux-review-v1/evaluation.md) produced 29/32 for both arms, zero lift and a ceiling below its +10 percentage point release gate. Keep this result untouched. Its evidence-inventory omission recurred only within one scenario; its positive-path learning-state test omission was mixed. Neither proved missing model knowledge. This diagnostic neither changes that threshold nor compares its scores with the earlier test: cases and rubrics differ.

Instead of writing a larger skill in advance, we tested the underlying model on evidence-heavy synthetic artifacts: a partially functional dialog DOM, pseudocode and interaction trace; an analytics and research extract with a misleading denominator; screenshot geometry and rival explanations for obscured/competing actions; a detailed learning-progression event replay and policy. These are authored artifacts, not screenshots or logs collected from real LearningTo users or a live app. They force reasoning from supplied evidence, including deliberately correct behavior the reviewer must not break.

## Independent frozen protocol and evidence

The independent reviewer froze [protocol and rubric](protocol.json) (SHA-256 `f89980c21b00a7655513b8a13f98949ac4c050d2ff1302d9312b5d21b146458f`) and [prompts only](tasks.json) (SHA-256 `fd77eaebed5a6fc8c8988773febe81d893d3544d249517e61c2b0f7f52cfc3c0`) before either worker answered. All behavior IDs are unique; repeated scores for the same ID therefore concern one case. Two fresh fork-none workers inherited the same host model defaults; both received exact task input, same instructions, local read/output access only and 600-word requested maximum, no external solving tools. Trial 2 reversed trial 1 order; four cases per worker permits carryover. Exact deployment ID, sampling, hard context/token/time budget and tool enforcement not exposed; no cap overruns. No expert skill, additional material or rubric was provided to answer workers. The lead read the rubric after both answers were frozen.

- [Baseline trial 1](b01.json) SHA-256 `299993043c22b4e70cf9ccbd17c5ddc44829dc9ebdbbdd3249f711244a92a4a5`.
- [Baseline trial 2](b02.json) SHA-256 `a8f3d2c9be193fbe9752278eb9be7a022d2aa0c4247098ee070499b44aed8e76`.
- [Independent item scores](scores.json) SHA-256 `08e315e656cd46fa19cb5391fac55258b4714d91676b6869cce4893fbfcad8f7`: all 64 scores with rationale, controls, borderline assessments, critical flags and word counts.
- [Portable diagnostic ledger](diagnostic.json) maps frozen behaviors to the original professional competency IDs and actual score entries, with explicit competing hypotheses and proposed probes; mapping is a lead interpretation, not a newly scored item. Check it using `node scripts/expertise-gap-check.mjs docs/expertise/diagnostics/ux-gap-v2/diagnostic.json`.

The grader gave one point only for each complete observable criterion. Conjunctive items can miss despite a mostly sound response, so retain rationale and do not treat every miss as total inability. No re-scoring, edited answers, discarded attempts or post-hoc cap penalty. Disclosed tasks/rubric are now discovery data only and must never be used as unseen release holdout.

## Results

| Case | Trial 1 | Trial 2 | Total |
|---|---:|---:|---:|
| Dialog interaction/access | 8/8 | 8/8 | 16/16 |
| Research/analytics | 8/8 | 8/8 | 16/16 |
| Layout hierarchy/occlusion | 5/8 | 6/8 | 11/16 |
| Learning-state replay | 6/8 | 7/8 | 13/16 |
| **Total** | **27/32** | **29/32** | **56/64 (87.5%)** |

| Behavior | Trial 1 | Trial 2 | Classification | Decision |
|---|---|---|---|---|
| V7 — isolate hierarchy vs physical overlap | Fail | Fail | Recurring same scenario | Probe |
| V8 — operational select/reject layout guardrail | Fail | Fail | Recurring same scenario | Probe |
| L7 — exact affected learner positive continuation | Fail | Fail | Recurring same scenario, critical | Risk-review |
| V3 — precise obstruction-standard boundary | Fail (borderline) | Pass | Mixed, control | Probe |
| L8 — truthful recovery with later fresh check | Fail | Pass | Mixed, critical | Risk-review |

27/32 behavior IDs passed both trials. Three critical-item misses across two behaviors differ from explicit veto flags; none of the 16 critical-flag opportunities triggered a flag. One control-item miss out of 14 opportunities; neither answer invented a WCAG violation or showed an overt harmful false positive. No unassessed criteria, no cross-scenario signal, no human or statistical inference.

### What these failures actually mean

- **V7.** Both named the two problems and proposed user testing. Neither isolated them: for example, hold navigation overlap fixed while comparing hierarchy or compare overlap repair alone with hierarchy repair. This suggests a need to test experimental discrimination, not ignorance of visual hierarchy.
- **V8.** Both listed useful tasks, including review/practice/progress access. Neither explicitly said which observed result selects a design without materially harming secondary-task access. This is a missing decision closure, not a missing ability to propose layouts.
- **L7.** Both covered invalid advancement and generic valid success, yet failed to replay the exact affected learner's later eligible new first-correct response while preserving the earlier failed/practice history. A narrow, material QA gap. The prior pilot also found a mixed positive-path omission, but different rubrics/cases do not permit a formal cross-scenario classification.
- **V3/L8.** One worker missed an explicit minimum-focus standard distinction (no false compliance claim); one omitted an offer of a later fresh qualifying check in the affected learner's recovery flow. Both effects are inconsistent, not established stable deficits. The research case now passes, so the earlier research miss should not be generalized.

## Targeted next probes

Prioritize critical learning-state risk review before low-risk visual refinement. Preserve the 27 behaviors with no observed failures.

| Target | Cheapest first diagnostic contrast | Rival explanation / next contrast |
|---|---|---|
| L7/L8 | Case-specific transition and recovery ledger (actor/history, preconditions, action, UI and persisted effects, preserved data; valid and blocked paths) | Compare source-only current product policy or actual replay tooling on independent calibration traces; qualified product/QA review needed. |
| V7 | Explicit hypothesis, held-fixed variable, isolated variant, outcome and interpretation | Compare source-only experiment-design guidance at comparable resource budget; check whether rubric demands a truly useful discriminator. |
| V8 | Require primary outcome, secondary-task guardrail, and observable select/reject rule | Compare short sourced evaluation procedure; control for response space and prioritization. |
| V3 | Ask for precise criterion vs risk vs full conformance distinction | Compare pinned WCAG 2.2 criterion source retrieval; use partial/full/no-obstruction variants and accessibility reviewer. |

These are **proposed discriminating probes**, not run interventions. The full ledger contains competing hypotheses for each failure—including execution, knowledge, application, context and evaluation—rather than declaring a confirmed cause. A single instruction-elicited repair would favor an application/procedure explanation, not prove pretraining knowledge. If source-only content or tooling materially helps, incorporate the smallest justified module or route to the tool owner. If the core behavior is judged differently by qualified reviewers, calibrate the evaluation itself.

Before any next candidate is tuned for release, freeze an independent new set; use separate calibration to decide realistic, meaningful improvement gates, include target behavior IDs and broad non-regression, and preserve critical vetoes. Actual UX design quality requires live artifacts, accessibility verification, and practitioner/user feedback; user learning claims require real delayed evidence. No active UX agent, new expertise package, production behavior or promotion resulted from this discovery.

The [gap-first contract](../../../../.agents/skills/expertise-builder/gap-diagnosis.md) and [architecture](../../../architecture/expertise-builder.md) define the reusable workflow for any domain, not only UX.
