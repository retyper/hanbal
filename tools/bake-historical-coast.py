"""Extract the coastal water polygons of the 1910-05-10 NIKH reconstruction.

Input: the GeoPackage in the 1910–1945 GIS download at
https://hgis.history.go.kr/pro_g1/dataset.do (Korea Open Government License Type 1).
Run only when updating the historical source, with Shapely 2 installed.
"""
import argparse
import json
import sqlite3
from pathlib import Path

from shapely import from_wkb
from shapely.geometry import box, Point
from shapely.ops import unary_union

# The masks cover named estuaries and ports where the modern coastline includes reclamation.
# Bounds only select source features. The shoreline inside them is the surveyed geometry.
BAYS = {
    "gyeonggi-bay": (126.18, 36.91, 127.07, 37.68),
    "cheonsu-bay": (126.20, 36.37, 126.59, 36.83),
    "geum-saemangeum": (126.42, 35.63, 126.88, 36.16),
    "yeongsan-estuary": (126.30, 34.67, 126.65, 34.90),
    "gwangyang-bay": (127.58, 34.85, 127.86, 35.02),
    "nakdong-estuary": (128.71, 34.98, 129.02, 35.24),
}
DATE = '19100510'


def polygons(geometry):
    if geometry.geom_type == 'Polygon':
        yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from polygons(part)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('geopackage', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    with sqlite3.connect(args.geopackage.resolve().as_uri() + '?mode=ro', uri=True) as db:
        srid, = db.execute("SELECT srs_id FROM gpkg_geometry_columns WHERE table_name='행정구역_GIS_폴리곤'").fetchone()
        if srid != 4326:
            raise ValueError('Expected longitude and latitude in WGS84')
        def parts_at(date):
            rows = db.execute('SELECT geom FROM 행정구역_GIS_폴리곤 WHERE lv=1 AND begin<=? AND end>=?', (date, date))
            provinces = []
            for blob, in rows:
                if blob[:2] != b'GP':
                    raise ValueError('Invalid GeoPackage geometry')
                envelope = (0, 32, 48, 48, 64)[(blob[3] >> 1) & 7]
                provinces.append(from_wkb(blob[8 + envelope:]))
            return provinces
        provinces = parts_at(DATE)
        # The Incheon Institute's 1910 coastline identifies Wolmido as an island.
        # Its outline is missing from the May 1910 province layer but present in 1919.
        summit = Point(126.60283, 37.47297)
        wolmido, = (part for province in parts_at('19190401') for part in polygons(province) if part.covers(summit))
        if not (0.00004 < wolmido.area < 0.00013):
            raise ValueError('Unexpected Wolmido geometry')
    if len(provinces) != 14:
        raise ValueError('Unexpected province selection')
    result = {}
    for name, extent in BAYS.items():
        frame = box(*extent)
        land = unary_union([p.intersection(frame) for p in provinces if p.intersects(frame)])
        if name == 'gyeonggi-bay':
            land = land.union(wolmido)
        sea = frame.difference(land)
        def coordinates(part):
            simplified = part.simplify(.000085, preserve_topology=True)
            return [[[round(x, 6), round(y, 6)] for x, y in ring.coords]
                    for ring in (simplified.exterior, *simplified.interiors)]
        islands = [coordinates(p) for p in polygons(land)
                   if p.disjoint(frame.boundary) and .000001 < p.area < .0022]

        # Keep water connected to the open boundary. Interior administrative gaps
        # and lakes are not evidence of a marine incursion.
        rings = []
        for part in polygons(sea):
            if part.boundary.intersection(frame.boundary).length < .0006 or part.area < .000001:
                continue
            rings.append(coordinates(part))
        result[name] = {'bounds': extent, 'polygons': rings, 'islands': islands}
    artifact = {'source': '국사편찬위원회 역사지리정보DB', 'date': DATE,
                'license': '공공누리 제1유형', 'url': 'https://hgis.history.go.kr/pro_g1/dataset.do', 'bays': result}
    args.output.write_text(json.dumps(artifact, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
