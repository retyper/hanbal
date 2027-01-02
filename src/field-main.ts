import { FORMATION_PRESETS } from './field/army-formation.ts'
import { mountDuo } from './field/mainDuo.ts'
import { mountFormation, type FormBoard } from './field/mainFormation.ts'
import { FORM_EMPTY, type FormPick } from './field/formation.ts'
import { landscapeBlocked, onGameRotation } from './ui/landscape.ts'
import { showFirstUse } from './ui/realm/firsts.ts'
import './field/mainBattleHud.css'
import { groundMaterialVersion } from './field/viewGroundMaterial.ts'
/**
 * 전장 시험장 진입점 (field.html) — 본편 전투 실시간화 F3. sim(src/field/sim.ts)을 고정 걸음으로 돌리고 화면에 그린다.
 * 주소: ?men=2000 (한 편 사람 수) · ?seed=7 · ?map=meet|cross|stake|high|ambush (ambush=0 이면 기습 실패) · ?hero=<띠 열쇠> · ?gfx=low · ?bench (그리기 재기: window.__fieldBench)
 * 조작은 「눌러서 고르고, 찍어서 보낸다」 (docs/realm/battle-study/50-control-v2.md): 맵 위의 병사·깃·장수를 눌러 고르고, 오른쪽 누름(폰은 땅 누름)으로 보낸다.
 * 숨은 탭에서는 rAF 를 예약하지 않고(규칙 4) 돌아오면 밀린 시간을 몰아 돌리지 않는다.
 */
import { P } from './tune/params.ts'
import { startGfxSafe } from './ui/gfxsafe.ts'
import { guardMedia } from './ui/media-guard.ts'
import { watchMarks } from './ui/marks.ts'
import { fieldCapturable, fieldEndButton, missionSetup, type CampaignFrame } from './realm/field-command.ts'
import { labSetup, withFormation, LAB_DEFAULT, mvpSetup, prepareCavalryRescue, plainSetup, siteSeasons, type LabConfig } from './field/scenario.ts'
import { practiceConfig } from './field/practice.ts'
import { mountLab, savedLabConfig, type Lab, type LabRecord } from './field/mainLab.ts'
import { approachBend } from './realm/data/regions/field-approach.ts'
import { mvpHighMap, nightRaidMap, mvpMap, fortMap, riverMap, fieldMapForSite, forestMap, passMap, openMap } from './field/map.ts'
import type { NodeKind } from './realm/types.ts'
import { battleNations, fieldKits, moraleFill, setFieldNations } from './field/viewLivery.ts'
import type { Saved } from './ui/realm/saves.ts'
import { bustOf, genArtOf, GEN_OWN } from './realm/data/art.ts'
import { applyFieldFormation, beatsKind, createField, fieldArmyFormation, marchFormation, fieldFormationAvailable, liveDuelPair, FORMATION_MAX_WIDTH, FORMATION_MIN_WIDTH, groupMoveTargets, liveCaptureChance, stepField, type MoveTarget } from './field/sim.ts'
import { t, type Key } from './i18n/index.ts'
import { rn } from './i18n/roman.ts'
import { aimInput, attackInputs, attackMoveTarget, cmdInput, dashInput, frontInput, rallyInput, heroDirInput, keysDir, mergePlan, queueGroupOrder, nearestFoe, sendInputs, skillInput, BIG_ARTS, CMDS, DIRECT_ART, OPEN_PATH_ART, type CmdGroup, type InputCtx } from './field/input.ts'
import { actionOf, firstKeyLabel, KEYS } from './field/actions.ts'
import { AFTER_ORDER, ALL_GROUPS, inGroup, MVP_GROUPS, MVP_ALL_KEY, mvpGroupKey, mvpGroupOfKey, pickables, aimExpired, aimPress, aimTap, cellWhy, inBox, GRP_OF, normalizeSel, candAt, onlyOf, pickBlocks, pickedIds, tapBlock, type PickCand, type UiState } from './field/pickmodel.ts'
import { mountFlags, MVP_CMDS, MVP_FLAG_KEYS, type FlagsView, type HeroBtn } from './field/mainFlags.ts'
import { mountArrows, mountPad, type Arrows, type Pad, type PadBtn } from './field/mainPad.ts'
import { mountFirst, mountSteps, type First, type Steps } from './field/mainHelp.ts'
import { mountHelp, type Help } from './field/mainCard.ts'
import { elevationAt } from './field/bowRange.ts'
import { touchFormation } from './field/mainFormationDrag.ts'
import { drawBlockOrders, drawCapMark, drawCrossingRecovery, drawHeroHp, drawKeyTags, drawMarks, drawMovePreview, drawOdds, drawPaths, drawVolley, drawVolleyZone, drawWhiteFlags, reachRadius, type Odds, type Reach, type VolleyPath, type Path, type Volley, type Box, type Mark, type MarkShape, type Ring } from './field/mainFlagMarks.ts'
import { seaHullHit } from './field/viewSea.ts'
import { G_HIGH, HERO_DIR, HIT_BLOCKED, LINES, OP_BREACH, OP_STANCE, OP_SWEEP, OP_CALL, OP_CAPTURE_HERO, OP_DUEL, OP_FORMATION, OP_AUTO, OP_MOVE, TARGET_FLAGSHIP, ORD_CHARGE, ORD_FLANK, ORD_HOLD, ORD_VOLLEY, ORD_DIRECT, CMD_DIRECT, FIELD_SEASONS, type FieldInput, type FieldSeason, type InputGroup, type MoveFormation } from './field/types.ts'
import { nearestDir } from './field/num.ts'
import { roll } from './core/rng.ts'
import { mountMini, type Mini } from './field/mainMini.ts'
import { serialize } from './field/rec.ts'
import { barPct, bladeLeftOf, mountHud, type EndCap, type EndStats, type EndWhy, type Hud } from './field/mainHud.ts'
import { downhillDust } from './field/viewHit.ts'
import { mountCavalryScene } from './field/mainCavalryScene.ts'
import { mountFleetMarks } from './field/mainFleetMarks.ts'
import { haptics } from './ui/haptics.ts'
import { quality } from './ui/realm/quality.ts'
import { createFieldSound, soundCamOf, soundFrameOf } from './field/mainSound.ts'
import type { FlagKind } from './field/mainSoundModel.ts'
import { advance } from './field/viewLoop.ts'
import { readField, type VLoss, type VModel } from './field/viewRead.ts'
import { clampCenter, clusterCenter, fitZoom, followCam, frameBox, newCam, nextLevel, toField, toScreen, wholeZoom, type Rect, type Viewport } from './field/viewCamera.ts'
import { battleBanner, combatImage, heroStripNames, loadArt, unitArtKey, warmFieldUnits } from './field/viewArt.ts'
import { cmdIcon } from './field/mainCmdIcons.ts'
import { airborne, bannerSpot, drawField, focusPoints, ownFlagTip, resetFx, setFieldSel, worldSize } from './field/view.ts'
import { setDecalSeed } from './field/viewDecals.ts'
import type { DuelSide } from './duel/view.ts'
import { kitOfSprite } from './raid/hero-kit.ts'
declare const __DUEL_CAST_NAMES__: Readonly<Record<string, string | undefined>>

startGfxSafe()
guardMedia()
watchMarks(document.body, `${import.meta.env.BASE_URL}realm/`) // 글 속 이모지를 게임 표식 그림으로 (12-27)

const query = new URLSearchParams(location.search)
const num = (key: string, dflt: number): number => { const v = Number(query.get(key)); return Number.isFinite(v) && query.has(key) ? Math.trunc(v) : dflt }
/** ?mvp = 고르고 오른쪽 누름 시험판 (1 앞줄 · 2 활 · 3 위 날개 · 4 아래 날개 · 5 장수를 골라 둔 채 · 오른쪽 누름 땅 = 이동 · 적 = 공격 · Shift 길 잇기 · Space 멈춤 · 장수 걷기·큰 수 넷·비기 단추 없음) */
/** lab.html (전장 실험실 · 56-lab.md) — 시험판 조작 그대로 · 왼쪽 판 짜기 · 판이 끝날 때마다 기록 한 줄 */
const LAB = document.documentElement.dataset['lab'] === '1'
const campaign = query.has('campaign') ? (window.frameElement as CampaignFrame | null)?.campaignBattle : undefined
const MVP = query.has('mvp') || LAB
/** 실험실의 군대 편성 판 (62-army-formation.md) — 전투 전에 먼저 뜬다 · lab.html?duo 면 옛 장수 짝 판 그대로 */
const FORM = LAB && !query.has('duo')
let formPick: FormPick = FORM_EMPTY
let formBoard: FormBoard | null = null
/** 편성 판의 「전투 시작」이 판을 다시 세우는 동안에는 편성 판을 다시 열지 않는다 */
let formStarting = false
/** 실험실의 판 짜임 (저장해 둔 것 · 없으면 기본) */
const MVP_SEASON = (FIELD_SEASONS as readonly string[]).includes(query.get('season') ?? '') ? query.get('season') as FieldSeason : undefined
let labCfg: LabConfig = (LAB ? practiceConfig(query.get('practice')) ?? savedLabConfig() : null) ?? LAB_DEFAULT
if (LAB && MVP_SEASON) labCfg = { ...labCfg, season: MVP_SEASON }
// 병종 그림을 볼 때 — ?lineup=pike,slinger,scout 면 두 편의 앞줄 · 뒷줄 · 날개 병종 (lab.html)
const lineup = LAB ? (query.get('lineup') ?? '').split(',').filter(Boolean) : []
if (lineup.length === 3) labCfg = { ...labCfg, sides: labCfg.sides.map((s) => ({ ...s, front: { ...s.front, kind: lineup[0] }, bows: { ...s.bows, kind: lineup[1] }, horseKind: lineup[2] })) } as unknown as LabConfig
const root = document.getElementById('field') as HTMLDivElement
root.innerHTML = `<canvas id="fd-cv"></canvas>
<div id="fd-rotate" hidden><div><span>↻</span><h2>${t('field.rotate.h')}</h2><p>${t('field.rotate.p')}</p></div></div>`
const style = document.createElement('style')
style.textContent = `
html,body{margin:0;height:100%;background:#10140d;overflow:hidden;font-family:system-ui,sans-serif;color:#f3ecd8}
#field{position:fixed;inset:0;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#field :is(input,textarea,[contenteditable]){user-select:text;-webkit-user-select:text;-webkit-touch-callout:default}
#fd-cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.fd-capscene{position:fixed;inset:0;z-index:2147483000;font-family:'Gowun Dodum','Malgun Gothic',sans-serif}
body:has(>.fd-capscene) .tipb{display:none!important}
.fd-capcard{position:absolute;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:0 24px;box-sizing:border-box;text-align:center;background:#0008;color:#f3ecd8}
.fd-capcard[hidden]{display:none}
.fd-capcard b{font-family:'Song Myung','Gowun Batang',serif;font-weight:400;font-size:clamp(30px,10vh,54px);color:#ffd27a;text-shadow:0 2px 0 #3a2208,0 4px 14px #000}
.fd-capcard.away b{color:#f0a58e}
.fd-capcard span{font-size:clamp(15px,4.4vh,20px);text-shadow:0 1px 4px #000}
#fd-rotate{position:absolute;inset:0;background:#10140df0;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 16px;box-sizing:border-box}
#fd-rotate[hidden]{display:none}
#fd-rf{position:absolute;left:0;top:0;pointer-events:none;z-index:4}
.fd-rfi{position:absolute;left:-26px;top:-20px;display:flex;align-items:center;gap:3px;padding:3px 8px 3px 4px;border-radius:14px;background:#000b;border:2px solid #fff6;font-size:16px;font-weight:800;color:#fff}
.fd-rfi[hidden]{display:none}
.fd-rfi.s0{border-color:var(--fd-side-0)}
.fd-rfi.s1{border-color:var(--fd-side-1)}
.fd-rfi img{width:26px;height:26px;object-fit:contain}
.fd-rfi i{width:0;height:0;border:7px solid transparent;border-left:11px solid #fff;margin-right:-4px}
.fd-rfi.s0 i{border-left-color:var(--fd-side-0)}
.fd-rfi.s1 i{border-left-color:var(--fd-side-1)}
#fd-rotate span{font-size:44px}
#fd-rotate h2{margin:8px 0;font-size:20px}
#fd-rotate p{margin:0;font-size:14px;line-height:1.5}
`
document.head.append(style)

const cv = document.getElementById('fd-cv') as HTMLCanvasElement
const rotate = document.getElementById('fd-rotate') as HTMLDivElement

const battleSite = query.get('site')
function readSiteSave(): Saved | null {
  if (!battleSite || LAB) return null
  try {
    const saved: Saved | null = JSON.parse(localStorage.getItem('hanbal.realm.v2') ?? 'null')
    return saved?.v === 2 ? saved : null
  } catch { return null }
}
const saved = readSiteSave()
const siteWeather = siteSeasons(saved?.realm, MVP_SEASON)
setFieldNations(campaign?.nations ?? battleNations(saved?.realm ?? null, battleSite, query.get('from'), query.get('role') === 'defend'))
for (const side of [0, 1] as const) {
  root.style.setProperty(`--fd-side-${side}`, fieldKits[side].c)
  root.style.setProperty(`--fd-morale-${side}`, moraleFill(fieldKits[side].c))
  root.style.setProperty(`--fd-trim-${side}`, fieldKits[side].c2)
}
const art = loadArt(import.meta.env.BASE_URL + 'realm/')
const heroPick = query.get('hero')
/** ?hero= 로 고른 우리 장수가 활 · 돌팔매 · 방울이면 멀리서 쏜다 (본편은 campaignMission 이 싣는다) */
const pickKit = heroPick === null ? undefined : kitOfSprite(heroPick)
const pickFar = pickKit === 'bow' || pickKit === 'sling' || pickKit === 'magic' ? { far: pickKit } as const : {}
function savedSiteMap(site: string, defender: 0 | 1) {
  const node = saved?.v === 2 ? saved.realm?.nodes?.[site] : undefined
  const from = query.get('from')
  const requested = query.get('edge')
  const edge = from && saved?.realm?.edges ? Object.values(saved.realm.edges).find(e =>
    (requested === null || e.id === requested) && ((e.a === from && e.b === site) || (e.b === from && e.a === site))) : undefined
  const approach = query.get('approach') === 'night' ? 'night' : 'march'
  const result = query.get('result')
  const ambush = approach !== 'night' ? 'none' : result === 'success' ? 'success' : result === 'caught' ? 'fail' : 'none'
  const bend = edge ? approachBend(saved?.realm.region ?? 'byeonhan-mini',edge,site) : 0
  const map = node && (!from || edge) ? fieldMapForSite(node, edge, defender, approach, ambush,bend) : null
  if (map) return map
  const issue = !node ? '현재 저장에서 해당 고을을 찾을 수 없습니다.' : from && !edge ? '두 고을을 잇는 진입로가 없습니다.' : '이 진입로는 수상 전장입니다.'
  document.body.textContent = issue
  throw new Error(issue)
}
/** 시험장의 터 (?map=stake&ground=mountain|shore|field&town=이름) */
const TEST_SITE: Readonly<Record<string, NodeKind>> = { mountain: 'fort', shore: 'port', field: 'village' }
const makeMap = () => {
  const def=query.get('role')==='defend'?0:1
  const site = query.get('site')
  if (site) {
    return savedSiteMap(site, def)
  }
  switch (query.get('map')) {
    case 'cross': case 'river': return riverMap(def)
    case 'stake': { const kind = TEST_SITE[query.get('ground') ?? '']; return kind ? fieldMapForSite({ id: query.get('town') ?? 'test', kind, tags: [], walled: true }, undefined, def) ?? fortMap(def) : fortMap(def) }
    case 'moat': return fortMap(def,false,true)
    case 'fort': return fortMap(def,true,true)
    case 'riverFort': case 'earthFort': return fortMap(def,true,true,query.get('map')==='riverFort',query.get('map')==='earthFort' || query.get('relief')==='earth' || query.get('relief')==='both',query.get('relief')==='hill' || query.get('relief')==='both')
    case 'high': return mvpHighMap()
    case 'forest': return forestMap()
    case 'pass': return passMap(def)
    case 'open': return openMap()
    case 'ambush': return nightRaidMap(fortMap(def), def, query.get('ambush') !== '0')
    default: return mvpMap()
  }
}
let low = query.get('gfx') === 'low'
let seed = LAB ? labCfg.seed : num('seed', 7)
const men = num('men', 1200)
/** 우리 장수와 적장이 같은 그림이 되지 않게 열쇠를 나눈다 (둘 다 대시 칸이 있는 띠) */
const HERO_KEY_OURS = 'ara', HERO_KEY_FOE = query.get('foehero') ?? 'bakdal'
/** 준비 화면에서 고른 우리 진 (0 방패 벽 · 1 창 쐐기 · 2 넓은 날개) — 「다시」 뒤에도 그대로 */
let lineChoice = 0
let stagedLine: number | null = null
let lineChosen = false
let duelOpen = false
/** 겨루기 창을 못 띄운 판 — 같은 판에서 되풀이해 열지 않는다 */
let allSelected = false
let attackMoveArmed = false

