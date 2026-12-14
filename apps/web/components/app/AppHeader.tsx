import Link from "next/link";
import { LookSwitch } from "@/components/plant/LookSwitch";

type Section = "today" | "tree" | "garden";

/**
 * The app bar: Today, the skill tree and how plants grow. On phones the links take a second row,
 * so every section stays one tap away.
 * The Day/Night switch only appears where plants are drawn (`plants`), so it never does nothing.
 */
export function AppHeader({ current, plants = true }: { current?: Section; plants?: boolean }) {
  const link = (href: string, label: string, key: Section) => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className="inline-flex min-h-9 items-center whitespace-nowrap rounded px-2 py-1 text-on-deck-2 hover:text-on-deck aria-[current=page]:text-on-deck aria-[current=page]:underline aria-[current=page]:decoration-action aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
    >
      {label}
    </Link>
  );
  return (
    <header className="bg-deck text-on-deck">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:flex-nowrap sm:px-6 sm:py-3">
        <Link href="/" className="flex min-h-9 items-center gap-3">
          <span className="grid size-7 place-items-center rounded bg-action font-display text-[13px] font-bold text-on-action">
            Lt
          </span>
          <span className="font-display text-lg font-bold">LearningTo</span>
        </Link>
        <nav aria-label="Main" className="order-last -mx-2 flex w-full gap-1 text-sm sm:order-none sm:mx-0 sm:ml-auto sm:w-auto">
          {link("/", "Today", "today")}
          {link("/tree", "Skill tree", "tree")}
          {link("/garden", "How plants grow", "garden")}
        </nav>
        {plants && <LookSwitch className="ml-auto sm:ml-0" />}
      </div>
    </header>
  );
}
