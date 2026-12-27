/**
 * 지도 이름표 자리 (declutter.ts) — 우리 군대의 숫자 칸과 그 안의 사기 막대는 어떤 이름에도 덮이지 않는다
 * (형 12-14 「아군 사기가 안보이잖아가려서」). DOM 은 상자 좌표만 흉내 낸다.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { declutter } from '../../src/ui/realm/declutter.ts'

type Rect = [l: number, t: number, w: number, h: number]
const el = ([l, t, w, h]: Rect, classes: string[] = [], n = '') => {
  const on = new Set(classes)
  return {
    dataset: { n, node: n, w: '1' }, style: { left: '', top: '', translate: '' },
    classList: { contains: (c: string) => on.has(c), add: (c: string) => on.add(c), remove: (c: string) => on.delete(c) },
    getBoundingClientRect: () => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h }),
    querySelector: () => null as unknown,
  }
}
type El = ReturnType<typeof el>

/** 1000×1000 판 — 이름표마다 놓인 상자를 돌려준다 */
const run = (o: { towns: Array<[string, Rect]>; men: Rect[]; tags?: Rect[]; labels: Array<[string, number, number, cls?: string]>; lord?: Rect; names?: Rect[]; zl?: string }) => {
  const towns = o.towns.map(([id, r]) => { const im = el(r); const nd = el(r, [], id); nd.querySelector = () => im; return { nd, im } })
  const men = o.men.map((r) => el(r))
  // cls — 'me' 우리 고을(없으면 이것) · 'cap' 도읍(별) · 'foe' 남의 고을
  const labels = o.labels.map(([id, w, h, cls = 'me']) => {
    const l = el([0, 0, w, h], cls.split(' '), id)
    if (cls.includes('cap')) l.querySelector = () => ({})
    return l
  })
  const names = (o.names ?? []).map((r) => el(r))
  const found: Record<string, El[]> = {
    '.lbs .lb': labels, '.tok b, .toks.mv .mvtag': [...men, ...(o.tags ?? []).map((r) => el(r))], '.nd[data-node]': towns.map((t) => t.nd), '.nnms .nnm': names, '.tok img, .tok b': men,
    '.nd.mycap .gov.lord': o.lord === undefined ? [] : [el(o.lord)],
  }
  const map = { dataset: { zl: o.zl ?? 'near' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 }),
    querySelectorAll: (sel: string) => found[sel] ?? towns.map((t) => t.im) }
  declutter(map as unknown as HTMLElement)
  return {
    labels: labels.map((l, i) => { const [, w, h] = o.labels[i]!; const x = parseFloat(l.style.left) * 10 - w / 2; const y = parseFloat(l.style.top) * 10; return [x, y, w, h] as Rect }),
    names: names.map((q, i) => { const [l, t, w, h] = o.names![i]!; return [l, t + (parseFloat(q.style.translate.split(' ')[1] ?? '') || 0), w, h] as Rect }),
  }
}
const over = (a: Rect, b: Rect): boolean => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1]

describe('지도 이름표와 군대 숫자', () => {
  it('고을 밑에 걸친 군대 숫자 칸을 지나 바로 아래에 놓인다', () => {
    const men: Rect = [510, 235, 30, 22]
    const [lb] = run({ towns: [['a', [470, 200, 50, 40]]], men: [men], labels: [['a', 120, 24]] }).labels
    assert.ok(!over(lb!, men))
    assert.ok(lb![1] - (men[1] + men[3]) < 8, '숫자 칸에서 멀리 떨어지지 않는다')
  })

  it('오는 적의 「언제 닿음」 꼬리표도 이름에 덮이지 않는다 (12-27)', () => {
    const men: Rect = [510, 235, 30, 22], tag: Rect = [430, 262, 130, 20]
    const [lb] = run({ towns: [['a', [470, 200, 50, 40]]], men: [men], tags: [tag], labels: [['a', 120, 24]] }).labels
    assert.ok(!over(lb!, tag), `${lb} 가 꼬리표 ${tag} 를 덮는다`)
    assert.ok(!over(lb!, men))
  })

  it('빈 자리가 하나도 없어도 숫자 칸과 먼저 놓인 이름은 덮지 않는다', () => {
    const towns: Array<[string, Rect]> = [['a', [470, 200, 50, 40]], ['b', [440, 250, 50, 40]], ['c', [470, 300, 50, 40]], ['d', [450, 350, 50, 40]]]
    const men: Rect[] = [[500, 235, 30, 22], [480, 285, 30, 22], [500, 335, 30, 22]]
    const { labels } = run({ towns, men, labels: [['a', 120, 24], ['b', 120, 24]] })
    for (const lb of labels) for (const m of men) assert.ok(!over(lb, m), `${lb} 가 ${m} 을 덮는다`)
    assert.ok(!over(labels[0]!, labels[1]!))
  })

  it('도읍 이름은 제 고을 바로 아래를 지키고 이웃 고을 이름이 비켜난다', () => {
    // 주몽 판의 졸본과 홀골 — 바로 아래 왼쪽에 우리 마을과 그 군대가 붙어 있다
    const towns: Array<[string, Rect]> = [['v', [75, 335, 40, 34]], ['cap', [110, 280, 55, 48]]]
    const men: Rect[] = [[155, 318, 26, 22], [112, 370, 26, 22]]
    const { labels } = run({ towns, men, labels: [['v', 92, 24, 'me lkeep'], ['cap', 127, 27, 'me cap']] })
    const [v, cap] = labels as [Rect, Rect]
    assert.ok(cap[1] + cap[3] <= men[1]![1] + 3.01, `도읍 이름이 이웃 군대 밑으로 내려갔다: ${cap}`)
    assert.ok(v[1] >= cap[1] + cap[3], '이웃 이름이 도읍 이름 아래로 비켜난다')
    for (const m of men) assert.ok(!over(v, m))
  })

  it('이웃 이름이 우리 군주 얼굴을 가리지 않는다', () => {
    const lord: Rect = [490, 250, 50, 50]
    const { labels } = run({ towns: [['a', [470, 150, 100, 90]]], men: [], labels: [['a', 160, 28, 'foe cap']], lord })
    assert.ok(!over(labels[0]!, lord))
    assert.ok(labels[0]![1] >= 195, '제 고을 그림 위쪽까지 올라가지 않는다')
  })

  it('멀리 볼 때 나라 이름도 숫자 칸을 비켜서고, 안 걸리면 제자리다', () => {
    const men: Rect = [500, 500, 30, 22]
    const { names } = run({ towns: [], men: [men], labels: [], names: [[440, 495, 80, 20], [100, 100, 80, 20]], zl: 'far' })
    assert.ok(!over(names[0]!, men))
    assert.deepEqual(names[1], [100, 100, 80, 20])
  })
})
