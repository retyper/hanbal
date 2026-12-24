/**
 * 아래 띠 (깃발) — 무리 칸 셋 + 장수 칸 · 자세 단추 셋 · 전투 개시 단추 · 한 줄 말 (50-control-v2.md)
 * DOM 이다. sim 을 모른다: 읽는 것은 VModel(viewRead.ts)과 pickmodel.ts 의 목록뿐이고, 눌림은 handlers 로 field-main 에 알린다.
 * 칸은 맵에서 누르는 것과 같은 일을 하는 지름길이다. 고른 칸은 금빛 테두리 + ✓ (여럿이 골라질 수 있다).
 * 자세 단추는 앞줄을 골랐을 때만 앞줄 칸 위에 뜬다 · 지금 자세에 ✓ · 다시 누르면 알아서.
 * 새 UI 의 네 가지: 설명(무엇인지 · 위의 힌트 줄) · 반응(누르면 커진다) · 눌린 채(금빛 테두리 + ✓) · 까닭(못 누르면 왜인지).
 * 시간이 지나 사라지는 글은 타이머를 예약하지 않고 frame(now) 이 지운다 (숨은 탭에서는 아무것도 안 돈다).
 */
import { t, type Key } from '../i18n/index.ts'
import { P } from '../tune/params.ts'
import { firstKeyLabel, keyLabel, type ActionName } from './actions.ts'
import { cellWhy, inGroup, onlyOf, MVP_GROUPS, mvpGroupKey, pickables, type UiState } from './pickmodel.ts'
import { BIG_ARTS, DIRECT_ART, OPEN_PATH_ART } from './input.ts'
import { menN } from '../i18n/heads.ts'
import { cmdIcon, isCmdIcon } from './mainCmdIcons.ts'
import type { InputGroup } from './types.ts'
import type { VModel } from './viewRead.ts'

export interface FlagsHandlers {
  onCell(g: InputGroup): void
  onAll(): void
  onBig(i: number): void
  onLine(i: number): void
  onGo(): void
  onCapture?(): void
  /** 공격 이동 (어택 땅) 켜기·끄기 */
  onSweep?(): void
  onDuel?(): void
  /** 시험판(?mvp): 장수 칸의 기술 단추 k(0 내닫기 · 1 비기 · 2 모여라)를 눌렀다 · 올렸다(-1 내림) */
  onHero?(k: number): void
  onHeroHover?(k: number): void
}
/** 시험판(?mvp)의 장수 기술 단추 하나 — frac 은 남은 쿨타임 몫(0~1) · sec 은 남은 초 */
/** passive: 누르는 단추가 아니라 저절로 걸리는 것의 표시 (버팀 · on 은 걸려 있는 동안 · used 는 이미 씀) */
export interface HeroBtn { icon: string; label: string; frac: number; sec: number; passive?: 'wait' | 'on' | 'used'; /** 이 장수에게 없는 기술 — 칸을 안 그린다 */ none?: true }
export type Tone = 'ok' | 'why'
/** 아래 띠가 알아야 하는 바깥 사정 — cmd: 앞줄·활·기병이 지금 고른 명령 번호(알아서면 -1) · sentGroup: 무리를 한 번이라도 보냈는가 · touch: 손으로 쓰는 화면인가 */
/** big: 앞줄이 지금 고른 명령 번호(0 돌격 · 1 방진 · 없으면 -1) · aiming: 찍는 중인 큰 수 번호(2 화살비 · 3 옆치기 · 아니면 -1) */
/** cmdG: 시험판(?mvp)이면 고른 무리 번호(0~2 · 장수나 없으면 -1) — 큰 수 줄은 그 무리의 것만 Z X 차례로 · 진 고르기·안내 줄은 숨는다 · 옛 판은 undefined */
export interface FlagsCtx { /** 공격 이동을 켜고 갈 곳을 기다리는 중 */ sweep?: boolean; line: number; foeLine: number; front: number; volley: boolean; direct?: boolean; /** 지금 못 쓰는 활의 수와 까닭 (단추를 흐리게) */ bowsOff?: { volley?: string | undefined; direct?: string | undefined }; flank: boolean; aiming: number; sentGroup: boolean; touch: boolean; cmdG?: number; heroBtns?: readonly HeroBtn[]; capturePct?: number; allSelected?: boolean; duel?: boolean }
/** 시험판(?mvp): 무리마다 제 큰 수 (BIG_ARTS 번호 · 무리 번호 g 자리) — 앞줄 돌격·방진·길 트기 · 활 화살비 · 날개 둘·장수는 없음 (기병 길은 사람이 오른쪽 누름으로 그린다) */
export const MVP_CMDS: readonly (readonly number[])[] = [[0, 1, OPEN_PATH_ART], [2, DIRECT_ART], [], [], [], []]
export interface FlagsView {
  sync(m: VModel, ui: UiState, c: FlagsCtx): void
  say(text: string, tone: Tone, nowMs: number): void
  frame(nowMs: number): void
}

