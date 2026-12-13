"""Bake the game's coastline rings from the strategy map painter's binary masks."""
import argparse
import json
import struct
import zlib
from pathlib import Path

import cv2
import numpy as np


# Islands below the usual area cutoff can still be visible at native zoom.
# The small Gari island is part of the historical coastline under the Sihwa tidal plant.
# https://www.kwater.or.kr/website/sihwanet/sub02_06.do
ISLAND_PROBES = ((126.60283, 37.47297), (126.6934377, 37.3471997),
                 (126.454616, 35.825526), (126.61261, 37.31354))
SCENARIO_ISLANDS = {'world': (131.86956, 37.24078), 'byeonhan-mini': (128.874, 35.04)}


def contains(contour, point):
    return cv2.pointPolygonTest(contour, point, False) >= 0


def coastline_rings(land, board, graph):
    h, w = land.shape
    factor = 3 if w * h > 4_000_000 else 4
    fine = cv2.resize(land, None, fx=factor, fy=factor, interpolation=cv2.INTER_NEAREST)
    contours, _ = cv2.findContours(fine, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)

    def point_in_fine_pixels(point):
        return tuple(float(axis * factor - .5) for axis in point)

    projection = graph['projection']
    west, east, south, north = (projection[k] for k in ('lon0', 'lon1', 'lat0', 'lat1'))
    islands = ISLAND_PROBES + ((SCENARIO_ISLANDS[board],) if board in SCENARIO_ISLANDS else ())
    island_pixels = [((lon - west) / (east - west) * w, (north - lat) / (north - south) * h)
                     for lon, lat in islands if west < lon < east and south < lat < north]
    protected = [point_in_fine_pixels((x, y)) for x, y in island_pixels if land[int(y), int(x)]]
    towns = [point_in_fine_pixels((x / graph['w'] * w, y / graph['h'] * h))
             for x, y in graph['towns'].values()]

    probes = towns + protected
    rings = []
    for contour in contours:
        left, top, width, height = cv2.boundingRect(contour)
        nearby = [p for p in probes if left - .5 <= p[0] <= left + width - .5
                  and top - .5 <= p[1] <= top + height - .5]
        membership = []
        if nearby:
            # OpenCV traces the centers of the outermost upscaled pixels. Move
            # them to their shared source-pixel edges for subpixel landmarks.
            edges = np.rint((contour + .5) / factor) * factor - .5
            exact = cv2.approxPolyDP(edges.astype(np.float32), 0, True)
            membership = [(p, contains(exact, p)) for p in nearby]
        marked = any(inside and p in protected for p, inside in membership)
        if cv2.contourArea(contour) < 18 * factor**2 and not any(
            inside for _, inside in membership
        ):
            continue

        ring = cv2.approxPolyDP(contour, (.25 if marked else 1.5) * factor, True)
        if any(contains(ring, p) != inside for p, inside in membership):
            # Keep the least detailed edge-based ring that agrees at the probes.
            for tolerance in (1.5, .75, .25, 0):
                ring = cv2.approxPolyDP(exact, tolerance * factor, True)
                if len(ring) >= 3 and all(contains(ring, p) == inside for p, inside in membership):
                    break
        if len(ring) >= 3:
            rings.append(((ring[:, 0] + .5) / factor).tolist())
    return rings


def bake(file, out, graph):
    raw = file.read_bytes()
    magic, w, h, _, _ = struct.unpack('<4s4H', raw[:12])
    if magic != b'HBT1':
        raise ValueError(file)
    pixels = zlib.decompress(raw[12:])[:(w*h+7)//8]
    wet = np.unpackbits(np.frombuffer(pixels, np.uint8), bitorder='little')[:w*h].reshape(h,w)
    rings = coastline_rings(1 - wet, file.stem, graph)
    name = {'gujibong': 'GUJIBONG_LAND', 'tutorial': 'TUTORIAL_LAND', 'seorabeol': 'SEORA_LAND'}.get(file.stem, 'LAND')
    lines = ['// 지도 바탕과 같은 수면에서 뽑은 해안과 섬. tools/bake-relief-land.py',
             "import type { ReliefLand } from './geoframe.ts'", "",
             f"export const {name}: ReliefLand = {{ w: {w}, h: {h}, rings: ["]
    lines += ['  ' + json.dumps(ring, separators=(',', ':')) + ',' for ring in rings]
    (out / (file.stem + '-land.ts')).write_text('\n'.join(lines + ['] }', '']), encoding='utf-8')
    print(file.stem, w, h, len(rings))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('terrain', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('boards', nargs='+')
    parser.add_argument('--graph', type=Path, required=True, help='Game projections and towns from tools/export-road-input.ts')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    graph = json.loads(args.graph.read_bytes())
    for board in args.boards:
        bake(args.terrain / (board + '.terrain'), args.out, graph[board])
