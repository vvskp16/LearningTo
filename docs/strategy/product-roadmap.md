# LearningTo Product Roadmap

**Proposed sequence and decision gates** · 12 December 2026

## At a glance

- **Destination.** Establish that an adult can still perform a valuable capability on a fresh unaided task after 30 days.
- **Current stage.** Thesis and demo are in place, and the demo now records each check's exposure gap and whether its problem was unseen. Select one repeatable use case with checkable outcomes.
- **Next gate.** Run the loop manually with likely learners and establish a grading rule, verified variants, and actual exposure timestamps.
- **Sequence.** Instrument the evidence loop, validate 30-day outcomes, test adaptation, replicate in a second domain, then scale.
- **Stop or revise.** Use demand, assessment validity, missed follow-ups, and workload to decide whether to advance.

## Destination

LearningTo helps adults turn something they understand today into a capability they can use independently weeks or months later. A learner picks something they want to be able to do, practises it, and returns for short checks in fresh contexts. The orchard shows what has held, over what gap, and what needs attention now. The long-term opportunity is to make this cycle reusable across skills wherever the product can assess performance credibly. [Product Vision and Strategy](product-vision-and-strategy.md)

The first meaningful promise is narrower and testable. **A learner can still do one thing they care about on a fresh, unaided task after 30 days.** Establish that the task is valuable, the assessment measures it fairly, and the learner can complete the cycle within a reasonable practice budget. The 30-day study clock is anchored to a common end of training. An orchard milestone uses the learner's actual gap since their last relevant exposure. [Measurement and validation design](../science/2026-12-retention-model.md#validation-in-learningto)

## Where we are

We have a product thesis, research behind spaced retrieval, and a working demo for sheet music and mental addition. The demo exercises shared widgets, help, scheduling, and saved progress. The interactive unit-price mockup explores constructed responses, relearning after a miss, and a longer-gap application check. Those builds establish feasibility. Since 16 December 2026 the demo also applies part of the stage 4 evidence rules: it measures each check's gap from the last relevant exposure, marks whether the problem was unseen, earns stages only from unseen unaided passes on separate dates, and exposes a read-only evidence audit route. Those are implementation changes with tests, not learner evidence. We have yet to establish durable learning in real learners, a first use case they will return for, or an advantage from a more personalized scheduler. [Working app](../../README.md) · [Interactive mockup](../../design/samples/recall-cycle.html)

## Stages and decision gates

| Stage | What we need to learn or build | Evidence to move forward |
| --- | --- | --- |
| **1. Define the outcome** · documented | Identify the job of remembering or applying a capability after time away. Make delayed, independent performance the product's measure of learning. | A clear product promise and an evidence standard. The strategy and research brief establish this starting point. |
| **2. Prove the loop runs** · demonstrated | Build the smallest complete practice, help, return, and check flow. Test the shared components and prototype recovery and application. | The workflow runs end to end. We have technical evidence from the demo and a prototype of the proposed experience. |
| **3. Choose the first use case** · next | Find a narrowly defined situation where forgetting has a real consequence, a small practice session fits the learner's life, and there is a credible way to check the skill. Speak with and observe likely learners using their current approach. | A specific learner group, a capability they value, a recurring trigger to use it, and an assessment both the learner and the team recognize as relevant. |
| **4. Build the evidence instrument** | Build one small bank of verified, comparable tasks with held-out examples. Score the first unaided response. Record the last relevant exposure and the actual gap. Verify grading, disclosure, item freshness, and what happens after a missed check. | An evidence record can be audited from what the learner saw, did, and was shown. Recent practice restarts the gap. An old item or uncertain grade cannot advance a milestone. |
| **5. Prove the core product with real learners** | First run a small feasibility cohort to learn whether people return and complete checkable tasks. Then compare the core loop with a credible alternative using a controlled 30-day assessment. Track actual practice time, follow-up completion, and independent application. | Learners return for a valued outcome, and the comparative study shows an improvement large enough to justify the time and effort. A feasibility cohort gives estimates for a larger study. |
| **6. Earn personalization** | Compare the simpler spaced schedule and existing FSRS baseline with more personalized approaches. Test whether any reliable improvement in forecasts also improves outcomes or reduces review burden. | Stronger delayed performance at comparable effort, or comparable performance with meaningfully less effort. Keep the simplest approach that meets the evidence and workload requirements. |
| **7. Test portability** | Repeat the loop in a materially different domain. Test whether the same practice and evidence rules work with another response format and whether content can be authored and verified reliably. | Another domain demonstrates learner value and credible retention or application. The cost and effort of adding capabilities are understood. |
| **8. Operate and expand** | Make the proven experience dependable across months. Validate how learners find it, keep access to their history, manage reminders, return after lapses, and get help when grading is disputed. Test a sustainable way to cover content and operating costs. | Repeatable learner outcomes, reliable operation, and manageable costs support adding the next domain or audience. |

Stages 3 and 4 can overlap. Draft and hand-score a few tasks while testing the use case. Put the first evidence implementation behind a decision about which capability deserves it. For the initial learning comparison in stage 5, agree on the outcome, comparator, smallest worthwhile improvement, and missing-follow-up analysis before enrollment. Stage 6 asks a distinct question about the incremental value of the scheduler. [Study design](../science/2026-12-retention-model.md#then-test-whether-the-schedule-helps)

## Decisions that can change the roadmap

| What we observe | How it changes the direction |
| --- | --- |
| Learners say the topic matters but rarely have a reason to use the capability or return for it. | Revisit the first use case and test actual behavior around a recurring need. |
| Learners do well in practice, but delayed tasks are ambiguous or unusually easy to guess. | Repair the assessment or narrow the capability. Treat the resulting scores as practice until the evidence gate holds. |
| A well-run comparison shows little delayed benefit at comparable effort. | Re-examine the practice loop, feedback, or use case before expanding. Inspect the outcomes and missing follow-ups before selecting a remedy. |
| Learners who complete the cycle improve, but follow-up completion is low. | Work on return friction, review workload, and whether the orchard makes the next step clear. Track follow-up completion and report how the missing outcomes affect the conclusion. |
| A richer scheduler improves forecasts but yields little learning or workload benefit. | Keep the simpler schedule and direct effort toward content and assessment quality. |
| Value is concentrated in one domain. | Deepen the product in that domain and make broader claims only as results replicate. |

## The next decision

Pick the first capability with a recurring use and an observable success condition. Run it manually from initial attempt to delayed check with a small group of likely learners. Establish how we will grade fresh examples and capture the exposure gap before committing to a larger build. The app now measures the gap from the last relevant exposure and earns stages only from unseen, unaided passes. Before treating demo progress as durable-recall evidence, decide whether a solve with help may schedule a check, and add a check format other than multiple choice, a review path for ambiguous grades, and application tasks. [Evidence rules and remaining implementation gaps](2026-12-recall-product.md#product-theory-and-scheduling)