const FLEET_ICON = ['icon/sol-boat.png', 'icon/unit-boatmen.png', 'field-props/boat-oars.png', 'icon/emblem-sailboat.png', 'field-props/boat-oars.png', 'field-props/boat-long.png']
const CELL_ICON = ['icon/unit-spear.png', 'icon/unit-archer.png', 'icon/unit-buyeo-cavalry.png', 'icon/unit-general.png']
/** 원군 칸 그림 — 온 원군의 병종 (원군은 한 병종씩 온다) */
const lateIcon = (m: VModel): string => { const q = m.squads.find(x => x.late === true && x.men > 0) ?? m.squads.find(x => x.late === true); return CELL_ICON[Math.max(0, ['front', 'bows', 'horse'].indexOf(q?.grp ?? 'horse'))]! }
const CELL_ACTION: readonly ActionName[] = ['pickFront', 'pickBows', 'pickHorse', 'pickHero']
/** 큰 수가 누구의 수인가: Z·X 앞줄 · C 활 · V 기병 (단추 귀퉁이 그림) */
const BIG_WHO = [0, 0, 1, 2] as const
const CMD_ACTION: readonly ActionName[] = ['cmd1', 'cmd2', 'cmd3', 'cmd4']
/** 시험판(?mvp)의 깃발 키 — 롤처럼 Q W E R (왼쪽부터) */
export const MVP_FLAG_KEYS: readonly string[] = ['KeyQ', 'KeyW', 'KeyE', 'KeyR']
const GOLD = '#ffd27a'

