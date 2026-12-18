# Working in LearningTo

## At a glance

- **Start here.** Open the [Project Index](docs/README.md) before exploring product, research, design, or implementation.
- **Read in layers.** Find the topic in the index, scan the linked file's `At a glance` section, then read the sections, source code, or tests needed for the task.
- **Maintain the route.** Update the document's summary and its index entry when its scope, status, decisions, or path change.

## Which source to use

- For product intent, start with [Product Vision and Strategy](docs/strategy/product-vision-and-strategy.md). Use the relevant requirements document for feature detail and the [roadmap](docs/strategy/product-roadmap.md) for sequencing and decision gates.
- For evidence, follow the research links. Preserve each finding's evidence grade, population, and limits. Treat hypotheses, historical notes, and drafts according to their stated status.
- For current behavior, check the relevant code and tests. When implementation differs from product intent, record the gap and the source for each.

## Design and UI work

- **Process.** For any change in `apps/web` or `design/samples`, follow the [UI design loop skill](.claude/skills/ui-design-loop/SKILL.md). It separates maintenance from redesign and requires a review of the rendered result before reporting.
- **Targets.** A picture the screen must look like is saved in [`design/reference/`](design/reference/README.md) and listed in its `targets.json` before work starts. Build to the file, never to a description of it. `node scripts/ui-target-check.mjs` scores the build, and a screen with a target is not done below its minimum. No screen has one now: the tree targets were retired on 2026-12-18.
- **Priority when design guidance conflicts.**
  1. The user's request for this task.
  2. Approved rules in the [design system](docs/design/design-system.md). A redesign may propose changes, which wait for approval.
  3. The UI design loop skill, for process.
  4. The `frontend-design` skill, for visual judgement where the spec is silent and when exploring a redesign.
  5. The `design` plugin's review skills (accessibility, critique, UX copy), as checklists.
- **Not for this app's UI.** `brand-guidelines`, `theme-factory`, `canvas-design`, `algorithmic-art` and `web-artifacts-builder` style other artifacts, not LearningTo screens.
- **Chat style stays in chat.** Formatting preferences for chat replies, such as visual-first answers, short labels and collapsed details, apply to replies only. They never shape product UI, copy or layout. Repository documents follow the documentation rules below.

## Documentation rules

1. In project-authored Markdown, put `## At a glance` after the title and any status or date. Keep required frontmatter above the title. Use short bullets, one per important decision, finding, or open question. Include qualifiers that change how the reader should act.
2. Give every document a relative link in the [Project Index](docs/README.md). Use the filename and a one-line takeaway that helps someone choose it. A topic with more detail belongs in its owning document. Link that document from related files.
3. For additions, moves, and substantive edits, update the summary, index entry, and affected links in the same change. Check for missing or stale entries, confirm changed links resolve, and run `git diff --check`.
4. Use the [documentation-maintenance skill](.agents/skills/documentation-maintenance/SKILL.md) when changing documentation or skills. The [skill section in the Project Index](docs/README.md#skills-and-repository-instructions) explains when to use each skill.
