import type { CardCatalog, CardDefinition } from "@bfc/engine";
import { useMemo, useRef, useState } from "preact/hooks";
import { Dialog } from "./Dialog";
import { effectSummary } from "./effects";

export type CardKind = CardDefinition["kind"];

interface Props {
  readonly title: string;
  readonly kinds: readonly CardKind[];
  readonly cards: CardCatalog;
  readonly onPick: (cardId: number) => void;
  readonly onClose: () => void;
  /** Cards that can't be played right now (melee while the boss flies); shown greyed out. */
  /** Where a card would land right now; blocked cards can't be picked (flying, diving). */
  readonly note?: (card: CardDefinition) => { text: string; blocked: boolean } | undefined;
}

/** The card's damage type (its first Attack or Support), for the type colour; undefined if none. */
function damageType(card: CardDefinition): string | undefined {
  if (card.kind !== "action" && card.kind !== "item") return undefined;
  for (const effect of card.effects) {
    if (effect.kind === "attack" || effect.kind === "support") return effect.damageType;
  }
  return undefined;
}

/** Move keyboard focus through the cards that can be picked: +1 down, -1 up. */
function moveFocus(list: HTMLElement | null, from: Element | null, step: 1 | -1): boolean {
  const buttons = [...(list?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
  if (buttons.length === 0) return false;
  const at = buttons.indexOf(from as HTMLButtonElement);
  const next = at === -1 ? (step === 1 ? 0 : buttons.length - 1) : at + step;
  const target = buttons[next];
  if (!target) return false;
  target.focus();
  return true;
}

function summary(card: CardDefinition): string {
  if (card.kind === "action") return card.effects.map(effectSummary).join(", ");
  if (card.kind === "item") return `Item: ${card.effects.map(effectSummary).join(", ")}`;
  return `${card.kind === "hero" ? "Hero" : "Class"}: ${card.health} health, hand ${card.handSize}`;
}

/** Choose a card by hand: search by name, or type the number of any card. */
export function CardPicker({ title, kinds, cards, onPick, onClose, note }: Props) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const typedId = /^\d+$/.test(q) ? Number(q) : null;

  const matches = useMemo(
    () =>
      Object.values(cards)
        .filter((card) => kinds.includes(card.kind))
        .filter((card) => !q || card.name.toLowerCase().includes(q) || String(card.id) === q)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [cards, kinds, q],
  );

  const pick = (id: number) => {
    onPick(id);
    onClose();
  };

  // Keyboard: ↓ from the search goes into the list, ↑/↓ move through it, ↑ from the top comes back.
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog title={title} onClose={onClose}>
      <form
        class="picker-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (typedId !== null) pick(typedId);
          else if (matches.length === 1 && matches[0]) pick(matches[0].id);
          // Several matches: Enter goes to the first, a second Enter picks it.
          else moveFocus(listRef.current, null, 1);
        }}
      >
        <label>
          Card name or number
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && moveFocus(listRef.current, null, 1)) e.preventDefault();
            }}
            placeholder="e.g. Star Blade or 31"
            aria-describedby="picker-keys"
          />
        </label>
        <span id="picker-keys" class="picker-keys">
          ↑ ↓ to move through the cards, Enter to pick
        </span>
        {typedId !== null && !cards[typedId] && (
          <button type="submit" class="primary">
            Use card {typedId}
          </button>
        )}
      </form>
      <ul
        class="picker-list"
        ref={listRef}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const step = e.key === "ArrowDown" ? 1 : -1;
          if (!moveFocus(listRef.current, document.activeElement, step) && step === -1) {
            inputRef.current?.focus();
          }
        }}
      >
        {matches.map((card) => {
          const reach = note?.(card);
          const blocked = reach?.blocked ?? false;
          const type = damageType(card);
          return (
            <li key={card.id}>
              <button
                type="button"
                class={type ? `picker-typed type-${type}` : undefined}
                disabled={blocked}
                onClick={() => pick(card.id)}
              >
                <span class="picker-name">{card.name}</span>
                <span class="picker-detail">
                  {summary(card)} · {card.id}
                  {reach && (
                    <span class={blocked ? "picker-blocked" : "picker-guard"}> · {reach.text}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
        {matches.length === 0 && (
          <li class="picker-empty">
            No known card matches. Type the number printed under the QR code to add a new card.
          </li>
        )}
      </ul>
    </Dialog>
  );
}
