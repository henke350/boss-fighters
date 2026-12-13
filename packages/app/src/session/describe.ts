/**
 * Plain-English text for engine events and prompts. The engine sends data; the words live here.
 */
import {
  ARENA_EVENTS,
  cardReach,
  DAMAGE_TYPES,
  DIFFICULTY_LEVELS,
  type BoostedElement,
  type CardDefinition,
  type DamageType,
  type GameEvent,
  type GameState,
  type PreviewAttack,
  type RejectReason,
  type RoundPhase,
  type StatusKind,
} from "@bfc/engine";

export type Tone = "info" | "boss" | "good" | "bad" | "warn";

export interface Line {
  readonly text: string;
  readonly tone: Tone;
}

const TYPE_NAME: Record<DamageType, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic" };

const ONE_EFFECT: Record<BoostedElement, string> = {
  attack: "Attack",
  support: "Support",
  protection: "Protection",
};

/** What a card bonus works on, in the plural: "Attacks", "Magic Attacks", "Protection". */
function boostedText(element: BoostedElement, damageType?: DamageType): string {
  const kind = element === "attack" ? "Attacks" : element === "support" ? "Supports" : "Protection";
  return damageType ? `${TYPE_NAME[damageType]} ${kind}` : kind;
}

/** The same, for one effect: "first Attack", "every Magic Attack", "first Protection". */
function boostTarget(element: BoostedElement, damageType?: DamageType, every?: true): string {
  const kind = ONE_EFFECT[element];
  return `${every ? "every" : "first"} ${damageType ? `${TYPE_NAME[damageType]} ` : ""}${kind}`;
}

export const STATUS_NAME: Record<StatusKind, string> = {
  poison: "Poison",
  panic: "Panic",
  paralysis: "Paralysis",
  fire: "Fire",
  curse: "Curse",
};

/** What each status token means at the table (rulebook p. 8, 12–15). */
export const STATUS_HELP: Record<StatusKind, string> = {
  poison:
    "In every Status phase you lose 1 health per Poison token. The tokens stay until the fight ends.",
  panic:
    "You can't choose which hand card to play: take one at random. After each hand card you play, 1 Panic token goes away. Items are not affected.",
  paralysis:
    "Your hand limit is 1 lower per token when you discard and draw. The tokens stay until the fight ends.",
  fire: "In every Status phase, for each Fire token: draw a card, then either remove it from the fight, or discard it and lose 2 health.",
  curse:
    "For each one, take a Curse card from the Curse pile, face-down. Turn it over at the start of the next Action phase and do what it says.",
};

export const PHASE_NAME: Record<RoundPhase, string> = {
  planning: "Planning",
  shield: "Shields",
  action: "Actions",
  attack: "Boss attack",
  status: "Status",
  discard: "Discard",
  draw: "Draw",
};

/** The same, when the app keeps the heroes' health (our rule): only what is left to do by hand. */
export const PHASE_HELP_TRACKED: Partial<Record<RoundPhase, string>> = {
  attack:
    "The app has taken the damage off each hero's health. Put any new status tokens on your hero cards.",
  status:
    "Poison is counted for you. Fire is your choice: for each card you discard, take 2 health off with − on your seat.",
};

/** What the players do at the table before pressing Continue (rulebook p. 6–8). */
export const PHASE_HELP: Partial<Record<RoundPhase, string>> = {
  attack:
    "Each hero takes the damage shown on their seat and any status tokens. Mark it on your counters.",
  status: "Resolve the status tokens on your heroes, such as Poison or Fire.",
  discard:
    "Discard the cards you played, and any hand cards above your hand limit (Paralysis lowers it).",
  draw: "Draw cards up to your hand limit (Paralysis lowers it).",
};

