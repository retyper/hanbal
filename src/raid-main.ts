import { usesFan } from './fan-effects.ts'
import { bindGameFullscreen, landscapeBlocked, onGameRotation } from './ui/landscape.ts'
import { createEndingVideo } from './raid/ending-video.ts'
import './raid/ending-video.css'
import { imugiVisualBounds } from './raid/imugi-view.ts'
import { fieldPixels, raidGraphicsPref, raidLowGraphics, RaidResolution } from './raid/surface.ts'
import { heroStatusRow } from './raid/fx-status.ts'
import { breakthroughText, isBreakthrough } from './realm/vanguard.ts'
import { HAEBI_RUN as C, HAEBI_STICK as STICK, HAEBI_TREE as TREE, HAEBI_ULT as ULT, HAEBI_AWAKEN as AWK, HAEBI_ZOOM as ZOOM, HAEBI_SPEED as SPEED, HAEBI_GIANT as GIANT } from './tune/params.ts'
import { createHaebi, THORN_RULES, runDuration, bossTime, midbossTime, raidRulesForStage, FENCE5_RULES, TOTEM_RULES, BREACH_RULES, KIT_RULES, MAP_RULES, SOLID_RULES, ANCHOR_RULES, PHANTOM_RULES, BUFF_RULES, BREAK_RULES, BUILD_RULES, BUILD2_RULES, CAP_RULES, BOSSCHEST_RULES, BUILDUP_RULES, AWAKECAP_RULES, BOSSDUEL_RULES, BOSSFIX_RULES, BOSSHIT_RULES, WALL_RULES, GAP_RULES, FIRM_RULES, PACE_RULES, bossLootOpen, giantMob, giantHUD, championViewNeeded, stepHaebi, barrageArcher, choose, reroll, POWERS, kitCombos, KITS, xpNeeded, phase, runGold, isCombo, comboOf, comboRank, gaugeRatio, awakenedLook, usesPermanentAwakening, normalizedRaidOpts, castWallSeconds, nodeText, nodeAt, branchName, wakeReady, ultName, ultOpen, runBranches, branchNodes, maxLevel, type Kit, type Power, type Pick, type Chest, type HaebiRun, type RunInput, type StageId } from './raid/haebi.ts'
import { startRecord, recInput, gridInput, recPick, recReroll, recQuit, withdrawRun, sealInput, finishRecord, STEP, type Recorder } from './raid/runlog.ts'
import { runFrame, speedOf, nextSpeed, speedLevel } from './raid/speed.ts'
import { RaidFeel } from './raid/impact.ts'
import { RaidEnding } from './raid/ending.ts'
import { drawEnding } from './raid/ending-view.ts'
import { HAEBI_END as END, MARKET_KEEP as MK } from './tune/params.ts'
import { HAEBI_JACKPOT as JACKPOT, HAEBI_CHAMPION as CHAMP } from './tune/params.ts'
import { HAEBI_CAP_VIEW as CAP_VIEW, HAEBI_BOSS_CHEST as BOSS_CHEST } from './tune/params.ts'
import { ChestShow, chestShowWarmHtml } from './raid/chest-show.ts'
import './raid/chest-show.css'
import './raid/soul-row.css'
import { mountSoulRow, soulSounds, type SoulCue, type SoulSound } from './raid/soul-row.ts'
import { gainSoul, loadSouls, saveSouls, type SoulKind } from './raid/souls.ts'
import { HAESOL_EARTH } from './raid/spear-impact-view.ts'
import { HAESOL_SPEAR_ART } from './raid/skill-cels.ts'
import { CHEST_RULES, jackpotOdds, holdingSpearRewards } from './raid/haebi.ts'
import { whipStyleOf } from './raid/whip-style.ts'
import { t, lang } from './i18n/index.ts'
import { pn, rk, rmsg } from './i18n/raid.ts'
import { warmFx } from './raid/fx-art.ts'
import { playBuyFx, buyArrive } from './raid/shop-juice.ts'
import { putRaidGame, sealLeftovers, sendAllRaids, type RaidGame, type RaidOpts } from './raid/runlog-store.ts'
import { pushRaids } from './net/sync.ts'
import { newCam, followCam, nextLevel, closest, toField, fieldView, clampCenter, bossFrameZoom, cameraBounds } from './raid/camera.ts'
import { fieldBounds } from './raid/wide.ts'
import { loadMeta, saveMeta, buy, refund, refundFee, record, recordJackpots, heroJackpots, shopCost, shopMax, stageOpen, stageName as baseStageName, pickStage, hardOpen, hardCleared, activeShop, toggleOff, SHOP, STAGE_ORDER, type ShopKey, marketStock, rerollCost, rerollMarket, buyGood, returnGood, packBonus, type GoodKey } from './raid/meta.ts'
import { HAEBI_GOODS as GD } from './tune/params.ts'
import { drawField, imagePaths, setHeroArt, heroArtFiles, heroHdFiles, heroCompanionFiles, heroReactionFiles, heroDashFiles, heroSkillFiles, heroCastSkillFiles, setCastSkill, warmHeroSprites, heroFallCells, heroDrawHeight } from './raid/haebi-view.ts'
import { loadCast } from './duel/cast-motion.ts'
import { fallTime, koSkippable, koTargetZoom, koZoom } from './raid/ko.ts'
import { isRepresentativeFall } from './raid/representative-reaction.ts'
import { HAEBI_KO as KO } from './tune/params.ts'
import { powerIcon, installPowerHints, comboIcon, rankMark, treeInfo, BRANCH_COLOR } from './raid/power-ui.ts'
import { KIT_BY_SPRITE } from './raid/kit-table.ts'
import { cutBandHtml, cutHeroPath, ensureCutinBandCss, type CutBg } from './ui/cutin-band.ts'
import { hitPortrait, hitStrength, hitArtKey, hitKeyPath, warmHitArt } from './ui/hit-portrait.ts'
import { raidSound } from './raid/sound.ts'
import { flyPick, pickFrom } from './raid/pick-fly.ts'
import { swayCards } from './ui/fx/sway.ts'
import { HERO_BUST } from './realm/data/hero-bust.ts'
import { DEFAULT_HERO, DEMON_STAGE, SEAL_STAGE, loadRoster, stampDemons, type RosterHero } from './raid/link.ts'
import { TRUE_WAKE } from './realm/data/awaken2.ts'
import { DLC } from './realm/dlc.ts'
import { legacyAwakeningOpen } from './realm/trial-rules.ts'
import { AWAKENING_KEY, freezePalisadeAwakening, startSoulEra, awakenWithSouls, readAwakeningProfile, readHeroAwakening, setHeroAwakeningAppearance } from './ui/realm/awakening-store.ts'
import { hringCss, mountRing, ringFaces, ringHtml, type RingHandle, type RingHero, type RingOpts } from './ui/realm/hero-ring.ts'
import { awakeningPersonAllowed } from './realm/awakening.ts'
import { personOf } from './realm/person.ts'
import { genArtOf } from './realm/data/art.ts'
import { P } from './tune/params.ts'
import './raid/combat.css'
import './raid/awakening-cutin.css'
import './raid/giant-hud.css'
import { RaidGiantHud } from './raid/giant-hud.ts'
import { prewarmImugiArt } from './raid/imugi-art.ts'
import { prewarmTigerArt } from './raid/tiger-art.ts'
import { tigerVisualBounds } from './raid/tiger-view.ts'
import { prewarmBulgasariArt } from './raid/bulgasari-art.ts'
import { bulgasariVisualBounds } from './raid/bulgasari-view.ts'
import { prewarmGumihoArt } from './raid/gumiho-art.ts'
import { gumihoVisualBounds } from './raid/gumiho-view.ts'
import { prewarmShamanArt } from './raid/shaman-art.ts'
import { shamanVisualBounds } from './raid/shaman-view.ts'
import { GIANT_NAMES, giantEntrySeconds } from './raid/giant.ts'
import { RaidAwakeningCutin } from './raid/awakening-cutin.ts'
import { prewarmAwakeUlt } from './raid/awake-ult-art.ts'
import { HAEBI_AWAKEN_ULT as AC } from './tune/params.ts'
import './raid/pause.css'
import {basicFile} from './raid/basic-motion.ts'
import {isRepresentative} from './raid/signature-moves.ts'
import { raidShortcut, keyHints } from './raid/keyboard.ts'
import './raid/keyboard.css'
import './raid/card-skins.css'
import './raid/skill-tree-view.css'
import './raid/levelup.css'   // 레벨업 카드 고르기 재질·크기·등장·고름 (12-01 · 맨 뒤에 읽혀 앞의 규칙을 덮는다)
import { nodeOpen, kitPowers } from './raid/haebi.ts'
import { warmDom, type WarmLayer } from './raid/warm-dom.ts'
import { HAEBI_WARM as WARM } from './tune/params.ts'
import { skillTreeHtml, drawTreeLinks, flashTreeParents, highlightTreePath } from './raid/skill-tree-view.ts'
import { guardMedia } from './ui/media-guard.ts'
import { watchMarks } from './ui/marks.ts'
import { haptics } from './ui/haptics.ts'
/** 금은 글자 대신 동전 그림 (형 11-19 「금도 아이콘으로 해야겠음 텍스트 말고」) */
const COIN = `<img class="coin" src="${import.meta.env.BASE_URL}realm/raid/coins.png" alt="${t('raid.m.gold')}" draggable="false">`
guardMedia() // 그림 길게 누름 메뉴·끌기 막기 (11-19)
watchMarks(document.body, `${import.meta.env.BASE_URL}realm/`) // 글 속 이모지를 게임 표식 그림으로 (12-27)

const root = document.querySelector<HTMLDivElement>('#raid')!
root.addEventListener('dragstart', event => { if (event.target instanceof HTMLImageElement) event.preventDefault() })
const query = new URLSearchParams(location.search)
const vanguardToken = window.parent !== window ? query.get('vanguard') : null
const trialToken = window.parent !== window ? new URLSearchParams(location.search).get('trial') : null
/** 판: 본편 선봉 · 본편 각성 시련(짧고 쉬움) · 독립 열전(스테이지·상점·휘장 · 형 11-16 「따로 떼기」) */
const mode = query.has('vanguard') ? 'vanguard' : trialToken ? 'trial' : 'stage'
/**
 * 본편 장수 판에서 연 열전 (app.ts openRaidStage) — 장수마다 본편 한 달에 한 번이라 (형 11-19) 이 틀에서는 한 판만 싸운다:
 * 출전하면 본편에 알리고(그 달은 쓴 것) · 끝나면 「본편으로」만 · 장수 바꾸기도 숨긴다. 주소로 따로 연 열전(본편 틀 밖)은 그대로 연습판이다
 */
const campaignToken = window.parent !== window && mode === 'stage' ? query.get('campaign') : null
/** 본편에 열전 결과를 알렸나 (한 판에 한 번 · showOverlay) */
let campaignReported = false
let campaignSummary: { summary: string; changes: string[]; gains: { icon: string; n: number; label: string }[] } | null = null
/** 본편에서 연 판 (열전 · 각성 시련 · 선봉) — 결과 화면에 「다시 출전」이 없다 */
const jinwiTale = campaignToken !== null && query.get('tale') === 'jinwi'
const fromCampaign = campaignToken !== null || trialToken !== null || vanguardToken !== null
let campaignBegun = false
/**
 * 열전에 서는 장수 — 본편(app.ts)이 주소로 넘긴다. 없으면 해비 (형 11-15: 각성 시련을 모든 장수로).
 * 겉모습만 정하는 값이라 주소를 믿는다: 보상은 본편이 제 쪽 기록(토큰·장수 id)으로만 준다.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const sprite = query.get('sprite') ?? 'haebi'
const askedKit = query.get('kit') as Kit | null
const kit: Kit = askedKit && askedKit in KITS ? askedKit : KIT_BY_SPRITE[sprite] ?? 'sword'
const HAEBI: RosterHero = { id: DEFAULT_HERO, name: '해비', home: '미추홀의 장수', bust: 'w-95-michuhol-haebi', sprite: 'haebi', awake: 'aw1-haebi', kit: 'axe', video: true }
const HAESOL: RosterHero = { id: 'us-ruler', name: '해솔', home: '읍차', bust: HERO_BUST['us-ruler']!, sprite: 'haesol', awake: 'aw1-haesol', kit: 'spear', video: true }
const rosterHero = loadRoster().find(h => h.sprite === sprite && (!query.has('hero') || h.id === query.get('hero')))
const entryHero = rosterHero ?? (sprite === HAESOL.sprite ? HAESOL : sprite === HAEBI.sprite ? HAEBI : undefined)
const heroName = pn(query.get('name') ?? entryHero?.name ?? HAEBI.name)
const HERO = { name: esc(heroName), bust: query.get('bust') ?? entryHero?.bust ?? HAEBI.bust, home: esc(query.get('home') ?? entryHero?.home ?? HAEBI.home),
  awake: query.get('awake') ?? entryHero?.awake, video: query.has('bust') ? query.get('video') === '1' : entryHero?.video ?? true }
/** 「백제의 장수」 — 영어 화면이면 Hero of Baekje (본편이 넘긴 글 · raid/link.ts 명부) */
function homeL(s: string): string {
  if (lang() !== 'en') return s
  const m = /^(.+)의 장수$/.exec(s)
  return m === null ? pn(s) : m[1] === '떠돌이' ? t('raid.m.wander') : t('raid.m.home', { f: pn(m[1]!) })
}
/** 묶음 이름·무기·비기 — 영어 화면이면 영어 (판 규칙의 KITS 는 그대로 · i18n/raid.ts) */
const fan = usesFan(sprite, kit)
const fanLabel = lang() === 'en'
  ? { title: 'Wind Fan', weapon: 'Fan', skill: 'Whirlwind', basic: 'Fan Gust', upgrade: 'Stronger Gust', basicDesc: 'Gusts strike nearby enemies and grow wider while standing still.', upgradeDesc: 'Fan gusts deal more damage.' }
  : { title: '바람을 부르는 부채', weapon: '부채', skill: '돌풍', basic: '부채 바람', upgrade: '바람 다스리기', basicDesc: '주변의 적을 바람으로 치고, 한곳에 머무르면 바람이 더 넓게 퍼집니다.', upgradeDesc: '부채 바람의 피해가 커집니다.' }
const K = { ...KITS[kit], ...(fan ? fanLabel : { title: rk(KITS[kit].title), weapon: rk(KITS[kit].weapon), skill: rk(KITS[kit].skill) }) }, weapon = K.weapon
/** 칸 이름·설명 · 비기 이름 — 그릴 때만 옮긴다 */
const ntext = (p: Power) => {
  if (fan && p === 'bell') return { name: fanLabel.basic, desc: fanLabel.basicDesc }
  if (fan && p === 'hone') return { name: fanLabel.upgrade, desc: fanLabel.upgradeDesc }
  const x = nodeText(kit, p)
  return { name: rk(x.name), desc: rmsg(x.desc) }
}
const ultL = (tru: boolean) => fan ? fanLabel.skill : rmsg(ultName(kit, tru))
/** 본편 장수 id — 열전 깸을 장수마다 적는다 (본편 진각성 자격 · raid/link.ts) */
const heroId = query.get('hero') ?? entryHero?.id ?? DEFAULT_HERO
/** 목소리 결 — 본편이 넘기면 그대로, 아니면 초상 이름의 앞 글자(w·l = 여인) */
const sound = raidSound((query.get('sex') ?? (/^[wl]-/.test(HERO.bust) ? 'f' : 'm')) === 'f', kit, () => DLC.trueWake && TRUE_WAKE.has(heroId) && (meta.heroes[heroId] ?? []).includes(SEAL_STAGE), fan)   // 진각성(DLC)한 장수면 「진」 비기가 진각성 계단 소리·진동
// 손가락이 닿자마자 소리 파일을 풀기 시작한다 — 채비 화면의 첫 손길 소리가 덜 늦게 (누른 뒤 unlock 이 한 번 더 깨운다)
addEventListener('pointerdown', () => sound.unlock(), { once: true, capture: true, passive: true })
setHeroArt(sprite, HERO.awake)
/** 판 밖 기록 (금·상점·휘장) — 독립 열전만 쓴다 */
const meta = loadMeta()
/** 영구 자격·모습은 출전 경계에서만 읽는다. 판과 재생은 이 snapshot만 쓴다. */
stampDemons()
freezePalisadeAwakening(localStorage)   // 12-08 각성 문을 바꾸기 전에 목책으로 각성한 장수를 박아 둔다
startSoulEra(localStorage)   // 12-15 혼 셋 각성 — 옛 각성은 박아 두고, 반쯤 깬 장수는 깬 만큼 혼을 끼운 채로
let awakening = readHeroAwakening(localStorage, heroId)
const trialEntryClosed = () => mode === 'trial' && !legacyAwakeningOpen()
const mastery = (['forest', 'ford', 'palisade'] as const).every(id => (meta.heroes[heroId] ?? []).includes(id))
/** 골라 두는 스테이지 — 열렸고 아직 못 깬 첫 스테이지 · 목책의 벽 앞이면 여울 (meta.pickStage · 각성 v2 가9) */
let stage: Exclude<StageId, 'trial'> = pickStage(meta, kit)
// 본편 지도의 열전 표적에서 왔으면 그 땅에 어울리는 스테이지를 먼저 — 아직 안 열렸으면 늘 고르던 대로 (형 11-22 · realm/raid-bounty.ts)
/** 표적으로 왔으면 그 스테이지로 묶는다 — 출전 화면에서 다른 스테이지를 고르지 않는다 (형 11-23 「본편 지도에 의성 숲 산길로 뜨는데 출전하면 스테이지를 고를 수 있는 게 이상」) */
let stageLocked = false   // 본편 표적 출전: 그 땅의 스테이지 하나만 (11-23 형 「의성 설원 고개로 뜨는데 출전하면 다 고를 수 있다」 · 표적이 그 스테이지를 연다 · 앞 스테이지 깸과 상관없이)
// 12-08 형 「목책이 너무 빨리 나온다」: 표적이라도 아직 안 열린 스테이지(앞 판을 안 깼다)면 늘 고르던 판으로 묶는다
{ const want = query.get('stage'); if (campaignToken && want !== null && (STAGE_ORDER as readonly string[]).includes(want)) { if (stageOpen(meta, want as Exclude<StageId, 'trial'>)) stage = want as Exclude<StageId, 'trial'>; stageLocked = true } }
/** 두목이 오는 때(분) — 수치에서 읽는다: 스테이지 19분(판은 20분30초) · 각성 시련 7분(판은 8분) */
const bossMinute = () => Math.floor(bossTime(mode === 'stage' ? { stage, shortRun: true } : { stage: 'trial' }) / 60)
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
/** createHaebi 에 넘기는 판 옵션 — 판 기록에도 이것 그대로 적는다 (다시 돌리기) */
/** 82-HARD 이번 판이 「험」인가 — 켜 두었고 이 스테이지를 깬 적이 있을 때 (진위 이야기 판은 아님) */
const hardNow = () => mode === 'stage' && !jinwiTale && meta.hardOn && hardOpen(meta, stage)
const runOpts = (): RaidOpts => ({ ...(basicFile(sprite,kit) ? {basicMotion:true as const} : {}), ...(mode === 'stage' && stage === 'forest' ? {shopProgression:true as const} : {}), survivorPace: true, skillMotion: true, ultPace: true, bossFixRules: BOSSFIX_RULES, ...(isRepresentative(sprite,kit) ? { representativeImpact:true as const, extendedPose:true as const, ...((kit==='dagger'||kit==='sword')?{fixedLanding:true as const}:{}) } : {}), ...(kit === 'spear' && sprite === 'haesol' ? { finishSpearCast: true as const, weightedSpear: true as const, spearLaunch: true as const } : {}), ...mode === 'stage' ? { stage, shortRun: true, ...(!jinwiTale ? { pacedGrowth: true as const } : {}), ...(hardNow() ? { hard: true as const } : {}), bonus: jinwiTale ? {} : packBonus(activeShop(meta), mode === 'stage' ? meta.pack : []), ...(jinwiTale ? { jinwiTale: true as const } : {}) } : {}, ...mode === 'trial' ? { awaken: false, simRules: '53B' as const } : { permanentAwake: awakening.permanentAwake, appearanceAwake: awakening.appearanceAwake, simRules: mode === 'stage' ? raidRulesForStage(stage) : '56B' as const }, mastery, kitRules: KIT_RULES, thornRules: THORN_RULES, ...(kit === 'whip' ? { whipStyle: whipStyleOf(sprite) } : {}), ...(mode === 'stage' ? { chestRules: CHEST_RULES, mapRules: MAP_RULES, blockRules: SOLID_RULES, anchorRules: ANCHOR_RULES, phantomRules: PHANTOM_RULES, buffRules: BUFF_RULES, breakRules: BREAK_RULES, buildRules: BUILD_RULES, build2Rules: BUILD2_RULES, capRules: CAP_RULES, bossChestRules: BOSSCHEST_RULES, buildUpRules: BUILDUP_RULES, awakeCapRules: AWAKECAP_RULES, bossDuelRules: BOSSDUEL_RULES, bossHitRules: BOSSHIT_RULES, wallRules: WALL_RULES, paceRules: PACE_RULES, gapRules: GAP_RULES, firmRules: FIRM_RULES, fenceRules: FENCE5_RULES, totemRules: TOTEM_RULES, breachRules: BREACH_RULES, autoRebuild: true, smoothGiantSteps: true } : {}) })
const newRun = (seed: number, opts: RaidOpts = runOpts()) => { const r = createHaebi(seed, mode, kit, opts); if (r.message.endsWith('첫 조합을 향해')) { r.message = ''; r.messageTime = 0 }  /* 시작 군말 띠는 걷는다 (형 11-16) */ return r }
root.innerHTML = `<div id="layout"><header><div><small>${t('raid.pause.eyebrow')}</small><h1>${HERO.name} <em>${K.title}</em></h1></div><div id="hud"><small id="phase"></small><b id="clock"></b></div><div class="head-actions"><button id="pause" disabled aria-label="${t('raid.pause.aria')}">Ⅱ</button></div></header>
<aside id="character"><div id="portrait-media"><img id="hero-portrait" src="${import.meta.env.BASE_URL}realm/bust-hd/${HERO.bust}.jpg" alt="${t('raid.m.still', { name: HERO.name })}"><video id="hero-video" muted loop playsinline disablepictureinpicture disableremoteplayback preload="none" hidden aria-label="${t('raid.m.video', { name: HERO.name })}"></video><button id="portrait-toggle" type="button" aria-label="${t('raid.portrait.still')}" aria-controls="hero-portrait hero-video" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10a8 8 0 0 0-13.6-5.7L4 7m0-4v4h4M4 14a8 8 0 0 0 13.6 5.7L20 17m0 4v-4h-4"/></svg></button></div><div class="portrait-title"><span>${homeL(HERO.home)}</span><b id="rank-title">${HERO.name}</b></div><div id="reaction">${t('raid.m.say0', { weapon })}</div><div id="combo-badges"></div><i class="frame-knots"></i></aside>
<main><section id="menu"><span class="eyebrow">${jinwiTale ? t('rb.jinwi.title') : t('raid.pause.eyebrow')}</span><h2>${HERO.name}<em>${K.title}</em></h2><p>${mode === 'stage' ? '' : t('raid.m.brief', { m: bossMinute() })}</p><div class="journey">${mode === 'stage' ? '' : `<span><b>01</b> ${t('raid.m.step1')}</span><span><b>02</b> ${t('raid.m.step2')}</span><span><b>03</b> ${t('raid.m.step3')}</span>`}</div><button id="start" class="primary" disabled aria-label="${t('raid.m.loading')}"><i class="load-dots" aria-hidden="true"><b></b><b></b><b></b></i></button><p class="controls">${t('raid.m.keys')}</p><p class="note"></p></section>
<section id="play" hidden><div id="arena"><canvas id="field" width="${C.width}" height="${C.height}" aria-label="${t('raid.hud.field', { name: HERO.name })}"></canvas><div id="combat-hud"><div class="health-line"><b>${HERO.name}</b><span id="buff-row" hidden></span><span id="health">180 / 180</span></div><div class="bar hp"><span class="hp-track"><i id="hp-fill"></i><em id="hp-chunk"></em><b id="hp-ward" hidden></b></span></div><div id="wake-bar" class="grit" aria-label="${t('raid.hud.gritBar')}"><i id="wake-fill"></i></div><div id="loadout" aria-label="${t('raid.hud.loadout')}"></div></div><div id="score"><b id="kills"></b><small>${t('raid.hud.kills')}</small><b id="level"></b></div><div id="xp-bar" class="bar xp" data-max="${CAP_VIEW.max}"><i id="xp-fill"></i></div><div id="announcement" aria-live="polite"></div><div id="streak"></div><footer><button id="wake" class="grit" hidden aria-label="${t('raid.hud.gritKey')}"><b>${t('raid.hud.grit')}</b><small>E</small></button><span id="hint">${t('raid.hud.hint')}</span><button id="dash">${t('raid.hud.dash')}</button><button id="skill" class="primary" data-kit="${kit}">${t('raid.hud.skillKey', { name: K.skill })}</button></footer><div id="stick" hidden aria-hidden="true"><i></i></div><i class="frame-knots"></i></div></section></main></div><div id="power-tooltip" role="tooltip" hidden></div><div id="overlay" hidden></div>`
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const endingMediaHost = document.createElement('div')
root.appendChild(endingMediaHost)
const endingVideo = createEndingVideo(import.meta.env.BASE_URL)
function syncEndingVideo() {
  endingVideo.sync({ host: endingMediaHost, run: live ? run : null, portraitKey: HERO.bust,
    kind: ending.ready ? ending.kind : null, visible: !document.hidden && !$('overlay').hidden, lowGraphics: fieldLowGraphics, awakened: live && awakenedLook(run) })
}

