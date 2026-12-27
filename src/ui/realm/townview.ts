/**
 * 마을 안 (docs/realm/TOWN.md) — 고을 일터를 눈으로 보이는 마을로.
 * 형 11-05: "배경은 빈 터 · 구역마다 1·2·3단계 에셋 · 스타크래프트 구도 · 목책과 해자 · 제작 시작하면 일꾼들은 망치질".
 * 형 11-08: "마을 안 컨텐츠가 허접하고 폰에서 UI 가 초보적 · 슬라이드 최대한 없게" → TOWN.md 「11-08 폰 UX 다시」.
 *
 * 세로 폰 한 화면에 넷이 붙박이로 선다 — 아무것도 구르지 않는다:
 *   ① 위 띠: 고을 이름 · 집 · 일손 · 터 (그림표+숫자 · 꾹 누르면 뜻)
 *   ② 판(.tvstage): 비스듬히 내려다본 빈 마을 터 그림 한 장(town/ground-*.png · 1376×768)을 폭에 꽉 차게(양옆 풀밭을 잘라) · 터 넷(LOTS)마다
 *      선 일터의 단 그림(town/work-<일터>-<단>.png) · 짓는 터엔 비계(town/build.png)와 망치질꾼과 얇은 진행 막대 · 고른 터엔 금빛 고리 ·
 *      가구 수만큼 사람이 광장과 길을 오간다 (유민 걷기 띠). 터를 누르면 고르기(data-act=town-lot).
 *   ③ 아래 칸(.tvdock): 고른 터 하나의 큰 그림 — 올리면 「지금 → 다음 단」, 빈 터면 그림표 타일(이 땅에 맞는 일터 · 잠긴 건 🔒 · 누르면 까닭),
 *      짓는 중이면 비계와 진행 막대.
 *   ④ 맨 아래 큰 단추 하나(.tvbar · data-act=work): 「짓기 시작 ▼값 ⏳달」 · 고르면 금빛 눌린 채 ✓ · 다시 누르면 거둠 · 못 하면 눌렀을 때 까닭.
 * 넓은 가로 화면에선 ③④ 가 오른쪽 기둥으로.
 *
 * 판을 읽기만 한다 (절대 규칙 2) — 판을 바꾸는 손은 app 의 「work」 명령 하나뿐. 사람은 townfolk.ts 가 따로 쥔 층이다(판 글을 다시 깔아도 자리·걸음이 이어진다 · 형 12-24).
 * 폰 그래픽 한도 (메모리 mobile-gpu-layer-limit): 넓은 칸에 transform·filter 애니 금지 · 부드러운 linear-gradient 금지 —
 * 움직이는 건 작은 사람 칸·작은 도장뿐이고, 밝아지기는 opacity 로.
 */
import { homesN } from '../../i18n/heads.ts'
import { P } from '../../tune/params.ts'
import { t as tr } from '../../i18n/index.ts'
import { BUILDER_ANIM, VILLAGER_ANIM } from '../../realm/data/art.ts'
import type { PalaceAppearance } from './settlement-growth.ts'
import { goodsInk } from './goodsink.ts'

/** 터 넷 — 가운데 x · 터 아랫단 y · 폭 (그림 비율) · 차례: 왼위 · 오른위 · 왼아래 · 오른아래. 11-08 바탕을 울타리 친 빈 마을(town/ground-field.png)로 바꾸며 광장의 빈 땅에 맞춰 다시 잼 · 터는 바탕에 그려져 있지 않고 town/lot.png 를 터마다 얹는다 (형 11-08: "만들지 못하는 공간들에 구역이 또 있고 성의 없어 보인다") */
const LOTS: ReadonlyArray<{ readonly x: number; readonly y: number; readonly w: number }> = [
  { x: 525 / 1376, y: 358 / 768, w: 300 / 1376 },
  { x: 850 / 1376, y: 358 / 768, w: 300 / 1376 },
  { x: 470 / 1376, y: 565 / 768, w: 340 / 1376 },
  { x: 890 / 1376, y: 565 / 768, w: 340 / 1376 },
]

/** 빈 터에 지을 수 있는 일터 하나 (이 땅에 맞는 것 · 잠긴 것도 까닭과 함께) */
export interface TownOption {
  readonly what: string
  readonly name: string
  /** 일터 그림표 (public/realm/icon) */
  readonly icon: string
  /** 1단 그림 (없으면 null) */
  readonly sprite: string | null
  /** 값 칩 HTML (app.costHtml) */
  readonly cost: string
  /** 1단 효과 숫자 (works.workEffect) */
  readonly eff: string
  readonly does: string
  /** 못 고르는 까닭 — 되면 null */
  readonly why: string | null
  /** 이번 달 이것으로 고름 (다음 달 선다) */
  readonly on: boolean
  /** 보태는 이기는 길 — 그림표와 이름 (자유 판만 · 없으면 null) */
  readonly path?: { readonly icon: string; readonly name: string; /** 내 길(가7)이면 금빛 */ readonly mine?: boolean } | null
  /** 이 건물이 여는 병종 — 그림표와 이름 (economy.unitsOpenedBy · 형 12-23 「건물 지을 때 거기서 다른 유닛 뽑듯이」) */
  readonly opens?: readonly TownOpens[]
}
/** 건물이 여는 병종 하나 — 그림표(public/realm/icon 아래)와 이름 */
export interface TownOpens { readonly icon: string; readonly name: string; /** 몇 단부터 여나 */ readonly at: number }
/** 여는 병종 그림표들 — 칸 안에 작게 */
const opensIcons = (art: string, o: readonly TownOpens[] | undefined): string => (o ?? []).map((u) => ic(art, u.icon, 'tvpi')).join('')
/** 여는 병종 한 줄 — 「▶ 그림 투석기를 뽑는다」 */
const opensLine = (art: string, o: readonly TownOpens[] | undefined): string => (o ?? []).map((u) => ` <span class="tvpathl">${ic(art, u.icon, 'tvpi')}${esc(u.at > 1 ? tr('town.opensAt', { unit: u.name, n: u.at }) : tr('town.opens', { unit: u.name }))}</span> ·`).join('')

/** 터 하나에 무엇이 서 있나 */
export type TownSlot =
  | {
      readonly k: 'work'; readonly what: string; readonly name: string; readonly icon: string; readonly sprite: string | null; readonly lv: number; readonly max: number; readonly does: string
      /** 이 건물이 여는 병종 (TownOption.opens 와 같다) */
      readonly opens?: readonly TownOpens[]
      /** 지금 단 효과 숫자 (works.workEffect) */
      readonly eff: string
      /** 다음 단 (다 올렸으면 null) */
      readonly next: { readonly sprite: string | null; readonly cost: string; readonly when: string; readonly gain: string; /** 다음 단이 새로 여는 병종 */ readonly opens: readonly TownOpens[]; readonly why: string | null; readonly on: boolean } | null
      /** 지금 이 터를 올리는 중 */
      readonly going: { readonly left: string; readonly prog: number } | null
      /** 꾹 누르면 — 숫자 */
      readonly tip: string
    }
  | { readonly k: 'going'; readonly what: string; readonly name: string; readonly icon: string; readonly left: string; readonly prog: number; readonly tip: string; /** 곡식으로 서두르기 (가9) — 없으면 단추 없음 */ readonly rush?: { readonly label: string; readonly note?: string | undefined; readonly why: string | null; readonly on: boolean } | null }
  | { readonly k: 'empty'; readonly options: readonly TownOption[]; readonly when: string; readonly tip: string }
  | {
      readonly k: 'locked'; readonly why: string
      /** 터 닦기 — 맨 앞 잠긴 터에만 (없으면 null) · 닦는 중이면 going */
      readonly clear: { readonly cost: string; readonly when: string; readonly why: string | null; readonly on: boolean } | null
      readonly going: { readonly left: string; readonly prog: number } | null
    }

export interface TownViewIn {
  readonly id: string
  readonly name: string
  readonly hh: number
  /** 바탕 그림 경로 (art 기준) */
  readonly bg: string
  readonly art: string
  readonly slots: readonly TownSlot[]
  /** 터마다 그림의 자리 (LOTS 차례 · works.plotsOf) */
  readonly places: readonly number[]
  /** 이 땅의 터 수 (works.lotCap) */
  readonly lots: number
  /** 고른 터와 (빈 터면) 지을 일터 */
  readonly pick: { readonly lot: number; readonly what: string | null }
  /** 처음 여는 그림이면 밝아지며 */
  readonly fresh: boolean
  /** 지금 가진 것 — 이번 달 고른 것을 뺀 몫 (그림표+숫자 HTML · 형 11-09: "지을 때 내 재산이 얼마 있는지 안 보임") */
  readonly stock: string
  /** 지난 달 완공 — 「완공!」 도장 (없으면 null) */
  readonly stamp: { readonly icon: string; readonly name: string } | null
  /** 도읍(궁전) — 있으면 위 띠 밑에 「궁전」 띠가 서고 · on 이면 판 자리에 큰 공사·큰 잔치(html)가 선다 */
  readonly palace?: {
    readonly on: boolean; readonly html: string
    /** 왕좌에 앉힐 군주 — 바탕 지운 초상 img (없으면 빈 글) · 궁 안 그림(palace-in-<단>)의 왕좌 자리에 */
    readonly king?: string
    readonly appearance: PalaceAppearance
    /** 쌓는 중 — 궁궐 그림의 건물 자리에 비계 */
    readonly building: boolean
    /** 앉힐 장수 고르기 상자 (열려 있으면) */
    readonly seatBox: string
  }
}
/** 앞뒤 — 발(아랫단)이 아래일수록 앞에 (터·사람 모두 · 형 11-08: "사람은 무조건 땅보다 위에") */
const zOf = (y: number): number => 10 + Math.round(y * 1000)
export { LOTS as TOWN_LOTS, zOf as townZ }
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
/** 못 누르는 단추 — 누르면 까닭이 뜬다 (app 의 denyPop · aria-disabled + data-why) */
const deny = (why: string | null): string => (why === null ? '' : ` aria-disabled="true" data-why="${esc(why)}"`)
const stars = (lv: number, max: number): string => '★'.repeat(lv) + '☆'.repeat(Math.max(0, max - lv))
const pct = (v: number): string => `${(v * 100).toFixed(2)}%`
const ic = (art: string, name: string, cls = 'tvi'): string => `<img class="${cls}" src="${art}icon/${name}.png" alt="">`
const prog = (p: number): string => `<u class="tvpb"><i style="--p:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%"></i></u>`

/** 마을 안 사람 수 — 집 수로 (params) · 판에 보이는 수가 곧 일손 */
export function townHands(hh: number): number {
  const R = P.realm
  return Math.max(Math.round(R.townWalkMin), Math.min(Math.round(R.townWalkMax), Math.round(hh / Math.max(1, R.townHHPerWalker))))
}

/** 판 위의 터 하나 */
/** 고른 터의 바닥 표지 — 터 모양 그대로 마름모 · 흐르는 금빛 테두리 (네 모서리 꺾쇠가 왔다 갔다 해 거슬렸다 · 형 11-09 뺌) */
const SEL_MARK = '<i class="tvmark"><svg viewBox="0 0 200 100" preserveAspectRatio="none"><polygon points="100,4 196,50 100,96 4,50"/></svg></i>'

