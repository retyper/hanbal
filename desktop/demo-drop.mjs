// 체험판 사본(desktop/game)에서 체험판에 나올 수 없는 장수의 영상 · 전투 그림을 뺀다 (형 12-25 「알아서해」).
// 얼굴(bust · bust-hd)은 남긴다 — 자식의 얼굴이 이 가운데서 정해지고, 도감은 못 만난 장수를 「???」 로 보인다.
// 나올 수 있는 장수 = 배우는 판 + 1장의 장수 + 떠돌이 전부. 열전 · 연습은 이 가운데 우리 편이 된 장수와 해비만 쓴다 (tests/demo-drop.test.ts).
// 쓰는 법: node --experimental-strip-types desktop/demo-drop.mjs [게임폴더] [--dry]
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startRegion } from '../src/realm/data/regions/index.ts'
import { HERO_POOL } from '../src/realm/data/heroes-pool.ts'
import { GEN_OWN, generalSprite, HERO_BUST } from '../src/realm/data/art.ts'
import { AWAKENED_BY_BASE } from '../src/realm/data/awakenedSpritesGenerated.ts'
import { DEMO_REGIONS } from '../src/realm/edition.ts'

/** 장수 하나의 그림이 든 폴더 — 파일(폴더) 이름이 장수의 초상 이름이나 띠 이름으로 시작한다 */
export const DIRS = ['awaken-loop', 'awaken-hd', 'awaken', 'anim-px', 'anim2', 'skill-body', 'skill-body/aw1', 'skill-body/cut', 'raid/ending', 'hit/bust', 'hit/awaken', 'omake/new-cast']

/** 전장이 장수 그림이 없을 때 대신 쓰는 띠 (src/field/viewArt.ts DEFAULT_HERO · src/field-main.ts HERO_KEY_*) */
export const FIELD_DEFAULTS = ['ara', 'bakdal']

export function demoHeroes() {
  const out = new Map(HERO_POOL.map((h) => [h.id, h]))
  for (const region of DEMO_REGIONS) for (const h of Object.values(startRegion(region, 1, 'baekje').heroes)) out.set(h.id, h)
  return [...out.values()]
}
const artNames = (h) => [HERO_BUST[h.id], generalSprite(h), generalSprite({ ...h, ascended: true })].filter((x) => x !== undefined)

/** 파일 이름 → 어느 장수의 그림인가 (장수 그림이 아니면 null) */
export function ownerOf(name, all) {
  const stem = name.replace(/^(gen-|defeat_|victory_aw_|victory_)/, '')
  let best = null
  for (const k of all) if (stem.startsWith(k) && !/^[A-Za-z0-9]/.test(stem.slice(k.length)) && (best === null || k.length > best.length)) best = k
  return best
}
export function artSets() {
  const keep = new Set([...demoHeroes().flatMap(artNames), ...FIELD_DEFAULTS])
  const all = new Set([...Object.values(HERO_BUST), ...Object.values(GEN_OWN), ...Object.values(AWAKENED_BY_BASE), ...keep])
  return { keep, all }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dry = process.argv.includes('--dry')
  const root = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? join(dirname(fileURLToPath(import.meta.url)), 'game')
  if (!/[\\/]game[\\/]?$/.test(root)) throw new Error('빌드 사본(…/game)에서만 뺀다: ' + root)
  const { keep, all } = artSets()
  const size = (p) => statSync(p).isDirectory() ? readdirSync(p).reduce((s, f) => s + size(join(p, f)), 0) : statSync(p).size
  let sum = 0
  for (const d of DIRS) {
    const dir = join(root, 'realm', d)
    if (!existsSync(dir)) continue
    let n = 0, bytes = 0, left = 0
    for (const f of readdirSync(dir)) {
      const who = ownerOf(f, all)
      if (who === null || keep.has(who)) { left++; continue }
      n++; bytes += size(join(dir, f))
      if (!dry) rmSync(join(dir, f), { recursive: true })
    }
    sum += bytes
    console.log(`체험판 빼기 ${d.padEnd(15)} ${n}개 ${(bytes / 1e6).toFixed(0)}MB · 남김 ${left}`)
  }
  console.log(`체험판에서 뺀 몫 ${(sum / 1e6).toFixed(0)}MB${dry ? ' (셈만)' : ''}`)
}
