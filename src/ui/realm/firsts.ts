import { P } from '../../tune/params.ts'
import { t, type Key } from '../../i18n/index.ts'

export interface First {
  readonly id: string
  /** 기능을 실제로 여는 조작 */
  readonly sel: string
  readonly title: string
  readonly text: string
  /** 「자세히」로 열 설명 (app GUIDE 의 열쇠) */
  readonly guide?: string
}

export const FIRSTS: readonly First[] = [
  { id: 'chief', sel: '.nring [data-act="nr-chief"].empty', get title() { return t('first.chief.title') }, get text() { return t('first.chief.text') }, guide: 'post' },
  { id: 'guard', sel: '.grdap', get title() { return t('first.guard.title') }, get text() { return t('first.guard.text') } },
  { id: 'place', sel: '.sheet [data-act="pl-open"]', get title() { return t('first.place.title') }, get text() { return t('first.place.text') }, guide: 'place' },
  { id: 'exp', sel: '.cmdc[data-job="exp"]:not(.off)', get title() { return t('first.exp.title') }, get text() { return t('first.exp.text') } },
  { id: 'wed', sel: '.cmdc[data-job="wed"]:not(.off)', get title() { return t('first.wed.title') }, get text() { return t('first.wed.text') } },
  { id: 'relic', sel: '[data-act="tomb-pick"]', get title() { return t('first.relic.title') }, get text() { return t('first.relic.text') } },
  // 배우는 판에서 뺀 넷 — 처음 열 때 그 단추 곁에 한 번 (FIRST-HOUR-20261122 TOP 5 · 배우는 판 14단계 → 10단계)
  { id: 'build-moat', sel: '.defcard [data-act="build"][data-what="moat"]:not([aria-disabled])', get title() { return t('first.moat.title') }, get text() { return t('first.moat.text') } },
  { id: 'build', sel: '.defcard [data-act="build"][data-what="palisade"]:not([aria-disabled])', get title() { return t('first.build.title') }, get text() { return t('first.build.text') } },
  { id: 'envoy', sel: '[data-act="compose"]', get title() { return t('first.envoy.title') }, get text() { return t('first.envoy.text') }, guide: 'envoy' },
  { id: 'rite', sel: '[data-act="rite"]', get title() { return t('first.rite.title') }, get text() { return t('first.rite.text') } },
  { id: 'plot', sel: '[data-act="plot-open"]', get title() { return t('first.plot.title') }, get text() { return t('first.plot.text') }, guide: 'plot' },
  { id: 'raid', sel: '[data-act="raid-bounty"],[data-act="raid-stage"]', get title() { return t('first.raid.title') }, get text() { return t('first.raid.text') } },
  { id: 'raidgo', sel: '[data-act="raid-stage"]', get title() { return t('first.raidgo.title') }, get text() { return t('first.raidgo.text') } },
]

/** The same short entry is used at the point of action and in the guide. */
export const ACTION_LESSONS = [
  ['look', '[data-act="home"]'], ['march', '[data-act="tok"]'],
  ['council', '[data-act="strat-x"]'], ['persuade', '[data-act="persuade"]'],
  ['talk', '[data-act="dp-sel"]'], ['draft', '[data-act="draft"],[data-act="nr-draft"],[data-act="tab"][data-tab="draft"]'],
  ['settle', '[data-act="party"]'], ['scout', '[data-act="scout"]'],
] as const

export const GUIDE_TABS = ['army', 'people', 'diplo', 'heroes', 'nation', 'palace'] as const

export function lessonText(id: string): {title:string; text:string} | undefined {
  const tab = GUIDE_TABS.find(name => id === 'tab-' + name)
  if (tab) return {title:t(`tab.${tab}`), text:t(`tab.${tab}.more`)}
  if (id === 'field') return {title:t('learn.field'), text:t('learn.fieldTip')}
  if (id === 'raid') return {title:t('first.raid.title'), text:t('learn.raidTip')}
  if (ACTION_LESSONS.some(([key]) => key === id)) return {title:t(`tut.${id}.name` as Key), text:t(`learn.${id}` as Key)}
  return FIRSTS.find(f => f.id === id)
}

const sessionSeen = new Set<string>()

/** 처음 한 번만 — 판 안 제목 밑에 적을 설명 한 줄. 이미 봤으면 '' (떠 있는 상자는 판 제목과 장수 이름을 덮었다 · 12-26) */
export function firstLine(id: string): string {
  const entry = lessonText(id)
  const key = 'use:' + id
  const seen = loadFirsts()
  if (!entry || seen.has(key) || sessionSeen.has(key)) return ''
  seen.add(key)
  if (!saveFirsts(seen)) sessionSeen.add(key)
  return entry.text
}

/** 설명 한 줄을 판 제목 바로 밑에 끼운다 — 제목으로 시작하지 않는 판(나라)은 맨 위에 */
export function withFirstLine(body: string, line: string): string {
  if (line === '') return body
  const p = `<p class="tabfirst">${line}</p>`
  const end = body.startsWith('<h3') ? body.indexOf('</h3>') : -1
  return end < 0 ? p + body : body.slice(0, end + 5) + p + body.slice(end + 5)
}

export function showFirstUse(id: string, header?: HTMLElement | null): void {
  const entry = lessonText(id)
  const key = 'use:' + id
  const seen = loadFirsts()
  if (!entry || seen.has(key) || sessionSeen.has(key)) return
  document.querySelector('[data-first-use]')?.remove()
  const el = document.createElement('aside')
  el.dataset['firstUse'] = id
  el.setAttribute('role', 'status')
  if (header) {
    el.className = 'council-lesson'
    el.textContent = entry.text
    header.append(el)
  } else {
    el.style.cssText = 'position:fixed;z-index:2147483600;left:50%;top:clamp(52px,13vh,84px);transform:translateX(-50%);width:max-content;max-width:min(430px,86vw);box-sizing:border-box;padding:10px 15px;border:1px solid #ad9165;border-radius:7px;background:#201d18f5;color:#f6efdf;font:15px/1.5 system-ui;box-shadow:0 3px 16px #0008;pointer-events:none'
    const title = document.createElement('strong')
    title.style.cssText = 'display:block;color:#f0cf8d'
    title.textContent = entry.title
    el.append(title, document.createTextNode(entry.text))
    document.body.append(el)
  }
  seen.add(key)
  if (!saveFirsts(seen)) sessionSeen.add(key)
  // 글을 읽을 만큼만 · 어디든 누르면 바로 걷힌다. 누름은 막지 않는다 (12-25 조사: 8.5초 동안 화면을 덮고 눌러도 안 걷혔다)
  const R = P.realm
  const away = (): void => { window.clearTimeout(timer); document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', away, true); el.remove() }
  const timer = window.setTimeout(away, Math.max(R.noticeMinMs, R.noticeBaseMs + entry.text.length * R.noticePerCharMs))
  window.setTimeout(() => { if (el.isConnected) { document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', away, true) } }, 0)
}

const KEY = 'hanbal.realm.firsts'

export function loadFirsts(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch { return new Set() }
}

export function saveFirsts(seen: ReadonlySet<string>): boolean {
  try { localStorage.setItem(KEY, JSON.stringify([...seen])); return true } catch { return false }
}
