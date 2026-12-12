# Deterministic, verifiable structure underneath open-ended AI-generated learning content

## At a glance

- **UI and schemas.** Use a closed component registry and explicit contracts for content and actions.
- **Item models.** Generate comparable variants inside templates and bind answer functions to verified inputs.
- **Verification.** Combine domain checks, grounding, and provenance so scoring claims have a clear basis.
- **Structure.** Version skill graphs and keep scheduling and evidence rules explicit.

Context: LearningTo is an open-ended "learn any skill" product. Problems are written live by AI. The learning loop is fixed: attempt, then a help ladder (key idea, walkthrough, full solution), then a similar problem, then a later unaided check. Concepts appear as plants on a concept-map "field", and the product inherits the Workbench design system. The question is which layers can be made fixed and trustworthy, like Brilliant's consistent interface, while topic and content change per learner.

Research date: December 2026. Dates are given for AI-era sources. About 20 search and fetch calls were made; where a fact could not be sourced it is listed under Gaps.

---

## 1. Structured interactive content systems: how fixed component libraries and content schemas work

### Takeaway
Every mature interactive-learning system splits the work into three parts. A small, closed, versioned library of interaction types ("widgets", "content types", "interactions") is built and graded by code. A declarative content document (JSON or XML) says which widgets appear, with what parameters and what correct answer. The grading logic lives in the widget, not in the content. Brilliant applies the same split to AI. LLMs fill in the configuration of hand-built "games" through APIs redesigned to be LLM-friendly, and humans review every generated problem.

