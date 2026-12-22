# Reviewer and founder agreement

## At a glance

- **One row per screen** that had a visual review and then a founder verdict. The visual reviewer's verdict comes from its `review.json` (`design` score and walkthrough), the founder's from his message.
- **Agreement** = rows where both said pass or both said fail. A "Missed" row (the founder failed something no review looked at) counts against agreement. Report it in the weekly agent setup review. Below 80% over the last 10 rows, tighten the reviewer: read the misses, change `.claude/agents/visual-reviewer.md` or add a calibration example.
- **Started 2026-12-22.** The first rows are today's three misses (CAL-5 to CAL-7): flows no review looked at, which the founder then failed. A flow nobody reviewed counts as a miss, not as agreement. Earlier screens were not scored by the reviewer.
- **Misses count, not only looks.** A row is added whenever the founder fails something a review passed, interaction and layout included, with the escape ID in the note.

| Date | Screen | PR or commit | Reviewer verdict (weighted score) | Founder verdict | Agree | Note |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-22 | /learn, help level switched back and forth | PR 22 (a5e7da2) | Not reviewed: the PR 22 review covered the home recall card, from CI stills | Fail (CAL-5) | Missed | Escape E-1. Stills could not show text piling up. |
| 2026-12-22 | Page changes between Home, /learn and garden | PR 22 (a5e7da2) | Not reviewed: no review looks at movement between pages | Fail (CAL-6) | Missed | Escape E-2. No video, so no reviewer could see a cut. |
| 2026-12-22 | /learn and app frame layout | PR 22 (a5e7da2) | Not reviewed: no review looks at the app frame as a whole | Fail (CAL-7) | Missed | Escape E-3. The checklist had no external-conventions rule. |
