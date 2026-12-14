"""활 장수의 시위와 화살을 화소로 얹는다(원화에는 시위가 없다: 형 11-30 「당긴 활은 시위 없이」).
  py -3 -X utf8 tools/sprite-kit/order/bowstring.py <cast 폴더> <장수> [--view 나갈.png]
<cast 폴더>/<장수>/string.json: {"attack": {"1": [x, y], "2": null}, "skill": {…}}  칸 번호 → 시위를 쥔 손(칸 좌표), null 은 놓은 칸(곧은 시위).
활채 끝은 활 쥔 손에서 위아래로 한 줄씩 따라가 찾는다. 이미 얹은 띠에 두 번 얹지 않게 fit/<동작>-bare.png 를 남겨 늘 거기서 시작한다."""
import json, math, shutil, sys
import cv2
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); from bowfind import bow, skin
root, name = Path(sys.argv[1]), sys.argv[2]; fit = root / name / 'fit'; view = sys.argv[sys.argv.index('--view') + 1] if '--view' in sys.argv else None
GRID = {'attack': (5, 360, 224), 'skill': (4, 480, 320), 'idle': None, 'walk': None, 'react': None}; hand_file = root / name / 'string.json'; marks = json.loads(hand_file.read_text('utf8')) if hand_file.exists() else {}; shown = []
DRAWN = {'attack': {'1': 'auto', '2': None, '6': 'auto', '7': None}, 'skill': {'10': 'auto', '11': None}}  # 당긴 칸과 놓은 칸은 주문 틀이 정해 둔 자리다

def arms(cells):
    """이 띠에서 활이 온전히 보이는 칸들로 잰 활: 손에서 윗고자·아랫고자까지의 길이"""
    v = []
    for a in cells:
        (hx, hy), t = bow(a)
        if t:
            u, d = (math.dist(q, (hx, hy)) for q in t)
            if 60 < math.dist(*t) < 130 and .62 < u / d < 1.6: v.append([u, d])
    return np.median(v, 0) if len(v) > 1 else None

