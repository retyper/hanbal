/**
 * 전장 실험실 (lab.html · docs/realm/battle-study/56-lab.md) — 왼쪽 「판 짜기」 서랍과 아래 「기록」 판. DOM 이다. sim 을 모른다.
 * 판 짜임과 기록은 브라우저 저장소의 열쇠 하나(LAB_KEY)에만 둔다 — 다른 열쇠는 읽지도 지우지도 않는다 (clear() 금지).
 * 기록은 판이 끝날 때마다 한 줄 · LAB_REC_MAX 줄까지 (넘으면 오래된 것부터 뺀다).
 */
import { t, type Key } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import { PRACTICES, practiceConfig } from './practice.ts'
import { PRACTICE_GROUND, LAB_DEFAULT, LAB_MAPS, LAB_PRESETS, LAB_REINF, LAB_SCENES, labMap, type LabConfig, type LabSide } from './scenario.ts'
import { DUO_HEROES, DUOS, FIELD_SEASONS, type DuoId, type FieldSeason, type LiveReinf } from './types.ts'
import { duoFace } from './mainDuo.ts'
import { LAB_BOTS, type LabBotSum } from './labbots.ts'

export const LAB_KEY = 'zz.field.lab'
export const LAB_REC_MAX = 500

/** 판 하나의 기록 (56 §2) — 다시 돌리기에 쓰는 입력 줄(inputs)까지 */
export interface LabRecord {
  at: string
  build: string
  cfg: LabConfig
  seed: number
  sec: number
  winner: number
  end: string
  morale: [number, number]
  killed: number
  lost: number
  flankHits: number
  inputs: string
  /** 5초마다 [틱, 우리 사기, 적 사기, 우리 사람, 적 사람] */
  samples: number[][]
  /** 사건 [틱, 종류, 편, 대 id, 맞은 대 id(없으면 -1)] — flankHit · rout · regroup · heroDown · sideBreak · gateBreak · blocked */
  events: Array<[number, string, number, number, number]>
  /** 자리마다 명령 수 (g 0 가운데 · 1 뒷줄 · 2 위 날개 · 3 대장 · 4 아래 날개) */
  orders: number[]
  pauses: number
  pausedSec: number
  fastSec: number
  /** 결과 한 줄 (무엇이 먹혔나 / 왜 졌나) */
  line?: string
}
/** 봇 기준 하나 (판 짜임 열쇠마다 · 봇마다 묶음) */
interface Base { n: number; sums: Record<string, LabBotSum> }
interface Store { v: 1; cfg: LabConfig | null; recs: LabRecord[]; base?: Record<string, Base> }
/** 봇 기준을 몇 판씩 · 몇 짜임까지 남기나 */
const BASE_N = 40, BASE_KEEP = 30

function load(): Store {
  try {
    const raw = localStorage.getItem(LAB_KEY)
    const s = raw === null ? null : JSON.parse(raw) as Store
    if (s !== null && s.v === 1 && Array.isArray(s.recs)) return s
  } catch { /* 저장 칸이 막혔거나 깨졌으면 빈 것으로 (지우지 않는다) */ }
  return { v: 1, cfg: null, recs: [] }
}
function save(s: Store): void {
  try { localStorage.setItem(LAB_KEY, JSON.stringify(s)) } catch { /* 저장 못 해도 판은 돈다 */ }
}
/** 저장해 둔 판 짜임 (없으면 null) */
export const savedLabConfig = (): LabConfig | null => { const c = load().cfg; return c === null ? null : { ...LAB_DEFAULT, ...c } }

export interface LabHandlers {
  /** 짠 대로 판을 새로 세운다 (준비 화면 · 같은 씨앗) */
  onApply(cfg: LabConfig): void
  /** 서랍이 열리거나 닫혔다 (카메라가 비켜 담을 폭이 바뀐다) */
  onLayout(): void
}
export interface Lab {
  /** 끝난 판 한 줄을 더한다 */
  record(r: LabRecord): void
  /** 판 짜기 서랍을 열고 닫는다 (싸움이 시작되면 닫힌다) */
  open(show: boolean): void
}