const REJECTED: Record<RejectReason, string> = {
  wrongTime: "That can't be done right now.",
  notYourself: "Choose another hero: you take over their boss attack.",
  unknownCard: "The app doesn't know this card yet.",
  unknownHero: "There's no such hero in this fight.",
  notAHeroCard: "That isn't a Hero card.",
  notAClassCard: "That isn't a Class card.",
  notAnActionCard: "That isn't an action card.",
  cardAlreadyInGroup: "That card is already in the group.",
  tooManyHeroes: "A fight has at most 4 heroes.",
  notEnoughHeroes: "Add at least 2 heroes to start.",
  itemUsedUp: "This hero has already used that item as often as allowed this fight.",
  badDifficulty: "Pick a difficulty level.",
  badStrength: "This campaign stage has a boss strength the game can't use.",
  playTopCardFirst: "First play the top card of your draw pile (or pass it).",
  outOfReach: "Out of reach. Keep the card.",
  badRules: "Those extra rules aren't valid.",
  noDice: "The dice are off the table for this round.",
  lastRollFirst: "Roll the boss's last die first.",
  noShield: "That shield is already down. Choose one that is still standing.",
};

/** End a line with a full stop, unless it already ends in one, a "!" or a "?" ("Shiny!"). */
export function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

export function rejectionText(reason: RejectReason, game?: GameState): string {
  if (reason === "outOfReach" && game) return outOfReachText(game);
  return REJECTED[reason];
}

/** Why a card can't reach the boss right now (our flying, diving and burrowing rules). */
function outOfReachText(game: GameState): string {
  const guard = guardName(game, true);
  switch (game.boss.position) {
    case "air":
      return "Out of reach: the boss is flying, so melee can't hit it. Keep the card and use ranged or magic.";
    case "underground":
      return `Out of reach: ${game.boss.name} is underground and every ${guard} is down, so ranged can't reach it. Keep the card and use melee or magic.`;
    default:
      return `Out of reach: ${game.boss.name} is under water and every ${guard} is cut, so only magic reaches it. Keep the card.`;
  }
}

const WHERE: Record<GameState["boss"]["position"], string> = {
  ground: "on the ground",
  air: "flying",
  water: "under water",
  underground: "underground",
};

/** The name of the boss's guards, e.g. "tentacle". */
function guardName(game: GameState, lower = false): string {
  const name = game.boss.guards[0]?.name ?? "Guard";
  return lower ? name.toLowerCase() : name;
}

/**
 * A short note for the card picker: where a card's damage would land right now, or why it can't
 * be played. Nothing for cards that simply hit the boss.
 */
export function reachNote(
  game: GameState,
  card: CardDefinition,
): { readonly text: string; readonly blocked: boolean } | undefined {
  if (game.status !== "fighting") return undefined;
  const reach = cardReach(game, card);
  if (reach === "boss") return undefined;
  if (reach === "guard") return { text: `Hits a ${guardName(game, true)}`, blocked: false };
  return { text: `Out of reach: the boss is ${WHERE[game.boss.position]}`, blocked: true };
}

/** One thing an arena event does this round, for the fight screen's arena panel. */
export interface ArenaEffect {
  readonly text: string;
  /** more / less: a damage type's attacks change; hurt: the heroes lose health; calm: nothing. */
  readonly tone: "more" | "less" | "hurt" | "calm";
  readonly damageType?: DamageType;
}

/** What an arena event does, one line per effect, in whole sentences a player can act on. */
export function arenaEffects(name: string): ArenaEffect[] {
  const event = ARENA_EVENTS.find((e) => e.name === name);
  if (!event) return [];
  const effects: ArenaEffect[] = DAMAGE_TYPES.flatMap((damageType) => {
    const change = event.modifiers[damageType];
    if (!change) return [];
    const tone = change > 0 ? "more" : "less";
    return [
      {
        text: `${TYPE_NAME[damageType]} attacks deal ${Math.abs(change)} ${tone}`,
        tone,
        damageType,
      },
    ];
  });
  if (event.heroDamage > 0) {
    effects.push({
      text: `Every hero loses ${event.heroDamage} health as the round starts`,
      tone: "hurt",
    });
  }
  if (effects.length === 0) effects.push({ text: "Nothing changes", tone: "calm" });
  return effects;
}

