"""걷기 반 바퀴(원화 네 칸)로 한 바퀴 여덟 칸을 만든다: 뒤의 네 칸은 같은 원화에서 앞뒤 다리의 명암만 맞바꾼다.

왜: 옆모습 걷기의 5~8 은 1~4 와 윤곽이 같고 다리만 바뀐다. 생성기에 여덟 칸을 시키면 다리 순서를 잃는다
    (마리 12-13: 4번 칸에서 먼 쪽 다리가 앞쪽 다리로 바뀌고, 8번 칸은 1번의 되풀이였다).
    여기서는 새로 그리는 것이 없다. 얼굴 · 옷 · 무기 · 선은 원화 그대로다.

rig.json 의 half[] 한 칸마다: at(왼쪽 위 자리) · size · legs[이름, 부품(thigh|boot), 다각형]
  이름은 그 원화에서 그려진 밝기(near 밝음 · far 어두움).
  cycle[] 은 여덟 칸이 어느 반 칸을 쓰고 다리마다 어떤 밝기로 칠할지 적는다.
쓰는 법: py -3 -B tools/sprite-kit/walk-mirror.py <rig.json> <출력 폴더>
"""
from __future__ import annotations
import hashlib, json, math, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

LUMA = np.array([.2126, .7152, .0722])


def poly(shape, points, off):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [np.array(points, np.int32) - np.array(off, np.int32)], 1)
    return m > 0