const GOLD = '#ffd27a'
const CSS = `
#lab-side{position:absolute;left:0;top:60px;bottom:250px;width:300px;max-width:calc(100vw - 48px);overflow:auto;background:#10140df2;border:1px solid ${GOLD}66;border-left:0;border-radius:0 10px 10px 0;padding:10px 12px;box-sizing:border-box;z-index:8;font-size:13px;color:#f3ecd8}
@media (max-height:540px){#lab-side{bottom:calc(8px + env(safe-area-inset-bottom))}}
#lab-side[hidden]{display:none}
#lab-side h3{margin:10px 0 4px;font-size:13px;color:${GOLD}}
#lab-side h3:first-child{margin-top:0}
#lab-side .lab-row{display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin:3px 0}
#lab-side .lab-row span{min-width:64px}
#lab-side button,#lab-rec button{font:inherit;color:#f3ecd8;background:#0b1a2ecc;border:1px solid #2f8cff88;border-radius:6px;padding:5px 8px;min-height:30px}
#lab-side button.on{border-color:${GOLD};color:${GOLD}}
#lab-side select,#lab-side input{font:inherit;background:#0b1a2e;color:#f3ecd8;border:1px solid #fff4;border-radius:5px;padding:3px 4px}
#lab-side .lab-links a{color:#eedbae;padding:4px 6px}
#lab-practice{width:100%;min-height:36px}
#lab-side input[type=number]{width:70px}
#lab-side .lab-go{background:${GOLD};color:#1a1305;border:0;font-weight:700}
#lab-side .lab-duo{display:flex;gap:4px;align-items:center;width:100%;margin:4px 0;text-align:left;line-height:1.35;word-break:keep-all}
#lab-side .lab-duo img{width:40px;height:48px;object-fit:cover;object-position:top}
#lab-side .lab-duo img+img{margin-left:-14px}
#lab-side .lab-duo.on{background:#3a2c0c;border-width:2px}
#lab-side small{color:#f3ecd8aa}
#lab-side .lab-base div{display:inline-block;margin-right:10px}
#lab-side .lab-base b{color:#ffd27a}
#lab-tab{position:absolute;left:0;top:60px;z-index:9;font:inherit;font-size:13px;color:#1a1305;background:${GOLD};border:0;border-radius:0 8px 8px 0;padding:8px 6px;min-width:36px;writing-mode:vertical-rl}
#lab-side:not([hidden])~#lab-tab,#lab-side:not([hidden])~#lab-recbtn{left:min(300px,calc(100vw - 48px))}
#lab-recbtn{position:absolute;left:0;top:170px;z-index:9;font:inherit;font-size:13px;color:#f3ecd8;background:#0b1a2ee6;border:1px solid ${GOLD}88;border-left:0;border-radius:0 8px 8px 0;padding:8px 6px;min-width:36px;writing-mode:vertical-rl}
#lab-rec{position:absolute;left:0;right:0;bottom:0;height:60vh;overflow:auto;background:#10140df7;border-top:1px solid ${GOLD}88;z-index:21;padding:10px 14px;box-sizing:border-box;font-size:12px;color:#f3ecd8}
#lab-rec[hidden]{display:none}
#lab-rec .lab-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
#lab-rec .lab-bar b{font-size:14px;color:${GOLD};margin-right:auto}
#lab-rec table{border-collapse:collapse;margin:4px 0 12px}
#lab-rec th,#lab-rec td{border-bottom:1px solid #fff2;padding:3px 8px;text-align:right;white-space:nowrap}
#lab-rec th{color:${GOLD};font-weight:600}
#lab-rec td:first-child,#lab-rec th:first-child{text-align:left}
`
const FRONT_KINDS = ['spear', 'pike', 'shield', 'axe', 'militia'] as const
const BOW_KINDS = ['bow', 'crossbow', 'slinger', 'firebow'] as const
const HORSE_KINDS = ['horse', 'scout'] as const
const MEN_MAX = 3000
/** 원군 줄의 칸 이름 */
const REINF_FIELDS: readonly string[] = ['rOn', 'rKind', 'rMen', 'rWhen', 'rSec', 'rEdge']

/** 군 한 편을 짧게: 「창600 활300 기300」 */
export function armyLabel(l: LabSide): string {
  return `${t(`lab.kind.${l.front.kind}` as Key)}${l.front.men} ${t(`lab.kind.${l.bows.kind}` as Key)}${l.bows.men} ${t(`lab.kind.${l.horseKind ?? 'horse'}` as Key)}${l.horse}`
}
const total = (l: LabSide): number => l.front.men + l.bows.men + l.horse

