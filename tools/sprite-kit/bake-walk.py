"""걷기 여덟 칸(4×2 원화 한 장)을 감상실 칸(360×224 · 뿌리 132 · 바닥 207)으로 굽는다. 배율은 여덟 칸 하나, 가로는 머리 가운데를 한 줄에.
py -3 -X utf8 tools/sprite-kit/bake-walk.py <원화.png> <나갈 walk.png> --head <서기 머리 가운데 x> [--height 138]
주문은 「같은 사람·같은 크기 · 1↔5 2↔6 3↔7 4↔8 은 앞뒤 다리만 바뀐 짝」 (첫 성공: 고은 12-13). 구운 뒤 walk-lint.py 로 잰다."""
import argparse
import cv2, numpy as np
from PIL import Image
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--head', type=float, required=True); p.add_argument('--height', type=float, default=138)
A = p.parse_args(); CW, CH, FLOOR = 360, 224, 207
im = np.asarray(Image.open(A.src).convert('RGB')).astype(np.int16); H, W = im.shape[:2]
bg = np.median(im[:10].reshape(-1, 3), 0); r, g, b = im[..., 0], im[..., 1], im[..., 2]; lum = im.mean(-1)
back = (np.abs(im - bg).max(-1) < 14) | ((g - r >= 0) & (np.abs(g - b) < 14) & (lum < bg.mean() + 9) & (lum > bg.mean() * .42))
n, lab, st, ce = cv2.connectedComponentsWithStats((~back).astype(np.uint8), connectivity=8)
big = sorted(sorted(range(1, n), key=lambda i: -st[i, 4])[:8], key=lambda i: (ce[i][1] > H / 2, ce[i][0]))
assert len(big) == 8 and st[big, 4].min() * 2 > st[big, 4].max(), '사람 여덟을 못 나눴다'
S = A.height / np.mean([st[i, 3] for i in big]); out = Image.new('RGBA', (CW * 4, CH * 2)); info = []
for k, i in enumerate(big):
    x, y, w, h = st[i, :4]; near = np.zeros((H, W), bool); near[max(0, y - 2):y + h + 2, max(0, x - 2):x + w + 2] = True
    m = (lab == i) | (near & (lab > 0) & (st[lab, 4] < 400) & (st[lab, 4] > 6))
    a = np.zeros((h, w, 4), np.float32); q = m[y:y + h, x:x + w]; a[q, :3] = im[y:y + h, x:x + w][q]; a[q, 3] = 255
    t = cv2.resize(a, (round(w * S), round(h * S)), interpolation=cv2.INTER_AREA); al = t[..., 3:]; t[..., :3] = np.where(al > 0, t[..., :3] / np.maximum(al / 255, 1e-6), 0); al[al < 40] = 0
    s = Image.fromarray(t.clip(0, 255).round().astype(np.uint8)); hx = np.where(np.asarray(s)[:24, :, 3].max(0) > 90)[0]; X = round(A.head - (hx.min() + hx.max()) / 2)
    out.alpha_composite(s, (k % 4 * CW + X, k // 4 * CH + FLOOR - s.height)); info.append((X, s.size))
out.save(A.out, optimize=True); print('배율', round(S, 3), info)
