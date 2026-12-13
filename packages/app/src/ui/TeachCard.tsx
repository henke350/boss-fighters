/**
 * "What does this card do?" Shown the first time the app sees a card. The players copy what is
 * printed on the card; the app remembers it from then on.
 */
import { ContentError, loadCard } from "@bfc/content";
import {
  DAMAGE_TYPES,
  type CardDefinition,
  type CardEffect,
  type DamageType,
  type HeroTarget,
} from "@bfc/engine";
import { useState } from "preact/hooks";
import { Dialog } from "./Dialog";

/**
 * Conditions ("if you have 15 or more health") and bonuses with a kind of effect to pick can't be
 * taught here: use a card file.
 */
type EffectKind = Exclude<
  CardEffect["kind"],
  "ifHealth" | "ifDamage" | "ifShieldBroken" | "boostNext" | "roundBonus" | "repeatNext"
>;

const EFFECT_LABEL: Record<EffectKind, string> = {
  attack: "Attack",
  support: "Support",
  protection: "Protection",
  haste: "Extra action (lightning)",
  heal: "Heal",
  draw: "Draw cards",
  loseHealth: "Lose health",
  poisonBoss: "Poison the boss",
  cureStatus: "Remove status tokens",
  grantAction: "A hero of choice acts right away",
  healByNextAttack: "Your next Attack also heals",
  takeAttack: "Take over another hero's boss attack",
  playTopCard: "Play the top card of the draw pile",
  blockReaction: "Block the boss's next reaction",
  boostNextAttack: "Your next Attack is stronger",
  bossLosesLife: "The boss loses life (past its shields)",
  lowerShield: "Lower a boss shield of choice",
  repeatCard: "Repeat the last card with an Attack",
  note: "Rule text",
};

/** Effects that have no number to fill in. */
const NO_AMOUNT: readonly EffectKind[] = [
  "note",
  "playTopCard",
  "blockReaction",
  "healByNextAttack",
  "takeAttack",
  "repeatCard",
];

interface EffectDraft {
  kind: EffectKind;
  damageType: DamageType;
  amount: number;
  /** Set for a random value: amount–max. */
  max: number | null;
  target: HeroTarget;
  text: string;
}

const newEffect = (): EffectDraft => ({
  kind: "attack",
  damageType: "melee",
  amount: 3,
  max: null,
  target: "self",
  text: "",
});

function toEffect(d: EffectDraft): CardEffect {
  const value = d.max === null ? d.amount : { random: [d.amount, d.max] as const };
  switch (d.kind) {
    case "attack":
    case "support":
      return { kind: d.kind, damageType: d.damageType, amount: value };
    case "protection":
      return { kind: "protection", amount: value };
    case "haste":
      return { kind: "haste", actions: d.amount };
    case "heal":
    case "draw":
      return { kind: d.kind, amount: d.amount, target: d.target };
    case "cureStatus":
      // Your own tokens, or a hero of choice's.
      return d.target === "chosen"
        ? { kind: "cureStatus", amount: d.amount, target: "chosen" }
        : { kind: "cureStatus", amount: d.amount };
    case "grantAction":
      return { kind: "grantAction", actions: d.amount };
    case "loseHealth":
    case "poisonBoss":
    case "boostNextAttack":
    case "bossLosesLife":
    case "lowerShield":
      return { kind: d.kind, amount: d.amount };
    case "playTopCard":
    case "blockReaction":
    case "healByNextAttack":
    case "takeAttack":
    case "repeatCard":
      return { kind: d.kind };
    case "note":
      return { kind: "note", text: d.text.trim() };
  }
}

export interface TeachRequest {
  readonly cardId: number;
  readonly expect: "heroOrClass" | "action";
  readonly nameHint?: string;
}

interface Props extends TeachRequest {
  readonly onSave: (card: CardDefinition) => void;
  readonly onClose: () => void;
}

const num = (e: Event) =>
  Math.max(0, Math.round(Number((e.currentTarget as HTMLInputElement).value)));

