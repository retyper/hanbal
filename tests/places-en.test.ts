/** 영어 화면의 고을 이름 — 뜻이 안 서는 로마자(「Buyeo Namjjok Sureong」)나 엉뚱한 낱말(공주 → Princess)이 지도에 서지 않는다 (12-27) */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { setLang } from '../src/i18n/lang.ts'
import { PLACE_EN } from '../src/i18n/places-en.ts'
import { romanize, rn } from '../src/i18n/roman.ts'
import { NODE_NOW } from '../src/realm/data/prose.ts'
import { REGION_IDS, startRegion } from '../src/realm/data/regions/index.ts'

/** 우리말 풀이가 로마자로 남은 꼴 — 쪽 · 어귀 · 기슭 · 바닷가 · 골짜기 · 윗 · 옛 · 섬 · 산성 · 읍락 … */
const LEFT = /\b(Jjok|\w*jjok|Eogwi|\w*eogwi|Giseuk|Badatga|Goljjagi|Witjulgi|Witdeul|Yet|Seom|Sanseong|Cheolgwang|Eumnak|Hagu|Gubi|Eondeok|Sureong|Mokjang|Chowon|Deulmeori|Umul|Ga|Gol|Sup|Arae|Princess|Ryaoning|Jirin|Tunghwa|Hwalleon)\b/

const starts = REGION_IDS.flatMap((id) => {
  for (const p of ['garak', 'baekje', 'goguryeo', 'saro', 'guya', 'our']) { try { return [{ id, r: startRegion(id, 1, p) }] } catch { /* 이 판에 없는 나라 */ } }
  return []
})

describe('영어 고을 이름', () => {
  it('판마다 열어 본다', () => assert.ok(starts.length >= 8, `${starts.length}판`))

  it('어느 고을도 우리말 풀이를 소리로만 옮기지 않는다 · 한 판에 같은 이름이 둘 없다', () => {
    setLang('en')
    try {
      for (const { id, r } of starts) {
        const seen = new Map<string, string>()
        for (const n of Object.values(r.nodes)) {
          const en = rn(n.name)
          assert.doesNotMatch(en, /[가-힣]/, `${id} ${n.name}`)
          assert.doesNotMatch(en, LEFT, `${id} ${n.name} → ${en}`)
          assert.equal(seen.get(en), undefined, `${id}: ${n.name} 과 ${seen.get(en)} 이 모두 ${en}`)
          seen.set(en, n.name)
          if (n.old !== undefined && n.old !== '') assert.doesNotMatch(rn(n.old), LEFT, `${id} 옛 이름 ${n.old} → ${rn(n.old)}`)
        }
      }
    } finally { setLang('ko') }
  })

  it('이름표 밑의 지금 지명도 뜻이 선다', () => {
    for (const [id, now] of Object.entries(NODE_NOW)) {
      assert.doesNotMatch(romanize(now), /[가-힣]/, id)
      assert.doesNotMatch(romanize(now), LEFT, `${id} ${now} → ${romanize(now)}`)
      assert.ok(romanize(now).length <= 32, `${id} 이름표가 길다: ${romanize(now)}`)
    }
  })

  it('공주(충남)는 Princess 가 아니다 · 사람의 「공주」는 그대로', () => {
    assert.equal(romanize('공주'), 'Gongju')
    assert.equal(romanize('낙랑 공주'), 'Nangnang Princess')
  })

  it('표에 안 쓰는 이름이 없다', () => {
    const used = new Set<string>(Object.values(NODE_NOW))
    for (const { r } of starts) for (const n of Object.values(r.nodes)) { used.add(n.name); if (n.old !== undefined) used.add(n.old) }
    assert.deepEqual(Object.keys(PLACE_EN).filter((k) => !used.has(k)), [])
  })
})
