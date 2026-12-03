/**
 * Spoken narrator lines (our addition): which line goes with a command's events. The files are
 * named per line in the asset pack manifest's `voice` maps (see assets/packs.ts); a line without a
 * file is simply not spoken. Only one line plays per command, so they come most important first.
 *
 * Line keys:
 *   "defeated", "heroesFallen"   the end of the fight
 *   "enraged"                    the boss enrages
 *   "charmedHit"                 a charmed hero's hit heals the boss
 *   "<ability name>"             e.g. "Dig Down", from the boss's own voice map
 *   "arena:<event name>"         e.g. "arena:Fog"
 */
import type { GameEvent } from "@bfc/engine";

export function voiceLinesFor(events: readonly GameEvent[]): string[] {
  const end: string[] = [];
  const rage: string[] = [];
  const charmed: string[] = [];
  const abilities: string[] = [];
  const arena: string[] = [];
  for (const event of events) {
    if (event.type === "won") end.push("defeated");
    else if (event.type === "lost") end.push("heroesFallen");
    else if (event.type === "bossEnraged") rage.push("enraged");
    else if (event.type === "charmedHit") charmed.push("charmedHit");
    else if (event.type === "abilityTriggered") abilities.push(event.name);
    else if (event.type === "arenaEvent") arena.push(`arena:${event.name}`);
  }
  return [...end, ...rage, ...charmed, ...abilities, ...arena];
}
