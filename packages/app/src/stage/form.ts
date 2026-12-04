/**
 * A boss can change late in the fight (our rules): the Succubus shows her true form, Old
 * Starnose's meadow caves in. The asset packs can name other pictures, sounds and lines for each
 * form, under `forms` in the boss's manifest entry (see assets/packs.ts).
 */
import type { BossState } from "@bfc/engine";

export type BossForm = "trueForm" | "tunnels";

/** The form the boss is in now, or undefined while it is as it started. */
export function bossForm(boss: Pick<BossState, "unmasked" | "cavedIn">): BossForm | undefined {
  if (boss.unmasked) return "trueForm";
  if (boss.cavedIn) return "tunnels";
  return undefined;
}