const CSS = `
#fd-strip{position:absolute;left:0;right:0;bottom:0;min-height:calc(var(--fd-bar,64px) + 6px);padding:0 calc(8px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));display:flex;align-items:flex-end;gap:8px;pointer-events:none}
#fd-strip[hidden]{display:none}
#fd-strip>*{pointer-events:auto}
.fd-cells{display:flex;gap:6px}
.fd-slot{position:relative}
#field .fd-unit-art{position:relative}
#field.field-mvp .fd-slot .fd-cell .fd-unit-art img.fd-waver{position:absolute;left:-10px;bottom:0;width:17px;height:17px;margin:0;filter:drop-shadow(0 1px 2px #13100d)}
.fd-cell{position:relative;width:84px;min-height:var(--fd-bar,64px);box-sizing:border-box;font:inherit;color:#f3ecd8;background:#0b1a2ecc;border:2px solid color-mix(in srgb,var(--fd-side-0) 55%,transparent);border-radius:10px;padding:4px 4px 3px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:1px;transition:transform .08s,border-color .08s}
.fd-cell:active{transform:scale(1.12)}
.fd-cell img{width:30px;height:30px;object-fit:contain;display:block}
.fd-cell b{font-size:13px;line-height:1}
.fd-cell.on{border-color:#e8f2ff;background:#16294a;box-shadow:0 0 0 1px #e8f2ff88}
.fd-cell.no{opacity:.4}
.fd-ck{position:absolute;right:3px;top:2px;font-size:13px;color:${GOLD};font-style:normal;display:none}
.fd-cell.on .fd-ck{display:none}
.fd-kb{position:absolute;left:3px;top:2px;font-size:14px;font-weight:700;line-height:1.2;min-width:16px;padding:0 4px;box-sizing:border-box;text-align:center;color:#fff;background:#0b1a2e;border:1px solid #f3ecd8;border-bottom-width:3px;border-radius:4px;font-style:normal}
@media (pointer:coarse){.fd-kb{display:none}}
#fd-big{position:absolute;left:calc(8px + env(safe-area-inset-left));bottom:calc(var(--fd-bar,64px) + 12px + env(safe-area-inset-bottom));display:flex;gap:6px;background:#000d;border:1px solid ${GOLD}88;border-radius:10px;padding:6px;z-index:3}
#fd-big[hidden],.touch #fd-big[hidden]{display:none}
#fd-lines{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--fd-bar,64px) + 12px + env(safe-area-inset-bottom));display:flex;gap:8px;z-index:4}
#fd-lines[hidden],.fd-duel[hidden]{display:none}
/* 장수 겨루기 부름: 왼쪽 아래 명령 줄 바로 위에 크게 (형 12-14 「너무 멀리 너무 작게 떠서 뜨는 줄 몰랐음」) */
#field .fd-duel{position:absolute;left:calc(10px + env(safe-area-inset-left));bottom:calc(158px + env(safe-area-inset-bottom));z-index:6;flex-direction:row;gap:10px;width:auto;min-width:210px;min-height:68px;padding:8px 18px 8px 12px;border:3px solid #ffd27a;background:#4a1712f2;color:#ffe9b8;animation:fd-duel-call .7s ease-in-out infinite alternate}
#field .fd-duel b{font-size:22px;white-space:nowrap}
.fd-duel img{width:46px;height:46px;object-fit:contain}
@keyframes fd-duel-call{from{transform:scale(1)}to{transform:scale(1.06)}}
@media(max-height:500px){#field .fd-duel{bottom:calc(84px + env(safe-area-inset-bottom));min-width:170px;min-height:54px;padding:5px 14px 5px 9px}#field .fd-duel b{font-size:18px}.fd-duel img{width:36px;height:36px}}
.field-mvp #fd-lines{max-width:calc(100% - 20px)}
.field-mvp .fd-line{min-height:58px;width:82px}
.field-mvp .fd-line svg{width:66px;height:32px}
.touch #fd-lines{bottom:calc(14px + env(safe-area-inset-bottom))}
.fd-line{position:relative;width:92px;min-height:76px;box-sizing:border-box;font:inherit;color:#f3ecd8;background:#0b1a2ecc;border:2px solid color-mix(in srgb,var(--fd-side-0) 55%,transparent);border-radius:10px;padding:4px;display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .08s}
.fd-line:active{transform:scale(1.08)}
.fd-line svg{width:76px;height:46px;display:block}
.fd-line b{font-size:13px;line-height:1.1}
.fd-line.on{border-color:#ffd27a;background:#2a2410d9}
.fd-line.on::after{content:'✓';position:absolute;right:4px;top:1px;color:#ffd27a;font-size:14px}
#fd-foeline{position:absolute;right:calc(16px + var(--fd-miniw,0px) + env(safe-area-inset-right));top:calc(58px + env(safe-area-inset-top));display:flex;align-items:center;gap:6px;background:#000a;border:1px solid #c43e3088;border-radius:8px;padding:3px 6px;z-index:4;pointer-events:none}
#fd-foeline[hidden]{display:none}
#fd-foeline svg{width:46px;height:30px}
#fd-foeline img{width:16px;height:16px;object-fit:contain}
.touch .fd-cells{display:none}
.touch .fd-kb,.touch .fd-opt i,.touch .fd-pb em{display:none}
.touch #fd-strip{min-height:0}
.touch #fd-big{left:50%;right:auto;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(4,54px);gap:3px;padding:3px}
.touch .fd-opt{min-width:54px;min-height:46px;padding:2px 3px;font-size:11px;gap:0}
.touch .fd-opt img{width:22px;height:22px}
.fd-opt{font:inherit;color:#f3ecd8;background:#0b1a2ecc;border:2px solid color-mix(in srgb,var(--fd-side-0) 55%,transparent);border-radius:8px;min-width:60px;min-height:56px;padding:3px 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;position:relative;font-size:13px;transition:transform .08s}
.fd-opt:active{transform:scale(1.12)}
.fd-opt img{width:30px;height:30px;object-fit:contain}
.fd-opt.no{opacity:.45;filter:grayscale(.8)}
.fd-opt.on{border-color:${GOLD};background:#2a2410d9}
.fd-opt.on::after{content:'✓';position:absolute;left:4px;bottom:0;color:${GOLD};font-size:13px}
.fd-men{position:absolute;right:3px;top:2px;font-size:12px;font-weight:700;line-height:1.2;text-decoration:none;color:#e8f2ff;background:#0b1a2ecc;border-radius:4px;padding:0 3px}
.fd-cd{position:absolute;left:0;right:0;bottom:0;background:#000a;border-radius:0 0 6px 6px;pointer-events:none}
.fd-cds{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font-size:18px;font-weight:800;color:#fff;text-decoration:none;text-shadow:0 1px 3px #000;pointer-events:none}
.fd-bighead{display:flex;align-items:center;padding:0 4px 0 2px;border-right:1px solid #ffd27a66;margin-right:2px}
.fd-bighead img{width:34px;height:34px;object-fit:contain}
.fd-passive{cursor: var(--cur-def, default);border-style:dashed}
.fd-passive i{font-size:11px}
.fd-passive.fd-pv-on{border-style:solid;border-color:${GOLD};background:#2a2410d9;box-shadow:0 0 10px ${GOLD}aa}
.fd-passive.fd-pv-used{opacity:.4}
#fd-strip.fd-mvp .fd-cell.on{border-color:#fff;background:color-mix(in srgb,var(--fd-side-0) 47%,#121614);box-shadow:0 0 0 2px color-mix(in srgb,var(--fd-side-0) 50%,white),0 0 14px 3px color-mix(in srgb,var(--fd-side-0) 75%,transparent)}
#fd-strip.fd-mvp .fd-cell.on img{transform:scale(1.15)}
#fd-selname{position:absolute;left:calc(8px + env(safe-area-inset-left));bottom:calc(var(--fd-bar,64px) + 12px + var(--fd-bigh,0px) + env(safe-area-inset-bottom));font-size:26px;font-weight:800;line-height:1.1;color:#fff;text-shadow:0 1px 3px #000,0 0 10px var(--fd-side-0);background:#0b1a2ecc;border:2px solid color-mix(in srgb,var(--fd-side-0) 50%,white);border-radius:10px;padding:4px 12px;pointer-events:none;z-index:3;white-space:nowrap}
#fd-selname[hidden]{display:none}
#fd-selname i{font-style:normal;display:inline-block;min-width:22px;text-align:center;margin-right:8px;padding:0 5px;border:1px solid #f3ecd8;border-bottom-width:3px;border-radius:5px;background:#0b1a2e;font-size:22px}
.touch #fd-selname{display:none}
.fd-who{position:absolute;right:2px;top:2px;width:17px;height:17px;object-fit:contain;opacity:.95;pointer-events:none}
.fd-opt i{position:absolute;left:3px;top:2px;font-size:14px;font-weight:700;line-height:1.2;min-width:16px;padding:0 4px;box-sizing:border-box;text-align:center;color:#fff;background:#0b1a2e;border:1px solid #f3ecd8;border-bottom-width:3px;border-radius:4px;font-style:normal}
@media (pointer:coarse){.fd-opt i{display:none}}
.fd-go{margin-left:auto;font:inherit;font-size:20px;font-weight:700;color:#1a1305;background:${GOLD};border:0;border-radius:12px;min-height:var(--fd-bar,64px);min-width:132px;padding:0 20px;box-shadow:0 2px 10px #0008;transition:transform .08s}
.fd-practice{position:absolute;right:calc(8px + env(safe-area-inset-right));bottom:calc(100% + 4px);color:#fff1cc;background:#18251ceb;padding:5px 10px;border:1px solid #ac9868;border-radius:6px;text-decoration:none;font-size:13px}
.fd-go:active{transform:scale(1.08)}
.fd-go[hidden]{display:none}
#fd-say{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--fd-bar,64px) + 22px + env(safe-area-inset-bottom));max-width:90vw;text-align:center;font-size:22px;font-weight:700;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000;pointer-events:none;white-space:nowrap}
#fd-say[hidden]{display:none}
#fd-say.ok{color:${GOLD}}
#fd-say.why{color:#ffc7b0;font-size:18px}
#fd-hint{position:absolute;left:calc(8px + env(safe-area-inset-left));bottom:calc(var(--fd-bar,64px) + 14px + env(safe-area-inset-bottom));display:flex;gap:8px;align-items:center;font-size:12px;color:#f3ecd8;pointer-events:none;flex-wrap:wrap;max-width:60vw}
#fd-hint[hidden]{display:none}
#fd-tip{position:absolute;left:calc(8px + env(safe-area-inset-left));bottom:calc(var(--fd-bar,64px) + 84px + env(safe-area-inset-bottom));max-width:min(420px,70vw);background:#000d;border:1px solid ${GOLD}88;border-radius:8px;padding:6px 10px;font-size:13px;line-height:1.4;color:#f3ecd8;pointer-events:none;z-index:5}
#fd-tip[hidden]{display:none}
#fd-tip b{display:block;color:${GOLD};font-size:14px}
#fd-tip span{display:block}
#fd-tip .fdt-good i,#fd-tip .fdt-bad i{display:inline-block;font-style:normal;font-weight:700;border-radius:4px;padding:0 6px;margin-right:6px;color:#10141a}
#fd-tip .fdt-good i{background:#8fd18a}
#fd-tip .fdt-bad i{background:#e58a7a}
@media (max-height:500px){#fd-tip{left:calc(48px + env(safe-area-inset-left));bottom:calc(var(--fd-bar,64px) + 16px + env(safe-area-inset-bottom))}}
#fd-hint span{background:#0009;border-radius:6px;padding:3px 7px;display:flex;align-items:center;gap:4px}
`

