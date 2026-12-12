# Mind mapping, concept mapping, schemas/expertise, generative learning and deliberate practice: evidence and design implications for LearningTo

## At a glance

- **Maps.** Have learners retrieve and construct meaningful relations, then check the links against a reference.
- **Expertise.** Give novices worked examples and fade them as performance becomes independent.
- **Practice.** Use a specific goal, informative feedback, and a fresh attempt. Claims about practice explaining expertise remain contested.
- **Sequencing.** Use prerequisite graphs to guide practice and validate generated relationships before relying on them.

Scope note: These notes are for "LearningTo", an app for learning any skill. Learners grow a visual map of the skill over time (a calm farmland metaphor), and a live AI writes practice. Research done December 2026. Claims carry inline sources. Items I recall from training but could not verify this session are kept in the Gaps sections and are not used as findings.

---

## 1. What do meta-analyses report for concept mapping and mind mapping? Effect sizes and moderators

### Takeaway
Concept mapping has a real, moderate, well-replicated benefit. Schroeder et al. (2018) pooled 142 effects and found g = 0.58. Building a map (g = 0.72) beat studying a provided map (g = 0.43). Heterogeneity is high, and the comparison condition matters a lot. Mind-mapping evidence (Buzan-style radial maps) is much thinner and lower quality. Large pooled numbers such as d ≈ 1.06 come from small, weak-design syntheses. Popular claims like "mind maps boost memory 10–15%" trace back to one small study with a confidence interval that crosses zero.

