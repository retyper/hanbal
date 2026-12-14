# -*- coding: utf-8 -*-
"""받은 그림(out/)을 게임에 넣기까지 한 번에 돌린다. 판정은 모두 숫자이고, 흠이 있는 사람은 넣지 않고 까닭을 남긴다.
  py -3 -X utf8 tools/sprite-kit/order/run.py <주문 폴더> 장수...            굽기 → 빛깔 → 걷기 → 기술 동작 → (모두 ✓ 인 사람만) 등록 → 전투 띠 → 표와 궤적
  py -3 -X utf8 tools/sprite-kit/order/run.py <주문 폴더> 장수... --check    굽고 재기만 하고 넣지 않는다
<주문 폴더>/<장수>/fit/idle.png 이 있으면 그 서기를 그대로 쓴다. 결과는 <주문 폴더>/<장수>/결과.json.
LLM 이 보는 것은 이 뒤의 두 가지뿐이다: tools/asset-vision.mjs(같은 사람인가) · tools/downed-lint.mjs(쓰러짐 자세).
"""
import json, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; PY = [sys.executable, '-X', 'utf8']
root = Path(sys.argv[1]); names = [a for a in sys.argv[2:] if a[0] != '-']; heroes = json.loads((HERE / 'heroes.json').read_text('utf8'))
NODE = ['node', '--experimental-strip-types', '--no-warnings']

def run(cmd): r = subprocess.run([str(c) for c in cmd], cwd=ROOT, capture_output=True, text=True, encoding='utf8', errors='replace'); return r.returncode, (r.stdout + r.stderr).strip()
def faults(t): return [l for l in t.splitlines() if l.startswith('✗')]

good = []
for n in names:
    kit = heroes[n]['kit']; fit = root / n / 'fit'; fit.mkdir(exist_ok=True); out = root / n / 'out'; bad = {}; new = []
    live = ROOT / 'public/realm/omake/new-cast' / n
    for act in ('idle', 'walk', 'attack', 'react', 'skill', 'fall'):  # 새로 안 그린 동작은 작업 폴더의 옛 그림이 아니라 지금 게임에 든 그림을 쓴다
        if (live / f'{act}.png').exists() and not (out / f'{n}-{act}.png').exists(): shutil.copy2(live / f'{act}.png', fit / f'{act}.png'); (fit / f'{act}-bare.png').unlink(missing_ok=True)
    far = ['--ranged'] if kit in ('bow', 'sling') else []
    for act in ('idle', 'walk', 'attack', 'react', 'skill', 'fall', 'dash'):
        src, dst = out / f'{n}-{act}.png', fit / f'{act}.png'
        if act == 'idle' and dst.exists(): continue
        if not src.exists():
            if not dst.exists() and act != 'dash': bad[act] = ['그림이 없다']
            continue
        cmd = [*PY, HERE / 'bake.py', src, act, dst, *([] if act == 'idle' else ['--same', fit / 'idle.png']), *far]; code, t = run(cmd); f = faults(t)
        if f and act != 'idle' and all('빛깔' in l or '곳' in l for l in f):  # 빛깔만 다르면 서기에 맞춘다
            code, t = run([*PY, HERE / 'tonematch.py', fit, act]); f = faults(t); code = 1 if f or '✓' not in t else 0
        m = re.search(r'앞거리가 다르다 \[(\d+), (\d+)\]', t)
        if m and len([l for l in f if '곳' not in l]) == 1 and 18 < abs(int(m[1]) - int(m[2])) <= 24:  # 조금 모자란 쪽의 때리는 두 칸만 앞으로 민다
            gap = int(m[1]) - int(m[2]); step = abs(gap) - 17; im = Image.open(dst).convert('RGBA')
            for k in ((7, 8) if gap > 0 else (2, 3)): x, y = k % 5 * 360, k // 5 * 224; c = im.crop((x, y, x + 360 - step, y + 224)); im.paste((0, 0, 0, 0), (x, y, x + 360, y + 224)); im.paste(c, (x + step, y))
            im.save(dst, optimize=True); f, code = [], 0; print('  ', n, act, f'때리는 칸 {step} 화소 앞으로')
        (fit / f'{act}-bare.png').unlink(missing_ok=True)  # 새로 구운 띠에는 시위가 없다
        new.append(act)
        if code or f: bad[act] = f or [t.splitlines()[-1] if t else '멈춤']
    if 'walk' not in bad:
        code, t = run([*PY, HERE.parent / 'walk-lint.py', '--sheet', fit / 'walk.png'])
        if faults(t): bad['walk'] = faults(t)
    if 'skill' not in bad:
        code, t = run([*PY, HERE / 'posecheck.py', '--sheet', fit / 'skill.png', heroes[n].get('moves', kit)])
        if code: bad['skill'] = [t]
    if kit == 'bow' and not bad and set(new) - {'fall', 'dash'}:  # 시위와 화살을 얹는다. 못 찾은 칸이 있으면 넣지 않는다
        code, t = run([*PY, HERE / 'bowstring.py', root, n, '--only', ','.join(new), '--view', root / n / '시위.png']); f = [l for l in t.splitlines() if '못 찾음' in l]
        if code or f: bad['시위'] = f or [t.splitlines()[-1]]
    (root / n / '결과.json').write_text(json.dumps(bad, ensure_ascii=False, indent=1), 'utf8')
    print('✗' if bad else '✓', n, json.dumps(bad, ensure_ascii=False)[:400] if bad else ''); good += [] if bad else [n]
if good and '--check' not in sys.argv:
    steps = [[*PY, HERE / 'register.py', root, *good], [*PY, HERE / 'settle.py', *good], [*PY, HERE / 'to-battle.py', *good], ['node', 'tools/sprite-kit/headgear.mjs'], ['node', 'tools/sprite-kit/write-spritepx.mjs'],
             [*NODE, 'tools/measure-weapon-lines.mjs'], [*NODE, 'tools/bake-omake-motions.ts'], [*NODE, 'tools/bake-duel-effect-landmarks.ts'], [*NODE, 'tools/bake-weapon-trails.ts']]
    for s in steps:
        code, t = run(s)
        if code and 'measure' not in str(s): sys.exit(f'멈춤: {s[-1]}\n{t[-900:]}')
    print('넣음', *good)
sys.exit(len(good) < len(names))
