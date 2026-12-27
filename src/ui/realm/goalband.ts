/**
 * 이 장의 목표 띠 — 캠페인 판에서 지도 왼쪽 위에 (CAMPAIGN.md §3). 목표마다 이뤘으면 ✓, 아니면 막대 (숫자 대신 감).
 * 판을 읽기만 한다.
 */
import { chapterOfRegion, chapterTag } from '../../realm/data/campaign.ts'
import { seasonIdx } from '../../realm/calendar.ts'
import { dateLabel } from '../../realm/data/prose.ts'
import { goalState, seasonsLeft } from '../../realm/scenario.ts'
import type { Goal, Realm } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { t, type Key } from '../../i18n/index.ts'
import { nm, rn } from '../../i18n/roman.ts'

const native = (n: number): string => (n === 0 ? '' : n >= 1 && n <= 10 ? t(`gb.n.${n}` as Key) : String(n))

function goalLabel(r: Realm, g: Goal): string {
  switch (g.kind) {
    case 'hold': return t('gb.hold', { list: g.nodes.map((id) => rn(r.nodes[id]?.name ?? id)).join(' · ') })
    case 'submit': {
      // 무엇을 하라는지 또렷이 — 동맹이든 조공이든 (형 10-23: "따르게 하기는 뭐임? 조공 바치게 하란 거야 점령하란 거야")
      const names = g.factions.map((f) => rn(r.factions[f]?.name ?? f)).join(' · ')
      if (g.take === true) return t('gb.takeAll', { names })
      return t(g.how === 'ally' ? 'gb.ally' : g.how === 'tribute' ? 'gb.tribute' : 'gb.allyOrTribute', { names })
    }
    case 'fell': return t('gb.fell', { name: nm(r.heroes[g.hero]?.name ?? g.hero) })
    case 'event': return g.id
    case 'survive': return t('goal.survive', { n: g.seasons })
    case 'trade': return t('gb.trade', { n: native(g.partners) })
  }
}

/** 이번 달에 새로 이룬 이 장의 목표들 — 판이 끝난 달은 끝 화면이 말한다 */
export function goalsReached(prev: Realm, next: Realm): string[] {
  const sc = next.scenario
  if (sc === undefined || (next.outcome ?? null) !== null) return []
  return sc.win.filter((g) => goalState(next, g).done && !goalState({ ...prev, scenario: prev.scenario ?? sc }, g).done).map((g) => goalLabel(next, g))
}

/** 지도 위 그 자리에 뜨는 왕관과 같은 그림 (crowns.ts) */
const GOAL_ICON = `${import.meta.env?.BASE_URL ?? '/'}realm/icon/crown-gold.png`

/** 한 목표에서 아직 못 이룬 자리 — 고을이면 그 고을, 나라면 그 도읍, 장수면 그 장수가 선 곳 */
function targetsOf(r: Realm, g: Goal): string[] {
  const me = r.player
  if (g.kind === 'hold') return g.nodes.filter((id) => r.nodes[id] !== undefined && r.nodes[id]!.owner !== me)
  if (g.kind === 'submit') return g.factions.filter((f) => r.factions[f] !== undefined && !goalState({ ...r, scenario: { id: '', win: [] } } as Realm, { ...g, factions: [f] }).done).flatMap((f) => r.factions[f]?.capital ?? [])
  if (g.kind === 'fell') { const a = Object.values(r.armies).find((x) => x.hero === g.hero); const at = a?.at ?? r.factions[r.heroes[g.hero]?.faction ?? '']?.capital; return at != null ? [at] : [] }
  return []
}

/**
 * 가까운 자리 — 남은 목표 가운데 우리 땅에서 가장 가까운 둘과 걸음 수 (형 12-15 「뭘로 승리하는지 늘 분명해야」 · civ-rim/30 가3).
 * 하나만 짚지 않는다: 고르는 것은 손님 몫. 걸음은 길로 잰다
 */