let baseArtReady = false, beginning = false
let startRevision = 0
function cancelBegin() { startRevision++; beginning = false; $<HTMLButtonElement>('start').disabled = !baseArtReady || trialEntryClosed(); if (baseArtReady) $('start').textContent = startLabel() }
const giantHud = new RaidGiantHud($('arena'), GIANT.phaseCuts)
let giantCameraOwner: ReturnType<typeof giantMob> | null = null
let giantZoomRestore: number | null = null
let giantAutoFraming = false
let giantFitZoom: number = GIANT.cameraZoom
function restoreGiantZoom() { giantAutoFraming = false; if (giantZoomRestore !== null) { cam.level = giantZoomRestore; giantZoomRestore = null; paintZoom() } }
const giantResultLine = () => { const g = giantHUD(run); return run.state === 'lost' && g ? `<p>${t('raid.m.bossHp', { n: Math.ceil(100 * Math.max(0, g.hp) / g.max) })}</p>` : '' }
root.insertAdjacentHTML('beforeend', `<div id="rotate-guide" hidden><div><span style="font-size:44px">↻</span><h2>${t('raid.m.rotate')}</h2><p>${t('raid.m.rotateNote')}</p></div></div>`)
/** 비기 컷인 띠의 기운 바탕 — 묶음마다 (fx/skill/bg/<결>.webp) */
const KIT_BG: Record<Kit, CutBg> = { axe: 'earth', bow: 'arrow', spear: 'wind', sword: 'bolt', dagger: 'shadow', magic: 'spirit', sling: 'earth', whip: 'wind' }
ensureCutinBandCss()
$('arena').insertAdjacentHTML('beforeend', '<div id="skill-cutin" hidden aria-hidden="true"></div>')
let cutinUntil = 0
const bigCutin = new RaidAwakeningCutin($('skill-cutin'), import.meta.env.BASE_URL + 'realm/', HERO.bust, K.skill, heroName, KIT_BG[kit], () => fieldLowGraphics)
/**
 * 비기 컷인 · 각성 컷인 — 본편과 같은 띠(ui/cutin-band.ts). 판 안에서 각성해 있으면 1차 각성 윗몸 → 기본 윗몸 → 각성 초상 순.
 * 띠를 새로 그려 넣으니 애니는 매번 처음부터 · 화면을 누르면 걷힌다 (판은 그대로 돈다).
 */
function showSkillCutin(wake = false, tru = false) {
  // 시전(판 시각 cast)이 끝나는 순간 띠가 번쩍이며 걷히기 시작하고 비기가 터진다 — 판이 느려지므로 화면에선 cast ÷ slow 초 (11-17 형: 「컷인 보고 → 데미지 보고」)
  if (wake && usesPermanentAwakening(run)) return
  if (run.cast?.awakened && run.cast.seq !== undefined) {
    skipCutin(); bigCutin.show(run, awakenedLook(run)); cutinUntil = run.t + run.cast.t + AC.exitSeconds; return
  }
  const awake = usesPermanentAwakening(run) ? run.cast?.awakened === true : tru
  const face = awakenedLook(run) ? `../awaken-hd/${HERO.bust}` : HERO.bust, cast = run.cast?.total ?? (wake ? AWK.cast : tru ? ULT.trueCast : ULT.cast), hit = run.cast ? castWallSeconds(run.cast) * 1000 : cast / ULT.slow * 1000
  const cut = $('skill-cutin')
  cut.innerHTML = cutBandHtml({ art: import.meta.env.BASE_URL + 'realm/', bg: KIT_BG[kit], hero: cutHeroPath(face), endMs: hit / .88, hitMs: hit,
    title: wake ? t('raid.cut.grit', { name: HERO.name }) : usesPermanentAwakening(run) ? K.skill : ultL(tru), ...wake ? {} : { sub: HERO.name }, dim: C.skillCutinDim, grand: wake || awake })
  cut.hidden = false; cutinUntil = run.t + cast + C.skillCutinTail
}
/**
 * 첫 레벨업 카드 창 · 첫 비기 컷인을 미리 한 번 그려 둔다 (11-22 · raid/warm-dom.ts) — 처음 뜰 때만 비싼 글꼴·글자 모양·그림 풀기·셰이더를 싸움 밖에서 치른다.
 * 카드는 첫 레벨업에 늘 나오는 셋(보조 · 주 무기 · tempo — haebi.ts offer 의 레벨 1) — 모든 칸을 다 깔면 글꼴 조각이 너무 많이 생겨 뒤 카드 창이 도리어 느려졌다 · 띠는 비기 · 진 비기 · 투지 · 각성 비기 이름으로 (판에서 쓰는 cutBandHtml 그대로)
 */
const cutinWarmBand = (face: string, title: string, grand: boolean, sub?: string) => cutBandHtml({ art: import.meta.env.BASE_URL + 'realm/', bg: KIT_BG[kit], hero: cutHeroPath(face), endMs: WARM.holdMs, hitMs: WARM.holdMs * .88, title, ...sub === undefined ? {} : { sub }, dim: null, grand })
/** 처음 쓰는 비기 띠 (보통 비기) */
const firstCutinLayer = (): WarmLayer => ({ html: cutinWarmBand(HERO.bust, ultL(false), false, HERO.name) })
function cutinWarmLayers(): WarmLayer[] {
  const wakeFace = awakening.permanentAwake ? `../awaken-hd/${HERO.bust}` : HERO.bust
  return [firstCutinLayer(), { html: cutinWarmBand(wakeFace, ultL(true), true, HERO.name) + cutinWarmBand(wakeFace, t('raid.cut.grit', { name: HERO.name }), true) + cutinWarmBand(wakeFace, K.skill, true, HERO.name) }]
}
/** 출전 화면 — 카드 창(화면 전체 · #overlay 와 같은 자리)과 띠(글꼴·셰이더) */
let firstViewsWarm: boolean | null = null
function warmFirstViews() {
  const picks: Pick[] = [K.secondary, K.primary, 'tempo'], o = getComputedStyle($('overlay'))   // 숨은 #overlay 도 꼴은 셈해 둔다 — 같은 여백·막·흐림으로
  warmDom(root, [
    { html: upgradeHtml(undefined, picks, t('raid.lv.rerollFirst', { n: run.rerolls })), style: `display:flex;align-items:center;justify-content:center;overflow:auto;padding:${o.padding};background:${o.backgroundColor};backdrop-filter:${o.backdropFilter}` },
    ...cutinWarmLayers(),
    // 보물 상자 연출 (60-JACKPOT) — 처음 터지는 틀이 끊기지 않게 꼴·그림·칠하기를 미리
    ...(mode === 'stage' ? [{ html: chestShowWarmHtml(import.meta.env.BASE_URL + 'realm/raid/', powerIcon(K.primary, kit), t('raid.chest.push')) }] : []),
  ]).then(ok => { firstViewsWarm = ok })
}
/**
 * 출전하는 그 틀 — 처음 쓸 비기 띠를 판(#arena) 크기로 배치만 한 번 더 (띠 글자 크기는 판 크기를 따라가 출전 화면의 것과 다르다 · 그 크기의 글자 모양만 · 칠하지 않아 싸다).
 * 띠 넷을 다 하면 출전 틀이 100~200ms 더 길어져(4배 느린 CPU) 하나만 · 페이지마다 한 번
 */
let cutinWarm: boolean | null | undefined
function warmCutinInArena() {
  if (cutinWarm !== undefined) return
  cutinWarm = null
  warmDom($('arena'), [firstCutinLayer()], true).then(ok => { cutinWarm = ok })
}
function skipCutin() { bigCutin.clear(); cutinUntil = 0; if (!$('skill-cutin').hidden) { $('skill-cutin').hidden = true; $('skill-cutin').innerHTML = ''; cutinUntil = 0 } }
$('pause').insertAdjacentHTML('beforebegin', `<button id="fullscreen" type="button">${t('raid.full')}</button>`)
const fullscreenButton = $<HTMLButtonElement>('fullscreen')
fullscreenButton.textContent = '⛶'
fullscreenButton.setAttribute('aria-label', t('raid.full'))
bindGameFullscreen(fullscreenButton)
/**
 * 전투판 확대 돋보기 (11-19 형: 「세 번까지 한 단계씩 확대 · 가장 가까이에서는 돋보기 − 로 바뀌고 · 누르면 원래대로」) — 우상단 전체화면 왼쪽.
 * 확대 중엔 카메라가 장수를 따라간다 (raid/camera.ts · 맵 끝에서는 판 밖이 보이지 않게 가장자리에 멈춤) · 판의 셈은 그대로 · 단계는 판 사이에 기억
 */
const ZOOM_KEY = 'hanbal.raid.zoom'
const cam = newCam((() => { try { return Number(localStorage.getItem(ZOOM_KEY) ?? 0) } catch { return 0 } })())
/** 59-WIDE 넓은 맵이면 카메라가 장수를 따라간다 (세계 안 · 안개 문이 다 닫히면 결전장 · 한 장짜리 판은 예전 그대로 = undefined) */
const camBounds = () => cameraBounds(run)
const zoomSvg = (minus: boolean) => `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="13.5" cy="13.5" r="9" fill="#0d1a17aa" stroke="currentColor" stroke-width="3"/><path d="M20.6 20.6 28 28" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/><path d="M9.2 13.5h8.6${minus ? '' : 'M13.5 9.2v8.6'}" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>`
$('fullscreen').insertAdjacentHTML('beforebegin', '<button id="zoom"></button>')
const zoomBtn = $<HTMLButtonElement>('zoom')
zoomBtn.style.setProperty('--pop', ZOOM.pop + 's')
function paintZoom() {
  const minus = closest(cam.level)
  zoomBtn.innerHTML = zoomSvg(minus); zoomBtn.classList.toggle('on', cam.level > 0)
  zoomBtn.setAttribute('aria-pressed', String(cam.level > 0)); zoomBtn.setAttribute('aria-label', t(minus ? 'raid.zoom.out' : 'raid.zoom.in'))
}
function cycleZoom() {
  giantAutoFraming = false
  giantZoomRestore = null // A deliberate zoom choice supersedes the temporary boss framing.
  cam.level = nextLevel(cam.level); paintZoom()
  try { localStorage.setItem(ZOOM_KEY, String(cam.level)) } catch { /* 이번 창만 */ }
  prepareHeroRaster(cam.zoom)
  zoomBtn.classList.remove('pop'); void zoomBtn.offsetWidth; zoomBtn.classList.add('pop')   // 누르면 크게 튀었다 돌아온다 (매번 처음부터)
}
zoomBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleZoom() })
zoomBtn.addEventListener('click', e => { if (e.detail === 0) cycleZoom(); zoomBtn.blur() })   // 키보드로 눌렀을 때만 (손가락·마우스는 pointerdown 에서)
zoomBtn.addEventListener('animationend', () => zoomBtn.classList.remove('pop'))
paintZoom()
/**
 * 판 빠르기 (11-19 형: 「×1 누르면 ×2 · 또 누르면 ×3 · 한 번 더 누르면 ×1」) — 돋보기 왼쪽 · 단축키 X · 단계는 판 사이에 기억.
 * 걸음 크기는 그대로 두고 한 프레임에 더 돌린다 (raid/speed.ts runFrame) · 레벨업 카드·멈춤·결과 창에서는 판이 원래대로 서 있다
 */
const SHORT_CUTIN_KEY = 'hanbal.raid.shortCutin'
/** 자동 선택은 전투 중에도 바꿀 수 있다. 끄면 직접 카드가 눌릴 때까지 기다린다. */
const AUTO_PICK_KEY = 'hanbal.raid.autoPick'
let autoPick = (() => { try { return localStorage.getItem(AUTO_PICK_KEY) === '1' } catch { return false } })()
let offerWait = 0, offerShown = ''

const autoPickButton = document.createElement('button')
autoPickButton.id = 'auto-pick-toggle'
autoPickButton.type = 'button'
autoPickButton.setAttribute('aria-label', t('raid.lv.auto'))
const autoPickLabel = document.createElement('span')
autoPickLabel.textContent = t('raid.lv.auto')
const autoPickState = document.createElement('span')
autoPickState.className = 'auto-pick-state'
autoPickState.setAttribute('aria-hidden', 'true')
autoPickButton.append(autoPickLabel, autoPickState)
const autoPickDock = root.querySelector<HTMLElement>('.head-actions')!
autoPickDock.prepend(autoPickButton)

function showAutoPickState(left?: number): void {
  const state = !autoPick ? t('raid.lv.autoOff') : left === undefined ? t('raid.lv.autoOn') : t('raid.lv.autoLeft', { n: left })
  if (autoPickState.textContent !== state) autoPickState.textContent = state
}

function paintAutoPick(): void {
  autoPickButton.setAttribute('aria-pressed', String(autoPick))
  showAutoPickState(autoPick && autoPickButton.closest('.lv-head') ? Math.ceil(P.raid.autoPickOnSec) : undefined)
}

function toggleAutoPick(): void {
  autoPick = !autoPick
  offerWait = 0
  paintAutoPick()
  try { localStorage.setItem(AUTO_PICK_KEY, autoPick ? '1' : '0') } catch { /* 이번 창만 */ }
}

function placeAutoPick(parent: HTMLElement): void {
  if (autoPickButton.parentElement === parent) return
  parent.prepend(autoPickButton)
  offerWait = 0
  paintAutoPick()
}

autoPickButton.addEventListener('pointerdown', e => {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  toggleAutoPick()
})
autoPickButton.addEventListener('click', e => { if (e.detail === 0) toggleAutoPick() })
paintAutoPick()
let shortCutin = (() => { try { return localStorage.getItem(SHORT_CUTIN_KEY) === '1' } catch { return false } })()
const SPEED_KEY = 'hanbal.raid.speed'
let speed = speedLevel((() => { try { return localStorage.getItem(SPEED_KEY) } catch { return 0 } })())
zoomBtn.insertAdjacentHTML('beforebegin', '<button id="speed"></button>')
const speedBtn = $<HTMLButtonElement>('speed')
speedBtn.style.setProperty('--pop', SPEED.pop + 's')
function paintSpeed() {
  const x = speedOf(speed)
  speedBtn.textContent = `×${x}`; speedBtn.classList.toggle('on', x > 1)
  speedBtn.setAttribute('aria-pressed', String(x > 1)); speedBtn.setAttribute('aria-label', t('raid.speed', { x }))
}
function cycleSpeed() {
  speed = nextSpeed(speed); paintSpeed()
  try { localStorage.setItem(SPEED_KEY, String(speed)) } catch { /* 이번 창만 */ }
  speedBtn.classList.remove('pop'); void speedBtn.offsetWidth; speedBtn.classList.add('pop')   // 누르면 크게 튀었다 돌아온다 (매번 처음부터)
}
speedBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleSpeed() })
speedBtn.addEventListener('click', e => { if (e.detail === 0) cycleSpeed(); speedBtn.blur() })   // 키보드로 눌렀을 때만
speedBtn.addEventListener('animationend', () => speedBtn.classList.remove('pop'))
paintSpeed()
if (campaignToken) root.querySelector('header small')!.textContent = t('raid.m.tale', { name: HERO.name })
if (trialToken) {
  document.body.classList.add('campaign-trial')
  root.querySelector('header small')!.textContent = t('raid.m.trial', { name: HERO.name })
  $('menu').querySelector('.note')!.textContent = t('raid.m.trialNote', { name: HERO.name })
}
if (mode === 'vanguard') {
  document.body.classList.add('campaign-vanguard')
  root.querySelector('header small')!.textContent = t('raid.m.van')
  $('menu').querySelector('h2')!.innerHTML = `${t(awakening.permanentAwake ? 'raid.m.vanAwake' : 'raid.m.vanLead')}<br><em>${t('raid.m.vanOpen')}</em>`
  $('menu').querySelector('p')!.textContent = (([a, b]) => t('raid.m.vanBrief', { a: a!, b: b! }))(kitCombos(kit).filter(c => c.kit === kit).map(c => rk(c.name)))
  $('menu').querySelector('.journey')!.innerHTML = `<span><b>${t('raid.m.vanN', { n: 1 })}</b> ${t('raid.m.van1')}</span><span><b>${t('raid.m.vanN', { n: 2 })}</b> −8% · +55%</span><span><b>${t('raid.m.vanN', { n: 3 })}</b> −12% · +75%</span>`
  $('menu').querySelector('.note')!.textContent = t('raid.m.vanNote')
}
/**
 * 본편으로 나가는 길 (11-19 형: 「열전에 닫기는 없애도 되지 않을까 · 정지하고 거기까지의 돈 얻는 거 확인하고 끝내야지」) — 본편 틀의 「닫기」는 없다.
 * 판 밖(출전 화면)은 「본편으로」 · 판 중에는 멈춤 → 물러나기 → 결과 → 「본편으로」. 선봉은 본편 쪽 「출전 취소」가 따로 있다 (raid/vanguard-bridge.ts)
 */
