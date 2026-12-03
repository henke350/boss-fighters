/** Short text for card effects, as printed on the card ("Melee Attack 3"). */
import type { CardEffect, ValueDef } from "@bfc/engine";

const TYPE: Record<string, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic" };
const WHO: Record<string, string> = {
  self: "",
  chosen: " (a hero of choice)",
  all: " (all heroes)",
};

export function valueText(value: ValueDef): string {
  if (typeof value === "number") return String(value);
  if ("round" in value) return value.round === 1 ? "= the round" : `= ${value.round} × the round`;
  return `${value.random[0]}–${value.random[1]}`;
}

export function effectSummary(effect: CardEffect): string {
  switch (effect.kind) {
    case "attack":
      return `${TYPE[effect.damageType]} Attack ${valueText(effect.amount)}`;
    case "support":
      return `${TYPE[effect.damageType]} Support ${valueText(effect.amount)}`;
    case "protection":
      return `Protection ${valueText(effect.amount)}`;
    case "haste":
      return `${effect.actions} extra action${effect.actions === 1 ? "" : "s"}`;
    case "heal":
      return `Heal ${effect.amount}${WHO[effect.target]}`;
    case "draw":
      return `Draw ${effect.amount}${WHO[effect.target]}`;
    case "loseHealth":
      return `Lose ${effect.amount} health`;
    case "poisonBoss":
      return `Poison the boss ${effect.amount}`;
    case "cureStatus":
      return `Remove up to ${effect.amount} of your status tokens`;
    case "playTopCard":
      return "Play the top card of your draw pile";
    case "blockReaction":
      return "Block the boss's next reaction";
    case "boostNextAttack":
      return `Your next Attack +${effect.amount}`;
    case "bossLosesLife":
      return `The boss loses ${effect.amount} life`;
    case "note":
      return "Rule text";
  }
}