def trace(a, left):
    """활이 옷·다리에 겹친 칸: 활은 늘 몸보다 바깥에 있으니 바깥 윤곽(등이 보이는 칸은 왼쪽)을 손에서 따라간다. [(손, 윗고자, 아랫고자)]"""
    side = -1 if left else 1; on = a[..., 3] > 200; r = []
    out = {y: (np.where(on[y])[0].max() if side > 0 else np.where(on[y])[0].min()) for y in range(a.shape[0]) if on[y].any()}
    n, _, st, ce = cv2.connectedComponentsWithStats(skin(a).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        hx, hy = ce[i]; y0 = round(hy)
        if not (12 <= st[i, 4] <= 200 and y0 in out and abs(out[y0] - hx) < 18): continue
        q = []
        for d in (-1, 1):
            y = y0; last = out[y0]
            while y + d in out and abs(out[y + d] - last) <= (9 if abs(y + d - y0) < 14 else 3): y += d; last = out[y]
            q.append((int(last) - side * 2, y))
        r.append(((hx, hy), *q))
    return r

def find(a, ref, left):
    """활 쥔 손과 두 끝. 두 길로 찾은 끝 가운데 길이가 맞는 것을 쓰고, 한쪽만 맞으면 다른 쪽은 손 너머로 이어 그 자리에 활 화소가 있을 때만 쓴다. 아니면 None"""
    h, t = bow(a); seen = ([(h, *t)] if t else []) + trace(a, left); side = -1 if left else 1; on = a[..., 3] > 200; mid = np.median(np.where(on)[1]); best = None
    for hand, up, dn in seen:
        if (hand[0] - mid) * side < 8: continue  # 활은 앞쪽 손에 있다
        for e0 in [up] + [q[1] for q in seen if math.dist(q[0], hand) < 6]:
            for e1 in [dn] + [q[2] for q in seen if math.dist(q[0], hand) < 6]:
                o = [abs(math.dist(e, hand) / r - 1) for e, r in ((e0, ref[0]), (e1, ref[1]))]; bend = abs((e0[0] - hand[0]) - (e1[0] - hand[0])) / 60
                if max(o) < .22 and (best is None or sum(o) + bend * .1 < best[0]): best = (sum(o) + bend * .1, hand, [e0, e1])
    if best: return best[1:]
    for hand, *e in seen:
        if (hand[0] - mid) * side < 8: continue
        for k in (0, 1):
            if abs(math.dist(e[k], hand) / ref[k] - 1) > .15: continue
            dx, dy = e[k][0] - hand[0], e[k][1] - hand[1]; z = ref[1 - k] / math.hypot(dx, dy)  # 활은 손을 가운데 두고 위아래가 닮았다: 앞뒤 휨은 그대로, 위아래만 뒤집는다
            for lean in (1, .5, 0, -.5, -1):
                x, y = round(hand[0] + dx * z * lean), round(hand[1] - dy * z)
                if 4 < y < a.shape[0] - 4 and on[y - 2:y + 3, x - 2:x + 3].any() and not on[y + (6 if k == 0 else -6), x - 1:x + 2].any():
                    q = [e[k], (x, y)]; return hand, q if k == 0 else q[::-1]
    return None

def pull(a, hx, hy):
    """시위 쥔 손을 살빛에서 찾는다. 활 쥔 손에서 왼쪽으로 45~75, 높이가 비슷한 손 크기 덩이의 앞 끝. 없으면 손으로 찍은 열다섯 칸의 가운데 값"""
    n, _, st, ce = cv2.connectedComponentsWithStats(skin(a).astype(np.uint8), connectivity=8)
    c = [(abs(st[i, 4] - 75), ce[i]) for i in range(1, n) if 45 <= st[i, 4] <= 100 and -75 <= ce[i][0] - hx <= -45 and abs(ce[i][1] - hy + 4) < 10]
    x, y = min(c, key=lambda q: q[0])[1] if c else (hx - 59, hy - 5)
    return [round(x) + 7, round(y)]
STRING, SHAFT, HEAD, FLETCH, LINE = (214, 203, 178), (150, 112, 70), (206, 210, 214), (232, 226, 210), (34, 26, 22)
only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else list(GRID)  # 이미 시위가 있는 띠에 또 얹지 않는다
for act in [a for a in GRID if a in only]:
    cells = {**DRAWN.get(act, {}), **marks.get(act, {})}
    src, bare = fit / f'{act}.png', fit / f'{act}-bare.png'
    if not bare.exists(): shutil.copy2(src, bare)
    sheet = Image.open(bare).convert('RGBA'); cols, W, H = GRID[act] or (sheet.width // 360, 360, 224)
    ref = arms([np.asarray(sheet.crop((k % cols * W, k // cols * H, k % cols * W + W, k // cols * H + H))) for k in range(cols * (sheet.height // H))])
    for i in range(cols * (sheet.height // H)):
        if cells.get(str(i)) == 'skip': continue
        grip = cells.get(str(i)); x0, y0 = i % cols * W, i // cols * H; cell = sheet.crop((x0, y0, x0 + W, y0 + H)); a = np.asarray(cell).copy()
        if not a[..., 3].any(): continue
        (hx, hy), tips = bow(a)
        if grip is None and ref is not None and act != 'attack': (hx, hy), tips = find(a, ref, act == 'skill' and i == 4) or ((hx, hy), None)
        if grip == 'auto': grip = pull(a, hx, hy)
        if isinstance(grip, dict): tips = [tuple(t) for t in grip['tips']]; (hx, hy), grip = grip['hand'], grip.get('grip')  # 옷·몸에 겹쳐 못 찾은 칸은 손으로 찍는다
        if not tips or not grip and not isinstance(cells.get(str(i)), dict) and not 60 < math.dist(*tips) < 130: print(f'{name} {act} {i + 1}번: 활 끝을 못 찾음 {tips}'); continue
        over = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(over)
        if grip and len(grip) == 4: tips[0] = tuple(grip[2:])  # 활 윗고자가 머리 깃에 닿은 칸은 손으로 찍은 자리를 쓴다
        if grip:
            grip = grip[:2]
            gx, gy = grip
            for t in tips: d.line([t, (gx, gy)], fill=STRING + (255,))
            ux, uy = hx + 14 - gx, hy - 3 - gy; L = math.hypot(ux, uy); ux, uy = ux / L, uy / L; tipx, tipy = gx + ux * L, gy + uy * L
            d.line([(gx, gy), (tipx, tipy)], fill=SHAFT + (255,), width=1); d.line([(gx, gy + 1), (tipx - 3, tipy + 1)], fill=LINE + (255,), width=1)
            d.line([(gx + 2, gy - 1), (gx + 9, gy - 1)], fill=FLETCH + (255,)); d.polygon([(tipx - 4, tipy - 2), (tipx + 2, tipy), (tipx - 4, tipy + 2)], fill=HEAD + (255,))
        else: d.line(tips, fill=STRING + (255,))
        o = np.asarray(over).copy()
        # 손가락·얼굴 앞으로는 시위가 지나가지 않는다(화살은 활 쥔 손 뒤로): 쥔 손 화소는 남긴다
        keep = skin(a); near = np.zeros_like(keep); yy, xx = np.mgrid[:H, :W]
        for cx, cy, r in ([(hx, hy, 9)] + ([(grip[0] - 3, grip[1], 5)] if grip else [])): near |= (xx - cx) ** 2 + (yy - cy) ** 2 < r * r
        o[keep & near] = 0; a[o[..., 3] > 0] = o[o[..., 3] > 0]; out = Image.fromarray(a); sheet.paste(out, (x0, y0)); shown.append((f'{name} {act}{i}', out, tips, (hx, hy)))
    sheet.save(src, optimize=True)
if view:
    v = Image.new('RGB', (len(shown) * 400, 500), (70, 76, 71)); d = ImageDraw.Draw(v)
    for k, (label, c, tips, (hx, hy)) in enumerate(shown):
        bx, by = round(hx) - 85, round(hy) - 50; q = c.crop((bx, by, bx + 100, by + 120)).resize((400, 480), 0); v.paste(q, (k * 400, 20), q); d.text((k * 400 + 4, 2), f'{label}  왼위 ({bx},{by}) 끝 {tips}', fill=(255, 230, 90))
        for t in range(0, 100, 10): d.text((k * 400 + t * 4, 490), str(bx + t), fill=(255, 255, 0)); d.line([(k * 400 + t * 4, 480), (k * 400 + t * 4, 490)], fill=(255, 255, 0))
        for t in range(0, 110, 10): d.text((k * 400, 20 + t * 4), str(by + t), fill=(255, 255, 0))
    v.save(view)