const toRealm = window.parent !== window && mode !== 'vanguard' ? `<button id="to-realm">${t('raid.m.back')}</button>` : ''
const leaveToRealm = () => location.replace('about:blank')   // 본편 틀이 about:blank 를 보면 닫는다 (app.ts openFrame)
if (toRealm) $('menu').querySelector('.note')!.insertAdjacentHTML('beforeend', toRealm)
$('menu').addEventListener('click', e => { if ((e.target as Element).closest('#to-realm')) leaveToRealm() })
root.insertAdjacentHTML('beforeend', '<div id="shop" hidden></div>')
// 출정 줄 (12-15 형 · 사례 41-sortie-cases) — 금·보따리·장수 바꾸기 · 상인 얼굴 · 큰 출정 단추를 판 맨 아래 한 줄로 붙박는다
{
  const st = $('start'), bar = document.createElement('div'); bar.className = 'sortie-bar'
  st.before(bar); bar.append($('menu').querySelector('.note')!, st)
  const keys = $('menu').querySelector('.controls'); if (keys) bar.before(keys)
}
const durationLabel = () => runDuration(run) % 60 ? t('raid.m.minSec', { m: Math.floor(runDuration(run) / 60), s: Math.floor(runDuration(run) % 60) }) : t('raid.m.min', { m: runDuration(run) / 60 })
const stageName = (id: StageId) => rk(baseStageName(id))
function startLabel(): string {
  if (trialEntryClosed()) return t('raid.palisade.awake')
  if (mode === 'vanguard') return t('raid.m.go', { name: awakening.permanentAwake ? t('raid.m.awakeName', { name: HERO.name }) : HERO.name, d: t('raid.m.min', { m: 3 }) })
  if (jinwiTale) return t('raid.jinwi.start', { duration: clock(runDuration(run)) })
  if (mode === 'trial') return t('raid.m.goTrial', { name: HERO.name, d: durationLabel() })
  if (stage === 'palisade') return t('raid.palisade.start', { duration: clock(runDuration(run)) })
  return t('raid.m.goStage', { name: stageName(stage), d: durationLabel() })
}
/** 독립 열전 출전 화면: 스테이지 다섯(11-16 설원 고개·불타는 산성 더함 · 앞을 깨면 다음이 열림 · 깨면 휘장) + 금 + 상점 (형 11-16 다이센카식) */
const STAGE_GLYPH: Record<string, string> = { forest: '林', ford: '灘', palisade: '柵', snow: '雪', fortress: '城' }
/** 출전 화면 단계 카드의 바탕 — 그 판의 땅 그림 (12-15 형 「글로만 된 단추」) */
const STAGE_CARD_BG: Record<string, string> = { forest: 'forest.webp', ford: 'ford.webp', palisade: 'ground-palisade.webp' }
function renderStageMenu() {
  renderAwakeningChoice()
  if (trialEntryClosed()) {
    $<HTMLButtonElement>('start').disabled = true
    $('start').textContent = startLabel()
    $('menu').querySelector('p')!.textContent = t('raid.palisade.awakeNote')
    $('menu').querySelector('.note')!.innerHTML = toRealm
  }
  if (mode !== 'stage') return
  const menu = $('menu')
  const rules = raidRulesForStage(stage), giantTitle = rules === '55-IMUGI' ? GIANT_NAMES.imugi : rules === '55-TIGER' ? GIANT_NAMES.tiger : rules === '57-BULGASARI' ? GIANT_NAMES.bulgasari : rules === '55-GUMIHO' ? GIANT_NAMES.gumiho : rules === '55-SHAMAN' ? GIANT_NAMES.shaman : null
  const briefText = jinwiTale ? t('raid.jinwi.brief') : stage === 'palisade' ? t('raid.palisade.brief', { minute: bossMinute() }) : giantTitle ? t('raid.m.briefGiant', { mid: clock(midbossTime(run)), m: bossMinute(), boss: rk(giantTitle) }) : t('raid.m.briefStage', { m: bossMinute() })
  // 12-15 형 「긴 설명 글 벽」 — 보스가 나오는 판은 글 대신 그림 한 줄(두목 얼굴 · 나오는 때 · 받는 것). 긴 글은 눌러 보는 풀이로 (사례: Darkest Dungeon 임무 아이콘 · Into the Breach 폰판 정보 상자)
  const briefP = menu.querySelector('p')!
  briefP.classList.toggle('brief-chips', !jinwiTale && giantTitle !== null)
  if (!jinwiTale && giantTitle !== null) {
    const A = import.meta.env.BASE_URL + 'realm/raid/', boss = rk(giantTitle)
    briefP.title = briefText; briefP.setAttribute('aria-label', briefText)
    briefP.innerHTML = `<span class="bfc"><img src="${A}boss-face-${stage}.webp" alt=""><b>${boss}</b><em>${t('raid.m.chipAt', { m: bossMinute() })}</em></span><span class="bfc"><img src="${A}emblem-${stage}.png" alt="">${t('raid.m.chipEmblem')}</span><span class="bfc"><img src="${A}aw-gem-${stage}.png" alt="">${t('raid.m.chipSoul', { boss })}</span>`
  } else { briefP.removeAttribute('title'); briefP.removeAttribute('aria-label'); briefP.textContent = briefText }
  const pick = menu.querySelector('.journey')!; pick.className = 'journey stage-pick'
  pick.innerHTML = jinwiTale ? '' : STAGE_ORDER.filter(id => !stageLocked || id === stage).map(id => {
    const open = stageOpen(meta, id) || stageLocked, best = meta.best[id]
    return `<button data-stage="${id}" class="${id === stage ? 'on' : ''}" ${open ? '' : `disabled title="${t('raid.m.lockTip')}" data-lock="${t('raid.m.lock')}"`} aria-pressed="${id === stage}"><i class="sp-bg" style="background-image:url(${import.meta.env.BASE_URL}realm/raid/${STAGE_CARD_BG[id]})"></i><img class="sp-boss" src="${import.meta.env.BASE_URL}realm/raid/boss-face-${id}.webp" alt="" draggable="false"><img class="emblem ${meta.cleared[id] ? 'got' : ''}" src="${import.meta.env.BASE_URL}realm/raid/emblem-${id}.png" alt="${STAGE_GLYPH[id]}"><b>${stageName(id)}</b><small>${!open ? t('raid.m.lockShort') : meta.cleared[id] ? t('raid.m.got') : best ? t(best > runDuration(run) ? 'raid.m.prev' : 'raid.m.best', { c: clock(best) }) : t('raid.m.first')}</small>${hardCleared(meta, heroId, id) ? `<i class="hard-star" title="${t('raid.hard.star')}">★</i>` : ''}</button>`
  }).join('')
  // 82-HARD 「험」 켜기 — 스테이지 칸 줄의 빈 두 칸에 (높이를 더 쓰지 않는다 · 깬 스테이지에서만 · 켜 둔 것은 meta 에 남는다)
  const hardOk = !jinwiTale && hardOpen(meta, stage), hardIsOn = hardOk && meta.hardOn
  const hardRow = document.createElement('div'); hardRow.className = 'hard-row'
  if (!jinwiTale) pick.append(hardRow)
  // 난이도 아이콘 둘 (12-15 형 「험 아이콘 줄」 · 사례 Brotato 위험도) — 보통(칼 둘) · 험(해골 + 금 ×1.5). 긴 풀이는 올리면/꾹 누르면
  const IC = import.meta.env.BASE_URL + 'realm/icon/'
  hardRow.innerHTML = `<button class="diff${hardIsOn ? '' : ' on'}" data-hard="0" aria-pressed="${!hardIsOn}" title="${t('raid.hard.normalTip')}"><img src="${IC}war-melee.png" alt="" draggable="false"><b>${t('raid.hard.normal')}</b></button>`
    + `<button class="diff hard${hardIsOn ? ' on' : ''}${hardOk ? '' : ' locked'}" data-hard="1" aria-pressed="${hardIsOn}" ${hardOk ? '' : 'aria-disabled="true"'} title="${hardOk ? t('raid.hard.on') : t('raid.hard.locked')}"><img src="${IC}war-skull.png" alt="" draggable="false"><b>${t('raid.hard.name')}</b><em>${hardOk ? t('raid.hard.chip') : '🔒'}</em></button>`
  hardRow.querySelectorAll<HTMLButtonElement>('.diff').forEach(b => b.onclick = () => {
    const want = b.dataset.hard === '1'
    if (want && !hardOk) { sound.market.no(); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); return }
    sound.market.tap()
    if (meta.hardOn === want) return
    cancelBegin(); meta.hardOn = want; saveMeta(meta); run = newRun(7); if (baseArtReady && !beginning) $<HTMLButtonElement>('start').disabled = trialEntryClosed(); renderStageMenu()
  })
  pick.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach(b => b.onclick = () => { sound.market.tap(); cancelBegin(); stage = b.dataset.stage as typeof stage; run = newRun(7); if (baseArtReady && !beginning) $<HTMLButtonElement>('start').disabled = trialEntryClosed(); renderStageMenu() })
  menu.querySelector('.note')!.innerHTML = jinwiTale ? t('raid.jinwi.note') + toRealm : `<span class="gold-line">${COIN}<b>${meta.gold.toLocaleString()}</b></span>${meta.pack.length ? `<span class="pack-line" title="${t('raid.mk.carry')}" aria-label="${t('raid.mk.carry')} · ${meta.pack.map(goodName).join(', ')}">${meta.pack.map(k => `<img src="${goodArt(k)}" alt="" draggable="false">`).join('')}</span>` : ''}<button id="open-shop" class="shop-face-btn" aria-label="${t('raid.m.shop')}"><img class="shop-face" src="${import.meta.env.BASE_URL}realm/raid/merchant-face.webp" alt="" draggable="false"><span>${t('raid.m.shopShort')}</span></button>${campaignToken ? '' : `<button id="open-heroes">${t('raid.m.swap')}</button>`}${toRealm}`
  if (!jinwiTale) $('open-shop').onclick = () => { cancelBegin(); openShop() }
  if (!campaignToken) $('open-heroes').onclick = () => { sound.market.tap(); cancelBegin(); $('shop').hidden = false; renderHeroes() }
  if (!$<HTMLButtonElement>('start').disabled) $('start').textContent = startLabel()
  renderSoulRow()
  keyHints(root)
}
/** 혼 홈 셋 + 각성 단추 — 출전 단추 오른쪽 (12-15 형 「3개 잡고 1명 각성」) · 각성한 장수·이름 없는 장수·진위 이야기는 없음 */
function renderSoulRow() {
  let host = document.getElementById('soul-host')
  // 혼 홈은 장수 그림 위에 (12-15 형 「장수 그림 위 혼 홈」) — 이름 바로 위
  if (!host) { document.querySelector('#character .portrait-title')!.insertAdjacentHTML('afterbegin', '<div id="soul-host"></div>'); host = $('soul-host') }
  host.hidden = jinwiTale || awakening.permanentAwake || !awakeningPersonAllowed(heroId)
  if (host.hidden) { host.replaceChildren(); return }
  mountSoulRow(host, { art: import.meta.env.BASE_URL + 'realm/', hero: heroId, name: HERO.name, lang: lang() === 'en' ? 'en' : 'ko', kv: localStorage,
    awaken: () => awakenWithSouls(localStorage, heroId), cue: soulCue,
    done: () => { refreshWakeKind(); void bigCutin.prewarm(awakening.appearanceAwake); run = newRun(7); renderStageMenu(); updatePortrait(); updateHud() } })
}
/** 혼 홈의 소리 — 안 되는 손길과 빼기는 장터의 엽전, 끼움과 각성은 본편 소리 표에서 (본편 음소거 · 크기를 따른다 · 무엇을 언제는 soulSounds) */
function soulCue(cue: SoulCue, n: number) {
  if (cue === 'no') { sound.market.no(); return }
  if (cue === 'tap') sound.market.tap()
  if (localStorage.getItem('hanbal.realm.mute') === '1' || query.has('silent')) return
  void import('./ui/realm/sound.ts').then(s => {
    const file = (slot: SoulSound['slot'], from = 0) => import.meta.env.BASE_URL + (from > 0 ? `${s.snd(slot).replace(/#t=.*$/, '')}#t=${from}` : s.snd(slot))
    for (const p of soulSounds(cue, n)) s.playOnce(file(p.slot, p.from), p.vol * s.soundVolume('sfx'), p.rate, p.dur, p.at)
    if (cue !== 'wake') for (const slot of ['dex_new', 'ax_rise', 'ax_flash'] as const) s.warmOnce(file(slot)) // 다음 손길에 늦지 않게
  }).catch(() => undefined)
}
/**
 * 데려갈 장수 — 본편에서 모은 우리 장수만 (본편이 raid/link.ts 에 적어 둔다 · 해비는 늘). 고르면 그 장수의 겉모습으로 열전을 다시 연다.
 * 진각성 그림이 있는 장수는 이 장수로 마지막 스테이지를 깨면 본편에서 진각성할 수 있다 (금빛 「진」 · 깼으면 ✓)
 * 얼굴 링 (ui/realm/hero-ring.ts · 58-B) — 데려갈 장수 · 단련터와 같은 고리. 한 명만 고른다: 고르면 목소리와 공격 한 번 ·
 * 고른 장수를 한 번 더 고르거나(Enter) 아래 「○○로 바꾸기」로 그 장수의 열전을 연다. 지금 장수를 고르면 그대로 닫는다.
 */

const ART = import.meta.env.BASE_URL + 'realm/'
let heroRing: RingHandle | null = null
/** 얼굴 링 모양은 처음 열 때 한 번 (#shop 아래에서만) */
let ringStyled = false
/** 장수 바꾸기 판을 걷는다 — 링도 멈춘다 (상점과 같은 #shop 을 쓴다) */
function closeHeroes() { heroRing?.dispose(); heroRing = null; $('shop').classList.remove('hrgshop'); $('shop').hidden = true }
/** 고른 장수의 목소리 — 본편과 같은 대사 · 소리 끄기 · 크기를 따른다. 대사 셈(voice.ts)과 명부는 이 판을 처음 열 때 따로 받는다 */
let voiceKit: Promise<[typeof import('./ui/realm/voice.ts'), typeof import('./ui/realm/voice-hero.ts'), typeof import('./realm/dex.ts'), typeof import('./ui/realm/sound.ts')]> | null = null
const loadVoiceKit = () => voiceKit ??= Promise.all([import('./ui/realm/voice.ts'), import('./ui/realm/voice-hero.ts'), import('./realm/dex.ts'), import('./ui/realm/sound.ts')])
function heroVoice(id: string) {
  if (localStorage.getItem('hanbal.realm.mute') === '1' || query.has('silent')) return
  void loadVoiceKit().then(([v, vh, d, s]) => {
    if (document.hidden || !v.voiceGate(performance.now())) return
    const body = d.dexCatalog().find(x => x.id === id)?.hero
    const own = vh.heroVoiceDir(id)
    const path = body !== undefined ? v.voicePath(body, 'tap') : own !== null ? `${own}tap-1.ogg` : null
    const gain = s.soundVolume('voice')
    if (path !== null && gain > 0) s.playOnce(import.meta.env.BASE_URL + path, P.realm.voiceVol * gain)
  }).catch(() => undefined)
}
function renderHeroes() {
  heroRing?.dispose(); heroRing = null
  if (!ringStyled) { ringStyled = true; const st = document.createElement('style'); st.textContent = hringCss('#shop'); document.head.appendChild(st) }
  void loadVoiceKit()
  const list = [HAEBI, ...loadRoster().filter(h => h.id !== DEFAULT_HERO)]
  const sealed = (id: string) => (meta.heroes[id] ?? []).includes(SEAL_STAGE)
  // 각성 모습을 켜 둔 장수는 각성 초상 · 각성 전투 띠로 (출전 화면 초상과 같은 셈 · readHeroAwakening)
  const profile = readAwakeningProfile(localStorage)
  const looks = (id: string) => { const e = awakeningPersonAllowed(id) ? profile.people[personOf(id)] : undefined; return e?.unlocked === true && e.appearanceAwake !== false }
  const heroes: RingHero[] = list.map(h => {
    const aw = looks(h.id), tw = DLC.trueWake && TRUE_WAKE.has(h.id), k = KITS[h.kit]
    const won = STAGE_ORDER.filter(s => (meta.heroes[h.id] ?? []).includes(s))
    return {
      id: h.id, name: pn(h.name), nameHtml: esc(pn(h.name)), from: homeL(h.home), lv: null, stats: [],
      ...ringFaces(ART, h.bust, aw),
      sprite: ART + genArtOf(aw && h.awake ? h.awake : h.sprite).file,
      extra: `<b class="rh-kit">${esc(rk(k?.weapon ?? ''))}</b>${k ? `<small class="rh-ult">${esc(rk(k.skill))}</small>` : ''}${tw ? `<i class="tw${sealed(h.id) ? ' ok' : ''}">${t('raid.m.true')}${sealed(h.id) ? ' ✓' : ''}</i>` : ''}${jackpotLine(h.id, 'rh-jp', 'small')}${won.map(s => `<img class="rh-em" src="${ART}raid/emblem-${s}.png" alt="${esc(stageName(s))}" title="${esc(t('raid.m.emblem', { name: stageName(s) }))}">`).join('')}`,
      mark: tw ? t('raid.m.true') + (sealed(h.id) ? ' ✓' : '') : '',
    }
  })
  let pick = heroId
  const choose = (id: string) => {
    const h = list.find(x => x.id === id)
    if (!h || h.id === heroId) { closeHeroes(); return }
    const q = new URLSearchParams({ hero: h.id, name: h.name, home: h.home, bust: h.bust, sprite: h.sprite, kit: h.kit, video: h.video ? '1' : '0' })
    if (h.awake) q.set('awake', h.awake)
    location.replace(`${location.pathname}?${q}`)
  }
  const note = `${t('raid.m.pickNote')} ${DLC.trueWake ? t('raid.m.pickTrue', { name: stageName(SEAL_STAGE) }) : t('raid.m.pickDlc')}`
  const opts: RingOpts = {
    heroes, max: 1, picked: [pick], start: heroId,
    text: { title: t('raid.m.pick'), party: '', prev: t('raid.m.pickPrev'), next: t('raid.m.pickNext'), lv: n => String(n) },
    top: `<div class="rh-top"><h4 class="hrg-title">${t('raid.m.pick')} <small>${t('raid.m.pickN', { n: list.length })}</small></h4><p class="rh-note">${esc(note)}</p></div>`,
    // 한 명만 — 고리를 돌려 앞에 온 장수가 곧 고른 장수(아래 큰 단추 하나로 바꾼다) · 앞 장수를 한 번 더 누르면 바로 바꾼다. 예전엔 앞에 와도 눌러서 골라야 하고 단추를 또 눌러 두 번이었다
    frontPicks: true, onFront: id => { pick = id; paintGo() },
    onToggle: id => { if (id === pick) { choose(id); return [pick] } pick = id; paintGo(); return [pick] },
    onPicked: heroVoice,
  }
  $('shop').classList.remove('stallshop', 'stallup'); $('shop').classList.add('hrgshop')
  $('shop').innerHTML = `<div class="hrgscr">${ringHtml(opts)}<div class="hrg-go"><button id="close-shop">${t('raid.m.close')}</button><button id="hero-go" class="primary" hidden><span></span></button></div></div>`
  const go = $<HTMLButtonElement>('hero-go')
  function paintGo() {
    const h = list.find(x => x.id === pick)
    go.hidden = !h || h.id === heroId
    if (h) go.querySelector('span')!.textContent = t('raid.m.swapTo', { name: pn(h.name) })
  }
  go.onclick = () => choose(pick)
  $('close-shop').onclick = () => { sound.market.tap(); closeHeroes() }
  const host = $('shop').querySelector<HTMLElement>('.hrg')
  if (host) heroRing = mountRing(host, opts)
  keyHints(root)
}
/** 82-HARD 상점에서 「강화 끄고 켜기」를 누른 채인가 (화면만의 상태 · 닫으면 풀린다) */
let shopOffMode = false
/** 상점 갈래 — 장터(판마다 바뀌는 물건) · 강화(영구). 처음 열 때 강화를 다 올렸으면 장터부터 (형 12-15) */
let shopTab: 'market' | 'up' | null = null
const shopTabs = () => `<div class="shop-tabs" role="tablist">${(['market', 'up'] as const).map(k => `<button role="tab" data-tab="${k}" aria-selected="${shopTab === k}" class="${shopTab === k ? 'on' : ''}"><img src="${import.meta.env.BASE_URL}realm/${k === 'market' ? 'icon/settle-market.png' : 'raid/shop-might.png'}" alt="" draggable="false">${t(k === 'market' ? 'raid.mk.tabMarket' : 'raid.mk.tabUp')}</button>`).join('')}</div>`
/** 상점을 연다 — 장터로 들어서면 문 풍경이 울리고(renderMarket) 강화 칸이면 엽전 한 닢 */
function openShop() { renderShop(); $('shop').hidden = false; if (shopTab === 'up') sound.market.tap() }
function bindShopTabs() { $('shop').querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.onclick = () => { const to = b.dataset.tab as 'market' | 'up'; if (to === 'up' || to === shopTab) sound.market.tap(); shopOffMode = false; shopTab = to; renderShop() }) }
const goodName = (k: GoodKey) => t(`raid.good.${k}` as const)
const goodArt = (k: GoodKey) => `${import.meta.env.BASE_URL}realm/relic/${GD.items[k].art}.png`
/**
 * 장터 — 가게 앞에 선 손님 눈높이 (형 12-15 「상점은 상점처럼 · 칠판이 아니라 공간감 · 상인과 인터렉션」).
 * 16:9 가게 그림을 화면 아래에 붙이고, 상인은 계산대 뒤(앞 판이 허리 아래를 가림), 물건 넷은 보자기 위, 값은 계산대 앞에 매단 나무 값표.
 * 물건을 누르면 고른 것이 들리고 상인이 그쪽을 가리키며 설명 상자 · 「사기」. 상인을 누르면 놀리는 얼굴. 모자라면 삐죽 · 사면 두 팔 벌려 웃음.
 * 사례: Slay the Spire 상인(물건을 바닥에 펼쳐 값 붙임 · 상인을 누르면 말) · Hades 카론(사면 반응) · 다키스트 던전 상점(가게 그림 위 물건)
 */
type KeepPose = 'idle' | 'happy' | 'tease' | 'pout' | 'point' | 'cover' | 'like'
const keepSrc = (p: KeepPose) => `${import.meta.env.BASE_URL}realm/raid/merchant-${p}.webp`
const STALL = `${import.meta.env.BASE_URL}realm/raid/stall-`
let keepPose: KeepPose = 'idle', keepTimer = 0, keepLineTimer = 0, keepPokes = 0
let mkPick: GoodKey | null = null
const keepLine = (k: 'greet' | 'cover' | 'like' | 'pick' | 'poor' | 'buy' | 'full' | 'roll' | 'sold', name = '', n = 0): string =>
  t(`raid.keep.${k}${n % (k === 'cover' || k === 'like' ? 4 : k === 'greet' || k === 'buy' || k === 'pick' ? 3 : 2)}` as Parameters<typeof t>[0], { name })
