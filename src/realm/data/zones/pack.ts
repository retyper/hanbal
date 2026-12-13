/**
 * 구역 패스를 짧게 적고 그대로 되편다 — 점마다 앞 점과의 차이(0.1 눈금 정수)를 글자 한두 개로 적는다.
 * 2026-12-14: 산·강을 따라가는 새 국경으로 점이 늘어 판 자료만 1.5MB 가 되며 번들 예산(gzip 3000KB)을 넘었다. 한 점도 안 바뀌고 3분의 1 아래로 준다.
 *   '.' = 새 줄(M) · '!' = 닫음(Z) · 나머지 = 부호를 끝 자리로 옮긴 정수를 다섯 자리씩(여섯째 자리 = 뒤에 더 있음)
 */
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
const VALUE = new Uint8Array(128)
for (let i = 0; i < DIGITS.length; i++) VALUE[DIGITS.charCodeAt(i)] = i

const digits = (n: number): string => {
  let v = n < 0 ? -n * 2 - 1 : n * 2, s = ''
  do { s += DIGITS[(v % 32) + (v >= 32 ? 32 : 0)]; v = Math.floor(v / 32) } while (v > 0)
  return s
}

export function packPath(d: string): string {
  let out = '', x = 0, y = 0
  for (const [, op, px, py, end] of d.matchAll(/([ML])(-?\d+\.\d) (-?\d+\.\d)(Z?)/g)) {
    const nx = Math.round(Number(px) * 10), ny = Math.round(Number(py) * 10)
    out += (op === 'M' ? '.' : '') + digits(nx - x) + digits(ny - y) + (end ? '!' : '')
    x = nx; y = ny
  }
  if (unpackPath(out) !== d) throw new Error(`구역 패스를 되펼 수 없다: ${d.slice(0, 60)}`)
  return out
}

const tenth = (n: number): string => {
  const a = n < 0 ? -n : n, r = a % 10
  return (n < 0 ? '-' : '') + (a - r) / 10 + '.' + r
}

export function unpackPath(p: string): string {
  const out: string[] = []
  let x = 0, y = 0, op = 'L', i = 0
  const next = (): number => {
    let v = 0, shift = 0, c: number
    do { c = VALUE[p.charCodeAt(i++)]!; v |= (c & 31) << shift; shift += 5 } while (c & 32)
    return v & 1 ? -((v + 1) >> 1) : v >> 1
  }
  while (i < p.length) {
    const mark = p.charCodeAt(i)
    if (mark === 33) { out.push('Z'); i++; continue }
    if (mark === 46) { op = 'M'; i++ }
    x += next(); y += next()
    out.push(op + tenth(x) + ' ' + tenth(y))
    op = 'L'
  }
  return out.join('')
}
