# -*- coding: utf-8 -*-
"""장면에서 받은 그림 굽기 (11-23 · ART-SKELETON 양산 방식).
그림 도구는 장면을 다른 크기로 다시 내보내고 양옆 견본도 다시 그린다 → 우리 사람만 코드로 자르고, 게임 크기로 굽는다.
굽기 = 면적 평균(BOX)으로 줄임 → 살짝 또렷하게(unsharp 1px 90%) → 반투명 끊기 → 32색.
  서기:  py -3 -I tools/sprite-kit/bake-scene.py stand <받은 장면.png> <이름> [왼쪽부터 몇째=3] [키=137]
         → STD/px/<이름>-stand.png(원본 크기 · 투명 · 다음 장면의 「누구인가」 견본) + STD/px/<이름>-stand-game.png
         키는 장면 첫째 사람(승인 띠 · 원래 키를 안다)과의 비로 정한다.
  동작:  py -3 -I tools/sprite-kit/bake-scene.py motion <받은 장면.png> <이름> <꼬리표: walk-a 등> [원래 장면.png]
         → STD/px/<이름>-<꼬리표>-1..4.png (게임 크기 · 칸 208×160 · 발바닥 줄 155) · 원래 장면을 주면 자세 겹침 숫자도 낸다
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

PXD = 'D:/에셋창고/STD/px'; N = 137; Z = 4; CELL_W = 208; CELL = 160; FOOT = 155; LEG_MAX = 14   # 띠 규격: 칸 208×160 · 발바닥 줄 155 (gen-*.png 20칸 띠와 같다)


def key(im):
    a = np.asarray(im.convert('RGB')).astype(np.int16); k = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    al = np.clip((90 - k.astype(np.float32)) * 255 / 50, 0, 255).astype(np.uint8)
    rgb = a.copy(); g = a[..., 1]; m = np.maximum(g, (a[..., 0] + a[..., 2]) // 2 - 20)   # 가장자리 자홍 번짐 걷기
    rgb[..., 0] = np.where(k > 0, np.minimum(a[..., 0], m + 30), a[..., 0]); rgb[..., 2] = np.where(k > 0, np.minimum(a[..., 2], m + 30), a[..., 2])
    return np.dstack([rgb.astype(np.uint8), al])


def blobs(rgba):
    solid = rgba[..., 3] > 60; lab, n = ndimage.label(ndimage.binary_closing(solid, iterations=2))
    sizes = ndimage.sum(solid, lab, range(1, n + 1)); out = []
    for i in [j + 1 for j in range(n) if sizes[j] > sizes.max() * .3]:
        ys, xs = np.nonzero(lab == i); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        c = rgba[y0:y1, x0:x1].copy(); c[..., 3] = np.where(lab[y0:y1, x0:x1] == i, c[..., 3], 0); out.append((x0, Image.fromarray(c)))
    return [f for _, f in sorted(out, key=lambda t: t[0])]


def defringe(rgb, alpha):
    """자홍 바탕이 테두리에 물든 화소를 걷는다 (11-24 형 「걸을 때 귀신 같다」 — 재 보니 동작 칸마다 테두리의 14%(70~115 화소)가 보랏빛이었다).
    테두리 한 겹에서 자홍 기(빨강·파랑이 초록보다 뚜렷이 높고 파랑이 빨강의 0.55 이상 — 검붉은 끈·옷은 파랑이 낮아 안 걸린다)가 도는 화소를
    가장 가까운 물들지 않은 화소의 색으로 바꾼다. rgb = (h, w, 3) uint8 · alpha = (h, w) bool"""
    c = rgb.astype(np.int16)
    edge = alpha & ~ndimage.binary_erosion(alpha, iterations=1)
    tint = edge & (c[..., 0] > c[..., 1] + 18) & (c[..., 2] > c[..., 1] + 14) & (c[..., 2] > c[..., 0] * .55)
    # 안쪽의 작은 자홍 점(몸과 물건 사이 좁은 틈으로 바탕이 비친 것 — 아룸 턱과 메 자루 사이 · 11-24): 짙은 자홍이 6화소 이하로 뭉친 것만(보랏빛 옷은 넓어서 안 걸린다)
    strong = alpha & (c[..., 0] > c[..., 1] + 40) & (c[..., 2] > c[..., 1] + 40) & (c[..., 2] > c[..., 0] * .6)
    lab, n = ndimage.label(strong)
    if n:
        size = ndimage.sum(strong, lab, range(1, n + 1))
        tint = tint | np.isin(lab, [i + 1 for i, v in enumerate(size) if v <= 6])
    if not tint.any():
        return rgb, 0
    good = alpha & ~tint
    if not good.any():
        return rgb, 0
    idx = ndimage.distance_transform_edt(~good, return_distances=False, return_indices=True)
    out = rgb.copy()
    out[tint] = rgb[idx[0][tint], idx[1][tint]]
    return out, int(tint.sum())


def game(im, scale, colors=32):
    """면적 평균으로 줄이고(알파 곱) 또렷하게 → 32색"""
    size = (max(1, round(im.size[0] * scale)), max(1, round(im.size[1] * scale)))
    a = np.asarray(im).astype(np.float32); al = a[..., 3:4] / 255
    rgb = np.asarray(Image.fromarray((a[..., :3] * al).astype(np.uint8)).resize(size, Image.BOX)).astype(np.float32)
    A = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8)).resize(size, Image.BOX)).astype(np.float32)
    rgb = np.where(A[..., None] > 5, rgb / np.maximum(A[..., None] / 255, .02), 0).clip(0, 255)
    s = Image.fromarray(np.dstack([rgb, A]).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1, percent=90, threshold=2))
    b = np.asarray(s); alpha = np.where(b[..., 3] > 110, 255, 0).astype(np.uint8)
    clean, _ = defringe(b[..., :3].copy(), alpha > 0)
    q = Image.fromarray(clean).quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    q2, _ = defringe(np.asarray(q).copy(), alpha > 0)   # 색을 줄이며 다시 생긴 보랏빛도 한 번 더
    return Image.fromarray(np.dstack([q2, alpha]))


def stand(path, name, idx=3, height=N, target=None):
    figs = blobs(key(Image.open(path))); me = figs[idx - 1]
    ref = Image.open('public/realm/anim-px/gen-soseono.png').convert('RGBA'); fw = ref.size[0] // 20; ref = ref.crop((0, 0, fw, ref.size[1])); refh = ref.crop(ref.getchannel('A').getbbox()).size[1]
    scale = refh / figs[0].size[1]   # 첫째 사람 = 승인 띠 소서노(원래 키를 안다)
    os.makedirs(PXD, exist_ok=True); me.save(f'{PXD}/{name}-stand.png'); g = game(me, scale)
    # 서기의 키를 동작 칸과 맞춘다 (11-24): 걷기·공격 장면은 서기 그림을 늘 키 137 로 넣으므로 동작 칸은 138~140 으로 나온다.
    #   서기가 옆 사람보다 작게 그려져(아룸·궁수 133) 그대로 구우면 서기 → 걷기에서 몸이 4.5% 커졌다. 서기를 target 키로 다시 굽는다.
    if target and abs(g.size[1] - target) > 1:
        was = g.size[1]; g = game(me, scale * target / was); print(f'  서기 키 {was} → {g.size[1]} (동작 칸과 맞춤)')
    g.save(f'{PXD}/{name}-stand-game.png')
    print(f'{name}: 사람 {len(figs)}명 중 {idx}째 · 원본 {me.size} → 게임 {g.size} (소서노 {refh}px 기준)')


def motion(path, name, tag, scene=None, zoom=Z, rows=False, kall=1.0):
    out = Image.open(path).convert('RGB'); W, H = out.size; cw, ch = W / 3, H / 2; scale = kall / zoom * (640 / cw)   # kall: 네 칸 모두의 배율 (11-24 맞음 판이 서기보다 작게 그려졌을 때)   # zoom = 장면을 만든 배(기본 4 · z3 장면은 3)
    src = None
    if scene: src = Image.open(scene).convert('RGB'); sw, sh = src.size[0] / 3, src.size[1] / 2
    # 사람을 칸 금으로 자르지 않는다 (11-23 형 「쓰러짐 마지막 프레임은 머리카락이 잘렸고 그 잘린 게 발밑에 가 있다」 — 누운 사람의 머리카락이
    # 칸 금을 넘어가 옆 칸으로 잘려 들어갔다). 그림 전체에서 덩어리를 찾아, 한가운데가 그 칸에 든 가장 큰 덩어리를 통째로 쓴다.
    full = key(out); solid = full[..., 3] > 60
    lab, nlab = ndimage.label(ndimage.binary_closing(solid, iterations=3))
    blobs = []
    for bi in range(1, nlab + 1):
        ys_b, xs_b = np.nonzero((lab == bi) & solid)
        if len(xs_b) > 400: blobs.append((bi, len(xs_b), (xs_b.min() + xs_b.max()) / 2, (ys_b.min() + ys_b.max()) / 2, xs_b.min(), xs_b.max() + 1, ys_b.min(), ys_b.max() + 1))
    # rows: 서 있는 자세만 든 판(서기 숨쉬기)은 줄마다 가운데 키를 왼쪽 위 서기 그림에 맞춘다 — 그림 도구가 아랫줄을 5~6% 크게 그린다(11-23)
    row_k = {0: 1.0, 1: 1.0}
    if rows:
        ident = [b for b in blobs if b[2] < cw and b[3] < ch]
        ref_h = (max(ident, key=lambda b: b[1])[7] - max(ident, key=lambda b: b[1])[6]) if ident else None
        for jj in range(2):
            hs = []
            for ii in range(2):
                m_ = [b for b in blobs if cw * (1 + ii) <= b[2] < cw * (2 + ii) and ch * jj <= b[3] < ch * (jj + 1)]
                if m_:
                    bb = max(m_, key=lambda b: b[1])
                    hs.append(bb[7] - bb[6])
            if ref_h and hs:
                row_k[jj] = ref_h * 1.005 / float(np.median(hs))
            print(f'줄{jj + 1} 크기 맞춤 x{row_k[jj]:.3f}')
    for n, (j, i) in enumerate(((0, 0), (0, 1), (1, 0), (1, 1))):
        gx0, gy0 = round(cw * (1 + i)), round(ch * j)
        c = key(out.crop((gx0, gy0, round(cw * (2 + i)), round(ch * (j + 1))))); m = c[..., 3] > 60   # 판정(자세 겹침)은 칸 그대로
        mine = [b for b in blobs if cw * (1 + i) <= b[2] < cw * (2 + i) and ch * j <= b[3] < ch * (j + 1)]
        if not mine: print(f'칸{n + 1}: 사람을 못 찾음'); continue
        bi, _, bcx, _, bx0, bx1, by0, by1 = max(mine, key=lambda b: b[1])
        whole = full[by0:by1, bx0:bx1].copy(); whole[..., 3] = np.where(lab[by0:by1, bx0:bx1] == bi, whole[..., 3], 0)
        g = game(Image.fromarray(whole), scale * row_k[j]); gm = np.asarray(g)[..., 3] > 0; ys, xs = np.nonzero(gm)
        cell = Image.new('RGBA', (CELL_W, CELL), (0, 0, 0, 0)); g2 = g.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        off = (bcx - (gx0 + cw / 2)) * scale * row_k[j]                                   # 칸 한가운데에서 벗어난 만큼(게임 화소) — 칸 안의 가로 자리를 지킨다
        ox = round(CELL_W / 2 + off - g2.size[0] / 2)
        if bx0 < gx0 - 2 or bx1 > gx0 + cw + 2: print(f'  칸{n + 1}: 사람이 칸 금을 넘어가 있음(통째로 살림)')
        if g2.size[0] > CELL_W: print(f'  칸{n + 1}: 폭 {g2.size[0]} > 칸 {CELL_W} — 줄여 넣음'); g2 = g2.resize((CELL_W, round(g2.size[1] * CELL_W / g2.size[0])), Image.BOX)
        cell.alpha_composite(g2, (max(0, min(CELL_W - g2.size[0], ox)), FOOT - g2.size[1])); cell.save(f'{PXD}/{name}-{tag}-{n + 1}.png')
        msg = f'칸{n + 1} 게임 키 {g2.size[1]}'
        # 앞다리·뒷다리 밝기 (11-23 형 「다른 쪽 다리를 딛는 게 없어」 → 「한쪽 다리가 걸을 때만 스타킹 신은 것처럼」)
        #   ※ 판정 아님 · 귀띔만: 살빛 가르기가 망토 털·가죽 신발 색을 못 걸러 낸다(11-23 Codex 지적 · 살빛을 맞춘 판도 +20~+47). 스타킹처럼 보이는지는 눈으로 본다.
        #   먼 다리는 살빛 그대로에 아주 옅은 그늘만: 차이가 LEG_MAX 를 넘으면 스타킹처럼 보인다. 부호는 어느 다리가 앞인지의 귀띔(A 는 + · B 는 −)일 뿐 — 다리가 겹친 칸은 재지 않는다.
        ys_, xs_ = np.nonzero(m); top_, bot_ = ys_.min(), ys_.max(); leg = np.zeros_like(m); leg[int(bot_ - (bot_ - top_) * .30):] = True
        rr, gg2, bb = c[..., 0].astype(np.int16), c[..., 1].astype(np.int16), c[..., 2].astype(np.int16)
        skin = m & leg & (rr > 70) & (rr - bb > 22) & (rr > gg2 + 8) & (gg2 > bb)
        if skin.sum() > 200:
            sx = np.nonzero(skin)[1]; spread = (sx.max() - sx.min()) / (bot_ - top_)
            if spread > .30:
                mid = (sx.min() + sx.max()) / 2; lum_ = rr * .299 + gg2 * .587 + bb * .114; cols = np.arange(m.shape[1])[None, :]
                fr, bk = skin & (cols > mid), skin & (cols <= mid)
                if fr.sum() > 60 and bk.sum() > 60:
                    dl = lum_[fr].mean() - lum_[bk].mean(); msg += f"  앞다리−뒷다리 밝기 {dl:+.0f}{' (귀띔: 차이 큼 · 눈으로 확인)' if abs(dl) > LEG_MAX else ''}"
            else: msg += '  (다리가 겹친 칸 · 밝기는 눈으로)'
        if src is not None:
            b = key(src.crop((round(sw * (1 + i)), round(sh * j), round(sw * (2 + i)), round(sh * (j + 1))))); bm = np.asarray(Image.fromarray(b[..., 3]).resize((c.shape[1], c.shape[0]))) > 100
            def feet(mm):
                yy = np.nonzero(mm.any(1))[0]; bot = yy.max(); band = mm[int(bot - (bot - yy.min()) * .06):bot + 1]; xx = np.nonzero(band.any(0))[0]; return xx.min(), xx.max(), bot
            fa, fb = feet(bm), feet(m); k = 640 / c.shape[1]
            dx = max(abs(fa[0] - fb[0]), abs(fa[1] - fb[1])) * k; cover = (bm & m).sum() / bm.sum(); good = cover >= .93 and dx <= 16 and abs(fa[2] - fb[2]) * k <= 6
            msg += f"  {'합격' if good else '불합격'}  덮임 {cover:.2f} · 발 자리 차 {dx:.0f}/640 · 발바닥 높이 차 {abs(fa[2] - fb[2]) * k:.0f}"
        print(msg)


ROOT_X = 104   # 칸(폭 208) 안에서 몸의 뿌리가 서는 자리 — 모든 동작·모든 칸이 같다


def register(art, rig, reach=45, band=.20):
    """그림 덩어리(art)가 인형(rig)에서 가로로 얼마나 밀려 그려졌나.
    다리·발만 본다(바닥에서 인형 키의 band 몫): 망토·머리카락은 뒤로 길게 날려 몸 전체 겹침을 한쪽으로 끈다(처음에 그렇게 재서 -33px 이 나왔다).
    두 실루엣의 바닥 줄을 맞춘 뒤, 그 띠에서 서로 다른 화소(XOR)가 가장 적은 밀림을 고른다."""
    ay, ry = np.nonzero(art.any(1))[0], np.nonzero(rig.any(1))[0]
    if len(ay) == 0 or len(ry) == 0:
        return 0
    h = int((ry.max() - ry.min() + 1) * band)
    a = art[ay.max() - h + 1:ay.max() + 1]
    r = rig[ry.max() - h + 1:ry.max() + 1]
    cost = np.array([int((a ^ np.roll(r, dx, axis=1)).sum()) for dx in range(-reach, reach + 1)])
    ok = np.nonzero(cost <= cost.min() * 1.02 + 2)[0]
    return int(round(float(np.median(ok)))) - reach


def motion8(path, name, tags=('walk-a', 'walk-b'), norm=True, scene=None):
    """걷기 여덟 칸 장면(5x2 칸 · 왼쪽 줄은 견본) -> <이름>-walk-a-1..4 · <이름>-walk-b-1..4 (사람은 덩어리째 · 칸 금으로 자르지 않는다)
      py -3 -I tools/sprite-kit/bake-scene.py motion8 <받은 장면.png> <이름>"""
    out = Image.open(path).convert('RGB')
    W, H = out.size
    cw, ch = W / 5, H / 2
    scale = 1 / 3 * (384 / cw)
    full = key(out)
    solid = full[..., 3] > 60
    lab, nlab = ndimage.label(ndimage.binary_closing(solid, iterations=3))
    blobs = []
    for bi in range(1, nlab + 1):
        ys_b, xs_b = np.nonzero((lab == bi) & solid)
        if len(xs_b) > 300:
            blobs.append((bi, len(xs_b), (xs_b.min() + xs_b.max()) / 2, (ys_b.min() + ys_b.max()) / 2, xs_b.min(), xs_b.max() + 1, ys_b.min(), ys_b.max() + 1))
    # 줄마다 크기가 달리 그려질 수 있다(11-23: 아랫줄이 5% 컸다) -> 줄의 가운데 키를 왼쪽 위 서기 그림의 키에 맞춘다
    ident = [b for b in blobs if b[2] < cw and b[3] < ch]
    ref_h = max(ident, key=lambda b: b[1])[7] - max(ident, key=lambda b: b[1])[6] if ident else None
    row_k = {}
    for j in range(2):
        hs = []
        for k in range(4):
            gx = cw * (1 + k)
            m_ = [b for b in blobs if gx <= b[2] < gx + cw and ch * j <= b[3] < ch * (j + 1)]
            if m_:
                bb = max(m_, key=lambda b: b[1])
                hs.append(bb[7] - bb[6])
        row_k[j] = (ref_h * 1.015 / float(np.median(hs))) if (ref_h and hs and norm) else 1.0   # 공격처럼 칸마다 키가 다른 판은 norm=False
        print(f'줄{j + 1} 크기 맞춤 x{row_k[j]:.3f}')
    roots = None
    if scene:
        import json, os
        side = scene.replace('.png', '.roots.json')
        if os.path.exists(side):
            roots = json.load(open(side))['roots']
            sc_img = Image.open(scene).convert('RGB')
            kx = W / sc_img.size[0]
            rigmask = np.asarray(Image.fromarray((key(sc_img)[..., 3] > 60).astype(np.uint8) * 255).resize((W, H), Image.NEAREST)) > 127
    for j, tag in enumerate(tags):
        for k in range(4):
            gx0 = cw * (1 + k)
            mine = [b for b in blobs if gx0 <= b[2] < gx0 + cw and ch * j <= b[3] < ch * (j + 1)]
            if not mine:
                print(f'{tag} 칸{k + 1}: 사람을 못 찾음')
                continue
            bi, _, bcx, _, bx0, bx1, by0, by1 = max(mine, key=lambda b: b[1])
            whole = full[by0:by1, bx0:bx1].copy()
            whole[..., 3] = np.where(lab[by0:by1, bx0:bx1] == bi, whole[..., 3], 0)
            g = game(Image.fromarray(whole), scale * row_k[j])
            gm = np.asarray(g)[..., 3] > 0
            ys, xs = np.nonzero(gm)
            g2 = g.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
            cell = Image.new('RGBA', (CELL_W, CELL), (0, 0, 0, 0))
            ox = round(CELL_W / 2 + (bcx - (gx0 + cw / 2)) * scale * row_k[j] - g2.size[0] / 2)
            note = ''
            if roots is not None:   # 뿌리 맞춤: 인형과 겹쳐 밀림을 재고, 뿌리를 ROOT_X 에
                y0c, y1c = int(ch * j), int(ch * (j + 1))
                x0c, x1c = max(0, int(gx0 - cw * .25)), min(W, int(gx0 + cw * 1.25))
                art = (lab[y0c:y1c, x0c:x1c] == bi)
                rg = rigmask[y0c:y1c, x0c:x1c].copy()
                rg[:, :max(0, int(gx0) - x0c)] = False
                rg[:, int(gx0 + cw) - x0c:] = False
                dx = register(art, rg)
                root_art = roots[j * 4 + k] * kx + dx
                ox = round(ROOT_X - (root_art - bx0) * scale * row_k[j])
                note = f' · 그림이 인형에서 {dx:+d}px 밀림 → 뿌리 맞춤'
                if ox < 0 or ox + g2.size[0] > CELL_W:
                    note += ' ← 칸 밖으로 나감!'
            cell.alpha_composite(g2, (max(0, min(CELL_W - g2.size[0], ox)), FOOT - g2.size[1]))
            cell.save(f'{PXD}/{name}-{tag}-{k + 1}.png')
            print(f'{tag} 칸{k + 1} 게임 키 {g2.size[1]} 폭 {g2.size[0]}{note}')


ACT = dict(cw=240, ch=224, root=92, foot=216)
REFOOT = [False]   # attack4 … refoot: 대강의 자리를 앞발로 다시 잡는다(아래 attack4 · 켠 장수만 · 다른 장수의 굽기는 바이트까지 그대로)
BACKFOOT = [False]   # attack4 … backfoot: 가로 자리를 **뒷발**(인형의 잿빛 발 = 가까운 쪽 발)로 맞춘다 — 찌르기 thrust3(뒷발이 박혀 있고 앞발이 내딛는 인형 · 11-24 밤 신지 너울 시제품). 끄면 앞발(파란 발) 길 그대로
KATK = [1.0]   # attack4 … k=1.09 로 바꾼다   # 동작 칸(덧띠): 폭·높이 · 뿌리 x · 발 줄 y — ART-SKELETON §12 (앞 148px · 뒤 92px · 머리 위 79px)


def attack4(path, name, tag, scene):
    """넓은 칸 공격 장면(style-scene.py attack4 · 2×2) 굽기 -> <이름>-<꼬리표>-1..4 (칸 ACT · 뿌리 맞춤).
    칸 구역 안의 덩어리를 전부 모은다(손에서 떨어져 그려진 무기 조각도).
    가로 자리는 **앞발(인형의 파란 발 = 먼 쪽 발)의 발끝**으로 맞춘다 — 참고 게임: 공격 내내 앞발이 바닥의 같은 자리에 박혀 있다(ART-SKELETON §12).
      다리·발 띠를 통째로 겹치는 방법은 그림의 보폭이 인형보다 넓으면 칸마다 뒷발에 맞았다 앞발에 맞았다 했다(해비 도끼: 넷째 칸만 15px 앞으로 · 11-24).
      차례: ① 네 칸의 통째 겹침 밀림의 가운데 값 = 대강의 자리 ② 그림의 바닥 띠에서 발끝이 인형 앞발 끝에 가장 가까운 덩이를 골라 발끝을 맞춘다 ③ 못 찾으면 ①.
      py -3 -I tools/sprite-kit/bake-scene.py attack4 <받은 장면.png> <이름> <꼬리표> <보낸 장면.png>"""
    import json
    meta = json.load(open(scene.replace('.png', '.roots.json')))
    out = Image.open(path).convert('RGB')
    W, H = out.size
    sc_img = Image.open(scene).convert('RGB')
    kx = W / sc_img.size[0]
    scale = KATK[0] * sc_img.size[0] / (meta['z'] * W)   # 받은 그림 화소 -> 게임 화소 (KATK: 받은 그림의 사람이 서기보다 작게·크게 그려졌을 때 · 11-24 아라 0.91배 → 1.09)
    full = key(out)
    solid = full[..., 3] > 60
    lab, nlab = ndimage.label(ndimage.binary_closing(solid, iterations=3))
    sc_small = sc_img.resize((W, H), Image.NEAREST)
    rigmask = key(sc_small)[..., 3] > 60
    ra = np.asarray(sc_small).astype(np.int16)
    blue = (ra[..., 2] > 170) & (ra[..., 0] < 120) & (ra[..., 2] - ra[..., 0] > 90)   # 인형의 먼 쪽 팔다리
    if BACKFOOT[0]:   # 인형의 가까운 쪽 팔다리(밝은 회색 205) — 가장 낮은 회색 덩이 = 뒷발(찌르기에선 손·머리가 발보다 낮지 않다)
        spread = ra.max(axis=2) - ra.min(axis=2)
        blue = (ra.min(axis=2) > 185) & (ra.max(axis=2) < 232) & (spread < 14)
    found = []
    for k, c in enumerate(meta['cells']):
        x0, y0, x1, y1 = int(c['x'] * kx), int(c['y'] * kx), int((c['x'] + c['w']) * kx), int((c['y'] + c['h']) * kx)
        ids = []
        for bi in range(1, nlab + 1):
            ys_b, xs_b = np.nonzero((lab == bi) & solid)
            if len(xs_b) > 150 and x0 <= (xs_b.min() + xs_b.max()) / 2 < x1 and y0 <= (ys_b.min() + ys_b.max()) / 2 < y1:
                ids.append(bi)
        if not ids:
            print(f'{tag} 칸{k + 1}: 사람을 못 찾음')
            found.append(None)
            continue
        m = np.isin(lab, ids) & solid
        found.append((m, ids, register(m[y0:y1, x0:x1], rigmask[y0:y1, x0:x1])))
    coarse = float(np.median([f[2] for f in found if f])) if any(found) else 0.0
    band = max(4, int(round(5 / scale)))    # 바닥 띠 두께(받은 그림 화소) = 게임 5px

    def foot(k, ref):
        """칸 k 의 그림 앞발 끝 - 인형 앞발 끝(받은 그림 화소) · 대강의 자리 ref 에서 26 게임 px 안의 발 덩이 · 못 찾으면 None"""
        c = meta['cells'][k]
        m = found[k][0]
        x0, y0, x1, y1 = int(c['x'] * kx), int(c['y'] * kx), int((c['x'] + c['w']) * kx), int((c['y'] + c['h']) * kx)
        by1 = np.nonzero(m)[0].max() + 1
        ry, rx = np.nonzero(blue[y0:y1, x0:x1])
        if not len(ry):
            return None
        gy = ry.max()
        # 인형 앞발의 발끝(받은 그림 좌표) = 맨 아래 두 줄에서 가장 긴 파란 줄의 오른쪽 끝.
        #   바닥 띠 전체에서 가장 오른쪽 파란 점을 쓰면, 깊이 주저앉는 칸은 낮게 누운 정강이·무릎이 발끝보다 앞이라 14px 어긋났다(11-24 새 찌르기 인형)
        fc = np.unique(rx[ry >= gy - 1])
        cut = np.nonzero(np.diff(fc) > 2)[0]
        segs = [(int(a_[0]), int(a_[-1])) for a_ in np.split(fc, cut + 1)]
        toe_rig = x0 + max(segs, key=lambda r_: r_[1] - r_[0])[1]
        cols = np.nonzero(m[by1 - band:by1, :].any(0))[0]
        runs, st = [], None
        for a_, b_ in zip(cols, list(cols[1:]) + [None]):
            st = a_ if st is None else st
            if b_ is None or b_ - a_ > 2:
                runs.append((st, a_))
                st = None
        runs = [r for r in runs if (r[1] - r[0] + 1) * scale >= 5]
        if not runs:
            return None
        best = min(runs, key=lambda r: abs(r[1] - (toe_rig + ref)))
        return float(best[1] - toe_rig) if abs(best[1] - (toe_rig + ref)) * scale <= 26 else None

    # 대강의 자리를 두 번 잡는다 (11-24 마루 찌르기 b): 통째 겹침은 그림이 인형보다 넓게 뻗으면(긴 창 · 뒤로 길게 뻗은 다리) 칸마다 -42px 쯤 밀려
    #   발을 못 찾거나(b3) 뒷발을 앞발로 잡았다(b4 -98px). 첫 판에서 앞발로 맞춘 칸들의 가운데 값을 대강의 자리로 다시 잡고 모든 칸을 다시 찾는다.
    #   첫 판에서 발을 다 찾고 그 값이 통째 겹침과 가까운 장수는 결과가 같다.
    first = [foot(k, coarse) if found[k] else None for k in range(len(meta['cells']))]
    ref = float(np.median([d for d in first if d is not None])) if REFOOT[0] and any(d is not None for d in first) else coarse
    for k, c in enumerate(meta['cells']):
        if not found[k]:
            continue
        m, ids, dx_all = found[k]
        x0, y0, x1, y1 = int(c['x'] * kx), int(c['y'] * kx), int((c['x'] + c['w']) * kx), int((c['y'] + c['h']) * kx)
        ys, xs = np.nonzero(m)
        bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        edge = min(bx0 - x0, x1 - bx1, by0 - y0)
        dx, how = coarse, '가운데 값'
        fd = (first[k] if first[k] is not None and abs(first[k] - ref) * scale <= 26 else foot(k, ref)) if REFOOT[0] else first[k]   # 첫 판 값이 다른 칸들과 맞으면 그대로(같은 자세로 버티는 칸끼리 같은 발)
        if fd is not None:
            dx, how = fd, '앞발 끝'
        whole = full[by0:by1, bx0:bx1].copy()
        whole[..., 3] = np.where(m[by0:by1, bx0:bx1], whole[..., 3], 0)
        g = game(Image.fromarray(whole), scale)
        gm = np.asarray(g)[..., 3] > 0
        gy_, gx_ = np.nonzero(gm)
        g2 = g.crop((gx_.min(), gy_.min(), gx_.max() + 1, gy_.max() + 1))
        root_art = c['root'] * kx + dx
        ox = round(ACT['root'] - (root_art - bx0) * scale)
        oy = ACT['foot'] - g2.size[1]
        note = ''
        if ox < 0 or ox + g2.size[0] > ACT['cw'] or oy < 0:
            note = ' ← 칸 밖으로 나감!'
        cell = Image.new('RGBA', (ACT['cw'], ACT['ch']), (0, 0, 0, 0))
        cell.alpha_composite(g2, (max(0, min(ACT['cw'] - g2.size[0], ox)), max(0, oy)))
        cell.save(f'{PXD}/{name}-{tag}-{k + 1}.png')
        print(f'{tag} 칸{k + 1} 게임 키 {g2.size[1]} 폭 {g2.size[0]} · 덩어리 {len(ids)} · 인형에서 {dx:+.0f}px({how} · 통째 겹침 {dx_all:+d}) · 뿌리 앞 {ox + g2.size[0] - ACT["root"]}px 뒤 {ACT["root"] - ox}px · 장면 칸 금까지 {edge}px{note}')


def fall(path, name, scene, tag='down', k4=1.0, flip4=False, kall=1.0):
    """쓰러짐 장면(style-scene.py fall 배치) 굽기 -> <이름>-down-1..4. 구역 안의 덩어리를 전부 모은다(떨어진 두건·머리카락 조각도 버리지 않는다).
    누운 칸은 옆 칸이 없어 잘릴 수 없다. 구역 금에 8px 안으로 닿으면 알린다.
      py -3 -I tools/sprite-kit/bake-scene.py fall <받은 장면.png> <이름> <보낸 장면.png>"""
    out = Image.open(path).convert('RGB')
    W, H = out.size
    k = W / 1920
    scale = kall / (3 * k)   # kall: 네 칸 모두의 배율 (11-24 매화·달빛: 받은 그림의 사람이 인형보다 크게 그려져 쓰러짐 칸이 서기보다 커 보였다)
    full = key(out)
    solid = full[..., 3] > 60
    lab, nlab = ndimage.label(solid)
    # 윗줄 세 구역의 금은 보낸 장면에서 읽는다: 세 자세 사이 틈의 한가운데
    sc_ = key(Image.open(scene).convert('RGB'))
    cols = (sc_[:640, 384:, 3] > 60).any(0)
    runs = []
    start = None
    for xi, v in enumerate(list(cols) + [False]):
        if v and start is None:
            start = xi
        elif not v and start is not None:
            if xi - start > 40:
                runs.append((start + 384, xi + 384))
            start = None
    assert len(runs) == 3, f'윗줄 자세가 셋이 아니다: {runs}'
    cut1, cut2 = (runs[0][1] + runs[1][0]) / 2, (runs[1][1] + runs[2][0]) / 2
    regions = [(384, 0, cut1, 640), (cut1, 0, cut2, 640), (cut2, 0, 1920, 640), (384, 640, 1920, 1280)]
    for n, (x0, y0, x1, y1) in enumerate(regions):
        x0, y0, x1, y1 = [round(v * k) for v in (x0, y0, x1, y1)]
        ids = []
        for bi in range(1, nlab + 1):
            ys_b, xs_b = np.nonzero(lab == bi)
            if len(xs_b) < 40:
                continue
            cx_b, cy_b = (xs_b.min() + xs_b.max()) / 2, (ys_b.min() + ys_b.max()) / 2
            if x0 <= cx_b < x1 and y0 <= cy_b < y1:
                ids.append(bi)
        if not ids:
            print(f'칸{n + 1}: 사람을 못 찾음')
            continue
        m = np.isin(lab, ids)
        ys, xs = np.nonzero(m)
        bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        gap = min(bx0 - x0, x1 - bx1, by0 - y0)
        whole = full[by0:by1, bx0:bx1].copy()
        whole[..., 3] = np.where(m[by0:by1, bx0:bx1], whole[..., 3], 0)
        source = Image.fromarray(whole)
        pose_scale = scale * (k4 if n == 3 else 1.0)
        g = game(source, pose_scale)
        g2 = g.crop(g.getchannel('A').getbbox())
        note = ''
        # 쓰러질 때도 발 기준선을 유지하고, 깃·무기 끝과 칸 경계 사이에 2px를 남긴다.
        max_width, max_height = CELL_W - 4, FOOT - 2
        if g2.width > max_width or g2.height > max_height:
            note = f' · 여백에 맞춤 {g2.width}×{g2.height}'
            # 원화에서 최종 크기로 다시 굽는다. 이미 색을 줄인 도트의 가는 선을 두 번 보간하지 않는다.
            fit = min(pose_scale, max_width / source.width, max_height / source.height)
            g = game(source, fit)
            g2 = g.crop(g.getchannel('A').getbbox())
        if n == 3 and flip4:   # 누운 칸 좌우 뒤집기 (11-23 형 「눕는 방향 x축 180도 돌려야」 — 셋째 칸과 다리 방향이 이어지게)
            g2 = g2.transpose(Image.FLIP_LEFT_RIGHT)
        cell = Image.new('RGBA', (CELL_W, CELL), (0, 0, 0, 0))
        cell.alpha_composite(g2, ((CELL_W - g2.size[0]) // 2, FOOT - g2.size[1]))
        cell.save(f'{PXD}/{name}-{tag}-{n + 1}.png')
        print(f"칸{n + 1} 게임 키 {g2.size[1]} 폭 {g2.size[0]} · 덩어리 {len(ids)} · 구역 금까지 {gap}px{' ← 금에 닿음!' if gap < 8 else ''}{note}")


if __name__ == '__main__':
    if sys.argv[1] == 'attack4':   # … [cw=288] 깊이 찌르는 장수는 동작 칸을 넓힌다(뿌리·발 줄은 그대로 · 게임은 덧띠 폭 ÷ 칸 수로 칸 폭을 안다)
        for a in sys.argv[6:]:
            if a.startswith('cw='):
                ACT['cw'] = int(a[3:])
            if a.startswith('k='):
                KATK[0] = float(a[2:])
            if a == 'refoot':
                REFOOT[0] = True
            if a == 'backfoot':
                BACKFOOT[0] = True
                REFOOT[0] = True   # 뒷발 길은 두 번 잡기(refoot)와 함께 쓴다
        attack4(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5])
        sys.exit()
    if sys.argv[1] == 'fall':
        nums = [a for a in sys.argv[5:] if a != 'flip4' and not a.startswith('k=')]
        kall = next((float(a[2:]) for a in sys.argv[5:] if a.startswith('k=')), 1.0)   # … [k=0.87] 네 칸 모두 줄임
        fall(sys.argv[2], sys.argv[3], sys.argv[4], k4=float(nums[0]) if nums else 1.0, flip4='flip4' in sys.argv[5:], kall=kall)
        sys.exit()
    if sys.argv[1] == 'motion8':   # motion8 <받은 장면> <이름> [꼬리표A 꼬리표B = 공격 판: 키 맞춤 없이]
        # motion8 <받은 장면> <이름> [꼬리표A 꼬리표B] [scene=<보낸 장면.png> — 뿌리 곁파일이 있으면 뿌리 맞춤]
        sc_arg = next((a[6:] for a in sys.argv[4:] if a.startswith('scene=')), None)
        rest = [a for a in sys.argv[4:] if not a.startswith('scene=')]
        if len(rest) >= 2:
            motion8(sys.argv[2], sys.argv[3], (rest[0], rest[1]), norm=False, scene=sc_arg)
        else:
            motion8(sys.argv[2], sys.argv[3], scene=sc_arg)
        sys.exit()
    if sys.argv[1] == 'stand':   # stand <장면> <이름> [몇째 사람=3] [h=138 — 서기 키를 이 값으로 맞춰 굽는다]
        tg = next((int(a[2:]) for a in sys.argv[4:] if a.startswith('h=')), None)
        nums = [a for a in sys.argv[4:] if not a.startswith('h=')]
        stand(sys.argv[2], sys.argv[3], int(nums[0]) if nums else 3, target=tg)
    else:
        rest = [a for a in sys.argv[5:] if a not in ('z3', 'rows')]
        motion(sys.argv[2], sys.argv[3], sys.argv[4], rest[0] if rest else None, 3 if 'z3' in sys.argv[5:] else Z, 'rows' in sys.argv[5:],
               next((float(a[2:]) for a in sys.argv[5:] if a.startswith('k=')), 1.0))   # … [k=1.12] 네 칸 모두 키움·줄임
