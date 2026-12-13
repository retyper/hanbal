"""걷기 여덟 칸에서 먼 다리만 한 단계 어둡게 한다. 두 다리가 같은 밝기면 어느 다리가 앞인지 안 읽혀 절뚝이는 것처럼 보인다(walk-lint W3).
다리는 화소에서 찾는다: 아래에서 올라가며 두 덩이로 갈라지는 곳을 씨앗으로 삼고, 허벅지는 그림의 빛깔 경계(watershed)를 따라 가른다.
"""
import cv2, numpy as np
# 칸마다 먼 다리가 어느 덩이인가: 왼쪽, 오른쪽, 든 발(up), 디딘 발(down)
FAR = ['left', 'left', 'up', 'right', 'right', 'right', 'down', 'left']
def far_mask(c, which):
    a = c[..., 3] > 0; ys, xs = np.where(a); top, floor = ys.min(), ys.max(); H = floor - top; hip = top + round(H * .6); seeds = None
    for y in range(floor - 4, hip + round(H * .06), -1):  # 두 다리가 아직 떨어져 있는 가장 높은 줄
        n, l, s, _ = cv2.connectedComponentsWithStats(a[y:].astype(np.uint8), connectivity=8)
        big = [i for i in range(1, n) if s[i, 4] > H * .35]
        if len(big) == 2: seeds = (y, l, s, big)
        elif seeds and len(big) < 2: break
    if not seeds and which in ('up', 'down'):  # 지나가는 칸은 두 신이 겹칠 수 있다: 정강이 높이의 왼쪽 끝이 디딘 다리, 오른쪽 끝이 든 다리다
        y = floor - round(H * .24); l = np.zeros(a[y:].shape, np.int32)
        for r in range(H * 10 // 100):
            x = np.where(a[y + r])[0]
            if x.size: l[r, x[:max(1, x.size // 3)]] = 1; l[r, x[-max(1, x.size // 3):]] = 2
        l[floor - y - round(H * .05):floor - y + 1][a[floor - round(H * .05):floor + 1]] = 1
        seeds = (y, l, np.array([[0] * 5, [0, 0, 1, 2, 9], [2, 0, 1, 1, 9]]), [1, 2])
    if not seeds: return None
    y, l, s, big = seeds; lo = {i: s[i, 1] + s[i, 3] for i in big}; mid = {i: s[i, 0] + s[i, 2] / 2 for i in big}
    far = {'left': min(big, key=mid.get), 'right': max(big, key=mid.get), 'up': min(big, key=lo.get), 'down': max(big, key=lo.get)}[which]
    near = next(i for i in big if i != far); k = 4
    mark = np.zeros(a.shape, np.int32); mark[~a] = 4; mark[:hip][a[:hip]] = 3; mark[y:][l == far] = 1; mark[y:][l == near] = 2
    rgb = np.where(a[..., None], c[..., :3], 0).astype(np.uint8); up = lambda v, i: cv2.resize(v, None, fx=k, fy=k, interpolation=i)
    m = up(mark.astype(np.float32), cv2.INTER_NEAREST).astype(np.int32); cv2.watershed(up(rgb, cv2.INTER_CUBIC), m)
    vote = np.stack([(m == i).reshape(a.shape[0], k, a.shape[1], k).sum((1, 3)) for i in (1, 2, 3)]); return a & (vote.argmax(0) == 0) & (vote.sum(0) > 0)
def shade(cells, keep=.82):
    out, missed = [], []
    for k, c in enumerate(cells):
        m = far_mask(c, FAR[k]); d = c.copy()
        if m is None: missed.append(k + 1)
        else: d[m, :3] = (d[m, :3] * np.array([keep, keep, keep + .03])).round().astype(np.uint8)
        out.append(d)
    return out, missed
