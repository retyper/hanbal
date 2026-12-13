"""감상실 장수 모두의 동작 그림에 또렷한 테두리를 적용한다 (형 12-13 승인). 칸마다 따로 처리해 옆 칸과 섞이지 않는다.
  py -3 -X utf8 tools/sprite-kit/crisp-gallery.py <나갈 폴더> [장수]     시험: 저장소는 그대로 두고 폴더에만 쓴다
  py -3 -X utf8 tools/sprite-kit/crisp-gallery.py --write [장수]         저장소의 그림을 바꾼다 (이미 또렷한 그림은 안 건드린다)
"""
import importlib, json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); C = importlib.import_module('crisp-edge')
R = 'public/realm/'; write = sys.argv[1] == '--write'; only = sys.argv[2:]
j = json.load(open(R + 'omake/motions.json', encoding='utf8')); grid = {}
for a in j['actors'] + j['additionalActors']:
    if only and a['sprite'] not in only: continue
    for fs in a['actions'].values():
        for f in fs: grid.setdefault(f['source'], set()).add(tuple(f['crop'][2:]))
for src, sizes in sorted(grid.items()):
    im = np.array(Image.open(R + src).convert('RGBA')); H, W = im.shape[:2]
    assert len(sizes) == 1, (src, sizes)
    w, h = next(iter(sizes)); assert W % w == 0 and H % h == 0, (src, W, H, w, h)
    out = im.copy()
    for y in range(0, H, h):
        for x in range(0, W, w): out[y:y + h, x:x + w] = C.crisp(im[y:y + h, x:x + w])
    b, a = C.soft_share(im), C.soft_share(out)
    if a > b - .005: continue
    dst = R + src if write else os.path.join(sys.argv[1], src); os.makedirs(os.path.dirname(dst), exist_ok=True); size = os.path.getsize(R + src)
    Image.fromarray(out).save(dst, **({'lossless': True, 'exact': False, 'quality': 100, 'method': 6} if src.endswith('.webp') else {'optimize': True}))
    assert (np.array(Image.open(dst).convert('RGBA'))[out[..., 3] > 0] == out[out[..., 3] > 0]).all(), src
    print(f'{100 * b:5.1f} → {100 * a:4.1f}%  {size // 1024:5d} → {os.path.getsize(dst) // 1024:5d}KB  {src}')
