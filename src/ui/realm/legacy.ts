/**
 * 동행 화면 (src/realm/legacy.ts 의 셈 · VISION §5-4 · PLAY §5).
 *
 *   판 고르기(이야기 장 · 자유 판 나라 자세히) — 영웅전에서 거느려 본 장수 가운데 데려갈 이를 고른다.
 *   새 판을 열 때 — 고른 이를 처음 몸 + 판 밖 단련으로 들인다 (realm-main.fresh · drill.drillRealm). 고름은 판을 넘어 남는다.
 * 고른 것은 이 기기에만 (판 저장·영웅전처럼). 옛 끝 화면 고름(hanbal.realm.retain)은 처음 한 번 읽어 이어 쓴다.
 */
import { retainMaxOf, snapshot } from '../../realm/legacy.ts'
import type { Hero, RegionId } from '../../realm/types.ts'
import { t as tr } from '../../i18n/index.ts'
import { ringHtml, type RingOpts } from './hero-ring.ts'

const KEY = 'hanbal.realm.retain'

interface Rec {
  /** 고른 판의 시드 — 같은 판이면 고친다, 다른 판이면 새로 */
  seed: number
  from: { region: RegionId; nation: string }
  pick: Hero[]
  /** 자세히 화면에서 끈 이 */
  off: string[]
}

function load(): Rec | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Rec> | null
    if (v === null || typeof v.seed !== 'number' || !Array.isArray(v.pick) || v.from === undefined) return null
    return { seed: v.seed, from: v.from, pick: v.pick.filter((h) => typeof h?.id === 'string'), off: Array.isArray(v.off) ? v.off : [] }
  } catch {
    return null
  }
}

/**
 * 동행 — 영웅전에서 고른다 (형 10-25: "캠페인에서 장수 데려갈 때도 지난 판에서 데려가는 게 아니라 영웅전에서 데려가는 거 아님?").
 * 영웅전에 「거느림」으로 오른 장수(우리 장수로 부린 적이 있다) 가운데 난세 단계가 허락하는 만큼 — 이야기 장이든 자유 판이든 판을 열 때 고른다.
 * 고른 것은 판을 넘어 남는다 (다음 판에 다시 고르지 않아도 된다). 몸은 처음 나올 때의 몸 + 단련터에서 올린 단련이다 (legacy.bringRetainers → drill.drillRealm)
 */
const BRING = 'hanbal.realm.bring'

export function loadBring(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(BRING) ?? 'null') as unknown
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
  } catch { /* 깨졌으면 아래 옛 고름으로 */ }
  // 옛 고름(끝 화면에서 고른 셋)이 있으면 그 사람들로 시작한다
  const old = load()
  return old !== null ? old.pick.filter((h) => !old.off.includes(h.id)).map((h) => h.id) : []
}

function saveBring(ids: readonly string[]): void {
  try { localStorage.setItem(BRING, JSON.stringify(ids)) } catch { /* 저장 못 하는 곳 */ }
}

/** 하나를 넣거나 뺀다 — 이미 다 찼으면 넣지 않는다 */
export function toggleBring(id: string, max: number): void {
  const ids = loadBring()
  if (ids.includes(id)) saveBring(ids.filter((x) => x !== id))
  else if (ids.length < max) saveBring([...ids, id])
}

/** 「혼자 간다」 — 고름을 비운다 (다음 판에 다시 고른다) */
export function clearBring(): void {
  saveBring([])
}

/** 새 판을 열 때 — 고른 이의 처음 몸. 배우는 판이면 아무도 (몸은 영웅전 명부에서) */
export function takeRetainers(region: RegionId, tier: number, bodyOf: (id: string) => Hero | undefined): Hero[] {
  if (region === 'tutorial') return []
  return loadBring().slice(0, retainMaxOf(tier)).map((id) => bodyOf(id)).filter((h): h is Hero => h !== undefined).map(snapshot)
}

/**
 * 판 고르기의 「데려갈 장수」 — 영웅전에서 거느려 본 장수들을 얼굴 링으로 (58-A · hero-ring.ts). o.max 는 고른 난세 단계의 동행 수.
 * 링의 장수 칸(단련 몸 · 각성 모습 · 출신)은 app.ts 가 만들어 넘기고, 고름은 toggleBring 으로만 바뀐다.
 */
export function bringHtml(o: RingOpts): string {
  const head = `<div class="retain carry"><h4>${tr('lc.title')} <small>0/${o.max}</small></h4>`
  if (o.max === 0) return head + `<p class="mute">${tr('lc.alone')}</p></div>`
  if (o.heroes.length === 0) return head + `<p class="mute">${tr('lc.empty')}</p></div>`
  return ringHtml(o)
}

