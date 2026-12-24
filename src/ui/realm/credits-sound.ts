/**
 * 소리 출처 줄 — public/realm/sfx/CREDITS.txt(작업 장부)에서 화면에 실을 것만 뽑는다: 제목 · 저작자 · 이용허락 · 원본 주소.
 * 파일 이름과 안쪽 메모(자른 길이 · 고른 날 · 이어 붙임)는 싣지 않는다. 같은 원본을 여러 소리에 썼으면 한 줄로 묶는다.
 * 다른 소리에서 만든 줄(「위 … 를 자름」)은 그 원본 줄이 이미 있으니 뺀다. 출처를 아직 못 적은 소리는 unknown 으로 세기만 한다.
 * 영어 화면은 제목을 로마자로, 기관은 공식 영어 이름으로. 출처와 이용허락 유형은 공공누리·CC BY 의 이용 조건이라 빠뜨리지 않는다(시험 credits-sound).
 */
import { lang } from '../../i18n/lang.ts'
import { romanize } from '../../i18n/roman.ts'

export type SoundSource = 'gugak' | 'gongu' | 'free' | 'soundbible' | 'pixabay' | 'gemini' | 'unknown'
export interface SoundCredit {
  readonly source: SoundSource
  readonly title: string
  readonly who: string
  /** kogl1 은 공공누리 제1유형 — 화면이 말로 바꾼다 */
  readonly license: 'kogl1' | 'CC BY' | 'CC BY 3.0' | 'CC BY 4.0' | 'CC0' | 'Pixabay' | ''
  readonly url: string
}

const plain = (s: string): string => s.replace(/\.(wav|mp3|ogg|flac|aiff?)$/i, '').replaceAll('_', ' ').replace(/\s+/g, ' ').trim()
const FILE = /^\S+\.(?:ogg|mp3|wav)(?:\s+·\s+\S+\.(?:ogg|mp3|wav))*\s+(.+)$/
const QUOTED = /「([^」]+)」|"([^"]+)"|“([^”]+)”/g
const URL_RE = /https?:\/\/[^\s)]+/

function licenseOf(d: string): SoundCredit['license'] {
  if (/공공누리/.test(d)) return 'kogl1'
  const by = /CC BY(?: ([34])\.0)?/.exec(d)
  if (by !== null) return by[1] === '3' ? 'CC BY 3.0' : by[1] === '4' ? 'CC BY 4.0' : 'CC BY'
  if (/CC0/.test(d)) return 'CC0'
  return ''
}

