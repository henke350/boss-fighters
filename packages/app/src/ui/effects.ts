/** Short text for card effects, as printed on the card ("Melee Attack 3"). */
import type { CardEffect, ValueDef } from "@bfc/engine";

const TYPE: Record<string, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic" };
const ELEMENT: Record<string, string> = {
  attack: "Attack",
  support: "Support",
  protection: "Protection",
};
const WHO: Record<string, string> = {
  self: "",
  chosen: " (a hero of choice)",
  all: " (all heroes)",
};

export function valueText(value: ValueDef): string {
  if (typeof value === "number") return String(value);
  if ("round" in value) return value.round === 1 ? "= the round" : `= ${value.round} × the round`;
  if ("bossAttack" in value) {
    return value.bossAttack === 1
      ? "= the boss attack on you"
      : `= ${value.bossAttack} × the boss attack on you`;
  }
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
      return effect.target === "chosen"
        ? `Remove up to ${effect.amount} status tokens (a hero of choice)`
        : `Remove up to ${effect.amount} of your status tokens`;
    case "grantAction":
      return `A hero of choice takes ${effect.actions} action${effect.actions === 1 ? "" : "s"} right away`;
    case "healByNextAttack":
      return "Your next Attack also heals a hero of choice";
    case "takeAttack":
      return "Take over another hero's boss attack";
    case "ifHealth":
      return `With ${effect.atLeast} or more health: ${effect.then.map(effectSummary).join(", ")}`;
    case "ifDamage":
      return `If it deals ${effect.atLeast} or more: ${effect.then.map(effectSummary).join(", ")}`;
    case "playTopCard":
      return "Play the top card of your draw pile";
    case "blockReaction":
      return "Block the boss's next reaction";
    case "boostNextAttack":
      return `Your next Attack +${effect.amount}`;
    case "bossLosesLife":
      return `The boss loses ${effect.amount} life`;
    case "ifShieldBroken":
      return `If it breaks a shield: ${effect.then.map(effectSummary).join(", ")}`;
    case "lowerShield":
      return effect.shield
        ? `Lower the ${effect.shield} shield by ${effect.amount}`
        : `Lower a boss shield of choice by ${effect.amount}`;
    case "boostNext": {
      const kind = `${effect.damageType ? `${TYPE[effect.damageType]} ` : ""}${ELEMENT[effect.element]}`;
      return `${effect.every ? "Every" : "First"} ${kind} of your next card +${effect.amount}`;
    }
    case "roundBonus":
      return `This round, ${effect.target === "chosen" ? "a hero of choice's" : "your"} ${effect.element === "protection" ? "Protection" : `${ELEMENT[effect.element]}s`} +${effect.amount}`;
    case "repeatCard":
      return "Repeat the last card with an Attack";
    case "repeatNext":
      return `If your next card has a ${TYPE[effect.damageType]} Attack, it happens twice`;
    case "note":
      return "Rule text";
  }
}