/** 상인의 얼굴과 말 — 잠깐 바꿨다가 기본으로 돌아온다 (말 상자도 걷힌다 · 메모리 「알림은 반드시 걷힌다」) */
function keepSay(pose: KeepPose, line: string, ms = Math.min(MK.lineMax, Math.max(MK.lineMin, MK.lineBase + line.length * MK.linePerChar)), move: 'cheer' | 'flinch' | 'swoon' = 'cheer'): void {
  keepPose = pose
  // 상인이 반응할 때마다 소리 (형 12-24): 안 되는 손길은 낮은 엽전 · 말을 꺼낼 땐 작은 방울 (건드림의 목소리는 sound.keep 이 낸다)
  if (pose === 'pout') sound.market.no(); else if (pose === 'point' || pose === 'tease' || pose === 'happy') sound.market.talk()
  const el = document.querySelector<HTMLImageElement>('#shop .mk-keep'), say = document.querySelector<HTMLElement>('#shop .mk-say')
  if (el) { el.src = keepSrc(pose); el.classList.remove('cheer', 'flinch', 'swoon'); void el.offsetWidth; el.classList.add(move) }
  if (say) { const p = say.querySelector('p'); if (p) p.textContent = line; say.hidden = false; say.classList.toggle('hup', move === 'flinch'); say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop') }
  clearTimeout(keepTimer); clearTimeout(keepLineTimer)
  if (pose !== 'idle') keepTimer = window.setTimeout(() => { keepPose = 'idle'; const e = document.querySelector<HTMLImageElement>('#shop .mk-keep'); if (e) e.src = keepSrc('idle') }, Math.min(ms, MK.holdMs))
  keepLineTimer = window.setTimeout(() => { const e = document.querySelector<HTMLElement>('#shop .mk-say'); if (e) e.hidden = true }, ms)
}
const SPOTS = [44, 58.5, 73, 87.5] // 물건 넷의 가로 자리(가게 그림 폭 %) — 왼쪽 3분의 1 은 상인
function renderMarket() {
  heroRing?.dispose(); heroRing = null; $('shop').classList.remove('hrgshop', 'stallup'); $('shop').classList.add('stallshop')
  const fresh = $('shop').hidden || $('shop').querySelector('.stall:not(.dim)') === null   // 강화 칸의 흐린 가게(.dim)에서 넘어와도 막 들어선 것 — 종과 음악
  const stock = marketStock(meta), sold = meta.market.sold, rc = rerollCost(meta), full = meta.pack.length >= GD.packMax, rollPoor = meta.gold < rc
  if (mkPick !== null && (!stock.includes(mkPick) || sold.includes(mkPick))) mkPick = null
  const wares = stock.map((k, i) => {
    const g = GD.items[k], isSold = sold.includes(k), poor = !isSold && meta.gold < g.cost
    return `<button data-good="${k}" class="ware${isSold ? ' sold' : poor ? ' poor' : ''}${mkPick === k ? ' on' : ''}" style="--x:${SPOTS[i] ?? 50}%" aria-pressed="${mkPick === k}" aria-label="${goodName(k)} · ${isSold ? t('raid.mk.sold') : `${t('raid.m.gold')} ${g.cost}`}"${isSold ? ' disabled' : ''}><img class="wpad" src="${STALL}pad.webp" alt="" draggable="false"><img class="wart" src="${goodArt(k)}" alt="" draggable="false"><span class="wtag"><em>${isSold ? t('raid.mk.sold') : `${COIN}${g.cost.toLocaleString()}`}</em></span></button>`
  }).join('')
  let card = ''
  if (mkPick !== null) {
    const g = GD.items[mkPick], up = SHOP.find(s => s.key === g.key)!, i = stock.indexOf(mkPick), poor = meta.gold < g.cost
    card = `<div class="mk-card2" style="--x:${SPOTS[i] ?? 50}%"><div class="mkc-t"><b>${goodName(mkPick)}</b><small>${rk(up.name)} +${g.add} · ${rmsg(up.desc(g.add))}</small><i>${t('raid.mk.note')}</i></div><button id="mk-buy" class="${poor || full ? 'poor' : ''}"${poor || full ? ' aria-disabled="true"' : ''}>${t('raid.mk.buy')} <em>${COIN}${g.cost.toLocaleString()}${poor ? ` · ${t('raid.m.short')}` : full ? ` · ${t('raid.mk.full')}` : ''}</em></button></div>`
  }
  $('shop').innerHTML = `<div class="stall"><img class="st-bg" src="${STALL}bg.webp" alt="" draggable="false"><button class="mk-keepb" aria-label="${t('raid.keep.name')}"><img class="mk-keep" src="${keepSrc(keepPose)}" alt="" draggable="false"></button><img class="st-fg" src="${STALL}counter.webp" alt="" draggable="false">${wares}${card}<div class="mk-say" hidden><b>${t('raid.keep.name')}</b><p></p></div></div>`
    + `<div class="stall-top">${shopTabs()}<h2 class="stall-gold">${COIN}${meta.gold.toLocaleString()}</h2><button id="mk-roll" class="${rollPoor ? 'poor' : ''}" ${rollPoor ? 'aria-disabled="true"' : ''}><i class="rf-ic" aria-hidden="true">↻</i>${t('raid.mk.reroll')} <em>${COIN}${rc.toLocaleString()}</em></button><button id="close-shop" class="stall-x" aria-label="${t('raid.m.close')}">✕</button></div>`
    + `<div class="stall-foot"><div class="mk-pack"><b>${t('raid.mk.pack', { n: meta.pack.length, max: GD.packMax })}</b>${Array.from({ length: GD.packMax }, (_, i) => { const k = meta.pack[i]; return k ? `<button data-back="${i}" title="${t('raid.mk.packTip')}" aria-label="${goodName(k)} · ${t('raid.mk.packTip')}"><img src="${goodArt(k)}" alt="" draggable="false"></button>` : '<i aria-hidden="true"></i>' }).join('')}</div></div>`
  bindShopTabs()
  const nudge = (b: HTMLElement) => { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge') }
  $('shop').querySelectorAll<HTMLElement>('[data-good], #mk-roll, #mk-buy').forEach(b => b.addEventListener('animationend', e => { if (e.animationName === 'skill-nudge') b.classList.remove('nudge') }))
  $('shop').querySelectorAll<HTMLButtonElement>('[data-good]').forEach(b => b.onclick = () => {
    const k = b.dataset.good as GoodKey
    sound.market.tap()
    if (sold.includes(k)) { keepSay('pout', keepLine('sold')); return }
    mkPick = mkPick === k ? null : k
    renderMarket()
    if (mkPick !== null) keepSay(meta.gold < GD.items[k].cost ? 'pout' : 'point', meta.gold < GD.items[k].cost ? keepLine('poor', goodName(k), meta.runs) : keepLine('pick', goodName(k), stock.indexOf(k) + meta.runs))
  })
  const buy = $('shop').querySelector<HTMLButtonElement>('#mk-buy')
  if (buy && mkPick !== null) buy.onclick = () => {
    const k = mkPick!, oldGold = meta.gold, from = $('shop').querySelector('.stall-gold')!.getBoundingClientRect()
    if (meta.pack.length >= GD.packMax) { nudge(buy); keepSay('pout', keepLine('full')); return }
    if (!buyGood(meta, k)) { nudge(buy); keepSay('pout', keepLine('poor', goodName(k), meta.runs)); return }
    mkPick = null
    saveMeta(meta); run = newRun(7); renderShop(); renderStageMenu()
    keepSay('happy', keepLine('buy', goodName(k), meta.pack.length + meta.runs))
    const to = $('shop').querySelectorAll<HTMLElement>('.mk-pack [data-back]')[meta.pack.length - 1]
    if (to) playBuyFx({ host: $('shop'), from, to, goldEl: $('shop').querySelector('.stall-gold'), oldGold, newGold: meta.gold, coinHtml: COIN, label: goodName(k), level: 1, maxed: false, rise: `${goodName(k)}!` })
    sound.unlock(); sound.buy(buyArrive(1), false)
  }
  // 상인을 건드림 (형 12-15) — 이번 장터에서 산 게 없으면 가슴을 가리며 「흡!」 움찔 · 산 뒤면 발그레 좋아함 · 둘 다 폰 떨림
  $('shop').querySelector<HTMLButtonElement>('.mk-keepb')!.onclick = () => {
    const warm = meta.market.sold.length > 0
    keepPokes++
    keepSay(warm ? 'like' : 'cover', keepLine(warm ? 'like' : 'cover', '', keepPokes), undefined, warm ? 'swoon' : 'flinch')
    sound.unlock(); sound.keep(warm)
    haptics().buzz(warm ? MK.likeBuzz : MK.coverBuzz)
  }
  $('shop').querySelectorAll<HTMLButtonElement>('[data-back]').forEach(b => b.onclick = () => { if (returnGood(meta, Number(b.dataset.back))) { sound.market.tap(); saveMeta(meta); run = newRun(7); renderShop(); renderStageMenu() } })
  $('mk-roll').onclick = () => { if (!rerollMarket(meta)) { nudge($('mk-roll')); keepSay('pout', keepLine('poor', '', meta.runs)); return } mkPick = null; saveMeta(meta); renderShop(); $('shop').querySelector('.stall')?.classList.add('rolled'); keepSay('tease', keepLine('roll', '', meta.market.rolls ?? 0)); sound.unlock(); sound.buy(buyArrive(0), false) }
  $('close-shop').onclick = () => { sound.market.tap(); sound.market.leave(); $('shop').hidden = true; $('shop').classList.remove('stallshop'); mkPick = null; clearTimeout(keepTimer); clearTimeout(keepLineTimer) }
  if (fresh) { sound.market.enter(); keepSay('idle', keepLine('greet', '', meta.runs)) }
  keyHints(root)
}
function renderShop() {
  shopTab ??= SHOP.every(it => meta.shop[it.key] >= shopMax(it.key)) ? 'market' : 'up'
  if (shopTab === 'market') { renderMarket(); return }
  sound.market.leave()
  heroRing?.dispose(); heroRing = null; $('shop').classList.remove('hrgshop', 'stallshop'); $('shop').classList.add('stallup')
  const fee = refundFee(meta), refundPoor = meta.spent > 0 && meta.gold < fee
  $('shop').innerHTML = `<div class="stall dim" aria-hidden="true"><img class="st-bg" src="${STALL}bg.webp" alt="" draggable="false"></div><div class="panel shop">${shopTabs()}<h2>${COIN}${meta.gold.toLocaleString()}</h2><p>${t('raid.m.shopNote')}</p><div class="shop-grid${shopOffMode ? ' offmode' : ''}">${SHOP.map(it => {
    const lv = meta.shop[it.key], max = shopMax(it.key), full = lv >= max, cost = full ? 0 : shopCost(it.key, lv), poor = !full && meta.gold < cost
    const off = meta.off.includes(it.key), tag = lv > 0 ? `<i class="shop-off${off ? '' : ' on'}" aria-hidden="true">${off ? t('raid.shop.offOff') : `${t('raid.shop.offOn')} ✓`}</i>` : ''
    const face = `<img class="rune" src="${import.meta.env.BASE_URL}realm/raid/shop-${it.key}.png" alt="${it.glyph}"><b>${rk(it.name)} <i>${lv}/${max}</i></b><small>${rmsg(it.desc(full ? lv : lv + 1))}</small>`
    // 82-HARD 끄기 고르기 중이면 칸을 누르면 끄고 켠다 (사지 않는다 · 안 산 칸은 못 누른다)
    if (shopOffMode) return `<div class="shop-cell${off ? ' off' : ''}"><button data-buy="${it.key}" ${lv > 0 ? `aria-pressed="${!off}"` : 'aria-disabled="true" class="poor"'}>${face}<em>${lv > 0 ? (off ? t('raid.shop.offOff') : `${t('raid.shop.offOn')} ✓`) : '-'}</em></button>${tag}</div>`
    return `<div class="shop-cell${off ? ' off' : ''}"><button data-buy="${it.key}" class="${full ? 'maxed' : poor ? 'poor' : ''}" ${full || poor ? 'aria-disabled="true"' : ''}>${face}<em>${full ? t('raid.m.maxed') : poor ? `${COIN}${cost} · ${t('raid.m.short')}` : `${COIN}${cost}`}</em></button>${tag}</div>`
  }).join('')}</div><div class="shop-actions"><button id="off-mode" class="${shopOffMode ? 'on' : ''}" aria-pressed="${shopOffMode}" ${Object.values(meta.shop).some(v => v > 0) ? '' : 'disabled'} title="${t('raid.shop.offHint')}">${t('raid.shop.offMode')}${shopOffMode ? ' ✓' : ''}</button><button id="refund" class="${refundPoor ? 'poor' : ''}" ${meta.spent ? '' : 'disabled'} ${refundPoor ? 'aria-disabled="true"' : ''} aria-label="${t('raid.m.reset')} · ${t('raid.m.gold')} ${fee}${refundPoor ? ` · ${t('raid.m.short')}` : ''}"><i class="rf-ic" aria-hidden="true">↺</i>${t('raid.m.reset')} <em>${COIN}${fee.toLocaleString()}${refundPoor ? ` · ${t('raid.m.short')}` : ''}</em></button><button id="close-shop" class="primary">${t('raid.m.close')}</button></div>${refundAsk(fee)}</div>`
  bindShopTabs()
  // 금이 모자란 칸·되돌리기를 누르면 흔들린다 (못 하는 까닭 · 값 옆 「모자람」)
  const nudge = (b: HTMLElement) => { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge') }
  $('shop').querySelectorAll<HTMLButtonElement>('[data-buy]').forEach(b => b.onclick = () => {
    const key = b.dataset.buy as ShopKey, oldGold = meta.gold, from = $('shop').querySelector('.panel.shop h2')!.getBoundingClientRect()
    if (shopOffMode) { if (toggleOff(meta, key)) { sound.market.tap(); saveMeta(meta); run = newRun(7); renderShop(); renderStageMenu() } else { sound.market.no(); nudge(b) } return }
    if (!buy(meta, key)) { sound.market.no(); if (b.classList.contains('poor')) nudge(b); return }
    saveMeta(meta); run = newRun(7); renderShop(); renderStageMenu()
    // 11-23 형 「상점 구매할 때도 제대로 사는 기분」 — 동전이 날아가 박히고 · 칸이 번쩍 · 금 숫자가 줄어든다 · 짤랑 (raid/shop-juice.ts)
    const to = $('shop').querySelector<HTMLElement>(`[data-buy="${key}"]`), level = meta.shop[key], maxed = level >= shopMax(key)
    if (to) playBuyFx({ host: $('shop'), from, to, goldEl: $('shop').querySelector('.panel.shop h2'), oldGold, newGold: meta.gold, coinHtml: COIN, label: rk(SHOP.find(it => it.key === key)?.name ?? ''), level, maxed })
    sound.unlock(); sound.buy(buyArrive(level), maxed)
  })
  // 82-HARD 산 강화 끄기 고르기 — 누른 채면 칸을 눌러 끄고 켠다 (값 없음 · 금·산 단계 그대로)
  $('off-mode').onclick = () => { sound.market.tap(); shopOffMode = !shopOffMode; renderShop() }
  $('shop').querySelectorAll<HTMLElement>('[data-buy], #refund').forEach(b => b.addEventListener('animationend', e => { if (e.animationName === 'skill-nudge') b.classList.remove('nudge') }))
  // 되돌리기 (11-19 형: 「무료로 하지 말고 돈 써서」) — 한 번 묻고(게임 안 상자) 값을 낸다
  $('refund').onclick = () => { if (refundPoor) { sound.market.no(); nudge($('refund')); return } sound.market.tap(); $('refund-ask').hidden = false; $('refund-yes').focus() }
  $('refund-no').onclick = () => { sound.market.tap(); $('refund-ask').hidden = true }
  $('refund-yes').onclick = () => { if (!refund(meta)) { sound.market.no(); $('refund-ask').hidden = true; return } sound.market.tap(); saveMeta(meta); run = newRun(7); renderShop(); renderStageMenu(); $('shop').querySelector('.panel.shop h2')?.classList.add('refunded') }
  $('close-shop').onclick = () => { sound.market.tap(); shopOffMode = false; $('shop').hidden = true }
  keyHints(root)
}
/** 되돌리기를 묻는 상자 (브라우저 confirm 대신 · 그림 셈: 돌려받는 금 + · 내는 값 −) */
function refundAsk(fee: number) {
  return `<div id="refund-ask" class="refund-ask" role="dialog" aria-label="${t('raid.m.reset')}" hidden><div><b><i class="rf-ic" aria-hidden="true">↺</i>${t('raid.m.reset')}</b><p>${t('raid.m.resetAsk', { n: fee.toLocaleString() })}</p><div class="ask-sum"><span class="back">${COIN}<b>+${meta.spent.toLocaleString()}</b></span><span class="pay">${COIN}<b>−${fee.toLocaleString()}</b></span></div><div class="ask-acts"><button id="refund-no">${t('raid.m.resetNo')}</button><button id="refund-yes" class="primary">${t('raid.m.resetYes')}</button></div></div></div>`
}
const canvas = $<HTMLCanvasElement>('field'), ctx = canvas.getContext('2d', { alpha: false })!   // 판은 늘 바탕을 다 칠한다 — 불투명이면 폰이 겹치기를 덜 한다
const images = new Map<string, HTMLImageElement>(), keys = new Set<string>()
canvas.style.aspectRatio = C.width + '/' + C.height
const paintedSkills = heroSkillFiles(kit)
const paintedBasic = basicFile(sprite,kit)
const hdRequested = new Set<string>()
let heroWarmKey = ''
function prepareHeroRaster(zoom: number) {
  const density = zoom * Math.max(canvas.width / C.width, canvas.height / C.height), key = Math.ceil(density * 16) + ''
  if (key !== heroWarmKey) { heroWarmKey = key; warmHeroSprites(images, density) }
  // 덧 띠(gen-X-x.png · 20 칸부터)는 없어도 판이 돈다 — 오면 굽고, 못 받으면 쓰러짐 18 → 19 그대로
  for (const path of [...heroHdFiles(density), ...heroCompanionFiles(), ...heroReactionFiles(), ...heroDashFiles(), ...(paintedBasic ? [paintedBasic] : []), ...paintedSkills, ...heroCastSkillFiles(), ...(paintedSkills.includes(HAESOL_SPEAR_ART) ? [HAESOL_EARTH] : [])]) if (!hdRequested.has(path)) {
    hdRequested.add(path); const img = new Image()
    img.onload = () => { void img.decode().catch(() => {}).then(() => { images.set(path, img); heroWarmKey = ''; prepareHeroRaster(cam.zoom) }) }
    img.onerror = () => {} // Optional HD failure keeps approved base art.
    img.src = import.meta.env.BASE_URL + 'realm/' + path
  }
}
// 12-15 기술 칸: 장수 제 기술 그림(겨루기와 같은 것)이 오면 판 그리기에 등록하고 그림을 받는다 · 못 받으면 예전 인형
for (const who of new Set([sprite, HERO.awake ?? sprite])) void loadCast(who).then(actor => { if (actor) { setCastSkill(actor); prepareHeroRaster(cam.zoom) } })
const fieldResolution = new RaidResolution(), touchScreen = matchMedia('(pointer: coarse)')
let fieldLowGraphics = raidLowGraphics(), fieldAutoResolution = false
let resolutionRun: HaebiRun | null = null
function syncFieldPixels() {
  const r = canvas.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return
  const pref = raidGraphicsPref()
  fieldLowGraphics = raidLowGraphics(pref)
  const automatic = touchScreen.matches && pref === 'auto'
  if (automatic !== fieldAutoResolution) { fieldAutoResolution = automatic; fieldResolution.reset() }
  const p = fieldPixels(r.width, r.height, devicePixelRatio, fieldLowGraphics, fieldResolution.limit)
  if (canvas.width !== p.width || canvas.height !== p.height) { canvas.width = p.width; canvas.height = p.height; heroWarmKey = '' }
  prepareHeroRaster(cam.zoom)
}
new ResizeObserver(syncFieldPixels).observe(canvas)
touchScreen.addEventListener?.('change', syncFieldPixels)
window.addEventListener('storage', e => { if (e.key === 'hanbal.realm.gfx') syncFieldPixels() })
try { const host = window.parent.document.querySelector('.ap'); if (host) new MutationObserver(syncFieldPixels).observe(host, { attributes: true, attributeFilter: ['class'] }) } catch { /* cross-origin host */ }
let run = newRun(7), live = false, paused = false, shown = '', loadoutKey = '', acc = 0, last = 0, raf = 0
/**
 * 판 기록 (11-19 형: 「열전 플레이데이터도 받고 있지?」 · raid/runlog.ts · runlog-store.ts) — 판마다 씨앗·판 옵션·입력 흐름·고른 카드·결과를
 * 기기 칸(hanbal.raid.games)에 남기고, 로그인했으면 본편처럼 서버로 올린다(net/sync.ts pushRaids · 실패해도 판은 그대로).
 * 적는 때: 출전 · 카드를 고를 때 · 탭이 가려질 때 · 끝날 때. 판 가운데 창을 닫으면 다음에 열 때 「떠남」으로 닫는다
 */
let rec: Recorder | null = null
const numQ = (k: string) => { const v = query.get(k); return v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined }
const fromRealm: RaidGame['from'] = (() => {
  const via = campaignToken ? 'campaign' : trialToken ? 'trial' : vanguardToken ? 'vanguard' : null
  if (via === null) return null
  const game = numQ('game'), turn = numQ('turn')
  return { via, ...game !== undefined ? { game } : {}, ...turn !== undefined ? { turn } : {} }
})()
/** 지금 판을 적는 중인가 (개발 검수 재생이 판을 갈아 끼우면 적지 않는다) */
const logging = (): boolean => rec !== null && rec.run === run && rec.g.end === null
const feed = (i: RunInput): RunInput => logging() ? recInput(rec!, i) : gridInput(i)
function saveLog() { if (logging()) putRaidGame(sealInput(rec!)) }
/** 끝을 적고 올린다 — left: 판 가운데 떠남 */
function closeLog(left = false) {
  if (!logging()) return
  const r = rec!
  finishRecord(r, runGold(r.run), new Date().toISOString(), left); putRaidGame(r.g); void sendRaids()
}
let sending = false
async function sendRaids() {
  if (sending) return
  sending = true
  try { await sendAllRaids(pushRaids) } catch (e) { console.warn('[열전 기록] 서버에 못 올렸다 · 다음에 다시:', e) } finally { sending = false }
}
// 열 때: 지난번에 판 가운데 닫힌 판은 「떠남」으로 닫고, 못 올린 판을 올린다
sealLeftovers(new Date().toISOString()); void sendRaids()
/** 회피·비기를 누른 판 시각 (STICK.queue 초 동안 맡아 둔다 · press) */
let dashAt = -9, skillAt = -9, wakeAt = -9
let destination: { x: number; y: number } | null = null
/** 손가락 조이스틱 — 닿은 자리(받침)와 지금 손가락 · 화면 px · 마우스는 예전대로 누른 곳으로 걷기 */
let stick: { id: number; ox: number; oy: number; x: number; y: number } | null = null
let rotationBlocked = false, inspecting = false
const hidePowerHint = installPowerHints($('loadout'), $('power-tooltip'), () => run, held => { inspecting = held; if (held) resetInput() })
swayCards($('overlay'), '.choices [data-up]', { touch: 'pan-y' })   // 레벨업·보물 상자 카드 — 누른 채 끌면 자석처럼 흔들리고 마우스를 올리면 끌린다 (A1 · 판을 다시 그려도 이어받기 · 손가락 위아래는 판 굴리기 그대로)
const heroVideo = $<HTMLVideoElement>('hero-video'), heroPortrait = $<HTMLImageElement>('hero-portrait')
const portraitToggle = $<HTMLButtonElement>('portrait-toggle')
heroVideo.muted = true; heroVideo.volume = 0
let stillPortrait = matchMedia('(prefers-reduced-motion: reduce)').matches, mediaKey = '', videoFailed = false
portraitToggle.onclick = () => { stillPortrait = !stillPortrait; mediaKey = ''; updatePortrait() }
heroVideo.onerror = () => { videoFailed = true; mediaKey = ''; updatePortrait() }
let portraitMotion = false
function showPortraitFrame(): void {
  const showVideo = portraitMotion && !videoFailed && heroVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
  heroVideo.hidden = !showVideo
  heroPortrait.hidden = showVideo
}
heroVideo.addEventListener('loadeddata', showPortraitFrame)
heroVideo.addEventListener('playing', showPortraitFrame)
// 각성 원화는 판 가운데 갑자기 바뀌니 미리 받아 둔다
let awakeVoicePrepared = false
const warmAwake = () => {
  new Image().src = import.meta.env.BASE_URL + 'realm/awaken-hd/' + HERO.bust + '.jpg'; warmHitArt(hitArtUrl(true).url)
  void bigCutin.prewarm(awakening.appearanceAwake)
  void prewarmAwakeUlt(images, kit, path => new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = import.meta.env.BASE_URL + 'realm/' + path }))
  if (!awakeVoicePrepared) {
    awakeVoicePrepared = true
    // 각성 비기 목소리: 장수 전용 「art」 대사는 본편에서 군사에게 내리는 명령(「발톱을 세워라 · 먹잇감을 물어라」)이라 열전 기술에 안 맞는다 (형 11-22 「기합만 못함」) → 열전은 기합 그대로 (raid/sound.ts shout) · 장수별 기합을 녹음하면 여기서 setAwakeningVoice 로 건다
    void sound.setAwakeningVoice(null)
  }
}
// 피격 그림도 미리 (처음 맞을 때부터 그림이 뜨게 · 실린 뒤에야 금을 끈다 · ui/hit-portrait.ts)
const hitArtUrl = (awake: boolean): { key: string | null; url: string | null } => { const key = hitArtKey(awake ? 'awaken' : 'bust', HERO.bust), p = hitKeyPath(key); return { key, url: p === null ? null : import.meta.env.BASE_URL + 'realm/' + p } }
warmHitArt(hitArtUrl(false).url); if (awakening.permanentAwake) warmAwake()
/** 요청된 출전 모습 토글 하나. 힘은 바뀌지 않으며 진행 중 판의 snapshot은 고치지 않는다. */
function renderAwakeningChoice() {
  let choice = document.getElementById('awakening-choice')
  if (!choice) {
    $('start').closest('.sortie-bar')!.insertAdjacentHTML('beforebegin', `<div id="awakening-choice" hidden><button id="awakening-look" role="switch" aria-checked="true">${t('raid.m.look')}</button><small>${t('raid.m.lookNote')}</small><p id="awakening-error" role="status" hidden></p></div>`)
    choice = $('awakening-choice')
    $('awakening-look').onclick = () => {
      if (live) return
      const result = setHeroAwakeningAppearance(localStorage, heroId, !awakening.appearanceAwake)
      $('awakening-error').hidden = result.ok
      $('awakening-error').textContent = result.why ?? ''
      if (!result.ok) return
      refreshWakeKind(); void bigCutin.prewarm(awakening.appearanceAwake); run = newRun(7); renderStageMenu(); updatePortrait(); updateHud()
    }
  }
  choice.hidden = !awakening.permanentAwake || trialEntryClosed()
  $('awakening-look').setAttribute('aria-checked', String(awakening.appearanceAwake))
  $('awakening-look').classList.toggle('on', awakening.appearanceAwake)
}
function refreshWakeKind() {
  const was = awakening.permanentAwake
  awakening = readHeroAwakening(localStorage, heroId)
  if (awakening.permanentAwake && !was) warmAwake()
}
window.addEventListener('storage', e => {
  if (e.key !== null && ![AWAKENING_KEY, 'hanbal.realm.v2', 'hanbal.realm.v2.prev', 'hanbal.raid.roster', 'hanbal.raid.meta', 'hanbal.realm.dex'].includes(e.key)) return
  refreshWakeKind()
  if (!live) { run = newRun(7); renderStageMenu(); updatePortrait(); updateHud() }
})
function updatePortrait() {
  const awake = awakenedLook(run)
  const canToggle = awake && HERO.video && !videoFailed
  const animate = canToggle && !stillPortrait
  const playing = animate && !paused && !run.offers.length && !document.hidden && !inspecting && (!live || run.state === 'playing')
  const key = [awake, animate, playing].join(':'); if (key === mediaKey) return; mediaKey = key
  heroPortrait.src = import.meta.env.BASE_URL + 'realm/' + (awake ? 'awaken-hd' : 'bust-hd') + '/' + HERO.bust + '.jpg'
  heroVideo.poster = heroPortrait.src
  portraitMotion = animate
  showPortraitFrame()
  portraitToggle.hidden = !canToggle
  const label = t(stillPortrait ? 'raid.portrait.video' : 'raid.portrait.still')
  portraitToggle.setAttribute('aria-label', label)
  portraitToggle.title = label
  if (animate && !heroVideo.getAttribute('src')) heroVideo.src = import.meta.env.BASE_URL + 'realm/awaken-loop/' + HERO.bust + '.mp4'
  if (playing) void heroVideo.play().catch(() => { if (mediaKey !== key) return; stillPortrait = true; mediaKey = ''; updatePortrait() }); else heroVideo.pause()
}
function layoutTrial() {
  syncFieldPixels()
  const wasBlocked = rotationBlocked
  rotationBlocked = live && landscapeBlocked()
  $('rotate-guide').hidden = !rotationBlocked
  document.body.classList.toggle('raid-running', live)
  if (rotationBlocked) { resetInput(); last = 0 }
  else { if (wasBlocked) { last = 0; shown = ''; showOverlay() }; schedule() }
}
window.addEventListener('resize', layoutTrial)
onGameRotation(layoutTrial)
let pendingSeed = vanguardToken ? Number(query.get('seed')) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0]!
const notifyVanguardStart = () => { if (vanguardToken) window.parent.postMessage({ type: 'hanbal.haebi.vanguard-start', token: vanguardToken }, location.origin) }
const base = import.meta.env.BASE_URL + 'realm/'
Promise.all([...imagePaths, ...heroArtFiles(), ...(jinwiTale ? ['icon/sol-boat.png'] : [])].map(path => new Promise<void>((resolve, reject) => { const img = new Image(); img.onload = () => { images.set(path, img); resolve() }; img.onerror = reject; img.src = base + path }))).then(async () => { await Promise.all(heroArtFiles().map(p => images.get(p)?.decode().catch(() => {}))); heroWarmKey = ''; prepareHeroRaster(cam.zoom); warmFx(images); baseArtReady = true; $<HTMLButtonElement>('start').disabled = trialEntryClosed(); $('start').textContent = startLabel(); renderStageMenu(); schedule(); setTimeout(warmFirstViews, WARM.afterMs) }).catch(() => { $('start').textContent = t('raid.m.artFail') })
function resetInput() { keys.clear(); destination = null; stickEnd(); dashAt = skillAt = wakeAt = -9; acc = 0 }
async function begin(sameSeed = false) {
  if (beginning || trialEntryClosed()) return
  sound.unlock() // Keep audio activation inside the actual start gesture, before optional asset loading.
  const selected = stage, revision = ++startRevision
  // 거대 보스 판은 그 보스의 부위 그림을 먼저 데운다 (여울 이무기 · 설원 백두 대호 · 목책 돌파 불가사리 · 숲 산길 구미호 · 불타는 산성 불의 무녀 장군)
  const giantArt = mode === 'stage' ? raidRulesForStage(selected) === '55-IMUGI' ? prewarmImugiArt : raidRulesForStage(selected) === '55-TIGER' ? prewarmTigerArt : raidRulesForStage(selected) === '57-BULGASARI' ? prewarmBulgasariArt : raidRulesForStage(selected) === '55-GUMIHO' ? prewarmGumihoArt : raidRulesForStage(selected) === '55-SHAMAN' ? prewarmShamanArt : null : null
  if (giantArt) {
    beginning = true; $<HTMLButtonElement>('start').disabled = true; $('start').textContent = t('raid.m.artLoad')
    const ready = await giantArt(selected, images, base).catch(() => false)
    if (revision !== startRevision) return
    beginning = false
    if (stage !== selected || !$('shop').hidden) { $<HTMLButtonElement>('start').disabled = !baseArtReady || trialEntryClosed(); renderStageMenu(); return }
    if (!ready) { $('start').textContent = t('raid.m.artFail'); return }
    $<HTMLButtonElement>('start').disabled = !baseArtReady || trialEntryClosed()
  }
  refreshWakeKind()
  // 본편에서 연 열전은 한 판만 — 출전하는 그 순간 본편에 알린다 (그 장수의 이번 달 출전 · app.ts markRaid)
  if (campaignToken) { if (campaignBegun) return; campaignBegun = true; window.parent.postMessage({ type: 'hanbal.raid.start', token: campaignToken }, location.origin) }
  if (!sameSeed && !vanguardToken) pendingSeed = crypto.getRandomValues(new Uint32Array(1))[0]!
  closeLog(true)   // 앞 판이 끝을 안 적었으면 (드묾) 「떠남」으로
  const opts = runOpts()
  if (mode === 'stage' && !jinwiTale && meta.pack.length) { meta.pack = []; saveMeta(meta) }   // 보따리는 이 판에 다 쓴다 (opts.bonus 에 이미 들었다)
  sound.stopEnding()
  chestShow.finish(); endingVideo.clear(); hidePowerHint(); notifyVanguardStart(); restoreGiantZoom(); giantCameraOwner = null; giantHud.update(null, 0); run = newRun(pendingSeed, opts); live = true; paused = false; shown = ''; loadoutKey = ''; resetInput(); last = 0
  // 판 기록 — 시작 시각은 화면 쪽 벽시계 · 판 옵션은 createHaebi 에 넘긴 그것 (runlog.ts)
  const now = new Date()
  rec = startRecord(run, { id: `${now.getTime().toString(36)}-${pendingSeed.toString(36)}`, started: now.toISOString(), mode, stage: run.stage, hero: heroId, kit, sprite, seed: pendingSeed, opts: normalizedRaidOpts(run, opts), from: fromRealm })
  saveLog()
  followCam(cam, run.x, run.y, 0, true, undefined, camBounds())   // 새 판은 카메라를 곧바로 장수에게
  skipCutin()
  $('menu').hidden = true; $('play').hidden = false; $('overlay').hidden = true; $<HTMLButtonElement>('pause').disabled = false; document.getElementById('soul-host')?.toggleAttribute('hidden', true); schedule()
  warmCutinInArena()   // 판이 보이는 이 틀에 띠를 판 크기로 미리 (첫 비기 컷인 끊김)
  $<HTMLButtonElement>('start').blur(); window.scrollTo(0, 0)
  layoutTrial()
}
$('start').onclick = () => begin()
function pause() { if (!live || run.state !== 'playing' || run.offers.length || chestShow.active || paused && rotationBlocked) return; paused = !paused; resetInput(); shown = ''; showOverlay(); schedule() }
$('pause').onclick = pause
window.addEventListener('keydown', e => {
  // 상자 연출 중 — 아무 키나 누르면 건너뛴다 (멎어 있으면 「눌러!」) · 브라우저 단축키는 그대로 둔다 · 걷는 키(방향·WASD·Shift)는 싸우던 손이라 삼키기만 한다
  if (chestShow.active) { if (e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Control|Alt|Meta|Tab|CapsLock)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat && !/^(Arrow(Up|Down|Left|Right)|[wasdWASD]|Shift)$/.test(e.key)) { chestShow.skip(); schedule() } return }
  if (oddsBox && !oddsBox.hidden) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeOdds() } return }
  if (raidShortcut(e, root, pause, closeTree)) return
  if (!live) return
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.key === ' ' && e.target === document.body) e.preventDefault()
  if (e.key === 'Escape' && !e.repeat) { if (!treeView.hidden) closeTree(); else pause(); return }
  if (e.key.toLowerCase() === 'z' && !e.repeat) { cycleZoom(); return }   // 확대 단추와 같다
  if (e.key.toLowerCase() === 'x' && !e.repeat) { cycleSpeed(); return }   // 빠르기 단추와 같다
  if (paused || inspecting || run.offers.length || run.state !== 'playing') return
  if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return
  keys.add(e.key.toLowerCase()); if (e.key === 'Shift' && !e.repeat) press('dash'); if (e.key === ' ' && !e.repeat) press('skill'); if (e.key.toLowerCase() === 'e' && !e.repeat) press('wake')
})
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => {
  resetInput()
  // Read-only visual QA can run without stealing focus from the user's other apps.
  const backgroundReview = import.meta.env.DEV && query.has('review') && query.has('background')
  if (!backgroundReview && live && run.state === 'playing') { chestShow.finish(); paused = true; shown = ''; showOverlay() }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { fieldResolution.sample(0, false); chestShow.finish(); heroVideo.pause(); mediaKey = ''; cancelAnimationFrame(raf); raf = 0; resetInput(); if (live && run.state === 'playing') paused = true; shown = ''; showOverlay(); sound.frame(run, live, true); saveLog(); syncEndingVideo() }   // 판이 멈춰도 기록은 그 자리까지 남긴다
  else { last = 0; schedule() }
})
window.addEventListener('pagehide', () => saveLog())
function point(e: PointerEvent) {
  const r = canvas.getBoundingClientRect(), scale = Math.min(r.width / C.width, r.height / C.height)
  // object-fit:contain may letterbox the canvas on short or narrow landscape screens.
  // 확대 중이면 화면 자리를 카메라로 되돌려 판 자리로 (raid/camera.ts toField)
  const at = toField(cam, (e.clientX - r.left - (r.width - C.width * scale) / 2) / scale, (e.clientY - r.top - (r.height - C.height * scale) / 2) / scale)
  const land = fieldBounds(run)   // 59-WIDE 는 지금 설 수 있는 땅까지 (한 장짜리 판은 판 안)
  destination = { x: Math.max(land.left, Math.min(land.right, at.x)), y: Math.max(land.top, Math.min(land.bottom, at.y)) }
}
const stickEl = $('stick'), knobEl = stickEl.querySelector('i')!
document.body.append(stickEl)   // 화면 기준으로 띄운다 (초상 판에서도 · #stick 은 position:fixed)
function stickShow() {
  if (!stick) { stickEl.hidden = true; return }
  stickEl.hidden = false; stickEl.style.left = `${stick.ox}px`; stickEl.style.top = `${stick.oy}px`
  knobEl.style.transform = `translate(${stick.x - stick.ox}px, ${stick.y - stick.oy}px)`
}
function stickMove(e: PointerEvent) {
  if (!stick) return
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy
  const len = Math.hypot(dx, dy)
  // 끝을 넘겨 끌면 받침이 손가락을 따라온다 — 방향을 바꿀 때 손을 떼지 않아도 된다
  if (len > STICK.radius) { const over = (len - STICK.radius) * STICK.follow; stick.ox += dx / len * over; stick.oy += dy / len * over; dx = e.clientX - stick.ox; dy = e.clientY - stick.oy }
  const l2 = Math.hypot(dx, dy), k = l2 > STICK.radius ? STICK.radius / l2 : 1
  stick.x = stick.ox + dx * k; stick.y = stick.oy + dy * k
  stickShow()
}
function stickEnd() { stick = null; const el = document.getElementById('stick'); if (el) el.hidden = true }  // resetInput 이 위에서 먼저 불려도 되게 (stickEl 선언 전)
/** 조이스틱 방향 (-1~1 · 끝까지 밀면 길이 1, 덜 밀면 천천히) */
function stickDir(): { x: number; y: number } | null {
  if (!stick) return null
  const dx = stick.x - stick.ox, dy = stick.y - stick.oy, len = Math.hypot(dx, dy)
  if (len < STICK.dead) return null
  return { x: dx / STICK.radius, y: dy / STICK.radius }
}
/** 조이스틱을 띄울 수 있는 곳 — 전장 캔버스와 왼쪽 초상 판(영상·원화 · 11-17 형: 「왼쪽 캐릭터 부분을 눌러도 조이스틱」) · 단추는 빼고 */
function stickStart(el: HTMLElement, e: PointerEvent) {
  if (!live || paused || inspecting || run.offers.length || run.state !== 'playing') return
  if ((e.target as Element).closest('button')) return
  (document.activeElement as HTMLElement)?.blur(); el.setPointerCapture(e.pointerId)
  if (e.pointerType === 'mouse') { if (el === canvas) point(e); return }
  e.preventDefault()
  if (stick) return
  destination = null; stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; stickShow()
}
for (const el of [canvas, $('character')]) {
  el.addEventListener('pointerdown', e => { if (el === canvas && !bigCutin.active) skipCutin(); stickStart(el, e) })
  el.addEventListener('pointermove', e => { if (!el.hasPointerCapture(e.pointerId)) return; if (stick && e.pointerId === stick.id) stickMove(e); else if (e.pointerType === 'mouse' && el === canvas) point(e) })
  el.addEventListener('pointerup', e => { if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); if (stick && e.pointerId === stick.id) stickEnd() })
  el.addEventListener('pointercancel', e => { destination = null; if (stick && e.pointerId === stick.id) stickEnd() })
}
/**
 * 회피·비기 단추 (11-17 형: 「회피나 기술도 잘 안 눌렸음」) — 누르는 순간(pointerdown) · 다른 손가락이 조이스틱을 잡고 있어도 ·
 * 재사용이 STICK.queue 초 안에 풀리면 그때 나간다(누름을 잠깐 맡아 둠) · 재사용 중에도 disabled 를 걸지 않는다(걸면 눌림 자체가 사라짐).
 */
