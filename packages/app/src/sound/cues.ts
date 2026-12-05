/**
 * Which sound goes with which game event. Pure data → data, so it is easy to test; playing the
 * files is done by player.ts. Sound files are named per cue in the asset pack manifest.
 */
import type { GameEvent } from "@bfc/engine";
import { hitStyle, PLAIN_HIT } from "./hitStyle";

/** Every sound the app can play. A boss may give its own file for any cue. */
export const SOUND_CUES = [
  "hitMelee",
  "hitRanged",
  "hitMagic",
  // Hits by weapon or spell, chosen from the card's name (hitStyle.ts).
  "hitBlade",
  "hitDagger",
  "hitBlunt",
  "hitBody",
  "hitBow",
  "hitCrossbow",
  "hitThrown",
  "hitStone",
  "hitBlast",
  "hitBeast",
  "hitFire",
  "hitLightning",
  "hitArcane",
  "hitSpirit",
  "hitShadow",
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
  // A boss answering a card a hero just played.
  "reaction",
  "bossHealed",
  "kiss",
  "charmedHit",
  // The boss's dice: the tumble, a good roll, a bust, and the pot cashed in.
  "diceRoll",
  "diceGood",
  "diceBust",
  "diceCashIn",
  // The sticky boss: a card swallowed or let go, the shake, a dissolved card, a hero inside.
  "cardStuck",
  "cardSlipped",
  "cubeShaken",
  "cardDissolved",
  "heroEngulfed",
  "heroFreed",
  "acidBurn",
  // A last stand: the core's alarm, its tick each round, the blast or the fizzle; the
  // drum roll before the last die and the boss's laugh when it comes back.
  "meltdownStart",
  "coreTick",
  "coreExplode",
  "coreDefused",
  "lastRoll",
  "bossReturned",
  // The boss's numbers become unreadable.
  "veil",
  // The boss's young arrive, bite and are gone; a boss bursts in two and loses a half.
  "broodCalled",
  "broodBite",
  "broodDefeated",
  "bossSplit",
  "halfDestroyed",
  // The ground gives way under the fight; a boss shows its true form.
  "caveIn",
  "unmask",
  "bossDefeated",
  "fightLost",
  "roundStart",
  "turnChange",
  "cardScan",
  "click",
  "ambience",
  "music",
  // The boss's second track, which takes over once it is enraged.
  "musicEnraged",
] as const;
export type SoundCue = (typeof SOUND_CUES)[number];

/** A cue and when to start it, in milliseconds after the command. */
export interface TimedCue {
  readonly cue: SoundCue;
  readonly at: number;
  /** For bossAttack: the attack card, whose own sound wins over the boss's general one. */
  readonly attack?: string;
  /** For a weapon or spell hit: the plain sound of its damage type, used when it has no file. */
  readonly fallback?: SoundCue;
}

/** What the sounds need to know about the cards: their names, and the card still being played. */
export interface CardSounds {
  readonly nameOf: (cardId: number) => string | undefined;
  /** The card played by an earlier command of this turn, if any (see `cardInPlay`). */
  readonly inPlay: number | null;
}

/**
 * The card whose hits are sounding after these events: the last one played, until the turn passes.
 * A card's damage can come in a later command (after a choice), so the app carries this along.
 */
export function cardInPlay(events: readonly GameEvent[], before: number | null): number | null {
  let card = before;
  for (const event of events) {
    if (event.type === "cardPlayed") card = event.cardId;
    else if (event.type === "turnStarted" || event.type === "roundStarted") card = null;
  }
  return card;
}

/** Gap between hits, the same rhythm as the damage numbers on the boss stage (BossScene). */
const HIT_GAP = 220;
const SHIELD_GAP = 160;
/** Gap between the boss's attacks on each hero, so each card's sound is heard. */
const ATTACK_GAP = 420;
/** The boss groans a moment after the blow lands. */
const HURT_DELAY = 120;
/** The die tumbles this long before it shows its face (the strip's animation takes as long). */
export const DICE_TUMBLE = 900;

/**
 * The sounds for the events of one command, in order. Each cue plays at most once per command,
 * and the card scan chime only when no blow follows in the same command,
 * except hits and shield knocks, which follow the damage numbers one by one, and the boss's
 * attacks, one per hero hit.
 */
