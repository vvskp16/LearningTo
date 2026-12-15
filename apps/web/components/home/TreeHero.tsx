import Link from "next/link";
import { useRef } from "react";
import type { ApiGarden } from "@/lib/api/types";
import type { Placed } from "@/lib/home/today";
import { useTreeStyle, type TreeStyle } from "./TreeSettings";
import { BranchScene } from "./BranchScene";
import "./tree-hero.css";

function HeroHeader({ count }: { count: number }) {
  const evidence = useRef<HTMLDialogElement>(null);
  return (
    <header className="th-header">
      <a href="#skill-home" className="th-brand">
        <svg viewBox="0 0 34 34" width="34" height="34" fill="#72e0aa" aria-hidden="true">
          <path d="M16 23Q5 24 2 10Q18 10 16 23M19 19Q18 5 33 3Q31 18 19 19" />
          <path d="M18 31Q16 15 27 9M18 27Q15 19 7 14" fill="none" stroke="#54b48a" strokeWidth="2" />
        </svg>
        <span>
          <strong>LearningTo</strong>Skills that stay after time away
        </span>
      </a>
      <nav aria-label="LearningTo">
        <a href="#skill-home" aria-current="page">
          Home (3D Skill Tree)
        </a>
        <a href="#progress">My Progress</a>
        <Link href="/garden">Methodology</Link>
        <button onClick={() => evidence.current?.showModal()}>Evidence &amp; Pilot</button>
      </nav>
      <div className="th-account">
        <a href="#mission">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="2" y="3" width="12" height="12" rx="2" />
            <path d="M2 7H14M5 1V5M11 1V5" />
          </svg>
          Today’s Task <b>{count ? count + " Due" : "0 Due"}</b>
        </a>
        <a href="#progress" aria-label="View learner progress">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <circle cx="13" cy="13" r="13" fill="#a2c3c5" />
            <circle cx="13" cy="10" r="5" fill="#21424a" />
            <path d="M4 22Q6 16 13 16T22 22Q13 30 4 22" fill="#21424a" />
          </svg>
        </a>
      </div>
      <dialog ref={evidence} aria-labelledby="pilot-heading">
        <h2 id="pilot-heading">Evidence &amp; Pilot</h2>
        <p>
          The pilot covers reading sheet music and mental addition. Each concept grows from your own practice and recall
          checks.
        </p>
        <p>
          Practice lets you use help. A later check asks for recall on your own. Ripe fruit records a successful check
          after a month, with no guarantee of permanent recall.
        </p>
        <button className="th-action" onClick={() => evidence.current?.close()}>
          Close
        </button>
      </dialog>
    </header>
  );
}

const LEAF = "M0 -8C5 -5 6 2 0 8C-6 2 -5 -5 0 -8Z";
const APPLE = "M0 -5C-2 -8 -9 -7 -8 0C-7 6 -3 8 0 7C3 8 7 6 8 0C9 -7 2 -8 0 -5Z";

/** One drawing per stage, matching the markers on the tree, so a glance at the key is enough. */
function Legend({ style }: { style: TreeStyle }) {
  const keys: [string, React.ReactNode][] = [
    ["Not planted", <circle key="o" r="5" fill="#15353b" stroke="#93bec3" strokeWidth="1.4" />],
    ["Planted", <path key="b" d={LEAF} fill="#c6e38e" transform="scale(0.55 0.85)" />],
    ["Practised", <path key="l" d={LEAF} fill={style.leaf.color} />],
    [
      "Recalled",
      <g key="f" fill={style.flower.color}>
        {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cy="-4.4" rx="3" ry="4.2" transform={`rotate(${r})`} />)}
        <circle r="2" fill="#f0b52e" />
      </g>,
    ],
    ["Held a week", <path key="g" d={APPLE} fill="#9bc657" />],
    ["Held a month", <path key="r" d={APPLE} fill={style.fruit.color} />],
  ];
  return (
    <ul className="th-legend" aria-label="What each marker means">
      {keys.map(([label, glyph]) => (
        <li key={label}>
          <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true">
            {glyph}
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}

type Props = { garden: ApiGarden; due: Placed[]; next: Placed | null };

export function TreeHero({ garden, due, next }: Props) {
  const [style, setStyle] = useTreeStyle();
  const fresh = garden.beds.length === 0;
  const task = due[0] ?? next;
  const href = due.length ? "/check" : next ? "/practice/" + next.concept.id : fresh ? "#first-h" : "#progress";
  return (
    <section className="th-home" id="skill-home" aria-label="Interactive skill tree">
      <HeroHeader count={due.length} />
      <div className="th-stage">
        <Legend style={style} />
        <BranchScene garden={garden} style={style} setStyle={setStyle}>
          <aside className="th-panel th-mission" id="mission">
            <strong>Today’s mission: one thing to do</strong>
            <h2>{due.length ? "Ready for a check" : fresh ? "Plant your first skill" : "All checks clear"}</h2>
            <p>
              {due.length
                ? "Try one new question on your own to see what you remember."
                : fresh
                  ? "Choose a skill and try a concept with help. Come back tomorrow to try it on your own."
                  : "Nothing is due today. You can keep practising with help."}
            </p>
            <p>
              <b>Up next:</b>{" "}
              {task
                ? task.skillTitle + " · " + task.concept.title
                : fresh
                  ? "Read sheet music or practise mental addition."
                  : "Explore your skill beds."}
            </p>
            <Link href={href} className="th-action">
              {due.length
                ? "Start Next Skill Check"
                : next
                  ? "Start Practice"
                  : fresh
                    ? "Choose a Skill"
                    : "View My Skills"}
            </Link>
          </aside>
        </BranchScene>
      </div>
      <footer>
        <span>
          <b>The Core Loop</b> &nbsp; Plant → Try &amp; Learn → Return &amp; Check → Relearn or Extend
        </span>
      </footer>
    </section>
  );
}
