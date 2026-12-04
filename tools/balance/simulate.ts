/**
 * Balance check (npm run balance): bot players fight the bosses many times with the practice
 * deck, and we count wins, rounds and how often each ability is seen. Use it to tune a boss file:
 * change a number, run it again, compare with the targets in docs/PLAN.md §18.
 *
 *   npm run balance                       every boss, 200 fights per setup
 *   npm run balance -- 400 cthulhu        400 fights per setup, only these bosses (by id)
 *
 * The engine does not track hero health or hands (that happens on the table), so the bots do:
 *   - health: boss hits, arena and charge damage, Poison (1 per token), Fire (about 1 per token)
 *   - hand: each hero has their own deck, two copies of every practice action card
 *   - Paralysis lowers the hand limit; Panic makes the hero play a random card
 * Not modelled: Curse, items, hero and class abilities. Real players use those and plan together,
 * so they win more often than the bots. Compare setups with each other, not with your table.
 *
 * The bots are greedy: each action they try every card in hand on the real engine and keep the
 * one with the best result.
 */
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "@bfc/content";
import {
  awaitingLastRoll,
  createGame,
  dispatch,
  type BossDefinition,
  type Command,
  type DifficultyLevel,
  type GameEvent,
  type GameState,
} from "@bfc/engine";

/** Fights longer than this count as lost (the bots are stuck). */
const MAX_ROUNDS = 25;
/** The bots' heroes, in seating order: hero card and class card from the practice deck. */
const PARTY = [
  { hero: 9001, cls: 9011 }, // Orc Brawler Guardian
  { hero: 9002, cls: 9012 }, // Gnome Tinker Sorcerer
  { hero: 9003, cls: 9013 }, // Sprite Scout Hunter
  { hero: 9004, cls: 9014 }, // Human Knight Shaman
] as const;
const ACTION_CARDS = Object.values(PRACTICE_CARDS)
  .filter((card) => card.kind === "action")
  .map((card) => card.id);

export interface FightSetup {
  readonly boss: BossDefinition;
  /** 2 to 4. */
  readonly heroes: number;
  readonly difficulty: DifficultyLevel;
  readonly seed: number;
}

export interface FightResult {
  readonly won: boolean;
  /** The round the fight ended in. */
  readonly rounds: number;
  /** Boss life left, as a share of its starting life. */
  readonly bossLifeLeft: number;
  /** The lowest any hero's health got, as a share of their starting health. */
  readonly closestCall: number;
  /** Share of the heroes' damage that went into shields. */
  readonly shieldShare: number;
  /** Names of the boss abilities that fired at least once. */
  readonly abilities: readonly string[];
}

/** What a bot keeps track of for its hero: the things that happen on the table. */
interface Seat {
  health: number;
  readonly max: number;
  deck: number[];
  discard: number[];
  hand: number[];
}