/** 잠긴 비기 단추를 눌렀다 — 자물쇠가 흔들린다 (글 없이 · 못 하는 까닭) */
function lockedNudge() { const b = $('skill'); b.classList.remove('nudge-lock'); void b.offsetWidth; b.classList.add('nudge-lock') }
$('skill').addEventListener('animationend', e => { if (e.animationName === 'skill-nudge') $('skill').classList.remove('nudge-lock') })
/**
 * 비기 열림 (11-19 형: 「시작은 평타만」) — 판은 평타만으로 시작하고 첫 레벨업(ULT.unlockLevel)에서 열린다.
 * 꺼진(자물쇠) 단추가 그 자리에서 금빛으로 크게 터지며 켜진다 · 설명 글 없음 · 새 판을 받을 때는 터뜨리지 않는다.
 */
let ultSeen: HaebiRun | null = null, ultWas = false, ultFlashUntil = 0
function watchUltOpen() {
  const open = ultOpen(run)
  if (ultSeen !== run) { ultSeen = run; ultWas = open; ultFlashUntil = 0 }
  if (open && !ultWas && live) { ultFlashUntil = performance.now() + ULT.unlockFlash * 1000; $('skill').style.setProperty('--unlock-s', ULT.unlockFlash + 's') }
  ultWas = open
  setFlag('skill', 'locked', !open); setFlag('skill', 'unlock', performance.now() < ultFlashUntil)
}
function press(kind: 'dash' | 'skill' | 'wake') {
  if (!live || paused || inspecting || run.offers.length || run.state !== 'playing') return
  // 시전 중에 누른 비기·각성은 시전이 끝난 뒤까지 맡아 둔다 (각성 컷인 뒤에 비기 컷인 · 겹치지 않게)
  const at = run.t + (run.cast ? run.cast.t : 0)
  if (kind === 'skill' && !ultOpen(run)) { lockedNudge(); return }   // 아직 잠긴 비기 · 누르면 자물쇠가 흔들린다 (못 하는 까닭 · 첫 레벨업에서 열림)
  if (kind === 'dash') dashAt = run.t; else if (kind === 'skill') skillAt = at; else wakeAt = at
}
for (const kind of ['dash', 'skill', 'wake'] as const) {
  const b = $(kind)
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); press(kind)
    b.classList.add('pressed'); window.setTimeout(() => b.classList.remove('pressed'), 140)
  })
  b.addEventListener('click', e => { if (e.detail === 0) press(kind); b.blur() })   // 키보드로 단추를 눌렀을 때만 (손가락·마우스는 pointerdown 에서 이미)
}
/** 조합 길 — 글 대신 그림 셈: [능력 그림 ×단계] + [능력 그림 ×단계] = [조합 그림] (형 11-16: 「텍스트로 하지 말고 아이콘3 + 아이콘3 = 아이콘」) · 이미 채운 단계는 밝게 */
const recipe = (c: ReturnType<typeof kitCombos>[number], me?: Power) => {
  const parts = Object.entries(c.needs).map(([key, n]) => { const done = run.ranks[key as Power] >= n; return `<span class="need${done ? ' ok' : ''}${key === me ? ' me' : ''}">${powerIcon(key as Power, kit)}<b>${n}</b></span>` }).join('<i class="op">+</i>')
  const r = comboRank(run, c.id)
  return `<span class="recipe" aria-label="${rk(c.name)}: ${Object.entries(c.needs).map(([key, n]) => `${ntext(key as Power).name} ${n}`).join(' + ')}">${parts}<i class="op">=</i><span class="combo${r ? ' got' : ''}">${comboIcon(c.id)}<small>${rk(c.name)}${r ? ' ' + rankMark(r) : ''}</small></span></span>`
}
/** 자물쇠 그림 (열림 · 잠김) — 카드의 「열리는 칸」과 나무의 잠긴 층이 같은 그림 */
const lockSvg = (open: boolean) => `<svg class="lock-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="${open ? 'M5 7V4.6a3 3 0 0 1 5.8-1.1' : 'M5 7V5a3 3 0 0 1 6 0v2'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="2.6" y="7" width="10.8" height="8" rx="1.6" fill="currentColor"/></svg>`
/**
 * 이 갈래에서 다음에 열리는 칸 (11-19 형: 「다음 층 12점 · 지금 10점」이 뭔 말인지 모르겠다 · 「갈래 끝까지 열림」은 이 기술이 최대로 읽힌다).
 * 이 카드 하나로 문턱에 닿으면 열림 자물쇠 + 열리는 칸 그림 + 이름을 금빛으로 크게 · 아직 멀면 흐린 그림 + 「N번 더」(이 갈래에서 고를 횟수) ·
 * 갈래가 다 열렸으면 아무것도 없다. soon 만 = 조합 셈이 이미 있는 카드는 가까운 것만 (폰 가로에서 넘친다)
 */
