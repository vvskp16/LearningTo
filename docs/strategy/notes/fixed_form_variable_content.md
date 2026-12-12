# Fixed Form, Variable Content: what must stay the same for every learner in an open-ended AI learning product

## At a glance

- **Consistency.** Keep the learning loop, interface grammar, and feedback predictable across skills.
- **Coherence.** Use stable prerequisite structure and a consistent evidence rule when selecting tasks.
- **Personalization.** Vary contexts, sibling items, hints, and learner-chosen pace within the same objective.
- **Measurement.** Check that generated variants stay comparable before using them for mastery decisions.

Context: LearningTo ("learn any skill", live AI-written problems, fixed loop attempt -> help ladder -> similar problem -> later unaided check, calm "field" of concept-plants) vs Brilliant (fixed, hand-crafted curriculum). Current date Dec 2026.

Source-quality legend used in these notes: items marked **[verified]** were read in primary text or an official abstract this session; items marked **[secondary]** come from search-result summaries or press write-ups; items marked **[background, not re-verified]** are well-known findings cited from prior knowledge with the canonical DOI, and the report writer should treat their exact numbers cautiously.

## 1. Interface consistency and learning (extraneous load, split attention, "interface as schema")

### Takeaway
Multimedia-learning research shows that how material is laid out changes learning when content is complex. Placing related information together in space and time produces sizeable gains. Evidence that a *consistent product interface* helps learning comes mostly from HCI heuristics and cognitive-load theory, not from controlled ed-tech trials, so it is a strong inference (grade B) rather than directly tested (A).

