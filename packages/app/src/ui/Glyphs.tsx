/**
 * Shifting runes in place of a number the players may no longer read (our rule: a veiled boss).
 * They stand still for people who asked for less motion.
 */
import { useEffect, useState } from "preact/hooks";

const RUNES = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ";
/** Milliseconds between changes: slow enough to be calm, fast enough to stay unreadable. */
const SHIFT_EVERY = 450;

export function Glyphs({ count = 2 }: { readonly count?: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTick((now) => now + 1), SHIFT_EVERY);
    return () => clearInterval(timer);
  }, []);
  const runes = Array.from(
    { length: count },
    (_, index) => RUNES[(tick * 7 + index * 11 + ((tick * tick) % 5)) % RUNES.length],
  );
  return (
    <span class="glyphs" role="img" aria-label="unreadable">
      {runes.join("")}
    </span>
  );
}
