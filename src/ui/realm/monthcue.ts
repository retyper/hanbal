/**
 * 소식판이 열릴 때의 소리 하나 — 그 달의 가장 큰일 (12-26 점검: 굶주려도 · 개척민이 흩어져도 · 이웃 나라가 무너져도 조용했다).
 * 한 달에 하나만 낸다. 큰 장(bigCard) · 전장 결과 판 · 혼례 같은 장면은 저마다 제 소리를 내므로, 거기서 말한 줄은 앱이 빼고 준다. 판을 읽기만 한다.
 */
import type { ReportLine } from '../../realm/types.ts'
import { P } from '../../tune/params.ts'
import { lineGoods, relTurn } from './lineicon.ts'
import { SCENE_SOUND, type Slot } from './sound.ts'

export interface MonthCue { readonly slot: Slot; readonly vol: number }
export interface MonthSeen {
  /** 소식판이 직접 말하는 줄 (큰 장이 말한 줄은 빠졌다) */
  readonly lines: readonly ReportLine[]
  readonly me: string
  /** 소식판 머리 그림 (event-…) */
  readonly scene?: string | undefined
  /** 이 달에 무너진 나라 — 우리가 무너뜨렸나 */
  readonly fell?: 'us' | 'other' | undefined
  /** 소식판에 싸움 카드가 있나 (전장에서 본 싸움은 결과 판이 이미 울렸다) */
  readonly battle?: boolean
}

/** 우리에게 나쁜 작은 일 — 낮은 북 하나 */
function hurts(l: ReportLine, me: string): boolean {
  switch (l.kind) {
    case 'partyLost': case 'scatter': case 'mystery': return l.faction === me
    case 'plot': return l.faction !== me && l.caught && l.ok && (l.target === me || l.other === me)
    case 'envoy': return l.from === me && !l.accepted
    case 'scout': return l.faction === me && l.detected
    case 'relation': return (l.a === me || l.b === me) && l.by !== me && relTurn(l) !== 'ally' && relTurn(l) !== 'truce'
    default: return false
  }
}

export function monthCue(x: MonthSeen): MonthCue | null {
  const R = P.realm
  if (x.battle === true) return { slot: 'war_drums', vol: R.repCueVol }
  if (x.lines.some((l) => l.kind === 'hunger' && l.faction === x.me)) return { slot: 'bad_big', vol: R.repCueVol }
  if (x.fell === 'us') return { slot: 'horn_victory', vol: R.repCueVol }
  if (x.fell === 'other' || x.lines.some((l) => hurts(l, x.me))) return { slot: 'bad_small', vol: R.repCueVol }
  const scene = x.scene !== undefined ? SCENE_SOUND[x.scene] : undefined
  if (scene !== undefined) return { slot: scene, vol: R.repCueVol }
  // 옥의 장수 마음이 무너졌다 · 우리 청을 받아들였다 · 상단이 들렀다 · 얻은 물자가 있다
  if (x.lines.some((l) => l.kind === 'persuade' && l.faction === x.me && l.step === 'waver')) return { slot: 'woo_break', vol: R.repCueVol }
  if (x.lines.some((l) => l.kind === 'envoy' && l.from === x.me && l.accepted)) return { slot: 'envoy', vol: R.repCueVol }
  const gain = x.lines.some((l) => (l.kind === 'merchant' && l.faction === x.me && l.come) || (l.kind !== 'harvest' && lineGoods(l, x.me).some(([, n]) => n > 0)))
  if (gain) return { slot: 'coins', vol: R.repCueVol }
  // 옥의 장수가 또 고개를 저었다 — 달마다 있을 수 있어 가장 낮은 자리에 작게
  return x.lines.some((l) => l.kind === 'persuade' && l.faction === x.me && l.step === 'refuse') ? { slot: 'bad_small', vol: R.repCueVol / 2 } : null
}
