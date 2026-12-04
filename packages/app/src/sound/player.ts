/**
 * Plays the game's sounds with the Web Audio API: short effects at set moments, and two looping
 * backgrounds per boss, its place's ambience and its music. Files are fetched and decoded once, then reused.
 *
 * Browsers only allow sound after the player has clicked or pressed a key, so `unlock()` is
 * called on the first click; anything asked for before that is silently skipped.
 */
import type { AttackSoundSet, SoundSet, VoiceSet } from "../assets/packs";
import type { SoundCue, TimedCue } from "./cues";
import { MUSIC_LEVEL_DEFAULT } from "./musicLevel";
import { pickVoiceFile } from "./voice";

/** Loudness per cue, 0–1. Background, clicks and the shield's knock sit under the action. */
const VOLUME: Partial<Record<SoundCue, number>> = {
  ambience: 0.22,
  // At the default music level; the players' slider scales it (see setMusicLevel).
  music: 0.16,
  click: 0.35,
  turnChange: 0.45,
  cardScan: 0.4,
  shieldHit: 0.45,
};
const DEFAULT_VOLUME = 0.8;
/** The cues that loop for the whole fight, side by side. */
const LOOP_CUES = ["ambience", "music"] as const;
type LoopCue = (typeof LOOP_CUES)[number];
/** Seconds for a background to fade in or out. */
const FADE = 1.5;
/** The narrator speaks a moment after the sound effects start, over a quieter background. */
const VOICE_DELAY = 0.45;
const VOICE_VOLUME = 1;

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
  /** The variant each cue played last, so the next one differs. */
  readonly #lastVariant = new Map<SoundCue, string>();
  #voice: VoiceSet = {};
  #attacks: AttackSoundSet = {};
  #speaking: AudioBufferSourceNode | null = null;
  #lastSpoken: string | null = null;
  #enabled: boolean;
  #musicLevel: number;
  #wantAmbience = false;
  #enraged = false;
  readonly #loops = new Map<LoopCue, Loop>();

  constructor(enabled: boolean, musicLevel = MUSIC_LEVEL_DEFAULT) {
    this.#enabled = enabled;
    this.#musicLevel = musicLevel;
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

  /** The current boss's attack card sounds, by card name. */
  setAttackSounds(attacks: AttackSoundSet): void {
    this.#attacks = attacks;
    this.#preload();
  }

  /** The narrator lines of the current boss (general lines plus its own). */
  setVoice(voice: VoiceSet): void {
    this.#voice = voice;
    if (!this.#context) return;
    for (const url of Object.values(voice)) void this.#buffer(url);
  }

  /**
   * Speak the first of these lines that has a file (a random variant for "taunt"); a new line cuts
   * off the one before.
   */
  speak(lines: readonly string[]): void {
    const context = this.#context;
    if (!context || !this.#enabled || context.state !== "running") return;
    const url = pickVoiceFile(this.#voice, lines, Math.random, this.#lastSpoken);
    if (!url) return;
    this.#lastSpoken = url;
    const start = context.currentTime + VOICE_DELAY;
    void this.#buffer(url).then((buffer) => {
      if (!buffer || !this.#master) return;
      this.#speaking?.stop();
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = VOICE_VOLUME;
      source.connect(gain).connect(this.#master);
      source.start(Math.max(context.currentTime, start));
      this.#speaking = source;
      source.onended = () => {
        if (this.#speaking === source) this.#speaking = null;
      };
    });
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
    const context = this.#context;
    if (context && this.#master) {
      this.#master.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.05);
    }
    this.#updateAmbience();
  }

  /** The players' music level, 0 (off) to MUSIC_LEVEL_MAX; a playing track follows at once. */
  setMusicLevel(level: number): void {
    this.#musicLevel = level;
    const loop = this.#loops.get("music");
    if (loop && level > 0 && this.#context) {
      const now = this.#context.currentTime;
      loop.gain.gain.cancelScheduledValues(now);
      loop.gain.gain.setTargetAtTime(this.#loopVolume("music"), now, 0.1);
    }
    this.#updateLoop("music");
  }

  /** An enraged boss changes to its second, fiercer track (when it has one). */
  setEnraged(enraged: boolean): void {
    this.#enraged = enraged;
    this.#updateLoop("music");
  }

  /** Ambience and music on while a fight is running. */
  setAmbience(on: boolean): void {
    this.#wantAmbience = on;
    this.#updateAmbience();
  }

  /** Play the cues of one command, each at its delay. */
  play(cues: readonly TimedCue[]): void {
    const context = this.#context;
    if (!context || !this.#enabled || context.state !== "running") return;
    const start = context.currentTime;
    for (const { cue, at, attack, fallback } of cues) {
      const url =
        (attack !== undefined ? this.#attacks[attack] : undefined) ??
        this.#variant(cue) ??
        (fallback ? this.#variant(fallback) : undefined);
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
    for (const cue of LOOP_CUES) this.#stopLoop(cue);
    void this.#context?.close();
    this.#context = null;
    this.#master = null;
  }

  /** One of the cue's files: at random, but not the one it played last when there are others. */
  #variant(cue: SoundCue): string | undefined {
    const files = this.#sounds[cue] ?? [];
    const last = this.#lastVariant.get(cue);
    const others = files.length > 1 ? files.filter((file) => file !== last) : files;
    const url = others[Math.floor(Math.random() * others.length)];
    if (url) this.#lastVariant.set(cue, url);
    return url;
  }

  #preload(): void {
    if (!this.#context) return;
    const all = [
      ...Object.values(this.#sounds).flat(),
      ...Object.values(this.#voice),
      ...Object.values(this.#attacks),
    ];
    for (const url of all) void this.#buffer(url);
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

  /** Start, keep or stop each background loop to match the current wishes. */
  #updateAmbience(): void {
    for (const cue of LOOP_CUES) this.#updateLoop(cue);
  }

  /** How loud a loop plays: the music follows the players' level, the ambience is fixed. */
  #loopVolume(cue: LoopCue): number {
    const base = VOLUME[cue] ?? 0.2;
    return cue === "music" ? (base * this.#musicLevel) / MUSIC_LEVEL_DEFAULT : base;
  }

  /** The file a loop plays now: the music changes track when the boss is enraged. */
  #loopUrl(cue: LoopCue): string | undefined {
    const enraged = cue === "music" && this.#enraged ? this.#sounds.musicEnraged?.[0] : undefined;
    return enraged ?? this.#sounds[cue]?.[0];
  }

  #updateLoop(cue: LoopCue): void {
    const url = this.#loopUrl(cue);
    const want =
      this.#wantAmbience && this.#enabled && url !== undefined && this.#loopVolume(cue) > 0;
    const playing = this.#loops.get(cue);
    if (playing && (!want || playing.url !== url)) this.#stopLoop(cue);
    if (!want || this.#loops.has(cue) || !url) return;
    const context = this.#context;
    if (!context || !this.#master) return;

    void this.#buffer(url).then((buffer) => {
      // Things may have changed while the file loaded.
      if (!buffer || !this.#master || this.#loops.has(cue)) return;
      if (this.#loopUrl(cue) !== url || !this.#wantAmbience || !this.#enabled) return;
      if (this.#loopVolume(cue) <= 0) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(this.#loopVolume(cue), context.currentTime + FADE);
      source.connect(gain).connect(this.#master);
      source.start();
      this.#loops.set(cue, { url, source, gain });
    });
  }

  #stopLoop(cue: LoopCue): void {
    const loop = this.#loops.get(cue);
    const context = this.#context;
    this.#loops.delete(cue);
    if (!loop || !context) return;
    const now = context.currentTime;
    loop.gain.gain.cancelScheduledValues(now);
    loop.gain.gain.setValueAtTime(loop.gain.gain.value, now);
    loop.gain.gain.linearRampToValueAtTime(0, now + FADE);
    loop.source.stop(now + FADE);
  }
}
