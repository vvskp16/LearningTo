# LearningTo Interactive Learning Architecture

**Architecture proposal** · 12 December 2026

## At a glance

- **Experience.** Use conversation to find the learner's goal and coach. Use the workbench to practise, demonstrate, and revisit a capability.
- **Built.** The demo joins the two in [Learn](../design/2026-12-learn-chat.md): one live workbench problem inside the conversation, with grading outside the model.
- **Generation.** Let models propose skill plans, context, and exercise parameters. The application admits valid content into authored templates with bounded controls.
- **Interaction depth.** Start with native response widgets. Add an authored, parameterized engine when manipulation itself teaches or measures the skill.
- **Evidence.** Give open-topic coaching broad coverage. Award recall evidence only for a fresh, independently scored response after a measured exposure gap.
- **Protocols.** Keep the learning model independent of its presentation. Use A2UI for eligible declarative workbench surfaces, HTTP JSON for ordinary commands, and AG-UI where a client needs a live agent run.
- **Delivery.** The demo now measures exposure gaps and counts only unseen checks. Close its remaining evidence gaps (help-assisted scheduling, multiple-choice checks, grade review, application) in one checkable use case before scaling content generation or adding specialized engines.

## Product boundary

LearningTo extends the conversational interface with an interactive workbench and durable learning state. A learner can say “I want to compare supermarket offers,” choose a concrete capability, and get a task with a response control. They can ask for an explanation, attempt another task, or leave. When they return, the orchard routes them directly to a due check. The workbench and orchard are useful entry points on their own. A future chat host can provide discovery and interactive sessions through the same learning service, with explicit account linking and a return path to the learner's records. The standalone web app is the proposed first host because it owns rendering, accessibility, and the return experience. [Product Vision and Strategy](../strategy/product-vision-and-strategy.md) · [OpenAI plugin architecture](https://developers.openai.com/plugins/concepts/plugins)

