/**
 * Which sound goes with which game event. Pure data → data, so it is easy to test; playing the
 * files is done by player.ts. Sound files are named per cue in the asset pack manifest.
 */
import type { GameEvent } from "@bfc/engine";

/** Every sound the app can play. A boss may give its own file for any cue. */
export const SOUND_CUES = [
  "hitMelee",
  "hitRanged",
  "hitMagic",
  "poison",
  "shieldHit",
  "shieldBreak",
  "bossHurt",
  "bossAttack",
  "bossEnraged",
  "bossTakeOff",
  "bossLand",
  "bossDive",
  "bossSurface",
  "guardCut",
  "heroGrabbed",
  "bossBurrow",
  "bossEmerge",
  "weakSpot",
  "chargeStart",
  "chargeBroken",
  "chargeUnleash",
  "combo",
  "arenaEvent",
  "bossAbility",
  "bossHealed",
  "kiss",
  "charmedHit",
  "bossDefeated",
  "fightLost",
  "roundStart",
  "turnChange",
  "cardScan",
  "click",
  "ambience",
] as const;
export type SoundCue = (typeof SOUND_CUES)[number];

/** A cue and when to start it, in milliseconds after the command. */
export interface TimedCue {
  readonly cue: SoundCue;
  readonly at: number;
  /** For bossAttack: the attack card, whose own sound wins over the boss's general one. */
  readonly attack?: string;
}

const HIT: Record<"melee" | "ranged" | "magic", SoundCue> = {
  melee: "hitMelee",
  ranged: "hitRanged",
  magic: "hitMagic",
};

/** Gap between hits, the same rhythm as the damage numbers on the boss stage (BossScene). */
const HIT_GAP = 220;
const SHIELD_GAP = 160;
/** Gap between the boss's attacks on each hero, so each card's sound is heard. */
const ATTACK_GAP = 420;
/** The boss groans a moment after the blow lands. */
const HURT_DELAY = 120;

/**
 * The sounds for the events of one command, in order. Each cue plays at most once per command,
 * except hits and shield knocks, which follow the damage numbers one by one, and the boss's
 * attacks, one per hero hit.
 */
export function cuesFor(events: readonly GameEvent[]): TimedCue[] {
  const cues: TimedCue[] = [];
  const once = new Set<SoundCue>();
  let at = 0;
  let attackAt = 0;

  const add = (cue: SoundCue, delay = at, repeat = false) => {
    if (!repeat && once.has(cue)) return;
    once.add(cue);
    cues.push({ cue, at: delay });
  };

  for (const event of events) {
    switch (event.type) {
      case "heroAdded":
      case "cardPlayed":
        add("cardScan", 0);
        break;
      case "passed":
      case "attackReduced":
        add("click");
        break;
      case "roundStarted":
        add("roundStart");
        break;
      case "turnStarted":
        add("turnChange");
        break;
      case "shieldDamaged":
        add("shieldHit", at, true);
        at += SHIELD_GAP;
        break;
      case "shieldBroken":
        add("shieldBreak", Math.max(0, at - SHIELD_GAP / 2), true);
        break;
      case "bossDamaged":
        if (event.source === "poison") {
          add("poison");
        } else {
          // Life lost past the shields (a curse) sounds like a magic hit.
          add(HIT[event.source === "direct" ? "magic" : event.source], at, true);
          add("bossHurt", at + HURT_DELAY);
        }
        at += HIT_GAP;
        break;
      case "heroHit":
        cues.push({ cue: "bossAttack", at: attackAt, attack: event.attack });
        attackAt += ATTACK_GAP;
        break;
      case "bossEnraged":
        add("bossEnraged");
        break;
      case "bossTookOff":
        add("bossTakeOff");
        break;
      case "bossLanded":
        add("bossLand");
        break;
      case "bossDived":
        add("bossDive");
        break;
      case "bossSurfaced":
        add("bossSurface");
        break;
      case "bossBurrowed":
        add("bossBurrow");
        break;
      case "bossEmerged":
        add("bossEmerge");
        break;
      case "weakSpotChosen":
        add("weakSpot");
        break;
      case "chargeStarted":
        add("chargeStart");
        break;
      case "chargeBroken":
        add("chargeBroken", at);
        break;
      case "chargeUnleashed":
        add("chargeUnleash");
        break;
      case "combo":
        add("combo", at);
        break;
      case "arenaEvent":
        add("arenaEvent");
        break;
      case "guardDamaged":
        add(HIT[event.damageType]);
        break;
      case "guardCut":
        add("guardCut");
        break;
      case "heroGrabbed":
        add("heroGrabbed");
        break;
      case "abilityTriggered":
        add("bossAbility");
        break;
      case "bossHealed":
        add("bossHealed");
        break;
      case "heroCharmed":
        add("kiss");
        break;
      case "charmedHit":
        add("charmedHit", at);
        at += HIT_GAP;
        break;
      case "won":
        add("bossDefeated", at);
        break;
      case "lost":
        add("fightLost");
        break;
      default:
        break;
    }
  }
  return cues;
}
