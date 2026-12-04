import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fullPrompt, parsePrompts } from "./generate";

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

  it("reads a battle track and an enraged track per boss, and one for each changed boss", () => {
    const markdown = readFileSync(join(import.meta.dirname, "../../docs/SOUND-PROMPTS.md"), "utf8");
    const music = parsePrompts(markdown).sounds.filter((s) => s.music);
    expect(music.map((s) => s.file).sort()).toEqual([
      "abyss-music-enraged.mp3",
      "abyss-music.mp3",
      "bazaar-music-enraged.mp3",
      "bazaar-music.mp3",
      "crag-music-enraged.mp3",
      "crag-music.mp3",
      "dungeon-music-enraged.mp3",
      "dungeon-music.mp3",
      "forge-music-enraged.mp3",
      "forge-music.mp3",
      "hellfire-music.mp3",
      "meadow-music-enraged.mp3",
      "meadow-music.mp3",
      "rose-music-enraged.mp3",
      "rose-music.mp3",
      "tunnels-music.mp3",
    ]);
    for (const track of music) expect(track.seconds, track.file).toBeGreaterThan(30);
  });

  it("adds the shared style, except to a prompt that brings its own", () => {
    expect(fullPrompt("A click.", "Dry, no music, no voice.")).toBe(
      "A click. Dry, no music, no voice.",
    );
    expect(fullPrompt("A long ring. No music, no voice.", "Dry, no music, no voice.")).toBe(
      "A long ring. No music, no voice.",
    );
  });

  it("gives every weapon and spell hit its own style, so they don't all become one thud", () => {
    const markdown = readFileSync(join(import.meta.dirname, "../../docs/SOUND-PROMPTS.md"), "utf8");
    const hits = parsePrompts(markdown).sounds.filter((s) =>
      /^hit-(?!melee|ranged|magic)/.test(s.file),
    );
    expect(hits.length).toBe(20);
    for (const hit of hits) expect(hit.prompt, hit.file).toMatch(/no music, no voice\.$/i);
  });

  it("refuses durations the API doesn't accept", () => {
    const row = "| `x.mp3` | 0.2 s | A click. |";
    expect(() => parsePrompts(row)).toThrow(/0.5–30/);
    expect(() => parsePrompts("| `x-music.mp3` | 700 s, music | A tune. |")).toThrow(/3–600/);
  });
});
