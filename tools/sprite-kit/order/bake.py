"""받은 원화 한 장을 칸으로 굽고, 굽는 김에 형이 되풀이해 지적한 것을 숫자로 잰다(rules.json 의 sheet-lint).
  py -3 -X utf8 tools/sprite-kit/order/bake.py <원화.png> <동작> <나갈.png> [--same 서기띠.png] [--scale 0.31] [--anchor foot|head|grid]
서기(idle)는 기준이라 --same 이 없다. 나머지는 구운 서기 띠를 --same 으로 준다. 걸리면 종료 코드 1.
칸: 360×224 뿌리 132 바닥 207. 기술만 480×320 뿌리 180 바닥 303(높이 뛰고 무기가 길다).
"""
import argparse, importlib, json, math, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); sys.path.insert(0, str(Path(__file__).resolve().parent)); import farleg, holes, settle; crisp = importlib.import_module('crisp-edge')
GRID = {'idle': (4, 1), 'walk': (4, 2), 'attack': (5, 2), 'react': (3, 1), 'skill': (4, 4), 'fall': (4, 2), 'dash': (2, 1)}
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('action', choices=GRID); p.add_argument('out'); p.add_argument('--same'); p.add_argument('--ranged', action='store_true', help='활·돌팔매: 화살이 날아가 맞으니 무기 끝의 앞거리를 재지 않는다'); p.add_argument('--scale', type=float); p.add_argument('--height', type=float, default=138); p.add_argument('--anchor'); p.add_argument('--zoom', type=int, default=1)
A = p.parse_args(); A.height *= A.zoom; C, R = GRID[A.action]; N = C * R
CW, CH, OX, FLOOR = (480, 320, 180, 303) if A.action == 'skill' else (240, 224, 92, 216) if A.action == 'dash' else (360, 224, 132, 207); Z = A.zoom; CW, CH, OX, FLOOR = CW * Z, CH * Z, OX * Z, FLOOR * Z  # zoom 2 = 열전의 두 배 띠
im = np.asarray(Image.open(A.src).convert('RGB')).astype(np.int16); H, W = im.shape[:2]; bad, note = [], []
edge = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)]); bg = np.median(edge, 0); spread = np.abs(edge - bg).max(-1)
if np.percentile(spread, 98) > 22: bad.append(f'배경이 한 빛깔이 아니다(차이 {np.percentile(spread, 98):.0f})')
far = np.abs(im - bg).max(-1); fg = far >= 20
# 배경에서 이어진 곳만 뺀다. 몸 안의 비슷한 빛깔(짙은 옷)은 남기고, 팔다리 사이 갇힌 배경은 넓고 고를 때만 뺀다.
n, lab, st, _ = cv2.connectedComponentsWithStats((~fg).astype(np.uint8), connectivity=4)
rim = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
for i in range(1, n):
    if i in rim: continue
    q = lab == i if st[i, 4] > 60 else None
    if q is None or not (np.abs(np.median(im[q], 0) - bg).max() <= 8 and im[q].std(0).max() < 7): fg[lab == i] = True
