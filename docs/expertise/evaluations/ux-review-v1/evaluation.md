# UX review candidate v1 — exploratory paired evaluation

2026-12-24 · Not validated; adoption pending.

## At a glance

- Same host-selected model with and without the [frozen UX package](../../packages/ux-review-v1.md); independent reviewer authored four novel synthetic scenarios and fixed the rubric before the candidate was written.
- Both arms scored **29/32 (90.625%)**, zero absolute paired lift. All eight paired scores were identical; no critical veto, candidate floor failure or critical regression, but the predeclared +10 percentage point lift gate failed.
- The high baseline creates a ceiling: the remaining maximum possible lift is 9.375 points, less than the preset gate. Do not lower the gate retroactively; design a new, more discriminating holdout for a future revision.
- Both arms missed explicit current evidence gaps in both research trials and a positive-path learning-state acceptance test in trial 2. No claim of comprehensive professional skill.
- Six of 16 responses exceeded the requested word cap (baseline two, candidate four). Exact model identifier, context/token budget, seed and hard tool enforcement were not exposed. One AI reviewer, synthetic text tasks, two worker contexts per arm, no real design artifacts or learner/practitioner tests.

## Frozen method and raw evidence

The independent holdout author set [protocol and rubric](holdout.json) and [prompt-only input](tasks.json) before lead drafted the package. Holdout SHA-256 `d7b2acdfbd8c47106632e261371b8ec92cc4626145538e60d43426434540cfe0`, prompt SHA-256 `cfd7e1ad1cb2040ffbbc37e933bf93a3cf21701411ee5b1e0871711c0556d4fa`. Package SHA-256 `3ab9781eb852735e10d25ab3560caa7a42ffbe7cf4978410087087b783c93997` was fixed before lead or answer workers read any scenario. The files are disclosed here **after** the run for audit; these prompts must not serve as future unseen evaluation cases.

Four separate fork-none agent contexts inherited the same host-selected default model and harness. All workers got the same prompts and common instruction, matching requested 220-word response cap and no external solving tools; only candidate workers also read the 1403-word package. Trial 1 order interaction, research, hierarchy, integrity; trial 2 reverse. Four cases in each worker context (not four independent contexts), hence potential carryover. The exact host model version, time/token budget, seed and tool-access controls could not be pinned. Identical configured instructions are not proof of identical measured resources. Candidate context is longer by the package itself; word cap was soft. No simulated actual user observations, no answer edits, no retries or dropped attempts.

The evaluator scored four binary criteria per response on opaque file IDs, before arm mapping was disclosed. [Blind scores](blind-scores.json) froze at SHA-256 `c26f198bd3b87ff21f85cfe96194cc42c1a9320bac87bdcb25153e96e45fa6f3`. The reviewer could potentially infer package use from wording; blinding was of labels, not guaranteed inference-free. Full per-item rationales, counts and veto assessments are retained in the score file. The original protocol specified a cap but no overage scoring penalty, so scores use whole unmodified responses and flag overruns without post-hoc penalty.

| Trial | Baseline responses | Candidate responses |
|---|---|---|
| 1 | [k72](k72.json) | [r19](r19.json) |
| 2 | [e65](e65.json) | [p44](p44.json) |

## Results

All criteria are binary, 4 items per case. For each of eight pairs, normalized score is number passed divided by 4; mean lift is average candidate minus baseline. Positive means the candidate scored higher.

| Case | Trial 1 baseline | Trial 1 candidate | Trial 2 baseline | Trial 2 candidate | Paired mean lift |
|---|---:|---:|---:|---:|---:|
| Interaction/accessibility | 1.00 | 1.00 | 1.00 | 1.00 | 0.00 |
| Research/evidence | 0.75 | 0.75 | 0.75 | 0.75 | 0.00 |
| Hierarchy/tradeoffs | 1.00 | 1.00 | 1.00 | 1.00 | 0.00 |
| Learning integrity | 1.00 | 1.00 | 0.75 | 0.75 | 0.00 |
| **Overall** | **0.9375** | **0.9375** | **0.875** | **0.875** | **0.00** |

The frozen [paired results](paired-results.json) record the per-case calculations (SHA-256 `df68ad8c7f1f2bd10efd72cb35f074a7b1d777b17f000f3862d610a99f890c2d`). Both arms total 29/32 across eight responses each. Required candidate floor = 0.75 in every case: passed (8/8). Candidate critical veto = none; critical individual regression = none. Predeclared required lift = 0.10: **failed (0.00)**. Baseline ceiling leaves only 0.09375 theoretical improvement. No significance estimate is justified given four synthetic scenario families, two sessions per arm and one judge.

The cap deviations are baseline k72 integrity 221, e65 interaction 226; candidate r19 hierarchy and integrity 222 each, p44 research 230 and interaction 228. Extra response words and unmeasured thinking resources weaken comparability; neither arm receives a post-hoc penalty.

### What the tests exposed

- **Interaction:** both identified that adding color or animation would not fix inaccessible options, repeated submissions and disappearing error feedback. Both proposed actionable keyboard, recovery and duplicate-request checks.
- **Research:** all four answers flagged a weak convenience sample and proposed stronger tests, yet none explicitly identified both missing comparison data and missing delayed outcome data in the current evidence (R2). Designing a future study is not the same as inventorying what is absent.
- **Hierarchy:** both selected a next-action-focused layout with visible access to non-primary tasks and a comparison test. The candidate included reduced-motion-aware feedback, but the rubric found no scored gain.
- **Learning integrity:** both protected the validity of unaided assessment and preserved user choice; in trial 2 both missed an explicit acceptance test for a later qualifying independent success updating the correct progress state (L4). Testing that bad states *do not* advance is not sufficient; positive-path advancement needs checking too.

### Interpretation and next work

This experiment shows that formalizing these documented principles did **not measurably improve** this strong model on the chosen tasks. It does not show that the principles are useless or that no better expert package can help. The broad candidate has not shown external expertise beyond a model's ability to answer familiar text UX cases. It provides a shared, inspectable decision guide; no performance benefit is established.

Do not promote this revision. Keep the package opt-in and available for inspection. For a future revision, expand point-in-time source pinning for living practitioner guidance, obtain a qualified UX practitioner's competency/answer audit, and independently author harder cases with actual screenshots, interactive artifacts, hidden states, conflicting evidence, varied users and complex tradeoffs. Measure task-level diagnosis, harmful false positives, feasible repair, implementation quality and costs on fresh held-out cases. Set meaningful thresholds before evaluating (with ceiling awareness from a separate calibration set). Test general UX and LearningTo-specific learning requirements separately; real user usability and delayed learning outcomes require real observation or controlled studies. Rerun on more than one model and enough independent contexts before making broad claims. Do not recycle the disclosed holdout or silently change its thresholds.

The [candidate evidence record](../../ux-review-v1.json) and [builder contract](../../../../.agents/skills/expertise-builder/references.md) document the distinction between a written package and validated expertise. This run is exploratory because full model controls, practitioner validation and critical source pinning remain unresolved. The record intentionally marks formal validation-grade evaluation blocked, while retaining the completed exploratory comparison separately; the structural checker does not certify this comparison or scores.
