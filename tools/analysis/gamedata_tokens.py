"""Tokenise the decompressed BrvSqDef GameData blob into a readable listing.

The format is a hand-written binary serializer (BraveSquire), not self-describing for primitives.
Recognised tokens:
  'BB' + 16-byte GUID   -> first use of a polymorphic type, assigned the next type index
  'B*' + uint16         -> later use of type index n
  '"' + int32 v + int32 v -> OBJ header (version v, written twice)
  '"'  + int32 n        -> LIST of n items
  0x01 + int32 + UTF-8  -> non-null string
  16 bytes looking like a .NET decimal in memory layout (flags, hi, lo, mid) -> DEC(value)
Everything else is printed as raw hex.

Usage: python gamedata_tokens.py GameData.decompressed.bin [start] [end]
"""
import sys, struct, uuid

def is_text(b):
    try:
        s = b.decode("utf-8")
    except UnicodeDecodeError:
        return False
    return all(c.isprintable() or c in "\n\r\t" for c in s)

def decimal_at(d, i):
    if i + 16 > len(d):
        return None
    flags, hi, lo, mid = struct.unpack_from("<IIII", d, i)
    scale = (flags >> 16) & 0xFF
    if flags & 0x7F00FFFF or scale > 28 or hi or mid or lo > 100000:
        return None
    v = lo / (10 ** scale)
    return -v if flags & 0x80000000 else v

def tokens(d, start=0, end=None, types=None):
    types = types if types is not None else []
    end = end or len(d)
    i, raw = start, []
    def flush():
        if raw:
            yield ("RAW", raw[0][0], " ".join(f"{b:02x}" for _, b in raw))
            raw.clear()
    while i < end:
        b = d[i]
        if b == 0x42 and d[i+1] == 0x42:
            yield from flush(); g = uuid.UUID(bytes_le=d[i+2:i+18]); types.append(str(g).upper())
            yield ("TYPEDEF", i, f"#{len(types)-1} {str(g).upper()}"); i += 18; continue
        if b == 0x42 and d[i+1] == 0x2A:
            yield from flush(); n = struct.unpack_from("<H", d, i+2)[0]
            yield ("TYPE", i, f"#{n} {types[n] if n < len(types) else '?'}"); i += 4; continue
        if b == 0x22 and i + 9 <= end:
            yield from flush(); n, m = struct.unpack_from("<ii", d, i+1)
            if n == m and 0 < n < 100:
                yield ("OBJ", i, f"v{n}"); i += 9; continue
            yield ("LIST", i, n); i += 5; continue
        if b == 0x01 and i + 5 <= end:
            n = struct.unpack_from("<i", d, i+1)[0]
            if 0 <= n < 4000 and i + 5 + n <= end and is_text(d[i+5:i+5+n]):
                yield from flush(); yield ("STR", i, d[i+5:i+5+n].decode()); i += 5 + n; continue
        dec = decimal_at(d, i)
        if dec is not None and struct.unpack_from("<I", d, i+8)[0] != 0:
            # a zero-padded run can match at several byte offsets; the true one is the last valid
            j = i
            while j + 1 < i + 4 and decimal_at(d, j + 1) is not None and struct.unpack_from("<I", d, j+9)[0] != 0:
                j += 1
            for k in range(i, j):
                raw.append((k, d[k]))
            yield from flush(); yield ("DEC", j, decimal_at(d, j)); i = j + 16; continue
        raw.append((i, b)); i += 1
    yield from flush()

if __name__ == "__main__":
    data = open(sys.argv[1], "rb").read()
    s = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    e = int(sys.argv[3]) if len(sys.argv) > 3 else None
    types = []
    # walk from 0 so type indices are known, print only the requested window
    for kind, off, val in tokens(data, 0, e, types):
        if off >= s:
            print(f"{off:7d} {kind:7} {val}")
