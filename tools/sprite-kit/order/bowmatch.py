"""활 끝이 꽃가지·말린 고자·옷에 겹쳐 bowfind 로 못 찾는 장수: 서기 1번 칸의 활을 본으로 떠 다른 칸에서 같은 활을 찾는다.
  py -3 -X utf8 tools/sprite-kit/order/bowmatch.py <묶음 폴더> <장수> 위x,위y 아래x,아래y 손x,손y [동작 …]
서기 1번 칸(칸 좌표)에서 시위가 걸릴 두 끝과 활 쥔 손을 준다. 찾은 자리는 string.json 에 적는다. 이미 적힌 칸(당긴 칸)은 건드리지 않는다.
놓은 뒤 한두 칸은 활이 더 펴져 있어도 5화소 안에서 따라간다. 맞은 정도가 낮은 칸은 ?를 붙여 알린다(눈으로 본다)."""
import json, math, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
root, name = Path(sys.argv[1]), sys.argv[2]; up, lo, hand = (np.array([float(v) for v in a.split(',')]) for a in sys.argv[3:6]); only = sys.argv[6:] or ['idle', 'walk', 'attack', 'react', 'skill']
fit = root / name / 'fit'; J = root / name / 'string.json'; marks = json.loads(J.read_text('utf8')) if J.exists() else {}
def cells(act):
    p = fit / f'{act}-bare.png'; im = Image.open(p if p.exists() else fit / f'{act}.png').convert('RGBA'); W, H = (480, 320) if act == 'skill' else (360, 224); n = im.width // W
    return [np.asarray(im.crop((i % n * W, i // n * H, i % n * W + W, i // n * H + H))) for i in range(n * (im.height // H))]
base = cells('idle')[0]; GREY = np.array([70, 76, 71], np.float32)
def flat(a): al = a[..., 3:].astype(np.float32) / 255; return (a[..., :3] * al + GREY * (1 - al)).astype(np.float32)
# 활만 남긴다: 두 끝과 손을 잇는 띠 안의 화소. 손에서 먼 쪽만 본다(손은 칸마다 다르게 그려진다)
h, w = base.shape[:2]; yy, xx = np.mgrid[:h, :w]; n, lab, st, _ = cv2.connectedComponentsWithStats((base[..., 3] > 130).astype(np.uint8), connectivity=8)
left = min(up[0], lo[0]) - 9; band = (yy >= up[1] - 3) & (yy <= lo[1] + 3) & (xx >= left) & (xx <= left + 26) & (np.abs(yy - hand[1]) > 9) & (base[..., 3] > 130)
def part(sel):
    m = band & sel; ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() - 1, xs.max() + 2, ys.min() - 1, ys.max() + 2; return m[y0:y1, x0:x1].astype(np.float32), flat(base)[y0:y1, x0:x1], (x0, y0)
halves = [(part(yy < hand[1]), up), (part(yy > hand[1]), lo)]
def find(img, al, half, centre, r):
    (m, t, (x0, y0)), tip = half; best = (9e9, None)
    for deg in range(-24, 25, 4):
        H, W = m.shape; M = cv2.getRotationMatrix2D((W / 2, H / 2), deg, 1); P = 8; M[:, 2] += P; size = (W + 2 * P, H + 2 * P)
        tm = (cv2.warpAffine(m, M, size, flags=cv2.INTER_NEAREST) > .5).astype(np.float32); tt = cv2.warpAffine(t, M, size, flags=cv2.INTER_NEAREST); p = M @ np.array([tip[0] - x0, tip[1] - y0, 1])
        if tt.shape[0] > img.shape[0]: continue
        s = cv2.matchTemplate(img, tt, cv2.TM_SQDIFF, mask=np.dstack([tm] * 3)) / tm.sum() / 3
        Y, X = np.mgrid[:s.shape[0], :s.shape[1]]; far = np.hypot(X + p[0] - centre[0], Y + p[1] - centre[1]); s = np.where(far <= r, s + far * 6, 9e9); i = np.unravel_index(np.argmin(s), s.shape)
        if s[i] < best[0]: best = (float(s[i]), (int(round(i[1] + p[0])), int(round(i[0] + p[1]))), deg)
    return best
from_ = {'idle': (0, 0), 'walk': (0, 0), 'react': (0, 0), 'attack': (0, 0), 'skill': (45, 96)}  # 기술 칸은 480×320 이라 같은 자리가 이만큼 옮겨 앉는다
for act in only:
    for i, a in enumerate(cells(act)):
        row = marks.setdefault(act, {})
        if str(i) in row and not (isinstance(row[str(i)], dict) and row[str(i)].get('auto')): continue
        if not a[..., 3].any(): continue
        img, al, best = flat(a), a[..., 3], None; off = np.array(from_[act], float)
        one = [find(img, al, q, q[1] + off, 48) for q in halves]
        # 두 끝 사이 길이가 본과 너무 다르면 잘 맞은 쪽을 믿고 다른 쪽을 그 둘레에서 다시 찾는다
        span = math.dist(up, lo)
        if abs(math.dist(one[0][1], one[1][1]) - span) > 9 or abs((one[0][1][0] - one[1][1][0]) - (up[0] - lo[0])) > 22:
            k = 0 if one[0][0] < one[1][0] else 1; o = 1 - k; turn = math.radians(-one[k][2]); v = halves[o][1] - halves[k][1]; v = np.array([v[0] * math.cos(turn) - v[1] * math.sin(turn), v[0] * math.sin(turn) + v[1] * math.cos(turn)])
            one[o] = find(img, al, halves[o], np.array(one[k][1]) + v, 12)
        t = [list(one[0][1]), list(one[1][1])]
        for q in t:  # 활에서 떨어진 끝은 가장 가까운 활 화소로
            ys, xs = np.where(al[max(0, q[1] - 14):q[1] + 15, max(0, q[0] - 8):q[0] + 9] > 200); ys, xs = ys + max(0, q[1] - 14), xs + max(0, q[0] - 8)
            if len(ys):
                d = np.hypot(ys - q[1], xs - q[0]); k = int(np.argmin(d))
                if d[k] > 1.5: q[0], q[1] = int(xs[k]), int(ys[k])
        mid = [(t[0][j] + t[1][j]) / 2 + (hand[j] - (up[j] + lo[j]) / 2) for j in (0, 1)]
        row[str(i)] = {'tips': t, 'hand': [round(v) for v in mid], 'auto': 1}; bad = max(one[0][0], one[1][0]) > 2600 or abs(math.dist(*t) - span) > 10
        print(f'{act} {i+1}번 {t} 벗어남 {one[0][0]:.0f}/{one[1][0]:.0f} 기욺 {one[0][2]}/{one[1][2]}' + (' ?' if bad else ''))
J.write_text(json.dumps(marks), 'utf8')