export function TeachCard({ cardId, expect, nameHint, onSave, onClose }: Props) {
  const [name, setName] = useState(nameHint ?? "");
  const [heroKind, setHeroKind] = useState<"hero" | "class">("hero");
  const [health, setHealth] = useState(10);
  const [handSize, setHandSize] = useState(3);
  const [effects, setEffects] = useState<EffectDraft[]>([newEffect()]);
  const [actionKind, setActionKind] = useState<"action" | "item">("action");
  /** Uses per hero per fight for an item; 0 = no limit. */
  const [uses, setUses] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  const update = (index: number, change: Partial<EffectDraft>) =>
    setEffects(effects.map((e, i) => (i === index ? { ...e, ...change } : e)));

  const save = (event: Event) => {
    event.preventDefault();
    const draft =
      expect === "heroOrClass"
        ? { id: cardId, name: name.trim(), kind: heroKind, health, handSize }
        : {
            id: cardId,
            name: name.trim(),
            kind: actionKind,
            effects: effects.map(toEffect),
            ...(actionKind === "item" && uses > 0 ? { usesPerHero: uses } : {}),
          };
    try {
      onSave(loadCard(draft, "This card"));
    } catch (error) {
      if (!(error instanceof ContentError)) throw error;
      setProblem(error.message);
    }
  };

  return (
    <Dialog title={`New card: ${nameHint ?? `number ${cardId}`}`} onClose={onClose}>
      <form class="teach" onSubmit={save}>
        <p class="teach-intro">
          The app doesn't know card {cardId} yet. Copy what's printed on it; the app remembers it
          from now on.
        </p>
        <label>
          Name
          <input required value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>

        {expect === "heroOrClass" ? (
          <>
            <fieldset class="choice">
              <legend>Kind of card</legend>
              {(["hero", "class"] as const).map((kind) => (
                <label key={kind}>
                  <input
                    type="radio"
                    name="kind"
                    checked={heroKind === kind}
                    onChange={() => setHeroKind(kind)}
                  />
                  {kind === "hero" ? "Hero" : "Class"}
                </label>
              ))}
            </fieldset>
            <div class="row">
              <label>
                Health (heart)
                <input type="number" min={1} value={health} onInput={(e) => setHealth(num(e))} />
              </label>
              <label>
                Hand size (cards)
                <input
                  type="number"
                  min={0}
                  value={handSize}
                  onInput={(e) => setHandSize(num(e))}
                />
              </label>
            </div>
          </>
        ) : (
          <>
            <fieldset class="choice">
              <legend>Kind of card</legend>
              <label>
                <input
                  type="radio"
                  name="action-kind"
                  checked={actionKind === "action"}
                  onChange={() => setActionKind("action")}
                />
                Hand card
              </label>
              <label>
                <input
                  type="radio"
                  name="action-kind"
                  checked={actionKind === "item"}
                  onChange={() => setActionKind("item")}
                />
                Item (lies next to the device)
              </label>
            </fieldset>
            {actionKind === "item" && (
              <label>
                Uses per hero per fight (0 = no limit)
                <input type="number" min={0} value={uses} onInput={(e) => setUses(num(e))} />
              </label>
            )}
            <fieldset class="effects">
              <legend>Effects, top to bottom</legend>
              {effects.map((effect, i) => (
                <div class="effect" key={i}>
                  <select
                    aria-label={`Effect ${i + 1}`}
                    value={effect.kind}
                    onChange={(e) => update(i, { kind: e.currentTarget.value as EffectKind })}
                  >
                    {Object.entries(EFFECT_LABEL).map(([kind, label]) => (
                      <option key={kind} value={kind}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {(effect.kind === "attack" || effect.kind === "support") && (
                    <select
                      aria-label="Damage type"
                      class={`type-${effect.damageType}`}
                      value={effect.damageType}
                      onChange={(e) =>
                        update(i, { damageType: e.currentTarget.value as DamageType })
                      }
                    >
                      {DAMAGE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  )}
                  {effect.kind === "note" ? (
                    <input
                      aria-label="Rule text"
                      class="grow"
                      value={effect.text}
                      onInput={(e) => update(i, { text: e.currentTarget.value })}
                      placeholder="What the players should do"
                    />
                  ) : NO_AMOUNT.includes(effect.kind) ? null : (
                    <input
                      aria-label={effect.max === null ? "Value" : "Lowest value"}
                      type="number"
                      min={0}
                      value={effect.amount}
                      onInput={(e) => update(i, { amount: num(e) })}
                    />
                  )}
                  {["attack", "support", "protection"].includes(effect.kind) && (
                    <label class="inline">
                      <input
                        type="checkbox"
                        checked={effect.max !== null}
                        onChange={(e) =>
                          update(i, { max: e.currentTarget.checked ? effect.amount + 2 : null })
                        }
                      />
                      random up to
                      {effect.max !== null && (
                        <input
                          aria-label="Highest value"
                          type="number"
                          min={effect.amount}
                          value={effect.max}
                          onInput={(e) => update(i, { max: num(e) })}
                        />
                      )}
                    </label>
                  )}
                  {(effect.kind === "heal" ||
                    effect.kind === "draw" ||
                    effect.kind === "cureStatus") && (
                    <select
                      aria-label="Who"
                      value={effect.target}
                      onChange={(e) => update(i, { target: e.currentTarget.value as HeroTarget })}
                    >
                      <option value="self">this hero</option>
                      <option value="chosen">a hero of choice</option>
                      {effect.kind !== "cureStatus" && <option value="all">all heroes</option>}
                    </select>
                  )}
                  {effects.length > 1 && (
                    <button
                      type="button"
                      class="quiet"
                      aria-label={`Remove effect ${i + 1}`}
                      onClick={() => setEffects(effects.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                class="quiet"
                onClick={() => setEffects([...effects, newEffect()])}
              >
                Add an effect
              </button>
            </fieldset>
          </>
        )}

        {problem && (
          <pre class="problem" role="alert">
            {problem}
          </pre>
        )}
        <div class="dialog-actions">
          <button type="button" class="quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" class="primary">
            Save card
          </button>
        </div>
      </form>
    </Dialog>
  );
}
