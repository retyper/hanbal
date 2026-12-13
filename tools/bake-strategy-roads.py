"""Audit and bake strategy road curves against the same NPZ layers as their backgrounds.

Run after tools/export-road-input.ts. Uses NumPy, OpenCV and scikit-image.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from skimage.graph import MCP_Geometric

COASTAL_CORRIDORS = json.loads(Path(__file__).with_name("strategy-road-corridors.json").read_text(encoding="utf-8"))


def layers_path(root, region):
    standalone = root / f"{region}-layers.npz"
    if standalone.is_file():
        return standalone
    if region == "gujibong":
        return root / "공통-지형-시안/높이와물.npz"
    directory = "다음-지도-원자료" if region in ("tutorial", "seorabeol") else "나머지-지도-원자료"
    return root / directory / f"{region}-layers.npz"


def curve(points, spacing=1, steps=None):
    """Sample the same Catmull-Rom cubic used by the map and territory tools."""
    points = np.asarray(points)
    if steps is not None and len(points) <= 2:
        return points.copy()
    previous = np.vstack((points[0], points[:-2]))
    following = np.vstack((points[2:], points[-1]))
    a, b = points[:-1], points[1:]
    c = a + (b - previous) / 6
    d = b - (following - a) / 6
    samples = [points[:1]]
    for aa, cc, dd, bb in zip(a, c, d, b):
        length = np.linalg.norm(np.diff([aa, cc, dd, bb], axis=0), axis=1).sum()
        count = max(2, math.ceil(length / spacing) + 1) if steps is None else steps + 1
        t = np.linspace(0, 1, count)[1:, None]
        u = 1 - t
        samples.append(u**3 * aa + 3*u*u*t * cc + 3*u*t*t * dd + t**3 * bb)
    return np.vstack(samples)


def pixel(points, width, height):
    return np.int32(np.clip(np.floor(points), [0, 0], [width - 1, height - 1]))


def crossings(first, second, shared, hub):
    """Count strict intersections outside common-town radii."""
    if (np.any(first.max(axis=0) < second.min(axis=0))
            or np.any(second.max(axis=0) < first.min(axis=0))):
        return 0
    a, b = first[:-1], first[1:]
    c, d = second[:-1], second[1:]
    i, j = np.where(np.all(np.maximum(a, b)[:, None, :] >= np.minimum(c, d), axis=2)
                    & np.all(np.maximum(c, d) >= np.minimum(a, b)[:, None, :], axis=2))
    if not len(i):
        return 0
    r, s, q = b[i] - a[i], d[j] - c[j], c[j] - a[i]
    def cross(v, u):
        return v[:, 0] * u[:, 1] - v[:, 1] * u[:, 0]
    den = cross(r, s)
    valid = abs(den) > 1e-9
    den = np.where(valid, den, 1)
    t, u = cross(q, s) / den, cross(q, r) / den
    hit = a[i] + t[:, None] * r
    valid &= (t > 1e-6) & (t < 1-1e-6) & (u > 1e-6) & (u < 1-1e-6)
    for town in shared:
        valid &= np.linalg.norm(hit-town, axis=1) >= hub
    return int(valid.sum())


class Terrain:
    def __init__(self, root, region, board, projection):
        self.board = board
        self.region = region
        with np.load(layers_path(root, region)) as data:
            self.land = (data["land"] > 0).astype("uint8")
            self.water = data["water"].astype("float32")
            meters = data["elevation"].astype("float32").clip(min=0)
        height, width = self.land.shape
        self.native = np.array([width, height])
        self.frame = np.array([board["w"], board["h"]])
        self.to_native = self.native / self.frame
        # Use native coast and visible water in measurements. Widths are in map pixels.
        water_mask = ((self.land == 0) | (self.water >= .57)).astype("uint8")
        avg_scale = self.to_native.mean()
        self.wet_depth = cv2.distanceTransform(water_mask, cv2.DIST_L2, 5) / avg_scale
        self.dry_depth = cv2.distanceTransform(1-water_mask, cv2.DIST_L2, 5) / avg_scale
        self.wet = water_mask.astype(bool)
        mid_latitude = (projection["lat0"] + projection["lat1"]) / 2
        dx = (projection["lon1"]-projection["lon0"]) * 111320 * math.cos(math.radians(mid_latitude)) / width
        dy = (projection["lat1"]-projection["lat0"]) * 111320 / height
        local = cv2.GaussianBlur(meters, (0, 0), max(.65, 240/dx), sigmaY=max(.65, 240/dy))
        wider = cv2.GaussianBlur(meters, (0, 0), max(.8, 1500/dx), sigmaY=max(.8, 1500/dy))
        slope_y, slope_x = np.gradient(local, dy, dx)
        crest = np.clip((local-wider-15) / 105, 0, 1)
        self.high = (local >= 500) & (crest >= .45)
        self.rough = (.65*crest + .20*np.clip((local-90)/380, 0, 1)
                      + .15*np.clip(np.hypot(slope_x, slope_y)/.16, 0, 1))
        self.grid = np.maximum(32, np.round(self.native * min(1, 680/max(self.native))).astype(int))
        self.to_grid = self.grid / self.frame
        grid_shape = tuple(self.grid)
        down = lambda values: cv2.resize(values, grid_shape, interpolation=cv2.INTER_AREA)
        self.rough_grid = down(self.rough)
        self.wet_grid = down(self.wet.astype("float32"))
        self.wet_depth_grid = down(self.wet_depth)
        self.dry_depth_grid = down(self.dry_depth)

    def ford_marker(self, points, road):
        """Report a marked crossing on the actual water interval between two banks."""
        dense = self.dense(points)
        x, y = pixel(dense*self.to_native, *self.native).T
        wet = self.wet[y, x]
        old = road["ferry"]
        if old is not None:
            u, v = pixel(np.array(old)*self.to_native, *self.native)
            if self.wet[v, u] and np.min(np.linalg.norm(dense-old, axis=1)) <= 1:
                return np.array(old), "kept_ferry_on_water"
        length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))]
        intervals = np.flatnonzero(np.diff(np.r_[False, wet, False])).reshape(-1, 2)
        target = np.array(old) if old is not None else dense[np.searchsorted(length, length[-1]/2)]
        spans = [(a, b) for a, b in intervals if a > 0 and b < len(dense)
                 and length[b] - length[a-1] >= .6]
        if not spans:
            return None, "no_two_bank_crossing"
        midpoints = [dense[(a+b)//2] for a, b in spans]
        found = min(midpoints, key=lambda point: np.linalg.norm(point-target))
        return found, "moved_ferry_to_water" if old is not None else "placed_bridge_on_water"


    def dense(self, points):
        return curve(points, min(1, .8/max(self.to_native)))

    def sample(self, points, road, details=False):
        dense = self.dense(points)
        x, y = pixel(dense*self.to_native, *self.native).T
        wet = self.wet[y, x]
        distance = np.r_[0, np.linalg.norm(np.diff(dense, axis=0), axis=1)]
        visible = np.all((dense >= 0) & (dense < self.frame), axis=1)
        offshore = np.flatnonzero(wet & visible)
        if road["kind"] == "sea":
            wrong = ~wet & visible
            if len(offshore):
                wrong[:offshore[0]] = False
                wrong[offshore[-1]+1:] = False
            approach = float(distance[(~wet) & (~wrong) & visible].sum())
            water = float(distance[wet & visible].sum())
            wide = wrong
        else:
            wrong = wet.copy()
            if road["ferry"] is not None:
                ferry_radius = max(3, self.board["hub"]*.55)
                wrong &= np.linalg.norm(dense-road["ferry"], axis=1) > ferry_radius
            approach, water = 0., 0.
            wide = wrong & (self.wet_depth[y, x] > 2.5)
        runs = []
        if details:
            intervals = np.flatnonzero(np.diff(np.r_[False, wet, False]))
            for start, stop in intervals.reshape(-1, 2):
                middle = start + (stop-start)//2
                point = dense[middle]
                length = float(distance[start:stop].sum())
                depth = float(self.wet_depth[y[start:stop], x[start:stop]].max())
                if road["kind"] == "sea" or length < .6:
                    continue
                around_ferry = road["ferry"] is not None and np.linalg.norm(point-road["ferry"]) <= max(3, self.board["hub"]*.55)
                if around_ferry:
                    crossing = "marked_ferry"
                elif road["kind"] == "ford":
                    crossing = "ford_type_without_marker_at_water"
                elif start > 0 and stop < len(wet) and length <= 8 and depth <= 2.5:
                    crossing = "short_unmarked_water_crossing"
                else:
                    crossing = "unmarked_water_run"
                runs.append({
                    "type": crossing, "point": np.round(point, 2).tolist(),
                    "lengthPx": round(length, 2), "maxDepthFromBankPx": round(depth, 2),
                })

        dry_runs = np.flatnonzero(np.diff(np.r_[False, wrong, False])).reshape(-1, 2)
        longest_wrong = max((float(distance[i:j].sum()) for i,j in dry_runs), default=0.)
        landings = None
        if details and (road.get("waterway") == "river" or road.get("coastalEnd")) and len(offshore):
            first,last = offshore[0],offshore[-1]
            landings = {
                "first": np.round(dense[first],2).tolist(), "last": np.round(dense[last],2).tolist(),
                "beforePx": round(float(distance[:first].sum()),2),
                "afterPx": round(float(distance[last+1:].sum()),2),
            }
        return {
            "length": float(distance.sum()), "wrong": float(distance[wrong].sum()),
            "wide": float(distance[wide].sum()), "approach": approach, "water": water,
            "mountain": float(distance[self.high[y, x]].sum()),
            "roughness": float(np.sum(distance * self.rough[y, x])), "waterCrossings": runs, "landings": landings, "longestWrongPx": longest_wrong,
        }


def summary(rows):
    return {
        "roads":len(rows),
        "misplaced":sum(row["wide"]>=3 for row in rows),
        "misplacedPx":round(sum(row["wide"] for row in rows), 1),
        "wrongSurfacePx":round(sum(row["wrong"] for row in rows), 1),
        "highRidgePx":round(sum(row["mountain"] for row in rows if row["kind"] != "sea"), 1),
    }


def metric(values, kind):
    if kind == "sea":
        return values["length"] + 26 * values["wrong"] + 10 * values["approach"]
    ridge = 1.5 if kind == "pass" else 4
    water = 4 if kind in ("ford", "reeds", "mudflat") else 12
    return values["length"] + ridge*values["roughness"] + water*values["wrong"] + 21*values["wide"]


def score_rows(terrain, road, points, straight=False):
    shape = points if not straight else [points[0], points[-1]]
    return {"id":road["id"], "kind":road["kind"], "waterway":road.get("waterway"), "coastalEnd":road.get("coastalEnd"),
            **terrain.sample(shape, road, details=True)}


def approximate(points, tolerance):
    if len(points) < 3:
        return np.asarray(points)
    return cv2.approxPolyDP(np.float32(points).reshape(-1, 1, 2), tolerance, False).reshape(-1, 2)


def search(cost, anchors, dimensions, to_grid, tolerance):
    """Weighted least-cost grid path, with exact settlement and ferry coordinates."""
    anchors = [np.array(anchor) for anchor in anchors]
    legs = []
    for start, end in zip(anchors, anchors[1:]):
        a, b = pixel(np.vstack((start, end))*to_grid, *dimensions)
        if np.array_equal(a, b):
            legs.append(np.vstack((start, end)))
            continue
        margin = max(12, math.ceil(np.linalg.norm(a-b)*.85))
        low = np.maximum(0, np.minimum(a, b)-margin)
        high = np.minimum(dimensions, np.maximum(a, b)+margin+1)
        slab = cost[low[1]:high[1], low[0]:high[0]]
        solver = MCP_Geometric(slab)
        aa, bb = tuple((a-low)[::-1]), tuple((b-low)[::-1])
        solver.find_costs([aa], [bb], find_all_ends=False)
        line = (np.asarray(solver.traceback(bb))[:, ::-1]+low+.5)/to_grid
        simplified = approximate(np.vstack((start, line[1:-1], end)), tolerance)
        simplified[0], simplified[-1] = start, end
        legs.append(simplified)
    return np.vstack([leg[:-1] for leg in legs] + [legs[-1][-1:]])


def sample_contacts(points, curves, roads, road, towns, hub):
    hits = {}
    for j, other in enumerate(roads):
        if road is other:
            continue
        shared = [towns[town] for town in (road["a"], road["b"]) if town in (other["a"], other["b"])]
        contact = crossings(points, curves[j], shared, hub)
        if contact:
            hits[j] = contact
    return hits


def apply_coastal_corridors(terrain, paths, curves, roads, towns):
    proposed = {}
    topology = [curve(shape, steps=8) for shape in paths]
    for i, road in enumerate(roads):
        entry = COASTAL_CORRIDORS.get(terrain.region, {}).get(road["id"])
        if entry is None:
            continue
        assert [road["a"], road["b"], road["kind"]] == entry["edge"], road["id"]
        path = np.asarray(entry["points"])*terrain.frame
        original = paths[i]
        assert np.max(np.abs(path[[0,-1]] - original[[0,-1]])) < .01, road["id"]
        path[[0,-1]] = original[[0,-1]]
        previous = terrain.sample(original, road)
        measured = terrain.sample(path, road)
        matches_coast = entry.get("matchCoastline") and measured["wide"] <= .7 and measured["water"] > 20
        follows_river = entry.get("riverRun") and measured["wide"] <= 1 and measured["water"] > 20
        reaches_river = entry.get("riverApproach") and measured["wide"] <= max(3,previous["wide"])
        follows_estuary = entry.get("coastalRun") and measured["longestWrongPx"] < 1 and measured["water"] > 60
        if measured["wide"] + 1 < previous["wide"] or matches_coast or follows_river or reaches_river or follows_estuary:
            proposed[i] = path, curve(path, steps=8)
        else:
            print("coastal corridor no longer improves water access", terrain.region, road["id"], flush=True)
    while proposed:
        combined = [proposed[i][1] if i in proposed else line for i, line in enumerate(topology)]
        rejected = []
        for i, (_, candidate) in proposed.items():
            road = roads[i]
            previous = sample_contacts(topology[i], topology, roads, road, towns, terrain.board["hub"])
            hits = sample_contacts(candidate, combined, roads, road, towns, terrain.board["hub"])
            if any(count > previous.get(j, 0) for j, count in hits.items()):
                rejected.append(i)
        if not rejected:
            for i, (path,candidate) in proposed.items():
                paths[i], curves[i] = path,curve(path, 3)
            break
        for i in rejected:
            del proposed[i]
            print("coastal corridor crosses another road", terrain.region, roads[i]["id"], flush=True)



def bake(terrain):
    board = terrain.board
    roads, towns = board["roads"], board["towns"]
    paths = [np.asarray(road["base"]) for road in roads]
    curves = [curve(path, 3) for path in paths]
    originals = [terrain.sample(path, road) for road, path in zip(roads, paths)]
    order = sorted(range(len(roads)), key=lambda i: (
        originals[i]["wide"], originals[i]["approach"] if roads[i]["kind"] == "sea" else 0,
        originals[i]["mountain"], originals[i]["roughness"]), reverse=True)
    hub, clear = board["hub"], board["clear"]
    to_grid, grid = terrain.to_grid, terrain.grid
    grid_scale = to_grid.mean()
    zeros = np.zeros((grid[1], grid[0]), dtype="uint8")
    water, wet_depth, dry_depth = terrain.wet_grid, terrain.wet_depth_grid, terrain.dry_depth_grid
    ridge = terrain.rough_grid
    for i in order:
        road, base = roads[i], paths[i]
        before = originals[i]
        a, b = base[0], base[-1]
        if road["id"] == "g21" and road["a"] == "gj-mangsan" and before["wide"] <= .7:
            # This hand-aligned coastline approach has its own exact coastline regression.
            continue
        if np.linalg.norm(a-b) < 6:
            continue
        near_towns = [p for t, p in towns.items() if t not in (road["a"], road["b"])]
        # Roads may fan out at common settlements. Beyond those hubs, other roads and
        # third settlements receive a steep cost, then every candidate is checked geometrically.
        lanes = zeros.copy()
        for j, line in enumerate(curves):
            if i == j:
                continue
            trace = pixel(line*to_grid, *grid).reshape(-1, 1, 2)
            cv2.polylines(lanes, [trace], False, 1, max(1, round(grid_scale*2)))
        blocks = zeros.copy()
        for town in near_towns:
            u = tuple(pixel(np.array(town)*to_grid, *grid))
            cv2.circle(blocks, u, max(1, round(clear*grid_scale)), 1, -1)
        for end in (a, b):
            u = tuple(pixel(end*to_grid, *grid))
            cv2.circle(lanes, u, max(1, round(hub*grid_scale*.75)), 0, -1)
        separation = cv2.GaussianBlur(lanes.astype("float32"), (0,0), .9) * 120 + blocks*95
        corridor = zeros.copy()
        trace = pixel(curves[i]*to_grid, *grid).reshape(-1, 1, 2)
        cv2.polylines(corridor, [trace], False, 1, 1)
        bias = np.minimum(cv2.distanceTransform(1-corridor, cv2.DIST_L2, 5)*.055, 2.5)
        sea = road["kind"] == "sea"
        ford = road["kind"] == "ford"
        pass_route = road["kind"] == "pass"
        anchors = [a, b] if road["ferry"] is None else [a, road["ferry"], b]
        bases = sample_contacts(curves[i], curves, roads, road, towns, hub)
        best = metric(before, road["kind"])
        picked = None
        for weight, stick, separation_weight in [(1., .6, 1.), (1.7, .13, 1.5), (1., .12, .45), (2.3, .01, 3.2)]:
            if sea:
                surface = (1-water)*(25 + np.minimum(dry_depth, 25)*1.2) + np.maximum(2.5-wet_depth, 0)*1.3
            else:
                water_weight = 5 if ford else 13
                depth_loss = np.minimum(np.maximum(wet_depth-1.7, 0) * 5, 90)
                slope_weight = 3 if pass_route else 7
                surface = water*(water_weight+depth_loss) + ridge*slope_weight
            cost = 1 + surface*weight + separation*separation_weight + bias*stick
            for tolerance in (max(1.4, .8/grid_scale), max(2.2, 1.5/grid_scale), max(.7, .36/grid_scale)) if sea else (max(1.4, .8/grid_scale), max(2.2, 1.5/grid_scale)):
                candidate = search(cost, anchors, grid, to_grid, tolerance)
                normalized = np.round(candidate/terrain.frame, 6)
                candidate[1:-1] = (normalized*terrain.frame)[1:-1]
                if road["ferry"] is not None:
                    match = np.argmin(np.linalg.norm(candidate-road["ferry"], axis=1))
                    candidate[match] = road["ferry"]
                stats = terrain.sample(candidate, road)
                # Keep detours local and never trade a water/land improvement for
                # more travel along the wrong surface.
                if stats["wide"] > before["wide"]+.7 or stats["wrong"] > before["wrong"]+1:
                    continue
                if not sea and stats["length"] > max(before["length"]*1.35, before["length"]+9):
                    continue
                value = metric(stats, road["kind"])
                if value >= best - 2:
                    continue
                candidate_curve = curve(candidate, 3)
                if np.any(candidate_curve < 0) or np.any(candidate_curve > terrain.frame):
                    continue
                hits = sample_contacts(candidate_curve, curves, roads, road, towns, hub)
                if any(n > bases.get(j, 0) for j, n in hits.items()):
                    continue
                if any(np.min(np.linalg.norm(candidate_curve-p, axis=1)) < clear*.76
                       and np.min(np.linalg.norm(curves[i]-p, axis=1)) >= clear*.76 for p in near_towns):
                    continue
                best = value
                picked = candidate, candidate_curve
        if picked is not None:
            paths[i], curves[i] = picked
    apply_coastal_corridors(terrain, paths, curves, roads, towns)
    entries = {}
    for road, shape in zip(roads, paths):
        entries[road["id"]] = [road["a"], road["b"], road["kind"], np.round(shape/terrain.frame, 7).tolist()]
    exact = []
    for road, source in zip(roads, paths):
        quantized = np.asarray(entries[road["id"]][3])*terrain.frame
        quantized[[0, -1]] = source[[0, -1]]
        exact.append(quantized)
    return exact, entries


def audit_markers(terrain, roads, paths):
    normalized, measured = {}, []
    for road, path in zip(roads, paths):
        if road["kind"] != "ford":
            continue
        at, reason = terrain.ford_marker(path, road)
        old = road["ferry"]
        old_wet = None
        if old is not None:
            x, y = pixel(np.asarray(old)*terrain.to_native, *terrain.native)
            old_wet = bool(terrain.wet[y, x])
        if at is not None:
            normalized[road["id"]] = np.round(at/terrain.frame, 7).tolist()
        measured.append({
            "id": road["id"], "previous": old, "previousOnWater": old_wet,
            "new": None if at is None else np.round(at, 2).tolist(), "reason": reason,
        })
    return normalized, measured


def check_audit(audits):
    rows = {key: [row for board in audits.values() for row in board[key]]
            for key in ("before", "straight", "after")}
    normalized = {key: summary(group) for key, group in rows.items()}
    print("all boards", normalized, flush=True)
    old, checked = normalized["before"], normalized["after"]
    assert checked["roads"] == old["roads"], "Road graph size changed"
    assert checked["misplacedPx"] <= old["misplacedPx"]*.23, "Too many routes remain on the wrong surface"
    assert checked["highRidgePx"] <= old["highRidgePx"]*.45, "Routes still spend too long on high ridges"
    h08 = next(row for row in audits["mahan"]["after"] if row["id"] == "h08")
    assert h08["wide"] <= 10, "The Mahan sea route still cuts across land"
    s48 = next(row for row in audits["south"]["after"] if row["id"] == "s48")
    assert s48["wide"] <= 5, "The Mokpo-Yeosu sea route still cuts across visible land"
    for row in rows["after"]:
        if row["waterway"] == "river":
            assert row["landings"] is not None and row["water"] > 20 and row["wrong"] <= 1, (
                row["id"], "inland route needs two landings and one continuous navigable stretch", row)
        if row["id"] == "s54":
            assert row["coastalEnd"] == "m-michuhol-cap" and row["landings"] and row["longestWrongPx"] < 1 and row["water"] > 60, (
                row["id"], "estuary route must reach the coast without cutting the land", row)
    offenders = [(row["id"], item) for row in rows["after"] for item in row["waterCrossings"]
                 if item["type"] == "unmarked_water_run" and item["lengthPx"] > 20]
    assert not offenders, f"Ordinary land routes travel along visible water: {offenders}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Directory from relief --layers, or the previous background layer archive")
    parser.add_argument("input", type=Path, help="Exported canonical board graph")
    parser.add_argument("audit", type=Path, help="Road-by-road audit JSON")
    parser.add_argument("--output", type=Path, help="Generate TypeScript route data")
    parser.add_argument("--rendered", type=Path, help="Audit the route points exported from the live renderer")
    parser.add_argument("--markers", type=Path, help="Write normalized markers found in the rendered ford curves")
    parser.add_argument("--check", action="store_true", help="Check route improvements and representative defects")
    args = parser.parse_args()
    cv2.setNumThreads(1)
    boards = json.loads(args.input.read_text(encoding="utf-8"))
    coordinates = {}
    if any("projection" not in board for board in boards.values()):
        coordinates = json.loads((args.root/"전략지도-좌표-1211.json").read_text(encoding="utf-8"))
    rendered_boards = json.loads(args.rendered.read_text(encoding="utf-8")) if args.rendered else boards
    audits, baked, markers = {}, {}, {}
    for region, board in boards.items():
        projection = board["projection"] if "projection" in board else coordinates[region]["projection"]
        terrain = Terrain(args.root, region, board, projection)
        if args.output:
            paths, baked[region] = bake(terrain)
        else:
            rendered = {road["id"]: road["base"] for road in rendered_boards[region]["roads"]}
            paths = [rendered[road["id"]] for road in board["roads"]]
        before, after, straight = [], [], []
        for road, path in zip(board["roads"], paths):
            before.append(score_rows(terrain, road, road["base"]))
            straight.append(score_rows(terrain, road, road["base"], True))
            after.append(score_rows(terrain, road, path))
        audits[region] = {"before":before, "straight":straight, "after":after}
        if args.markers:
            markers[region], audits[region]["markers"] = audit_markers(terrain, board["roads"], paths)
        print(region, "baseline", summary(before), "straight", summary(straight),
              "baked", summary(after), flush=True)
    if args.markers:
        args.markers.write_text(
            "// Generated by tools/bake-strategy-roads.py from confirmed water crossings.\n"
            + "import type { RegionId } from '../../types.ts'\n"
            + "import type { Pt } from './route-geometry.ts'\n\n"
            + "export const STRATEGY_CROSSINGS: Partial<Record<RegionId, Readonly<Record<string, Pt>>>> = {\n"
            + ''.join(f"  {json.dumps(region)}: {json.dumps(points, separators=(',', ':'))},\n"
                      for region, points in markers.items()) + "}\n",
            encoding="utf-8",
        )
    args.audit.write_text(json.dumps(audits, separators=(",", ":")),encoding="utf-8")
    if args.check:
        check_audit(audits)
    if args.output:
        args.output.write_text(
            "// Generated by tools/bake-strategy-roads.py. Coordinates are fractions of the board.\n"
            + "import type { REdge, RegionId } from '../../types.ts'\n"
            + "import type { Pt } from './route-geometry.ts'\n\n"
            + "type Route = readonly [string, string, REdge['kind'], readonly Pt[]]\n"
            + "export const STRATEGY_ROADS: Partial<Record<RegionId, Readonly<Record<string, Route>>>> = {\n"
            + ''.join(f"  {json.dumps(region)}: {json.dumps(paths, separators=(',', ':'))},\n"
                      for region, paths in baked.items()) + "}\n",
            encoding="utf-8",
        )


if __name__ == "__main__":
    main()
