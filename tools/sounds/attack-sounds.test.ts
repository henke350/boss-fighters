/** Every attack card of every built-in boss has its own sound in the default pack. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const PACK = join(ROOT, "asset-packs/default");
const BOSSES = join(ROOT, "packages/content/bosses");
const manifest = JSON.parse(readFileSync(join(PACK, "manifest.json"), "utf8")) as {
  bosses: Record<string, { attacks?: Record<string, string> }>;
};

describe("attack card sounds", () => {
  for (const file of readdirSync(BOSSES).filter((f) => f.endsWith(".boss.json"))) {
    const boss = JSON.parse(readFileSync(join(BOSSES, file), "utf8")) as {
      id: string;
      attacks: { name: string }[];
    };
    it(`${boss.id}: one per attack card, and the files exist`, () => {
      const attacks = manifest.bosses[boss.id]?.attacks ?? {};
      for (const { name } of boss.attacks) {
        const sound = attacks[name];
        expect(sound, name).toBeDefined();
        expect(existsSync(join(PACK, sound ?? "")), `${name}: ${sound}`).toBe(true);
      }
    });
  }
});