function unlockHint(k: Power, _soonOnly: boolean) {
  const next = { ...run, ranks: { ...run.ranks, [k]: run.ranks[k] + 1 } }
  const nodes = kitPowers(kit).filter(p => !nodeOpen(run, p) && nodeOpen(next, p))
  if (!nodes.length) return ''
  const names = nodes.map(p => ntext(p).name).join(' · ')
  return `<i class="unlock now" aria-label="${t('raid.lv.unlock', { names })}">${lockSvg(true)}${nodes.map(p => `<i class="unl-node">${powerIcon(p, kit)}<i>${ntext(p).name}</i></i>`).join('')}</i>`
}
function routeHint(k: Power) {
  // 끝 단계까지 올린 조합은 빼고 (카드가 길어져 폰 가로에서 넘쳤다)
  const recipes = kitCombos(kit).filter(c => k in c.needs && comboRank(run, c.id) < TREE.max).map(c => recipe(c, k)).join('')
  return recipes + unlockHint(k, recipes !== '')
}
/** 기술 단계 칸 — 지금 단계는 채움 · 이번에 오를 한 칸은 금빛 반짝 · 남은 칸은 빈 칸 · 숫자는 작게 (11-19 형: 「+1」로는 이 기술이 몇 단계인지 안 보였다) */
function levelPips(rank: number, max: number, up = 1) {
  const to = Math.min(max, rank + up)
  const cells = Array.from({ length: max }, (_, i) => `<i class="${i < rank ? 'on' : i < to ? 'up' : ''}"></i>`).join('')
  return `<i class="lv-pips" aria-label="${t('raid.lv.pips', { to, max })}">${cells}<i class="lv-num">${rank ? `${rank}→` : ''}<i class="to">${to}</i>/${max}</i></i>`
}
/** 68-BOSSCHEST 보스 전리품 띠 글 — 「보스 전리품 · 두 단계」 (단계 수는 HAEBI_BOSS_CHEST.ranks) */
const lootRibbon = () => t('raid.lv.loot', { n: lang() === 'en' ? BOSS_CHEST.ranks : ['', '한', '두', '세', '네'][BOSS_CHEST.ranks] ?? BOSS_CHEST.ranks })
/** 레벨업 카드 — 세 갈래 공유 껍데기 · 갈래 끝 표식 · 이름 밑 단계 칸 / 조합은 기존 금테 */
function card(k: Pick, free = false) {
  if (!isCombo(k)) {
    const p = POWERS[k], tx = ntext(k), at = nodeAt(kit, k)!, cap = at.branch !== 'd' && at.tier === TREE.tiers.length - 1, color = BRANCH_COLOR[at.branch], rank = run.ranks[k]
    // 68-BOSSCHEST 보스 전리품 칸은 한꺼번에 여러 단계 — 금빛 띠 (조합 카드의 금테 띠와 같은 결)
    const loot = bossLootOpen(run), up = loot ? BOSS_CHEST.ranks : 1
    return `<button data-up="${k}" class="branch-card branch-${at.branch}${cap ? ' cap-card' : ''}${loot ? ' boss-loot-card' : ''}" aria-label="${t('raid.lv.card', { name: tx.name, branch: fan && at.branch === "a" ? fanLabel.weapon : rk(branchName(kit, at.branch)), to: Math.min(p.max, rank + up), max: p.max, desc: tx.desc })}" style="--accent:${cap ? color : p.color};--c:${color}">${loot ? `<i class="ribbon boss-loot">${lootRibbon()}</i>` : cap ? `<i class="ribbon cap">${t('raid.lv.cap')}</i>` : ''}<span class="rune">${powerIcon(k, kit)}</span>${rank ? '' : `<small class="gain new">${t('raid.lv.gain')}</small>`}<b>${tx.name}</b>${levelPips(rank, p.max, up)}<span>${tx.desc}</span><em>${routeHint(k)}</em></button>`
  }
  const c = comboOf(k), r = comboRank(run, k), next = r + 1
  const pips = Array.from({ length: TREE.max }, (_, i) => `<i class="${i < r ? 'on' : i === r ? 'new' : ''}"></i>`).join('')
  const ult = next >= TREE.max ? `<span class="ultup"><img src="${import.meta.env.BASE_URL}realm/raid/power-skill.png" alt="">${t('raid.lv.ultUp', { name: K.skill })}</span>` : ''
  return `<button data-up="${k}" class="combo-card" style="--accent:#f2c45a"><i class="ribbon">${t('raid.lv.combo')}</i><span class="rune">${comboIcon(k)}</span><small class="gain${r ? '' : ' new'}">${r ? '+1' : t('raid.lv.gain')}</small><b>${rk(c.name)}</b><span>${rk(c.desc)}</span><em><span class="pips" aria-label="${t('raid.lv.rank', { n: next })}">${pips}</span>${ult || (free ? '' : recipe(c))}</em></button>`
}
/** 레벨업 창 좌상단의 지금 가진 칸 — 갈래 차례(주 무기 · 보조 · 버팀) · 그림 + 단계 배지 · 갈래 빛 테 · 끝 단계는 금빛 배지 · 연 조합은 금테 */
function haveRow() {
  const tree = branchNodes(kit)
  const slots = runBranches(run).flatMap(b => tree[b].flat().filter(p => run.ranks[p] > 0).map(p => `<i class="have${run.ranks[p] >= POWERS[p].max ? ' max' : ''}" style="--c:${BRANCH_COLOR[b]}" title="${ntext(p).name}">${powerIcon(p, kit)}<b>${run.ranks[p]}</b></i>`))
  const combos = kitCombos(kit).filter(c => run.combos.includes(c.id)).map(c => `<i class="have combo" title="${rk(c.name)}">${comboIcon(c.id)}<b>${rankMark(comboRank(run, c.id))}</b></i>`)
  return `<div class="lv-have" aria-label="${t('raid.lv.have')}">${[...slots, ...combos].join('')}</div>`
}
/** 기술 나무 보기 (레벨업 창 · 멈춤 창의 「나무」) — 판 위에 한 겹 더 · 칸을 누르면 아래 한 줄에 설명 · 바깥이나 닫기를 누르면 닫힘 */
const treeView = document.createElement('div'); treeView.id = 'tree-view'; treeView.hidden = true; treeView.setAttribute('role', 'dialog'); treeView.setAttribute('aria-label', t('raid.lv.tree'))
root.append(treeView)
const treeResize = new ResizeObserver(() => { if (!treeView.hidden) drawTreeLinks(treeView, run) })
function openTree() {
  treeResize.disconnect()
  treeView.innerHTML = `<div class="panel tree-panel"><div class="tree-head"><button class="tree-close primary">${t('raid.tree.back')}</button><h2>${t('raid.tree.head', { weapon })}</h2><small>${t('raid.tree.sub', { lv: run.level, n: Math.max(0, maxLevel(run) - run.level) })}</small></div>${skillTreeHtml(run)}<p class="tree-info" aria-live="polite">${t('raid.tree.info')}</p></div>`
  treeView.hidden = false
  drawTreeLinks(treeView, run)
  treeResize.observe(treeView.querySelector('.tree-board')!)
  keyHints(root)
  treeView.querySelector<HTMLButtonElement>('.tree-close')!.focus()
}
function closeTree() { if (!treeView.hidden) { treeView.hidden = true; treeResize.disconnect() } }   // 판마다 불린다 — 같은 값도 쓰면 속성이 바뀐 셈이 된다 (11-18)
function selectTreeNode(node: HTMLElement) {
  treeView.querySelectorAll('.picked').forEach(x => x.classList.remove('picked')); node.classList.add('picked')
  highlightTreePath(treeView, run, node.dataset.treeId!)
  treeView.querySelector('.tree-info')!.innerHTML = treeInfo(run, node)
}
treeView.onclick = e => {
  const t = e.target as Element, node = t.closest<HTMLElement>('[data-tree-id]')
  if (node) { selectTreeNode(node); flashTreeParents(treeView, node.dataset.treeId!); return }
  if (t === treeView || t.closest('.tree-close')) closeTree()
}
treeView.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return
  const node = (e.target as Element).closest<HTMLElement>('[data-tree-id]')
  if (node && !node.contains(e.relatedTarget as Node | null)) selectTreeNode(node)
})
treeView.addEventListener('focusin', e => { const node = (e.target as Element).closest<HTMLElement>('[data-tree-id]'); if (node) selectTreeNode(node) })
treeView.addEventListener('keydown', e => {
  const node = (e.target as Element).closest<HTMLElement>('.tree-node')
  if (!node || e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault(); e.stopPropagation()
  if (!e.repeat) node.click()
})
const treeButton = '<button id="tree-open" class="tree-btn" aria-label="' + t('raid.lv.treeAria') + '"><img src="' + import.meta.env.BASE_URL + 'realm/raid/power-skill.png" alt="">' + t('raid.lv.tree') + '</button>'
let settledRun: HaebiRun | null = null
function settleRun() {
  if (settledRun === run) return
  settledRun = run; closeLog()
  // 결과 저장 시점은 그대로. 연출 중 탭을 닫아도 보상과 판 기록을 잃지 않는다.
  if (mode === 'stage' && !jinwiTale && rewarded !== run) { rewarded = run; const gold = runGold(run); reward = { gold, ...record(meta, run.stage, gold, run.state === 'won', run.t, heroId, run.hard === true) }; if (run.state === 'won') { const souls = loadSouls(localStorage), got = gainSoul(souls, run.stage); if (got && saveSouls(localStorage, souls)) reward.soul = got }; if (run.jackpots) recordJackpots(meta, heroId, run.jackpots.five, run.jackpots.eight); saveMeta(meta); if (run.state === 'won' && run.stage === DEMON_STAGE) { stampDemons(); refreshWakeKind() } }
}
/** 멈춤 창 머리의 이번 판 줄 (12-15 형 「일시정지 창 더 잘」) — 시간 · Lv · 격파 · 상자 */
const pauseRunLine = () => `<div class="pause-run"><span>${t('raid.m.minSec', { m: Math.floor(run.t / 60), s: Math.floor(run.t % 60) })}</span><span>Lv.${run.level}</span><span>${t('raid.m.kills', { n: run.kills.toLocaleString() })}</span>${mode === 'stage' ? `<span><img src="${import.meta.env.BASE_URL}realm/raid/chest.png" alt="${t('raid.m.chests')}">${run.chestsClaimed ?? 0}</span>` : ''}</div>`
const chestGoldSeen = new WeakMap<HaebiRun, Set<number>>()
function chestBurst(id: number) {
  let seen = chestGoldSeen.get(run)
  if (!seen) chestGoldSeen.set(run, seen = new Set())
  if (seen.has(id)) return ''
  seen.add(id)
  return '<span class="chest-coinburst" aria-hidden="true">' + [[-56,-12],[-35,-26],[-12,-32],[18,-28],[42,-16],[62,0]].map(([x,y]) => `<img src="${import.meta.env.BASE_URL}realm/raid/coins.png" alt="" style="--coin-x:${x}px;--coin-y:${y}px">`).join('') + '</span>'
}
/** 레벨업·보물 상자 카드 창 — 판의 카드 창과 미리 그리기(warmFirstViews)가 같이 쓴다 */
function upgradeHtml(chest: Chest | undefined, offers: readonly Pick[], rerollText: string) {
  // 중간 보스 상자 (60-JACKPOT) — 안 연 조합을 조건 없이 여는 큰 창 (금테) · 다 열었으면 한 단계
  const boss = chest?.boss === true, free = boss && offers.every(k => isCombo(k) && !comboRank(run, k))
  const title = boss ? t('raid.chest.boss.title') : t('raid.lv.chest'), note = boss ? t(bossLootOpen(run) ? 'raid.chest.boss.loot' : free ? 'raid.chest.boss.open' : 'raid.chest.boss.up') : chest ? t('raid.lv.chestLeft', { n: run.chestChoice!.left }) : ''
  return `<div class="panel upgrade${chest ? ' chest-reward' + (chest.large ? ' large' : '') + (boss ? ' boss-chest' : '') : ''}"${chest ? ` data-chest-id="${chest.id}" data-choice-left="${run.chestChoice!.left}"` : ''}><div class="lv-head">${haveRow()}<h2 class="lvup">${chest ? `<img class="chest-open" src="${import.meta.env.BASE_URL}realm/raid/chest-open.png" alt="">${title}<small>${note}</small>${chestBurst(chest.id)}` : t('raid.lv.title')}</h2><div class="lv-actions">${treeButton}</div></div><div class="choices">${offers.map(k => card(k, free)).join('')}</div>${chest ? '' : `<button id="reroll" ${run.rerolls ? '' : 'disabled'}>${rerollText}</button>`}</div>`
}
/** 카드 하나를 아무거나 고른다 — 사람이 누른 것과 같은 길(기록·날아가기·소리) */
function autoChoose(): void {
  const cards = [...$('overlay').querySelectorAll<HTMLButtonElement>('[data-up]')].filter(b => !b.disabled)
  cards[Math.floor(Math.random() * cards.length)]?.click()
}
/** 보상 한 칸 — 그림 · 얻은 수 · 이름 (형 12-24 「보상이 어떻게 되는지 확실해야」) */
const lootTile = (pic: string, n: string, label: string, cls = '') => `<span class="loot${cls ? ' ' + cls : ''}">${pic}<b>${n}</b><small>${label}</small></span>`
/** 이 판의 보상 칸 가운데 이미 들어온 수 · 마지막 칸이 들어오는 때 — 탭을 다녀와 결과 창을 다시 그려도 들어온 칸은 가만히 있는다 */
let lootRun: HaebiRun | null = null, lootShown = 0, lootAt = 0
/** 보상 칸은 한 칸씩 들어온다 (형 12-25 「사람은 한 번에 하나만 본다」) — 들어오는 그 순간마다 엽전 한 닢. 늦게 온 본편 몫도 그 뒤에 이어서 */
function showLoot(): void {
  if (lootRun !== run) { lootRun = run; lootShown = 0; lootAt = 0 }
  const tiles = [...$('overlay').querySelectorAll<HTMLElement>('.result-loot .loot')], now = performance.now()
  for (const el of tiles.slice(lootShown)) {
    lootAt = Math.max(lootAt + END.lootGapMs, now + END.lootFirstMs)
    el.style.setProperty('--loot-wait', `${Math.round(lootAt - now)}ms`)
    el.classList.add('loot-new')
    el.addEventListener('animationstart', () => sound.market.tap(), { once: true })
  }
  lootShown = Math.max(lootShown, tiles.length)
}
function paintCampaignSummary(): void {
  const acts = $('overlay').querySelector('.result.won .result-acts')
  if (acts === null || campaignSummary === null) return
  // 본편이 준 것(곡식 · 철)은 보상 줄에 그림 칸으로 — 한 번만
  const loot = $('overlay').querySelector('.result-loot')
  if (loot !== null && loot.querySelector('.loot.camp') === null) for (const g of campaignSummary.gains) loot.insertAdjacentHTML('beforeend', lootTile(`<img src="${import.meta.env.BASE_URL}realm/icon/${g.icon}.png" alt="">`, `+${Math.round(g.n).toLocaleString()}`, g.label, 'camp'))
  showLoot()
  if ($('overlay').querySelector('.campaign-raid-result') !== null) return
  const section = document.createElement('section')
  section.className = 'campaign-raid-result'
  const summary = document.createElement('p')
  summary.textContent = campaignSummary.summary
  section.append(summary)
  if (campaignSummary.changes.length > 0) {
    const heading = document.createElement('h3')
    heading.textContent = t('rb.news.title')
    const list = document.createElement('ul')
    for (const text of campaignSummary.changes) {
      const item = document.createElement('li')
      item.textContent = text
      list.append(item)
    }
    section.append(heading, list)
  }
  acts.parentElement?.querySelector('.campaign-raid-result')?.remove()
  acts.before(section)
}

function showOverlay() {
  if (run.state !== 'playing') { rotationBlocked = false; $('rotate-guide').hidden = true }
  if (live) {
    ending.observe(run)
    if (ending.kind) settleRun()
    if (ending.active) { shown = ''; $('overlay').hidden = true; closeTree(); placeAutoPick(autoPickDock); return }
  }
  // 상자 연출이 도는 동안은 카드 창·멈춤 창을 띄우지 않는다 (끝나면 뜬다)
  const state = !live ? '' : run.state !== 'playing' ? run.state : chestShow.active ? '' : run.offers.length ? (run.choiceOrigin === 'chest' ? 'chest:' + run.chestChoice?.id : 'upgrade') + ':' + run.offerNonce + ':' + run.offers.join(',') : paused ? 'pause' : ''
  // 세로에서도 성장·나무·철수는 쓸 수 있다. 전투 재개는 회전 뒤에만 허용한다.
  $('rotate-guide').hidden = !rotationBlocked || state === 'pause' || state.startsWith('upgrade:') || state.startsWith('chest:') || chestShow.active
  if (!state) { shown = ''; if (!$('overlay').hidden) $('overlay').hidden = true; closeTree(); placeAutoPick(autoPickDock); return }
  if (state === shown) return
  hidePowerHint(); closeTree()
  shown = state; const overlay = $('overlay'); overlay.hidden = !state; if (!state) return
  resetInput()
  if (state.startsWith('upgrade:') || state.startsWith('chest:')) {
    const chest = run.choiceOrigin === 'chest' ? run.chests?.find(c => c.id === run.chestChoice?.id) : undefined, nonce = run.offerNonce
    overlay.innerHTML = upgradeHtml(chest, run.offers, t('raid.lv.reroll', { n: run.rerolls }))
    placeAutoPick(overlay.querySelector<HTMLElement>('.lv-actions')!)
    // 고르면 그 룬이 판 밖으로 날아가 HUD 의 그 능력 칸에 박히고, 박히는 순간 「고름」 소리 (A1 · raid/pick-fly.ts)
    overlay.querySelectorAll<HTMLButtonElement>('[data-up]').forEach(b => b.onclick = () => { const pick = b.dataset.up as Pick, log = logging(), from = pickFrom(b); if (choose(run, pick, nonce)) { if (log) { recPick(rec!, pick); saveLog() } shown = ''; showOverlay(); updateHud(); flyPick(from, pick, sound.pick) } })
    const openedArt = overlay.querySelector<HTMLImageElement>('.chest-open')
    if (openedArt) openedArt.addEventListener('error', () => { openedArt.src = import.meta.env.BASE_URL + 'realm/raid/chest.png' }, { once: true })
    if (!chest) {
      if (run.level === 1) { $<HTMLButtonElement>('reroll').disabled = true; $('reroll').textContent = t('raid.lv.pickFirst') }
      $('reroll').onclick = () => { const log = logging(); if (reroll(run)) { sound.market.tap(); if (log) recReroll(rec!); shown = ''; showOverlay() } }
    }
    $('tree-open').onclick = openTree
  } else if (state === 'pause') {
    placeAutoPick(autoPickDock)
    const reason = t('raid.pause.rotate')
    overlay.innerHTML = `<div class="panel pause-panel" role="dialog" aria-labelledby="pause-title"><div class="pause-heading"><small>${t('raid.pause.eyebrow')}</small><h2 id="pause-title">${t('raid.pause.title')}</h2>${pauseRunLine()}<p id="pause-note" role="status"${rotationBlocked ? '' : ' hidden'}>${rotationBlocked ? reason : ''}</p></div><div class="pause-actions">${treeButton}${run.jackpots ? `<button id="chest-odds"><img src="${import.meta.env.BASE_URL}realm/raid/chest.png" alt="">${t('raid.chest.odds')}</button>` : ''}<button id="quit" title="${t('raid.pause.quitTip')}">${t('raid.pause.quit')}</button></div><label class="pause-short-cutin"><input id="short-cutin" type="checkbox" ${shortCutin ? 'checked' : ''}>${t('raid.pause.short')}</label><div class="pause-confirm"><button id="resume" class="primary" aria-disabled="${rotationBlocked}" title="${rotationBlocked ? reason : t('raid.pause.resumeTip')}">${t('raid.pause.resume')}</button></div></div>`
    // 터치는 브라우저의 :active 지연을 기다리지 않고 누른 순간 반응한다.
    overlay.querySelectorAll<HTMLButtonElement>('.pause-panel button').forEach(b => {
      const release = () => b.classList.remove('pressed')
      b.addEventListener('pointerdown', () => b.classList.add('pressed'))
      for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) b.addEventListener(event, release)
    })
    $('tree-open').onclick = openTree
    if ($('chest-odds')) $('chest-odds').onclick = openOdds
    $<HTMLInputElement>('short-cutin').onchange = () => { shortCutin = $<HTMLInputElement>('short-cutin').checked; try { localStorage.setItem(SHORT_CUTIN_KEY, shortCutin ? '1' : '0') } catch { /* current window only */ } }
    $('resume').onclick = () => { if (rotationBlocked) { $('pause-note').textContent = reason; return }; paused = false; shown = ''; last = 0; showOverlay() }; $('quit').onclick = menu
    if (vanguardToken) { $('quit').textContent = t('raid.m.vanQuit'); $('quit').onclick = withdraw }
    // 12-15 형 「물러나기 옆에 백기 · 금 받기 글은 빼」 — 받을 금은 글 대신 엽전과 숫자로 (보상은 그대로)
    else if (mode === 'stage') { $('quit').innerHTML = `<img class="pz-ic" src="${import.meta.env.BASE_URL}realm/icon/war-surrender.png" alt="">${t('raid.m.quitGold')}${jinwiTale ? '' : `<span class="pz-gold">${COIN}+${runGold(run).toLocaleString()}</span>`}`; $('quit').onclick = withdraw }
    else if (trialToken) { $('quit').textContent = t('raid.m.quit'); $('quit').onclick = withdraw } // 본편에서 연 시련은 다시 고르는 화면 없이 결과로 (다시 도전은 본편 장수 판에서)
  } else {
    placeAutoPick(autoPickDock)
    // 이겼다 — 결과 판이 뜨는 그 박자에 다다닥 (11-19 형: 「듀오링고처럼 햅틱 막 지랄 나 주면」) · 판마다 한 번 (탭을 다녀와 다시 그려도 또 떨지 않는다)
    // 독립 열전: 판이 끝나면 한 번만 금을 주고 기록한다 (지면 버틴 만큼 · 깨면 휘장 + 깸 금)
    const winTitle = jinwiTale ? t('raid.jinwi.won') : mode !== 'stage' ? t('raid.m.won') : run.stage === 'palisade' ? t('raid.palisade.won') : t('raid.m.wonStage', { name: stageName(run.stage) })
    const elapsed = t('raid.m.minSec', { m: Math.floor(run.t / 60), s: Math.floor(run.t % 60) })
    const battleStats = jinwiTale ? '' : ` · ${t('raid.m.kills', { n: run.kills.toLocaleString() })} · Lv.${run.level}${mode === 'stage' ? ` · ${t('raid.m.elites', { n: run.elites })} <img class="result-chests" src="${import.meta.env.BASE_URL}realm/raid/chest.png" alt="${t('raid.m.chests')}"> ${run.chestsClaimed ?? 0}` : ''}`
    overlay.innerHTML = `<div class="panel result ${run.state}"><h2>${run.state === 'won' ? winTitle : run.hp <= 0 ? t('raid.m.lost') : run.t < runDuration(run) ? t('raid.m.left') : t('raid.m.late')}</h2>${jinwiTale || mode !== 'stage' ? '' : `<div class="result-loot" aria-label="${t('raid.m.loot')}">${lootTile(COIN, `+${reward.gold.toLocaleString()}`, t('raid.m.gold'))}${reward.soul ? lootTile(`<img src="${import.meta.env.BASE_URL}realm/raid/aw-gem-${reward.soul}.png" alt="">`, '+1', t('soul.name', { name: t(`spirit.name.${reward.soul}`) })) : ''}${reward.first ? lootTile(`<img src="${import.meta.env.BASE_URL}realm/raid/emblem-${run.stage}.png" alt="">`, '+1', t('raid.m.lootEmblem')) : ''}</div>`}<p class="result-stats">${elapsed}${battleStats}</p>${jinwiTale ? '' : giantResultLine() + jackpotLine(heroId)}<div class="result-combos"></div>${jinwiTale ? `<p>${t(run.state === 'won' ? 'raid.jinwi.return' : 'raid.jinwi.unfinished')}</p>` : mode === 'stage' ? `<p class="reward">${t('raid.m.have')} ${COIN}${meta.gold.toLocaleString()}${reward.first ? ` · <strong><img class="won-emblem" src="${import.meta.env.BASE_URL}realm/raid/emblem-${run.stage}.png" alt="">${t('raid.m.emblemGot', { name: stageName(run.stage) })}</strong>` : ''}${reward.heroFirst && run.stage === SEAL_STAGE && TRUE_WAKE.has(heroId) ? ` · <strong class="tw-open">${t('raid.m.trueOpen', { name: HERO.name })}</strong>` : ''}</p>` : ''}${mode === 'stage' ? '' : `<p>${t('raid.m.noLoss')}</p>`}${fromCampaign ? `<div class="result-acts">${window.parent !== window ? `<button id="return" class="primary">${t('raid.m.back')}</button>` : ''}</div>` : `<div class="result-acts"><button id="new-run" class="primary">${t('raid.m.again')}</button><div>${mode === 'stage' ? `<button id="to-shop">${t('raid.m.toShop')}</button>` : ''}<button id="quit">${t('raid.m.stages')}</button>${window.parent !== window ? `<button id="return">${t('raid.m.back')}</button>` : ''}</div></div>`}</div>`
    if (vanguardToken) {
      overlay.querySelector('h2')!.textContent = run.breaches === 3 ? t('raid.m.vanWon') : t('raid.m.vanPart', { n: run.breaches })
      overlay.querySelector('.result-combos')!.textContent = isBreakthrough(run.breaches) ? breakthroughText(run.breaches) : ''
    }
    // 본편에서 연 판은 결과 화면에 「다시 출전」·「스테이지 고르기」가 없다 (형 11-19 · 한 달에 한 번) — 「본편으로」만
    if ($('new-run')) $('new-run').onclick = () => begin()
    if ($('quit')) $('quit').onclick = menu
    if ($('to-shop')) $('to-shop').onclick = () => { menu(); openShop() }
    showLoot()
    paintCampaignSummary()
    // 본편은 열전 결과를 받으면 해당 출전의 기록을 갱신한다.
    if (campaignToken && !campaignReported && (run.state === 'won' || run.state === 'lost')) { campaignReported = true; window.parent.postMessage({ type: 'hanbal.raid.result', token: campaignToken, result: run.state, stage, elapsed: run.t }, location.origin) }
    if ($('return')) {
      const back = $<HTMLButtonElement>('return')
      if (vanguardToken) {
        back.textContent = t('raid.m.vanGo')
        back.onclick = () => { back.disabled = true; window.parent.postMessage({ type: 'hanbal.haebi.vanguard-result', token: vanguardToken, breaches: run.breaches, elapsed: run.t }, location.origin) }
      } else if (trialToken && run.state === 'won') {
        back.textContent = t('raid.m.wakeGo')
        back.onclick = () => {
          back.disabled = true; back.textContent = t('raid.m.wakeSave')
          window.parent.postMessage({ type: 'hanbal.haebi.trial-result', token: trialToken, result: run.state, elapsed: run.t }, location.origin)
          window.setTimeout(() => { if (back.isConnected) { back.disabled = false; back.textContent = t('raid.m.retry') } }, 4000)
        }
      } else back.onclick = () => location.replace('about:blank')
    }
  }
  keyHints(root)
}
let rewarded: HaebiRun | null = null, reward: { gold: number; first: boolean; heroFirst: boolean; soul?: SoulKind } = { gold: 0, first: false, heroFirst: false }
/** 그 장수의 상자 대박 기록 한 줄 (5개·8개가 터진 번수 · 한 번도 없으면 빈 글) — 결과 창과 장수 바꾸기 고리가 같이 쓴다 */
function jackpotLine(id: string, cls = 'result-jackpots', tag = 'p') {
  const j = heroJackpots(meta, id)
  return mode === 'stage' && j.five + j.eight > 0 ? `<${tag} class="${cls}" title="${esc(t('raid.chest.recordTip'))}"><img src="${import.meta.env.BASE_URL}realm/raid/chest.png" alt=""> ${esc(t('raid.chest.record', { five: j.five, eight: j.eight }))}</${tag}>` : ''
}
function withdraw() { if (logging()) recQuit(rec!); withdrawRun(run); paused = false; shown = ''; showOverlay() }
function menu() { sound.stopEnding(); chestShow.finish(); endingVideo.clear(); cancelBegin(); giantHud.update(null, 0); restoreGiantZoom(); giantCameraOwner = null; closeLog(true); renderStageMenu(); hidePowerHint(); live = false; paused = false; shown = ''; resetInput(); run = newRun(7); loadoutKey = ''; $('menu').hidden = false; $('play').hidden = true; $('overlay').hidden = true; $<HTMLButtonElement>('pause').disabled = true; layoutTrial(); updateHud() }
/**
 * 본편의 뒤로 가기 (안드로이드 뒤로 단추 · 브라우저 뒤로 · app.ts backOne 이 'hanbal.raid.back' 으로 알린다) — 곧장 본편으로 빠지지 않는다:
 * 묻는 상자·나무·상점이 떠 있으면 그것만 닫고 · 판 중이면 멈춤 창 · 출전 화면이면 「본편으로」와 같다 · 레벨업 카드·결과 화면은 그대로 (그 창의 단추로)
 */