def tone(ref, sel):
    """밝기 백분위마다의 색: 다리를 다른 밝기로 칠할 때의 견본. 같은 장수의 원화에서만 잰다."""
    px = ref[sel][:, :3].astype(float)
    lum = px @ LUMA
    order = np.argsort(lum)
    px, lum = px[order], lum[order]
    grid = np.linspace(0, 1, 33)
    idx = (grid * (len(px) - 1)).astype(int)
    k = max(3, len(px) // 40)
    return np.array([px[max(0, i - k):i + k + 1].mean(0) for i in idx]), grid


def repaint(img, sel, ramp):
    px = img[sel][:, :3].astype(float)
    lum = px @ LUMA
    rank = np.argsort(np.argsort(lum, kind='stable'), kind='stable') / max(1, len(lum) - 1)
    # 같은 밝기는 같은 색이 되게: 순위 대신 밝기별 평균 순위
    key = np.round(lum).astype(int)
    mean = np.bincount(key, rank) / np.maximum(1, np.bincount(key))
    colors, grid = ramp
    out = np.stack([np.interp(mean[key], grid, colors[:, c]) for c in range(3)], 1)
    # 외곽선(가장 어두운 선)은 그대로 둔다
    keep = np.clip((34 - lum) / 10, 0, 1)[:, None]
    res = img.copy()
    res[sel, :3] = (out * (1 - keep) + px * keep).round().clip(0, 255).astype(np.uint8)
    return res


def over(dst, img):
    a = img.astype(np.float32) / 255
    dst[..., :3] = a[..., :3] * a[..., 3:] + dst[..., :3] * (1 - a[..., 3:])
    dst[..., 3:] = a[..., 3:] + dst[..., 3:] * (1 - a[..., 3:])


def place(img, hip, to=None, turn=0.0, scale=1.0, shear=0.0, dx=0, dy=0, size=None):
    """고관절을 축으로 돌리거나 민다. shear 는 발바닥을 바닥에 눕힌 채 다리만 기울인다."""
    if not (turn or scale != 1 or shear or dx or dy or to):
        return img
    to = to or hip
    a = math.radians(turn)
    A = scale * np.array([[math.cos(a), math.sin(a) + shear], [-math.sin(a), math.cos(a)]])
    t = np.array(to) + (dx, dy) - A @ np.array(hip)
    M = np.hstack([A, t[:, None]]).astype(np.float32)
    shape = size or img.shape
    p = img.astype(np.float32) / 255
    p[..., :3] *= p[..., 3:]
    q = cv2.warpAffine(p, M, (shape[1], shape[0]), flags=cv2.INTER_CUBIC).clip(0, 1)
    al = q[..., 3:]
    return (np.dstack([np.where(al > .02, q[..., :3] / np.maximum(al, .02), 0).clip(0, 1), al]) * 255).round().astype(np.uint8)


def grow_up(img, rows):
    """옷자락 밑으로 들어갈 윗부분을 세로로 이어 준다. 잘린 윗변이 옷 아래로 보이지 않게."""
    out = img.copy()
    top = np.where((img[..., 3] > 0).any(0), (img[..., 3] > 0).argmax(0), -1)
    cut_line = top[top >= 0].min() + 26                     # 바깥 윤곽이 비스듬히 내려가는 기둥은 잘린 변이 아니다
    for x in np.where((top >= 0) & (top <= cut_line))[0]:
        y = top[x]
        y2 = min(img.shape[0] - 1, y + 14)
        if img[y2, x, 3] == 0:
            continue
        out[max(0, y - rows):y2, x] = img[y2, x]
    return out


def build(rig):
    raw = Path(rig['source'])
    if hashlib.sha256(raw.read_bytes()).hexdigest() != rig['sha256']:
        raise SystemExit('원본 그림이 rig 에 적힌 것과 다르다')
    sheet = np.asarray(Image.open(raw).convert('RGBA')).copy()
    halves = []
    for h in rig['half']:
        x, y = h['at']; w, t = h['size']
        c = sheet[y:y + t, x:x + w].copy()
        c[c[..., 3] < 110] = 0                              # 생성기가 깔아 둔 옅은 바닥 그림자를 걷는다
        ink = c[..., 3] > 0
        legs = {(n, part): poly(c.shape, p, (x, y)) & ink for n, part, p in h['legs']}
        # 다각형 사이에 남은 외곽선 부스러기는 가장 가까운 다리에 붙인다 (윗몸은 가장 큰 덩이 하나뿐)
        rest = ink & ~np.any(list(legs.values()), 0)
        n, lab, st, _ = cv2.connectedComponentsWithStats(rest.astype(np.uint8), connectivity=8)
        body = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        far = np.stack([cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 3) for m in legs.values()])
        own = far.argmin(0)
        for k, key in enumerate(list(legs)):
            legs[key] = legs[key] | ((lab > 0) & (lab != body) & (own == k))
        halves.append((c, legs))
    ramps = {}
    for key, (i, name, part) in rig['tone'].items():
        c, legs = halves[i]
        ramps[key] = tone(c, legs[name, part])
    frames, notes = [], []
    for step in rig['cycle']:
        c, legs = halves[step['half']]
        h = rig['half'][step['half']]
        hx, hy = h['hip'][0] - h['at'][0], h['hip'][1] - h['at'][1]
        mask = np.zeros(c.shape[:2], bool)
        layers, feet = [], {}
        for (name, part), sel in legs.items():
            mask |= sel
            img = c.copy(); img[~sel] = 0
            want = step['light'].get(f'{name}.{part}', name)
            if want != name:
                img = repaint(img, sel, ramps[f'{want}.{part}'])
            move = step.get('move', {}).get(name, {})
            img = place(img, (hx, hy), **move)
            if part == 'boot':                              # 발 자리 정답지: 그린 다리에서 바로 잰다 (손으로 찍지 않는다)
                ys, xs = np.where(img[..., 3] > 128)
                low = ys >= ys.max() - 10
                feet[want] = [float((xs[low].min() + xs[low].max()) / 2), float(ys.max())]
            layers.append((step.get('order', {}).get(f'{name}.{part}', 0), img))
        if 'patch' in step:                                 # 옷이나 다른 다리에 가려 원화에 없던 허벅지: 같은 장수의 1번 칸 뒷허벅지를 가져온다
            q = step['patch']
            src, sl = halves[q['half']]
            sel = sl[q['leg'], 'thigh']
            img = src.copy(); img[~sel] = 0
            if q['light'] != q['leg']:
                img = repaint(img, sel, ramps[q['light'] + '.thigh'])
            img = grow_up(img, 44)
            g = rig['half'][q['half']]
            ph = (g['hip'][0] - g['at'][0], g['hip'][1] - g['at'][1])
            layers.append((q['order'], place(img, ph, to=(hx + q.get('dx', 0), hy + q.get('dy', 0)), turn=q['turn'], scale=q['scale'], size=c.shape)))
        canvas = np.zeros(c.shape, np.float32)
        for _, img in sorted(layers, key=lambda l: l[0]):
            over(canvas, img)
        # 골반의 오르내림: 윗몸을 다리 위로 내려 앉힌다 (다리와 바닥은 그대로)
        upper = c.copy(); upper[mask] = 0
        d = step.get('drop', 0)
        if d:
            upper = np.roll(upper, d, 0); upper[:d] = 0
        over(canvas, upper)
        al = canvas[..., 3:]
        rgb = np.where(al > 0, canvas[..., :3] / np.maximum(al, 1e-4), 0)
        notes.append(dict(feet, at=h['at'], root=h['root'], drop=step.get('drop', 0)))
        frames.append((np.dstack([rgb, al]) * 255).round().clip(0, 255).astype(np.uint8))
    return frames, notes


