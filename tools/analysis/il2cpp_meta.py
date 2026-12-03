"""Minimal IL2CPP global-metadata.dat (v31) reader.

Recovers type names, field names (declaration order, base classes first) and maps the GUID
strings found in each type's custom attributes to that type. Field *types* and method bodies
live in libil2cpp.so, which is not in this APK, so only names/order are recovered.

Usage: python il2cpp_meta.py global-metadata.dat out.json
"""
import struct, re, json, sys

HEADER_SECTIONS = [
    "stringLiteral", "stringLiteralData", "string", "events", "properties", "methods",
    "parameterDefaultValues", "fieldDefaultValues", "fieldAndParameterDefaultValueData",
    "fieldMarshaledSizes", "parameters", "fields", "genericParameters",
    "genericParameterConstraints", "genericContainers", "nestedTypes", "interfaces",
    "vtableMethods", "interfaceOffsets", "typeDefinitions", "images", "assemblies",
    "fieldRefs", "referencedAssemblies", "attributeData", "attributeDataRange",
]
TYPEDEF_SIZE = 88   # verified empirically for this file (v31)
IMAGE_SIZE = 40
GUID_RE = re.compile(rb"[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}")


class Meta:
    def __init__(self, path):
        self.d = d = open(path, "rb").read()
        magic, self.version = struct.unpack_from("<Ii", d, 0)
        assert magic == 0xFAB11BAF, hex(magic)
        self.sec = {n: struct.unpack_from("<ii", d, 8 + i * 8) for i, n in enumerate(HEADER_SECTIONS)}
        self.types = list(self._typedefs())
        self.by_byval = {t["byval"]: t for t in self.types}

    def string(self, idx):
        off = self.sec["string"][0] + idx
        return self.d[off:self.d.index(b"\0", off)].decode("utf-8", "replace")

    def _typedefs(self):
        off, total = self.sec["typeDefinitions"]
        for i in range(total // TYPEDEF_SIZE):
            b = off + i * TYPEDEF_SIZE
            ints = struct.unpack_from("<16i", self.d, b)
            shorts = struct.unpack_from("<8H", self.d, b + 64)
            token = struct.unpack_from("<I", self.d, b + 84)[0]
            yield dict(index=i, name=self.string(ints[0]), ns=self.string(ints[1]), byval=ints[2],
                       declaring=ints[3], parent=ints[4], fieldStart=ints[8],
                       field_count=shorts[2], token=token)

    def full_name(self, t):
        if t["declaring"] >= 0 and t["declaring"] in self.by_byval:
            return self.full_name(self.by_byval[t["declaring"]]) + "/" + t["name"]
        return (t["ns"] + "." if t["ns"] else "") + t["name"]

    def own_fields(self, t):
        off = self.sec["fields"][0]
        if t["fieldStart"] < 0:
            return []
        return [self.string(struct.unpack_from("<i", self.d, off + j * 12)[0])
                for j in range(t["fieldStart"], t["fieldStart"] + t["field_count"])]

    def chain(self, t):
        """Type plus its base classes (most-derived first), as far as metadata can resolve."""
        out = [t]
        while out[-1]["parent"] in self.by_byval:
            out.append(self.by_byval[out[-1]["parent"]])
        return out

    def images(self):
        off, size = self.sec["images"]
        for k in range(size // IMAGE_SIZE):
            v = struct.unpack_from("<iiiIiIiIII", self.d, off + k * IMAGE_SIZE)
            yield dict(name=self.string(v[0]), typeStart=v[2], typeCount=v[3], caStart=v[8], caCount=v[9])

    def attribute_blobs(self):
        off, size = self.sec["attributeDataRange"]
        rng = [struct.unpack_from("<II", self.d, off + k * 8) for k in range(size // 8)]
        data_off, data_size = self.sec["attributeData"]
        for k, (token, start) in enumerate(rng):
            end = rng[k + 1][1] if k + 1 < len(rng) else data_size
            yield token, self.d[data_off + start:data_off + end]


def main(path, out_json):
    m = Meta(path)
    blobs = list(m.attribute_blobs())
    result = {}
    for img in m.images():
        for token, blob in blobs[img["caStart"]:img["caStart"] + img["caCount"]]:
            if token >> 24 != 0x02:          # TypeDef tokens only
                continue
            t = m.types[img["typeStart"] + (token & 0xFFFFFF) - 1]
            for g in GUID_RE.findall(blob):
                chain = m.chain(t)
                result[g.decode().upper()] = dict(
                    type=m.full_name(t), image=img["name"],
                    bases=[m.full_name(c) for c in chain[1:]],
                    fields=[f for c in reversed(chain) for f in m.own_fields(c)])
    json.dump(result, open(out_json, "w"), indent=1)
    print(f"metadata v{m.version}: {len(m.types)} types, {len(result)} GUID-tagged types", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