/** 적 진 (0~2) — 씨앗이 정한 것(엔진이 같은 굴림으로 고르던 값)을 우리가 미리 고른다. 같은 진이 세 판 연속 나오지 않게 직전 둘을 기억 */
const foeRoll = (s: number): number => Math.floor(roll(s, 0, 'line:1') * LINES)
const foeHist: number[] = []
function nextFoeLine(): number {
  const c = foeRoll(seed + 1), n = foeHist.length
  return n >= 2 && foeHist[n - 1] === c && foeHist[n - 2] === c ? (c + 1) % LINES : c
}
let foeLine = foeRoll(seed)
foeHist.push(foeLine)
/** 실험실에서 지금 서는 판 짜임 — 편성 판이 켜져 있으면 고른 편성을 싣는다 */
const labNow = (): LabConfig => FORM ? withFormation(labCfg, formPick) : labCfg
function newSetup() {
  if (campaign) {
    const setup = missionSetup(campaign.mission, fieldCapturable(campaign))
    // 본편이 넘긴 장수 띠 이름 — 그림만 (heroKey)
    heroStripNames.clear(); for (const [id, strip] of Object.entries(campaign.heroStrips ?? {})) heroStripNames.set(id, strip)
    if (!setup) throw new Error('Unsupported campaign battlefield')
    return setup
  }
  if (MVP) {
    const sm = LAB ? labSetup(labNow(), seed) : mvpSetup(seed, men, siteWeather.season)
    if (!LAB) {
      Object.assign(sm, siteWeather)
      if (query.has('site') || ['river','cross','stake','moat','fort','riverFort','earthFort','ambush','high','pass','forest'].includes(query.get('map') ?? '')) sm.map = makeMap()
      sm.night = sm.map.raid !== undefined
      if (query.get('reinforcements') === 'cavalry') prepareCavalryRescue(sm)
    }
    // 철갑 그림을 볼 때 — ?iron=spear,bow 면 우리 편의 그 병종만, ?iron=all 이면 두 편 모두 철갑
    const iron = query.get('iron')
    if (iron !== null) sm.sides = sm.sides.map((sd, i) => {
      const clad = Object.keys(sd.kinds ?? {}).filter((k) => iron === 'all' || (i === 0 && iron.split(',').includes(k)))
      return clad.length === 0 ? sd : { ...sd, iron: clad, arms: Object.fromEntries(clad.map((k) => [k, Math.round(P.realm.equipIron * 1000)])) }
    }) as unknown as typeof sm.sides
    if (sm.sides[0].hero !== null) { Object.assign(sm.sides[0].hero, { id: HERO_KEY_OURS }, pickFar); if (heroPick !== null) heroStripNames.set(HERO_KEY_OURS, heroPick) }
    if (sm.sides[1].hero !== null) sm.sides[1].hero.id = HERO_KEY_FOE
    return sm
  }
  const su = { ...plainSetup(seed, men, true, makeMap()), ...siteWeather }
  su.sides[0].form = lineChoice as 0 | 1 | 2
  su.sides[1].form = foeLine as 0 | 1 | 2
  if (su.sides[0].hero !== null) su.sides[0].hero.id = HERO_KEY_OURS
  if (su.sides[1].hero !== null) su.sides[1].hero.id = HERO_KEY_FOE
  return su
}
let state = createField(newSetup())
/** 처음 선 대의 수 — 이 번호부터는 원군 (sim arriveReinf 가 뒤에 덧붙인다) */
let baseSquads = state.squads.length
let cur: VModel = readField(state)
// The rainy river repaints translucent glyphs, banks and weather together.
// Keep this scene on Canvas 2D's software backend to avoid stalls in that composite.
const ctx = cv.getContext('2d', { alpha: false }) as CanvasRenderingContext2D
let prev: VModel | null = null
/** 아직 그림이 못 읽은 깎임 사건 (한 프레임에 틱이 여럿 돌아도 안 빠진다) · 위쪽 숫자를 늦춰 보이려는 판 기록 */
let lossAcc: VLoss[] = []
const hist: { t: number; m: VModel }[] = []
let paused = false
/** 그리는 시계 (멈추면 서고 · 끝나면 잠깐 느려진다) · 끝난 시각 · 끌어서 옮긴 카메라 · 목표를 한 번 더 늦춘 자리 */
let viewMs = 0
let endAt = 0
let pan: { x: number; y: number; until: number } | null = null
/** 시험판: 휠로 당기고 민 배율 (저절로 담는 배율에 곱한다 · 판 전체가 다 보이는 데까지 민다) · 가장자리에 마우스가 머문 때 · 무리 키를 마지막으로 누른 때 */
let userZoom = 1, edgeSince = -1
const lastPick = { g: -1, at: -1e9 }
let tgt: { x: number; y: number } | null = null
let hud: Hud
/** 소리 (F3e) — 첫 손짓 뒤에만 나고 · 멈춤·숨은 탭에서는 안 부른다 */
const fsnd = createFieldSound()
const fleetMarks = state.map.rule === 'sea' ? mountFleetMarks(root, import.meta.env.BASE_URL + 'realm/') : null
const cavalryScene = mountCavalryScene(root, fsnd)
let soundTick = -1, soundEpoch = 0
let hitStopUntil = 0
let acc = 0
let last = 0
let raf = 0
let warmed = false, warmSince = 0
let firstPainted = false
let blocked = false
let introLeft = P.field.introMs
/** 시작 화면(ready)에서는 판 전체를 보며 깃발을 꽂고 · 전투 개시를 누르면 play. 처음부터 장수가 골라져 있다 */
const ui: UiState = { phase: 'ready', sel: [3] }
/** 아직 sim 에 안 들어간 입력 (tick = 다음에 돌 틱) */
let queue: FieldInput[] = []
/** 시작 화면에서 꽂아 둔 입력 (같은 무리·같은 갈래를 다시 꽂으면 바뀐다) */
let plan: FieldInput[] = []
/** 무리마다(0 앞줄 · 1 활 · 2 기병 · 3 장수) 마지막으로 보낸 자리와 깃발 모양 */
const lastGoal: Array<{ u: number; v: number } | null> = [null, null, null, null, null, null]
const lastShape: MarkShape[] = ['move', 'move', 'move', 'move', 'move']
/** 앞줄 자세 단추의 지금 값 (알아서면 -1) · 무리를 한 번이라도 보냈나 · 장수를 한 번이라도 보냈나 */
const cmdNow: number[] = [-1, -1, -1]
let sentGroup = false
let usedCharge = false
let leadK = 1
let step3Latched = false
let auraUntil = 0
/** 싸움 중 어떤 입력이든 한 번 들어가면 처음 안내는 걷힌다 */
let firstDone = false
/** 이번에 판이 보인 큰 부딪힘의 종류 (상성이 맞음 · 막힘) · 판이 시작할 때의 편별 사람 수 (끝 상자의 숫자) */
let fxGold = false, fxBlocked = false
/** 이번에 다시 선 대 (그 대 위에서 「+N」 이 떠 막대로 날아간다) · 판이 갈린 순간(먼저 무너진 틱)의 편 사기 둘 (끝 상자의 두 숫자) */
const flyQ: { id: number; n: number }[] = []
let breakMor: [number, number] | null = null
/** 찍는 큰 수: 2 화살비 · 3 옆치기 (찍을 때까지 판이 느려진다) · 누르고 있는 동안만 고른 무리(숫자키) · 마우스 올린 무리 */
let aiming = -1, aimSince = 0
/** 찍는 중이 저절로 취소된 직후 이 시각까지는 누름이 장수 공격으로 새지 않게 삼킨다 */
let aimGraceUntil = 0
let heldPick = -1
let hoverG = -1, hoverBlock = -1
/** 시험판: 마우스를 올린 적 대 (상성 세모를 크게) */
let hoverFoe = -1
let aimCur: HTMLImageElement
/** 첫 판 안내 (처음 세 걸음 · 이기는 법 한 줄) — 다 하면 저장하고 다시 안 뜬다 */
const TUT_KEY = 'field.tutorial.v1'
/** 넷째 걸음(밀침)은 뒤에 붙었다 — 앞 셋을 마친 사람에게는 넷째만 뜬다 */
const TUT4_KEY = 'field.tutorial.bash'
const readKey = (k: string): boolean => { try { return localStorage.getItem(k) === '1' } catch { return false } }
const tut3 = readKey(TUT_KEY)
let tutDone = tut3 && readKey(TUT4_KEY)
const stepOk = [tut3, tut3, tut3, false]
/** 이 판에서 우리 장수가 밀친 수 (결과 한 장 · 넷째 걸음) · 넷째 걸음이 떴나 */
let bashN = 0, step4Latched = false
let flashStep = -1, flashAt = 0, playMs = 0
let steps: Steps
let pad: Pad
let arrows: Arrows
/** 장수 걷기: 마지막으로 보낸 방향(없으면 -1) · 손가락 스틱의 방향 · 「적을 쳐라」로 찍힌 적에게 뜨는 표적 테 · 마지막으로 읽은 못 쓴 까닭 */
let heroDirSent = -1, padDir = -1
const foeFlash: { id: number; at: number }[] = []
let lastWhyTick = 0
const lastGrpWhyTick = [0, 0, 0]
let heroOrdered = false
/** 장수가 처음 선 자리 (움직였는지 보려고) · 무리 곁을 지날 때 튀는 고리의 시작 시각 */
let heroStart: { u: number; v: number } | null = null
const nudgeAt = [0, 0, 0, 0, 0, 0]
/** 카메라: 장수를 따라가는 것이 기본 · Tab 은 싸움을 따라감 · Y 는 풀기(화살표·가장자리·휠로 옮긴다) */
let camFree = false
const FOLLOW_KEY = 'hanbal.field.autoCamera'
let autoCamera = true
try { autoCamera = localStorage.getItem(FOLLOW_KEY) !== 'off' } catch { /* 저장이 막힌 환경 */ }
// 수동 전환 순간의 시야를 보관한다. 전투 개시나 저사양 모드 전환 때도 되돌아가지 않는다.
let manual: { x: number; y: number; zoom: number } | null = null
function toggleCamera(): void {
  autoCamera = !autoCamera
  manual = autoCamera ? null : { x: cam.x, y: cam.y, zoom: cam.zoom }
  pan = null; miniHero = null; tgt = null; userZoom = 1
  hud.setFollow(autoCamera)
  paintKey.x = NaN
  try { localStorage.setItem(FOLLOW_KEY, autoCamera ? 'on' : 'off') } catch { /* 이 전투에만 적용 */ }
}
/** 시험·촬영용 카메라 고정 (sim 단위 자리 · 배율) — window.__fieldCam(u, v, zoom) · 인자 없이 부르면 푼다 */
let camLock: { u: number; v: number; zoom: number } | null = null
/** 미니맵을 눌러 옮긴 카메라가 풀려 돌아오는 때를 가리는 장수 자리 (장수가 움직이면 곧바로 돌아온다) */
/** 큰 조작표를 이미 본 판 수 (저장 칸) */
const HELP_KEY = 'hanbal.field.helpSeen'
let helpGames = 0
try { helpGames = Math.max(0, Number(localStorage.getItem(HELP_KEY)) || 0) } catch { /* 저장 칸이 막혀도 판은 돈다 */ }
let bigNow = false
let miniHero: { u: number; v: number } | null = null
let mini: Mini
let camFight = false
let helpOpen = false
/** 시험판: 준비 화면의 조작표를 누름·Esc 로 접었나 (다시 시작하면 다시 편다) */
let helpFolded = MVP && !campaign
let slow = false
/** ?touch=1 은 폰 배치를 강제한다 (헤드리스·PC 에서 폰 화면을 볼 때) */
const forceTouch = query.has('touch')
let touchMode = forceTouch || matchMedia('(pointer: coarse)').matches
const keysHeld = new Set<string>()
const mouse = { x: 0, y: 0, in: false, at: 0 }
let flags: FlagsView
/** 소리 없이 말하기 · 마지막으로 못 한다는 소리를 낸 시각 (아래 mountFlags 뒤) */
let sayQuiet: FlagsView['say'], whyAt = -Infinity
let help: Help
let first: First
let vp: Viewport = { w: 1, h: 1 }
let dpr = 1
/** 위 단추·사기 띠 아래 끝과 아래 띠·안내 줄 위 끝 (화면 px) — 실제 DOM 높이를 읽는다. 이만큼은 카메라 여유로 둬서 판 끝 병사가 띠에 안 깔린다 */
let padTop = 0, padBottom = 0, padTick = 0
/** 실험실의 판 짜기 서랍이 덮는 왼쪽 폭 (화면 px · 닫히면 0) */
let padLeft = 0
function measurePads(): void {
  const bottomOf = (id: string): number => { const e = document.getElementById(id); return e === null || e.hidden ? 0 : e.getBoundingClientRect().bottom }
  padTop = Math.ceil(Math.max(bottomOf('fd-hud'), bottomOf('fd-edge')))
  const strip = document.getElementById('fd-strip'), hint = document.getElementById('fd-hint')
  const stripTop = strip === null || strip.hidden ? vp.h : strip.getBoundingClientRect().top
  const hintTop = hint === null || hint.hidden ? stripTop - P.field.hintBandPx : hint.getBoundingClientRect().top
  padBottom = Math.max(0, Math.ceil(vp.h - Math.min(stripTop - P.field.hintBandPx, hintTop)))
  const side = document.getElementById('lab-side')
  padLeft = side === null || side.hidden ? 0 : Math.ceil(side.getBoundingClientRect().right)
}
/** 카메라가 갈 수 있는 곳: 판 둘레에 여유를 둔다 (맨 위·옆 대가 잘리지 않게) */
const bounds = (): Rect => {
  const w = worldSize(cur), c = P.field.cellPx
  const z0 = Math.max(0.05, (vp.h - padTop - padBottom) / w.h)
  return { left: -P.field.camMarginSideCells * c, top: -Math.max(P.field.camMarginTopCells * c, padTop / z0), right: w.w + P.field.camMarginSideCells * c, bottom: w.h + Math.max(P.field.camMarginBottomCells * c, padBottom / z0) }
}
let cam = newCam(vp, bounds())

function resize(): void {
  vp = { w: Math.max(1, innerWidth), h: Math.max(1, innerHeight) }
  dpr = Math.min(devicePixelRatio || 1, low ? P.field.dprLow : P.field.dprMax)
  // 화소 수 상한: 큰 화면에서 캔버스가 수천만 화소가 되지 않게 (4K 에서 프레임이 20ms 를 넘던 것)
  if (vp.w * vp.h * dpr * dpr > P.field.canvasPixelsMax) dpr = Math.sqrt(P.field.canvasPixelsMax / (vp.w * vp.h))
  paintKey.x = NaN
  cv.width = Math.round(vp.w * dpr); cv.height = Math.round(vp.h * dpr)
  blocked = landscapeBlocked()
  rotate.hidden = !blocked
  hud.hide(blocked)
  measurePads()
  cam = newCam(vp, bounds(), cam.level)
  followTarget(0, true)
}

const heroNow = (m: VModel = cur): VModel['heroes'][number] | undefined => m.heroes.find(e => e.side === 0)

/**
 * 시작 화면: 높이에 맞춰 우리 진영 쪽을 보인다(옆으로 옮겨 적 쪽을 본다).
 * 싸우는 중: 장수를 따라간다(화면 가운데에서 우리 쪽으로 살짝 물러나 서서 앞이 더 보인다). Tab 은 맞붙은 곳을 담고, Y 는 카메라를 푼다.
 */
