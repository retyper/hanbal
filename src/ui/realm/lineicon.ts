/**
 * 보고 한 줄의 그림과 물자 칩 (12-26 점검: 줄 서른다섯 갈래가 점 하나로만 찍히고, 오간 물자는 글로만 적혔다).
 * 판을 읽기만 한다. 줄의 갈래가 새로 생기면 lineIcon 끝의 never 에서 타입 검사가 걸린다 — 그림 없는 줄이 다시 생기지 않게.
 */
import { CARDS } from '../../realm/data/cards.ts'
import { CUSTOM_ICON, GOOD_ICON, UNIT_ICON } from '../../realm/data/art.ts'
import { SEAT_DEFS } from '../../realm/palace.ts'
import { WONDERS } from '../../realm/wonders.ts'
import { WORKS } from '../../realm/works.ts'
import type { CourtAct, Good, PlotOp, ReportLine } from '../../realm/types.ts'

/** 조정 건의 — 일마다의 그림 (court.ts) */
export const COURT_ICON: Readonly<Record<CourtAct, string>> = { call: 'settle-hamlet', rush: 'settle-claim', arm: 'treasure-ring-sword', guard: 'settle-beacon', heaven: 'status-good-omen', heart: 'mood-warm' }
/** 공작 다섯의 그림 — 공작만 쓰는 새 그림 여섯 (형 10-26: "공작 아이콘에 누끼가 제대로 안 따짐. 새로 만드는 게 낫겠음") · 구출은 끊긴 밧줄과 열린 옥문 */
export const PLOT_ICON: Readonly<Record<PlotOp, string>> = {
  rumor: 'plot-rumor', sow: 'plot-sow', bribe: 'plot-bribe', burn: 'plot-burn', spy: 'plot-spy', assassin: 'plot-assassin', rescue: 'plot-rescue',
}

/** 상단에서 산 것 가운데 물자 · 용병이 아닌 것 (장터 판의 그림과 같게) */
const BUY_ICON: Readonly<Partial<Record<Extract<ReportLine, { kind: 'buy' }>['what'], string>>> = { drum: 'unit-drummers', heal: 'good-honey', seed: 'good-millet', silk: 'good-silk', ingot: 'treasure-iron-ingots' }

