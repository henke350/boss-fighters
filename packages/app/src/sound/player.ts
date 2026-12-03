/**
 * Plays the game's sounds with the Web Audio API: short effects at set moments, and one looping
 * background sound per boss. Files are fetched and decoded once, then reused.
 *
 * Browsers only allow sound after the player has clicked or pressed a key, so `unlock()` is
 * called on the first click; anything asked for before that is silently skipped.
 */
import type { SoundSet } from "../assets/packs";
import type { SoundCue, TimedCue } from "./cues";

/** Loudness per cue, 0–1. Background and clicks sit under the action. */
const VOLUME: Partial<Record<SoundCue, number>> = {
  ambience: 0.22,
  click: 0.35,
  turnChange: 0.45,
  cardScan: 0.6,
};
const DEFAULT_VOLUME = 0.8;
/** Seconds for the background to fade in or out. */
const FADE = 1.5;

interface Loop {
  readonly url: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

export class SoundPlayer {
  #context: AudioContext | null = null;
  #master: GainNode | null = null;
  readonly #buffers = new Map<string, Promise<AudioBuffer | null>>();
  #sounds: SoundSet = {};
  #enabled: boolean;
  #wantAmbience = false;
  #loop: Loop | null = null;

  constructor(enabled: boolean) {
    this.#enabled = enabled;
  }

  get enabled(): boolean {
    return this.#enabled;
  }

  /** Call from a click or key press: creates or wakes the audio context. */
  unlock(): void {
    if (!this.#context) {
      this.#context = new AudioContext();
      this.#master = this.#context.createGain();
      this.#master.gain.value = this.#enabled ? 1 : 0;
      this.#master.connect(this.#context.destination);
      this.#preload();
    }
    if (this.#context.state === "suspended") void this.#context.resume();
    this.#updateAmbience();
  }

  /** The sounds of the current boss (general sounds plus its own). */
  setSounds(sounds: SoundSet): void {
    this.#sounds = sounds;
    this.#preload();
    this.#updateAmbience();
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    const context = this.#context;
    if (context && this.#master) {
      this.#master.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.05);
    }
    this.#updateAmbience();
  }

  /** Background sound on while a fight is running. */
  setAmbience(on: boolean): void {
    this.#wantAmbience = on;
    this.#updateAmbience();
  }

  /** Play the cues of one command, each at its delay. */
  play(cues: readonly TimedCue[]): void {
    const context = this.#context;
    if (!context || !this.#enabled || context.state !== "running") return;
    const start = context.currentTime;
    for (const { cue, at } of cues) {
      const url = this.#sounds[cue];
      if (!url) continue;
      void this.#buffer(url).then((buffer) => {
        if (!buffer || !this.#master) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = VOLUME[cue] ?? DEFAULT_VOLUME;
        source.connect(gain).connect(this.#master);
        source.start(Math.max(context.currentTime, start + at / 1000));
      });
    }
  }

  /** Stop everything and close the audio context (e.g. when the app unmounts). */
  dispose(): void {
    this.#stopLoop();
    void this.#context?.close();
    this.#context = null;
    this.#master = null;
  }

  #preload(): void {
    if (!this.#context) return;
    for (const url of Object.values(this.#sounds)) {
      if (url) void this.#buffer(url);
    }
  }

  #buffer(url: string): Promise<AudioBuffer | null> {
    const context = this.#context;
    if (!context) return Promise.resolve(null);
    let buffer = this.#buffers.get(url);
    if (!buffer) {
      buffer = fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => context.decodeAudioData(data))
        .catch((error: unknown) => {
          console.warn(`Could not load sound ${url}`, error);
          return null;
        });
      this.#buffers.set(url, buffer);
    }
    return buffer;
  }

  /** Start, keep or stop the background loop to match the current wishes. */
  #updateAmbience(): void {
    const url = this.#sounds.ambience;
    const want = this.#wantAmbience && this.#enabled && url !== undefined;
    if (this.#loop && (!want || this.#loop.url !== url)) this.#stopLoop();
    if (!want || this.#loop || !url) return;
    const context = this.#context;
    if (!context || !this.#master) return;

    void this.#buffer(url).then((buffer) => {
      // Things may have changed while the file loaded.
      if (!buffer || !this.#master || this.#loop || this.#sounds.ambience !== url) return;
      if (!this.#wantAmbience || !this.#enabled) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(VOLUME.ambience ?? 0.2, context.currentTime + FADE);
      source.connect(gain).connect(this.#master);
      source.start();
      this.#loop = { url, source, gain };
    });
  }

  #stopLoop(): void {
    const loop = this.#loop;
    const context = this.#context;
    this.#loop = null;
    if (!loop || !context) return;
    const now = context.currentTime;
    loop.gain.gain.cancelScheduledValues(now);
    loop.gain.gain.setValueAtTime(loop.gain.gain.value, now);
    loop.gain.gain.linearRampToValueAtTime(0, now + FADE);
    loop.source.stop(now + FADE);
  }
}