function followTarget(dt: number, snap = false): void {
  const b = bounds()
  const now = performance.now()
  // 시험판: 판이 돌지 않는 동안(멈춤)은 손으로 옮긴 카메라가 돌아가지 않는다 — 다시 돌면 그때부터 panBackMs
  if (MVP && pan !== null && pan.until !== Infinity && !mvpRunning()) pan.until = Math.max(pan.until, now + P.field.panBackMs)
  if (pan !== null && now >= pan.until) pan = null
  { const hh = heroNow(); if (miniHero !== null && (pan === null || hh === undefined || hh.u !== miniHero.u || hh.v !== miniHero.v)) { if (pan !== null && ui.phase !== 'ready' && !MVP) pan = null; miniHero = null } }
  let raw: { x: number; y: number }
  let zt: number | undefined
  let direct = false
  const hero = heroNow()
  if (manual !== null) {
    if (pan !== null) { manual.x = pan.x; manual.y = pan.y }
    manual.zoom = Math.max(wholeZoom(vp, b), manual.zoom)
    const center = clampCenter(manual.zoom, manual.x, manual.y, vp, b)
    manual.x = center.x; manual.y = center.y
    pan = null
    raw = center
    zt = manual.zoom
    direct = true
  } else if (MVP) {
    // 시험판(?mvp): 두 편의 산(안 달아나는) 대를 다 담는 네모에 맞춘다 — 멀리 떨어진 처음은 넓게, 다가올수록 당겨 든다 (배율은 판을 채우는 배율 ~ mvpZoomMax)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    // 우리 원군은 저절로 담는 네모에서 뺀다 — 멀리서 오는 원군과 본대 사이 빈 땅을 비추던 것 (형 11-30) · 본대가 다 쓰러지면 원군도 담는다
    const mainAlive = cur.squads.some(q => q.side === 0 && q.id < baseSquads && q.men > 0 && q.flee !== 1)
    for (const q of cur.squads) {
      if (q.men <= 0 || q.flee === 1) continue
      if (mainAlive && q.side === 0 && q.id >= baseSquads) continue
      const x = pxOf(q.u), y = pxOf(q.v)
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    if (x0 > x1) { x0 = x1 = (b.left + b.right) / 2; y0 = y1 = (b.top + b.bottom) / 2 }
    const mg = P.field.mvpFrameMarginCells * P.field.cellPx
    // 실험실의 판 짜기 서랍이 열려 있으면 그 폭(padLeft)만큼 비켜 담는다 (우리 진이 서랍 밑에 깔리지 않게)
    const want = Math.min((vp.w - padLeft) / (x1 - x0 + 2 * mg), (vp.h - padTop - padBottom) / (y1 - y0 + 2 * mg))
    zt = Math.min(Math.max(fitZoom(vp, b), P.field.mvpZoomMax), Math.max(fitZoom(vp, b), want))
    // 휠: 저절로 담는 배율에 곱한다 (1 아래) — 밀면 판 전체(wholeZoom)까지
    zt = Math.max(wholeZoom(vp, b), zt * userZoom)
    // 위·아래 띠와 왼쪽 서랍 사이 보이는 칸의 가운데에 담는다
    raw = { x: (x0 + x1) / 2 - padLeft / 2 / zt, y: (y0 + y1) / 2 - (padTop - padBottom) / 2 / zt }
  } else if (ui.phase === 'ready') {
    zt = fitZoom(vp, b)
    const ours = cur.squads.filter(q => q.side === 0 && q.men > 0)
    const ox = ours.length === 0 ? (b.left + b.right) / 2 : pxOf(ours.reduce((a, q) => a + q.u, 0) / ours.length)
    const off = (vp.w / 2 - vp.w * P.field.readyAnchorPermille / 1000) / zt
    raw = { x: cur.face === 1 ? ox + off : ox - off, y: (b.top + b.bottom) / 2 }
  } else if (camFree && pan !== null) {
    raw = { x: pan.x, y: pan.y }
  } else if (camFight || hero === undefined) {
    const f = focusPoints(cur)
    const box = frameBox(vp, b, f.xs, f.ys, P.field.frameMarginCells * P.field.cellPx)
    if (box === null) raw = { x: cam.x, y: cam.y }
    else if (cam.level === 0) { raw = { x: box.x, y: box.y }; zt = box.zoom }
    else raw = clusterCenter(f.xs, f.ys, P.field.clusterCells * P.field.cellPx) ?? { x: box.x, y: box.y }
  } else {
    direct = true
    // 맞붙기 전에는 전선 쪽 앞을 비추고, 우리 대가 맞물리거나 적 대가 가까우면 앞쪽 치우침을 풀고 장수에 가장 가까운 싸움을 본다
    const fight = nearestFight(hero)
    leadK += ((fight === null ? 1 : 0) - leadK) * (1 - Math.exp(-dt / P.field.camLeadEaseSec))
    raw = { x: pxOf(hero.u) + cur.face * leadK * vp.w * P.field.camLeadPermille / 1000 / cam.zoom, y: pxOf(hero.v) }
    if (fight !== null) {
      // 장수가 화면 가운데 40% 안에 남게 (싸움이 멀어 화면 밖이면 장수를 따라간다)
      const hx = pxOf(hero.u), hy = pxOf(hero.v), mx = 0.2 * vp.w / cam.zoom, my = 0.2 * vp.h / cam.zoom
      raw = { x: Math.max(hx - mx, Math.min(hx + mx, pxOf(fight.u))), y: Math.max(hy - my, Math.min(hy + my, pxOf(fight.v))) }
    }
  }
  const relief = cavalryScene.focus()
  const rider = relief >= 0 ? cur.squads.find(q => q.id === relief && q.men > 0) : undefined
  if (rider && !pan && !manual) {
    const opponent = cur.squads[rider.target]
    raw = opponent && opponent.side !== rider.side && opponent.men > 0
      ? { x: pxOf((rider.u + opponent.u) / 2), y: pxOf((rider.v + opponent.v) / 2) }
      : { x: pxOf(rider.u), y: pxOf(rider.v) }
    zt = Math.max(zt ?? cam.zoom, Math.min(1.32, vp.w / (48 * P.field.cellPx)))
  }
  if (pan !== null) raw = { x: pan.x, y: pan.y }
  if (tgt === null || snap || pan !== null || direct) tgt = raw
  else { const k = 1 - Math.exp(-P.field.camTargetRate * dt); tgt = { x: tgt.x + (raw.x - tgt.x) * k, y: tgt.y + (raw.y - tgt.y) * k } }
  followCam(cam, tgt.x, tgt.y, dt, vp, b, snap, zt)
  if (!autoCamera && manual === null) manual = { x: cam.x, y: cam.y, zoom: cam.zoom }
  // 싸우는 동안 우리 장수는 늘 화면 가운데 camHeroBoxPermille 상자 안 — 벗어나면 카메라를 곧바로 그만큼 옮긴다 (손으로 둘러보는 동안은 빼고)
  if (ui.phase === 'play' && hero !== undefined && pan === null && !camFree && !MVP && autoCamera) {
    const half = P.field.camHeroBoxPermille / 2000, mx = vp.w * half / cam.zoom, my = vp.h * half / cam.zoom
    const hx = pxOf(hero.u), hy = pxOf(hero.v)
    const c = clampCenter(cam.zoom, Math.max(hx - mx, Math.min(hx + mx, cam.x)), Math.max(hy - my, Math.min(hy + my, cam.y)), vp, b)
    cam.x = c.x; cam.y = c.y
  }
  // 시험·촬영용 고정 (tools/field-watch.ts · window.__fieldCam) — 걸려 있으면 그 자리·배율만 본다
  if (camLock !== null) { cam.zoom = camLock.zoom; cam.x = pxOf(camLock.u); cam.y = pxOf(camLock.v) }
}

/** 장수에 가장 가까운 맞물림(우리 대가 싸우는 중이거나 적 대가 engageCells 안)의 가운데 · 없으면 null */
function nearestFight(hero: { u: number; v: number }): { u: number; v: number } | null {
  const r = P.field.engageCells * P.field.unit, r2 = r * r
  let best: VModel['squads'][number] | null = null, bd = Infinity
  for (const q of cur.squads) {
    if (q.side !== 0 || q.men <= 0) continue
    const engaged = q.aim >= 0 || cur.squads.some(e => e.side === 1 && e.men > 0 && (e.u - q.u) * (e.u - q.u) + (e.v - q.v) * (e.v - q.v) <= r2)
    if (!engaged) continue
    const d = (q.u - hero.u) * (q.u - hero.u) + (q.v - hero.v) * (q.v - hero.v)
    if (d < bd) { bd = d; best = q }
  }
  if (best === null) return null
  const c = P.field.clusterCells * P.field.unit, c2 = c * c
  let su = 0, sv = 0, n = 0
  for (const q of cur.squads) if (q.side === 0 && q.men > 0 && (q.u - best.u) * (q.u - best.u) + (q.v - best.v) * (q.v - best.v) <= c2) { su += q.u; sv += q.v; n++ }
  return { u: su / n, v: sv / n }
}

function restart(): void {
  if (campaign) {
    if (state.end && state.end !== 'invalid') campaign.finish(serialize(state.log.accepted), false)
    return
  }
  cavalryScene.reset()
  // 실험실의 「다시」는 같은 판 (씨앗은 판 짜기에서 바꾼다)
  if (!LAB) { foeLine = nextFoeLine(); foeHist.push(foeLine); seed++ }
  labRec = newLabRec(); res = newRes()
  state = createField(newSetup()); baseSquads = state.squads.length; cur = readField(state); prev = null; acc = 0
  resetFx()
  introLeft = P.field.introMs
  fsnd.stop(); soundTick = -1; soundEpoch = markEpoch
  endAt = 0; viewMs = 0; pan = null; tgt = null; lossAcc = []; hist.length = 0; flyQ.length = 0; breakMor = null; bashN = 0
  ui.phase = 'ready'; ui.sel = [3]; ui.only = undefined; allSelected = false; cancelAttackMove(); helpFolded = MVP && !campaign
  queue = []; plan = []; stagedLine = null; lineChosen = false
  lastGoal.fill(null); lastShape.fill('move'); nudgeAt.fill(0); for (const l of tasks) l.length = 0
  volleyAt = null
  heroDirSent = -1; padDir = -1; foeFlash.length = 0; lastWhyTick = 0; lastGrpWhyTick.fill(0)
  leadK = 1; cmdNow.fill(-1); sentGroup = false; usedCharge = false; aiming = -1; flashStep = -1; playMs = 0; heroOrdered = false; firstDone = false; heroStart = null
  manual = null; camFree = false; camFight = false; cam.level = 0; hud.setZoom(0); userZoom = 1
  hud.showEnd(null)
  markEpoch++
  followTarget(0, true)
  if (!formStarting) formBoard?.open()
}

const gaps: number[] = []
/** 마지막으로 그린 때의 카메라·고른 것·깃발 표시 (멈춤·끝·가로 안내 중에 같으면 다시 안 그린다) */
const paintKey = { x: NaN, y: NaN, z: NaN, sel: '', epoch: -1, banners: -1 }
let markEpoch = 0
let lowAuto = false, goodMs = 0, noLowUntil = 0
function watchLoad(dtMs: number): void {
  // 긴 프레임(탭이 뒤에 깔렸거나 멈췄던 것)은 세지 않는다
  if (dtMs <= 0 || dtMs > P.field.lowIgnoreMs) return
  const t0 = performance.now()
  if (low) {
    // 자동으로 내려갔다면 좋은 프레임이 lowBackSec 초 이어질 때 되돌린다 (되돌린 뒤 noLowSec 초는 다시 안 내린다)
    if (!lowAuto) return
    goodMs = dtMs <= P.field.lowFrameMs ? goodMs + dtMs : 0
    if (goodMs >= P.field.lowBackSec * 1000) { low = false; lowAuto = false; goodMs = 0; noLowUntil = t0 + P.field.noLowSec * 1000; gaps.length = 0; resetFx(); resize() }
    return
  }
  if (t0 < noLowUntil) return
  gaps.push(dtMs)
  if (gaps.length < 60) return
  const mid = [...gaps].sort((a, b) => a - b)[30]!
  let long = 0
  for (const g of gaps) if (g > P.field.lowLongMs) long++
  gaps.length = 0
  // 가운데값이 느리거나, 긴 프레임이 잦으면(들쭉날쭉) 저사양으로 내린다
  if (mid > P.field.lowFrameMs || long * 1000 > P.field.lowLongPermille * 60) { low = true; lowAuto = true; goodMs = 0; resetFx(); resize() }
}

// ---- 조작 v2: 맵에서 고르고 · 찍어서 보내고 · 자세는 단추 ----
const STANCE_SHAPE: readonly MarkShape[] = ['charge', 'hold', 'open']
const unitsOf = (px: number): number => Math.round(px / P.field.cellPx * P.field.unit)
const pxOf = (u: number): number => u / P.field.unit * P.field.cellPx
const gName = (g: number): string => t(`field.g.${g}`  as Key)
const squadsOf = (g: number): VModel['squads'] => cur.squads.filter(q => q.side === 0 && q.men > 0 && (!MVP || q.flee === 0) && inGroup(cur, q, g as InputGroup))
/** 무리 g 에서 지금 고른 덩어리들 (덩어리를 따로 고르지 않았으면 무리 전부) */
const chosenOf = (g: InputGroup): VModel['squads'] => { const only = onlyOf(cur, ui, g); return only ? squadsOf(g).filter(q => only.includes(q.id)) : squadsOf(g) }
/** 명령에 붙이는 덩어리 번호 — 무리 전부면 아무것도 안 붙인다 */
const withOnly = (only: readonly number[] | undefined): { only?: readonly number[] } => only ? { only } : {}
function inputCtx(): InputCtx {
  return { tick: ui.phase === 'ready' ? 0 : state.tick, mapUUnits: cur.mapUUnits, mapVUnits: cur.mapVUnits }
}

/** 고른 것을 바꾼다 (쓰러진 것은 빠지고 비면 장수로 돌아온다) */
/** 시험판: 판이 돌고 있나 (싸우는 중 · 멈추지 않음 · 조작표 닫힘 · 끝나지 않음) */
function mvpRunning(): boolean { return ui.phase === 'play' && !paused && !helpOpen && cur.end === null }
function setSel(g: readonly InputGroup[], all = false, only?: readonly number[]): void {
  if (allSelected !== all) { allSelected = all; markEpoch++ }
  cancelAttackMove()
  const next = normalizeSel(cur, [...g].sort((a, b) => a - b) as InputGroup[])
  if (next.length === ui.sel.length && next.every((x, i) => x === ui.sel[i]) && only?.join() === ui.only?.join()) return
  ui.sel = next; ui.only = only
  markEpoch++
}
/** 사람이 손으로 고른 것 — 고른 대가 정말 바뀌었을 때만 작게 소리 난다 (저절로 바뀌는 setSel 은 조용하다) */
function pickSel(g: readonly InputGroup[], all = false, only?: readonly number[]): void {
  const was = ui.sel
  setSel(g, all, only)
  if (ui.sel !== was && ui.sel.length > 0) fsnd.cue('tap_arms', P.field.soundPickVol)
}

/** 입력을 줄에 더한다 (시작 화면이면 꽂아 둔 것을 바꾼다) */
function accept(inputs: readonly FieldInput[]): void {
  if (inputs.length === 0) return
  if (LAB) for (const i of inputs) labRec.orders[i.g] = (labRec.orders[i.g] ?? 0) + 1
  if (ui.phase === 'ready') plan = mergePlan(plan, inputs)
  else { queue.push(...inputs); firstDone = true }
  markEpoch++
}

/** 맵 위에서 눌러 잡을 수 있는 우리 것들 (화면 px) — 대마다 · 장수 · 깃발 */
function pickCands(): PickCand[] {
  const out: PickCand[] = []
  const reach = P.field.spreadVCells * P.field.cellPx * cam.zoom
  for (const q of cur.squads) {
    // 시험판: 달아나는 대(흰 깃)는 못 고른다
    if (q.side !== 0 || q.men <= 0 || (MVP && q.flee === 1)) continue
    const s = toScreen(cam, vp, pxOf(q.u), pxOf(q.v))
    out.push({ g: (q.late === true ? 5 : MVP && q.grp === 'horse' && q.wing === 1 ? 4 : GRP_OF.indexOf(q.grp)) as InputGroup, x: s.x, y: s.y, reach, ...(MVP ? { id: q.id } : {}) })
  }
  const h = heroNow()
  if (h !== undefined) { const s = toScreen(cam, vp, pxOf(h.u), pxOf(h.v)); out.push({ g: 3, x: s.x, y: s.y, reach: 0 }) }
  const pole = P.field.markPoleCells * P.field.cellPx / 2
  for (const g of ALL_GROUPS) {
    const goal = lastGoal[g]
    if (goal === null || goal === undefined || !flagShown(g)) continue
    const s = toScreen(cam, vp, pxOf(goal.u), pxOf(goal.v) - pole)
    out.push({ g, x: s.x, y: s.y, reach: P.field.flagPickCells * P.field.cellPx * cam.zoom })
  }
  return out
}

/** 누른 곳(화면 px) 가까이의 적 대·적장의 자리 (sim 단위) · 없으면 null */
function enemyFlagship() {
  return cur.heroes.find(h => h.side === 1 && h.stun === 0)
}

/** 함선은 그려진 선체 기준으로 찍는다. 보병 대형의 큰 선택 반경을 쓰면 옆 물과 선체를 가르기 어렵다. */
function seaEnemyAt(x: number, y: number): { u: number; v: number; id: number } | null {
  let best: { u: number; v: number; id: number } | null = null, distance = Infinity
  const tryHull = (p: { u: number; v: number; face: number }, id: number, grp: string) => {
    const screen = toScreen(cam, vp, pxOf(p.u), pxOf(p.v))
    const dx = x - screen.x, dy = y - screen.y, d2 = dx * dx + dy * dy
    if (d2 >= distance || !seaHullHit(dx, dy, grp, p.face, cam.zoom)) return
    best = { u: p.u, v: p.v, id }; distance = d2
  }
  for (const q of cur.squads) if (q.side === 1 && q.men > 0 && q.flee === 0) tryHull(q, q.id, q.grp)
  const hero = enemyFlagship()
  if (hero) tryHull(hero, TARGET_FLAGSHIP, 'hero')
  return best
}

function enemyAt(px: number, py: number): { u: number; v: number; id: number } | null {
  if (cur.rule === 'sea') return seaEnemyAt(px, py)
  // 적장의 몸을 먼저 본다 — 병사 대 속에 서 있어 대가 늘 이기던 것
  const rival = enemyFlagship()
  if (rival) {
    const s = toScreen(cam, vp, pxOf(rival.u), pxOf(rival.v)), r = P.field.sendAttackPx
    if (Math.abs(s.x - px) <= r && py <= s.y + r / 2 && py >= s.y - r * 2) return { u: rival.u, v: rival.v, id: TARGET_FLAGSHIP }
  }
  let best: { u: number; v: number; id: number } | null = null, bestD2 = Infinity
  const reach = P.field.spreadVCells * P.field.cellPx * cam.zoom
  for (const q of cur.squads) {
    if (q.side !== 1 || q.men <= 0) continue
    const s = toScreen(cam, vp, pxOf(q.u), pxOf(q.v))
    const d2 = (s.x - px) ** 2 + (s.y - py) ** 2, r = P.field.sendAttackPx + reach
    if (d2 <= r * r && d2 < bestD2) { bestD2 = d2; best = { u: q.u, v: q.v, id: q.id } }
  }
  for (const e of cur.heroes) {
    if (e.side !== 1) continue
    const s = toScreen(cam, vp, pxOf(e.u), pxOf(e.v))
    const d2 = (s.x - px) ** 2 + (s.y - py) ** 2, r = P.field.sendAttackPx
    if (d2 <= r * r && d2 < bestD2) { bestD2 = d2; best = { u: e.u, v: e.v, id: -1 } }
  }
  return best
}

function enemyStructure(u: number, v: number): VModel['pieces'][number] | undefined {
  const cell = P.field.unit
  return cur.pieces.find(p => p.owner === 1 && p.hp > 0 && !p.open &&
    u >= p.u0 * cell && u < p.u1 * cell && v >= p.v0 * cell && v < p.v1 * cell)
}
function inField(u: number, v: number): boolean {
  return u >= 0 && v >= 0 && u < cur.mapUUnits && v < cur.mapVUnits
}
function structureOrder(w: { x: number; y: number }, now: number, chain: boolean): boolean {
  const u = unitsOf(w.x), v = unitsOf(w.y)
  if (!inField(u, v)) {
    flags.say(t('field.order.outside'), 'why', now); return true
  }
  const piece = enemyStructure(u, v)
  if (piece) {
    if (!ui.sel.some(g => g !== 1 && (piece.kind !== 'moat' || g === 0))) {
      flags.say(t('field.order.melee'), 'why', now); return true
    }
    if (MVP) mvpGive({ kind: 'breach', id: piece.id }, now, chain)
    else for (const g of ui.sel) {
      if (g !== 1 && (piece.kind !== 'moat' || g === 0)) issue(g, { kind: 'breach', id: piece.id })
    }
    flags.say(t('field.order.breach', { hp: Math.ceil(100*piece.hp/piece.maxHp) }), 'ok', now)
    return true
  }
  return false
}

/** 고른 것을 누른 곳(화면 px)으로 보낸다 — 적 위면 그 적 쪽으로 (엔진에 「쳐라」가 오면 그것으로 바꾼다) */
function sendAt(px: number, py: number, now: number, chain = false, ground = false): void {
  if (MVP) { mvpSend(px, py, now, chain, ground); return }
  const w = toField(cam, vp, px, py)
  if (structureOrder(w, now, chain)) return
  const foe = ground ? null : enemyAt(px, py)
  const u = foe === null ? unitsOf(w.x) : foe.u, v = foe === null ? unitsOf(w.y) : foe.v
  const sel = ui.sel
  if (foe !== null && foe.id >= 0) { accept(attackInputs(sel, foe.id, inputCtx())); foeFlash.push({ id: foe.id, at: now }) }
  else accept(sendInputs(sel, u, v, inputCtx()))
  const goal = { u: Math.max(0, Math.min(cur.mapUUnits, u)), v: Math.max(0, Math.min(cur.mapVUnits, v)) }
  // 적을 찍은 것은 붉은 테만 · 깃은 땅으로 보낼 때만 선다
  if (foe === null || foe.id < 0) for (const g of sel) { lastGoal[g] = goal; if (g !== 0 || cmdNow[0]! < 0) lastShape[g] = 'move' }
  if (sel.includes(3)) heroOrdered = true
  if (sel.some(g => g < 3)) sentGroup = true
  fsnd.order((sel.length === 1 && sel[0] === 2 ? 'horse' : 'move') as FlagKind)
  if (!touchMode) flags.say(sel.length > 1 ? t('field.say.many', { n: sel.length }) : t('field.say', { g: gName(sel[0]!), i: t(foe === null ? 'field.i.move' : 'field.i.chase') }), 'ok', now)
  if (sel.some(g => g < 3)) setSel([3])
}

/** 시험판(?mvp)의 길 한 마디 — 땅(그리로) 또는 적 대(그 대를 친다) */
type Task = ({ kind: 'breach'; id: number } | { kind: 'move'; u: number; v: number; formation?: MoveFormation } |
  { kind: 'attack'; id: number } | { kind: 'attackMove'; u: number; v: number; engaged?: number; formation?: MoveFormation }) & { /** 무리 가운데 이 덩어리들만 */ only?: readonly number[] }
/** 무리마다(g 0~4) 길 — 맨 앞이 지금 하는 것 · Shift 로 잇는다 (mvpPathMax 까지) */
const tasks: Task[][] = [[], [], [], [], [], []]
/** 한 마디를 입력으로 (기병·앞줄·활·장수 모두 같은 문법 · 기병은 있는 자리에서 곧게 달려든다) */
function issue(g: InputGroup, k: Task): void {
  const ic = inputCtx(), only = withOnly(liveOnly(g, k))
  if (k.only && !only.only) return
  if (k.kind === 'breach') { accept([{ tick: ic.tick, g, op: OP_BREACH, u: k.id, v: 0, ...only }]); return }
  // 공격 이동: 무리는 엔진이 대마다 알아서 싸우며 간다 · 장수는 stepTasks 가 곁의 적을 골라 준다
  if (k.kind === 'attackMove' && g !== 3) { accept([{ tick: ic.tick, g, op: OP_SWEEP, u: Math.round(k.u), v: Math.round(k.v), ...(k.formation ? { formation: k.formation } : {}), ...only }]); return }
  accept((k.kind === 'attack' ? attackInputs([g], k.id, ic) : sendInputs([g], k.u, k.v, ic, k.kind === 'move' ? k.formation : undefined)).map(i => ({ ...i, ...only })))
}
/** 그 마디를 맡은 덩어리 가운데 아직 부릴 수 있는 것 */
function liveOnly(g: InputGroup, k: Task): readonly number[] | undefined {
  const ids = k.only && squadsOf(g).filter(q => k.only!.includes(q.id)).map(q => q.id).sort((a, b) => a - b)
  return ids?.length ? ids : undefined
}
/** 그 마디가 끝났나 — 땅은 무리 가운데가 arriveCells 안 · 적은 그 대가 달아나거나 쓰러짐 */
function taskDone(g: InputGroup, k: Task): boolean {
  if (k.kind === 'breach') return !cur.pieces.some(p => p.id === k.id && p.hp > 0 && !p.open)
  if (k.kind === 'attack') {
    if (k.id === TARGET_FLAGSHIP) return enemyFlagship() === undefined
    const q = cur.squads[k.id]
    return q === undefined || q.men <= 0 || q.flee === 1
  }
  if (g !== 3) {
    const within = P.field.arriveCells * P.field.unit
    return squadsOf(g).filter(q => !k.only || k.only.includes(q.id)).every(q => q.posted || k.kind !== 'attackMove' && (!q.goal || (q.u - q.goal.u) ** 2 + (q.v - q.goal.v) ** 2 <= within ** 2))
  }
  const at = fromOf(g)
  if (at === null) return true
  const r = P.field.arriveCells * P.field.cellPx
  return (at.x - pxOf(k.u)) ** 2 + (at.y - pxOf(k.v)) ** 2 <= r * r
}
/** 싸우는 동안(멈추지 않았을 때) 끝난 마디를 걷고 다음 마디를 보낸다 */
function stepTasks(): void {
  for (const g of MVP_GROUPS) {
    const list = tasks[g]!
    if (list.length === 0 || queue.some(i => i.g === g)) continue
    const next = list[0]!
    if (g === 3 && next.kind === 'attackMove' && advanceAttackMove(g, next)) continue
    if (!taskDone(g, next)) continue
    list.shift(); markEpoch++
    if (list.length > 0) issue(g, list[0]!)
  }
}
function advanceAttackMove(g: InputGroup, order: Extract<Task, { kind: 'attackMove' }>): boolean {
  const at = fromOf(g)
  if (at === null) return false
  const u = unitsOf(at.x), v = unitsOf(at.y)
  const radius = P.field.holdTriggerCells * P.field.unit
  const next = attackMoveTarget(cur.squads, u, v, radius, order.engaged)
  if (next >= 0) {
    if (next === order.engaged) return true
    order.engaged = next
    issue(g, { kind: 'attack', id: next })
    return true
  }
  if (order.engaged !== undefined) {
    delete order.engaged
    issue(g, order)
    return true
  }
  return false
}

/**
 * 시험판(?mvp)의 오른쪽 누름 — 땅이면 고른 무리가 그 자리로 · 적 대면 그 대를 친다 (앞줄은 맞붙고 · 활은 닿는 거리까지 가서 쏘고 ·
 * 기병은 있는 자리에서 곧게 달려든다 — 뒤를 치려면 먼저 뒤로 간다). Shift 면 길을 잇는다(셋까지). 고름은 그대로 남는다.
 */
function mvpSend(px: number, py: number, now: number, chain: boolean, ground = false): void {
  if (ui.sel.length === 0) return
  const w = toField(cam, vp, px, py)
  if (structureOrder(w, now, chain)) return
  const foe = ground ? null : enemyAt(px, py)
  if (foe?.id === TARGET_FLAGSHIP && (cur.rule !== 'sea' || ui.sel.includes(3))) { mvpGive({ kind: 'attack', id: TARGET_FLAGSHIP }, now, chain, cur.rule === 'sea' ? [3] : ui.sel); return }
  const sq = foe !== null && foe.id >= 0 ? cur.squads[foe.id] : undefined
  const k: Task = sq !== undefined ? { kind: 'attack', id: sq.id }
    : { kind: 'move', u: Math.max(0, Math.min(cur.mapUUnits, foe === null ? unitsOf(w.x) : foe.u)), v: Math.max(0, Math.min(cur.mapVUnits, foe === null ? unitsOf(w.y) : foe.v)) }
  mvpGive(k, now, chain)
}
/** 시험판: 고른 무리마다 길 한 마디를 준다 (Shift 면 잇는다) — 판 위 오른쪽 누름 · 미니맵 오른쪽 누름이 같이 쓴다 */
function mvpGive(k: Task, now: number, chain: boolean, selected = ui.sel): void {
  if (selected.length === 0) return
  const sq = k.kind === 'attack' ? cur.squads[k.id] : undefined
  for (const g of selected) {
    if (k.kind === 'breach' && (g === 1 || (g !== 0 && cur.pieces.find(p => p.id === k.id)?.kind === 'moat'))) continue
    const only = onlyOf(cur, ui, g), mine: Task = { ...k, ...withOnly(only) }
    // 다른 덩어리의 길에 이어 붙이지 않는다
    const same = tasks[g]!.every(t => t.only?.join() === only?.join())
    if (queueGroupOrder(tasks[g]!, mine, chain && same, P.field.mvpPathMax)) issue(g, mine)
  }
  if (sq !== undefined) foeFlash.push({ id: sq.id, at: now })
  markEpoch++
  if (selected.includes(3)) heroOrdered = true
  if (selected.some(g => g !== 3)) sentGroup = true
  fsnd.order((selected.some(g => g === 2 || g === 4) ? 'horse' : 'move') as FlagKind)
}
/** 시험판(?mvp)의 Q W: 고른 무리의 k 번째 큰 수 (앞줄 돌격·방진 · 활 화살비 · 기병 옆치기 · 장수는 없음) */
function mvpCmd(k: number): void {
  const g = ui.sel.length === 1 ? ui.sel[0]! : -1
  if (g === 3) { mvpHero(k); return }
  const i = MVP_CMDS[g]?.[k]
  if (i !== undefined) pressBig(i)
}
/**
 * 시험판: 우리 무리마다 키 번호 자리 (판 단위) — 앞줄·뒷줄·위 날개는 그 무리 깃 꼭대기 곁(bannerSpot) · 아래 날개(깃이 없다)는 그 날개 가운데 위 · 장수는 머리 위.
 * 키는 아래 단추 차례 그대로 (1 앞줄 · 2 활 · 3 위 날개 · 4 아래 날개 · 5 장수) · 다 달아났거나 없는 무리는 뺀다
 */
function keyTags(): { g: InputGroup; u: number; v: number; label: string }[] {
  const out: { g: InputGroup; u: number; v: number; label: string }[] = []
  // 깃 있는 무리는 깃 꼭대기 곁(keyTagLiftCells 위) · 깃 없는 아래 날개·장수는 몸 바로 위(soldierCells)
  const up = P.field.keyTagLiftCells * P.field.unit, near = P.field.soldierCells * P.field.unit, spot = { u: 0, v: 0, id: 0 }
  MVP_GROUPS.forEach(g => {
    const label = mvpGroupKey(g)
    if (g === 3) { const h = heroNow(); if (h !== undefined) out.push({ g, u: h.u, v: h.v - near * 2, label }); return }
    const mine = squadsOf(g)
    if (mine.length === 0) return
    if ((g === 0 || g === 1 || g === 2) && bannerSpot(cur, 0, GRP_OF[g]!, spot) && mine.some(q => q.id === spot.id)) { out.push({ g, u: spot.u, v: spot.v - up, label }); return }
    out.push({ g, u: mine.reduce((a, q) => a + q.u, 0) / mine.length, v: Math.min(...mine.map(q => q.v - q.bw / 2)) - near, label })
  })
  return out
}
/** 판 단위 자리(u, v)의 바닥 종류 (VModel 의 칸 배열을 읽기만 한다) */
function groundOf(u: number, v: number): number {
  const cu = Math.floor(u / P.field.unit), cv2 = Math.floor(v / P.field.unit)
  return cu < 0 || cv2 < 0 || cu >= cur.mapU || cv2 >= cur.mapW ? 0 : cur.cells[cu * cur.mapW + cv2]!
}
/** 시험판: 찍어 둔 화살비 자리 (u, v 는 sim 단위 · tick0 은 찍은 틱) */
let volleyAt: { u: number; v: number; tick0: number } | null = null
/** 시험판의 화살비 고리 — 찍는 동안 마우스를 따라가는 것 · 찍어 둔 것(이어지는 동안 줄어든다) */
function volleysNow(): Volley[] {
  const out: Volley[] = []
  const r = P.field.volleyRadiusCells * P.field.cellPx
  if (volleyAt !== null) {
    const bows = squadsOf(1).filter(q => q.order === ORD_VOLLEY)
    // 멈춘 채 찍은 것은 아직 엔진에 안 들어갔다(다음 틱) — 그동안도 남긴다
    const live = ui.phase === 'ready' || bows.length > 0 || state.tick <= volleyAt.tick0 + 1
    // 시험판: 활이 걸어가는 동안은 엔진이 화살비 시계를 멈춰 둔다(orderTick) — 고리도 그 시계를 따른다
    const t0 = bows.length > 0 ? Math.max(bows[0]!.orderTick, volleyAt.tick0) : volleyAt.tick0
    const frac = ui.phase === 'ready' ? 1 : 1 - (state.tick - t0) / (P.field.volleySec * P.field.hz)
    if (!live || frac <= 0) volleyAt = null
    else { const x = pxOf(volleyAt.u), y = pxOf(volleyAt.v); out.push({ x, y, r, ok: true, placed: true, frac, path: walkPath(x, y) }) }
  }
  if (aiming === 2 && mouse.in && !touchMode) {
    const w = toField(cam, vp, mouse.x, mouse.y), path = walkPath(w.x, w.y)
    out.push({ x: w.x, y: w.y, r, ok: path === null, placed: false, frac: 1, path })
  }
  return out
}

function bowRadii(volley: boolean): Reach[] {
  return squadsOf(1).map(q => ({ x: pxOf(q.u), y: pxOf(q.v), kind: q.kind,
    height: elevationAt(cur.cells, cur.mapW, q.u, q.v, cur.tableland), mvp: cur.mvp, rain: cur.monsoon, volley }))
}

function zoneNow(): Reach[] {
  if (ui.phase === 'end' || cur.end !== null || (aiming !== 2 && !ui.sel.includes(1))) return []
  return bowRadii(aiming === 2 || squadsOf(1).some(q => q.order === ORD_VOLLEY))
}
/** 화살비 자리 (x, y 판 px) 가 닿는 땅 안이면 null · 밖이면 가장 가까운 활 대에서 닿기 시작하는 자리까지 */
function walkPath(x: number, y: number): VolleyPath | null {
  let best: VolleyPath | null = null, gap = Infinity
  const targetHeight = elevationAt(cur.cells, cur.mapW, unitsOf(x), unitsOf(y), cur.tableland)
  for (const c of bowRadii(true)) {
    const r = reachRadius(c, targetHeight)
    const d = Math.hypot(x - c.x, y - c.y)
    if (d <= r) return null
    if (d - r < gap) { gap = d - r; best = { x0: c.x, y0: c.y, x1: x + (c.x - x) / d * r, y1: y + (c.y - y) / d * r } }
  }
  return best
}
/** 시험판의 장수 칸 단추 셋 (기본 판의 내닫기·비기·모여라 단추와 같은 쿨타임) */
function mvpHeroBtns(): HeroBtn[] {
  const pb = padBtns()
  const out: HeroBtn[] = [pb.dash, pb.skill, pb.rally].map(b => ({ icon: b.icon, label: b.label, frac: b.frac, sec: b.frac > 0 ? b.sec : 0, ...(b.label === '-' ? { none: true as const } : {}) }))
  // R: 원군 부르기 (실험실 · 우리 원군이 「부르면 옴」일 때만 · 부른 뒤에는 오기까지 남은 몫과 초 · 오면 사라진다)
  const r = ourCall()
  if (r !== undefined) {
    const left = r.tick < 0 ? 0 : Math.max(0, r.tick - state.tick), all = Math.max(1, r.callSec * P.field.hz)
    out.push({ icon: KIND_ICON[r.kind] ?? '', label: t('field.mvp.call'), frac: r.tick < 0 ? 0 : Math.min(1, left / all), sec: Math.ceil(left / P.field.hz) })
  }
  // 버팀: 사람이 누르지 않는다 — 우리 사기가 무너짐 문턱 바로 위로 처음 내려오면 저절로 (판마다 한 번 · 걸려 있는 동안 남은 초)
  const sLeft = cur.stood[0] === 1 && cur.standTick[0] >= 0 ? P.field.standSec * P.field.hz - (state.tick - cur.standTick[0]) : 0
  out.push({ icon: cmdIcon('stand'), label: t('field.mvp.stand'), frac: 0, sec: Math.max(0, Math.ceil(sLeft / P.field.hz)), passive: cur.stood[0] !== 1 ? 'wait' : sLeft > 0 ? 'on' : 'used' })
  return out
}
/** 병종 그림 (원군 단추·예고) */
const KIND_ICON: Readonly<Record<string, string>> = { spear: 'icon/unit-spear.png', pike: 'icon/unit-pike.png', shield: 'icon/unit-shield-wall.png', axe: 'icon/unit-axemen.png', slinger: 'icon/unit-slingers.png', scout: 'icon/unit-scouts.png', firebow: 'icon/unit-fire-archers.png', bow: 'icon/unit-archer.png', crossbow: 'icon/unit-han-crossbow.png', horse: 'icon/unit-buyeo-cavalry.png', militia: 'icon/unit-militia.png' }
/** 우리 편의 「부르면 옴」 원군 (아직 안 왔으면 · 정한 초에 오는 원군은 아니다) */
function ourCall(): VModel['reinf'][number] | undefined {
  return cur.reinf.find(r => r.side === 0 && r.call && !r.done)
}
/** 시험판의 장수 기술 (Q 내닫기 · W 비기 · E 모여라 — 기본 판의 그 입력 그대로) · 누르면 그 기술이 닿는 거리 고리가 잠깐 뜬다 */
function mvpHero(k: number): void {
  if (k === 3) { const r = ourCall(); if (r !== undefined && r.tick < 0) accept([{ tick: inputCtx().tick, g: 3, op: OP_CALL, u: 0, v: 0 }]); return }
  if (k > 2) return
  heroRangeK = k; heroRangeUntil = performance.now() + P.field.auraShowMs; markEpoch++
  if (k === 0) doDash()
  else if (k === 1) doSkill()
  else { doRally(); for (const g of [0, 1, 2, 4] as const) tasks[g]!.length = 0 }
}
/** 장수 기술이 닿는 거리 (칸) — 0 내닫기(내닫는 시간 × 걸음 × 배) · 1 비기 · 2 모여라(곁의 기운) */
function heroRangeCells(k: number): number {
  const F = P.field
  if (k === 0) return F.heroDashMs / 1000 * F.speedFrontCellsPerSec * F.heroSpeedPermille / 1000 * F.heroDashSpeedPermille / 1000
  return k === 1 ? F.heroArtCells : F.heroAuraCells
}
/** 시험판: 기술 고리 — 단추에 올린 것(-1 없음) · 누른 것과 그 고리가 걷히는 때 */
let heroHoverK = -1, heroRangeK = -1, heroRangeUntil = 0
/** 시험판의 빠르기 단추 (1 ▶ 느리게 mvpSpeedSlowPermille · 2 ▶▶ 빠르게 mvpSpeedFastPermille — 틱 크기는 그대로, 한 프레임에 쌓는 판 시간만 바뀐다) · 마지막으로 켠 단추 */
let speed: 1 | 2 = 1, speedLit = -1
/** 빠르기 단추 (0 멈춤 · 1 보통 · 2 두 배) — 준비 화면에서 ▶ ▶▶ 는 곧 시작 */
function setSpeed(n: 0 | 1 | 2): void {
  if (n === 0) { if (ui.phase === 'play') { paused = true; hud.setPaused(true) } return }
  speed = n
  if (ui.phase === 'ready') goBattle()
  else if (ui.phase === 'play' && paused) { paused = false; hud.setPaused(false) }
}

/** 활의 수를 지금 못 쓰는 까닭 — 근접병이 붙으면 화살비·직사 둘 다 · 앞이 안 열렸으면 직사 (형 12-15) */
function bowsOff(): { volley?: string; direct?: string } {
  const bows = cur.squads.filter(q => q.side === 0 && q.grp === 'bows' && q.men > 0 && q.flee === 0)
  if (bows.length === 0) return {}
  if (bows.every(q => q.pressed === 1)) { const w = t('field.herowhy.11'); return { volley: w, direct: w } }
  return bows.some(q => q.shot !== undefined) ? {} : { direct: t('field.herowhy.10') }
}
/** 큰 수 넷 (Z 돌격 · X 방진 · C 화살비 · V 옆치기) — 앞의 둘은 바로 · 뒤의 둘은 누르면 땅을 찍을 때까지 판이 느려진다 */
function pressBig(i: number): void {
  if (i === OPEN_PATH_ART) {
    if (cur.rule !== 'sea') { cancelAim(); pressCmd(0, 2) }
    return
  }
  const now = performance.now()
  const off = i === 2 ? bowsOff().volley : i === DIRECT_ART ? bowsOff().direct : undefined
  if (off !== undefined && cellWhy(cur, 1) === null) { flags.say(off, 'why', now); return }
  if (i === DIRECT_ART) {
    if (cellWhy(cur, 1) !== null) { flags.say(t(`field.why.${cellWhy(cur, 1)!}` as Key, { g: gName(1) }), 'why', now); return }
    cancelAim(); volleyAt = null
    accept([{ tick: inputCtx().tick, g: 1, op: OP_STANCE, u: CMD_DIRECT, v: 0 }])
    tasks[1]!.length = 0; sentGroup = true; fsnd.order('open')
    return
  }
  const r = aimPress(aiming, i)
  if (r.act === 'direct') { cancelAim(); pressCmd(0, i); return }
  if (r.act === 'cancel') { cancelAim(); return }
  const g = i === 2 ? 1 : 2
  const why = cellWhy(cur, g as InputGroup)
  if (why !== null) { flags.say(t(`field.why.${why}` as Key, { g: gName(g) }), 'why', now); return }
  aiming = r.aiming; aimSince = now; markEpoch++
  aimCur.src = `${import.meta.env.BASE_URL}realm/${cmdIcon(BIG_ARTS[i]!)}`
  if (!touchMode) cv.style.cursor = MVP ? 'var(--cur-atk, crosshair)' : 'none'
}
function cancelAim(): void { if (aiming === -1) return; aiming = -1; markEpoch++; cv.style.cursor = ''; aimCur.hidden = true }
/** 찍어서 확정: 그 자리에 가장 가까운 적 대가 표적 (엔진의 OP_AIM 이 오면 그것으로 바꾼다 · 그 전에는 명령을 고르고 그 적을 쳐라) */
function confirmAim(px: number, py: number, now: number): void {
  const g = (aiming === 2 ? 1 : 2) as CmdGroup
  const w = toField(cam, vp, px, py), u = unitsOf(w.x), v = unitsOf(w.y)
  const foeId = nearestFoe(cur.squads, u, v)
  accept([aimInput(g as 1 | 2, u, v, inputCtx())])
  // 시험판: 화살비 자리는 이어지는 동안 땅에 남는다 · 활의 길은 걷는다
  if (MVP && g === 1) { volleyAt = { u, v, tick0: ui.phase === 'ready' ? 0 : state.tick }; tasks[1]!.length = 0 }
  if (foeId >= 0) foeFlash.push({ id: foeId, at: now })
  sentGroup = true
  fsnd.order((g === 2 ? 'horse' : 'move') as FlagKind)
  cancelAim()
  if (!MVP) setSel([...AFTER_ORDER])
}

/** 명령 단추 (또는 Z X C V) — g 무리의 idx 번째 명령 · 같은 명령을 다시 누르면 알아서 */
function pressCmd(g: CmdGroup, idx: number): void {
  const now = performance.now()
  const why = cellWhy(cur, g)
  if (why !== null) { flags.say(t(`field.why.${why}` as Key, { g: gName(g) }), 'why', now); return }
  const name = CMDS[g]![idx]
  if (name === undefined) return
  // 앞줄 큰 수는 같은 것을 한 번 더 보내면 엔진이 푼다 (화면이 따로 알아서를 보내지 않는다)
  const only = g === 0 ? onlyOf(cur, ui, g) : undefined
  if (only) {
    // 고른 덩어리만 — 무리 전체의 단추 기억은 건드리지 않는다
    accept([{ tick: inputCtx().tick, g, op: OP_STANCE, u: idx, v: 0, only }])
    if (idx === 0 && ui.phase === 'play') usedCharge = true
    if (tasks[g]!.some(t => !t.only || t.only.some(id => only.includes(id)))) tasks[g]!.length = 0
    fsnd.order(name as FlagKind); sentGroup = true
    return
  }
  const i = g === 0 && idx < 2 ? frontInput(idx as 0 | 1, inputCtx()) : cmdInput(g, idx, cmdNow[g]!, inputCtx())
  accept([i])
  if (g === 0 && idx === 0 && ui.phase === 'play') usedCharge = true
  if (i.op === OP_AUTO) {
    cmdNow[g] = -1; if (g === 0) lastShape[0] = 'move'
    lastGoal[g] = null
  } else {
    cmdNow[g] = idx
    if (g === 0) lastShape[0] = STANCE_SHAPE[idx]!
    fsnd.order((g === 0 ? name : g === 2 ? 'horse' : 'move') as FlagKind)
  }
}

/** 장수 입력 (싸우는 중에만 · 입력 줄로) */
function heroInput(i: FieldInput): void {
  if (ui.phase !== 'play') return
  if (LAB) labRec.orders[3]!++
  queue.push(i); heroOrdered = true; markEpoch++
}
const artCdSec = (a: string): number => a === 'shout' ? P.field.heroCdShoutSec : a === 'stand' ? P.field.heroCdStandSec : a === 'snipe' ? P.field.heroCdSnipeSec : P.field.heroCdVanguardSec
/** F · 모여라 단추: 전부 장수 곁으로 */
function doRally(): void {
  auraUntil = performance.now() + P.field.auraShowMs; markEpoch++
  accept([rallyInput(inputCtx())])
  cmdNow.fill(-1); lastGoal[0] = null; lastGoal[1] = null; lastGoal[2] = null
}
function doDash(): void { heroInput(dashInput(heroDirSent, inputCtx())) }
function doSkill(): void {
  const h = heroNow()
  if (h === undefined) return
  const foe = cur.heroes.find(e => e.side === 1)
  const at = h.art === 'snipe' && foe !== undefined ? foe : h
  heroInput(skillInput(at.u, at.v, inputCtx()))
}
/** WASD 와 스틱 가운데 지금 가려는 방향 · 바뀔 때만 입력을 보낸다 */
function walkHero(): void {
  if (MVP) return // 시험판: 장수 걷기(WASD·스틱) 없음 · 장수도 4 로 골라 오른쪽 누름
  if ((ui.phase !== 'play' && ui.phase !== 'ready') || paused || helpOpen) return
  const held = (names: readonly string[]): boolean => names.some(n => keysHeld.has(n))
  const k = keysDir(held(KEYS.heroUp), held(KEYS.heroDown), held(KEYS.heroLeft), held(KEYS.heroRight))
  const want = k >= 0 ? k : padDir
  // 준비 화면에서 장수를 움직이려 하면 곧바로 판이 시작된다 (「전투 개시」 단추는 그대로)
  if (ui.phase === 'ready') { if (want >= 0) goBattle(); return }
  if (want !== heroDirSent) { heroInput(heroDirInput(want, heroDirSent, inputCtx())); heroDirSent = want }
}
/** 장수·무리가 못 받은 까닭을 한 줄로 */
function watchWhy(now: number): void {
  const h = heroNow()
  if (h !== undefined && h.why !== 0 && h.whyTick !== lastWhyTick) { lastWhyTick = h.whyTick; flags.say(t(`field.herowhy.${h.why}` as Key), 'why', now) }
  for (const g of [0, 1, 2] as const) {
    if (cur.grpWhy[g] !== 0 && cur.grpWhyTick[g] !== lastGrpWhyTick[g]) { lastGrpWhyTick[g] = cur.grpWhyTick[g]; flags.say(`${gName(g)} ${t(`field.herowhy.${cur.grpWhy[g]}` as Key)}`, 'why', now) }
  }
}
function padBtns(): { dash: PadBtn; skill: PadBtn; rally: PadBtn } {
  const h = heroNow()
  const hz = P.field.hz
  const dashMax = Math.max(1, P.field.heroDashCdSec * hz)
  const art = h?.art ?? 'none'
  const artMax = Math.max(1, artCdSec(art) * hz)
  // 줄이 싸우는 중이라(앞줄이 맞물린 지 3초 안) 장수를 안 따라온다 — 모여라 단추가 밝아져 글 없이 읽힌다
  const locked = cur.frontLockTick[0] >= 0 && cur.tick - cur.frontLockTick[0] <= P.field.hz * P.field.rallyLitSec
  // 투지: 다 쓰면(gritN) 고리를 끈다 · 차면 쿨과 상관없이 금빛으로 부른다 (장수가 쓰러져 있으면 못 쓰니 안 부른다)
  const gritOn = h !== undefined && h.gritN < P.field.gritUses
  const full = gritOn && h!.grit >= 1000 && h!.stun === 0
  return {
    rally: { lit: locked, frac: 0, sec: 0, label: t('field.rally'), key: firstKeyLabel('rally'), icon: cmdIcon('rally') },
    dash: { frac: h === undefined ? 0 : Math.min(1, h.dashCd / dashMax), sec: h === undefined ? 0 : Math.ceil(h.dashCd / hz), label: t('field.dash'), key: firstKeyLabel('dash'), icon: cmdIcon('dash') },
    skill: { grit: gritOn ? h!.grit : 0, call: full, frac: h === undefined || full ? 0 : Math.min(1, h.artCd / artMax), sec: h === undefined || full ? 0 : Math.ceil(h.artCd / hz), label: art === 'none' ? '-' : t(`war.artName.${art}` as Key), key: firstKeyLabel('skillQ'), icon: art === 'none' ? '' : cmdIcon(art) },
  }
}

/** 준비 화면의 진 카드: 고르면 맵의 우리 진이 그 꼴로 다시 선다 */
function pickLine(i: number): void {
  if (!Number.isInteger(i) || !FORMATION_PRESETS[i] || ui.phase === 'end' || duelOpen) return
  if (MVP) {
    if (!allSelected || cur.rule === 'sea') return
    const deploy = ui.phase === 'ready'
    if (deploy && i === stagedLine) return
    const preview = deploy ? createField(newSetup()) : state
    if (!(deploy ? applyFieldFormation(preview, i, true) : fieldFormationAvailable(preview, i))) {
      flags.say(t('field.order.reformBlocked'), 'why', performance.now())
      return
    }
    if (deploy) {
      stagedLine = i
      state = preview; cur = readField(state); prev = null
    } else {
      // Replace only the pending reform. The last card before the next tick wins.
      queue = queue.filter(input => input.op !== OP_FORMATION || input.v === 1)
      for (const g of MVP_GROUPS) {
        if (g === 3) continue
        tasks[g]!.length = 0
        lastGoal[g] = null
      }
      accept([{ tick: state.tick, g: 0, op: OP_FORMATION, u: i, v: 0 }])
    }
  } else {
    if (ui.phase !== 'ready' || i === lineChoice) return
    lineChoice = i
    state = createField(newSetup()); baseSquads = state.squads.length; cur = readField(state); prev = null; acc = 0
    resetFx(); lossAcc = []; hist.length = 0
  }
  lineChoice = i
  lineChosen = true
  markEpoch++
}

function pickGroup(g: InputGroup): void {
  const why = cellWhy(cur, g)
  if (why !== null) { flags.say(t(`field.why.${why}` as Key, { g: gName(g) }), 'why', performance.now()); return }
  pickSel([g])
  // 시험판: 같은 무리 키를 두 번 빨리 누르면 카메라가 그 무리로 간다
  if (MVP) {
    const now = performance.now()
    if (lastPick.g === g && now - lastPick.at <= P.field.mvpDoubleTapMs) {
      const h = heroNow(), at = g === 3 ? (h === undefined ? null : { x: pxOf(h.u), y: pxOf(h.v) }) : fromOf(g)
      if (at !== null) { pan = { x: at.x, y: at.y, until: ui.phase === 'ready' ? Infinity : now + P.field.panBackMs }; paintKey.x = NaN }
      lastPick.g = -1
    } else { lastPick.g = g; lastPick.at = now }
  }
}

function goBattle(): void {
  if (ui.phase !== 'ready' || formBoard?.isOpen()) return
  // 실험실: 준비 화면에서 꽂아 둔 명령도 그 자리의 명령 수로 센다
  if (LAB) { labRec = newLabRec(); for (const i of plan) labRec.orders[i.g]!++; lab?.open(false) }
  if (stagedLine === null) queue = plan.slice()
  else {
    // Restore the original spawn so the same first order is applied in campaign replay.
    state = createField(newSetup())
    queue = [{ tick: 0, g: 0, op: OP_FORMATION, u: stagedLine, v: 1 }, ...plan]
  }
  plan = []
  ui.phase = 'play'
  introLeft = 0
  acc = 0
  pan = null // 시험판도 준비 화면에서 옮겨 둔 카메라는 풀고 싸움을 담는다
  camFree = false; camFight = false
  if (MVP) { paused = false; hud.setPaused(false) }
  cam.level = 1; hud.setZoom(1)
  fsnd.begin()
  markEpoch++
}

async function openFieldDuel(): Promise<void> {
  if (duelOpen || !mvpRunning() || blocked || queue.some(i => i.op === OP_DUEL)) return
  const pair = liveDuelPair(state)
  if (!pair) return
  const battle = state
  const frame = window.frameElement
  duelOpen = true
  root.inert = true
  keysHeld.clear(); slow = false; heldPick = -1; padDir = -1
  clearDrag(); cancelAttackMove()
  fsnd.hush()
  try {
    const [{ mountDuel }] = await Promise.all([import('./duel/view.ts'), import('./duel/arena-controls.css')])
    if (frame !== null && !frame.isConnected) return
    const names = __DUEL_CAST_NAMES__
    const side = (h: typeof pair[number]): DuelSide => {
      const supplied = campaign?.duelSides?.[h.id]
      if (supplied) return supplied
      const sprite = heroStripNames.get(h.id) ?? h.id
      const baseSprite = sprite.replace(/^aw[12]-/, '')
      const owner = Object.hasOwn(names, h.id) ? h.id
        : Object.keys(GEN_OWN).find(id => GEN_OWN[id] === baseSprite && Object.hasOwn(names, id))
      const portrait = owner === undefined ? undefined : bustOf(owner)
      return { name: owner === undefined ? h.id : names[owner] ?? h.id, sprite, mu: h.mu / 10,
        ...(portrait === undefined ? {} : { portrait }) }
    }
    const result = await mountDuel({ me: side(pair[0]), foe: side(pair[1]), tier: campaign?.duelTier ?? 1,
      seed: battle.seed + battle.tick, ...(campaign?.duelBg ? { bg: campaign.duelBg } : {}) })
    if (state !== battle || (frame !== null && !frame.isConnected) || !liveDuelPair(battle)) return
    queue.unshift({ tick: state.tick, g: 3, op: OP_DUEL, u: result === 'win' ? 1 : result === 'lose' ? -1 : 0, v: 0 })
  } catch (error) {
    console.error('[field] duel failed to open', error)
  } finally {
    duelOpen = false
    root.inert = false
    markEpoch++
    wake()
  }
}

/**
 * 적장 사로잡기 장면 — 싸움을 그 자리에 멈추고, 묶었는지 줄을 끊고 달아났는지를 보여 준 뒤 그대로 잇는다
 * (형 12-14 「사로잡는 연출과 실패하는 연출은 전부 전투중에 발생해야」). 결과는 판이 이미 정했고 여기서는 보여 주기만 한다.
 */
async function playFieldCapture(caught: boolean, won = false): Promise<void> {
  const idOf = (side: 0 | 1): string | undefined => campaign?.mission.sides[side].hero?.id ?? state.heroes.find(h => h.side === side)?.id
  const foe = idOf(1), us = idOf(0)
  if (duelOpen || document.hidden || foe === undefined) return
  const battle = state
  duelOpen = true
  root.inert = true
  keysHeld.clear(); slow = false; heldPick = -1; padDir = -1
  clearDrag(); cancelAttackMove()
  fsnd.hush()
  const stage = document.createElement('div')
  stage.className = 'fd-capscene'
  document.body.appendChild(stage)
  const cardMs = P.realm.captureFx.fieldCardMs
  try {
    const [{ CAPFX_CSS, playCaptureFx }, { playEscapeFx }] = await Promise.all([import('./ui/realm/capturefx.ts'), import('./ui/realm/escapefx.ts')])
    const fig = (id: string) => { const a = genArtOf(heroStripNames.get(id) ?? id); return { file: a.file, body: a.body } }
    const art = import.meta.env.BASE_URL + 'realm/'
    stage.innerHTML = `<style>${CAPFX_CSS}</style><div class="fd-capcard${caught ? '' : ' away'}" hidden><b>${t(caught ? 'field.cap.caught' : 'field.cap.away')}</b><span>${t(won ? 'field.cap.heldHow' : caught ? 'field.cap.caughtHow' : 'field.cap.awayHow')}</span></div>`
    const card = stage.querySelector<HTMLElement>('.fd-capcard')!
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise<void>(next => {
      ;(caught ? playCaptureFx : playEscapeFx)(stage, { art, bg: campaign?.duelBg ?? `${art}battle/battle-field.jpg`, foe: fig(foe), us: us === undefined ? null : fig(us) }, {
        sound: (cue, i) => { if (cue === 'throw') fsnd.cue('cmd_capture', 0.5); else if (cue === 'wrap') fsnd.cue('tap_drum', 0.34, 0.92 + i * 0.08); else fsnd.cue('tap_arms', cue === 'break' ? 0.75 : 0.62, cue === 'break' ? 0.8 : 1) },
        buzz: p => { haptics().buzz(p) }, low: quality() === 'low',
      }, next)
    })
    card.hidden = false
    await new Promise<void>(next => { const id = setTimeout(next, cardMs); stage.addEventListener('click', () => { clearTimeout(id); next() }, { once: true }) })
  } catch (error) {
    console.error('[field] capture scene failed', error)
  } finally {
    stage.remove()
    duelOpen = false
    root.inert = false
    if (state === battle) markEpoch++
    wake()
  }
}

const handlers = {
  onCell: pickGroup,
  onAll: () => pickSel(pickables(cur, ui), true),
  onBig: pressBig,
  onLine: pickLine,
  onGo: goBattle,
  onDuel: () => { void openFieldDuel() },
  onSweep: () => { if (attackMoveArmed) cancelAttackMove(); else armAttackMove() },
  onCapture: () => {
    if (ui.phase !== 'play' || liveCaptureChance(state) === 0 || queue.some(i => i.op === OP_CAPTURE_HERO)) return
    accept([{ tick: inputCtx().tick, g: 3, op: OP_CAPTURE_HERO, u: 0, v: 0 }])
  },
  onHero: (k: number) => { if (ui.phase !== 'end') mvpHero(k) },
  onHeroHover: (k: number) => { if (k !== heroHoverK) { heroHoverK = k; markEpoch++ } },
}

/** 고른 것 발밑 금빛 고리 + 장수가 무리 곁을 지날 때 한 번 튀는 「눌러 봐」 고리 */
/** 대 하나의 몸 네모 (판 px · 가운데 + 가로(앞뒤 u) 세로(줄 v) 크기) — 몸 칸이 없으면 흩어짐 폭으로 */
function bodyRect(q: VModel['squads'][number]): { x: number; y: number; w: number; h: number } {
  const c = P.field.cellPx, pad = 0.6 * c
  const bd = q.bd > 0 ? q.bd / P.field.unit * c : (P.field.spreadUCells * 2 + 1) * c, bw = q.bw > 0 ? q.bw / P.field.unit * c : (P.field.spreadVCells * 2 + 1) * c
  return { x: pxOf(q.u), y: pxOf(q.v), w: bd + pad * 2, h: bw + pad * 2 }
}
/** 한 무리의 둥근 네모 테: 무리 하나에 하나 · 대가 흩어져 무리 폭이 groupSpanCells 를 넘으면 대마다 작은 테 */
function groupRings(squads: VModel['squads'], kind: Ring['kind'], phase: number): Ring[] {
  if (squads.length === 0) return []
  const rs = squads.map(bodyRect)
  const x0 = Math.min(...rs.map(r => r.x - r.w / 2)), x1 = Math.max(...rs.map(r => r.x + r.w / 2)), y0 = Math.min(...rs.map(r => r.y - r.h / 2)), y1 = Math.max(...rs.map(r => r.y + r.h / 2))
  const lim = P.field.groupSpanCells * P.field.cellPx
  if (x1 - x0 <= lim && y1 - y0 <= lim) return [{ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rx: 0, ry: 0, kind, phase }]
  return rs.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, rx: 0, ry: 0, kind, phase }))
}
function ringsNow(now: number): Ring[] {
  const out: Ring[] = []
  const c = P.field.cellPx
  if (!ui.sel.includes(3) && !MVP) {
    const h = heroNow()
    if (h !== undefined) out.push({ x: pxOf(h.u), y: pxOf(h.v), rx: P.field.ringHeroCells * c, ry: P.field.ringHeroCells * c * 0.45, kind: 'dim', phase: 0 })
  }
  if (hoverG >= 0 && hoverG !== 3 && !(hoverBlock >= 0 ? pickedIds(cur, ui).includes(hoverBlock) : ui.sel.includes(hoverG as InputGroup))) out.push(...groupRings(squadsOf(hoverG).filter(q => hoverBlock < 0 || q.id === hoverBlock), 'hover', 0))
  // 시험판은 고른 무리를 병사마다 발밑 테로 밝히므로(view setFieldSel) 무리 둘레 네모·장수 고리를 안 그린다
  if (!MVP) for (const g of ui.sel) {
    if (g === 3) {
      const h = heroNow()
      if (h !== undefined) out.push({ x: pxOf(h.u), y: pxOf(h.v), rx: P.field.ringHeroCells * c, ry: P.field.ringHeroCells * c * 0.45, kind: 'sel', phase: 0 })
    } else out.push(...groupRings(squadsOf(g), 'sel', 0))
  }
  for (let i = foeFlash.length - 1; i >= 0; i--) {
    const fl = foeFlash[i]!
    const ph = (now - fl.at) / P.field.foeFlashMs
    const q = cur.squads[fl.id]
    if (ph >= 1 || q === undefined || q.men <= 0) { foeFlash.splice(i, 1); continue }
    out.push(...groupRings([q], 'foe', ph))
  }
  // 장수 짝이 걸린 적 — 금빛 모서리가 숨쉰다 (지금 노리면 짝이 터진다)
  for (const q of cur.squads) if (q.duo) out.push(...groupRings([q], 'duo', 0.5 + 0.5 * Math.sin(now / 160)))
  const hh = heroNow()
  // 시험판: 장수 기술 단추에 올렸거나 막 누른 기술이 닿는 거리
  const rk = heroHoverK >= 0 ? heroHoverK : now < heroRangeUntil ? heroRangeK : -1
  // 기술을 가리키거나 사용한 동안에만 해당 범위를 보여 준다.
  if (MVP && hh !== undefined && rk >= 0) { const r = heroRangeCells(rk) * c; out.push({ x: pxOf(hh.u), y: pxOf(hh.v), rx: r, ry: r * 0.6, kind: 'aura', phase: 1 }) }
  if (hh !== undefined && ui.phase === 'play' && hh.stun === 0 && now < auraUntil && !MVP) {
    const ar = P.field.heroAuraCells * c
    out.push({ x: pxOf(hh.u), y: pxOf(hh.v), rx: ar, ry: ar * 0.6, kind: 'aura', phase: 0 })
  }
  if (ui.phase === 'play' && !sentGroup && !MVP) { // 시험판은 고른 무리만 밝힌다 (장수 곁을 지나는 무리 고리 튐 없음)
    for (const g of [0, 1, 2] as const) {
      if (nudgeAt[g]! > 0 && now - nudgeAt[g]! < P.field.nudgeMs) {
        out.push(...groupRings(squadsOf(g), 'nudge', (now - nudgeAt[g]!) / P.field.nudgeMs))
      }
    }
  }
  return out
}
/** 장수가 무리 곁(nudgeCells 안)을 처음 지나면 그 무리 고리가 한 번 튄다 */
function watchNudge(now: number): void {
  const h = heroNow()
  if (h === undefined || sentGroup || ui.phase !== 'play') return
  const r = P.field.nudgeCells * P.field.unit
  for (const g of [0, 1, 2] as const) {
    if (nudgeAt[g]! > 0) continue
    for (const q of squadsOf(g)) if ((q.u - h.u) ** 2 + (q.v - h.v) ** 2 <= r * r) { nudgeAt[g] = now; markEpoch++; break }
  }
}

