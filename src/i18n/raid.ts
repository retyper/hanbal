/**
 * 열전 · 겨루기 · 전장의 그리는 쪽 글 옮기기 (12-01 예고편 화면 · docs/realm/I18N.md 「12-01 예고편 화면」).
 * 판 규칙(haebi.ts · giant.ts · params.ts)이 쥔 한국어 이름·알림은 그대로 두고, 영어 화면에서 그릴 때만 바꾼다.
 * 한국어 화면에서는 늘 받은 글 그대로를 돌려준다(글자 하나 바뀌지 않는다).
 */
import { lang } from './lang.ts'
import { romanize } from './roman.ts'
import { RAID_EN, RAID_MSG_EN } from './raid-en.ts'

/** 표에 있는 열전 글(무기·능력·조합·스테이지·두목 이름 · 설명)이면 영어로 · 없으면 그대로 */
export function rk(ko: string): string {
  if (lang() !== 'en') return ko
  return RAID_EN[ko] ?? ko
}

/** 판이 만든 알림 한 줄 — 틀(RAID_MSG_EN)에 맞추고 안의 이름은 rk/로마자로 · 없는 틀은 표 그대로(rk) */
export function rmsg(ko: string): string {
  if (lang() !== 'en' || ko === '') return ko
  const direct = RAID_EN[ko]
  if (direct !== undefined) return direct
  for (const [re, en] of RAID_MSG_EN) {
    const m = re.exec(ko)
    if (m === null) continue
    // 안의 값은 이름(조합·칸·두목·장수) — 표에 없고 한글이면 로마자
    return en.replace(/\$(\d)/g, (_, i: string) => { const r = rmsg(m[Number(i)] ?? ''); return /[가-힣]/.test(r) ? romanize(r) : r })
  }
  return ko
}

/** 사람 이름(장수) — 영어 화면이면 로마자 (판에서 익히지 않은 이름도 · 열전·겨루기는 이름 하나만 다룬다) */
export function pn(name: string): string {
  return lang() === 'en' && /[가-힣]/.test(name) ? romanize(name) : name
}