def finish(frames, rig, cell=(360, 224), root=(132, 207)):
    s = rig['height'] / rig['bodyPx']
    out = []
    for img, step in zip(frames, rig['cycle']):
        h = rig['half'][step['half']]
        rx, ry = h['root'][0] - h['at'][0], h['root'][1] - h['at'][1]
        a = img.astype(np.float32) / 255
        a[..., :3] *= a[..., 3:]
        k = 4
        M = np.float32([[1 / s / k, 0, rx - root[0] / s], [0, 1 / s / k, ry - root[1] / s]])
        hi = cv2.warpAffine(a, M, (cell[0] * k, cell[1] * k), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        lo = np.stack([np.asarray(Image.fromarray(hi[..., c]).resize(cell, Image.LANCZOS)) for c in range(4)], -1).clip(0, 1)
        al = np.where(lo[..., 3:] < .12, 0, lo[..., 3:])
        rgb = np.where(al > 0, lo[..., :3] / np.maximum(lo[..., 3:], .02), 0).clip(0, 1)
        out.append(Image.fromarray((np.dstack([rgb, al]) * 255).round().astype(np.uint8)))
    return out


def main():
    rig = json.loads(Path(sys.argv[1]).read_text('utf8'))
    out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    frames, notes = build(rig)
    cells = finish(frames, rig)
    k = rig['height'] / rig['bodyPx']
    feet = [{side: [round((n[side][0] + n['at'][0] - n['root'][0]) * k + 132, 1), round((n[side][1] + n['at'][1] - n['root'][1]) * k + 207, 1)]
             for side in ('near', 'far')} for n in notes]
    (out / 'walk-feet.json').write_text(json.dumps(feet), 'utf8')
    w, h = cells[0].size
    sheet = Image.new('RGBA', (w * 4, h * 2))
    for i, c in enumerate(cells):
        sheet.paste(c, (i % 4 * w, i // 4 * h))
    sheet.save(out / 'walk.png')
    size = (max(f.shape[1] for f in frames), max(f.shape[0] for f in frames))
    big = Image.new('RGBA', (size[0] * 4, size[1] * 2))
    for i, f in enumerate(frames):
        big.paste(Image.fromarray(f), (i % 4 * size[0], i // 4 * size[1]))
    big.save(out / 'walk-full.png')
    print(json.dumps({'sheet': list(sheet.size), 'full': list(big.size)}))


if __name__ == '__main__':
    main()