function backPressed() {
  const ask = document.getElementById('refund-ask')
  if (ask && !ask.hidden) { ask.hidden = true; return }
  if (!treeView.hidden) { closeTree(); return }
  if (!$('shop').hidden) { $('close-shop').click(); return }   // 닫기 단추와 같은 길 — 숨기기만 하면 장터 음악이 남았다
  if (live) { if (run.state === 'playing' && !run.offers.length && !paused) pause(); return }
  if (toRealm) leaveToRealm()
}
window.addEventListener('message', e => { if (e.origin === location.origin && e.source === window.parent && e.data?.type === 'hanbal.raid.back') backPressed() })
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== window.parent || campaignToken === null || run.state !== 'won') return
  const msg = e.data
  if (msg?.type !== 'hanbal.raid.campaign-summary' || msg.token !== campaignToken || typeof msg.summary !== 'string'
    || !Array.isArray(msg.changes) || !msg.changes.every((line: unknown) => typeof line === 'string')) return
  const gains = Array.isArray(msg.gains) ? (msg.gains as unknown[]).filter((g): g is { icon: string; n: number; label: string } => typeof g === 'object' && g !== null && /^[a-z0-9-]+$/.test(String((g as { icon?: unknown }).icon)) && Number.isFinite((g as { n?: unknown }).n) && typeof (g as { label?: unknown }).label === 'string') : []
  campaignSummary = { summary: msg.summary, changes: msg.changes, gains }
  paintCampaignSummary()
})
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== window.parent || !trialToken || e.data?.token !== trialToken || e.data?.type !== 'hanbal.haebi.trial-error') return
  const back = $<HTMLButtonElement>('return'); if (back) { back.disabled = false; back.textContent = t('raid.m.retry'); back.insertAdjacentHTML('afterend', '<p class="save-error"></p>'); $('overlay').querySelector('.save-error')!.textContent = String(e.data.reason) }
})
/** 값이 바뀔 때만 DOM 에 쓴다 — 같은 글자·폭을 매 프레임 다시 써도 폰은 화면 배치·그리기를 다시 해서 프레임이 20 으로 떨어졌다 (11-16 형 · 갤럭시 플립7) */
const hudLast = new Map<string, string>()
function setText(id: string, v: string) { if (hudLast.get(id) === v) return; hudLast.set(id, v); $(id).textContent = v }
function setWidth(id: string, pct: number, step = .1) { const v = (Math.round(pct / step) * step).toFixed(1); if (hudLast.get(id + '.w') === v) return; hudLast.set(id + '.w', v); $(id).style.width = v + '%' }
function setFlag(id: string, cls: string, on: boolean) { const k = id + '.' + cls, v = on ? '1' : ''; if (hudLast.get(k) === v) return; hudLast.set(k, v); $(id).classList.toggle(cls, on) }
/** 잃은 체력 토막 — 롤 체력바 (본편 battlefield 막대와 같은 결 · 형 11-16) · 화면 쪽 기억만 (판 상태는 읽기만) */
const chunk = { lag: 100, last: 100, hitAt: -9, flashAt: -9, at: 0 }
const CHUNK_FX: Keyframe[] = [
  { backgroundColor: '#ffffff', boxShadow: '0 0 14px 4px #ffffff', transform: 'scaleY(2)' },
  { backgroundColor: '#ffe14a', boxShadow: '0 0 12px 3px #ffc800', transform: 'scaleY(1.55)', offset: .3 },
  { backgroundColor: '#ff2a14', boxShadow: '0 0 10px 3px #ff2a14', transform: 'scaleY(1.15)', offset: .65 },
  { backgroundColor: '#c8160c', boxShadow: '0 0 5px 1px #ff2a1499', transform: 'none' },
]
function updateChunk(pct: number) {
  const now = performance.now() / 1000, dt = Math.min(.1, now - chunk.at); chunk.at = now
  if (!live || run.t < .05) { chunk.lag = chunk.last = pct; chunk.hitAt = -9 }
  if (pct < chunk.last - .05) {   // 맞음: 막대는 이미 떨어졌고, 떨어지기 전 자리까지 토막이 남아 번쩍
    chunk.lag = Math.max(chunk.lag, chunk.last); chunk.hitAt = now
    if (now - chunk.flashAt > C.hpChunkFlash * .5) { chunk.flashAt = now; $('hp-chunk').animate(CHUNK_FX, { duration: C.hpChunkFlash * 1000, easing: 'linear' }) }
  }
  chunk.last = pct
  if (chunk.lag <= pct) chunk.lag = pct
  else if (now - chunk.hitAt > C.hpChunkHold) { chunk.lag = pct + (chunk.lag - pct) * Math.exp(-C.hpChunkRate * dt); if (chunk.lag - pct < .15) chunk.lag = pct }
  const left = pct.toFixed(1), w = (chunk.lag - pct).toFixed(1)
  if (hudLast.get('chunk') !== left + '/' + w) { hudLast.set('chunk', left + '/' + w); const el = $('hp-chunk'); el.style.left = left + '%'; el.style.width = w + '%' }
}
/**
 * 맞은 초상 (11-17 형: 「맞았을 때 모습」) — 판이 맞을 때마다 hurt 를 새로 세운다(판 상태는 읽기만). 그때 왼쪽 초상 판이 흔들리고 붉게 번쩍 · 빛 빠짐 · (피격 그림이 없거나 덜 실렸을 때만) 금.
 * 잃은 체력이 클수록 세게 (ui/hit-portrait.ts · P.render.hitPortrait*). 피격 그림(realm/hit)이 있으면 그것도 잠깐.
 * 초상 판은 그림을 잘라 보여 주므로(가로 화면은 좁고 긴 판 · 폰 세로는 넓은 판) 피격 그림은 얼굴이 보이게 민다 — 판 크기는 hitPortrait 가 맞는 순간 한 번 잰다
 * (영상이 떠 있든 원화든 같은 판 #portrait-media). 얼굴 자료가 없는 그림은 예전 자리 그대로 (combat.css #portrait-media img).
 */
const hitSeen = { run: null as HaebiRun | null, hurt: 0, hp: 0 }
let hudCountAt = -9
function watchHit() {
  if (!live || hitSeen.run !== run) { hitSeen.run = run; hitSeen.hurt = run.hurt; hitSeen.hp = run.hp; return }
  if (run.hurt > hitSeen.hurt + 1e-6) {
    const art = hitArtUrl(awakenedLook(run))
    hitPortrait($('portrait-media'), hitStrength(hitSeen.hp - run.hp, run.maxHp), { art: art.url, focus: art.key, pos: heroVideo.hidden ? '48% 12%' : '50% 20%' })
    if (run.hp > 0) haptics().hurt((hitSeen.hp - run.hp) / run.maxHp)   // 치명타격 진동은 막 내림의 정지 순간 한 번
  }
  hitSeen.hurt = run.hurt; hitSeen.hp = run.hp
}
function updateHud() {
  const hpPct = Math.max(0, run.hp / run.maxHp * 100)
  setText('health', `${Math.ceil(run.hp)} / ${run.maxHp}`); setWidth('hp-fill', hpPct); updateChunk(hpPct); watchHit()
  // 영웅의 투지 보호막: 체력 끝에 이어 붙는 하늘빛 덧막대 (막대가 넘치면 끝에 붙여 체력 위로 겹친다)
  const wardPct = Math.min(100, run.ward / run.maxHp * 100), wardOn = live && wardPct > 0
  if ($('hp-ward').hidden === wardOn) $('hp-ward').hidden = !wardOn
  if (wardOn) { setWidth('hp-ward', wardPct); const left = Math.min(hpPct, 100 - wardPct).toFixed(1); if (hudLast.get('ward.l') !== left) { hudLast.set('ward.l', left); $('hp-ward').style.left = left + '%' } }
  { const on = live && !!run.buffs, row = $('buff-row'); if (row.hidden === on) row.hidden = !on
    if (on) { const r = heroStatusRow(run.buffs); if (hudLast.get('buff') !== r.key) { hudLast.set('buff', r.key); row.innerHTML = r.html } } }   // 장수 이름과 체력 값 사이의 상태 효과
  setText('phase', jinwiTale ? t(run.t < bossTime(run) ? 'raid.jinwi.crossing' : 'raid.jinwi.hunt') : rmsg(phase(run)));
  if (mode === 'vanguard') setText('hint', t('raid.hud.vanguard', { n: run.breaches }));  const remaining = Math.max(0, Math.ceil(runDuration(run) - run.t)); setText('clock', `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`)
  // 격파 수·연속 격파 글자는 C.hudCountEvery 초에 한 번만 (늑대 떼에 프레임마다 바뀌어 그림자 진 큰 글자를 매번 다시 칠했다 · 11-18 플립7)
  const countNow = performance.now() / 1000, countDue = countNow - hudCountAt >= C.hudCountEvery || run.comboKills < 15
  if (countDue) { hudCountAt = countNow; setText('kills', run.kills.toLocaleString()) }
  // 최고 레벨 (형 11-23 「맥스 찍었다는 걸 유저가 알기도 어려운데」) — 「Lv.44 MAX」 · 기세 막대는 금빛으로 가득 차고 「MAX」 (규칙과 상관없이 화면만)
  const maxed = run.level >= maxLevel(run)
  setText('level', maxed ? `Lv.${run.level} ${CAP_VIEW.max}` : `Lv.${run.level}`); setFlag('xp-bar', 'xp-max', maxed)
  setWidth('xp-fill', maxed ? 100 : Math.min(100, run.xp / xpNeeded(run) * 100), C.hudBarStep)
  // 각성 막대 — 차는 동안 · 각성(투지) 동안은 남은 시간이 줄어든다 (바뀔 때만 씀)
  setWidth('wake-fill', gaugeRatio(run) * 100, C.hudBarStep); setFlag('wake-bar', 'on', run.form !== 'normal')
  setText('rank-title', awakenedLook(run) ? t('raid.hud.awake', { name: HERO.name }) : HERO.name)
  setText('reaction', !live ? mode === 'vanguard' ? t('raid.m.say1') : t('raid.m.say0', { weapon }) : run.hurt > 0 ? t('raid.m.say2') : run.attack > 0 ? t('raid.m.say3') : awakenedLook(run) ? t('raid.m.say4') : run.moving ? t('raid.m.say5') : t('raid.m.say6'))
  setFlag('character', 'awakened', awakenedLook(run)); setFlag('character', 'hurt', run.hurt > 0)
  setFlag('layout', 'in-run', live)   // 싸우는 동안 초상 옆 글(고을·이름·한마디)은 걷는다 (형 11-16: 「백제의 장수 · 길을 열어라 같은 텍스트 다 없애」)
  setText('announcement', run.messageTime > 0 ? rmsg(run.message) : ''); setFlag('announcement', 'visible', !ending.active && run.messageTime > 0)
  if (countDue) setText('streak', run.comboKills >= 15 ? t('raid.hud.streak', { n: run.comboKills }) : '')
  // 투지 단추: 막대가 다 차면 뜬다. 각성 모습·힘은 영구 자격과 별개다.
  const ready = live && wakeReady(run); if ($('wake').hidden === ready) $('wake').hidden = !ready
  setFlag('combat-hud', 'awake', awakenedLook(run))
  for (const [id, cd, title] of [['dash', run.dashCd, t('raid.hud.dash')], ['skill', run.skillCd, t('raid.hud.skillKey', { name: usesPermanentAwakening(run) ? K.skill : ultL(run.form === 'awake') })]] as const) {
    setText(id, cd > 0 ? t('raid.hud.cd', { title, s: cd.toFixed(1) }) : title); const off = cd > 0 || paused || !!run.offers.length || run.state !== 'playing'; setFlag(id, 'cool', off)   // disabled 대신 빛만 (재사용 중에도 누름을 받아 맡아 둔다)
  }
  watchUltOpen()
  // 무료 상자 선택도 능력을 바꾼다. 원시 snapshot 키로 다음 프레임에 갱신한다.
  const key = `${run.level}:${run.offerNonce ?? 0}:${run.offers.length}:${run.jackpots?.ranks ?? 0}`
  if (key !== loadoutKey) {
    loadoutKey = key
    hidePowerHint()
    $('loadout').innerHTML = (Object.keys(POWERS) as Power[]).filter(k => run.ranks[k]).map(k => `<button class="power-slot" data-power="${k}" aria-label="${t('raid.hud.slot', { name: ntext(k).name, r: run.ranks[k], max: POWERS[k].max })}" style="--accent:${POWERS[k].color}">${powerIcon(k, kit)}<b>${run.ranks[k]}</b></button>`).join('')
    $('combo-badges').innerHTML = kitCombos(kit).filter(c => run.combos.includes(c.id)).map(c => {
      const rank = rankMark(comboRank(run, c.id))
      const label = `${rk(c.name)} ${rank}`
      return `<span role="img" aria-label="${label}" title="${label}">${comboIcon(c.id)}<b>${rank}</b></span>`
    }).join('')
  }
}
/**
 * 폰에서 프레임 재기 (11-18 · 헤드리스로는 플립7의 늑대 떼 렉이 재현되지 않았다) — 주소에 ?perf 를 붙이면 왼쪽 위에 초당 프레임 · 적 · 늑대 · 효과 · 숫자 수를
 * 0.5초마다 적는다. 배포본에서도 된다: …/raid.html?kit=bow&perf
 */
