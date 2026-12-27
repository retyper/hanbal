/** PC 의 Esc·Enter — 맨 위에 뜬 것 하나만 그 닫기 단추로 닫는다 · 꼭 골라야 하는 판은 붙든다 (ui/realm/esctop.ts · 12-25) */
import { it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ENTER_LAYERS, ESC_LAYERS, isCovered, topHit, type TopLayer } from '../../src/ui/realm/esctop.ts'

/** 떠 있는 판(그 표의 sel 그대로)과 그 안에 있는 단추만 아는 가짜 화면 — 무엇이 떠 있든 고르는 차례만 본다 */
class Box { name: string; kids: Map<string, Box>; constructor(name: string, kids: Array<[string, Box]> = []) { this.name = name; this.kids = new Map(kids) } querySelector(sel: string): Box | null { return this.kids.get(sel) ?? null } }
const layer = (part: string, layers: readonly TopLayer[] = ESC_LAYERS): TopLayer => { const l = layers.find((x) => x.sel.includes(part)); assert.ok(l, `${part} 없음`); return l }
const up = (part: string, has = 0, layers: readonly TopLayer[] = ESC_LAYERS): [string, Box] => {
  const l = layer(part, layers), c = l.close?.[has]
  return [l.sel, new Box(part, c === undefined || c === '' ? [] : [[c, new Box(`${part} ✕`)]])]
}
const bare = (part: string, layers: readonly TopLayer[] = ESC_LAYERS): [string, Box] => [layer(part, layers).sel, new Box(part)]
const esc = (...open: Array<[string, Box]>): string => { const h = topHit<Box>(new Box('doc', open), ESC_LAYERS); return h.kind === 'click' ? h.el.name : h.kind }

it('아무것도 안 떠 있으면 none — 지도에서는 설정 판이 열린다', () => assert.equal(esc(), 'none'))

it('여럿이 떠 있어도 맨 위 하나만 닫는다', () => {
  assert.equal(esc(up('.townov:not(.out)'), up('.guidebox'), up('.saveov')), '.saveov ✕')
  assert.equal(esc(up('.townov:not(.out)'), up('.guidebox')), '.guidebox ✕')
  assert.equal(esc(up('.townov:not(.out)')), '.townov:not(.out) ✕')
  assert.equal(esc(up('.modal-open'), up('.stov')), '.stov ✕')
})

it('저장 창은 물음부터, 그다음 창', () => {
  const l = layer('.saveov')
  const ask = new Box('물음'), x = new Box('창')
  assert.equal(esc([l.sel, new Box('s', [[l.close![0]!, ask], [l.close![1]!, x]])]), '물음')
  assert.equal(esc([l.sel, new Box('s', [[l.close![1]!, x]])]), '창')
})

it('꼭 골라야 하는 판은 닫지 않고 그 밑도 건드리지 않는다', () => {
  assert.equal(esc(bare('.modal-open')), 'hold') // 사건 카드 · 사신의 청 — 닫기 단추가 없다
  assert.equal(esc(bare('.dpov'), up('.townov:not(.out)')), 'hold') // 옥중 담판
  assert.equal(esc(bare('.cere.invade'), up('.modal-open')), 'hold') // 침략 — 싸움이 시작된다
  assert.equal(esc(bare('.cloudpick'), up('.saveov')), 'hold')
  assert.equal(esc(bare('dialog[open]'), up('.guidebox')), 'hold') // 브라우저가 닫는다
})

it('못 누르는 단추는 닫기로 치지 않는다 (정할 것이 남은 보고판의 확인)', () => {
  for (const c of layer('.modal-open').close!) assert.match(c, /:not\(\[aria-disabled="true"\], \[disabled\]\)/)
})

it('Enter — 보고판 확인 · 결과 판 계속 · 서막 다음, 다른 창이 위에 있으면 안 한다', () => {
  const hit = (...o: Array<[string, Box]>): string => { const h = topHit<Box>(new Box('doc', o), ENTER_LAYERS); return h.kind === 'click' ? h.el.name : h.kind }
  assert.equal(hit(up('.modal-open', 1, ENTER_LAYERS)), '.modal-open ✕')
  assert.equal(hit(up('.btly', 0, ENTER_LAYERS)), '.btly ✕')
  assert.equal(hit(bare('.btl-dealt', ENTER_LAYERS), up('.btly', 0, ENTER_LAYERS)), 'hold') // 고를 카드가 놓인 결과 판 — Enter 로 고르기를 버리지 않는다
  assert.equal(hit(up('.prologue', 1, ENTER_LAYERS)), '.prologue') // 대화 장면은 화면 자체가 「다음」
  assert.equal(hit(bare('.cloudpick', ENTER_LAYERS), up('.modal-open', 0, ENTER_LAYERS)), 'hold')
  assert.equal(hit(), 'none')
})

it('덮인 단추 — 보고나 사건 카드가 떴으면 그 밑 「다음 달」에 남은 초점으로 달이 넘어가지 않는다 (검수 12-27)', () => {
  const el = (name: string, kids: readonly object[] = [], tag = 'button'): { name: string; matches(s: string): boolean; contains(x: object): boolean } => {
    const me = { name, matches: (s: string) => s.split(',').some((x) => x.trim() === tag), contains: (x: object) => x === me || kids.includes(x) }
    return me
  }
  const next = el('다음 달'), ok = el('확인'), modal = el('보고', [ok], 'div'), body = el('바탕', [], 'body')
  assert.equal(isCovered({ kind: 'click', el: ok, box: modal }, next), true)
  assert.equal(isCovered({ kind: 'hold', box: modal }, next), true) // 꼭 골라야 하는 카드
  assert.equal(isCovered({ kind: 'click', el: ok, box: modal }, ok), false) // 판 안의 단추는 브라우저가 누른다
  assert.equal(isCovered({ kind: 'none' }, next), false) // 뜬 것이 없으면 그대로
  assert.equal(isCovered({ kind: 'hold', box: modal }, body), false) // 초점이 단추에 있지 않다
})

it('표가 가리키는 닫기 이름이 app.ts 에 다 있다', () => {
  const src = readFileSync(new URL('../../src/ui/realm/app.ts', import.meta.url), 'utf8')
  for (const l of [...ESC_LAYERS, ...ENTER_LAYERS]) for (const c of l.close ?? []) for (const m of c.matchAll(/data-act="([\w-]+)"/g)) assert.ok(src.includes(`case '${m[1]}'`), String(m[1]))
})