/** 그 줄에 무슨 일인지 그림 하나 (public/realm/icon) */
export function lineIcon(l: ReportLine): string {
  switch (l.kind) {
    case 'take': return 'settle-besieged'
    case 'arrive': case 'split': case 'merge': case 'stationed': return 'unit-spear'
    case 'sighted': return 'status-spy'
    case 'scout': return 'unit-scouts'
    case 'battle': return 'unit-shield-wall'
    case 'scatter': case 'beaten': return 'war-broken-banner'
    case 'spoils': return 'route-oxcart'
    case 'after': return l.what === 'haul' ? 'route-oxcart' : l.what === 'calm' ? 'status-feast' : 'war-broken-banner'
    case 'harvest': case 'spoil': return 'good-rice'
    case 'tribute': return 'ask-tribute'
    case 'vassalEnd': return l.why === 'expire' ? 'ask-tribute' : 'status-betrayal'
    case 'market': return 'settle-market'
    case 'ironMarket': case 'pathIron': return 'treasure-iron-ingots'
    case 'haul': { const g = (Object.keys(l.goods) as Good[])[0]; return g !== undefined ? GOOD_ICON[g] : 'route-oxcart' }
    case 'merchant': case 'wish': return 'route-caravan'
    case 'buy': return l.good !== undefined ? GOOD_ICON[l.good] : l.unit !== undefined ? UNIT_ICON[l.unit] : BUY_ICON[l.what] ?? 'route-caravan'
    case 'sell': case 'scale': return GOOD_ICON[l.good]
    case 'draft': return UNIT_ICON[l.unit]
    case 'disband': case 'settle': case 'migrate': case 'place': return 'settle-farm-village'
    case 'call': return 'settle-hamlet'
    case 'party': case 'partyBack': return 'unit-porters'
    case 'partyLost': return 'status-bad-omen'
    case 'hunger': case 'hungry': return 'status-famine'
    case 'supply': return l.morale < 0 ? 'status-famine' : 'good-rice'
    // 사신 — 무엇을 청했는지 그림으로 (바치라는 요구는 조공 그림)
    case 'envoy': return `ask-${l.ask}`
    case 'answered': return `ask-${l.askKind === 'demand' ? 'tribute' : l.askKind}`
    case 'ask': return `ask-${l.ask.kind === 'demand' ? 'tribute' : l.ask.kind}`
    case 'envoyHeld': return 'status-betrayal'
    case 'pledge': return 'ask-joint'
    case 'lent': return 'ask-troops'
    case 'recall': return l.owner !== undefined ? 'unit-spear' : 'good-tribute-bell'
    // 전쟁 줄의 그림은 까닭대로 — 배신만 등 뒤의 칼, 이간·공작은 그 공작 그림, 나머지는 환두대도 (형: "이간도 안했는데 이간 칼 이미지가 뜸")
    case 'relation':
      if (l.state === 'war') return l.why === 'betray' || l.why === 'distrust' ? 'status-betrayal' : l.why === 'sow' ? PLOT_ICON.sow : l.why === 'plot' ? 'plot-schemes' : 'treasure-ring-sword'
      return l.state === 'ally' ? 'status-alliance' : l.state === 'truce' ? 'ask-truce' : 'ask-break'
    case 'coalition': return l.ev === 'broken' || l.ev === 'scatter' || l.ev === 'fade' ? 'status-alliance' : 'treasure-ring-sword'
    case 'suzerain': case 'palace': return 'treasure-silla-crown'
    case 'end': return l.outcome === 'win' ? 'treasure-silla-crown' : 'war-broken-banner'
    case 'plot': return PLOT_ICON[l.op]
    case 'mystery': case 'rumor': case 'confess': return 'plot-schemes'
    case 'build': return 'settle-palisade'
    case 'work': return WORKS[l.what].icon
    case 'clearLot': return 'settle-clearing'
    case 'wonder': return WONDERS[l.what].icon
    case 'feast': return 'wonder-feast'
    case 'seat': case 'courtSeat': return SEAT_DEFS[l.seat].icon
    case 'chancellor': return SEAT_DEFS.chancellor.icon
    case 'court': return COURT_ICON[l.act]
    case 'trap': return `settle-${l.what}`
    case 'trapUsed': return 'settle-pit'
    case 'blocked': case 'partyWait': return 'settle-pass'
    case 'guard': case 'discover': return 'settle-beacon'
    case 'rite': case 'pathRite': case 'omen': case 'relicSave': case 'spirit': case 'birth': return 'status-good-omen'
    case 'spirit-rival': case 'malgal-warning': case 'exile': return 'status-bad-omen'
    case 'malgal-result': return l.outcome === 'held' ? 'status-good-omen' : 'status-bad-omen'
    case 'arm': return 'treasure-iron-ingots'
    case 'bowUp': case 'contest': return 'unit-archer'
    case 'grow': case 'grown': case 'bond': case 'awaken': case 'kindle': case 'ascend': case 'recruit': return 'status-morale-up'
    case 'fade': return 'status-morale-down'
    case 'wed': case 'cohabit': return 'status-alliance'
    case 'persuade': return l.step === 'waver' ? 'status-alliance' : 'status-morale-down'
    case 'wanderer': case 'freed': case 'heroGo': case 'heroMoved': return 'unit-general'
    case 'retake': return 'settle-capital'
    case 'card': return CARDS[l.card].icon
    case 'echoLost': return 'status-drought'
    case 'expGo': case 'expStay': case 'expBack': return 'settle-port-town'
    case 'custom': return CUSTOM_ICON[l.id] ?? 'status-good-omen'
    default: { const never: never = l; void never; return 'status-good-omen' }
  }
}

