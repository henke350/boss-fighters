/**
 * Plain-English text for engine events and prompts. The engine sends data; the words live here.
 */
import type { DamageType, GameEvent, GameState, RejectReason, RoundPhase } from "@bfc/engine";

export type Tone = "info" | "boss" | "good" | "bad" | "warn";

export interface Line {
  readonly text: string;
  readonly tone: Tone;
}

const TYPE_NAME: Record<DamageType, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic" };

export const PHASE_NAME: Record<RoundPhase, string> = {
  planning: "Planning",
  shield: "Shields",
  action: "Actions",
  attack: "Boss attack",
  status: "Status",
  discard: "Discard",
  draw: "Draw",
};

/** What the players do at the table before pressing Continue (rulebook p. 6–8). */
export const PHASE_HELP: Partial<Record<RoundPhase, string>> = {
  attack:
    "Each hero takes the damage shown on their seat and any status tokens. Mark it on your counters.",
  status: "Resolve the status tokens on your heroes, such as Poison or Fire.",
  discard: "Discard the cards you played, and any hand cards above your hand limit.",
  draw: "Draw cards up to your hand limit.",
};

const REJECTED: Record<RejectReason, string> = {
  wrongTime: "That can't be done right now.",
  unknownCard: "The app doesn't know this card yet.",
  unknownHero: "There's no such hero in this fight.",
  notAHeroCard: "That isn't a Hero card.",
  notAClassCard: "That isn't a Class card.",
  notAnActionCard: "That isn't an action card.",
  cardAlreadyInGroup: "That card is already in the group.",
  tooManyHeroes: "A fight has at most 4 heroes.",
  notEnoughHeroes: "Add at least 2 heroes to start.",
};

export function rejectionText(reason: RejectReason): string {
  return REJECTED[reason];
}

function statusList(effects: readonly { status: string; amount: number }[]): string {
  return effects.map((e) => `${e.amount} ${e.status}`).join(", ");
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * One log line for an event, or null for events the screen already shows (turns, phases).
 * `game` is the state after the event's command; `before` helps with heroes who just left.
 */
export function describeEvent(event: GameEvent, game: GameState, before = game): Line | null {
  const hero = (id: string) =>
    game.heroes.find((h) => h.id === id)?.name ??
    before.heroes.find((h) => h.id === id)?.name ??
    id;
  const card = (id: number) => game.cards[id]?.name ?? `card ${id}`;
  const boss = game.boss.name;

  switch (event.type) {
    case "rejected":
      return { text: REJECTED[event.reason], tone: "warn" };
    case "cardDefined":
      return { text: `Learned ${card(event.cardId)}.`, tone: "info" };
    case "heroAdded":
      return {
        text: `${hero(event.heroId)} joins: ${event.startingHealth} health, hand of ${event.handLimit}.`,
        tone: "info",
      };
    case "heroRemoved":
      return { text: `${hero(event.heroId)} left the group.`, tone: "info" };
    case "fightStarted":
      return { text: `The fight begins. ${boss} has ${event.bossLife} life.`, tone: "boss" };
    case "roundStarted":
      return { text: `Round ${event.round}.`, tone: "info" };
    case "attackPlanned": {
      const extra = event.effects.length ? `, plus ${statusList(event.effects)}` : "";
      return {
        text: `${boss} aims ${event.name} (${event.value}${extra}) at ${hero(event.heroId)}.`,
        tone: "boss",
      };
    }
    case "shieldsRaised": {
      const s = event.shields;
      return {
        text: `${boss} raises shields: melee ${s.melee}, ranged ${s.ranged}, magic ${s.magic}.`,
        tone: "boss",
      };
    }
    case "cardPlayed":
      return { text: `${hero(event.heroId)} plays ${card(event.cardId)}.`, tone: "info" };
    case "passed":
      return { text: `${hero(event.heroId)} passes.`, tone: "info" };
    case "shieldDamaged":
      return {
        text: `${TYPE_NAME[event.damageType]} shield takes ${event.amount}, ${event.remaining} left.`,
        tone: "good",
      };
    case "shieldBroken":
      return { text: `The ${event.damageType} shield breaks!`, tone: "good" };
    case "overkillDiscarded":
      return {
        text: `${event.amount} ${event.damageType} damage is lost behind the broken shield.`,
        tone: "warn",
      };
    case "bossDamaged":
      return {
        text: `${boss} takes ${event.amount} ${event.source} damage. ${event.life} life left.`,
        tone: "good",
      };
    case "supportFailed":
      return {
        text: `No ${event.damageType} Attack yet this round, so the Support has no effect.`,
        tone: "warn",
      };
    case "attackReduced":
      return {
        text: `The attack on ${hero(event.heroId)} drops by ${event.by} to ${event.remaining}.`,
        tone: "good",
      };
    case "extraActions":
      return {
        text: `${hero(event.heroId)} gets ${plural(event.actions, "extra action")}, to take right now.`,
        tone: "good",
      };
    case "instruction": {
      const who = hero(event.heroId);
      const n = event.amount;
      if (event.kind === "loseHealth") return { text: `${who} loses ${n} health.`, tone: "bad" };
      const verb = event.kind === "heal" ? `heals ${n}` : `draws ${plural(n, "card")}`;
      const verbChosen = event.kind === "heal" ? `heal ${n}` : `draw ${plural(n, "card")}`;
      if (event.target === "self") return { text: `${who} ${verb}.`, tone: "good" };
      if (event.target === "all") return { text: `Every hero ${verb}.`, tone: "good" };
      return { text: `${who} chooses a hero to ${verbChosen}.`, tone: "good" };
    }
    case "note":
      return { text: `${hero(event.heroId)}: ${event.text}`, tone: "info" };
    case "bossPoisoned":
      return { text: `${boss} is poisoned (${event.total} poison).`, tone: "good" };
    case "heroHit": {
      const extra = event.effects.length ? ` and gets ${statusList(event.effects)}` : "";
      return { text: `${hero(event.heroId)} takes ${event.damage} damage${extra}.`, tone: "bad" };
    }
    case "heroUnharmed":
      return { text: `${hero(event.heroId)} is unharmed.`, tone: "good" };
    case "won":
      return { text: `${boss} is defeated in round ${event.round}!`, tone: "good" };
    case "lost":
      return { text: `The heroes fall in round ${event.round}.`, tone: "bad" };
    case "phaseStarted":
    case "turnStarted":
    case "awaitingHeroChoice":
      return null;
  }
}