/** 그 무리의 깃발이 지금 보이나 (싸우는 중에는 움직이는 동안·줄 선 동안만) */
function flagShown(g: number): boolean {
  if (ui.phase === 'ready') return true
  const moving = g === 3 ? cur.heroes.some(e => e.side === 0 && e.goal !== null) : cur.squads.some(q => q.side === 0 && q.grp === GRP_OF[g] && q.men > 0 && q.goal !== null)
  return moving || queue.some(i => i.g === g && i.op === OP_MOVE)
}
/** 고른 칸 무리의 자리(점선 시작) */
function fromOf(g: number, only?: readonly number[]): { x: number; y: number } | null {
  if (g === 3) { const e = heroNow(); return e ? { x: pxOf(e.u), y: pxOf(e.v) } : null }
  const mine = squadsOf(g).filter(q => !only || only.includes(q.id))
  if (mine.length === 0) return null
  return { x: pxOf(mine.reduce((s, q) => s + q.u, 0) / mine.length), y: pxOf(mine.reduce((s, q) => s + q.v, 0) / mine.length) }
}
function marks(): Mark[] {
  const out: Mark[] = []
  const near = P.field.arriveCells * P.field.unit
  for (const g of ALL_GROUPS) {
    const goal = lastGoal[g]
    if (goal == null || !flagShown(g)) continue
    // 닿았으면 걷힌다 (싸움이 아니라 시작 화면의 깃은 늘 보인다)
    if (ui.phase !== 'ready') {
      const at = fromOf(g)
      if (at !== null && (at.x - pxOf(goal.u)) ** 2 + (at.y - pxOf(goal.v)) ** 2 <= (near / P.field.unit * P.field.cellPx) ** 2) continue
    }
    const sel = ui.sel.includes(g)
    // 같은 자리로 보낸 깃은 하나로 (무리 셋을 한 곳에 보내도 깃이 겹쳐 서지 않는다)
    const dup = out.find(k => k.x === pxOf(goal.u) && k.y === pxOf(goal.v))
    if (dup !== undefined) { if (sel) dup.sel = true; continue }
    out.push({ g, x: pxOf(goal.u), y: pxOf(goal.v), shape: lastShape[g]!, sel })
  }
  // 시험판: 길의 마디마다 깃 (땅 = 가는 세모 · 적 = 뾰족한 세모 · 달아난 적은 걷힌다)
  if (MVP) for (const g of MVP_GROUPS) for (const p of mvpPathPts(g)) out.push({ g, x: p.x, y: p.y, shape: p.attack ? 'charge' : 'move', sel: ui.sel.includes(g) })
  return out
}
/** 무리 g 의 길 마디 자리 (판 px) — 달아났거나 쓰러진 적 마디는 뺀다 */
function mvpPathPts(g: InputGroup): { x: number; y: number; attack: boolean }[] {
  const out: { x: number; y: number; attack: boolean }[] = []
  for (const k of tasks[g]!) {
    if (k.kind === 'move' || k.kind === 'attackMove') { out.push({ x: pxOf(k.u), y: pxOf(k.v), attack: k.kind === 'attackMove' }); continue }
    if (k.kind === 'breach') {
      const p = cur.pieces.find(p => p.id === k.id)
      if (p && p.hp > 0) out.push({ x: (p.u0+p.u1)*P.field.cellPx/2, y: (p.v0+p.v1)*P.field.cellPx/2, attack: true })
      continue
    }
    if (k.id === TARGET_FLAGSHIP) {
      const ship = enemyFlagship()
      if (ship) out.push({ x: pxOf(ship.u), y: pxOf(ship.v), attack: true })
      continue
    }
    const q = cur.squads[k.id]
    if (q !== undefined && q.men > 0 && q.flee === 0) out.push({ x: pxOf(q.u), y: pxOf(q.v), attack: true })
  }
  return out
}
/** 시험판: 무리마다 땅에 그리는 길 (무리 가운데 → 마디들 · 무리 색) */
function mvpPaths(): Path[] {
  const out: Path[] = []
  for (const g of MVP_GROUPS) {
    const pts = mvpPathPts(g), from = fromOf(g, tasks[g]![0]?.only)
    if (pts.length === 0 || from === null) continue
    out.push({ g, pts: [from, ...pts.map(p => ({ x: p.x, y: p.y }))], sel: ui.sel.includes(g) })
  }
  return out
}

