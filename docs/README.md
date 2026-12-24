# LearningTo Project Index

## At a glance

- **Product.** Help adults build capabilities they can still use independently after time away.
- **Evidence.** Start with a fresh, unaided check after a known gap. Use the research dossiers to see where the evidence ends and the pilot questions begin.
- **Current stage.** A working demo covers sheet music and mental addition. Learn (`/learn`) teaches in one adaptive conversation. Today includes an interactive 3D skill tree and the next learning action. The next gate is choosing and testing a first real use case.
- **Development workflow.** One lead uses domain skills, runs scoped specialists in parallel when their work is independent, and obtains separate verification.
- **Navigation.** Find your topic below, open its file, and read `At a glance` before following relevant sections or code.

## Product direction and design

| Topic and takeaway | File |
| --- | --- |
| Product vision and requirements. Practice builds capability, and delayed unaided performance supplies evidence for orchard milestones. | [`strategy/product-vision-and-strategy.md`](strategy/product-vision-and-strategy.md) |
| Roadmap and decision gates. Choose one real use case before instrumenting a pilot and testing 30-day outcomes or added personalization; the demo already records exposure gaps and unseen checks. | [`strategy/product-roadmap.md`](strategy/product-roadmap.md) |
| Recall cycle and UX. Walk through planting, supported practice, delayed checks, recovery after a miss, and application, with the demo's current evidence rules and remaining gaps. | [`strategy/2026-12-recall-product.md`](strategy/2026-12-recall-product.md) |
| Adaptive coaching requirements. Suggest one attainable task, fade help with independent success, and let learners opt into a bounded stretch. | [`strategy/adaptive-coaching-prd.md`](strategy/adaptive-coaching-prd.md) |
| Learn chat. The core screen: one conversation where the live problem stays by the input, help adapts in view and can be overridden, and checks fold the talk away. Implemented for review. | [`design/2026-12-learn-chat.md`](design/2026-12-learn-chat.md) |
| Deterministic design. Share the learning rules and widget catalog, version skill structures, and serve content within the limits of its verifier. | [`strategy/2026-12-deterministic-ground.md`](strategy/2026-12-deterministic-ground.md) |
| Interactive learning architecture. Define what models generate, what widgets and engines own, and how exercises earn reliable evidence, with what the demo verifies today. | [`architecture/interactive-learning-architecture.md`](architecture/interactive-learning-architecture.md) |
| Founding principles draft. Documents the original field metaphor, practice and proof distinction, and open founder decisions. | [`PRINCIPLES.md`](PRINCIPLES.md) |
| Recall-cycle mockup. Try the unit-price flow through practice, delayed recall, application, and relearning. | [`design/samples/recall-cycle.html`](../design/samples/recall-cycle.html) |
| Design system. Living spec for journeys, accessibility, components and Today: one header, a state-aware mission (relearn a missed check first) and one rotating tree with one growth marker per planted concept and a ring where a check is ready. Approved rules bind now, including one stage vocabulary (picture name plus meaning); Proposed rules await approval. | [`design/design-system.md`](design/design-system.md) |
| UI review checklist. Walk the learner's primary task, score the design against the founder's calibration, report findings by severity, and verify the disposition of each serious finding. Also says when to run the plugin reviewers (design critic, accessibility auditor, browser measurements). | [`design/review-checklist.md`](design/review-checklist.md) |
| Conventions learners know. For each surface (conversation, app frame, practice, progress, settings, first visit, Back and reload), the products learners already use and what they share; a departure needs a written reason in the spec. | [`design/conventions.md`](design/conventions.md) |
| Design calibration. The founder's pass or fail on real screens, read by the visual reviewer before scoring, and a log of how often the reviewer agrees with him. | [`../design/calibration/README.md`](../design/calibration/README.md) |
| Home baseline review. The visual reviewer's findings on the home before the pilot: hidden learning state and no lapse or first-visit framing are open; the phone-sheet, focus and planting defects are fixed on `/tree`. | [`design/2026-12-home-baseline-review.md`](design/2026-12-home-baseline-review.md) |
| Skill trees. The 3D progress tree on Today, appearance controls, and the detailed catalog map and List view at `/tree`. | [`design/2026-12-skill-tree-home.md`](design/2026-12-skill-tree-home.md) |
| Home pilot directions. Three home screens (A tree first, B today first, C skill beds first) with learner trade-offs; the founder approved a mix of B and C, now the Today home. | [`design/samples/pilot-home/README.md`](../design/samples/pilot-home/README.md) |
| Design reference images. Target pictures screens are built to match, with route, size and minimum score in `targets.json`; the skill tree's minimum target is here, and missing images are listed. | [`design/reference/README.md`](../design/reference/README.md) |
| Skill tree screen spec. Proposed: the `/tree` target, its score gate, and the decisions the founder makes first (painted or drawn art, fixed layout or layout engine, six rule conflicts with both options). | [`design/tree-screen-spec.md`](design/tree-screen-spec.md) |
| Tree look mockup. A painterly skill tree with large stage plants, a lit path, glass card, minimap and controls, matched to the founder's target with our honest stage words; desktop, phone and a reusable plant sprite. Approved and built on Today and `/tree`, with few muted background leaves. | [`design/samples/tree-look/README.md`](../design/samples/tree-look/README.md) |
| Visual studies (historical, not design references). Field and orchard layout studies and the retired valley view. The app now uses the skill tree. | [`design/samples/field.html`](../design/samples/field.html), [`design/samples/orchard.html`](../design/samples/orchard.html), [`design/valley-in-app.png`](design/valley-in-app.png) |