/** 진 그림 (대 넷의 병종 점과 기병 자리) — 0 방패 벽 · 1 창 쐐기 · 2 넓은 날개 */
const LINE_DOTS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[14, 9, 0], [22, 9, 0], [30, 9, 0], [38, 9, 0], [46, 9, 0], [21, 27, 1], [30, 27, 1], [39, 27, 1], [6, 17, 2], [54, 17, 2]],
  [[25, 7, 0], [35, 7, 0], [16, 18, 0], [44, 18, 0], [22, 35, 1], [30, 35, 1], [38, 35, 1], [7, 22, 2], [53, 22, 2]],
  [[17, 15, 0], [25, 15, 0], [35, 15, 0], [43, 15, 0], [21, 32, 1], [30, 32, 1], [39, 32, 1], [4, 6, 2], [56, 6, 2]],
]
const LINE_COLORS = ['var(--fd-side-0)', '#9fd39a', '#ffd27a'] as const
export function lineSvg(i: number, front = ''): string {
  const dots = LINE_DOTS[i] ?? LINE_DOTS[0]!
  return `<svg viewBox="0 0 60 42" aria-hidden="true">${dots.map(d => `<circle cx="${d[0]}" cy="${d[1]}" r="${d[2] === 0 ? 3.2 : 2.8}" fill="${front !== '' && d[2] === 0 ? front : LINE_COLORS[d[2]]}"/>`).join('')}</svg>`
}
/** labLink — 시험장(lab.html)으로 가는 「상황별 전투」 길. 본편 틀 안에서 누르면 그 틀이 시험장으로 바뀌어 하던 전투가 사라진다 — 본편이 연 전장에서는 끈다 */
export function mountFlags(root: HTMLElement, base: string, h: FlagsHandlers, labLink = true): FlagsView {
  let lineKey = ''
  const lowScreen = matchMedia('(max-height: 500px)')
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.append(style)
  const strip = document.createElement('div')
  strip.id = 'fd-strip'
  strip.style.setProperty('--fd-bar', `${P.field.flagBarPx}px`)
  strip.innerHTML = `<div class="fd-cells"></div><button class="fd-go" type="button" hidden>${t('field.go')}</button>`
  const say = document.createElement('div'); say.id = 'fd-say'; say.hidden = true
  const hint = document.createElement('div'); hint.id = 'fd-hint'; hint.hidden = true
  root.style.setProperty('--fd-bar', `${P.field.flagBarPx}px`)
  const tip = document.createElement('div'); tip.id = 'fd-tip'; tip.hidden = true
  const big = document.createElement('div'); big.id = 'fd-big'; big.hidden = true
  const lines = document.createElement('div'); lines.id = 'fd-lines'; lines.hidden = true
  const foe = document.createElement('div'); foe.id = 'fd-foeline'; foe.hidden = true
  /** 시험판: 고른 무리 이름표 (키 · 이름 · 사람 수) — 큰 수 상자 바로 위 */
  const selName = document.createElement('div'); selName.id = 'fd-selname'; selName.hidden = true
  lines.addEventListener('click', e => { const el = (e.target as HTMLElement).closest('[data-line]') as HTMLElement | null; if (el !== null) h.onLine(Number(el.dataset['line'])) })
  const orders = document.createElement('div')
  orders.id = 'fd-orders'
  orders.append(selName, big)
  const duel = document.createElement('button')
  duel.type = 'button'; duel.className = 'fd-line fd-duel'; duel.dataset['duel'] = ''
  duel.title = t('field.duel.tip')
  duel.hidden = true
  duel.innerHTML = '<img src="' + base + cmdIcon('duel') + '" alt=""><b>' + t('war.cmdName.duel') + '</b>'
  duel.addEventListener('click', () => h.onDuel?.())
  root.append(hint, say, tip, orders, lines, foe, strip, duel)
  const cells = strip.querySelector('.fd-cells') as HTMLDivElement
  const go = strip.querySelector('.fd-go') as HTMLButtonElement
  const practice = document.createElement('a')
  if (labLink && document.documentElement.dataset['lab'] !== '1') {
    practice.className = 'fd-practice'
    practice.textContent = t('lab.practice')
    const url = new URL('./lab.html', location.href)
    url.searchParams.set('practice', '')
    const locale = new URLSearchParams(location.search).get('lang')
    if (locale) url.searchParams.set('lang', locale)
    practice.href = url.href
    practice.hidden = true
    strip.append(practice)
  }
  go.addEventListener('click', () => h.onGo())
  const wire = (box: HTMLElement): void => box.addEventListener('click', e => {
    const el = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null
    if (el === null) return
    const act = el.dataset['act']
    if (act === 'cell') h.onCell(Number(el.dataset['g']) as InputGroup)
    else if (act === 'all') h.onAll()
    else if (act === 'big') h.onBig(Number(el.dataset['i']))
    else if (act === 'hero') h.onHero?.(Number(el.dataset['i']))
    else if (act === 'capture') h.onCapture?.()
    else if (act === 'sweep') h.onSweep?.()
  })
  wire(cells); wire(big)
  big.addEventListener('pointerover', e => { const el = (e.target as HTMLElement).closest('[data-act="hero"]') as HTMLElement | null; h.onHeroHover?.(el === null ? -1 : Number(el.dataset['i'])) })
  big.addEventListener('pointerleave', () => h.onHeroHover?.(-1))

  /** 명령 단추를 누르고 있는 중 (오래 누르면 뜻 한 줄 · 그때 뗀 손은 명령으로 치지 않는다) */
  let hold: { name: string; t0: number } | null = null
  let tipShown = false
  big.addEventListener('pointerdown', e => {
    const el = (e.target as HTMLElement).closest('.fd-opt') as HTMLElement | null
    const name = el?.dataset['n']
    if (name) { hold = { name, t0: e.timeStamp }; tipShown = false }
  })
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) big.addEventListener(ev, () => { hold = null; tip.hidden = true })
  big.addEventListener('click', e => { if (tipShown) { tipShown = false; e.stopImmediatePropagation() } }, true)
  /** 명령 설명 판: 이름 · 하는 일 · 무엇에 강하고 약한가 (형 12-21 「방진에 따라 어떤 효과인지 어떤 방진에 강한지」) */
  const showTip = (name: string): void => {
    tip.innerHTML = `<b>${t(`war.cmdName.${name}` as Key)}</b><span>${t(`field.big.${name}` as Key)}</span><span class="fdt-good"><i>${t('field.tipGood')}</i>${t(`field.tipGood.${name}` as Key)}</span><span class="fdt-bad"><i>${t('field.tipBad')}</i>${t(`field.tipBad.${name}` as Key)}</span>`
    tip.hidden = false
  }
  // 마우스는 올리기만 해도 뜬다 (손가락은 길게 누름 그대로)
  big.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const name = ((e.target as HTMLElement).closest('.fd-opt') as HTMLElement | null)?.dataset['n']; if (name) showTip(name); else if (hold === null) tip.hidden = true })
  let sig = ''
  let sayUntil = 0
  let sayText = ''
  let sayTone: Tone = 'ok'
  const img = (src: string): string => `<img src="${base}${src}" alt="" draggable="false">`
  /** 명령 단추 그림: 둥근 명령 그림(ui/cmd · mainCmdIcons.ts 한 표)은 둥근 틀로 · 그 밖(무리·원군 그림)은 그대로 */
  const icon = (src: string): string => src === '' ? '' : isCmdIcon(src) ? `<em class="fd-kit" style="background-image:url('${base}${src}')" aria-hidden="true"></em>` : img(src)
  const paintSay = (): void => {
    say.hidden = sayText === ''
    say.textContent = sayText
    say.className = sayTone
  }

  return {
    sync(m, ui, c) {
      const alive = [0, 1, 2, 3, 4, 5].map(g => cellWhy(m, g as InputGroup) === null ? 1 : 0)
      const mvp = c.cmdG !== undefined
      // 시험판: 무리 칸마다 산 사람 수 (장수 칸 빼고)
      const menOf = (g: InputGroup): number => m.squads.reduce((a, q) => a + (q.side === 0 && inGroup(m, q, g) ? q.men : 0), 0)
      const men = mvp ? MVP_GROUPS.map(g => g === 3 ? '' : String(menOf(g))) : []
      const wavering = mvp ? MVP_GROUPS.map(g => g !== 3 && m.squads.some(q =>
        q.side === 0 && q.men > 0 && inGroup(m, q, g) && (q.flee || q.morale * 1000 < q.morale0 * P.field.waverPermille))) : []
      const fronts = m.squads.filter(q => q.side === 0 && q.grp === 'front')
      const militia = fronts.length > 0 && fronts.every(q => q.kind === 'militia')
      duel.hidden = c.duel !== true
      const key = [c.sweep === true, m.rule, militia, c.line, c.foeLine, ui.phase, lowScreen.matches ? 1 : 0, ui.sel.join(''), alive.join(''), c.front, c.volley ? 1 : 0, c.direct ? 1 : 0, c.bowsOff?.volley ?? '', c.bowsOff?.direct ?? '', c.flank ? 1 : 0, c.aiming, c.allSelected === true, c.sentGroup ? 1 : 0, c.touch ? 1 : 0, m.end === null ? 0 : 1, c.cmdG ?? 'x', c.capturePct ?? 0, men.join(','), wavering.join(','), (c.heroBtns ?? []).map(b => b.sec + (b.passive ?? '')).join(',')].join('|')
      if (key === sig) return
      sig = key
      root.classList.toggle('field-mvp', mvp)
      // 낮은 화면(폰 가로 · 높이 500 아래)은 PC 에서도 명령 판을 무리 칸과 한 줄로 — 판 높이가 화면의 30% 안쪽 (12-01)
      const row = c.touch || lowScreen.matches
      if (mvp && row && orders.parentElement !== strip) strip.insertBefore(orders, go)
      else if ((!mvp || !row) && orders.parentElement !== root) root.insertBefore(orders, strip)
      // 진형 카드도 같은 줄에 — 떠 있으면 부대 칸과 장수 칸을 덮어 못 눌렀다 (형 12-14)
      if (mvp && row && ui.phase !== 'ready') { if (lines.parentElement !== strip) strip.insertBefore(lines, go) }
      else if (lines.parentElement === strip) root.insertBefore(lines, strip)
      strip.hidden = ui.phase === 'end' || m.end !== null
      go.hidden = ui.phase !== 'ready'
      practice.hidden = go.hidden
      const shown = pickables(m, ui)
      const mine = mvp ? MVP_CMDS[c.cmdG!]?.filter(i => i < OPEN_PATH_ART || m.rule !== 'sea') : undefined
      const bigOn = mvp ? ui.phase !== 'end' && m.end === null && mine !== undefined && mine.length > 0 : ui.phase === 'play' && m.end === null
      let html = mvp ? `<div class="fd-slot"><button class="fd-cell${c.allSelected ? ' on' : ''}" type="button" data-act="all" aria-pressed="${c.allSelected === true}"><i class="fd-kb">1</i><span class="fd-unit-art">${img('icon/unit-shield-wall.png')}</span><b>${t('field.pickAll')}</b><em class="fd-ck">✓</em></button></div>` : ''
      // 시험판: 앞줄 · 활 · 위 날개 · 아래 날개 · 장수 (키 1~5 · 화면 차례 그대로)
      ;(mvp ? MVP_GROUPS : [0, 1, 2, 3] as const).forEach((g, k) => {
        // 원군 칸은 원군이 온 뒤에만 (형 11-30 「원군은 따로 컨트롤」)
        if (g === 5 && !m.squads.some(q => q.late === true)) return
        if (mvp && (g === 2 || g === 4) && men[k] === '0' &&
          !m.reinf.some(r => r.side === 0 && !r.done && r.kind === 'horse')) return
        const live = shown.includes(g)
        const on = ui.sel.includes(g)
        const name = m.rule === 'sea' ? t(('field.sea.g.' + g) as Key) : g === 0 && militia ? t('lab.kind.militia') : mvp && (g === 2 || g === 4 || g === 5) ? t(`field.mvp.g.${g}` as Key) : t(`field.g.${g === 4 ? 2 : g}` as Key)
        const kb = mvp ? mvpGroupKey(g) : firstKeyLabel(CELL_ACTION[g]!)
        html += `<div class="fd-slot"><button class="fd-cell${on ? ' on' : ''}${live ? '' : ' no'}" type="button" data-act="cell" data-g="${g}" aria-pressed="${on}" aria-label="${name}"><i class="fd-kb">${kb}</i><span class="fd-unit-art">${img(m.rule === 'sea' ? FLEET_ICON[g]! : g === 0 && militia ? 'icon/unit-militia.png' : (g === 5 ? lateIcon(m) : CELL_ICON[g === 4 ? 2 : g])!)}${wavering[k] ? `<img class="fd-waver" src="${base}icon/status-morale-down.png" alt="${t('field.morale.wavering')}">` : ''}</span><b>${name}</b>${mvp && g !== 3 ? `<u class="fd-men">${menN(Number(men[k]))}</u>` : ''}<em class="fd-ck">✓</em></button></div>`
      })
      cells.innerHTML = html
      big.hidden = !bigOn
      const cap = (k: number): string => mvp ? keyLabel(MVP_FLAG_KEYS[k] ?? '') : firstKeyLabel(CMD_ACTION[k]!)
      const offWhy = (i: number): string | undefined => i === 2 ? c.bowsOff?.volley : i === DIRECT_ART ? c.bowsOff?.direct : undefined
      const opt = (name: string, i: number, key: number): string => `<button class="fd-opt${offWhy(i) !== undefined ? ' no' : ''}${i === DIRECT_ART && c.direct ? ' on' : ''}${(i < 2 && c.front === i) || (i === OPEN_PATH_ART && c.front === 2) || (i === 2 && c.volley) || (i === 3 && c.flank) || c.aiming === i ? ' on' : ''}" type="button" data-act="big" data-i="${i}" data-n="${name}"${offWhy(i) !== undefined ? ' aria-disabled="true"' : ''} title="${offWhy(i) ?? t(`field.big.${name}` as Key)}"><i>${cap(key)}</i>${icon(cmdIcon(name))}<span>${t(`war.cmdName.${name}` as Key)}</span></button>`
      // 시험판: 머리에 고른 무리 그림 하나 · 그 무리의 큰 수만 Z X 차례로
      // 장수 칸: 기술 셋을 Z X C 로 (쿨타임은 단추 위 어두운 몫과 남은 초)
      // 장수에게 없는 기술(비기 없음)은 칸을 아예 안 그린다 — 자리 번호 k 는 그대로라 키가 밀리지 않는다
      const hb = (b: HeroBtn, k: number): string => b.none === true ? '' : b.passive !== undefined ? `<span class="fd-opt fd-passive fd-pv-${b.passive}" title="${t('field.mvp.stand.tip')}"><i>${t('field.mvp.stand.auto')}</i>${b.icon === '' ? '' : icon(b.icon)}<span>${b.label}</span>${b.passive === 'on' ? `<s class="fd-cds">${b.sec}</s>` : ''}</span>` : `<button class="fd-opt${b.frac > 0 ? ' cooling' : ''}" type="button" data-act="hero" data-i="${k}"><i>${cap(k)}</i>${b.icon === '' ? '' : icon(b.icon)}<span>${b.label}</span>${b.frac > 0 ? `<b class="fd-cd" style="height:${Math.round(b.frac * 100)}%"></b><s class="fd-cds">${b.sec}</s>` : ''}</button>`
      if (mvp && c.cmdG === 3 && c.heroBtns !== undefined && ui.phase !== 'end' && m.end === null) { big.hidden = false; big.innerHTML = `<span class="fd-bighead">${img(m.rule === 'sea' ? FLEET_ICON[3]! : CELL_ICON[3]!)}</span>` + c.heroBtns.map(hb).join('') }
      else if (mvp) big.innerHTML = !bigOn || mine === undefined ? '' : `<span class="fd-bighead">${img(m.rule === 'sea' ? FLEET_ICON[c.cmdG!]! : CELL_ICON[c.cmdG!]!)}</span>` + mine.map((i, k) => opt(i === OPEN_PATH_ART ? 'open' : i === DIRECT_ART ? 'direct' : BIG_ARTS[i]!, i, k)).join('')
      else big.innerHTML = !bigOn ? '' : BIG_ARTS.map((name, i) => `<button class="fd-opt${(i < 2 && c.front === i) || (i === 2 && c.volley) || (i === 3 && c.flank) || c.aiming === i ? ' on' : ''}" type="button" data-act="big" data-i="${i}" data-n="${name}"><i>${firstKeyLabel(CMD_ACTION[i]!)}</i><img class="fd-who" src="${base}${CELL_ICON[BIG_WHO[i]!]!}" alt="">${icon(cmdIcon(name))}<span>${t(`war.cmdName.${name}` as Key)}</span></button>`).join('')
      // 공격 이동 — 무엇을 골랐든 늘 있는 단추 (전체 · 무리 · 장수 모두)
      if (mvp && ui.sel.length > 0 && ui.phase === 'play' && m.end === null) {
        big.hidden = false
        big.insertAdjacentHTML('beforeend', `<button class="fd-opt fd-sweep${c.sweep ? ' on' : ''}" type="button" data-act="sweep" aria-pressed="${c.sweep === true}" title="${t('field.attackMoveTip')}"><i>A</i>${icon(cmdIcon('pursue'))}<span>${t('learn.attackMove')}</span></button>`)
      }
      if (c.capturePct && ui.phase === 'play' && m.end === null) {
        big.hidden = false
        big.insertAdjacentHTML('beforeend', '<button class="fd-opt" type="button" data-act="capture">' + icon(cmdIcon('capture')) + '<span>' + t('field.cap.try', { n: c.capturePct }) + '</span></button>')
      }
      // 한 줄 안내: 처음 무리를 보내기 전까지만 (자세 단추가 떠 있으면 그 자리를 비운다)
      const line = ui.phase === 'ready' ? t(c.touch ? 'field.hint.ready.touch' : 'field.hint.ready.pc') : !c.sentGroup ? t(c.touch ? 'field.hint.group.touch' : 'field.hint.group.pc') : ''
      const showHint = ui.phase === 'play' && m.end === null && !bigOn && line !== '' && !mvp
      // 준비 화면: 진 카드 셋(고른 것 금빛 ✓) + 적의 진 (카드를 누르면 맵의 우리 진이 그 꼴로 다시 선다) · 시험판은 진이 하나라 숨는다
      const showLines = m.end === null && (mvp
        ? c.allSelected === true && ui.phase !== 'end' && m.rule !== 'sea' && ui.sel.some(g => g !== 3)
        : ui.phase === 'ready')
      lines.hidden = !showLines
      foe.hidden = ui.phase !== 'ready' || mvp
      const nextLineKey = `${c.line}:${c.foeLine}`
      if (showLines && nextLineKey !== lineKey) {
        lineKey = nextLineKey
        lines.innerHTML = [0, 1, 2].map(i => `<button class="fd-line${c.line === i ? ' on' : ''}" type="button" data-line="${i}" aria-pressed="${c.line === i}" title="${t(`field.line.desc.${i}` as Key)}">${lineSvg(i)}<b>${t(`field.line.${i}` as Key)}</b></button>`).join('')
        foe.innerHTML = `${lineSvg(c.foeLine, 'var(--fd-side-1)')}${img('icon/unit-spear.png')}${img('icon/unit-archer.png')}${img('icon/unit-buyeo-cavalry.png')}`
      }
      if (mvp) {
        // 고른 무리 이름표: 하나만 골랐을 때 · 큰 수 상자가 떠 있으면 그 위로 올린다
        strip.classList.add('fd-mvp')
        const g = c.cmdG!, k = MVP_GROUPS.indexOf(g as InputGroup)
        selName.hidden = k < 0 || ui.phase === 'end' || m.end !== null
        if (!selName.hidden) {
          const name = m.rule === 'sea' ? t(('field.sea.g.' + g) as Key) : g === 0 && militia ? t('lab.kind.militia') : g === 2 || g === 4 || g === 5 ? t(`field.mvp.g.${g}` as Key) : t(`field.g.${g}` as Key)
          selName.innerHTML = `<i>${mvpGroupKey(g as InputGroup)}</i>${name}${g === 3 ? '' : ` · ${onlyOf(m, ui, g as InputGroup)?.reduce((n, id) => n + m.squads[id]!.men, 0) ?? men[k]}`}`
          root.style.setProperty('--fd-bigh', big.hidden ? '0px' : `${big.offsetHeight + 6}px`)
        }
      }
      hint.hidden = !showHint
      hint.innerHTML = showHint ? `<span>${line}</span>` : ''
    },
    say(text, tone, nowMs) {
      sayText = text; sayTone = tone
      sayUntil = nowMs + P.field.noteMs
      paintSay()
    },
    frame(nowMs) {
      if (hold !== null && !tipShown && nowMs - hold.t0 >= P.field.cmdHintMs) {
        tipShown = true
        showTip(hold.name)
      }
      if (sayText !== '' && nowMs >= sayUntil) { sayText = ''; paintSay() }
    },
  }
}
