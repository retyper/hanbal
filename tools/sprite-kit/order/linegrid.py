"""무기 궤적을 못 잡은 칸에 눈금을 얹어 크게 본다. 읽은 자리는 tools/weapon-line-hand.json 에 {"장수": {"칸": [뿌리x, 뿌리y, 끝x, 끝y]}} 로 적는다.
  py -3 -X utf8 tools/sprite-kit/order/linegrid.py 나갈.png aw1-aryeong:skill:11 …   (칸은 measure-weapon-lines 가 찍는 번호 · 끝에 :L 을 붙이면 왼쪽 위부터 보인다)"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
R = Path('public/realm'); cast = {a['sprite']: a for a in json.loads((R / 'omake/new-cast/motions.json').read_text('utf8'))}; N = 130; Z = 5; spec = sys.argv[2:]
o = Image.new('RGB', (min(4, len(spec)) * N * Z, (len(spec) + 3) // 4 * N * Z), (65, 72, 67)); d = ImageDraw.Draw(o)
for k, s in enumerate(spec):
    n, act, cel = s.split(':')[:3]; f = next(f for f in cast[n]['actions'][act] if str(f['id']) == cel); x, y, w, h = f['crop']; c = Image.open(R / f['source']).convert('RGBA').crop((x, y, x + w, y + h)); b = c.getbbox()
    x0, y0 = max(0, b[0] - 6) if s.endswith(':L') else max(0, b[2] - N + 8), max(0, b[1] - 4) if s.endswith(':L') else max(0, b[3] - N + 8); q = c.crop((x0, y0, x0 + N, y0 + N)).resize((N * Z, N * Z), 0); X, Y = k % 4 * N * Z, k // 4 * N * Z; o.paste(q, (X, Y), q)
    for g in range(0, N, 10):
        gx, gy = (-x0 % 10 + g) * Z + X, (-y0 % 10 + g) * Z + Y; d.line([(gx, Y), (gx, Y + N * Z)], fill=(100, 110, 104)); d.line([(X, gy), (X + N * Z, gy)], fill=(100, 110, 104)); d.text((gx + 1, Y + 1), str(x0 + -x0 % 10 + g), fill=(255, 230, 80)); d.text((X + 1, gy + 1), str(y0 + -y0 % 10 + g), fill=(255, 230, 80))
    o.paste(q, (X, Y), q); d.text((X + 200, Y + 14), s, fill=(255, 120, 120))
o.save(sys.argv[1])
