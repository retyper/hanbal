"""주문에 붙일 마네킹: 감상실 관절 자료(rigs.json)를 얼굴도 옷도 없는 인형으로 그린다.
다른 장수 그림을 자세 견본으로 주면 그 사람 옷·얼굴·빈손 버릇이 묻어 온다(형 12-13 「말갈기에서 스택오버된거야」).
가까운(화면 쪽) 팔다리 = 주황, 먼(배경 쪽) 팔다리 = 파랑. 늘 먼 쪽을 먼저 그려 앞뒤가 한눈에 보인다.
  py -3 -X utf8 tools/sprite-kit/order/mannequin.py <본 장수> <동작> <나갈.png> [--cells 0,2,4,5,7] [--cols 4]
"""
import argparse, json, math
from PIL import Image, ImageDraw
p = argparse.ArgumentParser(); p.add_argument('actor'); p.add_argument('action'); p.add_argument('out'); p.add_argument('--cells', default=''); p.add_argument('--cols', type=int, default=4)
A = p.parse_args(); Z = 3
ALL = json.load(open('public/realm/omake/rigs.json', encoding='utf8'))['actors']
top, _, legs = A.actor.partition('+')  # 'haesol+sori' = 윗몸은 haesol, 다리 차례는 sori(걷기 1번이 뒤꿈치 딛기)
rig = ALL[top][A.action]
if legs and legs != top:
    for i, low in ALL[legs][A.action].items():
        up = rig[i] if top != 'ara' else low; dx, dy = (low['joints']['hip'][k] - up['joints']['hip'][k] for k in (0, 1))
        J = {k: v if k in ('hip', 'rightKnee', 'rightFoot', 'leftKnee', 'leftFoot') else [up['joints'][k][0] + dx, up['joints'][k][1] + dy] for k, v in low['joints'].items()}
        W = [[x + dx, y + dy] for x, y in up['weapon']]
        if top == 'ara': hx, hy = J['rightHand']; W = [[hx, hy], [hx + 51, hy + 35]]  # 칼은 여덟 칸 내내 앞쪽 아래 한 기울기
        if i in '37':  # 넘김: 나가는 발은 아직 안 닿았다. 닿은 그림을 주면 다음 디딤 칸과 같은 그림이 온다(walk-lint W2)
            f = max(('right', 'left'), key=lambda t: J[t + 'Foot'][0]); J[f + 'Foot'] = [J[f + 'Foot'][0] - 8, J[f + 'Foot'][1] - 11]; J[f + 'Knee'] = [J[f + 'Knee'][0] + 2, J[f + 'Knee'][1] - 7]
            low = {**low, 'soles': {k: ([[x - 8, y - 11] for x, y in v] if k == f else v) for k, v in (low.get('soles') or {}).items()}}
        rig[i] = {**low, 'joints': J, 'weapon': W, 'frontArm': up['frontArm']}
ids = [int(v) for v in A.cells.split(',')] if A.cells else sorted(map(int, rig))
NEAR, FAR, BODY, HEAD, STEEL, BG = (238, 134, 48), (66, 120, 214), (186, 184, 176), (214, 212, 204), (96, 96, 92), (65, 72, 67)
pts = [q for i in ids for q in [*rig[str(i)]['joints'].values(), *rig[str(i)]['weapon']]]
x0, x1, y0 = min(q[0] for q in pts) - 24, max(q[0] for q in pts) + 24, min(q[1] for q in pts) - 26
CW, CH = int(x1 - x0), int(16 - y0); rows = math.ceil(len(ids) / A.cols)
im = Image.new('RGB', (CW * Z * A.cols, CH * Z * rows), BG); d = ImageDraw.Draw(im)
def limb(o, ps, w, c):
    ps = [(o[0] + (x - x0) * Z, o[1] + (y - y0) * Z) for x, y in ps]
    for rim, col in ((2, tuple(v // 3 for v in c)), (0, c)):
        d.line(ps, fill=col, width=int((w + rim) * Z), joint='curve')
        for x, y in ps: r = (w + rim) * Z / 2; d.ellipse((x - r, y - r, x + r, y + r), fill=col)
for n, i in enumerate(ids):
    c = rig[str(i)]; J = c['joints']; o = (n % A.cols * CW * Z, n // A.cols * CH * Z)
    near = {'arm': c.get('frontArm') or 'right', 'leg': c.get('frontLeg') or 'right'}; other = {'right': 'left', 'left': 'right'}
    def leg(s, col):
        limb(o, [J['hip'], J[s + 'Knee'], J[s + 'Foot']], 11, col)
        fx, fy = J[s + 'Foot']; sole = (c.get('soles') or {}).get(s); limb(o, [J[s + 'Foot'], sole[1] if sole else (fx + 12, fy + 4)], 8, col)
    arm = lambda s, col: limb(o, [J[s + 'Shoulder'], J[s + 'Elbow'], J[s + 'Hand']], 8, col)
    arm(other[near['arm']], FAR); leg(other[near['leg']], FAR)
    limb(o, [J['neck'], J['hip']], 21, BODY); leg(near['leg'], NEAR)
    x, y = J['head']; r = 17; q = (o[0] + (x - x0) * Z, o[1] + (y - y0) * Z); d.ellipse((q[0] - r * Z, q[1] - r * Z, q[0] + r * Z, q[1] + r * Z), fill=HEAD, outline=(70, 70, 66), width=Z)
    w = c['weapon']; w = [w[0], *w[-2:]] if c['kind'] == 'axe' else [w[0], w[-1]] if c['kind'] in ('spear', 'sword') and len(w) > 1 else w  # 자루는 늘 곧게(휜 인형을 주면 휜 무기가 온다)
    if len(w) > 1: limb(o, w, 4, STEEL)
    arm(near['arm'], NEAR)
im.save(A.out); print(A.out, im.size, ids)
