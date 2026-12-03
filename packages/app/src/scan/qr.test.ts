import { describe, expect, it } from "vitest";
import { cardIdFromQr, qrForCardId } from "./qr";

describe("card QR codes (docs/ANALYSIS.md §3.1)", () => {
  it.each([
    ["SQAAAA==", 73], // Déjà-Vu
    ["WQEAAA==", 345], // Meteor Shower
    ["cQAAAA==", 113], // Mage
  ])("%s is card %i", (text, id) => {
    expect(cardIdFromQr(text)).toBe(id);
    expect(qrForCardId(id)).toBe(text);
  });

  it("accepts plain numbers for homemade cards and trims whitespace", () => {
    expect(cardIdFromQr(" 9101\n")).toBe(9101);
  });

  it("ignores codes that aren't cards", () => {
    expect(cardIdFromQr("https://example.com")).toBeNull();
    expect(cardIdFromQr("AAAAAA==")).toBeNull(); // id 0
    expect(cardIdFromQr("")).toBeNull();
  });
});
