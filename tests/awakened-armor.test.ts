import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng(path: string): { px: Uint8Array }
}

// R1 compares actions to idle. It cannot detect a whole set reverting to the old
// green outfit, or a separately loaded dash / duel atlas reverting on its own.
for (const hero of ['aw1-mari', 'aw1-maryeo']) {
  test(`${hero} 각성 갑옷이 열전·돌진·겨루기에서 녹색 구판으로 돌아가지 않는다`, () => {
    const files = [
      `anim-px/gen-${hero}.png`, `anim-px/gen-${hero}-x.png`, `anim-px/dash/gen-${hero}.png`,
      ...['idle', 'walk', 'attack', 'react', 'skill', 'fall'].map(action => `omake/new-cast/${hero}/${action}.png`),
    ]
    for (const file of files) {
      const { px } = decodePng(fileURLToPath(new URL('../public/realm/' + file, import.meta.url)))
      let opaque = 0, green = 0
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3]! <= 150) continue
        opaque++
        if (px[i + 1]! > px[i]! + 12 && px[i + 1]! > px[i + 2]! + 15) green++
      }
      // Old sheets measured 10–35% saturated greens, the corrected sheets 0%.
      assert.ok(opaque > 0 && green / opaque < .05, `${file} 녹색 ${green} / 몸 ${opaque}`)
    }
  })
}
