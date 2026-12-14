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
    if not seeds and which in ('left', 'right'):  # 뒤로 든 신이 디딘 무릎에 닿은 칸(2·6번): 왼쪽으로 튀어나온 신이 든 다리, 바닥의 신이 디딘 다리다
        y = top + round(H * .62); l = np.zeros(a[y:].shape, np.int32); foot = floor - round(H * .16); body = np.where(a[foot:])[1].min()
        out = a[y:foot].copy(); out[:, max(0, body - round(H * .04)):] = False; l[:foot - y][out] = 1; l[foot - y:][a[foot:]] = 2
        if (l == 1).sum() > H * .6: seeds = (y, l, np.array([[0] * 5, [0, 0, 1, 1, 9], [2, 0, 1, 2, 9]]), [1, 2])
    if not seeds: return None
    y, l, s, big = seeds; lo = {i: s[i, 1] + s[i, 3] for i in big}; mid = {i: s[i, 0] + s[i, 2] / 2 for i in big}
    far = {'left': min(big, key=mid.get), 'right': max(big, key=mid.get), 'up': min(big, key=lo.get), 'down': max(big, key=lo.get)}[which]
    near = next(i for i in big if i != far); k = 4
    mark = np.zeros(a.shape, np.int32); mark[~a] = 4; mark[:hip][a[:hip]] = 3; mark[y:][l == far] = 1; mark[y:][l == near] = 2
    rgb = np.where(a[..., None], c[..., :3], 0).astype(np.uint8); up = lambda v, i: cv2.resize(v, None, fx=k, fy=k, interpolation=i)
    m = up(mark.astype(np.float32), cv2.INTER_NEAREST).astype(np.int32); cv2.watershed(up(rgb, cv2.INTER_CUBIC), m)
    vote = np.stack([(m == i).reshape(a.shape[0], k, a.shape[1], k).sum((1, 3)) for i in (1, 2, 3)]); m = a & (vote.argmax(0) == 0) & (vote.sum(0) > 0); lost = (c[..., 3] > 0) & ~a; lost[:floor - round(H * .12)] = False  # 가는 것을 걷을 때 빠진 신코를 그 다리에 돌려준다
    for _ in range(5): m = m | lost & (cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    return m
def level(c, m):
    v = c[m][:, :3].astype(float) @ (.299, .587, .114); return float(np.median(v[v > 30])) if (v > 30).sum() > 30 else None
def darken(d, m, f, blue=0., bare=True):
    """먼 다리를 f 배로. 맨살은 잿빛이 아니라 붉은 그늘로, 허벅지 위쪽 끝은 서서히(12-14 맨다리 장수: 허벅지 가운데서 잿빛이 뚝 끊겼다)"""
    ys = np.where(m.any(1))[0]; w = np.clip((np.arange(len(m)) - ys.min()) / (.16 * (ys.max() - ys.min()) + 1), 0, 1)[:, None].repeat(m.shape[1], 1)[m][:, None]
    c = d[m, :3].astype(float); skin = (bare & (c[:, 0] > 120) & (c[:, 0] > c[:, 1] * 1.12) & (c[:, 1] > c[:, 2] * 1.05) & (c[:, 0] - c[:, 2] < 130))[:, None]
    k = np.where(skin, [f + .05, f - .03, f - .05], [f, f, f + blue]); d[m, :3] = np.clip(c * (1 - w + w * k), 0, 255).round().astype(np.uint8)
def climb(c, m):
    """맨다리는 허벅지가 골반까지 이어진다: 다리 덩이의 맨 위에서 비슷한 빛깔을 따라 위로 올라가며 더한다(짙은 윤곽은 넘지 않는다)"""
    a = c[..., 3] > 0; ys = np.where(a.any(1))[0]; H = ys.max() - ys.min(); top = np.where(m.any(1))[0].min(); rgb = c[..., :3].astype(float); lit = a & (rgb @ np.array([.299, .587, .114]) > 48); m = m.copy()
    seed = m[top:top + 5] & lit[top:top + 5]
    if seed.sum() < 8: return m
    ref = np.median(rgb[top:top + 5][seed], 0); ok = lit & (np.abs(rgb - ref).max(-1) < 52); lo = ys.min() + round(H * .44); ok[:lo] = False; ok[top + round(H * .08):] = False; n, l = cv2.connectedComponents((ok | (m & lit)).astype(np.uint8), connectivity=4); ids = np.unique(l[top:top + 5][seed]); up = ok & np.isin(l, ids[ids > 0])
    return m | up | (cv2.dilate(up.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & a & ~lit & (np.arange(len(m))[:, None] < top + round(H * .08))
def flesh(q): return (q[:, 0] > 140) & (q[:, 0] > q[:, 1] * 1.2) & (q[:, 0] - q[:, 2] < 125) & (q[:, 2] > 70)
def gentle(cells, far, pal, f):
    """원화가 두 다리를 이미 같은 물감으로 그렸으면 물감은 그대로 두고 그늘만 넣는다(알영 두 번째 걷기: 되칠하다 정강이에 살빛 얼룩이 앉고 앞자락까지 붉어졌다). 다리에 붙은 자락은 뺀다"""
    lum = np.array([.299, .587, .114]); out, gains = [], []
    for k, c in enumerate(cells):
        d, m = c.copy(), far[k]; out.append(d)
        if m is None: gains.append(None); continue
        v = c[..., :3].astype(float); lit = m & (v @ lum > 45); dist = lambda g: np.sqrt(((v[lit][:, None] * g - pal[None]) ** 2).sum(-1)).min(1); g = min(np.arange(.9, 1.9, .05), key=lambda g: dist(g).mean()); gains.append(round(float(g), 2))
        if g > 1.2: return None
        odd = np.zeros_like(m); odd[lit] = (v[lit][:, 1] > v[lit][:, 0] * .98) & (v[lit][:, 1] > v[lit][:, 2] * 1.05); n, l, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(odd.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), connectivity=8)
        for i in range(1, n):
            if st[i, 4] > 24: m = m & ~(cv2.dilate((l == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
        n, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8); m = l == 1 + st[1:, 4].argmax() if n > 1 else m; darken(d, m, f * g)
    return out, gains
def even(cells, bare, f=.8):
    """먼 다리 여덟을 가까운 다리의 물감으로 되돌린 뒤 같은 만큼 그늘지운다. 원화가 먼 다리를 칸마다 다른 밝기로 그리거나(알영 1·2·8번은 짙고 4·5번은 밝다) 허벅지를 잿빛으로 그려도 한 걸음이 한 벌이 된다.
    bare 는 맨다리인가. 바지 입은 다리를 살처럼 붉게 그늘지우면 베이지 바지가 맨살로 보인다(오이)"""
    far = [far_mask(c, FAR[k]) for k, c in enumerate(cells)]; near = [far_mask(cells[k], FAR[(k + 4) % 8]) for k in range(8)]; lum = np.array([.299, .587, .114]); far = [climb(c, m) if bare and m is not None and k not in (1, 5) else m for k, (c, m) in enumerate(zip(cells, far))]
    paint = np.concatenate([cells[k][m][:, :3] for k, m in enumerate(near) if m is not None]).astype(np.float32); paint = paint[paint @ lum > 60]
    _, _, pal = cv2.kmeans(paint, 12, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, .5), 4, cv2.KMEANS_PP_CENTERS); out, gains = [], []
    if bare:
        soft = gentle(cells, far, pal, f)
        if soft: return soft[0], [k + 1 for k, m in enumerate(far) if m is None], soft[1]
    for k, c in enumerate(cells):
        d, m = c.copy(), far[k]; out.append(d)
        if m is None: gains.append(None); continue
        v = c[m][:, :3].astype(float); lit = v @ lum > 45; dist = lambda g: np.sqrt(((v[lit, None] * g - pal[None]) ** 2).sum(-1)); g = min(np.arange(.9, 1.9, .05), key=lambda g: dist(g).min(1).mean()); gains.append(round(float(g), 2))
        u = v.copy(); u[lit] *= g; D = np.sqrt(((u[:, None] - pal[None]) ** 2).sum(-1)); ys = np.where(m.any(1))[0]; row = np.where(m)[0]; i = D.argmin(1); fleshy = flesh(pal)
        if bare and k not in (1, 5) and fleshy.any():  # 잿빛으로 그려진 허벅지(든 정강이가 맨 위인 2·6번은 빼고)를 흰 신으로 잘못 보지 않는다
            j = np.where(fleshy, D, np.inf).argmin(1); at = np.arange(len(v)); up = (row < ys.min() + .42 * (ys.max() - ys.min())) & (D[at, j] < D[at, i] + 34); i = np.where(up, j, i)
        q = pal[i]; mix = np.where(flesh(q) & (bare == 1), .85, .5)[:, None]; u[lit] = ((1 - mix) * u + mix * q * ((u @ lum) / (q @ lum))[:, None])[lit]
        skin = bare & flesh(q); t = np.where(skin[:, None], [f + .05, f - .02, f - .04], [f, f, f + .02]); t[~lit] = 1
        w = np.clip((np.arange(len(m)) - ys.min()) / (.16 * (ys.max() - ys.min()) + 1), 0, 1)[:, None].repeat(m.shape[1], 1)[m][:, None]; d[m, :3] = np.clip(u * (1 - w + w * t), 0, 255).round().astype(np.uint8)
    return out, [k + 1 for k, m in enumerate(far) if m is None], gains
def balance(cells, most=.84, bare=True):
    """어둡게 한 뒤에도 먼 다리가 반 바퀴 짝의 같은 자리(가까운 다리)만큼 밝으면 마저 어둡게 한다(원화가 먼 다리를 더 밝게 그린 칸: 매화·송비·미르·달리 6번)"""
    out, did = [c.copy() for c in cells], []
    for k in range(8):
        far, near = far_mask(cells[k], FAR[k]), far_mask(cells[(k + 4) % 8], FAR[k])
        a, b = (None if m is None else level(cells[q], m) for q, m in ((k, far), ((k + 4) % 8, near)))
        if a is None or b is None or a <= b * most: continue
        f = max(.72, b * most / a); darken(out[k], far, f, 0., bare); did.append((k + 1, round(a / b, 2), round(f, 2)))
    return out, did
def shade(cells, keep=.82):
    out, missed = [], []
    for k, c in enumerate(cells):
        m = far_mask(c, FAR[k]); d = c.copy()
        if m is None: missed.append(k + 1)
        else: darken(d, m, keep, .03)
        out.append(d)
    return out, missed
