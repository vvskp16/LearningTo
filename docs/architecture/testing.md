# Tests: what exists and what every change adds

Updated 2026-12-22, after the founder found the help setting repeating its lines when toggled. Sequence tests and recorded break journeys added the same day ([quality loop](../../.agents/skills/quality-loop/SKILL.md)).

## At a glance

- **Three layers, all run on every push** (`.github/workflows/ci.yml`): API tests (pytest, 238), web unit tests (vitest, 205, including the design lint) and browser acceptance tests (Playwright in real Chromium, in 10 files: the design audit on every route at 390 and 1440 px, the learning flows, the sequence tests and the UX budget; CI runs 103 of them with their widths and cases).
- **Acceptance tests are the learner's flows**, written in the learner's words: `apps/web/e2e/learn.spec.ts` (the chat), `recall.spec.ts`, `calm-checks.spec.ts` (at most three checks, away skills, whole-skill pause; seeds history through the browser test server's test-only `/test/answer` route), `workbench.spec.ts`, `tree-sheet.spec.ts`, `layout.spec.ts`, `design-audit.spec.ts`, `visual.spec.ts`.
- **The gap the founder found:** tests clicked each control once. Nothing pressed a control twice, toggled it back and forth, or reloaded and checked that nothing was added. That is how a setting that appended a new line on every change reached production.
- **Rule from now on:** a change to anything a learner can press, toggle or revisit adds an acceptance test that does it repeatedly (twice, back and forth, then a reload) and asserts nothing is said or shown twice. A bug report gets a failing test that reproduces it before the fix.
- **Acceptance scenarios come first.** For a new learner-facing task, a separate acceptance writer records Given/When/Then scenarios with the stress set in `.reviews/<task>/acceptance.json` before the build; the browser tests and the reviewer hold the build to them ([quality loop](../../.agents/skills/quality-loop/SKILL.md)).
- **Sequence tests** run random orders of actions against the real app with rules that must always hold: `apps/web/e2e/sequences.spec.ts` (fast-check with Playwright on /learn) and the API sweep below.
- **Recorded break journeys** (`scripts/ui-break.mjs`, journeys in `scripts/ui-journeys.mjs`) do the main flows twice, back and forth, double-clicked and reloaded, on video, in CI's `screens` job. The breaker reviewer watches them. In CI every browser test also keeps a video and a trace.
- **The random-click sweep** (`apps/api/tests/test_repeats.py`) presses the coach's own buttons at random for 120 seeded learners, with reloads, setting changes and days passing, and fails if a line, worked example or hint repeats without the learner doing anything new. It found two more repeats beyond the one reported.

## What each layer covers

| Layer | Where | Covers |
| --- | --- | --- |
| API | `apps/api/tests/` | Scheduling and memory (FSRS), the practice loop, evidence and honest health, the coach's conversation, content generators, recall nudges, the random-click sweep |
| Web unit | `apps/web/lib/**/*.test.ts` | Plant stages and health, home and Today logic, the maps' model, the calendar, layout rules, the design lint (tokens, dead code, page structure) |
| Browser acceptance | `apps/web/e2e/` | Learning in the chat, checks, recall nudges, the workbench, the tree sheet, layout, contrast and overlap on every route |
| Sequence | `apps/web/e2e/sequences.spec.ts`, `apps/api/tests/test_repeats.py` | Random orders of help changes, hints, answers (some double-clicked), next, reload and leaving and coming Back; no line twice in a row, no stacked notices, nothing changed by a reload |
| Screens for review | `scripts/ui-states.mjs` | Pictures of each state at 390 and 1440 px, read by the visual reviewer |
| Break journeys | `scripts/ui-break.mjs`, `scripts/ui-journeys.mjs` | Video and traces of the main flows done the way people break them, read by the breaker reviewer |
| Escape log | `docs/quality/escapes.md`, `scripts/check-escapes.mjs` | Each problem the founder found first names the guard its fix added; CI checks the guard exists |
| Standards research | `scripts/standards-check.mjs`, `scripts/standards-check.test.mjs` | Invented quotes, unopened pages, searches never run, reused or cut-off quotes, failed pages left out and thin maps are mostly caught from the session log. It can't tell whether a quote supports its standard; a separate reviewer does |

## Writing an acceptance test

1. Name the test after what the learner does and sees, not the code.
2. Do it the way a person does: click, then click again; toggle there and back; go back and forward; reload.
3. Assert on what is on screen: counts of lines and regions, focus, nothing lost, nothing doubled.
4. For a bug report, commit the failing test first, then the fix, so the history shows it caught the bug.

## Sequence tests

`apps/web/e2e/sequences.spec.ts` uses fast-check's model-based testing ([fast-check, model-based testing](https://fast-check.dev/docs/advanced/model-based-testing/)): each run starts a fresh learner on /learn and does up to 20 random steps, with help changes weighted to come up twice as often. A second test replays the founder's own sequence (solve one, change help back and forth, next, change again, reload, leave and come Back) every time, so the bug he found is caught on every run, not only when the random steps happen to repeat it. After every step it checks the rules at the top of the file. On a failure fast-check shrinks the steps to the shortest sequence that breaks a rule and prints a seed and path: rerun just that with `FC_SEED=<seed> FC_PATH=<path> npx playwright test sequences`. `FC_RUNS` sets the number of runs (6 in CI). CI uses a fixed seed (20261222), so a red run points at the code, not at the draw; set `FC_SEED` to explore other orders, and add any order that breaks a rule as a test of its own, as the 2026-12-22 one is. When a screen gains a control a learner can press, toggle or revisit, add it as a command and add any rule it must keep.

`apps/web/e2e/ux-budget.spec.ts` counts what a learner meets at 390 and 1440 px: primary buttons, other actions, words of new coach text, whether the choices, the answer button and the input are fully above the docked input, and whether the page moved. It prints one `[ux-budget]` line per step into the CI log, so a before and after can be read without rerunning anything. Its limits come from `.reviews/ux-pass/acceptance.json`.
