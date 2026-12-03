import type { CardCatalog, CardDefinition } from "@bfc/engine";
import { useMemo, useState } from "preact/hooks";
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

  return (
    <Dialog title={title} onClose={onClose}>
      <form
        class="picker-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (typedId !== null) pick(typedId);
          else if (matches.length === 1 && matches[0]) pick(matches[0].id);
        }}
      >
        <label>
          Card name or number
          <input
            autoFocus
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            placeholder="e.g. Star Blade or 31"
          />
        </label>
        {typedId !== null && !cards[typedId] && (
          <button type="submit" class="primary">
            Use card {typedId}
          </button>
        )}
      </form>
      <ul class="picker-list">
        {matches.map((card) => {
          const reach = note?.(card);
          const blocked = reach?.blocked ?? false;
          return (
            <li key={card.id}>
              <button type="button" disabled={blocked} onClick={() => pick(card.id)}>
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
