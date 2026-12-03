/**
 * Build `work/cards/card-names.json` (QR id -> card name) from the card table extracted in Stage 1
 * (`work/apk/cards.json`, made by tools/analysis/extract_cards.py).
 *
 * The app uses these names only as hints: when you scan a card it doesn't know yet, it shows the
 * name and asks you what the card does. The output stays in gitignored `work/`.
 *
 * Usage: npm run cards:names
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

interface ExtractedCard {
  readonly id: number | null;
  readonly name: string;
}

const source = "work/apk/cards.json";
const target = "work/cards/card-names.json";

const extracted = JSON.parse(readFileSync(source, "utf8")) as ExtractedCard[];
const names: Record<number, string> = {};
for (const card of extracted) {
  // Records without an id, or with a clashing id (Healing Potion vs Bone Club,
  // docs/ANALYSIS.md §3.3), keep the first name found.
  if (card.id !== null && !(card.id in names)) names[card.id] = card.name;
}

mkdirSync("work/cards", { recursive: true });
writeFileSync(target, JSON.stringify(names, null, 1) + "\n");
console.log(`${Object.keys(names).length} card names written to ${target}`);
