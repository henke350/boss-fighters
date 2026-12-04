import {
  DAMAGE_TYPES,
  reachOf,
  type BossState,
  type DamageType,
  type GameEvent,
  type Reach,
  type RoundPhase,
} from "@bfc/engine";
import { chargeWhen } from "../session/describe";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { bossArt } from "../assets/packs";
import { bossForm } from "./form";
import { Glyphs } from "../ui/Glyphs";
import { Tip } from "../ui/Tip";
import { BossScene, type Placeholder } from "./BossScene";
import { crackLevel, fullShields, type Moments, type ShieldValues } from "./moments";

interface Props {
  readonly bossId: string;
  readonly boss: BossState;
  /** The round's phase, for when a charged attack goes off. */
  readonly phase: RoundPhase;
  readonly events: readonly GameEvent[];
  readonly moments: Moments;
  /** Changes with every command, so the same effect can play twice in a row. */
  readonly beat: number;
  /** The name the boss goes by once it has shown its true form (our rule). */
  readonly trueName?: string;
  /** Aim at one half of a split boss (our rule). */
  readonly onAim: (half: number) => void;
}

/** Code-drawn stand-ins for bosses that have no pictures yet. Others use the golem. */
const PLACEHOLDER: Readonly<Record<string, Placeholder>> = {
  cthulhu: "deep-one",
  "ash-wyvern": "wyvern",
  "old-starnose": "mole",
  succubus: "succubus",
  "gambler-djinn": "djinn",
};

const SHIELD_NAME = { melee: "Melee", ranged: "Ranged", magic: "Magic" } as const;

/** Cracks drawn over a damaged shield, more of them as it wears down (viewBox 40 × 46). */
const CRACKS = [
  "M20 4 L22 11 L18 17 L21 23 L19 27",
  "M5 12 L11 16 L9 22 L14 27",
  "M35 14 L29 20 L31 27 L25 33 L27 39",
] as const;

/** Badge text for a boss that isn't on the ground. */
const POSITION_LABEL: Readonly<Record<BossState["position"], string | null>> = {
  ground: null,
  air: "Flying",
  water: "Under water",
  underground: "Burrowed",
};

/** Seconds between banners: each one (1.6 s, see .stage-banner) has faded before the next. */
const BANNER_GAP = 1.5;

/** Where the pieces of a shattered shield fly: x, y in rem, turn in degrees. */
const SHARDS = [
  [-2.2, -1.6, -140],
  [2.4, -1.9, 160],
  [-2.8, 0.6, -90],
  [2.9, 0.9, 110],
  [-1.2, 2.4, -60],
  [1.5, 2.6, 75],
] as const;