const perfEl = query.has('perf') ? Object.assign(document.body.appendChild(document.createElement('output')), { id: 'perf-meter' }) : null
if (perfEl) perfEl.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;font:11px monospace;color:#fff;background:#000a;padding:2px 5px;pointer-events:none'
const perf = { at: 0, frames: 0 }
function perfTick(now: number) {
  if (!perfEl) return
  perf.frames++; if (now - perf.at < 500) return
  const fps = perf.frames * 1000 / (now - perf.at); perf.at = now; perf.frames = 0
  perfEl.textContent = `${fps.toFixed(0)}fps 적${run.enemies.length} 늑대${run.enemies.filter(e => e.kind === 'dog').length} 투사${run.shots.length} 효과${run.fx.length} 숫자${run.fx.filter(f => f.n !== undefined).length}`
}
const feel = new RaidFeel()
const ending = new RaidEnding()
let skipClickUntil = 0
/** 움직임 줄이기(기기 설정) — 쓰러짐 KO 는 다가감·흐려짐 없이 칸과 멈춤만 */
const calmEnd = matchMedia('(prefers-reduced-motion: reduce)').matches
root.addEventListener('pointerdown', e => {
  if (!live || !ending.active) return
  e.preventDefault(); e.stopImmediatePropagation()
  // 쓰러짐 KO 는 minSkip 초 뒤부터 건너뛴다 (쓰러지는 순간을 잘못 눌러 넘기지 않게)
  if (ending.kind === 'defeat' && !koSkippable(ending.elapsed)) return
  ending.skip(); skipCutin(); skipClickUntil = performance.now() + END.skipClickMs
  showOverlay(); schedule()
}, true)
root.addEventListener('click', e => { if (performance.now() < skipClickUntil) { e.preventDefault(); e.stopImmediatePropagation() } }, true)
// 상자 연출 중의 누름은 어디든 「건너뛰기」다 (멎어 있으면 「눌러!」) — 연출 겹은 눌림을 받지 않으므로 창 전체에서 먼저 받는다
window.addEventListener('pointerdown', e => {
  if (!chestShow.active) return
  e.preventDefault(); e.stopImmediatePropagation(); chestShow.skip(); skipClickUntil = performance.now() + END.skipClickMs; schedule()
}, true)
/**
 * 보물 상자 연출 (60-JACKPOT · raid/chest-show.ts) — 판이 적어 둔 상자 결과(chest.jackpot)를 보여 주는 동안 판을 세운다 (판은 읽기만).
 * 처음 보는 판(출전 · 검수 재생으로 끼운 판)에 이미 있던 상자는 지난 일이라 보여 주지 않는다
 */
const jackpotShown = new WeakMap<HaebiRun, Set<number>>()
function nextJackpot(): Chest | undefined {
  if (!run.jackpots) return undefined
  const seen = jackpotShown.get(run)
  if (!seen) { jackpotShown.set(run, new Set((run.chests ?? []).filter(c => c.jackpot).map(c => c.id))); return undefined }
  if (holdingSpearRewards(run)) return undefined
  return run.chests?.find(c => c.jackpot !== undefined && !seen.has(c.id))
}
const chestShow = new ChestShow(root, {
  art: import.meta.env.BASE_URL + 'realm/raid/',
  icon: p => isCombo(p) ? comboIcon(p) : powerIcon(p as Power, kit),
  color: p => isCombo(p) ? '#f2c45a' : BRANCH_COLOR[nodeAt(kit, p as Power)?.branch ?? 'a'],
  combo: p => isCombo(p),
  parts: c => isCombo(c) ? Object.keys(comboOf(c).needs) : [],
  // 룬이 HUD 칸에 박히는 그 순간에 북 — 룬마다 한 음씩 오른다 (소리 시계에 건다 · pick-fly)
  fly: (holder, pick, step) => { flyPick(pickFrom(holder), pick, at => sound.chest.drum(step + 1, at)) },
  shake: step => sound.chest.drum(step, 0, JACKPOT.view.drumBase),
  burst: tier => { sound.chest.burst(tier); if (tier >= 2) haptics().win(); else haptics().skill('skill') },
  freeze: () => sound.chest.freeze(),
  low: () => fieldLowGraphics,
  label: () => t('raid.chest.push'),
  done: () => { sound.chest.hold(false); shown = ''; schedule() },
})
function beginChestShow(c: Chest) {
  jackpotShown.get(run)?.add(c.id)
  if (!c.jackpot || run.state !== 'playing' || document.hidden) return
  resetInput(); hidePowerHint(); closeTree(); loadoutKey = ''; updateHud()   // HUD 가 새 칸을 단 뒤에 룬이 날아간다
  sound.chest.hold(true)
  chestShow.start(c.jackpot)
}
/** 상자 확률 — 멈춤 창의 단추로 떴다 사라지는 상자. 표는 「다음 상자」의 확률이다 (판이 굴리는 셈 jackpotOdds 그대로 · 우리 것은 % · docs/realm/ODDS.md) */
let oddsBox: HTMLElement | null = null
function closeOdds() { if (oddsBox) oddsBox.hidden = true }
function openOdds() {
  if (!oddsBox) { oddsBox = document.createElement('div'); oddsBox.id = 'chest-odds-box'; oddsBox.setAttribute('role', 'dialog'); root.append(oddsBox); oddsBox.onclick = closeOdds }
  const pct = (p: number) => p > 0 ? `<td><b>${Math.round(p * 100)}%</b></td>` : `<td class="none">${t('raid.chest.odds.none')}</td>`
  const row = (fast: boolean) => `<tr><td>${fast ? t('raid.chest.odds.fast', { sec: CHAMP.fastSeconds }) : t('raid.chest.odds.slow')}</td>${jackpotOdds(run, fast).map(pct).join('')}</tr>`
  const art = import.meta.env.BASE_URL + 'realm/raid/'
  oddsBox.setAttribute('aria-label', t('raid.chest.odds.title'))
  oddsBox.innerHTML = `<div class="panel"><h2><img src="${art}chest.png" alt="">${t('raid.chest.odds.title')}</h2><p>${t('raid.chest.odds.lead')}</p><table><thead><tr><th></th>${JACKPOT.counts.map((n, i) => `<th style="color:${JACKPOT.view.colors[i]}">${t('raid.chest.odds.count', { n })}</th>`).join('')}</tr></thead><tbody>${row(true)}${row(false)}</tbody></table><p>${t('raid.chest.odds.pity', { p: Math.round(JACKPOT.pityStep * 100) })}</p><p>${t('raid.chest.odds.mid')}</p><button class="primary">${t('raid.chest.odds.close')}</button></div>`
  oddsBox.hidden = false
  oddsBox.querySelector<HTMLButtonElement>('button')!.focus()
}
function frame(now: number) {
  raf = 0; if (document.hidden || landscapeBlocked()) return
  perfTick(now)
  const wallDt = last ? Math.max(0, (now - last) / 1000) : 0
  const dt = Math.min(.1, wallDt); last = now
  const endWasActive = ending.active
  if (fieldAutoResolution) {
    if (live && resolutionRun !== run) {
      resolutionRun = run
      const reduced = fieldResolution.limit < 2
      fieldResolution.reset()
      if (reduced) syncFieldPixels()
    }
    const playing = live && !paused && !inspecting && !rotationBlocked && run.state === 'playing'
      && !run.offers.length && !chestShow.active && !endWasActive && !run.cast
    if (fieldResolution.sample(now, playing && !fieldLowGraphics && devicePixelRatio > 1)) syncFieldPixels()
  }
  feel.observe(run)
  // 화면에 띄운 현재 카드에서, 자동 선택을 켜 둔 동안만 현실 시간을 센다.
  if (autoPick && live && run.offers.length && run.state === 'playing' && !chestShow.active && !inspecting && !ending.active && treeView.hidden && autoPickButton.closest('.lv-head')) {
    if (offerShown !== shown) { offerShown = shown; offerWait = 0 }
    offerWait += Math.min(wallDt, .25)
    const left = Math.max(0, P.raid.autoPickOnSec - offerWait)
    showAutoPickState(Math.ceil(left))
    if (left === 0) { offerWait = 0; offerShown = ''; autoChoose() }
  } else if (!run.offers.length) { offerWait = 0; offerShown = '' }
  feel.advance(wallDt, live && !paused && !inspecting && !rotationBlocked && !run.offers.length && !chestShow.active)
  if (live && !paused && !inspecting && !rotationBlocked && !feel.stopped && run.state === 'playing' && !run.offers.length && !chestShow.active) {
    // 빠르기 ×2·×3 은 한 프레임에 걸음을 더 돌린다 (걸음은 늘 STEP · raid/speed.ts) · 시전·컷인 동안은 ×1
    acc = runFrame(acc, dt, () => run.cast || run.skillAction || run.t < cutinUntil ? 1 : speedOf(speed), () => {
      let x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')), y = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'))
      const sd = stickDir()
      if (x || y) destination = null
      else if (sd) { x = sd.x; y = sd.y }
      else if (destination) { const dx = destination.x - run.x, dy = destination.y - run.y, len = Math.hypot(dx, dy); if (len < 5) destination = null; else { x = dx / len; y = dy / len } }
      const castBefore = run.cast, dashBefore = run.dashCd, wakesBefore = run.wakes
      // 맡아 둔 누름: 누른 지 STICK.queue 초 안이면 계속 넣는다 (재사용이 그 안에 풀리면 나간다) · 나가면 지운다
      stepHaebi(run, feed({ x, y, ...(championViewNeeded(run, STEP) ? { viewBounds: fieldView(cam) } : {}), ...(run.mode === 'stage' ? { barrageSource: barrageArcher(run, fieldView(cam))?.id ?? 0 } : {}), dash: run.t - dashAt <= STICK.queue, skill: run.t - skillAt <= STICK.queue, wake: run.t - wakeAt <= STICK.queue, shortCutin }), STEP)   // 판 기록이 이동을 격자에 맞춰 적고 그 값을 넣는다 (runlog.ts)
      feel.observe(run)
      if (run.dashCd > dashBefore) dashAt = -9
      if (run.wakes > wakesBefore) wakeAt = -9
      // 시전이 새로 섰다 = 각성 또는 비기 (한 번에 하나 · 판이 줄 세운다)
      if (run.cast && run.cast !== castBefore) { showSkillCutin(run.cast.kind === 'wake', run.cast.tru); if (run.cast.kind === 'ult') skillAt = -9 }
      return !feel.stopped && !run.offers.length && run.state === 'playing' && !nextJackpot()   // 상자가 터진 걸음에서 멈춘다 (빠르기 ×2·×3 도)
    })
  }
  // 상자가 터졌으면 연출을 열고, 열려 있으면 이 틀만큼 민다 (가려진 탭에서는 이 틀이 안 돈다)
  if (live && !chestShow.active) { const c = nextJackpot(); if (c) beginChestShow(c) }
  else if (chestShow.active) chestShow.advance(Math.min(wallDt, JACKPOT.view.frameCap))
  if (live) {
    ending.observe(run)
    const down = ending.kind === 'defeat' ? heroFallCells(run) : undefined
    const fallEnd = down ? END.defeat.freeze + fallTime(down) : 0
    const paintedFall = down && isRepresentativeFall(down)
    const stillFalling = paintedFall && ending.elapsed < fallEnd
    // A delayed frame cannot move the authored KO clock across two drawings.
    const elapsed = stillFalling ? Math.min(wallDt, Math.min(...KO.representativeSteps) / 2) : wallDt
    ending.advance(elapsed, endWasActive && !rotationBlocked)
    if (stillFalling && ending.elapsed >= fallEnd) sound.knockdown(0)
    const events = ending.events()
    if (events.start) {
      skipCutin(); resetInput()
      // 쓰러짐 KO — 떨림 · 땅에 닿는 때(맞은 멈춤 + 쓰러지는 칸) 낮은 「쿵」
      if (ending.kind === 'defeat') {
        haptics().hurt(1)
        if (!paintedFall) sound.knockdown(fallEnd)
      }
    }
    if (events.stamp && ending.kind !== 'retreat') { sound.ending(ending.kind === 'victory'); if (ending.kind === 'victory') haptics().win() }
    const boss = giantMob(run)
    if (boss && boss !== giantCameraOwner) { giantCameraOwner = boss; giantZoomRestore = cam.level; giantAutoFraming = true; giantFitZoom = GIANT.cameraZoom; cam.level = 0; paintZoom() }
    const giantBox = giantAutoFraming && boss?.giant && !ending.active ? (boss.giant.kind === 'tiger' ? tigerVisualBounds(boss.giant) : boss.giant.kind === 'bulgasari' ? bulgasariVisualBounds(boss.giant) : boss.giant.kind === 'gumiho' ? gumihoVisualBounds(boss.giant) : boss.giant.kind === 'shaman' ? shamanVisualBounds(boss.giant) : imugiVisualBounds(boss.giant.pose)) : null
    let bossFrame = giantBox ? bossFrameZoom(giantBox, GIANT.cameraZoom) : null
    let camX = run.x, camY = run.y
    if (giantBox && run.breach) {
      // 83-BREACH 세로 길 (12-09 형 「목책 뚫지도 못했는데 보스는 위 화면 밖에서 뭐하는지도 모르겠음」 · 「보스 나올 때 옆에 빈 공간도 생겨버리는데」):
      // 한 장짜리 판에 맞춘 0.8배 물러남은 길 폭보다 넓어 목책 양 끝 밖 빈 땅이 보였고, 카메라는 장수만 따라가 목책 위 두목이 화면 밖이었다.
      // → 길 폭에 꽉 차는 배율 아래로는 안 물러나고, 두목과 장수를 함께 담는 가운데로 (장수는 늘 화면 안)
      const world = camBounds(), fitW = world ? C.width / (world.right - world.left) : 1
      const top = Math.min(giantBox.top, run.y - 160), bottom = Math.max(giantBox.bottom, run.y + 90)
      bossFrame = Math.max(fitW, Math.min(1, C.height / (bottom - top)))
      const half = C.height / (2 * bossFrame)
      camX = run.x; camY = Math.min(run.y + half - 110, Math.max(run.y - half + 125, (top + bottom) / 2)) // 장수는 위에서 110 · 아래(막대·비기 단추)에서 125 안쪽
      giantFitZoom = bossFrame
    } else if (bossFrame !== null) giantFitZoom = Math.min(giantFitZoom, bossFrame)
    followCam(cam, camX, camY, feel.stopped || ending.active ? 0 : dt, false, bossFrame !== null ? giantFitZoom : undefined, camBounds())
    // Entry eases out while the boss arrives; later overhangs must fit on the same displayed/input camera.
    if (bossFrame !== null && boss!.giant!.age >= giantEntrySeconds(boss!.giant!)) { cam.zoom = Math.min(cam.zoom, giantFitZoom); Object.assign(cam, clampCenter(cam.zoom, cam.x, cam.y, camBounds())) }
    const zoom = ending.kind === 'victory' ? Math.min(1, Math.max(0, ending.elapsed - ending.freeze) / END.cameraTime) : 0
    // 쓰러짐 KO — 쓰러지는 동안 장수(발 위 focusLift)에게 다가간다 (움직임 줄이기면 그대로)
    const ko = ending.kind === 'defeat' ? koZoom(ending.elapsed - END.defeat.freeze, calmEnd) : 0, koY = run.y - KO.focusLift
    const endCam = zoom ? { zoom: cam.zoom * (1 + END.cameraZoom * zoom), x: cam.x + (run.x - cam.x) * zoom, y: cam.y + (run.y - cam.y) * zoom }
      : ko ? { zoom: cam.zoom + (koTargetZoom(cam.zoom, heroDrawHeight(run), C.width) - cam.zoom) * ko, x: cam.x + (run.x - cam.x) * Math.min(1, ko), y: cam.y + (koY - cam.y) * Math.min(1, ko) } : cam
    if (zoom || ko) Object.assign(endCam, clampCenter(endCam.zoom, endCam.x, endCam.y, camBounds()))
    // The authored KO plate draws natively and has already loaded during play.
    if (ending.kind !== 'defeat' || !isRepresentativeFall(heroFallCells(run))) prepareHeroRaster(endCam.zoom)
    if (fieldChanged(endCam)) {
      drawField(ctx, images, run, destination, endCam, feel, ending.kind ? ending : undefined, fieldLowGraphics)
      drawEnding(ctx, ending, runGold(run), images, ending.kind === 'defeat' && !calmEnd ? { x: C.width / 2 + (run.x - endCam.x) * endCam.zoom, y: C.height / 2 + (koY - endCam.y) * endCam.zoom, width: heroDrawHeight(run) * KO.lieWidth * endCam.zoom } : undefined)
    }
  }
  bigCutin.update(run)
  if (!live || run.skillAction || run.t >= cutinUntil) skipCutin()
  // 기술이 터지면 계단마다 떨고(비기 한 번 · 각성 두 박 · 진각성 세 박) 크리티컬은 짧게 한 번 (11-19 형 · HAEBI_FEEL_TIERS · 끄기·가려진 탭은 haptics 가 막음)
  const felt = sound.frame(run, live, paused || inspecting || rotationBlocked, true, feel.isBig)
  if (felt.skill) haptics().skill(felt.skill); else if (felt.crit) haptics().crit()
  if (feel.consumePop()) haptics().crit()   // 얼었다가 펑 하는 큰 마무리는 풀리는 순간에 한 번
  updatePortrait(); updateHud(); giantHud.update(live ? giantHUD(run) : null, live && !paused && !inspecting && !rotationBlocked && !run.offers.length && !chestShow.active && !feel.stopped ? dt : 0); showOverlay(); syncEndingVideo(); schedule()
}
/**
 * 그릴 것이 그대로면 판을 다시 그리지 않는다 (11-22 · 폰 프레임) — 멈춤 창 · 레벨업 카드 · 폰 세로 「가로로 돌려 주세요」 · 능력 설명을 누른 동안
 * 그대로인 판을 틀마다 새로 그려(4배 느린 CPU 에서 틀마다 5~10ms) 카드 흔들림·날아가기와 CPU·배터리를 나눠 먹었다.
 * 판·판 시각·손맛 시계·막 내림·카메라·캔버스 크기·받은 그림 수·화질·목적지 가운데 하나라도 바뀌면 그린다 (판 그림은 이것들로만 정해진다)
 */
const drawKey: unknown[] = [], drawnKey: unknown[] = []
canvas.addEventListener('contextrestored', () => { drawnKey.length = 0 })   // GPU 가 판을 잃었다 돌려주면 그대로여도 다시 그린다
function fieldChanged(c: { zoom: number; x: number; y: number }): boolean {
  const k = drawKey
  k[0] = run; k[1] = run.t; k[2] = feel.time; k[3] = ending.kind; k[4] = ending.elapsed; k[5] = ending.effectTime; k[6] = c.zoom; k[7] = c.x; k[8] = c.y
  k[9] = canvas.width; k[10] = canvas.height; k[11] = images.size; k[12] = fieldLowGraphics; k[13] = destination?.x; k[14] = destination?.y
  let changed = false
  for (let i = 0; i < k.length; i++) if (!Object.is(k[i], drawnKey[i])) { drawnKey[i] = k[i]; changed = true }
  return changed
}
function schedule() { if (!raf && !document.hidden && !landscapeBlocked()) raf = requestAnimationFrame(frame) }
updateHud(); schedule()
// 개발 검수 손잡이 — 헤드리스 시험(tools/raid-*-probe.ts)이 판 상태를 읽고 체력을 깎아 본다 · 배포 빌드엔 없음
if (import.meta.env.DEV) Object.assign(window, { __raid: () => run, __raidCam: () => cam, __raidEnd: () => ({ kind: ending.kind, elapsed: ending.elapsed, duration: ending.duration, active: ending.active, ready: ending.ready, stampAt: ending.stampAt, effectTime: ending.effectTime, overlayVisible: !$('overlay').hidden }), __raidFeel: () => ({ time: feel.time, stopRemaining: feel.stopRemaining, shake: feel.shake }), __raidSound: sound, __raidCutin: (wake: boolean, tru = false) => showSkillCutin(wake, tru), __raidWarm: () => firstViewsWarm, __chestShow: chestShow })
if (import.meta.env.DEV && new URLSearchParams(location.search).has('review')) {
  import('./raid/haebi-review.ts').then(({ installReview }) => installReview(root, s => { if (s.giantFlow && s.stage === 'snow') void prewarmTigerArt('snow', images, base).then(() => schedule()); if (s.giantFlow && s.stage === 'palisade') void prewarmBulgasariArt('palisade', images, base).then(() => schedule()); if (s.giantFlow && s.stage === 'forest') void prewarmGumihoArt('forest', images, base).then(() => schedule()); if (s.giantFlow && s.stage === 'ford') void prewarmImugiArt('ford', images, base).then(() => schedule()); if (s.giantFlow && s.stage === 'fortress') void prewarmShamanArt('fortress', images, base).then(() => schedule()); notifyVanguardStart(); run = s; live = true; paused = !s.offers.length; shown = ''; loadoutKey = ''; resetInput(); $('menu').hidden = true; $('play').hidden = false; warmCutinInArena(); $<HTMLButtonElement>('pause').disabled = false; layoutTrial(); showOverlay(); updateHud(); schedule() }, mode, kit))
}
