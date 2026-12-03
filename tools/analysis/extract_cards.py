"""Extract the card table (QR id -> card) from the decompressed GameData blob.

Card records start with  '"' 09 09  0x01 <len> 'Card_Name_...'  (DeckCard, serializer version 9).
The card id (= the integer encoded in the QR code) sits in the record tail:
    id:int32 | price:byte | 00 00 | 01 00 00 00 | 3 flag bytes
(verified against the 12 QR codes decoded from the card photos).
Card values (attack/support/protection strengths etc.) are .NET decimals inside the record.

Usage: python extract_cards.py GameData.decompressed.bin loca_en.json out.json
"""
import re, struct, json, sys, uuid

REC = re.compile(rb'"\x09\x00\x00\x00\x09\x00\x00\x00\x01(.{4})(Card_Name_)', re.S)
TAIL = re.compile(rb'(.{4})([\x00-\x20])\x00\x00\x01\x00\x00\x00[\x00\x01]{3}', re.S)
DECKLEVEL = re.compile(rb'\x01.{4}(Hero_Name_|Class_Name_|Deck_|CampaignName_|BossName_)', re.S)
STR = re.compile(rb'\x01(.{4})([A-Z][A-Za-z0-9_\-]{3,80})', re.S)

def decimals(rec):
    out = []
    for i in range(len(rec) - 16):
        flags, hi, lo, mid = struct.unpack_from("<IIII", rec, i)
        if rec[i - 9:i - 8] == b'"' and flags & 0x7F00FFFF == 0 and hi == 0 and mid == 0 and ((flags >> 16) & 0xFF) <= 4:
            out.append(lo / 10 ** ((flags >> 16) & 0xFF))
    return out

def main(blob, loca, out_path):
    d = open(blob, "rb").read()
    en = json.load(open(loca, encoding="utf-8"))
    starts = [m.start() for m in REC.finditer(d)]
    cards = []
    for i, s in enumerate(starts):
        e = starts[i + 1] if i + 1 < len(starts) else min(len(d), s + 4000)
        rec = d[s:e]
        cut = DECKLEVEL.search(rec, 20)
        body = rec[:cut.start()] if cut else rec
        ln = struct.unpack_from("<i", rec, 10)[0]
        key = rec[14:14 + ln].decode("utf-8")
        tails = [m for m in TAIL.finditer(body) if 0 < struct.unpack("<i", m.group(1))[0] < 5000]
        cid = struct.unpack("<i", tails[-1].group(1))[0] if tails else None
        price = tails[-1].group(2)[0] if tails else None
        strings = [m.group(2).decode() for m in STR.finditer(body)
                   if struct.unpack("<i", m.group(1))[0] == len(m.group(2))]
        desc = next((s for s in strings if s.startswith("Effect_Description_")), None)
        cards.append(dict(id=cid, key=key, name=en.get(key, key), price=price,
                          values=decimals(body[:tails[-1].start()] if tails else body),
                          description=en.get(desc) if desc else None,
                          keys=[s for s in strings if s != key], offset=s))
    json.dump(cards, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ids = [c["id"] for c in cards if c["id"] is not None]
    print(f"{len(cards)} card records, {len(ids)} with id, {len(set(ids))} unique ids", file=sys.stderr)

if __name__ == "__main__":
    main(*sys.argv[1:4])
