# -*- coding: utf-8 -*-
"""기술 동작이 그 무기의 본 장수와 같은 동작인지 숫자로 잰다. 사람에게도 LLM 에게도 묻지 않는다.
형 12-14 「해솔이 창 스킬 모션의 기본이었는데 그거 기반으로 만드는거 맞지?」: 글로만 시킨 여섯 명이 폴짝 뛰었는데 어떤 검사도 못 잡았다.
  py -3 -X utf8 tools/sprite-kit/order/posecheck.py                              감상실의 새 장수 전부 (흠이 있으면 종료 코드 1)
  py -3 -X utf8 tools/sprite-kit/order/posecheck.py --sheet <skill.png> spear    구운 띠 한 장
창(본: 해솔)  뜬 칸(5~10번)에서 창날이 등 뒤로 넘어간 거리 ÷ 선 키. 맞는 아홉 명 .27~.49 · 틀린 여덟 명 -.06~.19
활(본: 주몽)  도는 칸(3~8번)에서 활채가 왼쪽으로 온 정도 ÷ 선 키.   도는 세 명 .49~.86 · 안 도는 여섯 명 -.17~.12
윤곽 겹침으로도 재 봤으나 몸통에 묻혀 틀린 것(.51~.60)과 맞는 것(.56~.69)이 안 갈렸다.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
PUB = Path(__file__).resolve().parents[3] / 'public/realm'
FLOOR = {'spear': .23, 'bow': .3}
KEEP = {'hwalmi': '형 12-14 「혜미 그대로 둬」'}  # 본과 달라도 형이 그대로 두라고 한 사람
LEAD = {'spear': '해솔: 창날을 등 뒤로 넘겼다가 내려친다', 'bow': '주몽: 공중에서 한 바퀴 돈다'}

def cut(f):
    x, y, w, h = f['crop']; im = Image.open(PUB / f['source']).convert('RGBA').crop((x, y, x + w, y + h)); rw, rh = f['rect'][2:]
    return im.resize((max(1, round(rw)), max(1, round(rh))), 0)

def dots(im): return np.where(np.asarray(im)[..., 3] > 90)

def spear(cells, tall):
    v = []
    for im in cells[4:10]: _, xs = dots(im); m = np.median(xs); v.append(((m - xs.min()) - (xs.max() - m)) / tall)
    return max(v)

def bow(cells, tall):
    v = []
    for im in cells[2:8]:
        ys, xs = dots(im); k = .16 * tall; v.append((np.ptp(ys[xs < xs.min() + k]) - np.ptp(ys[xs > xs.max() - k])) / tall)
    return max(v)

def judge(cells, kit):
    ys, _ = dots(cells[0]); s = float({'spear': spear, 'bow': bow}[kit](cells, np.ptp(ys) + 1)); return s >= FLOOR[kit], round(s, 2)

def sheet(f): im = Image.open(f).convert('RGBA'); return [im.crop((i % 4 * 480, i // 4 * 320, i % 4 * 480 + 480, i // 4 * 320 + 320)) for i in range(16)]

if __name__ == '__main__':
    if '--sheet' in sys.argv:
        f, kit = sys.argv[sys.argv.index('--sheet') + 1:][:2]
        if kit not in FLOOR: print('– 본 동작 검사가 없는 무기', kit); sys.exit(0)
        ok, s = judge(sheet(f), kit); print('✓' if ok else '✗', kit, s, '' if ok else LEAD[kit]); sys.exit(not ok)
    bad = 0
    for a in json.loads((PUB / 'omake/new-cast/motions.json').read_text('utf8')):
        fs = a['actions']['skill']
        if a['kit'] not in FLOOR or len(fs) != 16: continue
        if a['sprite'] in KEEP: print('–', a['sprite'], KEEP[a['sprite']]); continue
        ok, s = judge([cut(f) for f in fs], a['kit']); bad += not ok; print('✓' if ok else '✗', a['sprite'], a['kit'], s, '' if ok else LEAD[a['kit']])
    print('본과 다른 동작', bad); sys.exit(bad > 0)
