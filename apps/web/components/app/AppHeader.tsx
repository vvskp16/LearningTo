import Link from "next/link";

type Section = "learn" | "home" | "garden";

/**
 * The header: a small sprout mark, the name, and three quiet links on the paper, with no bar behind them.
 * The current page is marked by a green dot under its link (`.app-nav` in app/world.css), so the planet stays
 * the one rich thing on screen. On phones the links take a second row, so every section stays one tap away.
 * `skip` adds a skip link as the first focus stop, hidden until focused.
 */
export function AppHeader({
  current,
  skip,
}: {
  current?: Section;
  skip?: { href: string; label: string };
}) {
  const link = (href: string, label: string, key: Section) => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className="inline-flex min-h-10 items-center whitespace-nowrap rounded px-2.5 pb-1.5 pt-1 text-ink-3 hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink"
    >
      {label}
    </Link>
  );
  return (
    <header className="app-bar">
      {skip && (
        <a
          href={skip.href}
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-surface focus:px-4 focus:font-medium focus:text-ink"
        >
          {skip.label}
        </a>
      )}
      <div className="page flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 pt-3 sm:flex-nowrap sm:pt-5">
        <Link href="/" className="flex min-h-10 items-center gap-2.5 text-ink">
          <Sprout />
          <span className="font-display text-xl font-semibold tracking-[-0.01em]">LearningTo</span>
        </Link>
        <nav aria-label="Main" className="app-nav order-last -mx-2.5 flex w-full gap-1 text-ui sm:order-none sm:-mr-2.5 sm:ml-auto sm:w-auto">
          {link("/learn", "Learn", "learn")}
          {link("/", "Your garden", "home")}
          {link("/garden", "How skills grow", "garden")}
        </nav>
      </div>
    </header>
  );
}

/** The mark: two leaves on a stem, in the garden green. */
function Sprout() {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true" className="shrink-0">
      <path d="M12 21V11.5" stroke="var(--color-grow)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 12.5C11.6 8 8.4 5.6 4 5.8c.2 4.4 3.4 7 8 6.7Z" fill="var(--color-grow)" />
      <path d="M12 10.2c.6-3.6 3.4-5.8 7.6-5.6-.3 3.8-3.2 6-7.6 5.6Z" fill="var(--mark-leaf)" />
    </svg>
  );
}