/** A small seeded generator for the bots' decks and Panic (the engine keeps its own). */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Play one fight to the end with bot players. The same setup always gives the same result. */
export function simulateFight(setup: FightSetup): FightResult {
  const random = seededRandom(setup.seed * 7919 + 13);
  const shuffled = (cards: readonly number[]): number[] => {
    const out = [...cards];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const swap = out[i] as number;
      out[i] = out[j] as number;
      out[j] = swap;
    }
    return out;
  };

  let state = createGame({ boss: setup.boss, cards: PRACTICE_CARDS, seed: `sim-${setup.seed}` });
  const seats = new Map<string, Seat>();
  const fired = new Set<string>();
  let closestCall = 1;
  let shieldDamage = 0;
  let lifeDamage = 0;

  const seatOf = (heroId: string): Seat => {
    const seat = seats.get(heroId);
    if (!seat) throw new Error(`No seat for ${heroId}`);
    return seat;
  };

  const draw = (seat: Seat, count: number): void => {
    for (let i = 0; i < count; i++) {
      if (seat.deck.length === 0) {
        seat.deck = shuffled(seat.discard);
        seat.discard = [];
      }
      const card = seat.deck.pop();
      if (card === undefined) return;
      seat.hand.push(card);
    }
  };

  /** Do on the "table" what the events ask for. `actor` is the hero whose card caused them. */
  const absorb = (events: readonly GameEvent[], actor?: string): void => {
    for (const e of events) {
      if (e.type === "heroHit") seatOf(e.heroId).health -= e.damage;
      else if (e.type === "heroDamaged") seatOf(e.heroId).health -= e.amount;
      else if (e.type === "statusTick") seatOf(e.heroId).health -= e.amount;
      else if (e.type === "abilityTriggered") fired.add(e.name);
      else if (e.type === "shieldDamaged") shieldDamage += e.amount;
      else if (e.type === "bossDamaged") lifeDamage += e.amount;
      else if (e.type === "instruction" && actor !== undefined) {
        const self = seatOf(actor);
        if (e.kind === "loseHealth") self.health -= e.amount;
        else if (e.kind === "draw") draw(self, e.amount);
        else if (e.kind === "heal") {
          const [weakest] = [...seats.values()].sort((a, b) => a.health / a.max - b.health / b.max);
          if (weakest) weakest.health = Math.min(weakest.max, weakest.health + e.amount);
        }
      }
    }
  };

  const send = (command: Command, actor?: string): boolean => {
    const result = dispatch(state, command);
    if (result.events[0]?.type === "rejected") return false;
    state = result.state;
    absorb(result.events, actor);
    return true;
  };

  /** The hero the planned attacks endanger most: who to protect, and who should start. */
  const mostEndangered = (): string => {
    let best = state.heroes[0]?.id ?? "";
    let worst = Infinity;
    for (const hero of state.heroes) {
      const planned = state.plannedAttacks[hero.id]?.value ?? 0;
      if (planned <= 0) continue;
      const margin = seatOf(hero.id).health - planned;
      if (margin < worst) {
        worst = margin;
        best = hero.id;
      }
    }
    return best;
  };

  /** How much better for the heroes the game is after a card, compared with before. */
  const score = (
    before: GameState,
    after: GameState,
    events: readonly GameEvent[],
    heroId: string,
  ): number => {
    if (after.status === "won") return 1000;
    let value = before.boss.life - after.boss.life;
    for (const e of events) {
      if (e.type === "shieldDamaged") value += e.amount * 0.35;
      else if (e.type === "guardDamaged") value += e.amount * 0.8;
      else if (e.type === "coreDamaged" || e.type === "halfDamaged") value += e.amount;
      else if (e.type === "chargeBroken") value += 4;
      else if (e.type === "bossPoisoned") value += e.added * 2.5;
      else if (e.type === "extraActions") value += e.actions * 2.5;
      else if (e.type === "statusChanged" && e.change > 0) value -= 1;
      else if (e.type === "attackReduced") {
        const inDanger = seatOf(e.heroId).health - (e.by + e.remaining) <= 4;
        value += e.by * (inDanger ? 1.6 : 0.5);
      } else if (e.type === "instruction") {
        if (e.kind === "draw") value += 1;
        else if (e.kind === "loseHealth") {
          value -= seatOf(heroId).health <= 6 ? 6 : e.amount * 0.7;
        } else if (e.kind === "heal") {
          const missing = Math.max(...[...seats.values()].map((s) => s.max - s.health));
          value += Math.min(e.amount, missing) * 0.8;
        }
      }
    }
    return value;
  };

  /** The best card in hand for the hero whose turn it is, or null to pass. */
  const chooseCard = (heroId: string): number | null => {
    const hero = state.heroes.find((h) => h.id === heroId);
    const seat = seatOf(heroId);
    if (!hero || seat.hand.length === 0) return null;
    if (hero.statuses.panic > 0) {
      return seat.hand[Math.floor(random() * seat.hand.length)] ?? null;
    }
    let pick: number | null = null;
    let bestValue = 0.01;
    for (const cardId of new Set(seat.hand)) {
      const result = dispatch(state, { type: "playCard", cardId });
      if (result.events[0]?.type === "rejected") continue;
      let after = result.state;
      let events = result.events;
      if (after.prompt.kind === "chooseHero") {
        const chosen = dispatch(after, { type: "chooseHero", heroId: mostEndangered() });
        after = chosen.state;
        events = [...events, ...chosen.events];
      }
      let value = score(state, after, events, heroId);
      // A charmed hero should burn the kiss with their weakest hit, not stop hitting.
      const kiss = events.find((e) => e.type === "charmedHit");
      if (kiss?.type === "charmedHit") value = 0.5 - kiss.healed * 0.1;
      if (value > bestValue) {
        bestValue = value;
        pick = cardId;
      }
    }
    return pick;
  };

  for (const seat of PARTY.slice(0, setup.heroes)) {
    send({ type: "addHero", name: "", heroCardId: seat.hero, classCardId: seat.cls });
  }
  send({ type: "startFight", difficulty: setup.difficulty });
  for (const hero of state.heroes) {
    const seat: Seat = {
      health: hero.startingHealth,
      max: hero.startingHealth,
      deck: shuffled([...ACTION_CARDS, ...ACTION_CARDS]),
      discard: [],
      hand: [],
    };
    draw(seat, hero.handLimit);
    seats.set(hero.id, seat);
  }

  for (let step = 0; step < 5000 && state.status === "fighting"; step++) {
    for (const seat of seats.values()) {
      closestCall = Math.min(closestCall, Math.max(0, seat.health) / seat.max);
    }
    // A hero at 0 health loses the fight (rulebook p. 10); so does a fight that never ends.
    if (closestCall <= 0 || state.round > MAX_ROUNDS) {
      send({ type: "giveUp" });
      break;
    }
    // A boss's last die (its last stand at 0 life) must be rolled before anything else.
    if (awaitingLastRoll(state.boss)) {
      send({ type: "rollLastDie" });
      continue;
    }
    const prompt = state.prompt;
    if (prompt.kind === "chooseStartingHero") {
      send({ type: "chooseStartingHero", heroId: mostEndangered() });
    } else if (prompt.kind === "chooseHero") {
      send({ type: "chooseHero", heroId: mostEndangered() }, prompt.heroId);
    } else if (prompt.kind === "confirm") {
      if (prompt.phase === "discard" || prompt.phase === "draw") {
        for (const hero of state.heroes) {
          const seat = seatOf(hero.id);
          const limit = Math.max(0, hero.handLimit - hero.statuses.paralysis);
          while (seat.hand.length > limit) {
            const card = seat.hand.pop();
            if (card !== undefined) seat.discard.push(card);
          }
          if (prompt.phase === "draw") draw(seat, limit - seat.hand.length);
        }
      }
      send({ type: "confirm" });
    } else if (prompt.kind === "action") {
      const heroId = prompt.heroId;
      const seat = seatOf(heroId);
      const pick = chooseCard(heroId);
      if (pick !== null && send({ type: "playCard", cardId: pick }, heroId)) {
        seat.hand.splice(seat.hand.indexOf(pick), 1);
        seat.discard.push(pick);
      } else {
        send({ type: "pass" });
      }
    } else {
      break;
    }
  }

  return {
    won: state.status === "won",
    rounds: state.round,
    bossLifeLeft: state.boss.life / state.boss.startingLife,
    closestCall,
    shieldShare: shieldDamage / Math.max(1, shieldDamage + lifeDamage),
    abilities: [...fired],
  };
}

