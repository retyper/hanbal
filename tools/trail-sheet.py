"""tools/trail-sheet.ts 가 낸 칸들을 그림 한 장으로. py -3 -X utf8 tools/trail-sheet.py 칸.json 나갈.png"""
import base64, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
REALM = Path(__file__).resolve().parents[1] / 'public/realm'; cells = json.loads(Path(sys.argv[1]).read_text('utf8')); rows = {}
for c in cells: rows.setdefault((c['sprite'], c['action']), []).append(c)
W, HH = 300, 250; sheet = Image.new('RGB', (W * max(map(len, rows.values())), HH * len(rows)), (40, 34, 30)); d = ImageDraw.Draw(sheet)
def layer(c, front):
    t = c['trail']; ink = np.frombuffer(base64.b64decode(t['ink']), np.uint8).reshape(t['h'], t['w']); f = np.frombuffer(base64.b64decode(t['front']), np.uint8).reshape(t['h'], t['w'])
    a = np.zeros((t['h'], t['w'], 4), np.uint8)
    for k, color in enumerate(c['colors'], 1): a[(ink == k) & ((f == 1) == front)] = [*(int(color[i:i + 2], 16) for i in (1, 3, 5)), 255]
    s = c['rect'][2] / c['size'][0]; return Image.fromarray(a).resize((max(1, round(t['w'] * s)), max(1, round(t['h'] * s))), 0), c['rect'][0] + t['x'] * s, c['rect'][1] + t['y'] * s
for y, (key, row) in enumerate(rows.items()):
    for x, c in enumerate(row):
        X, Y, w, h = c['crop']; art = Image.open(REALM / c['source']).convert('RGBA').crop((X, Y, X + w, Y + h)).resize((round(c['at'][2]), round(c['at'][3])), 0)
        if c['flip']: art = art.transpose(0)
        view = Image.new('RGBA', (520, 420)); foot = 400
        for im, ax, ay in (layer(c, False), (art, c['at'][0], c['at'][1]), layer(c, True)):
            p = Image.new('RGBA', view.size); p.paste(im, (round(220 + ax), round(330 + ay))); view.alpha_composite(p)
        b = art.getbbox(); cx = round(220 + c['at'][0] + (b[0] + b[2]) / 2); cy = round(330 + c['at'][1] + (b[1] + b[3]) / 2)
        q = view.crop((cx - 100, cy - 83, cx + 100, cy + 83)).resize((W, HH - 1), 0); sheet.paste(q, (x * W, y * HH), q); d.text((x * W + 4, y * HH + 4), f"{key[0]} {key[1]} {c['index'] + 1}번 {'HIT' if c['hit'] else ''} 단계{c['stage']}", fill=(255, 230, 90))
sheet.save(sys.argv[2]); print(sheet.size)
