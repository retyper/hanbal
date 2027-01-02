import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const { decodePng } = await import(new URL('../tools/png.mjs', import.meta.url).href) as {
  decodePng(path: string): { w: number, h: number, px: Uint8Array }
}
const png = (key: string) => decodePng(fileURLToPath(new URL('../public/realm/anim-px/' + key + '.png', import.meta.url)))

test('각성 별의 남보라 옷과 은빛 갑옷이 기본·추가 동작과 돌진에서 갈색 옛 옷으로 바뀌지 않는다', () => {
  for (const [path, count] of [['gen-aw1-byeol', 20], ['gen-aw1-byeol-x', 18], ['dash/gen-aw1-byeol', 1]] as const) {
    const { w, h, px } = png(path)
    const width = w / count
    for (let j = 0; j < count; ++j) {
      let solid = 0, indigo = 0
      for (let y = 0; y < h; ++y) for (let x = j * width; x < (j + 1) * width; ++x) {
        const p = (y * w + x) * 4
        if (px[p+3]! < 160) continue
        solid++
        if (px[p+2]! > px[p]! + 12 && px[p+2]! > px[p+1]! + 14) indigo++
      }
      assert.ok(indigo > .06 * solid, path + ' 칸 ' + j + ' 남보라 ' + indigo + '/' + solid)
    }
  }
})

test('신지 너울의 창 끝이 14~16번 찌르기 내내 아래쪽으로 휘어 돌아온다', () => {
  const { w, h, px } = png('gen-sinneoul')
  const width = w / 20
  for (const frame of [14,15,16]) {
    const column = (x: number) => {
      let runs = 0, pixels = 0, prev = false
      for (let y = 0; y < h; ++y) {
        const on = px[(y * w + frame * width + x) * 4 + 3]! > 110
        if (on) pixels++
        if (on && !prev) runs++
        prev = on
      }
      return { pixels, runs }
    }
    let tip = width - 1
    while (tip > width / 2 && !column(tip).pixels) tip--
    // 잘린 끝은 세로 10~12px의 직선이다. 온전한 갈고리는 둥근 끝 뒤로 두 갈래가 보인다.
    const end = column(tip).pixels
    let split = 0
    for (let x = tip - 2; x >= tip - 10; x--) if (column(x).runs >= 2) split++
    assert.ok(tip < width - 2 && end > 0 && end < 9 && split >= 2, '칸 ' + frame + ' 갈고리 끝 두께 ' + end + ' 틈 ' + split)
  }
})

test('달래의 두 번째 걸음은 첫 걸음 네 칸을 그대로 복제하지 않는다', () => {
  const { w, h, px } = png('gen-dallae2')
  const width = w / 20
  for (let j = 4; j < 8; j++) {
    let delta = 0
    for (let y = h - 42; y < h; y++) for (let x = j*width; x < (j+1)*width; x++) {
      const p = (y*w+x)*4, q = p + 16*width
      if (px[p+3]! > 150 && px[q+3]! > 150) delta += Math.abs(px[p+1]! - px[q+1]!)
    }
    assert.ok(delta > 1000, '칸 ' + j + ' vs ' + (j+4) + ' 다리 명암 차이 ' + delta)
  }
})
