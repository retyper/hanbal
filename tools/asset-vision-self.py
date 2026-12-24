"""눈 검수 기록을 직접 적는다 — 유료 Claude API(tools/asset-vision.mjs) 대신 Claude Code 가 판을 열어 본 결과 (형 12-24 「클로드api 쓰지말고 니가 검수해」).

  py -3 -X utf8 tools/asset-vision-self.py <띠 열쇠> --board                         판만 만든다 → 그 판을 열어 본다
  py -3 -X utf8 tools/asset-vision-self.py <띠 열쇠> "<본 것 한 줄>" [--fall "<쓰러짐 칸에서 본 것>"]   기록한다
  py -3 -X utf8 tools/asset-vision-self.py <띠 열쇠> "<본 것 한 줄>" --board          판도 만들고 기록도 쓴다(판을 이미 다른 길로 본 때만)
    띠 열쇠 — gen-noeul 처럼. public/realm/anim-px/<열쇠>.png 의 sha1 로 묶인다(파일이 바뀌면 다시 봐야 한다).
    --board — 값 없는 깃발. 본 띠 20칸(다섯 칸씩 네 줄)과, 덧 띠(<열쇠>-x.png · 칸 20~)가 있으면 그 아래 줄에 붙인 판을 tools/out/vision-self/<열쇠>.png 로 만들고,
              그때의 띠 sha1 을 tools/out/vision-self/<열쇠>.sha1 에 남긴다. 기록은 그 sha1 이 지금 파일과 같을 때만 쓴다 — 판을 안 만들었거나 만든 뒤 띠가 바뀌었으면 exit 1.
    --fall  — 쓰러짐 칸(19)을 직접 본 말. 옛 쓰러짐 판정(fallRule)은 칸 19 의 화소가 그때와 같을 때만 물려받는다. 칸 19 가 바뀌었으면 이 인자가 있어야 fallRule 을 새로 적는다
              (여장수 쓰러짐 규칙 ART-SKELETON §9 를 보고 적는다). 없으면 fallRule 없이 기록하고 알린다.
흠이 보이면 기록하지 않는다(다시 그리게 한다). 안 본 띠를 적지 않는다.
"""
import sys, json, hashlib, datetime, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
STRIPS = os.path.join(ROOT, 'public', 'realm', 'anim-px')
OUT = os.path.join(ROOT, 'tools', 'out', 'vision-self')
CACHE = os.path.join(ROOT, 'tools', 'asset-vision-cache.json')
MAIN_CELLS, FALL_CELL, COLS, ZOOM = 20, 19, 5, 2

def sha1(path):
    return hashlib.sha1(open(path, 'rb').read()).hexdigest() if os.path.exists(path) else '-'

def seal(key):
    """판을 만든 때의 띠 지문 — 본 띠와 덧 띠 (덧 띠만 바뀌어도 다시 봐야 한다)"""
    return sha1(os.path.join(STRIPS, key + '.png')) + ' ' + sha1(os.path.join(STRIPS, key + '-x.png'))

def cell_size(key):
    return json.load(open(os.path.join(STRIPS, 'manifest.json'), encoding='utf8'))[key]['cell']

def companion_cells(key, width, cw):
    """덧 띠의 칸 수 — 게임은 계획의 cells − 20 으로 나눈다(src/tune/params.ts 의 서기 계획). 계획을 못 찾으면 본 띠 칸 폭으로 나눈다"""
    name = re.escape(key[4:] if key.startswith('gen-') else key)
    m = re.search(r"""(?:^|[\s{,])(?:'%s'|"%s"|%s):\s*\{\s*cells:\s*(\d+)""" % (name, name, name), open(os.path.join(ROOT, 'src', 'tune', 'params.ts'), encoding='utf8').read(), re.M)
    if m and int(m.group(1)) > MAIN_CELLS: return int(m.group(1)) - MAIN_CELLS
    return max(1, round(width / cw))

