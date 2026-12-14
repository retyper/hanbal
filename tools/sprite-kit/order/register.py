"""합격한 장수(fit/ 여섯 장)를 감상실·겨루기 자료(public/realm/omake/new-cast)에 올린다. 칸 시간은 같은 무기를 쓰는 먼저 들어간 장수의 것을 쓴다.
  py -3 -X utf8 tools/sprite-kit/order/register.py <주문 폴더> 장수...
다음: src/duel/cast-roster.ts 에 한 줄 → measure-weapon-lines.mjs → bake-omake-motions.ts · bake-duel-effect-landmarks.ts · bake-weapon-trails.ts → downed-lint.mjs --gallery
"""
import json, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent; CAST = HERE.parents[2] / 'public/realm/omake/new-cast'; heroes = json.loads((HERE / 'heroes.json').read_text('utf8'))
LIKE = {'spear': 'mari', 'axe': 'areum', 'sword': 'byeol', 'bow': 'noeul'}; HIT = 11   # make.py 의 기술 표는 열두 번째 칸이 때림이다
file = CAST / 'motions.json'; actors = json.loads(file.read_text('utf8')); by = {a['sprite']: a for a in actors}
PART = {'idle': ('idle', 4, 0, 4), 'walk': ('walk', 4, 0, 8), 'basicA': ('attack', 5, 0, 5), 'basicB': ('attack', 5, 5, 5), 'guard': ('react', 3, 0, 1), 'hit': ('react', 3, 1, 2), 'skill': ('skill', 4, 0, 16), 'fall': ('fall', 4, 0, 8)}
def beat(ticks, hit, kit):  # 동작은 다른 무기처럼 그렸어도(감실: 방울인데 휘두름) 때리는 때는 게임의 무기 박자를 따른다
    ref = by[{**LIKE, 'magic': 'halla'}[kit]]['actions']['skill']; at = next(i for i, f in enumerate(ref) if f.get('contact')); out = []
    for part, want in ((ticks[:hit], sum(f['ticks'] for f in ref[:at])), (ticks[hit:], sum(f['ticks'] for f in ref[at:]))):
        total, ends = sum(part), [0]
        for k in range(len(part)): ends.append(round(sum(part[:k + 1]) * want / total))
        out += [b - a for a, b in zip(ends, ends[1:])]
    return out
for n in sys.argv[2:]:
    fit, h, like = Path(sys.argv[1]) / n / 'fit', heroes[n], by[LIKE.get(heroes[n].get('moves', heroes[n]['kit']), heroes[n].get('like', heroes[n].get('awake')))]; (CAST / n).mkdir(exist_ok=True); acts = {}
    for s in {p[0] for p in PART.values()}: Image.open(fit / f'{s}.png').save(CAST / n / f'{s}.png', optimize=True)
    for act, (sheet, cols, first, count) in PART.items():
        w, hh, ox, floor = (480, 320, 180, 303) if act == 'skill' else (360, 224, 132, 207); ticks = [f['ticks'] for f in like['actions'][act]]; assert len(ticks) == count, (n, act)
        if act == 'skill' and h.get('moves') in LIKE: ticks = beat(ticks, HIT, h['kit'])
        acts[act] = [{'source': f'omake/new-cast/{n}/{sheet}.png', 'id': i, 'crop': [i % cols * w, i // cols * hh, w, hh], 'rect': [-ox, -floor, w, hh], 'flip': False, 'ticks': ticks[i - first],
                      **({'contact': True} if (act.startswith('basic') and i - first == 2) or (act == 'skill' and (i == HIT if heroes[n].get('moves', heroes[n]['kit']) in LIKE else like['actions'][act][i].get('contact'))) else {})} for i in range(first, first + count)]
    new = {'sprite': n, 'name': h['name'], 'kit': h['kit'], 'actions': acts}
    if n in by: actors[actors.index(by[n])] = new
    else: actors.append(new)
    print(n, '등록')
file.write_bytes((json.dumps(actors, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf8'))
