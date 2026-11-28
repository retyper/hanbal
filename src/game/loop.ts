/**
 * 고정 스텝 게임 루프 (ARCHITECTURE A1 결정론 · GDD 제약 C3 탭 생명주기)
 *
 * 이 파일의 책임은 셋이다.
 *  1. sim은 언제나 같은 크기의 스텝으로만 나아간다. 렌더가 30fps든 144fps든 결과는 비트 단위로 같다.
 *  2. 탭이 숨으면 **아무것도 돌지 않는다.** 형이 공부 중이다. rAF 한 개도 남기지 않는다.
 *  3. 세이브 ↔ 판을 잇는다 — 스탯이 활에 들어가고, 쏜 화살이 보유분에서 빠지고,
 *     판이 끝나면 훈련치가 들어온다. 이 배선이 없으면 성장 시스템이 물리에 아무 영향을 못 준다.
 *
 * 레이어: 이 파일은 game 이다. save/offline/progression(같은 층)과 render/input/audio(소비자 층)를
 * 직접 부르지만 **ui/ 는 import하지 않는다.** 화면에 무엇을 띄울지는 LoopUi 라는 좁은 창구로만 말한다.
 *
 * 렌더 쪽 분업: renderer.draw 안에서 pumpEvents·updateCamera·updateFx가 실시간(dtReal)으로 돈다.
 * 루프는 이벤트를 **비우는 것**만 책임진다 — scene.ts / effects.ts / audio 가 읽되 비우지 않기로 했다.
 */
import { landscapeBlocked, onGameRotation } from '../ui/landscape.ts'
import { armArrow, armBow, cancelDraw, createWorld, isSettled, sandboxAdd, requireFreshPress, resetWorld, restArcher, step } from '../sim/world.ts'
import type { ArrowKindId } from '../sim/types.ts'
import { createInput } from '../input/pointer.ts'
import { createRenderer, getCamera, getHitStopMs, getOneShot } from '../render/scene.ts'
import type { HudState } from '../render/hud.ts'
import { createSfx, playUi, pumpSfx, sfxLive, sfxMuted, toggleMute, unlockSfx, updateSfx, type UiSound } from '../audio/sfx.ts'
import { getStage } from './stages.ts'
import { onSaveChanged, pokeSave, writeSave, type SaveData } from './save.ts'
import { settleOffline, type OfflineGain } from './offline.ts'
import { awardRun, canGrow, grantArrows, type StatKey } from './progression.ts'
import { buyDefense as spendForDefense, shieldHp, syncDefense, defenseState, type DefenseId } from './defense.ts'
import { arrowName, DEFAULT_ARROW } from './arrows.ts'
import { armorKind, armorKindOf, armorLevel } from './armor.ts'
import { bowMods, masteryLevel } from './bows.ts'
import { forgeLevels } from './forge.ts'
import {
  applyCharmToStage, buyCharm, charmArrowBonus, charmDef, charmStartArmor, charmStartHp, charmTrainMul,
  runCharmOf,
} from './charms.ts'
import type { LoadoutPick } from '../ui/loadout.ts'
import { rollSupply, rollSupplyCount } from './supply.ts'
import { BOSS_EVERY, checkpointStage } from './stages.ts'
import { applyFork, forkOptions, forkPairKey, forkTrainMul, hasFork, type ForkOption } from './forks.ts'
import { bullseyeAcc, gradeRun, rewardLine, type RunStats } from './rewards.ts'
import { evaluateUnlocks, progressOf, unlockedBows } from './unlocks.ts'
import { makeRng } from '../core/rng.ts'
import { P } from '../tune/params.ts'
import { clamp } from '../core/math.ts'

/**
 * 게임 루프가 UI에 요구하는 최소한. ui/ 모듈을 직접 import하지 않기 위한 좁은 창구다.
 * (레이어 방향: ui → game 이지 game → ui 가 아니다. ARCHITECTURE A1)
 */
export interface LoopUi {
  /** 화면을 덮는 패널(성장·수집·드래프트)이 열려 있는가. 열려 있는 동안 sim을 멈춘다. */
  paused(): boolean
  /**
   * 판 보상 한 줄 (별·훈련치·위업). 결과 화면을 만들지 않는다 (C1).
   * `line`은 game/rewards.ts의 rewardLine()이 만든 문장 그대로다.
   */
  runGain(line: string, leveled: readonly StatKey[]): void
  /** 자리를 비운 사이 쌓인 것. 확인 버튼 없는 자동 수령이다 (C1·C4). */
  offlineGain(gain: OfflineGain): void
  /**
   * 여정 시작 로드아웃 — 활+살통 (docs/RUN.md). **onStart는 정확히 한 번** 불러야 한다.
   * 화면을 띄우는 쪽이 패널을 열어 paused()를 true로 만들므로 그동안 sim은 멈춰 있다.
   */
  loadout(onStart: (pick: LoadoutPick) => void): void
  /**
   * 여정 종료 = **재정비** (2026-09-02, 형: "죽고나서 강화하는거 바로화면에 띄워줘야").
   * 도달 판·기록·남긴 것을 머리에 얹고, 그 아래가 곧 성장(강화) 화면이다. 하단의 '다음'
   * 한 번으로 출정(활 고르기)으로 간다. onNext는 정확히 한 번.
   */
  runOver(
    reached: number, score: number, best: number, isNew: boolean, first: boolean,
    reason: 'defeat' | 'abandon' | 'death',
    /**
     * 이번 여정이 **남긴 것** (docs/MEGAHIT.md §8-③). 로그라이트에서 런 종료 화면은
     * 벌이 아니라 다음 런의 발사대다 — 가져가는 것이 보여야 다시 설 마음이 생긴다.
     * nextStage = 다음 여정이 시작되는 판(1부터). 체크포인트가 있으면 1이 아니다 —
     * "또 1판부터냐"는 오해가 접는 이유가 되지 않게 화면이 먼저 말한다.
     */
    summary: { training: number; stars: number; jung: number; molgi: boolean; nextStage: number },
    onNext: () => void,
  ): void
  /** 보스 보급 (docs/RUN.md). heal>0이면 회복 카드가 추가로 선다. onPick은 정확히 한 번. */
  supply(
    offer: readonly ArrowKindId[], count: number, heal: number,
    onPick: (id: ArrowKindId | 'heal') => void,
  ): void
  /** 갈림길 2택 (docs/MEGAHIT.md §3). 판이 끝날 때마다(보스판 제외) 뜬다. onPick은 정확히 한 번. */
  fork(options: readonly [ForkOption, ForkOption], onPick: (index: 0 | 1) => void): void
  /** 구석 알림 한 줄 (여정 포기 확인 등). 모달이 아니다. ms를 주면 그 시간만 산다. */
  toast(text: string, ms?: number): void
  /** 새로 열린 해금. **모달로 막지 않는다** — 구석 알림 한 줄이다 (C1). */
  unlocked(ids: readonly string[]): void
  /** 세이브의 별·진행도가 바뀌었다. 수집 화면이 다시 그린다. */
  progressed(): void
}

export interface LoopDeps {
  /** 로드된 세이브. 루프가 **제자리에서** 갱신한다 — ui도 같은 객체를 본다. */
  save: SaveData
  ui: LoopUi
}

export interface GameLoop {
  start(): void
  stop(): void
  /**
   * 소리를 끄고 켜는 좁은 창구. ui/ 가 audio/ 를 직접 import하지 않게 여기로 낸다.
   * M 키 하나뿐이면 마우스만 쓰는 사람이 소리를 못 끈다 (C5).
   */
  muted(): boolean
  toggleMute(): void
  /** 창 크기·dpr이 바뀌었다. main.ts가 부른다. */
  resize(): void
  // ── 샌드박스(실험장) — 기록의 세계 밖. ui/sandbox.ts만 부른다. ──
  sandboxEnter(): void
  sandboxExit(): void
  sandboxSpawn(kind: string): void
  sandboxRefill(): void
  /** 1부터 세는 판 번호로 실제 여정을 옮긴다 (개발 확인용 지름길). */
  sandboxJump(no: number): void
  /**
   * 지도에서 체크포인트를 골랐다 (0-based 판 번호). 여정이 이미 진행 중이면 조용히
   * 무시한다 — 진행 중인 여정을 지도로 건너뛰면 위험 없이 깊이만 사는 것이 된다.
   * 로드아웃(활+살통 고르기)은 그대로 거친다 — 체크포인트도 "새 여정의 시작"이다.
   */
  mapJump(index: number): void
  /** 화면의 숨참기 버튼 (ui/steady.ts) — 폰에는 Shift도 우클릭도 없다. */
  steady(on: boolean): void
  /** 화면의 패링 버튼 (ui/parry.ts) — 폰에는 F 키가 없다. */
  parry(on: boolean): void
  /** 지금 휘두를 수 있는가. 버튼이 눌린 척하지 않으려고 누를 때 한 번 물어본다. */
  parryReady(): boolean
  /**
   * 판 도중 방어 구매 (ui/defense.ts → game/defense.ts). 샀으면 true.
   * 못 사는 이유는 화면이 defenseBlocked()로 미리 읽어 버튼에 적는다.
   */
  buyDefense(id: DefenseId): boolean
  /** 화면이 내는 소리 하나 (성장 화면의 올리기 등). ui/ 는 audio/ 를 직접 안 부른다 (A1). */
  ui(kind: UiSound): void
  dispose(): void
}

/**
 * 판이 끝났을 때 아래 한 줄. 매 프레임 문자열을 만들지 않으려고 모듈 상수로 둔다 (A5).
 * 갈림길(docs/MEGAHIT.md §3)이 있는 판은 카드 모달(ui.fork)이 그 자리를 대신하므로
 * 이 힌트는 이제 보스 직전(카드 없음)에서만 쓴다.
 */
