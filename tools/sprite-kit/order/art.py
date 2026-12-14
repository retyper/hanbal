# -*- coding: utf-8 -*-
"""각성한 장수의 큰 그림 셋을 새 전투 그림의 옷에 맞춰 다시 그리는 주문서 (형 12-14 「각성 원화랑 각성 피격이미지 각성스킬바디. 이세개씩들」)
  원화(awaken) → 그 원화를 기준으로 피격(hit)과 스킬바디(body). 얼굴은 평소 초상, 옷은 heroes.json 의 글과 전투 그림, 구도와 칠은 지금 쓰는 그림에서 온다.
  --keep: 지금 원화가 이미 예쁜 장수. 얼굴 · 표정 · 자세 · 빛은 그대로 두고 옷과 무기만 바꾼다 (형 12-14 「미르는 기존각성원화가 더이쁜데」)
  py -3 -X utf8 tools/sprite-kit/order/art.py [--keep] <만들 폴더> <서기 그림이 든 폴더들, 쉼표로> aw1-이름...
"""
import json, sys
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parent; REALM = HERE.parents[2] / 'public/realm'
KEEP = '--keep' in sys.argv; argv = [a for a in sys.argv[1:] if a != '--keep']
heroes = json.loads((HERE / 'heroes.json').read_text('utf8')); out, where = Path(argv[0]), argv[1].split(',')
FRESH = """1. `out/awaken.png` (정사각, 1024 이상). 첨부: face, old-awaken, sprite. 얼굴은 face 와 old-awaken 의 같은 사람이다. 또렷한 눈매와 살아 있는 눈빛, 성격이 드러나는 표정을 지키고, 어디에나 있는 밋밋한 얼굴로 바꾸지 않는다. 머리 꼭대기부터 허벅지 위까지 담는다. 머리 장식이 위에서 잘리지 않는다. 눈높이 시점에서 보는 사람을 똑바로 본다. 평소 초상과 다른, 힘이 터져 나오는 자세와 펄럭이는 옷과 머리. 어두운 바탕에 이 사람의 이끄는 빛깔로 된 기운이 뒤에서 힘차게 감돈다. 누런 불티를 온몸에 뿌리지 않는다(얼굴과 몸과 무기를 가리지 않는다). 등 뒤에 동그란 해나 빛 고리를 그리지 않는다.
"""
EDIT = """1. `out/awaken.png` (정사각, 1024 이상). 첨부: old-awaken, sprite. **old-awaken.png 을 고친 그림이다.** 얼굴(이목구비, 눈빛, 입꼬리, 볼의 붉은 기, 살결), 표정, 고개 각도, 몸의 자세와 크기, 카메라, 머리카락의 결과 날림, 빛의 방향, 바탕은 old-awaken 과 **똑같이** 둔다. 새로 그린 다른 얼굴이 되면 실패다. 바꾸는 것은 옷, 머리 장식, 장신구, 무기뿐이고 sprite.png 의 것으로 갈아입힌다. 이 사람의 이끄는 빛깔로 된 옅은 기운을 바탕에만 더한다.
"""
TEXT = '''# {name} 큰 그림 세 장 (그림만 만든다)

너의 일은 **그림 생성뿐**이다. 자르기, 붙이기, 저장소 수정은 하지 않는다. 내장 이미지 생성 도구만 쓰고 API 는 부르지 않는다. 쓰는 곳은 이 폴더의 out/ 뿐이다. 세 장을 **차례로** 만든다.

## 이 사람
나이 스물다섯을 넘긴 **어른 {who}**이다. {look}
옷: {wear}
무기: {weapon}
옷과 무기의 생김새는 작은 전투 그림 ref/sprite.png 과 **같아야 한다**. 다만 그 도트 그림체는 따르지 않는다.

## 첨부와 쓰임
- ref/face.png: 얼굴의 본. 눈, 코, 입, 얼굴형, 나이가 **같은 사람**이어야 한다.
- ref/sprite.png: 새 옷, 새 머리 장식, 새 무기의 본. 빛깔과 놓임을 여기서 가져온다.
- ref/old-awaken.png: 칠하는 결(실사에 가까운 정교한 판타지 일러스트), 빛, 바탕의 본. **옷은 따르지 않는다.**
- ref/old-hit.png, ref/old-body.png: 아래 2번과 3번의 구도 본. **옷은 따르지 않는다.**

## 세 장
{first}2. `out/hit.png` (정사각, 1번과 같은 크기). 첨부: out/awaken.png, old-hit. **1번과 같은 사람, 같은 옷, 같은 바탕**이 크게 얻어맞은 순간이다. 몸이 뒤로 젖혀지고 눈을 질끈 감거나 이를 악물었다. 옷은 찢기지 않고 피도 없다. 얼굴이 잘리거나 손에 가리지 않는다.
3. `out/body.png` (세로 2:3, 1024x1536). 첨부: out/awaken.png, sprite, old-body. 머리부터 발끝까지 온몸이 다 들어온 비기 자세다. 자세와 무기 겨눈 쪽은 old-body 를 따르고(오른쪽의 적을 친다) 옷은 1번과 같다. 바탕은 무늬 없는 짙은 남색 #101626 한 빛깔이고 바닥, 그림자, 배경 기운이 없다. 몸과 무기가 그림 끝에 닿지 않게 둘레를 8% 넘게 비운다.

## 꼭 지킬 것
- 손은 둘, 손가락은 다섯씩. 무기는 손에 제대로 쥐어졌고 휘거나 끊기지 않는다.
- 화려하고 살이 많이 드러나는 싸움옷이지만 천은 속이 비치지 않고, 가릴 곳은 두꺼운 천으로 또렷이 가린다.
- **옷감을 밋밋하게 그리지 않는다.** 전투 그림은 작아서 옷이 단순해 보일 뿐이다. 이끄는 빛깔과 옷의 놓임과 드러난 살은 sprite.png 을 따르되, 비단에 짜 넣은 무늬, 금실 은실 자수, 속에 겹친 얇은 천의 결, 가죽과 쇠의 새김, 굽은옥과 구슬과 매듭 노리개와 술을 old-awaken.png 만큼 풍성하고 정교하게 채운다. 민무늬 천 한 장, 수영복이나 운동복 같은 옷이 되면 실패다. 자락과 띠는 여러 겹으로 바람에 날린다.
{charm}- 한국 고대의 느낌이다(저고리의 깃과 섶, 매듭과 띠, 굽은옥, 금관과 금동 꾸미개, 고리자루 칼). 별 무늬는 십자 모양으로 그리지 않고 작은 은 구슬을 이은 별자리로 그린다. 일본 갑옷과 기모노, 중국 궁중옷, 서양 판금 갑옷, 붉은 해 무늬를 쓰지 않는다.
- 글자, 서명, 테두리를 넣지 않는다.{more}
- 셋 다 만든 뒤 1번, 2번, 3번의 옷과 머리 장식과 무기가 서로 같은지 보고, 다르면 그 장을 다시 만든다.
'''
for n in argv[2:]:
    h = heroes[n]; b = h['bust']; first = EDIT if KEEP else FRESH; R = out / n / 'ref'; R.mkdir(parents=True, exist_ok=True); (out / n / 'out').mkdir(exist_ok=True)
    for name, f in (('face', f'bust-hd/{b}.jpg'), ('old-awaken', f'awaken-hd/{b}.jpg'), ('old-hit', f'hit/awaken/{b}.webp'), ('old-body', f'skill-body/aw1/{b}.jpg')): Image.open(REALM / f).convert('RGB').save(R / f'{name}.png')
    sheet = next(p for w in where if (p := Path(w) / n / 'out' / f'{n}-idle.png').exists()); im = Image.open(sheet).convert('RGB'); im.crop((0, 0, im.width // 4, im.height)).save(R / 'sprite.png')
    bow = '\n- 활을 쥔 그림에서는 시위가 활 양 끝에 이어져 있다. 3번처럼 당긴 활은 시위가 당긴 손가락에서 꺾이고, 화살은 그 손가락에서 활 쥔 손 위를 지나 곧게 뻗는다.' if h['kit'] == 'bow' else ''
    weapon = h['weapon'].split(' 활시위와')[0]
    # 형 12-14 「쇠비는 대표 섹시 캐릭터인데 왜 각성하니까 깡통전사가 된거냐」: 각성은 그 사람의 매력을 키운다
    charm = '- **old-awaken.png 보다 덜 아름다우면 실패다.** 이 그림의 주인공은 성숙한 어른 여인의 **관능적인 몸매**다. 가슴의 크기와 깊은 가슴골, 잘록한 허리, 넓고 둥근 골반과 도톰한 허벅지를 old-awaken.png 과 같거나 그보다 풍만하게 그린다. 사람을 뒤로 물려 작게 그리지 않고 old-awaken.png 과 같은 거리에서 담는다. 또렷한 눈매, 붉은 입술, 윤기 도는 살결도 지킨다. 복근 줄과 굵은 팔다리로 만들지 않는다. 쇠로 몸을 덮은 투박한 전사로 만들지 않는다.\n' if h['sex'] == 'f' else ''
    (out / n / '주문.md').write_text(TEXT.format(first=first, name=h['name'], who='여인' if h['sex'] == 'f' else '사내', look=h['look'].replace('base.png', 'face.png'), wear=h['wear'], weapon=weapon.replace('base.png', 'sprite.png'), more=bow, charm=charm), 'utf8'); print(n)
