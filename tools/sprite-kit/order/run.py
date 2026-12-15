# -*- coding: utf-8 -*-
"""받은 그림(out/)을 게임에 넣기까지 한 번에 돌린다. 판정은 모두 숫자이고, 흠이 있는 사람은 넣지 않고 까닭을 남긴다.
  py -3 -X utf8 tools/sprite-kit/order/run.py <주문 폴더> 장수...            굽기 → 빛깔 → 걷기 → 기술 동작 → (모두 ✓ 인 사람만) 등록 → 전투 띠 → 표와 궤적
  py -3 -X utf8 tools/sprite-kit/order/run.py <주문 폴더> 장수... --check    굽고 재기만 하고 넣지 않는다
  py -3 -X utf8 tools/sprite-kit/order/run.py <주문 폴더> 장수... --register 굽기가 끝난 묶음을 넣기부터 잇는다(넣다가 멈췄을 때)
<주문 폴더>/<장수>/fit/idle.png 이 있으면 그 서기를 그대로 쓴다. 결과는 <주문 폴더>/<장수>/결과.json.
LLM 이 보는 것은 이 뒤의 두 가지뿐이다: tools/asset-vision.mjs(같은 사람인가) · tools/downed-lint.mjs(쓰러짐 자세).
"""
import json, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; PY = [sys.executable, '-X', 'utf8']
root = Path(sys.argv[1]); names = [a for a in sys.argv[2:] if a[0] != '-']; heroes = json.loads((HERE / 'heroes.json').read_text('utf8'))
NODE = ['node', '--experimental-strip-types', '--no-warnings']

def run(cmd): r = subprocess.run([str(c) for c in cmd], cwd=ROOT, capture_output=True, text=True, encoding='utf8', errors='replace'); return r.returncode, (r.stdout + r.stderr).strip()
def faults(t): return [l for l in t.splitlines() if l.startswith('✗')]

