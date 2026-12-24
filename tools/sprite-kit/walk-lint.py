#!/usr/bin/env python3
"""걷기 8칸 검사기: 화소만 보고 잰다.

왜 새로 짰나: new-cast-gate.py 는 이름별 예외와 손으로 찍은 발 좌표 때문에, 형이 「걷기가 이상하다」고
돌려보낸 마리·아름을 「실패 0」으로 통과시켰다(2026-12-13). 그래서 이 파일에는
  · 장수 이름이 없다(예외도, 이름별 문턱도 없다). 모든 장수가 같은 문턱을 쓴다.
  · 손으로 찍은 좌표를 받지 않는다. 발·다리·얼굴·무기는 전부 그 칸의 화소에서 찾는다.
  · 못 재면 「판정 못 함」이라고 적고 종료 코드도 0 이 아니게 한다. 통과로 치지 않는다.

쓰기
  py -3 -X utf8 walk-lint.py --motions public/realm/omake/motions.json [--only a,b] [--json 결과.json] [--report 폴더]
  py -3 -X utf8 walk-lint.py --sheet walk.png --cell 360x224 --cols 4 [--facing left]
  --approved a,b  형이 승인한 장수. 판정은 그대로 두고 요약에 「승인됨 · 그래도 이 흠」이라고만 덧붙인다.
  --seen W3,W5    사람이 눈으로 본 규칙. 그 규칙의 「판정 못 함」만 종료 코드에서 뺀다(흠은 못 뺀다).
종료 코드: 0 흠 없음·모두 잼 / 1 흠 있음 / 2 흠은 없지만 못 잰 규칙이 있음 / 3 입력이 잘못됨

걷기 약속(오른쪽을 본다): 1 디딤 · 2 실음 · 3 지나감 · 4 넘김(든 발이 앞으로) / 5~8 은 다리만 바꾼 같은 것.
디딤이 1번이 아닌 띠도 있어서(발이 가장 벌어진 짝을 찾아) 차례를 돌려 맞춘 뒤 잰다.
"""
import argparse, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.cluster.hierarchy import fcluster, linkage
from scipy.cluster.vq import kmeans2
from scipy.optimize import linprog
sys.path.insert(0, str(Path(__file__).resolve().parent)); import bowfind

# ── 문턱 ────────────────────────────────────────────────────────────────────────────────────────
# 길이는 모두 키(H) 몫이다. 근거는 2026-12-13 의 25벌(첫 커밋 8b245457a 의 그림) 분포와 형의 판정.
T = dict(
    W1_span=0.12,    # 발 벌어짐 짝 차이. 짝이 맞는 여섯 벌은 .05~.11, 8번이 디딤인 벌은 .13~.35
    W1_lift=0.06,    # 든 발 높이 짝 차이. 짝이 맞는 벌은 .04 아래, 어긋난 벌은 .065 위
    W1_iou=0.55,     # 아랫몸 윤곽 겹침(가로로 맞춘 뒤). 짝이 맞는 벌은 .57 위
    W2_small=0.55,   # 이웃 변화 / 여덟 칸 가운데값. 이보다 작으면 되풀이. 8번에 디딤을 또 그린 벌은 .27~.55
    W2_half=0.75,    # 다만 반대쪽 반 바퀴의 같은 자리도 이보다 작으면 좌우가 같은 걸음이라 절지 않는다(참고로만 적음)
    W2_same=0.15,    # 짝과 무관하게 거의 같은 그림을 또 쓴 것. 단비 8→1 이 .12, 나머지는 모두 .15 위
    W2_big=1.60,     # 이웃 변화 / 가운데값. 25벌은 모두 1.46 아래이고 눈으로도 이쪽으로 튀는 벌은 없었다
    W3_swap=2.5,     # 짝지은 두 칸의 같은 자리 다리 밝기 차이(0~100). 불합격 아름 두 벌의 5·6·7번은 -.2~1.9,
                     # 다리가 제대로 바뀌는 벌(아라·소리·소서노·오이와 마리·아름의 새 판)은 3.8~11
    W4_head=0.085, W4_body=0.10, W4_thigh=0.14, W4_shin=0.22,   # 띠 색 거리(두 짝 넘게 걸려야 흠). 별 허벅지 .15·.16,
                     # 마리 정강이 .22~.30. 앞뒤 다리 명암만 다른 아라의 정강이는 한 짝만 넘는다
    W4_one=0.13,     # 머리 띠에서 한 칸만 나머지와 이만큼 다르면 흠(고은 5번 머리 .14, 나머지 .09 아래)
    W5_jump=8.0,     # 무기 기울기 이웃 차이(도). 성한 벌은 7 아래, 별은 24~26
    W6_ncc=0.937,    # 얼굴 무리끼리 닮음. 같은 그림 무리 안은 .95 위, 형이 승인한 말갈기의 두 무리 사이가 .940, 마리 .87
    W6_one=0.93,     # 한 칸만 떨어져 나오면 견준 수가 적어 흔들린다(오이 6번 .936 은 눈으로 같은 얼굴, 단비 6번 .91 은 다른 얼굴)
    W6_scale=0.055,  # 얼굴 크기 차이. 같은 그림 무리 안은 .04 안
    W7_ground=0.015, # 바닥 줄에서 뜬 높이(키 138 에서 2.07px). 25벌은 모두 2px 안
    W7_sway=0.035,   # 머리가 가운데값에서 벗어난 가로 거리(약 5px)
    W7_bob=0.024,    # 반 바퀴 짝의 머리 높이 차이(약 3.3px). 노을 7번 4.5px, 나머지는 3px 안
)
NAMES = dict(W1='반 바퀴 짝', W2='되풀이·튐', W3='앞뒤 다리', W4='옷·살 색', W5='무기 기울기', W6='머리', W7='발·뿌리')
W, HH, OX, OY = 640, 360, 320, 300   # 칸을 올려놓는 판. (OX,OY) = 뿌리(발 딛는 줄)
FAIL, OK, UNK = 'fail', 'ok', 'unknown'


def ell(k): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


# ── 입력 ────────────────────────────────────────────────────────────────────────────────────────
def place(img, x, y):
    t = Image.new('RGBA', (W, HH)); t.paste(img, (OX + round(x), OY + round(y))); return np.asarray(t).copy()