export function nearGoals(r: Realm, take = 2): Array<{ readonly node: string; readonly steps: number }> {
  const sc = r.scenario ?? chapterOfRegion(r.region ?? 'byeonhan-mini')?.scenario
  if (sc === undefined || r.outcome !== undefined && r.outcome !== null) return []
  const left = new Set(sc.win.flatMap((g) => targetsOf(r, g)))
  if (left.size === 0) return []
  const steps = new Map<string, number>()
  let front = Object.values(r.nodes).filter((n) => n.owner === r.player).map((n) => n.id).sort()
  for (const id of front) steps.set(id, 0)
  for (let k = 1; front.length > 0; k++) {
    const next: string[] = []
    for (const e of Object.values(r.edges)) for (const [a, b] of [[e.a, e.b], [e.b, e.a]] as const) if (steps.get(a) === k - 1 && !steps.has(b)) { steps.set(b, k); next.push(b) }
    front = next
  }
  return [...left].filter((id) => (steps.get(id) ?? 0) > 0).map((node) => ({ node, steps: steps.get(node)! })).sort((a, b) => a.steps - b.steps || (a.node < b.node ? -1 : 1)).slice(0, take)
}

function nearHtml(r: Realm, esc: (s: string) => string): string {
  const near = nearGoals(r)
  if (near.length === 0) return ''
  return `<div class="gnear" title="${t('gb.near')}"><img src="${GOAL_ICON}" alt="${t('gb.near')}">${near.map((x) => `<button class="gnr" data-act="goal-at" data-to="${x.node}">${esc(rn(r.nodes[x.node]!.name).replace(/ Capital$/, ''))} <small>${t('gb.steps', { n: x.steps })}</small></button>`).join('')}</div>`
}

/**
 * 접으면 장 이름과 이룬 수(◆◆◇)만 (형 10-23: "좌상단에 목표는 너무 큰데 좀 열고 닫을 수 있게") — 머리를 누르면 열고 닫는다.
 * 접었는지는 이 기기에만 기억한다 (app.ts goal-fold)
 */
export function goalBandHtml(r: Realm, esc: (s: string) => string, folded = false): string {
  const ch = chapterOfRegion(r.region ?? 'byeonhan-mini')
  const sc = r.scenario ?? ch?.scenario // 옛 배우는 판 저장엔 장이 안 얹혀 있다
  if (ch === undefined || sc === undefined) return ''
  const done = r.outcome?.kind === 'win'
  const states = sc.win.map((g) => done || goalState({ ...r, scenario: sc }, g).done)
  const marks = states.map((ok) => (ok ? '◆' : '◇')).join('')
  // 낮은 폰 화면에서는 남은 계절을 머리에 — 한 줄을 아껴 왼쪽 아래 단추를 안 덮는다 (12-27). 넓은 화면은 아래 줄 그대로
  const left = done ? null : seasonsLeft({ ...r, scenario: sc })
  const clock = left === null ? '' : `<small class="gbt${left <= 2 ? ' warn' : ''}" aria-label="${esc(t('goal.left', { n: left }))}">⏳ ${left}</small>`
  let h = `<button class="gbh" data-act="goal-fold" aria-expanded="${folded ? 'false' : 'true'}"><small>${chapterTag(ch.n)}</small><b>${esc(ch.name)}</b><span class="gmk">${folded ? marks : ''}</span>${clock}<i class="gfold">${folded ? '▸' : '▾'}</i></button>`
  // 접어도 가까운 자리 둘은 남는다 — 다음에 어디로 갈지는 늘 보인다
  const raid = r.malgalRaid
  const warning = raid == null ? ''
    : `<button type="button" class="gb-malgal" data-act="malgal-open">${esc(t('malgal.mapWarning', { place: rn(r.nodes[raid.node]?.name ?? ''), date: dateLabel(r, raid.due + 1) }))}</button>`
  if (folded) return h + warning + nearHtml(r, esc)
  return h + warning + goalRowsHtml(r, esc) + nearHtml(r, esc)
}

/**
 * 자유 판의 목표 띠 (12-25 점검: 첫 달에 목표가 안 보여 일곱 달 동안 다음 달만 눌렀다). 장의 띠와 같은 자리·같은 모양 ·
 * 줄은 셋: 이기는 조건(내 길을 골랐으면 그 길) · 가장 가까운 적 · 다음 할 일 (near·step 은 firststep.ts)
 */