## Research and evidence

| Topic and takeaway | File |
| --- | --- |
| Research register. Find the dated dossiers and the A–X scale for grading evidence. | [`science/README.md`](science/README.md) |
| Founding review. Retrieval and spacing support the core loop, while the garden and live AI need product-specific validation. | [`science/2026-12-founding-review.md`](science/2026-12-founding-review.md) |
| Retention equation. Test learner, topic, and learner-by-topic effects on delayed recall against fixed spacing and FSRS-5. | [`science/2026-12-retention-model.md`](science/2026-12-retention-model.md) |
| Coaching evidence. Match guidance to the learner's task and response, then test independent recall and burden in adults. | [`science/2026-12-learner-centered-coaching.md`](science/2026-12-learner-centered-coaching.md) |
| Adaptive chat evidence. Help tied to an attempt is supported; the gain from conversation, fading rules and learner control is mixed or untested on delayed recall. | [`science/2026-12-adaptive-chat.md`](science/2026-12-adaptive-chat.md) |
| Retrieval and spacing notes. Trace effects, moderators, transfer, feedback, and scheduling benchmarks to their sources. | [`science/notes/retrieval_spacing_retention.md`](science/notes/retrieval_spacing_retention.md) |
| Mapping and practice notes. Use prerequisite maps for orientation and fade worked examples as learners gain expertise. | [`science/notes/mapping_practice_expertise.md`](science/notes/mapping_practice_expertise.md) |
| Motivation and metaphor notes. Treat garden visuals as a progress aid and test autonomy, comprehension, and workload directly. | [`science/notes/motivation_metaphor_load.md`](science/notes/motivation_metaphor_load.md) |
| AI tutoring and content notes. Separate assisted performance from later learning and match verification to the domain. | [`science/notes/ai_generated_content.md`](science/notes/ai_generated_content.md) |
| Research method notes. Trace a learning claim to its sources and apply the same scrutiny to the proposed alternative. | [`science/notes/video_research_method.md`](science/notes/video_research_method.md) |

## Strategy and market research notes

| Topic and takeaway | File |
| --- | --- |
| AI learning landscape. Compare which layers competitors generate, how they verify material, and what evidence they report. | [`strategy/notes/ai_learning_landscape.md`](strategy/notes/ai_learning_landscape.md) |
| Brilliant teardown. Study how authored progressions, reusable interactive primitives, and correctness checks support its experience. | [`strategy/notes/brilliant_teardown.md`](strategy/notes/brilliant_teardown.md) |
| Deterministic structures. Compare schemas, item families, domain verifiers, and skill graphs for constrained generation. | [`strategy/notes/deterministic_structures.md`](strategy/notes/deterministic_structures.md) |
| Fixed form and variable content. Keep task routines, interface patterns, and measurement comparable as examples and pacing vary. | [`strategy/notes/fixed_form_variable_content.md`](strategy/notes/fixed_form_variable_content.md) |

## Running and verifying the demo

