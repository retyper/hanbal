"""감상실·겨루기의 새 그림(new-cast)을 열전·맵·전장이 읽는 띠로 바꾼다. 다시 그리거나 줄이지 않고 1:1 로 옮긴다.
  py -3 -X utf8 tools/sprite-kit/order/to-battle.py 장수... | all      → 뒤이어 node tools/sprite-kit/headgear.mjs
본 띠 gen-X.png (20칸 · 높이 160 · 뿌리 = 칸 한가운데 · 발 줄 154): 0 서기 · 1 숨 · 2 눈 감음 · 3 숨 · 4~11 걷기 · 12~17 공격 · 18 맞음 · 19 누움
곁 띠 gen-X-x.png (360×224 · 뿌리 132 · 발 줄 207): 20~23 쓰러짐 넷 · 24~28 공격 다섯 · 29·30 맞음 둘
각성 띠(aw1-X)의 계획이 38칸이면 곁 띠도 그 차례(높이 224 · 뿌리 92 · 발 줄 216)를 지켜 두 모습의 박자가 같다: 20·21 쓰러짐 · 22~25 숨 · 26~33 공격 · 34·35 맞음 · 36·37 일어섬 (버릇 칸이 없는 계획은 22~25 를, 공격 칸이 없는 26·30칸 계획은 26~33 을 빼고 당긴다)
--hd=<주문 폴더>: 원화가 있는 장수는 2배 띠 gen-X_hd.png 도 굽는다(hero-hd 표와 장부까지)
같이 고치는 곳: anim-px/manifest.json · tune/params.ts(HAEBI_IDLE.plans) · raid/hero-hd.ts · raid/dash-cells.ts(옛 그림을 안 섞는다) · battle-strikes.ts(무기 끝)
"""
import hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]; REALM = ROOT / 'public/realm'; PX = REALM / 'anim-px'; H, FEET = 160, 154; XW, XH, XR, XF = 360, 224, 132, 207
cast = {a['sprite']: a for a in json.loads((REALM / 'omake/new-cast/motions.json').read_text('utf8'))}
def cut(f):
    x, y, w, h = f['crop']; return Image.open(REALM / f['source']).convert('RGBA').crop((x, y, x + w, y + h)), f['rect'][0], f['rect'][1]
def reach(f): im, rx, ry = cut(f); ys, xs = np.where(np.asarray(im)[..., 3] > 40); return int(xs.min()) + rx, int(xs.max()) + rx, int(ys.min()) + ry, int(ys.max()) + ry, int(ys[xs.argmax()]) + ry
def put(sheet, i, w, root, floor, f, lift=0): im, rx, ry = cut(f); cell = Image.new('RGBA', (w, sheet.height)); cell.paste(im, (root + rx, floor + ry - lift)); sheet.paste(cell, (i * w, 0))
def edit(path, fn):
    p = ROOT / path; s = p.read_bytes().decode('utf8'); t = fn(s); p.write_bytes(t.encode('utf8'))
