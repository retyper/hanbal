# -*- coding: utf-8 -*-
"""걷기 5~8번에서 먼 다리(5 앞 · 6 딛은 · 7 딛은 · 8 뒤에 딛은)에 그늘을 더한다. 자세는 맞는데 먼 다리를 가까운 다리만큼 밝게 칠한 그림에만 쓴다(walk-lint W3 이 「거의 같습니다」).
  py -3 -X utf8 tools/sprite-kit/order/farshade.py <받은 걷기 그림> 6,8 [--by .16]      받은 그대로는 …-받은그대로.png 로 둔다. 다시 돌려도 겹쳐 어두워지지 않는다"""
import hashlib, os, shutil, sys
import cv2, numpy as np
from PIL import Image
src = sys.argv[1]; todo = [int(c) for c in sys.argv[2].split(',')]; by = float(sys.argv[sys.argv.index('--by') + 1]) if '--by' in sys.argv else .16
keep = src.replace('.png', '-받은그대로.png'); mark = src.replace('.png', '-그늘.sha1')
sha = lambda p: hashlib.sha1(open(p, 'rb').read()).hexdigest()
# 12-15: 다시 받은 걷기를 같은 이름에 두면 옛 「받은그대로」가 새 그림을 덮었다(한결 두 번). 지금 그림이 이 도구가 마지막에 쓴 것이 아니면 새로 받은 것이다
if not os.path.exists(keep) or not (os.path.exists(mark) and open(mark).read().strip() == sha(src)): shutil.copy2(src, keep)
a = np.asarray(Image.open(keep).convert('RGB')).copy(); H, W = a.shape[:2]
for c in todo:
    assert 5 <= c <= 8; x0, x1 = W * (c - 5) // 4, W * (c - 4) // 4; cell = a[H // 2:, x0:x1]
    on = (np.abs(cell.astype(int) - a[3, 3].astype(int)).sum(2) > 40).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(on); on = lb == 1 + int(np.argmax(st[1:, 4]))
    ys = np.flatnonzero(on.any(1)); bot, h = ys[-1], ys[-1] - ys[0]; knee = int(bot - h * .20); m = np.zeros_like(on)
    # 바닥에서 위로 한 줄씩 따라 올라간다: 아래 줄에 닿은 덩이만. 든 발은 바닥에서 시작하지 않으니 빠진다
    foot = np.flatnonzero(on[bot - 3]); runs = np.split(foot, np.flatnonzero(np.diff(foot) > 3) + 1); run = runs[-1] if c == 5 else runs[0]; lo, hi = run[0], run[-1]; wide = hi - lo
    for y in range(bot, knee, -1):
        xs = np.flatnonzero(on[y]); xs = xs[(xs >= lo - 4) & (xs <= hi + 4)]
        if not len(xs): break
        if y < bot - h * .05 and xs[-1] - xs[0] > h * .12: xs = xs[xs <= xs[0] + h * .10] if c in (6, 7, 8) else xs[xs >= xs[-1] - h * .12]
        m[y, xs] = True; lo, hi = xs[0], xs[-1]
    g = np.minimum(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.2) * 1.3, 1) * on * np.clip((np.arange(len(on)) - knee) / (h * .05), 0, 1)[:, None]
    v = cv2.cvtColor(cell.astype(np.float32) / 255, cv2.COLOR_RGB2LAB); v[..., 0] *= 1 - by * g; v[..., 1:] *= (1 - by * .5 * g)[..., None]
    out = (cv2.cvtColor(v, cv2.COLOR_LAB2RGB).clip(0, 1) * 255).round().astype(np.uint8); cell[...] = np.where(g[..., None] > .01, out, cell); print(f'{c}번 그늘 {int(m.sum())}화소')
Image.fromarray(a).save(src); open(mark, 'w').write(sha(src))