/** 터 하나의 그림들을 한 덩어리로 — 고르면 덩어리 테두리를 따라 금빛 윤곽 (이름표는 밖에 둔다) */
function wrapArt(html: string, sel: boolean): string {
  const at = html.indexOf('>') + 1
  const lb = html.indexOf('<b class="tvl"')
  const end = lb >= 0 ? lb : html.lastIndexOf('</button>')
  return html.slice(0, at) + (sel ? SEL_MARK : '') + '<span class="tvart">' + html.slice(at, end) + '</span>' + html.slice(end)
}

function lotHtml(t: TownViewIn, s: TownSlot, i: number, sel: boolean): string {
  return wrapArt(lotInner(t, s, i, sel), sel)
}

function lotInner(t: TownViewIn, s: TownSlot, i: number, sel: boolean): string {
  const L = LOTS[t.places[i]!]!
  // 땅에 깔린 터(논·소금밭·빈 터·잠긴 터)는 늘 사람 밑 — 터의 아랫변으로 z 를 매기면 그 위를 걷는 주민이 땅속으로 들어갔다 (형 11-17)
  const flat = s.k !== 'work' || /work-(paddy|saltpan)/.test(s.sprite ?? '')
  const pos = `left:${pct(L.x)};top:${pct(L.y)};width:${pct(L.w)};z-index:${flat ? 2 : zOf(L.y)}`
  const open = (cls: string, tip: string): string => `<button class="tvlot2 ${cls}${sel ? ' sel' : ''}" data-act="town-lot" data-i="${i}"${tip !== '' ? ` data-tip="${esc(tip)}"` : ''} style="${pos}"><img class="tvlotbg" src="${t.art}town/${/^(locked|going clearing)/.test(cls) ? 'lot-rough' : 'lot'}.png" alt="">`
  if (s.k === 'work') {
    const up = s.going !== null
    const pic = s.sprite !== null ? `<img class="tvsp" src="${s.sprite}" alt="">` : ic(t.art, s.icon, 'tvic')
    const ghost = !up && s.next?.on === true && s.next.sprite !== null ? `<img class="tvsp ghost" src="${s.next.sprite}" alt="">` : ''
    return open(up ? 'going' : s.next?.on === true ? 'plan' : 'work', s.tip) + pic + ghost + (up ? `<img class="tvsc2" src="${t.art}town/build.png" alt="">` : '')
      + `<b class="tvl">${esc(s.name)} <i>${stars(s.lv, s.max)}</i>${up ? ` · ${esc(s.going!.left)}${prog(s.going!.prog)}` : s.next?.on === true ? ` · ${tr('town.fromNext')}` : ''}</b></button>`
  }
  if (s.k === 'going') return open('going', s.tip) + `<img class="tvsp" src="${t.art}town/build.png" alt=""><b class="tvl">${tr('town.lotBuilding', { name: esc(s.name), left: esc(s.left) })}${prog(s.prog)}</b></button>`
  if (s.k === 'empty') {
    const on = s.options.find((o) => o.on)
    if (on !== undefined) {
      const pic = on.sprite !== null ? `<img class="tvsp ghost" src="${on.sprite}" alt="">` : ic(t.art, on.icon, 'tvic ghost')
      return open('plan', s.tip) + pic + `<b class="tvl">${esc(on.name)} · ${tr('town.fromNext')}</b></button>`
    }
    return open('empty', s.tip) + `<b class="tvl">${tr('town.emptyTag')}</b></button>`
  }
  if (s.going !== null) return open('going clearing', s.why) + `<img class="tvsp" src="${t.art}town/build.png" alt=""><b class="tvl">${tr('town.lotClearing', { left: esc(s.going.left) })}${prog(s.going.prog)}</b></button>`
  if (s.clear !== null) return open(`locked canclear${s.clear.on ? ' plan' : ''}`, s.why) + `<b class="tvl">${tr(s.clear.on ? 'town.clearNext' : 'town.clearLot')}</b></button>`
  return open('locked', s.why) + `<b class="tvl">🔒</b></button>`
}

/** 아래 칸 — 고른 터 하나 · 그리고 맨 아래 단추 */
function dockHtml(t: TownViewIn, s: TownSlot | undefined): { dock: string; bar: string } {
  const R = P.realm
  const node = t.id
  const busyWhy = tr('town.busyWhy')
  if (s !== undefined && s.k === 'locked' && s.going !== null) {
    return {
      dock: `<div class="tvfh"><b>${tr('town.clearingHead')}</b><span class="tveff">${tr('town.lotPlus')}</span></div>`
        + `<div class="tvgoing"><img src="${t.art}town/build.png" alt=""><div class="tvprog"><i style="--p:${Math.round(s.going.prog * 100)}%"></i></div><b>${tr('town.leftTime', { left: esc(s.going.left) })}</b></div>`,
      bar: `<button class="tvgo"${deny(busyWhy)}>${tr('town.clearingBar', { left: esc(s.going.left) })}</button>`,
    }
  }
  if (s !== undefined && s.k === 'locked' && s.clear !== null) {
    const c = s.clear
    return {
      dock: `<div class="tvfh"><b>${tr('town.lockedHead')}</b><span class="tveff">${tr('town.lotPlus')}</span></div>`
        + `<div class="tvup one tvclr"><img src="${t.art}town/lot.png" alt=""></div>`
        + `<p class="tvdoes">${tr('town.clearDoes')}</p>`,
      bar: c.on
        ? `<button class="tvgo on" data-act="clear-lot" data-node="${node}">${tr('town.clearOn')}<small>${tr('town.undo')}</small></button>`
        : `<button class="tvgo" data-act="clear-lot" data-node="${node}"${deny(c.why)}>${tr('town.clearGo', { cost: c.cost })}<span class="whenc"><b>⏳${esc(c.when)}</b></span></button>`,
    }
  }
  if (s === undefined || s.k === 'locked') {
    const why = s?.why ?? tr('town.pickLot')
    return {
      dock: `<div class="tvfh"><b>${tr('town.lockedHeadIcon')}</b></div><div class="tvlock"><p>${esc(why)}</p><p class="mute">${tr('town.lotCounts', { a: Math.round(R.workLotCapital), b: Math.round(R.workLotTown), c: Math.round(R.workLotSmall) })}</p></div>`,
      bar: `<button class="tvgo"${deny(why)}>${tr('town.lotUnusable')}</button>`,
    }
  }
  if (s.k === 'going') {
    return {
      dock: `<div class="tvfh">${ic(t.art, s.icon)}<b>${esc(s.name)}</b><span>${tr('town.building')}</span></div>`
        + `<div class="tvgoing"><img src="${t.art}town/build.png" alt=""><div class="tvprog"><i style="--p:${Math.round(s.prog * 100)}%"></i></div><b>${tr('town.leftTime', { left: esc(s.left) })}</b></div>`,
      bar: s.rush ? `<button class="tvgo${s.rush.on ? ' on' : ' pri'}" data-act="town-rush"${deny(s.rush.why)}>${goodsInk(s.rush.label, t.art)}${s.rush.note !== undefined ? `<small>${esc(s.rush.note)}</small>` : ''}</button>`
        : `<button class="tvgo"${deny(busyWhy)}>${tr('town.buildingBar', { name: esc(s.name), left: esc(s.left) })}</button>`,
    }
  }
  if (s.k === 'work') {
    const headOf = (cls = ''): string => `<div class="tvfh${cls}">${ic(t.art, s.icon)}<b>${esc(s.name)}</b><i>${stars(s.lv, s.max)}</i><span class="tveff"><u class="tvefft">▲ ${esc(s.eff)}</u>${opensIcons(t.art, s.opens)}</span></div>`
    const head = headOf()
    if (s.going !== null) {
      return {
        dock: head + `<div class="tvgoing"><img src="${t.art}town/build.png" alt=""><div class="tvprog"><i style="--p:${Math.round(s.going.prog * 100)}%"></i></div><b>${tr('town.toTierLeft', { n: s.lv + 1, left: esc(s.going.left) })}</b></div>`,
        bar: `<button class="tvgo"${deny(busyWhy)}>${tr('town.upgradingBar', { name: esc(s.name), n: s.lv + 1, left: esc(s.going.left) })}</button>`,
      }
    }
    if (s.next === null) {
      return {
        dock: head + `<div class="tvup one">${s.sprite !== null ? `<img src="${s.sprite}" alt="">` : ic(t.art, s.icon, 'tvbig')}</div><p class="tvdoes">${tr('town.topTier')} · <b class="tveff">▲ ${esc(s.eff)}</b></p>`,
        bar: `<button class="tvgo"${deny(tr('town.maxedWhy'))}>${tr('town.maxed')}</button>`,
      }
    }
    const n = s.next
    const cur = s.sprite !== null ? `<img src="${s.sprite}" alt="">` : ic(t.art, s.icon, 'tvbig')
    const nxt = n.sprite !== null ? `<img src="${n.sprite}" alt="">` : ic(t.art, s.icon, 'tvbig')
    return {
      dock: headOf(' upg') + `<div class="tvup"><div class="tvcur">${cur}<b>${tr('town.tier', { n: s.lv })}</b></div><i class="tvarrow">➜</i><div class="tvnxt">${nxt}<b>${tr('town.tier', { n: s.lv + 1 })}</b></div></div>`
        + `<div class="tvchips${n.on ? '' : ' upg'}">${n.cost}<span class="whenc"><b>⏳${esc(n.when)}</b></span><span class="tvgain"><b>▲ ${esc(s.eff)} → ${esc(n.gain.replace(/^[^+−]*/, ''))}</b>${opensIcons(t.art, n.opens)}</span></div>`,
      bar: n.on
        ? `<button class="tvgo on" data-act="work" data-node="${node}" data-lot="${Math.max(0, Math.min(t.slots.length - 1, t.pick.lot))}" data-what="${s.what}">${tr('town.upOn', { name: esc(s.name), n: s.lv + 1 })}<small>${tr('town.undo')}</small></button>`
        : `<button class="tvgo upg" data-act="work" data-node="${node}" data-lot="${Math.max(0, Math.min(t.slots.length - 1, t.pick.lot))}" data-what="${s.what}"${deny(n.why)}>${ic(t.art, s.icon)}${tr('town.upGo', { name: esc(s.name), n: s.lv + 1, cost: n.cost })}<span class="whenc"><b>⏳${esc(n.when)}</b></span></button>`,
    }
  }
  // 빈 터 — 이 땅에 맞는 일터 타일
  const picked = s.options.find((o) => o.on) ?? s.options.find((o) => o.what === t.pick.what) ?? null
  const tiles = s.options.map((o) => {
    const on = picked?.what === o.what
    return `<button class="tvtile${on ? ' on' : ''}${o.why !== null ? ' lk' : ''}" data-act="town-what" data-what="${o.what}"${deny(o.why)}>${ic(t.art, o.icon, 'tvti')}${o.path ? `<i class="tvpath${o.path.mine ? ' mine' : ''}">${ic(t.art, o.path.icon, 'tvpi')}<b>+</b></i>` : ''}${(o.opens ?? []).length > 0 ? `<i class="tvopen">${opensIcons(t.art, o.opens)}</i>` : ''}<b>${esc(o.name)}</b><em class="tveff">▲ ${esc(o.eff)}</em><small>${o.why !== null ? '🔒' : o.cost}</small></button>`
  }).join('')
  const dock = `<div class="tvfh"><b>${tr('town.emptyLot')}</b><span>${s.options.length > 0 ? tr('town.pickWhat', { when: esc(s.when) }) : tr('town.noWork')}</span></div>`
    + `<div class="tvtiles">${tiles}</div>`
    + `<p class="tvdoes${picked === null ? ' hint' : ''}">${picked !== null ? `<b class="tveff">▲ ${esc(picked.eff)}</b>${opensLine(t.art, picked.opens)} ${esc(picked.does)}${picked.path ? ` · <span class="tvpathl">${ic(t.art, picked.path.icon, 'tvpi')}${esc(tr('town.pathPlus', { path: picked.path.name }))}</span>` : ''}${picked.why !== null ? ` · 🔒 ${esc(picked.why)}` : ''}` : tr('town.tileHint')}</p>`
  const bar = picked === null
    ? `<button class="tvgo"${deny(s.options.length > 0 ? tr('town.pickFirst') : tr('town.noWork'))}>${tr('town.pickBtn')}</button>`
    : picked.on
      ? `<button class="tvgo on" data-act="work" data-node="${node}" data-lot="${Math.max(0, Math.min(t.slots.length - 1, t.pick.lot))}" data-what="${picked.what}" data-at="${t.places[t.pick.lot] ?? 0}">${tr('town.buildOn', { name: esc(picked.name), when: esc(s.when) })}<small>${tr('town.undo')}</small></button>`
      : `<button class="tvgo" data-act="work" data-node="${node}" data-lot="${Math.max(0, Math.min(t.slots.length - 1, t.pick.lot))}" data-what="${picked.what}" data-at="${t.places[t.pick.lot] ?? 0}"${deny(picked.why)}>${ic(t.art, picked.icon)}${tr('town.buildGo', { name: esc(picked.name), cost: picked.cost })}<span class="whenc"><b>⏳${esc(s.when)}</b></span></button>`
  return { dock, bar }
}

