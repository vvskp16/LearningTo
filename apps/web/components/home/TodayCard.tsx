"use client";
/**
 * Today's action card, under the hero. With checks ready it lists them and says
 * what a check is. With nothing due it says so, names when the next check comes,
 * and offers the next concept to practise. The hero's mission holds the page's
 * one saffron action and the welcome back, so this card's buttons are secondary.
 */
import Link from "next/link";
import { Plant } from "@/components/plant/Plant";
import { whenDue } from "@/lib/api/plant";
import { downloadCheckEvent } from "@/lib/calendar";
import { checksReady, startChecks } from "@/lib/home/mission";
import { RELEARN_LINE, shortDate, type Placed, type Suggestion } from "@/lib/home/today";
import { statusPhrase } from "@/lib/plant/status";
import { btn } from "@/lib/ui";

export const TODAY_HEADING_ID = "today-h";

export function HelpTag() {
  return (
    <span className="inline-flex items-center rounded-full bg-help-bg px-2 py-0.5 text-caption font-medium text-help">Help allowed</span>
  );
}

export function TodayCard({
  due,
  next,
  nextAt,
  planted,
  now,
}: {
  due: Placed[];
  /** The concept to practise next, help allowed: a missed check to relearn, or the next in a bed. */
  next: Suggestion | null;
  /** When the soonest upcoming check falls due. */
  nextAt: number | null;
  /** A skill planted moments ago on this page, with how many concepts it added. */
  planted: { title: string; concepts: number } | null;
  now: number;
}) {
  const n = due.length;
  return (
    <section aria-labelledby={TODAY_HEADING_ID} className="@container overflow-hidden rounded-xl border-2 border-deck bg-surface">
      <div className="p-4 @lg:p-6">
        {n > 0 ? (
          <>
            <h2 id={TODAY_HEADING_ID} tabIndex={-1} className="font-display text-2xl font-bold leading-tight text-balance outline-none sm:text-3xl">
              {checksReady(n)}
            </h2>
            <p className="mt-2 max-w-prose text-pretty text-ink-2">
              A check is one new question with no help. It shows what you can still do on your own, and sets when the next check
              comes.
            </p>
            <ul className="mt-4 divide-y divide-rule border-y border-rule" aria-label="Ready for a check">
              {due.map((p) => (
                <li key={p.concept.id} className="flex items-center gap-3 py-1.5">
                  <span aria-hidden="true" className="shrink-0">
                    <Plant state={p.state} name={p.concept.title} seed={p.concept.id} size={44} framed={false} className="h-auto w-8 sm:w-11" />
                  </span>
                  <span className="min-w-0 flex-1 @lg:flex @lg:items-baseline @lg:justify-between @lg:gap-4">
                    <span className="block">
                      <span className="font-semibold">{p.concept.title}</span>{" "}
                      {/* On small phones the skill name is left to screen readers, so the Start button stays on the first screen. */}
                      <span className="text-sm text-ink-2 max-xs:sr-only">in {p.skillTitle}</span>
                    </span>
                    <span className="block text-sm text-ink-2 @lg:text-right">
                      {statusPhrase(p.concept, p.state)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:gap-5">
              <Link href="/check" className={btn.secondary + " min-h-11 text-base sm:px-6"}>
                {startChecks(n)}
              </Link>
              <p className="text-sm text-pretty text-ink-2">You can stop after any one. Practice with help stays open.</p>
            </div>
          </>
        ) : planted ? (
          <>
            <h2 id={TODAY_HEADING_ID} tabIndex={-1} className="font-display text-2xl font-bold leading-tight text-balance outline-none sm:text-3xl">
              {planted.title} is planted
            </h2>
            <p className="mt-2 max-w-prose text-pretty text-ink-2">
              {planted.concepts === 1 ? "Its concept is a seed now." : `Its ${planted.concepts} concepts are seeds now.`} Start with the
              first one. Help is allowed, and nothing is marked against you.
            </p>
          </>
        ) : (
          <>
            <h2 id={TODAY_HEADING_ID} tabIndex={-1} className="font-display text-2xl font-bold leading-tight text-balance outline-none sm:text-3xl">
              {nextAt === null ? "No checks yet" : "Nothing to check today"}
            </h2>
            {nextAt !== null ? (
              <p className="mt-2 max-w-prose text-pretty text-ink-2">
                The next check comes {whenDue(nextAt, now)}, {shortDate(nextAt)}.{" "}
                <button type="button" className={btn.quiet + " px-0"} onClick={() => downloadCheckEvent(nextAt, now)}>
                  Add it to my calendar
                </button>
              </p>
            ) : (
              <p className="mt-2 max-w-prose text-pretty text-ink-2">
                Solve a concept once. Its first check opens a day after you last practise it.
              </p>
            )}
          </>
        )}

        {n === 0 && next && <UpNext next={next} />}
        {n === 0 && !next && (
          <p className="mt-4 max-w-prose text-pretty text-ink-2">
            Practise any concept from its skill bed below, or plant another skill.
          </p>
        )}
      </div>

      {n > 0 && next && (
        <div className="flex flex-col gap-3 border-t border-rule bg-sunk px-4 py-4 @lg:flex-row @lg:items-center @lg:gap-5 @lg:px-6">
          <h3 className="shrink-0 font-semibold">Afterwards, if you like</h3>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold">{next.reason === "relearn" ? `Relearn ${next.concept.title}` : next.concept.title}</span>
              <HelpTag />
            </p>
            <p className="mt-0.5 text-sm text-ink-2">
              {next.reason === "relearn" ? `In ${next.skillTitle}. ${RELEARN_LINE}` : `Next in ${next.skillTitle}. ${next.concept.summary}`}
            </p>
          </div>
          <Link href={`/practice/${next.concept.id}`} aria-label={`Try a problem: ${next.concept.title}`} className={btn.secondary + " min-h-11 shrink-0 text-sm"}>
            Try a problem
          </Link>
        </div>
      )}
    </section>
  );
}

/** With nothing due, the next concept to practise. The hero's mission carries the same step as the saffron action. */
function UpNext({ next }: { next: Suggestion }) {
  const relearn = next.reason === "relearn";
  return (
    <div className="mt-5 flex flex-col gap-4 rounded-lg bg-sunk p-4 @lg:flex-row @lg:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span aria-hidden="true" className={`shrink-0 ${next.state.stageIndex === 0 ? "flex h-8 items-end overflow-hidden" : ""}`}>
          <Plant state={next.state} name={next.concept.title} seed={next.concept.id} size={44} framed={false} />
        </span>
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{relearn ? `Relearn ${next.concept.title}` : `Up next: ${next.concept.title}`}</span>
            <HelpTag />
          </h3>
          <p className="mt-0.5 text-sm text-ink-2">
            In {next.skillTitle}. {relearn ? RELEARN_LINE : next.concept.summary}
          </p>
        </div>
      </div>
      <Link href={`/practice/${next.concept.id}`} aria-label={`Try a problem: ${next.concept.title}`} className={btn.secondary + " min-h-11 shrink-0 text-base"}>
        Try a problem
      </Link>
    </div>
  );
}