def from_motions(path, only=None, action='walk'):
    path = Path(path); root = path.parent.parent; data = json.loads(path.read_text('utf-8')); cache = {}
    for m in data['actors'] + data.get('additionalActors', []):
        if only and m['sprite'] not in only: continue
        cells = []
        for c in m['actions'].get(action, []):
            im = cache.setdefault(c['source'], None) or Image.open(root / c['source']).convert('RGBA'); cache[c['source']] = im
            x, y, w, h = c['crop']; s = im.crop((x, y, x + w, y + h)); size = (round(c['rect'][2]), round(c['rect'][3]))
            if s.size != size: s = s.resize(size, Image.LANCZOS)
            if c.get('flip'): s = s.transpose(Image.FLIP_LEFT_RIGHT)
            cells.append(place(s, c['rect'][0], c['rect'][1]))
        yield m['sprite'], m.get('name', m['sprite']), cells


def from_sheet(path, cell, cols, count=None, facing='right'):
    im = Image.open(path).convert('RGBA'); w, h = cell; rows = im.height // h; n = count or cols * rows
    crops = [im.crop((i % cols * w, i // cols * h, i % cols * w + w, i // cols * h + h)) for i in range(n)]
    crops = [c for c in crops if c.getbbox()]
    if facing == 'left': crops = [c.transpose(Image.FLIP_LEFT_RIGHT) for c in crops]
    bottoms = [np.where((np.asarray(c)[..., 3] > 128).sum(1) >= 2)[0].max() + 1 for c in crops]
    ground = int(np.median(bottoms))     # 낱장에는 뿌리가 없다: 바닥은 여덟 칸 발끝의 가운데값, 가로는 칸 가운데
    return [place(c, -w // 2, -ground) for c in crops]


# ── 화소에서 찾기 ────────────────────────────────────────────────────────────────────────────────
def body_mask(a):
    """가는 것(창대·활·칼끝)을 걷어 낸 몸. 바닥 아래를 늘려 발바닥은 깎이지 않게 한다."""
    p = np.pad(a.astype(np.uint8), ((0, 20), (0, 0)))
    o = cv2.dilate(cv2.morphologyEx(p, cv2.MORPH_OPEN, ell(7)), ell(3))[:-20] & a
    n, l, st, _ = cv2.connectedComponentsWithStats(o, connectivity=8)
    if n < 2: return a
    return np.isin(l, [i for i in range(1, n) if st[i, 4] > .02 * st[1:, 4].max()])


def split_legs(b, H):
    """발에서 위로 올라가며 두 다리가 갈라져 있는 가장 높은 줄을 찾는다 → (그 높이/H, 뒤, 앞) 또는 None(겹침·가려짐)"""
    for t in range(int(.34 * H), int(.06 * H), -1):
        n, l, st, ce = cv2.connectedComponentsWithStats(b[OY - t:].astype(np.uint8), connectivity=4)
        # 바닥에서 .21H 위에 떠 있는 덩이는 발이 아니라 매달린 것(노리개·올가미)
        big = [i for i in range(1, n) if st[i, 4] > .0035 * H * H and st[i, 1] <= 3 and t - (st[i, 1] + st[i, 3] - 1) <= .21 * H]
        if len(big) == 2:
            out = []
            for i in sorted(big, key=lambda i: ce[i][0]):
                m = np.zeros_like(b); m[OY - t:] = l == i; out.append(m)
            return t / H, out[0], out[1]
    return None


def over(c, bg=90):
    a = c[..., 3:].astype(np.float32) / 255; return c[..., :3] * a + bg * (1 - a)


def face_anchor(c, b, H):
    """얼굴 살덩이의 (오른쪽 끝, 위 끝). 투구 깃·흰 모자·살빛 옷과 헷갈리지 않게 얼굴이 있을 높이에 무게를 준다."""
    top = np.where(b.sum(1) >= 6)[0].min(); hsv = cv2.cvtColor(c[..., :3], cv2.COLOR_RGB2HSV)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    skin = (h <= 17) & (s > 50) & (s < 165) & (v > 185) & b; skin[:top] = False; skin[top + int(.36 * H):] = False
    n, l, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_CLOSE, ell(5)), connectivity=8)
    best = max(((int((skin & (l == i)).sum()) * np.exp(-(((st[i, 1] - top) / H - .12) / .07) ** 2), i) for i in range(1, n)), default=(0, 0))
    if best[0] < 12: return None
    return int(st[best[1], 0] + st[best[1], 2]), int(st[best[1], 1])


U = 2
SCALES = [round(.88 + .02 * i, 2) for i in range(13)]


def face_match(Tm, J, scales):
    best = (-1, 0, 0, 1.)
    for s in scales:
        t = Tm if s == 1 else cv2.resize(Tm, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
        if t.shape[0] > J.shape[0] or t.shape[1] > J.shape[1]: continue
        _, v, _, p = cv2.minMaxLoc(cv2.matchTemplate(J, t, cv2.TM_CCOEFF_NORMED))
        if v > best[0]: best = (v, p[0] + t.shape[1] / 2, p[1] + t.shape[0] / 2, s)
    return best


def faces(cells, bodies, H):
    """여덟 칸 얼굴을 서로 맞대 본다 → 닮음 표, 크기 비 표, 칸마다 머리 자리(px). 얼굴을 못 찾으면 None"""
    n = len(cells); an = [face_anchor(c, b, H) for c, b in zip(cells, bodies)]
    if sum(a is not None for a in an) < n: return None
    I = [cv2.resize(over(c).astype(np.float32), None, fx=U, fy=U, interpolation=cv2.INTER_CUBIC) for c in cells]
    w, h = int(.185 * H) * U, int(.195 * H) * U
    cen = [((r - .078 * H) * U, (t + .047 * H) * U) for r, t in an]
    def cut(i, c, pad=0):
        x, y = int(c[0] - w / 2), int(c[1] - h / 2); x0, y0 = max(0, x - pad), max(0, y - pad); return I[i][y0:y + h + pad, x0:x + w + pad], x0, y0
    # 1) 다른 칸과 가장 잘 맞는 칸을 본으로 삼아 나머지 자리를 다시 잡는다
    def seek(i):
        Tm, _, _ = cut(i, cen[i]); r = []
        for j in range(n):
            J, x0, y0 = cut(j, cen[j], int(.13 * H) * U); v, x, y, s = face_match(Tm, J, [.92, 1., 1.08]); r.append((v, x + x0, y + y0))
        return r
    runs = [seek(i) for i in range(n)]; k = int(np.argmax([np.median([r[0] for r in run]) for run in runs]))
    cen = [(r[1], r[2]) for r in runs[k]]
    # 2) 짝마다 닮음과 크기
    N, S = np.ones((n, n)), np.ones((n, n))
    for i in range(n):
        Tm, _, _ = cut(i, cen[i])
        for j in range(n):
            if i != j: J, _, _ = cut(j, cen[j], 6 * U); v = face_match(Tm, J, SCALES); N[i, j], S[i, j] = v[0], v[3]
    return (N + N.T) / 2, np.sqrt(S / S.T), np.array(cen) / U


def straight_lines(c, H):
    """곧은 선 조각을 이어 붙인 것들: (덮은 길이, 처음~끝, 각도, 가운데 x, y) 모두 키 몫. 칼·창·지팡이가 여기 잡힌다."""
    g = cv2.cvtColor(cv2.resize(over(c).astype(np.float32), None, fx=U, fy=U, interpolation=cv2.INTER_CUBIC).clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    ls = cv2.createLineSegmentDetector(cv2.LSD_REFINE_STD).detect(cv2.GaussianBlur(g, (0, 0), 1.2))[0]
    if ls is None: return []
    s = np.asarray(ls).reshape(-1, 4) / U; d = s[:, 2:] - s[:, :2]; ln = np.hypot(*d.T); k = ln > .05 * H; s, d, ln = s[k], d[k], ln[k]
    ang = np.degrees(np.arctan2(-d[:, 1], d[:, 0])) % 180; out = []
    for i, da, dn in [(i, *q) for i in np.argsort(-ln)[:30] for q in ((5, .022), (7, .028))]:   # 좁게 이은 것과 넉넉히 이은 것 둘 다
        u = d[i] / ln[i]; nv = np.array([-u[1], u[0]]); c0 = s[i, :2]
        g = (np.abs(adiff(ang, ang[i])) < da) & (np.abs(((s[:, :2] + s[:, 2:]) / 2 - c0) @ nv) < dn * H)
        iv = sorted(tuple(sorted(p)) for p in zip((s[g, :2] - c0) @ u, (s[g, 2:] - c0) @ u)); cov, e = 0, -1e9
        for a, b in iv: cov += max(0, b - max(a, e)); e = max(e, b)
        a2 = np.radians(2 * ang[g]); an = np.degrees(np.arctan2((np.sin(a2) * ln[g]).sum(), (np.cos(a2) * ln[g]).sum())) / 2 % 180
        mid = c0 + u * (iv[0][0] + e) / 2
        out.append((cov / H, (e - iv[0][0]) / H, an, (mid[0] - OX) / H, (mid[1] - OY) / H))
    return out


def adiff(a, b): return (np.asarray(a) - b + 90) % 180 - 90


def bow_track(cells, H):
    """활은 휘어서 곧은 선 찾기가 칸마다 활채의 다른 토막을 짚는다(매화 12-14: 실제 3도를 8도로 읽었다) → 두 끝을 이은 줄로 잰다. 모든 칸에서 같은 길이로 찾을 때만 쓴다."""
    t = [bowfind.bow(c)[1] for c in cells]
    if any(q is None for q in t): return None
    d = [np.subtract(q[1], q[0]) for q in t]; n = [float(np.hypot(*v)) / H for v in d]
    if min(n) < .42 or max(n) / min(n) > 1.6: return None   # 신이 활 끝을 가린 칸은 짧게 잡히지만 기울기는 그대로다
    return [(1., k, float(-np.degrees(np.arctan2(v[1], v[0]))), 0., 0.) for k, v in zip(n, d)]


def held(c, lines, H, near=.06):
    """손을 지나는 선만 남긴다. 손에 쥔 것이 무기이니 옷자락의 곧은 단은 무기가 아니다(진하 12-14: 방울대 대신 겉옷 자락을 재고 9도 튄다고 했다)"""
    a = np.asarray(c).astype(np.uint8); lab = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2LAB).astype(int); n, mark, st, ce = cv2.connectedComponentsWithStats(bowfind.skin(a).astype(np.uint8), connectivity=8)
    spot = [(st[i, 4], (ce[i][0] - OX) / H, (ce[i][1] - OY) / H, np.median(lab[mark == i], 0)) for i in range(1, n) if st[i, 4] >= 8]; face = max([q for q in spot if q[2] < -.72], key=lambda q: q[0], default=None)
    if not face: return lines
    hands = [q[1:3] for q in spot if -.72 < q[2] < -.2 and abs(q[3][1] - face[3][1]) < 8 and abs(q[3][2] - face[3][2]) < 12]  # 주황 소매 단도 살빛에 걸린다 → 얼굴과 같은 살만
    if not hands: return lines  # 장갑 낀 손은 살빛으로 못 찾는다
    keep = []
    for q in lines:
        u = np.array([np.cos(np.radians(q[2])), -np.sin(np.radians(q[2]))])
        for h in hands:
            v = np.subtract(h, q[3:5]); t = np.clip(v @ u, -q[1] / 2, q[1] / 2)
            if np.hypot(*(v - t * u)) < near: keep.append(q); break
    return keep


def weapon_track(L):
    """길이와 자리가 칸마다 같은 곧은 선 = 손에 쥔 무기. 기울기는 묶는 조건에 넣지 않는다(그걸 재려는 것이니까)."""
    best = None
    ok = lambda p: -.9 < p[4] < -.28 and p[0] > .5 * p[1]
    for cand in L:
        for o in cand:
            if o[1] < .2 or o[0] < .6 * o[1] or not ok(o): continue
            row = []
            for q in L:
                hit = [p for p in q if ok(p) and abs(p[1] / o[1] - 1) < .35 and np.hypot(p[3] - o[3], p[4] - o[4]) < .08 and abs(adiff(p[2], o[2])) < 50]
                # 쥔 손이 앞으로 흔들리면 무기도 같이 나간다. 길이와 기울기가 그대로인 선이 손 닿는 데 있으면 그것이 무기다(을음 12-14: 5·6번에서 칼 대신 누런 깃을 짚었다)
                far = [p for p in q if ok(p) and abs(p[1] / o[1] - 1) < .12 and abs(p[3] - o[3]) < .3 and abs(p[4] - o[4]) < .12 and abs(adiff(p[2], o[2])) < 6]
                if far and not any(abs(adiff(p[2], o[2])) < 6 for p in hit): hit = far
                row.append(min(hit, key=lambda p: abs(p[1] / o[1] - 1) + 4 * np.hypot(p[3] - o[3], p[4] - o[4]) - .5 * p[0] / p[1]) if hit else None)
            r = np.array([x for x in row if x]); n = len(r)
            if n < len(L) - 1: continue
            # 옷 주름이 우연히 이어진 것보다 끊김 없이 길고 길이·자리가 고른 선을 고른다
            fill = (r[:, 0] / r[:, 1]).mean(); wob = np.std(r[:, 1]) / r[:, 1].mean() + 3 * np.hypot(*r[:, 3:5].std(0))
            # 진짜 무기는 길이가 고르고(흔들림 7% 안) 적어도 반은 같은 기울기다. 옷 주름·머리 타래·방울 끈은 13% 위로 흔들린다
            # 자루가 두 손과 몸에 가려 끊겨도, 키의 절반이 넘는 선이 모든 칸에서 길이와 기울기가 같으면 그것이 무기다(호진 12-14: 도끼 자루 34도를 버리고 망토 깃을 짚었다)
            rigid = n == len(L) and r[:, 1].min() > .5 and np.ptp(adiff(r[:, 2], r[0, 2])) < 3
            if fill < (.55 if rigid else .7 if r[:, 1].mean() > .5 else .85) or wob > .30 or r[:, 1].mean() < .2 or np.std(r[:, 1]) > .10 * r[:, 1].mean(): continue
            if max((np.abs(adiff(r[:, 2], a)) < 2.5).sum() for a in r[:, 2]) < len(L) / 2: continue
            sc = fill + 1.2 * min(r[:, 1].mean(), .6) - 1.5 * wob
            if best is None or sc > best[0]: best = (sc, row)
    return None if best is None else best[1]


def find_weapon(cells, H):
    """칸마다 무기의 곧은 선(길이·각도·가운데). 못 찾으면 None"""
    tr = bow_track(cells, H)
    if tr is not None: return tr
    L = [straight_lines(c, H) for c in cells]; tr = weapon_track(L)
    # 손에서 먼 선이고 손 둘레에 다른 후보도 없으면 무기를 잰 것이 아니다 → 못 잼. 다른 후보가 있다고 그쪽으로 바꾸지는 않는다(협보 12-14: 칼을 버리고 옷자락을 골랐다)
    if tr and sum(bool(held(c, [q], H, .08)) for c, q in zip(cells, tr) if q) * 2 < sum(q is not None for q in tr) and not weapon_track([held(c, q, H) for c, q in zip(cells, L)]): tr = None
    return tr


def drop_blade(b, q, H, c):
    """무릎 아래로 내려온 넓은 칼끝은 다리가 아니다(괴유 12-14: 큰칼을 앞다리로 재어 걸음 차례까지 틀렸다). 선은 날의 한쪽 모서리를 짚기도 하니 날 너비만큼 넉넉히 보고, 떨어져 나온 덩이의 거의 다가 무기 선 위에 있을 때만 뺀다 → 무기와 겹친 다리는 그대로 남는다. 활은 가늘어 body_mask 가 이미 걷었으니 빼지 않는다(노을 12-14: 활줄 곁의 든 발을 칼끝으로 알고 지웠다)."""
    u = np.array([np.cos(np.radians(q[2])), -np.sin(np.radians(q[2]))]); Y, X = np.mgrid[:b.shape[0], :b.shape[1]]; dx, dy = X - OX - q[3] * H, Y - OY - q[4] * H
    band = (np.abs(dx * u[1] - dy * u[0]) < .10 * H) & (np.abs(dx * u[0] + dy * u[1]) < .75 * q[1] * H); b = b.copy()
    tint = np.ptp(c[..., :3].astype(int), axis=2)  # 쇠는 잿빛이고 가죽신은 밤빛이다. 앞으로 든 발이 칼끝과 겹쳐도 발은 남긴다(젊은이 12-15: 4번의 신을 칼로 지워 절뚝인다고 읽었다)
    for t in range(int(.36 * H), int(.06 * H), -1):
        n, l, st, _ = cv2.connectedComponentsWithStats(b[OY - t:].astype(np.uint8), connectivity=4)
        for i in range(1, n):
            if st[i, 1] + st[i, 3] < t - 2 and band[OY - t:][l == i].mean() > .9 and np.median(tint[OY - t:][l == i]) < 26: b[OY - t:][l == i] = False
    return b


def shift_iou(a, b, r):
    best = 0
    for dx in range(-r, r + 1):
        s = np.roll(b, dx, 1); v = (a & s).sum() / max(1, (a | s).sum()); best = max(best, v)
    return float(best)


# ── 재기 ────────────────────────────────────────────────────────────────────────────────────────
def measure(cells):
    n = len(cells); M = dict(n=n); al = [c[..., 3] > 128 for c in cells]; B = [body_mask(a) for a in al]
    H = float(np.median([OY - np.where(b.sum(1) >= 3)[0].min() for b in B])); M['H'] = H
    M['bottom'] = [int(np.where(b.sum(1) >= 2)[0].max() - OY + 1) for b in B]
    F = faces(cells, B, H); M['face'] = F
    if F is not None: hx, hy = F[2][:, 0], F[2][:, 1]
    else:            # 얼굴이 없으면 윗몸 화소의 무게중심
        pts = [np.argwhere(b[int(OY - H):int(OY - .6 * H)]) for b in B]; hx = np.array([p[:, 1].mean() for p in pts]); hy = np.array([OY - H] * n)
    M['hx'], M['hy'] = hx, hy; M['weapon'] = find_weapon(cells, H)
    if M['weapon'] and bow_track(cells, H) is None: B = [b if q is None else drop_blade(b, q, H, c) for b, q, c in zip(B, M['weapon'], cells)]
    M['legs'] = [split_legs(b, H) for b in B]
    feet = [b[int(OY - .20 * H):OY + 3] for b in B]
    # 긴 치맛자락 끝이 이 띠 맨 위에 걸치면 발로 세어 벌어짐이 틀린다(고은 12-13: 7번 30% ↔ 실제 17%) → 띠 안쪽까지 내려온 세로줄만 발이다
    hem = round(.035 * H); M['span'] = [float(np.ptp(np.where((f.sum(0) >= 2) & (f[hem:].sum(0) >= 1))[0]) / H) for f in feet]
    # 든 발이 띠의 윗선(.20H)에 걸치면 한두 화소 차이로 들어왔다 나갔다 한다(오간·마려 12-14: 33% ↔ 14% 인데 그림은 같다) → 짝은 높이를 바꿔 가며 같이 잰다
    M['spans'] = [[float(np.ptp(np.where(b[int(OY - t * H):OY + 3].sum(0) >= 2)[0]) / H) for t in (.17, .20, .23, .26)] for b in B]
    M['body'] = B; return M


def outline(M, top=.36):
    """바닥에서 엉덩이 아래(top, 키 몫)까지의 윤곽과 이웃 칸 변화"""
    H, n = M['H'], M['n']; M['low'] = [b[int(OY - top * H):OY + 3] for b in M['body']]
    M['step'] = [1 - shift_iou(M['low'][i], M['low'][(i + 1) % n], int(.09 * H)) for i in range(n)]


def phase(M):
    """디딤이 몇 번째 칸인지. 1번이 기본이고 다른 짝이 뚜렷이(.1) 더 벌어졌을 때만 옮긴다."""
    s = M['span']; sc = [s[i] + s[i + 4] for i in range(4)]; k = int(np.argmax(sc)); return k if sc[k] > sc[0] + .1 else 0


def lum(p): return p[:, :3].astype(float) @ np.array([.299, .587, .114]) / 2.55


def shoe_light(c, m, H):
    ys, xs = np.where(m); yb = ys.max(); xb = xs[ys >= yb - 1].mean()
    Y, X = np.where(cv2.erode(m.astype(np.uint8), ell(3)) > 0); d = np.hypot(Y - yb, X - xb) / H
    k = d < .12; return dict(shoe=float(lum(c[Y[k], X[k]]).mean()) if k.sum() > 15 else np.nan, y=(OY - 1 - yb) / H, x=xs.mean())


def cells_txt(v): return '·'.join(str(i + 1) for i in sorted(v)) + '번'


class Rules:
    def __init__(self, cells):
        self.c = cells; self.M = measure(cells); self.n = len(cells); self.out = {k: [] for k in NAMES}; self.unk = {}; self.notes = []
        self.eight = self.n == 8; self.p = phase(self.M) if self.eight else 0
        # 긴 옷(covered): 엉덩이 아래 윤곽에 옷자락이 섞인다. 디딤 칸에서 발마저 안 갈라지면(hidden) 걸음을 잴 수 없다
        c = [self.M['legs'][(self.p + k) % self.n] for k in ((0, 4) if self.eight else range(self.n))]
        self.covered = any(x is None or x[0] < .20 for x in c); self.hidden = all(x is None for x in c); outline(self.M)
        self.legs = [None if g is None else (shoe_light(c, g[1], self.M['H']), shoe_light(c, g[2], self.M['H'])) for c, g in zip(cells, self.M['legs'])]
        for r in (self.w1, self.w2, self.w3, self.w4, self.w5, self.w6, self.w7): r()

    def bad(self, rule, cells, text, value=None, limit=None):
        self.out[rule].append(dict(cells=[int(i) + 1 for i in cells], text=text, value=None if value is None else round(float(value), 3), limit=limit))

    def role(self, i): return (i - self.p) % 8

    def w1(self):
        if not self.eight: self.unk['W1'] = f'칸이 {self.n}개라 반 바퀴 짝을 지을 수 없습니다'; return
        M = self.M; s = M['span']; self.pairs = []
        if self.hidden: self.unk['W1'] = '치마나 도포가 발까지 가려 걸음을 못 쟀습니다'; return
        for i in range(4):
            j = i + 4; ds = min([abs(s[i] - s[j])] + [abs(p - q) for p, q in zip(M['spans'][i], M['spans'][j])]); a, b = self.legs[i], self.legs[j]
            la, lb = (max(q[0]['y'], q[1]['y']) if q else None for q in (a, b)); dl = abs(la - lb) if a and b else 0
            iou = shift_iou(M['low'][i], M['low'][j], int(.09 * M['H'])); self.pairs.append((ds, dl, iou))
            why = []
            if ds > T['W1_span']: why.append(f'발 벌어짐이 키의 {s[i] * 100:.0f}%와 {s[j] * 100:.0f}%')
            if dl > T['W1_lift']: why.append(f'든 발 높이가 키의 {max(0, la) * 100:.0f}%와 {max(0, lb) * 100:.0f}%')
            if not why and not self.covered and iou < T['W1_iou']: why.append(f'다리 윤곽이 {iou * 100:.0f}%만 겹침')
            if why: self.bad('W1', [i, j], f'{i + 1}번과 {j + 1}번은 다리만 바뀐 같은 자세여야 하는데 {", ".join(why)}. 좌우 걸음이 달라 절뚝입니다', max(ds, dl), T['W1_span'])

    def w2(self):
        st = self.M['step']; n = self.n; med = float(np.median(st)); self.med = med
        if self.hidden: self.unk['W2'] = '치마나 도포가 발까지 가려 걸음을 못 쟀습니다'; return
        for i in range(n):
            j = (i + 1) % n; r = st[i] / max(med, 1e-6); half = st[(i + n // 2) % n] / max(med, 1e-6) if n % 2 == 0 else 9
            if st[i] < T['W2_same'] and not self.covered: self.bad('W2', [i, j], f'{i + 1}번과 {j + 1}번이 거의 같은 그림입니다(다리 변화 {st[i] * 100:.0f}%). 그 자리에서 걸음이 멈칫합니다', r, T['W2_small'])
            elif r < T['W2_small'] and half > T['W2_half']: self.bad('W2', [i, j], f'{i + 1}→{j + 1}번 다리 변화가 다른 칸의 {r * 100:.0f}%뿐입니다(반대쪽 걸음은 {half * 100:.0f}%). 같은 자세를 되풀이해 멈칫합니다', r, T['W2_small'])
            elif r < T['W2_small']: self.notes.append(f'{i + 1}→{j + 1}번 변화가 작지만({r * 100:.0f}%) 반대쪽 걸음도 그래서({half * 100:.0f}%) 흠으로 세지 않았습니다')
            elif r > T['W2_big']: self.bad('W2', [i, j], f'{i + 1}→{j + 1}번에서 다리가 다른 칸의 {r:.1f}배로 튑니다', r, T['W2_big'])
        if self.eight:   # 넘김 자리에 디딤을 또 그린 것: 한쪽 반 바퀴만 그럴 때
            s = self.M['span']; top = max(s[self.p], s[(self.p + 4) % 8]); a, b = (self.p + 3) % 8, (self.p + 7) % 8
            for x, y in ((a, b), (b, a)):
                nx = (x + 1) % 8
                if s[x] > .85 * top and s[y] < .75 * top and not any(set(f['cells']) == {x + 1, nx + 1} for f in self.out['W2']):
                    self.bad('W2', [x, nx], f'{x + 1}번은 발을 들어 넘길 칸인데 벌써 {nx + 1}번 디딤만큼 벌어졌습니다(키의 {s[x] * 100:.0f}%, 짝인 {y + 1}번은 {s[y] * 100:.0f}%). 디딤이 두 칸 이어집니다', s[x] / top, .85)

    def main_leg(self, i):
        """(디딤 칸은 앞다리, 나머지는 디딘 다리)의 신 밝기, 반대쪽 신 밝기, 앞인가. 겹친 칸은 바닥에 닿은 신만 잰다."""
        k = self.role(i) % 4; g = self.legs[i]
        if g is None:
            if k == 0: return None
            b = self.M['body'][i]; y0 = int(OY - .12 * self.M['H']); n, l = cv2.connectedComponents(b[y0:].astype(np.uint8))
            ys, xs = np.where(b[y0:]); m = np.zeros_like(b); m[y0:] = l == l[ys.max(), xs[ys == ys.max()][0]]
            return shoe_light(self.c[i], m, self.M['H'])['shoe'], None, None
        rear, front = g
        if k == 0: f = True
        elif k == 3: f = False
        elif abs(rear['y'] - front['y']) > .02: f = front['y'] < rear['y']    # 바닥에 붙은 쪽이 디딘 다리
        elif k == 1: f = True
        else: f = abs(front['x'] - self.M['hx'][i]) < abs(rear['x'] - self.M['hx'][i])
        return (front['shoe'], rear['shoe'], f) if f else (rear['shoe'], front['shoe'], f)

    def w3(self):
        """반 바퀴 짝에서 같은 자리 다리는 가까운 다리 ↔ 먼 다리로 바뀌므로 밝기가 서로 뒤집혀야 한다.
        같은 자세끼리 견주니 신의 기울기·밑창 때문에 생기는 밝기 차이는 저절로 빠진다."""
        self.swap = [None] * 4
        if not self.eight: self.unk['W3'] = f'칸이 {self.n}개라 다리 차례를 정할 수 없습니다'; return
        if self.hidden: self.unk['W3'] = '치마나 도포가 발까지 가려 걸음을 못 쟀습니다'; return
        L = [self.main_leg(i) for i in range(8)]; cell = lambda r: (self.p + r) % 8
        for k in range(4):
            a, b = L[cell(k)], L[cell(k + 4)]
            if a is None or b is None or np.isnan(a[0] - b[0]): continue
            v = [a[0] - b[0]]
            if a[1] is not None and b[1] is not None and not np.isnan(a[1] - b[1]): v.append(b[1] - a[1])
            self.swap[k] = float(np.mean(v))
        got = [x for x in self.swap if x is not None]
        self.near = 1 if sum(np.clip(got, -6, 6)) >= 0 else -1       # 1번에서 앞에 나간 다리가 가까운(밝은) 다리인가
        where = ('앞다리', '디딘 다리', '디딘 다리', '뒤에 디딘 다리'); miss = []
        for k, x in enumerate(self.swap):
            i, j = cell(k), cell(k + 4)
            if x is None: miss.append(f'{i + 1}↔{j + 1}번'); continue
            x *= self.near
            if x >= T['W3_swap']: continue
            if self.covered: miss.append(f'{i + 1}↔{j + 1}번'); continue
            sus = j
            if L[i][1] is not None and L[j][1] is not None:   # 어느 칸이 틀렸나: 제 칸 안의 두 다리 명암이 약속과 더 어긋난 쪽
                di, dj = (L[i][0] - L[i][1]) * self.near, (L[j][1] - L[j][0]) * self.near
                if di < -T['W3_swap'] and di < dj - 3: sus = i
            ref = i if sus == j else j
            how = f'거꾸로 {-x:.0f}만큼 뒤집혔습니다' if x <= -T['W3_swap'] else f'거의 같습니다(차이 {x:.1f})'
            self.bad('W3', [sus], f'{sus + 1}번의 {where[k]}는 {ref + 1}번의 {where[k]}와 다른 쪽 다리라 밝기가 뒤집혀야 하는데 {how}. 가까운 다리와 먼 다리가 바뀌었거나 같은 다리를 또 그렸습니다', x, T['W3_swap'])
        if miss: self.unk['W3'] = f'{"·".join(miss)} 짝은 ' + ('치마나 도포가 다리를 가려' if self.covered else '다리가 겹쳐') + ' 못 쟀습니다'

    BANDS = (('머리', .80, 1.02, 'W4_head'), ('윗몸', .50, .80, 'W4_body'), ('허벅지', .26, .50, 'W4_thigh'), ('정강이', -.02, .26, 'W4_shin'))

    def w4(self):
        """높이 띠마다 어떤 색이 얼마나 있는지 재서 같은 자세 짝끼리 견준다. 비슷한 색으로 옮긴 것은 조금만 친다."""
        M = self.M; H = M['H']; P, Q = [], []
        for i, (c, b) in enumerate(zip(self.c, M['body'])):
            Y, X = np.where(b); g = cv2.GaussianBlur(over(c).astype(np.uint8), (0, 0), .8)
            P.append(cv2.cvtColor(g, cv2.COLOR_RGB2LAB)[Y, X].astype(float) * [.45, 1.6, 1.6]); Q.append(np.c_[np.full(len(Y), i), (OY - Y) / H])   # 먼 다리는 원래 어두우니 명암은 덜 본다
        P = np.concatenate(P); Q = np.concatenate(Q); K = 7
        cen, _ = kmeans2(P[np.random.default_rng(1).choice(len(P), min(len(P), 12000), False)], K, minit='++', seed=1)
        lab = np.concatenate([np.argmin(((P[k:k + 20000, None] - cen) ** 2).sum(2), 1) for k in range(0, len(P), 20000)])
        C = np.clip(np.sqrt(((cen[:, None] - cen[None]) ** 2).sum(2)) / 40, 0, 1); self.w4v = {}
        A = np.array([np.eye(K)[k][:, None] @ np.ones((1, K)) for k in range(K)] + [np.ones((K, 1)) @ np.eye(K)[k][None] for k in range(K)]).reshape(2 * K, -1)
        for name, lo, hi, key in self.BANDS:
            h = np.array([[((lab == k) & (Q[:, 0] == i) & (Q[:, 1] >= lo) & (Q[:, 1] < hi)).sum() for k in range(K)] for i in range(self.n)], float); h /= np.maximum(h.sum(1, keepdims=True), 1)
            D = np.zeros((self.n, self.n))
            for i in range(self.n):
                for j in range(i): D[i, j] = D[j, i] = linprog(C.ravel(), A_eq=A, b_eq=np.r_[h[i], h[j]], method='highs').fun or 0
            own = np.sort(D, 1)[:, self.n // 2]; self.w4v[name] = (D, own)
            def grew(i, j):
                k = int(np.argmax(np.abs(h[i] - h[j]) * C.mean(1))); L, a, b = cen[k] / [.45, 1.6, 1.6]
                return colour_word(L / 2.55, a - 128, b - 128), h[i, k], h[j, k]
            if self.n == 8:
                off = [i for i in range(4) if D[i, i + 4] > T[key]]
                if len(off) >= 2:
                    # 어느 쪽 반이 외톨이인가: 나머지 칸들과의 거리로
                    late = np.mean([own[i + 4] for i in off]) >= np.mean([own[i] for i in off]); bad = [i + 4 if late else i for i in off]; ref = [i if late else i + 4 for i in off]
                    w = max(off, key=lambda i: D[i, i + 4]); x, y = (w + 4, w) if late else (w, w + 4); word, p, q = grew(x, y)
                    self.bad('W4', bad, f'{name} 색이 {cells_txt(bad)} 칸에서 짝({cells_txt(ref)})과 다릅니다. {x + 1}번은 {word} 몫이 {p * 100:.0f}%, {y + 1}번은 {q * 100:.0f}%. {"머리나 얼굴" if name == "머리" else "옷이나 신"}이 다르게 그려졌습니다', max(D[i, i + 4] for i in off), T[key]); continue
            if name == '머리':
                for i in np.where(own > T['W4_one'])[0]:
                    j = int(np.argsort(D[i])[self.n // 2]); word, p, q = grew(i, j)
                    self.bad('W4', [i], f'머리 색이 {i + 1}번에서만 다릅니다. {word} 몫이 {p * 100:.0f}%인데 {j + 1}번은 {q * 100:.0f}%', own[i], T['W4_one'])

    def w5(self):
        n = self.n; tr = self.M['weapon']
        self.track = tr
        if tr is None: self.unk['W5'] = '칸마다 이어지는 곧은 무기 선을 못 찾았습니다(활·채찍·망치이거나 손·소매에 가린 무기)'; return
        got = [i for i in range(n) if tr[i]]; deg = lambda i: adiff(tr[i][2], 0)
        for a, b in zip(got, got[1:] + got[:1]):
            d = float(adiff(tr[b][2], tr[a][2]))
            if abs(d) > T['W5_jump']: self.bad('W5', [a, b], f'{a + 1}→{b + 1}번에서 무기 기울기가 {abs(d):.0f}도 튑니다({deg(a):+.0f}도 → {deg(b):+.0f}도)', abs(d), T['W5_jump'])
        lost = [i for i in range(n) if not tr[i]]
        if lost: self.unk['W5'] = f'{cells_txt(lost)} 칸은 무기 선을 못 찾았습니다'

    def w6(self):
        F = self.M['face']
        if F is None: self.unk['W6'] = '얼굴 살빛을 못 찾은 칸이 있습니다'; return
        N, S, _ = F; n = self.n; D = 1 - N; np.fill_diagonal(D, 0)
        g = fcluster(linkage(D[np.triu_indices(n, 1)], 'average'), 1 - T['W6_ncc'], 'distance')
        base = max(set(g), key=lambda k: ((g == k).sum(), g[0] == k)); B = np.where(g == base)[0]
        for k in sorted(set(g) - {base}):
            o = np.where(g == k)[0]; v = N[np.ix_(o, B)].mean()
            if len(o) == 1 and v > T['W6_one']: continue
            self.bad('W6', o, f'{cells_txt(o)} 얼굴이 {cells_txt(B)}과 다른 그림입니다(닮음 {v:.2f}, 같은 그림이면 .95 위). 얼굴 방향이나 머리 모양이 바뀝니다', v, T['W6_ncc'])
        sc = np.median(S[B], 0)          # S[i,j] = j 가 i 의 몇 배인가
        for sign in (1, -1):
            o = np.where(sign * (sc - 1) > T['W6_scale'])[0]
            if len(o): self.bad('W6', o, f'{cells_txt(o)} 얼굴이 다른 칸보다 {abs(np.median(sc[o]) - 1) * 100:.0f}% {"큽" if sign > 0 else "작습"}니다', np.median(sc[o]) - 1, T['W6_scale'])

    def w7(self):
        M = self.M; H = M['H']; b = np.array(M['bottom']); off = b - np.median(b)
        for i in np.where(np.abs(off) > T['W7_ground'] * H)[0]:
            self.bad('W7', [i], f'{i + 1}번 디딘 발이 바닥 줄보다 {abs(off[i]):.0f}px {"위로 떴" if off[i] < 0 else "아래로 꺼졌"}습니다', off[i] / H, T['W7_ground'])
        x = M['hx'] - np.median(M['hx'])
        for i in np.where(np.abs(x) > T['W7_sway'] * H)[0]:
            self.bad('W7', [i], f'{i + 1}번 머리가 {"앞" if x[i] > 0 else "뒤"}으로 {abs(x[i]):.0f}px 벗어나 몸이 흔들립니다', x[i] / H, T['W7_sway'])
        if M['face'] is not None and self.eight:
            y = M['hy'] - np.median(M['hy'])
            for i in range(4):
                d = y[i + 4] - y[i]
                if abs(d) > T['W7_bob'] * H:
                    k = i + 4 if abs(y[i + 4]) >= abs(y[i]) else i
                    self.bad('W7', [k], f'{k + 1}번 머리 높이가 짝인 {(k + 4) % 8 + 1}번과 {abs(d):.0f}px 다릅니다. 좌우 걸음의 오르내림이 다릅니다', d / H, T['W7_bob'])


def colour_word(L, a, b):
    c = np.hypot(a, b)
    if c < 9: return '검은 빛' if L < 25 else '잿빛' if L < 62 else '흰 빛'
    h = np.degrees(np.arctan2(b, a)) % 360; tone = '어두운 ' if L < 32 else '밝은 ' if L > 68 else ''
    return tone + ('붉은 빛' if h < 28 or h > 340 else '살·가죽 빛' if h < 72 else '누른 빛' if h < 100 else '풀빛' if h < 200 else '푸른 빛' if h < 300 else '보랏빛')


# ── 내놓기 ───────────────────────────────────────────────────────────────────────────────────────
def lint(key, name, cells, approved=()):
    if len(cells) < 4: return dict(id=key, name=name, state=FAIL, error=f'걷기 칸이 {len(cells)}개뿐입니다', rules={}), None
    r = Rules(cells); rules = {}
    for k in NAMES:
        st = FAIL if r.out[k] else UNK if k in r.unk else OK
        rules[k] = dict(name=NAMES[k], state=st, findings=r.out[k]); 
        if k in r.unk: rules[k]['unknown'] = r.unk[k]
    st = [v['state'] for v in rules.values()]; state = FAIL if FAIL in st else UNK if UNK in st else OK
    sure = lambda v: [None if x is None else round(float(x), 2) for x in v]
    d = dict(id=key, name=name, state=state, approved=key in approved, frames=len(cells), contact=r.p + 1, rules=rules, notes=r.notes,
             measured=dict(height=r.M['H'], span=sure(r.M['span']), step=sure(np.array(r.M['step']) / max(r.med, 1e-6)), swap=sure(r.swap),
                           weapon=None if r.track is None else [None if t is None else [round(float(adiff(t[2], 0)), 1), round(float(t[1]), 2)] for t in r.track]))
    return d, r


def line(d):
    if 'error' in d: return f"✗ {d['name']}({d['id']}) {d['error']}"
    f = [f"{k} {x['name']}({cells_txt({c - 1 for q in x['findings'] for c in q['cells']})})" for k, x in d['rules'].items() if x['state'] == FAIL]
    u = [f'{k} {x["name"]}' for k, x in d['rules'].items() if 'unknown' in x]
    head = {FAIL: '✗ 흠', OK: '✓ 흠 없음', UNK: '? 못 잰 것 있음'}[d['state']]
    if d['approved'] and f: head = '✗ 승인됨 · 그래도 이 흠'
    return f"{head} {d['name']}({d['id']})" + (': ' + ', '.join(f) if f else '') + (f" / 판정 못 함: {', '.join(u)}" if u else '')


def plain(t): return t.replace('✗', 'X').replace('✓', 'O')     # 맑은 고딕에 없는 글자


def font(size):
    for p in ('C:/Windows/Fonts/malgun.ttf', '/usr/share/fonts/truetype/nanum/NanumGothic.ttf'):
        if Path(p).exists(): return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def report(d, cells, r, out, S=3, cols=4):
    H = r.M['H']; up, half = int(1.22 * H), int(.72 * H); w, h = 2 * half * S, (up + 8) * S; f1, f2 = font(22), font(19); bad = {}
    for k, x in d['rules'].items():
        for q in x['findings']:
            for c in q['cells']: bad.setdefault(c, set()).add(k)
    txt = []
    for k, x in d['rules'].items():
        txt += [(f'✗ {k} {x["name"]}: {q["text"]}', (255, 150, 140)) for q in x['findings']]
        if 'unknown' in x: txt.append((f'? {k} {x["name"]}: 판정 못 함. {x["unknown"]}', (255, 215, 130)))
    txt += [('· ' + n, (200, 200, 200)) for n in d['notes']]; rows = -(-len(cells) // cols); wide = w * cols; lines = []
    for t, c in txt:
        while t:
            n = len(t)
            while f2.getlength(t[:n]) > wide - 24: n -= 1
            lines.append((t[:n], c)); t = t[n:]
    im = Image.new('RGB', (wide, 44 + rows * h + 14 + 28 * max(1, len(lines))), (58, 56, 52)); dr = ImageDraw.Draw(im); dr.text((12, 8), plain(line(d)), font=f1, fill=(255, 255, 255))
    for i, c in enumerate(cells):
        x0, y0 = i % cols * w, 44 + i // cols * h; cx = int(np.median(r.M['hx'])); crop = Image.fromarray(c).crop((cx - half, OY - up, cx + half, OY + 8)).resize((w, h), Image.NEAREST)
        t = Image.new('RGBA', (w, h), (74, 70, 64, 255)); g = ImageDraw.Draw(t); g.line((0, up * S, w, up * S), fill=(150, 80, 70, 255)); t.alpha_composite(crop); im.paste(t.convert('RGB'), (x0, y0))
        if i + 1 in bad: [dr.rectangle((x0 + k, y0 + k, x0 + w - 1 - k, y0 + h - 1 - k), outline=(255, 40, 40)) for k in range(5)]
        dr.text((x0 + 12, y0 + 8), f'{i + 1}번 ' + ' '.join(sorted(bad.get(i + 1, []))), font=f1, fill=(255, 120, 110) if i + 1 in bad else (190, 230, 190))
    for n, (t, c) in enumerate(lines): dr.text((12, 50 + rows * h + 28 * n), plain(t), font=f2, fill=c)
    out.mkdir(parents=True, exist_ok=True); p = out / f"{d['id']}.png"; im.save(p); return p


def main(argv=None):
    ap = argparse.ArgumentParser(description='걷기 8칸 검사기'); ap.add_argument('--motions'); ap.add_argument('--only'); ap.add_argument('--action', default='walk')
    ap.add_argument('--sheet', action='append', default=[]); ap.add_argument('--cell', default='360x224'); ap.add_argument('--cols', type=int, default=4); ap.add_argument('--count', type=int); ap.add_argument('--facing', choices=('right', 'left'), default='right')
    ap.add_argument('--approved', default=''); ap.add_argument('--seen', default=''); ap.add_argument('--json'); ap.add_argument('--report'); a = ap.parse_args(argv)
    jobs = []; only = set(a.only.split(',')) if a.only else None; names = set()
    try:
        if a.motions:
            for j in from_motions(a.motions, only, a.action): jobs.append(j); names.add(j[0])
            if only and only - names: raise ValueError(f'없는 장수: {", ".join(sorted(only - names))}')
        for s in a.sheet:
            q = Path(s); key = q.stem if q.stem not in ('walk', 'walk-sheet') else f'{q.parent.name}-{q.stem}'
            jobs.append((key, key, from_sheet(s, tuple(map(int, a.cell.lower().split('x'))), a.cols, a.count, a.facing)))
        if not jobs: raise ValueError('검사할 것이 없습니다(--motions 나 --sheet)')
    except (OSError, ValueError, KeyError) as e: print(f'입력이 잘못됐습니다: {e}', file=sys.stderr); return 3
    seen = {s.strip() for s in a.seen.split(',') if s.strip()}; done = []; fails = unknown = 0
    for key, name, cells in jobs:
        d, r = lint(key, name, cells, set(a.approved.split(','))); done.append(d); print(line(d), flush=True)
        for k, x in d['rules'].items():
            for q in x['findings']: print(f'    {k} {q["text"]}')
            if 'unknown' in x: print(f'    {k} 판정 못 함: {x["unknown"]}')
        fails += d['state'] == FAIL; unknown += any('unknown' in x and k not in seen for k, x in d['rules'].items())
        if a.report and r is not None: d['report'] = str(report(d, cells, r, Path(a.report)))
    print(f'모두 {len(done)}벌: 흠 {fails}, 흠은 없지만 못 잰 규칙이 남은 것 {sum(d["state"] == UNK for d in done)}, 깨끗함 {sum(d["state"] == OK for d in done)}')
    if a.json: Path(a.json).parent.mkdir(parents=True, exist_ok=True); Path(a.json).write_text(json.dumps(dict(thresholds=T, actors=done), ensure_ascii=False, indent=1), 'utf-8')
    return 1 if fails else 2 if unknown else 0


if __name__ == '__main__': sys.exit(main())
