/**
 * Spoken narrator lines (our addition): which line goes with a command's events. The files are
 * named per line in the asset pack manifest's `voice` maps (see assets/packs.ts); a line without a
 * file is simply not spoken. Only one line plays per command, so they come most important first.
 * A line can have numbered variants ("taunt 1", "taunt 2", ...): one of them is picked at random.
 *
 * Line keys:
 *   "defeated", "heroesFallen"   the end of the fight
 *   "enraged"                    the boss enrages
 *   "charmedHit"                 a charmed hero's hit heals the boss
 *   "dice:bust" | "dice:bigPot" | "dice:cashIn"   the boss's dice
 *   "cube:stuck" | "cube:shaken" | "cube:dissolved" | "cube:freed"   the sticky boss
 *   "stand:meltdown" | "stand:lastRoll" | "stand:returned" | "stand:split"   a last stand at 0 life
 *   "veil"                       the boss's numbers become unreadable
 *   "<ability name>"             e.g. "Dig Down", from the boss's own voice map
 *   "arena:<event name>"         e.g. "arena:Fog"
 *   "taunt"                      the boss strikes in the Attack phase (its own taunts, in its voice)
 */
import type { GameEvent } from "@bfc/engine";

/** From this pot on the boss eggs the heroes on to roll once more. */
const DICE_BIG_POT = 5;

export function voiceLinesFor(events: readonly GameEvent[]): string[] {
  const end: string[] = [];
  const stand: string[] = [];
  const rage: string[] = [];
  const charmed: string[] = [];
  const abilities: string[] = [];
  const dice: string[] = [];
  const arena: string[] = [];
  let attacked = false;
  for (const event of events) {
    if (event.type === "won") end.push("defeated");
    else if (event.type === "lost") end.push("heroesFallen");
    else if (event.type === "meltdownStarted") stand.push("stand:meltdown");
    else if (event.type === "lastRollOffered") stand.push("stand:lastRoll");
    else if (event.type === "bossSplit") stand.push("stand:split");
    else if (event.type === "bossReturned") stand.push("stand:returned");
    else if (event.type === "bossVeiled") stand.push("veil");
    else if (event.type === "bossEnraged") rage.push("enraged");
    else if (event.type === "charmedHit") charmed.push("charmedHit");
    else if (event.type === "diceRolled") {
      if (event.bust) dice.push("dice:bust");
      else if (event.pot >= DICE_BIG_POT) dice.push("dice:bigPot");
    } else if (event.type === "diceCashed") dice.push("dice:cashIn");
    else if (event.type === "stickyRolled" && event.stuck) dice.push("cube:stuck");
    else if (event.type === "cubeShaken") dice.push("cube:shaken");
    else if (event.type === "cardDissolved") dice.push("cube:dissolved");
    else if (event.type === "heroFreed") dice.push("cube:freed");
    else if (event.type === "abilityTriggered") abilities.push(event.name);
    else if (event.type === "arenaEvent") arena.push(`arena:${event.name}`);
    else if (event.type === "heroHit") attacked = true;
  }
  // What the dice did outranks the ability that offered them.
  return [
    ...end,
    // A last stand outranks the enrage it may bring with it.
    ...stand,
    ...rage,
    ...charmed,
    ...dice,
    ...abilities,
    ...arena,
    ...(attacked ? ["taunt"] : []),
  ];
}

/**
 * The file to speak: the first line that has one, by its own name or as one of its numbered
 * variants. Variants are picked with `random` (0 to 1), never `last` again when there is another.
 */
export function pickVoiceFile(
  voice: Readonly<Record<string, string>>,
  lines: readonly string[],
  random: () => number,
  last: string | null,
): string | undefined {
  for (const line of lines) {
    const own = voice[line];
    if (own !== undefined) return own;
    const variants = Object.keys(voice)
      .filter((key) => key.startsWith(`${line} `) && /^\d+$/.test(key.slice(line.length + 1)))
      .sort()
      .map((key) => voice[key] as string);
    if (variants.length === 0) continue;
    const fresh = variants.length > 1 ? variants.filter((file) => file !== last) : variants;
    return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
  }
  return undefined;
}
