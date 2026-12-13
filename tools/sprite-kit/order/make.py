"""장수 한 명의 그림 주문서를 만든다. 형이 되풀이한 지적(rules.json)과 칸마다의 다리·무기 자리가 늘 들어간다.
  1) 서 있는 그림 먼저:  py -3 -X utf8 tools/sprite-kit/order/make.py <나갈 폴더> idle aryeong soebi
  2) 그 그림이 합격하면:  py -3 -X utf8 tools/sprite-kit/order/make.py <나갈 폴더> walk,attack,react,skill,fall aryeong
<나갈 폴더>/<장수>/ 에 주문.md 와 ref/ 가 생긴다. 2) 는 ref/same.png(합격한 서 있는 그림)가 있어야 돈다.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]; PUB = ROOT / 'public/realm'; BG = (65, 72, 67)
out, actions, names = Path(sys.argv[1]), sys.argv[2].split(','), sys.argv[3:]
heroes, rules = (json.loads((HERE / f).read_text('utf8')) for f in ('heroes.json', 'rules.json'))
BODY = {'spear': 'haesol', 'axe': 'haebi', 'sword': 'ara', 'dagger': 'sori', 'bow': 'jumong', 'magic': 'gaon', 'whip': 'malgalgi', 'sling': 'base-g-38-chopal-palmae'}
LEG = ['가까운 다리가 앞에서 뒤꿈치로 땅을 짚는다. 먼 다리는 뒤로 뻗어 발끝이 땅에 있다.', '가까운 다리에 몸무게가 실려 무릎이 조금 굽는다. 먼 다리는 뒤에서 발을 떼어 무릎을 접는다. 든 발은 가까운 무릎과 같은 높이까지 올라온다.',
       '가까운 다리로 곧게 선다. 먼 다리는 무릎을 접어 가까운 다리 너머로 지나간다.', '가까운 다리가 뒤로 밀며 뒤꿈치만 조금 든다. 그 신의 앞쪽 절반은 땅에 납작하게 닿아 있다. 먼 다리가 앞으로 나갔지만 발이 아직 땅에 닿지 않고 가까운 발목 높이에 떠 있다.']
LEG += [s.replace('가까운', '#').replace('먼', '가까운').replace('#', '먼') for s in LEG]
CARRY = {'spear': '두 손으로 창을 비스듬히 든다. 가까운 손이 뒤, 먼 손이 앞이고 창날은 오른쪽 위다. 여덟 칸 내내 그대로 든다.', 'axe': '두 손으로 긴 자루를 비스듬히 든다. 가까운 손이 뒤, 먼 손이 앞이고 쇠머리는 오른쪽 위다. 여덟 칸 내내 그대로 든다.',
         'sword': '가까운 손에 칼을 쥐고 칼끝은 앞쪽 아래다. 먼 빈손은 힘을 빼고 다리와 엇갈려 자연스럽게 흔든다. 빈손을 가슴까지 들지 않는다.',
         'dagger': '가까운 손에 단검을 쥐고 칼끝은 앞쪽 아래다. 두 팔을 다리와 엇갈려 조금씩 흔들되 손이 가슴까지 올라가지 않는다.', 'bow': '먼 손에 활을 세워 들고 여덟 칸 내내 그대로 든다. 활은 당기지 않고 화살도 걸지 않는다. 활채 크기와 휨이 칸마다 같다. 가까운 빈손은 힘을 빼고 허리 옆에서 조금 흔든다.',
         'magic': '가까운 손의 물건을 가슴 앞에 든 채 여덟 칸 내내 그대로 든다. 먼 빈손은 힘을 빼고 허리 옆에서 조금 흔든다.', 'whip': '가까운 손에 둥글게 감은 채찍을 허리 옆으로 내려 든다. 감긴 크기와 매듭이 칸마다 같다. 먼 빈손은 힘을 빼고 허리 옆에서 조금 흔든다.',
         'sling': '가까운 손에 돌팔매 끈을 내려 들고 끈 길이가 칸마다 같다. 돌은 걸지 않는다. 먼 빈손은 힘을 빼고 허리 옆에서 조금 흔든다.'}
STAND = {'spear': '두 손으로 창을 비스듬히 잡고 창날은 오른쪽 위, 자루 끝은 왼쪽 아래다. 가까운 손이 허리께, 먼 손이 가슴 앞이다.', 'axe': '두 손으로 긴 자루를 비스듬히 잡고 쇠머리는 오른쪽 위다. 가까운 손이 허리께, 먼 손이 가슴 앞이다.', 'sword': '가까운 손에 칼을 쥐고 칼끝을 앞쪽으로 겨눈다. 먼 빈손은 힘을 빼고 허리 옆에 둔다.'}
HIT = {'spear': (['창을 허리 뒤로 당긴다', '무게를 뒷발에 싣고 창끝을 적에게 맞춘다', '때림: 앞발을 내디디며 창끝을 오른쪽 가슴 높이로 곧게 찌른다', '창끝이 조금 내려가며 팔이 풀린다', '창을 거두어 선 자세로 돌아간다'],
                 ['창끝을 오른쪽 위로 든다', '가까운 손을 얼굴 옆까지 들어 창끝이 앞쪽 아래를 본다', '때림: 깊이 내디디며 적의 다리로 낮고 길게 찌른다', '창끝이 조금 더 내려가며 팔이 풀린다', '창을 거두어 선 자세로 돌아간다']),
       'axe': (['자루를 어깨 쪽으로 끌어올린다', '쇠머리를 머리 뒤로 넘기고 뒷발에 무게를 싣는다', '때림: 앞발을 디디며 오른쪽 허리 높이로 내려친다', '쇠머리가 무릎 앞까지 내려가며 무게에 몸이 숙는다', '무거운 자루를 끌어 올려 선 자세로 돌아간다'],
               ['내려친 자리에서 쇠머리를 몸 왼쪽 아래로 끌어당긴다', '몸을 감고 무릎을 굽힌다. 쇠머리는 왼쪽 아래다', '때림: 왼쪽 아래에서 오른쪽 얼굴 높이로 크게 올려 친다', '쇠머리가 오른쪽 위로 넘어간다', '자루를 받아 내려 선 자세로 돌아간다']),
       'sword': (['칼을 어깨 뒤로 든다', '칼끝이 머리 뒤를 본다. 뒷발에 무게를 싣는다', '때림: 앞발을 디디며 오른쪽으로 내려 벤다. 칼끝이 허리 높이에서 앞으로 길게 나간다', '칼끝이 무릎 앞까지 내려간다', '칼을 거두어 선 자세로 돌아간다'],
                 ['내려 벤 자리에서 칼끝을 낮게 둔다', '몸을 왼쪽으로 감아 칼끝이 왼쪽 아래를 본다', '때림: 낮은 데서 오른쪽 위로 되돌려 올려 벤다. 칼끝이 가슴 높이를 지난다', '칼끝이 머리 위까지 올라간다', '칼을 거두어 선 자세로 돌아간다'])}
SKILL = {'spear': ['선 자세에서 창을 고쳐 쥔다', '몸을 낮추고 창을 뒤로 돌린다', '깊이 웅크려 힘을 모은다', '땅을 박차기 바로 앞, 뒤꿈치가 든다', '몸이 솟는다. 두 발이 땅에서 떨어진다', '높이 떠오르며 창을 머리 위로 든다', '가장 높은 곳. 창을 머리 뒤로 크게 넘긴다', '가장 높은 곳에서 몸이 앞으로 꺾이기 시작한다', '떨어지며 창을 앞으로 넘긴다', '창이 머리 위를 지난다', '땅에 닿기 바로 앞', '때림: 두 발로 착지하며 창을 오른쪽 땅으로 내려친다', '깊이 주저앉아 충격을 받는다', '숨을 고르며 그대로 버틴다', '천천히 일어선다', '선 자세로 돌아온다'],
         'axe': ['선 자세에서 자루를 고쳐 쥔다', '쇠머리를 무겁게 뒤로 끌기 시작한다', '쇠머리를 뒤쪽 땅에 내려놓는다', '몸을 뒤로 틀고 무릎을 굽힌다', '이를 악물고 힘을 모은다', '쇠머리가 땅에서 떨어진다', '뒤쪽 위로 크게 돈다', '머리 뒤까지 올라간다', '머리 위에서 온몸이 활처럼 젖혀진다', '앞발을 크게 내디딘다', '쇠머리가 머리 앞을 지난다', '때림: 오른쪽 땅을 온몸으로 내려친다', '땅에 박힌 채 몸이 숙어 있다', '그대로 버티며 숨을 쉰다', '무겁게 쇠머리를 뽑아 올린다', '선 자세로 돌아온다'],
         'sword': ['선 자세에서 칼을 허리로 거둔다', '몸을 낮춘다', '더 낮추며 칼끝을 뒤로 보낸다', '깊이 낮춘 채 힘을 모은다', '눈이 적을 겨눈다', '뒷발 뒤꿈치가 든다', '뒷발로 땅을 박찬다', '몸이 낮게 앞으로 튀어나간다', '두 발이 크게 벌어진 채 미끄러지듯 나간다', '칼이 뒤에서 앞으로 나오기 시작한다', '칼이 가슴 앞을 지난다', '때림: 칼을 오른쪽으로 크게 벤다. 앞발로 버티며 멈춘다', '벤 자세 그대로 버틴다', '미끄러짐이 멎고 자락만 뒤늦게 따라온다', '칼을 털고 몸을 일으킨다', '선 자세로 돌아온다']}
FALL = {'f': ['맞고 휘청이며 몸을 돌리기 시작한다', '등이 온전히 보인다', '뒷모습 그대로 무릎이 꺾인다', '무릎을 꿇고 윗몸이 왼쪽으로 기운다', '왼손으로 땅을 짚으며 왼쪽으로 무너진다', '윗몸이 땅에 닿고 무기가 손을 떠난다', '다리가 오른쪽으로 펴진다', '다 누웠다. 힘이 빠졌다'],
        'm': ['맞고 윗몸이 앞으로 꺾인다', '비틀거리며 한 발을 내디딘다', '무릎이 꺾인다', '두 무릎을 꿇는다', '한 손으로 오른쪽 땅을 짚는다', '윗몸이 오른쪽으로 엎어지고 무기가 손을 떠난다', '두 다리가 왼쪽으로 펴진다', '다 누웠다. 힘이 빠졌다']}
GRID = {'idle': (4, 1), 'walk': (4, 2), 'attack': (5, 2), 'react': (3, 1), 'skill': (4, 4), 'fall': (4, 2)}
NAME = {'idle': '서기', 'walk': '걷기', 'attack': '평타 둘', 'react': '막기와 맞기', 'skill': '기술', 'fall': '쓰러짐'}
def onbg(im): b = Image.new('RGB', im.size, BG); b.paste(im, (0, 0), im); return b
def mann(body, act, cells, cols, path): subprocess.run([sys.executable, '-X', 'utf8', HERE / 'mannequin.py', body, act, path, '--cells', ','.join(map(str, cells)), '--cols', str(cols)], check=True, cwd=ROOT)
rig = json.loads((PUB / 'omake/rigs.json').read_text('utf8'))['actors']
for n in names:
    h = heroes[n]; D = out / n; R = D / 'ref'; R.mkdir(parents=True, exist_ok=True); (D / 'out').mkdir(exist_ok=True); body = BODY[h['kit']]
    if 'idle' in actions: Image.open(PUB / 'bust-hd' / (h['bust'] + '.jpg')).save(R / 'portrait.png')
    if 'idle' in actions: s = Image.open(PUB / f'anim-px/gen-{n}.png').convert('RGBA').crop((0, 0, 208, 160)); onbg(s.resize((832, 640), 0)).save(R / 'now.png')
    if 'idle' in actions: m = Image.open(PUB / 'anim-px/gen-malgalgi.png').convert('RGBA').crop((0, 0, 208, 160)); onbg(m.resize((832, 640), 0)).save(R / 'style.png')
    if actions != ['idle'] and not (R / 'same.png').exists(): sys.exit(f'{n}: 합격한 서 있는 그림 ref/same.png 이 먼저 있어야 합니다')
    T = [f"# {h['name']} 전투 그림 (그림만 만든다)", '', '너의 일은 **그림 생성뿐**이다. 자르기, 붙이기, 크기 맞추기, 저장소 수정, 판정은 하지 않는다. 내장 이미지 생성 도구만 쓰고 API 는 부르지 않는다. 쓰는 곳은 이 폴더의 out/ 뿐이다.', '', f"## 이 사람\n{h['look']}\n{h['wear']}\n무기: {h['weapon']}.", '', '늘 오른쪽의 적을 본다(살짝 보는 사람 쪽으로 열린 옆모습). **가까운** 팔다리 = 보는 사람 쪽(이 사람의 오른팔, 오른다리). **먼** 팔다리 = 몸 너머(왼팔, 왼다리).', '', '## 모든 장이 지킬 것'] + ['- ' + r['say'] for r in rules['all'] if 'same.png' not in r['say'] or actions != ['idle']]
    for a in actions:
        c, r = GRID[a]; refs = ['ref/same.png = 이 사람(얼굴, 머리, 옷, 빛깔, 신, 무기, 비율, 그림 결은 여기서만)']
        if a == 'idle':
            refs = ['ref/portrait.png = 이 사람의 얼굴, 머리 모양, 옷 빛깔', 'ref/now.png = 선 자세, 무기를 쥔 손, 몸 크기, 아래옷 짜임', 'ref/style.png = 다른 사람. 그림 결(또렷한 도트 명암, 짙은 한 겹 윤곽)과 머리와 몸의 비율만 본다. 옷과 얼굴과 자세는 따르지 않는다']; rows = ['숨을 들이쉬기 전, 가만히 선다', '가슴과 어깨가 조금 올라간다', '가장 높이 들이쉰 때, 머리카락 끝이 조금 흔들린다', '숨을 내쉬며 내려온다']
            mann(body, 'idle', (0,), 1, str(R / 'pose-idle.png')); refs[1] = 'ref/pose-idle.png = 선 자세(발 벌림, 무릎, 두 손). 인형의 주황은 가까운 팔다리, 파랑은 먼 팔다리다. 인형의 생김새는 따르지 않는다'
            refs[0] = ('ref/portrait.png = 얼굴 생김새 / ref/design.png = 이 사람의 머리, 옷, 빛깔, 신, 무기(뻣뻣한 자세는 버린다)') if (R / 'design.png').exists() else refs[0] + ' / ref/now.png = 아래옷 짜임과 무기'
        else:
            p = str(R / f'pose-{a}.png')
            if a == 'walk': mann(body + '+sori', 'walk', range(8), c, p); rows = [l + ' ' for l in LEG]
            if a == 'attack':
                for k in 'AB': mann(body, 'basic' + k, (1, 3, 4, 6, 7), 5, str(R / f'_{k}.png'))
                q = [Image.open(R / f'_{k}.png') for k in 'AB']; W = max(i.width for i in q); b = Image.new('RGB', (W, sum(i.height for i in q)), BG); b.paste(q[0], (0, 0)); b.paste(q[1], (0, q[0].height)); b.save(p); [(R / f'_{k}.png').unlink() for k in 'AB']
                rows = [f'(윗줄 {i+1}) {t}' for i, t in enumerate(HIT[h['kit']][0])] + [f'(아랫줄 {i+1}) {t}' for i, t in enumerate(HIT[h['kit']][1])]
            if a == 'react': p = None; rows = ['막기: 무기를 몸 앞에 세워 받아낸다', '맞기 1: 윗몸과 머리가 왼쪽으로 확 밀린다', '맞기 2: 무릎을 굽혀 버티며 고개를 되돌린다']
            if a == 'skill': p = None; rows = SKILL[h['kit']]
            if a == 'fall':
                p = None; rows = FALL[h['sex']]
                if h['sex'] == 'f': [Image.open(f'D:/에셋창고/asset-loop/falls-2/ref/{f}.png').save(R / f'{t}.png') for f, t in (('pose', 'pose-fall'), ('last-pose', 'pose-fall-8'))]; p = 1; refs.append('ref/pose-fall-8.png = 8번 칸 자세 견본 셋(옷은 따르지 않는다)')
            if p: refs.append(f'ref/pose-{a}.png = 칸마다의 자세와 차례만. ' + ('인형의 주황은 가까운 팔다리, 파랑은 먼 팔다리다. 인형의 빛깔과 생김새는 따르지 않는다' if a != 'fall' else '그 사람의 옷과 머리와 얼굴은 따르지 않는다'))
        rs = rules[a if a != 'fall' else 'fall_' + h['sex']]
        T += ['', f"## {NAME[a]}: out/{n}-{a}.png", f'한 장에 가로 {c}칸, 세로 {r}줄. 왼쪽 위부터 1번이다. 칸 크기와 사람 크기는 모두 같고 사람끼리, 무기끼리 닿지 않게 넉넉히 띄운다.', '첨부는 이것만: ' + ' / '.join(refs)] + [f'{i+1}. {t.strip()}' for i, t in enumerate(rows)] + ([h.get('carry') or CARRY[h['kit']]] + ['- 2번과 6번의 든 발은 높이와 앞뒤 자리가 똑같다. 4번과 8번의 든 발도 그렇다. 자로 잰 듯 맞춘다.'] + (['- ' + h['walk']] if 'walk' in h else []) if a == 'walk' else [STAND[h['kit']]] if a == 'idle' else []) + ['- ' + x['say'] for x in rs]
    T += ['', '## 내는 법', f'그림은 서로 기다리지 말고 **한꺼번에** 만든다(모두 {len(actions)}장). 한 장에 많아야 두 번 만들고 나은 쪽을 낸다. 배경까지 있는 원본 그대로 out/ 에 둔다. out/원본.md 에 한 줄씩: 낸 파일, 원래 파일 이름, 눈에 보이는 흠. 「통과」라고 적지 않는다.']
    (D / '주문.md').write_text('\n'.join(T) + '\n', 'utf8'); print(D / '주문.md', sum(map(len, T)), '자')
