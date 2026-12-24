import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The layout standard (docs/design/design-system.md, "Layout standard"), checked on the source.
 * jsdom has no layout engine, so these tests check that every page and card is built from the shared parts;
 * e2e/layout.spec.ts measures the same rules in a real browser.
 */

const root = join(__dirname, "..");
const dirs = ["app", "components"];

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, ext);
    return ext.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const tsx = dirs.flatMap((d) => files(join(root, d), /\.tsx$/)).map((path) => ({ path: relative(root, path), src: readFileSync(path, "utf8") }));
const css = dirs
  .flatMap((d) => files(join(root, d), /\.css$/))
  .map((path) => ({ path: relative(root, path), src: readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));

/** Every literal className value in a file, with the line it starts on. */
function classNames(src: string): { line: number; classes: string[] }[] {
  const out: { line: number; classes: string[] }[] = [];
  const re = /className=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)")/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const value = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
    out.push({ line: src.slice(0, m.index).split("\n").length, classes: value.split(/\s+/).filter(Boolean) });
  }
  return out;
}

const PADDING = /^(?:[a-z0-9]+:)*p[xytrbl]?-/;

describe("layout standard", () => {
  it("defines one page width, gutter and card in globals.css", () => {
    const g = readFileSync(join(root, "app/globals.css"), "utf8");
    for (const token of ["--page-max", "--page-gutter", "--page-top", "--card-pad", "--card-radius"]) expect(g).toContain(token);
    expect(g).toMatch(/\.page \{[^}]*max-width: var\(--page-max\)[^}]*padding-inline: var\(--page-gutter\)/);
    expect(g).toMatch(/\.card \{ padding: var\(--card-pad\); \}/);
  });

  it("puts the phone bar on the same container as the pages, and the shell in the root layout", () => {
    const shell = readFileSync(join(root, "components/app/AppShell.tsx"), "utf8");
    expect(classNames(shell).some((c) => c.classes.includes("page"))).toBe(true);
    expect(readFileSync(join(root, "app/layout.tsx"), "utf8")).toMatch(/<AppShell>/);
  });

  it("builds every <main> on .page and .page-main", () => {
    const mains = tsx.flatMap(({ path, src }) =>
      [...src.matchAll(/<main\b[^>]*>/g)].map((m) => ({ path, tag: m[0] })),
    );
    expect(mains.length).toBeGreaterThan(4);
    for (const { path, tag } of mains) {
      expect(tag, `${path}: ${tag}`).toMatch(/className=\{?["`]?[^>]*\bpage\b/);
      expect(tag, `${path}: ${tag}`).toMatch(/\bpage-main\b/);
    }
  });

  it("sets no page-level max width outside .page", () => {
    // Text measures (max-w-xl ... max-w-4xl, max-w-sm) are fine; a page or section width is not.
    const bad: string[] = [];
    for (const { path, src } of tsx)
      for (const { line, classes } of classNames(src))
        for (const c of classes) if (/(?:^|:)max-w-(?:[5-7]xl|screen\S*|\[\d)/.test(c)) bad.push(`${path}:${line} ${c}`);
    for (const { path, src } of css)
      for (const m of src.matchAll(/max-width:\s*(?:var\(--container-[5-7]xl|([0-9.]+)rem)/g)) if (!m[1] || Number(m[1]) > 48) bad.push(`${path}: ${m[0]}`);
    expect(bad).toEqual([]);
  });

  it("gives every .card the standard padding and no padding of its own", () => {
    const bad: string[] = [];
    for (const { path, src } of tsx)
      for (const { line, classes } of classNames(src))
        if (classes.includes("card") && classes.some((c) => PADDING.test(c))) bad.push(`${path}:${line} ${classes.join(" ")}`);
    expect(bad).toEqual([]);
  });

  it("uses no hand-made card recipe instead of .card", () => {
    const bad: string[] = [];
    for (const { path, src } of tsx)
      for (const { line, classes } of classNames(src)) {
        const box = classes.includes("border") && classes.includes("border-rule") && classes.includes("bg-surface") && classes.some((c) => /^rounded/.test(c));
        if (box || classes.includes("tree-card")) bad.push(`${path}:${line} ${classes.join(" ")}`);
      }
    expect(bad).toEqual([]);
  });

  it("never strips a card's padding from a stylesheet", () => {
    const bad: string[] = [];
    for (const { path, src } of css)
      for (const m of src.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        const [, selector, body] = m;
        const zeroPad = /padding(?:-inline|-left|-right)?\s*:\s*0(?:px)?\s*[;}]?/.test(body) && !/padding\s*:\s*0\s+\S/.test(body);
        if (zeroPad && /(?:>\s*\*|\.card|\.tree-today)\s*(?:,|$)/.test(selector.trim())) bad.push(`${path}: ${selector.trim()}`);
        if (/\.card\b/.test(selector) && !/\.card(?:-flush)?\s*\{?$/.test(selector.trim()) && /\bpadding\b/.test(body) && !path.endsWith("globals.css")) bad.push(`${path}: ${selector.trim()}`);
      }
    expect(bad).toEqual([]);
  });

  // Found in the browser review on 2026-12-18: the skill page loaded without tree.css, so its title fell back to
  // body text, and pages with no scrollbar drew the header 8px wider than pages with one.
  it("loads every stylesheet once, in the root layout", () => {
    const bad = tsx.filter(({ path, src }) => path !== join("app", "layout.tsx") && /^import\s+["'][^"']+\.css["']/m.test(src)).map((f) => f.path);
    expect(bad).toEqual([]);
  });

  it("reserves the scrollbar's room so the header never moves between pages", () => {
    const globals = css.find((f) => f.path.endsWith("globals.css"))!.src;
    expect(globals).toMatch(/html\s*\{[^}]*scrollbar-gutter:\s*stable/);
  });

  it("titles every page with .page-title and .page-lede", () => {
    const defined = css.find((f) => f.path.endsWith("globals.css"))!.src;
    expect(defined).toMatch(/\.page-title\s*\{/);
    expect(defined).toMatch(/\.page-lede\s*\{/);
    const bad: string[] = [];
    for (const { path, src } of tsx) {
      if (/tree-title|world-lede/.test(src)) bad.push(`${path}: old title class`);
      const h1 = src.match(/<h1\b[^>]*className="([^"]*)"/g) ?? [];
      // A page's own title (not a heading inside a card or a problem) must use .page-title.
      if (/className="page page-main/.test(src) && /SkillTreeHome|SkillBed|garden/.test(path) && !h1.some((h) => h.includes("page-title")))
        bad.push(`${path}: page title without .page-title`);
    }
    expect(bad).toEqual([]);
  });

  it("gives no page column a scroll box of its own", () => {
    const bad: string[] = [];
    for (const { path, src } of css)
      for (const m of src.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        const [, selector, body] = m;
        if (/tree-pane|tree-side|page-main/.test(selector) && /max-height/.test(body) && /overflow(?:-y)?\s*:\s*(?:auto|scroll|hidden)/.test(body))
          bad.push(`${path}: ${selector.trim()}`);
      }
    expect(bad).toEqual([]);
  });
});
