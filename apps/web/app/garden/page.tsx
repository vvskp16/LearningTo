import "../tree.css";
import { AppHeader } from "@/components/app/AppHeader";
import { GardenLab } from "@/components/garden/GardenLab";
import { RecallGauge } from "@/components/garden/Gauges";
import { Plant } from "@/components/plant/Plant";
import { HEALTH_LABEL } from "@/lib/plant/lifecycle";
import { STAGE_EARNED_BY, stageName } from "@/lib/plant/stage-words";
import { declineSamples, lifecycleSamples } from "@/lib/plant/samples";

const MEANINGS = [
  {
    group: "Earned, never lost",
    items: [
      ["Stem and branches", "How far the concept has come, from first try to first recall alone."],
      ["Blossom", "You recalled it alone on an unseen problem, a day or more after you last practised it."],
      ["Fruit", "Sets when you recall it again on a later day, a week or more after you last practised it. Ripens from green to red when a recall holds for a month, with checks passed on three different days."],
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
      ["Roots", "How long the memory holds, shown as the roots bar beside a plant. They deepen with every well-spaced recall and never die."],
      ["Winter buds", "On a dormant plant: bare branches with buds. The roots are alive and one check wakes it."],
    ],
  },
  {
    group: "What you do",
    items: [
      ["Rain", "Practice, with or without help. It waters the soil but cannot make the plant grow."],
      ["Pollen rising", "Recalling it on your own. When that earns a stage, the plant grows there leaf by leaf."],
    ],
  },
] as const;

export const metadata = { title: "How skills grow · LearningTo" };

/**
 * How skills grow: the same night world as Home, so the two pages read as one place. The same frame, title, glass
 * cards and plant look; each section is a card on the sea the island planet floats in, and every plant here is the
 * glasshouse plant you meet on the islands.
 */
export default function GardenExplainer() {
  const stages = lifecycleSamples();
  const decline = declineSamples();

  return (
    <div className="tree-shell world-shell">
      <AppHeader current="garden" plants={false} />
      <main className="tree-frame world space-y-6 pb-16 pt-8">
        <header>
          <h1 className="tree-title">How skills grow</h1>
          <p className="world-lede">
            Each skill on your planet is a plant. Practice waters the soil; recalling it on your own, days later, is
            what makes it grow. When recall fades the plant shows it slowly, and one check brings it back.
          </p>
          <nav aria-label="On this page" className="world-chips mt-5">
            <a className="world-chip" href="#life-h">Seed to fruit</a>
            <a className="world-chip" href="#fade-h">When recall fades</a>
            <a className="world-chip" href="#parts-h">What each part means</a>
            <a className="world-chip" href="#lab-h">Grow one yourself</a>
          </nav>
        </header>

        {/* the whole lifecycle, seed to fruit */}
        <section aria-labelledby="life-h" className="tree-card rounded-xl border p-5 sm:p-6">
          <h2 id="life-h" tabIndex={-1} className="world-h2 scroll-mt-6">From seed to ripe fruit</h2>
          <p className="world-sub">Each stage is earned by one thing you did. Growth is never taken away.</p>
          {/* On phones this row scrolls sideways inside the card, so it takes focus and arrow keys like any
              scroller; the next plant peeks in at the edge. From 768 px it is a grid: four across, then seven. */}
          <ol tabIndex={0} aria-label="The seven growth stages" className="mt-6 flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:gap-x-4 md:gap-y-8 md:overflow-visible md:pb-0 lg:grid-cols-7 lg:gap-x-3">
            {stages.map(({ stage, state }, i) => (
              <li key={stage} className="w-36 shrink-0 snap-start md:w-auto">
                <Plant state={state} name="An example concept" seed="garden-example" look="glasshouse" phase={i * 0.45} size={180} className="mx-auto h-auto w-full" />
                <p className="world-step mt-2">{i + 1}</p>
                <h3 className="font-display text-lg font-bold leading-tight">{stageName(stage)}</h3>
                <p className="mt-0.5 text-sm text-ink-2">{STAGE_EARNED_BY[stage]}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* the slow decline, and the revival */}
        <section aria-labelledby="fade-h" className="tree-card rounded-xl border p-5 sm:p-6">
          <h2 id="fade-h" tabIndex={-1} className="world-h2 scroll-mt-6">When recall fades, the plant shows it</h2>
          <p className="world-sub">
            One concept, last recalled on day 9, then left alone. The leaves dull and droop first, then fall. The roots
            hold, so nothing is lost.
          </p>
          {/* Scrolls sideways on phones like the stages above; three across from 768 px, six from 1024 px. */}
          <ol tabIndex={0} aria-label="Fading over time, then one check later" className="mt-6 flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:gap-x-4 md:gap-y-8 md:overflow-visible md:pb-0 lg:grid-cols-6 lg:gap-x-3">
            {decline.map(({ daysSinceRecall, revived, state }) => (
              <li
                key={revived ? "revived" : daysSinceRecall}
                className={`w-44 shrink-0 snap-start md:w-auto ${revived ? "md:border-l md:border-rule md:pl-3" : ""}`}
              >
                <Plant state={state} name="An example concept" seed="garden-example" look="glasshouse" size={180} className="mx-auto h-auto w-full" />
                <h3 className="mt-2 font-display text-lg font-bold">{revived ? "One check later" : HEALTH_LABEL[state.health]}</h3>
                <p className="mb-2 text-sm text-ink-2">
                  {revived ? `Recalled alone, so it's lush, and it held long enough to ripen.` : `${daysSinceRecall} days without recall`}
                </p>
                <RecallGauge recall={state.recall} label="Recall" />
              </li>
            ))}
          </ol>
        </section>

        {/* what each part means */}
        <section aria-labelledby="parts-h" className="tree-card rounded-xl border p-5 sm:p-6">
          <h2 id="parts-h" tabIndex={-1} className="world-h2 scroll-mt-6">What each part means</h2>
          <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-4">
            {MEANINGS.map(({ group, items }) => (
              <div key={group} className="world-group">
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
        </section>

        {/* try it */}
        <section aria-labelledby="lab-h" className="tree-card rounded-xl border p-5 sm:p-6">
          <h2 id="lab-h" tabIndex={-1} className="world-h2 scroll-mt-6">Grow one yourself</h2>
          <p className="world-sub mb-6">Practise, take checks and let time pass. Watch what grows it and what only waters it.</p>
          <GardenLab />
          <p className="mt-4 text-sm text-ink-3">
            Recall follows the FSRS forgetting curve. This sandbox uses a simple stand-in for memory strength; your real
            plants use the FSRS scheduler on the server.
          </p>
        </section>
      </main>
    </div>
  );
}
