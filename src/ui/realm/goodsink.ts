/**
 * 글 속의 「곡식 12」를 물자 그림 + 숫자로 (형 12-24 「곡식도 지금 아이콘 없이 글자로 되어 있잖아」).
 * 문장은 i18n 에 글로 두고 화면에 놓을 때만 바꾼다. 한글은 「곡식 +12」·「곡식 12섬」, 영어는 「Grain +12」·「12 grain」 둘 다.
 * 숫자가 없는 「곡식이 모자랍니다」는 그대로 글이다.
 */
import type { Good } from '../../realm/types.ts'
import { GOOD_ICON } from '../../realm/data/art.ts'
import { t } from '../../i18n/index.ts'

const GOODS = ['grain', 'iron', 'wood', 'salt', 'horse'] as const satisfies readonly Good[]
/** 화면에 쓰는 이름들 — 철은 이야기에서 「쇠」로도 부른다 */
const WORDS: Readonly<Record<(typeof GOODS)[number], string>> = {
  grain: '곡식|grain', iron: '철|쇠|iron', wood: '나무|timber|wood', salt: '소금|salt', horse: '말|horses?',
}
const NUM = '[+−-]?\\d[\\d,.]*'
const RULES = GOODS.map((g) => ({
  g,
  // 뒤를 돌아보는 식(lookbehind)은 옛 아이폰에서 정규식째 터진다 — 앞 글자를 잡아 되돌려 준다
  front: new RegExp(`(^|[^가-힣A-Za-z])(?:${WORDS[g]}) (${NUM}섬?)`, 'gi'),
  back: new RegExp(`(^|[^\\d.,A-Za-z])(${NUM}) (?:${WORDS[g].replace(/[가-힣]+\|/g, '')})(?![A-Za-z가-힣])`, 'gi'),
}))

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** 이미 HTML 인 문장 (이스케이프된 것) */
export function goodsInkHtml(html: string, art: string): string {
  let h = html
  for (const { g, front, back } of RULES) {
    const put = (_m: string, pre: string, n: string): string => `${pre}<b class="gk" title="${esc(t(`good.${g}`))}"><img class="cgi" src="${art}icon/${GOOD_ICON[g]}.png" alt="${esc(t(`good.${g}`))}">${n}</b>`
    h = h.replace(front, put).replace(back, put)
  }
  return h
}
/** 글 — 이스케이프까지 해서 준다 */
export const goodsInk = (text: string, art: string): string => goodsInkHtml(esc(text), art)
