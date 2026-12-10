/**
 * 제작사 영상 「거푸집」 묶기 — 소리를 합성하고 칸(render.ts)과 함께 mp4 로 굽는다.
 *
 *   node tools/studio-ident/build.mjs [나갈 파일 · 기본 public/realm/logo/studio-ident.mp4] [--wav-only]
 * 소리 차례(장면 tools/studio-ident/ident.html 과 같은 시각):
 *   늘 깔린 낮은 대장간 바닥 소리 · 0~0.9 숯 튀는 소리 · 0.15/0.55 풀무 두 번 · 0.95~2.5 걸쭉하게 붓는 소리(거품) · 2.4~4.0 지글거림(걸러 낸 쉿 + 따닥)
 *   4.2 칼을 틀에서 들어 올림(돌에 긁히는 짧은 소리 + 낮은 톡 + 작게 우는 청동) · 그 뒤 잦아듦
 *   검수 두 번째(12-10): 지글거림이 흰 잡음 벽 · 톡이 사인파 넷이라 합성 티 · 3.8~4.3 과 글자 때 빈 소리 → 고침
 * 크기(형 12-10 「소리 너무 크고」 · 검수: 짧은 클립을 loudnorm 으로 평균에 맞추면 쾅이 끌려 올라간다):
 *   loudnorm 없이 고정 이득 하나 — 통합 −22 LUFS 를 겨누고(순간 최대가 −17 안에 들게), 꼭대기 −4 dBTP 를 넘으면 그만큼 더 내린다. 뒤 트레일러는 −16.
 * 다 합성이라 출처 줄이 필요 없다. ffmpeg 는 imageio_ffmpeg 것.
 */
import { writeFileSync, existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const FF = 'C:/Users/my/AppData/Roaming/Python/Python39/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
const DIR = 'D:/에셋창고/studio-ident'
const OUT = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'public/realm/logo/studio-ident.mp4'
const SR = 48000, DUR = 8.5, FPS = 30, FRAMES = Math.round(DUR * FPS), N = Math.round(SR * DUR)
const TARGET_I = -22, MAX_TP = -4
const L = new Float64Array(N), R = new Float64Array(N)
let seed = 23
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const add = (i, l, r = l) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r } }
const at = (sec) => Math.round(sec * SR)

