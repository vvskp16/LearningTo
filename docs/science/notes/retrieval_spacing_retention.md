# Retention science: retrieval practice, spacing, forgetting curves, interleaving, desirable difficulties, and SRS schedulers (evidence notes for LearningTo, Dec 2026)

## At a glance

- **Retrieval and spacing.** Evidence supports delayed learning across many studied tasks. Set gaps with the desired retention horizon in mind.
- **Moderators.** Initial success, feedback, task format, and material affect outcomes. Transfer needs its own measurement.
- **Difficulty.** Make retrieval effortful and attainable. Use feedback or easier practice when success is too rare.
- **Scheduling.** Use FSRS and half-life benchmarks as starting points. Validate forecasts in LearningTo on comparable fresh items.

Scope note: I pulled effect sizes from the primary PDFs where I could (Rowland 2014, Pan & Rickard 2018, Yang et al. 2021, Brunmair & Richter 2019, Settles & Meeder 2016, the srs-benchmark README). I could not reach full text for Adesope et al. 2017, Cepeda 2006/2008, Latimier 2021 or Dunlosky 2013. For those, the numbers come from abstracts, from citing meta-analyses, or from search summaries, and each one is flagged where it appears. All effect sizes are standardized mean differences (Hedges' g or Cohen's d). As a rough guide, 0.2 is small, 0.5 medium and 0.8 large.

**Evidence update, 12 December 2026.** The follow-up consulted the Latimier full text and primary abstracts for Cepeda 2008 and Rawson & Dunlosky 2011. It also reviewed conflicting evidence on individual differences, separated prediction accuracy from causal learning gains, and specified an estimable model. [Evidence audit and retention model](../2026-12-retention-model.md)

## 1. What do the major meta-analyses report (effect sizes and moderators)?

### Takeaway
Retrieval practice (testing effect) and spaced practice are the two best-supported learning techniques. Retrieval practice runs about g = 0.4 to 0.7: about 0.5 against restudy in the lab and about 0.5 in real classrooms, falling to about 0.43 after publication-bias correction. Spacing effects are of similar or larger size. Interleaving is moderate (g = 0.42 overall) but depends heavily on the material, and it reverses for word lists. Effects are heterogeneous: I² is about 84% for the testing effect. Unpublished studies show much smaller effects, so headline numbers are upper-bound-ish.