/** 다음 판이 귀신(보스)일 때의 예고 — 긴장은 예고에서 시작된다 (감사 재미 P1). */
const HINT_BOSS = '다음은 귀신이다: 당기면 맞선다'
/** R 한 번으로 여정을 접으면 실수 한 번이 기록을 지운다. 두 번째 R까지의 유효 시간 (ms). */
const ABANDON_MS = 2500
/** 첫 성장 안내 토스트의 수명 (ms). 기본 토스트보다 길다 — 읽고 버튼을 찾을 시간이다. */
const GROW_HINT_MS = 4200
/** 처음 받은 살의 안내 한 줄이 머무는 시간. 두 문장이라 성장 안내보다 길다. */
const NEW_ARROW_HINT_MS = 6000

/**
 * 진행도 상한. 무한 구간이라 게임에는 끝이 없지만, 손상된 세이브가 1e9 을 들고 오면
 * endless.ts 가 그 판을 구우려다 이상한 좌표를 낸다. 사람이 닿을 수 없는 자리에 빗장만 둔다.
 */
const MAX_STAGE_INDEX = 9999

/** 판 결과 스크래치. 판마다 객체를 새로 만들 이유가 없다 (A5). */
const RUN = { cleared: false, score: 0, accuracy: 0, arrowsUsed: 0, hits: 0 }

/** 채점용 스크래치. 위와 같은 이유로 하나만 만들어 제자리에서 갱신한다. */
const GRADE: RunStats = {
  cleared: false,
  score: 0,
  arrowsUsed: 0,
  arrowsGiven: 0,
  hits: 0,
  shots: 0,
  misses: 0,
  bestChain: 0,
  bullseyes: 0,
  bounties: 0,
}

