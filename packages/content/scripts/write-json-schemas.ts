/**
 * Write JSON Schema files for the data formats, so VS Code can validate and autocomplete boss and
 * card files (they point to these via "$schema"). Run: npm run schema
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { jsonSchemas } from "../src/json-schema";

for (const [file, schema] of Object.entries(jsonSchemas())) {
  const path = fileURLToPath(new URL(`../schema/${file}`, import.meta.url));
  writeFileSync(path, JSON.stringify(schema, null, 2) + "\n");
  console.log(`wrote ${path}`);
}
