---
name: science-grounding
description: Ground a LearningTo product or implementation decision in learning science before building it. Use when a feature rests on a claim about how people learn, remember, stay motivated or are helped by AI (e.g. "plants should wilt when reviews are missed", "let learners pick their learning style", "AI hints after the first wrong answer", "review after 1 day"), when someone asks "is this backed by science?", or before writing copy that makes a learning claim. Produces an evidence-graded dossier in docs/science/ with a design rule, what not to claim, and an in-product validation plan.
---

# Science grounding

## At a glance

- **Use when a decision depends on a learning claim.** Define the claim, population, stakes, and evidence that would change the decision.
- **Research both directions.** Trace claims to primary sources, grade them individually, and review the proposed alternative with the same standard.
- **Publish a decision dossier.** State the design rule, its limits, and an in-product validation plan. Update the project and science indexes.

A repeatable way to check a product decision against research, modelled on how the
Veritasium team researched "The Biggest Myth In Education" (2021), with that video's main
weakness fixed: it tested the myth hard but held its own recommended alternative to a lower
standard. Here every claim, including the one we recommend, gets the same rigour.

```
decision ─▶ testable claims ─▶ "what would change our mind" ─▶ tiered search (for AND against)
   ─▶ trace every number ─▶ grade A/B/C/D/X ─▶ true core vs overgeneralisation ─▶ why it feels true
   ─▶ same rigour for the alternative ─▶ design rule ─▶ validation plan ─▶ red-team ─▶ dossier
```

## Inputs

Ask for, or infer and state, before searching:

1. **Decision**: what we will build or change.
2. **Causal claim**: "Doing X for learners of type T improves outcome O compared with Y."
3. **Stakes**: cost of being wrong, and how reversible the decision is. Effort scales with stakes:
   a reversible UI tweak needs steps 1–6 and a short dossier; a core loop rule or a public claim
   needs all twelve steps.
4. **Population**: LearningTo's default is adults learning a self-chosen skill on their own,
   in short sessions, with live AI writing the practice.
5. **Outcome that counts**: delayed retention (at least a day later) or transfer to an unseen
   problem. Never satisfaction, time in app or accuracy during assisted practice alone.

## Steps

1. **Split the claim into testable parts.** Does the effect exist? Does it improve the outcome
   that counts? Is it moderated by learner type, prior knowledge or domain? For each, write the
   study design that would test it: an RCT with a delayed test for retention; a crossover
   interaction for any "personalise by trait" claim (Pashler et al. 2008); a dose-response
   design for spacing.
2. **Write down beforehand what would change our mind**: the expected effect size, and the
   evidence that would make us drop, shrink or scale the feature.
3. **Search in tiers, in both directions.**
   - T1: meta-analyses, systematic reviews, consensus reviews (Psychological Science in the
     Public Interest, Psychological Bulletin, Educational Psychology Review, Review of
     Educational Research).
   - T2: the best primary RCTs, preferring preregistered, large, multi-site or replications.
   - T3: the originator's own account of the idea (was it derived from data?).
   - T4: practitioner, company or press writing, for leads only.
   - Run at least one supportive and one adversarial query per claim ("X failed to replicate",
     "X null result", "X meta-analysis moderators", "X debunked"). Look for anything newer than
     the newest review.
4. **Trace every number to its primary source.** Record n, population, design, timing of the
   outcome, effect size with its interval, and whether secondary sources describe it correctly.
   Flag mismatches. (The video said "nearly 400 teachers"; the primary study had 242.)
5. **Grade each claim** with the rubric in `references/rubric.md`. Grade claims, not topics.
6. **Separate the true core from the overgeneralisation**: what is real, what is extrapolated,
   what is untested.
7. **Explain why the claim feels true** (fluency, effort feeling like failure, confirmation bias,
   judgements of learning that do not track recall). Use it in product copy and to anticipate
   pushback.
8. **Hold the alternative to the same standard.** Whatever we recommend instead goes back
   through steps 3–6.
9. **Translate into mechanism-level design rules** and map each rule to a LearningTo surface
   (the loop, the help ladder, the garden, the map, AI prompts, copy).
10. **Plan in-product validation**: metric (delayed recall at 1, 7 and 30 days; unseen sibling
    success), comparison (A/B or holdout), smallest effect worth detecting. Assume real-world
    effects are smaller than lab effects.
11. **Red-team it.** A second agent or an expert attacks the draft: missing counter-evidence,
    inflated effects, population mismatch, originator-only evidence.
12. **Publish the dossier** to `docs/science/<short-name>.md` using
    `references/dossier-template.md`, with the date searched and a review date. Update the
    [Project Index](../../../docs/README.md) and the [science register](../../../docs/science/README.md).
    Follow the [documentation-maintenance skill](../../../.agents/skills/documentation-maintenance/SKILL.md)
    to check the new summary and links. Re-run when a new meta-analysis appears.

## Red flags: stop and dig

- No study tests the actual product claim (no delayed test; no crossover for personalisation).
- Single study, single lab, or only the originator's own work.
- Secondary numbers differ from the primary paper.
- Very large effects (d > 1) from small lab studies, or effects that shrink over time.
- Outcomes are self-report, enjoyment or immediate performance.
- The recommendation was checked less hard than the thing it replaces.
- Only confirming searches were run.
- A commercial interest stands behind the evidence (company-run studies, vendor benchmarks).
- Absolute wording ("works for everyone", "no evidence whatsoever") without moderators.
- The evidence predates a newer meta-analysis.
- Population mismatch: children or undergraduates vs adult self-learners; word lists vs real skills.

## Standing results to reuse

`docs/science/` holds earlier dossiers; read the README there before searching, and build on
an existing dossier instead of starting again. The founding review is
`docs/science/2026-12-founding-review.md`.

## Rules

- Never invent a citation, quote or number. If a source could not be read, say so in Gaps.
- Mark company-published figures as such.
- A grade is about evidence quality, not about how much we like the idea.
- Never ship user-facing wording that claims more than the grade supports.
