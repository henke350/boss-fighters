/**
 * Generate the game's sound effects and music with ElevenLabs and save them as files
 * (npm run sounds).
 *
 * This runs on your own PC, once. The game only plays the saved files; it never calls ElevenLabs
 * and never sees the API key. Prompts, durations and file names come from docs/SOUND-PROMPTS.md
 * (the tables there are the single source), and files go to asset-packs/default/sounds/.
 *
 *   npm run sounds -- --dry-run            list what would be generated, spend nothing
 *   npm run sounds -- hit-melee card-scan  generate only these
 *   npm run sounds                         generate every sound that has no file yet
 *   npm run sounds -- --force hit-melee    generate again, replacing the file
 *
 * The key is read from ELEVENLABS_API_KEY, which `elevenlabs onboard init` wrote to .env.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const PROMPTS_FILE = join(ROOT, "docs", "SOUND-PROMPTS.md");
const OUT_DIR = join(ROOT, "asset-packs", "default", "sounds");
/** SFX v3 follows multi-part prompts more closely (ElevenLabs sound-effects skill). */
const MODEL_ID = "eleven_text_to_sound_v3";
/** 0–1; how closely the sound follows the text. The doc recommends 50–60 %. */
const PROMPT_INFLUENCE = 0.55;
/** The API accepts 0.5–30 seconds. */
const MIN_SECONDS = 0.5;
const MAX_SECONDS = 30;
/** Music comes from the music API instead (docs: POST /v1/music), which accepts 3–600 seconds. */
const MUSIC_MODEL_ID = "music_v2_5";
const MUSIC_MIN_SECONDS = 3;
const MUSIC_MAX_SECONDS = 600;

export interface SoundSpec {
  readonly file: string;
  readonly seconds: number;
  readonly loop: boolean;
  /** A music track (duration column says "music"): made by the music API, without voices. */
  readonly music: boolean;
  readonly prompt: string;
}

/** Read the shared style line and every sound row from the prompts document. */
export function parsePrompts(markdown: string): { style: string; sounds: SoundSpec[] } {
  const lines = markdown.split(/\r?\n/);
  const styleStart = lines.findIndex((l) => l.startsWith("## Shared style"));
  const style =
    lines
      .slice(styleStart + 1)
      .find((l) => l.startsWith("> "))
      ?.slice(2)
      .trim() ?? "";

  const sounds: SoundSpec[] = [];
  const row = /^\|\s*`([\w-]+\.mp3)`\s*\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*$/;
  for (const line of lines) {
    const match = row.exec(line);
    if (!match) continue;
    const [, file = "", duration = "", prompt = ""] = match;
    const seconds = Number.parseFloat(duration);
    if (!Number.isFinite(seconds))
      throw new Error(`${file}: duration "${duration}" isn't a number`);
    const music = /music/i.test(duration);
    const [min, max] = music ? [MUSIC_MIN_SECONDS, MUSIC_MAX_SECONDS] : [MIN_SECONDS, MAX_SECONDS];
    if (seconds < min || seconds > max) {
      throw new Error(`${file}: duration must be ${min}–${max} s, not ${seconds}`);
    }
    sounds.push({ file, seconds, loop: /loop/i.test(duration), music, prompt });
  }
  return { style, sounds };
}

/**
 * The text sent for one sound: the prompt plus the shared style line. A prompt that already says
 * "no music" carries its own style and is sent as written: the shared line's "punchy, dry" pulls
 * every sound toward the same short thud, which the weapon and spell hits must not share.
 */
export function fullPrompt(prompt: string, style: string): string {
  return style && !/no music/i.test(prompt) ? `${prompt} ${style}` : prompt;
}

/** The SDK returns a web stream or a Node stream depending on the runtime; read either. */
export async function readAll(audio: unknown): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  if (audio && typeof (audio as ReadableStream).getReader === "function") {
    const reader = (audio as ReadableStream<Uint8Array>).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) chunks.push(r.value);
  } else {
    for await (const chunk of audio as AsyncIterable<Uint8Array>) chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const wanted = args.filter((a) => !a.startsWith("--")).map((a) => a.replace(/\.mp3$/, ""));

  const { style, sounds } = parsePrompts(readFileSync(PROMPTS_FILE, "utf8"));
  const unknown = wanted.filter((w) => !sounds.some((s) => s.file === `${w}.mp3`));
  if (unknown.length > 0) {
    throw new Error(`Not in docs/SOUND-PROMPTS.md: ${unknown.join(", ")}`);
  }
  const chosen = sounds.filter(
    (s) =>
      (wanted.length === 0 || wanted.includes(s.file.replace(/\.mp3$/, ""))) &&
      (force || !existsSync(join(OUT_DIR, s.file))),
  );

  if (chosen.length === 0) {
    console.log("Nothing to generate: every chosen sound already has a file (use --force).");
    return;
  }
  const total = chosen.reduce((sum, s) => sum + s.seconds, 0);
  console.log(`${chosen.length} sound(s), ${total.toFixed(1)} s of audio in total:`);
  for (const s of chosen) {
    const kind = s.music ? ", music" : s.loop ? ", looping" : "";
    console.log(`  ${s.file.padEnd(20)} ${s.seconds} s${kind}`);
  }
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

  for (const s of chosen) {
    try {
      // A music prompt is sent as written: the shared style line is about sound effects.
      const audio = s.music
        ? await client.music.compose({
            prompt: s.prompt,
            musicLengthMs: Math.round(s.seconds * 1000),
            modelId: MUSIC_MODEL_ID,
            forceInstrumental: true,
            outputFormat: "mp3_44100_128",
          })
        : await client.textToSoundEffects.convert({
            text: fullPrompt(s.prompt, style),
            modelId: MODEL_ID,
            durationSeconds: s.seconds,
            promptInfluence: PROMPT_INFLUENCE,
            loop: s.loop,
          });
      const bytes = await readAll(audio);
      writeFileSync(join(OUT_DIR, s.file), bytes);
      console.log(`✓ ${s.file} (${Math.round(bytes.length / 1024)} KB)`);
    } catch (error) {
      // Stop at the first failure (e.g. out of credits), keeping the files made so far.
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${s.file} failed: ${message}`, { cause: error });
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
