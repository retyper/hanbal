"""구운 쓰러짐(4×2 · 360×224 칸)을 감상실 새 장수에게 넣는다: py -3 -X utf8 tools/sprite-kit/install-fall.py <장수> <fall.png>
넣은 뒤 반드시 node tools/downed-lint.mjs --gallery <장수> 를 돌린다(asset-lint L21 이 안 본 그림을 막는다)."""
import json, re, shutil, subprocess, sys
from PIL import Image
who, src = sys.argv[1:3]
R = 'public/realm/omake/new-cast/'
assert Image.open(src).size == (1440, 448), '칸 크기가 다르다'
# 옛 칸의 positions(칸마다의 자리 값)는 물려받지 않는다: 새 그림이 옛 자리에 그려져 바닥 아래로 잘렸다 (12-13 구름)
TICKS = [9, 8, 7, 6, 5, 6, 7, 88]  # 무너짐은 또렷이, 누운 뒤는 오래 (형 11-23 「KO 처럼 오래」)
p = R + 'motions.json'; s = open(p, encoding='utf8', newline='').read(); j = json.loads(s)
a = next(x for x in (j if isinstance(j, list) else j['actors']) if x['sprite'] == who); old = a['actions']['fall']
shutil.copyfile(src, R + who + '/fall.png')
a['actions']['fall'] = [{**{q: v for q, v in old[k].items() if q != 'positions'}, 'source': f'omake/new-cast/{who}/fall.png', 'crop': [k % 4 * 360, k // 4 * 224, 360, 224], 'rect': [-132, -207, 360, 224], 'ticks': TICKS[k]} for k in range(8)]
m = re.search(r'\n( +)"', s)
open(p, 'w', encoding='utf8', newline='').write(json.dumps(j, ensure_ascii=False, **({'indent': len(m.group(1))} if m else {'separators': (',', ':') if '": ' not in s else (', ', ': ')})) + ('\n' if s.endswith('\n') else ''))
# 감상실이 읽는 합친 파일까지 다시 굽는다 (안 하면 화면엔 옛 그림이 남는다)
subprocess.run(['node', '--experimental-strip-types', '--no-warnings', 'tools/bake-omake-motions.ts'], check=True)
print(who, '쓰러짐 넣음')
