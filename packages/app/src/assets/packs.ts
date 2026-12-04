/**
 * Art and sound from asset packs: `asset-packs/<pack>/manifest.json` plus the files it names.
 * The packs are bundled into the app at build time. To change a picture or a sound, replace the
 * file or point the manifest at another one; no code changes needed.
 *
 * manifest.json:
 *   {
 *     "name": "...",
 *     "sounds": { "<cue>": "<file>", ... },                  every boss; a cue may also name
 *                                                             several files, ["<file>", ...]:
 *                                                             the app takes turns between them
 *     "voice": { "<line>": "<file>", ... },                  narrator lines, every boss
 *     "bosses": {
 *       "<boss id>": {
 *         "background": "<file>",
 *         "guards": ["<file>", ...],                         its tentacles, drawn upright
 *         "poses": { "idle": "<file>", "hurt": "...", "enraged": "...", "defeated": "...",
 *                    "flying": "...", "submerged": "...", "burrowed": "..." },
 *         "sounds": { "<cue>": "<file>", ... },              this boss only; wins over the above
 *         "voice": { "<line>": "<file>", ... },               this boss only, e.g. by ability name
 *         "attacks": { "<attack card>": "<file>", ... },      its attack cards' own sounds
 *         "forms": { "<form>": { ...the same entries... } }   what changes when the boss
 *                                                             changes late in the fight
 *                                                             (see stage/form.ts), e.g.
 *                                                             "trueForm" or "tunnels";
 *                                                             the rest stays as above
 *       }
 *     }
 *   }
 *
 * Packs can also sit in an `asset-packs` folder next to BossFight.exe; those load last and win
 * (see platform.ts). Paths are relative to the pack folder. Everything is optional: a boss without an idle pose
 * keeps its code-drawn placeholder, and a cue without a file is silent. Cue names: sound/cues.ts;
 * narrator line names: sound/voice.ts.
 */
import { SOUND_CUES, type SoundCue } from "../sound/cues";

export const POSES = [
  "idle",
  "hurt",
  "enraged",
  "defeated",
  "flying",
  "submerged",
  "burrowed",
] as const;
export type Pose = (typeof POSES)[number];

export interface BossArt {
  readonly background: string | null;
  /** Image URLs by pose. */
  readonly poses: Partial<Record<Pose, string>>;
  /**
   * Pictures of the guards that rise around a sunk boss (Cthulhu's tentacles), each upright
   * with its tip at the top. The scene bends and sways them; with none, they are drawn in code.
   */
  readonly guards: readonly string[];
  /** A picture of one of the boss's small helpers: a hatchling, or one half of a split boss. */
  readonly minion: string | null;
}

/** Sound URLs by cue: one, or several the player takes turns between. Never an empty list. */
export type SoundSet = Partial<Record<SoundCue, readonly string[]>>;

/** How a manifest names a cue's sound: one file, or several variants. */
type SoundFiles = Partial<Record<SoundCue, string | readonly string[]>>;

/** Narrator line URLs by line name (see sound/voice.ts). */
export type VoiceSet = Readonly<Record<string, string>>;

/** Sound URLs by the boss's attack card name, e.g. "Tail Flick". */
export type AttackSoundSet = Readonly<Record<string, string>>;

type FileMap<K extends string> = Partial<Record<K, string>>;

interface Manifest {
  readonly name?: string;
  readonly sounds?: SoundFiles;
  readonly voice?: Record<string, string>;
  /** Painted dice for a dice-rolling boss: faces 1 to 6 in order, and a picture of the pot. */
  readonly dice?: { readonly faces?: readonly string[]; readonly pot?: string };
  readonly bosses?: Record<string, BossEntry & { readonly forms?: Record<string, BossEntry> }>;
}

interface BossEntry {
  readonly background?: string;
  readonly guards?: readonly string[];
  readonly minion?: string;
  readonly poses?: FileMap<Pose>;
  readonly sounds?: SoundFiles;
  readonly voice?: Record<string, string>;
  readonly attacks?: Record<string, string>;
}

/** A boss's manifest entries in one pack: its own, then what its current form changes. */
function entriesOf(manifest: Manifest, bossId: string, form: string | undefined): BossEntry[] {
  const entry = manifest.bosses?.[bossId];
  if (!entry) return [];
  const changed = form === undefined ? undefined : entry.forms?.[form];
  return changed ? [entry, changed] : [entry];
}

/** One pack: its manifest and a way to turn a file it names into a URL. */
export interface PackSource {
  /** Shown in warnings, e.g. `asset-packs/default/`. */
  readonly label: string;
  /** Sort key: packs load in this order and later ones win. */
  readonly order: string;
  readonly manifest: unknown;
  /** URL of a file in the pack, or undefined when it isn't there. */
  readonly url: (file: string) => string | undefined;
}

const manifests: Record<string, unknown> = import.meta.glob(
  "../../../../asset-packs/*/manifest.json",
  { eager: true, import: "default" },
);

const files: Record<string, string> = import.meta.glob(
  "../../../../asset-packs/*/**/*.{png,jpg,jpeg,webp,mp3,ogg,wav}",
  { eager: true, query: "?url", import: "default" },
);

/** Packs bundled into the app at build time. */
const bundled: PackSource[] = Object.entries(manifests).map(([path, manifest]) => {
  const folder = path.slice(0, -"manifest.json".length);
  return {
    label: folder.replace(/^(\.\.\/)+/, ""),
    order: `0 ${folder}`,
    manifest,
    url: (file) => files[folder + file],
  };
});