export function freeBandHtml(esc: (s: string) => string, folded: boolean, g: { readonly held: number; readonly need: number; readonly path?: { readonly name: string; readonly share: number } | undefined; readonly near: string; readonly step: string }): string {
  const h = `<button class="gbh" data-act="goal-fold" aria-expanded="${folded ? 'false' : 'true'}"><b>${t('gf.h')}</b><i class="gfold">${folded ? '▸' : '▾'}</i></button>`
  const share = g.path?.share ?? g.held / Math.max(1, g.need)
  const line = g.path !== undefined ? t('gf.path', { path: g.path.name, n: Math.round(share * 100) }) : `${t('gf.goal', { need: g.need })} ${g.held}/${g.need}`
  // 누르면 이기는 길 넷이 있는 나라 판 — 길이 여럿인 줄 모르고 정복만 했다 (형 12-15 「제일중요한 승리관련된게 숨겨져 있음」)
  const goal = `<button class="gbr gbgo" data-act="paths-go" data-tip="${esc(t('gf.tip'))}"><span class="gck">◇</span><span>${esc(line)}<i class="gbar"><i style="width:${Math.round(Math.min(1, share) * 100)}%"></i></i></span><i class="gbmore"><span>${t('gf.more')}</span> ▸</i></button>`
  return h + (folded ? '' : goal) + g.near + g.step
}

/** 장의 목표 줄들 — 좌상단 띠와 나라 판의 「이 장의 승리 조건」이 같이 쓴다 */
export function goalRowsHtml(r: Realm, esc: (s: string) => string): string {
  const ch = chapterOfRegion(r.region ?? 'byeonhan-mini')
  const sc = r.scenario ?? ch?.scenario
  if (sc === undefined) return ''
  const done = r.outcome?.kind === 'win'
  let h = ''
  for (const g of sc.win) {
    const st = goalState({ ...r, scenario: sc }, g)
    const ok = st.done || done
    const bar = ok ? '' : `<i class="gbar"><i style="width:${Math.round((st.have / Math.max(1, st.need)) * 100)}%"></i></i>`
    const tip = g.kind === 'submit' && g.take === true ? ` data-tip="${t('gb.tipTake')}"`
      : g.kind === 'submit' ? ` data-tip="${t('gb.tipSubmit')}"`
      : g.kind === 'trade' ? ` data-tip="${t('gb.tipTrade')}"` : ''
    h += `<div class="gbr${ok ? ' ok' : ''}"${tip}><span class="gck">${ok ? '✓' : '◇'}</span><span>${esc(goalLabel(r, g))}${bar}</span></div>`
  }
  // 2장 동부여 추격군 — 처음 몇 계절 (ai.pursuing)
  // 3장 — 칼을 덜 뽑는 장. 규칙은 늘 보이게 (메모리: 규칙은 지도에 보이게)
  if (sc.id === 'seorabeol' && !done) h += `<div class="gbr gleft warn" data-tip="${t('gb.seoraTip')}"><span class="gck">⚔</span><span>${t('gb.seoraTxt')}</span></div>`
  // 4장 — 탈해는 처음 유예(aiGrace)가 끝나면 배를 타고 망산도로 건너온다 (ai.spared)
  if (sc.id === 'gujibong' && !done && r.factions['tahae'] !== undefined && Object.values(r.nodes).some((n) => n.owner === 'tahae')) {
    const wait = P.realm.aiGrace - seasonIdx(r)
    h += `<div class="gbr gleft warn" data-tip="${t('gb.tahaeTip')}"><span class="gck">⚓</span><span>${wait > 0 ? t('gb.tahaeWait', { n: wait }) : t('gb.tahaeNow')}</span></div>`
  }
  // 5장 — 부여 도읍 앞 수렁: 갈대 덮인 여울이라 장마(7·8월)엔 막히고 숨어 들기 좋다 (calendar.blockedWhy · 은폐)
  if (sc.id === 'daemusin' && !done) h += `<div class="gbr gleft warn" data-tip="${t('gb.daemuTip')}"><span class="gck">≋</span><span>${t('gb.daemuTxt')}</span></div>`
  if (sc.id === 'jumong' && !done && seasonIdx(r) < P.realm.pursuitSeasons) h += `<div class="gbr gleft warn" data-tip="${t('gb.jumongTip')}"><span class="gck">⚠</span><span>${t('gb.jumongTxt', { n: P.realm.pursuitSeasons - seasonIdx(r) })}</span></div>`
  const left = seasonsLeft({ ...r, scenario: sc })
  if (left !== null && !done) h += `<div class="gbr gleft gtime${left <= 2 ? ' warn' : ''}"><span class="gck">⏳</span><span>${t('goal.left', { n: left })}</span></div>`
  return h
}