// ---- 포인터: 한 손가락/왼쪽 = 고르기 · 오른쪽(PC) · 땅 누름(폰) = 보내기 · 두 손가락 = 둘러보기 ----
const ptrs = new Map<number, { x: number; y: number }>()
type Placement = { u: number; v: number; groups: readonly InputGroup[] }
type FieldDrag = { id: number; x0: number; y0: number; x: number; y: number; mouse: boolean; right: boolean; moved: boolean; friendly: InputGroup | -1; /** 누른 덩어리 번호 (깃·장수는 -1) */ block: number; held: boolean; holdTimer?: number; placement: Placement | null; zoom: number; sweep?: boolean; formation?: MoveFormation }
let drag: FieldDrag | null = null

function placementVisible(d: FieldDrag): boolean {
  return !boxing(d) && (d.friendly === -1 || d.right || d.moved || d.held)
}

function clearDrag(): void {
  if (drag?.holdTimer !== undefined) window.clearTimeout(drag.holdTimer)
  if (drag?.placement) markEpoch++
  drag = null
}
let two: { sx: number; sy: number; cx: number; cy: number; d0: number; z0: number } | null = null

function midOf(): { x: number; y: number } {
  let sx = 0, sy = 0
  for (const p of ptrs.values()) { sx += p.x; sy += p.y }
  return { x: sx / ptrs.size, y: sy / ptrs.size }
}
/** 두 손가락 사이 거리 (화면 px) */
function spanOf(): number {
  const [a, b] = [...ptrs.values()]
  return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y)
}
/** 휠·두 손가락 배율. 추적 중에는 자동 배율의 배수, 수동에서는 화면의 절대 배율이다. */
function setUserZoom(z: number): void {
  if (manual !== null) {
    const max = Math.max(fitZoom(vp, bounds()), P.field.mvpZoomMax) * P.field.mvpUserZoomMaxPermille / 1000
    manual.zoom = Math.max(wholeZoom(vp, bounds()), Math.min(max, z))
    paintKey.x = NaN
    return
  }
  const auto = cam.zoom / userZoom
  userZoom = Math.max(wholeZoom(vp, bounds()) / auto, Math.min(P.field.mvpUserZoomMaxPermille / 1000, z))
  paintKey.x = NaN
}
/** 이미 무리를 잡아 뒀을 때는 몸 바로 위의 탭만 선택으로 받는다. */
function friendlyAt(x: number, y: number): PickCand | null {
  const cands = pickCands()
  if (MVP) {
    for (const tag of keyTags()) {
      const p = toScreen(cam, vp, pxOf(tag.u), pxOf(tag.v))
      cands.push({ g: tag.g, x: p.x, y: p.y, reach: 0 })
    }
  }
  const scale = ui.sel.some(g => g !== 3) ? P.field.pickSelectedPermille / 1000 : 1
  const candidates = scale === 1 ? cands : cands.map(c => ({ ...c, reach: c.reach * scale }))
  const hit = candAt(candidates, x, y, P.field.pickRadiusPx * scale, P.field.heroPickPermille)
  if (hit === null) return hit
  const foe = enemyAt(x, y)
  if (!foe) return hit
  const p = toScreen(cam, vp, pxOf(foe.u), pxOf(foe.v))
  const enemyDistance2 = (p.x - x) ** 2 + (p.y - y) ** 2
  return candidates.some(c => c.g === hit.g && (c.x - x) ** 2 + (c.y - y) ** 2 <= enemyDistance2) ? hit : null
}

function placementAt(x: number, y: number, overFriendly: boolean): Placement | null {
  const groups = ui.sel.filter(g => g !== 3)
  if (!groups.length) return null
  const w = toField(cam, vp, x, y), u = unitsOf(w.x), v = unitsOf(w.y)
  return inField(u, v) && !enemyStructure(u, v) && (overFriendly || !enemyAt(x, y)) ? { u, v, groups } : null
}

/** 마우스 왼쪽으로 끄는 중인가 — 네모로 우리 무리를 고른다 */
const boxing = (d: FieldDrag): boolean => MVP && d.mouse && !d.right && d.moved && d.sweep !== true

function updateDrag(d: FieldDrag, x: number, y: number): void {
  d.x = x; d.y = y
  const dx = x - d.x0, dy = y - d.y0
  d.moved ||= dx ** 2 + dy ** 2 >= P.field.dragMinPx ** 2
  if (boxing(d)) { markEpoch++; return } // 왼쪽 끌기 = 네모로 고르기 (대형 끌기는 오른쪽)
  if (!d.placement) return
  if (!d.mouse) {
    const formation = touchFormation(dx, dy, d.formation)
    if (formation) { d.formation = formation; d.moved = true }
    return
  }
  if (!d.moved) return
  const dir = nearestDir(Math.round(dx * 100), Math.round(dy * 100))
  if (dir < 0) return
  const width = Math.max(FORMATION_MIN_WIDTH, Math.min(FORMATION_MAX_WIDTH,
    Math.round(Math.hypot(dx, dy) / (P.field.cellPx * 4 * d.zoom) * 1000)))
  d.formation = { dir, width }
}

function placementMoves(d: FieldDrag, p: Placement) {
  const preset = MVP && allSelected && cur.rule !== 'sea' ? FORMATION_PRESETS[lineChoice] : undefined
  const only = ui.only, pick = (g: InputGroup) => onlyOf(cur, ui, g)
  const origins = p.groups.map(g => ({ g, from: fromOf(g, pick(g)) }))
  const present = origins.flatMap(item => item.from ? [item.from] : [])
  const n = Math.max(1, present.length)
  const x = present.reduce((sum, at) => sum + at.x, 0) / n
  const y = present.reduce((sum, at) => sum + at.y, 0) / n
  const dir = preset ? nearestDir(p.u - unitsOf(x), p.v - unitsOf(y)) : -1
  const formation = d.formation ?? (preset ? { dir: Math.max(0, dir), width: preset.width } : undefined)
  if (!formation) {
    const places = MVP ? marchFormation(state, p.groups.filter(g => g !== 3), p, lineChoice, only) : null
    if (places && places.every(i => groupMoveTargets(state, i.g, i.u, i.v, i.formation, pick(i.g)).every(q => q.clear))) return places
    return origins.map(({ g, from }) => ({
      g, u: p.u + (from ? unitsOf(from.x - x) : 0), v: p.v + (from ? unitsOf(from.y - y) : 0), formation,
    }))
  }
  if (p.groups.length < 2) return p.groups.map(g => ({ g, u: p.u, v: p.v, formation }))
  const [du, dv] = HERO_DIR[formation.dir]!
  if (preset) return fieldArmyFormation(state, p.groups.filter(g => g !== 3), p, formation.dir, lineChoice, formation.width, only)
  const widths = p.groups.map(g => groupMoveTargets(state, g, p.u, p.v, formation, pick(g)).reduce((n, q) => n + q.bw + P.field.unit, 0))
  let start = -widths.reduce((a, b) => a + b, 0) / 2
  return p.groups.map((g, i) => {
    const width = widths[i]!, side = start + width / 2
    start += width

    return { g, u: Math.round(p.u - (dv * side) / 1000),
      v: Math.round(p.v + (du * side) / 1000), formation }
  })
}

function previewAt(d: FieldDrag | null): MoveTarget[] {
  const p = d?.placement
  if (!d || !p || !placementVisible(d)) return []
  const c = inputCtx()
  return placementMoves(d, p).flatMap(({ g, u, v, formation }) => {
    const target = sendInputs([g], u, v, c, formation)[0]!
    return groupMoveTargets(state, g, target.u, target.v, target.formation, onlyOf(cur, ui, g)).filter(q => q.men > 0)
  })
}

function confirmPlacement(d: FieldDrag, p: Placement, now: number, chain: boolean): void {
  const directions = placementMoves(d, p)
  if (directions.some(i => i.formation) && previewAt(d).some(q => !q.clear)) {
    flags.say(t('field.order.formationBlocked'), 'why', now)
    return
  }
  const c = inputCtx()
  for (const { g, u, v, formation } of directions) {
    const target = sendInputs([g], u, v, c, formation)[0]!
    if (MVP) mvpGive({ kind: 'move', u: target.u, v: target.v, ...(formation ? { formation } : {}) }, now, chain, [g])
    else { accept([target]); lastGoal[g] = target; lastShape[g] = 'move' }
  }
  if (MVP && ui.sel.includes(3)) mvpGive({ kind: 'move', u: p.u, v: p.v }, now, chain, [3])
  if (!MVP) { sentGroup = true; fsnd.order('move') }
}