export function townViewHtml(t: TownViewIn): string {
  const slots = t.slots.slice(0, LOTS.length)
  const selI = Math.max(0, Math.min(slots.length - 1, t.pick.lot))
  let lotsHtml = ''
  slots.forEach((s, i) => { lotsHtml += lotHtml(t, s, i, i === selI) })
  // 이름표는 터 단추 밖, 사람 위 층에 다시 놓는다 — 터 단추가 제 겹침 틀을 만들어 그 안의 이름표가 걷는 주민 밑에 깔렸다 (비평 12-26 #20)
  let tags = ''
  lotsHtml = lotsHtml.replace(/<button class="tvlot2 ([^"]*)"([^>]*)>((?:(?!<\/button>)[\s\S])*)<\/button>/g, (all, cls: string, attrs: string, inner: string) => {
    const at = inner.indexOf('<b class="tvl">'), pos = /left:[^;"]*;top:[^;"]*;width:[^;"]*/.exec(attrs)
    if (at < 0 || pos === null) return all
    const i = /data-i="(\d+)"/.exec(attrs)?.[1] ?? '0', name = inner.slice(at).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    tags += `<span class="tvtag ${cls}" data-act="town-lot" data-i="${i}" style="${pos[0]}">${inner.slice(at)}</span>`
    return `<button class="tvlot2 ${cls}"${attrs} aria-label="${name}">${inner.slice(0, at)}</button>`
  })
  // 사람은 여기서 짓지 않는다 — townfolk.ts 가 한 번 만든 층을 판에 붙인다 (다시 그려도 자리·걸음이 이어지게 · 형 12-24)
  const n = townHands(t.hh)
  const built = slots.filter((s) => s.k === 'work').length
  const { dock, bar } = dockHtml(t, slots[selI])
  const stamp = t.stamp !== null
    ? `<div class="tvdone" data-act="town-stamp-x"><i class="tvflash"></i><div class="tvstamp"><b>${tr('town.done')}</b><span>${ic(t.art, t.stamp.icon)}${esc(t.stamp.name)}</span></div></div>`
    : ''
  const pal = t.palace
  if (pal?.on === true) {
    // 궁전 한 장면 (궁전 A안 · 형 11-30) — 궁궐 그림이 판 전체 바탕 · 그 위에 조정 자리·궁궐 올리기·큰 공사 단추 (굴리지 않는다)
    // 위 띠: 이름 · 가진 것 한 줄 · 마을 안 보기(작게) · 나가기
    return `<div class="townv pal" role="dialog" aria-label="${tr('town.capitalAria', { name: esc(t.name) })}">`
      + `<div class="tvtop pal2-top"><b>${tr('town.palace')}</b><small class="pal2-cap">${tr('town.capitalHead', { name: esc(t.name) })}</small><div class="tvhave pal2-have">${t.stock}</div>`
      + `<button class="pal2-tin" data-act="palace-tab" data-v="0">${ic(t.art, 'settle-hamlet')}<span>${tr('town.seeInside')}</span></button><button class="tvx" data-act="town-out" aria-label="${tr('town.exit')}">✕</button></div>`
      + `<div class="pal2-scene t${pal.appearance.tier}${pal.building ? ' building' : ''}" style="--rail:url('${t.art}town/palace-rail-${pal.appearance.tier >= 4 ? 4 : 1}.webp')"><div class="pal2-stage"><img class="pal2-bg" src="${t.art}${pal.appearance.interior}" alt="">${pal.building ? `<img class="pal2-scaf" src="${t.art}town/palace-scaffold.webp" alt="">` : ''}</div>${pal.king ? `<div class="pal2-throne">${pal.king}</div>` : ''}<div class="pal2-ui">${pal.html}</div></div>`
      + `${pal.seatBox}${stamp}</div>`
  }
  const palBand = pal !== undefined
    ? `<button class="tvpband" data-act="palace-tab" data-v="1" style="--pal-exterior:url('${t.art}${pal.appearance.exterior}')" data-tip="${esc([tr('town.palaceBand'), pal.appearance.benefit].filter(Boolean).join(' · '))}">${ic(t.art, 'treasure-silla-crown')}<b>${esc(pal.appearance.name)}</b><span>${tr('pal.tier', { n: pal.appearance.tier })}</span><i>➜</i></button>`
    : ''
  return `<div class="townv${t.fresh ? ' fresh' : ''}${pal !== undefined ? ' hascap' : ''}" role="dialog" aria-label="${tr('town.insideAria', { name: esc(t.name) })}">`
    + `<div class="tvtop"><b>${esc(t.name)}</b>`
    + `<span class="tvst" data-tip="${tr('town.tipHouses', { n: t.hh })}">${ic(t.art, 'settle-hamlet')}${homesN(t.hh)}</span>`
    + `<span class="tvst" data-tip="${tr('town.tipHands', { n, per: Math.round(P.realm.townHHPerWalker) })}">${ic(t.art, 'unit-porters')}${n}</span>`
    + `<span class="tvst" data-tip="${tr('town.tipLots', { built, lots: t.lots })}">${ic(t.art, 'settle-clearing')}${built}/${t.lots}</span>`
    + `<button class="tvx" data-act="town-out" aria-label="${tr('town.exitTown')}">✕</button></div>`
    + palBand
    + `<div class="tvstage"><div class="tvboard"><img class="tvbg" src="${t.art}${t.bg}" alt="">${lotsHtml}<div class="tvtags" aria-hidden="true">${tags}</div></div>${stamp}</div>`
    + `<div class="tvdock">${dock}</div><div class="tvbar"><div class="tvhave">${t.stock}</div>${bar}</div></div>`
}

/**
 * 들어갈 때의 막 — 카메라가 지도 속 그 고을로 파고든다 (형 11-05: "카메라가 마을로 들어가는 연출 · 마을 혼자 커지면 안 된다").
 * 지도(.map)가 그 고을을 축으로 커지고(.tvdive · 손가락 확대와 같은 GPU 늘림 · 잠깐만) 막은 끝 무렵에 그 고을 둘레부터 어두워진다.
 * 그 끝에 마을 판이 조금 작게서 다가오며 밝아진다(.fresh) — 나갈 땐 거꾸로 판이 멀어지고 지도가 그 고을에서 물러난다(.tvrise)
 */
export function townVeilHtml(x: number, y: number): string {
  return `<div class="tvveil" style="--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px"></div>`
}

/** 짓는 터를 톡톡 — 일꾼들이 잠깐 더 빨리 두드리고 흙먼지가 터진다 (손맛만 · 판은 안 바뀐다). 판 칸(.tvboard)과 터 단추를 받는다 */
export function townCheer(board: HTMLElement, lot: HTMLElement): void {
  const R = P.realm
  board.classList.remove('cheer')
  void board.offsetWidth
  board.classList.add('cheer')
  window.setTimeout(() => board.classList.remove('cheer'), R.townCheerMs)
  const bb = board.getBoundingClientRect()
  const lb = lot.getBoundingClientRect()
  const cx = ((lb.left + lb.width / 2 - bb.left) / Math.max(1, bb.width)) * 100
  const cy = ((lb.top + lb.height * 0.8 - bb.top) / Math.max(1, bb.height)) * 100
  const k = Math.round(R.townCheerPuffs)
  for (let i = 0; i < k; i++) {
    const ang = (Math.PI * 2 * i) / Math.max(1, k)
    const el = document.createElement('i')
    el.className = 'tvpuff'
    el.style.cssText = `left:${cx.toFixed(1)}%;top:${cy.toFixed(1)}%;--px:${(Math.cos(ang) * 26).toFixed(0)}px;--py:${(Math.sin(ang) * 12 - 14).toFixed(0)}px`
    board.appendChild(el)
    window.setTimeout(() => el.remove(), R.townCheerMs)
  }
}

/** 마을 판 CSS 가 쓰는 그림(마을 사람·일꾼 걷기 띠) — 들어가기 전에 미리 받는다 (app.ts town-in · artwait.ts) */
export const TOWN_CSS_ART: readonly string[] = [...VILLAGER_ANIM.flatMap((v) => [v.file, v.front.file, v.back.file]), BUILDER_ANIM.file]

