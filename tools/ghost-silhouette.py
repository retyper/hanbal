# 을음 실루엣 굽기 — 폰 브라우저에서 CSS filter(brightness 0)+mask 가 안 먹어 얼굴이 그대로 보였다 (형 12-08)
from PIL import Image, ImageFilter, ImageChops
src = Image.open('public/realm/bust-cut/g-13-baekje-general.webp').convert('RGBA')
w, h = src.size
a = src.getchannel('A').point(lambda v: 255 if v > 90 else 0 if v < 60 else int((v - 60) * 255 / 30))
body = Image.new('RGBA', (w, h), (20, 16, 12, 0)); body.putalpha(a)
rim_a = a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
rim = Image.new('RGBA', (w, h), (201, 164, 90, 0)); rim.putalpha(rim_a.point(lambda v: int(v * .85)))
out = Image.alpha_composite(rim, body)
# 아래 15% 는 천천히 사라지게 (난간이 허리를 가리지만 그림 끝이 칼같이 잘리지 않게)
fade = Image.new('L', (w, h), 255)
px = fade.load()
y0 = int(h * .85)
for y in range(y0, h):
    v = int(255 * (1 - (y - y0) / (h - y0)))
    for x in range(w): px[x, y] = v
out.putalpha(ImageChops.multiply(out.getchannel('A'), fade))
out.save('public/realm/bust-cut/ghost-silhouette.webp', 'WEBP', quality=90, alpha_quality=100, method=6)
print(w, h)
