import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePrompts } from "./generate";

describe("sound prompts", () => {
  it("reads the style line and every sound from docs/SOUND-PROMPTS.md", () => {
    const markdown = readFileSync(join(import.meta.dirname, "../../docs/SOUND-PROMPTS.md"), "utf8");
    const { style, sounds } = parsePrompts(markdown);
    expect(style).toMatch(/no music, no voice/);
    expect(sounds.length).toBeGreaterThanOrEqual(16);
    expect(new Set(sounds.map((s) => s.file)).size).toBe(sounds.length);
    expect(sounds.find((s) => s.file === "forge-ambience.mp3")).toMatchObject({
      seconds: 20,
      loop: true,
    });
    expect(sounds.find((s) => s.file === "hit-melee.mp3")?.loop).toBe(false);
  });

  it("refuses durations the API doesn't accept", () => {
    const row = "| `x.mp3` | 0.2 s | A click. |";
    expect(() => parsePrompts(row)).toThrow(/0.5–30/);
  });
});