function armAttackMove(): void {
  if (ui.sel.length === 0 || ui.phase === 'end' || cur.end !== null) return
  if (aiming !== -1) cancelAim()
  clearDrag()
  attackMoveArmed = true
  cv.style.cursor = 'var(--cur-atk, crosshair)'
  markEpoch++
  flags.say(t(touchMode ? 'field.attackMoveTouch' : 'field.attackMoveAim'), 'ok', performance.now())
}
/** 공격 이동 — 찍은 곳에 적이나 우리 부대가 있어도 아무것도 고르지 않고 늘 그 땅으로 간다. 가는 길의 적과는 알아서 싸운다 (형 12-14) */
function attackMoveAt(px: number, py: number, now: number, chain: boolean): void {
  const at = toField(cam, vp, px, py), u = unitsOf(at.x), v = unitsOf(at.y)
  if (!inField(u, v)) { flags.say(t('field.order.outside'), 'why', now); return }
  cancelAttackMove()
  // 여러 무리를 한 점으로 보내면 서로 막힌다 — 가는 쪽을 보는 진을 짜서 무리마다 제자리로
  const groups = ui.sel.filter((g): g is 0 | 1 | 2 | 4 | 5 => g !== 3)
  const places = marchFormation(state, groups, { u, v }, lineChoice, ui.only) ??
    (groups.length > 1 && cur.rule !== 'sea' ? fieldArmyFormation(state, groups, { u, v }, 0, lineChoice, undefined, ui.only) : null)
  if (!places) { mvpGive({ kind: 'attackMove', u, v }, now, chain); return }
  for (const p of places) mvpGive({ kind: 'attackMove', u: p.u, v: p.v, formation: p.formation }, now, chain, [p.g])
  if (ui.sel.includes(3)) mvpGive({ kind: 'attackMove', u, v }, now, chain, [3])
}
function cancelAttackMove(): void {
  if (!attackMoveArmed) return
  attackMoveArmed = false
  cv.style.cursor = ''
  markEpoch++
}

function onDown(e: PointerEvent): void {
  if (blocked || ui.phase === 'end' || cur.end !== null || helpOpen) return
  const mouse = e.pointerType === 'mouse', right = mouse && e.button === 2
  if (!forceTouch) touchMode = !mouse
  if (mouse && e.button !== 0 && !right) return
  e.preventDefault()
  if (attackMoveArmed && mouse) {
    if (right) cancelAttackMove()
    else attackMoveAt(e.clientX, e.clientY, e.timeStamp, e.shiftKey)
    return
  }
  if (aiming === -1 && e.timeStamp < aimGraceUntil) return
  if (aiming !== -1) {
    const r = aimTap(aiming, right ? 'cancel' : 'confirm')
    if (r.act === 'cancel') cancelAim()
    else if (r.act === 'confirm') confirmAim(e.clientX, e.clientY, e.timeStamp)
    return
  }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (!mouse && ptrs.size >= 2) {
    clearDrag()
    const m = midOf()
    two = { sx: m.x, sy: m.y, cx: pan?.x ?? tgt?.x ?? cam.x, cy: pan?.y ?? tgt?.y ?? cam.y, d0: spanOf(), z0: manual?.zoom ?? userZoom }
    return
  }
  // 폰의 공격 이동은 손을 뗀 자리로 (두 손가락으로 지도를 옮기는 동안에는 나가지 않는다)
  if (attackMoveArmed) {
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mouse, right, moved: false, friendly: -1, block: -1, held: false, placement: null, zoom: cam.zoom, sweep: true }
    return
  }
  const touched = friendlyAt(e.clientX, e.clientY), friendly = touched?.g ?? -1
  const placement = !mouse || right || friendly === -1 ? placementAt(e.clientX, e.clientY, friendly !== -1) : null
  if (right && !placement) { sendAt(e.clientX, e.clientY, e.timeStamp, e.shiftKey, friendly !== -1); return }
  const d: FieldDrag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, mouse, right, moved: false, friendly, block: touched?.id ?? -1, held: false, placement, zoom: cam.zoom }
  drag = d
  if (!mouse && friendly !== -1 && ui.sel.length > 0) {
    d.holdTimer = window.setTimeout(() => {
      if (drag !== d) return
      d.held = true
      markEpoch++
      wake()
    }, P.field.touchOrderHoldMs)
  }
  if (placement && placementVisible(d)) markEpoch++
  try { cv.setPointerCapture(e.pointerId) } catch { /* 합성 입력 */ }
}
function onMove(e: PointerEvent): void {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; mouse.at = e.timeStamp; if (MVP && aiming !== -1) markEpoch++ }
  const p = ptrs.get(e.pointerId)
  if (p !== undefined) { p.x = e.clientX; p.y = e.clientY }
  if (two !== null) {
    const m = midOf()
    pan = { x: two.cx - (m.x - two.sx) / cam.zoom, y: two.cy - (m.y - two.sy) / cam.zoom, until: Infinity }
    // 두 손가락을 벌리면 당기고 오므리면 민다 (시험판 · 본편 전장)
    const d = spanOf()
    if (MVP && two.d0 > 0 && d > 0 && !blocked) setUserZoom(two.z0 * d / two.d0)
    return
  }
  if (drag !== null && drag.id === e.pointerId) {
    updateDrag(drag, e.clientX, e.clientY)
    if (drag.placement) markEpoch++
  }
}
function onUp(e: PointerEvent): void {
  ptrs.delete(e.pointerId)
  if (two !== null) {
    if (ptrs.size < 2) { two = null; if (pan !== null) pan.until = camFree || ui.phase === 'ready' ? Infinity : performance.now() + P.field.panBackMs }
    return
  }
  if (drag === null || drag.id !== e.pointerId) return
  const d = drag
  clearDrag()
  if (blocked || helpOpen || ui.phase === 'end' || cur.end !== null || aiming !== -1) return
  if (d.sweep) { if (attackMoveArmed) attackMoveAt(e.clientX, e.clientY, e.timeStamp, false); return }
  // The last preview is the command; lifting a finger can shift its reported contact point.
  if (d.mouse || (d.x === d.x0 && d.y === d.y0)) updateDrag(d, e.clientX, e.clientY)
  if (!d.right && !d.moved && !d.held && d.friendly !== -1 && cellWhy(cur, d.friendly) === null) {
    // 덩어리를 누르면 그 덩어리만 · 같은 것을 한 번 더 누르면 무리 전부 · Shift 는 더하고 뺀다 (깃은 무리 전부)
    const pick = d.block < 0 ? { sel: [d.friendly], only: undefined } : tapBlock(cur, ui, d.friendly, d.block, e.shiftKey)
    pickSel(pick.sel, false, pick.only)
    return
  }
  if (boxing(d)) {
    const live = pickables(cur, ui), hit = inBox(pickCands(), d.x0, d.y0, e.clientX, e.clientY).filter(c => live.includes(c.g))
    // 빈 네모는 고른 것을 그대로 둔다 · Shift 는 더한다
    if (hit.length > 0) {
      const ids = hit.flatMap(c => c.id === undefined ? [] : [c.id]), pick = pickBlocks(cur, e.shiftKey ? [...pickedIds(cur, ui), ...ids] : ids, hit.some(c => c.g === 3) || (e.shiftKey && ui.sel.includes(3)))
      pickSel(pick.sel, false, pick.only)
    }
    markEpoch++
    return
  }
  if (d.placement) {
    if (d.placement.groups.every(g => ui.sel.includes(g))) confirmPlacement(d, d.placement, e.timeStamp, d.right && e.shiftKey)
    return
  }
  if (d.moved) return
  if (d.mouse) {
    if (ui.sel.length === 1 && ui.sel[0] === 3) sendAt(d.x, d.y, e.timeStamp, e.shiftKey)
    else setSel(MVP ? [] : [3])
    return
  }
  sendAt(d.x, d.y, e.timeStamp, false, d.held && d.friendly !== -1)
}
function onCancel(e: PointerEvent): void {
  ptrs.delete(e.pointerId)
  if (ptrs.size < 2) two = null
  if (drag !== null && drag.id === e.pointerId) clearDrag()
}

/** 쥐고 있는 네모 (판 px) */
function boxNow(): Box | null {
  if (drag === null || !boxing(drag)) return null
  const a = toField(cam, vp, drag.x0, drag.y0), b = toField(cam, vp, drag.x, drag.y)
  return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) }
}

function canPanCamera(): boolean {
  return !autoCamera || camFree || ui.phase === 'ready' || MVP
}

/** 추적을 끈 뒤에는 가장자리에 마우스를 두어도 화살표 입력만 반영한다. */
function movePan(dt: number): void {
  if (!canPanCamera()) return
  const held = (names: readonly string[]): boolean => names.some(n => keysHeld.has(n))
  let dx = (held(KEYS.camRight) ? 1 : 0) - (held(KEYS.camLeft) ? 1 : 0), dy = (held(KEYS.camDown) ? 1 : 0) - (held(KEYS.camUp) ? 1 : 0)
  // 시험판·실험실은 마우스 가장자리로 카메라를 옮기지 않는다 (멈춰 둔 마우스가 화면 끝에 있으면 판이 저절로 흘러 찍은 자리가 어긋나던 것) — 화살표·휠·미니맵으로
  if (mouse.in && !touchMode && !blocked && !MVP && autoCamera) {
    const e = P.field.camEdgePx
    if (mouse.x < e) dx--; else if (mouse.x > vp.w - e) dx++
    if (mouse.y < e) dy--; else if (mouse.y > vp.h - e) dy++
  }
  // 시험판: 판이 도는 동안에만 · 마우스가 가장자리에 mvpEdgeRestMs 머문 뒤에야 옮긴다 (스쳐 지나간 마우스로 판이 흐르지 않게 · 멈춤·준비 화면은 그대로)
  if (MVP) {
    const e = P.field.camEdgePx
    const ex = mouse.x < e ? -1 : mouse.x > vp.w - e ? 1 : 0, ey = mouse.y < e ? -1 : mouse.y > vp.h - e ? 1 : 0
    const at = autoCamera && mouse.in && !touchMode && !blocked && mvpRunning() && (ex !== 0 || ey !== 0)
    const now = performance.now()
    if (!at) edgeSince = -1
    else if (edgeSince < 0) edgeSince = now
    else if (now - edgeSince >= P.field.mvpEdgeRestMs) { dx += ex; dy += ey }
  }
  if (dx === 0 && dy === 0) return
  if (drag !== null && boxing(drag)) return // 네모를 치는 동안은 판이 흐르지 않는다
  const base = pan ?? { x: tgt?.x ?? cam.x, y: tgt?.y ?? cam.y }
  const step = P.field.camPanPxPerSec * dt / cam.zoom
  pan = { x: base.x + dx * step, y: base.y + dy * step, until: MVP && ui.phase === 'play' ? performance.now() + P.field.panBackMs : Infinity }
}

let drawnMaterialVersion = -1
function paint(now: number, alpha: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const box = boxNow()
  const hv = mouse.in && !touchMode && aiming === -1 && ui.phase !== 'end' && now - mouse.at < P.field.hoverRingMs ? candAt(pickCands(), mouse.x, mouse.y, P.field.pickRadiusPx, P.field.heroPickPermille) : null
  if ((hv?.g ?? -1) !== hoverG || (hv?.id ?? -1) !== hoverBlock) { hoverG = hv?.g ?? -1; hoverBlock = hv?.id ?? -1; markEpoch++ }
  const hf = MVP && mouse.in && !touchMode && ui.phase !== 'end' && now - mouse.at < P.field.hoverRingMs ? enemyAt(mouse.x, mouse.y)?.id ?? -1 : -1
  if (hf !== hoverFoe) { hoverFoe = hf; markEpoch++ }
  if (aiming !== -1 && !touchMode && !MVP) { aimCur.hidden = false; aimCur.style.transform = `translate(${Math.round(mouse.x - 24)}px,${Math.round(mouse.y - 24)}px)` }
  // 멈춤·끝(잠잠해진 뒤)·가로 안내 중에는 바뀐 것이 없으면 다시 안 그린다
  const calm = paused || frozen(now)
  const k = paintKey
  const selKey = ui.sel.join('') + (ui.only ? ':' + ui.only.join() : '')
  const materialVersion = groundMaterialVersion()
  const routFlag = MVP ? combatImage(art, 'fx/skill/sway/white-flag.png') : null
  const loadedBanners = Number(battleBanner(art, 0) !== null) + 2 * Number(battleBanner(art, 1) !== null) + 4 * Number(routFlag !== null)
  const same = calm && k.banners === loadedBanners && drawnMaterialVersion === materialVersion && box === null && k.x === cam.x && k.y === cam.y && k.z === cam.zoom && k.sel === selKey && k.epoch === markEpoch
  if (!blocked && !same) {
    drawnMaterialVersion = materialVersion
    // 시험판: 고른 무리만 밝힌다 (병사마다 발밑 테 · 깃이 커지고 빛남) · 안 고른 무리는 아무 표시 없음
    if (MVP) setFieldSel(pickedIds(cur, ui), ui.sel.includes(3), ([0, 1, 2, 4] as const).map(g => ui.sel.includes(g) && !onlyOf(cur, ui, g)))
    setDecalSeed(seed)
    const paths = MVP ? mvpPaths() : []
    const rings = ringsNow(now), placement = previewAt(drag)
    const hp = MVP ? cur.heroes.map(e => ({ x: pxOf(e.u), y: pxOf(e.v), frac: e.hp / P.field.heroHp, side: e.side })) : []
    const groundMarks = paths.length || rings.length || placement.length || hp.length ? () => {
      drawPaths(ctx, vp, cam, paths)
      drawMarks(ctx, vp, cam, [], [], rings, null, [], [])
      drawMovePreview(ctx, vp, cam, placement)
      drawHeroHp(ctx, vp, cam, hp)
    } : undefined
    drawField(ctx, vp, cam, cur, prev, alpha, viewMs, art, low, heroPick, lossAcc, groundMarks)
    lossAcc = []
    drawMarks(ctx, vp, cam, fleetMarks ? [] : marks(), MVP ? [] : ALL_GROUPS.map(g => ui.sel.includes(g) ? fromOf(g) : null), [], box, [], fleetMarks ? [] : foeMarks())
    drawVolleyZone(ctx, vp, cam, zoneNow(), cur.cells, cur.mapW, cur.tableland)
    drawVolley(ctx, vp, cam, volleysNow())
    if (MVP) {
      if (!fleetMarks) drawOdds(ctx, vp, cam, oddsNow())
      // 흰 깃: 달아나는 대 (두 편)
      drawWhiteFlags(ctx, vp, cam, cur.squads.filter(q => q.men > 0 && q.flee === 1).map(q => ({ x: pxOf(q.u), y: pxOf(q.v) - bodyRect(q).h / 2 })), routFlag)
      if (fleetMarks) {
        const tags = keyTags().map(k => ({x: pxOf(k.u), y: pxOf(k.v), label: k.label, selected: ui.sel.includes(k.g)}))
        fleetMarks.paint(cam, vp, tags, marks(), oddsNow(), foeMarks())
      } else drawKeyTags(ctx, vp, cam, keyTags().map(k => ({ x: pxOf(k.u), y: pxOf(k.v), label: k.label, sel: ui.sel.includes(k.g) && !onlyOf(cur, ui, k.g), tip: ownFlagTip(k.g) })))
      drawBlockOrders(ctx, vp, cam, blockOrders())
      drawCapMark(ctx, vp, cam, capMarkAt(), viewMs)
      const recovery = cur.squads.flatMap(q => q.crossingRecovery ? [{
        x: pxOf(q.u), y: pxOf(q.v) - bodyRect(q).h / 2, frac: q.crossingRecovery / (P.field.riverRecoverSec * P.field.hz),
      }] : [])
      if (recovery.length) drawCrossingRecovery(ctx, vp, cam, recovery, t('field.crossing.weak', { pct: (1000 - P.field.riverRecoverAttack) / 10 }))
    }
    k.x = cam.x; k.y = cam.y; k.z = cam.zoom; k.sel = selKey; k.epoch = markEpoch; k.banners = loadedBanners
  }
  flags.frame(now)
  flags.sync(cur, ui, { sweep: attackMoveArmed, line: MVP && !lineChosen ? -1 : lineChoice, foeLine: cur.lineup[1], front: ordOf('front') === ORD_CHARGE ? 0 : ordOf('front') === ORD_HOLD ? 1 : -1, volley: ordOf('bows') === ORD_VOLLEY, direct: ordOf('bows') === ORD_DIRECT, bowsOff: bowsOff(), flank: ordOf('horse') === ORD_FLANK, aiming, sentGroup, touch: touchMode, ...(MVP ? { allSelected, duel: mvpRunning() && liveDuelPair(state) !== null, cmdG: ui.sel.length === 1 ? ui.sel[0]! : -1, heroBtns: mvpHeroBtns(), capturePct: ui.phase === 'play' ? liveCaptureChance(state) / 10 : 0 } : {}) })
  if (MVP) { const lit = paused || ui.phase !== 'play' ? 0 : speed; if (lit !== speedLit) { speedLit = lit; hud.setSpeed(lit) } }
  tutorial(now)
  root.classList.toggle('touch', touchMode)
  arrows.sync(offscreenArrows())
  if (MVP) syncReinfMarks()
  const pb = padBtns()
  pad.sync(!MVP && !blocked && ui.phase === 'play' && cur.end === null, touchMode, touchMode && !heroOrdered && playMs < 3000, pb.dash, pb.skill, pb.rally, !MVP && !blocked && ui.phase === 'ready')
  mini.sync(cur, cam, vp, !blocked && !(touchMode && ui.phase === 'ready'), now, MVP ? keyTags() : undefined) // 폰의 준비 화면은 판 전체가 이미 보인다
  hud.sync(lagged(now), { gold: fxGold, blocked: fxBlocked, breakSide: cur.breakTick[0] >= 0 ? 0 : cur.breakTick[1] >= 0 ? 1 : -1 })
  fxGold = false; fxBlocked = false
  flyRegroups()
  hud.frame(now)
  // 시험판은 까닭 한 줄을 숨긴다 (규칙 묶음 ③ 에서 「무엇이 먹혔나」 로 다시)
  hud.showEnd(endAt > 0 && now - endAt >= P.field.endBoxMs ? cur : null, endStats(), MVP ? undefined : endWhy(), MVP ? undefined : { foe: nextFoeLine(), shout: heroNow()?.art === 'shout' }, MVP && cur.end !== null ? resLine() : undefined, endAt > 0 && now - endAt >= P.field.endBoxMs ? capLine() : undefined)
  if (!blocked) {
    // 처음 화면의 큰 조작표: 첫 판들의 준비 화면에서 가운데에 크게 · 전투 개시나 첫 장수 입력에 ? 단추로 줄어든다
    // 시험판은 준비 화면(멈춘 채 시작)마다 늘 세 줄 그림을 띄운다 (본 판 수를 안 센다)
    const wantBig = MVP ? ui.phase === 'ready' && !helpFolded : ui.phase === 'ready' && helpGames < P.field.helpBigGames && !heroOrdered
    if (bigNow && !wantBig && !MVP) { helpGames++; try { localStorage.setItem(HELP_KEY, String(helpGames)) } catch { /* 저장 못 해도 판은 돈다 */ } }
    bigNow = wantBig
    help.big(wantBig)
  }
  const h = heroNow()
  const s = h === undefined ? null : toScreen(cam, vp, pxOf(h.u), pxOf(h.v))
  first.sync(!MVP && !blocked && !bigNow && s !== null && !firstDone && !stepOk[0] && !heroOrdered && (ui.phase === 'ready' || playMs < P.field.firstHintMs) && ui.phase !== 'end' && cur.end === null && !helpOpen, s?.x ?? 0, s?.y ?? 0, touchMode, vp.w, vp.h)
}
/** 시험판(?mvp): 고른 무리(앞줄·활·기병 하나)와 적 대마다의 상성 세모 — 엔진 상성 표(beatsKind) 그대로 · 비기는 것은 안 그린다 · 마우스를 올린 적·찍은 적은 크게 */
function oddsNow(): Odds[] {
  const g = ui.sel.length === 1 ? ui.sel[0]! : -1
  if (g < 0 || g === 3 || ui.phase === 'end' || cur.end !== null) return []
  const mine = chosenOf(g as InputGroup)[0]
  if (mine === undefined) return []
  const out: Odds[] = []
  for (const q of cur.squads) {
    if (q.side !== 1 || q.men <= 0) continue
    const win = beatsKind(mine.kind, q.kind), lose = beatsKind(q.kind, mine.kind)
    // 비탈: 그 적만 높은 터 위면 오르막(1) · 우리만 위면 내리막(-1)
    const hiT = groundOf(q.u, q.v) === G_HIGH, hiM = groundOf(mine.u, mine.v) === G_HIGH
    const slope = hiT && !hiM ? 1 : hiM && !hiT ? -1 : 0
    if (!win && !lose && slope === 0) continue
    out.push({ x: pxOf(q.u), y: pxOf(q.v) - bodyRect(q).h / 2 - P.field.soldierCells * P.field.cellPx, up: win ? true : lose ? false : null, slope, big: q.id === hoverFoe || tasks[g]!.some(k => k.kind === 'attack' && k.id === q.id) })
  }
  return out
}
/** 앞줄 덩어리마다 지금 자세 (방진·돌격) — 덩어리마다 다른 명령을 내려도 한눈에 보이게 그 머리 위에 명령 그림 */
function blockOrders(): { x: number; y: number; img: HTMLImageElement | null; sel: boolean }[] {
  if (ui.phase === 'end' || cur.end !== null) return []
  const picked = pickedIds(cur, ui)
  return cur.squads.filter(q => q.side === 0 && q.grp === 'front' && q.men > 0 && q.flee === 0 && (q.order === ORD_HOLD || q.order === ORD_CHARGE)).map(q => ({
    x: pxOf(q.u), y: pxOf(q.v) - bodyRect(q).h / 2 - P.field.soldierCells * P.field.cellPx, img: combatImage(art, cmdIcon(q.order === ORD_HOLD ? 'hold' : 'charge')), sel: picked.includes(q.id) }))
}
/** 적장 머리 위 표적 자리 (작은 세모) */
function foeMarks(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  const head = P.field.soldierCells * P.field.cellPx * P.field.heroScale / 100 * 1.05
  for (const e of cur.heroes) if (e.side === 1 && e.stun === 0) out.push({ x: pxOf(e.u), y: pxOf(e.v) - head })
  return out
}
/** 첫 판 안내 — 처음 세 걸음(지금은 둘) 한 줄과 이기는 법 한 줄 */
/** 적 대가 장수 둘레 engageCells 안에 들었는가 (비기를 써 볼 만한 때) */
/** 장수 비기 이름 (큰 외침 …) */
function artLabel(): string {
  const a = heroNow()?.art ?? 'none'
  return a === 'none' ? t('field.step.3.art') : t(`war.artName.${a}` as Key)
}
function step3Ready(): boolean {
  const h = heroNow()
  if (h === undefined) return false
  const r = P.field.engageCells * P.field.unit
  return cur.squads.some(q => q.side === 1 && q.men > 0 && (q.u - h.u) * (q.u - h.u) + (q.v - h.v) * (q.v - h.v) <= r * r)
}
function tutorial(now: number): void {
  if (tutDone || MVP) { steps.sync(false, null, false); return }
  const play = ui.phase === 'play'
  if (play && !stepOk[0] && heroOrdered && heroMovedNow()) { stepOk[0] = true; flashStep = 0; flashAt = now }
  if (play && !stepOk[1] && usedCharge) { stepOk[1] = true; stepOk[0] = true; flashStep = 1; flashAt = now }
  const hz0 = heroNow()
  if (play && !stepOk[2] && hz0 !== undefined && hz0.artCd > 0) { stepOk[2] = true; stepOk[0] = true; stepOk[1] = true; flashStep = 2; flashAt = now }
  if (play && !stepOk[3] && bashN > 0) { stepOk[3] = true; stepOk[0] = stepOk[1] = stepOk[2] = true; flashStep = 3; flashAt = now }
  const flashing = flashStep >= 0 && now - flashAt < P.field.stepFlashMs
  const next = stepOk.indexOf(false)
  // 셋째 걸음은 적 대가 비기 범위 안에 든 뒤에야 뜨고, 한 번 뜨면 쓰기 전에는 안 사라진다
  if (next === 2 && !step3Latched && step3Ready()) step3Latched = true
  // 넷째 걸음(밀침)도 적 대가 곁에 들어온 뒤에 뜬다
  if (next === 3 && !step4Latched && step3Ready()) step4Latched = true
  if (next === -1 && !flashing) {
    tutDone = true
    try { localStorage.setItem(TUT_KEY, '1'); localStorage.setItem(TUT4_KEY, '1') } catch { /* 저장 못 해도 이 판에서만 */ }
    steps.sync(false, null, false); return
  }
  const showStep = ui.phase === 'end' || cur.end !== null ? -1 : flashing ? flashStep : (next === 2 && !step3Latched) || (next === 3 && !step4Latched) ? -1 : next
  steps.sync(!cur.objective && ui.phase !== 'end' && cur.end === null && playMs < P.field.goalMs, showStep < 0 ? null : showStep === 1 ? t(touchMode ? 'field.step.2.touch' : 'field.step.2', { k: firstKeyLabel('cmd1') }) : showStep === 2 ? t(touchMode ? 'field.step.3.touch' : 'field.step.3', { k: firstKeyLabel('skillQ'), art: artLabel() }) : t(`field.step.${showStep + 1}` as Key), flashing)
}
/** 위쪽 숫자·사기 띠가 읽는 판 — 점이 먼저 쓰러지고 숫자가 따라가도록 numLagMs 전의 것 (판 값은 안 바꾼다) */
function lagged(now: number): VModel {
  if (hist.length === 0 || hist[hist.length - 1]!.m !== cur) hist.push({ t: now, m: cur })
  while (hist.length > 1 && hist[1]!.t <= now - P.field.numLagMs) hist.shift()
  return cur.end !== null ? cur : hist[0]!.m
}
/** 끝 상자의 숫자: 쓰러뜨린 적 · 잃은 우리 병사 (처음 사람 수와 지금 사람 수의 차) */
/** 끝 상자의 까닭: 진 판은 우리 편이 입은 까닭 · 이긴 판은 적 편이 입은 까닭 */
function endWhy(): EndWhy | undefined {
  if (cur.end === null || cur.winner < 0) return undefined
  const won = cur.winner === 0
  noteBreak()
  return { by: cur.stats.moraleBy[won ? 1 : 0], won, morale: breakMor ?? cur.morale }
}
/** 어느 편이 처음 무너진 틱의 두 편 사기를 붙잡는다 (끝 상자는 갈린 순간의 숫자를 보인다 · 달아나는 3초 동안 바뀐 값이 아니라) */
function noteBreak(): void {
  if (breakMor === null && (cur.breakTick[0] >= 0 || cur.breakTick[1] >= 0)) breakMor = [cur.morale[0], cur.morale[1]]
}
/** 다시 선 대: 그 대 몸 위에 「+N」(편 사기가 오른 %p · 반올림 · 적어도 1)을 띄워 그 편 막대로 날려 보낸다 */
function flyRegroups(): void {
  for (const f of flyQ) {
    const q = cur.squads[f.id]
    if (q === undefined || q.morale0 <= 0) continue
    let menMax = 0
    for (const e of cur.squads) if (e.side === q.side) menMax += e.menMax
    const up = Math.max(1, Math.round(f.n * q.menMax * 100 / Math.max(1, menMax) / q.morale0))
    const s = toScreen(cam, vp, pxOf(q.u), pxOf(q.v) - P.field.soldierCells * P.field.cellPx * 1.2)
    if (s.x < 0 || s.x > vp.w || s.y < 0 || s.y > vp.h) continue
    hud.fly(s.x, s.y, up, q.side)
  }
  flyQ.length = 0
}
/** The result card only reports an attempt already made during combat. */
function capLine(): EndCap | undefined {
  const result = state.heroCapture?.result
  if (state.end === null || !fieldCapturable(campaign)) return undefined
  if (state.winner === 0 && (campaign.mission.tutorialCaptive || result === 'caught')) return 'caught'
  return result ? 'away' : undefined
}

