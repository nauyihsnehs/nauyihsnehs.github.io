import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { validateContent } from "./validate-content.js";
import { formatValidationError } from "./validation-messages.js";

const contentPath = fileURLToPath(new URL("../src/content.json", import.meta.url));
const publicRoot = fileURLToPath(new URL("../public/", import.meta.url));
const content = JSON.parse(readFileSync(contentPath, "utf8"));
const errors = validateContent(content, publicRoot);

if (errors.length) {
  throw new Error(
    `Invalid site content:\n- ${errors.map(formatValidationError).join("\n- ")}`,
  );
}
