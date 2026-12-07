/**
 * 칸마다 그림 결·몸 크기 재기 (형 12-07 「idle 이랑 걷기랑 그림체도 다르고 비율도 다르고 얼굴도 달라」).
 *
 * tools/sprite-kit/style-measure.py 와 같은 셈을 20칸 모두에 한다 (그 도구는 서기 칸 하나만 쟀다):
 *   윤곽 = 바깥 테두리 화소의 밝기 평균 · 명암 = 안쪽 밝기의 표준편차 · 질감 = 이웃 화소 밝기 차 평균 · 어둠 = 밝기 70 아래 몫 · 채도 = 평균 채도
 * 몸: 키(그림 높이) · 머리 폭(그림 맨 위 22% 의 가장 넓은 줄) — 서기·걷기 칸만 (공격·맞음·쓰러짐은 자세가 달라 키를 견주지 않는다).
 * 판정은 서기 칸 0 과의 차이로 한다. 합격선은 승인 띠(기준 셋 + 형이 본 띠)를 잰 값의 둘레 (CELL_LIMITS).
 */
const A_MIN = 110

function cellMetrics(img, x0, cw) {
  const { w, h, px } = img
  const lum = new Float32Array(cw * h), m = new Uint8Array(cw * h)
  let sat = 0, n = 0, top = h, bottom = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < cw; x++) {
    const i = (y * w + x0 + x) * 4, j = y * cw + x
    if (px[i + 3] <= A_MIN) continue
    const r = px[i], g = px[i + 1], b = px[i + 2]
    m[j] = 1; lum[j] = r * 0.299 + g * 0.587 + b * 0.114
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat += (mx - mn) / Math.max(mx, 1); n++
    if (y < top) top = y
    bottom = y
  }
  if (n < 80) return null
  const at = (x, y) => (x >= 0 && y >= 0 && x < cw && y < h ? m[y * cw + x] : 0)
  const erode = (src) => {
    const out = new Uint8Array(cw * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < cw; x++) {
      const j = y * cw + x
      if (src[j] && (x > 0 && src[j - 1]) && (x < cw - 1 && src[j + 1]) && (y > 0 && src[j - cw]) && (y < h - 1 && src[j + cw])) out[j] = 1
    }
    return out
  }
  const e1 = erode(m), inner = erode(e1)
  let edgeSum = 0, edgeN = 0, inSum = 0, inSq = 0, inN = 0, dSum = 0, dN = 0, dark = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < cw; x++) {
    const j = y * cw + x
    if (!m[j]) continue
    if (lum[j] < 70) dark++
    if (!e1[j]) { edgeSum += lum[j]; edgeN++ }
    if (inner[j]) {
      inSum += lum[j]; inSq += lum[j] * lum[j]; inN++
      if (x + 1 < cw && inner[j + 1]) { dSum += Math.abs(lum[j + 1] - lum[j]); dN++ }
      if (y + 1 < h && inner[j + cw]) { dSum += Math.abs(lum[j + cw] - lum[j]); dN++ }
    }
  }
  const mean = inN ? inSum / inN : 0
  // 머리 폭: 위에서 키의 22% 안에서 가장 넓은 줄 (모자·머리 장식 포함 · 무기가 머리 위로 올라온 칸은 공격이라 견주지 않는다)
  const height = bottom - top + 1
  let head = 0
  for (let y = top; y < top + Math.max(4, Math.round(height * 0.22)); y++) {
    let lo = -1, hi = -1
    for (let x = 0; x < cw; x++) if (at(x, y)) { if (lo < 0) lo = x; hi = x }
    if (lo >= 0) head = Math.max(head, hi - lo + 1)
  }
  return {
    outline: edgeN ? edgeSum / edgeN : 0,
    contrast: inN ? Math.sqrt(Math.max(0, inSq / inN - mean * mean)) : 0,
    texture: dN ? dSum / dN : 0,
    dark: dark / n,
    sat: sat / n,
    height, head,
  }
}

/** 20칸 띠의 칸별 값 (빈 칸은 null) */
export function stripCellMetrics(s) {
  const out = []
  const cells = Math.round(s.img.w / s.cw)
  for (let c = 0; c < cells; c++) out.push(cellMetrics(s.img, c * s.cw, s.cw))
  return out
}

/** 서기 칸 0 과의 차이 합격선 — 승인 띠를 잰 값으로 정한다 (tools/out/cellstyle-calib 참고) */
// 12-07 잰 값: 기준 띠 셋(소서노·감실·진하) 가장 큰 차이 = 윤곽 13.8 · 명암 6.1 · 질감 4.0 · 어둠 .07 · 채도 .05 · 키 .08
//   형이 떨군 띠 = 누리 윤곽 45.8 · 물가 33.5 · 쇠보 31.6 → 윤곽 18 에서 갈린다. 머리 폭은 무기가 머리 위로 올라온 칸에서 흔들려 판정에 안 쓴다(값만 남긴다)
export const CELL_LIMITS = { outline: 18, contrast: 9, texture: 4.5, dark: 0.12, sat: 0.08, height: 0.10, head: Infinity }

const STAND_WALK = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])

/** 서기 칸 0 과 결·몸이 크게 다른 칸 — [{cell, what, d}] */
export function cellStyleFindings(metrics, limits = CELL_LIMITS) {
  const ref = metrics[0]
  if (!ref) return []
  const out = []
  metrics.forEach((m, cell) => {
    if (cell === 0 || !m) return
    const d = {
      outline: Math.abs(m.outline - ref.outline),
      contrast: Math.abs(m.contrast - ref.contrast),
      texture: Math.abs(m.texture - ref.texture),
      dark: Math.abs(m.dark - ref.dark),
      sat: Math.abs(m.sat - ref.sat),
    }
    if (STAND_WALK.has(cell)) {
      d.height = Math.abs(m.height / ref.height - 1)
      d.head = Math.abs(m.head / ref.head - 1)
    }
    for (const [k, v] of Object.entries(d)) if (v > limits[k]) out.push({ cell, what: k, d: Math.round(v * 100) / 100 })
  })
  return out
}
