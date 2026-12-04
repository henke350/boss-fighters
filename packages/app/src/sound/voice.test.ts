import type { GameEvent } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { pickVoiceFile, voiceLinesFor } from "./voice";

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

  it("lets the boss laugh when a charmed hero's hit heals her", () => {
    const events: GameEvent[] = [
      { type: "charmedHit", heroId: "hero-2", amount: 4, healed: 4, life: 43 },
      { type: "abilityTriggered", index: 2, name: "Hard to Get" },
    ];
    expect(voiceLinesFor(events)).toEqual(["charmedHit", "Hard to Get"]);
  });

  it("taunts when the boss attacks, after every more important line", () => {
    const hit: GameEvent = {
      type: "heroHit",
      heroId: "hero-1",
      attack: "Slam",
      damage: 4,
      effects: [],
    };
    expect(voiceLinesFor([hit, { ...hit, heroId: "hero-2" }])).toEqual(["taunt"]);
    expect(voiceLinesFor([hit, { type: "bossEnraged", round: 7 }])).toEqual(["enraged", "taunt"]);
  });

  it("says nothing for ordinary events, and lost fights have their own line", () => {
    expect(voiceLinesFor([{ type: "passed", heroId: "hero-1" }])).toEqual([]);
    expect(voiceLinesFor([{ type: "lost", round: 5 }])).toEqual(["heroesFallen"]);
  });
});

describe("picking a voice file", () => {
  const voice = { enraged: "e.mp3", "taunt 1": "t1.mp3", "taunt 2": "t2.mp3", "taunt 3": "t3.mp3" };

  it("takes the first line that has a file, by name or as one of its numbered variants", () => {
    expect(pickVoiceFile(voice, ["defeated", "enraged", "taunt"], () => 0, null)).toBe("e.mp3");
    expect(pickVoiceFile(voice, ["taunt"], () => 0.99, null)).toBe("t3.mp3");
    expect(pickVoiceFile(voice, ["nothing"], () => 0, null)).toBeUndefined();
  });

  it("never picks the same variant twice in a row", () => {
    for (const r of [0, 0.4, 0.99]) {
      expect(pickVoiceFile(voice, ["taunt"], () => r, "t2.mp3")).not.toBe("t2.mp3");
    }
    expect(pickVoiceFile({ "taunt 1": "only.mp3" }, ["taunt"], () => 0, "only.mp3")).toBe(
      "only.mp3",
    );
  });
});

describe("dice lines", () => {
  it("a bust is spoken, a small pot is not, a big pot is", () => {
    const rolled = (bust: boolean, pot: number): GameEvent => ({
      type: "diceRolled",
      heroId: "hero-1",
      face: 4,
      bust,
      pot,
      lost: 0,
    });
    expect(voiceLinesFor([rolled(true, 0)])).toEqual(["dice:bust"]);
    expect(voiceLinesFor([rolled(false, 2)])).toEqual([]);
    expect(voiceLinesFor([rolled(false, 5)])).toEqual(["dice:bigPot"]);
    expect(voiceLinesFor([{ type: "diceCashed", amount: 6 }])).toEqual(["dice:cashIn"]);
  });
});

describe("voice lines of a last stand", () => {
  it("the return outranks the enrage it brings, and the veil outranks its ability", () => {
    const back: GameEvent[] = [
      { type: "lastDieRolled", heroId: "hero-1", face: 1, returns: true },
      { type: "bossReturned", life: 10 },
      { type: "bossEnraged", round: 4 },
    ];
    expect(voiceLinesFor(back)).toEqual(["stand:returned", "enraged"]);
    const veil: GameEvent[] = [
      { type: "abilityTriggered", index: 6, name: "The Stars Are Right" },
      { type: "bossVeiled" },
    ];
    expect(voiceLinesFor(veil)).toEqual(["veil", "The Stars Are Right"]);
    expect(voiceLinesFor([{ type: "meltdownStarted", life: 12, rounds: 2, damage: 6 }])).toEqual([
      "stand:meltdown",
    ]);
    expect(voiceLinesFor([{ type: "lastRollOffered", heroId: "hero-1" }])).toEqual([
      "stand:lastRoll",
    ]);
    expect(voiceLinesFor([{ type: "bossSplit", life: 8 }])).toEqual(["stand:split"]);
  });
});
