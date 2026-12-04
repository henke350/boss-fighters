/**
 * What the latest command means for the screen: which shields were hit or broke, which heroes
 * took damage, which banners to show, whether the fight just ended. Pure functions of engine
 * events, so the effects can be tested without a browser.
 */
import { DAMAGE_TYPES, type DamageType, type GameEvent } from "@bfc/engine";

export interface Moments {
  /** Shields that took damage (and still stand). */
  readonly shieldsHit: readonly DamageType[];
  readonly shieldsBroken: readonly DamageType[];
  /** Total damage the boss took. */
  readonly bossDamage: number;
  /** Damage per hero, for heroes hit by an attack or an ability. */
  readonly heroDamage: ReadonlyMap<string, number>;
  /** Short lines shown one after another across the stage, in event order. */
  readonly banners: readonly Banner[];
  readonly ended: "won" | "lost" | null;
}

export interface Banner {
  readonly text: string;
  readonly tone: "round" | "ability" | "rage";
}

export function momentsOf(events: readonly GameEvent[], bossName: string): Moments {
  const hit = new Set<DamageType>();
  const broken = new Set<DamageType>();
  const heroDamage = new Map<string, number>();
  const banners: Banner[] = [];
  let bossDamage = 0;
  let ended: Moments["ended"] = null;

  const hurtHero = (heroId: string, amount: number) => {
    if (amount > 0) heroDamage.set(heroId, (heroDamage.get(heroId) ?? 0) + amount);
  };

  for (const event of events) {
    switch (event.type) {
      case "shieldDamaged":
        hit.add(event.damageType);
        break;
      case "shieldBroken":
        broken.add(event.damageType);
        break;
      case "bossDamaged":
      case "coreDamaged":
        bossDamage += event.amount;
        break;
      case "meltdownStarted":
        banners.push({ text: "Core Meltdown!", tone: "rage" });
        break;
      case "coreDefused":
        banners.push({ text: "Defused!", tone: "round" });
        break;
      case "coreExploded":
        banners.push({ text: "The core explodes!", tone: "rage" });
        break;
      case "lastRollOffered":
        banners.push({ text: "Double or nothing!", tone: "rage" });
        break;
      case "bossSplit":
        banners.push({ text: "It splits in two!", tone: "rage" });
        break;
      case "halfDestroyed":
        banners.push({ text: "One down!", tone: "round" });
        break;
      case "halfShaken":
        banners.push({ text: "Shaken loose!", tone: "round" });
        break;
      case "broodDefeated":
        banners.push({ text: "The mother is exposed!", tone: "round" });
        break;
      case "cavedIn":
        banners.push({ text: "The meadow caves in!", tone: "rage" });
        break;
      case "bossUnmasked":
        banners.push({ text: "Her true form", tone: "rage" });
        break;
      case "bossVeiled":
        banners.push({ text: "Beyond comprehension", tone: "rage" });
        break;
      case "heroHit":
        hurtHero(event.heroId, event.damage);
        break;
      case "heroDamaged":
        hurtHero(event.heroId, event.amount);
        break;
      case "roundStarted":
        banners.push({ text: `Round ${event.round}`, tone: "round" });
        break;
      case "abilityTriggered":
        banners.push({ text: event.name, tone: "ability" });
        break;
      case "bossEnraged":
        banners.push({ text: `${bossName} is enraged!`, tone: "rage" });
        break;
      case "arenaEvent":
        banners.push({ text: event.name, tone: "round" });
        break;
      case "charmedHit":
        banners.push({
          text: event.healed > 0 ? `Charmed! ${bossName} heals ${event.healed}` : "Charmed!",
          tone: "ability",
        });
        break;
      case "cubeShaken":
        banners.push({ text: "Shaken loose!", tone: "round" });
        break;
      case "heroEngulfed":
        banners.push({ text: "Swallowed whole!", tone: "ability" });
        break;
      case "diceCashed":
        banners.push({ text: `Cashed in: ${event.amount}!`, tone: "round" });
        break;
      case "chargeBroken":
        banners.push({ text: `${event.name} stopped!`, tone: "round" });
        break;
      case "chargeUnleashed":
        banners.push({ text: `${event.name}!`, tone: "rage" });
        break;
      case "won":
      case "lost":
        ended = event.type;
        break;
      default:
        break;
    }
  }

  return {
    shieldsHit: DAMAGE_TYPES.filter((type) => hit.has(type) && !broken.has(type)),
    shieldsBroken: DAMAGE_TYPES.filter((type) => broken.has(type)),
    bossDamage,
    heroDamage,
    banners,
    ended,
  };
}

export type ShieldValues = Readonly<Record<DamageType, number>>;

/**
 * The value each shield had when it went up this round, so the cracks can show how much is
 * gone. A shield that grows (an ability raises it) counts from its new value.
 */
export function fullShields(
  previous: ShieldValues | null,
  current: ShieldValues | null,
  events: readonly GameEvent[],
): ShieldValues | null {
  if (!current) return null;
  const full: Record<DamageType, number> = { ...(previous ?? current) };
  for (const event of events) {
    if (event.type === "shieldsRaised") Object.assign(full, event.shields);
    if (event.type === "shieldRaised") full[event.damageType] = event.value;
  }
  for (const type of DAMAGE_TYPES) full[type] = Math.max(full[type], current[type]);
  return full;
}

/** 0 = whole, 1–3 = more and more cracked. A broken (0) shield is drawn differently. */
export function crackLevel(value: number, full: number): 0 | 1 | 2 | 3 {
  if (full <= 0 || value >= full || value <= 0) return 0;
  const lost = 1 - value / full;
  if (lost < 0.34) return 1;
  if (lost < 0.67) return 2;
  return 3;
}
