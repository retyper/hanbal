"""Extract river centerlines for five campaign waterways from the Natural Earth 1:10m river layer.
Input: geojson/ne_10m_rivers_lake_centerlines.geojson in nvkelso/natural-earth-vector v5.1.2.
Usage: python tools/import-korean-rivers.py <path to downloaded GeoJSON>
"""
import json
import sys
from pathlib import Path

source = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
lines = {}
korean_reaches = {"Nakdong", "Han", "Namhan", "Yalu", "Tumen"}
songhua_reaches = {"Erdao", "Di’er Songhua"}
for feature in source["features"]:
    name = feature["properties"]["name"]
    if name not in korean_reaches | songhua_reaches:
        continue
    geometry = feature["geometry"]
    reaches = geometry["coordinates"] if geometry["type"] == "MultiLineString" else [geometry["coordinates"]]
    for reach in reaches:
        if name in songhua_reaches or all(124 < lon < 131 and 34 < lat < 44 for lon, lat in reach):
            lines.setdefault(name, []).append(reach)

def join_reaches(reaches, upstream):
    pending = list(reaches)
    head = next(line for line in pending if tuple(line[0]) == upstream)
    pending.remove(head)
    points = list(head)
    while pending:
        for line in pending:
            if points[-1] in (line[0], line[-1]):
                points.extend((line if points[-1] == line[0] else line[::-1])[1:])
                pending.remove(line)
                break
        else:
            raise ValueError("Disconnected reaches in input layer")
    return points

def reach_between(name, first, last):
    matches = [reach for reach in lines[name] if tuple(reach[0]) == first and tuple(reach[-1]) == last]
    if len(matches) != 1:
        raise ValueError(f"Expected one reach for {name} from {first} to {last}, found {len(matches)}")
    return matches[0]


def songhua_course():
    upper_join = (127.376069, 42.56745)
    lake_entry = (126.90504, 43.51081)
    lake_exit = (126.678803, 43.703803)
    next_reach = (126.679698, 43.702582)
    upper = reach_between("Erdao", (128.111095, 42.170722), upper_join)
    middle = reach_between("Di’er Songhua", upper_join, lake_entry)
    lake = reach_between("Di’er Songhua", lake_entry, lake_exit)
    lower = reach_between("Di’er Songhua", next_reach, (124.651296, 45.447943))
    # The lake reach already contains the next reach's first vertex, one
    # point before its own end. Keep the named outlet pair without backtracking.
    if tuple(lake[-2]) != next_reach:
        raise ValueError("Unexpected Natural Earth join at the Fengman Reservoir outlet")
    return upper + middle[1:] + lake[1:-2] + lake[-1:] + lower


courses = {
    "NAKDONG": join_reaches(lines["Nakdong"], (129.056814, 37.042019)),
    "HAN": join_reaches(lines["Namhan"] + lines["Han"], (128.878917, 37.405097)),
    "YALU": join_reaches(lines["Yalu"], (128.090587, 41.917507)),
    "TUMEN": join_reaches(lines["Tumen"], (128.193370, 41.962226)),
    "SONGHUA": songhua_course(),
}
output = ["// Natural Earth, public domain. tools/import-korean-rivers.py, upstream to downstream.", ""]
for name, points in courses.items():
    output.append(f"export const {name}: readonly (readonly [number, number])[] = [")
    for index in range(0, len(points), 5):
        output.append("  " + ", ".join(json.dumps(point) for point in points[index:index+5]) + ",")
    output.extend(["]", ""])
target = Path(__file__).resolve().parents[1] / "src/realm/data/regions/river-centerlines.ts"
target.write_bytes("\r\n".join(output).encode("utf-8"))
