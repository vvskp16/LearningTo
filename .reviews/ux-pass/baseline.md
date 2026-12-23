# UX pass: baseline, 2026-12-22

Measured on the live app (learningto.vercel.app, main at ec0448b, API still at a5e7da2) in a cloud browser at 1440 x 813, as a new guest, plus the CI screens' accessibility snapshots (`ui-shots/pr-26`, seeds new and growing) and the founder's screenshot of /learn after a missed check.

## Per flow

| Flow | Clicks to finish | Screens | Controls in the page (not the sidebar) | Primary buttons visible | Words in the page | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| First visit, home | 1 to plant | 1 | 14 (new), 45 after planting | 0 before planting; 2 identical "Start practice" after | 135 | Two equal "Plant" buttons and no primary; a 3-step explainer before the first action; breadcrumb wraps to two lines after planting |
| Start a skill | 2 (Plant, Start practice) | 2 | 11 on /learn | 1 | 196 on /learn (new) | "Opening your conversation" screen in between |
| Practise one problem | 2 (pick, Check) | 1 | 4 choices + Check + 2 actions + input + Send + 3 help levels = 12 | 1 (Check) | worked example ~80 words above the problem | At 1440 x 813 choices C and D and Check are below the fold on the first problem |
| Get help | 1 (Give me a hint, then Walk me through it) | 1 | Same 12 | 1 | hint 26 words | Help is in three places at once: the 3-level panel, the hint button and the input ("ask about it") |
| After answering | 1 (Next one) | 1 | 3 actions + input + Send + 3 help levels = 8 | 1 | 40 | Help level switches itself and adds a sentence; "Next check opens Friday 25 Dec." in the conversation |
| Missed check, lapsed (founder's screenshot) | 1 | 1 | 3 actions + input + Send + 3 help levels = 8 | 1 | ~190 in view | Status sentence before anything, the answer's working, a 2-sentence "slipped" note, then 6 "The next one ..." lines (the repeat bug, fixed in PR 24 but not deployed) |

## Bugs found while measuring

- **Page jump.** After "Next one" the whole page, sidebar included, moved down 54 px, leaving a blank band at the top and pushing the input below the screen, until the next action.
- **Recent never fills.** The sidebar's Recent kept saying "The concepts you work on show here." while the home page listed Lines and spaces under "Recently opened".
- **Example garden labels.** The globe shows topic names faded under the planet edge ("Mental addition").

## Against the targets

See plan.json. Today: primary-per-state 0 to 2 (target 1); actions beside the answer 6 (target 2); words in view after a missed check about 190 (target under 40); first problem's Check in view at 1440 x 813: no (target yes at 390 x 844 and 1440 x 813).