The system accepts a broad range of skill requests. For each request, define something the learner could actually do, what a response would show, and what can score it. If the learner wants to play a rhythm on drums, a notation task can assess reading the rhythm. Performance requires an appropriate observation, such as a recording with a validated evaluation method or human review. When an assessment is unavailable, offer a plan, source-backed coaching, or a clearly labeled self-check. When the app lacks trusted material, it can help define a practice plan and invite a reference for factual feedback. The ability to produce a widget and the authority to award a milestone are separate decisions. [Standards for Educational and Psychological Testing, chapter 1](https://www.testingstandards.net/uploads/7/6/6/4/76643089/standards_2014edition.pdf)

## What established systems demonstrate

| Source and evidence type | What it demonstrates | Implication for LearningTo |
| --- | --- | --- |
| [Brilliant's generation workflow](https://blog.brilliant.org/hand-crafted-machine-made/) and [evaluation report](https://blog.brilliant.org/when-almost-right-is-catastrophically-wrong-evals-for-ai-learning-games/). Company engineering reports. | Designers author game mechanics and progressions. Models generate candidate puzzles for the existing engine. A gear-train example reportedly improved from 0% to 93% candidate success after a representation change. Separately, the evaluation report puts foundational problem pass rates at 80–90% across its checks. Human review remains part of the process. | Invest in representations the model can fill and the engine can verify. These rates measure candidate quality in Brilliant's examples. LearningTo needs its own estimates of published defects, learner outcomes, and operating cost. |
| [Khan Academy Perseus](https://github.com/Khan/perseus) and [H5P library semantics](https://h5p.org/semantics). Open-source implementation and authoring contract. | Perseus presents, interacts with, and scores items in a defined format. H5P libraries declare the data they accept at initialization. | Treat each interaction as a shipped implementation with typed data, predictable behavior, and a versioned contract. An editor, a model, or a generator can author against the same contract. |
| [Automatic item generation, Gierl and Lai](https://pmc.ncbi.nlm.nih.gov/articles/PMC5978592/). Assessment research and worked method. | Subject-matter experts specify the reasoning and content, encode item models, and generate variants and rationales from those models. | Establish the target reasoning, controlled variables, and scoring first. Preflight item families with experts and check comparability with learner data before using variants as interchangeable evidence. |
| [STACK response trees](https://docs.stack-assessment.org/en/Authoring/Potential_response_trees/) and [1EdTech QTI 3](https://www.imsglobal.org/spec/qti/v3p0/guide). Domain implementation and interoperability standard. | STACK uses defined answer tests and feedback rules. QTI separates the item body, response declaration, and response processing. | Give each item format a response type and a versioned server grader. Keep the grading rules out of the public surface. Consider QTI mapping if there is an import or export use case. |
| [Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs), [A2UI](https://a2ui.org/), and [AG-UI](https://docs.ag-ui.com/concepts/events). Interface and provider documentation. | Structured outputs constrain the shape of successful model responses. A2UI renders declarative descriptions through registered client components. AG-UI specifies events for live agent interaction. | Validate business rules separately from schema conformance. Use declarative UI and event streaming at their respective boundaries. The domain service owns what a learner is allowed to do and what their response means. |
| [Bastani et al., 2025](https://pubmed.ncbi.nlm.nih.gov/40560616/). Field experiment in high-school math. | In that setting, unrestricted AI assistance improved practice performance while access was available and worsened later unassisted performance. The tutoring variant mitigated the harm. | Separate coaching and assessment paths and measure later independent success. Adult learners, different skills, and LearningTo's exact coaching policy require direct evidence. |
| [Chernikova et al., 2020](https://journals.sagepub.com/doi/10.3102/0034654320933544). Meta-analysis of 145 studies in higher education. | Simulation-based learning had a positive pooled effect for complex skills, with a substantial share of studies in medical education. The review also found differences in effective scaffolding by prior knowledge. | A simulation earns its complexity when it enables practice of meaningful decisions or actions. Its incremental value over a simpler workbench task, for LearningTo's learners and retention outcomes, requires a direct comparison. |

The closest precedent to Brilliant's depth is an authored interaction engine with generated tasks. A reusable quiz form covers breadth at low cost. An engine can add richer feedback specific to a domain, but it adds design, verification, accessibility, and maintenance work. The architecture supports both within the same learning loop.

## System boundaries and data flow

```mermaid
flowchart LR
    Learner["Learner"] --> UI["Conversation, workbench, orchard"]
    UI -->|"Typed command"| API["Learning service"]
    API -->|"Approved task"| UI
    API <--> DB["Postgres: items, attempts, evidence"]
    UI -->|"Goal or coaching request"| Coach["Planning and coaching"]
    Coach -->|"Bounded proposal"| Admission["Content validation and review"]
    Authors["Author, template or generator"] --> Admission
    Admission -->|"Versioned approved item"| DB
    API -->|"Committed response"| Grade["Versioned grader"]
    Grade -->|"Outcome and eligibility"| API
```

Keep a modular FastAPI application, the existing Next.js client, and Postgres as the durable store. Run expensive candidate generation and review off the serving path when needed. The first slice can use the typed item bank and a preflight command, with a worker added when preparation or review exceeds request budgets. The planned boundaries are logical modules. They can share a deployment and database.

| Boundary | Owns | Output |
| --- | --- | --- |
| Planning and coaching | Interpret a request, propose capabilities and prerequisites, choose a registered teaching move already allowed by policy, and draft explanations or approved variation fields. | A typed proposal with declared source references and the targeted capability. |
| Content preparation | Check a skill plan for missing or circular prerequisites, bind approved item templates, run verifiers, review where needed, and publish immutable versions. | A serving pool and the verifier version, provenance, and eligible use for each item. |
| Learning service | Authenticate the learner, choose tasks, enforce help and check rules, grade committed responses, record exposure, and update scheduling and progress. | A single committed learning result and a public view of the next available action. |
| Presentation | Choose an authored route or renderer, display the task and local interaction state, and submit closed, typed actions with a retry key. | Accessible screens and domain commands. A2UI, AG-UI, and future host adapters translate at this boundary. |

An allowed model proposal might choose `unit-price.compare@1` and supply two package sizes, two prices, and a grocery context. Domain code normalizes units and computes the result. An admissible check specifies which capability and response type it can measure. The model can offer a next task to the learner or rank eligible practice items. Actual submissions, due dates, grades, and milestones flow through authorized domain commands.

### Versioned records

| Record | Fields that make it auditable |
| --- | --- |
| Capability revision | Stable capability ID, revision, observable outcome, prerequisites, allowed practice and assessment formats, and criteria for a pass or a pending review. |
| Item family | Template and grader versions, input bounds, target difficulty variables, response type and permissible equivalents, allowed widgets, assessment eligibility, and a rule for identifying equivalent or repeated variants. |
| Item revision and served snapshot | Family, normalized parameters, public stimulus and assets, private scoring material, verification result and source versions. Persist what the learner saw and what can replay or grade it. |
| Attempt and exposure | Learner, served task, first committed response, help received, timestamps, relevant exposure anchor, actual elapsed gap, outcome, and whether the result is practice, recall, application, or pending. |
| Command receipt and progress | Learner, command key and request fingerprint, committed result, evidence IDs, revision, and scheduler or milestone policy version. The orchard reads durable results. |

Keep display, semantic, and grading versions distinct. A theme change should preserve an in-progress exercise. A change to the task's meaning or grader requires an explicit new revision and a policy for historical evidence. Render the saved version when possible. If a retired renderer makes an item unavailable, preserve the learner's record and offer a suitable new attempt under the exposure rules. Keep conversational context and optional learner preferences separate from grading data. Use a scoped session and authorized learner ownership for every action, including in future host integrations.

## Where to spend interaction complexity

| Interaction choice | Use it when | Example and cost |
| --- | --- | --- |
| **Native response widget** | The required evidence fits a number, short response, choice, ordering, or classification. Generic context is part of the item. | A unit-price answer uses a numeric field and unit. A vocabulary exercise can use the same short-response component. Smallest rendering and test surface. |
| **Composed workbench** | A familiar visual, input, and small amount of feedback convey the learning task. Reuse existing component types and domain boundaries. | Package cards and numeric entry for comparison, or a staff figure plus pitch input for notation. A2UI can describe the arrangement. Props, actions, and task combinations still need validation. |
| **Authored engine with generated levels** | Manipulating the representation is part of the objective, or the engine gives meaningful feedback that the generic interaction cannot provide. | A balance simulator owns its snap points, physics rules, and reachable states. The model suggests initial weights and positions. The solver uses the same available moves as the learner and verifies the specified goal. |

Ship an engine as a small typed contract for configuration, allowed actions, state transitions, completion, rendering, and accessible interaction. Let the browser handle responsive motion and preview state. Send a solution or sufficient action data for the server to validate against the exact task revision. Test that keyboard or switch users can perform the same meaningful action, that instructions announce state changes, and that a mobile layout preserves the task. A text or alternate input can be an evidence-equivalent fallback only if it tests the same objective. Use a separate practice route otherwise. [WCAG 2.2, keyboard, dragging movements, and status messages](https://www.w3.org/TR/WCAG22/)

Add a widget or engine when learner observations show that a simpler representation obscures the goal, introduces irrelevant effort, or loses important feedback. Evaluate time to a first meaningful attempt, ability to complete the interaction, delayed or transfer performance, and maintenance cost. For the pilot, prioritize a numeric or structured response with a real verifier. Put custom engines behind a testable case for improvement.

## Content admission and assessment policy

1. **Define the objective and first trusted task.** Write the target capability, sample response, acceptable equivalents, source or rule, assistance boundaries, and grading criteria. Approve a reference task and a set of positive and negative grading examples. For a new skill, keep the draft and its learner-facing coaching separate from the assessment pool while these are prepared.
2. **Generate or author bounded candidates.** Prefer seeded parameterization from a proven family. A model may propose settings, explain a verified result, or suggest a new family for review. Keep its output as data for registered components and vetted domain code. Live model-written practice can be considered when it passes the required checks and there is a trusted fallback. Reserve delayed checks from a preverified, held-out pool in the pilot.
3. **Validate shape and semantics.** Check enums, ranges, lengths, referenced IDs, asset origin, limits on widget size and nesting, and allowed actions. Then verify domain correctness, accepted equivalents, reachable solutions, intended uniqueness or multiplicity, and independence from accidental cues. For authored engines check visible state and all relevant legal moves. Verify the solution independently where feasible so a shared generator error has a chance of being caught.
4. **Review, publish, and watch.** Preview approved interaction types on supported hosts. Review feedback and hints for answer leakage and misleading explanations. Tag evidence-eligible items explicitly. Audit a sample of accepted items by family and difficulty, log reasons for rejection, and quarantine a revision when a defect is confirmed. Preserve the historical audit trail and correct affected schedules and evidence transparently.

| Capability and scoring route | Product behavior |
| --- | --- |
| **Executable grading.** Numeric tasks, structured transformations, or a simulation with a testable outcome. | Verify the family and response rules. Accept specified equivalents such as fractions or compatible units. A checked result can advance a milestone when its exposure and independence rules also pass. |
| **Reference-backed or rubric-scored.** Facts tied to a versioned source, or an explanation with multiple valid phrasings. | Assess structured facts with approved answer sets when coverage is adequate. Use rubric-based model feedback formatively in the pilot. Obtain human adjudication for ambiguous evidence decisions. Evaluate agreement and errors across equivalent wording before expanding automation. |
| **Real-world or judgment-heavy performance.** Physical technique, social skill, or open-ended creative judgment. | Offer coached practice and self-reflection. Record human-reviewed performance if a suitable observation and rubric exist. Label a knowledge check as knowledge evidence. |

Scoring an item correctly and measuring the right capability are separate checks. A three-option quiz about unit prices can measure recognition or selection. A response field that requires producing a price per unit measures a different action. Comparable siblings should preserve the operation and response demand. For application, change the context or require a decision and record application separately. Validate difficulty in use. Family membership alone establishes a design hypothesis about comparability. [Assessment standards](https://www.testingstandards.net/uploads/7/6/6/4/76643089/standards_2014edition.pdf) · [Recall cycle and assessment rationale](../strategy/2026-12-recall-product.md)

## Runtime reliability

| Failure or boundary | Required behavior |
| --- | --- |
| Model timeout, refusal, unavailable provider, or invalid proposal | Use a bounded deadline and return a verified fallback for supported practice. Report pending preparation or offer coaching for a new skill without a valid item. Routine response, grading, and recall endpoints complete without model availability. |
| Empty evidence pool or recent relevant exposure | Defer the check and offer independent practice with an accurate label. Record relevant study, hints, and answer reveals from both chat and workbench. Recheck the actual gap, item freshness, and assistance at submission. The check's prompt is part of the active attempt and counts as exposure for future checks. Resume after a disconnect if the attempt still qualifies. Choose an unseen task for a later check if eligibility is lost. Record off-app exposure separately when the learner reports it. |
| Retry, disconnect, duplicate tab submission, or stale widget | Bind the action to the learner, served item, protocol version, and active revision. The same key and command replay the committed result. A new key cannot create a second committed evidence attempt on a resolved check. Commit the outcome, evidence, scheduling update, and receipt atomically. Return a recoverable conflict for stale state. |
| Uncertain grade, invalid renderer, or partial stream | Preserve the draft where possible and expose a stable recoverable state. Finalize pending grades once after adjudication and attach the reviewer decision to the original attempt. Load an equivalent approved surface or defer the attempt. Streaming clients can fetch the committed snapshot or replay by command identity after a disconnect. |
| Answer leakage or an unsafe payload | Send only public data before the response commits. Keep the coaching path away from private grading material and lock or redirect relevant coaching during an open check. Treat source text, model proposals, and widget props as untrusted data. Registered actions still pass server authorization and command validation. |
| Content incident or release regression | Feature-flag templates by revision, verify compatibility, and roll back serving to known good versions. Use a quarantine flag and an append-only correction record to rebuild affected evidence and schedules. Keep relevant request, item, and grader version identifiers for investigation. |

For ordinary workbench interactions, keep the command API and its idempotency key over HTTP JSON. Use the native route shell for orchard, due queue, and controls with stable application state. Use A2UI to represent approved task components where sharing or composition adds value. A2UI defines UI messages and leaves their transport open. Use AG-UI as an adapter for clients that need lifecycle, progress, or state events during a longer capability import or coaching run. A2UI messages can ride in the AG-UI event stream from the same committed state. Preserve one domain command and one receipt regardless of transport. Pin protocol and catalog versions, and test client compatibility against the chosen binding before enabling new components or external clients. [Current Workbench protocol](../../apps/api/README.md#workbench-protocol) · [A2UI v1.0 specification](https://a2ui.org/specification/v1.0-a2ui/) · [AG-UI events](https://docs.ag-ui.com/concepts/events)

Instrument serve and submit latency, fallback and rejection rates by reason, widget render and action errors, variant supply, exposure accuracy, scoring disputes, and learner return. Monitor real model cost, variant review time, and latency separately from mocked tests. Minimize prompt and response logging, prefer identifiers and coarse reason codes, and apply access and deletion policies to user records. Agree on explicit reliability budgets after measuring baseline latency, throughput, and cost in the first deployment.

## One vertical slice

The unit-price mockup is a design candidate for demonstrating the architecture. The roadmap's use-case discovery still determines the first pilot.

1. A learner says “Help me choose the cheaper package.” The coach proposes one capability, comparing prices in equivalent units, and loads a verified task in the workbench.
2. A family with bounded prices and sizes renders two authored product cards and a numeric answer. The server computes exact unit prices, applies an explicit rounding rule, and accepts a compatible response format. A misuse of units can trigger a specific hint during practice. Interest-based examples stay within the same operation and difficulty band.
3. The learner succeeds independently on a practice sibling. The service records exposure and sets an initial due window using the existing scheduler. If the learner later opens a concept-relevant hint, that observation changes the earliest valid evidence gap even if a reminder was already scheduled. The current demo applies this to practice answers, opened help and shown check answers: each one restarts the gap, keeps the check at least a day away and voids an open check. Unlike this step, the demo also schedules a check after a solve with help, pending a founder decision.
4. On return, use a held-out sibling in a supported response format. The service confirms the actual elapsed gap and scores the first committed response. A pass contributes evidence. A miss unlocks correction and relearning. An interrupted or deferred check stays open where eligibility still holds.
5. A later transfer task changes the context, such as deciding between two differently sized subscription bundles using a common unit. Record whether the learner successfully applied the skill, separately from the earlier sibling check.

This slice exercises conversation, a generic response, a simple visual, learner-controlled help, due scheduling, independent assessment, failure recovery, and durable state. Then run the common contracts against a materially different format, such as using the existing staff figure for a short pitch response. Use the second format to discover where the catalog or grader interface is too narrow.

## What the current demo proves and what the pilot needs

| Area | Verified in current code or test coverage | Next architecture gate |
| --- | --- | --- |
| Serving and rendering | Two skill domains share an A2UI 1.0 catalog. The server assembles surfaces from verified seeded items and the browser validates the payload. | Add a constructed-response path, explicit item-family contracts, and a versioned evidence pool with retirement and quarantine rules. |
| Learning evidence | The API stores a served snapshot and grades against it. The check gate uses the last relevant exposure (practice answer, opened help or shown check answer), and each check attempt records `gap_days` and `fresh`. A check searches for an unseen surface. When none is left it still runs and updates the schedule, but is marked not fresh and earns no stage. Practice or help voids an open check. The same answer replays the stored decision and a different one returns `409`. The web earns stages only from unseen, unaided passes, and a read-only route returns the evidence record for audit. | Defer the check instead of serving a seen item when the bank is exhausted. Decide whether a solve with help may schedule a check. Add constructed-response checks, a review path for ambiguous grades, and application tasks. Keep the API audit rule and the web stage rule in step. |
| Model integration | The optional model ranks three vetted practice candidates. There is test coverage for provider failures, JSON and AG-UI parity, and command retry behavior. | Keep model quality evaluation separate, confirm fallback latency under provider failure, and track acceptance and escaped errors by item family. |
| Launch and operations | The demo uses browser-held learner IDs. The repository has API and browser coverage for core flows. | Establish authenticated ownership, production migrations and recovery, audit access, rate limits, and accessibility coverage before operating a multi-user pilot with durable records. |

Source inspection for the table covered the [learning loop](../../apps/api/learningto_api/services/loop.py), [evidence audit](../../apps/api/learningto_api/services/evidence.py), [stage rule](../../apps/web/lib/plant/lifecycle.ts), [command routes](../../apps/api/learningto_api/main.py), [practice planner](../../apps/api/learningto_api/services/practice_planner.py), [renderer](../../apps/web/components/learn/ExerciseSurface.tsx), [API tests](../../apps/api/tests/test_workbench.py), and [browser scenarios](../../apps/web/e2e/workbench.spec.ts). The table describes existing checks and proposed gates. Architecture research did not execute a live model or measure pilot outcomes.

### Verification and sequence

1. **Prove a checkable use case.** Establish recurring learner demand and an observable outcome. Review sample tasks and acceptable responses with domain expertise and likely learners. Count how many held-out instances remain at the intended check schedule.
2. **Ship and test the evidence path.** Use property and fixture tests for bounded generation, grading equivalence, near misses, exposure windows, the first committed response, and item exhaustion. Test retry races and receipt replay with Postgres. Replay saved items across compatible deployments. Make evidence misattribution, unauthorized access, and answer exposure release-blocking defects.
3. **Test from the learner's screen.** Run a production web build and real API/database with a controllable clock and model double. Exercise planting, accessible input, help, clean-gap scheduling, submission retry, missing variants, and orchard updates. Test activity on a second tab before check submission. For an AG-UI client, also exercise partial-stream reconnect and snapshot recovery. Review rendered screens, keyboard-only completion, screen-reader announcements, touch input, visual regressions, and slow or broken network paths.
4. **Qualify live variation separately.** Evaluate model proposals offline with pinned prompt, provider, and model versions. Include valid, malformed, ambiguous, out-of-scope, and unavailable responses. Track verifier acceptance and residual published defects separately, and review samples of accepted items to estimate escaped errors. Measure fallback performance with a provider disabled. Compare candidate variety, workload, and cost with a deterministic baseline before serving wider live generation.
5. **Test learning and expand on evidence.** Compare fresh, unaided 30-day outcomes, application, and practice burden under the product study plan. Evaluate richer widgets against a simpler interaction for the same objective before investing in a new engine. Repeat in a distinct skill with another response type to establish portability. [Product Roadmap](../strategy/product-roadmap.md) · [Retention study plan](../science/2026-12-retention-model.md#validation-in-learningto)
