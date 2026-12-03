import { DAMAGE_TYPES, type BossState, type GameEvent } from "@bfc/engine";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { bossArt } from "../assets/packs";
import { BossScene, type Placeholder } from "./BossScene";

interface Props {
  readonly bossId: string;
  readonly boss: BossState;
  readonly events: readonly GameEvent[];
}

/** Code-drawn stand-ins for bosses that have no pictures yet. Others use the golem. */
const PLACEHOLDER: Readonly<Record<string, Placeholder>> = { cthulhu: "deep-one" };

const SHIELD_NAME = { melee: "Melee", ranged: "Ranged", magic: "Magic" } as const;

/** The boss: animated figure (Pixi) with life and shields as plain, readable HTML on top. */
export function BossStage({ bossId, boss, events }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BossScene | null>(null);
  const art = useMemo(() => bossArt(bossId), [bossId]);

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

  const lifeShare = boss.startingLife > 0 ? Math.max(0, boss.life / boss.startingLife) : 0;

  return (
    <section
      class={`stage ${boss.enraged ? "stage-enraged" : ""} ${art?.background ? "stage-art" : ""}`}
      style={art?.background ? { "--stage-art": `url("${art.background}")` } : undefined}
      aria-label={`${boss.name}, ${boss.life} life${boss.enraged ? ", enraged" : ""}`}
    >
      <div class="stage-canvas" ref={hostRef} aria-hidden="true" />
      <header class="stage-head">
        <h1 class="boss-name">
          {boss.name}
          {boss.enraged && <span class="boss-enraged">Enraged</span>}
        </h1>
        <p class="boss-life">
          <span class="life-now">{boss.life}</span>
          <span class="life-of">of {boss.startingLife} life</span>
        </p>
        <div class="life-bar" aria-hidden="true">
          <div class="life-fill" style={{ width: `${lifeShare * 100}%` }} />
        </div>
        {boss.poison > 0 && <p class="boss-poison">Poisoned: {boss.poison} per round</p>}
      </header>
      <ul class="shields" aria-label="Shields">
        {DAMAGE_TYPES.map((type) => {
          const value = boss.shields?.[type];
          const state = value === undefined ? "none" : value === 0 ? "broken" : "up";
          return (
            <li key={type} class={`shield type-${type} shield-${state}`}>
              <svg viewBox="0 0 40 46" aria-hidden="true">
                <path d="M20 2 L37 8 V22 C37 33 29 40 20 44 C11 40 3 33 3 22 V8 Z" />
              </svg>
              <span class="shield-value">
                {state === "up" ? value : state === "broken" ? "✕" : "–"}
              </span>
              <span class="shield-name">
                {SHIELD_NAME[type]}
                {state === "broken" ? " broken" : state === "none" ? "" : " shield"}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
