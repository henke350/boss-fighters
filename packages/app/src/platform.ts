/**
 * Differences between running in a browser (`npm run dev`) and as the Windows exe (Tauri).
 *
 * In the exe, card files live in a `cards` folder next to the exe (see src-tauri/src/main.rs),
 * so they can be edited on the USB stick without rebuilding. The same goes for art and sound in an
 * `asset-packs` folder.
 */
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import type { PackSource } from "./assets/packs";

export interface ExternalCards {
  /** Parsed card-set files, keyed by a path for messages (e.g. `cards/my.cards.json`). */
  readonly files: Record<string, unknown>;
  readonly names: Record<number, string>;
  readonly problems: readonly string[];
}

interface CardFile {
  readonly name: string;
  readonly text: string | null;
}

const NO_CARDS: ExternalCards = { files: {}, names: {}, problems: [] };

export const runsAsExe = isTauri();

/** The card files next to the exe; nothing in the browser. */
export async function loadExeCards(): Promise<ExternalCards> {
  if (!runsAsExe) return NO_CARDS;
  let list: CardFile[];
  try {
    list = await invoke<CardFile[]>("read_card_files");
  } catch (error) {
    return { ...NO_CARDS, problems: [`The cards folder couldn't be read: ${String(error)}`] };
  }

  const files: Record<string, unknown> = {};
  const names: Record<number, string> = {};
  const problems: string[] = [];
  for (const { name, text } of list) {
    const path = `cards/${name}`;
    if (text === null) {
      problems.push(`${path} couldn't be read.`);
      continue;
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch (error) {
      problems.push(`${path} is not valid JSON: ${(error as Error).message}`);
      continue;
    }
    if (name === "card-names.json") Object.assign(names, json);
    else if (name.endsWith(".cards.json")) files[path] = json;
  }
  return { files, names, problems };
}

/**
 * Save taught cards. The exe writes `cards/taught.cards.json` next to itself and returns where;
 * the browser downloads the file instead and returns null.
 */
export async function saveCardsFile(json: string): Promise<string | null> {
  if (runsAsExe) return invoke<string>("save_taught_cards", { text: json });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = "taught.cards.json";
  link.click();
  URL.revokeObjectURL(link.href);
  return null;
}

interface PackFolder {
  /** Full path of the pack folder. */
  readonly folder: string;
  readonly name: string;
  readonly manifest: string | null;
  /** Every file in the folder, relative with `/`, e.g. `bosses/golem/idle.png`. */
  readonly files: readonly string[];
}

/**
 * Asset packs in `asset-packs/<pack>/` next to the exe; nothing in the browser. A pack without a
 * readable manifest.json is skipped with a warning.
 */
export async function loadExePacks(): Promise<PackSource[]> {
  if (!runsAsExe) return [];
  let folders: PackFolder[];
  try {
    folders = await invoke<PackFolder[]>("read_asset_packs");
  } catch (error) {
    console.warn(`The asset-packs folder couldn't be read: ${String(error)}`);
    return [];
  }

  const packs: PackSource[] = [];
  for (const { folder, name, manifest, files } of folders) {
    const label = `asset-packs/${name}/`;
    let parsed: unknown;
    try {
      parsed = JSON.parse(manifest ?? "");
    } catch {
      console.warn(`${label}manifest.json is missing or not valid JSON; pack skipped.`);
      continue;
    }
    const present = new Set(files);
    packs.push({
      label,
      order: name,
      manifest: parsed,
      url: (file) =>
        present.has(file) ? convertFileSrc(`${folder}\\${file.replaceAll("/", "\\")}`) : undefined,
    });
  }
  return packs;
}
