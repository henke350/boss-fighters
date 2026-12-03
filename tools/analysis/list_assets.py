"""List Unity objects in the APK data folder: counts by type, and names of MonoBehaviours/TextAssets/Sprites/AudioClips."""
import sys, collections, UnityPy
env = UnityPy.load(sys.argv[1])
by_type = collections.Counter()
names = collections.defaultdict(list)
for obj in env.objects:
    t = obj.type.name
    by_type[t] += 1
    if t in ("MonoBehaviour", "TextAsset", "AudioClip", "Sprite", "Texture2D", "AnimationClip", "MonoScript", "Font", "VideoClip"):
        try:
            d = obj.read()
            nm = getattr(d, "m_Name", "") or ""
            if t == "MonoScript":
                nm = f"{d.m_Namespace}.{d.m_ClassName} ({d.m_AssemblyName})"
            elif t == "MonoBehaviour":
                try:
                    sc = d.m_Script.read()
                    nm = f"{nm} <{sc.m_ClassName}>"
                except Exception as e:
                    nm = f"{nm} <?>"
            names[t].append(nm)
        except Exception as e:
            names[t].append(f"!err {e}")
print(dict(by_type.most_common()))
for t, lst in names.items():
    print(f"\n=== {t} ({len(lst)})")
    for n in sorted(lst):
        print("  ", n)
