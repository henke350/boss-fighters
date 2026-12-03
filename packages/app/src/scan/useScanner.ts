/**
 * Webcam card scanning: grabs camera frames, decodes them in a worker and reports card ids.
 * A card stays in view for a while, so the same id is reported again only after a pause.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { cardIdFromQr } from "./qr";
import type { ScanReply } from "./qr.worker";

export type ScannerState = "off" | "starting" | "on" | "error";

/** Minimum time before the same card counts again. */
const REPEAT_MS = 3000;
/** Pause between decoded frames. */
const FRAME_GAP_MS = 120;
/** Frames are scaled down to at most this width before decoding. */
const MAX_WIDTH = 1280;
const CAMERA_KEY = "bfc.camera";

function forgetCamera(): void {
  try {
    localStorage.removeItem(CAMERA_KEY);
  } catch {
    // Nothing remembered, nothing to forget.
  }
}

function savedCamera(): string | undefined {
  try {
    return localStorage.getItem(CAMERA_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function useScanner(enabled: boolean, onCard: (cardId: number) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCardRef = useRef(onCard);
  onCardRef.current = onCard;

  const [state, setState] = useState<ScannerState>("off");
  const [error, setError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraIdState] = useState<string | undefined>(savedCamera);
  /** Bumped to start the camera again (Try again, or permission granted later). */
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);

  const setCameraId = (id: string) => {
    setCameraIdState(id);
    try {
      localStorage.setItem(CAMERA_KEY, id);
    } catch {
      // Remembering the camera is a convenience only.
    }
  };

  useEffect(() => {
    if (!enabled) {
      setState("off");
      return;
    }
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    let permission: PermissionStatus | null = null;
    const worker = new Worker(new URL("./qr.worker.ts", import.meta.url), { type: "module" });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const lastSeen = new Map<number, number>();

    const scanNext = () => {
      const video = videoRef.current;
      if (stopped || !video || !context) return;
      if (video.readyState < 2 || video.videoWidth === 0) {
        timer = window.setTimeout(scanNext, FRAME_GAP_MS);
        return;
      }
      const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      worker.postMessage({ image }, [image.data.buffer]);
    };

    worker.onmessage = (message: MessageEvent<ScanReply>) => {
      if (stopped) return;
      const now = performance.now();
      for (const text of message.data.texts) {
        const id = cardIdFromQr(text);
        if (id === null) continue;
        const seen = lastSeen.get(id);
        lastSeen.set(id, now);
        if (seen === undefined || now - seen > REPEAT_MS) onCardRef.current(id);
      }
      timer = window.setTimeout(scanNext, FRAME_GAP_MS);
    };
    worker.onerror = () => {
      setState("error");
      setError("The card reader failed to start.");
    };

    setState("starting");
    setError(null);
    navigator.mediaDevices
      .getUserMedia({
        video: cameraId
          ? { deviceId: { exact: cameraId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then(async (media) => {
        stream = media;
        if (stopped) return;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = media;
        await video.play();
        setState("on");
        setCameras(
          (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"),
        );
        scanNext();
      })
      .catch((reason: unknown) => {
        if (stopped) return;
        console.warn("Camera did not start:", reason);
        const name = reason instanceof DOMException ? reason.name : "";
        if (name === "OverconstrainedError" && cameraId) {
          // The remembered camera is gone (unplugged): forget it and use the default camera.
          forgetCamera();
          setCameraIdState(undefined);
          return;
        }
        setState("error");
        if (name === "NotAllowedError" || name === "SecurityError") {
          setError(
            "The camera is blocked. Allow it with the camera icon in the address bar, and " +
              "scanning starts by itself. Until then, pick cards by hand.",
          );
          // Start as soon as the player allows the camera, without another click.
          void navigator.permissions
            ?.query({ name: "camera" })
            .then((status) => {
              if (stopped) return;
              permission = status;
              status.onchange = () => {
                if (status.state === "granted") retry();
              };
            })
            .catch(() => undefined);
        } else if (name === "NotReadableError" || name === "AbortError") {
          setError(
            "Another app is using the camera, for example Teams or Zoom. Close it, then press " +
              "Try again.",
          );
        } else if (name === "NotFoundError") {
          setError("No camera found. Connect one and press Try again, or pick cards by hand.");
        } else {
          setError(`The camera didn't start (${name || "unknown error"}). Press Try again.`);
        }
      });

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      worker.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      if (permission) permission.onchange = null;
    };
  }, [enabled, cameraId, attempt]);

  return { videoRef, state, error, cameras, cameraId, setCameraId, retry };
}
