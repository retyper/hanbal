# 띠 고리 비교판 — 지금 띠(위)와 새 띠(아래) 여섯 칸 (서기 0 · 걷기 6 · 공격 14·15 · 맞음 18 · 쓰러짐 19)
# 사용: py -3 -X utf8 -I tools/asset-loop-board.py <manifest.json> <키> <지금 띠.png> <새 띠.png> <out.jpg>
import json, sys
from PIL import Image, ImageDraw, ImageFont
man, key, old, new, out = sys.argv[1:6]
cw, ch = json.load(open(man, encoding='utf-8'))[key]['cell'][:2]
pick = [0, 6, 14, 15, 18, 19]
S = 170
try: font = ImageFont.truetype('C:/Windows/Fonts/malgun.ttf', 18)
except Exception: font = None
o = Image.new('RGB', (len(pick) * S + 90, 2 * S + 30), (20, 20, 24))
d = ImageDraw.Draw(o)
d.text((8, 4), key, fill=(240, 220, 170), font=font)
for r, (tag, p) in enumerate((('지금', old), ('새', new))):
    try: im = Image.open(p).convert('RGBA')
    except Exception: continue
    d.text((8, 30 + r * S + S // 2 - 10), tag, fill=(255, 255, 255) if tag == '새' else (150, 150, 150), font=font)
    for i, f in enumerate(pick):
        if (f + 1) * cw > im.width: continue
        c = im.crop((f * cw, 0, (f + 1) * cw, ch)); c.thumbnail((S - 6, S - 6))
        bg = Image.new('RGBA', (S - 6, S - 6), (46, 54, 64, 255)); bg.alpha_composite(c, ((S - 6 - c.width) // 2, S - 6 - c.height))
        o.paste(bg.convert('RGB'), (90 + i * S, 30 + r * S))
o.save(out, quality=86)
