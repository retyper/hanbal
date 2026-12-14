"""대표 장수의 평타 줄(208×160 · 몸 100px · 바닥 150) 몇 칸만 새 그림으로 바꾼다.
  py -3 -X utf8 tools/sprite-kit/order/one-row.py <원화.png> <basic-*.webp> <넣을 칸,…> <뿌리 x,…> <몸 px> [나갈.webp]
뿌리 x 는 두 발의 한가운데가 놓일 칸 안 가로 자리다. 빛깔·굵기는 같은 장수의 나머지 칸에 맞춘다(기준: 0번 칸)."""
import sys, importlib
from pathlib import Path
import cv2, numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); crisp = importlib.import_module('crisp-edge')
src, sheet, cells, roots, body = sys.argv[1], Path(sys.argv[2]), [int(x) for x in sys.argv[3].split(',')], [float(x) for x in sys.argv[4].split(',')], float(sys.argv[5])
out = Path(sys.argv[6]) if len(sys.argv) > 6 else sheet; W, H, FLOOR = 208, 160, 154
im = np.asarray(Image.open(src).convert('RGB')).astype(np.int16); edge = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3)]); bg = np.median(edge, 0)
far = np.abs(im - bg).max(-1); fg = far >= 20; n, lab, st, _ = cv2.connectedComponentsWithStats((~fg).astype(np.uint8), connectivity=4)
for i in range(1, n):  # 몸 안의 어두운 천은 남기고 팔 사이 배경만 뺀다
    q = st[i]
    if q[0] == 0 or q[1] == 0 or q[0] + q[2] == im.shape[1]: continue
    m = lab == i
    if q[4] < 60 or np.abs(np.median(im[m], 0) - bg).max() > 8: fg[m] = True
n, lab, st, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), connectivity=8); big = sorted(sorted(range(1, n), key=lambda i: -st[i, 4])[:len(cells)], key=lambda i: st[i, 0])
base = Image.open(sheet).convert('RGBA'); ref = np.asarray(base.crop((0, 0, W, H))); lab8 = lambda p: cv2.cvtColor(p[None].astype(np.uint8), cv2.COLOR_RGB2LAB)[0].astype(np.float32)
for i, cell, root in zip(big, cells, roots):
    x, y, w, h, _ = st[i]; a = (lab[y:y + h, x:x + w] == i); rgba = np.dstack([im[y:y + h, x:x + w].astype(np.uint8), a * np.uint8(255)]).astype(np.float32)
    s = body / h if body > 1 else body; nw, nh = round(w * s), round(h * s); rgba[..., :3] *= rgba[..., 3:] / 255
    q = cv2.resize(rgba, (nw, nh), interpolation=cv2.INTER_AREA); al = q[..., 3:] / 255; q[..., :3] = np.where(al > 0, q[..., :3] / np.maximum(al, 1e-3), 0); q[..., 3] = np.where(q[..., 3] > 118, 255, 0)
    q = np.clip(q, 0, 255).astype(np.uint8); m = q[..., 3] > 0; mine, want = lab8(q[m][:, :3]), lab8(ref[ref[..., 3] > 200][:, :3])
    fix = (mine - mine.mean(0)) * np.clip(want.std(0) / mine.std(0), .85, 1.15) + want.mean(0); q[m, :3] = cv2.cvtColor(np.clip(fix, 0, 255).astype(np.uint8)[None], cv2.COLOR_LAB2RGB)[0]
    feet = np.where(q[-4:, :, 3].any(0))[0]; px = round(root - (feet.min() + feet.max()) / 2); box = Image.new('RGBA', (W, H)); box.paste(Image.fromarray(q), (px, FLOOR - nh))
    b = box.getbbox(); cut = px < 0 or px + nw > W or nh > FLOOR; print(f'{cell}번 배율 {s:.3f} 자리 {b}' + (' ✗ 칸에서 잘린다' if cut else ''))
    base.paste(box, (cell % 8 * W, cell // 8 * H))
base.save(out, lossless=True, exact=True)
