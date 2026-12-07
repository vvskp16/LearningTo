# LearningTo web

Next.js, React and Tailwind. The garden is drawn from shapes only (SVG), driven by a pure model.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # lifecycle model tests
npm run typecheck
npm run build
```

## How a concept becomes a plant

| File | What it does |
| --- | --- |
| `lib/plant/recall.ts` | FSRS forgetting curve, plus a stand-in stability estimate until the scheduler exists |
| `lib/plant/lifecycle.ts` | Evidence in, plant state out: growth stage (earned, never lost) and health (recall today) |
| `components/plant/Plant.tsx` | Draws any state: stem, leaves, blossoms, fruit, roots, soil, rain and the water pulse |
| `components/garden/GardenLab.tsx` | Interactive: practise, take checks, let time pass |

Growth: seed, sprout, seedling, sapling, blossom, green fruit, ripe fruit.
Health: lush, thirsty, wilting, withering, dormant. Roots never die, so one successful check revives any plant.
