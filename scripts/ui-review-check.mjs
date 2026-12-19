// Preserve the existing UI command while sharing the checker across domains.
import { pathToFileURL } from "node:url";
import { main } from "./review-check.mjs";
export { checkReview } from "./review-check.mjs";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main("ui-review-check.mjs");
