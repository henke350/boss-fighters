import { describe, expect, it } from "vitest";
import { chargeWhen, nextAttackText } from "./describe";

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
