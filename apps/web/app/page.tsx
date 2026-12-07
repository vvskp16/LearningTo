import { GardenLab } from "@/components/garden/GardenLab";
import { RecallGauge } from "@/components/garden/Gauges";
import { Plant } from "@/components/plant/Plant";
import { HEALTH_LABEL, STAGE_EARNED_BY, STAGE_LABEL } from "@/lib/plant/lifecycle";
import { declineSamples, lifecycleSamples } from "@/lib/plant/samples";

const MEANINGS = [
  {
    group: "Earned, never lost",
    items: [
      ["Stem and branches", "How far the concept has come, from first try to first recall alone."],
      ["Blossom", "You recalled it alone a day or more later."],
      ["Fruit", "One for each check that held. It ripens once it holds for a month."],
    ],
  },
  {
    group: "Recall today",
    items: [
      ["Leaf colour and droop", "Fade slowly as predicted recall drops below 90%."],
      ["Soil", "Dark and moist when recall is strong; pale and cracked when it has faded."],
      ["Fallen leaves and fruit", "Recall has faded for weeks. They lie on the soil, still yours."],
    ],
  },
  {
    group: "Long-term memory",
    items: [
      ["Roots", "How long the memory holds. They deepen with every well-spaced recall and never die."],
      ["Bud at the base", "On a dormant plant: the roots are alive and one check wakes it."],
    ],
  },
  {
    group: "What you do",
    items: [
      ["Rain", "Practice, with or without help. It waters the soil but cannot make the plant grow."],
      ["Water rising", "Recalling it on your own. It travels from the roots to the leaves."],
    ],
  },
] as const;

export default function Home() {
  const stages = lifecycleSamples();
  const decline = declineSamples();

  return (
    <main>
      <header className="bg-deck text-on-deck">
        <div className="mx-auto flex max-w-6xl items-center gap-3 border-b border-deck-rule px-6 py-3">
          <span className="grid size-7 place-items-center rounded bg-action font-display text-[13px] font-bold text-on-action">Lt</span>
          <span className="font-display text-lg font-bold">LearningTo</span>
        </div>
        <div className="mx-auto max-w-6xl px-6 pb-10 pt-9">
          <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-balance md:text-5xl">
            A concept grows only from what you remember
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-on-deck-2">
            Practice waters the soil. Recalling it on your own, days later, is what makes it grow. When recall fades, the
            plant shows it slowly, and one check brings it back.
          </p>
        </div>
      </header>

      {/* the whole lifecycle, seed to fruit */}
      <section aria-labelledby="life-h" className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h2 id="life-h" className="font-display text-2xl font-bold">From seed to ripe fruit</h2>
          <p className="mt-1 text-ink-3">Each stage is earned by one thing you did. Growth is never taken away.</p>
          <ol className="mt-8 -mx-6 flex snap-x gap-2 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0">
            {stages.map(({ stage, state }, i) => (
              <li key={stage} className="w-40 shrink-0 snap-start md:w-auto">
                <Plant state={state} name={`stage-${stage}`} size={180} className="mx-auto h-auto w-full" />
                <p className="mt-2 font-mono text-xs text-ink-3">{i + 1}</p>
                <h3 className="font-display text-lg font-bold leading-tight">{STAGE_LABEL[stage]}</h3>
                <p className="mt-0.5 text-sm text-ink-2">{STAGE_EARNED_BY[stage]}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* the slow decline, and the revival */}
      <section aria-labelledby="fade-h" className="border-b border-rule">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h2 id="fade-h" className="font-display text-2xl font-bold">When recall fades, the plant shows it</h2>
          <p className="mt-1 max-w-3xl text-ink-3">
            One concept, last recalled on day 9, then left alone. The leaves dull and droop first, then fall. The roots
            hold, so nothing is lost.
          </p>
          <ol className="mt-8 -mx-6 flex snap-x gap-3 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
            {decline.map(({ daysSinceRecall, revived, state }) => (
              <li
                key={revived ? "revived" : daysSinceRecall}
                className={`w-44 shrink-0 snap-start md:w-auto ${revived ? "md:border-l md:border-rule md:pl-3" : ""}`}
              >
                <Plant state={state} name="decline" size={180} className="mx-auto h-auto w-full" />
                <h3 className="mt-2 font-display text-lg font-bold">{revived ? "One check later" : HEALTH_LABEL[state.health]}</h3>
                <p className="mb-2 text-sm text-ink-2">
                  {revived ? `Recalled alone, so it's lush, and it held long enough to ripen.` : `${daysSinceRecall} days without recall`}
                </p>
                <RecallGauge recall={state.recall} label="Recall" />
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* what each part means */}
      <section aria-labelledby="parts-h" className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h2 id="parts-h" className="font-display text-2xl font-bold">What each part means</h2>
          <div className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-4">
            {MEANINGS.map(({ group, items }) => (
              <div key={group} className="border-t-2 border-ink pt-3">
                <h3 className="font-display text-base font-bold">{group}</h3>
                <dl className="mt-2 space-y-3">
                  {items.map(([term, meaning]) => (
                    <div key={term}>
                      <dt className="font-medium">{term}</dt>
                      <dd className="text-sm text-ink-2">{meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* try it */}
      <section aria-labelledby="lab-h">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h2 id="lab-h" className="font-display text-2xl font-bold">Grow one yourself</h2>
          <p className="mb-6 mt-1 text-ink-3">Practise, take checks and let time pass. Watch what grows it and what only waters it.</p>
          <GardenLab />
          <p className="mt-4 text-sm text-ink-3">
            Recall follows the FSRS forgetting curve. Memory strength comes from a simple stand-in until the scheduler
            service is built.
          </p>
        </div>
      </section>
    </main>
  );
}