good = []
if '--register' in sys.argv:  # 굽기는 다 됐고 넣다가 멈춘 묶음: 결과가 깨끗한 장수만 넣기부터 잇는다
    good = [n for n in names if (root / n / '결과.json').exists() and (root / n / '결과.json').read_text('utf8').strip() == '{}']; print('넣기부터:', *good); rest, names = names, []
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
        cmd = [*PY, HERE / 'bake.py', src, act, dst, *([] if act == 'idle' else ['--same', fit / 'idle.png']), *far, *(['--scale', str(heroes[n]['bakeScale'][act])] if act in heroes.get(n, {}).get('bakeScale', {}) else [])]; code, t = run(cmd); f = faults(t)  # bakeScale: 키로 못 맞추는 칸(12-15 한결 맞음: 무릎 굽혀 낮은데 깃발 자루는 그대로 높아 몸이 작아짐 · 자루 길이로 맞춘 배율)
        if f and act != 'idle' and all('빛깔' in l or '곳' in l for l in f):  # 빛깔만 다르면 서기에 맞춘다
            code, t = run([*PY, HERE / 'tonematch.py', fit, act]); f = faults(t); code = 1 if f or '✓' not in t else 0
        elif not f and act != 'idle':  # 옷빛은 맞는데 살빛만 칙칙하거나 밝은 띠(갯내 공격 12-15: 살이 6.8 어두웠다)
            _, w = run([*PY, HERE / 'tonematch.py', fit, act, '--over=3']); '살' in w and print('  ', n, act, '살빛 맞춤', w.strip())
        m = re.search(r'앞거리가 다르다 \[(\d+), (\d+)\]', t)
        if m and len([l for l in f if '곳' not in l]) == 1 and 18 < abs(int(m[1]) - int(m[2])) <= 24:  # 조금 모자란 쪽의 때리는 두 칸만 앞으로 민다
            gap = int(m[1]) - int(m[2]); step = abs(gap) - 17; im = Image.open(dst).convert('RGBA')
            for k in ((7, 8) if gap > 0 else (2, 3)): x, y = k % 5 * 360, k // 5 * 224; c = im.crop((x, y, x + 360 - step, y + 224)); im.paste((0, 0, 0, 0), (x, y, x + 360, y + 224)); im.paste(c, (x + step, y))
            im.save(dst, optimize=True); f, code = [], 0; print('  ', n, act, f'때리는 칸 {step} 화소 앞으로')
        (fit / f'{act}-bare.png').unlink(missing_ok=True)  # 새로 구운 띠에는 시위가 없다
        new.append(act)
        if code or f: bad[act] = f or [t.splitlines()[-1] if t else '멈춤']
    shade = root / n / '먼다리.json'  # [[칸(1부터), 곱할 밝기, 다각형]] · 다리 차례는 맞는데 먼 다리의 그늘이 옅은 칸만 눈으로 보고 적는다
    if 'walk' in new and 'walk' not in bad and shade.exists():
        im = Image.open(fit / 'walk.png').convert('RGBA')
        for cell, dim, poly in json.loads(shade.read_text('utf8')):
            x, y = (cell - 1) % (im.width // 360) * 360, (cell - 1) // (im.width // 360) * 224; m = Image.new('L', im.size); ImageDraw.Draw(m).polygon([(x + a, y + b) for a, b in poly], fill=255)
            r, g, b, al = im.split(); im.paste(Image.merge('RGBA', [c.point(lambda v: round(v * dim)) for c in (r, g, b)] + [al]), (0, 0), m)
        im.save(fit / 'walk.png', optimize=True)
    if 'walk' not in bad:
        code, t = run([*PY, HERE.parent / 'walk-lint.py', '--sheet', fit / 'walk.png'])
        if faults(t): bad['walk'] = faults(t)
    if 'skill' not in bad:
        code, t = run([*PY, HERE / 'posecheck.py', '--sheet', fit / 'skill.png', heroes[n].get('moves', kit)])
        if code: bad['skill'] = [t]
    if kit == 'bow' and not bad and set(new) - {'fall', 'dash'}:  # 시위와 화살을 얹는다. 못 찾은 칸이 있으면 넣지 않는다
        if 'idle' not in new and ((out / f'{n}-idle.png').exists() or (fit / 'idle-bare.png').exists()): new.append('idle')  # 앞 검사가 다른 동작에서 멈추면 서기만 시위 없이 남았다(매눈·송양왕·완 12-15)
        code, t = run([*PY, HERE / 'bowstring.py', root, n, '--only', ','.join(new), '--view', root / n / '시위.png']); f = [l for l in t.splitlines() if '못 찾음' in l]
        if code or f: bad['시위'] = f or [t.splitlines()[-1]]
    (root / n / '결과.json').write_text(json.dumps(bad, ensure_ascii=False, indent=1), 'utf8')
    print('✗' if bad else '✓', n, json.dumps(bad, ensure_ascii=False)[:400] if bad else ''); good += [] if bad else [n]
if good and '--check' not in sys.argv:
    steps = [[*PY, HERE / 'register.py', root, *good], [*PY, HERE / 'harmonize.py', *good], [*PY, HERE / 'settle.py', *good], [*PY, HERE / 'to-battle.py', *good], ['node', 'tools/sprite-kit/headgear.mjs'], ['node', 'tools/sprite-kit/write-spritepx.mjs'],
             [*NODE, 'tools/measure-weapon-lines.mjs'], [*NODE, 'tools/bake-omake-motions.ts'], [*NODE, 'tools/bake-duel-effect-landmarks.ts'], [*NODE, 'tools/bake-weapon-trails.ts']]
    for s in steps:
        code, t = run(s)
        if code and 'measure' not in str(s): sys.exit(f'멈춤: {s[-1]}\n{t[-900:]}')
    look = root / '무기끝'; who = ','.join(heroes[n]['name'] for n in good); code, t = run([*NODE, 'tools/measure-weapon-lines.mjs', '--only', who, '--sheet', look])
    lost = [l.strip() for l in t.splitlines() if any(l.strip().startswith(heroes[n]['name'] + ' ') for n in good) and '재지 않음' not in l]
    print('무기 끝 못 잡은 칸:', *(lost or ['없음']), sep='\n  ')
    print('볼 것(분홍 점이 무기 끝에 있는가 · 틀린 칸은 tools/weapon-line-hand.json 에 적고 표를 다시 굽는다):', look / 'new-cast-lines.png')
    miss = [n for n in good if f"sprite: '{n}'" not in (ROOT / 'src/duel/cast-roster.ts').read_text('utf8')]  # 12-15 22명이 겨루기 명단에 빠져 tests/duel-cast 가 깨졌다
    if miss: print('겨루기 명단(src/duel/cast-roster.ts)과 PX_DUEL(src/duel/sprite-source.ts)에 아직 없다:', *miss)
    print('넣음', *good)
sys.exit(len(good) < len(names or rest))
