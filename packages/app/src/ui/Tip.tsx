import type { StatusKind } from "@bfc/engine";
import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import { STATUS_HELP, STATUS_NAME } from "../session/describe";

interface TipProps {
  readonly title: string;
  readonly text: string;
  /** A second line about right now, e.g. "Now: hand limit 2 lower." */
  readonly note?: string;
  /**
   * Whether the keyboard can reach it. Turn off inside a button, where it only shows on hover
   * and is left out of the button's name.
   */
  readonly focusable?: boolean;
  readonly class?: string;
  readonly children: ComponentChildren;
}

/** Help text that appears above a word or token when the mouse or the keyboard is on it. */
export function Tip({ title, text, note, focusable = true, class: extra, children }: TipProps) {
  const id = useId();
  return (
    <span
      class={extra ? `tip ${extra}` : "tip"}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={focusable ? id : undefined}
    >
      {children}
      <span class="tip-box" role="tooltip" id={id} aria-hidden={focusable ? undefined : "true"}>
        <strong class="tip-title">{title}</strong>
        <span>{text}</span>
        {note && <span class="tip-note">{note}</span>}
      </span>
    </span>
  );
}

const cards = (n: number) => `${n} card${n === 1 ? "" : "s"}`;

/** What this many tokens mean for the hero right now. */
function nowText(status: StatusKind, count: number): string {
  switch (status) {
    case "poison":
      return `Now: ${count} health lost in every Status phase.`;
    case "panic":
      return `Now: the next ${count === 1 ? "hand card is" : `${count} hand cards are`} played at random.`;
    case "paralysis":
      return `Now: hand limit ${count} lower.`;
    case "fire":
      return `Now: ${cards(count)} to draw in every Status phase.`;
    case "curse":
      return `Now: ${cards(count)} to turn over.`;
  }
}

interface StatusTipProps {
  readonly status: StatusKind;
  readonly count: number;
  /**
   * "has": tokens on a hero. "incoming": what a planned boss attack will give if it still hits.
   */
  readonly when: "has" | "incoming";
  readonly focusable?: boolean;
  readonly class?: string;
  readonly children: ComponentChildren;
}

/** A status token or status word with its rule as help text. */
export function StatusTip({
  status,
  count,
  when,
  focusable,
  class: extra,
  children,
}: StatusTipProps) {
  const note =
    when === "has"
      ? nowText(status, count)
      : "You only get it if this attack still hits you: not if Protection brings it down to 0.";
  return (
    <Tip
      title={STATUS_NAME[status]}
      text={STATUS_HELP[status]}
      note={note}
      focusable={focusable}
      class={extra}
    >
      {children}
    </Tip>
  );
}
