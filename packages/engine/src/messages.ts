/**
 * Commands go into the engine; events come out. Events are facts for the UI to show and
 * animate. They carry data, not display text, so the UI can translate and style them.
 */
import type { CardDefinition, DamageType, HeroTarget, StatusKind } from "./definitions";
import type { RoundPhase } from "./state";

export type Command =
  /** Setup: register a player by their Hero card and Class card (rulebook p. 5). */
  | {
      readonly type: "addHero";
      readonly name: string;
      readonly heroCardId: number;
      readonly classCardId: number;
    }
  | { readonly type: "removeHero"; readonly heroId: string }
  | { readonly type: "startFight" }
  /** Action phase: pick who starts this round (p. 6). */
  | { readonly type: "chooseStartingHero"; readonly heroId: string }
  /** Action phase: the current hero scanned a card. */
  | { readonly type: "playCard"; readonly cardId: number }
  /**
   * Action phase: the current hero uses up an Action without playing a card. The rulebook has
   * no such action; this is a convenience for a hero with nothing useful to play.
   */
  | { readonly type: "pass" }
  /** Answer to a `chooseHero` prompt (e.g. the target of a Protection). */
  | { readonly type: "chooseHero"; readonly heroId: string }
  /** The check mark: players are done with the current phase (p. 6). */
  | { readonly type: "confirm" }
  /** The skull: a hero reached 0 health, the fight is lost (p. 10). */
  | { readonly type: "giveUp" }
  /**
   * Teach the engine a card it doesn't know (or correct one), at any time before the fight ends.
   * The app sends this when the players describe a newly scanned card.
   */
  | { readonly type: "defineCard"; readonly card: CardDefinition };

export type RejectReason =
  | "wrongTime"
  | "unknownCard"
  | "unknownHero"
  | "notAHeroCard"
  | "notAClassCard"
  | "notAnActionCard"
  | "cardAlreadyInGroup"
  | "tooManyHeroes"
  | "notEnoughHeroes";

export type GameEvent =
  | { readonly type: "rejected"; readonly reason: RejectReason; readonly command: Command["type"] }
  | {
      readonly type: "heroAdded";
      readonly heroId: string;
      readonly startingHealth: number;
      readonly handLimit: number;
    }
  | { readonly type: "heroRemoved"; readonly heroId: string }
  | { readonly type: "cardDefined"; readonly cardId: number }
  | { readonly type: "fightStarted"; readonly bossLife: number }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "phaseStarted"; readonly round: number; readonly phase: RoundPhase }
  | {
      readonly type: "attackPlanned";
      readonly heroId: string;
      readonly name: string;
      readonly value: number;
      readonly effects: readonly { readonly status: StatusKind; readonly amount: number }[];
    }
  | { readonly type: "shieldsRaised"; readonly shields: Readonly<Record<DamageType, number>> }
  | { readonly type: "turnStarted"; readonly heroId: string; readonly actionsLeft: number }
  | { readonly type: "cardPlayed"; readonly heroId: string; readonly cardId: number }
  | { readonly type: "passed"; readonly heroId: string }
  | { readonly type: "awaitingHeroChoice"; readonly heroId: string; readonly reason: "protection" }
  | {
      readonly type: "shieldDamaged";
      readonly damageType: DamageType;
      readonly amount: number;
      readonly remaining: number;
    }
  | { readonly type: "shieldBroken"; readonly damageType: DamageType }
  | { readonly type: "overkillDiscarded"; readonly damageType: DamageType; readonly amount: number }
  | {
      readonly type: "bossDamaged";
      readonly amount: number;
      readonly source: DamageType | "poison";
      readonly life: number;
    }
  | { readonly type: "supportFailed"; readonly heroId: string; readonly damageType: DamageType }
  | {
      readonly type: "attackReduced";
      readonly heroId: string;
      readonly by: number;
      readonly remaining: number;
    }
  | { readonly type: "extraActions"; readonly heroId: string; readonly actions: number }
  | {
      readonly type: "instruction";
      readonly heroId: string;
      readonly kind: "heal" | "draw" | "loseHealth";
      readonly amount: number;
      readonly target: HeroTarget;
    }
  | { readonly type: "note"; readonly heroId: string; readonly text: string }
  | { readonly type: "bossPoisoned"; readonly added: number; readonly total: number }
  | {
      readonly type: "heroHit";
      readonly heroId: string;
      readonly damage: number;
      readonly effects: readonly { readonly status: StatusKind; readonly amount: number }[];
    }
  | { readonly type: "heroUnharmed"; readonly heroId: string }
  | { readonly type: "won"; readonly round: number }
  | { readonly type: "lost"; readonly round: number };
