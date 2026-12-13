/**
 * 고을 구역 굽기 (FOCUS H · 형: "국경이 줌마다 꼬이고 작으면 사라짐") — 판마다 고을 구역을 한 번 셈해 src/realm/data/zones/<판>.ts 로 적는다.
 * 게임은 이 셈을 하지 않는다. 고을 자리·종류·길(또는 realm.border* · roadCorridor* params)을 바꾸면 다시 돌린다.
 *
 *   node --experimental-strip-types tools/bake-zones.ts [--check] [판 …]
 *   --check — 다시 셈한 결과를 지금 파일과 대조한다 (파일을 쓰지 않는다).
 *   --stub 판 … — 구역 파일이 아직 없는 판에 빈 구역을 만든다.
 *
 * 같은 입력이면 같은 글자가 나온다 (결정론 — 칸 셈·다듬기에 무작위가 없다).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { REGION_IDS } from '../src/realm/data/regions/index.ts'
import type { ZoneData } from '../src/realm/data/zones/index.ts'
import { packPath } from '../src/realm/data/zones/pack.ts'
import type { RegionId } from '../src/realm/types.ts'

const args = process.argv.slice(2)
const options = new Set(args.filter((arg) => arg.startsWith('-')))
const names = args.filter((arg) => !arg.startsWith('-'))
const stub = options.has('--stub')
const check = options.has('--check')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

for (const option of options) if (option !== '--stub' && option !== '--check') fail(`없는 옵션: ${option}`)
for (const name of names) if (!REGION_IDS.some((region) => region === name)) fail(`없는 판: ${name}`)
if (stub && (check || names.length === 0)) fail('--stub 뒤에 새 판 이름을 적어 주세요.')
const regions = names.length > 0 ? [...new Set(names as RegionId[])] : REGION_IDS
const zoneFile = (region: RegionId): URL => new URL(`../src/realm/data/zones/${region}.ts`, import.meta.url)
if (stub) for (const region of regions) if (existsSync(zoneFile(region))) fail(`구역 파일이 이미 있습니다: ${region}`)

const q = (s: string): string => JSON.stringify(s)
function format(z: ZoneData): string {
  let s = '// 구운 고을 구역 — tools/bake-zones.ts 가 만든다. 손으로 고치지 말 것 (고을 자리·길을 바꾸면 다시 굽는다)\n'
  s += "import type { PackedZone } from './index.ts'\n\n"
  s += `export const ZONE: PackedZone = {\n  hash: ${q(z.hash)},\n  w: ${z.w},\n  h: ${z.h},\n`
  s += `  size: { ${Object.entries(z.size).map(([id, v]) => `${q(id)}: ${v}`).join(', ')} },\n`
  s += '  fill: {\n'
  for (const [id, d] of Object.entries(z.fill)) s += `    ${q(id)}: ${q(packPath(d))},\n`
  s += '  },\n  edge: [\n'
  for (const [a, b, d] of z.edge) s += `    [${q(a)}, ${q(b)}, ${q(packPath(d))}],\n`
  s += '  ],\n}\n'
  return s
}

if (stub) {
  const blank = format({ hash: '', w: 0, h: 0, size: {}, fill: {}, edge: [] })
  for (const region of regions) writeFileSync(zoneFile(region), blank, { flag: 'wx' })
} else {
  const { bakeRegion } = await import('./zonegeo.ts') // 빈 구역만 적을 땐 안 읽는다 (zonegeo 가 구역 데이터를 읽는 길 펴기를 부른다)
  const baked = regions.map((region) => {
    const t0 = performance.now()
    const { data, cells } = bakeRegion(region)
    const empty = Object.entries(cells).filter(([, n]) => n === 0).map(([id]) => id)
    if (empty.length > 0) fail(`${region}: 땅 없는 고을 ${empty.join(', ')}`)
    return { region, output: format(data), towns: Object.keys(cells).length, edges: data.edge.length, ms: performance.now() - t0 }
  })
  for (const { region, output, towns, edges, ms } of baked) {
    const file = zoneFile(region)
    if (check) {
      if (!existsSync(file) || readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== output) {
        console.error(`${region}: 다시 구워야 합니다.`)
        process.exitCode = 1
        continue
      }
    } else writeFileSync(file, output)
    console.log(`${region}: ${ms.toFixed(0)}ms · 고을 ${towns} · 변 ${edges} · ${(Buffer.byteLength(output) / 1024).toFixed(0)}KB${check ? ' · 파일 일치' : ''}`)
  }
}