// 1 숯 튀는 소리 — 드문드문 작은 딱 (걸러 낸 짧은 잡음 · 좌우 흩어짐)
for (let n = 0; n < 34; n++) {
  const s = at(rnd() * 1.1 + (n > 26 ? 1.5 + rnd() * 2 : 0)), pan = rnd(), amp = 0.04 + rnd() * 0.07, len = at(0.004 + rnd() * 0.006)
  let lp = 0
  for (let i = 0; i < len; i++) { lp += 0.35 * (rnd() * 2 - 1 - lp); const v = amp * lp * Math.exp(-i / (len * 0.3)); add(s + i, v * (1 - pan * 0.8), v * (0.2 + pan * 0.8)) }
}
// 2 풀무 두 번 — 부풀었다 빠지는 낮은 숨
for (const s0 of [0.15, 0.58]) {
  let a = 0, b = 0
  const len = at(0.42)
  for (let i = 0; i < len; i++) { const u = i / len; a += 0.03 * (rnd() * 2 - 1 - a); b += 0.08 * (a - b); add(at(s0) + i, b * 1.3 * Math.sin(Math.PI * u) ** 2) }
}
// 3 붓는 소리 — 걸쭉한 낮은 흐름(느리게 출렁이는 세기) + 거품 톡톡
{
  const s0 = at(0.95), len = at(1.7)
  let a = 0, b = 0, m = 0.5, mt = 0.5
  for (let i = 0; i < len; i++) {
    const t = i / SR
    if (i % 2400 === 0) mt = 0.35 + rnd() * 0.65 // 20Hz 쯤 출렁임
    m += 0.0015 * (mt - m)
    a += 0.06 * (rnd() * 2 - 1 - a); b += 0.12 * (a - b)
    const env = Math.min(1, t / 0.06) * Math.min(1, (1.7 - t) / 0.35)
    add(s0 + i, b * 0.95 * m * env, b * 0.9 * m * env)
  }
  for (let n = 0; n < 42; n++) {
    const s = s0 + at(0.05 + rnd() * 1.5), f0 = 220 + rnd() * 260, len2 = at(0.025 + rnd() * 0.03), amp = 0.03 + rnd() * 0.04, pan = 0.3 + rnd() * 0.4
    for (let i = 0; i < len2; i++) { const u = i / len2, v = amp * Math.sin(2 * Math.PI * f0 * (1 + u * 1.4) * i / SR) * Math.sin(Math.PI * u); add(s + i, v * (1 - pan), v * pan) }
  }
}
// 0 바닥 소리 — 아주 낮게 늘 깔린 숯불 숨 (빈 구간이 죽은 정적으로 들리지 않게)
{
  let a = 0, b = 0, m = 0.6, mt = 0.6
  for (let i = 0; i < N; i++) { if (i % 9600 === 0) mt = 0.4 + rnd() * 0.6; m += 0.0002 * (mt - m); a += 0.02 * (rnd() * 2 - 1 - a); b += 0.04 * (a - b); const env = Math.min(1, i / at(0.5)); add(i, b * 0.9 * m * env, b * 0.85 * m * env) }
}
// 두 극 띠 거르개 — 지글거림을 「흰 잡음 벽」 대신 쉿 소리 띠로
function bandpass(f0, q) { const w = 2 * Math.PI * f0 / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al; const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y } }
// 4 지글거림 — 걸러 낸 쉿(두 띠 · 출렁) + 드문 따닥이 잦아든다
{
  const s0 = at(2.4), len = at(1.8), bpA = bandpass(4200, 1.6), bpB = bandpass(7600, 2.2), bpC = bandpass(4400, 1.6), bpD = bandpass(7900, 2.2)
  let m = 0.5, mt = 0.5
  for (let i = 0; i < len; i++) {
    const t = i / SR
    if (i % 1200 === 0) mt = 0.3 + rnd() * 0.7
    m += 0.004 * (mt - m)
    const env = Math.min(1, t / 0.12) * Math.exp(-t / 0.6)
    const nl = rnd() * 2 - 1, nr = rnd() * 2 - 1
    add(s0 + i, (bpA(nl) * 0.7 + bpB(nl) * 0.4) * 0.12 * env * m, (bpC(nr) * 0.7 + bpD(nr) * 0.4) * 0.12 * env * m)
  }
  for (let n = 0; n < 60; n++) {
    const s = s0 + at(rnd() ** 1.6 * 1.6), pan = rnd(), amp = 0.03 + rnd() * 0.05, l2 = at(0.002 + rnd() * 0.003), bp = bandpass(2500 + rnd() * 4000, 3)
    for (let i = 0; i < l2; i++) { const v = bp(rnd() * 2 - 1) * amp * 4 * Math.exp(-i / (l2 * 0.4)); add(s + i, v * (1 - pan), v * pan) }
  }
}
// 5 들어 올리기 — 돌에 긁히는 짧은 소리 → 낮은 톡 → 작게 우는 청동 (사인파 넷 대신 거친 들뜸 + 맥놀이 짝)
{
  const s0 = at(4.2), bp = bandpass(1300, 1.2)
  for (let i = 0; i < at(0.16); i++) { const t = i / SR, rough = 0.5 + 0.5 * Math.sin(2 * Math.PI * 38 * t + rnd() * 0.8); add(s0 + i, bp(rnd() * 2 - 1) * 0.24 * rough * Math.sin(Math.PI * t / 0.16)) }
  const s1 = s0 + at(0.17), lp = bandpass(260, 0.9)
  for (let i = 0; i < at(0.05); i++) add(s1 + i, lp(rnd() * 2 - 1) * 0.9 * Math.exp(-i / at(0.012)))
  // 청동: 배음마다 아주 가까운 짝(맥놀이) · 짧은 잡음으로 들뜸 · 높은 것일수록 빨리
  const PART = [[1093, 1.0, 1.3], [1101, 0.6, 1.1], [2742, 0.45, 0.7], [2756, 0.3, 0.6], [4518, 0.22, 0.4], [6705, 0.1, 0.22]]
  for (const [fq, a, d] of PART) { let ph = rnd() * 6.28; for (let i = 0; i < at(2.2); i++) { const t = i / SR, env = Math.exp(-t / d) * (1 - Math.exp(-t / 0.002)); ph += 2 * Math.PI * fq * (1 + 0.0007 * Math.sin(2 * Math.PI * 3 * t)) / SR; add(s1 + i, 0.035 * a * env * Math.sin(ph), 0.035 * a * env * Math.sin(ph + 0.5)) } }
}
// (옛 지글거림 — 흰 잡음을 한 번 차분한 것, 검수에서 벽으로 보여 뺌)
if (false)
{
  const s0 = at(2.4), len = at(1.7)
  let prev = 0
  for (let i = 0; i < len; i++) {
    const t = i / SR, w = rnd() * 2 - 1, hp = w - prev; prev = w
    const crack = rnd() < 0.004 ? 3 : 1
    const env = Math.min(1, t / 0.15) * Math.exp(-t / 0.55)
    add(s0 + i, hp * 0.05 * env * crack * (0.7 + rnd() * 0.3), hp * 0.05 * env * crack * (0.7 + rnd() * 0.3))
  }
}
// 6 잔향 — 작은 돌방 (프리버브 결 · 빗살 여덟 + 올패스 넷)
function reverb(x, combs, allp, fb, wet) {
  const y = new Float64Array(N)
  for (const d of combs) { const b = new Float64Array(d); let j = 0, lp = 0; for (let i = 0; i < N; i++) { const o = b[j]; lp = o * 0.6 + lp * 0.4; b[j] = x[i] + lp * fb; y[i] += o; j = (j + 1) % d } }
  let z = y
  for (const d of allp) { const b = new Float64Array(d), o = new Float64Array(N); let j = 0; for (let i = 0; i < N; i++) { const bo = b[j]; const v = z[i] + bo * 0.5; o[i] = bo - v * 0.5; b[j] = v; j = (j + 1) % d } z = o }
  for (let i = 0; i < N; i++) x[i] += z[i] * wet / combs.length
}
reverb(L, [1215, 1293, 1390, 1476, 1548, 1623, 1695, 1760].map((d) => Math.round(d * 0.7)), [605, 480, 371, 245], 0.74, 0.45)
reverb(R, [1240, 1318, 1415, 1501, 1573, 1648, 1720, 1785].map((d) => Math.round(d * 0.7)), [630, 505, 396, 270], 0.74, 0.45)
// 끝 — 장면이 디더로 걷히는 7.6~8.5 에 같이 잦아듦
for (let i = 0; i < N; i++) { const t = i / SR, k = t > 7.5 ? Math.max(0, (DUR - 0.05 - t) / 0.95) : 1; L[i] *= k; R[i] *= k }

