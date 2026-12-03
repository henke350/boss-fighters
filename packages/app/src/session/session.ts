/**
 * One fight as the app sees it: the engine state, the message log, and what a scanned card
 * should do right now. No DOM here, so it is unit-tested like the engine.
 */
import {
  createGame,
  dispatch,
  type BossDefinition,
  type CardCatalog,
  type CardDefinition,
  type Command,
  type GameEvent,
  type GameState,
} from "@bfc/engine";
import { describeEvent, type Line } from "./describe";

export interface LogLine extends Line {
  readonly id: number;
}

/** What a scanned (or picked) card should do in the current situation. */
export type ScanOutcome =
  | { readonly kind: "setupHero" | "setupClass"; readonly cardId: number }
  | { readonly kind: "play"; readonly cardId: number }
  | { readonly kind: "teach"; readonly cardId: number; readonly expect: "heroOrClass" | "action" }
  | { readonly kind: "ignore"; readonly cardId: number; readonly reason: string };

export function routeScan(game: GameState, cardId: number): ScanOutcome {
  const card = game.cards[cardId];
  if (game.status === "setup") {
    if (!card) return { kind: "teach", cardId, expect: "heroOrClass" };
    if (card.kind === "hero") return { kind: "setupHero", cardId };
    if (card.kind === "class") return { kind: "setupClass", cardId };
    return {
      kind: "ignore",
      cardId,
      reason: `${card.name} is an action card. Scan a Hero or Class card.`,
    };
  }
  if (game.status !== "fighting") return { kind: "ignore", cardId, reason: "The fight is over." };
  if (game.prompt.kind !== "action") {
    return { kind: "ignore", cardId, reason: "Not now: finish the current step first." };
  }
  if (!card) return { kind: "teach", cardId, expect: "action" };
  if (card.kind !== "action" && card.kind !== "item") {
    return { kind: "ignore", cardId, reason: `${card.name} isn't played during the fight.` };
  }
  return { kind: "play", cardId };
}

const MAX_LOG = 200;

export class Session {
  #game: GameState;
  #log: LogLine[] = [];
  #lastEvents: readonly GameEvent[] = [];
  #nextLineId = 1;
  #listeners = new Set<() => void>();

  constructor(boss: BossDefinition, cards: CardCatalog, seed: number | string) {
    this.#game = createGame({ boss, cards, seed });
  }

  get game(): GameState {
    return this.#game;
  }
  get log(): readonly LogLine[] {
    return this.#log;
  }
  /** Events from the latest command, for animations. */
  get lastEvents(): readonly GameEvent[] {
    return this.#lastEvents;
  }

  send(command: Command): readonly GameEvent[] {
    const before = this.#game;
    const { state, events } = dispatch(before, command);
    this.#game = state;
    this.#lastEvents = events;
    for (const event of events) {
      const line = describeEvent(event, state, before);
      if (line) this.#log.push({ ...line, id: this.#nextLineId++ });
    }
    if (this.#log.length > MAX_LOG) this.#log = this.#log.slice(-MAX_LOG);
    this.#notify();
    return events;
  }

  /** Teach the engine a card (see the `defineCard` command). */
  define(card: CardDefinition): void {
    this.send({ type: "defineCard", card });
  }

  /** Add a line that doesn't come from the engine, e.g. "Not now". */
  say(line: Line): void {
    this.#log.push({ ...line, id: this.#nextLineId++ });
    this.#lastEvents = [];
    this.#notify();
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #notify(): void {
    for (const listener of this.#listeners) listener();
  }
}
