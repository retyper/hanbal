"""범람이 따라 번질 강줄기를 바탕 그림에서 한 번 뽑아 src/ui/realm/flood-rivers.ts 로 굽는다 (형 12-24 · 12-25).

판의 강 자료(regions 의 rivers · Natural Earth 가운데 줄)는 그림 속 강과 고을 하나만큼 어긋나는 데가 있어(남강·황강·영산강·섬진강)
그대로 쓰면 물이 마른 땅에 뜬다. 그래서 그림의 물빛을 따라 가장 값싼 길을 셈한다. 물이 그림에 없는 나루는 골짜기 바닥(누런 빛)을 따라간다.

  py -3 -X utf8 tools/bake-flood-rivers.py [--sheet tools/out/flood/]   (--sheet 는 뽑은 줄을 그림 위에 얹은 확인용 시트)

길 모양(strategy-roads)이나 바탕 그림을 바꾸면 다시 돌린다. 화면은 구운 자료만 읽는다 (실행 중 화소 읽기 없음).
"""
import argparse, json, subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric

ROOT = Path(__file__).resolve().parents[1]
REACH = 5.2      # 나루에서 위아래로 뽑는 길이 (고을 그림 반 너비의 몫)
STEP = 0.45      # 점 간격 (같은 몫)
SNAP = 1.6       # 나루터가 물에서 벗어났으면 이만큼 안에서 길 위의 물을 찾는다


def costs(rgb):
    """화소마다 (물다움 0~1, 지나는 값) — 물은 둘레보다 푸르다. 물이 없으면 누런 골짜기 바닥이 산보다 싸다"""
    r, g, b = (nd.gaussian_filter(rgb[..., i].astype(float), 0.8) for i in range(3))
    blue = b - r
    local = blue - nd.median_filter(blue[::2, ::2], 21).repeat(2, 0).repeat(2, 1)[:blue.shape[0], :blue.shape[1]]
    wet = np.clip(np.maximum((blue - 2) / 26, (local - 5) / 26), 0, 1)
    hill = np.clip((g - r + 6) / 26, 0, 1)
    shade = np.clip((150 - (r + g) / 2) / 60, 0, 1)
    dry = 14 + 30 * hill + 22 * shade
    return wet, dry * (1 - wet) ** 3 + 0.8


