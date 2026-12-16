# Home screen baseline review

Status: findings from the visual-reviewer agent on the current home (`/`), before the pilot redesign. Date: 2026-12-14.

Status update, 2026-12-16: Today is now the home at `/`, and the reviewed skill tree screen lives at `/tree`. Commit `02bdb92` resolves these findings on `/tree`. Neither the visual reviewer nor a screen reader has rechecked them.

- **Finding 4, phone sheet.** Below 1024 px the concept sheet is a labelled modal dialog. It focuses its heading, makes the page behind it inert, keeps Tab inside and returns focus to its opener on close.
- **Finding 5, focus and planting.** Moving between levels focuses the new level's heading. Planting is announced ("Planted Mental addition: 1 concept is now a seed.").
- **Finding 8, page side only.** The page uses the header's 72rem container, so the page title shares the logo's left edge, and the page uses the app's one canvas colour. The header's own alignment, including where the nav and search end, is left for the header work.
- **Tests.** `apps/web/e2e/tree-sheet.spec.ts` covers findings 4 and 5 at 390 px. Those tests do not cover wider widths.
- **Still open.** Findings 1–3, 6, 7 and 9–12.

## At a glance

- **Verdict: needs changes.** A returning learner can start checks, a new learner can plant a skill, and search works with the keyboard. But the screen hides learning state and does not explain itself.
- **Biggest gaps.**
  - Due checks and fading show only in the banner, not on the rows or the tree (J3, J5).
  - Coming back after a lapse looks the same as an ordinary return (J4).
  - A first visit gets no explanation, and the primary action plants a skill the learner did not choose (J1).
- **Accessibility defects to fix in any direction.** All three were fixed on `/tree` on 2026-12-16 (see the status update above).
  - The phone skill sheet is not a modal dialog.
  - Focus is lost after selecting a level or planting.
  - Planting is not announced.
- **Method.** `ui-shot.mjs` with `--seed=new|growing|lapsed`, `--states`, widths 390/768/1280/1440, plus keyboard and phone walkthroughs in Playwright. Evidence paths under `/tmp` were not kept. Rerun the capture with label `pilot-before` to regenerate the `.ui-shots` images.

## Findings (verbatim from the reviewer)

### Major
1. **[/ @ all widths, growing and lapsed, List and Tree] Due checks and stages don't show outside the banner.** List view, which phones start in, shows only counts ("1 skill · 3 topics · 12 concepts"), with no "check ready" or fading status for Music or Math. In Tree view, due checks are dots of about 5 px on 3 leaves, and the stage icons are green on green. A returning learner can't see where their checks are or what is fading (J3, J5). **Fix:** add plain-text status to each row ("2 checks ready · 1 fading"). Make the due mark a labelled badge, not a dot. Evidence: `home@growing-390~list-view-view.png`, `home@growing-1280-view.png`, `home@lapsed-768-view.png`.
2. **[/ @ all widths, lapsed] Coming back after a lapse looks the same as an ordinary return.** The only differences are "4 recall checks ready" and "Faintest: Bass clef notes, dormant, about 26%". Nothing says what faded, that earned stages are kept, or what a check involves. "Withering" and "dormant" with a percentage read as loss, which goes against principle 4 and J4. **Fix:** add a lapsed variant, e.g. "Welcome back. 4 concepts faded while you were away; your stages are kept. 4 short checks, one answer each, no help." Move the percentages to the skill details. Evidence: `home@lapsed-390-view.png`, `home@lapsed-1280-view.png`.
3. **[/ @ all widths, new] The first visit doesn't say what LearningTo does, and it pushes a skill the learner didn't choose.**
   - The banner says "Every concept starts as a seed", which is metaphor rather than explanation.
   - The subtitle says "pick up where you left off" to someone who has never been here.
   - The saffron button plants "Read sheet music" by default.
   - After I searched for and selected Mental addition, the saffron "Plant Read sheet music" stayed in the banner, next to a dark "Plant Mental addition" in the panel. That is two plant buttons for two different skills.

   **Fix:** explain the product in one line. Make the primary action follow the learner's selection, or make it "Choose a skill" until they pick one. Evidence: `home@new-390-view.png`, `home@new-1280-view.png`, `/tmp/lt-review/B1-after-search.png`.
4. **[/ @ 390, keyboard] The skill details sheet doesn't take focus.** It has no `role="dialog"` and no `aria-modal`. Focus stays on the list row behind the dimmed backdrop. Tab goes through hidden controls (the Ledger lines row, "How plants grow") before reaching the sheet, then leaves it again for a "Recently opened" row behind it. Oddly, opening the same skill from search does move focus to the sheet heading. **Fix:** make it a modal dialog, focus its heading when it opens, keep Tab inside it, make the background inert, and return focus to the row on close. Evidence: `/tmp/lt-review/C2-390-sheet-tab.png`.
5. **[/ @ 1280 and 390, keyboard] Focus is lost after selecting a row or planting.**
   - Moving through the levels (Music → Read sheet music → The staff) left focus on `<body>` after each Enter. Plant did the same.
   - In Chrome, Tab still lands on the next row, but a screen-reader user hears nothing.
   - The hidden status text still said "Two-digit addition. Not started" after planting.

   **Fix:** focus the new level's heading, as search already does. After planting, announce "Planted Mental addition: 1 concept is now a seed". Evidence: `/tmp/lt-review/B1-after-plant.png` and the script logs.