export function cuesFor(events: readonly GameEvent[], cards?: CardSounds): TimedCue[] {
  const cues: TimedCue[] = [];
  const once = new Set<SoundCue>();
  let at = 0;
  let attackAt = 0;
  let card = cards?.inPlay ?? null;
  /** The weapon already sounded on the shield, so the blow that got through isn't heard twice. */
  let swung = false;

  const add = (cue: SoundCue, delay = at, repeat = false) => {
    if (!repeat && once.has(cue)) return;
    once.add(cue);
    cues.push({ cue, at: delay });
  };
  /** A hit of this damage type by the card in play: its weapon's or spell's own sound. */
  const hit = (damageType: "melee" | "ranged" | "magic", repeat: boolean) => {
    const plain = PLAIN_HIT[damageType];
    const cue = card === null ? plain : hitStyle(cards?.nameOf(card), damageType);
    if (!repeat && once.has(cue)) return;
    once.add(cue);
    cues.push(cue === plain ? { cue, at } : { cue, at, fallback: plain });
  };

  for (const event of events) {
    switch (event.type) {
      case "heroAdded":
        add("cardScan", 0);
        break;
      case "cardPlayed":
        card = event.cardId;
        add("cardScan", 0);
        break;
      case "passed":
      case "attackReduced":
        add("click");
        break;
      case "roundStarted":
        card = null;
        add("roundStart");
        break;
      case "turnStarted":
        card = null;
        add("turnChange");
        break;
      case "shieldDamaged":
        // The weapon is heard even when the shield takes all of it.
        if (card !== null && !swung) {
          hit(event.damageType, true);
          swung = true;
        }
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
          if (!swung) hit(event.source === "direct" ? "magic" : event.source, true);
          swung = false;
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
        hit(event.damageType, false);
        break;
      case "guardCut":
        add("guardCut");
        break;
      case "heroGrabbed":
        add("heroGrabbed");
        break;
      case "abilityTriggered":
        if (event.reaction) {
          cues.push({ cue: "reaction", at, fallback: "bossAbility" });
        } else {
          add("bossAbility");
        }
        break;
      case "bossHealed":
        add("bossHealed");
        break;
      case "heroCharmed":
        add("kiss");
        break;
      case "diceRolled":
        add("diceRoll", 0, true);
        add(event.bust ? "diceBust" : "diceGood", DICE_TUMBLE, true);
        break;
      case "stickyRolled":
        add("diceRoll", at, true);
        add(event.stuck ? "cardStuck" : "cardSlipped", at + DICE_TUMBLE, true);
        break;
      case "cubeShaken":
        add("cubeShaken", at);
        break;
      case "cardDissolved":
        add("cardDissolved");
        break;
      case "heroEngulfed":
        add("heroEngulfed");
        break;
      case "heroFreed":
        add("heroFreed", at);
        break;
      case "engulfBurn":
        add("acidBurn");
        break;
      case "diceCashed":
        add("diceCashIn");
        break;
      case "meltdownStarted":
        add("meltdownStart", at + HURT_DELAY);
        break;
      case "coreDamaged":
        if (!swung) hit(event.source === "direct" ? "magic" : event.source, true);
        swung = false;
        at += HIT_GAP;
        break;
      case "coreDefused":
        add("coreDefused", at);
        break;
      case "meltdownTick":
        add("coreTick");
        break;
      case "coreExploded":
        add("coreExplode");
        break;
      case "lastRollOffered":
        add("lastRoll", at + HURT_DELAY);
        break;
      case "lastDieRolled":
        // What the roll decides (the boss falls, or laughs) is heard once the die has landed.
        add("diceRoll", 0, true);
        at = Math.max(at, DICE_TUMBLE);
        if (event.returns) add("bossReturned", at);
        break;
      case "bossSplit":
        add("bossSplit", at + HURT_DELAY);
        break;
      case "halfDamaged":
        if (!swung) hit(event.source === "direct" ? "magic" : event.source, true);
        swung = false;
        add("bossHurt", at + HURT_DELAY);
        at += HIT_GAP;
        break;
      case "halfDestroyed":
        add("halfDestroyed", at);
        break;
      case "halfShaken":
        add("cubeShaken", at);
        break;
      case "broodCalled":
        add("broodCalled", at + HURT_DELAY);
        break;
      case "broodBit":
        add("broodBite");
        break;
      case "broodDefeated":
        add("broodDefeated", at);
        break;
      case "cavedIn":
        add("caveIn", at + HURT_DELAY);
        break;
      case "bossUnmasked":
        add("unmask", at + HURT_DELAY);
        break;
      case "bossVeiled":
        add("veil", at);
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
  // The card's own blow says it was read: the scan chime on top of it only drowns the weapon.
  const struck = cues.some(
    ({ cue }) => cue.startsWith("hit") || cue === "shieldHit" || cue === "diceRoll",
  );
  return struck ? cues.filter(({ cue }) => cue !== "cardScan") : cues;
}