export function createLoop(canvas: HTMLCanvasElement, deps: LoopDeps): GameLoop {
  const { save, ui } = deps

  /**
   * ★ **비접속 중에만 쌓인다** (2026-09-20, 형: "혹시 이거 자리비운동안이 아니라 접속중에 차는거 아냐? 확인해보고 확실하게 고쳐").
   *
   * 확인해 보니 **접속 중에도 찼다.** 예전 규칙은 "흐른 시간 전체 − 판이 실제로 돈 시간"이었다 — 성장 화면을 열어 둔 시간,
   * 결과 화면에 서 있던 시간, 지도를 보던 시간이 전부 '자리를 비운 시간'으로 들어왔다. 이름은 '비접속시 자동획득'인데
   * 하는 일은 '판 밖에 있으면 획득'이었던 것이다.
   *
   * 이제 규칙은 하나다: **탭이 가려졌거나 닫혀 있던 시간만** 센다.
   *   · 자리를 뜰 때(가려짐 · 닫힘)와 저장할 때 `present()` 가 "지금까지는 여기 있었다"고 도장을 찍는다 — 주는 것은 없다.
   *   · 돌아올 때(켬 · 다시 보임) `settle()` 이 그 도장부터 지금까지를 정산한다.
   * 저장할 때도 찍는 이유: 브라우저가 죽어서 '가려짐'을 못 받으면 마지막 도장이 오래된 채로 남는다 — 그러면 다음에 켤 때
   * 접속해 있던 시간까지 정산된다. 판이 끝날 때마다 찍어 두면 그 오차가 한 판을 못 넘는다.
   */
  const present = (): void => {
    save.lastSeen = Date.now()
  }

  const settle = (): void => {
    ui.offlineGain(settleOffline(save, Date.now()))
  }

  // 켜자마자 정산한다. World가 만들어지기 전이어야 오프라인으로 오른 스탯·화살이 첫 판에 들어간다.
  settle()

  const renderer = createRenderer(canvas)
  const input = createInput(canvas, getCamera(renderer))
  const sfx = createSfx()

  // 손상된 세이브가 말도 안 되는 진행도를 들고 와도 게임이 죽지 않게만 자른다.
  // ★ 상한을 STAGES.length 로 잡지 않는다 — 41판부터는 endless.ts 가 판을 굽는다.
  let stageIndex = clamp(Math.floor(save.stageIndex), 0, MAX_STAGE_INDEX)
  save.stageIndex = stageIndex
  // World는 하나만 만들고 끝까지 재사용한다. 판마다 새로 만들면 프레임당 할당 0이 깨진다 (A5).
  const w = createWorld(getStage(stageIndex), save.stats, DEFAULT_ARROW)

  /**
   * 드래프트와 변동 보상이 쓰는 난수. **sim의 w.rng와 완전히 분리돼 있다** —
   * 여기서 w.rng를 한 칸이라도 밀면 같은 시드의 같은 판이 다른 판이 된다 (A1, draft.ts 주석).
   * 상태는 세이브에 남아 판마다 앞으로 나아간다: 같은 판을 다시 깨도 보너스가 되풀이되지 않는다.
   */
  if (save.runSeed === 0) save.runSeed = (Date.now() ^ 0x9e3779b9) >>> 0
  const runRng = makeRng(save.runSeed)

  /**
   * 장전·활의 즉시 반영 (형: "클릭한 걸 지금 당장 들고 있어야지").
   *
   * 살통 버튼·활 걸이는 세이브만 고치고 통지한다 — 여기가 그 통지를 받아 sim에 옮긴다.
   * 이미 날아간 화살은 발사 때 굳힌 자기 fx로 날므로(A1, Arrow.kind) 공중에서 변하지 않는다.
   */
  const rearm = (): void => {
    let kind = save.runArrow
    // '화공'으로 받은 살은 재고가 0이어도 들 수 있다 — 그게 이 카드의 전부다.
    if (kind !== DEFAULT_ARROW && kind !== freeArrow
      && Math.floor(save.arrowStock[kind] ?? 0) <= 0) kind = DEFAULT_ARROW
    if (w.arrowKind !== kind) armArrow(w, kind)
    // 재고는 조준 시야(좌상단)에서 읽혀야 한다 — 좌하단 버튼까지 시선을 보내게 하지 않는다 (감사).
    hud.arrow = kind === DEFAULT_ARROW
      ? ''
      : kind === freeArrow
        ? `${arrowName(kind)} · 화공`
        : `${arrowName(kind)} ×${Math.floor(save.arrowStock[kind] ?? 0)}`
    armBow(w, bowMods(save.bow, kind, masteryLevel(save.bowHits[save.bow] ?? 0)))
    w.bowSkin = save.bow
  }
  const unRearm = onSaveChanged(rearm)

  // 매 프레임 제자리에서 갱신한다. 새로 만들지 않는다 (A5).
  /** 소리가 잠긴 채로 흐른 프레임 수. 여기를 넘으면 화면이 알린다 (한 번 열리면 0으로 돌아간다). */
  const SILENT_FRAMES = 60
  let silentFrames = 0
  const hud: HudState = { training: 0, canLevelUp: false, muted: false, silent: false, toast: '', arrow: '', stars: -1, endReason: '', arrowRule: false, time: 0, bestTime: 0, record: false }

  let raf = 0
  /** 샌드박스(실험장) — 기록의 세계 밖이다. 정산·해금·여정 종료가 전부 멈춘다. */
  let sandbox = false
  /** 첫 R을 누른 시각 (performance.now). 두 번째 R이 ABANDON_MS 안에 오면 여정을 접는다. */
  let abandonArm = 0
  let wanted = false // start()가 불렸는가 — 사용자 의도. 탭 가시성과는 별개로 기억한다.
  let last = 0
  let acc = 0
  let prevDrawing = false
  let paused = false

  // ── 판 단위 집계 ──
  /** 이번 판에 실제로 지급된 화살. stage.arrows 가 아니라 보유분에 따라 줄 수 있다. */
  let granted = 0
  /** 이번 판의 명중 수 (hit 이벤트). 정확도 보상의 분자다. */
  let hits = 0
  /** 아무것도 못 맞히고 사라진 화살 수. ★★★(무손실)의 유일한 근거다. */
  let misses = 0
  /** 정중앙 명중 수 (명중도 ≥ P.hit.bullseyeAcc). 해금 조건이 읽는다. */
  let bullseyes = 0
  /** 금관 사수를 머리로 눕힌 수 — 채점(rewards.ts 현상금)으로 간다. */
  let bounties = 0
  /** 이 판에서 훈련치로 산 화살 수 (game/defense.ts). 값이 이만큼 오른다. */
  let arrowsBought = 0
  /** 이 판에서 이어간 최고 연쇄 수. w.combo의 봉우리를 스텝마다 집는다. */
  let bestChain = 0
  /** 이번 판의 보상을 이미 줬는가. 종료는 한 번만 정산한다. */
  let awarded = false
  /** 이 판의 화살 종류. 드래프트가 정한다. */
  let arrow: ArrowKindId = DEFAULT_ARROW
  /** 드래프트 화면이 떠 있어 아직 판이 시작되지 않았다. 이 동안 판 넘김 입력을 무시한다. */
  let choosing = false
  /**
   * ★ **다시 여는 손잡이** (2026-08-31, 형: "게임오버됐을 때 창 x 눌러버리면 다시시작할
   * 수가 없으니 어떻게좀해봐").
   *
   * 출정·여정 종료·보급·갈림길은 **콜백이 정확히 한 번 와야** 게임이 앞으로 간다.
   * 그래서 choosing=true 로 판을 세워 두는데, 그 사이에 화면이 어떤 이유로든 사라지면
   * (닫기 ✕·탭 복귀·확장 프로그램·모바일 브라우저의 화면 재구성) 게임은 **아무도 안 누른
   * 채로 영원히 기다린다.** 다시 시작할 방법이 화면에 하나도 없다.
   *
   * 그러니 닫히지 않게 막는 대신 **닫혀도 되게** 만든다: 고르기를 기다리는 중인데 화면이
   * 없으면 다음 프레임에 그 화면을 다시 연다. 콜백이 오면 여기를 null로 비운다 —
   * 그 뒤로는 다시 열 것이 없다는 뜻이다.
   */
  let reopen: (() => void) | null = null
  /** 지도에서 고른 시작 판 (0-based). 다음 startRun이 소비하고 다시 null로 돌아간다. */
  let pendingStartIndex: number | null = null

  // ── 갈림길 2택 (docs/MEGAHIT.md §3 · game/forks.ts) ──
  /** 방금 고른 카드. 판을 넘기는 순간 소비되고 다시 null로 돌아간다. */
  let forkPick: ForkOption | null = null
  /**
   * 직전 판에 **실제로 보여준** 두 장의 열쇠. 같은 짝이 이어지면 그게 "개노잼"이다 —
   * 다음 뽑기에 넘겨서 피한다. 여정이 끝나면 지운다(startRun).
   */
  let lastForkKey = ''
  /** 다음 loadStage가 갈림길을 적용해야 하는가 — '클리어 후 진짜로 다음 판으로 가는' 그 한 번만 켠다. */
  let armFork = false
  /** 지금 판이 어떤 갈림길로 열렸는가 — finishRun의 훈련치 배수가 여기를 본다. */
  let activeFork: ForkOption | null = null
  /**
   * 이 판 동안 **공짜로** 물리는 살 ('화공'). 재고를 쓰지 않는다.
   * null이면 평소대로 살통에서 든 것을 쓴다. 판이 바뀌면 반드시 지워진다 (loadStage).
   */
  let freeArrow: ArrowKindId | null = null
  /**
   * '화공' 이 살을 바꿔 들리기 **직전에** 들고 있던 살 (2026-09-11, 형: "화공 고르면 일반공격이
   * 화전이 되어야지 화전 화살을 소비해버리면 어떡하냐. 전엔 안그랬는데").
   *
   * ── 무엇이 틀렸었나 ─────────────────────────────────────────────────
   * 화공은 그 판에서만 공짜로 화전을 물린다. 그런데 물리는 방법이 `save.runArrow = 'burst'` 였다 —
   * **세이브를 영구히 고쳤다.** 그 판이 끝나면 freeArrow 는 null 로 돌아가는데 save.runArrow 는
   * 화전인 채로 남는다. 그래서 다음 판부터는 같은 화전이 **재고에서 빠져나갔다.**
   * 살 가게에서 비싸게 채운 화전이 화공 한 장 때문에 조용히 녹고 있었던 것이다.
   *
   * 이제 바꿔 들기 전의 살을 여기 적어 두고, 화공 판이 끝나면 그대로 되돌린다.
   * 화공이 주는 것은 **이 판의 일반 공격이 화전이 되는 것**이지 살통을 여는 것이 아니다.
   */
  let arrowBeforeFork: ArrowKindId | null = null

  /** 세이브의 스탯을 활에 넣는다. 이게 없으면 성장이 물리에 아무 영향을 못 준다. */
  const applyStats = (): void => {
    w.stats.str = save.stats.str
    w.stats.steady = save.stats.steady
    w.stats.stamina = save.stats.stamina
    w.stats.focus = save.stats.focus
  }

  /** 세이브에서 오는 HUD 값. 매 프레임이 아니라 세이브가 바뀔 때만 갱신한다 (A5). */
  const syncHud = (): void => {
    hud.training = save.training
    hud.canLevelUp = canGrow(save)
  }

  /** M2 저장 훅. 저장 시점은 탭 이탈과 판 종료뿐이다. 주기적 저장 타이머는 금지 (A3). */
  const saveNow = (): void => {
    // 저장하는 지금 나는 여기 있다 — 접속 중의 시간이 축적으로 새지 않게 도장을 찍는다 (위 present 의 주석).
    present()
    writeSave(save)
  }

  const loadStage = (requested: ArrowKindId): void => {
    // ── 장전 (docs/RUN.md 4장) ──
    // 든 살은 판을 넘어도 그대로다 (형: "변경한 걸 그대로 들고 있어야지").
    // 소모는 여기가 아니라 **쏠 때 발당 1**이다 (tick의 release 처리). 재고가 없으면 유엽전.
    let kind = requested
    // 지난 판이 화공이었으면 **내 살로 되돌린다.** 화공이 물린 살은 이 판의 것이 아니다.
    if (freeArrow !== null && arrowBeforeFork !== null && requested === freeArrow) {
      kind = arrowBeforeFork
    }
    arrowBeforeFork = null
    if (kind !== DEFAULT_ARROW && Math.floor(save.arrowStock[kind] ?? 0) <= 0) kind = DEFAULT_ARROW
    save.runArrow = kind
    // 정산 전에 판을 갈아엎으면 보상이 통째로 사라진다. 아직 안 줬으면 여기서 준다.
    // (isSettled를 기다리는 동안 사용자가 다음 판으로 넘기는 경로가 실제로 존재한다.)
    if (!awarded && w.status !== 'playing') {
      awarded = true
      finishRun()
    }
    arrow = kind
    let stage = getStage(stageIndex)
    // 첫 손님 — 아직 한 발도 안 쏜 사람에게는 판 자막이 조작법이어야 한다 (C1: 3초 안에 첫 발).
    if (save.totalShots === 0) {
      stage = { ...stage, hint: '꾹 눌러 활을 당기고 · 놓아서 쏜다' }
    }
    // ── 갈림길 2택 (docs/MEGAHIT.md §3) ──
    // armFork는 '클리어 뒤 정말로 다음 판으로 간' 그 전이 때만 켜진다 — 로드아웃 직후 첫 판·
    // 실험장 복귀·판 점프(sandboxJump)에는 안 켜진다(선택한 적이 없는 판에 효과를 몰래 얹으면
    // 안 된다). 소비하는 순간 바로 끈다 — 다음 loadStage가 다시 켜주지 않는 한 재적용 없음.
    activeFork = null
    freeArrow = null
    if (armFork && forkPick !== null && hasFork(stageIndex + 1)) {
      activeFork = forkPick
      stage = applyFork(stage, activeFork, stageIndex + 1)
      // '화공' 처럼 살을 물리는 카드 — 재고 없이 그 살을 든다. 소모도 안 한다 (release 처리).
      if (activeFork.arrow !== undefined) {
        // 바꿔 들기 전의 살을 적어 둔다 — 판이 끝나면 이 살로 돌아온다 (arrowBeforeFork).
        arrowBeforeFork = kind
        freeArrow = activeFork.arrow
        kind = activeFork.arrow
        save.runArrow = kind
        arrow = kind
      }
    }
    armFork = false
    forkPick = null
    // 활도 판 경계에서만 (A1). 숙련은 그 활로 맞힌 누적 수에서 나온다 — docs/BOWS.md 3장.
    // 궁합(활×살)은 bowMods 안에서 판정되므로 여기서는 조합을 모른다.
    // 부적(파귀)은 판 정의를 건드린다 — 보스 체력. 갈림길 다음, 판 경계에서 (A1).
    const charm = runCharmOf(save)
    stage = applyCharmToStage(stage, charm)
    // 대장간(개조)은 활의 것이다 — 그 활을 들 때만 따라온다 (game/forge.ts).
    const mods = bowMods(save.bow, kind, masteryLevel(save.bowHits[save.bow] ?? 0), forgeLevels(save, save.bow))
    // ── 연사는 **여정**을 넘어간다 (sim/flow.ts · docs/MEGAHIT.md §1) ──
    // 판이 아니라 여정이 momentum의 단위다. 실측 근거: 캠페인 판은 과녁이 1~4개라
    // 판 안에서는 3중을 못 넘고 **몰기(5)가 구조적으로 도달 불가능**했다.
    // 판 경계에서 리듬을 끊으면 이 기능은 있으나 마나가 된다.
    // 끊는 것은 오직 실중과 망설임이다 — 그래야 한 발 한 발에 값이 매겨진다.
    // C2와의 화해: 자리를 뜨는 건 실중이 아니므로 리듬을 잃지 않는다. 돌아오면 그대로다.
    const carryHits = P.flow.carry > 0 ? w.flowHits : 0
    const carryMolgi = P.flow.carry > 0 && w.molgi
    resetWorld(w, stage, save.stats, kind, mods)
    w.flowHits = carryHits
    w.molgi = carryMolgi
    // 겉모습은 렌더 전용이다. 스틱맨의 손에 들린 활이 실제로 바뀐 활로 보여야 한다.
    w.bowSkin = save.bow
    // 체력은 여정 동안 이어진다 (docs/RUN.md 6장). 판마다 회복되면 피해가 숫자 놀음이 된다.
    w.hp = Math.max(1, Math.min(Math.floor(P.enemy.hpMax), save.runHp))
    // 두정갑도 여정의 것이다 (game/defense.ts). 방패는 아니다 — resetWorld가 이미 치웠고,
    // 새 판에는 새로 세워야 한다. "이 판만"이 방패가 싼 이유다.
    w.armor = save.runArmor
    w.armorMax = save.runArmorMax
    // 어느 벌을 입었는지는 그림의 일이다 (game/armor.ts · render/stickman.ts).
    w.armorLook = armorKind(armorKindOf(save)).look
    w.armorGrade = armorLevel(save, armorKindOf(save))
    // 지급량은 game 레이어의 경제 판단이라 sim 계약(resetWorld)에 넣지 않고 여기서 덮어쓴다.
    // 위로도 덮어쓴다 — "화살은 적보다 한 발 많다"(game/stagekit.ts arrowFloor)가 저작보다
    // 위에 서기 때문이다. 그래서 풀은 stage.arrows 가 아니라 판에 선 것의 수까지 보고 잡는다
    // (sim/world.ts poolWant) — 그게 없으면 지급받은 화살이 조용히 안 나간다.
    // 살통 부적은 지급 **위에** 얹는다 — 바닥(arrowFloor)은 그대로고, 이건 그 위의 덤이다.
    granted = grantArrows(save, stage) + charmArrowBonus(charm)
    w.arrowsLeft = granted
    arrowsBought = 0
    hits = 0
    misses = 0
    bullseyes = 0
    bounties = 0
    bestChain = 0
    awarded = false
    acc = 0
    // 새 판의 결과는 아직 없다. -1 = 채점 전 (HUD가 별 줄을 안 그린다).
    hud.stars = -1
    // 기본 살은 이름을 띄우지 않는다 — 효과가 없는 걸 알릴 이유가 없고, HUD는 최소한만이다.
    hud.arrow = kind === DEFAULT_ARROW ? '' : arrowName(kind)
    // "다 쓰면 실패"를 첫 챕터 동안 화살 수 아래 적는다 (형의 동생이 규칙을 몰라 무한 반복했다).
    hud.arrowRule = stageIndex < BOSS_EVERY
    save.stageIndex = stageIndex
    // 판을 넘긴 그 눌림이 다음 판의 첫 발까지 이어지지 않게 에지를 소진시킨다.
    // 루프 쪽 에지만 소진하면 InputFrame.drawing 이 아직 true라 다음 스텝에 시위가 잡힌다 —
    // 궁수도 "한 번 떼야 잡히는" 상태로 같이 넘겨야 화살을 안 잃는다 (C1).
    prevDrawing = input.frame.drawing
    if (prevDrawing) requireFreshPress(w)
    saveNow()
  }

  /**
   * 판을 시작한다 (docs/RUN.md).
   *
   * 여정이 진행 중이면 그 여정의 살통으로 바로 다음 판이다 — 판 사이에 아무 화면도 없다 (C1).
   * 여정이 없으면(첫 시작·패배 직후) 로드아웃이 한 번 낀다: 활+살통을 골라 새 여정을 연다.
   * 판마다 3택을 강요하던 옛 드래프트는 여기서 사라졌다 — "과녁이 화살보다 많으면
   * 사실상 1택"(형의 반려). 선택은 판 단위가 아니라 **여정 단위**다.
   *
   * ── 체크포인트 (지도, 2026-08-26) ──
   * 새 여정은 더는 무조건 1-1이 아니다 — 잡아본 보스 수만큼 다음 마디부터 시작한다
   * (형: "보스깨면 죽었을때 직전보스 다음스테이지부터 시작하게"). 지도에서 더 이른
   * 마디를 직접 골랐으면(`mapJump`) `pendingStartIndex`가 그 값을 대신한다.
   */
  const startRun = (bow: typeof save.bow, charm: LoadoutPick['charm'] = ''): void => {
    save.bow = bow
    // ── 부적 (game/charms.ts) — 출정하며 산다. 못 사면(훈련치 부족) 부적 없이 떠난다. ──
    // endRun 이 runHp·runArmor 를 맨몸으로 되돌린 **뒤**라 여기서 부적이 그 위에 얹힌다.
    const bought = buyCharm(save, charm)
    const held = runCharmOf(save)
    save.runHp = charmStartHp(held)
    save.runArmor = charmStartArmor(held, save)
    save.runArmorMax = save.runArmor
    if (bought && held !== '') ui.toast(`${charmDef(held).name}을 지녔다: ${charmDef(held).hint}`, GROW_HINT_MS)
    save.runActive = true
    save.runScore = 0
    // 여정 요약은 여정의 것이다 (docs/MEGAHIT.md §8-③). 새 여정은 빈손으로 시작한다.
    save.runTraining = 0
    save.runStars = 0
    save.runBestJung = 0
    // 리듬도 여정의 것이다 — 새 여정에 지난 여정의 몰기를 들고 들어가면 그건 번 게 아니다.
    w.flowHits = 0
    w.molgi = false
    stageIndex = pendingStartIndex ?? homeStage()
    pendingStartIndex = null
    loadStage(save.runArrow)
  }

  /** 새 여정이 나서는 판 (0부터) — 지도에서 고른 자리가 있으면 거기, 없으면 가장 깊은 체크포인트. */
  const homeStage = (): number => (save.mapStart >= 0 ? save.mapStart : checkpointStage(save.bossDepth))

  const beginStage = (): void => {
    if (save.runActive) {
      loadStage(save.runArrow)
      return
    }
    // 활이 연습궁뿐이면 고를 것이 없다 — 1택짜리 출정 화면은 이 게임 스스로 반려한
    // 문법이다 (감사 시작경험 P1). 첫 인터랙션은 화면이 아니라 **쏘기**다.
    if (unlockedBows(save.unlocked).length === 0) {
      startRun('practice')
      return
    }
    choosing = true
    // 닫혀도 되게 — 닫히면 다음 프레임에 다시 열린다 (reopen 주석).
    const open = (): void => ui.loadout((pick) => {
      choosing = false
      reopen = null
      // 고른 순간의 소리. ui/ 는 audio/ 를 직접 import하지 않기로 했으므로(레이어 방향)
      // 화면이 아니라 여기서 낸다 — 어차피 콜백이 정확히 한 번 오는 자리다.
      playUi(sfx, 'press')
      startRun(pick.bow, pick.charm)
    })
    reopen = open
    open()
  }

  /**
   * 여정이 끝났다 (화살 소진 또는 포기). 기록을 갱신하고 종료 화면을 띄운다.
   * 기록은 **줄지 않는다** — 최고 도달 판, 그 여정의 점수.
   */

  /** 실험장 판 — 먼 구석의 더미 하나(빈 판 즉시 클리어 방지)와 넉넉한 화살. */
  const SANDBOX_STAGE = {
    id: 'sandbox',
    title: '샌드박스',
    hint: '실험장: 기록에 남지 않는다',
    seed: 0x0e0e,
    arrows: 12,
    targetScore: 999999,
    wind: 0,
    targets: [{ kind: 'static' as const, x: 47, y: 8.6, r: 0.25, score: 0 }],
  }

  const loadSandbox = (): void => {
    const mods = bowMods(save.bow, save.runArrow, masteryLevel(save.bowHits[save.bow] ?? 0), forgeLevels(save, save.bow))
    resetWorld(w, SANDBOX_STAGE, save.stats, save.runArrow, mods)
    w.bowSkin = save.bow
    w.hp = Math.floor(P.enemy.hpMax)
    w.arrowsLeft = 12
    hud.stars = -1
    hud.endReason = ''
    prevDrawing = input.frame.drawing
    if (prevDrawing) requireFreshPress(w)
  }

  const endRun = (reason: 'defeat' | 'abandon' | 'death'): void => {
    const reached = stageIndex + 1
    // 생애 첫 여정은 '경신'이 아니라 기준점이다 — 1판 실패를 축하하면 말의 무게가 죽는다 (감사).
    const first = save.runCount === 0
    const isNew = !first && reached > save.bestRunStage
    if (isNew) {
      save.bestRunStage = reached
      save.bestRunScore = save.runScore
    }
    // 요약은 화면에 넘긴 **뒤에** 0으로 돌린다 — 새 여정은 startRun이 연다.
    const summary = {
      training: save.runTraining,
      stars: save.runStars,
      jung: save.runBestJung,
      molgi: save.runBestJung >= Math.floor(P.flow.molgiAt),
      nextStage: (pendingStartIndex ?? homeStage()) + 1,
    }
    save.runCount++
    save.runActive = false
    stageIndex = 0
    save.stageIndex = 0
    // 다음 여정은 가득 찬 채로 시작한다.
    save.runHp = Math.floor(P.enemy.hpMax)
    // 갑옷은 **맨몸으로** 시작한다 (game/defense.ts). 체력과 반대인 이유: 체력은 이 게임이
    // 주는 것이고 갑옷은 산 것이다. 산 것을 공짜로 다시 채워 주면 사는 일에 뜻이 없어진다.
    save.runArmor = 0
    save.runArmorMax = 0
    // 부적은 이 여정의 것이었다. 다음 여정은 빈손 — 다시 살지가 다음 출정의 결정이다.
    save.runCharm = ''
    saveNow()
    choosing = true
    // ★ 여기가 형이 짚은 자리다 — 이 화면이 닫히면 **다시 시작할 방법이 하나도 없었다.**
    //   기록은 이미 저장됐으므로(위 saveNow) 다시 여는 것으로 잃는 것은 없다.
    const open = (): void =>
      ui.runOver(reached, save.runScore, save.bestRunStage, isNew, first, reason, summary, () => {
        choosing = false
        reopen = null
        // 재정비 → 출정(활 고르기) → 시작. 활이 하나뿐이면 beginStage가 고르기를 건너뛴다.
        beginStage()
      })
    reopen = open
    open()
  }

  /**
   * 판이 끝났다. 채점 → 훈련치·화살 정산 → 별·누적 기록 → 해금 판정, 이 순서다.
   *
   * 순서가 결과를 바꾼다: awardRun의 '첫 클리어' 판정이 **아직 갱신되지 않은** 별을 읽어야
   * 하고, 해금 판정은 **갱신된** 기록을 읽어야 한다. 사이에 별 갱신이 들어가는 이유다.
   *
   * 화살 소모는 진입 과금이 아니라 **실제로 쏜 만큼**이다 — 켜놓고 자리를 뜬 사람이 손해를
   * 보면 C2 위반이다.
   */
  const finishRun = (): void => {
    const used = granted - w.arrowsLeft
    const shot = used > 0 ? used : 0
    const cleared = w.status === 'cleared'

    GRADE.cleared = cleared
    GRADE.score = w.score
    GRADE.arrowsUsed = shot
    GRADE.arrowsGiven = granted
    GRADE.hits = hits
    GRADE.shots = shot
    GRADE.misses = misses
    GRADE.bestChain = bestChain
    GRADE.bullseyes = bullseyes
    GRADE.bounties = bounties
    // 훈련치 배수는 갈림길 × 부적(노다지). 둘 다 "더 벌러 가는" 선택이라 곱이 맞다.
    const reward = gradeRun(runRng, w.stage, GRADE, forkTrainMul(activeFork) * charmTrainMul(runCharmOf(save)))
    save.runSeed = runRng.state()
    // 화면에도 별을 보낸다. 예전엔 세이브에만 적히고 화면에는 안 왔다 —
    // "별로 클리어 수준을 정해놓을 거면 별도 보여줘야지"(형).
    hud.stars = reward.stars
    hud.endReason = cleared ? '' : w.hp <= 0 ? 'death' : 'defeat'

    RUN.cleared = cleared
    RUN.score = w.score
    RUN.accuracy = shot > 0 ? (shot - misses) / shot : 0
    RUN.arrowsUsed = shot
    RUN.hits = hits
    const gain = awardRun(save, w.stage, RUN, reward)

    // ── 여정 요약 (docs/MEGAHIT.md §8-③) ──
    // 여정 종료 화면이 "무엇이 남았는가"를 말하려면 여정 동안 세어 둔 것이 있어야 한다.
    save.runTraining += gain.training
    if (w.flowHits > save.runBestJung) save.runBestJung = w.flowHits

    // 별은 **줄지 않는다.** 다시 해서 못 받아도 가진 별은 남는다 (성장은 되돌아가지 않는다).
    const id = w.stage.id
    const had = save.stars[id] ?? 0
    // 요약이 세는 건 **새로 얻은** 별이다. 이미 가진 별을 다시 받은 건 얻은 게 아니다.
    if (reward.stars > had) save.runStars += reward.stars - had
    if (reward.stars > had) save.stars[id] = reward.stars

    // ── 자기 최고 시간 (docs/MEGAHIT.md §8-④) ──
    // 별은 3개가 천장이라 이틀이면 끝난다. **시간은 천장이 없는 유일한 축이다.**
    // 깬 판만 센다 — 실패한 판의 '빠른 시간'은 기록이 아니라 포기다.
    // 시계는 sim의 elapsed다 (A1): 탭이 숨으면 sim이 멈추므로 자리를 뜬 시간은 안 센다.
    // 그래서 이 기록은 C2를 어기지 않는다 — 커피 타러 간 사람의 기록이 망가지지 않는다.
    hud.time = w.elapsed
    hud.bestTime = save.bestTime[id] ?? 0
    hud.record = false
    if (cleared && w.elapsed > 0) {
      const t = Math.round(w.elapsed * 100) / 100
      const prev = save.bestTime[id] ?? 0
      if (prev <= 0 || t < prev) {
        save.bestTime[id] = t
        // 첫 기록은 '갱신'이 아니다 — 처음 세운 사람에게 축포를 터뜨리면 그 뒤로 매번
        // 축포가 나와야 말이 된다. 갱신은 **이겨낸 것**이 있을 때만이다.
        hud.record = prev > 0
        hud.bestTime = t
      }
    }
    if (bestChain > save.bestChain) save.bestChain = bestChain
    save.bullseyes += bullseyes
    // 보스 처치 — 활 해금의 유일한 재료 (docs/RUN.md). 해금 판정보다 먼저 세야 그 자리에서 열린다.
    if (cleared && w.stage.targets.some((t) => t.kind === 'boss')) {
      save.bossKills++
      // 깊이는 따로 센다 — 같은 보스를 다시 잡아도 깊어지지 않는다 (stages.ts checkpointStage).
      const cycleNow = Math.floor((stageIndex + 1) / BOSS_EVERY)
      if (cycleNow > save.bossDepth) {
        save.bossDepth = cycleNow
        // 더 깊은 마디를 새로 열었다 — 지도에서 고른 옛 출발점은 이제 뒤에 있다. 새 체크포인트를 따른다.
        save.mapStart = -1
      }
    }
    // 활 숙련의 재료. 판이 끝날 때 한 번에 — 매 명중마다 세이브 객체를 만지지 않는다.
    save.bowHits[save.bow] = (save.bowHits[save.bow] ?? 0) + hits
    if (reward.stars >= 3) save.perfectRuns++

    const fresh = evaluateUnlocks(progressOf(save), save.unlocked)
    for (let i = 0; i < fresh.length; i++) {
      const uid = fresh[i]
      if (uid !== undefined) save.unlocked.push(uid)
    }

    // 여정 점수 — 판별 점수의 합. 종료 화면과 최고 기록이 이 값을 쓴다 (docs/RUN.md).
    save.runScore += w.score

    // ── 첫 성장 안내 (2026-09-02) ──
    // 형의 여자친구는 11판까지 성장 화면을 한 번도 안 열었다. 버튼 위의 점 하나는 처음 보는
    // 사람에게 아무 말도 아니다. **처음 올릴 수 있게 되는 그 판**에 한 줄, 딱 한 번 (C1 —
    // 모달이 아니다). 그 뒤로는 점과 재정비 화면이 맡는다.
    const growHint = !save.seenGrowHint && canGrow(save)
    if (growHint) save.seenGrowHint = true

    saveNow()
    if (growHint) ui.toast('돈이 쌓였다: 아래 성장(Tab)에서 근력을 올릴 수 있다', GROW_HINT_MS)
    ui.progressed()
    // 별·위업까지 한 줄로. 결과 화면에 가두지 않는다 (C1).
    ui.runGain(rewardLine(reward), gain.leveled)
    if (fresh.length > 0) {
      ui.unlocked(fresh)
      playUi(sfx, 'unlock')
    }

    // ── 보스 보급 (docs/RUN.md · game/supply.ts) ──
    // 보스를 잡으면 3택 — 특수살 재고의 유일한 큰 획득처다. 몇 번째 보스인가가 풀을 정한다.
    if (cleared && w.stage.targets.some((t) => t.kind === 'boss')) {
      const cycle = Math.max(1, Math.floor((stageIndex + 1) / BOSS_EVERY))
      const offer = rollSupply(runRng, cycle)
      const bundle = rollSupplyCount(runRng)
      save.runSeed = runRng.state()
      // 잃은 체력이 있으면 회복 카드가 선다 — 체력을 되찾는 유일한 길 (형의 주문).
      const hpMax2 = Math.floor(P.enemy.hpMax)
      const heal = save.runHp < hpMax2 ? Math.floor(P.enemy.healReward) : 0
      choosing = true
      const open = (): void => ui.supply(offer, bundle, heal, (id) => {
        choosing = false
        reopen = null
        playUi(sfx, 'press')
        if (id === 'heal') {
          save.runHp = Math.min(hpMax2, save.runHp + heal)
          w.hp = save.runHp
          ui.toast(`숨을 골랐다: 기력 +${heal}`, 2200)
        } else {
          // 처음 받는 살이면 어디서 드는지 말한다 (형의 동생: "활성화시킨 다음에 쓰라고 나오면").
          // 살통 버튼은 armedArrows 에 들어올 때까지 숨 쉰다 (ui/quiver.ts).
          const first = !Number.isFinite(Math.floor(save.arrowStock[id] ?? Number.NaN))
          save.arrowStock[id] = Math.floor(save.arrowStock[id] ?? 0) + bundle
          if (first) ui.toast(`${arrowName(id)} ${bundle}발: 왼쪽 아래 살통에서 누르면 든다. 들고 쏘면 1발씩 준다`, NEW_ARROW_HINT_MS)
        }
        saveNow()
      })
      reopen = open
      open()
    }

    // 체력은 다음 판으로 이어진다. 죽었으면(0) endRun이 처리한다.
    save.runHp = Math.max(0, w.hp)
    // 갑옷도 같다 — 이 판에서 깎인 만큼 줄어든 채로 다음 판에 따라간다 (game/defense.ts).
    save.runArmor = Math.max(0, w.armor)
    save.runArmorMax = Math.max(0, w.armorMax)

    // ★ 패배 = 여정 종료 (docs/RUN.md). 화살이 바닥났거나(defeat) 쓰러졌다(death).
    // 보상 정산(위) 뒤에 와야 마지막 판의 별·훈련치를 잃지 않는다.
    if (!cleared) endRun(w.hp <= 0 ? 'death' : 'defeat')
  }

  const tick = (now: number): void => {
    raf = 0
    // 숨은 탭에서는 다음 프레임을 예약하지 않는다 (제약 C3). 이 게임의 최우선 규칙이다.
    if (!wanted || document.hidden || landscapeBlocked()) return
    // 본문보다 먼저 예약해 둔다. 렌더에서 예외가 나도 루프가 통째로 죽지는 않게.
    raf = requestAnimationFrame(tick)

    const realDt = last === 0 ? 0 : (now - last) / 1000
    last = now

    // 고르기를 기다리는데 화면이 사라졌다 — 다시 연다 (reopen 주석). 이 한 줄이 없으면
    // 화면 하나가 닫히는 것으로 게임이 통째로 굳는다. 다시 열어도 안 열리는 경우(다른 흐름
    // 모달이 이미 떠 있는 경우)에는 ui.paused()가 참이라 여기 들어오지 않는다.
    if (choosing && reopen !== null && !ui.paused()) reopen()

    // 성장 화면이 열려 있으면 sim을 세운다. 읽는 동안 스태미나가 빠지거나 판이 끝나면 배신이다.
    const wantPause = ui.paused()
    if (wantPause !== paused) {
      paused = wantPause
      // 패널을 여는 순간 당기던 시위는 발사 없이 되돌린다 (C2와 같은 이유).
      if (paused) cancelDraw(w)
      acc = 0
    }

    if (paused) {
      // 패널 뒤에서 눌렸다 떼인 것으로 오해해 다음 판으로 넘어가면 안 된다.
      prevDrawing = input.frame.drawing
    } else if (
      getHitStopMs(renderer) > 0 &&
      // **손을 뗀 동안에만 멈춘다.** 화살은 0.23초면 과녁에 닿는데 사람은 발사 직후 바로
      // 다음 발을 당기기 시작하므로(당김 0.38초), 명중은 거의 매번 다음 당김 도중에 터진다.
      // 거기서 sim을 세우면 시위가 42~130ms 얼어붙어 놓은 프레임에 화살이 안 나간다 (feel-lens 1).
      // 결정론은 그대로다 — 스텝 자체는 같고 실시간 배치만 달라진다.
      w.archer.phase !== 'drawing' &&
      w.archer.phase !== 'full'
    ) {
      // 히트스톱: sim만 멈추고 렌더는 계속 돈다.
      // 멈춘 동안 시간을 쌓지 않는다. 쌓으면 풀리는 순간 sim이 순간이동한다.
      acc = 0
    } else {
      const maxFrame = w.dt * P.sim.maxCatchUpSteps
      // ── '한 발' — 마지막 하나를 향해 화살이 날 때 시간이 늘어진다 (docs/MEGAHIT.md §2) ──
      // 히트스톱과 같은 급의 값이다: **스텝 수는 그대로고 벽시계 배치만 달라진다.**
      // 그래서 결정론(A1)은 무사하다 — 같은 시드는 여전히 같은 판이다.
      const one = getOneShot(renderer)
      const scale = one > 0 ? 1 + (P.render.oneShotScale - 1) * one : 1
      const dtIn = realDt * scale
      // 탭 복귀·긴 GC로 realDt가 튀어도 여기서 잘린다.
      acc += dtIn < maxFrame ? dtIn : maxFrame

      let steps = 0
      while (acc >= w.dt && steps < P.sim.maxCatchUpSteps) {
        step(w, input.frame)
        // 콤보의 봉우리는 **스텝마다** 집는다. 프레임 끝에서 한 번 보면 같은 프레임 안에서
        // 연쇄가 이어졌다 끊긴(miss) 경우의 최댓값을 통째로 놓친다.
        if (w.combo > bestChain) bestChain = w.combo
        // 스텝 경계를 입력에 알린다. 한 프레임 안에서 눌렀다 뗀 짧은 클릭이
        // 통째로 삼켜지지 않게 하는 래치가 여기서 풀린다 (pointer.ts).
        input.endStep()
        acc -= w.dt
        steps++
      }
      // 따라잡기 포기. 느린 기기에서 매 프레임 빚이 불어나는 나선형 죽음을 끊는다.
      if (steps >= P.sim.maxCatchUpSteps) acc = 0
      // 판이 실제로 돌아간 시간만 센다. 결과 화면에 멈춰 있거나 패널을 열어둔 시간은
      // 자리를 비운 것과 다르지 않으므로 축적으로 넘긴다.
    }

    // 이번 프레임에 쌓인 판 기록을 센다. 소리·이펙트와 같은 배열을 읽되 비우지 않는다 —
    // 비우는 건 이 함수의 맨 끝이다.
    for (let i = 0; i < w.events.length; i++) {
      const ev = w.events[i]
      if (ev === undefined) continue
      if (ev.t === 'release') {
        // ── 특수살 소모 — 쏜 발만큼 (docs/RUN.md 4장) ──
        // 분열 자식·사슬 도약은 release가 아니라 여기 안 걸린다. 이 발의 결과물이니까.
        const kind = w.arrowKind
        // '화공'으로 받은 살은 공짜다 — 재고를 깎지 않고, 떨어질 일도 없다.
        if (kind !== DEFAULT_ARROW && kind !== freeArrow) {
          const left = Math.floor(save.arrowStock[kind] ?? 0) - 1
          save.arrowStock[kind] = left > 0 ? left : 0
          if (left <= 0) {
            // 살통이 비었다 — 유엽전으로 바꿔 든다. 다음 발이 조용히 증발하면 배신이다.
            save.runArrow = DEFAULT_ARROW
            armArrow(w, DEFAULT_ARROW)
            ui.toast('살통이 비었다: 유엽전으로', 2200)
          }
          // 저장은 하지 않는다 (A3: 판 종료·탭 이탈뿐). 화면(살통 버튼)만 깨운다.
          pokeSave(save)
        }
      } else if (ev.t === 'hit') {
        hits++
        // 적 몸통 명중은 '정중앙'이 아니다 — 과녁의 정중앙과 적의 헤드샷만 집계한다.
        if ((!ev.foe && ev.accuracy >= bullseyeAcc()) || ev.head) bullseyes++
      } else if (ev.t === 'bounty') {
        // 금관 사수를 머리로 눕혔다 — 채점(rewards.ts 현상금)으로 간다.
        bounties++
        playUi(sfx, 'unlock')
      } else if (ev.t === 'miss') {
        // 아무것도 못 맞히고 사라진 화살. ballistics가 이때만 miss를 뱉는다 —
        // 셋을 꿰뚫고 착지한 화살도, 분열 자식의 낙하도 여기 안 걸린다 (축은 '쏜 발'이다).
        misses++
      }
      // (연사 안내 토스트는 없앴다 — 2026-09-11. 눈금과 함께 화면에서 내렸다.
      //  render/hud.ts 의 같은 날짜 주석 참고. 효과는 손이 느끼면 되고, 말은 필요 없다.)
    }

    // 종료는 한 번만 정산한다. 그리고 **결과가 더 뒤집힐 여지가 없을 때까지 기다린다** —
    // 클리어는 마지막 과녁이 쓰러진 그 스텝에 즉시 판정되지만, 그 뒤로도 날아가던 화살과
    // 낙하 중인 공중 과녁이 연쇄로 점수를 더 올린다. status 전이 프레임에 스냅샷을 뜨면
    // 1-10의 연쇄 점수가 통째로 기록에서 빠진다 (화면 756점, 저장 452점).
    if (!awarded && w.status !== 'playing' && isSettled(w)) {
      if (sandbox) {
        // 실험장 — 정산 없이 판만 새로 편다.
        loadSandbox()
      } else {
        awarded = true
        finishRun()
      }
    }

    // 에지는 멈춰 있어도 소진한다. 안 그러면 패널을 닫는 순간 아까 누른 R이 뒤늦게 터진다.
    // R = **여정 포기** (docs/RUN.md). 로그라이크에서 판 재시도는 치트라 재시작 키는 없다.
    // 실수 한 번이 기록을 지우면 안 되니 두 번째 R까지 ABANDON_MS 안에 눌러야 한다.
    if (input.takeRestart() && !paused && !choosing && w.status === 'playing') {
      const now = performance.now()
      if (now - abandonArm < ABANDON_MS) {
        abandonArm = 0
        cancelDraw(w)
        endRun('abandon')
      } else {
        abandonArm = now
        // 토스트 수명 = 무장 시간. 안내가 상태보다 오래 살면 거짓말이 된다 (감사 UI P1).
        ui.toast('R 한 번 더: 이 여정을 접는다', ABANDON_MS)
      }
    }

    // 갈림길 2택 (docs/MEGAHIT.md §3) — 판이 끝나면 카드 둘이 뜬다 (형: "텍스트로 선택하게
    // 하는 게임이 어딨냐" — 캔버스 힌트+숫자키였던 첫 구현을 버리고 보급 3택과 같은 카드로).
    // choosing이 열쇠다: 여기서 true로 만드는 순간 아래 '결과 화면' 블록도, 이 블록 자신도
    // (다음 프레임부터 !choosing이 거짓이라) 다시 안 돈다 — 카드가 정확히 한 번만 뜬다.
    if (!paused && !choosing && w.status === 'cleared' && hasFork(stageIndex + 2)) {
      choosing = true
      // 다음 판의 실제 배치를 보고 카드를 고른다 — 못 얹는 카드(과녁이 하나뿐인 판의
      // 화약고 등)는 애초에 안 뜬다. 판 번호가 같으면 언제나 같은 두 장이다 (game/forks.ts).
      const next = Math.min(stageIndex + 1, MAX_STAGE_INDEX)
      const opts = forkOptions(stageIndex + 2, getStage(next), lastForkKey)
      lastForkKey = forkPairKey(opts)
      const open = (): void => ui.fork(opts, (i) => {
        choosing = false
        reopen = null
        playUi(sfx, 'press')
        forkPick = opts[i] ?? null
        if (stageIndex < MAX_STAGE_INDEX) stageIndex++
        armFork = true
        beginStage()
      })
      reopen = open
      open()
    }

    // 결과 화면에 가두지 않는다 (제약 C1). 다시 누르는 순간 바로 다음 판. 확인 버튼 없음.
    // 갈림길이 있는 판은 위 카드가 그 자리를 대신하므로(choosing=true라 여기 안 들어온다),
    // 이 블록에 남는 건 보스 직전(카드 없음)과 패배 정산뿐이다.
    const drawingNow = input.frame.drawing
    if (!paused && !choosing && w.status !== 'playing' && drawingNow && !prevDrawing) {
      // 클리어면 다음 판. ★ 40판이 끝나도 멈추지 않는다 — endless.ts 가 계속 구워 준다.
      // 패배면 정산이 끝나기를 기다리지 않고 여기서 정산한다 — endRun까지 finishRun이 한다.
      if (w.status === 'cleared') {
        if (stageIndex < MAX_STAGE_INDEX) stageIndex++
        beginStage()
      } else if (!awarded) {
        awarded = true
        finishRun()
      }
    } else if (!paused) {
      prevDrawing = drawingNow
    }

    // 방어 버튼줄에 지금 상태를 알린다 (game/defense.ts). **바뀌었을 때만** 화면이 깨어난다 —
    // 방패 내구는 sim 안에서 줄어드는 값이라 세이브 통지(onSaveChanged)로는 못 잡는다.
    syncDefense(
      !paused && !choosing && w.status === 'playing' && !sandbox,
      w.shield, w.shieldMax, w.armor, w.armorMax, arrowsBought,
    )

    hud.muted = sfxMuted(sfx)
    // 소리가 열리지 않은 채로 판이 돌고 있으면 화면이 그 사실을 말한다 (형: "또 소리가 안난다").
    // 자동재생 정책은 **조용히** 실패한다 — 아무 말도 없으면 게임이 고장 난 걸로 보인다.
    // 한 프레임 늦게 열리는 건 정상이므로(resume은 비동기) 1초 넘게 잠겨 있을 때만 말한다.
    silentFrames = hud.muted || sfxLive(sfx) ? 0 : silentFrames + 1
    hud.silent = silentFrames > SILENT_FRAMES
    // 갈림길이 있는 판은 카드가 이미 그 자리를 말하므로 캔버스 힌트가 필요 없다.
    hud.toast = w.status !== 'cleared' || hasFork(stageIndex + 2) ? '' : HINT_BOSS

    // draw 안에서 이펙트·카메라가 이번 프레임의 이벤트를 읽는다.
    // 그래서 명중 반응이 한 프레임도 늦지 않는다 (feel-lens 4항).
    try {
      // 소리가 죽어도 화면은 계속 돌아야 한다. WebAudio는 기기마다 실패 방식이 다르다.
      try {
        pumpSfx(sfx, w)
        updateSfx(sfx, w, realDt)
      } catch {
        /* 이번 프레임 소리를 포기할 뿐이다 */
      }
      renderer.draw(w, acc / w.dt, realDt, hud)
    } finally {
      // 읽고 나면 루프가 비운다. 소비자가 비우면 두 번째 소비자가 굶는다.
      // draw가 던져도 반드시 비운다 — 안 비우면 pumpEvents가 매 tick 누적분을 통째로
      // 재처리해 파티클 스폰이 눈덩이가 되고, 보이는 탭에서 CPU가 폭주한다 (C3).
      w.events.length = 0
    }
  }

  const schedule = (): void => {
    if (raf !== 0 || !wanted || document.hidden || landscapeBlocked()) return
    // 복귀 첫 프레임의 realDt를 0으로 만든다. 자리를 비운 실시간을 sim으로 몰아 돌리지 않는다 (A3).
    last = 0
    acc = 0
    raf = requestAnimationFrame(tick)
  }

  const halt = (): void => {
    if (raf !== 0) {
      cancelAnimationFrame(raf)
      raf = 0
    }
    last = 0
    acc = 0
  }

  const onHidden = (): void => {
    // 당기던 중이었으면 발사 없이 되돌린다. 복귀 첫 스텝이 화살을 태우면 C2 위반이다.
    cancelDraw(w)
    halt()
    // 여기서부터가 '비접속'이다 — 주는 것 없이 떠나는 시각만 찍는다 (saveNow 안의 present).
    saveNow()
  }

  const onVisibility = (): void => {
    if (document.hidden) onHidden()
    else {
      // 자리를 비운 동안 쌓인 것을 먼저 받는다 (A3). 시뮬레이션을 몰아 돌리지 않고 산수로만 정산한다.
      settle()
      // 자리를 비운 동안 팔은 쉬었다. 복귀 첫 클릭이 스태미나 부족으로 삼켜지면
      // "복귀 3초 안에 첫 발"(C1)이 깨진다.
      restArcher(w)
      schedule()
    }
  }

  /**
   * 자동재생 정책상 사용자 제스처 한 번 전에는 어떤 소리도 못 낸다.
   * (M 키 토글은 audio/sfx.ts가 직접 듣는다 — 여기 중복 금지)
   *
   * ★ **캔버스가 아니라 창 전체에서, 캡처 단계로 듣는다** (2026-08-31, 형: "왜 소리가
   *   안나는지 모르겠다"). 예전에는 canvas 의 pointerdown 만 들었다. 그런데 이 게임의
   *   첫 터치는 폰에서 거의 언제나 **DOM 버튼**이다 — 화면 아래 조작 바, 갈림길 카드,
   *   성장 화면, 그리고 이제 오프닝 화면. 그 탭은 캔버스에 닿지 않으므로 AudioContext 가
   *   영영 안 열린다. 버튼이 이벤트를 멈춰 세워도 놓치지 않게 **캡처 단계**에서 듣는다.
   *
   * ★★ **한 번 열어보고 문을 닫지 않는다** (2026-09-03, 형: "또 소리가 안난다").
   *   `ctx.resume()` 은 **비동기**다. 제스처 안에서 불러도 브라우저가 거절하거나
   *   (정책 · 기기 · bfcache 복귀) 늦게 풀리는 일이 있는데, 예전 코드는 첫 눌림에서
   *   리스너를 떼어버렸다. 그러면 synth 는 만들어졌는데 `ctx.state` 가 영원히
   *   'suspended' 로 남고, synthLive() 가 false라 **그 세션의 모든 소리가 조용히 사라진다.**
   *   이제 문지기는 **소리가 진짜로 살아날 때까지** 남는다 — 살아 있으면 즉시 되돌아가므로
   *   (필드 두 개 읽기) 매 눌림의 비용은 사실상 0이다. 음소거 중이면 ensure가 알아서
   *   되돌아간다 — 형이 끈 것을 여기서 켜지 않는다 (C3).
   *   프로브: tools/probe-sound.ts
   */
  const onFirstGesture = (): void => {
    if (sfxLive(sfx)) return
    unlockSfx(sfx)
  }

  // 세이브가 바뀌면(판 보상·오프라인 정산·성장 화면) 스탯과 HUD를 맞춘다.
  // 매 프레임 폴링하지 않기 위한 유일한 장치다.
  const unsubscribe = onSaveChanged(() => {
    // 판 도중 스탯이 오르는 건 사용자가 직접 성장 화면에서 누른 결과다. 즉시 반영해야
    // "올렸는데 활이 그대로다"가 안 된다. (리플레이 녹화가 붙으면 입력 이벤트로 기록해야 한다.)
    applyStats()
    syncHud()
  })

  applyStats()
  syncHud()
  // 첫 판의 지급량·집계를 세운다. createWorld는 stage.arrows를 그대로 넣어두기 때문이다.
  // (start()에서 beginStage가 다시 세우지만, 그 전에 한 프레임이라도 그려질 수 있다.)
  granted = grantArrows(save, w.stage)
  w.arrowsLeft = granted
  hud.arrow = arrow === DEFAULT_ARROW ? '' : arrowName(arrow)

  /** 이 세션에서 판을 한 번이라도 시작했는가. 첫 start()에서만 드래프트를 연다. */
  let opened = false

  const releaseRotation = onGameRotation(() => {
    if (landscapeBlocked()) { cancelDraw(w); halt() }
    else schedule()
  })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onHidden)
  // 캡처 단계 — 버튼이 이벤트를 멈춰도 첫 제스처는 반드시 여기 먼저 닿는다.
  window.addEventListener('pointerdown', onFirstGesture, true)
  // pointerdown 을 안 내는 옛 사파리를 위한 두 번째 문. 둘 다 한 번만 열고 사라진다.
  window.addEventListener('touchstart', onFirstGesture, true)
  window.addEventListener('keydown', onFirstGesture)

  return {
    start(): void {
      wanted = true
      // 켜자마자 3택. HOOK.md 3장의 루프가 "탭 복귀 → 드래프트 → 한 판"이다.
      // 해금이 없으면 draftNeeded가 false라 화면이 아예 안 뜬다 — 새 사람은 곧바로 판이다 (C1).
      if (!opened) {
        opened = true
        beginStage()
      }
      schedule()
    },
    stop(): void {
      wanted = false
      halt()
    },
    muted(): boolean {
      return sfxMuted(sfx)
    },
    toggleMute(): void {
      toggleMute(sfx)
      hud.muted = sfxMuted(sfx)
    },
    resize(): void {
      // 매 프레임 부르면 안 된다 — 렌더러가 배경 그라디언트를 다시 만든다 (A5 할당 0).
      renderer.resize()
    },
    sandboxEnter(): void {
      if (sandbox) return
      sandbox = true
      loadSandbox()
    },
    sandboxExit(): void {
      if (!sandbox) return
      sandbox = false
      // 하던 여정의 그 판으로 돌아간다. 여정이 없었으면 출정 화면으로.
      if (save.runActive) loadStage(save.runArrow)
      else beginStage()
    },
    sandboxSpawn(kind: string): void {
      if (!sandbox) return
      // 게임 레이어라 Math.random 허용 — 실험장은 결정론의 세계 밖이다.
      const rx2 = 14 + Math.random() * 22
      const ry2 = 1 + Math.random() * 4
      if (kind.startsWith('boss-')) {
        // 여덟 귀신 전부 (2026-09-10). 치수는 game/stages.ts bossStage 의 그것과 맞춘다 —
        // 실험장에서 본 놈과 판에서 만난 놈이 다르면 실험장은 거짓말을 하는 것이다.
        const look = Number(kind.slice(5))
        const crit = Math.floor(P.target.bossCritDmg)
        const base = Math.floor(P.target.bossHp)
        const R = [1.7, 1.6, 1.15, 1.45, 2.3, 1.3, 1.9, 1.5]
        const HP = [base, crit * 2, Math.max(Math.floor(crit * 1.3), Math.floor(base * 0.55)),
          Math.max(Math.floor(crit * 1.3), Math.floor(base * 0.6)),
          Math.max(crit * 2, Math.floor(base * 1.3)),
          Math.max(Math.floor(crit * 1.2), Math.floor(base * 0.55)),
          crit * 2, Math.max(Math.floor(crit * 1.5), Math.floor(base * 0.85))]
        const SPD = [1, 1, 1, P.sandbox.bossLook3SpeedMul, 0.7, 1.9, 1, 1]
        sandboxAdd(w, {
          kind: 'boss', x: 34, y: look === 4 ? 3.4 : 2.6,
          r: R[look] ?? 1.6, hp: HP[look] ?? base,
          armored: look === 1 || look === 6, look,
          speed: P.target.bossSpeed * (SPD[look] ?? 1),
          score: 150,
        })
      } else if (kind === 'archer' || kind === 'archer-armored') {
        sandboxAdd(w, {
          kind: 'archer', x: rx2 + 6, y: 0.72, r: 0.65,
          hp: Math.floor(P.enemy.archerHp), armored: kind === 'archer-armored',
          fireDelay: 2.5, score: 100,
        })
      } else if (kind === 'charger') {
        sandboxAdd(w, { kind: 'charger', x: 34, y: 1.5, r: 0.6, score: 50 })
      } else if (kind === 'moving') {
        sandboxAdd(w, { kind: 'moving', x: rx2, y: 2 + ry2 * P.sandbox.spreadLow, r: 0.55, ampY: 1.2, freq: 0.3, score: 100 })
      } else if (kind === 'aerial') {
        sandboxAdd(w, { kind: 'aerial', x: rx2, y: 4.5 + ry2 * 0.5, r: 0.55, score: 100 })
      } else if (kind === 'hwacha') {
        // 화차 — 신기전을 부채꼴로 (2026-09-10). 실험장에서도 판과 같은 치수여야 한다.
        sandboxAdd(w, {
          kind: 'archer', look: 4, x: rx2 + 6, y: 0.8, r: 0.8,
          hp: Math.floor(P.enemy.convertHp), volley: Math.floor(P.enemy.volleyShots),
          fireDelay: 3, firePeriod: P.enemy.shootEvery * P.enemy.hwachaPeriodMul, score: 200,
        })
      } else if (kind === 'gunner') {
        // 총통수 — 판과 같은 치수여야 실험장이 판을 대신한다.
        sandboxAdd(w, {
          kind: 'archer', look: 5, x: rx2 + 6, y: 0.72, r: 0.65,
          hp: Math.floor(P.enemy.convertHp), aimMul: P.enemy.gunnerAim,
          fireDelay: 2.5, firePeriod: P.enemy.shootEvery * P.enemy.gunnerPeriodMul, score: 160,
        })
      } else if (kind === 'slinger') {
        // 투석군 — **땅에 선다** (무릿매를 돌릴 자리가 머리 위에 있어야 한다).
        sandboxAdd(w, {
          kind: 'archer', look: 6, x: rx2 + 6, y: 0.68, r: 0.68,
          hp: Math.floor(P.enemy.convertHp),
          fireDelay: 3, firePeriod: P.enemy.shootEvery * P.enemy.slingerPeriodMul, score: 170,
        })
      } else if (kind === 'window' || kind === 'peek' || kind === 'drone') {
        // 11판+ 전환 변종들 (stages.ts convertToFoes와 같은 문법).
        const look = kind === 'window' ? 1 : kind === 'peek' ? 2 : 3
        sandboxAdd(w, {
          kind: 'archer', look, x: rx2 + 4, y: look === 3 ? 5 + ry2 * P.sandbox.spreadLow : 2.5 + ry2 * 0.5,
          r: look === 3 ? 0.6 : 0.63, hp: Math.floor(P.enemy.convertHp),
          fireDelay: 3, firePeriod: P.enemy.shootEvery,
          ampX: look === 3 ? 1.4 : 0, freq: look === 3 ? 0.18 : 0, score: 120,
        })
      } else if (kind === 'bonus-heal') {
        sandboxAdd(w, { kind: 'bonus', x: rx2, y: 3 + ry2 * 0.5, r: 0.7, heal: 20, score: 50 })
      } else if (kind === 'bonus') {
        sandboxAdd(w, { kind: 'bonus', x: rx2, y: 3 + ry2 * 0.5, r: 0.7, give: 2, score: 50 })
      } else if (kind === 'bomb') {
        // 폭탄 하나 + 반경 안에 딸린 과녁 셋 — 맞히는 순간 셋이 같이 죽어야 "폭탄"이 보인다.
        const sp = P.sandbox.bombSpread
        sandboxAdd(w, { kind: 'static', x: rx2, y: 2, r: 0.55, score: 100, bomb: true })
        sandboxAdd(w, { kind: 'static', x: rx2 + sp, y: 2.2, r: 0.5, score: 100 })
        sandboxAdd(w, { kind: 'static', x: rx2 - sp, y: 1.8, r: 0.5, score: 100 })
        sandboxAdd(w, { kind: 'static', x: rx2, y: 0.8, r: 0.5, score: 100 })
      } else {
        sandboxAdd(w, { kind: 'static', x: rx2, y: 1 + ry2 * P.sandbox.spreadHigh, r: 0.55, score: 100 })
      }
    },
    sandboxRefill(): void {
      if (!sandbox) return
      w.arrowsLeft += 10
      w.hp = Math.floor(P.enemy.hpMax)
    },
    sandboxJump(no: number): void {
      // 실제 여정 이동 — 개발 중 수십 판을 깨러 가지 않기 위한 문 (형의 주문).
      sandbox = false
      stageIndex = Math.max(0, Math.floor(no) - 1)
      save.runActive = true
      loadStage(save.runArrow)
    },
    steady(on: boolean): void {
      input.setSteady(on)
    },
    /** 패링 — 화면 버튼이 누른다 (ui/parry.ts). F 키와 같은 축이다. */
    parry(on: boolean): void {
      input.setParry(on)
    },
    /** 지금 휘두를 수 있는가 — 화면 버튼이 **거짓말하지 않게** 물어본다 (ui/parry.ts). */
    parryReady(): boolean {
      return w.archer.parryCool <= 0
    },
    /**
     * 판 도중에 방어를 산다 (game/defense.ts · 형: "게임플레이 도중에 방어벽이나 방어구 구매").
     *
     * 훈련치를 깎는 것은 defense.ts 가, **월드에 세우는 것은 여기가** 한다 (레이어 방향 A1 —
     * ui 는 sim 을 모르고, defense.ts 는 판이 도는 줄 모른다). 살 수 없으면 false 를 돌려
     * 화면이 이유를 말하게 한다.
     *
     * 결정론(A1): 여기서 건드리는 것은 w.shield / w.armor 뿐이고 둘 다 난수를 안 쓴다.
     * 스탯 변경(applyStats)이 이미 같은 자리에서 같은 방식으로 판 도중에 들어간다.
     */
    buyDefense(id: DefenseId): boolean {
      if (!spendForDefense(save, id, defenseState())) return false
      if (id === 'shield') {
        w.shieldMax = shieldHp()
        w.shield = w.shieldMax
      } else if (id === 'arrow') {
        // 살통에 한 발. granted 도 같이 올린다 — 소모(granted - arrowsLeft)가 산 발을 쏜 것으로
        // 잘못 세지 않게. 산 발은 보유분(save.arrows)에서 빠지지 않는다 — 그건 이미 훈련치로 낸 값이다.
        w.arrowsLeft += 1
        granted += 1
        arrowsBought += 1
      } else {
        w.armor = save.runArmor
        w.armorMax = save.runArmorMax
        w.armorLook = armorKind(armorKindOf(save)).look
        w.armorGrade = armorLevel(save, armorKindOf(save))
      }
      playUi(sfx, 'press')
      return true
    },
    ui(kind: UiSound): void {
      playUi(sfx, kind)
    },
    /**
     * 지도에서 고른 마디부터 새 여정을 연다.
     *
     * 2026-08-31 (형: "지도에서 해당 스테이지로 가는게 나는 안된다. 제대로 만든거 맞는지 확인해"):
     * **안 됐던 게 맞다.** 여기가 `save.runActive` 면 그냥 돌아섰는데, 여정은 출정하는 순간
     * 켜져서 죽거나 접기 전엔 안 꺼진다 — 즉 **지도를 볼 만한 상황에서는 언제나 막혀 있었다.**
     * 기능이 있는 척만 하고 있었던 것이다.
     * 이제 진행 중이면 그 여정을 접고(endRun) 고른 자리에서 새로 연다. 지도 쪽에서 두 번
     * 눌러 확인을 받으므로(ui/map.ts) 실수로 여정을 잃지 않는다.
     */
    mapJump(index: number): void {
      if (sandbox) return
      const to = Math.max(0, Math.floor(index))
      // ★ 고른 자리는 **남는다** (2026-09-20, 형: "맵에서 내가 특정 스테이지 골랐는데 왜 계속 게임시작할때마다 141판으로
      //   돌아간다 라고 되어있냐"). 예전엔 고른 판이 그 한 번만 쓰이고, 결과 화면의 문구와 그다음 여정은 늘 체크포인트였다 —
      //   고른 사람은 죽을 때마다 지도를 다시 열어야 했다. 이제 다른 자리를 고르거나 더 깊은 보스를 잡기 전까지 여기서 다시 나선다.
      save.mapStart = to
      // endRun 보다 **먼저** 적는다 — 결과 화면의 '○판으로 돌아간다'가 이 값을 읽는다.
      pendingStartIndex = to
      if (save.runActive) {
        // endRun 이 결과 화면을 띄우고, 거기서 '출정'이 위의 pendingStartIndex 를 집어간다.
        endRun('abandon')
        return
      }
      beginStage()
    },
    dispose(): void {
      unRearm()
      wanted = false
      halt()
      unsubscribe()
      releaseRotation()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHidden)
      window.removeEventListener('pointerdown', onFirstGesture, true)
      window.removeEventListener('touchstart', onFirstGesture, true)
      window.removeEventListener('keydown', onFirstGesture)
      sfx.dispose()
      input.dispose()
      renderer.dispose()
    },
  }
}
