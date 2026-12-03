"""Find MonoBehaviours of game-data classes; report file, size and whether a type tree is present."""
import sys, UnityPy
env = UnityPy.load(sys.argv[1])
want = set(sys.argv[2].split(","))
for obj in env.objects:
    if obj.type.name != "MonoBehaviour":
        continue
    try:
        d = obj.read(check_read=False)
        sc = d.m_Script.read()
    except Exception as e:
        continue
    if sc.m_ClassName in want:
        st = obj.serialized_type
        has_tree = bool(st and st.node)
        print(f"{sc.m_ClassName:20} name={d.m_Name!r:40} file={obj.assets_file.name} size={obj.byte_size} typetree={has_tree}")
