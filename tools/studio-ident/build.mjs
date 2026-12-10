/**
 * 제작사 영상 묶기 — 쇠 울림 소리를 합성하고(배음 · 쿵 · 불티 · 잔향) 칸(render.ts)과 함께 mp4 로 굽는다.
 *
 *   node tools/studio-ident/build.mjs [나갈 파일 · 기본 public/realm/logo/studio-ident.mp4] [--wav-only]
 * 소리는 다 합성이라 출처 줄이 필요 없다. ffmpeg 는 imageio_ffmpeg 것(HANDOFF 「새로 생긴 일하는 법」).
 */
import { writeFileSync, existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const FF = 'C:/Users/my/AppData/Roaming/Python/Python39/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
const DIR = 'D:/에셋창고/studio-ident'
const OUT = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'public/realm/logo/studio-ident.mp4'
const SR = 48000, DUR = 5.6, STRIKE = 0.75, N = Math.round(SR * DUR)
const L = new Float64Array(N), R = new Float64Array(N)
let seed = 11
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const add = (i, l, r = l) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r } }
const S0 = Math.round(STRIKE * SR)

// 1 쾅 전 — 풀무 바람처럼 차오르는 낮은 숨 (걸러 낸 잡음)
{ let lp = 0, lp2 = 0
  for (let i = 0; i < S0; i++) { const t = i / SR, k = Math.max(0, (t - 0.05) / (STRIKE - 0.05)); lp += 0.02 * (rnd() * 2 - 1 - lp); lp2 += 0.05 * (lp - lp2); add(i, lp2 * 4.5 * k ** 2.2) } }
// 2 쇠 울림 — 모루를 친 배음 (어긋난 배음 · 높은 것일수록 빨리 잦아듦 · 좌우 살짝 어긋나 넓게)
const PART = [[523, 1.0, 2.6], [1298, 0.55, 1.9], [2127, 0.42, 1.4], [3011, 0.3, 1.0], [3966, 0.2, 0.75], [5240, 0.12, 0.5], [6810, 0.07, 0.35]]
for (const [f, a, d] of PART) {
  for (let i = 0; i < N - S0; i++) { const t = i / SR, env = Math.exp(-t / d) * (1 - Math.exp(-t / 0.0015)); add(S0 + i, 0.16 * a * env * Math.sin(2 * Math.PI * f * t), 0.16 * a * env * Math.sin(2 * Math.PI * f * 1.0025 * t + 0.6)) }
}
// 3 쿵 — 낮게 떨어지는 몸통 + 아주 낮은 울림
for (let i = 0; i < SR * 2; i++) { const t = i / SR; const ph = 2 * Math.PI * (48 * t + 30 * (1 - Math.exp(-t / 0.05)) * 0.05); add(S0 + i, 0.75 * Math.exp(-t / 0.32) * Math.sin(ph) + 0.35 * Math.exp(-t / 1.1) * Math.sin(2 * Math.PI * 33 * t)) }
// 4 때리는 순간 — 짧은 잡음 터짐
for (let i = 0; i < SR * 0.05; i++) { const t = i / SR; add(S0 + i, (rnd() * 2 - 1) * 0.7 * Math.exp(-t / 0.006), (rnd() * 2 - 1) * 0.7 * Math.exp(-t / 0.006)) }
// 5 불티 — 잦아드는 따닥 (좌우 흩어짐)
for (let n = 0; n < 160; n++) {
  const at = S0 + Math.round(SR * (0.02 + rnd() ** 2.2 * 1.6)), pan = rnd(), amp = 0.05 + rnd() * 0.12, len = Math.round(SR * (0.002 + rnd() * 0.004)), f = 3000 + rnd() * 5000
  for (let i = 0; i < len; i++) { const t = i / SR, v = amp * Math.exp(-t / 0.0012) * Math.sin(2 * Math.PI * f * t) * (rnd() * 0.6 + 0.7); add(at + i, v * (1 - pan), v * pan) }
}
// 6 빛줄기 — 높은 방울 소리 한 번 (3.0초)
{ const s = Math.round(3.02 * SR); for (let i = 0; i < SR * 1.6; i++) { const t = i / SR, env = (1 - Math.exp(-t / 0.08)) * Math.exp(-t / 0.55); add(s + i, 0.045 * env * (Math.sin(2 * Math.PI * 2637 * t) + 0.6 * Math.sin(2 * Math.PI * 3951 * t + 1)), 0.045 * env * (Math.sin(2 * Math.PI * 2640 * t + 0.3) + 0.6 * Math.sin(2 * Math.PI * 3955 * t))) } }
// 7 잔향 — 빗살 거르개 넷 + 올패스 둘 (슈뢰더) · 넓은 대장간
function reverb(x, combs, allp, wet) {
  const y = new Float64Array(N)
  for (const [d, g] of combs) { const b = new Float64Array(d); let j = 0, lp = 0; for (let i = 0; i < N; i++) { const o = b[j]; lp = o * 0.75 + lp * 0.25; b[j] = x[i] + lp * g; y[i] += o; j = (j + 1) % d } }
  let z = y
  for (const [d, g] of allp) { const b = new Float64Array(d), o = new Float64Array(N); let j = 0; for (let i = 0; i < N; i++) { const bo = b[j]; const v = z[i] + bo * g; o[i] = bo - v * g; b[j] = v; j = (j + 1) % d } z = o }
  for (let i = 0; i < N; i++) x[i] += z[i] * wet / combs.length
}
// 빗살 넷은 30ms 되울림이 「찌잉」 떨림으로 들렸다(파형에 줄무늬) → 프리버브 결: 빗살 여덟 + 올패스 넷 · 좌우 23칸 어긋남
reverb(L, [[1215, 0.8], [1293, 0.8], [1390, 0.8], [1476, 0.8], [1548, 0.8], [1623, 0.8], [1695, 0.8], [1760, 0.8]], [[605, 0.5], [480, 0.5], [371, 0.5], [245, 0.5]], 0.9)
reverb(R, [[1240, 0.8], [1318, 0.8], [1415, 0.8], [1501, 0.8], [1573, 0.8], [1648, 0.8], [1720, 0.8], [1785, 0.8]], [[630, 0.5], [505, 0.5], [396, 0.5], [270, 0.5]], 0.9)
// 끝 — 마지막 0.6초 잦아듦 · 꼭대기 -1 dBFS
for (let i = 0; i < N; i++) { const t = i / SR, k = t > DUR - 0.7 ? Math.max(0, (DUR - t) / 0.7) : 1; L[i] *= k; R[i] *= k }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]))
const gain = 0.89 / pk
const buf = Buffer.alloc(44 + N * 4)
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22)
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40)
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain)) * 32767), 46 + i * 4) }
writeFileSync(`${DIR}/ident.wav`, buf)
console.log(`소리 ${DIR}/ident.wav (${DUR}초)`)
if (process.argv.includes('--wav-only')) process.exit(0)
if (!existsSync(`${DIR}/frames/f0167.png`)) { console.error('칸이 다 없다 — render.ts 먼저'); process.exit(1) }
const r = spawnSync(FF, ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${DIR}/frames/f%04d.png`, '-i', `${DIR}/ident.wav`,
  '-vf', 'scale=1280:720:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' })
if (r.status !== 0) process.exit(r.status ?? 1)
console.log(`영상 ${OUT} ${(statSync(OUT).size / 1024).toFixed(0)}KB`)
