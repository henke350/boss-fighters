/** Sound on/off. The choice is remembered (see App). */
interface Props {
  readonly on: boolean;
  readonly onToggle: () => void;
}

export function SoundToggle({ on, onToggle }: Props) {
  return (
    <button type="button" class="quiet sound-toggle" aria-pressed={on} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        {on ? (
          <path
            d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        ) : (
          <path
            d="M16 9l5 6M21 9l-5 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        )}
      </svg>
      <span class="sound-toggle-label">{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
