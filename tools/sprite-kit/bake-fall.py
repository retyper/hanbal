"""여장수 쓰러짐 여덟 칸(4×2 원화 한 장)을 감상실 칸(360×224 · 뿌리 x 132 · 바닥 y 207)으로 굽는다.

규칙: 등을 돌리며 왼쪽으로 무너져 뒷모습으로 눕는다 (머리 왼쪽 · 발 오른쪽 · docs/realm/production/ART-SKELETON.md §9).
  · 배율은 여덟 칸 하나. 서 있는 2번 칸의 정수리~발바닥을 지금 서기 칸 키에 맞춘다(무기 끝은 빼고 잰다).
  · 1~4번은 두 발의 자리를 지키고, 5~8번은 몸이 길어지는 만큼 가운데로 옮겨 칸 밖으로 안 나가게 한다.
쓰는 법: py -3 -X utf8 tools/sprite-kit/bake-fall.py <원화.png> <나갈 fall.png> --top <2번 칸 정수리 y> [--height 138]
"""
import argparse
import cv2, numpy as np
from PIL import Image
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--top', type=int, required=True); p.add_argument('--height', type=float, default=138)
p.add_argument('--cut', action='append', default=[], help='몸과 붙은 무기를 떼는 금: "칸:x,y;x,y;..." (원화 좌표 · 금 아래가 땅에 놓인 물건)')
p.add_argument('--neck', default='', help='누운 칸의 목 자리 "7:118;8:128" = 발끝에서 목까지(구운 화소). 그 아래 몸을 --body 길이로 줄인다')
p.add_argument('--body', default='7:104;8:112', help='목 아래 몸 길이(구운 화소). 선 키 138 에 머리 38 이면 100 이고 발끝이 펴진 만큼 더한다')
p.add_argument('--cell', default='360x224:132:207', help='칸 가로x세로:뿌리 x:바닥 y. 대표 장수의 두 배 판(raid/reaction-*.png)은 480x448:240:408')
A = p.parse_args()
pair = lambda q: {int(t.split(':')[0]): float(t.split(':')[1]) for t in q.split(';') if t}
NECK, BODY = pair(A.neck), pair(A.body)
_c = A.cell.split(':'); (CW, CH), ROOT, FLOOR = map(int, _c[0].split('x')), int(_c[1]), int(_c[2])
im = np.asarray(Image.open(A.src).convert('RGB')).astype(np.int16); H, W = im.shape[:2]
bg = np.median(np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3)]), 0)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# 배경과 바닥 그림자: 배경 빛깔(푸른 기 도는 회녹)이면서 배경보다 밝지 않은 것
tint = (g - r >= -1) & (np.abs(g - b) < 14) & (im.mean(-1) < bg.mean() + 9) & (im.mean(-1) > bg.mean() * .42)
near = np.abs(im - bg).max(-1) < 13
back = cv2.morphologyEx((near | tint).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
ink = ~back
n, lab, st, ce = cv2.connectedComponentsWithStats(ink.astype(np.uint8), connectivity=8)
keep = np.zeros(n, bool); keep[1:] = st[1:, 4] >= 60
ink = keep[lab]
row = [(0, H // 2), (H // 2, H)]
# 줄 금: 잉크가 가장 적은 가로줄
mid = np.argmin(ink[int(H * .40):int(H * .60)].sum(1) + np.abs(np.arange(int(H * .60) - int(H * .40)) - H * .1) * .01) + int(H * .40)
cells = []
for y0, y1 in ((0, mid), (mid, H)):
    col = ink[y0:y1].sum(0) > 0
    edge = [0]
    for k in (1, 2, 3):
        a, z = int(W * (k / 4 - .07)), int(W * (k / 4 + .07)); gap = np.where(~col[a:z])[0]
        if len(gap) == 0: raise SystemExit(f'칸 사이가 붙었다: 줄 {y0} 칸 {k}')
        run = np.split(gap, np.where(np.diff(gap) > 1)[0] + 1); best = max(run, key=len); edge.append(a + int(best.mean()))
    edge.append(W); cells += [(edge[k], y0, edge[k + 1], y1) for k in range(4)]
CUT = {int(q.split(':')[0]): np.array([[float(v) for v in t.split(',')] for t in q.split(':')[1].split(';')]) for q in A.cut}
def parts(c):
    """몸(가장 큰 덩어리)과 떨어진 물건을 가른다."""
    x0, y0, x1, y1 = c; m = ink[y0:y1, x0:x1].astype(np.uint8); line = CUT.get(cells.index(c) + 1)
    if line is not None:
        low = (np.arange(y0, y1)[:, None] >= np.interp(np.arange(x0, x1), line[:, 0], line[:, 1])[None]) & (m > 0); return (m > 0) & ~low, low
    k, l, s, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    big = 1 + int(np.argmax(s[1:, 4])); floor = s[big, 1] + s[big, 3]
    item = [i for i in range(1, k) if i != big and s[i, 4] > 250 and s[i, 1] + s[i, 3] > floor + 4]
    return (m > 0) & ~np.isin(l, item), np.isin(l, item)
c2 = cells[1]; body2, _ = parts(c2); foot2 = c2[1] + np.where(body2.any(1))[0].max()
S = A.height / (foot2 + 1 - A.top)
out = Image.new('RGBA', (CW * 4, CH * 2)); info = []
def shrink(c, m, squash=None):
    # squash=(발끝에서 목까지, 바라는 길이): 생성 그림은 누우면 몸통·다리만 길어진다(선 키의 1.2~1.3배 · 12-13) → 머리는 두고 목 아래만 줄인다
    x0, y0, x1, y1 = c; a = np.zeros((y1 - y0, x1 - x0, 4), np.float32); a[m, :3] = im[y0:y1, x0:x1][m]; a[m, 3] = 255
    ys, xs = np.where(m); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    hh = max(1, round(a.shape[0] * S)); size = lambda q, w: cv2.resize(q, (max(1, round(w)), hh), interpolation=cv2.INTER_AREA)
    if squash and squash[0] > squash[1]:
        n = round(a.shape[1] - squash[0] / S); t = np.hstack([size(a[:, :n], n * S), size(a[:, n:], squash[1])])
    else: t = size(a, a.shape[1] * S)
    al = t[..., 3:]; t[..., :3] = np.where(al > 0, t[..., :3] / np.maximum(al / 255, 1e-6), 0); al[al < 40] = 0
    return Image.fromarray(t.clip(0, 255).round().astype(np.uint8)), xs.min(), ys.min(), ys.max()
for i, c in enumerate(cells):
    body, item = parts(c); sq = (NECK[i + 1], BODY[i + 1]) if i + 1 in NECK else None; spr, bx, _, by = shrink(c, body, sq); al = np.asarray(spr)[..., 3] > 90
    feet = np.where(al[-max(3, round(8)):].any(0))[0]; fc = (feet.min() + feet.max()) / 2; ac = spr.width / 2
    t = [0, 0, 0, .15, .45, .7, .9, 1][i]; x = round(ROOT - (fc * (1 - t) + ac * t)); x = min(max(3, x), CW - 3 - spr.width)
    cell = Image.new('RGBA', (CW, CH)); cell.alpha_composite(spr, (x, FLOOR - spr.height))
    if item.any():
        it, ix, iy, _ = shrink(c, item); at = (ix - bx) * S + it.width / 2
        if sq and sq[0] > sq[1]: n = spr.width - sq[1]; at = n + (at - n) * sq[1] / sq[0] if at > n else at
        y = FLOOR + round((iy - by) * S); y = min(y, CH - 2 - it.height); cell.alpha_composite(it, (min(max(2, x + round(at - it.width / 2)), CW - 2 - it.width), y))
    bb = cell.getbbox(); info.append((i + 1, bb)); out.alpha_composite(cell, (i % 4 * CW, i // 4 * CH))
    if bb[0] < 2 or bb[2] > CW - 2 or bb[1] < 2: print('칸 끝에 닿음', i + 1, bb)
out.save(A.out, optimize=True); print('배율', round(S, 4), info)
