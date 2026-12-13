"""Check the visible waist/hand separation in Haesol's two overhead spear cels."""
import json
import sys
from pathlib import Path

from PIL import Image

REALM = Path(__file__).resolve().parents[2] / "public" / "realm"
# These rectangles enclose the surplus wrist in the empty space behind the belt.
WAIST_GAPS = {38: (113, 167, 132, 178), 39: (97, 172, 112, 183)}

GRIPS = {38: [(160, 126), (194, 140)], 39: [(155, 128), (182, 151)]}

def grip_visible(cel, point):
    x, y = point
    patch = cel.crop((x - 2, y - 2, x + 3, y + 3))
    return sum(a >= 180 and r >= 155 and r - g >= 18 and g - b >= 8
               for r, g, b, a in patch.getdata()) >= 10

def check(realm):
    manifest = json.loads((realm / "omake/motions.json").read_text("utf-8"))
    actor = next(a for a in manifest["actors"] if a["sprite"] == "haesol")
    fails = []
    for cel_id, gap in WAIST_GAPS.items():
        frame = next(f for f in actor["actions"]["skill"] if f["id"] == cel_id)
        x, y, w, h = frame["crop"]
        with Image.open(realm / frame["source"]) as sheet:
            cel = sheet.convert("RGBA").crop((x, y, x + w, y + h))
        if not cel.getbbox():
            raise ValueError("empty overhead spear cel")
        count = cel.crop(gap).getchannel("A").point(lambda a: 255 if a >= 80 else 0).histogram()[255]
        if not all(grip_visible(cel, point) for point in GRIPS[cel_id]):
            fails.append({"id": f"haesol-grips-{cel_id}", "msg": "painted hand missing at the spear grip"})
        elif count:
            fails.append({"id": f"haesol-waist-{cel_id}", "msg": f"{count} opaque pixels in the rear wrist gap"})
    return {"pass": len(WAIST_GAPS) - len(fails), "fails": fails}

if __name__ == "__main__":
    result = check(REALM)
    print(json.dumps(result))
    sys.exit(bool(result["fails"]))

