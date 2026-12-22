# Tests: what exists and what every change adds

Updated 2026-12-22, after the founder found the help setting repeating its lines when toggled.

## At a glance

- **Three layers, all run on every push** (`.github/workflows/ci.yml`): API tests (pytest, 238), web unit tests (vitest, 205, including the design lint) and browser acceptance tests (Playwright in real Chromium, 28 tests including the design audit on every route at 390 and 1440 px).
- **Acceptance tests are the learner's flows**, written in the learner's words: `apps/web/e2e/learn.spec.ts` (the chat), `recall.spec.ts`, `workbench.spec.ts`, `tree-sheet.spec.ts`, `layout.spec.ts`, `design-audit.spec.ts`, `visual.spec.ts`.
- **The gap the founder found:** tests clicked each control once. Nothing pressed a control twice, toggled it back and forth, or reloaded and checked that nothing was added. That is how a setting that appended a new line on every change reached production.
- **Rule from now on:** a change to anything a learner can press, toggle or revisit adds an acceptance test that does it repeatedly (twice, back and forth, then a reload) and asserts nothing is said or shown twice. A bug report gets a failing test that reproduces it before the fix.
- **The random-click sweep** (`apps/api/tests/test_repeats.py`) presses the coach's own buttons at random for 120 seeded learners, with reloads, setting changes and days passing, and fails if a line, worked example or hint repeats without the learner doing anything new. It found two more repeats beyond the one reported.

## What each layer covers

| Layer | Where | Covers |
| --- | --- | --- |
| API | `apps/api/tests/` | Scheduling and memory (FSRS), the practice loop, evidence and honest health, the coach's conversation, content generators, recall nudges, the random-click sweep |
| Web unit | `apps/web/lib/**/*.test.ts` | Plant stages and health, home and Today logic, the maps' model, the calendar, layout rules, the design lint (tokens, dead code, page structure) |
| Browser acceptance | `apps/web/e2e/` | Learning in the chat, checks, recall nudges, the workbench, the tree sheet, layout, contrast and overlap on every route |
| Screens for review | `scripts/ui-states.mjs` | Pictures of each state at 390 and 1440 px, read by the visual reviewer |

## Writing an acceptance test

1. Name the test after what the learner does and sees, not the code.
2. Do it the way a person does: click, then click again; toggle there and back; go back and forward; reload.
3. Assert on what is on screen: counts of lines and regions, focus, nothing lost, nothing doubled.
4. For a bug report, commit the failing test first, then the fix, so the history shows it caught the bug.