| Topic and takeaway | File |
| --- | --- |
| Release checklist. What is still open before real learners get Google sign-in and reminders: privacy, sign-in settings, merges, live checks and the demo clock. Check it before a release and tick what you have seen done. | [`release-checklist.md`](release-checklist.md) |
| Local setup. Start the FastAPI and Next.js apps and walk through planting and checking a capability. | [`README.md`](../README.md) |
| API, deployment, and protocols. Configure GPT-6 Luna for verified practice ranking, use A2UI for exercise surfaces, use AG-UI for clients that need live agent events, and read the evidence audit route for pilot analysis. | [`apps/api/README.md`](../apps/api/README.md) |
| Coach evals. Weekly live cases for the coach model and the loop for reading and labelling real conversations. | [`apps/api/evals/README.md`](../apps/api/evals/README.md) |
| Web screens and end-to-end setup. Practice and check share a widget catalog, and the browser tests run both apps against a local model double. | [`apps/web/README.md`](../apps/web/README.md) |
| Learning rules and scheduling. Inspect the domain services for serving tasks, recording attempts, computing the next check, and auditing the evidence record. | [`services/loop.py`](../apps/api/learningto_api/services/loop.py), [`services/evidence.py`](../apps/api/learningto_api/services/evidence.py), [`fsrs.py`](../apps/api/learningto_api/fsrs.py) |
| Workbench implementation. Inspect the command handler and client renderer for protocol, replay, and widget behavior. | [`services/workbench.py`](../apps/api/learningto_api/services/workbench.py), [`ExerciseSurface.tsx`](../apps/web/components/learn/ExerciseSurface.tsx) |
| Coach implementation. Inspect the conversation rules, free-text reading and optional model wording, and the screen that renders them. | [`services/coach.py`](../apps/api/learningto_api/services/coach.py), [`coach_words.py`](../apps/api/learningto_api/services/coach_words.py), [`coach_model.py`](../apps/api/learningto_api/services/coach_model.py), [`Coach.tsx`](../apps/web/components/coach/Coach.tsx) |
| End-to-end behavior. Read the executable scenarios for the supported practice and recall flows. | [`learn.spec.ts`](../apps/web/e2e/learn.spec.ts), [`workbench.spec.ts`](../apps/web/e2e/workbench.spec.ts) |

## Skills and repository instructions