def trace(cost, wet, seed, u, road):
    """seed 를 지나는 강줄기 — 둘레 고리에서 가장 싸게 닿는 두 끝(서로 등진 쪽)까지"""
    h, w = cost.shape
    R = REACH * u
    x0, y0 = max(0, int(seed[0] - R * 1.5)), max(0, int(seed[1] - R * 1.5))
    x1, y1 = min(w, int(seed[0] + R * 1.5)), min(h, int(seed[1] + R * 1.5))
    c = cost[y0:y1, x0:x1].copy()
    # 길을 따라 걷지 않게 — 길 바로 위는 값을 올린다 (나루 둘레는 빼고 · 정말 물이면 그대로)
    m = np.ones(c.shape, bool)
    for x, y in road:
        if (x - seed[0]) ** 2 + (y - seed[1]) ** 2 > u * u and 0 <= y - y0 < c.shape[0] and 0 <= x - x0 < c.shape[1]:
            m[int(y - y0), int(x - x0)] = False
    c += np.clip(1 - nd.distance_transform_edt(m) / (0.9 * u), 0, 1) * 30 * (1 - wet[y0:y1, x0:x1])
    s = (int(seed[1]) - y0, int(seed[0]) - x0)
    mcp = MCP_Geometric(c)
    cum, _ = mcp.find_costs([s])
    yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    d = np.hypot(xx - s[1], yy - s[0])
    ring = np.abs(d - R) < 0.8
    if not ring.any():
        ring = d > 0.7 * d.max()
    ang = np.arctan2(yy - s[0], xx - s[1])
    a = np.where(ring, cum, np.inf)
    e1 = np.unravel_index(np.argmin(a), a.shape)
    away = np.abs((ang - ang[e1] + np.pi) % (2 * np.pi) - np.pi)
    p1 = mcp.traceback(e1)[::-1]
    # 두 번째 끝은 첫 줄기를 되밟지 않게 — 되밟으면 막다른 곁가지가 되어 물이 접힌다. 막으면 길을 건너가는 지류가 된다
    t = np.ones(c.shape, bool)
    for q in p1:
        if np.hypot(q[0] - s[0], q[1] - s[1]) > 0.35 * u:
            t[q[0], q[1]] = False
    if not t.all():
        c = c + np.clip(1 - nd.distance_transform_edt(t) / (1.1 * u), 0, 1) * 400
    mcp = MCP_Geometric(c)
    cum, _ = mcp.find_costs([s])
    b = np.where(ring & (away > np.radians(95)), cum, np.inf)
    p2 = mcp.traceback(np.unravel_index(np.argmin(b), b.shape))[1:] if np.isfinite(b).any() else []
    # traceback 은 seed → 끝 차례 — 앞쪽을 뒤집어 한 줄로
    line = [*p1, *p2]
    return np.array([[q[1] + x0, q[0] + y0] for q in line], float), len(p1) - 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet')
    args = ap.parse_args()
    boards = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT / 'tools/flood-fords.ts')], cwd=ROOT, capture_output=True, check=True).stdout)
    out, tiles = {}, []
    for B in boards:
        img = Image.open(ROOT / 'public/realm' / B['base']).convert('RGB')
        rgb = np.asarray(img)
        k = rgb.shape[1] / B['W']
        # 큰 판은 고을이 그림에서 몇 화소뿐이라 두 배로 늘려 고른 줄을 뽑는다
        z = max(1, round(16 / (B['unit'] * k)))
        if z > 1:
            rgb = np.asarray(img.resize((img.width * z, img.height * z), Image.BICUBIC))
            k *= z
        wet, cost = costs(rgb)
        depth = nd.distance_transform_edt(wet > 0.35)
        u = B['unit'] * k
        rows = out.setdefault(B['region'], {})
        for f in B['fords']:
            road = np.array(f['road']) * k
            n = len(road)
            at = np.array(f['at'] or f['mid']) * k
            # 길 위(두 고을 그림을 뺀 데)에서 물이 가장 짙은 자리 — 나루터에서 멀수록 깎는다. 물이 없으면 나루터 그대로
            seg = np.r_[0, np.cumsum(np.hypot(*np.diff(road, axis=0).T))]
            best, seed = 0.25, at
            for i in range(n):
                if not (1.5 * u < seg[i] < seg[-1] - 1.5 * u) and f['at'] is None:
                    continue
                q = road[i]
                far = np.hypot(*(q - at)) / u
                if far > SNAP and f['at'] is not None:
                    continue
                yy, xx = int(np.clip(q[1], 0, wet.shape[0] - 1)), int(np.clip(q[0], 0, wet.shape[1] - 1))
                v = wet[yy, xx] - 0.05 * far
                if v > best:
                    best, seed = v, q
            line, mid = trace(cost, wet, seed, u, road)
            sm = np.stack([nd.gaussian_filter1d(line[:, j], 0.22 * u, mode='nearest') for j in (0, 1)], 1)
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(sm, axis=0).T))]
            m0 = s[mid]
            ks = np.arange(-int(m0 / (STEP * u)), int((s[-1] - m0) / (STEP * u)) + 1)
            pts = np.stack([np.interp(m0 + ks * STEP * u, s, sm[:, j]) for j in (0, 1)], 1)
            # 바다로 나간 끝은 자른다 (물 한가운데가 고을 그림보다 깊으면 강이 아니다)
            sea = [depth[int(np.clip(y, 0, depth.shape[0] - 1)), int(np.clip(x, 0, depth.shape[1] - 1))] > 0.9 * u for x, y in pts]
            c0 = int(-ks[0])
            lo = max([i + 1 for i in range(c0) if sea[i]], default=0)
            hi = min([i for i in range(c0 + 1, len(pts)) if sea[i]], default=len(pts))
            pts, ks = pts[lo:hi], ks[lo:hi]
            # 강 반 너비 — 물 화소의 깊이 (그림에 없는 줄기는 0 → 화면이 가장 좁은 폭을 준다)
            dep = nd.maximum_filter(depth, 5)
            hw = [float(dep[int(np.clip(y, 0, dep.shape[0] - 1)), int(np.clip(x, 0, dep.shape[1] - 1))]) / u for x, y in pts]
            hw = nd.gaussian_filter1d(np.clip(hw, 0, 0.6), 1.5, mode='nearest')
            share = float(np.mean([wet[int(np.clip(y, 0, wet.shape[0] - 1)), int(np.clip(x, 0, wet.shape[1] - 1))] > 0.25 for x, y in pts]))
            rows[f['id']] = [int(-ks[0]), [[round(float(x) / k / B['W'], 5), round(float(y) / k / B['H'], 5), round(float(q), 2)] for (x, y), q in zip(pts, hw)]]
            print(f"{B['region']:14}{f['id']:5} 점 {len(pts):3} 물 {share:4.0%}")
            if args.sheet:
                S = 400 / (12 * u)
                box = [int(seed[0] - 6 * u), int(seed[1] - 6 * u), int(seed[0] + 6 * u), int(seed[1] + 6 * u)]
                t = Image.fromarray(rgb).crop(box).resize((400, 400), Image.BICUBIC)
                g = ImageDraw.Draw(t)
                P = lambda q: ((q[0] - box[0]) * S, (q[1] - box[1]) * S)
                g.line([P(q) for q in road], fill=(120, 60, 20), width=3)
                g.line([P(q) for q in pts], fill=(255, 0, 0), width=2)
                x, y = P(at)
                g.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(255, 255, 0), width=2)
                g.text((6, 6), f"{B['region']} {f['id']} {share:.0%}", fill=(0, 0, 0))
                tiles.append(t)
    lines = [
        '// tools/bake-flood-rivers.py 가 바탕 그림의 물빛에서 뽑았다 — 손으로 고치지 않는다.',
        "import type { RegionId } from '../../realm/types.ts'",
        '',
        '/** 나루 길마다 그 자리를 지나는 강줄기 — [나루터 점의 차례, [가로 0~1, 세로 0~1, 강 반 너비(고을 그림 반 너비의 몫)][]] */',
        'export type FloodRiver = readonly [number, ReadonlyArray<readonly [number, number, number]>]',
        'export const FLOOD_RIVERS: Partial<Record<RegionId, Readonly<Record<string, FloodRiver>>>> = {',
    ]
    for region, rows in out.items():
        lines.append(f"  '{region}': {{")
        lines += [f'    {i}: {json.dumps(v, separators=(",", ":"))},' for i, v in rows.items()]
        lines.append('  },')
    lines.append('}')
    (ROOT / 'src/ui/realm/flood-rivers.ts').write_text('\n'.join(lines) + '\n', encoding='utf8', newline='\n')
    if args.sheet:
        d = ROOT / args.sheet
        d.mkdir(parents=True, exist_ok=True)
        cols = 6
        for p in range(0, len(tiles), 18):
            part = tiles[p:p + 18]
            sh = Image.new('RGB', (cols * 404, -(-len(part) // cols) * 404))
            for i, t in enumerate(part):
                sh.paste(t, (i % cols * 404, i // cols * 404))
            sh.resize((sh.width * 2 // 3, sh.height * 2 // 3)).save(d / f'rivers-{p // 18}.jpg', quality=88)


main()