### Cited Findings
**Concept mapping meta-analyses**
- Nesbit & Adesope (2006), *Review of Educational Research* 76, 413–448: 67 standardized mean-difference effect sizes from 55 studies (N = 5,818). "Mean effect sizes varied from small to large depending on how concept maps were used and on the type of comparison treatment." Significant heterogeneity in most subsets. — [Nesbit & Adesope 2006 (author page)](https://www.sfu.ca/~jcnesbit/research/nesbitadesope2006.htm)
- Schroeder, Nesbit, Anguiano & Adesope (2018), *Educational Psychology Review* 30, 431–455: 142 independent effect sizes (n = 11,814). Random-effects overall g = 0.58 (p < .001). Creating concept maps g = 0.72 vs. studying concept maps g = 0.43, each against its own comparison condition. — [Schroeder et al. 2018 (SFU Summit)](https://summit.sfu.ca/item/17789); [Springer DOI](https://link.springer.com/doi/10.1007/s10648-017-9403-9)
- Anastasiou et al. (2024), *Educational Psychology Review*: concept mapping in K-12 science. 58 effect sizes, 55 studies, 5,364 students in Grades 3–12. Pooled g = 0.776 for overall science achievement. — [Springer 10.1007/s10648-024-09877-y](https://link.springer.com/doi/10.1007/s10648-024-09877-y) (abstract-level data via search; full text not accessed)

**Mind mapping (radial, Buzan-style) evidence**
- Farrand, Hussain & Hennessy (2002), *Medical Education*: 50 second- and third-year medical students. Both the mind-map and self-selected-technique groups improved on immediate factual recall relative to baseline. At one week, the mind-map group's factual knowledge was about 10 points higher after baseline adjustment, but the 95% CI ran from −1% to 22%, so the difference was not clearly significant. — [PubMed 12028392](https://pubmed.ncbi.nlm.nih.gov/12028392/); [PDF (gwern mirror)](https://www.Gwern.net/doc/psychology/spaced-repetition/2002-farrand.pdf)
- D'Antoni et al. (2010), *BMC Medical Education*: mind maps let medical students retrieve information in the short term and did not disadvantage them relative to standard note-taking students. This is a null-to-modest comparison, not a large advantage. — [D'Antoni et al. 2010](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC2949690/)
- Batdi (2015), mind-mapping meta-analysis in *The Anthropologist*: random-effects ES of 1.057 for achievement, 0.627 for attitude and 0.431 for retention. I saw it only through a Scribd copy; it is a small, older synthesis in a low-visibility journal. — [Scribd copy of Batdi 2015](https://www.scribd.com/document/578957727/batdi2015)
- A 2022 meta-analysis (*Asia Pacific Education Review*) of 21 studies comparing mind-map instruction with traditional teaching found that subject matter and educational level moderate effectiveness. — [Springer 10.1007/s12564-022-09746-9](https://www.doi.org/10.1007/s12564-022-09746-9)
- A 2025 review of randomized trials in medical education (*Advances in Health Sciences Education*) reported mixed evidence for mind and concept maps and noted few systematic reviews comparing the two. — [Springer 10.1007/s10459-025-10437-4](https://link.springer.com/article/10.1007/s10459-025-10437-4)

### Inferences
- The defensible claim is "constructing concept-map-like structures produces moderate learning gains (roughly g 0.4–0.7) compared with typical alternatives." The claim "mind maps boost memory 10–15%" is not defensible. The 10% figure appears to come from Farrand et al.'s non-significant one-week difference (CI −1 to 22) and has been over-generalized.
- Most comparisons pit mapping against weak controls (lecture, reading, discussion). Pooled ES therefore partly reflects "doing something active vs. passive". Against strong controls such as retrieval practice or other generative tasks, the margin shrinks (see Section 2).
- Concept maps use labelled links ("causes", "is a type of", "requires"). Mind maps use unlabelled radial associations. The evidence base is mostly for labelled concept or knowledge maps. If the product's map is meant to carry the evidence, the links should carry meaning (relationships), not just decoration.
- Effects are moderated by domain and learner level, and pooled estimates carry substantial heterogeneity. Expect a wide range of real-world outcomes, including null effects.

### Gaps
- I could not access Schroeder et al. (2018) full-text moderator tables, such as effects by comparison type, map type, training, grade level, and computer vs. paper. From memory, the paper reports that mapping beats lecture or discussion more than it beats other active strategies, and that effects are found across levels. This is unverified.
- Nesbit & Adesope (2006) subgroup numbers (studying maps vs. text, constructing vs. other activities, and low-verbal-ability learners possibly benefiting more) are unverified this session.
- I found no high-quality, recent (2020+) meta-analysis specific to radial mind maps in a top-tier journal. The Batdi result is weak evidence.
- Publication bias analyses for these meta-analyses were not checked.

---

## 2. Is constructing a map better than studying one? How does mapping compare with retrieval practice?

### Takeaway
Constructing a map beats studying a provided one (g 0.72 vs. 0.43). The famous finding that retrieval practice beats concept mapping (Karpicke & Blunt 2011) is real, but it is partly confounded: the retrieval group got extra memorization and a "recall as much as you can" instruction. A preregistered replication (Mayrhofer et al. 2023) found the advantage disappeared once the mapping group also got memorization time. The cleanest synthesis comes from Blunt & Karpicke's own 2014 work: closed-book mapping, built from memory, is itself retrieval practice and works as well as written free recall. The format (map vs. paragraph) matters less than whether the learner retrieves.

### Cited Findings
- Schroeder et al. (2018): creating maps g = 0.72 vs. studying maps g = 0.43. — [SFU Summit](https://summit.sfu.ca/item/17789)
- Karpicke & Blunt (2011), *Science* 331, 772–775, titled "Retrieval practice produces more learning than elaborative studying with concept mapping." The WWC quick review reported mean percent correct on the delayed test: retrieval practice 67%, study once 27%, repeated study 49%, concept mapping 45%. — [WWC study review](https://ies.ed.gov/ncee/wwc/Study/67306); [WWC Quick Review PDF](https://ies.ed.gov/ncee/wwc/Docs/QuickReview/rp_062811.pdf)
- Mintzes et al. published a *Science* comment criticizing the study. Karpicke & Blunt's reply argued that "there appears to be no evidence from randomized, controlled experiments that extensive training on concept mapping is necessary." It also defended the measures of meaningful learning and said it is questionable to assume students are highly familiar with retrieval practice. I could not retrieve the Mintzes et al. comment itself. — [Karpicke & Blunt 2011 Science response](https://learninglab.psych.purdue.edu/downloads/2011/2011_Karpicke_Blunt_ScienceResponse.pdf)
- Blunt & Karpicke (2014), *Journal of Educational Psychology* (doi 10.1037/a0035934), two experiments:
  - Exp. 1: students practiced retrieval by writing recalled ideas as paragraphs or by building a concept map from memory.
  - Exp. 2: format (paragraph vs. map) was crossed with presence or absence of the text.
  - On a final test one week later covering verbatim and inference questions, both retrieval formats beat additional studying, and the two retrieval formats did not differ.
  - Authors: "the critical factor in retrieval-based learning is requiring students to think back to and recall material, while the format... did not much matter."
  - Retrieval groups produced less material during learning, yet performed better later.
  - "concept mapping can indeed serve as an effective task when it is implemented as a retrieval-based learning activity."
  — [Blunt & Karpicke 2014 PDF](https://andymatuschak.org/prompts/Blunt2014.pdf)
- O'Day & Karpicke (2021), *Journal of Educational Psychology* 113, 986–997: combining concept mapping with free-recall retrieval practice "failed to produce any benefit beyond retrieval practice alone." — [O'Day & Karpicke 2021 PDF](https://learninglab.psych.purdue.edu/downloads/2021/2021_ODay_Karpicke_JEDP.pdf)
- Mayrhofer, Kuhbandner & Frischholz (2023), *Frontiers in Psychology*, a preregistered replication with 230 analyzed participants and a one-week test:
  - Verbatim questions: retrieval practice (with extra memorization plus the "recall as much as possible" instruction) beat plain concept mapping (0.73 vs. 0.59, p < .001), which replicates Karpicke & Blunt.
  - It did not beat concept mapping with extra memorization (0.73 vs. 0.70, p = .854).
  - Inference questions: retrieval practice was descriptively lowest. Collapsed across mapping conditions, d = 0.36 favoring mapping, but the authors call this tentative because it rests on only two inference items.
  - Retrieval-practice participants predicted lower future recall: they felt less fluent even though they performed as well.
  - Authors call the original advantage "a methodological artifact" of the extra memorization time. They note the original had about 20 participants per condition, and that O'Day & Karpicke (2021) used the same methodology with the same confounds.
  — [Mayrhofer et al. 2023](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1258359/full)
- Lechuga and colleagues (2024, *Frontiers in Education*) examined whether coupling concept mapping with retrieval practice may be particularly effective for long-term learning. — [Frontiers in Education 2024](https://www.frontiersin.org/articles/10.3389/feduc.2024.1287744/full) (seen via search only)

### Inferences
- For LearningTo, the strongest design is a map that learners rebuild from memory, not one they only look at. An "open-book" map-editing mode is elaborative study with moderate value. A "closed-book" mode, where learners redraw or extend a region of the map before seeing the stored version, is retrieval practice with established benefits. The comparison then becomes feedback.
- The debate ends roughly as follows: retrieval is the active ingredient, a map is a legitimate retrieval format, and the "retrieval beats mapping" framing overstated things. Building retrieval into mapping captures both benefits.
- The judgments-of-learning finding matters for UX. Retrieval-based activities feel harder and less productive to learners. The app should tell learners up front that "harder now = better later", and should not optimize for in-session feelings of fluency.
- Because format does not much matter (Blunt & Karpicke 2014), the app does not need to force map-drawing for every recall. Quick verbal or typed recall ("name the three ideas under this branch") gives equivalent retrieval benefit at lower friction. The map can then serve as the scaffold and visual record.

### Gaps
- The text of the Mintzes et al. (2011) Science comment was not retrieved. Its specific arguments (likely: students lacked concept-mapping training, and the test did not measure meaningful or relational learning) are inferred from the reply only.
- Lechuga et al. (2024) results were not read in full.
- I found no studies on retrieval-based mapping for procedural or motor skills. All of this research uses short expository science texts with about one-week retention intervals. Generalizing to "any skill" over months is an extrapolation.

---

## 3. Generative learning strategies (Fiorella & Mayer): drawing, self-explanation, teaching, mapping

### Takeaway
Fiorella & Mayer (2016) identify eight generative strategies: summarizing, mapping, drawing, imagining, self-testing, self-explaining, teaching and enacting. Each beats controls in most experiments, with typical median effects around d 0.4–0.6, and each has boundary conditions. Benefits are best established for university students and weaker for younger learners. Product quality matters: a poor map or drawing gives less benefit.

### Cited Findings
- Fiorella & Mayer (2016), "Eight Ways to Promote Generative Learning," *Educational Psychology Review* 28(4), 717–741. It describes each of the eight strategies, reviews exemplary studies, and discusses boundary conditions and implementation. — [Springer DOI](https://link.springer.com/doi/10.1007/s10648-015-9348-9)
- Per a secondary source on Fiorella & Mayer (2015): summarizing beat controls in 26 of 30 experiments (median d = 0.50), and drawing beat controls in 26 of 28 (median d = 0.40). — [UMPI CTL summary](https://www.umpi.edu/ctl/?p=5173) (secondary; via search)
- Self-explanation: the Bisra et al. (2018) meta-analysis reported an average g = 0.55 across 69 comparisons for prompting learners to self-explain. Cited in Fiorella-group work. — [Springer s10648-023-09769-7](https://link.springer.com/article/10.1007/s10648-023-09769-7) (via search snippet)
- Brod (2021), *Educational Psychology Review*: all six generative strategies reviewed are effective for university students, but evidence is mixed for younger students. Most earlier studies used university students. — [Brod 2021](https://link.springer.com/article/10.1007/s10648-020-09571-9)
- Lawson & Mayer (2024) identified boundary conditions: summarizing helped in online multimedia learning but drawing did not. — [Frontiers 2024](https://frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1452385/pdf) (via search snippet)
- Barbieri et al. (2023) worked-examples meta-analysis: adding self-explanation prompts to worked examples produced a negative moderating effect compared with worked examples without prompts in math. This shows generative prompts are not universally additive. — [Barbieri et al. 2023](https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf)

### Inferences
- Use more than one generative mode. Over time a skill map can host short self-explanations on links ("why does A lead to B?"), "teach it back" prompts (explain this branch to a beginner), and quick sketches. The evidence supports each modestly. None is a magic bullet.
- An AI can check and give feedback on the quality of learner-generated products: missing links, wrong relationships, vague explanations. This addresses the main boundary condition, because low-quality generative products yield smaller gains.
- Generative tasks add load. For true novices, especially in well-structured procedural domains, worked examples may beat generative prompts (see Section 5). Generative prompts should therefore scale with learner knowledge.

### Gaps
- I could not verify the exact median effect sizes and win counts for mapping, imagining, self-testing, self-explaining, teaching and enacting from Fiorella & Mayer (2015/2016). The full text was paywalled. I recall teaching and self-testing near the top, but this is unverified.
- The Fiorella & Zhang (2018) drawing meta-analysis numbers were not retrieved.

---

## 4. Knowledge structure, schemas and expertise

### Takeaway
A robust, classic finding is that experts organize knowledge around deep principles, while novices organize it around surface features. Expertise is partly a matter of how knowledge is connected, not just how much is stored. This is the strongest theoretical argument for a skill map. But there is little direct evidence that drawing a map causes expert-like organization, beyond the mapping effects in Section 1.

### Cited Findings
- Chi, Feltovich & Glaser (1981), *Cognitive Science*, "Categorization and Representation of Physics Problems by Experts and Novices":
  - Novices sorted mechanics problems by surface features (inclined planes in one pile, pulleys in another).
  - Experts (physics graduate students) sorted by underlying principles such as conservation of energy.
  - Novice category descriptions were "mostly objects and other surface characteristics", while expert descriptions "all involve laws of physics."
  - Later work found advanced novices show a mix of deep and surface categorization.
  - Sources disagree on volume 5 vs. 6, pp. 121–152.
  — [DTIC tech report (Chi et al.)](https://apps.dtic.mil/sti/pdfs/ADA100138.pdf); [arXiv replication: Assessing expertise using categorization task](https://arxiv.org/pdf/1602.08781); [CMU Eberly Center summary](https://cmu.edu/teaching/solveproblem/strat-cantapply/cantapply-02.html)
- Cognitive load theory explains the expertise reversal effect by experts having schemas in long-term memory that make novice-oriented guidance redundant (see Section 5). — [Expertise reversal effect overview](https://en.wikipedia.org/wiki/Expertise_reversal_effect); [Kalyuga 2007 Educ Psych Review](https://www.doi.org/10.1007/S10648-007-9054-3)

### Inferences
- Design implication: the map's top-level organization should push toward principles ("why this works") rather than surface categories ("tools", "videos", "chapter 3"). Prompts like "which two plots share the same underlying principle?" mirror the Chi et al. categorization task and can double as a diagnostic of growing expertise.
- How a learner's map evolves (more cross-links, principle-level clusters) can be a gentle visible proxy for growing expertise. It is a proxy, not a validated measure.
- For motor and perceptual skills (instrument, sport, drawing), the "knowledge structure" story is less central than practice with feedback. The map should represent sub-skills and practice routines, not only declarative concepts.

### Gaps
- I did not retrieve Chase & Simon (1973) chess chunking or more recent work on knowledge-structure measures (e.g., Pathfinder networks) correlating with expertise.
- I found no evidence that learner-built skill maps in an app measurably change knowledge organization toward expert-like structure. This is an open, testable product hypothesis.

---

## 5. Worked examples, expertise reversal and fading: implications for a help ladder

### Takeaway
Worked examples reliably help novices: in math g ≈ 0.48 (Barbieri et al. 2023). This guidance becomes redundant or harmful as expertise grows (expertise reversal). Gradually fading worked steps, especially adaptively based on learner performance, smooths the move from examples to independent problem solving. A help ladder should run from full example, to partial example, to hint, to independent practice, and should withdraw help as competence rises.

### Cited Findings
- Barbieri, Miller-Cotto, Clerjuste & Chawla (2023), *Educational Psychology Review* 35:11, robust variance estimation:
  - Worked examples on math performance: g = 0.48 (p = .01), medium.
  - Correct-only examples outperformed incorrect-only or mixed correct and incorrect examples.
  - Adding self-explanation prompts yielded a negative moderating effect.
  - The effect held whether examples were used for initial acquisition or practice.
  - Most of the 43 studies were middle and high school algebra or geometry.
  - An earlier poster reported 185 ES ranging from −1.80 to 4.66, with I² = 94.46%: very heterogeneous.
  — [Barbieri et al. 2023 PDF](https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf); [UDel poster](https://www.cehd.udel.edu/wp-content/uploads/2022/02/Worked-Examples-Meta-Poster_022722_SC.pdf)
- Expertise reversal: worked examples lose effectiveness as expertise increases. This is explained by cognitive load theory (Kalyuga, Ayres, Chandler & Sweller 2003, *Educational Psychologist* 38). — [Expertise reversal effect](https://en.wikipedia.org/wiki/Expertise_reversal_effect); [Kalyuga 2007](https://www.doi.org/10.1007/S10648-007-9054-3)
- Fading:
  - Renkl, Atkinson & Große (2004), *Instructional Science*, analyze how fading worked solution steps works from a cognitive load perspective.
  - Atkinson, Renkl & Merrill (2003) found that combining fading with self-explanation prompting fosters learning.
  — [Worked-example effect overview](https://en.wikipedia.org/wiki/Worked-example_effect)
- Salden, Aleven, Schwonke & Renkl (2010), *Instructional Science*: in tutored problem solving (Cognitive Tutor), both experiments favored adaptive fading over fixed fading over pure problem solving. — [Salden et al. 2010](https://link.springer.com/doi/10.1007/s11251-009-9107-8)
- Wittwer & Renkl (2010) meta-analysis on instructional explanations in example-based learning: the benefit of adding instructional explanations to examples is minimal. — [Springer 10.1007/s10648-010-9136-5](https://link.springer.com/doi/10.1007/s10648-010-9136-5)
- Caveat: most expertise-reversal work is in well-structured domains such as math and mechanics. Effects may differ in ill-structured domains (e.g., legal cases). — [Expertise reversal effect](https://en.wikipedia.org/wiki/Expertise_reversal_effect)

### Inferences (help-ladder design)
- Suggested ladder for AI-written practice:
  - Rung 0: full worked example with the reasoning shown.
  - Rung 1: faded example with the last step missing.
  - Rung 2: earlier steps faded.
  - Rung 3: strategic hint only.
  - Rung 4: independent problem.
  - Rung 5: interleaved or transfer problem.
- Move learners down the ladder (less help) adaptively from performance, per Salden et al.
- Default to correct examples for novices. Introduce "spot the error" examples only once the correct schema exists, since incorrect or mixed examples did worse on average in Barbieri et al.
- Be careful layering self-explanation prompts on every example. They can add load and reduce gains for novices. Reserve them for faded steps or for learners showing partial mastery.
- Help should be learner-pullable but not the default for experienced learners. Expertise reversal means unrequested full solutions can hurt advanced learners. Map nodes ("plots") that are well-established should offer only problems, with examples hidden behind a request.
- Per Wittwer & Renkl, long AI-generated explanations attached to examples may add little. Keep explanations short and targeted, and prefer prompting the learner.

### Gaps
- I did not verify the size of the expertise-reversal effect in meta-analytic terms, or fading-specific effect sizes.
- There is little evidence on worked examples for motor or creative skills (e.g., drawing, music). The equivalent there is likely demonstration or modeling followed by guided practice, which is a different literature.

---

## 6. Deliberate practice: Ericsson's claims vs. Macnamara et al., variance explained, and which elements are supported

### Takeaway
Practice matters, but Ericsson's strong claim that deliberate practice largely explains individual differences in expert performance has not held up. Macnamara et al. (2014) found deliberate practice explains about 26% of variance in games, 21% in music, 18% in sports, 4% in education and under 1% in professions. Among elite athletes it explains only about 1%. A preregistered replication of the 1993 violinist study found 26% of variance explained, versus 48% originally, and no difference between "best" and "good" violinists in accumulated practice. Ericsson & Harwell (2019) argue for a narrower definition and estimate 29% raw, or about 61% after a reliability correction that depends on assumptions. The debate is largely about definitions and measurement. Both camps accept that practice with clear goals, feedback and refinement improves performance; they disagree on how much of the variance between people it explains.

### Cited Findings
- Macnamara, Hambrick & Oswald (2014), *Psychological Science*, the first formal meta-analysis (157 effect sizes, N > 11,000): deliberate practice explained 26% of performance variance in games, 21% in music, 18% in sports, 4% in education and under 1% in professions. Conclusion: deliberate practice is important but "not as important as has been argued." — [PubMed 24986855](https://pubmed.ncbi.nlm.nih.gov/24986855/); [author PDF](https://www.psychologie.uzh.ch/dam/jcr:658d39fe-2f4b-467f-9ae2-ffeb25caf2b6/McNamara.PsychSci.25.2014.pdf)
- Platz et al. (2014), a music-specific meta-analysis, found a corrected correlation of about 0.61 between deliberate practice and music achievement. Hambrick et al. replied that most variance is still explained by other factors. — [Platz et al. 2014, Frontiers](https://dx.doi.org/10.3389/fpsyg.2014.00751); [Hambrick et al. reply, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4101876)
- Macnamara, Moreau & Hambrick (2016), *Perspectives on Psychological Science*, sports: deliberate practice accounted for 18% of variance overall and only 1% among elite athletes. — [Macnamara et al. 2016 PDF](https://hhs.purdue.edu/skill-learning-and-performance-lab/wp-content/uploads/sites/43/2024/08/macnamara-et-al-2016-the-relationship-between-deliberate-practice-and-performance-in-sports-a-meta-analysis.pdf); [Case Western news release](https://case.edu/news/sports-practice-accounts-just-1-percent-performance-differences-among-elite-athletes); [BPS Research Digest](https://bps.org.uk/research-digest/10000-hours-debunked-again-elite-sport-amount-practice-does-not-explain-who)
- Macnamara & Maitra (2019), *Royal Society Open Science*, a double-blind replication of Ericsson, Krampe & Tesch-Römer (1993) with 39 violinists (13 per group):
  - Practice explained η² = 0.26 of variance in the replication vs. 0.48 in the original. The 26% is close to the 23% meta-analytic average for music.
  - Accumulated solo practice to age 18 did not differ between best and good violinists (8,224 h vs. 9,844 h, p = .364). The original found 7,410 vs. 5,301 h, p < .05.
  - The best violinists reported less weekly practice (22.69 vs. 30.65 h, p = .024).
  - Teacher-designed practice was rated less relevant than practice alone and explained no extra variance.
  - Conclusion: deliberate practice cannot account for why some elite performers reach higher levels than others.
  — [Macnamara & Maitra 2019 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6731745/); [PDF](https://hhs.purdue.edu/skill-learning-and-performance-lab/wp-content/uploads/sites/43/2024/08/macnamara-maitra-2019-the-role-of-deliberate-practice-in-expert-performance-revisiting-ericsson-krampe-tesch-romer.pdf)
- Ericsson & Harwell (2019), *Frontiers in Psychology*, rebuttal:
  - Defines deliberate practice by four criteria: individualized teacher-designed instruction, a goal the trainee can mentally represent, immediate feedback, and repeated revised attempts.
  - Distinguishes "purposeful practice" (solitary, no teacher) and "naive practice". Calls Macnamara's broader definition "structured practice".
  - Criticizes the inclusion of lecture hours, team training and self-reported study, and the use of grades or coach ratings as performance measures.
  - Reanalysis restricted to reproducible performance and solitary practice: r = 0.54 (95% CI 0.44–0.63), about 29% of variance (vs. 14% in Macnamara's corresponding estimate). After an attenuation correction assuming reliabilities of 0.6 (practice) and 0.8 (performance), about 61%.
  - Deliberate (r = 0.56) and purposeful (r = 0.51) practice did not differ significantly. Purposeful/deliberate practice correlated more strongly with performance than naive practice (r = 0.51 vs. 0.39), though the samples were dependent.
  - The 1993 paper states that subjects "should receive immediate informative feedback and knowledge of results."
  — [Ericsson & Harwell 2019 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6824411/)
- Burgoyne et al. (2019) on the impact of domain-specific experience (same research group as Macnamara). — [Burgoyne et al. 2019 PDF](https://hhs.purdue.edu/skill-learning-and-performance-lab/wp-content/uploads/sites/43/2024/08/Burgoyne-ImpactDomainSpecificExperience-2019.pdf) (not read in detail)

### Inferences
- What is well supported vs. contested:
  - Well supported: practice is necessary for skill, and practice that is goal-directed, gets feedback and revises attempts beats mindless repetition. Even Ericsson & Harwell's own data show purposeful/deliberate practice correlating more strongly than naive practice, and feedback-driven practice is well established in the broader skill-acquisition and retrieval literature.
  - Contested: the claims that practice hours largely explain who becomes an expert, that a teacher is essential, and that "10,000 hours" is meaningful.
  - Weakly evidenced: the specific benefit of teacher design over self-designed purposeful practice. Macnamara & Maitra found teacher-designed practice explained no extra variance, and Ericsson & Harwell found deliberate and purposeful practice did not differ.
- Implication for LearningTo, which is effectively purposeful practice with an AI in a coach-like role:
  - Each practice session should have one specific, representable goal ("today: clean chord transition G→C under 1s").
  - Give immediate, informative feedback.
  - Target the edge of current ability (success roughly most of the time, but not all).
  - Require revised re-attempts after feedback rather than moving on.
- Honest messaging: avoid "10,000 hours" or "anyone can become an expert with enough practice" copy. The calm farmland metaphor, where growth is slow and steady and depends on care plus conditions, fits the evidence better than "practice guarantees mastery". Practice reliably improves an individual relative to their own baseline. It does not erase individual differences, especially at elite levels.
- Variance explained between people is not the same as the causal effect of practice within a person. A learner's own improvement from practice can be large even if practice hours explain little of the spread among elite performers. This distinction should guide product claims.

### Gaps
- I did not verify a meta-analytic estimate isolating the "edge of ability" (challenge-point) element. Support comes from the broader desirable-difficulties and challenge-point literatures, which were not reviewed here.
- I could not access Macnamara's responses to Ericsson & Harwell (2019), or any later (2020–2026) updates to this debate.
- The variance numbers come from correlational designs. There are few RCTs of deliberate vs. naive practice at equal time in everyday adult skill learning.

---

## 7. Prerequisite structure and knowledge graphs in adaptive learning (KST/ALEKS, mastery learning, Bloom's 2-sigma)

### Takeaway
Knowledge space theory (Doignon & Falmagne 1985) formalizes skills as prerequisite structures, and ALEKS operationalizes it at large scale. But independent effectiveness evidence for ALEKS is thin and often vendor-authored, and I found no meta-analysis. Bloom's "2 sigma" for tutoring plus mastery learning is a widely repeated benchmark. VanLehn's (2011) review found human tutoring at d ≈ 0.79, not 2.0, and step-based ITS nearly as effective at about 0.76. Kulik & Fletcher (2015) found ITS effects shrink with stricter control conditions. Treat 2-sigma as an aspiration, not an expected effect.

### Cited Findings
- Knowledge space theory traces to Doignon & Falmagne's 1985 combinatorial and probabilistic model. Cosyn, Uzun, Doble & Matayoshi (2021, *Journal of Mathematical Psychology*) examine ALEKS assessment effectiveness; the authors work for ALEKS's parent company. — [McGraw Hill/ALEKS research PDF](https://www.mheducation.com/content/dam/mhe/research/prek-12/essa-tier-4/aleks-practical-perspective-knowledge-space-theory.pdf); [Knowledge space (overview)](https://Www.wikipedia.org/wiki/Knowledge_space)
- ALEKS reliability was studied on more than 700,000 math assessments (*Int. J. AI in Education*, 2019). Falmagne et al. tested predictive validity on 210,102 assessments. — [IJAIED 2019](https://link.springer.com/content/pdf/10.1007/s40593-019-00176-0.pdf); [NCME paper](https://www.stat.cmu.edu/~brian/NCME07/Validity_in_L_Spaces.pdf)
- Independent outcome evidence is limited: small controlled comparisons (e.g., 4 ALEKS vs. 4 traditional college algebra sections) and statements that ALEKS users performed "equally or better." — [ProQuest study record](https://www.proquest.com/docview/235830320); [core.ac.uk study](https://core.ac.uk/download/71423745.pdf)
- VanLehn (2011), *Educational Psychologist* 46(4), 197–221: human tutoring d = 0.79, "much lower" than Bloom's 2 sigma. Step-based ITS 0.76, nearly as effective as humans. Finer-grained interaction did not keep improving results (an "interaction plateau": human ≈ ITS > CAI > no tutoring). — [ERIC EJ946764](https://eric.ed.gov/?id=EJ946764); [VanLehn slides](https://quality.mit.edu/files/2012/01/Quality-Symposium-Kurt-VanLehn.pdf); [Penn ITS course notes](https://learninganalytics.upenn.edu/ryanbaker/ITS2020/topical-wk-1/its-8.html)
- Kulik & Fletcher (2015) meta-analysis of ITS: median test-score gain 0.66 SD. Effects were small once flawed or nonconventional control studies were excluded. — [Kulik & Fletcher via Springer](https://rd.springer.com/content/pdf/10.1007/s40593-015-0060-1.pdf) (via search snippet)

### Inferences
- A prerequisite graph is a sound backbone for the skill map. It lets the app unlock or "plant" nodes only when prerequisites are established (mastery gating), target practice at the frontier (the "outer fringe" in KST terms) and diagnose gaps efficiently. The theory is solid. The learning-outcome evidence for specific commercial implementations is modest.
- Expect realistic tutoring-like effects. A well-built step-based AI tutor might plausibly approach the ~0.4–0.8 SD range in well-structured domains. Avoid "2-sigma" marketing claims.
- For "any skill", an AI-generated prerequisite graph is a hypothesis, not a validated knowledge space. KST/ALEKS structures were built and refined with large response datasets. The app should let real learner performance revise the graph: if learners consistently fail node B after "mastering" A, the edge or the mastery criterion is wrong.
- The finding that the interaction plateau is reached at step-level feedback suggests that AI practice giving step-level feedback captures most of the available tutoring benefit. Ever-chattier AI dialogue may not add more.

### Gaps
- I could not verify the original Bloom (1984) data or specific critiques of the 2-sigma figure, such as small samples, short durations, researcher-made tests and the confounding of mastery learning with extra time. These are well known but not sourced here.
- I did not retrieve meta-analytic estimates for mastery learning (e.g., Kulik, Kulik & Bangert-Drowns 1990; Slavin's critiques). From memory the effect is around 0.5 SD, smaller on standardized tests. This is unverified.
- I found no independent meta-analysis of ALEKS or KST-based systems.

---

## Cross-cutting design implications for LearningTo, ranked by strength of evidence

1. **Make the map a retrieval surface, not just a display.** This is strong evidence: retrieval practice plus Blunt & Karpicke 2014. Periodically hide parts of the map ("fog over the far fields") and ask the learner to regrow them from memory, then compare with the stored version. Format flexibility is fine: typed or spoken recall works as well as drawing.
2. **Learners should construct and extend the map themselves, with AI as a quality checker.** Evidence is moderate (Schroeder et al. 2018, g 0.72 vs. 0.43). Prefer labelled relationships ("requires", "is an example of", "causes") over decorative radial branches. Flag missing or wrong links rather than auto-completing the map.
3. **Practice with a specific goal, immediate informative feedback, revised re-attempts and difficulty at the edge of ability.** These elements are moderate-to-strong as practice qualities. As claims about variance between individuals they are contested. Avoid "10,000 hours" and "practice explains expertise" claims.
4. **Run an adaptive help ladder** (worked example, faded example, hint, independent, transfer). Evidence is moderate (Barbieri g ≈ 0.48; expertise reversal; adaptive fading). Use correct examples first, withdraw help as mastery grows, keep explanations brief and do not stack self-explanation prompts on novices.
5. **Use a prerequisite graph for sequencing and mastery gating, and treat AI-generated graphs as revisable hypotheses.** Evidence is moderate in theory and weak to moderate for products. Do not promise 2-sigma.
6. **Push the map toward principle-level organization.** This is theory-strong (Chi et al. 1981) but evidence-light as an intervention. Prompt learners to connect nodes that share underlying principles.
7. **Calibrate learner expectations.** Retrieval and generative work feels harder and leads to lower predicted learning (Mayrhofer et al. 2023, judgments of learning). The calm, slow farming metaphor can frame effortful recall as "tilling", where growth is visible later.
8. **Honest claims to avoid:** "mind maps boost memory 10–15%" (one small study, CI crossing zero); "mind mapping effect size > 1" (weak meta-analysis); "retrieval practice beats concept mapping" stated without the confound caveat; "10,000-hour rule"; "2-sigma tutoring".
