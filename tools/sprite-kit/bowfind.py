"""활을 쥔 손과 활채 두 끝을 화소에서 찾는다. 시위를 얹을 때(order/bowstring.py)와 걷는 동안 활이 흔들리는지 잴 때(walk-lint W5) 같이 쓴다."""
import math
import cv2, numpy as np
def segs(row): x = np.where(np.diff(np.concatenate([[0], row.astype(int), [0]])))[0]; return list(zip(x[::2], x[1::2] - 1))
def skin(a): l = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2LAB).astype(int); return (a[..., 3] > 200) & (l[..., 0] > 125) & (l[..., 1] > 137) & (l[..., 2] > 141)
def bow(a):
    """활 쥔 손과 활채 양 끝. 손은 살빛 덩이 가운데 위아래로 가는 활채가 길게 이어지는 것을 고른다(기운 활도 된다)"""
    on = a[..., 3] > 200; n, lab, st, ce = cv2.connectedComponentsWithStats(skin(a).astype(np.uint8), connectivity=8); best = (0, None, None)
    for i in range(1, n):
        if not (12 <= st[i, 4] <= 400 and st[i, 2] < 24 and st[i, 3] < 24): continue
        hx, hy = ce[i]; tips, reach = [], []
        for d in (-1, 1):
            found = None
            for off in range(4, 13):  # 손 바로 위아래의 가는 토막에서 시작한다
                y = round(hy) + d * off
                if not 0 < y < a.shape[0] - 1: break
                c = [q for q in segs(on[y]) if q[1] - q[0] < 9 and abs((q[0] + q[1]) / 2 - hx) < 14]
                if c: found = (*max(c, key=lambda q: q[1]), y); break
            if not found: break
            last, slope = found, 0.
            while 0 < last[2] + d < a.shape[0] - 1:
                y = last[2] + d; mid = (last[0] + last[1]) / 2 + slope
                c = [q for q in segs(on[y]) if q[0] <= last[1] + 2 and q[1] >= last[0] - 2 and q[1] - q[0] < 12]
                if not c: break
                q = min(c, key=lambda q: abs((q[0] + q[1]) / 2 - mid)); slope = slope * .7 + ((q[0] + q[1]) / 2 - (last[0] + last[1]) / 2) * .3; last = (*q, y)
            tips.append(((last[0] + last[1]) // 2, last[2])); reach.append(math.dist(tips[-1], (hx, hy)))
        if len(tips) == 2 and min(reach) > best[0]: best = (min(reach), (hx, hy), tips)
    return best[1] or (0, 0), best[2]