6. **[/ @ 768–1440] The same catalog appears twice.** In Tree view the side column "Browse areas" repeats the Music and Math rows that the tree labels already show. In List view at 1280 and 1440, the two panels are the same list side by side. **Fix:** at the top level, use the side column for learner state (checks ready, up next, recently opened). Evidence: `home@growing-1280~list-view-view.png`, `home@new-1280-view.png`.
7. **[/ @ 768–1440, Music area opened] Opening an area zooms in on bark.** The view fills with large branch segments and blank foliage circles, and none of the area's leaves or stages are visible. The tree hides exactly the state it is meant to show (principle 5). **Fix:** frame the area so its leaves stay in view. Evidence: `home@growing-1280~area-open-view.png`, `home@growing-768~area-open-view.png`.

### Minor
8. **[/ @ 1280 and 1440] Header and page edges don't line up (known defect).** The logo sits at x≈88 and the title at x≈40 at 1280 (168 and 120 at 1440). The nav ends at about 1184 while the search box ends at 1240. **Fix:** P7, one `--page-max` container for header and page. Evidence: `home@growing-1280-view.png`, `home@new-1440-view.png`.
9. **[/ @ all widths] Text smaller than 13 px.** There are 11 instances at 390 and 17 at the other widths. They include the banner line that explains the main action ("See what you can still recall…"), the Tree and List labels, "All skills" and the legend. **Fix:** P5 type scale, with banner body text at 14–16 px. Evidence: `report-*.md`.
10. **[/ search @ all widths] Search has several rough edges.**
    - The focus ring is drawn on the inner input only. It is a box that leaves out the icon and the clear button and runs into the "/" hint.
    - The results popover clips the List button (it shows "Lis") and covers "Start checks".
    - Results don't say which concepts are due, and every row carries the same "Concept" chip.
    - After Esc, ArrowDown doesn't reopen the list.
    - Two controls are both named "Clear search".

    **Fix:** put the ring on the field wrapper (`:focus-within`), reopen on ArrowDown, put status text in each result, and give the two buttons different names. Evidence: `home@growing-1280~search-view.png`, `home@growing-390~keyboard-focus-view.png`, `/tmp/lt-review/C-390-nomatch.png`.
11. **[/ @ all widths, growing and lapsed] Housekeeping panels on the main screen.**
    - "Keep this garden" prints the private learner URL in full, although its own copy says to keep it private.
    - That card uses different padding and a different button size from the rest of the page.
    - "Garden" conflicts with "skill tree".
    - "Demo clock" is visible to learners.

    **Fix:** move it behind a "Save your progress" control that copies the link without showing it, and hide Demo clock outside development. Evidence: `home@growing-1280-full.png`, `home@growing-390-full.png`.
12. **[/ @ all widths] Generic patterns and small craft issues.**
    - Buttons with arrows appended ("Start checks →", "Plant … →").
    - Middle-dot meta strings everywhere, and caps eyebrows ("AREA", "MENTAL ADDITION · CONCEPT").
    - "All skills" appears twice at 390 (panel bar and heading).
    - The subtitle leaves an orphaned "off." at 390.
    - "Fit" is set larger and bolder than − and +.
    - The breadcrumb wraps onto three lines next to the Tree/List toggle at 390.
    - The orange dashed "recently opened" ring looks like a loading spinner.

    **Fix:** P2 in the redesign, plus one size for all zoom controls. Evidence: `home@new-390-view.png`, `/tmp/lt-review/C2-390-sheet-tab.png`, `/tmp/lt-review/B1-after-search.png`.

**Automated report:** `.ui-shots/pilot-before/report-new.md`, `report-growing.md` and `report-lapsed.md`. Each run overwrites `report.md`, so I saved a copy per seed. **Failures: 1.** The `area-open` state timed out at 390. The test looks for a name ending in "Area", which Tree view labels have but List view rows don't. Screen-reader users get the same mismatch. A comparison with the older `.ui-shots/baseline` shows 0.0–0.1% change, so nothing has drifted.

**Not checked**
- Tree view at 390.
- Real screen readers, Safari and Firefox.
- Reduced motion.
- Drag and pinch zoom.
- Loading, error and stale-link states.
- Submitting a check (not allowed).
- A console 404 appeared twice in my runs (1280) and did not come back in three later tries, so its source is unknown.
- Opening `/check` sends `{"operation":"check"}`, which fetches a problem but records no answer.
- My scripts created 3 throwaway learners on the review API. I wrote only to `.ui-shots/` and `/tmp/lt-review/`.