| Topic and takeaway | File |
| --- | --- |
| Expertise Builder. Map professional competencies, diagnose baseline failures and competing causes before acquiring targeted knowledge, then validate on an independent holdout. | [`architecture/expertise-builder.md`](architecture/expertise-builder.md), [`expertise-builder/SKILL.md`](../.agents/skills/expertise-builder/SKILL.md), [`references.md`](../.agents/skills/expertise-builder/references.md), [`gap-diagnosis.md`](../.agents/skills/expertise-builder/gap-diagnosis.md), [`expertise-gap-check.mjs`](../scripts/expertise-gap-check.mjs), [`expertise-gap-check.test.mjs`](../scripts/expertise-gap-check.test.mjs), [`expertise-builder.md`](../.claude/agents/expertise-builder.md), [`expertise-builder.toml`](../.codex/agents/expertise-builder.toml), [`expertise-check.mjs`](../scripts/expertise-check.mjs), [`expertise-check.test.mjs`](../scripts/expertise-check.test.mjs) |
| UX expertise pilot. Initial competency map and survey leads, not an evaluated or adopted agent. | [`expertise/ux-pilot.md`](expertise/ux-pilot.md), [`ux-pilot.json`](expertise/ux-pilot.json) |
| UX review candidate v1. Opt-in evidence-backed review procedures and exploratory paired model evaluation; not a validated or adopted expert. | [`ux-review-v1.md`](expertise/packages/ux-review-v1.md), [`ux-review-v1.json`](expertise/ux-review-v1.json), [`evaluation.md`](expertise/evaluations/ux-review-v1/evaluation.md) |
| UX gap diagnostic v2. Independently scored artifact-based discovery tests, control failures, unresolved causes and targeted probes; no candidate improvement claim. | [`report.md`](expertise/diagnostics/ux-gap-v2/report.md), [`diagnostic.json`](expertise/diagnostics/ux-gap-v2/diagnostic.json) |
| UX review candidate v2 transfer trial. Gap-targeted candidate versus the unassisted model and unchanged broad v1, prospectively scored on new artifacts; exploratory, not adoption. | [`ux-review-v2.md`](expertise/packages/ux-review-v2.md), [`ux-review-v2.json`](expertise/ux-review-v2.json), [`evaluation.md`](expertise/evaluations/ux-transfer-v2/evaluation.md), [`aggregate.mjs`](expertise/evaluations/ux-transfer-v2/aggregate.mjs) |
| Development agent architecture. See shared role registration, parallel dispatch, review gates and host enforcement limits. | [`architecture/development-agents.md`](architecture/development-agents.md) |
| Tests. What exists in each layer, what it covers, and the rule that anything a learner can press gets a repeat-and-reload acceptance test; sequence tests and recorded break journeys. | [`architecture/testing.md`](architecture/testing.md) |
| Quality loop. Catch problems before the founder does: acceptance scenarios written before the build by a separate agent, the stress set, sequence tests, a breaker reviewer that judges the live app or its video, conventions, calibration on misses and a weekly walkthrough. Portable to other repositories. | [`quality-loop/SKILL.md`](../.agents/skills/quality-loop/SKILL.md) |
| Escape log. Every problem the founder found first, the layer that should have caught it and the guard its fix added; the escape rate heads the scorecard. CI checks each guard exists. | [`quality/escapes.md`](quality/escapes.md), [`check-escapes.mjs`](../scripts/check-escapes.mjs) |
| Weekly whole-app walkthrough. Sunday walk of the five main journeys with the stress set, against the conventions and the open escapes, ending in the week's escape rate. | [`quality/weekly-walkthrough.md`](quality/weekly-walkthrough.md) |
| Breaker and acceptance writer. The breaker tries to break the live app or its recorded video; the acceptance writer agrees done before the build. | [`breaker.md`](../.claude/agents/breaker.md), [`acceptance-writer.md`](../.claude/agents/acceptance-writer.md) |
| Lead workflow. Read the dispatch, integration and handoff steps for substantive goals. | [`agent-workflow/SKILL.md`](../.agents/skills/agent-workflow/SKILL.md) |
| Role catalog and workflow checker. Map each role to required and optional skills and verify each recorded stage. | [`roles.json`](../.agents/roles.json), [`agent-workflow.mjs`](../scripts/agent-workflow.mjs) |
| Repository instructions. Own the outcome and use separate review for every task. Follow the relevant domain skills and maintain the index. | [`AGENTS.md`](../AGENTS.md) |
| Claude Code entry point. Imports the shared repository instructions. | [`CLAUDE.md`](../CLAUDE.md) |
| Review work. Define success, review risky assumptions early, and verify the deliverable with a separate reviewer. | [`review-work/SKILL.md`](../.agents/skills/review-work/SKILL.md) |
| Independent reviewer. Challenge an assumption or check a concrete deliverable, then confirm resolutions with evidence. | [`independent-reviewer.md`](../.claude/agents/independent-reviewer.md) |
| Documentation maintenance. Use when adding, moving, or changing documents, decisions, or skills. | [`documentation-maintenance/SKILL.md`](../.agents/skills/documentation-maintenance/SKILL.md) |
| Learner-centered coaching. Use when teaching, practising, or assessing a skill to calibrate support and challenge to the learner's goal, response, and boundaries. | [`learner-centered-coaching/SKILL.md`](../.agents/skills/learner-centered-coaching/SKILL.md) |
| UI design loop. The lead tests the task inline, delegates an independent review for major changes, closes serious findings, and records decisions. | [`ui-design-loop/SKILL.md`](../.claude/skills/ui-design-loop/SKILL.md) |
| Product design. Ground a learner journey or prototype in goals, recovery and accessibility. | [`product-design/SKILL.md`](../.agents/skills/product-design/SKILL.md) |
| Web engineering. Own a web contract or implementation and verify it in a browser. | [`web-engineering/SKILL.md`](../.agents/skills/web-engineering/SKILL.md) |
| API engineering. Verify learner scope, contracts, scheduling or data migrations. | [`api-engineering/SKILL.md`](../.agents/skills/api-engineering/SKILL.md) |
| API and learning specialists. Bound API changes or assess a learning claim in a parallel branch. | [`backend-engineer.md`](../.claude/agents/backend-engineer.md), [`learning-researcher.md`](../.claude/agents/learning-researcher.md) |
| Design agents. The designer explores directions, the engineer assesses or implements, and the independent reviewer tests the learner's task. | [`product-designer.md`](../.claude/agents/product-designer.md), [`frontend-engineer.md`](../.claude/agents/frontend-engineer.md), [`visual-reviewer.md`](../.claude/agents/visual-reviewer.md) |
| Visual verification tools. Serve seeded learners on a throwaway database, capture screens and interaction states with mechanical checks, compare before and after, score a screen against its target image, and keep approved visual baselines. | [`review-stack.sh`](../scripts/review-stack.sh), [`ui-shot.mjs`](../scripts/ui-shot.mjs), [`ui-states.mjs`](../scripts/ui-states.mjs), [`ui-compare.mjs`](../scripts/ui-compare.mjs), [`ui-target-check.mjs`](../scripts/ui-target-check.mjs), [`visual.spec.ts`](../apps/web/e2e/visual.spec.ts); record the main journeys on video the way people break them with [`ui-break.mjs`](../scripts/ui-break.mjs) and [`ui-journeys.mjs`](../scripts/ui-journeys.mjs) |
| Review record check. Check that verification passed, each serious finding has an evidence-backed disposition, and a review of the running UI has a live run or video behind it. | [`review-check.mjs`](../scripts/review-check.mjs) |
| Project settings. Turn off account plugins this repo does not need, and ask for a visual review when UI files changed after the last screenshot. | [`settings.json`](../.claude/settings.json), [`ui-review-gate.sh`](../scripts/hooks/ui-review-gate.sh) |
| Science grounding. Use when a product decision or learning claim depends on research. | [`science-grounding/SKILL.md`](../.claude/skills/science-grounding/SKILL.md) |
| Evidence-grading reference. Grade each claim by the strength and fit of evidence. | [`references/rubric.md`](../.claude/skills/science-grounding/references/rubric.md) |
| Dossier template. Use to record a decision, evidence, recommendation, and validation plan. | [`references/dossier-template.md`](../.claude/skills/science-grounding/references/dossier-template.md) |
