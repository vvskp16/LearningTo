// Print a Chromium that Playwright can launch here, or explain why there is none.
// Usage: node scripts/find-browser.mjs   (exit 0 and the path, or exit 1 and the reason)
// The visual reviewer uses this before a review; see .claude/agents/visual-reviewer.md#getting-a-real-browser.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const candidates = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, "/opt/pw-browsers/chromium"].filter(Boolean);
let playwrightPath;
try {
  const { chromium } = createRequire(`${root}apps/web/`)("@playwright/test");
  playwrightPath = chromium.executablePath();
  candidates.push(playwrightPath);
} catch {
  console.error("apps/web dependencies are not installed: run npm ci in apps/web first.");
}

const found = candidates.find((path) => existsSync(path));
if (found) {
  console.log(found);
} else {
  console.error(
    [
      "No local Chromium.",
      process.env.PLAYWRIGHT_DOWNLOAD_HOST?.includes("127.0.0.1")
        ? "This environment blocks browser downloads (PLAYWRIGHT_DOWNLOAD_HOST), so npx playwright install will fail here."
        : "Try: (cd apps/web && npx playwright install chromium)",
      "Use the CI screens artifact or the ui-shots/pr-<number> recordings instead (.claude/agents/visual-reviewer.md#getting-a-real-browser).",
    ].join("\n"),
  );
  process.exitCode = 1;
}
