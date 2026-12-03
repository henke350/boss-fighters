import type { GameEvent } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { voiceLinesFor } from "./voice";

describe("narrator voice lines", () => {
  it("speaks for abilities by name, the enrage, the end of the fight and arena events", () => {
    const events: GameEvent[] = [
      { type: "arenaEvent", name: "Fog" },
      { type: "abilityTriggered", index: 1, name: "Dig Down" },
      { type: "bossEnraged", round: 7 },
      { type: "won", round: 8 },
    ];
    expect(voiceLinesFor(events)).toEqual(["defeated", "enraged", "Dig Down", "arena:Fog"]);
  });

  it("says nothing for ordinary events, and lost fights have their own line", () => {
    expect(voiceLinesFor([{ type: "passed", heroId: "hero-1" }])).toEqual([]);
    expect(voiceLinesFor([{ type: "lost", round: 5 }])).toEqual(["heroesFallen"]);
  });
});
