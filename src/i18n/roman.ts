/**
 * 고유명사 로마자 — 국어의 로마자 표기법(Revised Romanization). 영어 화면에서 판 상태가 쥔 한글 이름
 * (나라 · 고을 · 장수 · 땅 이름)을 그릴 때 rn(이름) 으로 받는다. 한국어 화면에서는 이름 그대로.
 * 판 상태(sim)는 한글 이름을 그대로 쥔다 — 글은 그릴 때만 바꾼다(결정론 · 저장 그대로).
 *
 * 규칙: 소리 이음(받침이 다음 모음으로 넘어감) · 비음화(백마 Baengma · 종로 Jongno) · 유음화(신라 Silla).
 * 「국」으로 끝나는 나라 이름은 「국」을 뗀다(가락국 → Garak). 관례가 굳은 이름은 OVERRIDE 에.
 */
import { lang } from './lang.ts'
import { PLACE_EN } from './places-en.ts'

const INI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
const MED = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
// 받침 28 (0 = 없음): 끝소리(대표음) · 다음 모음으로 넘어갈 때의 소리
const FIN_END = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']
const FIN_LINK = ['', 'g', 'kk', 'ks', 'n', 'nj', 'n', 'd', 'r', 'lg', 'lm', 'lb', 'ls', 'lt', 'lp', 'r', 'm', 'b', 'bs', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', '']

/** 관례로 굳은 표기 — 규칙으로 나오지 않거나 영어권에 이미 알려진 것 */
const OVERRIDE: Readonly<Record<string, string>> = {
  '고조선': 'Gojoseon',
  '삼한': 'Samhan',
  '열국군웅전': 'First Realms',
  '허황옥': 'Heo Hwang-ok', // 성과 이름을 띄어 널리 쓰는 표기
  // 방위가 붙은 나라 — 글(이야기 · 나라 소개 · 출처)과 지도가 같은 이름을 쓴다. 지도만 Dongbuyeo 라 두 나라로 읽혔다 (12-27)
  '동부여': 'East Buyeo', '북부여': 'North Buyeo', '북옥저': 'North Okjeo', '동옥저': 'East Okjeo',
  '동부여 진영': 'East Buyeo Camp', // 「진영」이 땅 이름인 곳(김해 진영)도 있어 이 고을만
  '왜인': 'Wa', // 글은 모두 the Wa
  '대무신왕': 'King Daemusin',
}

type Syl = { i: number; m: number; f: number } | null
const split = (ch: string): Syl => {
  const c = ch.charCodeAt(0) - 0xac00
  if (c < 0 || c > 11171) return null
  return { i: Math.floor(c / 588), m: Math.floor((c % 588) / 28), f: c % 28 }
}

/** 한 낱말(띄어쓰기 없는 한글 덩어리)을 로마자로 */
function word(w: string): string {
  const s = [...w].map(split)
  let out = ''
  for (let k = 0; k < s.length; k++) {
    const cur = s[k]
    if (cur === null || cur === undefined) { out += [...w][k]; continue }
    const prev = k > 0 ? s[k - 1] : null
    // 첫소리 — 앞 받침과 만나 바뀌는 것
    let ini = INI[cur.i]!
    if (prev) {
      const pf = prev.f
      const pEnd = FIN_END[pf]!
      if (cur.i === 11) ini = '' // 앞 받침이 넘어왔다(아래에서 붙임)
      else if (cur.i === 5) { // ㄹ
        if (pEnd === 'n' || pEnd === 'l') ini = 'l'
        else if (pEnd !== '') ini = 'n'
      } else if (cur.i === 2 && pEnd === 'l') ini = 'l' // ㄹ+ㄴ → ll
      else if (pf === 27 && (cur.i === 0 || cur.i === 3 || cur.i === 12)) ini = cur.i === 0 ? 'k' : cur.i === 3 ? 't' : 'ch' // ㅎ+ㄱㄷㅈ
    }
    // 앞 글자의 받침 — 다음 글자 첫소리에 따라
    if (prev && prev.f !== 0) {
      const pf = prev.f
      const pEnd = FIN_END[pf]!
      let fin = pEnd
      if (cur.i === 11) fin = FIN_LINK[pf]!
      else if (cur.i === 2 || cur.i === 6 || (cur.i === 5 && pEnd !== 'n' && pEnd !== 'l')) { // 비음화
        fin = pEnd === 'k' ? 'ng' : pEnd === 't' ? 'n' : pEnd === 'p' ? 'm' : pEnd
      } else if (cur.i === 5 && pEnd === 'n') fin = 'l' // 신라 Silla
      else if (pf === 27) fin = ''
      out += fin
    }
    out += ini + MED[cur.m]!
    if (k === s.length - 1 && cur.f !== 0) out += FIN_END[cur.f]!
  }
  return out
}

const cap = (x: string): string => (x === '' ? x : x[0]!.toUpperCase() + x.slice(1))

/** 이름 하나를 로마자로 — 띄어쓰기마다 첫 글자를 크게 · 한글이 없는 글은 그대로 */
export function romanize(name: string): string {
  const o = OVERRIDE[name] ?? PLACE_EN[name]
  if (o !== undefined) return o
  if (!/[가-힣]/.test(name)) return name
  let n = name
  if (n.length >= 2 && n.endsWith('국')) n = n.slice(0, -1)
  return n.replace(/[가-힣]+/g, (w) => WORDS[w] ?? cap(OVERRIDE[w] ?? word(w)))
}

/** 화면에 그릴 이름 — 영어 화면이면 로마자, 한국어 화면이면 그대로 */
export function rn(name: string): string {
  return lang() === 'en' ? romanize(name) : name
}

/** 이름 속 흔한 낱말 — 고을 이름의 꼬리(위례 도읍 → Wirye Capital) */
const WORDS: Readonly<Record<string, string>> = {
  '도읍': 'Capital', '마을': 'Village', '옛터': 'Old Capital', '소도': 'Sodo', '나루': 'Ferry', '포구': 'Harbor', '큰나무': 'Great Tree',
  '읍락': 'Town', '산성': 'Fortress', '철광': 'Iron Mine',
  '촌장': 'Elder', '우두머리': 'Chief', '산지기': 'Ranger', '뱃사람': 'Sailor', '궁수': 'Archer', '사냥꾼': 'Hunter',
  '빈땅': 'Wilds', '들': 'Field', '지기': 'Keeper', '진왕': 'Jin King', '왕': 'King', '대왕': 'Great King', '왕자': 'Prince', '공주': 'Princess', '장수': 'General', '군장': 'Chieftain',
}

/** 판에 나오는 이름 — 화면이 esc() 로 넣을 때 이 이름이면 로마자로 (그 밖의 한글 글은 건드리지 않는다) */
const NAMES = new Set<string>()
const seen = new WeakSet<object>()

export function learnNames(names: Iterable<string | undefined | null>): void {
  for (const n of names) if (typeof n === 'string' && n !== '' && /[가-힣]/.test(n)) NAMES.add(n)
}

type Named = Readonly<Record<string, { readonly name?: string; readonly old?: string } | undefined>>
/** 판 하나의 나라 · 고을 · 장수 이름을 익힌다 (같은 판은 한 번) */
export function learnRealmNames(r: { readonly factions: Named; readonly heroes: Named; readonly nodes: Named }): void {
  if (seen.has(r)) return
  seen.add(r)
  for (const t of [r.factions, r.nodes]) for (const x of Object.values(t)) if (x?.name !== undefined) learnNames([x.name, x.old, x.name.replace('도읍', '옛터')]) // 도읍은 빼앗기면 「옛터」가 된다 — 그 이름도 미리 (season.ts ruinName)
  // 장수는 「칭호 이름」 — 칭호와 이름을 따로 그리는 곳(heroview.nameHtml)이 있어 낱말마다도
  for (const x of Object.values(r.heroes)) if (x?.name !== undefined) learnNames([x.name, ...x.name.split(' ')])
}

/** 익힌 이름인가 */
export const isName = (s: string): boolean => NAMES.has(s)

/** esc() 앞에 — 영어 화면에서 익힌 이름이면 로마자, 아니면 그대로 (한국어 화면은 늘 그대로) */
export function nm(s: string): string {
  return lang() === 'en' && NAMES.has(s) ? romanize(s) : s
}
