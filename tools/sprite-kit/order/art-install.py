# -*- coding: utf-8 -*-
"""art.py 로 받은 큰 그림 셋을 게임에 넣는다: 각성 원화(900·320) · 피격(900) · 스킬바디(800x1200 과 윗몸 컷) · 얼굴 자리.
옛 원화로 만든 각성 영상은 새 모습과 달라 빼고 정지 그림으로 보여 준다. 바꾼 옛 그림과 영상은 저장소 밖(D:/에셋창고/asset-loop/aw1-old/art)에 보관한다.
  py -3 -X utf8 tools/sprite-kit/order/art-install.py <받은 폴더> aw1-이름...
"""
import json, re, shutil, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; REALM = ROOT / 'public/realm'; OLD = Path('D:/에셋창고/asset-loop/aw1-old/art'); NAVY = (16, 22, 38)
heroes = json.loads((HERE / 'heroes.json').read_text('utf8')); src = Path(sys.argv[1]); bodies = []
def keep(f):
    if f.exists(): q = OLD / f.relative_to(REALM); q.parent.mkdir(parents=True, exist_ok=True); q.exists() or shutil.copy2(f, q)
    f.parent.mkdir(parents=True, exist_ok=True); return f
for n in sys.argv[2:]:
    b = heroes[n]['bust']; got = {k: Image.open(src / n / 'out' / f'{k}.png').convert('RGB') for k in ('awaken', 'hit', 'body')}
    for k in ('awaken', 'hit'): assert abs(got[k].width / got[k].height - 1) < .02, (n, k, got[k].size)
    body = got['body']; assert abs(body.width / body.height - 2 / 3) < .02, (n, 'body', body.size)
    q = np.asarray(body).astype(int); edge = np.median(np.concatenate([q[:20].reshape(-1, 3), q[:, :20].reshape(-1, 3), q[:, -20:].reshape(-1, 3)]), 0); on = np.abs(q - edge).max(-1) > 40; xs = np.where(on.sum(0) > 2)[0]; ys = np.where(on.sum(1) > 2)[0]
    w = min(body.width, max((xs[-1] - xs[0]) / .9, (ys[-1] - ys[0]) / .9 * 2 / 3)); h = w * 1.5; x = min(max((xs[0] + xs[-1]) / 2 - w / 2, 0), body.width - w); y = min(max((ys[0] + ys[-1]) / 2 - h / 2, 0), max(0, body.height - h)); body = body.crop(tuple(round(v) for v in (x, y, x + w, min(y + h, body.height))))  # 사람이 판에 작게 들어온 그림은 사람에 맞춰 당겨 자른다(둘레 5%)
    got['awaken'].resize((900, 900), 1).save(keep(REALM / f'awaken-hd/{b}.jpg'), quality=88); got['awaken'].resize((320, 320), 1).save(keep(REALM / f'awaken/{b}.jpg'), quality=88)
    got['hit'].resize((900, 900), 1).save(keep(REALM / f'hit/awaken/{b}.webp'), 'WEBP', quality=86, method=6)
    a = np.asarray(body.resize((800, 1200), 1)).astype(int); rim = np.median(np.concatenate([a[:20].reshape(-1, 3), a[:, :20].reshape(-1, 3), a[:, -20:].reshape(-1, 3)]), 0)   # 받은 판의 남색을 다른 장수와 같은 남색으로 옮긴다
    w = np.clip(1 - np.abs(a - rim).max(-1) / 24, 0, 1)[..., None]; Image.fromarray(np.clip(a + w * (np.array(NAVY) - rim), 0, 255).round().astype(np.uint8)).save(keep(REALM / f'skill-body/aw1/{b}.jpg'), quality=90)
    keep(REALM / f'skill-body/aw1/cut/{b}.webp'); bodies.append(f'aw1/{b}')
    art = ROOT / 'src/realm/data/awaken-art.ts'; s = art.read_bytes().decode('utf8'); i = s.index('export const AWAKEN_LOOP:'); j = s.index('])', i); t = re.sub(rf"(?m)^  '{re.escape(b)}',.*\r?\n", '', s[i:j]); art.write_bytes((s[:i] + t + s[j:]).encode('utf8'))
    for f in [REALM / f'awaken-hd/{b}.png', *REALM.glob(f'awaken-loop/{b}.*mp4')]:
        if f.exists(): q = OLD / f.relative_to(REALM); q.parent.mkdir(parents=True, exist_ok=True); shutil.move(str(f), str(q))
    print(n, b, '판 빛깔', rim.astype(int).tolist())
subprocess.run([sys.executable, '-I', str(ROOT / 'tools/skill-cut-bake.py'), '--force', '--only', ','.join(bodies)], check=True)
subprocess.run([sys.executable, '-I', str(ROOT / 'tools/hit-focus.py')], check=True)
