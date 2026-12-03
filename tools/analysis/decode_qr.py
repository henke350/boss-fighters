"""Decode all QR codes in card photos; print id, raw text and position (sorted top->bottom, left->right)."""
import sys, glob, os, base64, struct, cv2, zxingcpp
for p in sorted(glob.glob(os.path.join(sys.argv[1], "*.jpg"))):
    img = cv2.imread(p)
    h, w = img.shape[:2]
    hits = {}
    for r in zxingcpp.read_barcodes(img):
        pts = [r.position.top_left, r.position.top_right, r.position.bottom_right, r.position.bottom_left]
        cx = sum(q.x for q in pts) / 4; cy = sum(q.y for q in pts) / 4
        hits[r.text] = (cx, cy)
    rows = sorted(hits.items(), key=lambda kv: (round(kv[1][1] / (h / 3)), kv[1][0]))
    print(os.path.basename(p), f"{w}x{h}", len(rows), "codes")
    for t, (cx, cy) in rows:
        raw = base64.b64decode(t)
        print(f"   {t!r:12} bytes={raw.hex()} int32le={struct.unpack('<i', raw)[0]:4d}  centre=({cx:.0f},{cy:.0f})")