const LEVELS: readonly DifficultyLevel[] = [0, 1, 2, 3];
const GROUPS = [2, 3, 4] as const;

function main(): void {
  const args = process.argv.slice(2);
  const fights = Number(args.find((arg) => /^\d+$/.test(arg)) ?? 200);
  const ids = args.filter((arg) => !/^\d+$/.test(arg));
  const bosses = BUILT_IN_BOSSES.filter((boss) => ids.length === 0 || ids.includes(boss.id));
  if (bosses.length === 0) {
    throw new Error(`No such boss. Known: ${BUILT_IN_BOSSES.map((b) => b.id).join(", ")}`);
  }
  const percent = (share: number): string => `${Math.round(share * 100)}%`.padStart(5);
  const mean = (values: readonly number[]): number =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

  console.log(`${fights} fights per setup, practice deck, greedy bots\n`);
  for (const boss of bosses) {
    console.log(`${boss.name}: wins (rounds) per level`);
    console.log("  heroes   Beginners     Advanced  Professionals     Insane   shields take");
    const seen = new Map<string, number>();
    for (const heroes of GROUPS) {
      const cells: string[] = [];
      const shieldShares: number[] = [];
      for (const difficulty of LEVELS) {
        const results = Array.from({ length: fights }, (_, i) =>
          simulateFight({ boss, heroes, difficulty, seed: i + 1 }),
        );
        for (const result of results) {
          shieldShares.push(result.shieldShare);
          for (const name of result.abilities) {
            const key = `${heroes}|${name}`;
            seen.set(key, (seen.get(key) ?? 0) + 1);
          }
        }
        const wins = mean(results.map((r) => (r.won ? 1 : 0)));
        const rounds = mean(results.map((r) => r.rounds));
        cells.push(`${percent(wins)} (${rounds.toFixed(1)})`.padStart(12));
      }
      console.log(
        `  ${String(heroes).padStart(6)} ${cells.join(" ")}   ${percent(mean(shieldShares))}`,
      );
    }
    console.log("  ability seen in fights with 2 / 3 / 4 heroes:");
    for (const ability of boss.abilities ?? []) {
      const shares = GROUPS.map((heroes) =>
        percent((seen.get(`${heroes}|${ability.name}`) ?? 0) / (fights * LEVELS.length)),
      );
      console.log(`    ${ability.name.padEnd(24)} ${shares.join(" ")}`);
    }
    console.log("");
  }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  main();
}
