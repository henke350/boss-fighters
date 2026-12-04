/**
 * The sticky boss (our rule, see cube.ts in the engine): the die rolled for the last melee card,
 * what is floating inside the cube and for how long, how close the heroes are to shaking it
 * loose, and a hero it has swallowed.
 */
import {
  halfShakeAt,
  lastRoundInside,
  roundDamage,
  shakeAt,
  stickyFaces,
  type BossStickyDefinition,
  type CubeState,
  type GameState,
} from "@bfc/engine";
import { Die, useTumble } from "./Die";

interface Props {
  readonly game: GameState;
  readonly cube: CubeState;
  readonly sticky: BossStickyDefinition;
  /** Painted dice faces 1 to 6, when the asset pack has them. */
  readonly faces?: readonly string[] | undefined;
}

export function CubePanel({ game, cube, sticky, faces }: Props) {
  const tumbling = useTumble(cube.rolls);
  const heroName = (id: string) => game.heroes.find((hero) => hero.id === id)?.name ?? "A hero";
  const cardName = (id: number) => game.cards[id]?.name ?? `Card ${id}`;

  const risk = stickyFaces(sticky, game.boss.enraged);
  const needed = shakeAt(sticky, game.heroes.length);
  const dealt = Math.min(needed, roundDamage(game.heroes));
  const roll = cube.lastRoll;
  // Split in two (our rule): each small cube is shaken on its own, at half the mark.
  const split = game.boss.lastStand?.kind === "split" ? game.boss.lastStand : null;
  const halfMark = halfShakeAt(sticky, game.heroes.length);

  let status: string;
  if (tumbling) status = "Rolling…";
  else if (cube.shaken) status = "Shaken! It can't hold on to anything for the rest of this round.";
  else if (roll?.stuck)
    status = `Rolled ${roll.face}: ${cardName(roll.cardId)} sticks. ${heroName(roll.heroId)} puts it on the cube pile, not the discard pile.`;
  else if (roll) status = `Rolled ${roll.face}: ${cardName(roll.cardId)} comes back out.`;
  else
    status = `Every melee card rolls the die. On ${risk === 1 ? "a 1" : `1 to ${risk}`} it still hits, but stays in the cube.`;

  const inside = cube.swallowed.length;

  return (
    <section class={`arena cube${cube.shaken ? " cube-shaken" : ""}`} aria-label="Inside the cube">
      <Die
        face={roll?.face ?? null}
        serial={cube.rolls}
        broken={roll?.stuck === true && !tumbling && !cube.shaken}
        faces={faces}
      />

      <div class="cube-text">
        <p class="arena-title">
          <span class="arena-label">{split ? "Inside the small cubes" : "Inside the cube"}</span>
          <strong class="arena-name">
            {inside === 0 ? "Nothing" : inside === 1 ? "1 card" : `${inside} cards`}
          </strong>
        </p>
        <p class="cube-status" aria-live="polite">
          {status}
        </p>
        {split &&
          split.halves.map((half, index) =>
            half.life <= 0 ? null : (
              <p class="cube-shake" key={index}>
                <span>
                  {half.shaken
                    ? `Small cube ${index + 1} is shaken: it can't hold on this round`
                    : `Shake small cube ${index + 1} loose: ${Math.min(halfMark, half.damageThisRound)} of ${halfMark} damage this round`}
                </span>
                {!half.shaken && (
                  <progress max={halfMark} value={Math.min(halfMark, half.damageThisRound)} />
                )}
              </p>
            ),
          )}
        {!split && !cube.shaken && (
          <p class="cube-shake">
            <span>
              Shake it loose: {dealt} of {needed} damage this round
            </span>
            <progress max={needed} value={dealt} />
          </p>
        )}
        {cube.engulfed && (
          <p class="cube-engulfed">
            {heroName(cube.engulfed.heroId)} is inside: {cube.engulfed.damage} acid every Attack
            phase. Free them: {cube.engulfed.dealt} of {cube.engulfed.needed} damage.
          </p>
        )}
      </div>

      <div class="cube-jelly" aria-label="Swallowed cards">
        {inside === 0 && !cube.engulfed && <p class="cube-empty">Empty</p>}
        <ul>
          {cube.engulfed && (
            <li class="cube-item cube-hero">
              <strong>{heroName(cube.engulfed.heroId)}</strong>
              <span>swallowed whole</span>
            </li>
          )}
          {cube.swallowed.map((held, index) => {
            const left = lastRoundInside(sticky, held.round) - game.round;
            return (
              <li
                key={`${held.cardId}-${held.heroId}-${index}`}
                class={`cube-item${left <= 0 ? " cube-urgent" : ""}`}
                style={{ "--bob": `${(index % 3) * -0.9}s` }}
              >
                <strong>{cardName(held.cardId)}</strong>
                <span>
                  {heroName(held.heroId)} ·{" "}
                  {held.half !== undefined && `small cube ${held.half + 1} · `}
                  {left <= 0 ? "dissolves after this round" : `dissolves in ${left + 1} rounds`}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