### Cited Findings
**Retrieval practice / testing effect**
- Rowland (2014, *Psychological Bulletin*), testing vs restudy: random-effects g = 0.50, 95% CI [0.42, 0.58]. Heterogeneity was high (tau² = 0.21, I² = 84.35%). — [Rowland 2014, PDF](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf); [PubMed](https://pubmed.ncbi.nlm.nih.gov/25150680/)
- Rowland 2014, publication status: published studies g = 0.58 [0.49, 0.67] vs unpublished g = 0.25 [0.10, 0.41]. This is a sign of publication bias or a file-drawer effect, though the author urges caution in reading it. — [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Rowland 2014 moderators:
  - Retention interval: ≥1 day g = 0.69 [0.56, 0.81] vs <1 day g = 0.41 [0.31, 0.51]. The testing advantage grows with delay.
  - Final-test format: cued recall g = 0.61 and free recall g = 0.29 vs recognition g = 0.29. In the high-exposure subset: cued 0.72, free 0.81, recognition 0.36.
  - Material: paired associates 0.59, prose 0.58, single words 0.33.
  - Design: between-subjects 0.69 vs within-subjects 0.43.
  - Source: [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Rowland 2014, feedback: with feedback g = 0.73 [0.61, 0.86] vs without feedback g = 0.39. — [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Adesope, Trevisan & Sundararajan (2017, *Review of Educational Research*), as reported in Yang et al. 2021:
  - Practice tests vs filler or no activity: g = 0.93.
  - Practice tests vs restudy: g = 0.51.
  - Multiple-choice practice tests: g = 0.70.
  - Feedback did not moderate the effect (with feedback 0.63, without 0.60). This contradicts Rowland.
  - I could not get the primary text (403). The often-quoted overall figure of about 0.61 is unverified here.
  - Source: [Yang et al. 2021 PDF](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Yang, Luo, Vadillo, Yu & Shanks (2021, *Psychological Bulletin*), classroom-only meta-analysis:
  - 222 independent studies and 48,478 students. Overall g = 0.499 [0.442, 0.557]; median g = 0.446.
  - Bias-adjusted (bootstrapped 3PSM): g = 0.427 [0.395, 0.458].
  - Source: [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf); [PubMed](https://www.pubmed.gov/33683913/)
- Yang 2021, by comparison condition: vs no/filler activity g = 0.610; vs restudy g = 0.330; vs elaborative strategies (concept mapping, note-taking, summarizing) only g = 0.095 [−0.005, 0.194], p = .062, which is not significant. — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Yang 2021, other moderators:
  - Test repetitions: once g = 0.444, twice 0.601, three or more 0.642, unlimited attempts 0.762.
  - Corrective feedback: with 0.537 vs without 0.374.
  - Test format: consistent formats 0.531 vs inconsistent 0.399.
  - Timing: post-class quizzes 0.536 vs pre-class 0.186.
  - Treatment duration: single class 0.385, rising to 0.624 for more than a semester.
  - Stakes: high- vs low-stakes did not differ.
  - Education level: elementary 0.328, middle 0.597, high school 0.655, university 0.486. In continuing education the effect was g = 0.314 [−0.081, 0.709], not significant, which leaves the adult-learner evidence thin.
  - Source: [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Dunlosky, Rawson, Marsh, Nathan & Willingham (2013, *PSPI*): rated practice testing and distributed practice as the only two "high utility" techniques among ten. Summarization, highlighting, the keyword mnemonic, imagery for text and rereading were rated low utility. — [Duke Scholars record](https://scholars.duke.edu/publication/954654); [Kent State summary](https://www.kent.edu/kent/news/success/all-study-strategies-not-created-equal-according-kent-state-researchers). Interleaved practice, elaborative interrogation and self-explanation are widely reported as "moderate utility", but the source in this session did not confirm that.

**Spacing / distributed practice**
- Cepeda, Pashler, Vul, Wixted & Rohrer (2006, *Psychological Bulletin*): 839 assessments of distributed practice in 317 experiments from 184 articles. Inter-study interval (ISI) and retention interval (RI) jointly determine retention, and the optimal ISI increases as the RI increases. — [PubMed 16719566](https://pubmed.ncbi.nlm.nih.gov/16719566/); [Cepeda publication page](https://www.yorku.ca/ncepeda/publications/CPVWR2006.html)
- Latimier, Peyre & Ramus (2021, *Educational Psychology Review*): 29 studies of spaced vs massed retrieval practice.
  - Spaced vs massed: publication-bias-adjusted g = 0.74 (95% CI 0.55–0.91), verified in the primary full text during the follow-up audit.
  - Expanding vs uniform schedules: no significant difference, g = 0.034.
  - The number of retrieval exposures explains inconsistencies between studies; expanding schedules look relatively better with more tests.
  - Source: [Latimier et al. 2021](https://link.springer.com/10.1007/s10648-020-09572-8)
- Lindsey, Shroyer, Pashler & Mozer (2014, *Psychological Science*) assigned items within learner to different review schedulers in an eighth-grade Spanish course, with review-trial counts matched. At 28 days after term end, scores were 60.5% for personalized spacing, 55.0% for generic spacing, and 52.0% for massed review. The authors' +10.0% and +16.5% estimates are relative gains. The plotted differences are +5.5 and +8.5 percentage points, respectively. [Lindsey et al. 2014, Fig. 2 and Table 1](https://home.cs.colorado.edu/~mozer/Research/Selected%20Publications/reprints/LindseyShroyerPashlerMozer2014Published.pdf)

**Interleaving**
- Brunmair & Richter (2019, *Psychological Bulletin*): 59 studies, 238 effect sizes, 158 samples.
  - Overall interleaving vs blocking: g = 0.42 [0.34, 0.50].
  - By material: paintings g = 0.67 [0.57, 0.77]; naturalistic photos 0.35; mathematical tasks 0.34 [0.11, 0.57]. Expository texts and tastes were nonsignificant or ambiguous. Words reversed the effect: g = −0.39, so blocking was better.
  - Source: [Brunmair & Richter 2019 preprint](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf); [PubMed](https://pubmed.ncbi.nlm.nih.gov/31556629/)
- Brunmair & Richter 2019, other moderators:
  - Similarity: effects are larger when categories are similar to each other but items within a category differ, and with more complex material.
  - Presentation: simultaneous g = 0.44 vs successive 0.29.
  - Spacing between items: immediate succession g = 0.73 vs temporally spaced g = 0.22 (not significant). The benefit seems to come from discriminative contrast between adjacent items.
  - Source: [Brunmair & Richter 2019](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf)
- A corrigendum to a later elementary-math interleaving study notes that earlier conference versions of the meta-analysis found no significant math effect. Only the final published version, with more studies, found a small significant one. — [PMC corrigendum](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6813467/)

### Inferences
- An honest planning number for "quiz instead of reread" in real use is g ≈ 0.4 to 0.5 (bias-adjusted classroom estimate 0.43), not the 0.7 to 0.9 seen in favorable lab comparisons against no activity.
- Against other active, generative strategies (concept mapping, summarizing), quizzing's advantage nearly vanishes in classrooms (g ≈ 0.1, not significant). For a mind-mapping product, mind mapping and retrieval should be combined rather than pitted against each other. Ideally the learner rebuilds the map from memory before seeing it, which makes mapping a retrieval act.
- Interleaving should only be used among confusable categories and problem types. It should not be applied to vocabulary or word lists, where it hurts.

### Gaps
- I could not reach the Adesope 2017 full text (HTTP 403) or verify its overall g.
- Dunlosky's moderate-tier ratings are not verified here.
- No meta-analysis found that is specific to adult self-directed app learners. Yang's continuing-education subgroup is underpowered and not significant.

## 2. Does retrieval practice transfer to new problems and complex skills, or mostly help fact recall? What about feedback timing?

### Takeaway
Transfer is real but conditional. Pan & Rickard (2018) found overall d = 0.40, but with response congruency absent, elaborative retrieval absent and initial success low, the predicted transfer is about zero or even negative. Transfer is strong across test formats and for application and inference questions when practice is elaborative. It is weak or absent for rearranged items, for untested material, and for worked-example problem solving. Classroom data (Yang 2021) do show gains for concepts (g = 0.64) and problem solving (g = 0.45), not just facts. Feedback roughly doubles the benefit. Delayed feedback looks better in a small subset of studies. Plain correct-answer feedback may limit transfer relative to elaborative feedback.

### Cited Findings
- Pan & Rickard (2018, *Psychological Bulletin*): 192 transfer effect sizes from 122 experiments in 67 articles, N = 10,382. Overall transfer vs non-testing re-exposure: d = 0.40, 95% CI [0.31, 0.50]. — [Pan & Rickard 2018 PDF](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Pan & Rickard 2018, combined moderators:
  - Response congruency, meaning the same answer is required on the practice and final tests, added Δd = +0.35.
  - Elaborated retrieval practice (broad encoding and/or elaborative feedback) added Δd = +0.22.
  - With both present, transfer was d = 0.78. With neither, d = 0.21.
  - PEESE bias-adjusted intercept, with neither moderator present: effectively zero.
  - Source: [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Pan & Rickard 2018 three-factor framework (congruency, elaboration, initial test accuracy):
  - Worst case (no congruency, no elaboration, initial accuracy 0.19): predicted d ≈ −0.05 in the random-effects model and −0.21 under PEESE.
  - Best case (both factors, accuracy 0.98): d = 0.90, or 0.58 under PEESE.
  - Source: [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Pan & Rickard 2018 transfer categories:
  - Across test formats: d = 0.58 [0.43, 0.73].
  - Application and inference questions: d = 0.32 [0.085, 0.56]. Elaborated retrieval practice raised this to d ≈ 0.70. Simple correct-answer feedback was associated with less transfer here (Δd = −0.49), with a caution about low degrees of freedom.
  - Stimulus-response rearrangement (asking the same fact "the other way round"): d = 0.22, which is weak. Non-paired-associate items showed d = 0.063, roughly null; paired associates showed d = 0.72.
  - Untested material seen during initial study: d = 0.16 [−0.10, 0.43], not significant. The PEESE-adjusted intercept was −0.32. Elaborated retrieval raised it to about 0.37.
  - Problem solving: d = 0.29 overall, not significant. Medical diagnosis and treatment problems showed d ≈ 0.59; worked-example problems showed d ≈ 0.045.
  - Mediator and related-word cues: d = 0.61.
  - Source: [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Yang et al. 2021 (classroom), by exam content:
  - Facts g = 0.524; concepts g = 0.644; problem solving g = 0.453. Content type was not a significant moderator (p = .087).
  - Rephrased questions on the final exam: g = 0.558.
  - Untested material: g = 0.321, vs tested material g = 0.512.
  - The authors argue this "runs counter to the claim that testing is a purely 'drill-and-kill' strategy."
  - Source: [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Complexity boundary debate:
  - Van Gog & Sweller (2015) argue that the testing effect shrinks or disappears as element interactivity (complexity) rises. — [van Gog & Sweller 2015](https://link.springer.com/10.1007/s10648-015-9309-3)
  - Karpicke & Aue (2015, "The testing effect is alive and well with complex materials") and Rawson (2015, "Still a winner") reply that element interactivity was not measured or manipulated, and that the studies cited still show small positive effects. — [Karpicke & Aue 2015](https://link.springer.com/article/10.1007/s10648-015-9310-x). The reply details come from secondary summaries.
- Feedback timing:
  - Rowland 2014, among feedback studies: delayed feedback g = 1.38 (k = 6) vs immediate feedback g = 0.66 (k = 46), p = .02. The author flags the small k and that delay is confounded with retention interval. — [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
  - On whether feedback matters at all: Rowland found feedback g = 0.73 vs 0.39 without; Yang 0.537 vs 0.374; Adesope found no moderation (0.63 vs 0.60, as cited in Yang). — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)

### Inferences
- For "any skill", retrieval prompts should be:
  - generative and elaborative: explain why, apply to a new case, predict, diagnose;
  - followed by explanatory feedback, not just the right answer.
  Bare fact-flip cards are the condition with the weakest transfer.
- Only what is retrieved gets the benefit. Untested content gains little (lab d ≈ 0.16 n.s.; classroom g ≈ 0.32). The app needs coverage: every core idea should eventually get its own retrieval prompts.
- For procedural or problem-solving skills, worked examples followed by fading, plus varied practice problems, may beat pure quizzing. The worked-example category showed no transfer from testing. Treat "quiz everything" as unproven for complex skills.
- Feedback timing: give immediate feedback by default, because it is safe and works with app UX. Consider a brief delay, or show the answer at the end of a set, as an option. The delayed-feedback advantage rests on 6 effect sizes.

### Gaps
- There is no meta-analytic evidence specifically on AI-generated or LLM-generated practice items.
- Evidence on transfer to genuinely far domains (as opposed to new questions about the same content) is sparse.
- Motor and procedural skill retrieval practice was out of scope of the meta-analyses retrieved.

## 3. What spacing intervals are optimal relative to the retention interval? How should a later "check" be scheduled? What do forgetting curves look like?

### Takeaway
In Cepeda's fact-learning study, the gap that maximized later performance increased with the retention horizon. Across studies, spaced retrieval usually beat massed retrieval, and the mean difference between expanding and uniform schedules was small and uncertain. Successive relearning improved retention in the tested concept materials. Curve shape and apparent forgetting rate depend on the material, sampling window, measurement and model. Individualized curve parameters are candidates for prediction. [Evidence audit and retention model](../2026-12-retention-model.md)

### Cited Findings
- Cepeda, Vul, Rohrer, Wixted & Pashler (2008, *Psychological Science*), "temporal ridgeline":
  - Design: 26 gap × retention-interval conditions, with retention intervals up to 1 year.
  - At any retention interval, increasing the gap first improved and then gradually reduced final performance.
  - The primary abstract reports a decline from about 20 to 40% (1-week delay) to about 5 to 10% (1-year delay). These ratios describe the experiment's review-gap conditions with factual material.
  - Source: [PubMed 19076480](https://pubmed.ncbi.nlm.nih.gov/19076480/); [Cepeda publication page](https://www.yorku.ca/ncepeda/publications/CVRWP2008.html)
- Cepeda 2006: the ISI producing maximal retention increased as RI increased, across 317 experiments. The "10 to 20% of RI" heuristic is a secondary characterization, not something stated in the abstract. — [PubMed 16719566](https://pubmed.ncbi.nlm.nih.gov/16719566/)
- Latimier et al. 2021 report a publication-bias-adjusted spaced-versus-massed effect of g = 0.74 (95% CI 0.55–0.91). Expanding versus uniform g = 0.034 (95% CI −0.10 to 0.17). [Latimier et al. 2021](https://link.springer.com/10.1007/s10648-020-09572-8)
- Rowland 2014: testing effects are larger at retention intervals of 1 day or more (g = 0.69) than under 1 day (g = 0.41). Short checks understate the benefit. — [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Successive relearning (Rawson & Dunlosky line of work): practice to a criterion of about 3 correct recalls, then relearn in later sessions.
  - The primary abstract reports 533 students across three experiments. The benefit of a higher initial criterion diminished as relearning increased. The authors recommended three initial correct recalls and three later relearnings for the studied concepts, with recall and relearning measured one to four months after practice. [Rawson & Dunlosky 2011, abstract](https://pubmed.ncbi.nlm.nih.gov/21707204/)
- Murre & Dros (2015, *PLOS ONE*) replicated Ebbinghaus's savings curve. Relearning came at 20 min, 1 h, 9 h, 1 day, 2 days and 31 days, over 70 hours of learning, with a single subject. The curve was similar to the original but "not completely smooth": there was an upward jump at about 24 h, plausibly from sleep. With n = 1, this is weak evidence on the shape. — [Murre & Dros 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4492928)
- Forgetting-curve parameterizations used by schedulers:
  - HLR assumes exponential decay, p = 2^(−Δ/h), where h is the half-life and Δ the time since last practice. — [Settles & Meeder 2016](https://aclanthology.org/P16-1174.pdf)
  - FSRS-6 adds an optimizable parameter controlling the flatness of the forgetting curve per user. FSRS-7 uses a richer curve with 11 parameters and fractional (same-day) intervals. — [srs-benchmark README](https://github.com/open-spaced-repetition/srs-benchmark)
  - In the benchmark, exponential HLR has worse log loss (0.469) than a constant-average baseline (0.395), while FSRS-6 scores 0.346 (see Q5).

### Inferences
Design parameters for the app:
1. The first review should come about 1 day after learning. A same-session immediate check (minutes) is useful as an encoding check, but do not count it as evidence of retention.
2. Later reviews: use a model-based scheduler such as FSRS, targeting about 85 to 90% predicted recall. If there is no model, use a roughly doubling-to-tripling interval (1 d, 3 d, 7 d, 16 d, 35 d...). Expanding vs uniform matters little, while the number of successful spaced retrievals matters more.
3. Use the learner's goal date as a scheduling input. Treat the laboratory gap-to-horizon ratios as evidence about direction and scope when designing a scheduling comparison.
4. A "later check" meant to measure true retention should come at least 1 day, and preferably 1 week or more, after the last practice. It should use a new phrasing of the question so it tests the concept rather than recognition of the card.
5. Rule of thumb for a core idea: at least 3 successful retrievals spread across at least 3 separate days before calling it "rooted". This is a natural fit for a farmland growth metaphor.

### Gaps
- I could not verify the exact optimal-gap table values in Cepeda 2008 (e.g., the optimal gap in days for each retention interval) from primary text.
- Spacing evidence is dominated by verbal and fact materials. There is less evidence for complex skills, though Yang's treatment-duration effect is consistent with it.
- There is no strong evidence on the optimal schedule for conceptual understanding as opposed to item memory.

## 4. Known failure modes: illusions of fluency, learners preferring massed study, required retrieval success rate, difficulty set too high

### Takeaway
Learners systematically misjudge what works. They prefer massing and blocking even after these demonstrably hurt their own performance. In-session performance is a poor index of durable learning. Retrieval must either succeed reasonably often or be followed by feedback: without feedback, at ≤50% initial success the testing effect is zero. With feedback, harder retrieval produces bigger gains. So "desirable" difficulty requires a feedback safety net and an achievable success rate.

### Cited Findings
- Kornell & Bjork (2008, *Psychological Science*), learning painters' styles:
  - Spacing/interleaving beat massing for induction.
  - More than 80% of participants rated massing as equal to or more effective than spacing, but only 15% actually performed better with massing.
  - Participants kept this belief even after their own test showed the opposite.
  - The finding has been replicated, including in a web sample and by Vlach et al. 2008, Kornell et al. 2010 and Kang & Pashler 2012.
  - Source: [Kornell & Bjork 2008 PDF](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Kornell_Bjork_2008_PsychScience.pdf); [PubMed](https://pubmed.ncbi.nlm.nih.gov/18578849/)
- Soderstrom & Bjork (2015, *Perspectives on Psychological Science*) separate learning from performance:
  - Performance during acquisition is often an unreliable index of long-term learning.
  - Some manipulations push learning and performance in opposite directions.
  - The conditions producing the most errors during acquisition often produce the most learning.
  - Source: [PubMed 25910388](https://pubmed.ncbi.nlm.nih.gov/25910388/)
- Bjork & Bjork's distinction: storage strength (how well something is learned) vs retrieval strength (how accessible it is now). — [Bjork lab, Bjork 1999](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Bjork_1999.pdf); also summarized in [Soderstrom & Bjork 2015](https://pubmed.ncbi.nlm.nih.gov/25910388/)
- Retrieval success threshold (Rowland 2014):
  - Without feedback: initial success ≤50% gave g = 0.03 [−0.21, 0.27], null; 51 to 75% gave g = 0.29; above 75% gave g = 0.56.
  - With feedback: low (<50%) initial success gave g = 0.99, moderate g = 0.68, high (>75%) g = 0.40. This supports retrieval-effort theories, but the data set is constrained.
  - Source: [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Pan & Rickard 2018: higher initial test accuracy predicts more transfer, roughly Δd 0.25 across the range. At low accuracy with no other supports, the predicted transfer is null or negative. — [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Interleaving can backfire: for word materials, blocking beat interleaving (g = −0.39). The benefit also mostly disappears when interleaved items are temporally spaced (g = 0.22, not significant). — [Brunmair & Richter 2019](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf)
- Scheduler-level failure modes:
  - FSRS's own documentation: workload is U-shaped in desired retention. Very high targets mean many reviews; very low targets mean much relearning. The optimum minimizes workload per unit of knowledge and is user-specific. — [FSRS wiki: The optimal retention](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention)
  - Anki users report more reviews after switching to FSRS when their target retention was set higher than their old SM-2 retention. Fewer reviews only holds at matched retention. — [Anki forum](https://forums.ankiweb.net/t/fsrs-increased-reviews/47233)
- Duolingo's HLR rollout produced user complaints that certain words "decay rapidly regardless of how often they practiced". The cause was overfit lexeme features with large negative weights, an example of model error creating frustration. — [Settles & Meeder 2016](https://aclanthology.org/P16-1174.pdf)

### Inferences
Design parameters:
1. Aim for about 70 to 90% retrieval success in practice. Below about 50% success, the effort must be paired with immediate corrective or explanatory feedback, or it is wasted.
2. Always show feedback, including after correct answers (confidence calibration).
3. Do not let learners choose massed or blocked practice by default. Explain why sessions feel harder: a calm "harder now, stronger later" framing fits the farmland metaphor, such as roots growing underground.
4. Do not treat in-session accuracy as mastery. Mastery signals should come only from delayed retrieval, at least 1 day later.
5. Add guardrails against items that are too hard. If the learner fails the same concept twice in a row, step down to scaffolded or cued prompts, or re-teach, rather than keep testing.
6. Avoid "retention debt" spirals. Let users choose their target retention, and show the workload trade-off honestly.

### Gaps
- No good evidence was found on the exact success rate that maximizes learning per minute in apps. The often-cited "85% rule" (Wilson et al. 2019) comes from machine-learning theory and was not verified here.
- Evidence on motivation and attrition costs of desirable difficulties in voluntary apps (as opposed to required classes) is sparse.

## 5. How well do FSRS, Duolingo HLR and Anki/SM-2 schedulers predict recall? Are there open benchmarks?

### Takeaway
The open srs-benchmark (Anki data, about 10k users and about 350 to 520 million evaluated reviews) shows:
- FSRS-6 and FSRS-7 clearly beat HLR, ACT-R, Ebisu and a constant baseline at predicting recall: log loss about 0.34 vs 0.39 for the baseline, AUC about 0.70 to 0.72.
- Neural sequence models (GRU, LSTM, RWKV) beat FSRS.
- A trivial "moving average of the user's recent success" nearly matches FSRS-7, which shows that discrimination is only moderate.

Prediction quality is not learning outcome. I found no randomized trial showing that FSRS produces better long-term learning than SM-2. Duolingo's HLR A/B tests measured engagement, not learning.

### Cited Findings
- srs-benchmark design:
  - Data from 10k Anki users, about 727M reviews in total. The table without same-day reviews uses 9,999 collections and 349,923,850 evaluated reviews.
  - Train/test split by time (TimeSeriesSplit).
  - Metrics: log loss (calibration), RMSE(bins) (calibration within interval × review count × lapse bins) and AUC (discrimination).
  - Source: [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- Results without same-day reviews (log loss / RMSE(bins) / AUC; lower log loss and RMSE are better, higher AUC is better):

  | Model | Parameters | Log loss | RMSE(bins) | AUC |
  |---|---|---|---|---|
  | RWKV-Instant | 2.76M | 0.2773 | 0.0250 | 0.833 |
  | GRU | 503 | 0.3328 | 0.0549 | 0.732 |
  | LSTM | 8,869 | 0.3332 | 0.0538 | 0.733 |
  | MOVING-AVG | 0 | 0.3369 | 0.0592 | 0.700 |
  | FSRS-7 | 34 | 0.3401 | 0.0634 | 0.717 |
  | FSRS-6 | 21 | 0.3460 | 0.0653 | 0.703 |
  | FSRS-5 | 19 | 0.3561 | 0.0742 | 0.701 |
  | FSRS-7 with default parameters, no per-user fit | 34 | 0.3620 | 0.0910 | 0.703 |
  | DASH | 9 | 0.3682 | 0.0838 | 0.631 |
  | AVG (constant baseline) | 0 | 0.3945 | 0.1034 | 0.500 |
  | ACT-R | 5 | 0.4033 | 0.1074 | 0.523 |
  | FSRS v3 | 13 | 0.4364 | 0.1097 | 0.661 |
  | HLR | 3 | 0.4694 | 0.1275 | 0.637 |
  | Ebisu v2 | 0 | 0.4989 | 0.1627 | 0.605 |

  Source: [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- Benchmark caveats stated in the README:
  - Input features differ across models (some use answer time or same-day reviews), so the comparison is not feature-matched.
  - RWKV may output unintuitive predictions, such as recall rising over time.
  - A deliberately exploitative model (RMSE-BINS-EXPLOIT) gets the best RMSE(bins) with log loss above 4, so the RMSE(bins) metric can be gamed.
  - The benchmark is maintained by the FSRS developers, the open-spaced-repetition organization, so it is a self-benchmark with a conflict of interest, though the code and data are open.
  - Source: [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark)
- SM-2 / Anki legacy: the current benchmark README lists SM-2 only in the run scripts, with no results row. A secondary blog claims default FSRS-6 beats SM-2 for 99.5% of users; that is unverified and the source is low quality. Anki 23.10+ no longer supports the old v2 (SM-2) scheduler. — [srs-benchmark](https://github.com/open-spaced-repetition/srs-benchmark); [dev.to blog (secondary, unverified)](https://dev.to/palachdigital_20fd679f5fe/why-fsrs-is-better-than-sm-2-2m17)
- FSRS desired retention:
  - The optimizer simulates day-by-day study using the user's own costs for review and relearning (seconds per Good/Again, rating probabilities). It uses Brent's method to minimize workload per unit of knowledge, where knowledge is the sum of recall probabilities.
  - The page's illustration: 31 min/day for 90% retention beats 30 min/day for 80%.
  - Source: [FSRS wiki](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention)
- Duolingo HLR (Settles & Meeder 2016, ACL), prediction results:
  - Model: p = 2^(−Δ/h), with log h a learned linear function of practice-history and lexeme features.
  - Data: 12.9M student-word traces.
  - MAE: HLR 0.128 vs Leitner 0.235, Pimsleur 0.445, logistic regression 0.211, constant baseline 0.175.
  - AUC: HLR 0.538 vs Leitner 0.542, so Leitner discriminates slightly better and all models are near chance. The low AUC is partly because mean recall was 0.859.
  - Source: [Settles & Meeder 2016](https://aclanthology.org/P16-1174.pdf)
- HLR user experiments:
  - HLR vs Leitner (six weeks, about 1M students): any-activity daily retention +0.3%, lessons +0.3%, practice −7.3% (significant).
  - HLR-lex vs HLR (two weeks, 3.3M students): any activity +12.0%, lessons +1.7%, practice +9.5%.
  - These outcomes are return-to-app engagement metrics, not tested retention.
  - Source: [Settles & Meeder 2016](https://aclanthology.org/P16-1174.pdf)
- Classroom evidence that model-based scheduling improves learned outcomes, not just predictions: Lindsey et al. 2014 found +16.5% over massed and +10% over generic spacing on a delayed cumulative exam. — [Lindsey et al. 2014](https://home.cs.colorado.edu/~mozer/Research/Selected%20Publications/reprints/LindseyShroyerPashlerMozer2014Published.pdf)

### Inferences
- For LearningTo, FSRS (open-source, about 21 to 34 parameters, with default parameters usable at cold start) is the pragmatic choice. Default-parameter FSRS-7 (log loss 0.362) is still much better than HLR (0.469) and the constant baseline (0.395). Per-user optimization adds a meaningful gain once enough review history exists.
- AUC of about 0.70 means the scheduler is only moderately good at knowing which specific item a person will forget. Treat predicted recall as noisy, and avoid over-precise UI such as "73.4% remembered".
- FSRS's model assumes the same card is re-reviewed. If AI generates a fresh sibling item each time, item difficulty varies between reviews, which adds noise to the memory model (see Q6).
- No public evidence shows that one scheduler beats another on delayed learning outcomes. A product claim like "our algorithm makes you learn X% more" would be unsupported.

### Gaps
- No RCT comparing FSRS vs SM-2 on delayed retention or learning per minute was found.
- No published current benchmark row for SM-2 was found.
- Ye et al.'s academic papers on FSRS and SSP-MMC (KDD 2022, IEEE TKDE 2023) were not retrieved this session.
- The benchmark covers Anki flashcard users only, a self-selected population with high retention. Generalization to AI-generated, varied items is untested.

## 6. What does this imply for an app where AI generates new practice items (sibling items vs re-testing the same item)?

### Takeaway
The evidence supports generating varied sibling questions on the same concept, as long as they ask for the same core idea (response congruency) and use elaborative or applied prompts. Rephrased classroom questions still benefit (g = 0.56). Pure "flip the card around" rearrangements and content that is never itself retrieved show little or no benefit. Track memory at the concept (knowledge-component) level, not per generated item. Keep a stable "anchor" prompt per core idea for measurement, and expect difficulty variance across AI items to add noise to the scheduler.

### Cited Findings
- Response congruency, meaning the same target answer or idea is retrieved at practice and at test, is the strongest moderator of transfer (+0.30 to 0.36 d). — [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Rephrased final questions still show a classroom testing effect: g = 0.558 [0.464, 0.651]. Consistent test formats beat inconsistent ones (0.531 vs 0.399). — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Stimulus-response rearrangement transfers poorly for non-paired-associate material (d = 0.063). Untested material seen during study gets d = 0.16, not significant, and a negative bias-adjusted estimate. — [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Elaborated retrieval practice (broad encoding, elaborative feedback) raises transfer, including to untested material (to about d = 0.37) and to application questions (to about d = 0.70). — [Pan & Rickard 2018](https://sc-pan.github.io/pdf/PR_2018.pdf)
- Repetition of retrieval helps in classrooms: once 0.444, twice 0.601, three or more 0.642. — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- Interleaving helps most with materials similar across categories and variable within them, and with immediately adjacent contrasts. It hurts with word lists. — [Brunmair & Richter 2019](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf)
- Multiple-choice and other recognition formats do produce learning in classrooms (MC g = 0.567; recognition ≈ recall 0.518 vs 0.520). Lab results instead favor recall formats on the final test (recognition about 0.29 to 0.36 vs cued/free recall 0.6 to 0.8). — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf); [Rowland 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- Testing vs other elaborative strategies such as concept mapping: only g = 0.095, not significant, in classrooms. — [Yang et al. 2021](https://gwern.net/docs/spacedrepetition/2021-yang.pdf)
- HLR lesson: per-item lexical features overfit and caused frustrating "rapid decay" for specific items. A simpler model using interaction features only (HLR-lex) improved engagement and solved cold start for new courses. — [Settles & Meeder 2016](https://aclanthology.org/P16-1174.pdf)

### Inferences
These are concrete design rules, inferred from the findings above rather than directly tested.

**Unit of scheduling**
- Schedule at the core-idea level.
- Each idea has a memory state (stability/difficulty à la FSRS) and a pool of AI-generated sibling prompts.

**Sibling vs same item**
- Use comparable unseen siblings for concept evidence. A reused anchor can diagnose recall of that specific item separately. A calibrated benchmark prompt can be shared across learners while each learner sees it for the first time.
- Use prompts that require the same core idea in a fresh example, and measure application, explanation, or error diagnosis as separate outcomes when they change the demand.
- Avoid generating mere reversals of the original card.

**Item quality gate**
- Each generated sibling should be checked by the model, or by a second pass, to confirm that it targets the same idea (congruency) and is of similar difficulty.
- Log the item ID so that per-item difficulty can later be estimated (IRT-style) and separated from memory decay.

**Elaboration**
- Feedback after every attempt should give the correct answer plus a 1 to 2 sentence explanation that links the idea to its neighbours on the learner's mind map.
- Occasionally ask the learner to rebuild a branch of their map from memory. This turns mapping into retrieval and combines the two techniques that tie in classroom data.

**Difficulty targeting**
- Use harder variants to assess application after there is evidence of recall on well-calibrated tasks. The transition threshold requires validation.
- Fall back to cued or easier variants after a failure, keeping success at about 70 to 90%.

**Interleaving**
- Within a session, mix ideas that are easily confused, such as similar concepts or problem types from the same skill, and place contrasting items back to back.
- Keep unrelated vocabulary-style items blocked or simply spaced.

**Checks and claims**
- Retention dashboards should show delayed, unaided results on unseen comparable items and state the observed gap. Display reuse of an anchor as evidence about that anchor.
- Do not claim specific learning gains from the scheduler. The supported claims are:
  - classroom quizzing averaged about half a standard deviation across mixed comparisons, with gains depending on the comparator;
  - effects shrink for complex skills, untested content and adult continuing-education settings.

### Gaps
- The effect of using AI-generated siblings in this product needs direct testing. Use delayed unseen-sibling success as the primary outcome for concept recall.
- How sibling-item difficulty variance affects FSRS calibration is untested publicly. One mitigation is to model item difficulty separately, as DASH-style or IRT models do.
- Evidence on retrieval practice for physical, motor and creative skills, which an "any skill" app will face, was not covered by the retrieved meta-analyses.