### Cited Findings
- Ginns (2006) meta-analysed 50 independent studies. For complex material, increasing either the spatial or temporal contiguity of related information "can lead to substantial learning gains" (the split-attention / contiguity effect). Learning and Instruction 16(6), 511–525 **[secondary: abstract via search; pooled d not retrieved]** — [Ginns 2006 record](https://data.zhenzhi.com/details/1/906356739); DOI 10.1016/j.learninstruc.2006.10.001
- Rosenshine attributes the value of worked examples and modeling to reducing the load on working memory: worked examples let students focus on the essential steps **[verified]** — [Rosenshine 2012, American Educator](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- Expertise-reversal effect: instructional supports that help novices (integrated diagrams, worked examples) become redundant or harmful for more knowledgeable learners. This is the main evidence that *some* presentation should adapt to the learner **[background, not re-verified]** — Kalyuga, Ayres, Chandler & Sweller (2003), Educational Psychologist 38(1), 23–31, [DOI 10.1207/S15326985EP3801_4](https://doi.org/10.1207/S15326985EP3801_4)
- "Consistency and standards" is one of Nielsen's 10 usability heuristics: users should not have to wonder whether different words, situations or actions mean the same thing **[background, not re-verified]** — [NN/g 10 heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)

### Inferences
- Mechanism: every new widget, layout or interaction type is an element the learner must hold in working memory. When the interface is new to them, that cost is extraneous to the skill being learned. A stable set of exercise formats becomes a learned schema, so attention can go to the content. This follows directly from cognitive-load theory, but no RCT isolates "interface-format consistency across sessions" as a variable (grade B).
- Implication for generated problems: the LLM should fill a small, fixed library of problem *templates* (for example multiple-choice, numeric entry, ordering, short free text, code cell, diagram labeling). It should not invent a new interaction or layout for each problem. A generated item that splits its explanation from its figure, or asks for an answer in an unexpected format, adds extraneous load by construction.
- Expertise reversal argues *for* variation in the amount of support (how many worked steps are shown, how much hinting). It does not argue for variation in where support appears or what it looks like. Support can fade while the scaffolding stays in the same place.

### Gaps
- No controlled study found that compares learning in an ed-tech product with a consistent exercise format against one that varies it across sessions. Pooled effect sizes for Ginns (2006) were not retrieved.
- No empirical work found on "interface as schema" as a named construct. It is a reasonable synthesis but is not established terminology in the literature.

## 2. Task-structure routines (worked example -> faded -> independent; feedback format; session structure)

### Takeaway
A predictable lesson arc has converging support from three research traditions: cognitive science, observation of effective teachers, and cognitive-support studies (Rosenshine). That arc is review, then small steps with practice, then models and worked examples, then guided practice with a high success rate, then independent practice, then spaced review. LearningTo's fixed loop maps closely onto it (grade A–B).

### Cited Findings
- Rosenshine's 10 principles, quoted verbatim: "Begin a lesson with a short review of previous learning"; "Present new material in small steps with student practice after each step"; "Ask a large number of questions and check the responses of all students"; "Provide models"; "Guide student practice"; "Check for student understanding"; "Obtain a high success rate"; "Provide scaffolds for difficult tasks"; "Require and monitor independent practice"; "Engage students in weekly and monthly review." **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- The principles are drawn from three sources: cognitive-science research, research on master teachers, and research on cognitive supports. **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- Success rate: in a fourth-grade math study, students of more effective teachers answered 82% correctly during guided practice, against 73% for less effective teachers. Teachers who spent more time in guided practice had higher success rates and more engaged students. **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- Daily review: in one successful experiment, teachers were taught to spend about eight minutes a day on review, and effective teachers began lessons with a five- to eight-minute review. **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- Rosenshine cites Australian research in which independent practice alternated studied worked examples with problems to solve, and partially completed problems made students attend to the example. This is the worked-example-to-completion (fading) idea. **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)
- Step-based tutoring (feedback and hints at each step) produced effects close to human tutoring: d ≈ 0.76 for step-based systems versus ≈ 0.79 for human tutors, compared with no tutoring **[background, not re-verified]** — VanLehn (2011), Educational Psychologist 46(4), [DOI 10.1080/00461520.2011.611369](https://doi.org/10.1080/00461520.2011.611369)
- Ma et al. (2014) found positive effects whether or not the ITS gave feedback or modeled misconceptions, and whether it was the main instruction, a supplement, or a homework aid **[verified]** — [Ma et al. 2014](https://www.cs.uky.edu/~sgware/reading/papers/ma2014intelligent.pdf)

### Inferences
- LearningTo's loop (attempt -> help ladder -> similar problem -> later unaided check) lines up with Rosenshine as follows. Attempt plus checking corresponds to frequent questions and checking understanding. The help ladder corresponds to scaffolds and models. The similar problem corresponds to guided practice. The later unaided check corresponds to independent practice plus spaced review. The loop's *fixedness* is consistent with this evidence. Rosenshine describes *what* effective instruction contains, not an RCT of "same routine every session" against "varied routine", so predictability per se is grade B.
- The help ladder should have a fixed order and fixed rungs (for example nudge, then hint, then worked step, then full worked example), with a fixed visual signature for each rung. Within each rung the *content* is generated. That way the learner knows what pressing "help" will do, and the help-seeking data are comparable across sessions.
- The "high success rate" target (around 80% during guided practice) is a strong candidate for a fixed *policy* parameter. The generator varies content so as to hit a fixed target success band. The target itself should not vary.

### Gaps
- No meta-analysis found that isolates the effect of a predictable *session* structure (the same opening review, same ordering) as distinct from the components themselves.
- The Renkl and Atkinson fading studies and the worked-example meta-analyses were not retrieved this session.

## 3. Curriculum coherence and sequencing (and risks of per-learner AI sequences)

### Takeaway
At the system level, coherence (a logical, hierarchical progression of topics with few topics covered deeply) is associated with high TIMSS performance. U.S. "mile wide, inch deep" standards were judged incoherent. A per-learner generated sequence risks reproducing incoherence at the individual level, so the *map* (concepts, prerequisites, terminology) should be fixed even when the path through it varies (grade B; the evidence is correlational and cross-national).

### Cited Findings
- Schmidt, Wang & McKnight (2005), J. Curriculum Studies 37(5), 525–559: using TIMSS data, they argue that content standards alone do not guarantee curricula that yield high-quality instruction and achievement. U.S. standards lacked the coherence typical of the countries that significantly outperformed the U.S. **[secondary]** — [record](https://ilse.kobv.de/KobvIndexRecord/fis_bildung_3023147); [Cambridge Assessment summary](https://www.cambridgeassessment.org.uk/blogs/curriculum-coherence/)
- Cambridge's summary describes poor U.S. curriculum coherence as seen as a key driver of U.S. underperformance in TIMSS. This is an interpretation by the summarizer **[secondary]** — [Cambridge insight](https://www.cambridge.org/news-and-insights/insights/curriculum-coherence)
- Schmidt's AFT piece, "The Role of Curriculum", is a practitioner-facing version of the coherence argument **[not fetched]** — [AFT](https://es.aft.org/sites/default/files/schmidt.pdf)
- Rosenshine: our working memory is limited, and if we do not review previous learning, recalling it to learn new material takes more effort. This implies that prerequisite ordering and review matter **[verified]** — [Rosenshine 2012](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf)

### Inferences
- Coherence at the national level is correlational: high-performing countries also differ in other ways. Applying it to a single learner's path is an analogy, not a tested result (grade B for the curriculum level, C for transferring it to a per-learner AI path).
- Specific risks of LLM-generated per-learner sequences, inferred rather than measured:
  - **Gaps:** the model skips a prerequisite it treats as obvious.
  - **Redundancy:** the same idea is re-taught under different names.
  - **Terminology drift:** the same concept is called different things in different sessions. This violates the consistency heuristic and weakens retrieval cues.
  - **Difficulty drift:** a "similar" problem is in fact harder or easier (see Q5 on isomorph variance).
  - **Unverifiable progress:** no fixed map means no stable meaning for "you've mastered X".
- Mitigation consistent with the evidence: generate or curate a per-skill **concept graph once**, with canonical names, prerequisite edges and mastery criteria. Version and freeze it, have a human or a second model review it, then let the per-learner *path* and *problems* vary within it. In LearningTo terms, the "field" of plants is the fixed map. Which plant gets watered next is the variable path.
- This is the honest contrast with Brilliant. Brilliant fixes map, path *and* items, which buys coherence and quality at the cost of breadth. LearningTo can keep the coherence benefits by fixing the map and the rules while varying the items.

### Gaps
- No empirical studies found measuring gaps, redundancy or terminology drift in LLM-generated curricula or learning sequences. This is an important open question that would need in-product audits.
- No direct evidence found on learner-level coherence (individual path coherence) as opposed to system-level coherence.

## 4. Personalization evidence (ITS meta-analyses, RAND, learner choice, "illusion of personalization")

### Takeaway
Adaptivity at the *step and problem* level (ITS-style feedback, hints, problem selection) has robust moderate effects: g ≈ 0.41 overall, median 0.66 in controlled evaluations, with smaller effects on standardized tests. Whole-school "personalized learning" models show small effects (about 0.09 SD in math). Generative AI without guardrails can harm learning, while the same model with pedagogical constraints does not. Personalization that works is *constrained* personalization inside a fixed pedagogy (grade A for ITS; B for broad PL models; B for the guardrail result, which is one large RCT).

### Cited Findings
- Ma, Adesope, Nesbit & Liu (2014), J. Educational Psychology: 107 effect sizes, 14,321 participants. Random-effects overall g = .41 (fixed-effect g = .36), with high heterogeneity (I² = .73). Compared with teacher-led large-group instruction g = .42–.44, non-ITS computer-based instruction g = .57, and textbooks or workbooks g = .35–.36. No significant difference from individual human tutoring (g = −.11) or small-group instruction (g = .05). Positive effects held at all education levels and almost all subject domains. **[verified]** — [Ma et al. 2014 PDF](https://www.cs.uky.edu/~sgware/reading/papers/ma2014intelligent.pdf)
- Kulik & Fletcher (2016), Review of Educational Research 86(1), 42–78: across 50 controlled evaluations, the median effect was +0.66 SD (50th to 75th percentile). Evaluations with nonconventional controls or flawed implementations were excluded from the main analysis. **[secondary]** — [SAGE abstract](https://journals.sagepub.com/doi/abs/10.3102/0034654315581420); [IDA report](https://www.ida.org/research-and-publications/publications/all/e/ef/effectiveness-of-intelligent-tutoring-systems-a-meta-analytic-review)
- Kulik & Fletcher, measure-type moderator: the effect was about 0.73 on locally developed tests but only about 0.13 on standardized tests **[secondary; figure from search summary, not verified in full text]** — [IDA/DTIC report](https://apps.dtic.mil/sti/pdfs/AD1030353.pdf)
- RAND (Pane et al., 2017, "Informing Progress"): about 5,500 students in 32 NGLC personalized-learning schools versus matched comparison students. Effects were about 0.09 SD in math (significant, roughly 3 percentile points) and 0.07 in reading (not significant). A "slight majority" of schools had positive estimates and a few had large negative effects. RAND says the findings "must be confirmed using more-rigorous experimental study designs". **[verified]** — [RAND RB9994](https://www.rand.org/pubs/research_briefs/RB9994.html); [RR2042](https://www.rand.org/pubs/research_reports/RR2042.html)
- RAND 2015 ("Continued Progress"): reported larger gains in a different sample (more experienced, mostly elementary schools), so it is not directly comparable to 2017. School-level effects ranged from −0.56 to 1.00 in math and −1.27 to 0.90 in reading **[secondary]** — [RAND RR1365](https://www.rand.org/pubs/research_reports/RR1365.html); [RAND blog 2017](https://www.rand.org/blog/2017/08/what-emerging-research-says-about-the-promise-of-personalized.html)
- Bastani et al. (2025), PNAS 122(26), RCT with about 1,000 Turkish high-school math students:
  - During practice, GPT Base raised performance by 48% and GPT Tutor (pedagogical guardrails, hints not answers) by 127%.
  - On a later exam without AI, GPT Base students scored 17% *worse* than the control group. GPT Tutor students were statistically indistinguishable from controls.
  - Chat logs showed most GPT Base users simply asked for the answer.
  **[secondary]** — [SSRN](https://papers.ssrn.com/abstract=4895486); [Wharton write-up](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/)
- Patall, Cooper & Robinson (2008), Psychological Bulletin 134(2), 270–300, a meta-analysis of 41 studies: choice improved intrinsic motivation, effort, task performance and perceived competence. Effects were *stronger for instructionally irrelevant choices*, and benefits to intrinsic motivation diminished after about five or more choices. **[secondary]** — [PubMed](https://pubmed.ncbi.nlm.nih.gov/18298272/); [summary](https://yorku.ca/capstone/?p=230)
- Learning-styles matching: there is no adequate evidence that matching instruction to self-reported learning styles improves outcomes **[background, not re-verified]** — Pashler, McDaniel, Rohrer & Bjork (2008), Psychological Science in the Public Interest 9(3), [DOI 10.1111/j.1539-6053.2009.01038.x](https://doi.org/10.1111/j.1539-6053.2009.01038.x)

### Inferences
- What reliably helps is fine-grained adaptivity *within* a fixed pedagogical structure: step feedback, hints, next-problem selection by mastery. Effects are smaller on standardized or transfer measures and when organizational "personalization" changes many things at once. This supports "fixed rules, adaptive content", not "everything personalized".
- Bastani et al. is the most directly relevant evidence for an LLM product. The same underlying model either harmed or did not harm learning depending on fixed pedagogical constraints. The constraints are the active ingredient: no answer-giving, hints first, a required attempt. They belong in the invariant layer and should not be negotiable per learner or per prompt.
- On choice: autonomy has real motivational benefits, especially for choices that do not change the instructional content (theme, context, pace, which plant to tend), and it shows diminishing returns. Giving the learner what they want to learn (the skill, the goal, the contexts or examples) is well supported. Letting them choose to skip retrieval checks or switch the pedagogy off is not.
- "Illusion of personalization": in the RAND findings, a "personalized" label covered heterogeneous practices with small average effects and wide variance. A generated problem that feels tailored ("since you like football...") is a surface-level personalization. It may help interest, but it should not be confused with the adaptivity that drives ITS effects. I found no peer-reviewed study using this exact phrase.

### Gaps
- The pooled d for Patall et al. was not retrieved.
- The Steenbergen-Hu & Cooper (2013, 2014) meta-analyses were not retrieved. As recalled, they report smaller K-12 math ITS effects and moderate college effects; a Duke record exists: [Duke](https://dukespace.lib.duke.edu/items/4895eb19-deeb-4cd3-95af-c108c8005d4d). A 2025 arXiv meta-analysis of U.S. K-12 ITS heterogeneity surfaced but was not read: [arXiv 2511.04997](https://arxiv.org/pdf/2511.04997).
- No RCT found comparing an LLM tutor that generates *content* freely against one that fills fixed templates.
- No peer-reviewed source found for "illusion of personalization" as a term.

## 5. Standardization for fair measurement (fixed rules while items vary; IRT, isomorphs, equating)

### Takeaway
Psychometrics has a mature answer to "vary the items, keep the measure fair". Fix the construct, item models (templates), scoring rules and administration conditions; then calibrate item *families*, because generated "isomorphs" do not have identical difficulty. Ignoring within-family variance biases ability estimates (grade A for the principle, B for how it applies to LLM-generated items).

### Cited Findings
- Automatic item generation produces multiple items from each "item model". Sinharay, Johnson & Williamson (2003, JEBS 28(4), 295–313) proposed Bayesian hierarchical calibration of item families, summarized by "family expected response functions", rather than assuming the items are identical **[secondary]** — [RePEc](https://ideas.repec.org/a/sae/jedbes/v28y2003i4p295-313.html); [ETS](https://www.ets.org/research/policy_research_reports/publications/report/2003/hsgg.html)
- Isomorphs (or clones) share structure but differ in surface features. The working assumption is that these incidental features cause only slight differences in item parameters. An item-cloning paper in Psychometrika reports that unaccounted variance in clone difficulty propagates to other model parameters and causes "specific and predictable patterns of bias" **[secondary]** — [Psychometrika](https://resolve.cambridge.org/core/journals/psychometrika/article/item-cloning-variation-and-the-impact-on-the-parameters-of-response-models/A5BF63CE245B62C14EB54C10B2998BF5); [Wikipedia: AIG](https://en.wikipedia.org/wiki/Automatic_item_generation)
- Modeling incidental effects within item families improves fit and the accuracy of ability estimates, especially when within-family difficulty variance is large **[secondary]** — [PMC 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10240571)
- Johnson & Sinharay (2005) extended family calibration to polytomous items **[secondary]** — [ETS](https://www.ets.org/research/policy_research_reports/publications/report/2003/hygj.html)

### Inferences
- LearningTo's "later unaided check" is a measurement event. For "mastered" to mean the same thing across learners and over time, the following should be fixed:
  - the construct (the concept node and the target behaviour)
  - the item model or template and its difficulty band
  - the conditions: no help ladder, no AI hints, the same format as practice or a deliberately different transfer format
  - the scoring rubric
  - the mastery rule (for example, k correct unaided checks spaced at least N days apart)
- LLM-generated "similar" problems are effectively uncalibrated clones. Their difficulty variance is likely *larger* than template-based AIG, because surface features, numbers and wording vary freely. That is an inference, not measured. Mitigations include:
  - constraining generation to parameterized templates per concept
  - logging per-item outcomes to estimate family-level difficulty
  - auto-flagging outlier items (far too easy or hard relative to the family)
  - not treating a single generated item as decisive for mastery
- Fixed rules also matter for *learner-perceived* fairness. If the check changes form or difficulty unpredictably, failure is ambiguous to the learner: did they not know it, or was the item odd?

### Gaps
- No published study found that calibrates LLM-generated items as item families or measures their within-family difficulty variance. Some 2024–2026 work on LLM item generation probably exists but was not retrieved within budget.
- Classical equating references (Kolen & Brennan) were not retrieved.

## 6. Trust and predictability with AI systems

### Takeaway
The leading design guidance (Amershi et al., CHI 2019) explicitly asks AI products to adapt *cautiously*, limit disruptive changes, notify users of changes, make clear what the system can do and how well, and support correction and dismissal. Personalization is endorsed ("Learn from user behavior") but bounded by predictability (grade B: expert-validated guidelines, not outcome RCTs).

### Cited Findings
- Amershi et al. (CHI 2019) proposed 18 guidelines, validated in multiple rounds, including a study with 49 design practitioners testing them against 20 AI-infused products **[verified via Microsoft Research]** — [MSR blog](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design); [paper](https://www.microsoft.com/research/publication/guidelines-for-human-ai-interaction/)
- Relevant guidelines, verbatim **[verified]** — [MSR blog](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design):
  - G1 "Make clear what the system can do."
  - G2 "Make clear how well the system can do what it can do" (help users understand how often it may make mistakes).
  - G9 "Support efficient correction."
  - G10 "Scope services when in doubt."
  - G11 "Make clear why the system did what it did."
  - G12 "Remember recent interactions."
  - G13 "Learn from user behavior" (personalize over time).
  - G14 "Update and adapt cautiously": "Limit disruptive changes when updating and adapting the AI system's behaviors."
  - G16 "Convey the consequences of user actions."
  - G17 "Provide global controls."
  - G18 "Notify users about changes."
- The guideline text does not literally use the words "consistency" or "predictability". G14, G16 and G18 are the closest. The guidelines were developed on GUI products and are not meant to be used as a checklist **[verified]** — [MSR blog](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design)

### Inferences
- For a generative tutor, G2 implies disclosing that problems are AI-written and may occasionally be wrong, and providing a fixed "report this problem" path (G9). G11 implies a consistent "why this problem now" explanation tied to the fixed concept map. G14 and G18 imply that pedagogy changes (the loop, the mastery rules, the visual grammar of the field) should be rare, versioned and announced, never silently varied per session.
- Trust calibration: if form and rules are stable, learners can attribute surprises to the content (which may be wrong and reportable) rather than to the system's behaviour. This is an inference.

### Gaps
- Empirical studies linking AI behavioural consistency to user trust (for example, the algorithm-aversion and trust-calibration literature) were not retrieved within budget. The claim that users trust consistent AI more is supported here only by expert guidelines (B), not by retrieved experiments.

## 7. Synthesis: candidate invariants (fixed) vs variables (generated), with evidence grades

Grades: A strong (multiple meta-analyses or RCTs), B moderate (consistent theory plus some direct evidence, or expert-validated guidelines), C limited (indirect or analogical), D speculative, X contradicted.

### Takeaway
Fix the *grammar* and generate the *sentences*. That means fixing the learning loop, help-ladder order, exercise templates, feedback format, concept map and terminology, mastery and measurement rules, success-rate target, anti-answer-giving guardrails, and the visual language of the field. Generate the problem instances, contexts and examples, the explanation wording within rungs, and the next-problem choice, and let the learner choose goals, themes and pace.

### Cited Findings (each grounded in sections 1–6)
**INVARIANTS (same for every learner):**

| # | Invariant | Why | Grade |
|---|---|---|---|
| I1 | Learning loop order: attempt -> help ladder -> similar -> later unaided check, plus spaced review | Rosenshine: guided practice, independent practice, weekly/monthly review — [Rosenshine](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf); ITS step-level effects — [Ma 2014](https://www.cs.uky.edu/~sgware/reading/papers/ma2014intelligent.pdf) | A for the components, B for keeping the sequence fixed |
| I2 | Pedagogical guardrails: attempt before help, hints before answers, no answer-on-demand | Same LLM harmed learning without guardrails (−17%) but not with them — [Bastani 2025](https://papers.ssrn.com/abstract=4895486) | B (one large RCT, consistent with ITS literature) |
| I3 | Help-ladder rungs: fixed order, count and visual signature (content inside varies) | Predictable scaffolds; consistency heuristic; G16 convey consequences — [Amershi](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design) | B |
| I4 | Small fixed library of exercise/interaction templates and layout rules (integrated text and figure) | Contiguity/split attention — [Ginns 2006](https://data.zhenzhi.com/details/1/906356739); cognitive-load inference | B |
| I5 | Feedback format: correctness signal and explanation, always in the same place and style | ITS feedback effects; consistency inference — [Ma 2014](https://www.cs.uky.edu/~sgware/reading/papers/ma2014intelligent.pdf) | B |
| I6 | Per-skill concept map: nodes, prerequisite edges and canonical terminology, generated once, reviewed, versioned and frozen | Curriculum coherence — [Schmidt et al. 2005](https://ilse.kobv.de/KobvIndexRecord/fis_bildung_3023147) | B at the curriculum level, C applied to an individual's map |
| I7 | Mastery and measurement rules: unaided, spaced, k-of-n, with a fixed rubric and difficulty band | Item-family calibration and isomorph variance — [Sinharay et al. 2003](https://ideas.repec.org/a/sae/jedbes/v28y2003i4p295-313.html); [Psychometrika cloning](https://resolve.cambridge.org/core/journals/psychometrika/article/item-cloning-variation-and-the-impact-on-the-parameters-of-response-models/A5BF63CE245B62C14EB54C10B2998BF5) | A for the principle, B for applying it to LLM items |
| I8 | Target success band during guided practice (around 80%) | [Rosenshine](https://www.aft.org/sites/default/files/periodicals/Rosenshine.pdf) (82% vs 73%) | B (correlational classroom data) |
| I9 | Visual grammar of the field: what a plant's state means, consistently mapped to fixed mastery and review rules | Consistency heuristic; G14/G18 limit disruptive change — [Amershi](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design) | C (for the learning effect), B (for trust/usability) |
| I10 | Transparency: problems are AI-written, a fixed "report problem" path, "why this next" tied to the map | G1, G2, G9, G11 — [Amershi](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design) | B |

**VARIABLES (safe or beneficial to generate or personalize):**

| # | Variable | Why | Grade |
|---|---|---|---|
| V1 | Problem instances within a template (numbers, surface story, context) | AIG item families; variety supports practice and transfer; must be calibrated (I7) — [Sinharay](https://ideas.repec.org/a/sae/jedbes/v28y2003i4p295-313.html) | B |
| V2 | Next-problem selection and path through the fixed map, by mastery | ITS adaptivity effects g ≈ .41, median .66 — [Ma](https://www.cs.uky.edu/~sgware/reading/papers/ma2014intelligent.pdf); [Kulik & Fletcher](https://journals.sagepub.com/doi/abs/10.3102/0034654315581420) | A |
| V3 | Amount of support (how far down the ladder, how much worked detail), fading with expertise | Expertise-reversal — [Kalyuga 2003](https://doi.org/10.1207/S15326985EP3801_4) | A–B |
| V4 | Hint and explanation wording within a rung, responsive to the learner's specific error | Step-based tutoring — [VanLehn 2011](https://doi.org/10.1080/00461520.2011.611369) | B |
| V5 | The skill and goal itself, plus learner-chosen themes, contexts, pace and which plant to tend | Choice meta-analysis: benefits to motivation, effort and performance; strongest for instructionally irrelevant choices; diminishing after about 5 — [Patall 2008](https://pubmed.ncbi.nlm.nih.gov/18298272/) | B |
| V6 | Interest-based surface personalization ("examples about cooking") | Motivational plausibility; no evidence it drives the adaptivity gains | C |

**Contradicted or unsupported variations (do NOT vary):**

| # | Candidate variation | Why | Grade |
|---|---|---|---|
| X1 | Matching pedagogy or format to self-reported "learning style" | [Pashler et al. 2008](https://doi.org/10.1111/j.1539-6053.2009.01038.x) | X |
| X2 | Letting the learner switch off attempt-first or the unaided checks | Bastani GPT Base result (−17% on unassisted exam) — [Bastani 2025](https://papers.ssrn.com/abstract=4895486) | X (for unrestricted answer access) |
| X3 | Per-session novel interfaces or interaction types invented by the model | Split attention and extraneous load inference — [Ginns 2006](https://data.zhenzhi.com/details/1/906356739) | C–D (no direct test, but theory points against) |
| X4 | Whole-experience "personalization" changing many things at once | RAND: small average effects (math ~0.09) with wide school variance — [RAND RB9994](https://www.rand.org/pubs/research_briefs/RB9994.html) | B (as a caution, not proof of harm) |

### Inferences
- The "thin line": personalization is evidenced where it adjusts *how much help* and *which item next* inside a stable pedagogy (ITS). It is weakly evidenced or harmful where it changes *the pedagogy itself* (RAND's broad PL models; Bastani's unguarded LLM; learning styles). So the line sits between *rules* (fixed) and *instances* (generated).
- Brilliant's hand-crafted approach is effectively "fix everything": high coherence and item quality, no breadth. LearningTo can claim comparable coherence only if it fixes the concept map, rules, templates and measurement, and audits generated items as calibrated families. Without those invariants, "learn anything" risks becoming the per-learner version of an incoherent, mile-wide curriculum.
- Evidence that cuts the other way, to be fair: ITS effects are robust *because* they adapt, and choice helps motivation. A fully fixed, one-size sequence would leave known gains from adaptivity and expertise reversal on the table.

### Gaps
- No direct experimental evidence was found on LLM-generated curricula (gaps, redundancy, terminology drift) or on the calibration of LLM-generated items. These are the largest unknowns for LearningTo, and in-product logging and A/B tests would be needed.
- Not retrieved within the tool budget: the trust-consistency experiments, Ginns' pooled effect sizes, Patall's pooled d, and the Steenbergen-Hu & Cooper meta-analyses.
