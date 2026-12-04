/**
 * How loud the players want the background music: a level from 0 (off) to 10, remembered between
 * sessions as text. The player turns it into a volume (see player.ts).
 */
export const MUSIC_LEVEL_MAX = 10;
/** Where the slider starts: music clearly there, but under the ambience and the action. */
export const MUSIC_LEVEL_DEFAULT = 5;

/** The level saved last time, or the default when nothing usable was saved. */
export function musicLevelFrom(saved: string | null | undefined): number {
  if (saved === null || saved === undefined || saved.trim() === "") return MUSIC_LEVEL_DEFAULT;
  const level = Number(saved);
  if (!Number.isInteger(level) || level < 0 || level > MUSIC_LEVEL_MAX) return MUSIC_LEVEL_DEFAULT;
  return level;
}
