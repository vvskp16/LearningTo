# Science grounding for the adaptive learning chat

**Dossier** · searched 21 December 2026 · review by December 2027 or when pilot results arrive

## At a glance

- **Verdict.** Build the conversation around problems the learner attempts. The evidence supports help tied to a step they are on, more than talk for its own sake.
- **Fading help.** Adapting help to recent work has limited, mixed support. "Two in a row" is a pilot default that no trial we found has tested.
- **Checks.** Folding earlier explanations away keeps an unaided check honest. Whether hiding them improves memory is unsettled.
- **Riskiest assumption.** That adaptive help plus chat raises delayed, unaided recall and not only success in the session. No trial found tests that whole package with self-directed adults.
- **Read depth.** Each source says whether parts of the full text [F], the abstract [A] or only a secondary summary [S] was read. Several 2026 trials are working papers or preprints.

## Decision

How should a chat teach one concept: what it says, when it steps back, how a learner answers, who sets the level of help, and what happens to the conversation during a check?

Grades follow the [register's scale](README.md#grades).

## 1. Conversation around problems

| Claim | Grade | Evidence |
| --- | --- | --- |
| Feedback on the step a learner is on beats no tutoring | B | [VanLehn 2011](https://eric.ed.gov/?id=EJ946764) [A]: step-level tutoring systems 0.76, human tutors 0.79; answer-only systems about 0.31 [S]. Delay not established |
| Conversation adds learning beyond the same content as text | C, mixed | Against: [VanLehn and others 2007](https://digitalcommons.memphis.edu/facpubs/8960) [S]. For: [LearnLM with Eedi 2025](https://arxiv.org/pdf/2512.23633) [F], 66.2% against 56.2% on the next unit's first question; 165 UK pupils, supervised by people, run by the vendors |
| An AI tutor alone raises later unaided results | C, mixed | [Oreopoulos and others 2026](https://edworkingpapers.com/sites/default/files/ai26-1552.pdf) [F]: over 6,000 middle-schoolers, about zero without a mastery workflow, 40.2% against 37.0% within one (p = .065). [Contractor and Reyes 2026](https://arxiv.org/pdf/2607.08849) [F]: 211 undergraduates, 0.28 SD at once, 0.21 SD at one week (p = .068). [Li 2026](https://www.mdpi.com/2073-431X/15/11/827) [A]: assisted practice d = −0.31 at three weeks, not confirmed by randomization tests |

**Rule.** The coach speaks at the point of error, about the learner's own step, and every explanation leads back to an attempt.

**Don't claim** "Talking with the coach helps you remember more."

## 2. Fading help

| Claim | Grade | Evidence |
| --- | --- | --- |
| Adaptive fading beats a fixed sequence | C, mixed | For: [Salden and others 2010](https://link.springer.com/doi/10.1007/s11251-009-9107-8) [S]. Against: [Belland and others 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5347356/) [F], 144 studies, no difference. [Chung and others 2026](https://arxiv.org/pdf/2608.16907) [F]: adaptive sequencing +0.15 SD on an unaided final, 770 high-schoolers |
| A higher mastery bar reduces forgetting | C | [Matayoshi and others 2025](https://jedm.educationaldatamining.org/index.php/JEDM/article/download/900/253) [F], vendor authors |
| A short streak shows durable learning | X | Oreopoulos and others 2026 [F]: asking for three in a row raised streaks, not one-week scores |
| Two in a row is the right number | D | No test found |

**Rule.** After an example, one clean solve moves to working alone. From a started problem, two clean solves in a row do. Two misses in a row add one level of help. Asking for help resets the run and moves nothing. Only a later, unseen, unaided check counts as evidence.

**Don't claim** "mastered", "optimal difficulty" or "adapting improves memory".

## 3. Typed or chosen answers

| Claim | Grade | Evidence |
| --- | --- | --- |
| Both formats help when feedback follows | B | [McDermott and others 2014](https://doi.org/10.1037/xap0000004) [A] |
| Typed answers beat multiple choice | C, conditional | For: [Greving and Richter 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6288371/) [A], N = 92. Against: [Smith and Karpicke 2014](https://learninglab.psych.purdue.edu/downloads/2014/2014_Smith_Karpicke_Memory.pdf) [A], N = 372 |

**Rule.** Typing is an equal way to answer in practice. The choices stay visible, so a typed answer is not free recall. Checks stay multiple choice for now so results remain comparable. Typed checks are an open follow-up.

**Don't claim** "Typing beats multiple choice."

## 4. Who sets the help

| Claim | Grade | Evidence |
| --- | --- | --- |
| Learner control raises achievement in general | X | [Karich and others 2014](https://doi.org/10.3102/0034654314526064) [A], 18 studies, g = 0.05 |
| Dropping items yourself can cost recall | C | [Kornell and Bjork 2008](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Kornell_Bjork_2008_Memory.pdf) [A] |
| Coaching people to ask for help improves learning | C, against | [Aleven and others 2016](https://typeset.io/pdf/help-helps-but-only-so-much-research-on-help-seeking-with-3nwq0kjvus.pdf) [F] |
| On-demand AI help suits everyone | C, against | [Physics trial 2025](https://arxiv.org/pdf/2505.08672) [A]: high achievers d = .378, low achievers' autonomy fell |
| Showing learners their own record helps | C | [Long and Aleven 2016](https://link.springer.com/doi/10.1007/s11257-016-9186-6) [S] |

**Rule.** The app proposes a level, gives a one-line reason, and one tap overrides it. We offer control because adults should steer their own learning, not because it is shown to teach more. A choice is stored as a preference, never as evidence of skill.

**Don't claim** "Choosing your level helps you learn more" or "We know your level."

## 5. Checks inside a conversation

- An explanation in view means the answer is not unaided. This is an argument about what a result can show, so it has no effect grade.
- Hiding material to improve retention is **C, mixed**. Against: [Wenzel and others 2022](https://doi.org/10.1002/acp.3943) [A]. For: [Rummer and others 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6428738/) [A].

**Rule.** Fold the conversation away, say why, and bring it back afterwards. Practising or taking help after leaving a check voids it.

**Don't claim** "Hiding notes makes you remember more."

## What we don't know

- No trial found compares a delayed LLM chat with the same explanation as static text in peer-reviewed work.
- No test found of the two-success rule, or of hiding earlier turns in a thread.
- Full texts not opened: Salden, VanLehn 2007 and 2011, Long and Aleven, Karich, and the format meta-analyses.

## How to validate in LearningTo

1. Record help level, run, overrides and one unseen check with help hidden at 1 and 7 days. See whether a run predicts passing.
2. Then assign adaptive or fixed help at random by concept within each learner. Compare recall at 7 days.
3. Test chat separately against the same explanation as static text.

Drop the adaptive rule if it raises success in the session and not delayed recall. The API stores each attempt with the help used, and the current help setting. It does not yet keep a history of overrides, and the comparison is not built.

[Coaching evidence](2026-12-learner-centered-coaching.md) · [Learn chat design](../design/2026-12-learn-chat.md)
