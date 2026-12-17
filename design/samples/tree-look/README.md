# Tree look mockup

Status: Approved and built (2026-12-16). The look is in `apps/web` on Today (`components/home/`) and `/tree` (`components/tree/`); see the design-system decision of 2026-12-16. Built change from this mockup: leaves were first few, opaque and muted behind the wood (the mockup's 2.5x translucent leaves were dropped at the founder's request). On 2026-12-17 the founder asked for the richer look, so `/tree` now has a dense, glossy, opaque canopy, and the scene fills the window; a second pass the same day matched the target's single glass bar, curved boughs and zoomed-in scene (see the design-system decision); a third pass after an independent side-by-side review thickened the boughs and trunk, made leaves fewer and larger and added the selection glow.

## At a glance

- Goal: make the skill tree look like the founder's target image (`gemini-target.webp`) while keeping our honest words.
- Files: `index.html` (1280x800 desktop, selected Treble clef notes), `phone.html` (390x844, selected Bass clef notes, check ready), screenshots `index.png` and `phone.png`.
- Plant art is seven `<symbol>`s in the inline sprite at the top of each HTML file (`plant-seed`, `-sprout`, `-seedling`, `-blossom`, `-green`, `-ripe`, `-faded`), drawn on a 72x72 box with gradient fills. Use `<use href="#plant-blossom" width="72" height="72"/>`. Gradient ids are prefixed `pg-`.
- Static only: halo, glow and mist are fixed; no animation, no particles. Text is 13px or more.
- Fonts are the system stack here; swap in the app's fonts on build.
- Open question: the target and the brief say "of 8" stages; `GROWTH_STAGES` in `lifecycle.ts` has 7 (seed to ripe fruit), so the card bar shows 7 segments.
- Needs founder decision: the mockup has no sapling plant (the legend lists sapling under Practised); the "Seedling" art stands in.

## Visual decisions

- Stage: teal-black radial light, vignette, blurred mist ellipses.
- Tree: tapered branches built from centrelines, layered brown tones (dark base to warm highlight), bark noise filter, cool rim light, 2.5x leaf density with three translucent leaf gradients; far branches dimmer and blurred.
- Lit path: trunk base to the selected plant, a warm-to-cyan blurred glow with a bright core line. Selected plant has a soft teal halo and thin ring.
- Labels: concept name in white semibold, one status line in the stage colour, dark text outline for legibility on branches.
- Area names large, faint, uppercase on boughs; skill name as a glowing pill at the trunk base.
- Glass: header, info card, minimap, controls bar share one translucent dark style.
- Phone: card becomes a bottom sheet, controls become an icon strip above it, minimap hidden, only the selected, check-ready and nearby plants are named (others open on tap).

## Wording mapping

| Target | Ours |
| --- | --- |
| Fruit, Mastered | Ripe fruit, Held a month |
| Flower, Proficient | Blossom, Recalled |
| Needs Spaced Review, 3 days overdue | Faded, Check ready (saffron ring) |
| Seed, Locked (Requires X) | Seed, Needs X first (no lock) |
| Sprout, In Progress 42% | Sprout, Practised, no check held yet (no percentage) |
| Canopy maturity, streak, Water Tree | "Stages earned" count and "4 checks ready" |
| Resume Practice / Review Flashcards | Practise or Take the check (when due) / Open skill |
| Progress bar, 100% Retained | Stages earned of 7 |

## Remaining differences from the target

- The target is a soft painterly render; this is vector, so the trunk and leaves look cleaner and flatter, and the glow vein is a plain line rather than a swirling light in the wood.
- Target branches twist and fork finely; ours are a few smooth curves, and the trunk is still sturdier.
- Target leaves are glossy and sharp; ours are translucent flat gradients and can read hazy.
- The faded plant is small and less expressive than the target's drooping flower.
- No watering-can or condition icons, no browser frame, no sparkle button.
- Phone shows fewer labels than the desktop.
