---
name: web-engineering
description: Use to plan, build, or verify a LearningTo web change involving Next.js, API integration, state, responsive layouts, interaction, accessibility, or browser tests.
---

# Web engineering

## At a glance

- Map the journey to existing routes, components, and API contracts.
- Build with existing tokens and components. Handle request and recovery states.
- Verify the rendered task and preserve learning rules.

## Workflow

1. Read the [web guide](../../../apps/web/README.md), [design system](../../../docs/design/design-system.md), and browser tests for the affected flow. Locate the source of state, shared components, API contract, and the smallest safe edit. Check the framework docs when behavior is version-dependent.
2. Use the existing responsive layout, tokens, and accessible controls. Handle loading, empty, success, error, retry, and focus. Check that stale requests and retries cannot change the wrong state. Flag API or learning-rule changes before sending an incompatible request or modifying shared behavior.
3. Run types and focused tests. Use a seeded or disposable browser session for the primary journey and a recovery path. Check keyboard access, touch targets, wrapping and feedback at relevant widths. Review the screenshots and use the [UI review checklist](../../../docs/design/review-checklist.md) where applicable.
4. Return exact files, routes, state changes, tests, and an evidence link. Report an integration boundary or unchecked state to the lead.