/** Rope marker and card share the same live eligibility. */
function capMarkAt(): { x: number; y: number } | null {
  if (!fieldCapturable(campaign) || liveCaptureChance(state) === 0) return null
  const e = cur.heroes.find(h => h.side === 1)
  if (e === undefined) return null
  // 선 적장은 표적 세모(foeMarks) 위에 매단다 · 쓰러진 적장은 누운 몸 바로 위 (선 키로 매달면 곁에 선 우리 장수 머리에 걸려 보였다 · 12-01 화면 판정)
  const head = P.field.soldierCells * P.field.cellPx * P.field.heroScale / 100 * 1.05
  const above = e.stun === 0 ? head + P.field.foeMarkCells * P.field.cellPx * 1.5 : P.field.capMarkPx / cam.zoom * 1.2
  return { x: pxOf(e.u), y: pxOf(e.v) - above }
}
function endStats(): EndStats | undefined {
  if (cur.end === null) return undefined
  const st = cur.stats
  const h = heroNow()
  return { killed: st.killed[0], lost: st.lost[0], flank: st.flankHits[0], art: Math.round(st.artMorale[0] / 10), stand: cur.stood[0], regroup: cur.squads.filter(q => q.side === 0 && q.regrouped === 1).length, grit: h?.gritN ?? 0, bash: bashN }
}
/** 그 무리의 지금 명령 ORD_* (엔진이 정한 것 · 대마다 같다) */
function ordOf(grp: string): number {
  const mine = cur.squads.filter(e => e.side === 0 && e.grp === grp && e.men > 0 && e.flee === 0), q = mine.find(e => ui.only?.includes(e.id)) ?? mine[0]
  if (q === undefined) return 0
  // 엔진이 끝난 명령을 되돌리기 전에는 「맞물려 있거나 받은 지 orderLitSec 초 안」일 때만 걸린 것으로 본다
  return q.aim >= 0 || cur.tick - q.orderTick <= P.field.hz * P.field.orderLitSec ? q.order : 0
}
/** 화면 밖에 있는 우리 무리의 가장자리 화살표 자리 */
function offscreenArrows(): { g: number; x: number; y: number; rot: number; icon: string }[] {
  const out: { g: number; x: number; y: number; rot: number; icon: string }[] = []
  if (blocked || ui.phase === 'end' || cur.end !== null) return out
  const m = 36, cx = vp.w / 2, cy = vp.h / 2
  for (const g of [0, 1, 2] as const) {
    const mine = squadsOf(g)
    if (mine.length === 0) continue
    const s = toScreen(cam, vp, pxOf(mine.reduce((a, q) => a + q.u, 0) / mine.length), pxOf(mine.reduce((a, q) => a + q.v, 0) / mine.length))
    if (s.x >= -4 && s.x <= vp.w + 4 && s.y >= -4 && s.y <= vp.h + 4) continue
    const dx = s.x - cx, dy = s.y - cy
    const k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (vp.h / 2 - m) / Math.max(1, Math.abs(dy)))
    out.push({ g, x: cx + dx * k, y: cy + dy * k, rot: Math.atan2(dy, dx), icon: ['icon/unit-spear.png', 'icon/unit-archer.png', 'icon/unit-buyeo-cavalry.png'][g]! })
  }
  return out
}
// ---- 실험실 기록 (56 §2) ----
/** 기록에 남기는 사건 종류 (impact 는 막힌 것만 「blocked」 로) */
const LAB_EVENTS: ReadonlySet<string> = new Set(['flankHit', 'rout', 'regroup', 'heroDown', 'sideBreak', 'gateBreak', 'reinf'])
interface LabRun { samples: number[][]; events: LabRecord['events']; orders: number[]; pauses: number; pausedMs: number; fastMs: number; wasPaused: boolean }
const newLabRec = (): LabRun => ({ samples: [], events: [], orders: [0, 0, 0, 0, 0, 0], pauses: 0, pausedMs: 0, fastMs: 0, wasPaused: false })
let labRec: LabRun = newLabRec()
let lab: Lab | null = null
let duoCut: ReturnType<typeof mountDuo> | null = null
/** 틱마다 (판이 도는 동안) — 5초마다 두 편 사기·사람 · 사건 */
function labTick(): void {
  if (state.tick % (5 * P.field.hz) === 0) {
    let m0 = 0, m1 = 0
    for (const q of cur.squads) if (q.side === 0) m0 += q.men; else m1 += q.men
    labRec.samples.push([state.tick, cur.morale[0], cur.morale[1], m0, m1])
  }
  for (const ev of cur.events) {
    if (LAB_EVENTS.has(ev.kind)) labRec.events.push([state.tick - 1, ev.kind, ev.side, ev.id, ev.to ?? -1])
    else if (ev.kind === 'impact' && ev.how === HIT_BLOCKED) labRec.events.push([state.tick - 1, 'blocked', ev.side, ev.id, ev.to ?? -1])
  }
}
/** 프레임마다 — 멈춘 횟수·시간 · 두 배로 돈 시간 */
function labFrame(dtMs: number): void {
  if (ui.phase !== 'play') return
  if (paused && !labRec.wasPaused) labRec.pauses++
  labRec.wasPaused = paused
  if (paused) labRec.pausedMs += dtMs
  else if (speed === 2) labRec.fastMs += dtMs
}
/** 판이 끝났다 — 기록 한 줄 (입력 줄까지 · 같은 짜임·씨앗으로 다시 돌릴 수 있다) */
function labEnd(): void {
  lab?.record({
    at: new Date().toISOString(), build: __BUILD_ID__, cfg: structuredClone(labNow()), seed, sec: state.tick / P.field.hz, winner: cur.winner, end: cur.end ?? '',
    morale: [barPct(cur.morale[0]), barPct(cur.morale[1])], killed: cur.stats.killed[0], lost: cur.stats.lost[0], flankHits: cur.stats.flankHits[0],
    inputs: serialize(state.log.accepted), samples: labRec.samples, events: labRec.events, orders: labRec.orders,
    pauses: labRec.pauses, pausedSec: labRec.pausedMs / 1000, fastSec: labRec.fastMs / 1000, line: resLine(),
  })
}
/** 원군 예고 (판 가장자리) — 들어설 자리를 화면 안으로 붙여 그 편 색 화살표 + 병종 그림 + 남은 초 · 화면 밖이면 그쪽을 가리킨다 */
const reinfBox = document.createElement('div')
reinfBox.id = 'fd-rf'
function syncReinfMarks(): void {
  const items = ui.phase === 'end' ? [] : cur.reinf.filter(r => !r.done && r.tick >= 0)
  while (reinfBox.children.length < items.length) { const d = document.createElement('div'); d.className = 'fd-rfi'; d.innerHTML = '<i></i><img alt=""><b></b>'; reinfBox.append(d) }
  ;[...reinfBox.children].forEach((el, i) => {
    const d = el as HTMLElement, r = items[i]
    d.hidden = r === undefined
    if (r === undefined) return
    const m = P.field.reinfMarkMarginPx, sp = toScreen(cam, vp, pxOf(r.u), pxOf(r.v))
    const x = Math.max(m, Math.min(vp.w - m * 2, sp.x)), y = Math.max(padTop + m, Math.min(vp.h - padBottom - m, sp.y))
    d.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
    d.className = `fd-rfi s${r.side}`
    ;(d.firstElementChild as HTMLElement).style.transform = `rotate(${Math.atan2(sp.y - y, sp.x - x) || (r.side === 0 ? 0 : Math.PI)}rad)`
    const img = d.querySelector('img') as HTMLImageElement, src = import.meta.env.BASE_URL + 'realm/' + (KIND_ICON[r.kind] ?? '')
    if (img.getAttribute('src') !== src) img.src = src
    ;(d.querySelector('b') as HTMLElement).textContent = String(Math.max(0, Math.ceil((r.tick - state.tick) / P.field.hz)))
  })
}
// ---- 시험판 결과 한 줄: 무엇이 먹혔나 / 왜 졌나 (판 동안 사건으로 모은다 · 엔진 셈은 안 바꾼다) ----
/** 우리 대가 어느 자리(무리 번호)인가 — 0 가운데 · 1 뒷줄 · 2 위 날개 · 4 아래 날개 */
const slotOf = (q: VModel['squads'][number]): number => q.late === true ? 5 : q.grp === 'front' ? 0 : q.grp === 'bows' ? 1 : q.wing === 1 ? 4 : 2
const slotName = (g: number): string => cur.rule === 'sea' ? t(('field.sea.g.' + g) as Key) : g === 2 || g === 4 || g === 5 ? t(`field.mvp.g.${g}` as Key) : t(`field.g.${g}` as Key)
const grpName = (grp: string): string => t(((cur.rule === 'sea' ? 'field.sea.g.' : 'field.g.') + GRP_OF.indexOf(grp)) as Key)
interface ResRun { flank: { g: number; t: string } | null; kills: number[]; lost: Array<Record<string, number>> }
const newRes = (): ResRun => ({ flank: null, kills: [0, 0, 0, 0, 0, 0], lost: [{}, {}, {}, {}, {}, {}] })
let res: ResRun = newRes()
function noteRes(ev: VModel['events'][number]): void {
  const by = ev.id >= 0 ? cur.squads[ev.id] : undefined, to = ev.to >= 0 ? cur.squads[ev.to] : undefined
  if (ev.kind === 'flankHit' && ev.side === 0 && res.flank === null && by !== undefined && to !== undefined) res.flank = { g: slotOf(by), t: to.grp }
}
/** 깎임 사건 — 우리 자리마다 쓰러뜨린 수 · 잃은 수를 친 적 무리별로 */
function noteLoss(l: VModel['loss'][number]): void {
  const by = l.from >= 0 ? cur.squads[l.from] : undefined, to = cur.squads[l.to]
  if (by === undefined || to === undefined) return
  if (by.side === 0) res.kills[slotOf(by)]! += l.n
  else if (to.side === 0) { const x = res.lost[slotOf(to)]!; x[by.grp] = (x[by.grp] ?? 0) + l.n }
}
/** 이긴 판: 옆·뒤 치기가 있었으면 그것 · 없으면 가장 많이 쓰러뜨린 자리 / 진 판: 가장 많이 잃은(몫) 자리와 그 자리를 가장 많이 깎은 적 무리 */
function resLine(): string {
  if(cur.end==='capture'||cur.end==='held')return t(cur.end==='capture'?'field.endwhy.capture':'field.endwhy.held')
  if (cur.winner === 0) {
    if (res.flank !== null) return t('field.mvp.res.flank', { g: slotName(res.flank.g), t: grpName(res.flank.t) })
    const g = res.kills.indexOf(Math.max(...res.kills))
    return t('field.mvp.res.win', { g: slotName(g) })
  }
  let worst = -1, share = 0
  for (const g of [0, 1, 2, 4, 5]) {
    const max = cur.squads.filter(q => q.side === 0 && slotOf(q) === g).reduce((a, q) => a + q.menMax, 0)
    const lost = Object.values(res.lost[g]!).reduce((a, b) => a + b, 0)
    if (max > 0 && lost / max > share) { share = lost / max; worst = g }
  }
  if (worst < 0) return ''
  const by = Object.entries(res.lost[worst]!).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'front'
  return t((worst === 2 || worst === 4) && by === 'horse' ? 'field.mvp.res.block' : 'field.mvp.res.broke', { g: slotName(worst), t: grpName(by) })
}
function heroMovedNow(): boolean {
  const h = heroNow()
  if (h === undefined || heroStart === null) return false
  return h.goal !== null || h.u !== heroStart.u || h.v !== heroStart.v
}

/** 끝나고 쓰러진 병사까지 사라진 뒤에는 그림이 더 안 바뀐다 */
const frozen = (now: number): boolean => endAt > 0 && now - endAt > P.field.endSlowMs + P.field.corpseMs + 600

