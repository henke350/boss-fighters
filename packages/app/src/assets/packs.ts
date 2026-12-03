/**
 * Art and sound from asset packs: `asset-packs/<pack>/manifest.json` plus the files it names.
 * The packs are bundled into the app at build time. To change a picture or a sound, replace the
 * file or point the manifest at another one; no code changes needed.
 *
 * manifest.json:
 *   {
 *     "name": "...",
 *     "sounds": { "<cue>": "<file>", ... },                  every boss
 *     "bosses": {
 *       "<boss id>": {
 *         "background": "<file>",
 *         "poses": { "idle": "<file>", "hurt": "...", "enraged": "...", "defeated": "..." },
 *         "sounds": { "<cue>": "<file>", ... }               this boss only; wins over the above
 *       }
 *     }
 *   }
 *
 * Paths are relative to the pack folder. Everything is optional: a boss without an idle pose
 * keeps its code-drawn placeholder, and a cue without a file is silent. Cue names: sound/cues.ts.
 */
import { SOUND_CUES, type SoundCue } from "../sound/cues";

export const POSES = ["idle", "hurt", "enraged", "defeated"] as const;
export type Pose = (typeof POSES)[number];

export interface BossArt {
  readonly background: string | null;
  /** Image URLs by pose. */
  readonly poses: Partial<Record<Pose, string>>;
}

/** Sound URLs by cue. */
export type SoundSet = Partial<Record<SoundCue, string>>;

type FileMap<K extends string> = Partial<Record<K, string>>;

interface Manifest {
  readonly name?: string;
  readonly sounds?: FileMap<SoundCue>;
  readonly bosses?: Record<
    string,
    {
      readonly background?: string;
      readonly poses?: FileMap<Pose>;
      readonly sounds?: FileMap<SoundCue>;
    }
  >;
}

const manifests: Record<string, unknown> = import.meta.glob(
  "../../../../asset-packs/*/manifest.json",
  { eager: true, import: "default" },
);

const files: Record<string, string> = import.meta.glob(
  "../../../../asset-packs/*/**/*.{png,jpg,jpeg,webp,mp3,ogg,wav}",
  { eager: true, query: "?url", import: "default" },
);

const warned = new Set<string>();

/** Packs in load order: a pack whose folder name sorts later wins, so "my-art" beats "default". */
function packs(): { folder: string; manifest: Manifest }[] {
  return Object.entries(manifests)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, manifest]) => ({
      folder: path.slice(0, -"manifest.json".length),
      manifest: manifest as Manifest,
    }));
}

/** URL of a file named in a manifest, or undefined (with a warning) when it isn't there. */
function resolve(folder: string, file: string | undefined): string | undefined {
  if (!file) return undefined;
  const url = files[folder + file];
  if (!url) reportMissing(folder + file);
  return url;
}

function resolveAll<K extends string>(
  folder: string,
  keys: readonly K[],
  map: FileMap<K> | undefined,
): FileMap<K> {
  const out: FileMap<K> = {};
  for (const key of keys) {
    const url = resolve(folder, map?.[key]);
    if (url) out[key] = url;
  }
  return out;
}

/** Pictures for one boss, or null when no pack describes it. */
export function bossArt(bossId: string): BossArt | null {
  let found: BossArt | null = null;
  for (const { folder, manifest } of packs()) {
    const entry = manifest.bosses?.[bossId];
    if (!entry) continue;
    found = {
      background: resolve(folder, entry.background) ?? null,
      poses: resolveAll(folder, POSES, entry.poses),
    };
  }
  return found;
}

/** Sounds for a fight against this boss: every pack's general sounds, then the boss's own. */
export function bossSounds(bossId: string): SoundSet {
  const general: SoundSet = {};
  const own: SoundSet = {};
  for (const { folder, manifest } of packs()) {
    Object.assign(general, resolveAll(folder, SOUND_CUES, manifest.sounds));
    Object.assign(own, resolveAll(folder, SOUND_CUES, manifest.bosses?.[bossId]?.sounds));
  }
  return { ...general, ...own };
}

/** A manifest names a file that isn't there: say so once, and carry on without it. */
function reportMissing(path: string): void {
  const text = `Asset file not found: ${path.replace(/^(\.\.\/)+/, "")}`;
  if (warned.has(text)) return;
  warned.add(text);
  console.warn(text);
}