function parseLine(d: string): SoundCredit | null {
  if (/^위 |^돌격 = |^열전 전용 편집|^본편 말 소리/.test(d)) return null
  const url = URL_RE.exec(d)?.[0] ?? ''
  const quoted = [...d.matchAll(QUOTED)].map((m) => (m[1] ?? m[2] ?? m[3])!.trim())
  if (/^Google Gemini/.test(d)) return { source: 'gemini', title: quoted[0] ?? '', who: '', license: '', url: '' }
  if (/^형/.test(d)) {
    const px = /^형 · (\S+) 「([^」]+)」 \(Pixabay \d+/.exec(d)
    return px !== null ? { source: 'pixabay', title: px[2]!, who: px[1]!, license: 'Pixabay', url: '' } : { source: 'unknown', title: '', who: '', license: '', url: '' }
  }
  if (/^Pixabay · /.test(d)) {
    const p = d.split(' · ')
    const at = p.findIndex((x, i) => i > 1 && /^[A-Za-z_]+$/.test(x))
    return { source: 'pixabay', title: p[1]!.replace(/\s*\([\d·]+\)$/, ''), who: at > 0 ? p[at]! : '', license: 'Pixabay', url: '' }
  }
  if (/^국립국악원/.test(d)) {
    const main = d.split(' · 국립국악원 · ')[0]!
    return { source: 'gugak', title: [...main.matchAll(QUOTED)].map((m) => m[1]!).join(' · '), who: '국립국악원', license: licenseOf(d), url }
  }
  if (/^Kenney/.test(d)) return { source: 'free', title: quoted[0] ?? '', who: 'Kenney', license: licenseOf(d), url }
  const source: SoundSource = /^공유마당|gongu\.copyright/.test(d) ? 'gongu' : /soundbible/.test(d) ? 'soundbible' : 'free'
  // 앞에서부터 저작자까지 — 이용허락 조각 앞에서 끊고, 출처·번호·주소 조각은 뺀다. 따옴표 속의 「·」에 갈리지 않게 먼저 가린다
  const segs = d.replace(QUOTED, (q) => q.replaceAll(' · ', '\u0001')).split(' · ').map((x) => x.replaceAll('\u0001', ' · ').trim())
  const end = segs.findIndex((x) => /^(CC|공공누리)/.test(x))
  const head = segs.slice(0, end < 0 ? segs.length : end).filter((x, i) => !(i === 0 && /^(공유마당|Freesound|OpenGameArt)$/.test(x)) && !/^ID \d+|^https?:/.test(x))
  const tAt = head.findIndex((x) => /[「"“]/.test(x))
  const title = quoted.length > 0 && tAt >= 0 ? [...head.join(' · ').matchAll(QUOTED)].map((m) => (m[1] ?? m[2] ?? m[3])!.trim()).join(' + ') : head[0] ?? ''
  const who = (tAt >= 0 ? head.filter((x) => !/[「"“]/.test(x)) : head.slice(1)).join(', ') || (source === 'gongu' ? '공유마당' : '') // 장부에 사람 이름이 없는 공유마당 소리
  return { source, title: title.replace(/ (?:한|두|세|네) 번 겹침$| \+ war horn\(Freesound.*$/, ''), who, license: end < 0 ? licenseOf(d) : licenseOf(segs[end]!), url }
}

/** 장부 → 실을 줄들. unknown 은 출처를 아직 못 적은 소리의 수 */
export function parseSoundCredits(txt: string): { rows: SoundCredit[]; unknown: number } {
  const rows = new Map<string, SoundCredit>()
  let unknown = 0
  for (const l of txt.split('\n')) {
    const m = FILE.exec(l.trim())
    if (m === null) continue
    const c = parseLine(m[1]!)
    if (c === null) continue
    if (c.source === 'unknown') { unknown++; continue }
    if (c.source === 'gemini' && c.title === '') continue // 제목 없는 곡은 묶음 머리말이 말한다
    const key = `${c.source}|${plain(c.title).toLowerCase()}|${c.who}|${c.license}`
    if (!rows.has(key)) rows.set(key, c)
  }
  return { rows: [...rows.values()], unknown }
}

/** 기관·사람의 영어 이름 */
const WHO_EN: Readonly<Record<string, string>> = {
  '국립국악원': 'National Gugak Center',
  '한국저작권위원회': 'Korea Copyright Commission',
  '(재)전주정보문화산업진흥원': 'Jeonju Information & Culture Industry Promotion Agency',
  '주식회사 아이티앤': 'Aitien Co., Ltd.',
  '공유마당': 'Gongu Madang',
  '김용배': 'Kim Yongbae',
  '유종수': 'Yu Jongsu',
}

/** 화면에 적을 제목 — 파일 확장자와 밑줄을 다듬고, 영어면 로마자로 */
export function creditTitle(title: string): string {
  const s = plain(title)
  if (lang() !== 'en') return s
  return s.replaceAll('국악 효과음', 'Gugak Sound Effect').replaceAll('국악 BGM', 'Gugak BGM').replace(/[가-힣]+/g, (w) => romanize(w))
}
export function creditWho(who: string): string {
  return lang() === 'en' ? who.split(', ').map((x) => WHO_EN[x] ?? x.replace(/[가-힣]+/g, (w) => romanize(w))).join(', ') : who
}
