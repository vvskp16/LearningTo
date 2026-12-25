# Conventions learners already know

Status: active, a benchmark for design and review. Started 2026-12-22 after escape E-3 ([escape log](../quality/escapes.md)). Last checked 2026-12-22 from the founder's screenshots of ChatGPT, Claude, Codex and Claude Duet and general knowledge of the other products, not in a browser; the first [weekly walkthrough](../quality/weekly-walkthrough.md) re-checks each row in the products themselves.

## At a glance

- **Rule.** For each kind of surface, LearningTo works like the two or three products its learners already use, unless the [design spec](design-system.md) gives a written reason to depart. A departure with no written reason is a Major finding (heuristic 4 in the [review checklist](review-checklist.md)).
- **Why.** People spend most of their time in other products, so they expect yours to work the same way, and familiar patterns let them think about the task instead of the interface ([Laws of UX, Jakob's law](https://lawsofux.com/jakobs-law/)). Nielsen's fourth heuristic asks for both internal consistency and "platform and industry conventions" ([NN/g, 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)).
- **What is listed here is the shared pattern, not any one product's look.** Copy the structure learners rely on (where things are, what a control does), never another product's art, names or brand.
- **How to use it.** Designers and builders read the row for the surface before choosing a layout. The acceptance writer, the breaker and the visual reviewer check the screen against it. When a product in the table changes its pattern, update the row on the next walkthrough.

## Surfaces

The "products" column names what learners are likely to know; "shared pattern" is what those products have in common as last checked. "LearningTo" says whether we follow it, and where we depart, why.

| Surface | Products learners know | Shared pattern | LearningTo |
| --- | --- | --- | --- |
| Conversation (`/learn`) | ChatGPT, Claude, Gemini | One centred column of messages, newest at the bottom. The input is a raised, rounded box with a shadow and a gap below it, docked at the foot once the conversation has started; on a new, empty chat it sits in the middle of the screen with a greeting above it and a few suggestions. Sending moves the view to the newest message. | Follows (PR 25, app shell, merged 2026-12-22). The suggestions are the skills to start, with their plant stage. |
| App frame and navigation | ChatGPT, Claude, Gemini; on phones the same apps' drawers | A left sidebar: new item at the top, the main sections, a list of recent items (sessions, chats or projects), and the account (at the bottom left in ChatGPT and Claude; Gemini puts it at the top right). It folds to a narrow rail of icons on smaller screens and opens as a drawer over the page on phones, from a menu button at the top left; Escape or a tap outside closes it. | Follows (PR 25, merged 2026-12-22): Learn, Your garden, How skills grow, Recent concepts, Skills, and the learner at the foot. |
| Practice problems | Duolingo, Khan Academy | One problem at a time; choose or type an answer, then an explicit Check; immediate feedback beside the answer, with a way to see a hint or the worked answer; Next moves on. Progress through the set is visible. | Follows. Departure: no streaks, hearts or lives, because the spec's forgiving-return principle rules out streaks and loss framing ([design system, principle 4](design-system.md#design-principles)). |
| Progress and review | Duolingo (path and review), Anki (due cards) | A visual map of what is learned and what is next; items come due for review on a schedule, and the learner is told how many are due today. | Partly. The garden and recall nudges show what is due through plant stages instead of counts, because the plant life cycle is the product's shared language ([design system, stage vocabulary](design-system.md#stage-vocabulary-approved-2026-12-16)). |
| Settings and preferences | iOS and Android settings, ChatGPT and Claude settings | Grouped options with the current value shown; a change takes effect at once and is confirmed in place; no Save button for simple toggles. | Follows for the help level beside the conversation. |
| First visit | Duolingo, Khan Academy, ChatGPT | Start doing the main thing within one or two taps; no account wall before the first value; ask about goals in a sentence, not a form. | Follows: a guest learner starts a skill from the empty conversation, kept in the browser. |
| Sign-in and the account | Duolingo, Khan Academy, ChatGPT, Notion | A guest can start without an account; the offer to save comes after some value, once, and can be dismissed. "Continue with Google" uses Google's own G mark on a white or outlined button ([Google's sign-in branding guidelines](https://developers.google.com/identity/branding-guidelines)). The account sits at the foot of the menu with the name and picture, and a guest's entry says Sign in, as ChatGPT and Claude show a visible Log in; Sign out and Delete account live there, and deleting asks the learner to sign in again first. | Follows (sign-in, 2026-12-23): the offer shows once, after a sitting ends; the account entry is at the foot of the menu; deleting needs a fresh Google sign-in. |
| Back, Forward and reload | Every web app | Browser Back returns to the previous view with its state; reload shows the same thing; links open where the address says. | Required by the stress set in the [quality loop](../../.agents/skills/quality-loop/SKILL.md) and tested by the sequence tests. |

## Departures

A departure is fine when it serves the learner better than the convention, and the spec says why in a sentence a reviewer can check. Record it in the spec's decision table with "departs from conventions.md, <surface>", and in the "LearningTo" column above.

## Keeping it current

- The weekly walkthrough re-checks each row against the products named, and adds a row for any new kind of surface.
- When a learner or the founder says a screen does not work the way they expect, add an escape and check this table first.
