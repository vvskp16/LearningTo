import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The design and code standard, checked on the source for every file, so a rule holds everywhere and not only
 * where a bug was once found. docs/design/design-system.md ("Checks") explains each rule.
 * e2e/design-audit.spec.ts checks what can only be measured in a browser (contrast, overlap, target size).
 */

const root = join(__dirname, "..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}
const all = ["app", "components", "lib"].flatMap((d) => walk(join(root, d)));
const isTest = (p: string) => /\.test\.tsx?$/.test(p);
const source = all.filter((p) => /\.tsx?$/.test(p) && !isTest(p));
const read = (p: string) => readFileSync(p, "utf8");
const rel = (p: string) => relative(root, p);
const stripCss = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const css = all.filter((p) => p.endsWith(".css")).map((p) => ({ path: rel(p), src: stripCss(read(p)) }));
const tsx = source.map((p) => ({ path: rel(p), src: read(p) }));

/** Drawing code: the planet, the plants and their art. Their colours are paint, not interface, and stay in code. */
const ART = /^(components\/(planet|plant)\/|lib\/(plant|planet)\/|components\/tree\/PlantArt\.tsx$)/;

/** The line a match starts on, for messages. */
const lineOf = (src: string, index: number) => src.slice(0, index).split("\n").length;

describe("no dead code", () => {
  it("every source file is used by a page", () => {
    const resolveImport = (from: string, spec: string): string | null => {
      const base = spec.startsWith("@/") ? join(root, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
      if (!base) return null;
      for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        const p = base + ext;
        if (existsSync(p) && statSync(p).isFile()) return p;
      }
      return null;
    };
    const entries = all.filter((p) => /\/app\/(.*\/)?(page|layout|route|not-found|error|loading|template|default)\.tsx?$/.test(p));
    const used = new Set<string>();
    const stack = [...entries];
    while (stack.length) {
      const file = stack.pop()!;
      if (used.has(file)) continue;
      used.add(file);
      for (const m of read(file).matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g)) {
        const next = resolveImport(file, m[1]);
        if (next) stack.push(next);
      }
    }
    // Test fixtures are the one kind of file only tests may use.
    const unused = source.filter((p) => !used.has(p) && !/fixtures\.tsx?$/.test(p)).map(rel);
    expect(unused, "files no page imports: delete them, or import them where they belong").toEqual([]);
  });

  it("every CSS class is used by a component", () => {
    const code = tsx.map((f) => f.src).join("\n");
    const unused = css.flatMap(({ path, src }) =>
      [...new Set([...src.replace(/url\([^)]*\)/g, "").matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1]))]
        .filter((c) => !/^\d/.test(c))
        .filter((c) => !new RegExp(`(^|[^\\w-])${c.replace(/-/g, "\\-")}($|[^\\w-])`).test(code))
        .map((c) => `${path}: .${c}`),
    );
    expect(unused, "CSS rules nothing uses: delete them").toEqual([]);
  });
});

describe("design tokens", () => {
  const COLOUR = /(?<![\w&-])(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d|hsla?\(\s*\d)(?![\w-])/g;

  it("interface code takes every colour from a token", () => {
    const found = tsx
      .filter(({ path }) => !ART.test(path))
      .flatMap(({ path, src }) => [...src.matchAll(COLOUR)].map((m) => `${path}:${lineOf(src, m.index!)} ${m[1]}`));
    expect(found, "use a colour token (bg-surface, text-ink, var(--color-grow)) or add one to globals.css / world.css").toEqual([]);
  });

  it("stylesheets name every colour: a literal colour only defines a custom property", () => {
    const found = css.flatMap(({ path, src }) =>
      [...src.matchAll(/[^;{}]+/g)]
        .filter((m) => new RegExp(COLOUR.source).test(m[0]) && !/^\s*--[\w-]+\s*:/.test(m[0]))
        .map((m) => `${path}:${lineOf(src, m.index! + m[0].search(/\S/))} ${m[0].trim().slice(0, 80)}`),
    );
    expect(found, "move the colour into a --token in world.css or globals.css and use var(--token)").toEqual([]);
  });

  it("text sizes come from the type scale", () => {
    const found = tsx.flatMap(({ path, src }) =>
      [...src.matchAll(/\btext-\[(?:length:)?[\d.]+(px|rem|em)\]/g)].map((m) => `${path}:${lineOf(src, m.index!)} ${m[0]}`),
    );
    expect(found, "use text-caption, text-ui, text-sm, text-base, text-lg, text-xl or larger, or add a --text-* token").toEqual([]);
  });

  it("mono type is only for keys and code", () => {
    const found = tsx.flatMap(({ path, src }) =>
      [...src.matchAll(/\bfont-mono\b/g)]
        .map((m) => {
          const before = src.slice(0, m.index);
          const tag = [...before.matchAll(/<([a-zA-Z][\w.]*)/g)].at(-1)?.[1] ?? "";
          return { line: lineOf(src, m.index!), tag };
        })
        .filter(({ tag }) => !["kbd", "code", "pre", "samp", "input", "textarea"].includes(tag))
        .map(({ line, tag }) => `${path}:${line} <${tag}>`),
    );
    const inCss = css.flatMap(({ path, src }) =>
      [...src.matchAll(/([^{}]*)\{[^}]*font-family:\s*var\(--font-mono\)/g)]
        .filter((m) => !/\b(kbd|code|pre|samp)\b/.test(m[1]))
        .map((m) => `${path}: ${m[1].trim()}`),
    );
    expect([...found, ...inCss], "use .eyebrow or a sans class; mono is for <kbd>, <code> and code fields").toEqual([]);
  });
});

describe("one look per kind of control", () => {
  it("every button look shares the one disabled look", () => {
    const ui = read(join(root, "lib/ui.ts"));
    const looks = [...ui.matchAll(/^\s+(\w+):\s*\n?\s*"([^"]*)"(?:\s*\+\s*(\w+))?,/gm)];
    expect(looks.length).toBeGreaterThanOrEqual(4);
    for (const [, name, classes, suffix] of looks) {
      if (name === "quiet") expect(classes, "quiet buttons have no fill to recess; they turn ink-3").toContain("disabled:text-ink-3");
      else expect(suffix, `btn.${name} must end in + DISABLED`).toBe("DISABLED");
    }
  });

  it("no control fades when disabled", () => {
    const inCode = tsx.flatMap(({ path, src }) => [...src.matchAll(/disabled:opacity-\S+/g)].map((m) => `${path}:${lineOf(src, m.index!)}`));
    const inCss = css.flatMap(({ path, src }) =>
      [...src.matchAll(/([^{}]*:disabled[^{}]*)\{([^}]*)\}/g)].filter((m) => /opacity/.test(m[2])).map((m) => `${path}: ${m[1].trim()}`),
    );
    expect([...inCode, ...inCss], "use the DISABLED look from lib/ui.ts (sunk fill, rule edge, ink-3 text)").toEqual([]);
  });

  it("inline styles carry geometry, not type", () => {
    const found = tsx
      .filter(({ path }) => !ART.test(path))
      .flatMap(({ path, src }) =>
        [...src.matchAll(/style=\{\{([^}]*)\}\}/g)]
          .filter((m) => /\b(fontFamily|fontSize|fontWeight|lineHeight|letterSpacing)\s*:/.test(m[1]))
          .map((m) => `${path}:${lineOf(src, m.index!)}`),
      );
    expect(found, "set type with a class from the type scale").toEqual([]);
  });
});