### Cited Findings
- **Khan Academy Perseus.** Perseus is Khan Academy's "exercise question editor and renderer". The repository holds "the code needed to take a problem in the Perseus format and present it" and to grade the learner's work. It is a monorepo of npm packages, MIT-licensed, built on Khan's Wonder Blocks design system, and developed with Storybook as a component gallery. It does not accept external contributions. — [Khan/perseus GitHub](https://github.com/Khan/perseus)
- **Perseus widget library (current repo listing).** About 33 widget types: blank, categorizer, cs-program, definition, dropdown, explanation, expression, fill-in-the-blank, free-response, graded-group, graded-group-set, grapher, group, iframe, image, input-number, interaction, interactive-graphs, label-image, matcher, matrix, measurer, number-line, numeric-input, orderer, phet-simulation, plotter, python-program, radio, sorter, table and video. The folder also holds AGENTS.md, CLAUDE.md and a new-widget.md guide. The AGENTS.md and CLAUDE.md files suggest Khan develops the widgets with AI coding agents. — [Perseus widgets folder](https://github.com/Khan/perseus/tree/main/packages/perseus/src/widgets)
  - Pattern: a closed vocabulary of about 30 interaction primitives covers all of Khan Academy's maths and science practice. Note `free-response` and `python-program`, which are newer open-response and code types next to the classic auto-graded ones.
- **Brilliant ("Hand-crafted, machine-made", company blog, Jan 30 2025, self-reported).**
  - Brilliant uses AI "to help us build better learning games, faster", not to explain concepts to students.
  - A learning designer describes the problem type they want, and "in seconds the AI tool generates an interactive puzzle and solution". A second tool generates practice variants with the same learning objective.
  - The games run on a game engine with defined representations; examples include circuits, gridworld, mobiles, order logic and gear trains. The team "redesigned the APIs for our games" and built prompt chains.
  - Gear-train puzzle generation went from 0% to 93% success in 48 hours. The gain came from making the representations more LLM-friendly, not from a model upgrade.
  - Humans keep the learning objective, the progression, the "aha moment" and level design: "currently, AI can't meet the bar for level design."
  - "Every generated problem also goes through multiple rounds of human review for design and correctness."
  - Scale: an intro pre-algebra course has 50+ concepts, 20+ problems per concept and 1,000+ problems.
  - Early GPT-3.5 output produced "janky, unusable assets", and some problems were "completely unsolvable".
  - — [Brilliant blog](https://blog.brilliant.org/hand-crafted-machine-made/)
- **Brilliant's tutor and motion.** Brilliant's tutor "Koji" can see the lesson and the interactive problem the learner is on. Brilliant uses Rive state machines to define animation transitions between states, which shows deterministic, state-driven motion inside lessons. — [Brilliant Notion/FAQ via search](https://brilliantorg.notion.site/About-Brilliant-lessons-f90ec481d92c4f0fb28c5f5d346db90d); [Rive case study](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations)
- **STACK (Moodle/ILIAS maths assessment).**
  - Questions contain random elements, and each student gets a variant generated from a pseudo-random seed.
  - Authors are advised to pre-generate and deploy variants. Generating them on the fly can make large quizzes crash or freeze.
  - Two variants count as the same if and only if their "question note" is the same, and writing sensible notes is the author's job.
  - Authors inspect the deployed variants to catch side effects of the randomisation.
  - — [STACK guide (Grenoble mirror)](https://eformation.univ-grenoble-alpes.fr/question/type/stack/doc/content/2019-STACK-Guide.pdf); [UCL STACK guide](https://ucldata.atlassian.net/wiki/spaces/MoodleResourceCentre/pages/31864116)
  - Grading uses a **potential response tree**: a series of true/false tests on the student's answer. Each node follows a "true" or "false" branch and attaches feedback and a score. This makes the evidence rules deterministic and auditable. — [UCL STACK guide](https://ucldata.atlassian.net/wiki/spaces/MoodleResourceCentre/pages/31864116)
- **WeBWorK.**
  - Problems draw their variables from a per-problem seed.
  - "Answer checkers" analyse the student's input against the correct answer, one checker per answer blank in order.
  - MathObjects give "robust parsing and checking of student answers (numeric, formulas, lists)".
  - The community has proposed testing every seed to confirm that the displayed answer is accepted and that seeds give genuinely different problems.
  - — [U. Lethbridge WeBWorK problem-generation guide](https://www.ulethbridge.ca/sites/default/files/2017/09/problemgenerationwithwebwork.pdf); [MAA WeBWorK forum](https://webwork.maa.org/moodle/mod/forum/discuss.php?d=4457)
- **H5P.** An open-source content-type ecosystem packaged as a .h5p zip. It emits xAPI statements through JavaScript events but has no learning record store (LRS) of its own. Its maintainers no longer keep a per-content-type list of which xAPI statements are sent. NDLA's "H5P Caretaker" reports xAPI support per content type. — [H5P and xAPI](https://h5p.org/node/2397); [H5P forum on xAPI libraries](https://h5p.org/node/1553135)
- **QTI, xAPI and cmi5.** QTI is the 1EdTech standard for exchanging questions, quizzes and tests between platforms. cmi5 is built on xAPI: cmi5 covers launch and packaging, xAPI covers tracking. One vendor-neutral source says the current cmi5 and xAPI versions are not fully aligned. — [CYPHER Learning content standards whitepaper](https://cypherlearning.com/hubfs/docs/cypher/white-papers/CYPHER-Learning-Content-standards.pdf); [learnsignal SCORM/xAPI/cmi5 guide](https://www.learnsignal.com/blog/scorm-xapi-cmi5-elearning-standards-buyers-guide/); [cmi5 spec](https://github.com/AICC/CMI-5_Spec_Current/blob/818b03a4bf3d217df168796d35f06c2ba83b1b10/cmi5_spec.md)

### Inferences
- The common design is a **closed interaction vocabulary plus open declarative content plus code-owned grading**. Perseus (about 30 widgets), H5P content types, QTI interaction types and STACK/WeBWorK checkers all keep "what the learner can do and how it is scored" fixed. Only the parameters and prose change.
- For LearningTo, the Workbench design system can supply a LearningTo-specific widget set of perhaps 8–15 types, for example:
  - numeric/expression input
  - multiple choice
  - order/sort
  - categorise
  - match
  - number line or graph plot
  - short free response (rubric-graded)
  - code cell (test-graded)
  - worked-example step reveal
  - a "concept card" for help-ladder rungs

  The AI picks a widget and fills its typed props. It never writes the UI.
- Brilliant's 0% to 93% jump from **redesigning representations to be LLM-friendly** is the most transferable lesson. Widget prop schemas should be designed for generation: flat, explicit, with semantically named fields and computed answers.
- Brilliant does not live-generate problems for learners; every problem is reviewed by humans. LearningTo's live generation removes that safety net, so automated verification (section 4) must replace much of the human review.
- xAPI-style statements ("actor, verb, object, result") are a ready-made, standards-aligned schema for the evidence log. "Attempted / requested key idea / viewed full solution / passed unaided check" map cleanly to xAPI verbs. This makes the learning-loop evidence portable and deterministic even when content is not.

### Gaps
- Brilliant has not published its component library, content schema or game API. Only the January 2025 blog describes the approach; Koji was mentioned but not detailed.
- I did not fetch the Perseus JSON item schema (the `PerseusItem`/`widgets` map shape) or the Desmos Activity Builder / GeoGebra / Computation Layer docs. Their schema details are unverified here.
- Duolingo's exercise-type taxonomy and its generation pipeline (Birdbrain, LLM-generated exercises with human review) were not researched in this pass.
- OpenStax was not researched. It is a static textbook corpus under CC BY, useful mainly as grounding content.
- I found no single authoritative comparison of QTI 3.0 interaction types with H5P content types.

---

## 2. Generative UI with fixed component libraries, and structured-output reliability

### Takeaway
Generative UI is splitting into two camps. Free-form code generation (Google's Gemini "dynamic view") yields rich bespoke UIs that come close to human expert designs in preference ratings, but it is slow (a minute or more), sometimes inaccurate, and inconsistent by construction. Catalog-constrained declarative UI (Google A2UI 1.0, Vercel json-render) has the model emit JSON that references only pre-registered components, which the client renders natively. The second camp is the one that gives Brilliant-like consistency. Constrained decoding makes schema validity effectively 100%, but semantic correctness remains a separate, unsolved problem.

### Cited Findings
- **Google Research "Generative UI" (blog Nov 18 2025; paper "Generative UI: LLMs are Effective UI Generators").**
  - The model generates a full custom interactive experience per prompt ("dynamic view" in the Gemini app; "visual layout" in AI Mode in Google Search).
  - Built on Gemini 3 Pro plus tool access, detailed system instructions and post-processing.
  - In human preference ratings, expert-designed sites were preferred most, "followed closely" by the generative-UI output, with a "substantial gap" to other methods. The comparison ignored generation speed.
  - Google released the PAGEN dataset of expert-made sites.
  - Stated limits: generation "can sometimes take a minute or more", there are "occasional inaccuracies", and quality depends strongly on the underlying model.
  - — [Google Research blog](https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/?hl=nl)
- **Google A2UI.**
  - An open protocol in which agents describe UI declaratively and the client renders it from its own registered components.
  - The README describes a client-side "catalog" of trusted, pre-approved components (Card, Button, TextField and so on). The agent can request only those.
  - Google Cloud's guide frames this as a security boundary: data, not code, so a remote agent cannot inject arbitrary code.
  - — [A2UI intro, Google Developers Blog](https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/); [google/A2UI GitHub](https://github.com/google/A2UI); [Google Cloud A2UI guide](https://cloud.google.com/blog/topics/developers-practitioners/guide-to-gemini-enterprise-and-a2ui-integration)
- **A2UI 1.0 (Google Developers Blog, Nov 11 2026).**
  - Agents "place and configure only the components you register".
  - Adds two-way function calls (for example, a picker that checks availability), accessibility metadata and extension metadata.
  - Data is bound to components on the server, so sensitive values never reach the model, and the UI streams in as the agent works.
  - Renderers exist for React, Angular, Lit, Flutter and SwiftUI. Jetpack Compose is on 0.9.1, with 1.0 "coming soon", and the web and Flutter renderers work inside MCP Apps.
  - Named adopters: Atlassian, Alation, Bloomberg, ByteDance (Lynx), and Google's Gemini Notebook and Gemini Enterprise.
  - Reliability claims are qualitative only; no benchmarks are given.
  - Version skew: the GitHub README and the Android renderer still referenced 0.9.1 at the time of search.
  - — [A2UI 1.0 blog](https://developers.googleblog.com/a2ui-10-build-delightful-fast-reliable-agentic-experiences/); [Android A2UI renderer](https://developer.android.com/develop/ui/compose/agentic)
- **Vercel json-render (open-sourced; InfoQ coverage Mar 2026).**
  - "AI generates interfaces from natural language prompts, constrained to components you define."
  - The README lists three guarantees: the AI can only use components in your catalog; JSON output matches your schema "every time"; and output streams progressively.
  - Ships 36 pre-built shadcn/ui components.
  - The Catalog API can export the catalog as standard JSON Schema (`jsonSchema()`).
  - Renderers exist for React, Vue, Svelte, Angular and React Native. LangChain documents it as its declarative generative-UI path.
  - — [vercel-labs/json-render](https://github.com/vercel-labs/json-render); [InfoQ](https://www.infoq.com/news/2026/03/vercel-json-render); [DeepWiki Catalog API](https://deepwiki.com/vercel-labs/json-render/4.2-catalog-api); [LangChain generative UI docs](https://docs.langchain.com/oss/python/langchain/frontend/generative-ui)
- **OpenAI Structured Outputs (Aug 2024).**
  - gpt-4o-2024-08-06 with strict Structured Outputs scored "a perfect 100%" on OpenAI's complex JSON-schema-following eval, against <40% for gpt-4-0613.
  - The fine-tuned model alone reached about 93%; constrained decoding closed the gap.
  - Developer forum reports describe practical edge-case failures, one estimating 97–98% (anecdotal).
  - — [OpenAI announcement](https://openai.com/index/introducing-structured-outputs-in-the-api/); [OpenAI community thread](https://community.openai.com/t/structured-outputs-not-reliable-with-gpt-4o-mini-and-gpt-4o/918735)
- **JSONSchemaBench (Geng et al., arXiv 2501.10868, ICML 2025 workshop).**
  - About 10K real-world JSON schemas used to evaluate six constrained-decoding frameworks: Guidance, Outlines, llama.cpp, XGrammar, OpenAI and Gemini.
  - The best framework supported about twice as many schemas as the worst, so schema-feature coverage varies widely.
  - Constrained decoding improved downstream task accuracy by up to 4%, even on GSM8K.
  - The authors describe the benchmark as "a significant challenge" for both LLMs and frameworks.
  - The early v1 claimed up to 50% generation speed-up; whether v3 keeps that figure is unverified.
  - — [arXiv 2501.10868v3](https://arxiv.org/html/2501.10868v3); [v1](https://arxiv.org/html/2501.10868v1)
- **Constrained decoding vs semantics (Chavan, arXiv 2609.23742, Sep 2026).**
  - Five small models (0.6B–4B) were tested. Without constrained decoding, schema validity was 78.6%–92.9%. With Outlines or XGrammar it was 100% for all models.
  - Constrained decoding fixed type-coercion failures but not instruction-semantic failures (for example, multi-step function calling).
  - Conclusion: constrained decoding "guarantees schema validity but does not guarantee semantic correctness."
  - Single-author preprint, not peer-reviewed.
  - — [arXiv 2609.23742](https://arxiv.org/abs/2609.23742)

### Inferences
- For LearningTo, **catalog-constrained declarative generation is the right model.** It matches the "inherits Workbench" constraint: the model emits `{widget: "numeric_input", props: {...}}` against a JSON Schema exported from the Workbench component catalog, and the client renders native Workbench components. A2UI 1.0 or a json-render-style catalog are off-the-shelf ways to do this. Free-form generated UI (Gemini dynamic view) would break visual consistency and is too slow for a practice loop.
- **Structural validity is a solved problem** with strict structured outputs or grammar-constrained decoding, and should be treated as a hard guarantee. **Semantic validity** is not solved: the stated answer may be wrong, the problem may be unsolvable, the hint may leak the answer, or the widget may not fit the skill. Semantic validity needs separate verifiers (section 4) and must be budgeted as an ongoing failure rate.
- Keep schemas within what constrained-decoding engines fully support. JSONSchemaBench shows coverage differs by about 2x across frameworks. Avoid exotic JSON Schema features (complex `oneOf`/`patternProperties`/recursion) in widget prop schemas, or validate them after generation.
- A2UI-style server-side data binding maps onto "answers computed, not generated". The model produces the widget layout and the problem template, the server binds computed values and the answer key, and the answer key never needs to pass through the model's output.

### Gaps
- Claude artifacts and ChatGPT canvas/apps were not researched in this pass. They are generally free-form code rather than catalog-constrained.
- Vercel AI SDK `streamUI`/RSC and v0 specifics were not fetched.
- No independent benchmark of A2UI or json-render reliability (rate of wrong component choice, rate of semantically wrong props) was found. All claims are vendor-qualitative.
- The json-render star counts and release counts came from a third-party blog and are unverified.

---

## 3. Automatic item generation (AIG), item models, isomorphic and parameterised problems, and LLMs filling templates

### Takeaway
Classic AIG (Gierl and Lai's cognitive model plus item model) and the parameterised maths systems (STACK, WeBWorK, Möbius) give determinism through templates with computed answers. Variables are randomised from a seed, the answer is calculated by a CAS or code, and grading is rule-based. Their weakness was that template authoring was expensive. LLMs remove the authoring bottleneck but bring back quality risk. Current evidence says LLM-generated items can match expert items psychometrically after critique and revision loops, but human or automated review remains essential.

### Cited Findings
- **Origins.** AIG grew out of building cognitive models and item models (Gierl and Lai, 2012, 2016). A 2025 review of 60 studies covers LLM-based AIG. — [ERIC EJ1476463](https://files.eric.ed.gov/fulltext/EJ1476463.pdf); [Wikipedia: Automatic item generation](https://www.wikipedia.com/wiki/Automatic_item_generation)
- **Template economics.** With template systems, the number and quality of "automatically" generated items depended on the number and quality of the item models prepared. LLMs may remove the need for specialised AIG software. — [DergiPark AIG article](https://dergipark.org.tr/en/download/article-file/4443917)
- **Gierl-coauthored LLM-era review.** "AIG does not end with generating a large number of items, but with ensuring that the items generated are of high quality." Recommended checks: measurement reliability, validity, fairness and pedagogical soundness. Post-generation evaluation is under-studied. — [U. Alberta ERA](https://era.library.ualberta.ca/items/2338861e-e0d5-44ac-9fd9-3552f69c255a/download/78794e79-b85b-48ab-a050-fe083006c40d)
- **IEA TIMSS Grade 4 LLM-AIG report (Oct 2025).** "Human intervention and judgment remain crucial for selecting the best items." — [IEA report (Muszyński)](https://www.iea.nl/sites/default/files/2025-10/Muszy%C5%84ski%20AIG%20LLM%20Report.pdf)
- **AIME-Con 2026.** Aggregate accuracy metrics mix up passage quality with generation noise. The paper proposes generalizability theory for evaluating fine-tuned LLM generators. — [ACL Anthology 2026.aimecon-sessions.7](https://aclanthology.org/2026.aimecon-sessions.7.pdf)
- **Large field study (Isley et al., Stanford and others; arXiv 2508.08314, v1 Aug 2025, v2 Dec 2026).** 91 college classes and about 1,700 students. An LLM generated questions and then critiqued and revised them. On IRT analysis the AI questions "performed comparably to expert-created questions" designed for standardised exams. The abstract does not report per-item error rates. — [arXiv 2508.08314](https://arxiv.org/abs/2508.08314)
- **Parameterised systems.** STACK uses seeded random variants, a "question note" to tell variants apart, and teacher inspection of deployed variants. WeBWorK uses seeded variables with MathObjects answer checkers; testing all seeds has been proposed to verify answers and variety. Both compute answers rather than store them. — [STACK guide](https://eformation.univ-grenoble-alpes.fr/question/type/stack/doc/content/2019-STACK-Guide.pdf); [WeBWorK guide](https://www.ulethbridge.ca/sites/default/files/2017/09/problemgenerationwithwebwork.pdf); [MAA forum](https://webwork.maa.org/moodle/mod/forum/discuss.php?d=4457)
- **Brilliant variants.** A second AI tool generates practice variants that keep the learning objective, with human review of each. — [Brilliant blog](https://blog.brilliant.org/hand-crafted-machine-made/)

### Inferences
- A **hybrid "LLM writes the item model, code computes the instance"** pattern fits LearningTo's "similar problem" and "later unaided check" steps. Per concept, the LLM writes once:
  - a parameterised template (stem with slots)
  - variable domains and constraints
  - an answer function in code (SymPy or Python)
  - distractor rules tied to named misconceptions
  - a "question note"-style invariant describing what makes variants isomorphic

  The template is verified once: run the answer function across many seeds, check constraints, and check that the variants really differ. After that, "similar" and "later check" problems are drawn deterministically by seed with computed answers and no new LLM call. That gives isomorphic problem families, reproducibility (seed plus template version), and no hallucinated answer keys for those instances.
- STACK's potential-response-tree idea transfers well to the help ladder and to feedback. Misconception tests (for example, "answer equals result with the sign error") can be explicit nodes generated with the template and checked by code. Feedback then becomes deterministic per response, not freshly generated.
- For domains without computable answers, the template degrades to a rubric item. The evidence it yields should be weighted lower (section 6).
- The field study suggests that critique-and-revise loops give acceptable item quality on average. "Comparable on average" still allows a non-zero rate of flawed items, and in a live product each flawed item reaches a learner without review.

### Gaps
- I did not retrieve hard per-item error rates for LLM-generated practice items (for example, "x% of items had a wrong key"). Neither the field study abstract nor the reviews gave one. This is a key missing number.
- Möbius (DigitalEd) specifics and the Open Problem Library (OPL) problem count were not verified.
- No source was found for LLM tooling that generates STACK or WeBWorK templates directly. It is plausible but unconfirmed.
- No specific recent Gierl paper on LLM-written item models (as opposed to LLM-written items) was located.

---

## 4. Verification layers: CAS, code execution, units, grounding, self-consistency, and how much can be verified

### Takeaway
Programmatic verification is strong where the domain has a formal "ground truth engine": algebra and calculus (CAS), programming (unit tests), quantitative science with units, and logic or puzzles with solvers. It is weak or absent for open-ended, judgment-based, motor, aesthetic or interpersonal skills. Even in verifiable domains, the checkers are imperfect. SymPy self-verification during reasoning can disrupt solving, parsers misfire, and models are poor at finding fine-grained errors in synthetic maths. So verification should be architected (answers computed by tools), not bolted on (the LLM checking itself).

### Cited Findings
- **SymCode (arXiv 2510.25975, 2025).** Reframing maths solving as "verifiable code generation using the SymPy library", with execution errors fed back for repair, improved accuracy by up to 13.6 percentage points on MATH-500 and OlympiadBench. — [arXiv 2510.25975](https://arxiv.org/pdf/2510.25975v2)
- **TPBench (theoretical physics, 2025).** Asking models to verify each step with SymPy "was able to spot and correct mistakes" in a few low-difficulty cases, "however, more often the approach disrupted the reasoning chain and led to worse results." — [arXiv 2502.15815](https://arxiv.org/pdf/2502.15815)
- **Claim-level checking (arXiv 2508.03500, 2025).** Extracted claims are passed to SymPy for numerical evaluation, so errors are caught cheaply, soon after they are generated. The authors' parser "is not 100% accurate", so some outputs are misclassified as errors. Symbolic checkers can produce false alarms. — [arXiv 2508.03500](https://arxiv.org/pdf/2508.03500)
- **MathDebugger (arXiv 2502.19058, 2025).** A benchmark for detecting errors in synthetic maths data. Maths-tuned and long-reasoning models often trail general models at verification, and even strong models struggle with fine-grained error types. — [arXiv 2502.19058](https://arxiv.org/pdf/2502.19058)
- **Other verification work found but not read in depth:** step-wise formal verification of LLM maths solutions ([arXiv 2505.20869](https://arxiv.org/pdf/2505.20869)); the ASyMOB symbolic-operations benchmark ([arXiv 2505.23851](https://arxiv.org/pdf/2505.23851)); SageMath-augmented agents ([arXiv 2607.06820](https://arxiv.org/pdf/2607.06820)); and MathViz-E, a tool-using maths-visualisation agent for education ([arXiv 2407.17544](https://arxiv.org/pdf/2407.17544)).
- **Constrained decoding is structural only.** Schema validity reached 100%, but semantic failures persisted. — [arXiv 2609.23742](https://arxiv.org/abs/2609.23742)
- **Brilliant's practice.** Every generated problem gets "multiple rounds of human review for design and correctness", because a wrong problem can "shake a learner's confidence or reinforce misconceptions." Some early AI problems were "completely unsolvable". — [Brilliant blog](https://blog.brilliant.org/hand-crafted-machine-made/)

### Inferences
Verification taxonomy for an open "any skill" product. This is my synthesis; the tiers are not taken from any one source.

| Tier | Verifier | Example skills | What can be guaranteed |
|---|---|---|---|
| V1 Computable | CAS (SymPy), numeric eval, unit/dimension libs, logic/puzzle solvers | algebra, calculus, statistics, physics/chemistry calculations, finance maths, unit conversion, chess tactics, music theory intervals | Answer key computed; learner answer checked by equivalence; seeds give isomorphs |
| V2 Executable | code execution plus unit tests, sandboxes, regex/parsers, SQL engines, spreadsheet engines | programming, SQL, regex, Excel formulas, shell, data wrangling | Correctness by tests; ambiguity in spec remains |
| V3 Reference-grounded | retrieval against a vetted corpus, knowledge graph (Wikidata), dictionaries/grammars | vocabulary, grammar, history/geography facts, definitions, terminology, standards and regulations | Facts traceable to a source; correctness only as good as the source and retrieval |
| V4 Rubric/judgment | LLM-as-judge with fixed rubric, self-consistency across samples, multi-model agreement | writing, design critique, strategy, explanations, case analysis | Consistency, not truth; known judge biases |
| V5 Unverifiable in-app | self-report, external artefacts, human or peer review | motor skills (guitar, drawing, sport), interpersonal skills, cooking | Only the process and evidence logging can be deterministic |

- **Design rule:** the **answer key must come from the highest verifier tier available**, and the item's tier should be stored with it. "Similar" and "later check" items should be built from V1 or V2 templates whenever possible.
- Make the LLM's job "write the program that computes the answer", not "state the answer". SymCode supports this. TPBench warns against asking the model to self-check in its own reasoning chain. Run verification as a separate deterministic pass.
- **Self-consistency** (sample several solutions and require agreement, or compare an independent solve with the generated key) is a cheap V4 filter for non-computable items. It catches some unsolvable or ambiguous items but cannot catch shared misconceptions. No source here quantifies its catch rate for generated items.
- **What fraction of skills is verifiable?** Of the skills people want to "learn any skill" in, a meaningful share is outside V1/V2: languages beyond vocabulary and grammar, creative work, physical and soft skills. I found no source quantifying this share; it should not be stated as a number. Inside a V1/V2 skill, many learning items (conceptual explanations, "why" questions) are still V3/V4.
- The help ladder rungs (key idea, walkthrough, full solution) are prose and mostly V3/V4. Where V1 holds, the full solution can at least be checked to end at the computed key: each step's numeric claims are evaluated by CAS, in the style of claim-level checking.

### Gaps
- No source gave the share of consumer "learn any skill" requests that fall into each verifiability tier.
- No 2024–2026 measurement was found of the error rate of LLM-generated educational practice problems before and after CAS or code verification.
- Unit and dimension checking libraries (Pint and similar) and knowledge-graph grounding for item verification were not researched with sources in this pass.
- No data was found on the error rates or biases of LLM-as-judge for rubric grading of free-response learning items in this pass. It is an important gap for V4.

---

## 5. Skill ontologies and knowledge graphs as a deterministic backbone

### Takeaway
There are public skill taxonomies, but they are job-market-level (occupations to skills) rather than learning-level (concept to concept prerequisites). Knowledge space theory, as used in ALEKS, is the rigorous model for prerequisite-structured knowledge states, but ALEKS validates its prerequisite relations with large amounts of assessment data. LLM-induced prerequisite graphs reach roughly 70–80% F1/accuracy on benchmarks and still need expert revision. The concept graph is a good deterministic backbone once frozen and versioned, but its creation is probabilistic and its edges should carry confidence and be corrected from learner data.

### Cited Findings
- **ESCO (EU).**
  - The skills pillar holds 13,485 skill and knowledge concepts in a hierarchy.
  - v1.2 (presented May 2024) added 35 occupations, 42 skills and 196 knowledge concepts, and updated more than 12,000 concepts.
  - The hierarchy is partly based on O*NET: 332 O*NET Intermediate Work Activities were mapped to the second level.
  - Sources disagree on the names of the four top-level sub-classifications.
  - — [ESCO portal](https://esco.ec.europa.eu/it/node/503); [ESCO hierarchy view](https://esco.ec.europa.eu/hr/node/111)
- **O*NET** is provided under CC BY 4.0. — [ESCO/O*NET search result](https://esco.ec.europa.eu/ar/node/3)
- **Knowledge space theory** (Doignon and Falmagne, 1985) is a combinatorial and probabilistic model of learning.
  - Surmise relation: if mastering q′ implies mastering q, then q is a prerequisite of q′.
  - A knowledge space is a set of feasible knowledge states closed under union. A learning space is also well-graded, and a state is fully described by its inner and outer fringe.
  - — [Wikipedia: Knowledge space](https://Www.wikipedia.org/wiki/Knowledge_space)
- **ALEKS in practice.** ALEKS PPL has a state space with |K| ≈ 10^23. Prerequisite relations are identified and verified from past assessment data, then combined with probability estimates to sort topics into categories. — [McGraw Hill "Practical perspective on KST: ALEKS data"](https://www.mheducation.com/content/dam/mhe/research/prek-12/essa-tier-4/aleks-practical-perspective-knowledge-space-theory.pdf); [EDM 2022 industry track](https://educationaldatamining.org/EDM2022/proceedings/2022.EDM-industry-track.109/index.html)
- **The partial order does not fix one curriculum.** A prerequisite partial order does not uniquely determine a curriculum, because a concept may lead to several possible next topics. — [Wikipedia: Knowledge space](https://Www.wikipedia.org/wiki/Knowledge_space)
- **LLM prerequisite and concept-graph accuracy.** Metrics and datasets differ, so these figures are not directly comparable.
  - **Concept graph recovery in NLP education (arXiv 2402.14293, 2024):** best 0.8120 for a LLaMA-embedding graph model, against 0.7533 for GPT-4 zero-shot (F1/accuracy as reported in Table 1). — [arXiv 2402.14293](https://arxiv.org/pdf/2402.14293)
  - **Graphusion (arXiv 2407.10794, 2024):** up to 10% better than supervised baselines on link prediction; human-rated relation recognition 2.37/3. — [arXiv 2407.10794](https://arxiv.org/html/2407.10794v1)
  - **Course-material extraction (IJCAI 2026 / arXiv 2504.08856):** relation (prerequisite) extraction 70.2 F1 zero-shot and 76.2 F1 few-shot. Few-shot helped relations more than concepts. — [arXiv 2504.08856](https://arxiv.org/html/2504.08856v1); [IJCAI 2026](https://www.ijcai.org/proceedings/2026/0567.pdf)
  - **GPT-3.5/4o-mini/4o comparison (MAKE 2025):** LLM concept and relation outputs "still require expert revision", and performance is sensitive to prompt complexity. — [MDPI MAKE 7(3):103](https://mdpi.com/2504-4990/7/3/103)
  - **Aytekin and Saygın (Interactive Learning Environments, 2025),** "Discovering prerequisite relations using LLMs": numbers not retrieved. — [Sabancı repository](https://research.sabanciuniv.edu/id/eprint/51630)

### Inferences
- A **two-level graph** suits LearningTo.
  - **Top level (macro):** a skill, optionally anchored to ESCO/O*NET/Wikidata identifiers for interoperability and deduplication across learners ("Python programming" means the same node).
  - **Lower level (micro):** an LLM-generated concept graph per skill, made of concepts (the plants) and prerequisite edges (the field layout).

  Once generated and validated, the concept graph should be **frozen and versioned per skill**. The field layout, the mastery state and "what's next" then become deterministic functions of (graph version, evidence log). The field stays calm and stable instead of reshuffling every session.
- At roughly 70–80% edge accuracy, about 1 in 4 or 5 LLM-proposed prerequisite edges may be wrong. Mitigations:
  - Generate with few-shot examples, which give the largest gain for relations.
  - Use multi-sample voting on edges (self-consistency).
  - Treat edges as soft (confidence-weighted) for sequencing, but hard for "later unaided check" gating only when confidence is high.
  - Learn from data as ALEKS does: if learners routinely pass B while failing its supposed prerequisite A, demote the edge.
- KST's "outer fringe" (concepts whose prerequisites are all mastered) gives a deterministic definition of "ready to learn next" ("which plants can sprout"). Because the partial order allows several valid paths, learner choice among fringe concepts is compatible with a rigorous model.
- Skill taxonomies like ESCO are too coarse to drive problem-level learning. Use them for identity and labelling, not for sequencing.

### Gaps
- Wikidata as a concept backbone (coverage of fine-grained learnable concepts, and the quality of its "part of" and "subclass of" relations for prerequisites) was not researched with sources.
- No source measured how stable LLM-generated concept graphs are across regeneration runs (same skill, different run). This matters directly for a stable field.
- Lightcast/EMSI Open Skills and other taxonomies were not covered.
- Numbers from Aytekin and Saygın (2025) were not retrieved.

---

## 6. Taxonomy: which layers can be deterministic (loop, UI grammar, schema, scheduling, evidence rules, assessment vs content)

### Takeaway
Almost everything except the prose and the choice of examples can be deterministic. This holds if the system follows the shared pattern of Perseus, STACK, A2UI and Brilliant: a fixed loop state machine, a closed widget catalog, a strict content schema, code-computed answers where possible, explicit evidence rules, deterministic scheduling over a frozen concept graph, and a recorded provenance and verification tier for every generated item. The non-deterministic surface reduces to "which words, which context, which numbers" inside fixed slots.

### Cited Findings
Supporting evidence for each layer, drawn from the sections above:
- **UI grammar.** A closed catalog with client-native rendering, where the agent can only "place and configure only the components you register". — [A2UI 1.0](https://developers.googleblog.com/a2ui-10-build-delightful-fast-reliable-agentic-experiences/); [json-render](https://github.com/vercel-labs/json-render); about 30 Perseus widgets — [Perseus](https://github.com/Khan/perseus/tree/main/packages/perseus/src/widgets)
- **Schema.** Strict structured outputs and constrained decoding give 100% schema validity. — [OpenAI](https://openai.com/index/introducing-structured-outputs-in-the-api/); [arXiv 2609.23742](https://arxiv.org/abs/2609.23742)
- **Answers computed, not generated.** STACK and WeBWorK seeded variants with CAS checkers. — [STACK](https://eformation.univ-grenoble-alpes.fr/question/type/stack/doc/content/2019-STACK-Guide.pdf); [WeBWorK](https://www.ulethbridge.ca/sites/default/files/2017/09/problemgenerationwithwebwork.pdf)
- **Evidence and feedback rules.** STACK's potential response tree (true/false tests leading to score and feedback). — [UCL STACK](https://ucldata.atlassian.net/wiki/spaces/MoodleResourceCentre/pages/31864116). The xAPI statement model for event logging. — [H5P/xAPI](https://h5p.org/node/2397)
- **Prerequisite and readiness logic.** KST surmise relations and fringes. — [Wikipedia: Knowledge space](https://Www.wikipedia.org/wiki/Knowledge_space); [ALEKS KST](https://www.mheducation.com/content/dam/mhe/research/prek-12/essa-tier-4/aleks-practical-perspective-knowledge-space-theory.pdf)
- **Where humans and judgment remain.** Brilliant keeps the objective, progression, "aha" and level design human, and reviews every generated problem. — [Brilliant](https://blog.brilliant.org/hand-crafted-machine-made/). The IEA says human judgment is crucial for item selection. — [IEA](https://www.iea.nl/sites/default/files/2025-10/Muszy%C5%84ski%20AIG%20LLM%20Report.pdf)
- **Free-form generative UI is inconsistent and slow.** It can take "a minute or more", with "occasional inaccuracies". — [Google Research](https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/?hl=nl)

### Inferences
Proposed layer map for LearningTo. This is my synthesis from the evidence above; "D" means fully deterministic, "D/V" means generated but deterministically validated, and "G" means generated, with probabilistic checks only.

| Layer | Status | Mechanism |
|---|---|---|
| Learning loop (attempt, key idea, walkthrough, full solution, similar, later unaided check) | **D** | Finite state machine in code. The AI never decides the next step type, only fills content for it. |
| UI grammar / visual language (Workbench, field, plants) | **D** | Closed widget catalog (A2UI/json-render-style), design tokens and fixed motion states (Brilliant uses Rive state machines). The AI chooses a widget from the catalog and nothing more. |
| Content schema (item, hint rung, solution, misconception, concept node) | **D** | Versioned JSON Schema enforced by strict structured outputs or constrained decoding (100% structural validity). |
| Concept graph / field layout | **D/V** after creation | LLM-generated once per skill, validated (self-consistency on edges, acyclicity, granularity checks), then frozen and versioned. Deterministic layout from the graph, so plants do not move between sessions. Updated only through explicit, logged revisions driven by data. |
| Item templates (item models) | **D/V** | LLM writes a template plus an answer function. Code verifies it across seeds, then it is stored. Isomorphic "similar" and "later check" items are drawn by seed. |
| Answer keys | **D** for V1/V2 skills; **G** for V3–V5 | CAS, code tests or units where available; otherwise rubric plus self-consistency, with the item's tier recorded. |
| Grading of learner responses | **D** for V1/V2 (equivalence checks, tests); **G** for free response (LLM judge with fixed rubric) | STACK-style response trees for known misconceptions. |
| Evidence rules (what counts as mastery) | **D** | Explicit rules over an xAPI-like event log. Example: "unaided correct on an isomorph after ≥ N days, with no help rung used" counts as strong evidence, while "correct after walkthrough" counts as weak. Evidence from G-tier items is weighted lower. |
| Scheduling / spacing | **D** | A deterministic algorithm (for example, FSRS-style intervals) over the evidence log and graph fringe. Given the same inputs, the same schedule results. |
| Readiness / "what can sprout" | **D** | KST outer fringe over the frozen graph plus mastery state. |
| Prose: stems, contexts, hints, explanations | **G** | The only truly open layer. Constrain it with slot limits, reading level, a no-answer-leak check on hints (the computed answer must not appear in key-idea text), and grounding to retrieved sources for V3 facts. |
| Provenance | **D** | Each item stores the model version, prompt version, template ID, seed, verifier tier and verifier result. Every problem a learner saw can be reproduced and audited. |

- **Key principle (from Brilliant's 0% to 93% gear-train result and the A2UI and json-render design):** consistency comes from the *representation*, not the model. Invest in LLM-friendly widget prop schemas and template representations.
- **Honest limits to tell product and marketing.**
  - Structural consistency can be guaranteed.
  - Correctness can be guaranteed only for computable or executable skills (V1/V2).
  - For other skills, the product can guarantee a consistent process and evidence trail, not correct content. Claims like "every problem is verified" are only true per tier.
  - Brilliant itself still uses multiple rounds of human review, so a fully live pipeline will carry a residual error rate that is not yet quantified.
- **Failure modes to monitor:**
  - semantically wrong props despite valid schema (arXiv 2609.23742)
  - verifier false alarms (parser errors, per arXiv 2508.03500)
  - unsolvable or ambiguous items (Brilliant's early experience)
  - wrong prerequisite edges (about 20–30%)
  - concept-graph drift if graphs are regenerated rather than frozen

  A "report a problem" path that feeds into template quarantine is the product-level equivalent of STACK's teacher inspection of deployed variants.

### Gaps
- No published source lays out a full "deterministic layer" taxonomy for AI-generated learning products. The table above is a synthesis and should be presented as such.
- No measured end-to-end error rates were found for a live, unreviewed AI problem-generation product. Reports on Khanmigo or Duolingo error rates were not retrieved in this pass.
- Spacing algorithms such as FSRS were assumed from general knowledge and not sourced in this pass; another researcher may cover scheduling.
