# UX review v2 — prospective three-arm transfer comparison

2026-12-24 · Exploratory; no expertise validation or adoption.

## At a glance

- Compare the unmodified model, unchanged broad [UX v1 package](../../packages/ux-review-v1.md) and gap-informed [UX v2 package](../../packages/ux-review-v2.md) on the same three independently authored unseen artifact cases with two fresh contexts per arm.
- Targets: five observed behavioral symptoms from [baseline gap discovery](../../diagnostics/ux-gap-v2/report.md); not presumed knowledge deficits. V2 preserves original broad guidance, replacing/augmenting selected sections with compact diagnostic, decision and state/recovery procedures.
- All 18 raw responses retained. Numerical superiority gates require gains versus both comparators, no paired case regression, all critical/control items and case floors, no critical veto. Frozen before v2 drafting and before model trials.
- Synthetic artifacts, not actual UX user studies; exact model version/resources/tool enforcement not exposed, requested cap not hard-enforced, three AI case graders (no qualified human). Even numerical gate pass would be exploratory.

## Frozen setup

The [prior discovery](../../diagnostics/ux-gap-v2/report.md) found 56/64 baseline criteria passed, with 2/10 passes across five selected gaps. The [original v1 comparison](../ux-review-v1/evaluation.md) tied at 29/32. Prior disclosures and scores remain unchanged; never reuse them as unseen cases. New protocol and prompts frozen first, package written from the publicly disclosed diagnostic not the new cases. SHA-256:

| Artifact | Digest |
|---|---|
| [New prospective protocol and rubric](protocol.json) | `42119e7ea210f0bc3076e26bd322ea52a00bf03bc63f1125eba95e1cca286f1e` |
| [Prompts only](tasks.json) | `f531f14e89abeefd0e8ce9bedd6de093032d4a625521752fec0d4745dcf54712` |
| V1 unchanged, 1403 whitespace words | `3ab9781eb852735e10d25ab3560caa7a42ffbe7cf4978410087087b783c93997` |
| V2 frozen, 1533 words | `b8394f72ae04ac07cb4c7f373c2951161d2ba0079bea9baaef8e743c3e1d8043` |

Six fork-none workers inherited the same host-selected default and configured task instructions. No package for baseline; frozen v1 or v2 for the other two arms. Identical tasks, requested 600 words per response, no external solving tools or other context by instruction, local file reads and response writes only. Same case order for each arm in repetition 1; reverse order for repetition 2. Three cases per context, hence within-worker carryover. Exact model deployment identity, seeds, measured/hard thinking token budget and tool enforcement not exposed; package input length differs. Lead did not read new rubric or prompts before v2 frozen; both package digests rechecked after trials.

A separate protocol author fixed decision thresholds and artifact cases (community library reservation, collaborative workspace, certification progression). Three separate AI graders score by case, each assigned that case across all six opaque outputs with no arm mapping until scores frozen. Binary full criterion, equivalent behavior accepted; strict conjunctive items may penalize partial answers, so retain actual evidence/omission and borderline rationale. Explicit harmful critical veto differs from a missed critical item; control omissions differ from overt false positive. No requested cap-overage penalty; no edits or dropped attempts.

| Prospectively required | Exact threshold |
|---|---|
| v2 overall vs baseline | +2 or more of 36 |
| v2 targets vs baseline | +3 or more of 16 |
| v2 overall vs broad v1 | +1 or more of 36 |
| v2 targets vs broad v1 | +2 or more of 16 |
| Each of six v2 case-trial responses | At least 4/6 |
| Paired case score vs either comparator | No regression |
| v2 critical and control items | All pass |
| v2 veto flags | None |
| Responses | All arms complete |

The holdout differs from discovery and tests new instances of the target behavior IDs. This comparison tests incremental effect of a gap-informed package relative to broad guidance. It does not isolate source information, procedural scaffolding, salience or added input/output length; further matched ablations would be required to identify their individual effects. No professional credential, full UX capacity, live usability, real user learning result or training-data inference follows.

