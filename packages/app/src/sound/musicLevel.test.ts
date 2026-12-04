import { describe, expect, it } from "vitest";
import { MUSIC_LEVEL_DEFAULT, musicLevelFrom } from "./musicLevel";

describe("music level", () => {
  it("keeps a saved level, including 0 for music off", () => {
    expect(musicLevelFrom("0")).toBe(0);
    expect(musicLevelFrom("7")).toBe(7);
    expect(musicLevelFrom("10")).toBe(10);
  });

  it("falls back to the default when nothing usable was saved", () => {
    for (const saved of [null, undefined, "", "loud", "11", "-1", "2.5"]) {
      expect(musicLevelFrom(saved), String(saved)).toBe(MUSIC_LEVEL_DEFAULT);
    }
  });
});
