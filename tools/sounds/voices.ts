/**
 * Generate the spoken lines (the narrator, and bosses who speak for themselves) with ElevenLabs
 * and save them as files (npm run voices).
 *
 * This runs on your own PC, once. The game only plays the saved files; it never calls ElevenLabs
 * and never sees the API key. Texts and file names come from docs/VOICE-LINES.md (the table there
 * is the single source), and files go to asset-packs/default/voice/.
 *
 *   npm run voices -- --dry-run                 list what would be generated, spend nothing
 *   npm run voices -- starnose-dig-down         generate only these
 *   npm run voices                              generate every line that has no file yet
 *   npm run voices -- --force starnose-dig-down generate again, replacing the file
 *
 * The key is read from ELEVENLABS_API_KEY, which `elevenlabs onboard init` wrote to .env.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readAll } from "./generate";

const ROOT = join(import.meta.dirname, "..", "..");
const LINES_FILE = join(ROOT, "docs", "VOICE-LINES.md");
const OUT_DIR = join(ROOT, "asset-packs", "default", "voice");
const MODEL_ID = "eleven_v4";
const SIMILARITY_BOOST = 0.75;

/**
 * Premade ElevenLabs voices every plan can use, by the name the Voice column gives. Stability a
 * little below the middle gives some drama and still sounds steady from line to line.
 */
export const VOICES: Readonly<Record<string, { readonly id: string; readonly stability: number }>> =
  {
    /** The narrator: a warm, deep storyteller. */
    George: { id: "JBFqnCBsd6RMkjVDRZzb", stability: 0.45 },
    /** The Succubus: "Velvety Actress", British and confident; looser for more play. */
    Lily: { id: "pFZP5JQG7iQjIQuC4Bku", stability: 0.35 },
    /** The Training Golem: "Dominant, Firm", slow and blunt. */
    Adam: { id: "pNInz6obpgDQGcFmaJgB", stability: 0.5 },
    /** Cthulhu: "Deep, Resonant", an ancient voice from below. */
    Brian: { id: "nPczCjzI2devNBz1zQrb", stability: 0.4 },
    /** The Ash Wyvern: "Fierce Warrior", rough and loud. */
    Harry: { id: "SOYHLrjzK2X1ezoPC6cr", stability: 0.3 },
    /** Old Starnose: "Wise, Mature", a cranky old mole. */
    Bill: { id: "pqHfZKP75CvOlQylNhV4", stability: 0.35 },
    /** The Gambler Djinn: "Husky Trickster", smug and showy. */
    Callum: { id: "N2lVS1w4EtoT3dr4eOWO", stability: 0.35 },
    /** The Glutton Cube: deep and slow, a few hungry words at a time. */
    Daniel: { id: "onwK4e9ZLuTAKqWW03F9", stability: 0.3 },
    /** The Succubus's true form: a colder, darker voice once the mask is off. */
    Charlotte: { id: "XB0fDUnXU5powFXDhCwa", stability: 0.3 },
  };
/** Used when a line's Voice column is empty. */
const NARRATOR = "George";

export interface VoiceLine {
  readonly file: string;
  /** The boss's name, or "every boss". */
  readonly boss: string;
  /** The line's name in the manifest, e.g. "Dig Down" or "arena:Fog". */
  readonly line: string;
  readonly text: string;
  /** A name from VOICES. */
  readonly voice: string;
}

/** Read every line from the table in the voice lines document. */
export function parseLines(markdown: string): VoiceLine[] {
  const row =
    /^\|\s*`([\w-]+\.mp3)`\s*\|\s*([^|]+?)\s*\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|(?:\s*([^|]*?)\s*\|)?\s*$/;
  const lines: VoiceLine[] = [];
  for (const text of markdown.split(/\r?\n/)) {
    const match = row.exec(text);
    if (!match) continue;
    const [, file = "", boss = "", line = "", spoken = "", voice = ""] = match;
    lines.push({ file, boss, line, text: spoken, voice: voice || NARRATOR });
  }
  return lines;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const wanted = args.filter((a) => !a.startsWith("--")).map((a) => a.replace(/\.mp3$/, ""));

  const lines = parseLines(readFileSync(LINES_FILE, "utf8"));
  const unknown = wanted.filter((w) => !lines.some((l) => l.file === `${w}.mp3`));
  if (unknown.length > 0) throw new Error(`Not in docs/VOICE-LINES.md: ${unknown.join(", ")}`);
  const noVoice = lines.filter((l) => !VOICES[l.voice]);
  if (noVoice.length > 0) {
    throw new Error(`Unknown voice: ${noVoice.map((l) => `${l.file} (${l.voice})`).join(", ")}`);
  }
  const chosen = lines.filter(
    (l) =>
      (wanted.length === 0 || wanted.includes(l.file.replace(/\.mp3$/, ""))) &&
      (force || !existsSync(join(OUT_DIR, l.file))),
  );

  if (chosen.length === 0) {
    console.log("Nothing to generate: every chosen line already has a file (use --force).");
    return;
  }
  const characters = chosen.reduce((sum, l) => sum + l.text.length, 0);
  console.log(`${chosen.length} line(s), ${characters} characters in total:`);
  for (const l of chosen) console.log(`  ${l.file.padEnd(28)} ${l.voice.padEnd(7)} ${l.text}`);
  if (dryRun) return;

  if (existsSync(join(ROOT, ".env"))) process.loadEnvFile(join(ROOT, ".env"));
  if (!process.env.ELEVENLABS_API_KEY) {
    throw new Error(
      "ELEVENLABS_API_KEY is not set. Run: npx -y @elevenlabs/cli@latest onboard init",
    );
  }
  // Loaded only here, so --dry-run and the tests work without the SDK.
  const { ElevenLabsClient } = await import("@elevenlabs/elevenlabs-js");
  const client = new ElevenLabsClient();
  mkdirSync(OUT_DIR, { recursive: true });

  for (const l of chosen) {
    try {
      const voice = VOICES[l.voice] ?? VOICES[NARRATOR];
      if (!voice) throw new Error(`Unknown voice ${l.voice}`);
      const audio = await client.textToSpeech.convert(voice.id, {
        text: l.text,
        modelId: MODEL_ID,
        voiceSettings: { stability: voice.stability, similarityBoost: SIMILARITY_BOOST },
      });
      const bytes = await readAll(audio);
      writeFileSync(join(OUT_DIR, l.file), bytes);
      console.log(`✓ ${l.file} (${Math.round(bytes.length / 1024)} KB)`);
    } catch (error) {
      // Stop at the first failure (e.g. out of credits), keeping the files made so far.
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${l.file} failed: ${message}`, { cause: error });
    }
  }
  console.log(`Saved to ${OUT_DIR}`);
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
