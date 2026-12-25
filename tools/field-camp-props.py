# -*- coding: utf-8 -*-
"""진영 소품 굽기 (형 12-25) — 초록 바탕 원본을 따서 public/realm/field-props/ 에 놓는다 (배율 1 화면 크기의 두 배)
  py -3 -X utf8 tools/field-camp-props.py <원본 폴더> <낼 폴더>"""
import os, sys
import numpy as np
from PIL import Image
H = {'camp-tent': 46, 'drum-stand': 44, 'spear-rack': 40, 'supply-cart': 36, 'supply-cart-broken': 32, 'campfire': 17,
     'barricade': 24, 'barricade-broken': 20, 'flood-debris': 20, 'tower': 80, 'tower-broken': 46, 'tower-burnt': 70}
src, out = sys.argv[1], sys.argv[2]
for name, h in H.items():
  a = np.asarray(Image.open(os.path.join(src, name + '.png')).convert('RGB')).astype(np.int16)
  R, G, B = a[..., 0], a[..., 1], a[..., 2]
  key = G - np.maximum(R, B)
  A = np.where(key > 60, 0, 255)
  G = np.where(key > 0, np.maximum(R, B), G)  # 초록 번짐
  im = Image.fromarray(np.dstack([R, G, B, A]).astype('uint8'), 'RGBA')
  # 투명한 곳의 빛깔이 줄일 때 배지 않게 미리 곱한 채로 줄인다
  im = im.crop(im.getbbox()); w = max(1, round(im.width * h / im.height))
  im = im.convert('RGBa').resize((w * 2, h * 2), Image.LANCZOS).convert('RGBA')
  im.save(os.path.join(out, name + '.png'), optimize=True); print(name, im.size)
