# LearningTo Product Vision and Strategy

**Foundational product document** · 12 December 2026

## At a glance

- **Target learner.** Start with self-directed adults and capabilities with observable, checkable outcomes.
- **Learning loop.** Plant, practise with help when needed, return for an unaided check, then relearn or extend.
- **Valid proof.** Grade the first committed unaided response on a fresh comparable item after a measured gap since relevant exposure.
- **Orchard.** Preserve earned milestones after a lapse. Treat the 1-, 7-, and 30-day thresholds as pilot hypotheses and require application for Tree.
- **Personalization.** Start with FSRS-5, adapt help based on performance and learner choice, and test added scheduler complexity.
- **Shared workbench.** Reuse native widgets and A2UI layouts over HTTP JSON. Use AG-UI when live agent events serve the workflow.
- **Success measure.** Compare 30-day unaided success on unseen tasks against fixed spacing at comparable practice time.

## Vision

Help people build skills they can still use after time away. LearningTo turns each skill into observable capabilities, guides practice, and schedules fresh chances to show what held. The learner can see what they demonstrated, how long it held, and what to tend next.

## Target learner and job to be done

Start with adults learning independently who want to remember a concept or apply a procedure weeks later. The first release focuses on capabilities with checkable outcomes, such as comparing unit prices or reading a rhythm. Each capability has a clear task the learner can perform on a fresh example. The long-term vision extends to more skills as valid assessments become available.

> When I study something I want to use later, help me practise it, find out what I can still do without help, and know when to revisit it.

## Core product loop

| Step | Learner experience | Product behavior |
| --- | --- | --- |
| **Plant** | Choose a skill and start with one capability. | Create a plant for that capability and start with a shared scheduling prior. |
| **Try and learn** | Produce an answer from memory when you have a starting point. Ask for a hint, a walkthrough, or a worked example when useful. Try a fresh example after feedback. | Record exposure, help, and practice outcomes. Use a fresh independent success to schedule the first delayed check. |
| **Return and check** | See a short queue of due plants. Give one unaided response to a fresh, comparable task. | Score the first committed response before feedback. Record the actual gap since the last relevant exposure and the kind of task completed. |
| **Relearn or extend** | After a miss, see a correction and try a fresh example. After a pass, see what held and when to return. | Offer relearning and an earlier follow-up after a miss. Use observed outcomes to adapt the next gap for this learner and capability. An overdue visit remains an open check. |
| **Apply and maintain** | Use the capability in a changed context. Revisit the evidence log and tend older plants as needed. | Record demonstrated application separately from success on an equivalent task. Preserve earned milestones and update the next check based on current evidence. |

## Product requirements

1. **Practice and proof have distinct records.** Hints, feedback, worked examples, and same-session attempts support learning. An evidence check uses a fresh, comparable task after a clean gap, with a response format that measures the intended skill. Use short answers or structured performance for unaided production. Multiple choice can serve practice or a recognition assessment.
2. **Measure elapsed time from the last relevant exposure.** Record the exposure timestamp and actual gap on each scored check. A concept-relevant practice attempt, hint, or answer reveal starts a new gap. Require an unseen equivalent item to award a recall milestone. If the item bank is exhausted, offer practice and defer the evidence check.
3. **Make grading dependable.** Use verified items and server-owned grading. Accept equivalent answers under the item's rules. Review ambiguous items and uncertain grades before they can advance a milestone. A retry replays its original decision. An explicit “I don’t know yet” records a miss. Leaving a check unanswered leaves it open.
4. **Adapt to the learner and the capability.** Start from shared defaults and update the schedule using repeated observations. Vary practice and follow-up frequency with prior knowledge, difficulty, elapsed time, and performance. Show due dates and observed results while recall predictions are being calibrated. Use FSRS-5 as a baseline and test whether estimating an additional learner–capability interaction improves held-out predictions. [Retention model and validation plan](../science/2026-12-retention-model.md)
5. **Make the orchard legible.** Each plant represents one capability. Watering is practice or relearning. Size records evidence already earned. Soil condition signals a need for attention. Provide text for every milestone and due state. Keep progress visible after a lapse so the learner can see both the earlier achievement and the next recovery step.
6. **Reuse the workbench.** Use generic native widgets and the shared A2UI catalog for declarative exercise layouts. Routine commands use JSON over HTTP. Reserve AG-UI for workflows that benefit from live agent events. [Workbench protocol](../../apps/api/README.md#workbench-protocol)
7. **Calibrate help and challenge.** Let the learner set the pace and guide examples with their interests. Use demonstrated skill to suggest the next attainable task, then fade help as independence grows. Offer occasional stretch with consent and an easy way to decline. [Adaptive Coaching PRD](adaptive-coaching-prd.md)

## Pilot milestones and success measures

Use the following milestones to test whether learners understand and value the orchard. The time thresholds are pilot hypotheses. A milestone reports a demonstrated result at a known gap.

| Milestone | Evidence |
| --- | --- |
| **Seed** | The capability was planted. Practice and help are available. |
| **Sprout** | The learner passed a first unaided check at least one day after the last relevant exposure. |
| **Sapling** | The learner passed another unaided check after a gap of at least seven days, on a later date. |
| **Tree** | The learner demonstrated a hold of at least 30 days, with successful checks across multiple dates and evidence of application in a changed context. |

**Primary outcome.** Unaided success on an unseen equivalent task at a 30-day follow-up. Compare adaptive scheduling with a prespecified fixed-spaced schedule using the same material, feedback, and allowed practice time. Anchor the study follow-up to the same end-of-training rule for both groups and record intervening exposure. The in-product milestones use each learner’s actual exposure gap.

**Secondary outcomes.** Measure 1-day and 7-day recall, application in a changed context, sessions and time to evidenced milestones, and review workload per retained capability. Report distributions, uncertainty, and missed follow-ups. Compare the orchard with a plain progress view at equivalent scheduling and assessment to test comprehension and return behavior.

**Pilot readiness.** Before enrolling learners, verify that the workbench runs the complete practice, delayed check, relearning, and application cycle and that the assessment bank has enough independently verified fresh variants. Test that recent practice restarts the clean gap, that only unseen items can earn evidence, and that a late miss preserves prior milestones. Set a feasible follow-up plan and prespecify the analysis. [Research brief and validation plan](2026-12-recall-product.md)

## References

- [Product Roadmap](product-roadmap.md)
- [Adaptive Coaching PRD](adaptive-coaching-prd.md)
- [Research brief and detailed user flow](2026-12-recall-product.md)
- [Interactive recall-cycle prototype](../../design/samples/recall-cycle.html)
- [Learning science founding review](../science/2026-12-founding-review.md)
- [Deterministic ground for open learning](2026-12-deterministic-ground.md)
