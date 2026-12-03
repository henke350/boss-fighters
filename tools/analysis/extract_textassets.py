"""Extract all TextAssets from the Unity data folder to an output folder."""
import sys, os, UnityPy
env = UnityPy.load(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for obj in env.objects:
    if obj.type.name == "TextAsset":
        d = obj.read()
        raw = d.m_Script.encode("utf-8", "surrogateescape") if isinstance(d.m_Script, str) else bytes(d.m_Script)
        path = os.path.join(out, d.m_Name.replace(" ", "_") + ".bin")
        open(path, "wb").write(raw)
        print(d.m_Name, len(raw), raw[:80])
