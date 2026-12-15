# Simplest interface: three directions

Status: proposed, awaiting the founder's choice. Date: 2026-12-15. Redesign track of the [UI design loop](../../../.claude/skills/ui-design-loop/SKILL.md). Nothing here is built in `apps/web`.

## At a glance

- **Problem.** On a phone, today's home is about 5,600 px tall. It stacks two headers, two trees and three "start" controls, with 66 controls in total. Two different stage vocabularies appear on it (Seed/Leaf/Blossom/Fruit and Seedling/Sapling).
- **Shared simplification in every direction.**
  - Two destinations only: **Today** and **Progress**. Methodology and evidence move to a footer link.
  - One primary action per state: new, due, lapsed or caught up.
  - A distraction-free session for checks and practice, with Exit, progress, feedback where the learner answered, and an end summary.
  - One stage vocabulary everywhere.
- **A (one next step).** Today is a single card. It has the fewest choices of the three, but Today shows no progress.
- **B (next step and your tree).** A's card, plus a small static tree and one plain-language row per skill. The full 3D tree moves to Progress.
- **C (today's plan).** Today is a short checklist of checks and optional practice, with one Start button. It gives learners the most control but adds a new "plan" idea.
- **Recommendation: B.** It is as quick to act on as A and keeps the founder's tree on Today, at a size that cannot compete with the action.
- **Needs approval.** B and C change approved rules: the full-screen 3D tree on Today, the header navigation, and the stage words. They also adopt Proposed rules P1, P2, P5, P6, P7 and P9.
- **Evidence status.** These are design judgements based on seeded learners and established UX heuristics. No learner has tested them. The pilot should measure check starts and 30-day unaided success.

## Files

![Now, A, B, C and the check session on a 390 px phone, learner with 3 checks due](overview-390.png)

| File | What it shows | States (add `#state` to the URL) |
| --- | --- | --- |
| [`a-one-step.html`](a-one-step.html) | Direction A, Today | `new`, `due`, `lapsed`, `caught-up` |
| [`b-step-and-tree.html`](b-step-and-tree.html) | Direction B, Today | `new`, `due`, `lapsed`, `caught-up` |
| [`c-todays-plan.html`](c-todays-plan.html) | Direction C, Today | `new`, `due`, `lapsed`, `caught-up` |
| [`progress.html`](progress.html) | The second tab, shared by all three | `growing` |
| [`session.html`](session.html) | The focus mode for checks and practice, shared by all three | `question`, `correct`, `miss`, `summary`, `practice` |

`simplest.css` and `simplest.js` are shared. The dashed "mockup state" box in the corner is for review only. Screenshots of every state at 390 and 1280 px are in `.ui-shots/simplest-directions/`, which is gitignored. `node scripts/ui-shot.mjs file://$PWD/design/samples/simplest/b-step-and-tree.html` captures a direction's default state and runs the automated checks.

## The learner and the one thing each screen must make obvious

| State | Journey | Must be obvious |
| --- | --- | --- |
| New | J1 | What LearningTo does, and that choosing one skill starts it |
| Checks due | J3 | How many checks, how long they take, that there is no help, and where to start |
| Lapsed (14+ days) | J4 | That nothing earned is lost, and the way back |
| Caught up | — | That they are done, when the next check is, and an optional next concept |
| Browsing | J5 | Where each concept stands, in words |

## Steps and hops

Taps from opening the app to the first question. "Now" comes from the rendered home for the seeded learners on 2026-12-15 (`.ui-shots/simplest-before/`).

| Journey | Now | A and B | C |
| --- | --- | --- | --- |
| J1 New learner, first question | About 4 taps and 2 long scrolls: Choose a Skill, choose your first skill, select a skill, Plant, then start practice | 2: select a skill, Start | 2: select a skill, Start |
| J3 Checks due, first check | 1 tap, but it is one of three start controls and sits at the fold on phones | 1, the only primary action, above the fold | 1 |
| J4 Lapsed, first check | 1, framed like any other return | 1, with the welcome-back message | 1 |
| Practice after checks | Back to home, then find the next concept | 1, from the session summary | Included in the plan |
| J5 One concept's status | Turn the 3D tree and select a marker, or scroll the long page | Progress, then read the open topic (1 tap) | Same as A |

| Measure (phone, 390 px, learner with checks due) | Now | A | B | C |
| --- | --- | --- | --- | --- |
| Page height | ~5,620 px | ~600 px (fits one screen) | ~1,050 px | ~1,150 px |
| Primary actions visible | 3 | 1 | 1 | 1 |
| Main navigation links | 8 (two headers) | 2 | 2 | 2 |
| Text under 13 px (automated check) | 16 | 0 | 0 | 0 |

## Session flow (shared)

1. **Start** from Today.
2. **Question.** The mode label ("Check · no help" or "Practice · help allowed") stays above the question. A segmented bar shows "1 of 3". There is no site navigation, only Exit.
3. **Submit.** The button is inactive until an answer is chosen. Inactive buttons use grey fill and text rather than opacity (P9). "I don't know yet" is always available.
4. **Feedback where the learner answered.** A correct answer says what it earned and when the next check comes. A miss gives the answer and one line of explanation, says the earned stage is kept, and offers "Practise this now" in the help colour.
5. **Summary.** Each concept shows Held or Not yet, its stage and its next date. The primary action is Back to Today, and practice is the optional second action.

## UX standards applied

These are established interface heuristics. They have not been tested on LearningTo.

| Standard | Where it shows |
| --- | --- |
| Fewer choices make decisions faster (Hick–Hyman law) | One primary action per state; 2 navigation destinations |
| Progressive disclosure (Nielsen Norman Group) | Today shows the action; Progress shows detail; topics collapse |
| Visibility of system status (Nielsen heuristic 1) | "3 checks, about 2 minutes", "1 of 3", and the summary |
| User control and freedom (heuristic 3) | Exit at every step; practice always optional; "I don't know yet" |
| Recognition rather than recall (heuristic 6) | Stage words beside every glyph; the legend on the tree |
| Minimal design and the coherence principle (heuristic 8; Mayer) | No decoration during a task; the tree is off the session screens |
| Feedback where the learner acted | Inline result at the choices, not a toast |
| Goal gradient and a clear ending | Segmented progress bar and an end summary |
| Learner autonomy (self-determination theory) | Optional practice; C lets the learner change the plan |
| WCAG 2.2 AA | 48 px primary buttons, 16 px body text, 4.5:1 text contrast, visible focus, a text equivalent for each glyph, no colour-only status |

Learning rules the mockups keep from the [recall product](../../../docs/strategy/2026-12-recall-product.md): help and unaided checks are kept visibly separate, checks come before new practice, a miss keeps earned stages and leads to relearning, and there are no streaks.

## Directions and trade-offs

### A. One next step

- **Learner sees first:** one sentence about today and one button.
- **Best for:** J3 and J4 on a phone, and people who open the app only to do their checks.
- **Trade-offs:** Today shows no progress. Learners who are motivated by seeing growth must open Progress, and the tree, which is approved for Today, leaves the home screen. A lapsed learner sees nothing of what they kept until the summary.

### B. Next step and your tree (recommended)

- **Learner sees first:** the same card as A. Below it on phones, or beside it on desktop, a small static tree and one row per skill ("5 of 12 concepts growing", "2 ready").
- **Best for:** every state. Action comes first, and progress is one glance away without competing.
- **Trade-offs:** the tree on Today becomes a static picture. Turning, customizing and selecting markers move to Progress. That reverses part of the approved Today design and needs the founder's decision.

### C. Today's plan

- **Learner sees first:** a checklist of today's checks and an optional practice item, each labelled Check or Practice, with one Start.
- **Best for:** learners who like to see the whole session before they start, and for lapsed returns where 4 checks should feel bounded.
- **Trade-offs:** a longer first screen, and "Change plan" is a new feature with its own rules (what may be dropped, and whether that affects scheduling). It needs a product decision and API work. B and A need neither.

## Decisions needed

1. Choose A, B or C. Recommended: B.
2. Approve moving the interactive 3D tree from Today to Progress. B keeps a static tree on Today.
3. Approve the two-tab navigation, with Methodology and Evidence in the footer.
4. Approve one stage vocabulary: Seed, Leaf, Blossom, Green fruit and Ripe fruit. This retires Seedling and Sapling.
5. Approve P1 (quiet header), P2, P5, P6, P7 and P9 for the new screens.

After approval, the frontend engineer builds the chosen direction, and the visual reviewer checks it on the `new`, `growing` and `lapsed` seeds.
