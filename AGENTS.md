# Working in LearningTo

## At a glance

- **Start here.** Open the [Project Index](docs/README.md) before exploring product, research, design, or implementation.
- **Read in layers.** Find the topic in the index, scan the linked file's `At a glance` section, then read the sections, source code, or tests needed for the task.
- **Maintain the route.** Update the document's summary and its index entry when its scope, status, decisions, or path change.

## Which source to use

- For product intent, start with [Product Vision and Strategy](docs/strategy/product-vision-and-strategy.md). Use the relevant requirements document for feature detail and the [roadmap](docs/strategy/product-roadmap.md) for sequencing and decision gates.
- For evidence, follow the research links. Preserve each finding's evidence grade, population, and limits. Treat hypotheses, historical notes, and drafts according to their stated status.
- For current behavior, check the relevant code and tests. When implementation differs from product intent, record the gap and the source for each.
- For UI work in `apps/web` or `design/samples`, follow the [UI design loop skill](.claude/skills/ui-design-loop/SKILL.md): screenshot each change at phone and desktop width with `scripts/ui-shot.mjs` and review the images before reporting.

## Documentation rules

1. In project-authored Markdown, put `## At a glance` after the title and any status or date. Keep required frontmatter above the title. Use short bullets, one per important decision, finding, or open question. Include qualifiers that change how the reader should act.
2. Give every document a relative link in the [Project Index](docs/README.md). Use the filename and a one-line takeaway that helps someone choose it. A topic with more detail belongs in its owning document. Link that document from related files.
3. For additions, moves, and substantive edits, update the summary, index entry, and affected links in the same change. Check for missing or stale entries, confirm changed links resolve, and run `git diff --check`.
4. Use the [documentation-maintenance skill](.agents/skills/documentation-maintenance/SKILL.md) when changing documentation or skills. The [skill section in the Project Index](docs/README.md#skills-and-repository-instructions) explains when to use each skill.