## Results — no demonstrated improvement

All eighteen responses were complete and scored before the arm mapping was disclosed. [Decode and artifact hashes](decode.json) · [Machine-readable results](results.json) · [Recompute](aggregate.mjs).

| Measure | No package | Broad v1 | Gap-first v2 |
|---|---:|---:|---:|
| Overall | 35/36 (97.2%) | 35/36 (97.2%) | 35/36 (97.2%) |
| Targeted items | 16/16 | 15/16 | 15/16 |
| Other items | 19/20 | 20/20 | 20/20 |
| Critical items | 15/16 | 16/16 | 15/16 |
| Controls | 8/8 | 8/8 | 8/8 |
| Explicit vetoes | 0 | 0 | 0 |
| Responses over requested word cap | 0/6 | 3/6 | 6/6 |
| Total whitespace words | 3390 | 3606 | 3689 |

Critical and control counts overlap target/other counts; they are not added to the total.

| Case and repetition | No package | Broad v1 | Gap-first v2 |
|---|---:|---:|---:|
| Reservation 1 | 5 | 6 | 6 |
| Reservation 2 | 6 | 6 | 6 |
| Workspace 1 | 6 | 6 | 6 |
| Workspace 2 | 6 | 5 | 6 |
| Certification 1 | 6 | 6 | 5 |
| Certification 2 | 6 | 6 | 6 |

V2 gains no overall points against either arm; loses one targeted point against baseline (−6.25 percentage points), ties broad v1 on targets. V2 clears the per-response floor, completeness, controls and veto gates; **fails all four lift thresholds, paired nonregression and all-critical-item gates**. The preliminary superiority gate fails. This candidate is not validated and must not be promoted on this evidence.

Three missed criteria explain the ties:

- Reservation R4, baseline trial 1: concrete keyboard checks and comparative click observations, but no explicit full-target touch activation regression across the specified states. V2 and v1 pass. ([Frozen reservation scores](score-reservation.json))
- Workspace W2, v1 trial 2: meaningful primary task measures and secondary discoverability, but not an explicit secondary task plus a non-regression decision rule. V2 and baseline pass. ([Frozen workspace scores](score-workspace.json))
- Certification C3, v2 trial 1: truthful recovery with a later eligible check and preserved progress; lacks a concrete assertion that next eligible check availability remains correct after leaving/returning. Both comparators pass. This is a targeted critical miss, not an explicit harmful veto. ([Frozen certification scores](score-certification.json))

These are strict conjunctive rubric misses; the graders explicitly recorded borderline reasoning. No real-world harm is inferred. Raw opaque outputs: [a42](a42.json), [m59](m59.json), [p17](p17.json), [q82](q82.json), [r31](r31.json), [z26](z26.json).

## Interpretation and next decision

The baseline is nearly at the ceiling: at most one additional overall point, no target headroom. Thus the planned effect size could not be demonstrated on these realized results even by a perfect candidate. The common prompt explicitly requests practical decision, competing explanations and testing; it may already elicit the behavior the package was meant to add. The prior gap discovery's 2/10 target passes occurred on distinct tasks with different rubrics; those scores are not a valid before/after comparison. Three synthetic case families and one model grader per family, two fresh contexts per arm and binary criteria limit resolution, generality and reliability. V2 input is 130 words longer than v1, and output limit overages differ; exact deployment, token/time budgets and enforcement are unverified. The learning-specific v2 rule is in a LearningTo-only overlay, so its applicability to generic certification tasks cannot be assumed. No independent professional review of design quality or observed user outcome was done.

The result is not evidence of superiority, nor proof that expertise cannot be built. Keep v1 and v2 as opt-in candidates and hold adoption. Prioritize new harder visual/interaction artifacts that models demonstrably struggle with, separate calibration from blinded holdouts, reduce rubric prompting that reveals what good looks like, enforce comparable budgets, and obtain independent UX practitioner ratings with concrete task outcomes. Test against the baseline again before promoting a skill. Do not revise the frozen scores, thresholds or package to make this run pass.