/** The boss: animated figure (Pixi) with life and shields as plain, readable HTML on top. */
export function BossStage({ bossId, boss, phase, events, moments, beat, trueName, onAim }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  // A last stand (our rule): the exposed core takes the place of the boss's life.
  const core = boss.lastStand?.kind === "meltdown" ? boss.lastStand : null;
  // Split in two (our rule): two halves, each with its own life, one of them aimed at.
  const split = boss.lastStand?.kind === "split" ? boss.lastStand : null;
  const halvesHit = new Set(
    events.flatMap((event) => (event.type === "halfDamaged" ? [event.half] : [])),
  );
  // Veiled (our rule): the players may no longer read its life or shields.
  const veiled = boss.veiled;
  const sceneRef = useRef<BossScene | null>(null);
  // Its pictures follow the form it is in: a true form, or a fight moved underground.
  const form = bossForm(boss);
  const art = useMemo(() => bossArt(bossId, form), [bossId, form]);
  const name = boss.unmasked && trueName ? trueName : boss.name;

  useEffect(() => {
    const scene = new BossScene({ art, placeholder: PLACEHOLDER[bossId] ?? "golem" });
    sceneRef.current = scene;
    if (hostRef.current) void scene.mount(hostRef.current);
    return () => scene.destroy();
  }, [art, bossId]);

  useEffect(() => {
    sceneRef.current?.play(events);
  }, [events]);

  useEffect(() => {
    sceneRef.current?.setEnraged(boss.enraged);
  }, [boss.enraged, art]);

  useEffect(() => {
    sceneRef.current?.setPosition(boss.position);
  }, [boss.position, art]);

  useEffect(() => {
    // The scene draws the guards of a sunk boss; a brood is shown as pictures on top instead.
    sceneRef.current?.setGuards(boss.brood ? [] : boss.guards.map((guard) => guard.life));
  }, [boss.guards, boss.brood, art]);

  useEffect(() => {
    sceneRef.current?.setCharging(boss.charge !== null || core !== null);
  }, [boss.charge, core, art]);

  const fullRef = useRef<ShieldValues | null>(null);
  const full = useMemo(() => {
    fullRef.current = fullShields(fullRef.current, boss.shields, events);
    return fullRef.current;
  }, [boss.shields, events]);

  const guardsHit = new Set(
    events.flatMap((event) => (event.type === "guardDamaged" ? [event.index] : [])),
  );
  const where = POSITION_LABEL[boss.position];
  const guardName = boss.guards[0]?.name.toLowerCase() ?? "guard";

  const life = core ? core.life : boss.life;
  const fullLife = core ? core.startingLife : boss.startingLife;
  const lifeShare = veiled ? 1 : fullLife > 0 ? Math.max(0, life / fullLife) : 0;
  const lifeHit = moments.bossDamage > 0;

  return (
    <section
      class={`stage ${boss.enraged ? "stage-enraged" : ""} ${where ? `stage-${boss.position}` : ""} ${art?.background ? "stage-art" : ""} ${split ? "stage-split" : ""} ${form ? `stage-${form}` : ""}`}
      style={art?.background ? { "--stage-art": `url("${art.background}")` } : undefined}
      aria-label={`${boss.name}, ${veiled ? "unreadable" : core ? `core ${core.life}` : boss.life} life${boss.enraged ? ", enraged" : ""}${where ? `, ${where.toLowerCase()}` : ""}`}
    >
      <div class="stage-canvas" ref={hostRef} aria-hidden="true" />
      <header class="stage-head">
        <h1 class="boss-name">
          {name}
          {boss.enraged && <span class="boss-enraged">Enraged</span>}
          {where && <span class={`boss-where where-${boss.position}`}>{where}</span>}
          {boss.cavedIn && (
            <span class="boss-where where-tunnels" title="In the dark, ranged damage is halved">
              In the tunnels: ranged halved
            </span>
          )}
        </h1>
        {split ? (
          <p class="boss-life">
            <span class="life-of">Split in two: destroy both small cubes</span>
          </p>
        ) : (
          <>
            <p class="boss-life">
              <span key={lifeHit ? beat : "still"} class={`life-now ${lifeHit ? "life-hit" : ""}`}>
                {veiled ? <Glyphs /> : life}
              </span>
              <span class="life-of">
                {veiled
                  ? "life, unreadable"
                  : core
                    ? `of ${fullLife} core life`
                    : `of ${fullLife} life`}
              </span>
            </p>
            <div
              class={`life-bar${veiled ? " life-veiled" : ""}${core ? " life-core" : ""}`}
              aria-hidden="true"
            >
              <div class="life-lost" style={{ width: `${lifeShare * 100}%` }} />
              <div class="life-fill" style={{ width: `${lifeShare * 100}%` }} />
            </div>
          </>
        )}
        {boss.poison > 0 && (
          <p class="boss-poison">
            <Tip
              title="Poison on the boss"
              text="In every Status phase the boss loses 1 life per Poison token, whatever its shields."
              note={`Now: ${boss.poison} life lost in every Status phase.`}
            >
              Poisoned: {boss.poison} per round
            </Tip>
          </p>
        )}
        {boss.charge && <Charge charge={boss.charge} phase={phase} />}
        {core && (
          <div class="charge meltdown" role="group" aria-label="Core meltdown">
            <p class="charge-text">
              <strong>Core Meltdown</strong> {chargeWhen(core.roundsLeft, phase)}: {core.damage} to
              every hero. Destroy the core to stop it.
            </p>
          </div>
        )}
      </header>
      <ul class="shields" aria-label="Shields">
        {DAMAGE_TYPES.map((type) => (
          <Shield
            key={type}
            type={type}
            value={boss.shields?.[type]}
            full={veiled ? undefined : full?.[type]}
            veiled={veiled}
            hit={moments.shieldsHit.includes(type)}
            shattered={moments.shieldsBroken.includes(type)}
            beat={beat}
            reach={reachOf({ boss }, type)}
            guardName={guardName}
            weakBonus={boss.weakSpot?.type === type ? boss.weakSpot.bonus : 0}
          />
        ))}
      </ul>
      {split && (
        <ul class="halves" aria-label="The two small cubes">
          {split.halves.map((half, index) => {
            const gone = half.life <= 0;
            const aimed = !gone && split.aim === index;
            const hit = halvesHit.has(index);
            return (
              <li key={hit ? `${index}-${beat}` : index}>
                <button
                  type="button"
                  class={`half${aimed ? " half-aimed" : ""}${gone ? " half-gone" : ""}${hit ? " half-hit" : ""}`}
                  disabled={gone}
                  aria-pressed={aimed}
                  onClick={() => onAim(index)}
                >
                  {art?.minion ? (
                    <img class="half-art" src={art.minion} alt="" />
                  ) : (
                    <span class="half-art half-drawn" aria-hidden="true" />
                  )}
                  <span class="half-name">Small cube {index + 1}</span>
                  <span class="half-life">
                    {gone ? "Destroyed" : `${half.life} of ${half.startingLife} life`}
                  </span>
                  <span class="half-bar" aria-hidden="true">
                    <span style={{ width: `${(half.life / half.startingLife) * 100}%` }} />
                  </span>
                  <span class="half-aim">
                    {gone ? "" : aimed ? "Your cards hit this one" : "Tap to aim here"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {boss.guards.length > 0 && (
        <ul
          class={`guards${boss.brood ? " guards-brood" : ""}`}
          aria-label={`${boss.guards[0]?.name ?? "Guard"}s`}
        >
          {boss.guards.map((guard, index) => {
            const hit = guardsHit.has(index);
            return (
              <li
                key={hit ? `${index}-${beat}` : index}
                class={`guard ${guard.life === 0 ? "guard-cut" : ""} ${hit ? "guard-hit" : ""} ${boss.brood ? "guard-brood" : ""}`}
              >
                {boss.brood && art?.minion && <img class="guard-art" src={art.minion} alt="" />}
                <span class="guard-name">
                  {guard.name} {index + 1}
                </span>
                <span class="guard-life">
                  {guard.life === 0
                    ? boss.brood
                      ? "Down"
                      : "Cut"
                    : `${guard.life} of ${guard.startingLife}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div class="stage-banners" aria-hidden="true">
        {moments.banners.map((banner, index) => (
          <p
            key={`${beat}-${index}`}
            class={`stage-banner banner-${banner.tone}`}
            style={{ animationDelay: `${index * BANNER_GAP}s` }}
          >
            {banner.text}
          </p>
        ))}
      </div>
    </section>
  );
}

interface ShieldProps {
  readonly type: DamageType;
  readonly value: number | undefined;
  readonly full: number | undefined;
  readonly hit: boolean;
  readonly shattered: boolean;
  readonly beat: number;
  /** Where damage of this type lands now: the boss, its guards, or nowhere (our rules). */
  readonly reach: Reach;
  readonly guardName: string;
  /** Extra damage per card of this type: the boss's weak spot (our rule), or 0. */
  readonly weakBonus: number;
  /** The value is shown as shifting runes and the cracks stay hidden. */
  readonly veiled: boolean;
}

function Shield(props: ShieldProps) {
  const { type, value, full, hit, shattered, beat, reach, guardName, weakBonus, veiled } = props;
  const outOfReach = reach !== "boss";
  const state = value === undefined ? "none" : value === 0 ? "broken" : "up";
  const cracks = value === undefined || veiled ? 0 : crackLevel(value, full ?? value);
  const moving = hit || shattered;

  return (
    <li
      class={`shield type-${type} shield-${state} ${outOfReach ? "shield-out-of-reach" : ""} ${weakBonus > 0 ? "shield-weak" : ""}`}
    >
      <span
        key={moving ? beat : "still"}
        class={`shield-badge ${hit ? "shield-hit" : ""} ${shattered ? "shield-shatter" : ""}`}
      >
        <svg viewBox="0 0 40 46" aria-hidden="true">
          <path d="M20 2 L37 8 V22 C37 33 29 40 20 44 C11 40 3 33 3 22 V8 Z" />
          {CRACKS.slice(0, cracks).map((d) => (
            <path key={d} class="shield-crack" d={d} />
          ))}
        </svg>
        {shattered && (
          <span class="shards" aria-hidden="true">
            {SHARDS.map(([x, y, turn], index) => (
              <span
                key={index}
                class="shard"
                style={{ "--dx": `${x}rem`, "--dy": `${y}rem`, "--turn": `${turn}deg` }}
              />
            ))}
          </span>
        )}
      </span>
      <span class="shield-value">
        {state === "up" ? veiled ? <Glyphs count={1} /> : value : state === "broken" ? "✕" : "–"}
      </span>
      <span class="shield-name">
        {reach === "blocked" && <span class="shield-reach">Out of reach · </span>}
        {reach === "guard" && <span class="shield-reach">Hits the {guardName}s · </span>}
        {SHIELD_NAME[type]}
        {state === "broken" ? " broken" : state === "none" ? "" : " shield"}
        {cracks > 0 && full !== undefined && <span class="shield-of"> of {full}</span>}
      </span>
      {weakBonus > 0 && <span class="shield-weak-note">Weak spot +{weakBonus}</span>}
    </li>
  );
}

/** A charged attack under way (our rule): when it goes off, and how close the heroes are to stopping it. */
function Charge({
  charge,
  phase,
}: {
  readonly charge: NonNullable<BossState["charge"]>;
  readonly phase: RoundPhase;
}) {
  const when = chargeWhen(charge.roundsLeft, phase);
  const share = charge.needed > 0 ? Math.min(1, charge.dealt / charge.needed) : 0;
  return (
    <div class="charge" role="group" aria-label={`${charge.name} charging`}>
      <p class="charge-text">
        <strong>{charge.name}</strong> {when}: {charge.damage} to every hero. Deal{" "}
        {charge.needed - charge.dealt} more damage to stop it.
      </p>
      <div class="charge-bar" aria-hidden="true">
        <div class="charge-fill" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