export const GOAL_CSS = `
.ap .gb-malgal { display: block; width: 100%; min-height: 28px; padding: 3px 8px; color: #ffd2b9; background: #482019; border: 1px solid #965443; border-radius: 4px; font: inherit; font-size: 12px; text-align: left; }
/* 장의 겨루기 단추 (app.contestHtml) — 목표 띠 밑 */
.ap .goalb .gcontest { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; width: 100%; box-sizing: border-box; margin-top: 6px; padding: 7px 10px; border-radius: 10px; border: 1.5px solid #ffd27a; background: linear-gradient(#5a3a14, #2a1a0a); color: #ffe7b0; font: inherit; font-weight: 800; font-size: 13.5px; text-align: left; cursor: var(--cur-ptr, pointer); box-shadow: 0 0 12px #ffd27a66; animation: gcpulse 1.4s ease-in-out infinite alternate; }
.ap .goalb .gcontest small { font-weight: 500; font-size: 11px; color: #e8d4a8; }
.ap .goalb .gcontest.done { cursor: var(--cur-def, default); animation: none; box-shadow: none; border-color: #8a7050; background: #2a1d10; } .ap .goalb .gcontest.done.won { border-color: #9fd18b; color: #d8ffc8; }
@keyframes gcpulse { to { box-shadow: 0 0 22px #ffd27acc; } }
@media (prefers-reduced-motion: reduce) { .ap .goalb .gcontest { animation: none; } }
.ap .goalb { position: absolute; left: 12px; top: calc(var(--toph) + var(--legh) + 8px); z-index: 5; max-width: min(260px, 60vw);
  border: 10px solid transparent; border-image: url(__ART__ui/card.png?v=1) 24 fill / 10px stretch; padding: 0 4px 2px; filter: drop-shadow(0 4px 10px #000a); }
.ap .goalb:empty { display: none; }
/* 낱말 가운데서 끊지 않는다 (형 10-23: "목표 부분에 줄바꿈 제대로 안 돼서 텍스트가 이상하게 줄바꿈") */
.ap .goalb { word-break: keep-all; overflow-wrap: anywhere; }
.ap .goalb .gbh { display: flex; align-items: baseline; gap: 6px; margin: 0 0 3px; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: var(--cur-ptr, pointer); width: 100%; text-align: left; }
.ap .goalb .gbh .gmk { color: #e8c070; font-size: 11px; letter-spacing: 1px; } .ap .goalb .gbh .gfold { margin-left: auto; font-style: normal; color: #c9b88e; font-size: 12px; }
.ap .goalb.folded .gbh { margin: 0; } @media (hover: hover) and (pointer: fine) { .ap .goalb .gbh { min-height: 24px; } }
/* 좁은 가로 화면에서는 판이 폭을 다 덮는다: 판 뒤로 띠 윗동이 삐져나와 겹쳤다 · 고을 둘레 단추도 띠 위로 올라온다 */
@media (orientation: landscape) and (max-width: 899px) { .ap.sheet-open .goalb, .ap:has(.nring) .goalb { display: none; } }
@media (pointer: coarse) { .ap .goalb .gbh { min-height: 36px; align-items: center; margin: -8px 0 -5px; } }
.ap .goalb .gbh small { font-size: 11px; color: #c9b88e; letter-spacing: .08em; } .ap .goalb .gbh b { font-family: var(--serif); font-size: 14px; color: #f3d48a; }
.ap :is(.goalb, .chapg) .gbr { display: flex; gap: 6px; font-size: 12.5px; color: #e9e2d4; line-height: 1.35; margin: 2px 0; }
.ap :is(.goalb, .chapg) .gbr .gck { flex: none; width: 14px; text-align: center; color: #c9a45a; }
.ap .goalb button.gbgo { width: 100%; min-height: 30px; align-items: center; padding: 0; border: 0; background: none; font: inherit; font-size: 12.5px; text-align: left; cursor: var(--cur-ptr, pointer); } .ap .goalb button.gbgo:active { color: #fff3d6; }
.ap .goalb .gbgo > span:nth-child(2) { flex: 1; min-width: 0; } .ap .goalb .gbmore { flex: none; font-style: normal; font-size: 11px; color: #e8c070; white-space: nowrap; }
@media (max-height: 400px) { .ap .goalb .gbmore > span { display: none; } }
.ap :is(.goalb, .chapg) .gbr.ok { color: #b9d9a6; } .ap :is(.goalb, .chapg) .gbr.ok .gck { color: #8fd07a; }
.ap :is(.goalb, .chapg) .gbr.gleft { color: #c8bea8; } .ap :is(.goalb, .chapg) .gbr.gleft.warn { color: #f0a080; }
.ap :is(.goalb, .chapg) .gbar { display: block; height: 4px; margin-top: 3px; border-radius: 2px; background: #0007; overflow: hidden; }
.ap :is(.goalb, .chapg) .gbar > i { display: block; height: 100%; background: linear-gradient(90deg, #8a6a3a, #e8c070); }
.ap .goalb .gnear { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 5px; margin: 5px 0 2px; }
.ap .goalb .gnear > img { width: 20px; height: 15px; object-fit: contain; }
.ap .goalb .gnr { min-height: 30px; min-width: 76px; padding: 4px 5px; white-space: nowrap; border: 1px solid #8a7347; border-radius: 6px; background: #1b1410cc; color: #f3e6c8; font: inherit; font-size: 11.5px; cursor: var(--cur-ptr, pointer); }
.ap .goalb .gnr small { color: #e8c070; font-size: 11px; } .ap .goalb .gnr:active { background: #3a2a16; }
.ap .goalb .gfstep { display: block; width: 100%; box-sizing: border-box; min-height: 36px; margin: 4px 0 2px; padding: 5px 7px; border: 1px solid #e0b860; border-radius: 6px; background: #2a1f10; color: #ffe6b0; font: inherit; font-size: 12.5px; line-height: 1.3; text-align: left; }
.ap .goalb .gfstep b { color: #f3d48a; } .ap .goalb button.gfstep { cursor: var(--cur-ptr, pointer); } .ap .goalb button.gfstep:active { background: #3a2a16; }
.ap .goalb div.gfstep { border-color: #6a5236; }
.ap.choosing .goalb { display: none; }
.ap .goalb .gbh .gbt { display: none; white-space: nowrap; }
/* 낮은 폰 화면: 띠가 길어 왼쪽 아래 단추를 덮었다 — 남은 계절은 머리로, 겨루기 청은 위 띠의 단추로 (12-27) */
@media (orientation: landscape) and (max-height: 520px) {
  .ap .goalb .gbh .gbt { display: inline; margin-left: auto; color: #e8dcc0; letter-spacing: 0; } .ap .goalb .gbh .gbt.warn { color: #f0a080; } .ap .goalb .gbh .gbt + .gfold { margin-left: 4px; }
  .ap .goalb .gbr.gtime, .ap .goalb .gcontest.done, .ap:has(.legend .ctp) .goalb .gcontest { display: none; }
}
@media (orientation: landscape) and (max-height: 380px) {
  .ap:not(.choosing) .goalb { margin-top: -5px; } .ap .goalb .gnear { margin: 2px 0 1px; } .ap .goalb .gfstep { min-height: 33px; margin: 2px 0 0; padding: 4px 7px; }
}
@media (orientation: landscape) and (max-height: 368px) { .ap .goalb .gbr.gleft.warn { display: none; } }
`
