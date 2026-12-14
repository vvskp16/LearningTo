# Home pilot: three directions

Status: decided. The founder approved a mix of B and C on 2026-12-14, now built as the Today home ([design system](../../../docs/design/design-system.md#home-today-approved-2026-12-14)). These mockups are kept as the record of the choice.

## At a glance

- **A (tree first).** The skill tree stays the main view, with a check-ready banner above it and a concept panel beside it. Phones get an outline of the tree.
- **B (today first).** The home becomes a plan for today: the ready checks with their plants and one Start button, then an optional next concept, the learner's skills and upcoming checks. The tree moves behind a link.
- **C (skill beds first).** The home is a list of the learner's skills. Each skill is a bed that draws every concept as its plant, with state filters. Checks sit in a side panel on desktop and a sticky bar on phones. There is no tree.
- **Recommendation: B, plus C's concept beds as its "Your skills" section.** B gives the clearest single next step for returning learners (J3, J4) and the clearest first step for new ones (J1). C's beds show progress at a glance better than B's list does.
- **Business logic and learning rules are unchanged in all three.** B and C need one product decision: retiring or demoting the approved skill-tree home (approved 2026-12-14).
- **Evidence status.** These are design judgements from the seeded learners. None of them has been tested with learners.

All mockups use the seeded API content for Monday 14 December 2026: Read sheet music (3 topics, 12 concepts) and Mental addition (Two-digit addition). The growing learner has 3 checks ready, the lapsed learner has 4 after 9 weeks away, and the new learner has planted nothing. Fonts, tokens and plant drawing are shared with A and inlined, so each file opens on its own.

## The learner and the job

- **Who.** An adult who learns on their own, returning to a home screen that is either a new visit (J1), checks ready (J3), a return after a lapse (J4), or browsing (J5).
- **What the home must make obvious.** Whether checks are ready and how to start them. Everything else (finding, planting, progress, recents, garden link, demo clock) must stay reachable without competing with that.
- **What the current home does badly** ([baseline review](../../../docs/design/2026-12-home-baseline-review.md)): due state appears only in the banner; a lapse looks like any other return; a first visit is not explained and pushes a skill the learner did not choose; the catalog appears twice on desktop; small text and generic patterns.

## Direction A: tree first

**Idea.** Keep the skill tree as home and fix what hides state: labelled check-ready tags on leaves, a concept panel with stage and health in words, recently opened beside the tree, an outline instead of the map on phones.

**Files.** [`a-tree.html`](a-tree.html) (growing), [`a-tree-lapsed.html`](a-tree-lapsed.html) (lapsed).

**Screenshots** (`.ui-shots/pilot-directions/`):
- `home-user-LearningTo-design-samples-pilot-home-a-tree-390-view.png`, `…-a-tree-1280-view.png`
- `home-user-LearningTo-design-samples-pilot-home-a-tree-lapsed-390-view.png`, `…-a-tree-lapsed-1280-view.png`

**Serves best.** J5 browsing on desktop. The learner sees the whole catalog and where each concept sits in it.

**Trade-offs for learners.**
- J3 and J4: the banner with Start checks comes first, so returning works. The lapsed banner says what went dormant and that stages are kept.
- J1: unchanged in structure. A new learner sees a tree of unstarted leaves before any explanation.
- Honest progress: good on the tree, but each concept's status is in 13 px labels on a busy drawing. Health is clear only in the side panel.
- Phone: the tree is replaced by an outline, so phone users never see the metaphor that A keeps. The outline is long.
- Cost of the metaphor: highest. Map labels, zoom and the outline must all be kept, and the catalog can only grow so far before labels collide.

**Spec rules.** Keeps the skill tree home (Approved 2026-12-14), the `TreeMap` and outline sharing one selection, and the main plus side column. Applies Proposed P2, P5, P6, P7 and P9. Newly proposes a lapsed banner variant and check-ready tags in text.

## Direction B: today first

**Idea.** Home is a short plan for today. It starts with the checks that are ready, each drawn as its plant with its health in words, then one Start button. A help-allowed next concept, the learner's skills, the next check dates, recently opened and Find a skill follow.

**Files.** [`b-today.html`](b-today.html) (growing), [`b-today-new.html`](b-today-new.html) (new learner, where B differs most).

**Screenshots** (`.ui-shots/pilot-directions/`):
- `home-user-LearningTo-design-samples-pilot-home-b-today-390-view.png`, `…-b-today-1280-view.png`
- `home-user-LearningTo-design-samples-pilot-home-b-today-new-390-view.png`, `…-b-today-new-1280-view.png`

**Serves best.** The returning learner with checks ready (J3), on a phone. The first screen at 390 px is the three checks, what a check is, and Start 3 checks.

**What the learner sees and does first.**
- Growing: "3 checks are ready", the three plants, "Start 3 checks". Then "Afterwards, if you like: Intervals, Help allowed".
- New: "Start a skill you can keep", one line on what LearningTo does, a three-step first session, and a choice between the two skills. The Plant button is inactive until the learner chooses, and then it names the chosen skill. This fixes the baseline defect of planting a skill the learner did not pick.
- No checks ready (not mocked): the session card would show the next check date and the suggested concept as the primary action.

**Trade-offs for learners.**
- J3 and J4: strongest. One primary action, and the reasons for it, before anything else. "You can stop after any one" removes the pressure to finish a set.
- J1: strongest. The product is explained in plain words and the learner chooses.
- J5: weaker. Search is one tap away ("Find a skill" at the top), but the browse list sits at the bottom on phones and in the side column on desktop. Browsing topics happens in the skill bed, not on home.
- Honest progress: good. Each skill shows counts in words ("4 solved alone, 1 solved with help, 7 not tried yet") and every concept's stage and health as text. "Next checks" shows when the next work comes, with no urgency.
- Phone: best of the three. One column in a natural order, and the primary action is in the first screen.
- Cost of the metaphor: low. Plants stay on every concept, but the tree becomes an optional view ("See them as a tree"). Learners who liked the map lose it as home.
- Risk: a "Today" page can drift toward a to-do list with streak pressure. The copy must stay free of streaks, counts of days and loss framing (principle 4).

**Spec rules.**
- Challenges: skill tree as home (Approved 2026-12-14); "at 640 px home starts in Tree view" (Approved layout rule).
- Keeps: one saffron action, help colour for "Help allowed", plants that show real state, main plus side column, no streaks.
- Applies Proposed P2, P5, P6, P7 and P9.
- Newly proposes (marked Proposed):
  - **B1.** Home leads with a session card when checks are ready. The card lists the due concepts with plant and health in words, and the copy "You can stop after any one".
  - **B2.** First visit is a three-step first session with an explicit skill choice. The primary action stays inactive (P9 style) until a skill is chosen, then names it.
  - **B3.** A "Next checks" list with dates replaces the empty state as the answer to "what now?" when nothing is due.
  - **B4.** The tree becomes a secondary view, reached from "Your skills".
- Learning rules: unchanged. The order of checks in the list is display order only; `/check` still decides the order.

## Direction C: skill beds first

**Idea.** Home is the learner's skills, one bed per skill, under its area. Every concept is a tile with its plant drawn large, its stage and health in words, and its next check date. Filters show Everything, Check ready or Not tried yet. Checks sit in a sticky side panel on desktop and a sticky bottom bar on phones.

**Files.** [`c-beds.html`](c-beds.html) (growing), [`c-beds-lapsed.html`](c-beds-lapsed.html) (lapsed, where C differs most).

**Screenshots** (`.ui-shots/pilot-directions/`):
- `home-user-LearningTo-design-samples-pilot-home-c-beds-390-view.png`, `…-c-beds-1280-view.png`
- `home-user-LearningTo-design-samples-pilot-home-c-beds-lapsed-390-view.png`, `…-c-beds-lapsed-1280-view.png`

**Serves best.** The learner who wants to see where every capability stands (J5), especially after a lapse. The bare dormant plants sit next to the kept fruit, and the welcome note says that earned stages are kept.

**What the learner sees and does first.**
- Search and the area-grouped beds, with the checks bar always visible at the bottom of the phone screen.
- Lapsed: "Welcome back. You were away 9 weeks. 4 concepts faded or went dormant. Every stage you earned is kept, and one check with no help wakes each one." Unplanted Mental addition shows as a dashed bed with Plant Mental addition.

**Trade-offs for learners.**
- J3 and J4: good. The Start button is always in reach on phones, but the first thing read is the skills, not the checks. The sticky bar covers about 70 px of content.
- J1: not addressed beyond showing unplanted skills as dashed beds with Plant. A new learner would see two empty beds; B's first session is better.
- J5: strongest for planted skills. Every concept is visible at once and filters answer "what is ready?" and "what have I not tried?". It scales poorly: with many skills the page gets long, so area filters or collapsed beds would be needed.
- Honest progress: strongest. Plants are drawn large enough to read stage and health, each with words and next check date, and each bed has counts in words.
- Phone: good, with two tiles per row. The page is long (about 3,200 px for one large skill).
- Cost of the metaphor: medium. The tree is gone, but the plants carry more of the information, so the metaphor is more useful. The beds repeat the skill bed at `/skills/[id]`, so the two screens would need to be merged or differentiated.

**Spec rules.**
- Challenges: skill tree as home (Approved 2026-12-14); `TreeMap` and List view sharing `?at=` (Approved component); "home starts in Tree view" (Approved layout rule).
- Keeps: one saffron action per screen (dock and panel are the same action, only one is visible at a time), plants from real state, focus ring, plain-language status.
- Applies Proposed P2, P5, P6, P7 and P9.
- Newly proposes (marked Proposed):
  - **C1.** Home lists planted skills as beds of concept tiles grouped by topic, each tile with plant, stage and health in words, and next check date.
  - **C2.** On phones, the check action is a sticky bottom bar whenever checks are ready.
  - **C3.** State filters (Check ready, Not tried yet) on home.
  - **C4.** A lapsed welcome note that names the time away, what faded and that stages are kept.
  - **C5.** Recently opened shown as a row of chips with a date, not as a dashed ring on the plant. The baseline review found the ring looks like a spinner.
- Learning rules: unchanged.

## Comparison

| Learner outcome | A tree | B today | C beds |
| --- | --- | --- | --- |
| Returning for due checks (J3) | Banner first, then tree | Checks are the screen's first content | Sticky bar on phone, side panel on desktop |
| Coming back after a lapse (J4) | Lapsed banner | Same session card (lapsed copy not mocked) | Welcome note plus dormant plants beside kept ones |
| New learner's first step (J1) | Unchanged | Explained, three steps, explicit choice | Dashed beds with Plant |
| Finding a skill (J5) | Search plus spatial browse | Search one tap away, browse at bottom | Search plus filters; every planted concept in view |
| Honest progress | Good on desktop, small labels | Counts and words per concept | Best: large plants plus words per concept |
| Phone use | Outline, long | Best | Good, long, bar covers content |
| Cost of keeping the tree | High | Low (optional view) | None (tree removed) |

## Recommendation

**Choose B for structure, and use C's concept beds as B's "Your skills" section.**

- **The check is the product's proof.** B is the only direction where the first content on every width is the check, with what it proves and one button. That serves the 30-day unaided success measure most directly, without false urgency.
- **B fixes J1, which A and C leave mostly as they are.** The baseline review's biggest new-learner defect (planting a skill the learner did not choose) disappears by design.
- **C shows progress best.** B's concept list shows stage in words, but the plants are 24 px glyphs. C's tiles make the plant metaphor carry real information, which is what principle 5 asks of it. Moving C's beds into B keeps that gain.
- **Drop the tree as home, keep it as a view.** In A, the tree costs the most to build and maintain, phones never show it, and its value as a progress aid is still a hypothesis. Keeping it one link away lets the test plan measure whether anyone uses it.
- **Before approval.**
  - Mock B's lapsed state with C4's welcome copy.
  - Mock B's "nothing due" state.
  - Ask the visual-reviewer agent for a keyboard and screen-reader pass on the session card and the skill choice.
  - Record B1 to B4, C1, C4 and C5 in the [design system](../../../docs/design/design-system.md) as Proposed. Mark the skill-tree home decision as under review.
