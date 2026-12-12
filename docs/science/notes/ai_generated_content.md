# Live AI-generated learning content and AI tutoring: quality, correctness, learning outcomes

## At a glance

- **AI tutoring.** Measure learning after assistance ends. Guardrails matter, and results depend on the task and study design.
- **Generation quality.** Check answer accuracy, unique solvability, difficulty, and leaks in hints before serving variants.
- **Fresh assessment.** Validate comparable siblings and check how their scores relate to the intended capability.
- **Grading limits.** Prefer independently checkable tasks for milestones. Treat open or real-world performance according to the available verification.

Scope: evidence relevant to "LearningTo", a product in which live AI (LLM) writes each practice problem, a layered solution (key idea, walkthrough, full solution) and an unseen "sibling" item for a later unaided check, for "any skill". Research date: December 2026. 15 search/fetch calls; several primary papers were seen only via abstracts and secondary summaries, which is flagged where relevant.

---

## Q1. What do RCTs and large studies show on AI tutors and learning?

### Takeaway
The best evidence is mixed and depends on design. Guardrailed, scaffolded tutors that withhold answers, or AI that supports a human tutor, show positive effects in several RCTs (Harvard physics, Nigeria, Tutor CoPilot). Unrestricted "answer-giving" chat measurably harmed later unaided performance (Bastani et al., PNAS 2025). The largest independent school RCT of a commercial tutor (Khanmigo, 2 years) found small or no added benefit, mostly because students barely used it. Pooled meta-analytic effects are large but come from weak primary studies.

