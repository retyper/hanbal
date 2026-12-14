"""걷기 여덟 칸에서 먼 다리만 한 단계 어둡게 한다. 두 다리가 같은 밝기면 어느 다리가 앞인지 안 읽혀 절뚝이는 것처럼 보인다(walk-lint W3).
다리는 화소에서 찾는다: 아래에서 올라가며 두 덩이로 갈라지는 곳을 씨앗으로 삼고, 허벅지는 그림의 빛깔 경계(watershed)를 따라 가른다.
"""
import cv2, numpy as np
# 칸마다 먼 다리가 어느 덩이인가: 왼쪽, 오른쪽, 든 발(up), 디딘 발(down)
FAR = ['left', 'left', 'up', 'right', 'right', 'right', 'down', 'left']
def legs_only(a):
    """활이나 칼처럼 가는 것을 걷어 낸다. 늘어뜨린 활 끝이 다리로 세여 2번은 두 다리가 다 어둡고 6번은 활만 어두웠다(12-14)"""
    e = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)); p = np.pad(a.astype(np.uint8), ((0, 12), (0, 0)), mode='edge')
    o = (cv2.dilate(cv2.morphologyEx(p, cv2.MORPH_OPEN, e(9)), e(5))[:-12] > 0) & a; n, l, s, _ = cv2.connectedComponentsWithStats(o.astype(np.uint8), connectivity=8)
    return l == 1 + s[1:, 4].argmax()
def far_mask(c, which):
    a = legs_only(c[..., 3] > 0); ys, xs = np.where(a); top, floor = ys.min(), ys.max(); H = floor - top; hip = top + round(H * .6); seeds = None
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
def level(c, m):
    v = c[m][:, :3].astype(float) @ (.299, .587, .114); return float(np.median(v[v > 30])) if (v > 30).sum() > 30 else None
def balance(cells, most=.84):
    """어둡게 한 뒤에도 먼 다리가 반 바퀴 짝의 같은 자리(가까운 다리)만큼 밝으면 마저 어둡게 한다(원화가 먼 다리를 더 밝게 그린 칸: 매화·송비·미르·달리 6번)"""
    out, did = [c.copy() for c in cells], []
    for k in range(8):
        far, near = far_mask(cells[k], FAR[k]), far_mask(cells[(k + 4) % 8], FAR[k])
        a, b = (None if m is None else level(cells[q], m) for q, m in ((k, far), ((k + 4) % 8, near)))
        if a is None or b is None or a <= b * most: continue
        f = max(.72, b * most / a); out[k][far, :3] = (out[k][far, :3] * f).round().astype(np.uint8); did.append((k + 1, round(a / b, 2), round(f, 2)))
    return out, did
def shade(cells, keep=.82):
    out, missed = [], []
    for k, c in enumerate(cells):
        m = far_mask(c, FAR[k]); d = c.copy()
        if m is None: missed.append(k + 1)
        else: d[m, :3] = (d[m, :3] * np.array([keep, keep, keep + .03])).round().astype(np.uint8)
        out.append(d)
    return out, missed