/** What an arena event does at the table (our rule; see ARENA_EVENTS in the engine). */
export function arenaHelp(name: string): string {
  const event = ARENA_EVENTS.find((e) => e.name === name);
  if (!event) return "";
  const parts = DAMAGE_TYPES.flatMap((type) => {
    const change = event.modifiers[type];
    if (!change) return [];
    return [`${TYPE_NAME[type]} ${change > 0 ? "+" : ""}${change}`];
  });
  if (event.heroDamage > 0) parts.push(`Every hero loses ${event.heroDamage} health`);
  return parts.length ? `${parts.join(", ")} this round.` : "Nothing changes this round.";
}

/** The seat line for next round's attack; "?" when the deck is reshuffled before it's drawn. */
export function nextAttackText(next: PreviewAttack | null): string {
  if (!next) return "Next round: ?";
  return `Next round: ${next.name} ${next.secret ? "?" : next.value}`;
}

/**
 * When a charged attack goes off (our rule). It goes off in an Attack phase, which also counts
 * a round down: before that phase this round still counts, after it only the next ones do.
 */
export function chargeWhen(roundsLeft: number, phase: RoundPhase): string {
  const before = phase === "planning" || phase === "shield" || phase === "action";
  const rounds = before ? roundsLeft - 1 : roundsLeft;
  if (rounds <= 0) return "goes off this round";
  if (rounds === 1) return "goes off next round";
  return `goes off in ${rounds} rounds`;
}

