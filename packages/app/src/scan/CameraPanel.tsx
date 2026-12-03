import { useScanner } from "./useScanner";

interface Props {
  readonly enabled: boolean;
  readonly onToggle: (enabled: boolean) => void;
  readonly onCard: (cardId: number) => void;
  /** Name of the most recently recognised card, shown briefly. */
  readonly lastCard: string | null;
}

export function CameraPanel({ enabled, onToggle, onCard, lastCard }: Props) {
  const scanner = useScanner(enabled, onCard);

  return (
    <section class="camera" aria-label="Card scanner">
      <div class={`camera-view camera-${scanner.state}`}>
        <video ref={scanner.videoRef} muted playsInline aria-hidden="true" />
        {scanner.state === "off" && (
          <p class="camera-hint">Hold a card's QR code up to the camera to scan it.</p>
        )}
        {scanner.state === "starting" && <p class="camera-hint">Starting the camera…</p>}
        {scanner.state === "error" && <p class="camera-hint">{scanner.error}</p>}
        {lastCard && scanner.state === "on" && (
          <p class="camera-flash" role="status">
            {lastCard}
          </p>
        )}
      </div>
      <div class="camera-controls">
        {scanner.state === "error" && (
          <button type="button" class="primary" onClick={scanner.retry}>
            Try again
          </button>
        )}
        <button type="button" class="quiet" onClick={() => onToggle(!enabled)}>
          {enabled ? "Turn camera off" : "Turn camera on"}
        </button>
        {enabled && scanner.cameras.length > 1 && (
          <select
            aria-label="Camera"
            value={scanner.cameraId}
            onChange={(e) => scanner.setCameraId(e.currentTarget.value)}
          >
            {scanner.cameras.map((camera, i) => (
              <option key={camera.deviceId} value={camera.deviceId}>
                {camera.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>
    </section>
  );
}
