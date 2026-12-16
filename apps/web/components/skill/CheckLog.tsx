/**
 * "Your checks": every check on one concept, newest first, so the learner can see what each
 * stage rests on and which checks did not count. Practice is summed up separately below it.
 */
import { StageIcon } from "@/components/tree/StageGlyph";
import { attemptsOf } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { CHECK_STAGE_WORD, checkDate, checkRows, noChecksYet, practiceSummary } from "@/lib/plant/evidence";

export function CheckLog({ concept, now }: { concept: ApiConcept; now: number }) {
  const attempts = attemptsOf(concept).filter((a) => a.at <= now);
  const rows = checkRows(attempts, now);
  const practice = practiceSummary(attempts);

  return (
    <section aria-labelledby="checks-h" className="border-t border-rule pt-4">
      <h3 id="checks-h" className="text-sm font-semibold">Your checks</h3>
      {rows.length === 0 ? (
        <p className="mt-1 text-sm text-ink-2">{noChecksYet(concept.memory, now)}</p>
      ) : (
        <ol className="mt-1 divide-y divide-rule">
          {rows.map((r, i) => (
            <li key={`${r.at}-${i}`} className="flex gap-3 py-2">
              <time dateTime={new Date(r.at).toISOString()} className="w-16 shrink-0 text-sm text-ink-2">
                {checkDate(r.at, now)}
              </time>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className={`font-semibold ${r.held ? "text-grow" : "text-ink"}`}>{r.result}</span>
                  <span className="text-ink-2"> · {r.gap}</span>
                </p>
                {r.note && <p className="text-caption text-ink-3">{r.note}</p>}
                {r.unlocked && (
                  <p className="mt-0.5 flex items-center gap-1 text-caption font-medium text-grow">
                    <StageIcon stage={r.unlocked} health="lush" size={16} />
                    New stage: {CHECK_STAGE_WORD[r.unlocked]}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {practice && <p className="mt-2 text-caption text-ink-3">{practice}</p>}
    </section>
  );
}