export const LEGACY_CSS = `
.ap .retain { text-align: left; margin: 10px 0 4px; } .ap .retain h4 { margin: 4px 0 2px; color: var(--gold); } .ap .retain h4 small { color: var(--mute); font-weight: 400; }
.ap .retain .rtl { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.ap .retain .rtc { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 78px; padding: 6px 2px 5px; border-radius: 12px; border: 1.5px solid var(--line);
  background: #1f1710; color: var(--ink); font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .retain .rtc img, .ap .retain .rtc .nof { width: 50px; height: 50px; border-radius: 50%; object-fit: cover; object-position: top; background: #17110c; }
.ap .retain .rtc b { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ap .retain .rtc .ttl { font-size: 9.5px; }
.ap .retain .rtc i { font-style: normal; font-size: 10.5px; color: var(--mute); }
.ap .retain .rtc.on { opacity: 1; border-color: #f0c860; border-width: 2px; background: linear-gradient(#3a301a, #1f1710); box-shadow: 0 0 12px #e0b86099; } .ap .retain .rtc.on i { color: #f0c860; }
/* 고르기 전에는 다 제 밝기 · 고른 이만 금테로 돋보인다 · 자리가 다 차면 남은 이만 흐려진다 (형 10-27: "너무 어두우니까 기본으로") */
.ap .retain .rtc.full { cursor: var(--cur-def, default); opacity: .4; }
.ap .retain .rtc .dlv { align-self: center; font-size: 10.5px; padding: 0 6px; } .ap .retain .rtc .rtst { font-size: 9.5px; color: #e8d8a8; letter-spacing: -.2px; white-space: nowrap; }
.ap .front .retain.carry { margin: 8px 0 14px; }
/* 판을 열기 전 「데려갈 장수」 팝업 */
.ap .bringov { position: absolute; inset: 0; z-index: 92; display: flex; align-items: center; justify-content: center; padding: 16px; background: #000b; }
.ap .bringov .bringbox { position: relative; width: min(560px, 100%); max-height: 90%; overflow-y: auto; padding: 16px 16px 14px; border-radius: 16px; border: 1px solid #c9a45a; background: #1f1710f8; box-shadow: 0 10px 40px #000c; }
.ap .bringov .retain { margin: 0; } .ap .bringov .retain h4 { font-size: 18px; } .ap .bringov .retain .rtl { justify-content: center; }
.ap .bringov .retain .rtc { width: 92px; } .ap .bringov .retain .rtc img, .ap .bringov .retain .rtc .nof { width: 64px; height: 64px; }
.ap .bringov .bx { position: absolute; right: 4px; top: 2px; min-width: 40px; min-height: 40px; border: 0; background: none; color: #cbbf9f; font-size: 18px; cursor: var(--cur-ptr, pointer); }
/* 고를 것을 다 갖추면 완료 단추는 화면 아래에 붙박이로 크게 (형 10-27: "혼자 간다 · 이대로 떠난다가 하단 고정으로") */ .ap .bringov .bringbox { max-height: calc(100% - 96px); margin-bottom: 80px; } .ap .bringov .bringgo { position: fixed; left: 0; right: 0; bottom: 0; z-index: 93; display: flex; gap: 10px; justify-content: center; padding: 22px 16px calc(12px + env(safe-area-inset-bottom)); background: linear-gradient(#0d0a0700, #0d0a07f0 34%); } .ap .bringov .bringgo .btn { flex: 0 1 260px; justify-content: center; padding: 14px 16px; font-size: 18px; } .ap .bringov .bringgo .btn.pri { flex-basis: 320px; }
.ap .tierp { display: flex; flex-direction: column; gap: 4px; margin: 6px 0 10px; } .ap .tierp > b { color: #f0a070; } .ap .tierp b { color: #f0a070; }
/* 세기 — 한 줄에 한 단계, 위에서 아래로 촌장 → 천손 (형 11-02: "1열 n행") · 이름 · 한 줄 풀이 · 데려갈 수 */
.ap .tierp .tlist { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 6px; }
.ap .tierp .texplain { display: flex; align-items: center; min-height: 32px; margin: 4px 0 0; color: #d8cdb6; font-size: 12px; line-height: 1.3; }
@media (orientation: portrait) { .ap .tierp .tlist { grid-template-columns: repeat(2,minmax(0,1fr)); } }
.ap .tierp .trow { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; text-align: left; min-height: 52px; padding: 5px 7px; border-radius: 7px; border: 1.5px solid #4a3f30; background: #1e1913; color: #d8cdb6; font: inherit; cursor: var(--cur-ptr, pointer); }
.ap .tierp .trow b { font-size: 15px; line-height: 1.2; color: #f0d9a8; }
.ap .tierp .trow b span { display: block; font-size: 10px; line-height: 1.15; font-weight: 500; color: #cfb995; word-break: keep-all; }
.ap .tierp .trow small { font-size: 11px; line-height: 1.25; color: #b5a88e; }
.ap .tierp .trow.on { border-color: #ffd27a; background: #3a2c14; box-shadow: 0 0 0 1px #ffd27a, 0 0 12px #ffd27a44; } .ap .tierp .trow.on b { color: #ffd27a; }
.ap .tierp .trow.apex:not(.locked) b { color: #ffb08a; } .ap .tierp .trow.locked { opacity: .5; cursor: var(--cur-def, default); }
.ap .tierup { text-align: center; color: #f0a070; margin: 8px 0; } .ap .tierc { display: inline-block; white-space: nowrap; margin-left: 6px; padding: 0 7px; border-radius: 9px; border: 1px solid #a0603a; color: #f0a070; font-size: 12px; }
.ap .front .bmeta.tierw { color: #f0a070; }
.ap .cardc { display: flex; gap: 10px; margin: 8px 0; padding: 10px; border-radius: 14px; border: 1px solid #6a5a3a; background: #201c16; text-align: left; flex-wrap: wrap; }
.ap .cardc.bad { border-color: #7a4a3a; background: #221816; }
.ap .cardc .cimg { width: min(180px, 100%); aspect-ratio: 3 / 2; object-fit: cover; border-radius: 10px; flex: none; }
/* 남녀 다툼 그림은 사내가 왼쪽 — 먼저 나선 이({a})가 여인이면 좌우를 뒤집는다 (card-lines.quarrelArt) */
.ap .cardc .cimg.flip { transform: scaleX(-1); }
/* 쫓겨 온 사람 — 받기 전에 얼굴·이름·특성 */
.ap .cardc .cguest { display: flex; align-items: center; gap: 8px; margin: 4px 0 2px; } .ap .cardc .cguest > span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ap .cardc .cguest .cheart { color: #e8708a; font-size: 18px; }
.ap .cardc .cguest > b { min-width: 0; word-break: keep-all; line-height: 1.25; }
.ap .cardc .cguest .cof { width: 56px; height: 56px; flex: none; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #8a7040; }
.ap .cardc .cb { flex: 1 1 280px; min-width: 0; display: flex; flex-direction: column; gap: 4px; } .ap .cardc .cb > b { color: var(--gold); display: flex; align-items: center; gap: 6px; }
.ap .cardc .cic { width: 24px; height: 24px; filter: drop-shadow(0 0 1px #f3dfaecc); } .ap .cardc p { margin: 0; font-size: 13.5px; }
/* 고를 것은 한 줄에 나란히 (형 10-25: "1열 n행 말고 1행 n열") */
.ap .cardc .copts { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
/* 장수 쪽을 고르는 답 — 얼굴이 곁에 */
.ap .cardc .copt.hasf { gap: 6px; }
.ap .cardc .copt .cof { width: 44px; height: 44px; flex: none; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #8a7040; }
.ap .cardc .copt.on .cof { border-color: var(--gold); }
.ap .cardc .copt .cofi { border: 0; border-radius: 0; object-fit: contain; width: 40px; height: 40px; filter: drop-shadow(0 2px 3px #000a); }
.ap .cardc .copt .cot { display: flex; flex-direction: column; gap: 1px; font-size: inherit; color: inherit; min-width: 0; }
.ap .cardc .copt { display: flex; flex-direction: column; gap: 4px; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--ink); font: inherit; text-align: center; align-items: center; justify-content: flex-start; cursor: var(--cur-ptr, pointer); } .ap .cardc .copt .cot { align-items: center; } .ap .cardc .copt:disabled { opacity: .55; cursor: var(--cur-def, default); }
.ap .cardc .copt.on { border-color: var(--gold); background: #2c2618; } .ap .cardc .copt span { font-size: 12.5px; color: #cfc6b4; } .ap .cardc .copt i { font-style: normal; font-size: 11px; color: var(--mute); }
/* 답마다 얻고 잃는 것 — 아이콘·숫자 칩 · 굴리는 답이면 % 와 「이루면 · 어긋나면」 (형 10-25 · ODDS 원칙 3) */
.ap .cardc .copt .cfx { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 3px; }
.ap .cardc .copt .cfx .cost, .ap .cardc .copt .cfx .gain { margin-left: 0; }
.ap .cardc .copt .cfx small { font-size: 11px; color: var(--mute); margin-right: 2px; } .ap .cardc .copt .cfx .cnone .gz, .ap .cnone .gz { display: inline-flex; align-items: center; gap: 1px; padding: 0 6px 0 3px; border-radius: 999px; background: #2a2a2ad0; border: 1px solid #8a8a8a99; color: #e8e2d4; font-size: 12.5px; font-weight: 700; line-height: 1.5; }
.ap .cnone .gz .cgi { width: 16px; height: 16px; object-fit: contain; opacity: .8; }
.ap .cardc .copt .cg i { font-size: 9px; color: #ff6a4a; } .ap .cardc .copt .gg i { font-size: 9px; color: #5aff8a; }
.ap .cardc .copt .feel { color: #fff; font-size: 12.5px; }
.ap .prologue .carried { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 15px; animation-delay: .9s; }
.ap .prologue .carried img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; object-position: top; border: 2px solid #2a1d10; }
`