def board(key):
    from PIL import Image
    cw, ch = cell_size(key); im = Image.open(os.path.join(STRIPS, key + '.png')).convert('RGBA')
    cells = [im.crop((i * cw, 0, (i + 1) * cw, ch)) for i in range(min(MAIN_CELLS, im.size[0] // cw))]
    xfile = os.path.join(STRIPS, key + '-x.png'); extra = []
    if os.path.exists(xfile):
        x = Image.open(xfile).convert('RGBA'); n = companion_cells(key, x.size[0], cw); xw = x.size[0] // n
        extra = [x.crop((i * xw, 0, (i + 1) * xw, x.size[1])) for i in range(n)]
    rows = [cells[i:i + COLS] for i in range(0, len(cells), COLS)] + [extra[i:i + COLS] for i in range(0, len(extra), COLS)]
    W = max(sum(c.size[0] for c in r) for r in rows) * ZOOM; Hh = sum(max(c.size[1] for c in r) for r in rows) * ZOOM
    out = Image.new('RGBA', (W, Hh), (40, 44, 52, 255)); y = 0
    for r in rows:
        x0 = 0
        for c in r:
            big = c.resize((c.size[0] * ZOOM, c.size[1] * ZOOM), Image.NEAREST); out.paste(big, (x0, y), big); x0 += big.size[0]
        y += max(c.size[1] for c in r) * ZOOM
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, key + '.png'); out.save(p)
    open(os.path.join(OUT, key + '.sha1'), 'w', encoding='utf8', newline='\n').write(seal(key) + '\n')
    print(p, f'· 본 띠 {len(cells)}칸' + (f' + 덧 띠 {len(extra)}칸(칸 20~{19 + len(extra)})' if extra else ''))

def fall_print(key):
    """쓰러짐 칸(19)의 화소 지문"""
    from PIL import Image
    cw, ch = cell_size(key); im = Image.open(os.path.join(STRIPS, key + '.png')).convert('RGBA')
    return hashlib.sha1(im.crop((FALL_CELL * cw, 0, (FALL_CELL + 1) * cw, ch)).tobytes()).hexdigest()[:16]

def record(key, note, fall_note):
    png = os.path.join(STRIPS, key + '.png'); seal_file = os.path.join(OUT, key + '.sha1')
    seen = open(seal_file, encoding='utf8').read().strip() if os.path.exists(seal_file) else None
    if seen != seal(key):
        print(f'{key}: ' + ('판을 만든 뒤 띠가 바뀌었다' if seen else '판을 만든 적이 없다') + f' — 먼저 --board 로 판을 만들어 보라 (py -3 -X utf8 tools/asset-vision-self.py {key} --board)')
        sys.exit(1)
    c = json.load(open(CACHE, encoding='utf8')); old = c.get(key, {}); now = sha1(png); fp = fall_print(key)
    fall = {}
    if fall_note:
        fall = {'fallRule': True, 'fall': {'pass': True, 'by': 'claude-code-self-review', 'note': fall_note}, 'fallPrint': fp}
    elif 'fall' in old and (old.get('fallPrint') == fp or ('fallPrint' not in old and old.get('sha1') == now)):
        # 칸 19 가 그때와 같다(지문이 같거나, 지문을 안 적던 옛 기록이면 띠 파일이 통째로 같다) → 옛 판정을 물려받는다
        fall = {'fallRule': old['fallRule'], 'fall': old['fall'], 'fallPrint': fp}
    c[key] = {'schema': 2, 'sha1': now, 'same': True, 'confidence': 1, 'problems': [], 'model': 'claude-code-self-review', 'note': note, **fall, 'at': datetime.date.today().isoformat()}
    with open(CACHE, 'w', encoding='utf8', newline='\n') as f: json.dump(c, f, ensure_ascii=False, indent=1); f.write('\n')
    print('기록', key, now[:10], '· 쓰러짐 판정', '새로 적음' if fall_note else '물려받음' if fall else '없음')
    if not fall and 'fall' in old: print(f'  ! 옛 쓰러짐 판정은 물려받지 않았다(칸 19 가 바뀌었거나 그때와 같은지 알 수 없다) — 칸 19 를 보고 --fall "<본 것>" 으로 다시 적어라')

def main():
    argv = sys.argv[1:]; fall_note = None
    if '--fall' in argv:
        i = argv.index('--fall')
        if i + 1 >= len(argv) or argv[i + 1].startswith('--') or not argv[i + 1].strip(): print('--fall 뒤에 쓰러짐 칸에서 본 것을 적어라'); sys.exit(1)
        fall_note = argv[i + 1]; del argv[i:i + 2]
    args = [a for a in argv if not a.startswith('--')]
    if not args: print(__doc__); sys.exit(1)
    key = args[0]
    if '--board' in argv: board(key)
    if len(args) > 1: record(key, args[1], fall_note)
    elif '--board' not in argv: print('본 것을 한 줄로 적어라 (판만 만들려면 --board)'); sys.exit(1)

main()
