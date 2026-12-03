/**
 * What a card's QR code means.
 *
 * The original cards store Base64 text of 4 bytes: a little-endian 32-bit card id
 * (docs/ANALYSIS.md §3.1, e.g. `SQAAAA==` is card 73). For homemade test cards a plain number
 * such as `9101` is accepted too.
 */
export function cardIdFromQr(text: string): number | null {
  const value = text.trim();
  if (/^\d{1,6}$/.test(value)) {
    const id = Number(value);
    return id > 0 ? id : null;
  }
  if (!/^[A-Za-z0-9+/]{6}==$/.test(value)) return null;

  const bytes = Array.from(atob(value), (char) => char.charCodeAt(0));
  const [b0 = 0, b1 = 0, b2 = 0, b3 = 0] = bytes;
  const id = (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
  return id > 0 && id < 1_000_000 ? id : null;
}

/** The QR text for a card id, in the original format. Useful for printing homemade test cards. */
export function qrForCardId(id: number): string {
  const bytes = [id & 0xff, (id >>> 8) & 0xff, (id >>> 16) & 0xff, (id >>> 24) & 0xff];
  return btoa(String.fromCharCode(...bytes));
}
