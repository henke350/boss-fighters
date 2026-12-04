import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseLines, VOICES } from "./voices";

const ROOT = join(import.meta.dirname, "../..");
const lines = parseLines(readFileSync(join(ROOT, "docs/VOICE-LINES.md"), "utf8"));
const manifest = JSON.parse(
  readFileSync(join(ROOT, "asset-packs/default/manifest.json"), "utf8"),
) as {
  voice?: Record<string, string>;
  bosses: Record<
    string,
    {
      voice?: Record<string, string>;
      forms?: Record<string, { voice?: Record<string, string> }>;
    }
  >;
};

/** Lines of a boss that has changed late in the fight: its boss id and the form's name. */
const FORM: Record<string, readonly [bossId: string, form: string]> = {
  "Succubus, true form": ["succubus", "trueForm"],
};

const BOSS_ID: Record<string, string> = {
  "Old Starnose": "old-starnose",
  "Ash Wyvern": "ash-wyvern",
  Cthulhu: "cthulhu",
  "Training Golem": "training-golem",
  Succubus: "succubus",
  "Gambler Djinn": "gambler-djinn",
  "Glutton Cube": "glutton-cube",
};

describe("narrator voice lines", () => {
  it("reads every line from docs/VOICE-LINES.md, each with its own file", () => {
    expect(lines.length).toBeGreaterThanOrEqual(15);
    expect(new Set(lines.map((l) => l.file)).size).toBe(lines.length);
    expect(lines.find((l) => l.line === "Dig Down")).toMatchObject({
      file: "starnose-dig-down.mp3",
      boss: "Old Starnose",
      voice: "George",
    });
  });

  it("gives every boss three taunts in its own voice", () => {
    for (const boss of Object.keys(BOSS_ID)) {
      const taunts = lines.filter((l) => l.boss === boss && l.line.startsWith("taunt "));
      expect(
        taunts.map((l) => l.line),
        boss,
      ).toEqual(["taunt 1", "taunt 2", "taunt 3"]);
      expect(new Set(taunts.map((l) => l.voice)).size, boss).toBe(1);
      expect(taunts[0]?.voice, boss).not.toBe("George");
    }
  });

  it("lets a line name its own voice, e.g. the Succubus speaking for herself", () => {
    const own = lines.filter((l) => l.boss === "Succubus");
    expect(own.length).toBeGreaterThanOrEqual(6);
    expect(own.every((l) => l.voice === "Lily")).toBe(true);
    for (const l of lines) expect(Object.keys(VOICES)).toContain(l.voice);
  });

  it("are all in the default pack's manifest, under the right boss and line name", () => {
    for (const l of lines) {
      const form = FORM[l.boss];
      const map = form
        ? manifest.bosses[form[0]]?.forms?.[form[1]]?.voice
        : l.boss === "every boss"
          ? manifest.voice
          : manifest.bosses[BOSS_ID[l.boss] ?? ""]?.voice;
      expect(map?.[l.line], `${l.file}`).toBe(`voice/${l.file}`);
    }
  });
});
