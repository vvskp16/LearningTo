---
name: documentation-maintenance
description: Keep LearningTo's Project Index and document summaries accurate when adding, revising, moving, or retiring a product, research, design, engineering, or skill document. Use when updating a decision or repairing navigation.
---

# Documentation maintenance

## At a glance

- Open the Project Index and locate the document that owns the topic.
- Write one short bullet per important decision, finding, or open question near the top of each document.
- Update the index and links as part of the same change, and verify that the summary is faithful to the body.

## Workflow

1. Read the [Project Index](../../../docs/README.md) and the relevant document's summary. Check the underlying sections before changing a claim. Prefer adding to the document that already owns the topic.
2. Keep any frontmatter first, followed by the title, optional status or date, and `## At a glance`. Use short bullets that name the decision or finding directly. Carry over an important condition such as draft status, the evidence grade, or a known implementation gap.
3. Add or update the index row using a Markdown link relative to the index, with the filename visible in the label. Give one sentence that tells the reader what the document answers. For a skill, say when to use it and link its supporting references.
4. When moving or retiring a file, search for references to its old path with `rg --hidden` and update the links and index. Keep specialized navigation, such as the science dossier list, aligned with the Project Index.
5. Before finishing, compare the index against project-authored Markdown under the repository root, `docs/`, `apps/`, and the skill directories. Open changed relative links and section links, reread the one-liners against their source, and run `git diff --check`.

## Example

- In a research summary, write “Test whether learner-by-capability effects improve recall forecasts beyond FSRS-5 on held-out responses.”
- In the index, describe the same document as “Retention model and validation plan for learner, topic, and learner-by-topic effects.”
