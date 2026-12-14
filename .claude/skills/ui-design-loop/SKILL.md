---
name: ui-design-loop
description: Design and build LearningTo screens to a high visual standard by looking at the result, not guessing. Use for any change to apps/web UI, a new screen or component, a restyle, a "make it look better" request, or a mockup in design/samples. Pins the visual reference and tokens, builds one screen at a time, screenshots it at phone and desktop width with scripts/ui-shot.mjs, critiques the screenshots, and fixes the top issues before reporting.
---

# UI design loop

## At a glance

- **See before you report.** No UI change is finished until you have screenshotted it at 390px and 1280px and looked at both images.
- **Aim at a reference.** Match the existing app, `design/samples/`, and `docs/design/valley-in-app.png` unless the user gives another target.
- **Use the tokens.** Colours, type and spacing come from `apps/web/app/globals.css`. Propose a new token before inventing a value.
- **One screen at a time.** Small scope gets real polish; ask before restyling several screens at once.

## Workflow

1. **Brief.** Restate in one line: the screen, who uses it, their goal, the mood, and the one element that must stand out. Ask only if the goal is unclear. For learning claims in copy, use the science-grounding skill.
2. **Reference.** Open the current screen first: run `bash scripts/dev.sh` in the background if nothing is on port 3000, then `node scripts/ui-shot.mjs <route>`. Look at the related mockup in `design/samples/` too.
3. **Design guidance.** Load the `frontend-design` skill for layout, type and colour judgement. Use Figma tools only when the user gives a Figma link.
4. **Build.** Change one screen. Reuse components in `apps/web/components/` and the `@theme` tokens (`bg-canvas`, `text-ink-2`, `font-display`, and so on). Keep the existing loading, error and empty states working.
5. **Look.** Run `node scripts/ui-shot.mjs <route> [more routes]`. It writes PNGs to `.ui-shots/` and exits non-zero on page errors, failed requests, a stuck loading state or sideways scrolling. Read each PNG.
6. **Critique.** Write the three biggest visual problems, checked in this order: hierarchy (one clear focal point), spacing rhythm and alignment, contrast and text size (body 16px, nothing under 13px), phone layout, and states (loading, empty, error).
7. **Fix and repeat.** Fix those three, screenshot again, and stop when the remaining issues are minor. Two or three rounds is normal.
8. **Report.** Show the user the final phone and desktop screenshots, say what changed in a line or two, and run `npm run typecheck` and `npm test` in `apps/web`.

## Notes

- Use `http://localhost:3000`, not `127.0.0.1`: `next dev` blocks its dev assets for other origins, so the page never hydrates.
- The browser tests in `apps/web/e2e` run a production build on port 3300; use them to confirm behaviour, and `ui-shot.mjs` to judge looks.
- Never mark a UI task done from code alone.
