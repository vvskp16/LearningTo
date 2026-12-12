# LearningTo principles (draft for the founder to confirm)

## At a glance

- **Status.** Founding draft for the founder to confirm. Use the current [Product Vision and Strategy](strategy/product-vision-and-strategy.md) for implementation decisions.
- **Learning loop.** Try, choose help, attempt a fresh sibling, and return for an unseen unaided check.
- **Progress.** Tie plant growth to delayed evidence and offer another practice attempt after a miss.
- **Open choices.** The draft records questions about first-release skills, AI verification, and whether the farm metaphor helps.

## Original framing

**Purpose:** What LearningTo is for, the rules every feature must keep, and how strong the
evidence behind each rule is. Draft of 7 December 2026; nothing here is confirmed until the
founder says so.

**The idea in one line:** a calm field where each idea of a skill you chose is a plant, and a
plant grows only when you can recall that idea on your own, a day or more later.

```
attempt ─▶ choose help ─▶ try a similar one ─▶ later check ─▶ the field grows
(try first)  (key idea →      (practice,          (unseen, no help,   (from the later
              walkthrough →    not proof)          a day or more later) check only)
              full solution)
   ▲──────────────── not yet: a new sibling problem, nothing withers ────────────┘
```

**Visual sample:** [`design/samples/field.html`](../design/samples/field.html).
**Evidence:** [science review](science/2026-12-founding-review.md).

## Settled with the founder

| Decision | Answer |
| --- | --- |
| What we keep from TestAutopsy | The learning core only: no exams, mocks, timers or scores. The Workbench design system unchanged. |
| What learners learn | Any skill the learner names. |
| Where problems come from | Live AI, per learner. |
| What we build on | A fresh repo on the same stack: Next.js, React, Tailwind; FastAPI, PostgreSQL. |

## The founder's principle, translated

| The founder's words | What the evidence keeps | What it changes | Grade |
| --- | --- | --- | --- |
| Retention, recall | Recall from memory, spaced over days, is the strongest finding in the field. | Even spacing is as good as expanding gaps; count successful spaced recalls. | A |
| Mind mapping | Building a concept map with labelled links helps; rebuilding it from memory is recall practice. | Admiring a finished map adds little; "mind maps boost memory 10–15%" is unsupported. | B (claim: D) |
| Practice | A clear goal, quick feedback, problems at the edge of ability, another try after feedback. | "10,000 hours" overstates it; practice explains only part of skill differences. | B |
| Farmland, slow cultivation | Memory grows slowly and needs tending; the field can honestly show what you know. | No study shows a farm beats bars or numbers; we must test it. | D for the farm itself |
| Playground | Trying before being told helps adults; mistakes cost nothing. | Play without goals or feedback is not practice. | B |
| Sitting back, enjoying | A calm, non-competitive, forgiving place. | Easy, fluent study feels better and teaches less. **Calm place, effortful task.** | X if taken literally |
| Smooth road, best material | The app takes care of scheduling, choosing and writing problems. The thinking stays with the learner. | Handing out answers lowered later unaided scores by 17% in a large trial. | B |
| All seasons, wear and tear | Forgetting and missed days are normal; planned rest keeps people going. | Plants turn thirsty, never die; thirst follows predicted recall, not the calendar. | B |

## Principles

1. **Make room for your own attempt.** Try first when you have a starting point. In practice, a worked step can help you get started. An evidence check commits the independent response before help. [Coaching evidence](science/2026-12-learner-centered-coaching.md)
2. **Help is a ladder, not a penalty.** Key idea, walkthrough, full solution; you choose how far
   to go, and help fades as you improve. Help never withers a plant. (B)
3. **Helped is not the same as learned.** First try, help used, practice after help and the
   later check stay separate records. (A)
4. **Proof is unseen, unaided, later.** Only success on a sibling problem, without help, a day or
   more later, grows the field. Re-solving the same problem never does. (A)
5. **Calm place, effortful task.** The field is quiet and forgiving; the problems stay hard enough
   to make you think. Never optimise for "felt easy". (A)
6. **Grow from recall, never from time spent.** No growth for opening the app, minutes or sessions
   finished. No streaks, points or leaderboards. (B)
7. **The AI earns trust before you see its work.** Each problem is solved independently and blind;
   disagreement means it is discarded; difficulty is calibrated from real answers, not trusted
   from the prompt. (B)
8. **Say only what the evidence shows.** Facts in counts; "not enough evidence yet" when that is
   true; no claim beyond its grade, in the product or in marketing. (Company rule)

## North-star measure

Success on unseen sibling problems, unaided, at 1, 7 and 30 days. Never assisted accuracy, time in
the app or streak length.

## Open decisions

| Question | Recommendation |
| --- | --- |
| Which skills can the first release teach? | Only skills whose answers can be checked (maths, code, languages, music theory, concepts). For physical, creative or social skills, check understanding only, and say so. |
| How is AI correctness guarded? | Blind second solve with agreement required; code or algebra checks where possible; a "flag this" button on every answer. |
| Which AI provider? | Claude, behind one adapter. |
| Brand mark | Workbench header with a saffron "lt" tile. |
| Does the farm actually help? | Test it: field vs plain progress view, measured by 7-day unaided recall and return rate. |
