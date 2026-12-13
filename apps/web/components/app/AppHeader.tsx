import Link from "next/link";
import { LookSwitch } from "@/components/plant/LookSwitch";

export function AppHeader({ current }: { current?: "tree" | "orchard" | "garden" }) {
  const link = (href: string, label: string, key: "tree" | "orchard" | "garden", extra = "") => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className={`${extra} whitespace-nowrap rounded px-2 py-1 text-on-deck-2 hover:text-on-deck aria-[current=page]:text-on-deck aria-[current=page]:underline aria-[current=page]:decoration-action aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8`}
    >
      {label}
    </Link>
  );
  return (
    <header className="bg-deck text-on-deck">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-7 place-items-center rounded bg-action font-display text-[13px] font-bold text-on-action">
            Lt
          </span>
          <span className="hidden font-display text-lg font-bold sm:inline">LearningTo</span>
        </Link>
        <nav aria-label="Main" className="ml-auto flex gap-1 text-sm">
          {link("/", "Skill tree", "tree")}
          {/* The farm view stays reachable for comparison; on phones the tree is home. */}
          {link("/orchard", "Orchard", "orchard", current === "orchard" ? "" : "hidden sm:inline")}
          {link("/garden", "How plants grow", "garden")}
        </nav>
        <LookSwitch />
      </div>
    </header>
  );
}