args = [x for x in sys.argv[1:] if not x.startswith('--')]; HD = next((Path(x[5:]) for x in sys.argv if x.startswith('--hd=')), None)  # --hd=<주문 폴더>
names = list(cast) if args == ['all'] else args; man = json.loads((PX / 'manifest.json').read_text('utf8'))
for n in names:
    a = cast[n]['actions']; top = lambda act: -min(reach(f)[2] for f in a[act]); back = lambda act: -min(reach(f)[0] for f in a[act]); act = min(('basicA', 'basicB'), key=lambda k: (top(k) > FEET, back(k) > 92, k)); b = a[act]; assert top(act) <= FEET, (n, '무기가 칸 위로 넘친다', top(act))
    old = a['idle'][1]['ticks'] > a['idle'][2]['ticks']; rest = [a['idle'][k] for k in ((0, 1, 2, 3) if old else (0, 2, 1, 3))]
    cells = rest + a['walk'] + [b[0], b[1], b[2], b[2], b[3], b[4]] + [a['hit'][1], a['fall'][7]]; r = [reach(f) for f in cells]
    half = max(max(-q[0], q[1] + 1) for q in r) + 3; w = max(208, -(-2 * half // 16) * 16); main = Image.new('RGBA', (w * 20, H))
    for i, (f, q) in enumerate(zip(cells, r)): put(main, i, w, w // 2, FEET, f, max(0, q[3] - (H - 1 - FEET)))
    params = (ROOT / 'src/tune/params.ts').read_bytes().decode('utf8'); twin = re.search(rf"(?m)^    '?aw1-{re.escape(n)}'?: (\{{ cells: (?:26|30|34|38),(?:.|\n)*?\}},)\r?\n(?=    \S|  \}})", params)
    if twin:
        plan = twin[1]; own = 'attack:' in plan; hit = int(re.search(r'hit: (\d)', plan)[1]) if own else 0
        g = {k: int(re.search(k + r': (\d+)', plan[plan.index('xGeom'):])[1]) for k in ('h', 'root', 'foot')} if 'xGeom' in plan else {'h': H, 'root': 0, 'foot': FEET}   # 규격이 없는 계획의 덧 띠는 본 띠와 같은 칸(뿌리 = 한가운데)
        extra = [a['fall'][3], a['fall'][5]] + ([rest[2], rest[1], rest[3], rest[0]] if 'quirk:' in plan else []) + ([] if not own else [b[0], b[0], b[1], b[1], b[2], b[3], b[4], b[4]] if hit == 4 else [b[0], b[1], b[1], b[2], b[3], b[3], b[4], b[4]]) + a['hit'] + [a['hit'][1], b[4]]
    else:
        g = {'h': XH, 'root': XR, 'foot': XF}; extra = [a['fall'][k] for k in (1, 3, 5, 7)] + b + a['hit']
        plan = f"{{ cells: {20 + len(extra)}, base: [0, 1], hold: 1.2, blink: 2, breath: [1, 3], fall: [20, 21, 22, 23], attack: {{ cells: [24, 25, 26, 27, 28], times: {[round(f['ticks'] / 60, 2) for f in b]}, hit: 2 }}, hurt: [29, 30], xGeom: {{ h: {XH}, root: {XR}, foot: {XF} }} }},"
    q = [reach(f) for f in extra]; g['root'] = g['root'] or -(-(max(max(-v[0], v[1] + 1) for v in q) + 4) // 8) * 8; left = -min(v[0] for v in q); cut_ = left - g['root']; cut_ > 0 and print(f'  {n}: 곁 띠 왼쪽이 {cut_}px 넘친다')
    xw = g['root'] * 2 if twin and 'xGeom' not in plan else -(-(g['root'] + max(v[1] for v in q) + 4) // 8) * 8; side = Image.new('RGBA', (xw * len(extra), g['h']))
    for i, f in enumerate(extra): put(side, i, xw, g['root'], g['foot'], f)
    if HD:
        cols = 4096 // (w * 2); big = Image.new('RGBA', (cols * w * 2, -(-20 // cols) * H * 2)); work = HD / n / 'fit2'; work.mkdir(exist_ok=True); sheets = {}
        for k in ('idle', 'walk', 'attack', 'react', 'fall'):
            t = subprocess.run([sys.executable, '-X', 'utf8', str(Path(__file__).with_name('bake.py')), str(HD / n / 'out' / f'{n}-{k}.png'), k, str(work / f'{k}.png'), '--zoom', '2', *([] if k == 'idle' else ['--same', str(work / 'idle.png')])], capture_output=True, text=True, encoding='utf8'); '✗' in t.stdout and print(n, k, t.stdout[-200:]); sheets[k] = Image.open(work / f'{k}.png').convert('RGBA')
        for i, (f, q) in enumerate(zip(cells, r)):
            x, y, fw, fh = (v * 2 for v in f['crop']); im = sheets[Path(f['source']).stem].crop((x, y, x + fw, y + fh)); cell = Image.new('RGBA', (w * 2, H * 2)); cell.paste(im, (w + f['rect'][0] * 2, (FEET + f['rect'][1] - max(0, q[3] - (H - 1 - FEET))) * 2)); big.paste(cell, (i % cols * w * 2, i // cols * H * 2))
        big.save(PX / f'gen-{n}_hd.png', optimize=True); blob = (PX / f'gen-{n}_hd.png').read_bytes(); book = ROOT / 'tools/sprite-kit/hero-hd2.json'; log = json.loads(book.read_text('utf8'))
        log[n] = {'bytes': len(blob), 'cell': [w * 2, H * 2], 'cols': cols, 'feet': FEET * 2, 'scale': {'raw': .74}, 'sha256': hashlib.sha256(blob).hexdigest(), 'sources': {'raw': f'asset-loop/{HD.name}/{n}/out'}}; book.write_bytes((json.dumps(log, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf8'))
        line = f"  'anim-px/gen-{n}_hd.png': {{ cell: [{w * 2}, {H * 2}], cols: {cols} }},"; pair = f"  'anim-px/gen-{n}.png': 'anim-px/gen-{n}_hd.png',"
        def hd(s):
            nl = '\r\n' if '\r\n' in s else '\n'; s = re.sub(rf"(?m)^  'anim-px/gen-{re.escape(n)}(_hd)?\.png': .*\r?\n", '', s); s = re.sub(r"(HERO_HD_SHEETS[^\n]*\n)", lambda m: m[1] + line + nl, s, count=1); return re.sub(r"(  'anim-px/gen-jumong\.png': )", lambda m: pair + nl + m[1], s, count=1)
        edit('src/raid/hero-hd.ts', hd)
    main.save(PX / f'gen-{n}.png', optimize=True); side.save(PX / f'gen-{n}-x.png', optimize=True)
    man[f'gen-{n}'] = {'cell': [w, H], 'feet': FEET, 'bodyPx': 1 - r[0][2], 'cells': 20, 'kind': 'general'}
    def plans(s):
        i = s.index('  plans: {', s.index('export const HAEBI_IDLE')); e = s.index('\n  }', i) + 1; body = s[i:e]
        body, c = re.subn(rf"(?m)^    '?{re.escape(n)}'?: \{{(?:.|\n)*?\}},(\r?\n)(?=    \S|\Z)", lambda m: f'    {n}: {plan}{m[1]}', body, count=1)
        return s[:i] + (body if c else body.replace('  plans: {', f'  plans: {{\n    {n}: {plan}', 1)) + s[e:]
    edit('src/tune/params.ts', plans)
    if not HD: edit('src/raid/hero-hd.ts', lambda s: re.sub(rf"(?m)^  'anim-px/gen-{re.escape(n)}\.png': .*\r?\n", '', s))
    edit('src/raid/dash-cells.ts', lambda s: re.sub(rf"(?m)^  '?{re.escape(n)}'?: .*\r?\n", '', s))
    tip = f"'gen-{n}': [14, {min(.99, (w // 2 + r[14][1]) / w):.2f}, {(FEET + r[14][4]) / H:.2f}]"
    edit('src/ui/realm/battle-strikes.ts', lambda s: re.sub(rf"'gen-{re.escape(n)}': \[\d+, *[\d.]+, *[\d.]+\]", tip, s) if f"'gen-{n}': [" in s else s.replace("  'gen-soseono': [", f"  {tip},\n  'gen-soseono': [", 1))
    print(f'{n}: 칸 {w} · 키 {man[f"gen-{n}"]["bodyPx"]} · {act} · 무기 끝 {tip}')
(PX / 'manifest.json').write_bytes((json.dumps(man, ensure_ascii=False, separators=(',', ':'))).encode('utf8'))
