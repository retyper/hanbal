"""눈 검수 기록을 직접 적는다 — 유료 Claude API(tools/asset-vision.mjs) 대신 Claude Code 가 20칸 판을 열어 본 결과 (형 12-24 「클로드api 쓰지말고 니가 검수해」).

  py -3 -X utf8 tools/asset-vision-self.py <띠 열쇠> "<본 것 한 줄>" [--board <판 png 경로>]
    띠 열쇠 — gen-noeul 처럼. public/realm/anim-px/<열쇠>.png 의 sha1 로 묶인다(파일이 바뀌면 다시 봐야 한다).
    --board — 20칸 판을 tools/out/vision-self/<열쇠>.png 로 만들어 준다(이 판을 열어 본 뒤 기록한다).
흠이 보이면 기록하지 않는다(다시 그리게 한다). 안 본 띠를 적지 않는다. 쓰러짐 칸(19)을 바꿨으면 여장수 쓰러짐 규칙(ART-SKELETON §9)도 같이 본다.
"""
import sys, json, hashlib, datetime, os

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    key = args[0]; png = f'public/realm/anim-px/{key}.png'
    if '--board' in sys.argv:
        from PIL import Image
        man = json.load(open('public/realm/anim-px/manifest.json', encoding='utf8'))
        cw, ch = man[key]['cell']; im = Image.open(png).convert('RGBA'); n = min(20, im.size[0] // cw)
        out = Image.new('RGBA', (5 * cw * 2, ((n + 4) // 5) * ch * 2), (40, 44, 52, 255))
        for i in range(n):
            c = im.crop((i * cw, 0, (i + 1) * cw, ch)).resize((cw * 2, ch * 2), Image.NEAREST); out.paste(c, ((i % 5) * cw * 2, (i // 5) * ch * 2), c)
        os.makedirs('tools/out/vision-self', exist_ok=True); p = f'tools/out/vision-self/{key}.png'; out.save(p); print(p); return
    note = args[1]
    path = 'tools/asset-vision-cache.json'; c = json.load(open(path, encoding='utf8'))
    old = c.get(key, {})
    c[key] = {'schema': 2, 'sha1': hashlib.sha1(open(png, 'rb').read()).hexdigest(), 'same': True, 'confidence': 1, 'problems': [],
              'model': 'claude-code-self-review', 'note': note,
              **({'fallRule': old['fallRule'], 'fall': old['fall']} if 'fall' in old else {}), 'at': datetime.date.today().isoformat()}
    json.dump(c, open(path, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1); open(path, 'a', encoding='utf8', newline='\n').write('\n')
    print('기록', key, c[key]['sha1'][:10])

main()