/** "A", "A and B", "A, B and C". */
function listOf(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function statusList(
  effects: readonly { status: StatusKind; amount: number; everyone?: boolean }[],
): string {
  return effects
    .map((e) => `${e.amount} ${STATUS_NAME[e.status]}${e.everyone ? " to everyone" : ""}`)
    .join(", ");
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
  // A veiled boss (our rule): the log tells what the heroes did, not what is left of it.
  const veiled = game.boss.veiled && game.status === "fighting";

  switch (event.type) {
    case "meltdownStarted":
      return {
        text: `${boss} is at 0 life, but its exposed core ${chargeWhen(event.rounds, game.phase)}: ${event.damage} damage to every hero. Destroy the core to stop it: ${event.life} life, no shields, any damage type. The rest of this card is lost.`,
        tone: "boss",
      };
    case "coreDamaged":
      return { text: `The core takes ${event.amount}. ${event.life} left.`, tone: "good" };
    case "coreDefused":
      return { text: "The core goes dark. Nothing explodes.", tone: "good" };
    case "meltdownTick":
      return {
        text:
          event.roundsLeft === 1
            ? "The core glows brighter: it explodes in the next Attack phase."
            : `The core glows brighter: it explodes in ${event.roundsLeft} rounds.`,
        tone: "bad",
      };
    case "coreExploded":
      return {
        text: `The core explodes: ${event.damage} damage to every hero.`,
        tone: "bad",
      };
    case "lastRollOffered": {
      const stand = game.bossDefinition.lastStand;
      const low = stand?.kind === "lastRoll" ? stand.returnFaces : 0;
      return {
        text: `${boss} is at 0 life and stakes everything on one die. ${hero(event.heroId)} rolls: ${low + 1} or higher and the fight is won, ${low} or lower and ${boss} comes back. The rest of this card is lost.`,
        tone: "boss",
      };
    }
    case "lastDieRolled":
      return {
        text: `${hero(event.heroId)} rolls a ${event.face}. ${boss} ${event.returns ? "cheats death!" : "loses the bet."}`,
        tone: event.returns ? "bad" : "good",
      };
    case "bossReturned":
      return { text: `${boss} is back with ${event.life} life.`, tone: "bad" };
    case "bossSplit":
      return {
        text: `${boss} is at 0 life, but it bursts into two small cubes of ${event.life} life each, with no shields. Choose on the screen which one your cards hit. Both must be destroyed. The rest of this card is lost.`,
        tone: "boss",
      };
    case "halfDamaged":
      return {
        text: `Small cube ${event.half + 1} takes ${event.amount}${event.life > 0 ? `: ${event.life} left` : ""}.`,
        tone: "good",
      };
    case "halfDestroyed":
      return { text: `Small cube ${event.half + 1} is destroyed!`, tone: "good" };
    case "aimChanged":
      return { text: `The heroes now aim at small cube ${event.half + 1}.`, tone: "info" };
    case "halfShaken":
      return {
        text: `Small cube ${event.half + 1} is shaken! It can't hold on to anything for the rest of this round.`,
        tone: "good",
      };
    case "broodCalled": {
      const young = event.name.toLowerCase();
      return {
        text: `${plural(event.count, event.name)} arrive, ${event.life} life each. While a ${young} lives, every hit of every type goes into the ${young}s and none reaches ${boss}. Each one bites a hero for ${event.bite} more damage at the start of every round.`,
        tone: "boss",
      };
    }
    case "broodBit":
      return { text: `A ${guardName(game, true)} bites ${hero(event.heroId)}.`, tone: "bad" };
    case "broodDefeated":
      return {
        text: `The last ${guardName(before, true)} falls. ${boss} can be hit again.`,
        tone: "good",
      };
    case "cavedIn":
      return {
        text: `The fight is now in the tunnels. In the dark, every ranged hit deals half its damage, rounded up, until the fight ends.`,
        tone: "boss",
      };
    case "rangedHalved":
      return {
        text: `In the dark, ${hero(event.heroId)}'s ranged hit is halved: ${event.from} becomes ${event.to}.`,
        tone: "warn",
      };
    case "bossUnmasked": {
      const freed = event.freed.length
        ? ` ${event.freed.map(hero).join(" and ")} ${event.freed.length === 1 ? "is" : "are"} no longer charmed.`
        : "";
      return {
        text: `${boss} is now ${event.name}. Her attacks change from the next round: watch for ones that hit everyone or heal her.${freed}`,
        tone: "boss",
      };
    }
    case "bossVeiled":
      return {
        text: `From now on nobody can read ${boss}'s life or shields.`,
        tone: "boss",
      };
    case "rejected":
      return { text: rejectionText(event.reason, game), tone: "warn" };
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
      return {
        text: `The fight begins on ${DIFFICULTY_LEVELS[event.difficulty]}. ${boss} has ${event.bossLife} life.`,
        tone: "boss",
      };
    case "roundStarted":
      return { text: `Round ${event.round}.`, tone: "info" };
    case "attackPlanned": {
      const status = event.effects.length ? `, plus ${statusList(event.effects)}` : "";
      const extra = status + (event.heal ? `, and it heals ${event.heal}` : "");
      return {
        text: `${boss} aims ${event.name} (${event.secret ? "?" : event.value}${extra}) at ${hero(event.heroId)}.`,
        tone: "boss",
      };
    }
    case "attackRedrawn": {
      const status = event.effects.length ? `, plus ${statusList(event.effects)}` : "";
      const extra = status + (event.heal ? `, and it heals ${event.heal}` : "");
      return {
        text: `${boss} changes its mind and aims ${event.name} (${event.secret ? "?" : event.value}${extra}) at ${hero(event.heroId)} instead.`,
        tone: "boss",
      };
    }
    case "attacksUnlocked":
      return {
        text: `${boss} has ${event.names.length === 1 ? "a new attack" : "new attacks"}: ${listOf(event.names)}.`,
        tone: "boss",
      };
    case "attacksLocked":
      return { text: `${boss} stops using ${listOf(event.names)}.`, tone: "good" };
    case "shieldsRaised": {
      if (veiled) return { text: `${boss} raises shields nobody can read.`, tone: "boss" };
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
        text: veiled
          ? `${TYPE_NAME[event.damageType]} shield takes ${event.amount}.`
          : `${TYPE_NAME[event.damageType]} shield takes ${event.amount}, ${event.remaining} left.`,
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
      if (veiled) {
        return {
          text:
            event.source === "direct"
              ? `${boss} loses ${event.amount} life, past its shields.`
              : `${boss} takes ${event.amount} ${event.source} damage.`,
          tone: "good",
        };
      }
      return {
        text:
          event.source === "direct"
            ? `${boss} loses ${event.amount} life, past its shields. ${event.life} life left.`
            : `${boss} takes ${event.amount} ${event.source} damage. ${event.life} life left.`,
        tone: "good",
      };
    case "supportFailed":
      return {
        text: `No ${event.damageType} Attack yet this round, so the Support has no effect.`,
        tone: "warn",
      };
    case "attackReduced":
      return {
        text: event.secret
          ? `The attack on ${hero(event.heroId)} drops by ${event.by}.`
          : `The attack on ${hero(event.heroId)} drops by ${event.by} to ${event.remaining}.`,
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
      if (event.kind === "cureStatus") {
        return {
          text: `${who} removes up to ${plural(n, "status token")}. Tap them on the seat to remove.`,
          tone: "good",
        };
      }
      const verb = event.kind === "heal" ? `heals ${n}` : `draws ${plural(n, "card")}`;
      const verbChosen = event.kind === "heal" ? `heal ${n}` : `draw ${plural(n, "card")}`;
      if (event.target === "self") return { text: `${who} ${verb}.`, tone: "good" };
      if (event.target === "all") return { text: `Every hero ${verb}.`, tone: "good" };
      return { text: `${who} chooses a hero to ${verbChosen}.`, tone: "good" };
    }
    case "note":
      return { text: `${hero(event.heroId)}: ${event.text}`, tone: "info" };
    case "attackBoostAdded":
      return {
        text: `${hero(event.heroId)}: if the next card is an Attack, it is ${event.amount} stronger.`,
        tone: "good",
      };
    case "attackBoosted":
      return { text: `The Attack is ${event.amount} stronger.`, tone: "good" };
    case "nextBoostAdded":
      return {
        text: `${hero(event.heroId)}: the ${boostTarget(event.element, event.damageType, event.every)} of the next card is ${event.amount} stronger.`,
        tone: "good",
      };
    case "nextBoostUsed":
    case "roundBonusUsed":
      return {
        text: `The ${ONE_EFFECT[event.element]} is ${event.amount} stronger.`,
        tone: "good",
      };
    case "nextBoostLost":
      return {
        text: `${hero(event.heroId)} played no ${boostTarget(event.element, event.damageType).replace(/^first /, "")}, so the bonus is lost.`,
        tone: "warn",
      };
    case "roundBonusAdded":
      return {
        text: `Until the end of the round, ${hero(event.heroId)}'s ${boostedText(event.element)} are ${event.amount} stronger (${card(event.cardId)}).`,
        tone: "good",
      };
    case "cardRepeated":
      return {
        text: `${card(event.cardId)} happens once more for ${hero(event.heroId)}. Its Lightning is ignored.`,
        tone: "good",
      };
    case "nothingToRepeat":
      return {
        text: "No card with an Attack has been played yet: nothing to repeat.",
        tone: "warn",
      };
    case "repeatNextAdded":
      return {
        text: `${hero(event.heroId)}: if the next card has a ${TYPE_NAME[event.damageType]} Attack, it happens twice.`,
        tone: "good",
      };
    case "repeatNextLost":
      return {
        text: `${hero(event.heroId)} played no ${TYPE_NAME[event.damageType]} Attack, so nothing is repeated.`,
        tone: "warn",
      };
    case "noShieldToLower":
      return { text: "No boss shield is standing: there is nothing to lower.", tone: "info" };
    case "attackBoostLost":
      return {
        text: `${hero(event.heroId)} played no Attack, so the extra damage is lost.`,
        tone: "warn",
      };
    case "bossPoisoned":
      return { text: `${boss} is poisoned (${event.total} poison).`, tone: "good" };
    case "heroHit": {
      const extra = event.effects.length ? ` and gets ${statusList(event.effects)}` : "";
      return { text: `${hero(event.heroId)} takes ${event.damage} damage${extra}.`, tone: "bad" };
    }
    case "heroUnharmed":
      return { text: `${hero(event.heroId)} is unharmed.`, tone: "good" };
    case "statusChanged": {
      const name = STATUS_NAME[event.status];
      return event.change > 0
        ? {
            text: `${hero(event.heroId)} gets ${event.change} ${name} (${event.total}).`,
            tone: "bad",
          }
        : {
            text: `${hero(event.heroId)} loses ${-event.change} ${name} (${event.total} left).`,
            tone: "good",
          };
    }
    case "statusTick":
      return event.status === "poison"
        ? { text: `Poison: ${hero(event.heroId)} loses ${event.amount} health.`, tone: "bad" }
        : {
            text: `Fire: ${hero(event.heroId)} draws ${plural(event.amount, "card")}, one at a time. Remove each from the fight, or discard it and lose 2 health.`,
            tone: "bad",
          };
    case "cursesRevealed":
      return {
        text: `${hero(event.heroId)} turns over ${plural(event.amount, "face-down curse")}.`,
        tone: "bad",
      };
    case "attackHealAdded":
      return {
        text: `${hero(event.heroId)}: if the next card is an Attack, a hero of choice heals by its strength.`,
        tone: "good",
      };
    case "attackHealLost":
      return {
        text: `${hero(event.heroId)} played no Attack, so the heal is lost.`,
        tone: "warn",
      };
    case "actionGranted":
      return {
        text: `${hero(event.heroId)} gets ${plural(event.actions, "action")} from ${hero(event.by)}, to take right now. Then play goes on where it was.`,
        tone: "good",
      };
    case "attackTaken":
      return {
        text: event.attack
          ? `${hero(event.heroId)} steps in: ${event.attack.name} (${event.attack.secret ? "?" : event.attack.value}) now hits ${hero(event.heroId)} instead of ${hero(event.fromHeroId)}.`
          : `${hero(event.heroId)} steps in for ${hero(event.fromHeroId)}, who had no attack left. Nobody is hit.`,
        tone: "good",
      };
    case "conditionChecked": {
      const what =
        event.condition === "shieldBroken"
          ? `The card ${event.met ? "broke a" : "broke no"} shield`
          : event.condition === "health"
            ? `${hero(event.heroId)} has ${event.met ? "" : "less than "}${event.atLeast}${event.met ? " or more" : ""} health`
            : `The card dealt ${event.met ? "" : "less than "}${event.atLeast}${event.met ? " or more" : ""} damage`;
      return {
        text: `${what}: the card's extra effect ${event.met ? "happens" : "doesn't happen"}.`,
        tone: "info",
      };
    }
    case "freePlay":
      return {
        text: `${hero(event.heroId)} plays the top card of their draw pile: scan it. It costs no action, and its Lightning is ignored.`,
        tone: "good",
      };
    case "bossEnraged":
      return { text: `${boss} is enraged! Its attacks get stronger.`, tone: "boss" };
    case "bossTookOff":
      return { text: `${boss} takes to the air. Melee can't reach it.`, tone: "boss" };
    case "bossLanded":
      return {
        text: event.forGood
          ? `${boss} can't fly any more. Melee can reach it for the rest of the fight.`
          : `${boss} lands. Melee can reach it.`,
        tone: "good",
      };
    case "bossDived":
      return {
        text: `${boss} dives under water. Only magic reaches it; melee and ranged hit what's left above the surface.`,
        tone: "boss",
      };
    case "bossSurfaced":
      return {
        text: event.forGood
          ? `${boss} surfaces for good. Every damage type reaches it for the rest of the fight.`
          : `${boss} surfaces. Every damage type reaches it again.`,
        tone: "good",
      };
    case "bossPinned":
      return {
        text:
          event.position === "air"
            ? `${boss} can't fly any more. Melee can reach it for the rest of the fight.`
            : event.position === "water"
              ? `${boss} won't dive again. Every damage type reaches it for the rest of the fight.`
              : `${boss} won't burrow again. Every damage type reaches it for the rest of the fight.`,
        tone: "good",
      };
    case "bossBurrowed":
      return {
        text: `${boss} burrows underground. Ranged can't reach it; arrows hit what's left on the surface.`,
        tone: "boss",
      };
    case "bossEmerged":
      return {
        text: event.forGood
          ? `${boss} bursts out of the ground for good. Every damage type reaches it for the rest of the fight.`
          : `${boss} bursts out of the ground. Every damage type reaches it again.`,
        tone: "good",
      };
    case "weakSpotChosen":
      return {
        text: `Weak spot: ${TYPE_NAME[event.damageType].toLowerCase()}. Each ${event.damageType} Attack or Support deals ${event.bonus} more this round.`,
        tone: "good",
      };
    case "stickyRolled":
      return event.stuck
        ? {
            text: `${boss} rolls a ${event.face}: ${card(event.cardId)} sticks! ${hero(event.heroId)} puts it on the cube pile instead of the discard pile.`,
            tone: "bad",
          }
        : {
            text: `${boss} rolls a ${event.face}: ${card(event.cardId)} comes back out.`,
            tone: "info",
          };
    case "cubeShaken":
      return {
        text: `${boss} is shaken! It can't hold on to anything for the rest of this round.`,
        tone: "good",
      };
    case "cardsReleased":
      return {
        text: `${event.reason === "defeated" ? `${boss} falls apart` : `${boss} spits out its catch`}: ${event.cards
          .map((held) => `${card(held.cardId)} goes back to ${hero(held.heroId)}'s discard pile`)
          .join(", ")}.`,
        tone: "good",
      };
    case "cardDissolved":
      return {
        text: `${card(event.cardId)} dissolves inside ${boss}. ${hero(event.heroId)} puts it back in the box: it is out of this fight.`,
        tone: "bad",
      };
    case "heroEngulfed":
      return {
        text: `${boss} swallows ${hero(event.heroId)} whole! They take ${event.damage} acid damage every Attack phase until you deal ${event.needed} damage to it.`,
        tone: "boss",
      };
    case "engulfProgress":
      return null;
    case "heroFreed":
      return { text: `${hero(event.heroId)} is pulled free of ${boss}!`, tone: "good" };
    case "engulfBurn":
      return {
        text: `${hero(event.heroId)} is still inside ${boss} and takes ${event.damage} acid damage.`,
        tone: "bad",
      };
    case "chargeStarted":
      return {
        text: `${boss} charges ${event.name}! In ${plural(event.rounds, "Attack phase")} every hero takes ${event.damage}, unless you deal ${event.needed} damage to it first.`,
        tone: "boss",
      };
    case "chargeProgress":
      return null;
    case "chargeBroken":
      return { text: `${event.name} is stopped!`, tone: "good" };
    case "chargeUnleashed":
      return {
        text: `${event.name}! Every hero loses ${event.damage} health.`,
        tone: "bad",
      };
    case "preyHunted":
      return {
        text: `${boss} hunts ${hero(event.heroId)}, who hurt it most last round: their attack is ${event.amount} stronger.`,
        tone: "boss",
      };
    case "heroCharmed":
      return {
        text: `${boss} blows ${hero(event.heroId)} a kiss. Charmed: the first hit they land this round heals ${boss} instead.`,
        tone: "boss",
      };
    case "charmedHit":
      return event.healed > 0
        ? {
            text: `Charmed! ${hero(event.heroId)}'s hit heals ${boss} ${event.healed} instead, now ${event.life} life.`,
            tone: "bad",
          }
        : {
            text: `Charmed! ${hero(event.heroId)}'s hit is wasted on ${boss}.`,
            tone: "bad",
          };
    case "arenaEvent":
      return { text: `Arena: ${event.name}. ${arenaHelp(event.name)}`, tone: "info" };
    case "diceOffered":
      return {
        text: `${boss} offers the dice. Before the first card, roll as often as you dare: every good roll adds damage to the pot, and a bust makes the attacks stronger.`,
        tone: "boss",
      };
    case "diceRolled":
      if (!event.bust) {
        return {
          text: `${hero(event.heroId)} rolls a ${event.face}. The pot is ${event.pot} damage.`,
          tone: "good",
        };
      }
      return {
        text: `${hero(event.heroId)} rolls a ${event.face} and busts${
          event.lost > 0 ? `: the pot of ${event.lost} is lost` : ""
        }.`,
        tone: "bad",
      };
    case "diceCashed":
      return {
        text: `The heroes cash in the pot: ${event.amount} damage straight past the shields.`,
        tone: "good",
      };
    case "combo":
      return {
        text: `Team combo! ${hero(event.heroId)}'s ${event.damageType} attack deals ${event.bonus} more.`,
        tone: "good",
      };
    case "guardsRose": {
      const token = event.name.toLowerCase();
      const from =
        game.boss.position === "underground" ? "crawl out of the tunnels" : "rise from the water";
      return {
        text: `${plural(event.count, event.name)} ${from}, ${event.life} life each. Every ${token} still standing at the Attack phase grabs a hero: keep ${plural(event.count, `${token} token`)} ready.`,
        tone: "boss",
      };
    }
    case "guardDamaged":
      return {
        text: `${guardName(before)} ${event.index + 1} takes ${event.amount}${event.life > 0 ? `: ${event.life} left` : ""}.`,
        tone: "good",
      };
    case "guardCut":
      return {
        text: `${guardName(before)} ${event.index + 1} ${before.boss.brood ? "falls" : "is cut"}!`,
        tone: "good",
      };
    case "guardsSank":
      if (event.count === 0) return null;
      return {
        text:
          before.boss.position === "underground"
            ? `The ${guardName(before, true)}s still standing scurry back into the ground.`
            : `The ${guardName(before, true)}s still standing sink with it.`,
        tone: "info",
      };
    case "heroGrabbed":
      return {
        text: `A ${guardName(game, true)} grabs ${hero(event.heroId)}! Put a ${guardName(game, true)} token by their seat: 1 action fewer next round.`,
        tone: "bad",
      };
    case "heroHeld":
      return { text: `${hero(event.heroId)} is held: 1 action fewer this round.`, tone: "bad" };
    case "heroReleased":
      return {
        text: `${hero(event.heroId)} breaks free. Put the token back.`,
        tone: "good",
      };
    case "abilityTriggered":
      return { text: sentence(`${boss}: ${event.name}`), tone: "boss" };
    case "cardWeakened":
      return {
        text: `${card(event.cardId)} is ${event.amount} weaker this time.`,
        tone: "boss",
      };
    case "cardDenied":
      return { text: `${card(event.cardId)} does nothing this time.`, tone: "boss" };
    case "abilityBlocked":
      return { text: `${event.name} is blocked and doesn't happen.`, tone: "good" };
    case "reactionBlockAdded":
      return { text: `The boss's next reaction will be blocked.`, tone: "good" };
    case "bossMessage":
      return { text: event.text, tone: "boss" };
    case "bossHealed":
      return {
        text: veiled ? `${boss} heals.` : `${boss} heals ${event.amount}, now ${event.life} life.`,
        tone: "bad",
      };
    case "shieldRaised":
      return {
        text: veiled
          ? `${TYPE_NAME[event.damageType]} shield grows.`
          : `${TYPE_NAME[event.damageType]} shield +${event.amount}, now ${event.value}.`,
        tone: "boss",
      };
    case "attackStrengthened":
      return {
        text: `The attack on ${hero(event.heroId)} ${event.by > 0 ? "rises" : "drops"} to ${event.value}.`,
        tone: event.by > 0 ? "bad" : "good",
      };
    case "heroDamaged":
      return { text: `${hero(event.heroId)} loses ${event.amount} health.`, tone: "bad" };
    case "won":
      return { text: `${boss} is defeated in round ${event.round}!`, tone: "good" };
    case "lost":
      return { text: `The heroes fall in round ${event.round}.`, tone: "bad" };
    case "healthChanged": {
      const amount = Math.abs(event.change);
      if (event.by === "players") {
        return {
          text: `${hero(event.heroId)}'s health changed by hand: ${event.change > 0 ? "+" : "−"}${amount}, now ${event.health}.`,
          tone: "info",
        };
      }
      // Losses already have a line of their own (a hit, Poison); a heal names who got it.
      return event.change > 0
        ? {
            text: `${hero(event.heroId)} regains ${amount} health, now ${event.health}.`,
            tone: "good",
          }
        : null;
    }
    case "heroDown":
      return { text: `${hero(event.heroId)} is at 0 health!`, tone: "bad" };
    case "phaseStarted":
    case "turnStarted":
    case "awaitingHeroChoice":
    case "awaitingShieldChoice":
      return null;
  }
}
