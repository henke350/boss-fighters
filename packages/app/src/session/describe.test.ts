import { describe, expect, it } from "vitest";
import { arenaEffects, chargeWhen, nextAttackText, sentence } from "./describe";

describe("next attack on a seat", () => {
  it("names the attack, or a question mark when the deck is reshuffled first", () => {
    expect(nextAttackText({ name: "Raking Claws", value: 5 })).toBe("Next round: Raking Claws 5");
    expect(nextAttackText(null)).toBe("Next round: ?");
  });
});

describe("when a charged attack goes off", () => {
  it("counts from the Attack phase: after it, the last round left is the next one", () => {
    expect(chargeWhen(2, "action")).toBe("goes off next round");
    expect(chargeWhen(1, "action")).toBe("goes off this round");
    expect(chargeWhen(1, "status")).toBe("goes off next round");
    expect(chargeWhen(1, "draw")).toBe("goes off next round");
    expect(chargeWhen(2, "discard")).toBe("goes off in 2 rounds");
    expect(chargeWhen(3, "action")).toBe("goes off in 2 rounds");
  });
});

describe("what an arena event does, for the arena panel", () => {
  it("says which attacks change and which way, in the type's colour", () => {
    expect(arenaEffects("Fog")).toEqual([
      { text: "Ranged attacks deal 1 less", tone: "less", damageType: "ranged" },
    ]);
    expect(arenaEffects("Mana Surge")).toEqual([
      { text: "Magic attacks deal 1 more", tone: "more", damageType: "magic" },
    ]);
  });

  it("says when the heroes lose health, and when nothing changes", () => {
    expect(arenaEffects("Falling Rocks")).toEqual([
      { text: "Every hero loses 1 health as the round starts", tone: "hurt" },
    ]);
    expect(arenaEffects("Calm")).toEqual([{ text: "Nothing changes", tone: "calm" }]);
    expect(arenaEffects("No such event")).toEqual([]);
  });
});

describe("a log line ends in one full stop", () => {
  it("adds a full stop, but not after a name that ends in ! or ?", () => {
    expect(sentence("Succubus: Spurned")).toBe("Succubus: Spurned.");
    expect(sentence("Glutton Cube: Shiny!")).toBe("Glutton Cube: Shiny!");
    expect(sentence("Who goes first?")).toBe("Who goes first?");
    expect(sentence("Done.")).toBe("Done.");
  });
});
