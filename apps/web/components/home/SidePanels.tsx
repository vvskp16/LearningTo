"use client";
/** Today's side column: upcoming checks by day, and concepts opened lately. */
import Link from "next/link";
import { StageIcon } from "@/components/tree/StageGlyph";
import { stateWords, type CheckDay, type Placed } from "@/lib/home/today";
import { openedWhen, type RecentEntry } from "@/lib/tree/recent";
import type { SkillTree } from "@/lib/tree/catalog";

export function NextChecks({ days }: { days: CheckDay[] }) {
  if (days.length === 0) return null;
  return (
    <section aria-labelledby="next-checks-h" className="tree-card p-4">
      <h2 id="next-checks-h" className="font-display text-lg font-bold">Next checks</h2>
      <p className="mt-1 text-sm text-ink-2">Nothing to do for these until the day comes.</p>
      <ol className="mt-2 divide-y divide-rule">
        {days.map((d) => (
          <li key={d.day} className="flex gap-3 py-2.5">
            <p className="w-24 shrink-0">
              <span className="block text-sm font-semibold">{d.label}</span>
              <span className="block text-caption text-ink-3">{d.date}</span>
            </p>
            <ul className="flex min-w-0 flex-1 flex-col gap-2">
              {d.items.map((p) => (
                <li key={p.concept.id} className="flex gap-2">
                  <span className="pt-0.5"><StageIcon stage={p.state.stage} health={p.state.health} size={18} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug">{p.concept.title}</span>
                    <span className="block text-caption text-ink-2">{stateWords(p.concept, p.state)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function RecentlyOpened({
  recent,
  placed,
  tree,
  now,
  onOpen,
}: {
  recent: RecentEntry[];
  /** Planted concepts by id. */
  placed: Map<string, Placed>;
  tree: SkillTree;
  now: number;
  onOpen: (conceptId: string) => void;
}) {
  const rows = recent
    .map((r) => {
      const p = placed.get(r.conceptId);
      const nodeId = tree.byConcept.get(r.conceptId);
      const node = nodeId ? tree.nodes.get(nodeId) : undefined;
      if (!node) return null;
      const skill = node.skillId ? tree.nodes.get(`s-${node.skillId}`)?.title : undefined;
      return {
        r,
        p,
        title: node.title,
        href: p ? `/skills/${p.skillId}?c=${r.conceptId}` : `/tree?at=${nodeId}`,
        where: p ? p.skillTitle : (skill ?? ""),
      };
    })
    .filter((x) => x !== null);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="recent-h" className="tree-card p-4">
      <h2 id="recent-h" className="font-display text-lg font-bold">Recently opened</h2>
      <ul className="mt-2 divide-y divide-rule">
        {rows.map(({ r, p, title, href, where }) => (
          <li key={r.conceptId}>
            <Link href={href} onClick={() => onOpen(r.conceptId)} className="flex min-h-11 items-center gap-3 rounded-md px-1 py-2 hover:bg-sunk">
              <StageIcon stage={p?.state.stage ?? null} health={p?.concept.memory ? p.state.health : null} size={20} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug">{title}</span>
                <span className="block text-caption text-ink-2">
                  {where ? `${where}, opened` : "Opened"} {openedWhen(r.at, now).toLowerCase()}
                  {p ? "" : ". Not planted yet"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
