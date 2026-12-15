import Link from "next/link";
import { useState } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { welcomeLine, type Placed, type WelcomeBack } from "@/lib/home/today";
import { useTreeStyle, type TreeStyle } from "./TreeSettings";
import { BranchScene } from "./BranchScene";
import "./tree-hero.css";

function MissionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return href.startsWith("#") ? (
    <a href={href} className="th-action">{children}</a>
  ) : (
    <Link href={href} className="th-action">{children}</Link>
  );
}

function Legend({ style }: { style: TreeStyle }) {
  // Rendered only in the browser (Today waits for the learner's data), so the media query is safe here.
  const [open, setOpen] = useState(() => !window.matchMedia("(max-width: 820px)").matches);
  return (
    <aside className="th-panel th-legend">
      <h2>Explore your skill tree</h2>
      <p>Each tip is one concept. Select it to see what earned its stage.</p>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>What the markers mean</summary>
        <ul>
          <li>Open tip · Not planted</li>
          <li>Seed · Planted</li>
          <li style={{ "--dot": style.leaf.color } as React.CSSProperties}>Leaf · Practised</li>
          <li style={{ "--dot": style.flower.color } as React.CSSProperties}>Blossom · Recalled after a day</li>
          <li>Green fruit · After a week</li>
          <li style={{ "--dot": style.fruit.color } as React.CSSProperties}>Ripe fruit · After a month</li>
        </ul>
        <div>
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true">
            <ellipse cx="20" cy="20" rx="6" ry="18" />
            <ellipse cx="20" cy="20" rx="18" ry="6" />
            <path d="M22 12L26 16L29 10M6 15L2 19L8 20" fill="currentColor" />
          </svg>
          <span>
            <strong>Recall checks are unaided</strong>
            <br />
            Drag to rotate · Scroll to zoom
          </span>
        </div>
      </details>
    </aside>
  );
}

type Props = { garden: ApiGarden; due: Placed[]; next: Placed | null; welcome: WelcomeBack | null };

export function TreeHero({ garden, due, next, welcome }: Props) {
  const [style, setStyle] = useTreeStyle();
  const fresh = garden.beds.length === 0;
  const task = due[0] ?? next;
  const href = due.length ? "/check" : next ? "/practice/" + next.concept.id : fresh ? "#first-h" : "#skills-h";
  return (
    <section className="th-home" id="skill-home" aria-label="Interactive skill tree">
      <div className="th-stage">
        <Legend style={style} />
        <BranchScene garden={garden} style={style} setStyle={setStyle}>
          <aside className="th-panel th-mission" id="mission">
            <strong>Today’s mission: one thing to do</strong>
            <h2>{welcome ? "Welcome back" : due.length ? "Ready for a check" : fresh ? "Plant your first skill" : "All checks clear"}</h2>
            <p>
              {welcome
                ? welcomeLine(welcome)
                : due.length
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
            {/* An in-page target needs a plain anchor so focus moves with the scroll; Link leaves focus in the hero. */}
            <MissionLink href={href}>
              {due.length
                ? due.length === 1 ? "Start the check" : `Start ${due.length} checks`
                : next
                  ? "Start practice"
                  : fresh
                    ? "Choose a skill"
                    : "View my skills"}
            </MissionLink>
          </aside>
        </BranchScene>
      </div>
      <footer>
        <span>
          <b>⟳ &nbsp;Hover to focus a branch</b> &nbsp;·&nbsp; Drag to explore &nbsp;·&nbsp; Scroll to zoom
        </span>
        <span>
          <b>How it works:</b> plant, practise with help, come back for a check, then relearn or go further
        </span>
      </footer>
    </section>
  );
}
