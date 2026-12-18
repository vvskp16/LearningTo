import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Every page in the app, found from app/** /page.tsx, so a new page is checked by the browser tests the day it is
 * added, without anyone remembering to list it. A page with a [param] needs a sample value below; the tests fail
 * if one is missing. A page that only redirects is visited too and checked where it lands.
 */

/** A real value for each dynamic segment, served by the test API (apps/api/tests/workbench_server.py). */
export const SAMPLES: Record<string, string> = {
  skillId: "read-sheet-music",
  conceptId: "lines-spaces",
};

const appDir = fileURLToPath(new URL("../app", import.meta.url));

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageFiles(path);
    return name === "page.tsx" ? [path] : [];
  });
}

export interface Route {
  /** The path to visit, with samples filled in. */
  path: string;
  /** The route as written in app/, for test names. */
  pattern: string;
  /** True when the page only redirects somewhere else. */
  redirects: boolean;
  /** Dynamic segments that have no sample value. */
  missing: string[];
}

export const ROUTES: Route[] = pageFiles(appDir)
  .map((file) => {
    const segments = relative(appDir, file).split(sep).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s));
    const missing: string[] = [];
    const path =
      "/" +
      segments
        .map((s) => {
          const m = s.match(/^\[(.+)\]$/);
          if (!m) return s;
          if (!SAMPLES[m[1]]) missing.push(m[1]);
          return SAMPLES[m[1]] ?? s;
        })
        .join("/");
    return { path, pattern: "/" + segments.join("/"), redirects: /\bredirect\(/.test(readFileSync(file, "utf8")), missing };
  })
  .sort((a, b) => a.pattern.localeCompare(b.pattern));
