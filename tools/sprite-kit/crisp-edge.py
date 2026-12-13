"""번진 테두리를 또렷한 도트로 (형 12-13 「여섯 중에 말갈기랑 소리가 제일 깔끔하고 좋다」).

두 사람의 서기 칸은 반투명 화소가 1% 안팎이고 나머지는 9~18% 였다. 몸 안쪽(불투명) 화소는 하나도 바꾸지 않고
테두리의 반투명 화소만 불투명 아니면 빈 칸으로 가른다. 활시위처럼 몸에서 떨어진 가는 선은 그대로 둔다.

  py -3 -X utf8 tools/sprite-kit/crisp-edge.py <in.png> <out.png>
  py -3 -X utf8 tools/sprite-kit/crisp-edge.py --check <png> [...]   반투명 비율을 찍는다
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

SOLID, KEEP, SHADE = 236, 128, .72


def soft_share(a):
    al = a[..., 3]
    return ((al > 10) & (al <= 200)).sum() / max(1, (al > 200).sum())


def crisp(a):
    al = a[..., 3]
    solid = al >= SOLID
    # 몸 = 가로세로 2칸을 채우는 불투명 덩어리. 그 둘레 3칸 안의 반투명만 테두리로 본다
    body = ndimage.binary_dilation(ndimage.binary_opening(solid, np.ones((2, 2))), np.ones((3, 3)), iterations=3)
    rim = (al > 0) & ~solid & body
    near = ndimage.distance_transform_edt(~solid, return_indices=True)[1]
    w = (al / 255.)[..., None]
    mix = a[..., :3] * w + a[near[0], near[1], :3] * SHADE * (1 - w)   # 빠진 만큼 옆 몸빛의 그늘로 채운다
    out, keep = a.copy(), rim & (al >= KEEP)
    out[keep, :3] = mix[keep].clip(0, 255).astype(np.uint8)
    out[keep, 3] = 255
    out[rim & ~keep] = 0
    assert (out[solid] == a[solid]).all(), '몸 안쪽이 바뀌었다'
    return out


if __name__ == '__main__':
    if sys.argv[1] == '--check':
        for p in sys.argv[2:]:
            print(f'{100 * soft_share(np.array(Image.open(p).convert("RGBA"))):5.1f}%  {p}')
    else:
        a = np.array(Image.open(sys.argv[1]).convert('RGBA'))
        b = crisp(a)
        Image.fromarray(b).save(sys.argv[2], optimize=True)
        print(f'{100 * soft_share(a):.1f}% → {100 * soft_share(b):.1f}%')