/** firstVisit: 저장해 둔 짜임이 없으면(처음 온 사람) 서랍을 열어 둔 채 시작 · showDuo: 장수 짝 고르기를 보이나 (군대 편성 판이 켜지면 안 보인다 · lab.html?duo 면 보인다) */
export function mountLab(root: HTMLElement, first: LabConfig, firstVisit: boolean, h: LabHandlers, showDuo = true): Lab {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.append(style)
  let cfg: LabConfig = structuredClone(first)
  const side = document.createElement('div'); side.id = 'lab-side'; side.hidden = !firstVisit
  const tab = document.createElement('button'); tab.id = 'lab-tab'; tab.type = 'button'; tab.textContent = t('lab.panel')
  const recBtn = document.createElement('button'); recBtn.id = 'lab-recbtn'; recBtn.type = 'button'
  const rec = document.createElement('div'); rec.id = 'lab-rec'; rec.hidden = true
  root.append(side, tab, recBtn, rec)
  let clearArmed = false

  const num = (v: string, lo: number, hi: number, step = 100): number => { const n = Math.round(Number(v) / step) * step; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo }
  const sideHtml = (s: 0 | 1): string => {
    const l = cfg.sides[s]
    const opts = (kinds: readonly string[], cur: string): string => kinds.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${t(`lab.kind.${k}` as Key)}</option>`).join('')
    return `<h3>${t(s === 0 ? 'lab.ours' : 'lab.foe')} <small>${total(l)}</small></h3>
<div class="lab-row">${(Object.keys(LAB_PRESETS) as Array<keyof typeof LAB_PRESETS>).map(p => `<button type="button" data-preset="${p}" data-side="${s}">${t(`lab.preset.${p}` as Key)}</button>`).join('')}</div>
<div class="lab-row"><span>${t('lab.slot.1')}</span><select data-f="frontKind" data-side="${s}">${opts(FRONT_KINDS, l.front.kind)}</select><input type="number" step="10" min="100" max="${MEN_MAX}" value="${l.front.men}" data-f="frontMen" data-side="${s}"></div>
<div class="lab-row"><span>${t('lab.slot.2')}</span><select data-f="bowsKind" data-side="${s}">${opts(BOW_KINDS, l.bows.kind)}</select><input type="number" step="10" min="0" max="${MEN_MAX}" value="${l.bows.men}" data-f="bowsMen" data-side="${s}"></div>
<div class="lab-row"><span>${t('lab.slot.34')}</span><select data-f="horseKind" data-side="${s}">${opts(HORSE_KINDS, l.horseKind ?? 'horse')}</select><input type="number" step="10" min="0" max="${MEN_MAX}" value="${l.horse}" data-f="horse" data-side="${s}"><small>${t('lab.wingNote')}</small></div>
<div class="lab-row"><span>${t('lab.slot.5')}</span><span>${t('lab.hero')}</span></div>
${engineHtml(s)}${reinfHtml(s)}`
  }
  /** 투석기 수 — 성벽이 있는 땅에서 치는 편에만 */
  const engineHtml = (s: 0 | 1): string => {
    const fort = labMap(cfg.map, cfg.seed, cfg.season, cfg.ground).fort
    if (!fort || fort.side === s) return ''
    const n = cfg.engines?.[s] ?? 0
    return `<div class="lab-row"><label>${t('lab.engines')} <select data-f="engines" data-side="${s}">${Array.from({ length: P.field.engineMax + 1 }, (_, i) => `<option value="${i}"${i === n ? ' selected' : ''}>${i}</option>`).join('')}</select></label><small>${t('lab.enginesNote')}</small></div>`
  }
  /** 우리 장수 짝 — 하나를 누르면 켜지고 다시 누르면 꺼진다 */
  const duoHtml = (): string => `<h3>${t('lab.duo')}</h3>${DUOS.map(d => `<button type="button" class="lab-duo${cfg.duo?.[0] === d ? ' on' : ''}" aria-pressed="${cfg.duo?.[0] === d}" data-duo="${d}">${DUO_HEROES[d].map(h => `<img src="${duoFace(h)}" alt="">`).join('')}<span><b>${t(`lab.duo.${d}`)}</b><br>${t(`lab.duo.${d}.rule`, { n: P.field.duoMarkSec })}</span></button>`).join('')}`
  /** 원군 줄 — 켜고 끄기 · 병종 · 사람 · 오는 때(우리는 R 로 부르면 / 정한 초 · 적은 정한 초) · 가장자리 */
  const reinfHtml = (s: 0 | 1): string => {
    const r = cfg.reinf?.[s] ?? null
    const head = `<div class="lab-row"><label><input type="checkbox" data-f="rOn" data-side="${s}"${r !== null ? ' checked' : ''}> ${t('lab.reinf')}</label>`
    if (s === 0 && cfg.rescue) return ''
    if (r === null) return head + '</div>'
    const kinds = [...FRONT_KINDS, ...BOW_KINDS, ...HORSE_KINDS].map(k => `<option value="${k}"${k === r.kind ? ' selected' : ''}>${t(`lab.kind.${k}` as Key)}</option>`).join('')
    const when = (s === 0 ? [['call', 'lab.reinf.call'], ['sec', 'lab.reinf.atSec']] : [['sec', 'lab.reinf.atSec']]).map(([v, k]) => `<option value="${v}"${(v === 'call') === (r.sec < 0) ? ' selected' : ''}>${t(k as Key)}</option>`).join('')
    const edges = [0, 1, 2].map(e => `<option value="${e}"${e === r.edge ? ' selected' : ''}>${t(`lab.reinf.edge.${e}` as Key)}</option>`).join('')
    return head + `<select data-f="rKind" data-side="${s}">${kinds}</select><input type="number" step="100" min="100" max="${MEN_MAX}" value="${r.men}" data-f="rMen" data-side="${s}"></div>
<div class="lab-row"><span>${t('lab.reinf.when')}</span><select data-f="rWhen" data-side="${s}">${when}</select><input type="number" step="5" min="0" max="300" value="${r.sec < 0 ? r.callSec : r.sec}" data-f="rSec" data-side="${s}"><small>${t('lab.sec')}</small><select data-f="rEdge" data-side="${s}">${edges}</select></div>`
  }
  const fieldUrl = new URL(location.href)
  let practiceId = fieldUrl.searchParams.get('practice') ?? ''
  const setPracticeId = (id: string, season?: FieldSeason): void => {
    practiceId = id
    const picker = side.querySelector<HTMLSelectElement>('#lab-practice')
    if (picker) picker.value = id
    const url = new URL(location.href)
    if (id) url.searchParams.set('practice', id)
    else url.searchParams.delete('practice')
    if (season) url.searchParams.set('season', season)
    else url.searchParams.delete('season')
    history.replaceState(null, '', url)
  }
  const picker = (): string => {
    const opts = (['relief','ground','siege','season','tactics'] as const).map(group =>
      `<optgroup label="${t(`lab.practice.${group}`)}">${PRACTICES.filter(p => p.group === group).map(p =>
        `<option value="${p.id}"${p.id === practiceId ? ' selected' : ''}>${t(p.label)}</option>`).join('')}</optgroup>`).join('')
    return `<h3><label for="lab-practice">${t('lab.practice')}</label></h3><select id="lab-practice"><option value="" disabled${practiceId ? '' : ' selected'}>${t('lab.practice.choose')}</option>${opts}</select><div class="lab-row lab-links"><a href="./field.html?seed=4">${t('lab.practice.hero')}</a><a href="./duel.html?seed=4">${t('lab.practice.duel')}</a></div>`
  }
  const groundHtml = (): string => {
    if (cfg.map !== 'site') return ''
    const g = cfg.ground ?? PRACTICE_GROUND
    return `<div class="lab-row"><select aria-label="${t('lab.practice.role')}" data-ground="defender"><option value="1">${t('lab.practice.attack')}</option><option value="0"${g.defender === 0 ? ' selected' : ''}>${t('lab.practice.defend')}</option></select></div>
<div class="lab-row">${(['river','palisade','moat','earthwall','highland','palace'] as const).map(k =>
      `<label><input type="checkbox" data-ground="${k}"${g[k] ? ' checked' : ''}>${t(`lab.ground.${k}`)}</label>`).join('')}</div>`
  }
  const paintSide = (): void => {
    side.innerHTML = `${picker()}<h3>${t('lab.scene')}</h3><div class="lab-row">${(Object.keys(LAB_SCENES) as Array<keyof typeof LAB_SCENES>).map(k => `<button type="button" data-scene="${k}">${t(`lab.scene.${k}` as Key, { n: Math.round(LAB_SCENES[k].foe / 10) })}</button>`).join('')}</div>
<h3>${t('lab.base')}</h3><div class="lab-base" id="lab-base"></div>
<h3>${t('lab.map')}</h3><div class="lab-row">${LAB_MAPS.map(m => `<button type="button" data-map="${m}" class="${m === cfg.map ? 'on' : ''}">${t(`lab.map.${m}` as Key)}</button>`).join('')}</div>
${groundHtml()}<h3>${t('lab.season')}</h3><div class="lab-row">${(['none', ...FIELD_SEASONS] as const).map(s => `<button type="button" data-season="${s}" class="${(cfg.season ?? 'none') === s ? 'on' : ''}">${t(`lab.season.${s}` as Key)}</button>`).join('')}</div>
<div class="lab-row"><label><input type="checkbox" data-f="rescue"${cfg.rescue ? ' checked' : ''}> ${t('lab.practice.reserve')}</label></div>
${sideHtml(0)}${showDuo ? duoHtml() : ''}${sideHtml(1)}
<h3>${t('lab.foeOpts')}</h3>
<div class="lab-row"><label><input type="checkbox" data-f="tricks"${cfg.tricks ? ' checked' : ''}> ${t('lab.tricks')}</label></div>
<div class="lab-row"><label><input type="checkbox" data-f="hillHold"${cfg.hillHold !== false ? ' checked' : ''}> ${t('lab.hillHold')}</label></div>
<div class="lab-row"><span>${t('lab.foeScale')}</span><input type="number" step="10" min="300" max="2000" value="${cfg.foe}" data-f="foe"></div>
<div class="lab-row"><span>${t('lab.spread')}</span><input type="number" step="10" min="0" max="400" value="${cfg.spread}" data-f="spread"></div>
<h3>${t('lab.seed')}</h3>
<div class="lab-row"><input type="number" step="1" min="1" value="${cfg.seed}" data-f="seed"><button type="button" data-act="newseed">${t('lab.newSeed')}</button></div>
<div class="lab-row"><button type="button" class="lab-go" data-act="apply">${t('lab.apply')}</button><button type="button" data-act="again">${t('lab.again')}</button></div>`
    paintBase(baseView.b, baseView.done, baseView.total)
  }
  const apply = (): void => { save({ ...load(), cfg }); paintSide(); h.onApply(structuredClone(cfg)); startBase() }

  // ---- 이 판의 봇 기준 (일꾼이 따로 돌린다 · 숨은 탭에서는 멈춘다 · 짜임마다 저장 칸에 남긴다) ----
  let worker: Worker | null = null, baseKey = '', baseDone = true
  // 열쇠에 시험판 값들을 같이 넣는다 (값을 고치면 남겨 둔 옛 기준을 쓰지 않게)
  const knobs = JSON.stringify(Object.entries(P.field).filter(([k]) => k.startsWith('mvp') || k.startsWith('duo') || k.startsWith('engine') || k.startsWith('militia')))
  const keyOf = (c: LabConfig): string => JSON.stringify({ ...c, v: 1, knobs })
  /** 마지막으로 보인 봇 기준 (서랍을 다시 칠해도 남게) */
  let baseView: { b: Base | null; done: number; total: number } = { b: null, done: 0, total: 1 }
  const paintBase = (b: Base | null, done: number, total: number): void => {
    baseView = { b, done, total }
    const el = document.getElementById('lab-base')
    if (el === null) return
    if (b === null || done < total) { el.textContent = t('lab.base.wait', { n: done, m: total }); return }
    el.innerHTML = LAB_BOTS.map(k => { const s = b.sums[k]!; return `<div>${t(`lab.base.${k}` as Key)} <b>${Math.round(100 * s.wins / Math.max(1, s.games))}%</b></div>` }).join('') + `<small>${t('lab.base.note', { a: cfg.seed, b: cfg.seed + b.n - 1, n: b.n })}</small>${cfg.map === 'stake' ? `<small style="display:block">${t('lab.base.stakeNote')}</small>` : ''}`
  }
  function stopBase(): void { worker?.terminate(); worker = null }
  function startBase(): void {
    stopBase()
    baseKey = keyOf(cfg)
    const have = load().base?.[baseKey]
    if (have !== undefined) { baseDone = true; paintBase(have, 1, 1); return }
    baseDone = false
    if (document.hidden) return
    const key = baseKey
    try { worker = new Worker(new URL('./mainLabWorker.ts', import.meta.url), { type: 'module' }) } catch { return }
    paintBase(null, 0, BASE_N * LAB_BOTS.length)
    worker.onmessage = (e: MessageEvent): void => {
      const m = e.data as { key: string; done: number; total: number; sums: Record<string, LabBotSum> }
      if (m.key !== baseKey) return
      paintBase({ n: BASE_N, sums: m.sums }, m.done, m.total)
      if (m.done < m.total) return
      baseDone = true; stopBase()
      const s = load(), base = { ...(s.base ?? {}), [key]: { n: BASE_N, sums: m.sums } }
      const keys = Object.keys(base)
      for (const k of keys.slice(0, Math.max(0, keys.length - BASE_KEEP))) delete base[k]
      save({ ...s, base })
    }
    worker.postMessage({ key, cfg, n: BASE_N })
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopBase(); else if (!baseDone) startBase() })
  addEventListener('pagehide', stopBase)
  side.addEventListener('change', e => {
    const el = e.target as HTMLInputElement
    const f = el.dataset['f'], s = Number(el.dataset['side']) as 0 | 1
    if (el.id === 'lab-practice') {
      const selected = practiceConfig(el.value)
      if (selected) { cfg = selected; setPracticeId(el.value); apply() }
      return
    }
    const g = el.dataset['ground']
    if (g) {
      const ground = { ...(cfg.ground ?? PRACTICE_GROUND) }
      if (g === 'defender') ground.defender = el.value === '0' ? 0 : 1
      else if (g === 'river' || g === 'palisade' || g === 'moat' || g === 'earthwall' || g === 'highland' || g === 'palace') ground[g] = el.checked
      cfg = { ...cfg, ground }; setPracticeId(''); apply(); return
    }
    if (f === undefined) return
    setPracticeId('')
    if (f === 'rescue') { cfg = { ...cfg, rescue: el.checked }; apply(); return }
    if (f === 'engines') { const e: [number, number] = [...(cfg.engines ?? [0, 0])]; e[s] = Number(el.value); cfg = { ...cfg, engines: e }; apply(); return }
    if (REINF_FIELDS.includes(f)) {
      const cur = cfg.reinf ?? [null, null]
      let r: LiveReinf | null = cur[s] === null ? null : { ...cur[s]! }
      if (f === 'rOn') r = el.checked ? { ...LAB_REINF[s] } : null
      else if (r !== null) {
        if (f === 'rKind') r.kind = el.value as LiveReinf['kind']
        else if (f === 'rMen') r.men = num(el.value, 100, MEN_MAX)
        else if (f === 'rWhen') r.sec = el.value === 'call' ? -1 : Math.max(0, r.callSec)
        else if (f === 'rSec') { const v = Math.max(0, Math.min(300, Math.round(Number(el.value) || 0))); if (r.sec < 0) r.callSec = v; else r.sec = v }
        else if (f === 'rEdge') r.edge = Number(el.value) as 0 | 1 | 2
      }
      cfg = { ...cfg, reinf: s === 0 ? [r, cur[1]] : [cur[0], r] }
      paintSide(); return
    }
    const l: LabSide = structuredClone(cfg.sides[s] ?? cfg.sides[0])
    if (f === 'frontKind') l.front.kind = el.value as LabSide['front']['kind']
    else if (f === 'bowsKind') l.bows.kind = el.value as LabSide['bows']['kind']
    else if (f === 'frontMen') l.front.men = num(el.value, 100, MEN_MAX, 10)
    else if (f === 'bowsMen') l.bows.men = num(el.value, 0, MEN_MAX, 10)
    else if (f === 'horseKind') l.horseKind = el.value as NonNullable<LabSide['horseKind']>
    else if (f === 'horse') l.horse = num(el.value, 0, MEN_MAX, 10)
    else if (f === 'tricks') { cfg = { ...cfg, tricks: el.checked }; return }
    else if (f === 'hillHold') { cfg = { ...cfg, hillHold: el.checked }; return }
    else if (f === 'foe') { cfg = { ...cfg, foe: Math.max(300, Math.min(2000, Math.round(Number(el.value) || 1000))) }; return }
    else if (f === 'spread') { cfg = { ...cfg, spread: Math.max(0, Math.min(400, Math.round(Number(el.value) || 0))) }; return }
    else if (f === 'seed') { cfg = { ...cfg, seed: Math.max(1, Math.round(Number(el.value) || 1)) }; return }
    cfg = { ...cfg, sides: s === 0 ? [l, cfg.sides[1]] : [cfg.sides[0], l] }
    paintSide()
  })
  side.addEventListener('click', e => {
    const el = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null
    if (el === null) return
    const map = el.dataset['map'], preset = el.dataset['preset'], act = el.dataset['act'], scene = el.dataset['scene']
    const duo = el.dataset['duo'] as DuoId | undefined
    if (duo !== undefined) { cfg = { ...cfg, duo: [cfg.duo?.[0] === duo ? null : duo, null] }; apply(); return }
    if (map || preset || scene || act === 'newseed') setPracticeId('')
    if (scene !== undefined) { const sc = LAB_SCENES[scene as keyof typeof LAB_SCENES]; cfg = { ...cfg, sides: [structuredClone(sc.sides[0]), structuredClone(sc.sides[1])], foe: sc.foe, spread: sc.spread }; apply(); return }
    if (map !== undefined) { cfg = { ...cfg, map: map as LabConfig['map'] }; apply(); return }
    const season = el.dataset['season']
    if (season !== undefined) { setPracticeId(season === 'none' && practiceConfig(practiceId)?.season ? '' : practiceId, season === 'none' ? undefined : season as FieldSeason); const { season: _old, ...rest } = cfg; cfg = season === 'none' ? rest : { ...rest, season: season as FieldSeason }; apply(); return }
    if (preset !== undefined) {
      const s = Number(el.dataset['side']) as 0 | 1, l = structuredClone(LAB_PRESETS[preset as keyof typeof LAB_PRESETS])
      cfg = { ...cfg, sides: s === 0 ? [l, cfg.sides[1]] : [cfg.sides[0], l] }; apply(); return
    }
    if (act === 'newseed') { cfg = { ...cfg, seed: cfg.seed + 1 }; apply(); return }
    if (act === 'apply' || act === 'again') apply()
  })
  tab.addEventListener('click', () => { side.hidden = !side.hidden; h.onLayout() })
  recBtn.addEventListener('click', () => { rec.hidden = !rec.hidden; clearArmed = false; if (!rec.hidden) paintRec() })

  /** 묶어 보기: 열쇠(땅 · 군)마다 판 수 · 우리가 이긴 몫 · 평균 길이 */
  const groupTable = (recs: readonly LabRecord[], keyOf: (r: LabRecord) => string, head: string): string => {
    const g = new Map<string, { n: number; w: number; sec: number }>()
    for (const r of recs) { const k = keyOf(r), v = g.get(k) ?? { n: 0, w: 0, sec: 0 }; v.n++; if (r.winner === 0) v.w++; v.sec += r.sec; g.set(k, v) }
    const rows = [...g.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<tr><td>${k}</td><td>${v.n}</td><td>${Math.round(100 * v.w / v.n)}%</td><td>${Math.round(v.sec / v.n)}${t('lab.sec')}</td></tr>`).join('')
    return `<table><tr><th>${head}</th><th>${t('lab.col.games')}</th><th>${t('lab.col.rate')}</th><th>${t('lab.col.avg')}</th></tr>${rows}</table>`
  }
  function turningPoints(record: LabRecord): string {
    const events = record.events ?? []
    const priorities = ['sideBreak','heroDown','gateBreak','reinf','flankHit','rout','regroup']
    const moments = priorities.map(kind => events.find(e => e[1] === kind))
      .filter((e): e is LabRecord['events'][number] => e !== undefined)
      .slice(0,3).sort((a,b) => a[0]-b[0])
    return moments.map(([tick,kind,side]) => {
      const time = Math.floor(tick / P.field.hz)
      return t('lab.moment', {time:`${Math.floor(time/60)}:${String(time%60).padStart(2,'0')}`,
        side:t(side === 0 ? 'lab.ours' : 'lab.foe'), event:t(`lab.moment.${kind}` as Key)})
    }).join(' · ')
  }
  const paintRec = (): void => {
    const recs = load().recs
    const winName = (w: number): string => t(w === 0 ? 'lab.win.0' : w === 1 ? 'lab.win.1' : 'lab.win.draw')
    const p2 = (n: number): string => String(n).padStart(2, '0')
    const when = (iso: string): string => { const d = new Date(iso); return `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}` }
    const list = recs.slice().reverse().map(r => `<tr><td>${when(r.at)}</td><td>${t(`lab.map.${r.cfg.map}` as Key)}</td><td>${total(r.cfg.sides[0])} : ${total(r.cfg.sides[1])}</td><td>${r.seed}</td><td>${Math.round(r.sec)}${t('lab.sec')}</td><td>${winName(r.winner)}</td><td>${r.morale.join(' : ')}</td><td>${r.killed} / ${r.lost}</td><td>${r.flankHits}</td><td>${r.orders.reduce((a, b) => a + b, 0)}</td><td>${r.pauses} · ${Math.round(r.pausedSec)}${t('lab.sec')}</td><td style="text-align:left">${[r.line,turningPoints(r)].filter(Boolean).join('<br>')}</td></tr>`).join('')
    rec.innerHTML = `<div class="lab-bar"><b>${t('lab.records')} · ${t('lab.rec.n', { n: recs.length })}</b><button type="button" data-act="copy">${t('lab.copy')}</button><button type="button" data-act="down">${t('lab.download')}</button><button type="button" data-act="clear">${t(clearArmed ? 'lab.clearSure' : 'lab.clear')}</button><button type="button" data-act="close">${t('lab.close')}</button></div>
${recs.length === 0 ? `<p>${t('lab.empty')}</p>` : groupTable(recs, r => t(`lab.map.${r.cfg.map}` as Key), t('lab.sum.map')) + groupTable(recs, r => `${armyLabel(r.cfg.sides[0])} : ${armyLabel(r.cfg.sides[1])}`, t('lab.sum.army'))
  + `<table><tr><th>${t('lab.col.when')}</th><th>${t('lab.map')}</th><th>${t('lab.col.army')}</th><th>${t('lab.seed')}</th><th>${t('lab.col.sec')}</th><th>${t('lab.col.win')}</th><th>${t('lab.col.mor')}</th><th>${t('lab.col.kl')}</th><th>${t('lab.col.flank')}</th><th>${t('lab.col.orders')}</th><th>${t('lab.col.pause')}</th><th>${t('lab.col.line')}</th></tr>${list}</table>`}`
  }
  rec.addEventListener('click', e => {
    const act = ((e.target as HTMLElement).closest('button') as HTMLButtonElement | null)?.dataset['act']
    if (act === undefined) return
    const json = JSON.stringify(load().recs)
    if (act === 'close') { rec.hidden = true; return }
    if (act === 'copy') { void navigator.clipboard?.writeText(json).catch(() => { /* 막혀도 판은 돈다 */ }); return }
    if (act === 'down') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      a.download = `field-lab-${new Date().toISOString().slice(0, 10)}.json`
      a.click(); URL.revokeObjectURL(a.href); return
    }
    if (act === 'clear') {
      // 두 번 눌러야 지운다 · 이 열쇠의 기록만 (판 짜임은 남긴다)
      if (!clearArmed) { clearArmed = true; paintRec(); return }
      clearArmed = false; save({ ...load(), recs: [] }); paintRec()
    }
  })
  const paintRecBtn = (): void => { recBtn.textContent = `${t('lab.records')} ${load().recs.length}` }
  paintSide(); paintRecBtn(); startBase()
  return {
    record(r) {
      const s = load()
      s.recs.push(r)
      if (s.recs.length > LAB_REC_MAX) s.recs.splice(0, s.recs.length - LAB_REC_MAX)
      save(s); paintRecBtn()
      if (!rec.hidden) paintRec()
    },
    open(show) { if (side.hidden === !show) return; side.hidden = !show; h.onLayout() },
  }
}
