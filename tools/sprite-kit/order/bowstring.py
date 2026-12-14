"""활 장수의 시위와 화살을 화소로 얹는다(원화에는 시위가 없다: 형 11-30 「당긴 활은 시위 없이」).
  py -3 -X utf8 tools/sprite-kit/order/bowstring.py <cast 폴더> <장수> [--view 나갈.png]
<cast 폴더>/<장수>/string.json: {"attack": {"1": [x, y], "2": null}, "skill": {…}}  칸 번호 → 시위를 쥔 손(칸 좌표), null 은 놓은 칸(곧은 시위).
활채 끝은 활 쥔 손에서 위아래로 한 줄씩 따라가 찾는다. 이미 얹은 띠에 두 번 얹지 않게 fit/<동작>-bare.png 를 남겨 늘 거기서 시작한다."""
import json, math, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); from bowfind import bow, skin
root, name = Path(sys.argv[1]), sys.argv[2]; fit = root / name / 'fit'; view = sys.argv[sys.argv.index('--view') + 1] if '--view' in sys.argv else None
GRID = {'attack': (5, 360, 224), 'skill': (4, 480, 320), 'idle': None, 'walk': None, 'react': None}; marks = json.loads((root / name / 'string.json').read_text('utf8')); shown = []
STRING, SHAFT, HEAD, FLETCH, LINE = (214, 203, 178), (150, 112, 70), (206, 210, 214), (232, 226, 210), (34, 26, 22)
for act in GRID:
    cells = marks.get(act, {})
    src, bare = fit / f'{act}.png', fit / f'{act}-bare.png'
    if not bare.exists(): shutil.copy2(src, bare)
    sheet = Image.open(bare).convert('RGBA'); cols, W, H = GRID[act] or (sheet.width // 360, 360, 224)
    for i in range(cols * (sheet.height // H)):
        if cells.get(str(i)) == 'skip': continue
        grip = cells.get(str(i)); x0, y0 = i % cols * W, i // cols * H; cell = sheet.crop((x0, y0, x0 + W, y0 + H)); a = np.asarray(cell).copy()
        if not a[..., 3].any(): continue
        (hx, hy), tips = bow(a)
        if isinstance(grip, dict): tips = [tuple(t) for t in grip['tips']]; (hx, hy), grip = grip['hand'], grip.get('grip')  # 옷·몸에 겹쳐 못 찾은 칸은 손으로 찍는다
        if not tips or not grip and not 60 < math.dist(*tips) < 130: print(f'{name} {act} {i + 1}번: 활 끝을 못 찾음 {tips}'); continue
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