function writeWav(path, gain) {
  const buf = Buffer.alloc(44 + N * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40)
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain)) * 32767), 46 + i * 4) }
  writeFileSync(path, buf)
}
const measure = (path) => {
  const r = spawnSync(FF, ['-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' })
  const txt = r.stderr
  const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(txt.slice(txt.lastIndexOf('Summary')))?.[1])
  const TP = Number(/Peak:\s+(-?[\d.inf]+) dBFS/.exec(txt.slice(txt.lastIndexOf('True peak')))?.[1])
  const M = Math.max(...[...txt.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => Number(m[1])))
  return { I, TP, M }
}
// 한 번 재고(꼭대기 -12 dBFS 로 둔 판) → 고정 이득 하나
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]))
const g0 = 0.25 / pk
writeWav(`${DIR}/ident.wav`, g0)
const m0 = measure(`${DIR}/ident.wav`)
let db = TARGET_I - m0.I
if (m0.TP + db > MAX_TP) db = MAX_TP - m0.TP
writeWav(`${DIR}/ident.wav`, g0 * 10 ** (db / 20))
const m1 = measure(`${DIR}/ident.wav`)
console.log(`소리 ${DIR}/ident.wav (${DUR}초) · 통합 ${m1.I} LUFS · 순간 최대 ${m1.M.toFixed(1)} LUFS · 꼭대기 ${m1.TP} dBTP`)
if (process.argv.includes('--wav-only')) process.exit(0)
const last = `${DIR}/frames/f${String(FRAMES - 1).padStart(4, '0')}.png`
if (!existsSync(last)) { console.error('칸이 다 없다 — render.ts 먼저'); process.exit(1) }
// 256×144 도트 → 5배 정수배(neighbor) · 소리는 이미 맞춘 크기 그대로(loudnorm 없음)
const r = spawnSync(FF, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${DIR}/frames/f%04d.png`, '-i', `${DIR}/ident.wav`, '-frames:v', String(FRAMES),
  '-vf', 'scale=1280:720:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-tune', 'animation', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' })
if (r.status !== 0) process.exit(r.status ?? 1)
const m2 = measure(OUT)
console.log(`영상 ${OUT} ${(statSync(OUT).size / 1024).toFixed(0)}KB · 통합 ${m2.I} LUFS · 순간 최대 ${m2.M.toFixed(1)} · 꼭대기 ${m2.TP} dBTP`)