/** 얼굴이 주인공인 줄 — 그 장수의 초상이 그림 자리에 선다 */
export const FACE_LINES: ReadonlySet<ReportLine['kind']> = new Set<ReportLine['kind']>([
  'court', 'courtSeat', 'seat', 'recruit', 'persuade', 'wanderer', 'grow', 'grown', 'bond', 'awaken', 'kindle', 'ascend', 'birth', 'expBack', 'expGo', 'chancellor', 'freed', 'heroGo', 'heroMoved', 'cohabit', 'envoyHeld',
])

/** 그 줄에서 우리가 얻은(+) · 쓴(−) 물자 — 글을 읽지 않아도 보이게 칩으로 (0 은 뺀다) */
export function lineGoods(l: ReportLine, me: string): Array<readonly [Good, number]> {
  const out: Array<readonly [Good, number]> = []
  const put = (g: Good, n: number | undefined): void => { const v = Math.round(n ?? 0); if (v !== 0) out.push([g, v]) }
  switch (l.kind) {
    case 'harvest': if (l.faction === me) put('grain', l.grain); break
    case 'spoil': if (l.faction === me) put('grain', -l.grain); break
    case 'market': if (l.a === me || l.b === me) put('grain', l.grain); break
    case 'tribute': if (l.to === me || l.from === me) { const s = l.to === me ? 1 : -1; put('grain', s * l.grain); put('iron', s * l.iron) } break
    case 'ironMarket': if (l.from === me || l.to === me) { const s = l.to === me ? 1 : -1; put('iron', s * l.iron); put('grain', -s * l.grain) } break
    case 'haul': if (l.faction === me) for (const [g, n] of Object.entries(l.goods) as Array<[Good, number]>) put(g, n); break
    case 'spoils': if (l.faction === me || l.from === me) { const s = l.faction === me ? 1 : -1; put('grain', s * l.grain); put('iron', s * l.iron) } break
    case 'call': if (l.faction === me) put('grain', -l.grain); break
    case 'after': if (l.faction === me) { put('grain', l.grain); put('iron', l.iron) } break
    case 'scale': if (l.faction === me) { put(l.good, l.buy ? l.n : -l.n); put('grain', l.buy ? -l.grain : l.grain) } break
    case 'sell': if (l.faction === me) { put(l.good, -l.n); put('grain', l.grain) } break
    case 'buy': if (l.faction === me) { if (l.good !== undefined) put(l.good, l.n); put('grain', -l.price) } break
    case 'arm': if (l.faction === me) put('iron', -l.iron); break
    case 'court': if (l.faction === me) { put('grain', (l.levy ?? 0) - (l.grain ?? 0)); put('iron', -(l.iron ?? 0)) } break
    case 'palace': if (l.faction === me && l.ev === 'pour') put('grain', -(l.grain ?? 0)); break
    case 'wonder': if (l.faction === me) put('grain', l.ev === 'pour' ? -(l.grain ?? 0) : l.ev === 'beaten' ? l.grain : 0); break
    case 'feast': if (l.faction === me) put('grain', -l.grain); break
    case 'expBack': if (l.faction === me && (l.got.kind === 'grain' || l.got.kind === 'iron')) put(l.got.kind, l.got.n); break
    default: break
  }
  return out
}

type RelLine = Extract<ReportLine, { kind: 'relation' }>
/** 두 나라 사이가 어느 쪽으로 바뀌었나 — 맺음(ally · truce) · 동맹이 화친으로 식음 · 약조가 깨짐 · 기한이 다함 · 전쟁 */
export type RelTurn = 'war' | 'ally' | 'truce' | 'cooled' | 'broken' | 'ended'
/** 화친이라고 다 맺은 것이 아니다 — 동맹이 틀어져 물러난 화친을 「맺었다」고 축하했다 (12-26 점검) */
export function relTurn(l: RelLine): RelTurn {
  const soured = l.why === 'distrust' || l.why === 'plot' || l.why === 'sow'
  if (l.state === 'war' || l.state === 'ally') return l.state
  if (l.state === 'truce') return soured ? 'cooled' : 'truce'
  return soured || l.why === 'break' ? 'broken' : 'ended'
}