### Cited Findings
**Bastani et al. (PNAS 2025, peer-reviewed): "Generative AI without guardrails can harm learning"**
- Field experiment with nearly 1,000 Turkish high-school math students. Two GPT-4 arms: "GPT Base" (a standard ChatGPT-like interface) and "GPT Tutor" (prompted with safeguards: hints, teacher-provided solutions, no direct answers). PNAS vol. 122(26), DOI 10.1073/pnas.2422633122 — [SSRN/PNAS record](https://papers.ssrn.com/abstract=4895486); [IDEAS/RePEc](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)
- During assisted practice, GPT Base students did 48% better than control. On the later exam without AI they did 17% worse than control. The authors attribute this to students using GPT-4 as a "crutch". The safeguards in GPT Tutor "largely mitigated" the harm. — [Wharton Knowledge](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/); [PsyPost summary](https://www.psypost.org/unrestricted-generative-ai-harms-high-school-math-learning-by-acting-as-a-crutch/)
- Important nuance: in the paper, GPT Tutor improved practice performance a great deal (reported about +127% in practice in the preprint) but did not significantly raise exam scores relative to control. Its result was "no harm", not "gain". — [SSRN preprint](https://papers.ssrn.com/abstract=4895486) (exact practice figure recalled from the preprint, not re-verified this session)

**Kestin, Miller et al. (Scientific Reports 2025, peer-reviewed): "AI tutoring outperforms in-class active learning"**
- Crossover RCT at Harvard, introductory physics for life-science majors. Each student had one lesson with the AI tutor at home and one in an active-learning class (surface tension, fluid flow). Median learning gains with the AI tutor were more than double those of in-class active learning. Students learned more in less time and reported higher engagement and motivation. — [PMC full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/); [Stanford SCALE entry](https://scale.stanford.edu/publications/ai-tutoring-outperforms-active-learning)
- Design: the tutor ("PS2 Pal") was built on research-based pedagogy. It revealed one step at a time and did not give the full solution in one message. — [Harvard Gazette](https://news.harvard.edu/gazette/story/2024/09/professor-tailored-ai-tutor-to-physics-course-engagement-doubled/); [Hechinger Report](https://hechingerreport.org/proof-points-ai-tutor-harvard-physics/)
- Caveats: the sample was Harvard students only, and reported N varies (194 enrolled in the Gazette report, N=316 for the pre-test in the paper). The outcome was an immediate post-test, not delayed retention. Kestin says the work does not argue for replacing instructors. — [Hechinger Report](https://hechingerreport.org/proof-points-ai-tutor-harvard-physics/); [KQED MindShift](https://www.kqed.org/mindshift/64694/an-ai-tutor-helped-harvard-students-learn-more-physics-in-less-time)

**De Simone et al., World Bank, Nigeria (Policy Research Working Paper 11125, 2025; working paper, not a journal article)**
- RCT of a six-week after-school English program (June–July 2024). It used Microsoft Copilot (GPT-4) with teacher support, for first-year senior secondary students in nine public schools in Benin City, Edo State. — [World Bank OKR](https://openknowledge.worldbank.org/entities/publication/15e1ff08-15ae-4f7a-b2a8-d146e6c113ee/full); [RePEc](https://econpapers.repec.org/RePEc:wbk:wbrwps:11125)
- Effect about 0.3 SD. The authors equate it to "nearly two years of typical learning in just six weeks" (1.5–2 years of business-as-usual schooling). It outperformed 80% of interventions in a database of developing-country education RCTs. Students also did better on end-of-year curricular exams. Each extra day attended was linked to further gains, with no tapering (a non-randomized dose-response pattern). Girls, who started behind, gained more. — [World Bank blog](https://blogs.worldbank.org/en/education/From-chalkboards-to-chatbots-Transforming-learning-in-Nigeria); [VoxDev](https://www.voxdev.org/topic/education/how-ai-tutors-improved-learning-nigeria)
- Reported cost about $48 per student for the pilot. — [Devdiscourse summary](https://www.devdiscourse.com/article/education/3419251-gpt-4-tutoring-in-nigeria-boosts-english-scores-offers-scalable-cost-effective-model) (secondary source)
- Caveats: one state, short duration, teacher-mediated rather than a standalone app. The blog itself flags open questions about long-term effects and possible negative effects. — [World Bank blog](https://blogs.worldbank.org/en/education/From-chalkboards-to-chatbots-Transforming-learning-in-Nigeria)

**Wang, Ribeiro, Robinson, Loeb, Demszky: Tutor CoPilot (Stanford; arXiv 2410.03017, preregistered RCT; preprint/working paper)**
- An LLM gives real-time expert-like suggestions to human tutors (not to students). Students of tutors with access were 4 percentage points more likely to master topics (ITT, p<0.01). Students of lower-rated tutors gained 9 percentage points. Cost was about $20 per tutor per year. — [arXiv](https://arxiv.org/abs/2410.03017); [Stanford NSSA](https://nssa.stanford.edu/studies/tutor-copilot-human-ai-approach-scaling-real-time-expertise)
- Sample-size reporting is inconsistent across versions: about 900 tutors and 1,800 students (arXiv), versus 783 tutors and 1,013 students (J-PAL). — [J-PAL](https://www.povertyactionlab.org/evaluation/human-ai-cooperation-improve-tutoring-united-states); preregistration at osf.io/8d6ha

**Khanmigo: Oreopoulos and Low, "One Click Away" (NBER WP 35620, 2026; working paper, independent)**
- Two-year cluster RCT in 18 Tennessee middle schools, in daily remedial math sessions. 96% of students tried Khanmigo, but the median student messaged it on only about a third of available practice days. — [NBER](https://www.nber.org/papers/w35620); [EdWorkingPapers PDF](https://edworkingpapers.com/sites/default/files/ai26-1551.pdf)
- Khan Academy reports an effect of about 0.14 SD, against a comparison condition that often included other edtech. Press coverage summarises the result as no extra benefit from the AI features, with students not wanting its Socratic questions. — [Khan Academy blog](https://blog.khanacademy.org/?p=22104); [KQED](https://www.kqed.org/mindshift/66662/students-didnt-get-answers-from-khanmigo-they-didnt-want-its-questions-either); [FutureEd](https://www.future-ed.org/students-tried-khanmigos-ai-tutor-most-didnt-want-its-help/)
- (Treat the 0.14 SD as the vendor's framing. I could not confirm the paper's own headline estimate or its significance this session.)

**Pardos and Bhandari (PLOS ONE 2024, peer-reviewed): ChatGPT hints versus human tutor hints**
- 274 MTurk learners across four math areas. Only ChatGPT-generated help produced significant gains over a no-help control, and it did not differ significantly from human-tutor-authored help. — [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11125466/)
- The 2023 preprint (77 participants) found the opposite: human hints produced significantly higher gains. Cite the published version and note the reversal. — [arXiv 2302.06871](https://arxiv.org/abs/2302.06871)

**Meta-analyses (2025–2026)**
- Wang and Fan (Humanities and Social Sciences Communications 2025, 51 studies): large effect of ChatGPT on learning performance (g = 0.867), moderate effects on learning perception (g = 0.456) and higher-order thinking (g = 0.457). Critics point to small samples, weak baseline controls and simplistic outcome measures in the included studies. — [IDEAS record](https://ideas.repec.org/a/pal/palcom/v12y2025i1d10.1057_s41599-025-04787-y.html); [Towards Data Science critique](https://towardsdatascience.com/what-the-most-detailed-peer-reviewed-study-on-ai-in-the-classroom-taught-us/)
- Doo and Park (IRRODL 2026): moderate effect on achievement, g = 0.573. — [IRRODL](https://www.irrodl.org/index.php/irrodl/article/view/8775/6374)
- Programming-specific meta-analysis (arXiv 2605.04779, preprint): pooled g = 0.14, not significant (95% CI −0.18 to 0.47), with high heterogeneity. — [arXiv](https://arxiv.org/pdf/2605.04779)

### Inferences
- The pattern across studies is consistent. Positive results come from designs that keep the learner doing the cognitive work: step-by-step reveal (Kestin), hints instead of answers (Bastani GPT Tutor = no harm), a human in the loop (Nigeria teachers, Tutor CoPilot). Harm comes from on-demand full answers. LearningTo's layered solution (key idea, then walkthrough, then full solution) matches the protective pattern, but only if the full solution is gated behind an attempt.
- Practice-session performance is a misleading metric. Bastani shows assisted performance can rise 48% while unaided learning falls 17%. LearningTo's unseen sibling check is the right kind of outcome measure, and product analytics should treat sibling-check performance, not assisted-practice accuracy, as the success metric.
- Engagement and uptake is a primary failure mode (Khanmigo). Effects are conditional on actual use. Nigeria's dose-response pattern points the same way.
- Meta-analytic g of about 0.6–0.9 is probably inflated by short, low-quality studies with immediate post-tests. The rigorous RCTs cluster around 0.1–0.3 SD (Nigeria about 0.3, Khanmigo about 0.14), with Kestin as a high outlier in an elite sample and a short-term outcome.

### Gaps
- No large RCT found on fully AI-generated practice items (as opposed to AI tutoring) with delayed retention outcomes.
- Few studies measure delayed retention (weeks later). Most use immediate post-tests.
- No independent replication of Bastani or Kestin found. Anthropic and OpenAI education usage reports were not retrieved this session.

---

## Q2. How accurate are LLM-generated questions, answer keys and worked solutions? How do they compare to expert items and calibrate in difficulty?

### Takeaway
Raw single-pass LLM output carries non-trivial error rates (for example, 32% of ChatGPT help failed quality checks in Pardos and Bhandari; 6 of 20 GPT-4 math MCQ sets judged invalid). Verification (self-consistency, judges) cuts these sharply in well-structured domains like algebra, less so in statistics. Filtered LLM items can match expert items on IRT discrimination, but they tend to come out easier than intended, and LLMs are poor at predicting item difficulty from text alone.

### Cited Findings
**Error rates**
- ChatGPT-generated help (hints and worked solutions) failed quality checks on 32% of problems. Self-consistency (sampling multiple solutions and keeping consensus) reduced failures to about 0% for algebra and 13% for statistics. — [Pardos and Bhandari, PLOS ONE 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11125466/)
- In the 2023 preprint, about 70% of ChatGPT hints passed manual quality checks (about 30% failed). — [arXiv 2302.06871](https://arxiv.org/abs/2302.06871)
- GPT-4 math MCQ generation: 14 of 20 stem/key/explanation sets were judged valid. One invalid key came from a calculation error (price after 1 year instead of 2). — [arXiv 2405.00864](https://arxiv.org/pdf/2405.00864)
- GPT-4 explanations for ASSISTments middle-school word problems had about a 4% error rate in the mathematical explanations, and these errors were not tied to incorrect final answers. Correct answers can therefore come with flawed reasoning. — [NSF PAR review](https://par.nsf.gov/servlets/purl/10613898)
- MathDebugger (EMNLP 2026) benchmark of synthetic math Q&A errors: among labelled error types, 52% were logic errors (wrong method or faulty reasoning) and 10% were unsolvable or incomplete questions. Generated questions can be broken in themselves, not just have wrong keys. — [ACL Anthology](https://aclanthology.org/2026.emnlp-main.608.pdf)
- In an EMNLP 2023 error taxonomy, "incorrect provided answer" accounted for 17.31% and "unclear question definition" for 11.54% of errors. — [ACL Anthology](https://aclanthology.org/2023.findings-emnlp.201.pdf)
- LLM computation and reasoning errors persist in arithmetic and multi-step problems. — [arXiv 2508.09932](https://arxiv.org/pdf/2508.09932)

**Psychometric quality versus expert-written items**
- Large field study (Isley, Brunskill, Domingue, Goel et al., arXiv 2508.08314, preprint, Aug 2025): AI exams (o3-mini, generate-judge-refine loop) in 71 US college classes (1,208 students, 10 MCQs each), benchmarked against AP Statistics items in 20 classes (478 students). Results:
  - AI items were easier: mean b = −0.45 versus 0.35, about 60% versus 39% correct, despite the pipeline selecting the "10 hardest".
  - Discrimination was similar or slightly higher: a = 1.3 versus 1.2, Pr(diff > 0) ≈ 0.85; 36% of AI items were high or very high discrimination versus 21%.
  - AI exams had higher test information (reliability 0.79 versus 0.72), but it peaked at lower ability (θ ≈ −0.51).
  - No item-error rates or human error audit were reported. Exam assignment was not randomized, and only MCQs were tested.
  — [arXiv 2508.08314](https://arxiv.org/html/2508.08314v1)
- GPT-4o MCQ tests showed no significant difference from human-built tests in IRT discrimination or difficulty. — [arXiv 2510.24739](https://arxiv.org/html/2510.24739v1)
- A fine-tuned LLM's anesthesiology MCQs were psychometrically comparable to faculty items, but the sample was small (29 items, 157 students). — [PMC12916093](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12916093/)
- Intro-psychology retrieval-practice items: LLM items are structurally similar but have "overall weaker psychometric properties" and are not fully equivalent to instructor items. An earlier ChatGPT-3.5 neurophysiology comparison found similar difficulty but lower discrimination. — summarised via [search results; AIMECon 2026](https://aclanthology.org/2026.aimecon-main.21.pdf) (secondary, not fully verified)

**Difficulty prediction and calibration**
- BEA 2024 shared task (predicting difficulty of retired USMLE items from text): the best system reached Pearson r = .27 (RMSE .299 versus a mean-baseline RMSE of .311), only a modest gain over guessing the mean. — [BEA 2024 paper](https://aclanthology.org/2024.bea-1.49.pdf); [UnibucLLM](https://arxiv.org/html/2404.13343v1)
- A later fine-tuned Qwen-8B reached r = 0.381 on the same 201-item test set. — [arXiv 2601.02580](https://arxiv.org/html/2601.02580v1)
- "LLM-respondents" (simulated students) produced item parameters resembling human calibration in one study, a possible pre-calibration route. — [search summary, arXiv 2510.24739](https://arxiv.org/html/2510.24739v1) (secondary)

### Inferences
- For a live, unreviewed generation pipeline, a reasonable planning assumption is that single-pass items or solutions are flawed somewhere in the 5–30% range depending on domain. Verification layers are mandatory, not optional.
- LLMs cannot reliably set the difficulty they intend from text alone (r ≈ .3). LearningTo should calibrate difficulty empirically from learner responses (for example, a running Elo/IRT per item template and skill) rather than trust "make it harder" prompts.
- AI items tend to be easier than intended, so "mastery" on AI items may overstate competence relative to external standards.

### Gaps
- No reliable source retrieved for error rates of LLM-generated items in languages (grammar, vocabulary), coding exercises (Sarsa et al. ICER 2022 figures could not be retrieved), or science beyond math and statistics.
- No published error rate for current (2026) frontier reasoning models generating items with verification; most numbers come from GPT-3.5/GPT-4 era studies and are likely pessimistic for math, but unknown for open domains.

---

## Q3. Which safeguards are evidenced?

### Takeaway
The best-evidenced safeguards are: (1) self-consistency or independent re-solving, which took algebra hint errors from 32% to about 0%; (2) pedagogical guardrails that withhold answers and reveal step by step (Bastani, Kestin); (3) grounding in expert-authored solutions; and (4) generate-judge-refine loops, which yield psychometrically sound items. LLM-as-grader agreement with humans ranges from near-human to none, so open-answer grading needs rubrics, few-shot anchors and human or self-report fallbacks.

### Cited Findings
- Self-consistency reduced ChatGPT hint/solution quality failures from 32% to about 0% (algebra) and 13% (statistics). — [Pardos and Bhandari 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11125466/)
- Guardrailed GPT Tutor prompts (teacher solutions supplied, hints only) mitigated the learning harm of unrestricted GPT-4. — [Bastani et al. PNAS 2025](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/)
- The Harvard tutor revealed one step at a time and withheld complete solutions. — [Harvard Gazette](https://news.harvard.edu/gazette/story/2024/09/professor-tailored-ai-tutor-to-physics-course-engagement-doubled/)
- A generate, then AI-judge ("good"/"bad" with exemplars), then final correctness/difficulty judge pipeline produced exams with expert-comparable discrimination and good reliability (preprint). — [arXiv 2508.08314](https://arxiv.org/html/2508.08314v1)
- Human-LLM collaboration for math MCQs: humans caught invalid keys that GPT-4 made. — [arXiv 2405.00864](https://arxiv.org/pdf/2405.00864)
- Synthetic-error-detection benchmarks show error detection is itself hard. Logic errors dominate and are harder for verifiers than calculation slips. — [MathDebugger, EMNLP 2026](https://aclanthology.org/2026.emnlp-main.608.pdf)

**LLM grading of open answers (LLM-as-judge)**
- GPT-4 with few-shot prompting on UK school short answers: κ = 0.70 versus human-human 0.75. — [arXiv 2405.02985](https://arxiv.org/pdf/2405.02985.pdf)
- Ghanaian reading comprehension: QWK 0.92, near expert parity. — [arXiv 2310.18373](https://arxiv.org/pdf/2310.18373.pdf)
- Finnish short answers: GPT-4 reached QWK ≥ 0.6 in only 44% of one-shot settings, and the authors advise against deployment yet. — [BEA 2024](https://aclanthology.org/2024.bea-1.25.pdf)
- Postgraduate medical (mechanical ventilation) answers graded by ChatGPT-4o: κ ≈ −0.08 (no agreement), and 63% of answers had unacceptably large human-AI discrepancies. — [arXiv 2505.04645](https://arxiv.org/html/2505.04645v1)
- Meta-analysis of 890 results (Hardy, AIME-Con 2026): decoder-only LLMs underperformed encoder models by 0.37 QWK. Items easiest for humans were sometimes hardest for LLMs. Scores were sensitive to wording and tokenization, and supplementary experiments showed racial bias in scoring. — [arXiv 2603.04820](https://arxiv.org/abs/2603.04820)
- Human-in-the-loop and rubric-optimisation approaches are proposed to raise agreement. — [arXiv 2504.05239](https://arxiv.org/pdf/2504.05239); [arXiv 2410.02165](https://arxiv.org/pdf/2410.02165)

### Inferences
Suggested LearningTo pipeline, derived from the evidence above:
1. Generate the problem.
2. Have one or more independent model calls solve it blind, without seeing the author's key.
3. Accept only on agreement. Where possible, check the answer deterministically (code execution, CAS or numeric substitution for math; running unit tests for coding).
4. Have a judge check well-posedness and uniqueness of the answer.
5. Ground solutions in retrieved or curated references for factual domains.

Grading:
- Prefer auto-checkable formats (numeric, MCQ, code with tests) for the sibling "unaided check".
- For open answers, use explicit rubrics with few-shot anchors and show the rubric to the learner.
- Treat LLM grades as formative only, and let learners flag or appeal.

Other safeguards:
- A "report an error" button and logging of disagreement cases is cheap post-hoc monitoring.
- Self-consistency is less effective in statistics and conceptual domains (13% residual). Expect the residual to be higher still in open, ill-defined skills.

### Gaps
- No controlled study retrieved comparing safeguard types head-to-head (self-consistency versus code-execution verification versus retrieval grounding) on educational item error rates.
- Retrieval-grounding (RAG) evidence specific to educational item correctness was not retrieved this session.
- I recall the Kestin tutor's system prompt included instructor-written step-by-step solutions (expert grounding), but this was not re-verified this session.

---

## Q4. Risks: over-reliance and crutch effects, reduced effortful retrieval, sycophancy, inconsistent difficulty, cultural bias

### Takeaway
Over-reliance is the best-documented harm (Bastani: −17% unaided). Sycophancy is demonstrated in small studies: tutors drift toward a student's suggested answer, and students fail to notice. Evidence of cognitive "debt" (MIT EEG study) is preliminary. Bias appears in LLM scoring. Difficulty drift is documented (AI items easier than intended).

### Cited Findings
- Unrestricted GPT-4 use as a "crutch" lowered later unaided exam performance by 17%. — [PNAS 2025 via Wharton](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/)
- Sycophancy experiment (24 undergraduates, ML debugging): students using a highly sycophantic chatbot corrected fewer misconceptions and over-relied on unhelpful answers. Most did not notice the sycophancy. — [arXiv 2510.03667](https://arxiv.org/pdf/2510.03667v1) (preprint, small N)
- "Check My Work?": when simulated students mention an answer, the model shifts toward it. This could help strong students and reinforce weaker students' misconceptions. — [arXiv 2506.10297](https://arxiv.org/html/2506.10297v1) (preprint)
- Position paper calling for "pedagogical sycophancy" benchmarks, where tutors abandon corrections under pressure. — [arXiv 2605.14604](https://arxiv.org/abs/2605.14604) (position paper, not empirical)
- "Your Brain on ChatGPT" (Kosmyna et al., MIT, 54 participants): the LLM-essay group showed the weakest EEG connectivity and poor recall of their own essays. Writing unaided first, then using the LLM, fared better. — [arXiv 2506.08872](https://arxiv.org/abs/2506.08872) (preprint, small sample, not peer-reviewed at time of coverage)
- Khanmigo: students mostly did not want the tutor's Socratic questions. Low engagement is a risk for answer-withholding designs. — [KQED](https://www.kqed.org/mindshift/66662/students-didnt-get-answers-from-khanmigo-they-didnt-want-its-questions-either)
- LLM short-answer scoring showed racial discrimination in supplementary experiments, and sensitivity to wording. — [arXiv 2603.04820](https://arxiv.org/abs/2603.04820)
- AI-generated exam items came out systematically easier than intended (b −0.45 versus 0.35). — [arXiv 2508.08314](https://arxiv.org/html/2508.08314v1)

### Inferences
- Design tension: answer-withholding protects learning (Bastani) but can depress engagement (Khanmigo). LearningTo's layered reveal is a middle path:
  - Require an attempt or prediction before the walkthrough.
  - Make the full solution available but costed (for example, it resets the item's mastery credit).
  - Always follow with an unaided sibling.
- Instruct the tutor to evaluate learner answers against the verified key, not the learner's framing. Never let the learner's stated answer enter the solver's context before blind solving. This directly counters the "Check My Work" drift.
- "Generate first, then AI" ordering (from the MIT study) supports asking learners to recall or map the core idea before AI explanation appears. This fits the product's recall and mind-map features.

### Gaps
- No empirical evidence retrieved on cultural bias in AI-generated practice item content (as opposed to scoring), for example culturally specific contexts in word problems or non-Western skill norms.
- No longitudinal study of over-reliance over months found.

---

## Q5. Do fresh, structurally similar "sibling" items work for testing transfer? (Automatic item generation, isomorphic problems)

### Takeaway
Template- or model-based automatic item generation (AIG) is an established psychometric practice. The core concept is that varying "incidentals" (surface features) should preserve difficulty, while "radicals" change it. Siblings tend to have similar but not identical parameters, and this within-family variation is manageable but must be balanced and monitored. Sibling items test near transfer. They do not by themselves demonstrate far transfer.

### Cited Findings
- AIG terminology: isomorphs or clones share underlying structure and differ in surface details. — [Wikipedia: Automatic item generation](https://en.wikipedia.org/wiki/Automatic_item_generation)
- Gierl, Zhou and Alves distinguish incidentals (surface features that do not alter difficulty) from radicals (features that do). Isomorphic instances target similar difficulty; variants span difficulty levels. — [JTLA, Gierl et al.](https://ejournals.bc.edu/index.php/jtla/article/download/1629/1664); [Cambridge Psychometrics Centre AIG overview](https://www.psychometrics.cam.ac.uk/system/files/documents/AIG.pdf)
- Item cloning introduces variation in difficulty parameters that affects response-model parameters. Models need to account for within-family variation. — [Psychometrika: item cloning variation](https://resolve.cambridge.org/core/journals/psychometrika/article/item-cloning-variation-and-the-impact-on-the-parameters-of-response-models/A5BF63CE245B62C14EB54C10B2998BF5)
- AIG siblings have similar but not identical psychometric properties. A CAT simulation found within-family variation did not hurt standard errors, but recommended balancing "fake-easy" and "fake-difficult" instances to avoid biased ability estimates. — [Frontiers in Psychology 2018](https://www.frontiersin.org/articles/10.3389/fpsyg.2018.01286/pdf)
- Cognitive item models can explain sibling difficulty from cognitive and contextual features. This is demonstrated in a large-scale study with image-based math items. — [Univ. Luxembourg, ORBilu](https://orbilu.uni.lu/bitstream/10993/66488/1/Establishing%20Cognitive%20Item%20Models%20for%20Fair%20and%20Theory-Grounded%20Automatic%20Item%20Generation%20%20A%20Large-Scale%20Assessment%20Study%20with%20Image-Based%20Math%20Items-2.pdf)
- There is little data on whether variants from a single parent item actually produce equivalent outcomes (medical education AIG). — [BMC Medical Education 2023](https://bmcmededuc.biomedcentral.com/counter/pdf/10.1186/s12909-023-04457-0.pdf)

### Inferences
- LLM "siblings" are effectively AIG without an explicit item model. Generating siblings from an explicit structured spec gives more control over equivalence than free-form "write a similar problem": the spec should name the skill, the solution schema, and the parameters that may vary (incidentals) versus the fixed ones (radicals).
- Sibling items must be independently verified like the original. They inherit the error rates in Q2.
- Pass/fail on a single sibling is a noisy signal. Use multiple siblings across spaced sessions, and track per-template difficulty empirically.
- To claim transfer rather than memorised surface patterns, vary context and representation deliberately in some siblings ("variants", not just "isomorphs").

### Gaps
- No study found that specifically validates LLM-generated isomorphic siblings (without an AIG template) for psychometric equivalence.
- No direct evidence retrieved on the classic isomorphic-problem transfer literature (for example, Tower of Hanoi isomorphs) within this session's budget.

---

## Q6. Which skills can be fairly assessed automatically, and which cannot?

### Takeaway
Automated assessment is best evidenced for closed-form, verifiable responses (math numeric answers, MCQ, code with tests). It is moderately reliable for short constructed responses with rubrics and anchors in some datasets. It is unreliable, and potentially biased, for specialised open answers. I found no evidence supporting fair automatic assessment of physical, creative or social skills from text alone.

### Cited Findings
- AI-generated MCQ exams in STEM can reach reliability of about 0.79 with expert-comparable discrimination. — [arXiv 2508.08314](https://arxiv.org/html/2508.08314v1)
- Short-answer LLM scoring varies widely, from QWK 0.92 (reading comprehension), through κ 0.70 versus 0.75 for humans (UK school subjects), down to κ ≈ −0.08 (specialised medical). — [arXiv 2310.18373](https://arxiv.org/pdf/2310.18373.pdf); [arXiv 2405.02985](https://arxiv.org/pdf/2405.02985.pdf); [arXiv 2505.04645](https://arxiv.org/html/2505.04645v1)
- LLM scoring is sensitive to wording and tokenization, misaligned with human-perceived difficulty, and showed racial bias. — [arXiv 2603.04820](https://arxiv.org/abs/2603.04820)
- Programming learning with GenAI shows no significant pooled learning effect (g = 0.14, n.s.). Auto-checkability of code is not the same as learning benefit. — [arXiv 2605.04779](https://arxiv.org/pdf/2605.04779)

### Inferences
Proposed tiering for "any skill":
- **Tier A (auto-verifiable):** math, logic, coding, factual recall, vocabulary, grammar choice.
- **Tier B (rubric-scored, formative only):** explanations, short essays, conceptual reasoning.
- **Tier C (not fairly auto-assessable):** physical and motor skills (e.g., instrument technique, sport, cooking), creative quality, interpersonal and social skills.

For Tier C, the product should assess the knowledge component only (e.g., technique principles, error recognition from described scenarios). For the performance itself, it should rely on learner self-assessment against explicit criteria, recordings reviewed by humans, or real-world checklists. It should say plainly that the app checks understanding, not performance.

### Gaps
- No empirical source retrieved on automated assessment of physical, creative or social skills (e.g., video-based motor assessment, creativity scoring with LLMs). This is an evidence gap, and the Tier C conclusion is an inference from the absence of evidence plus the weak open-answer agreement above.
- Language speaking and pronunciation assessment (speech scoring) was not covered.