function frame(now: number): void {
  raf = 0
  if (duelOpen || document.hidden || landscapeBlocked()) return
  raf = requestAnimationFrame(frame)
  const dtMs = last === 0 ? 0 : now - last
  last = now
  art.baked = 0
  if (warmed) watchLoad(dtMs)
  const stepMs = 1000 / P.field.hz
  if (heroStart === null) { const h = heroNow(); if (h !== undefined) heroStart = { u: h.u, v: h.v } }
  // 시험판은 찍는 중이 저절로 풀리지 않는다 (멈춘 채 오래 고르다 풀린 뒤 Esc 가 멈춤을 뒤집던 것) — 찍기·오른쪽 누름·Esc 로만 끝난다
  if (!MVP && aimExpired(aiming, aimSince, now, touchMode ? P.field.aimTouchMs : P.field.aimMs)) { cancelAim(); aimGraceUntil = now + P.field.aimGraceMs }
  // 시험판의 두 배 빠르기: 한 프레임에 쌓는 판 시간을 두 배로 — 틱 크기는 그대로라 같은 입력이면 같은 판 (결정론)
  const simMs = (aiming !== -1 ? dtMs * P.field.aimSlowPermille / 1000 : slow ? dtMs * P.field.slowPermille / 1000 : dtMs) * (MVP ? (speed === 2 ? P.field.mvpSpeedFastPermille : P.field.mvpSpeedSlowPermille) / 1000 : 1)
  if (!paused && !helpOpen && !blocked && cur.end === null && ui.phase === 'play') {
    const a = advance(acc, simMs * cavalryScene.clockRate(), P.field.hz, P.field.maxCatchUpTicks)
    acc = a.acc
    for (let i = 0; i < a.ticks && state.end === null && !duelOpen; i++) {
      const beforeCapture = state.heroCapture?.result
      const beforeDuel = state.duel
      stepField(state, queue)
      if (state.duel && beforeDuel !== state.duel) {
        const result = state.duel.result
        // 이김 · 짐 · 비김의 소리는 일기토 화면이 도장과 함께 낸 것이 여기까지 이어진다 (duel/view.ts endCue)
        sayQuiet(t(result === 1 ? 'field.duel.win' : result === -1 ? 'field.duel.lose' : 'field.duel.draw'), result === -1 ? 'why' : 'ok', now)
        markEpoch++
      }
      const capture = state.heroCapture?.result
      if (capture && capture !== beforeCapture) {
        sayQuiet(t(capture === 'caught' ? 'field.cap.caught' : 'field.cap.away'), capture === 'caught' ? 'ok' : 'why', now)
        markEpoch++
        void playFieldCapture(capture === 'caught')
      }
      // 이번 틱에 들어간 입력은 줄에서 뺀다 (sim 이 틱 번호가 같은 것만 받는다)
      if (queue.length > 0) queue = queue.filter(q => q.tick >= state.tick)
      prev = cur; cur = readField(state)
      if (cur.loss.length > 0) lossAcc.push(...cur.loss)
      if (MVP) for (const l of cur.loss) noteLoss(l)
      for (const ev of cur.events) {
        if (state.map.rule !== 'sea' && ev.kind === 'reinf' && ev.side === 0 && ev.how === 1) cavalryScene.start(ev.to)
        if (ev.kind === 'impact' && ev.downhill) {
          if (ev.side === 0) cavalryScene.impact(ev.id)
          const rider = cur.squads[ev.id], enemy = cur.squads[ev.to]
          if (rider && enemy) downhillDust(ev.u, ev.v, enemy.u - rider.u, enemy.v - rider.v, ev.id)
        }
        if (ev.kind === 'impact') { if (ev.how === 1) fxGold = true; else if (ev.how === 2) fxBlocked = true }
        else if (ev.kind === 'regroup') flyQ.push({ id: ev.id, n: ev.n })
        else if (ev.kind === 'heroBash' && ev.side === 0) bashN++
        else if (ev.kind === 'officerSupport' && ev.side === 0 && ev.officer) {
          flags.say(t(ev.officer.role === 'mountain' ? 'field.officer.climb' : 'field.officer.cross', { name: rn(campaign?.heroNames?.[ev.officer.hero] ?? ev.officer.hero) }), 'ok', now)
        }
        else if (LAB && ev.kind === 'duo' && ev.side === 0 && labCfg.duo?.[0]) duoCut?.hit(labCfg.duo[0], now)
        if (MVP) noteRes(ev)
      }
      noteBreak()
      if (LAB) labTick()
    }
    if (cur.end !== null) { ui.phase = 'end'; clearDrag(); endAt = now; fsnd.end(cur.winner === 0); if (LAB) labEnd()
      // 배우는 판은 이기면 적장이 꼭 잡힌다 — 싸우는 중에 묶지 않았으면 이긴 그 자리에서 보여 준다
      if (cur.winner === 0 && campaign?.mission.tutorialCaptive && state.heroCapture?.result !== 'caught') void playFieldCapture(true, true)
    }
  }
  // 틱이 바뀌었거나 깃발을 새로 꽂았을 때 한 번 (시작 화면에서 꽂은 깃발 소리도 바로 나게)
  if (!paused && !blocked && (state.tick !== soundTick || markEpoch !== soundEpoch)) {
    soundTick = state.tick; soundEpoch = markEpoch
    fsnd.frame(soundFrameOf(state, cur.edge, cur.morale, [bladeLeftOf(cur, 0), bladeLeftOf(cur, 1)]), soundCamOf(cam, vp, bounds()), null, now)
  }
  // 멈춤(일시정지·도움말)에서는 이어지는 소리를 끈다 — 형 12-01 「일시정지 되어있는데도 말달리는 소리 겁나들려서 개거슬림」
  if (paused || blocked) fsnd.hush()
  if (ui.phase === 'play' && !paused && !helpOpen) playMs += Math.min(dtMs, 100)
  if (LAB) labFrame(Math.min(dtMs, 100))
  if (!blocked && ui.phase === 'play' && introLeft > 0) introLeft = Math.max(0, introLeft - Math.min(dtMs, 100))
  const dt = Math.min(dtMs, 100)
  if ((padTick++ & 15) === 0) measurePads()
  // 고른 것이 쓰러지면 장수로 돌아온다 · 장수가 무리 곁을 지나면 그 무리 고리가 튄다
  // 시험판: 끝난 길 마디를 걷고 다음 마디로 (찍은 적이 달아나면 그 마디는 끝 · 멈춘 동안은 그대로)
  if (MVP && ui.phase === 'play' && !paused && cur.end === null) stepTasks()
  const keep = normalizeSel(cur, ui.sel)
  if (keep !== ui.sel) { ui.sel = keep; markEpoch++ }
  // 고른 덩어리가 쓰러지거나 달아나면 그것만 빠진다
  if (ui.only && ui.only.some(id => !cur.squads[id] || cur.squads[id]!.men <= 0 || cur.squads[id]!.flee === 1)) {
    const left = ui.only.filter(id => cur.squads[id] && cur.squads[id]!.men > 0 && cur.squads[id]!.flee === 0), pick = pickBlocks(cur, left, ui.sel.includes(3))
    ui.only = pick.only; ui.sel = pick.sel.length || MVP ? pick.sel : [3]; markEpoch++
  }
  watchNudge(now)
  walkHero()
  watchWhy(now)
  // 우리 장수가 쓰러지는 틱에 그리는 시계가 잠깐 멈칫한다 (가장 큰 사건)
  const h0 = cur.heroes.find(e => e.side === 0), p0 = prev?.heroes.find(e => e.side === 0)
  if (h0 !== undefined && p0 !== undefined && h0.stun > 0 && p0.stun === 0) hitStopUntil = now + P.field.heroDownStopMs
  if (!paused && !helpOpen && !blocked && !frozen(now) && now >= hitStopUntil) viewMs += endAt > 0 && now - endAt < P.field.endSlowMs ? simMs * P.field.endSlowPermille / 1000 : simMs
  cavalryScene.advance(dt, ui.phase === 'play', !paused && !helpOpen && !blocked)
  movePan(dt / 1000)
  // 시험판의 준비 화면(멈춘 채 길을 그리는 때)은 카메라를 늦추지 않는다 — 위·아래 띠 높이가 늦게 재져 목표가 옮겨 가는 동안 찍은 자리가 화면과 어긋나던 것
  // 시험판·실험실: 판이 돌지 않을 때(준비 화면 · 멈춤)는 카메라를 늦추지 않고 곧바로 맞춘다 — 판이 돌 때만 부드럽게
  followTarget(dt / 1000, MVP && (ui.phase !== 'play' || paused))
  paint(now, blocked ? 1 : Math.min(1, acc / stepMs))
  // 본편 틀 안이면 첫 그림을 그렸다고 알린다 — 본편은 그때까지 VS 들머리를 띄워 두고 이 틀을 가려 둔다 (11-30 깜빡임 · battlefield.ts commandField)
  // 병사 그림을 다 굽고 나서 본편에 「준비됐다」고 알린다 — 싸움이 시작된 뒤 굽느라 멈추지 않게 (너무 오래 걸리면 그냥 연다)
  if (!warmed) {
    warmSince ||= now
    const kinds = [...new Set([...state.squads, ...(state.reinf ?? [])].map(q => unitArtKey(art, q.kind, state.iron?.[q.side].includes(q.kind) === true)))]
    warmed = warmFieldUnits(art, kinds) || now - warmSince > P.field.warmMaxMs
  }
  if (!firstPainted && warmed) { firstPainted = true; if (campaign) { try { window.frameElement?.dispatchEvent(new Event('fieldready')) } catch { /* 틀 밖 */ } } }
}

function wake(): void {
  if (!duelOpen && raf === 0 && !document.hidden && !landscapeBlocked()) { last = 0; acc = 0; raf = requestAnimationFrame(frame) }
}
// 탭에 돌아오면 밀린 시간을 몰아 돌리지 않는다 (rAF 가 이미 예약돼 있어도 시계를 새로 시작한다)
document.addEventListener('visibilitychange', () => { last = 0; acc = 0; paintKey.x = NaN; keysHeld.clear(); slow = false; wake() })
onGameRotation(() => {
  keysHeld.clear(); slow = false; ptrs.clear(); clearDrag(); two = null
  last = 0; acc = 0; resize(); wake()
})
addEventListener('resize', () => { resize(); wake() })
addEventListener('blur', () => { keysHeld.clear(); slow = false; clearDrag(); cancelAttackMove(); ptrs.clear(); two = null })
function unlockBattleSound(): void {
  if (duelOpen) return
  fsnd.unlock(state.map.rule === 'sea')
  if (state.map.rule !== 'sea' && state.reinf?.some(r => r.side === 0 && r.kind === 'horse' && !r.done)) cavalryScene.prepare()
}
addEventListener('pointerdown', unlockBattleSound, true)
addEventListener('keydown', unlockBattleSound, true)
addEventListener('pagehide', () => fsnd.stop())
cv.addEventListener('pointerdown', onDown)
cv.addEventListener('pointermove', onMove)
cv.addEventListener('pointerup', onUp)
cv.addEventListener('pointercancel', onCancel)
cv.addEventListener('lostpointercapture', onCancel)
cv.addEventListener('pointerleave', () => { mouse.in = false })
for (const kind of ['contextmenu', 'selectstart', 'dragstart'] as const) root.addEventListener(kind, e => {
  if (!(e.target instanceof Element) || !e.target.closest('input,textarea,[contenteditable]')) e.preventDefault()
})
cv.addEventListener('wheel', e => {
  e.preventDefault()
  if (!canPanCamera() || blocked) return
  // 시험판: 휠은 당기고 밀기 (판 전체가 보이는 데까지 민다)
  if (MVP || manual !== null) {
    // 판 전체(wholeZoom)에서 저절로 담는 배율의 mvpUserZoomMaxPermille 배까지 (형 11-30: "확대 축소가 자유롭지 못하고")
    setUserZoom((manual?.zoom ?? userZoom) * Math.exp(-e.deltaY * P.field.mvpWheelZoomPermille / 1e5))
    return
  }
  const base = pan ?? { x: tgt?.x ?? cam.x, y: tgt?.y ?? cam.y }
  const k = P.field.camWheelMul / 100 / cam.zoom
  pan = { x: base.x + (e.deltaX !== 0 ? e.deltaX : e.deltaY) * k, y: base.y, until: MVP && ui.phase === 'play' ? performance.now() + P.field.panBackMs : Infinity }
}, { passive: false })

/** 시험판(?mvp)의 키 — 1~5 는 골라 둔 채 (5 는 위에서 따로) · Z X 는 고른 무리의 큰 수 · Space 는 준비 화면이면 시작, 싸우는 중이면 멈춤 · 장수 단추(비기·모여라)는 없다. 다룬 키면 true */
function mvpKey(a: string): boolean {
  switch (a) {
    case 'pickFront': case 'pickBows': case 'pickHorse': case 'pickHero': return true
    case 'cmd1': case 'cmd2': case 'cmd3': case 'cmd4': return true
    case 'dash':
      if (ui.phase === 'ready') goBattle()
      else if (ui.phase === 'play') { if (aiming !== -1) cancelAim(); paused = !paused; hud.setPaused(paused) }
      else restart()
      return true
    case 'skillQ': case 'skillE': case 'rally': return true
    default: return false
  }
}
function toggleHelp(): void { cancelAttackMove(); help.toggle(); helpOpen = help.isOpen(); paintKey.x = NaN }
addEventListener('keydown', e => {
  if (duelOpen || blocked || e.isComposing || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]'))) return
  keysHeld.add(e.code)
  // 시험판: 준비 화면의 조작표는 Esc 로 ? 단추에 접힌다
  if (drag?.placement && e.code === 'Escape') { e.preventDefault(); clearDrag(); return }
  if (MVP && bigNow && e.code === 'Escape') { e.preventDefault(); helpFolded = true; paintKey.x = NaN; return }
  if (MVP && e.code === 'Escape' && attackMoveArmed) {
    e.preventDefault(); cancelAttackMove(); return
  }
  if (MVP && !helpOpen && ui.phase !== 'end') {
    if (e.code === MVP_ALL_KEY) {
      e.preventDefault()
      if (!e.repeat) { helpFolded = true; pickSel(pickables(cur, ui), true) }
      return
    }
    const group = mvpGroupOfKey(e.code)
    if (group !== undefined) {
      e.preventDefault()
      if (!e.repeat && (group !== 5 || cur.squads.some(q => q.late === true))) pickGroup(group)
      return
    }
    if (e.code === 'KeyA' && ui.sel.length > 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      if (!e.repeat) armAttackMove()
      return
    }
  }
  // 시험판: 고른 부대의 깃발은 Q W E R (롤처럼) · Tab 은 보통/두 배 빠르기 · WASD·Z X C V 는 안 쓴다
  if (MVP && MVP_FLAG_KEYS.includes(e.code)) { e.preventDefault(); if (!e.repeat && ui.phase !== 'end') mvpCmd(MVP_FLAG_KEYS.indexOf(e.code)); return }
  if (MVP && e.code === 'Tab') { e.preventDefault(); if (!e.repeat) speed = speed === 1 ? 2 : 1; return }
  const a = actionOf(e.code)
  if (a === null) return
  if (a === 'slow') { slow = true; return }
  if (a === 'camLeft' || a === 'camRight' || a === 'camUp' || a === 'camDown') { if (canPanCamera()) e.preventDefault(); return }
  if (e.repeat) { if (a === 'go') e.preventDefault(); return }
  if (helpOpen && (a === 'pause' || a === 'help')) { e.preventDefault(); toggleHelp(); return }
  e.preventDefault()
  if (MVP && mvpKey(a)) return
  switch (a) {
    case 'pickHero': pickGroup(3); break
    case 'pickFront': case 'pickBows': case 'pickHorse': {
      // 누르고 있는 동안만 그 무리 (떼면 장수로 돌아온다)
      const g = a === 'pickFront' ? 0 : a === 'pickBows' ? 1 : 2
      if (cellWhy(cur, g) === null) { heldPick = g; pickSel([g]) } else pickGroup(g)
      break
    }
    case 'rally': doRally(); break
    case 'cmd1': case 'cmd2': case 'cmd3': case 'cmd4': pressBig(Number(a.slice(3)) - 1); break
    case 'pause':
      if (aiming !== -1) { cancelAim(); break }
      paused = !paused; hud.setPaused(paused); break
    case 'go': if (ui.phase === 'end') restart(); else goBattle(); break
    case 'help': toggleHelp(); break
    case 'dash': doDash(); break
    case 'skillQ': doSkill(); break
    case 'skillR': if (ui.phase === 'end') restart(); break // 끝난 뒤 R = 새 판
    default: break // 장수 기술·내닫기·걷기 키는 엔진의 입력 계약이 온 뒤 (묶음 나)
  }
})
addEventListener('keyup', e => {
  if (duelOpen) return
  const up = actionOf(e.code)
  if (heldPick >= 0 && (up === 'pickFront' || up === 'pickBows' || up === 'pickHorse')) { heldPick = -1; setSel([3]) }
  keysHeld.delete(e.code)
  if (actionOf(e.code) === 'slow') slow = false
  if (e.code === 'Space') e.preventDefault()
})

/** 입력 줄 길이를 재는 손잡이 (시험·보고용): 이번 판에서 받아들인 입력의 기록 */
;(window as unknown as Record<string, unknown>)['__fieldRec'] = (): string => serialize(state.log.accepted)

if (query.has('bench')) {
  /** 그리기 재기: ticks 틱 진행한 판을 draws 번 그리는 데 걸린 평균 ms. whole 이면 판 전체가 한 화면에 드는 배율(점이 다 든다) */
  ;(window as unknown as Record<string, unknown>)['__fieldBench'] = (ticks: number, draws: number, whole = false, alt?: typeof drawField): { ms: number; worst: number; dots: number } => {
    for (let i = 0; i < ticks && state.end === null; i++) { stepField(state); prev = cur; cur = readField(state) }
    if (whole) { const b = bounds(); followCam(cam, (b.left + b.right) / 2, (b.top + b.bottom) / 2, 0, vp, b, true, wholeZoom(vp, b)) }
    else { followTarget(0, true) }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    let dots = 0, worst = 0
    const t0 = performance.now()
    for (let i = 0; i < draws; i++) { const a = performance.now(); dots = (alt ?? drawField)(ctx, vp, cam, cur, prev, 0.5, i * 16, art, low, heroPick); worst = Math.max(worst, performance.now() - a) }
    return { ms: (performance.now() - t0) / draws, worst, dots }
  }
}

hud = mountHud(root, {
  onZoom: () => { cam.level = nextLevel(cam.level); hud.setZoom(cam.level) },
  onPause: () => { paused = !paused; hud.setPaused(paused) },
  onAgain: () => restart(),
  onNext: (line: number) => { lineChoice = line; restart(); goBattle() },
  onHelp: toggleHelp,
  onFollow: toggleCamera,
  onSpeed: setSpeed,
}, import.meta.env.BASE_URL + 'realm/', MVP, !!campaign, fieldEndButton(campaign))
hud.setZoom(0)
hud.setFollow(autoCamera)
mini = mountMini(root, { onOrder: MVP ? (x, y, chain) => { if (ui.phase !== 'end' && cur.end === null) mvpGive({ kind: attackMoveArmed ? 'attackMove' : 'move', u: Math.max(0, Math.min(cur.mapUUnits, unitsOf(x))), v: Math.max(0, Math.min(cur.mapVUnits, unitsOf(y))) }, performance.now(), chain) } : undefined, onPan: (x, y) => { const hh = heroNow(); pan = { x, y, until: ui.phase === 'ready' ? Infinity : performance.now() + P.field.miniPanMs }; miniHero = hh === undefined ? null : { u: hh.u, v: hh.v }; paintKey.x = NaN } })
flags = mountFlags(root, import.meta.env.BASE_URL + 'realm/', handlers, !query.has('campaign'))
// 못 하는 까닭이 뜰 때마다 작은 딸깍 — 잇달아 떠도 soundWhyGapMs 에 한 번 (결과를 알리는 말은 sayQuiet 로 소리 없이)
sayQuiet = flags.say
flags.say = (text, tone, nowMs) => {
  sayQuiet(text, tone, nowMs)
  if (tone !== 'why' || nowMs - whyAt < P.field.soundWhyGapMs) return
  whyAt = nowMs
  fsnd.cue('tap_cancel', P.field.soundWhyVol)
}
help = mountHelp(root, import.meta.env.BASE_URL + 'realm/', MVP, touch => {
  if (cur.raid) return { goal: t(cur.raid.success ? (cur.raid.defender ? 'field.brief.in' : 'field.brief.woken') :
    (cur.raid.defender ? 'field.brief.caught' : 'field.brief.alarm')) }
  const gate = cur.pieces.find(p => p.kind === 'gate')
  if (gate) {
    if (cur.objective?.side === 0) return { goal: t('field.brief.defend') }
    if (gate.hp <= 0 || gate.open) return { goal: t('field.brief.enter') }
    return { goal: t('field.brief.siege'), firstOrder: t(touch ? 'field.guide.gateTouch' : 'field.guide.gateMouse') }
  }
  return { goal: cur.cells.includes(G_HIGH) ? t('field.brief.hill') : '' }
}, () => { helpOpen = false; paintKey.x = NaN }, () => {
  if (!campaign) return []
  const us = campaign.mission.sides[0]
  const officers = new Map([...(us.officers ?? []), ...campaign.mission.waves.filter(w => w.side === 0).flatMap(w => w.officers ?? [])].map(o => [o.hero, o]))
  const notes = state.map.river && P.field.riverRecoverAttack < 1000 && P.field.riverRecoverSec > 0
    ? [t('field.guide.river', { sec: P.field.riverRecoverSec, pct: Math.round((1000 - P.field.riverRecoverAttack) / 10) })] : []
  for (const o of officers.values()) {
    notes.push(t(o.role === 'mountain' ? 'field.officer.climbGuide' : 'field.officer.crossGuide', {
      name: rn(campaign.heroNames?.[o.hero] ?? o.hero),
    }))
  }
  return notes
}, !!campaign)
// 시험판: 준비 화면의 조작표는 어디를 누르든 ? 단추에 접힌다 (누른 것은 그대로 한다)
if (MVP) root.addEventListener('pointerdown', () => { if (bigNow) { helpFolded = true; paintKey.x = NaN } }, true)
if (LAB && !FORM) duoCut = mountDuo(root)
if (LAB) lab = mountLab(root, labCfg, !FORM && (query.get('practice') === '' || (!query.has('practice') && savedLabConfig() === null)), { onApply: cfg => { labCfg = cfg; seed = cfg.seed; restart() }, onLayout: () => { measurePads(); paintKey.x = NaN } }, !FORM)
// 편성 판이 먼저 뜨는 실험실은 첫 안내를 전투가 시작된 뒤에 띄운다 (판을 가리지 않게)
if (MVP && !campaign && !FORM) showFirstUse('field')
first = mountFirst(root)
arrows = mountArrows(root, import.meta.env.BASE_URL + 'realm/', g => { const gg = g as InputGroup; if (cellWhy(cur, gg) === null) pickSel([gg]) })
aimCur = document.createElement('img')
aimCur.id = 'fd-aimcur'; aimCur.hidden = true; aimCur.alt = ''
aimCur.style.cssText = 'position:absolute;left:0;top:0;width:48px;height:48px;object-fit:contain;pointer-events:none;z-index:7'
root.append(aimCur)
pad = mountPad(root, import.meta.env.BASE_URL + 'realm/', { onDir: d => { padDir = d }, onDash: doDash, onSkill: doSkill, onRally: doRally })
steps = mountSteps(root)
root.append(reinfBox)
// 군대 편성 판 — 끼운 대로 판을 다시 세우고 바로 싸운다
if (FORM) {
  formBoard = mountFormation(root, formPick, { onStart: pick => { formPick = pick; formStarting = true; try { restart() } finally { formStarting = false } goBattle(); showFirstUse('field') } })
  formBoard.open()
}
root.append(document.getElementById('fd-rotate') as HTMLElement)
resize()
/** 화면 배율(dpr)이 바뀌면(창을 다른 화면으로 옮김 · 확대) 다시 맞춘다 */
let dprQuery: MediaQueryList | null = null
function watchDpr(): void {
  dprQuery?.removeEventListener('change', onDprChange)
  dprQuery = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
  dprQuery.addEventListener('change', onDprChange)
}
function onDprChange(): void { resize(); wake(); watchDpr() }
watchDpr()
wake()
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)['__fieldCapture'] = (caught: boolean): void => { void playFieldCapture(caught) }
;(window as unknown as Record<string, unknown>)['__fieldPads'] = (): { padTop: number; padBottom: number; zoom: number; x: number; y: number; vp: Viewport } => ({ padTop, padBottom, zoom: cam.zoom, x: cam.x, y: cam.y, vp })
;(window as unknown as Record<string, unknown>)['__fieldAir'] = airborne
;(window as unknown as Record<string, unknown>)['__fieldCam'] = (u?: number, v?: number, zoom = 2): void => { camLock = u === undefined || v === undefined ? null : { u, v, zoom } }
/** 시험·보고용 손잡이: 대마다 화면 자리(px)와 사람 수·달아남 · 편 사기 · 틱 · 멈춤 (읽기만 한다) */
;(window as unknown as Record<string, unknown>)['__fieldSquads'] = (): unknown => ({
  tick: state.tick, phase: ui.phase, paused, sel: ui.sel, only: ui.only ?? null, winner: cur.winner, objective: cur.objective, pieces: cur.pieces.map(p=>({...p})), morale: cur.morale, flankHits: cur.stats.flankHits, end: cur.end,
  squads: cur.squads.map(q => ({ id: q.id, side: q.side, grp: q.grp, kind: q.kind, wing: q.wing, men: q.men, flee: q.flee, morale: q.morale, order: q.order, u: q.u, v: q.v, goal: q.goal, face: q.face, stance: q.stance, aim: q.aim, direct: q.direct, crossingRecovery: q.crossingRecovery, bw: q.bw, bd: q.bd, placed: q.placed, ...toScreen(cam, vp, pxOf(q.u), pxOf(q.v)) })),
  heroes: cur.heroes.map(h => ({ side: h.side, id: h.id, hp: h.hp, stun: h.stun, atk: h.atk, u: h.u, v: h.v, ...toScreen(cam, vp, pxOf(h.u), pxOf(h.v)) })),
  toScreen: (u: number, v: number) => toScreen(cam, vp, pxOf(u), pxOf(v)),
  events: state.log.events.slice(-80), orders: state.log.accepted.slice(-10),
  volleyAt, aiming, placement: previewAt(drag),
})
