/**
 * 사람 수를 화면에 낼 때의 눈금 (형 12-15 「가야지역에서 다뽑아도 3천명 보기 힘든게임임」).
 * 판의 셈(병사 · 집)은 그대로 두고 **보이는 수만** 키운다: 병사 ×menShown · 집 ×homesShown.
 * 위서 동이전의 진한·변한 4~5만 호(docs/realm/WORLD.md)에 변한 판의 집 합이 맞는 배수다.
 *  - 글(i18n)의 자리표는 아래 표에 적힌 키만 t() 가 알아서 키운다 → 부르는 쪽은 판의 수를 그대로 넘긴다 (두 번 키우지 않는다)
 *  - 글을 안 거치고 숫자만 찍는 자리는 men() · homes() 를 쓴다
 *  - 장수·사신·정찰꾼·정예 호위처럼 낱낱이 세는 사람은 키우지 않는다 (PERSON)
 * 새 글에 「{n}명」·「{n}집」을 쓰면 세 표 가운데 하나에 적어야 한다 (tests/i18n-heads.test.ts 가 막는다).
 */
import { P } from '../tune/params.ts'

const show = (n: number): string => n.toLocaleString('ko-KR')
/** 병사·장정 수 → 화면에 낼 수 */
export const men = (n: number): number => Math.round(n * P.realm.menShown)
/** 집(가구) 수 → 화면에 낼 수 */
export const homes = (n: number): number => Math.round(n * P.realm.homesShown)
/** 쉼표까지 찍은 글 */
export const menN = (n: number): string => show(men(n))
export const homesN = (n: number): string => show(homes(n))

type Table = Readonly<Record<string, readonly string[]>>
const table = (src: string): Table => Object.fromEntries(src.trim().split('\n').map((l) => { const [key, ...vars] = l.trim().split(/\s+/); return [key!, vars] }))

/** 병사 수가 들어가는 자리 — 키 다음에 자리표 이름 */
export const MEN: Table = table(`
  bt.whyKill n
  bt.whyKeep n
  rec.idleDraft n
  rec.idleArmyGo n
  rec.idleArmyHold n
  node.lent n
  node.worth n
  node.draftMore n
  node.militia lo hi n
  node.levy n men
  node.status n men
  malgal.garrison here need
  malgal.warning need
  cn.allGo total
  cn.partGo go stay
  cn.splitN n
  cn.decideGo n
  cn.splits sent rest
  cn.sorties sent
  cn.stayN n
  hw.us n
  hw.foeN n
  war.warhtml.62 squad escort
  war.wartip.25 squad escort
  cn.keepSplit n
  hero.menHere n
  hero.menGo n
  hero.fxMilitia n
  chan.troops n
  hold.men n
  mk.merc n
  sel.foe n
  mapv.tokFoeN n
  sel.army n
  sel.multi n
  foe.known n
  sp.min n
  sp.keep n
  gear.men n
  gear.power n
  kit.sceneSub n
  army.detached n
  dr.autoN n
  dc.drafting n
  dc.upTo n
  dc.draftN n
  dc.max n
  dc.doing n
  dc.stat men
  dq.cap men max
  dq.grain lot
  dq.season n
  sn.hungerFled n
  cw.foeMen n
  nt.split a
  war.duskhtml.18 retreatFailLoss
  war.duskhtml.22 retreatLoss
  war.actrow.10 n
  war.reliefbanner.1 men
  war.reliefbanner.2 men
  war.reliefbanner.3 men
  war.reliefbanner.4 men
  war.terrchips.28 militia
  war.terrchips.29 militia
  war.wartip.1 v
  war.wartip.26 menOf
  war.wartip.28 map
  war.warhtml.11 ln
  war.warhtml.67 men
  war.openhtml.4 n
  war.hand.sub n
  war.openwar.7 men
  chr.men n
  hv.armyGo n
  hv.armyHere n
  bc.nTroops n
  bc.levy n
  bc.steps a b c d
  bc.ours a b
  bc.theirs a b
  bc.plusMilitia n
  hw.l.draftLoss n
  thw.head men
  field.loss.ally n
  field.loss.enemy n
  field.res.killed n
  field.res.lost n
`)

/** 집(가구) 수와 그 식구 수가 들어가는 자리 */
export const HOMES: Table = table(`
  town.tipHouses n
  town.tipHands per
  node.empty n
  node.hhOf hh men
  node.growNext per
  node.status hh
  malgal.damage homes
  malgal.warning homes
  malgal.looted homes
  node.ptOn hh
  node.ptGo hh
  node.partyHH k
  paths.homes a b
  toast.call n
  fx.homesDown n
  fx.homesUp n
  party.bar n
  call.openMore n
  call.plus n
  call.openingN n
  call.tipGo n
  call.plusPeople n
  dc.stat hh
  dq.cap homes
  dc.hh n
  pp.joining hh
  pp.rowHH hh
  pp.hhN n
  pp.moved out lim
  pp.coming n
  pp.poolGo n
  sc.going hh
  sc.cost k
  rp.kindHH n
  gn.hh n
`)

/** 낱낱이 세는 사람 — 키우지 않는다 (장수 · 사신 · 정찰꾼 · 정예 호위 · 옥지기) */
/** 표로 못 키우는 자리 — 부르는 쪽이 men() 으로 키워 넘긴다 (세는 숫자의 CSS 가 섞인 글 등) */
export const BY_HAND: ReadonlySet<string> = new Set(['war.warhtml.1', 'court.fx.men', 'bt.praiseKill'])

export const PERSON: ReadonlySet<string> = new Set(`
  bt.praiseBoth bt.praiseCaught court.fx.bond rpt.govFar rec.jail todo.idle rec.asks rec.idle dy.count dy.fShow dy.warn night.goal2Rescue night.goal2Chief
  hero.subFar node.farTip scout.head chan.jobsHead nudge.manualIdle nudge.idle nudge.scoutsIdle scask.line
  bring.more tp.carryShort bk.others dx.more bd.more bd.others raid.m.pickN raid.m.kills
`.trim().split(/\s+/))

const grow = (v: string | number, mul: (n: number) => number): string =>
  typeof v === 'number' ? show(mul(v)) : v.replace(/\d[\d,]*(?:\.\d+)?/g, (d) => show(mul(Number(d.replaceAll(',', '')))))

/** 표에 적힌 자리표만 키운 값 — t() 가 글을 채우기 전에 부른다 */
export function headVars<V extends Readonly<Record<string, string | number>>>(key: string, vars: V | undefined): V | undefined {
  const m = MEN[key], h = HOMES[key]
  if (vars === undefined || (m === undefined && h === undefined)) return vars
  const out: Record<string, string | number> = { ...vars }
  for (const k of m ?? []) if (out[k] !== undefined) out[k] = grow(out[k]!, men)
  for (const k of h ?? []) if (out[k] !== undefined) out[k] = grow(out[k]!, homes)
  return out as V
}
