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
 *   "wheel:<result>"             e.g. "wheel:jackpot", the wheel of fortune lands
 *   "<ability name>"             e.g. "Dig Down", from the boss's own voice map
 *   "arena:<event name>"         e.g. "arena:Fog"
 *   "taunt"                      the boss strikes in the Attack phase (its own taunts, in its voice)
 */
import type { GameEvent } from "@bfc/engine";

export function voiceLinesFor(events: readonly GameEvent[]): string[] {
  const end: string[] = [];
  const rage: string[] = [];
  const charmed: string[] = [];
  const abilities: string[] = [];
  const wheel: string[] = [];
  const arena: string[] = [];
  let attacked = false;
  for (const event of events) {
    if (event.type === "won") end.push("defeated");
    else if (event.type === "lost") end.push("heroesFallen");
    else if (event.type === "bossEnraged") rage.push("enraged");
    else if (event.type === "charmedHit") charmed.push("charmedHit");
    else if (event.type === "wheelSpun") wheel.push(`wheel:${event.result}`);
    else if (event.type === "abilityTriggered") abilities.push(event.name);
    else if (event.type === "arenaEvent") arena.push(`arena:${event.name}`);
    else if (event.type === "heroHit") attacked = true;
  }
  // A wheel result outranks the ability that spun it, so the result is what gets said.
  return [
    ...end,
    ...rage,
    ...charmed,
    ...wheel,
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
