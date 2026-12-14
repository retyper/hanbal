# -*- coding: utf-8 -*-
"""각성한 모습이 평소와 한눈에 갈라지는가 (형 12-14 「차이가 커야 유저들이 알아볼까말까함 · 에셋에서는 차이들을 부각해서 노출도 올리고」)
  py -3 -X utf8 tools/sprite-kit/awake-diff.py                     게임에 있는 모든 평소·각성 짝
  py -3 -X utf8 tools/sprite-kit/awake-diff.py <평소.png> <각성.png>    구운 서기 띠 둘 (360×224 · 첫 칸)
선 칸을 게임 크기(몸 키 92)로 줄여 발을 맞춰 겹치고 셋을 잰다.
  윤곽 = 겹친 몸 가운데 한쪽에만 있는 넓이 · 빛깔 = 두 몸의 빛깔 몫이 안 겹치는 정도 · 살 = 드러난 살이 몸에서 차지하는 몫의 늘어남
"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
PX = Path(__file__).resolve().parents[2] / 'public/realm/anim-px'; TALL = 92
NEED = 1.0  # 점수 = 윤곽/.40 + 빛깔/.55 + 살/.12 를 셋으로 나눈 값
def stand(path, w=None, body=None):
    im = Image.open(path).convert('RGBA'); w = w or (360 if im.height % 224 == 0 else im.height); a = np.asarray(im.crop((0, 0, w, 224 if w == 360 else im.height)))
    m = a[..., 3] > 100; ys, xs = np.where(m); k = TALL / (body or ys.max() - ys.min() + 1); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    b = cv2.resize(np.dstack([a[..., :3] * (a[..., 3:] / 255), a[..., 3]]).astype(np.float32), None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    m = b[..., 3] > 110; c = (b[..., :3] / np.maximum(b[..., 3:] / 255, .01)).clip(0, 255); return c, m
def root(m): f = np.where(m[-5:].any(0))[0]; return (f.min() + f.max()) // 2
def lay(c, m):
    C, M = np.zeros((150, 240, 3), np.float32), np.zeros((150, 240), bool); x, y = 120 - root(m), 150 - m.shape[0]; sx = max(0, -x); w = min(m.shape[1] - sx, 240 - max(0, x)); C[y:, max(0, x):max(0, x) + w] = c[:, sx:sx + w]; M[y:, max(0, x):max(0, x) + w] = m[:, sx:sx + w]; return C, M
def skinmask(c, m):
    # 금 무늬·가죽 빛줄기는 가늘고 흩어져 있고, 흰 장화·깃은 물이 옅다. 12화소 넘게 이어지고 속이 찬 살빛만 센다
    v = cv2.cvtColor(c / 255, cv2.COLOR_RGB2LAB); L, a, b = v[..., 0], v[..., 1], v[..., 2]; hue, C = np.degrees(np.arctan2(b, a)), np.hypot(a, b)
    s = (m & (L > 50) & (hue > 38) & (hue < 74) & (C > 17) & (C < 42)).astype(np.uint8); core = cv2.morphologyEx(s, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(core, connectivity=4)
    return np.isin(lab, [k for k in range(1, n) if st[k, 4] >= 12 and st[k, 4] / (st[k, 2] * st[k, 3]) > .3])
def skin(c, m): return skinmask(c, m).sum() / m.sum()
def shades(c, m):
    v = cv2.cvtColor(c / 255, cv2.COLOR_RGB2LAB)[m]; h, _ = np.histogramdd(v, bins=(5, 9, 9), range=((0, 100), (-45, 55), (-45, 60))); return h / h.sum()
def score(p, q):
    (c, m), (d, n) = p, q; _, M = lay(c, m); _, N = lay(d, n); shape = 1 - (M & N).sum() / (M | N).sum(); tint = 1 - np.minimum(shades(c, m), shades(d, n)).sum(); bare = max(0, skin(d, n) - skin(c, m))
    return round(float((shape / .40 + tint / .55 + bare / .12) / 3), 2), round(float(shape), 2), round(float(tint), 2), round(float(bare), 3)
if __name__ == '__main__':
    man = json.loads((PX / 'manifest.json').read_text('utf8')); rows = []
    if len(sys.argv) == 3: rows = [(Path(sys.argv[2]).parent.name, *score(stand(sys.argv[1]), stand(sys.argv[2])))]
    else:
        for k, v in man.items():
            b = 'gen-' + k[8:]
            if k.startswith('gen-aw1-') and b in man: rows.append((k[8:], *score(*(stand(PX / f'{x}.png', man[x]['cell'][0], man[x]['bodyPx']) for x in (b, k)))))
    for n, s, *r in sorted(rows, key=lambda r: r[1]): print('✓' if s >= NEED else '✗', n, s, '윤곽 {} 빛깔 {} 살 +{}'.format(*r))
    sys.exit(any(r[1] < NEED for r in rows))