/** Packs found next to the exe (see platform.ts). They load after the bundled ones, so they win. */
let external: PackSource[] = [];

export function addExternalPacks(packs: readonly PackSource[]): void {
  external = packs.map((pack) => ({ ...pack, order: `1 ${pack.order}` }));
}

const warned = new Set<string>();

/** Packs in load order: a pack whose folder name sorts later wins, so "my-art" beats "default". */
function packs(): { source: PackSource; manifest: Manifest }[] {
  return [...bundled, ...external]
    .sort((a, b) => a.order.localeCompare(b.order))
    .map((source) => ({ source, manifest: source.manifest as Manifest }));
}

/** URL of a file named in a manifest, or undefined (with a warning) when it isn't there. */
function resolve(source: PackSource, file: string | undefined): string | undefined {
  if (!file) return undefined;
  const url = file.includes("..") ? undefined : source.url(file);
  if (!url) reportMissing(source.label + file);
  return url;
}

function resolveAll<K extends string>(
  source: PackSource,
  keys: readonly K[],
  map: FileMap<K> | undefined,
): FileMap<K> {
  const out: FileMap<K> = {};
  for (const key of keys) {
    const url = resolve(source, map?.[key]);
    if (url) out[key] = url;
  }
  return out;
}

/** The files a manifest names for each cue, as URLs; a cue with none of its files is left out. */
function resolveSounds(source: PackSource, map: SoundFiles | undefined): SoundSet {
  const out: SoundSet = {};
  for (const cue of SOUND_CUES) {
    const named = map?.[cue];
    const urls = (typeof named === "string" ? [named] : (named ?? []))
      .map((file) => resolve(source, file))
      .filter((url) => url !== undefined);
    if (urls.length > 0) out[cue] = urls;
  }
  return out;
}

/**
 * Pictures for one boss, or null when no pack describes it. A later pack replaces only what it
 * provides: a pack with just a new background keeps the poses from the packs before it. The
 * same holds for a form of the boss: it replaces only the pictures it names.
 */
export function bossArt(bossId: string, form?: string): BossArt | null {
  let found = null as BossArt | null;
  const all = packs().flatMap(({ source, manifest }) =>
    entriesOf(manifest, bossId, form).map((entry) => ({ source, entry })),
  );
  for (const { source, entry } of all) {
    const guards = (entry.guards ?? [])
      .map((file) => resolve(source, file))
      .filter((url) => url !== undefined);
    found = {
      background: resolve(source, entry.background) ?? found?.background ?? null,
      poses: { ...found?.poses, ...resolveAll(source, POSES, entry.poses) },
      guards: guards.length > 0 ? guards : (found?.guards ?? []),
      minion: resolve(source, entry.minion) ?? found?.minion ?? null,
    };
  }
  return found;
}

/** Painted dice faces, 1 to 6, and a picture of the pot. */
export interface DiceArt {
  readonly faces: readonly string[];
  readonly pot?: string;
}

/**
 * Painted dice from the last pack that has all six faces, or undefined: the app then draws the
 * die itself.
 */
export function diceArt(): DiceArt | undefined {
  let found: DiceArt | undefined;
  for (const { source, manifest } of packs()) {
    const named = manifest.dice?.faces ?? [];
    if (named.length !== 6) continue;
    const faces = named.map((file) => resolve(source, file)).filter((url) => url !== undefined);
    if (faces.length !== 6) continue;
    const pot = resolve(source, manifest.dice?.pot);
    found = pot ? { faces, pot } : { faces };
  }
  return found;
}

/** Sounds for a fight against this boss: every pack's general sounds, then the boss's own. */
export function bossSounds(bossId: string, form?: string): SoundSet {
  const general: SoundSet = {};
  const own: SoundSet = {};
  for (const { source, manifest } of packs()) {
    Object.assign(general, resolveSounds(source, manifest.sounds));
    for (const entry of entriesOf(manifest, bossId, form)) {
      Object.assign(own, resolveSounds(source, entry.sounds));
    }
  }
  return { ...general, ...own };
}

/** Narrator lines for a fight against this boss: every pack's general lines, then the boss's own. */
export function bossVoice(bossId: string, form?: string): VoiceSet {
  const lines: Record<string, string> = {};
  for (const { source, manifest } of packs()) {
    const own = entriesOf(manifest, bossId, form).map((entry) => entry.voice);
    for (const map of [manifest.voice, ...own]) {
      for (const [line, file] of Object.entries(map ?? {})) {
        const url = resolve(source, file);
        if (url) lines[line] = url;
      }
    }
  }
  return lines;
}

/** Sounds for this boss's attack cards, by card name; a later pack replaces only the cards it names. */
export function bossAttackSounds(bossId: string, form?: string): AttackSoundSet {
  const sounds: Record<string, string> = {};
  for (const { source, manifest } of packs()) {
    for (const entry of entriesOf(manifest, bossId, form)) {
      for (const [attack, file] of Object.entries(entry.attacks ?? {})) {
        const url = resolve(source, file);
        if (url) sounds[attack] = url;
      }
    }
  }
  return sounds;
}

/** A manifest names a file that isn't there: say so once, and carry on without it. */
function reportMissing(path: string): void {
  const text = `Asset file not found: ${path}`;
  if (warned.has(text)) return;
  warned.add(text);
  console.warn(text);
}
