# -*- coding: utf-8 -*-
"""걷기 5번이나 7번 칸을 반대 걸음(1번 · 3번)의 같은 자세로 다시 짓는다. 4→5번이 거의 같아 멈칫하거나 7번에서 두 발이 포개져 안 읽힐 때만 쓴다.
  py -3 -X utf8 tools/sprite-kit/order/half-step.py <받은 걷기 그림> 5|7 [--by 1.3]
다리의 멀고 가까움은 밝기로만 갈린다: 가까운 다리가 된 쪽을 밝힌다. 먼 다리 그늘은 이어서 farshade.py 로 넣는다(5번 앞다리는 여기서 함께). 받은 그림은 …-5번짓기전.png 꼴로 남는다."""
import os, shutil, sys
import cv2, numpy as np
from PIL import Image
src, c = sys.argv[1], int(sys.argv[2]); by = float(sys.argv[sys.argv.index('--by') + 1]) if '--by' in sys.argv else 1.3
assert c in (5, 7); keep = src.replace('.png', '-받은그대로.png'); raw = src.replace('.png', f'-{c}번짓기전.png')
if not os.path.exists(raw): shutil.copy2(keep if os.path.exists(keep) else src, raw)
a = np.asarray(Image.open(raw).convert('RGB')).copy(); H, W = a.shape[:2]; x0, x1 = W * (c - 5) // 4, W * (c - 4) // 4; cell = a[:H // 2, x0:x1].copy()
on = (np.abs(cell.astype(int) - a[3, 3].astype(int)).sum(2) > 40).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(on); on = lb == 1 + int(np.argmax(st[1:, 4]))
ys = np.flatnonzero(on.any(1)); top, bot = ys[0], ys[-1]; h = bot - top; near, far = np.zeros_like(on), np.zeros_like(on)
if c == 5:  # 벌린 걸음: 몸 가운데에서 뒤쪽이 가까운 다리가 된다. 붉은 무기(채찍)는 건드리지 않는다
    mid = int(np.average(np.arange(on.shape[1]), weights=on[int(top + h * .3):int(top + h * .6)].sum(0))); a1, a2 = int(top + h * .69), int(top + h * .74)
    near[a1:bot + 1, :mid] = on[a1:bot + 1, :mid]; far[a2:bot + 1, mid:] = on[a2:bot + 1, mid:]; near &= ~((cell[..., 0] > 150) & (cell[..., 1] < 80))
else:  # 지나는 걸음: 바닥을 딛은 다리를 따라 올라가고, 나머지(든 다리)가 가까운 다리가 된다
    stand = np.zeros_like(on); foot = np.flatnonzero(on[bot - 3]); run = np.split(foot, np.flatnonzero(np.diff(foot) > 3) + 1)[0]; lo, hi, knee = run[0], run[-1], int(bot - h * .2)
    for y in range(bot, knee, -1):
        xs = np.flatnonzero(on[y]); xs = xs[(xs >= lo - 4) & (xs <= hi + 4)]
        if not len(xs): break
        if y < bot - h * .05 and xs[-1] - xs[0] > h * .12: xs = xs[xs <= xs[0] + h * .10]
        stand[y, xs] = True; lo, hi = xs[0], xs[-1]
    near[knee:bot + 1] = on[knee:bot + 1] & ~stand[knee:bot + 1]
w = cv2.GaussianBlur(near.astype(np.float32), (0, 0), 1.2) * near
out = np.clip(cell * (1 + (by - 1) * w - .26 * far)[..., None], 0, 255).astype(np.uint8); d = a[H // 2:H // 2 + H // 2, x0:x1]; d[...] = out[:d.shape[0]]
Image.fromarray(a).save(keep); shutil.copy2(keep, src); print(f'{c}번을 {c - 4}번에서 다시 지음 · 밝힌 화소 {int(near.sum())}')