export const TOWN_CSS = `
.ap .tvveil { position: fixed; inset: 0; z-index: 60; pointer-events: none; background: radial-gradient(circle at var(--x) var(--y), #0b090699 0, #0b0906 45vmax); opacity: 0; animation: tvveil var(--tz, .56s) ease-in forwards; }
@keyframes tvveil { 0%, 40% { opacity: 0; } to { opacity: 1; } }
.ap .map.tvdive { transform-origin: var(--ox) var(--oy); animation: tvdive var(--tz, .56s) cubic-bezier(.55, 0, .85, .4) forwards; }
@keyframes tvdive { to { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(var(--ds, 5)); } }
.ap .map.tvdive .nring { opacity: 0; transition: opacity .12s; }
.ap .map.tvrise { transform-origin: var(--ox) var(--oy); animation: tvrise var(--tf, .38s) cubic-bezier(.15, .65, .35, 1) both; }
@keyframes tvrise { from { transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(var(--ds, 5)); opacity: .15; } }
.ap .townov { position: fixed; inset: 0; z-index: 61; background: #0b0906; display: grid; }
/* 세로: 위 띠 · 판 · 아래 칸 · 단추 — 넷이 붙박이 · 아무것도 구르지 않는다 (TOWN.md 11-08) */
.ap .townv { display: grid; grid-template-areas: "top" "stage" "dock" "bar"; grid-template-rows: auto auto 1fr auto; grid-template-columns: 100%; height: 100%; min-height: 0; color: #f3e6c8; }
.ap .townv.fresh { animation: tvin var(--tf, .38s) ease-out both; }
@keyframes tvin { from { opacity: 0; } }
.ap .townv.fresh .tvboard { animation: tvnear var(--tf, .38s) cubic-bezier(.2, .7, .3, 1) both; }
@keyframes tvnear { from { transform: scale(var(--bf, .84)); } }
.ap .townov.out { animation: tvout var(--tf, .38s) ease-in forwards; }
@keyframes tvout { to { opacity: 0; } }
.ap .townov.out .tvboard { animation: tvaway var(--tf, .38s) ease-in forwards; }
@keyframes tvaway { to { transform: scale(var(--bf, .84)); } }
/* ① 위 띠 */
.ap .tvtop { grid-area: top; display: flex; align-items: center; gap: 10px; padding: 6px 10px; padding-top: max(6px, env(safe-area-inset-top, 0px)); background: #1c1610; border-bottom: 1px solid #3a2c1e; min-height: 44px; box-sizing: border-box; }
.ap .tvtop > b { font-size: 18px; color: #f3d48a; margin-right: auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ap .tvst { display: inline-flex; align-items: center; gap: 3px; font-size: 14px; font-weight: 700; white-space: nowrap; }
.ap .tvst img { width: 22px; height: 22px; object-fit: contain; }
.ap .tvx { width: 38px; height: 38px; flex: none; border-radius: 50%; border: 1px solid #c9a45a; background: #1c1610e0; color: #f3e6c8; font-size: 18px; cursor: var(--cur-ptr, pointer); }
/* 궁전 띠 · 궁전 판 (도읍 · 큰 공사 넷 + 큰 잔치 · 한 화면 · 구르지 않는다) */
.ap .townv.hascap { grid-template-areas: "top" "band" "stage" "dock" "bar"; grid-template-rows: auto auto auto 1fr auto; }
.ap .tvpband { grid-area: band; display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 4px 12px; border: 0; border-bottom: 1px solid #c9a45a; background: linear-gradient(90deg,#26170bdf,#26170b30), var(--pal-exterior) center 62%/cover, #2a1f14; color: #ffe2a0; font: inherit; font-size: 16px; cursor: var(--cur-ptr, pointer); text-shadow: 0 1px 3px #000; -webkit-tap-highlight-color: transparent; }
.ap .tvpband img { width: 30px; height: 30px; object-fit: contain; }
.ap .tvpband span { font-size: 13px; color: #f3e6c8; margin-right: auto; }
/* 궁전 한 장면 (궁전 A안 · 형 11-30) — 위 띠 + 궁궐 그림 한 판 · 그 위에 조정 자리 셋(앞마당) · 궁궐 올리기(오른쪽 아래) · 큰 공사 단추(왼쪽 아래) · 굴리지 않는다
   (넓은 가로 화면의 두 기둥 틀이 새어 들어오지 않게 한 기둥 · 스팀 스크린샷 11-11) */
.ap .townv.pal { grid-template-areas: "top" "pal"; grid-template-rows: auto 1fr; grid-template-columns: 100%; }
.ap .pal2-top { gap: 8px; }
.ap .pal2-top > b { margin-right: 0; flex: none; }
.ap .pal2-cap { flex: none; font-size: 14px; color: #e0d2b4; white-space: nowrap; } /* 12-08 눈 검수 「보조 글자가 작고 흐리다」 */
.ap .pal2-have { flex: 1; min-width: 0; margin: 0; gap: 10px; overflow: hidden; }
.ap .pal2-tin { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 38px; padding: 0 12px 0 8px; border-radius: 19px; border: 1px solid #c9a45a; background: #3a2c12; color: #ffe2a0; font: inherit; font-size: 14px; font-weight: 700; white-space: nowrap; cursor: var(--cur-ptr, pointer); -webkit-tap-highlight-color: transparent; }
.ap .pal2-tin .tvi { width: 24px; height: 24px; }
.ap .pal2-tin:active { translate: 0 1px; }
.ap .pal2-scene { grid-area: pal; position: relative; min-height: 0; overflow: hidden; background: #1a130d; container-type: size; }
/* 궁 안 그림(3:2 · palace-in-<단>.jpg · 12-08)을 덮어 깔되, 그림과 같은 비율의 무대 상자에 얹어 왕좌 자리에 군주를 앉힌다 · 위는 들보라 아래쪽을 더 보인다 */
/* --sw·--sh 무대 크기 · --st 무대 위 끝: 왕좌 자리(그림 높이 51%)가 화면 42% 에 오게 (그림 밖은 안 보이게 걸어 둔다) · 변수는 쓰는 곳(자식)의 틀(pal2-scene)로 잰다 */
.ap .pal2-scene { --sw: max(100cqw, 150cqh); --sh: calc(var(--sw) / 1.5); --st: clamp(calc(100cqh - var(--sh)), calc(42cqh - var(--sh) * .51), 0px); }
.ap .pal2-stage { position: absolute; width: var(--sw); height: var(--sh); left: calc((100cqw - var(--sw)) / 2); top: var(--st); }
.ap .pal2-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
/* 군주는 왕좌에 앉은 키 — 그림 폭의 22% 이되 화면 높이의 40% 를 넘지 않게 (낮은 폰 가로에서 머리가 잘렸다) · 무대가 아니라 화면 틀에 둔다 */
.ap .pal2-throne { --kh: min(calc(var(--sw) * .22), 40cqh); position: absolute; left: 50%; top: calc(var(--st) + var(--sh) * .5 - var(--kh)); width: var(--kh); height: var(--kh); translate: -50% 0; }
.ap .pal2-throne > img { display: block; width: 100%; height: 100%; object-fit: cover; filter: drop-shadow(0 0 6px #000a) brightness(.92);
  -webkit-mask-image: linear-gradient(180deg, #000 66%, transparent 92%); mask-image: linear-gradient(180deg, #000 66%, transparent 92%); }
/* 군주 앞에도 같은 난간 한 마디 (12-08 눈 검수 「왕좌 위 상반신이 떠 있다」) */
.ap .pal2-throne::after { content: ''; position: absolute; left: -8%; right: -8%; bottom: 4%; height: 26%; background: var(--rail) center bottom / 100% 100% no-repeat; filter: brightness(.8) drop-shadow(0 4px 6px #000c); pointer-events: none; }
.ap .pal2-throne > img.nocut { -webkit-mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); -webkit-mask-composite: source-in; mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); mask-composite: intersect; }
/* 가장자리만 어둡게 — 위 띠 밑 작은 그림자 하나 · 글은 저마다 어두운 판·글자 그림자로 읽힌다 (온 화면 띠·그라디언트·거르개 없음) */
.ap .pal2-top { position: relative; z-index: 2; box-shadow: 0 2px 6px #000b; }
/* 쌓는 중 — 궁 안 뒷벽 앞에 나무 비계(그림 town/palace-scaffold.webp · Codex 12-08 · 가운데 왕좌 자리는 비어 있다) · 궁 안 그림과 같은 무대에 겹친다
   (형 12-08 「저 개짜치는 캔버스 철조망 뭐냐」 · 전엔 금빛 줄무늬 격자) */
.ap .pal2-scaf { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
.ap .pal2-ui { position: absolute; inset: 0; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto 1fr auto; grid-template-areas: "fest fest fest" ". . ." "great court raise"; gap: 6px 10px; padding: 6px 10px calc(8px + env(safe-area-inset-bottom, 0px)); pointer-events: none; }
.ap .pal2-ui > * { pointer-events: auto; }
.ap .pal2-fest { grid-area: fest; justify-self: center; width: min(100%, 460px); }
.ap .pal2-fest .festband { min-height: 36px; margin: 0; padding: 3px 10px; background: #1f1810e6; }
.ap .pal2-fest .festband .wki { width: 26px; height: 26px; }
.ap .pal2-fest .festband span { flex-direction: row; align-items: baseline; gap: 8px; } .ap .pal2-fest .festband b { font-size: 14px; white-space: nowrap; } .ap .pal2-fest .festband small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .pal2-fest .festband.now { background: #4a3612; }
/* 조정 자리 셋 — 앞마당에 큰 둥근 초상 · 자리 이름 판 · 앉힌 장수 이름 */
.ap .pal2-court { grid-area: court; align-self: end; display: flex; justify-content: center; align-items: flex-start; gap: 6px; min-width: 0; }
.ap .pal2-spot { --pf: clamp(54px, 17dvh, 88px); flex: 0 1 130px; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; }
.ap .pal2-seat { position: relative; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 0; border: 0; background: none; color: #f3e6c8; font: inherit; text-align: center; cursor: var(--cur-ptr, pointer); -webkit-tap-highlight-color: transparent; }
.ap .pal2-face { position: relative; display: grid; place-items: center; width: var(--pf); height: var(--pf); box-sizing: border-box; border-radius: 50%; border: 3px solid #c9a45a; background: #1c1610d9; box-shadow: 0 3px 8px #000b; overflow: hidden; }
.ap .pal2-face .cjface { width: 100%; height: 100%; object-fit: cover; display: block; }
.ap .pal2-face > img:not(.cjface) { width: 66%; height: 66%; object-fit: contain; }
.ap .pal2-face > i { position: absolute; font-style: normal; font-size: calc(var(--pf) * .34); line-height: 1; }
.ap .pal2-seat.empty .pal2-face { border-style: dashed; border-color: #e0bd78; background: #1c1610b3; }
.ap .pal2-ui .pal2-court button.pal2-seat.lock[aria-disabled="true"] { opacity: 1; cursor: var(--cur-def, default); } /* 잠김은 아래 꼴로 어둡게 — 온통 흐리면 그림 위에서 안 읽혔다 */
.ap .pal2-ui .pal2-court button.pal2-auto[aria-disabled="true"] { opacity: .75; }
.ap .pal2-seat.lock .pal2-face { border-color: #5a4630; background: #0b0906d9; }
.ap .pal2-seat.lock .pal2-face > img { opacity: .45; }
.ap .pal2-seat > b { position: relative; margin-top: -9px; padding: 0 9px; border-radius: 9px; border: 1px solid #c9a45a; background: #1c1610f0; color: #ffe2a0; font-size: 13.5px; line-height: 1.45; white-space: nowrap; }
.ap .pal2-seat.lock > b { border-color: #5a4630; color: #a3957a; }
.ap .pal2-seat > small { max-width: 100%; font-size: 13.5px; font-weight: 700; color: #fff4dc; text-shadow: 0 1px 2px #000, 0 0 4px #000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .pal2-seat .cjfx { max-width: 100%; padding: 1px 7px; border-radius: 8px; background: #0b0906e6; font-size: 13px; color: #b9f0a2; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .pal2-seat.chosen .pal2-face, .ap .pal2-seat.open .pal2-face { border-color: #ffe08a; box-shadow: 0 0 0 2px #e8c15a, 0 0 12px #f2c14ecc; }
.ap .pal2-seat.chosen > b, .ap .pal2-seat.open > b { border-color: #ffe08a; background: #4a3612; }
.ap .pal2-ok { position: absolute; top: 0; left: calc(50% + var(--pf) / 2 - 18px); width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: #e8c15a; color: #1c1610; font-style: normal; font-weight: 700; font-size: 14px; box-shadow: 0 1px 3px #000a; }
.ap .pal2-seat:not(.lock):active .pal2-face { transform: scale(.95); }
/* 앉힌 장수는 동그라미가 아니라 바탕 지운 초상으로 선다 (12-07 형 「궁전은 허접한 이미지들로 퉁치는게 맞아???」) */
.ap .pal2-court { --fh: clamp(118px, 44dvh, 300px); }
.ap .pal2-spot:has(.pal2-face.fig) { flex-basis: calc(var(--fh) * .8); }
.ap .pal2-face.fig { width: var(--fh); height: var(--fh); margin-inline: calc(var(--fh) * -.1); border: 0; border-radius: 0; background: none; box-shadow: none; overflow: visible; }
.ap .pal2-face.fig > img { display: block; width: 100%; height: 100%; object-fit: cover; filter: drop-shadow(0 0 5px #000a);
  -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent 96%); mask-image: linear-gradient(180deg, #000 70%, transparent 96%); }
.ap .pal2-face.fig > img.nocut { -webkit-mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); -webkit-mask-composite: source-in; mask: radial-gradient(ellipse 50% 62% at 50% 44%, #000 50%, transparent 100%), linear-gradient(#0000, #000 16%); mask-composite: intersect; }
.ap .pal2-seat.chosen .pal2-face.fig, .ap .pal2-seat.open .pal2-face.fig { box-shadow: none; }
/* 빈 자리·잠긴 자리 = 사람 실루엣 (12-08 눈 검수 「동전 같은 원」) · 빈 자리는 따뜻한 그림자 + 「+」 · 잠긴 자리는 검은 그림자 + 자물쇠 */
/* 빈·잠긴 자리 = 을음 실루엣 그림(ghost-silhouette.webp · 금빛 테까지 구워 둠) · 필터·반투명 없이 (형 12-08 「실루엣으로 줘야지 반투명은 뭐냐」) */
.ap .pal2-face.fig > img.ghost { filter: none; opacity: 1; }
/* 신하 앞 낮은 나무 난간 한 마디 (12-08 눈 검수 「허리 아래가 흐려진 채 바닥 없이 떠 있다」) · 그림 위·이름패 아래 */
.ap .pal2-face.fig::before { content: ''; position: absolute; z-index: 1; left: -6%; right: -6%; bottom: 2%; height: 30%; background: var(--rail) center bottom / 100% 100% no-repeat; filter: brightness(.85) drop-shadow(0 4px 6px #000c); pointer-events: none; }
.ap .pal2-seat > b, .ap .pal2-seat > small, .ap .pal2-seat > .cjfx { position: relative; z-index: 2; }
.ap .pal2-seat.empty .pal2-face.fig, .ap .pal2-seat.lock .pal2-face.fig { border: 0; background: none; box-shadow: none; }
.ap .pal2-face.fig > .ghost-plus { position: absolute; left: 50%; top: 40%; translate: -50% -50%; display: grid; place-items: center; width: calc(var(--fh) * .26); height: calc(var(--fh) * .26); border-radius: 50%; border: 2px dashed #e0bd78; background: #1c1610cc; color: #ffe2a0; font-size: calc(var(--fh) * .18); font-weight: 700; }
.ap .pal2-face.fig > .uk-lock { position: absolute; left: 50%; top: 42%; translate: -50% -50%; width: clamp(26px, calc(var(--fh) * .15), 44px); height: auto; opacity: .9; filter: drop-shadow(0 2px 4px #000); }
.ap .pal2-seat > b .seat-ic { width: 1.25em; height: 1.25em; margin: -2px 4px 0 -3px; vertical-align: middle; object-fit: contain; }
.ap .pal2-seat.chosen .pal2-face.fig > img, .ap .pal2-seat.open .pal2-face.fig > img { filter: drop-shadow(0 0 3px #ffe08a) drop-shadow(0 0 10px #f2c14e); }
.ap .pal2-seat.pop .pal2-face.fig::after { display: none; }
.ap .pal2-seat:has(.pal2-face.fig) > b { margin-top: calc(var(--fh) * -.16); }
.ap .pal2-seat:has(.pal2-face.fig) .pal2-ok { left: calc(50% + var(--fh) / 2 - 40px); top: 12%; }
/* 방금 앉혔다 — 초상이 한 번 톡 튀고 금빛 테가 번쩍 (transform·opacity 만) */
.ap .pal2-seat.pop .pal2-face { animation: pal2pop .5s cubic-bezier(.2, 1.6, .4, 1) both; }
.ap .pal2-seat.pop .pal2-face::after { content: ''; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 5px #fff4c8, inset 0 0 14px #ffe08a; opacity: 0; animation: pal2flash .7s ease-out both; }
@keyframes pal2pop { 0% { transform: scale(1); } 40% { transform: translateY(-7px) scale(1.16); } 100% { transform: none; } }
@keyframes pal2flash { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
/* 대신 뽑기 — 대장군 자리 곁의 작은 토글 */
.ap .pal2-auto { display: inline-flex; align-items: center; gap: 3px; min-height: 28px; max-width: 100%; padding: 1px 9px; border-radius: 14px; border: 1px solid #7a6040; background: #1c1610f0; color: #f0e4c8; font: inherit; font-size: 13.5px; white-space: nowrap; cursor: var(--cur-ptr, pointer); }
.ap .pal2-auto b { font-weight: 700; }
.ap .pal2-auto.on { border-color: #e8c15a; background: #3a2c12; color: #ffe08a; }
.ap .pal2-auto em { font-style: normal; font-weight: 700; color: #ffe08a; }
/* 궁궐 올리기 — 오른쪽 아래 한 덩이 */
.ap .pal2-raise { grid-area: raise; align-self: end; width: clamp(186px, 26vw, 250px); box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 6px 8px; border-radius: 12px; border: 1px solid #c9a45a; background: #1c1610eb; box-shadow: 0 3px 10px #000a; }
.ap .pal2-raise.building { border-style: dashed; }
.ap .pal2-rnow { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ap .pal2-rnow .wki { width: 30px; height: 30px; object-fit: contain; flex: none; }
.ap .pal2-rnow b { display: block; font-size: 15px; color: #ffe2a0; white-space: nowrap; }
.ap .pal2-rnow small { display: block; font-size: 14px; color: #ecdfc2; white-space: nowrap; }
.ap .pal2-raise .palpips { align-self: center; align-items: center; }
/* 구슬 옆 「쌓기 1/3」 — 구슬만으론 단계인지 쪽 넘김인지 몰랐다 (12-08 눈 검수) */
.ap .palpips > b { margin-left: 4px; font-size: 13px; font-weight: 700; color: #e8d6a8; }
.ap .pal2-raise .btn { background: linear-gradient(180deg, #f2c766, #c58a2c); border: 1px solid #ffe3a0; color: #2a1806; font-weight: 800; box-shadow: 0 2px 0 #6b4612, 0 0 10px #f2c14e66; } /* 12-08 눈 검수 「주된 행동 단추가 약하다」 → 금빛 큰 단추 */
.ap .pal2-raise .btn[aria-disabled="true"] { background: #3a2e22; border-color: #6b5638; color: #b8a888; box-shadow: none; }
.ap .pal2-raise .btn { min-height: 40px; display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 2px 6px; font-size: 13px; padding: 3px 6px; }
.ap .pal2-raise .btn .cost { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 2px; margin: 0; max-width: 100%; }
.ap .pal2-raise .btn .cost .cg { padding: 0 4px 0 2px; font-size: 12.5px; } .ap .pal2-raise .btn .cost .cg i { display: none; } .ap .pal2-raise .btn .cost .cgi { width: 16px; height: 16px; } /* 값 칩 셋이 좁은 덩이 밖으로 삐져나갔다 (667 폭) */
.ap .pal2-raise .wbusy { padding: 6px 0; text-align: center; font-size: 14px; font-weight: 700; color: #ffe2a0; }
.ap .pal2-raise .wdone { font-size: 14px; font-weight: 700; color: #ffe08a; }
.ap .pal2-open { font-size: 14px; font-weight: 700; color: #b9f0a2; text-align: center; }
.ap .pal2-king { display: flex; align-items: center; gap: 6px; color: #ffe2a0; font-size: 14px; }
.ap .pal2-king .cjface { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 2px solid #e8c15a; }
/* 큰 공사 · 큰 잔치 — 왼쪽 아래 단추 하나 → 같은 판 위 떴다 사라지는 상자 */
.ap .pal2-gbtn { grid-area: great; align-self: end; display: flex; flex-direction: column; align-items: center; gap: 2px; width: 88px; padding: 6px 4px; border-radius: 12px; border: 1px solid #c9a45a; background: #1c1610eb; color: #ffe2a0; font: inherit; font-size: 12.5px; font-weight: 700; line-height: 1.2; text-align: center; cursor: var(--cur-ptr, pointer); box-shadow: 0 3px 10px #000a; -webkit-tap-highlight-color: transparent; }
.ap .pal2-gbtn .wki { width: 40px; height: 40px; object-fit: contain; }
.ap .pal2-gbtn.on { border-color: #ffe08a; background: #4a3612; }
.ap .pal2-gbtn:active { translate: 0 1px; }
.ap .pal2-gov { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: 8px; background: #000b; animation: cjin .16s ease-out both; }
.ap .pal2-gbox { width: min(100%, 900px); max-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; padding: 6px 10px 8px; border-radius: 14px; border: 2px solid #c9a45a; background: #1c1610; box-shadow: 0 8px 30px #000c; overflow: hidden; animation: cjpop .22s cubic-bezier(.2, 1.4, .4, 1) both; }
.ap .pal2-ghd { display: flex; align-items: center; gap: 8px; }
.ap .pal2-ghd .wki { width: 28px; height: 28px; object-fit: contain; }
.ap .pal2-ghd b { font-size: 17px; color: #ffe2a0; }
.ap .pal2-x { margin-left: auto; width: 36px; height: 36px; flex: none; border-radius: 50%; border: 1px solid #c9a45a; background: #1c1610; color: #f3e6c8; font-size: 17px; cursor: var(--cur-ptr, pointer); }
.ap .pal2-gbody { min-height: 0; }
.ap .pal2-gbody h3 { margin: 2px 0; font-size: 14px; display: flex; align-items: center; gap: 6px; }
.ap .pal2-gbody h3 .wki { width: 22px; height: 22px; object-fit: contain; }
.ap .pal2-gbody .wgrid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin: 2px 0 4px; }
.ap .pal2-gbody .wcard { padding: 4px 4px; gap: 2px; }
.ap .pal2-gbody .wcard .wpic, .ap .pal2-gbody .wcard .wimg { width: 48px; height: 48px; }
.ap .pal2-gbody .wcard .wname { font-size: 13px; }
.ap .pal2-gbody .wcard .wgfx { font-size: 11.5px; line-height: 1.2; }
.ap .pal2-gbody .wcard .btn { min-height: 36px; }
.ap .pal2-gbody .wfeast { flex-direction: row; align-items: center; margin: 2px 0 0; padding: 4px 8px; gap: 8px; }
.ap .pal2-gbody .wfeast .fodds { flex: 1; }
.ap .pal2-gbody .wfeast .btn { min-height: 42px; }
.ap .pal2-solo { position: absolute; inset: 0; overflow: auto; padding: 8px 12px; background: #1c1610e6; }
.ap .palpips { display: inline-flex; gap: 5px; font-style: normal; }
.ap .palpips u { width: 12px; height: 12px; border-radius: 50%; border: 1px solid #c9a45a99; background: #2a2016; text-decoration: none; }
.ap .palpips u.on { background: #e8c15a; border-color: #ffe08a; box-shadow: 0 0 6px #e8c15a88; }
.ap .palpips u.go { background: #6a5420; animation: wgpulse 1.2s ease-in-out infinite alternate; }
/* 세로 폰 — 자리 셋이 한 줄 · 그 밑에 큰 공사 단추와 궁궐 올리기 */
@media (max-width: 559px), (orientation: portrait) {
  .ap .pal2-ui { grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto 1fr auto auto; grid-template-areas: "fest fest" ". ." "court court" "great raise"; }
  .ap .pal2-raise { width: auto; justify-self: stretch; }
  .ap .pal2-cap { display: none; }
  .ap .pal2-gbody .wgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ap .pal2-gbox { max-height: 100%; overflow-y: auto; }
}
@media (max-width: 760px) { .ap .pal2-cap { display: none; } .ap .pal2-have { gap: 6px; } }
/* 넓은 PC 화면 — 자리·올리기 덩이를 조금 크게 (그림은 그대로 판 가득) */
@media (min-width: 1000px) and (min-height: 600px) {
  .ap .pal2-spot { --pf: clamp(84px, 14dvh, 120px); flex-basis: 170px; }
  .ap .pal2-seat > b { font-size: 16px; } .ap .pal2-seat > small { font-size: 14px; } .ap .pal2-seat .cjfx { font-size: 13px; }
  .ap .pal2-raise { width: 300px; padding: 10px 12px; gap: 6px; } .ap .pal2-rnow b { font-size: 18px; } .ap .pal2-rnow small, .ap .pal2-open { font-size: 13.5px; } .ap .pal2-raise .btn { min-height: 48px; font-size: 15px; }
  .ap .pal2-gbtn { width: 110px; font-size: 14px; } .ap .pal2-gbtn .wki { width: 52px; height: 52px; }
  .ap .pal2-auto { min-height: 30px; font-size: 13px; }
}
/* 조정 자리 아이콘 (제미나이 11-11) — 앉힐 장수 고르기 상자 머리에 */
.ap .cjic { font-size: 30px; line-height: 1; } .ap .cjic img { width: 44px; height: 44px; object-fit: contain; display: block; filter: drop-shadow(0 2px 3px #000a); }
.ap .cjfx { font-style: normal; font-size: 11.5px; color: #9fd18b; line-height: 1.2; }
/* 가장 좁은 가로 폰(667) — 영어 글이 자리 효과 줄·큰 공사 단추에서 잘리지 않게 */
@media (max-width: 700px) { .ap .pal2-seat .cjfx { font-size: 12px; padding: 0 4px; } .ap .pal2-auto { font-size: 11.5px; padding: 1px 6px; max-width: none; } .ap .pal2-auto > * { flex: none; } }
.ap .festband { box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; margin: 0 0 6px; padding: 6px 12px; border-radius: 12px; border: 1px solid #7a6238; background: #1f1810; color: #f3e6c8; font: inherit; font-size: 14px; text-align: left; -webkit-tap-highlight-color: transparent; }
.ap .festband .wki { width: 34px; height: 34px; object-fit: contain; flex: none; }
.ap .festband span { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; } .ap .festband b { font-size: 15px; color: #ffe2a0; } .ap .festband small { font-size: 12px; color: #c9b99a; } .ap .festband i { font-style: normal; font-size: 18px; color: #ffe2a0; }
.ap .festband.now { cursor: var(--cur-ptr, pointer); border-color: #e8c15a; background: linear-gradient(90deg, #4a3612, #2c2210); box-shadow: 0 0 10px #e8c15a55; animation: festBreath 1.8s ease-in-out infinite; }
.ap .festband.now:active { transform: scale(.97); }
@keyframes festBreath { 50% { box-shadow: 0 0 20px #f2c14ecc; border-color: #ffe08a; } }
@media (prefers-reduced-motion: reduce) { .ap .festband.now { animation: none; } }
/* 앉힐 장수 고르기 — 떴다 사라지는 상자 (바깥을 누르면 닫힌다) */
.ap .cjov { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: 12px; background: #000b; animation: cjin .16s ease-out both; }
@keyframes cjin { from { opacity: 0; } to { opacity: 1; } }
.ap .cjbox { width: min(100%, 440px); max-height: 100%; display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 14px; border: 2px solid #c9a45a; background: #1c1610; box-shadow: 0 8px 30px #000c; animation: cjpop .22s cubic-bezier(.2, 1.4, .4, 1) both; }
@keyframes cjpop { from { transform: scale(.88); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.ap .cjbox > .btn { justify-content: center; text-align: center; width: 100%; }
.ap .cjhd { display: flex; align-items: center; gap: 8px; }
.ap .cjhd b { font-size: 18px; color: #ffe2a0; }
.ap .cjhd small { flex: 1; font-size: 12.5px; color: #c9b99a; }
.ap .cjlist { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.ap .cjpk { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 120px; padding: 6px 3px; border-radius: 12px; border: 1px solid #5a4630; background: #1f1810; color: #f3e6c8; font: inherit; cursor: var(--cur-ptr, pointer); text-align: center; min-width: 0; }
.ap .cjpk.on { border-color: #e8c15a; background: #3a2c12; box-shadow: 0 0 0 1px #e8c15a66 inset; }
.ap .cjpk.off { opacity: .55; }
.ap .cjpk .cjpf { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; border: 2px solid #c9a45a; }
.ap .cjpk b { font-size: 13px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .cjnum { font-size: 12px; color: #c9b99a; }
.ap .cjnum s { text-decoration: none; font-size: 20px; font-weight: 700; color: #ffe08a; }
.ap .cjwhy { font-style: normal; font-size: 11px; color: #e8a08a; line-height: 1.2; }
.ap .cjtag { font-style: normal; font-size: 11px; color: #ffe08a; }
/* 가로로 눕힌 폰 — 장수 고르기 상자를 넓게 펴서 한 화면에 (세 칸 두 줄이면 아래가 화면 밖으로 잘렸다 · 궁전 A안 11-30) */
@media (orientation: landscape) and (max-height: 520px) {
  .ap .cjov { padding: 8px; }
  .ap .cjbox { box-sizing: border-box; width: min(100%, 860px); gap: 6px; padding: 6px 10px 8px; }
  .ap .cjlist { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }
  .ap .cjpk { min-height: 0; padding: 4px 3px; gap: 1px; }
  .ap .cjpk .cjpf { width: 40px; height: 40px; }
  .ap .cjnum s { font-size: 17px; }
  .ap .cjbox > .btn { min-height: 38px; }
}
/* 앉힐 장수 — 결 두 칸 (형 12-25) */
.ap .cjduo { width: min(100%, 720px); }
.ap .cjcols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ap .cjcol { min-width: 0; } .ap .cjcol + .cjcol { padding-left: 10px; border-left: 1px solid #5a4630; }
.ap .cjsty { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; } .ap .cjsi { flex: none; width: 34px; height: 34px; object-fit: contain; }
.ap .cjsty span { min-width: 0; display: flex; flex-direction: column; } .ap .cjsty b { font-size: 15px; color: #ffe2a0; line-height: 1.2; } .ap .cjsty small { font-size: 12.5px; line-height: 1.25; color: #b9f0a2; }
.ap .cjcol .cjlist { grid-template-columns: repeat(3, minmax(0, 1fr)); }
@media (max-width: 700px) { .ap .cjcol .cjpk b { white-space: normal; line-height: 1.15; } .ap .cjcol .cjpk b .ttl { display: block; margin: 0; } } /* 가장 좁은 폰: 「Heomcheuk Dolgae」의 이름이 잘렸다 — 고을은 윗줄, 이름은 아랫줄 (12-28) */
.ap .cjhd .cjclr { flex: none; margin-left: auto; min-height: 40px; padding: 4px 14px; }
@media (max-height: 400px) {
  .ap .cjsty { margin-bottom: 3px; } .ap .cjsi { width: 26px; height: 26px; }
  .ap .cjcol .cjpk .cjpf { width: 30px; height: 30px; } .ap .cjcol .cjnum s { font-size: 15px; } .ap .cjcol .cjlist { gap: 4px; }
}
@media (orientation: portrait) and (max-width: 520px) { .ap .cjcol .cjlist { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .ap .cjov, .ap .cjbox, .ap .palpips u.go, .ap .pal2-gov, .ap .pal2-gbox, .ap .pal2-seat.pop .pal2-face, .ap .pal2-seat.pop .pal2-face::after { animation: none !important; } }
/* 낮은 화면 — 큰 공사 상자의 카드가 한 화면에 들게 (값 칩이 글자와 한 줄에 · 슬라이드 금지) */
@media (max-height: 520px) {
  .ap .pal2-gbody .wcard .wpic, .ap .pal2-gbody .wcard .wimg { width: 36px; height: 36px; }
  .ap .pal2-gbody .wcard .btn { min-height: 32px; font-size: 12px; padding: 2px 4px; flex-wrap: nowrap; gap: 2px 3px; }
  .ap .pal2-gbody .wcard .btn .cost { margin: 0; gap: 2px; } .ap .pal2-gbody .wcard .btn .cost .cg { padding: 0 3px 0 1px; font-size: 11px; } .ap .pal2-gbody .wcard .btn .cost .cg i { display: none; } .ap .pal2-gbody .wcard .btn .cost .cgi { width: 14px; height: 14px; }
  .ap .pal2-gbody .wcard .wpips { margin: 0; }
}
/* 가장 좁은 가로 폰(667) — 영어 큰 공사 단추 글이 넘치지 않게 (위 낮은 화면 규칙 뒤에 둔다) */
@media (max-width: 700px) { .ap .pal2-gbody .wcard .btn { font-size: 10.5px; padding: 2px 2px; gap: 1px 2px; } .ap .pal2-gbody .wcard .btn .cost .cg { font-size: 10px; padding: 0 1px; } .ap .pal2-gbody .wcard .btn .cost .cgi { width: 12px; height: 12px; } }
/* ② 판 — 바탕 그림 한 장(1376×768)을 폭에 꽉 차게 · 양옆 풀밭(터는 가로 14~86%)을 잘라 크게 · 세로가 모자라면 위아래를 24% 까지 잘라 맞추고, 세로가 남으면(가로 화면 기둥) 위아래에 띠를 둔다 */
.ap .tvstage { grid-area: stage; position: relative; overflow: hidden; background: #2c3a1e; min-height: 0; container-type: size; height: min(calc(100vw * 0.7344), 46dvh); }
.ap .tvboard { isolation: isolate; --bw: min(100cqw / 0.76, 100cqh * 1376 / 768 / 0.76); position: absolute; left: 50%; top: 50%; width: var(--bw); aspect-ratio: 1376 / 768; margin-left: calc(var(--bw) / -2); margin-top: calc(var(--bw) * 768 / 1376 / -2); }
.ap .tvbg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
/* 터 — 아랫단(돌 테두리 아래)에 맞춰 선다 · 그림은 터 폭 그대로 · 누르면 고른다 */
.ap .tvlot2 { position: absolute; z-index: 4; translate: -50% -100%; display: grid; justify-items: center; align-items: end; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: var(--cur-ptr, pointer); -webkit-tap-highlight-color: transparent; }
.ap .tvlot2 .tvlotbg { grid-area: 1 / 1; width: 100%; height: auto; display: block; align-self: end; pointer-events: none; }
.ap .tvlot2 .tvsp { grid-area: 1 / 1; width: 100%; height: auto; display: block; }
.ap .tvlot2 .tvic { grid-area: 1 / 1; width: 34%; height: auto; margin-bottom: 14%; filter: drop-shadow(0 4px 6px #000a); }
.ap .tvlot2 .tvsc2 { grid-area: 1 / 1; width: 70%; margin-bottom: 8%; opacity: .95; }
.ap .tvtags { position: absolute; inset: 0; z-index: 1200; pointer-events: none; } .ap .tvtag { position: absolute; height: 0; translate: -50% -100%; } .ap .tvtag .tvl { pointer-events: auto; cursor: var(--cur-ptr, pointer); }
.ap .tvtag .tvl { position: absolute; left: 50%; bottom: 0; translate: -50% 50%; z-index: 5; background: #1c1610e8; border: 1px solid #c9a45a; border-radius: 10px; padding: 2px 8px; color: #f3e6c8; font-size: clamp(12px, 1.2cqw + 6px, 14px); white-space: nowrap; }
.ap .tvtag .tvl i { font-style: normal; color: #f3d48a; }
.ap .tvtag .tvl .tvpb { display: block; height: 4px; margin: 3px 0 1px; border-radius: 2px; background: #000a; }
.ap .tvtag .tvl .tvpb i { display: block; height: 100%; width: var(--p); border-radius: 2px; background: #f3d48a; }
.ap .tvlot2.going .tvsp:not([src$="build.png"]) { opacity: .55; }
.ap .tvlot2 .ghost { opacity: .55; animation: tvplan 1.4s ease-in-out infinite alternate; }
@keyframes tvplan { from { opacity: .4; } to { opacity: .8; } }

.ap .tvtag.empty .tvl { background: #1c1610b0; color: #e8dcc0; }
.ap .tvlot2.locked { opacity: .9; } .ap .tvlot2.canclear { opacity: 1; } .ap .tvlot2.canclear:not(.sel) .tvart { opacity: .5; } .ap .tvtag.canclear .tvl { border-color: #e0bd78; color: #ffe2a0; } .ap .tvclr img { opacity: .85; } .ap .tvtag.locked .tvl { background: #0b0906c0; border-color: #6a5a3a; }
/* 고른 터 — 메가히트 게임처럼 (형 11-08: "css 동그라미 성의없다 · 제대로 선택된 느낌")
   ① 건물이 톡 튀며 떠오른 채로 남는다 ② 그림 테두리를 따라 금빛 윤곽 (drop-shadow 는 폰에서도 그려진다 · 움직이지 않는 거르개)
   ③ 바닥엔 터 모양 마름모 — 테두리가 흐르고 네 모서리 꺾쇠가 숨 쉰다 (움직임은 transform·opacity·stroke 만) */
.ap .tvlot2 .tvart { grid-area: 1 / 1; position: relative; z-index: 1; display: grid; justify-items: center; align-items: end; width: 100%; }
.ap .tvlot2 .tvart > * { grid-area: 1 / 1; }
.ap .tvlot2.sel .tvart { transform: translateY(-5%); animation: tvpop .46s cubic-bezier(.2, 1.7, .45, 1) both;
  filter: drop-shadow(2px 0 0 #ffe08a) drop-shadow(-2px 0 0 #ffe08a) drop-shadow(0 2px 0 #ffe08a) drop-shadow(0 -2px 0 #ffe08a) drop-shadow(0 0 7px #ffc84acc); }
@keyframes tvpop { 0% { transform: translateY(0) scale(1); } 45% { transform: translateY(-10%) scale(1.08); } 100% { transform: translateY(-5%) scale(1); } }
.ap .tvmark { position: absolute; left: 50%; bottom: -4%; width: 114%; aspect-ratio: 2; translate: -50% 0; z-index: 0; pointer-events: none; animation: tvmarkin .32s ease-out both; }
@keyframes tvmarkin { from { opacity: 0; transform: scale(.7); } to { opacity: 1; transform: none; } }
.ap .tvmark svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ap .tvmark polygon { fill: #ffd76a2e; stroke: #ffe08a; stroke-width: 3.5; stroke-dasharray: 16 9; vector-effect: non-scaling-stroke; animation: tvdash 1.1s linear infinite; }
@keyframes tvdash { to { stroke-dashoffset: -25; } }
.ap .tvlot2:active .tvart { translate: 0 2px; }
/* 마을 사람 (townfolk.ts) — 걷기 8컷 띠 · 크기는 판 폭에 따라 · 자리·방향·칸은 코드가 transform 과 띠 자리로 넣는다 (CSS 애니메이션 없음 — 판을 다시 깔아도 이어진다)
   .tvfolk 는 겹침 틀을 만들지 않는다(z-index 없음) — 사람마다의 z 가 터 그림과 섞여 앞뒤가 맞는다 */
.ap .tvfolk { position: absolute; inset: 0; pointer-events: none; }
.ap .tvf { --ph: calc(clamp(14px, 5cqw, 30px) / 0.6375); --ar: ${VILLAGER_ANIM[0].ar.toFixed(4)}; position: absolute; left: 0; top: 0; width: calc(var(--ph) * var(--ar)); height: var(--ph); margin: calc(var(--ph) * -1) 0 0 calc(var(--ph) * var(--ar) / -2); z-index: 3; pointer-events: none; transform-origin: 50% 100%; will-change: transform; }
.ap .tvf::before { content: ''; position: absolute; left: 50%; bottom: calc(var(--ph) * -.015); width: calc(var(--ph) * .44); height: calc(var(--ph) * .12); margin-left: calc(var(--ph) * -.22); border-radius: 50%; background: #1a120a59; }
.ap .tvf u { position: absolute; inset: 0; background: url('__ART__${VILLAGER_ANIM[0].file}') 0 0 / 800% 100% no-repeat; }
${VILLAGER_ANIM.map((v, k) => `.ap .tvf.v${k} { --ar: ${v.ar.toFixed(4)}; } .ap .tvf.v${k} u { background-image: url('__ART__${v.file}'); background-size: ${v.cells * 100}% 100%; }`).join('\n')}
${VILLAGER_ANIM.map((v, k) => `.ap .tvf.v${k}.tvf-fr { --ar: ${v.front.ar.toFixed(4)}; } .ap .tvf.v${k}.tvf-fr u { background-image: url('__ART__${v.front.file}'); background-size: ${v.nf * 100}% 100%; } .ap .tvf.v${k}.tvf-bk { --ar: ${v.back.ar.toFixed(4)}; } .ap .tvf.v${k}.tvf-bk u { background-image: url('__ART__${v.back.file}'); background-size: ${v.nf * 100}% 100%; }`).join('\n')}
/* 짓는 터의 일꾼 — 나무 메로 말뚝을 박는 8컷 · 말뚝 밑 흙먼지 한 점 (칸·먼지도 코드가) */
.ap .tvf.work { --ar: ${BUILDER_ANIM.ar.toFixed(4)}; }
.ap .tvf.work u { background-image: url('__ART__${BUILDER_ANIM.file}'); background-size: 800% 100%; }
.ap .tvf s { position: absolute; left: 78%; bottom: -2px; width: 10px; height: 10px; border-radius: 50%; background: #d8c09088; opacity: 0; }
/* 톡톡 — 일꾼이 잠깐 더 빨리 · 비계가 들썩 · 흙먼지 낱낱이 */
.ap .tvboard.cheer .tvlot2.going .tvsc2, .ap .tvboard.cheer .tvlot2.going .tvsp[src$="build.png"] { animation: tvknock .16s ease-in-out 0s 4 alternate; }
@keyframes tvknock { to { translate: 0 -3px; } }
.ap .tvpuff { position: absolute; z-index: 6; width: 14px; height: 14px; border-radius: 50%; background: #d8c090aa; translate: -50% -50%; pointer-events: none; animation: tvpuff .6s ease-out forwards; }
@keyframes tvpuff { from { transform: scale(.4); opacity: .95; } to { transform: translate(var(--px), var(--py)) scale(1.8); opacity: 0; } }
/* 완공! — 흰 번쩍 뒤 도장이 비스듬히 쾅 · 누르면 걷힌다 */
.ap .tvdone { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; cursor: var(--cur-ptr, pointer); }
.ap .tvdone .tvflash { position: absolute; inset: 0; background: #fff; animation: tvflash .7s ease-out both; }
@keyframes tvflash { from { opacity: .92; } to { opacity: 0; } }
.ap .tvstamp { position: relative; display: grid; justify-items: center; gap: 4px; padding: 10px 26px 8px; border: 4px solid #f3d48a; border-radius: 16px; background: #1a120cd8; box-shadow: 0 0 30px #f3d48a66, inset 0 0 14px #000a; animation: tvstamp .62s cubic-bezier(.2, 1.5, .4, 1) .08s both; }
.ap .tvstamp b { font-family: var(--display); font-weight: 400; font-size: clamp(34px, 11vw, 56px); letter-spacing: 4px; color: #fff4d8; text-shadow: 0 0 18px #f3d48a, 0 3px 6px #000; white-space: nowrap; }
.ap .tvstamp span { display: flex; align-items: center; gap: 6px; color: #ffe2a0; font-size: 15px; font-weight: 700; }
.ap .tvstamp span img { width: 26px; height: 26px; }
@keyframes tvstamp { 0% { opacity: 0; transform: scale(3) rotate(-14deg); } 70% { opacity: 1; transform: scale(.94) rotate(-4deg); } 100% { opacity: 1; transform: scale(1) rotate(-5deg); } }
.ap .tvdone.out { animation: tvout .3s ease-in forwards; }
/* ③ 아래 칸 — 고른 터 하나 · 구르지 않는다 (넘치면 그림이 줄어든다) */
.ap .tvdock { grid-area: dock; min-height: 0; overflow-x: hidden; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 8px 12px; background: #1c1610; border-top: 2px solid #c9a45a; }
.ap .tvi { width: 28px; height: 28px; object-fit: contain; flex: none; }
.ap .tvfh { display: flex; align-items: center; gap: 8px; min-height: 30px; }
.ap .tvfh > b { font-size: 18px; color: #f3d48a; white-space: nowrap; }
.ap .tvfh > i { font-style: normal; color: #f3d48a; letter-spacing: 1px; white-space: nowrap; }
.ap .tvfh > span { font-size: 13px; color: #d9ccb0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap .tvup { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr auto 1fr; grid-template-rows: minmax(0, 1fr); align-items: center; justify-items: center; gap: 6px; }
.ap .tvup { overflow: hidden; }
.ap .tvup.one { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
.ap .tvup.one > img:not(.tvbig) { width: 100%; height: 100%; min-height: 0; max-height: none; object-fit: contain; } /* 큰 그림이 정해진 칸보다 커서 아래 설명 글자를 덮었다 */
.ap .tvup img { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; display: block; }
.ap .tvup .tvbig { width: 40%; }
/* 낮은 폰에서는 그림이 줄고 「2단 · 3단」 글자는 늘 보인다 (12-28 · 780×360 · 667×375 에서 글자와 그림 위가 잘렸다) */
.ap .tvcur, .ap .tvnxt { display: grid; grid-template-rows: minmax(0, auto) auto; align-content: center; justify-items: center; gap: 4px; min-height: 0; width: 100%; height: 100%; }
.ap .tvcur img, .ap .tvnxt img { min-height: 0; }
.ap .tvcur b, .ap .tvnxt b { font-size: 14px; color: #d9ccb0; } .ap .tvnxt b { color: #ffe2a0; }
.ap .tvcur img { opacity: .75; }
.ap .tvarrow { font-style: normal; font-size: 30px; color: #f3d48a; text-shadow: 0 0 10px #f3d48a88; animation: tvarrow .9s ease-in-out infinite alternate; }
@keyframes tvarrow { from { translate: -3px 0; } to { translate: 3px 0; } }
.ap .tvchips { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 8px; }
.ap .tvchips .cost, .ap .tvgo .cost { font-size: 15px; }
.ap .tvgain b { color: #9fd38a; font-size: 14px; }
.ap .tvgoing { flex: 1; min-height: 0; display: grid; grid-template-rows: 1fr auto auto; justify-items: center; gap: 6px; }
.ap .tvgoing img { max-width: 100%; max-height: 100%; width: auto; height: auto; min-height: 0; object-fit: contain; }
.ap .tvgoing b { color: #ffe2a0; font-size: 15px; }
.ap .tvprog { width: min(100%, 320px); height: 12px; border-radius: 7px; background: #000a; border: 1px solid #6a5236; overflow: hidden; }
.ap .tvprog i { display: block; height: 100%; width: var(--p); background: #f3d48a; border-radius: 7px; }
.ap .tvtiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: auto; align-content: start; gap: 8px; flex: none; } /* 줄 높이는 안 내용만큼 — 정해 둔 높이에 가두니 값 칩이 타일 밖으로 흘렀다 */
.ap .tvtile { position: relative; display: grid; justify-items: center; align-content: center; gap: 3px; min-width: 0; min-height: 96px; padding: 8px 3px 6px; border-radius: 12px; border: 1px solid #6a5236; background: #2a2016; color: #f3e6c8; font: inherit; cursor: var(--cur-ptr, pointer); -webkit-tap-highlight-color: transparent; }
.ap .tvtile .tvti { width: clamp(36px, 11vw, 56px); height: clamp(36px, 11vw, 56px); object-fit: contain; }
.ap .tvtile .tvpath { position: absolute; top: 3px; right: 3px; display: flex; align-items: center; font-style: normal; } .ap .tvtile .tvpath b { font-size: 12px; color: #ffd977; margin-left: -3px; text-shadow: 0 1px 2px #000; }
.ap .tvtile .tvpath.mine { filter: drop-shadow(0 0 3px #ffd977); } .ap .tvtile .tvpath.mine b { color: #fff3b0; }
.ap .tvtile .tvopen { position: absolute; top: 3px; left: 3px; display: flex; } .ap .tvtile .tvopen .tvpi { width: 24px; height: 24px; }
.ap .tvpi { width: 20px; height: 20px; object-fit: contain; filter: drop-shadow(0 1px 2px #000); vertical-align: middle; } .ap .tvpathl { white-space: nowrap; color: #ffd977; }
.ap .tvtile b { max-width: 100%; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* 12-24 영어 건물 이름(Recruits' village · Pit-house village)이 좁은 폰에서 말줄임으로 잘렸다 → 영어만 두 줄까지 */
:root:lang(en) .ap .tvtile b { white-space: normal; line-height: 1.1; text-align: center; }
.ap .tvtile small { max-width: 100%; font-size: 11px; color: #d9ccb0; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px; }
.ap .tvtile small .cost { margin: 0; gap: 2px; justify-content: center; font-size: 11px; } .ap .tvtile small .cgi { width: 14px; height: 14px; } .ap .tvtile small .cost .cg { padding: 0 4px 0 2px; font-size: 11px; } .ap .tvtile small .cost .cg i { display: none; }
.ap .tveff { font-style: normal; font-weight: 700; color: #9be37a; text-shadow: 0 1px 0 #000a; white-space: nowrap; }
.ap .tvefft { text-decoration: none; }
.ap .tvfh .tveff { margin-left: 4px; padding: 2px 8px; border-radius: 999px; background: #1f3a18cc; border: 1px solid #6fbf55; font-size: 14px; }
.ap .tvtile .tveff { font-size: 11px; line-height: 1.15; white-space: normal; text-align: center; }
.ap .tvdoes .tveff { font-size: 15px; }
.ap .tvtile.on { border-color: #e0bd78; background: #4a3718; box-shadow: 0 0 0 2px #e0bd78 inset, 0 0 12px #e0bd7866; color: #ffe2a0; }
.ap .tvtile.on::after { content: '✓'; position: absolute; top: 3px; right: 7px; color: #ffe2a0; font-weight: 700; }
.ap .tvtile.lk { opacity: .55; } .ap .tvtile.lk .tvti { filter: grayscale(1); }
.ap .tvtile:active { translate: 0 1px; }
.ap .tvdoes { margin: 0; font-size: 13px; color: #d9ccb0; text-align: center; min-height: 1.4em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.ap .tvlock { flex: 1; display: grid; place-content: center; text-align: center; gap: 6px; } .ap .tvlock p { margin: 0; font-size: 14px; }
/* ④ 맨 아래 큰 단추 하나 — 고르면 금빛 눌린 채 ✓ (메모리 confirm-bar-bottom · wwe-overreaction-ux) */
.ap .tvhave { display: flex; justify-content: center; gap: 12px; margin-bottom: 6px; font-size: 14px; font-weight: 700; color: #f3e6c8; }
.ap .tvhave span { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.ap .tvhave span.no { color: #8f8470; }
.ap .tvhave img { width: 22px; height: 22px; object-fit: contain; }
.ap .tvbar { grid-area: bar; padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px)); background: #1c1610; border-top: 1px solid #3a2c1e; }
.ap .tvgo { width: 100%; min-height: 58px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px 8px; padding: 8px 12px; border-radius: 14px; border: 2px solid #e0bd78; background: #8d6626; color: #fff4dc; font: inherit; font-size: 17px; font-weight: 700; cursor: var(--cur-ptr, pointer); box-shadow: 0 3px 0 #4a3718, 0 6px 14px #000a; -webkit-tap-highlight-color: transparent; }
/* 낮은 폰의 단 올리기: 값·달수는 아래 단추에, 지금 효과는 「+66% → +120%」 줄에 이미 있다. 겹치는 칩을 걷어 앞뒤 그림에 자리를 준다 (12-28) */
@media (max-height: 430px) {
  .ap .tvfh.upg .tveff:not(:has(img)), .ap .tvfh.upg .tvefft { display: none; } /* 여는 병종 그림은 남긴다 */
  .ap .tvchips.upg > :not(.tvgain) { display: none; }
  .ap .tvgo.upg .tvi { display: none; }
}
.ap .tvgo:active { translate: 0 2px; box-shadow: 0 1px 0 #4a3718; }
.ap .tvgo .tvi { width: 26px; height: 26px; }
.ap .tvgo small { flex-basis: 100%; font-size: 12px; font-weight: 400; color: #e8dcc0; }
.ap .tvgo.on { background: #4a3718; color: #ffe2a0; border-color: #ffe2a0; box-shadow: 0 0 0 2px #e0bd78, inset 0 3px 8px #000a; translate: 0 2px; }
.ap .tvgo[aria-disabled="true"] { background: #2a2016; border-color: #6a5236; color: #a3957a; box-shadow: none; }
/* 키가 작은 폰(360x640 쯤) — 판 그림을 줄이고 타일은 세 칸 · 이름만 · 누르면 아래에 설명이 떠서, 구르지 않고 여섯 개가 다 보인다 */
@media (max-height: 700px) and (max-width: 759px) and (orientation: portrait) {
  .ap .tvstage { height: min(calc(100vw * 0.7344), 33dvh); }
  .ap .tvdock { overflow-y: hidden; gap: 5px; padding: 6px 12px; }
  .ap .tvfh { min-height: 24px; } .ap .tvfh > b { font-size: 16px; }
  .ap .tvtiles { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .ap .tvtile { min-height: 64px; padding: 4px 3px; gap: 2px; }
  .ap .tvtile .tvti { width: 32px; height: 32px; }
  .ap .tvtile .tveff, .ap .tvtile small { display: none; }
  .ap .tvtile.lk::before { content: '🔒'; position: absolute; top: 2px; left: 5px; font-size: 11px; }
  .ap .tvdoes { font-size: 12px; min-height: 0; }
  .ap .tvdoes.hint { display: none; }
  .ap .tvdoes .tveff { font-size: 13px; }
  .ap .tvtop { min-height: 44px; padding-top: max(2px, env(safe-area-inset-top, 0px)); padding-bottom: 2px; }
  .ap .tvpband { padding-top: 2px; padding-bottom: 2px; }
  .ap .tvbar { padding: 4px 12px calc(4px + env(safe-area-inset-bottom, 0px)); }
  .ap .tvhave { margin-bottom: 3px; }
  .ap .tvgo { min-height: 48px; padding: 4px 12px; }
}
/* 넓은 가로 화면 — 아래 칸과 단추가 오른쪽 기둥으로 · 판이 세로를 다 쓴다
   (가로로 눕힌 폰 740×360 도 · 760 보다 좁으면 세로 틀로 쌓여 판은 손톱만 하고 지을 타일이 아래로 잘렸다 · 가로 화면 점검 11-22) */
@media (min-width: 560px) and (orientation: landscape) {
  .ap .townv { grid-template-areas: "top dock" "stage dock" "stage bar"; grid-template-columns: 1fr minmax(300px, 36%); grid-template-rows: auto 1fr auto; }
  .ap .townv.hascap { grid-template-areas: "top dock" "band dock" "stage dock" "stage bar"; grid-template-rows: auto auto 1fr auto; } /* 도읍(궁전 띠가 있는 마을)도 같은 두 기둥으로 — 기본 hascap 틀이 이겨 밑으로 쌓였다 */
  .ap .tvstage { height: auto; }
  .ap .tvdock { border-top: 0; border-left: 2px solid #c9a45a; }
  .ap .tvtop { border-right: 1px solid #3a2c1e; }
  .ap .tvx { position: fixed; top: 12px; right: 14px; z-index: 70; width: auto; height: 44px; padding: 0 18px 0 14px; border-radius: 22px; border-width: 2px; font-size: 16px; font-weight: 700; box-shadow: 0 4px 14px #000c; }
  .ap .tvx::after { content: ' ${tr('town.exit')}'; }
  .ap .tvdock { padding-top: 8px; border-top: 64px solid #1c1610; } /* 나가기 단추 자리는 굴리는 판 밖 — 일터 타일이 단추 밑으로 말려 들지 않게 (12-15 landscape-audit town-lot) */
  /* 궁전 판은 위 띠 안에 둔다 (마을 안 보기 곁) · 장수 고르기 상자의 ✕ 는 상자 머리에 그대로 (화면 구석으로 떠 「나가기」로 보였다) */
  .ap .pal2-top .tvx { position: static; height: 38px; padding: 0 14px 0 10px; border-width: 1px; font-size: 14px; box-shadow: none; }
  .ap .cjhd .tvx { position: static; width: 38px; height: 38px; padding: 0; border-radius: 50%; border-width: 1px; font-size: 18px; font-weight: 400; box-shadow: none; }
  .ap .cjhd .tvx::after { content: none; }
  .ap .pal2-top { border-right: 0; }
}
/* 가로로 눕힌 폰 — 오른쪽 기둥이 좁아 타일 넷이면 효과 글·값이 11px 로 여러 줄이었다 · 셋씩 놓고 12px (가로 화면 점검 11-22) */
@media (min-width: 560px) and (orientation: landscape) and (max-height: 500px) {
  .ap .tvtiles { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ap .tvtile .tveff, .ap .tvtile small .cost, .ap .tvtile small .cost .cg { font-size: 12px; }
}
/* 12-01 노치 — 가로로 들면 왼쪽 노치가 마을·궁전의 위 띠 제목(「궁전」)과 「큰 공사」 단추를 가렸다 (landscape-audit --notch) */
@media (orientation: landscape) {
  .ap .tvtop { padding-left: max(10px, env(safe-area-inset-left, 0px)); }
  .ap .pal2-ui { padding-left: max(10px, env(safe-area-inset-left, 0px)); }
  .ap .tvpband { padding-left: max(12px, env(safe-area-inset-left, 0px)); }
}
@media (prefers-reduced-motion: reduce) { .ap .tvveil, .ap .map.tvdive, .ap .map.tvrise, .ap .townv.fresh, .ap .townv.fresh .tvboard, .ap .townov.out .tvboard, .ap .tvarrow, .ap .tvlot2.sel .tvart, .ap .tvmark, .ap .tvmark polygon, .ap .tvmark u, .ap .tvstamp, .ap .tvpuff { animation: none !important; } }
`