# 배경과 비슷한 옷·신(해솔의 풀빛 신)이 가는 틈으로 새어 배경이 된 곳을 되살린다: 넓은 배경에서 닿지 않고 빛깔도 배경과 조금 다르다
wide = cv2.morphologyEx((~fg).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); n, lab, st, _ = cv2.connectedComponentsWithStats(wide, connectivity=4)
wide = cv2.dilate((lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
leak = ~fg & ~wide & (cv2.blur(far.astype(np.float32), (3, 3)) > 7); n, lab, st, _ = cv2.connectedComponentsWithStats(leak.astype(np.uint8), connectivity=4)
for i in range(1, n):
    if st[i, 4] > 12: fg[lab == i] = True
fg |= cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(bool) & (far > 7)
n, lab, st, ce = cv2.connectedComponentsWithStats(fg.astype(np.uint8), connectivity=8)
keep = [i for i in range(1, n) if st[i, 4] > max(12, W * H / 120000)]; big = sorted(keep, key=lambda i: -st[i, 4])[:N]
if len(big) < N or st[big, 4].min() * 4 < st[big, 4].max(): sys.exit(f'✗ 사람 {N}명을 못 나눴다: {[int(st[i,4]) for i in big]}')
rows = sorted(big, key=lambda i: ce[i][1]); order = [i for r in range(R) for i in sorted(rows[r * C:(r + 1) * C], key=lambda i: ce[i][0])]
own = {i: [i] for i in order}
for i in keep:
    if i not in own: own[min(order, key=lambda b: max(0, st[b, 0] - ce[i][0], ce[i][0] - st[b, 0] - st[b, 2]) + max(0, st[b, 1] - ce[i][1], ce[i][1] - st[b, 1] - st[b, 3]))].append(i)
figs = []
for b in order:
    m = np.isin(lab, own[b]); ys, xs = np.where(m); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    if x0 < 3 or y0 < 3 or x1 > W - 3 or y1 > H - 3: bad.append(f'{len(figs)+1}번이 종이 끝에서 잘렸다')
    figs.append((m[y0:y1, x0:x1], im[y0:y1, x0:x1], x0, y0))
def torso_head(a):  # 몸통 줄(가장 두꺼운 곳)과 정수리: 무기처럼 가는 것은 열어서 지운다
    k = max(3, round(a.shape[0] * .05)) | 1; o = cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    n, l, s, c = cv2.connectedComponentsWithStats(o); i = 1 + int(np.argmax(s[1:, 4])); ys, xs = np.where(l == i); top = ys.min(); h = ys.max() - top
    return top, ys.max() + 1, xs[ys < top + h * .16].mean(), xs.mean()
body = [torso_head(f[0]) for f in figs]
if A.action == 'walk': body = [(t, f[0].shape[0], x) for (t, _, x, _), f in zip(body, figs)]  # 걷기는 발이 늘 맨 아래다. 가는 발목이 지워져 키가 짧게 재이는 것을 막는다
tall = [b[1] - b[0] for b in body]
pick = {'idle': range(4), 'walk': range(8), 'attack': (0, 4, 5, 9), 'react': (0,), 'skill': (0, 15), 'fall': (0, 1), 'dash': (0,)}[A.action]
S = A.scale or A.height / np.median([tall[i] for i in pick])
row = [1.0] * N
if A.action == 'walk':  # 윗줄과 아랫줄이 조금 다른 크기로 오면 걸을 때 커졌다 작아진다. 줄마다 같은 키로 맞춘다
    for r0 in (0, 4): row[r0:r0 + 4] = [float(np.clip(A.height / (np.median(tall[r0:r0 + 4]) * S), .95, 1.05))] * 4
    for k in range(4):  # 반 바퀴 짝(1번과 5번 …)의 머리 높이가 다르면 절뚝여 보인다 → 낮은 쪽을 짝에 맞춘다(3% 안에서만)
        q = [tall[i] * S * row[i] for i in (k, k + 4)]
        if abs(q[0] - q[1]) > 2 * Z: i = k if q[0] < q[1] else k + 4; row[i] *= min(1.03, max(q) / min(q))
def down(m, c, f=1.0):
    S = globals()['S'] * f; a = np.zeros((*m.shape, 4), np.float32); a[m, :3] = c[m]; a[m, 3] = 255; t = cv2.resize(a, (max(1, round(m.shape[1] * S)), max(1, round(m.shape[0] * S))), interpolation=cv2.INTER_AREA)
    al = t[..., 3:]; t[..., :3] = np.where(al > 0, t[..., :3] / np.maximum(al / 255, 1e-6), 0); return crisp.crisp(t.clip(0, 255).round().astype(np.uint8))
anchor = A.anchor or {'walk': 'head', 'skill': 'grid', 'fall': 'grid'}.get(A.action, 'foot'); sheet = np.zeros((CH * R, CW * C, 4), np.uint8); cells = []
ref = np.asarray(Image.open(A.same).convert('RGBA'))[:, :360 * Z] if A.same else None
def heel(a): f = np.where(a[-max(3, a.shape[0] // 12):, :, 3].any(0))[0]; return f.min()
refheel = np.where(ref[(207 - 11) * Z:207 * Z, :, 3].any(0))[0].min() - 132 * Z if ref is not None else None
refhead = torso_head(ref[..., 3] > 0)[2] - 132 * Z if ref is not None else None
ground = [None] * R
for k, f in enumerate(figs):
    r = k // C; g = f[3] + f[0].shape[0] - r * H / R
    if not (A.action == 'skill' and 4 <= k <= 10): ground[r] = max(ground[r] or 0, g)
ground = [g if g is not None else np.median([x for x in ground if x is not None]) for g in ground]
for k, (m, c, x, y) in enumerate(figs):
    s = down(m, c, row[k]); h, w = s.shape[:2]; r, q = divmod(k, C); lift = 0
    if anchor == 'grid':
        X = round((x - (q + .5) * W / C) * S) + (round(refhead) if refhead is not None else 0); lift = max(0, round((ground[r] - (y + m.shape[0] - r * H / R)) * S)) if A.action == 'skill' else 0
    elif anchor == 'head': X = round((refhead or 0) - body[k][2] * S * row[k])
    else: X = round((refheel if refheel is not None else -heel(s) - 0) - (heel(s) if refheel is not None else 0)); X = X if refheel is not None else round(-body[0][2] * S) + (heel(down(figs[0][0], figs[0][1])) - heel(s))
    X += OX
    if A.action == 'dash' and k: X = int(np.clip(OX + 12 * Z - body[k][3] * S, 1, max(1, CW - 1 - w))); lift = 2 * Z  # 몸통이 뿌리 바로 앞 · 긴 창은 칸 안으로 당긴다
    Y = FLOOR - h - lift; cell = np.zeros((CH, CW, 4), np.uint8); xa, ya, xb, yb = max(0, X), max(0, Y), min(CW, X + w), min(CH, Y + h)
    if X < 0 or Y < 0 or X + w > CW or Y + h > CH: bad.append(f'{k+1}번이 칸을 넘는다(왼 {X} 위 {Y} 오른 {X+w-CW})')
    cell[ya:yb, xa:xb] = s[ya - Y:yb - Y, xa - X:xb - X]
    if A.action == 'fall': cell, _ = settle.settle(cell, FLOOR, 3 * Z)
    sheet[r * CH:r * CH + CH, q * CW:q * CW + CW] = cell; cells.append(cell)
# ── 재기 ──
def lab_(px): return cv2.cvtColor(px[None].astype(np.float32) / 255, cv2.COLOR_RGB2LAB)[0]
def tone(c):
    v = lab_(c[c[..., 3] > 200][:, :3]); return np.array([np.median(v[:, 0]), *v[:, 1:].mean(0)]), v
def hist(v): h, _ = np.histogramdd(v, bins=(6, 10, 10), range=((0, 100), (-30, 50), (-40, 60))); return h / h.sum()
if ref is not None:  # 한 장이 통째로 조금 밝거나 어둡게 온 것은 서기에 맞춘다(한 자릿수 퍼센트 안에서만. 더 다르면 아래에서 걸린다)
    gain = float(np.clip(tone(ref)[0][0] / np.median([tone(c)[0][0] for c in cells]), .9, 1.12)); note.append(f'밝기 {gain:.2f}배')
    for k, c in enumerate(cells): c[..., :3] = (c[..., :3] * gain).clip(0, 255).round(); sheet[k // C * CH:k // C * CH + CH, k % C * CW:k % C * CW + CW] = c
if ref is not None and A.action != 'fall':  # 빛깔 진하기도 같은 법으로(매화·미르 12-14: 평타와 기술만 8% 진하게 왔다). 쓰러짐은 뒷모습이라 옷 몫이 달라 건드리지 않는다
    size = lambda c: math.hypot(*tone(c)[0][1:]); vivid = float(np.clip(size(ref) / np.median([size(c) for c in cells]), .88, 1.12)); note.append(f'진하기 {vivid:.2f}배')
    for k, c in enumerate(cells):
        px = c[..., :3].astype(np.float32); grey = (px @ np.array([.299, .587, .114], np.float32))[..., None]
        c[..., :3] = (grey + (px - grey) * vivid).clip(0, 255).round(); sheet[k // C * CH:k // C * CH + CH, k % C * CW:k % C * CW + CW] = c
base = [ref] if ref is not None else [cells[0]]; t0, v0 = tone(base[0]); h0 = hist(v0); drift = []
for k, c in enumerate(cells):
    t, v = tone(c); drift.append((round(float(abs(t[0] - t0[0])), 1), round(float(math.hypot(*(t[1:] - t0[1:]))), 1), round(float(np.minimum(hist(v), h0).sum()), 2)))
    # 문턱: 이미 있는 새 장수 15명의 모든 칸을 재니 95% 가 밝기 6.1 · 색 4.1 안(12-13). 눈에 띄게 변한 노을 걷기가 6.5 였다. 뒷모습은 옷 앞자락이 안 보여 더 봐준다.
    lim = (9, 6) if A.action == 'fall' else (6, 3.8)
    if drift[-1][0] > lim[0] or drift[-1][1] > lim[1]: bad.append(f'{k+1}번 옷 빛깔이 서기와 다르다(밝기 {drift[-1][0]} · 색 {drift[-1][1]})')
tones = np.array([tone(c)[0] for c in cells]); mid = np.median(tones, 0)
for k, t in enumerate(tones):  # 칸끼리 깜빡임
    if A.action != 'fall' and (abs(t[0] - mid[0]) > 5 or math.hypot(*(t[1:] - mid[1:])) > 2.6): bad.append(f'{k+1}번만 빛깔이 튄다(밝기 {abs(t[0]-mid[0]):.1f} · 색 {math.hypot(*(t[1:]-mid[1:])):.1f})')
high = [round(t * S * f) for t, f in zip(tall, row)]
if A.action in ('idle', 'walk'):
    for k, h in enumerate(high):
        if abs(h - A.height) > (3 if A.action == 'idle' else 7) * Z: bad.append(f'{k+1}번 키 {h} (서기 {A.height:.0f})')
if A.action == 'attack':
    reach = [int(np.where(cells[k][..., 3].any(0))[0].max()) - OX for k in (2, 7)]; note.append(f'리치 {reach}')
    if not A.ranged and abs(reach[0] - reach[1]) > 18: bad.append(f'두 평타의 앞거리가 다르다 {reach}')
if A.action == 'walk':
    who = Path(sys.argv[1]).stem.rsplit('-', 1)[0]; bare = who.startswith('aw1-') and json.loads((Path(__file__).resolve().parent / 'heroes.json').read_text('utf8'))[who]['sex'] == 'f'; cells, missed, gains = farleg.even(cells, bare); cells, more = farleg.balance(cells, bare=bare); note.append(f'먼 다리 되돌림 {gains} 더 어둡게 {more}'); bad += [f'{k}번 두 다리를 못 갈랐다(먼 다리를 눈으로 본다)' for k in missed]
    for k, c in enumerate(cells): sheet[k // C * CH:k // C * CH + CH, k % C * CW:k % C * CW + CW] = c
soft = [crisp.soft_share(c) for c in cells]
if max(soft) > .02: bad.append(f'테두리가 흐리다 {max(soft):.3f}')
if A.action == 'dash': sheet = cells[1]  # 첫 칸은 크기를 재는 자일 뿐이다
whole, pin = holes.fill(Image.fromarray(sheet)); whole.save(A.out, optimize=True); pin and print('바늘구멍 메움', pin); print('배율', round(S, 4), '키', high, *note); print('빛깔(밝기·색·닮음)', drift); [print('✗', b) for b in bad]; print('✓' if not bad else f'✗ {len(bad)}곳'); sys.exit(bool(bad))
