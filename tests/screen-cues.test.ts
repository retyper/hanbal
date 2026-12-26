/**
 * 따로 도는 화면(활쏘기 대회 · 밤 임무 · 해적과 산적 막기 · 열전)의 소리가 제 순간에 이어져 있나 (12-26 점검: 조용하던 순간).
 * 이 화면들의 시작 파일은 켜지자마자 그림판과 화면을 만들어 머리로만 띄울 수 없다 — 판의 사건은 판을 돌려서, 이어짐은 소스 글로 본다.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createNight, stepNight } from '../src/night/sim.ts'
import { createPirate, stepPirate } from '../src/pirate/sim.ts'
import { HAEBI_END, P } from '../src/tune/params.ts'

const read = (file: string): string => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
const count = (text: string, what: RegExp): number => text.match(new RegExp(what.source, 'g'))?.length ?? 0
/** 그 말로 시작해 첫 칸의 닫는 괄호(} 또는 }) )까지 */
function part(text: string, from: string): string {
  const at = text.indexOf(from)
  assert.ok(at >= 0, `${from} 이 없다`)
  const end = text.slice(at).search(/\n\}\)?\n/)
  assert.ok(end > 0, `${from} 의 끝이 없다`)
  return text.slice(at, at + end)
}

test('활쏘기 대회: 사이 카드 · 끝 카드는 도장이 박히는 때에 제 소리를 한 번, 단추 소리는 한 곳에서 한 번', () => {
  const src = read('contest-main.ts')
  const stamp = part(src, 'function stampCard')
  assert.equal(count(stamp, /\bcue\(/), 1)
  assert.match(stamp, /cue\(slot, vol, P\.realm\.contestStampS\)/)
  assert.match(part(src, 'function showBetween'), /stampCard\(true, 'tap_drum', P\.realm\.contestRoundVol/)
  assert.match(part(src, 'function showEnd'), /stampCard\(won, won \? 'horn_victory' : 'bad_big', won \? P\.realm\.contestWinVol : P\.realm\.contestLoseVol/)
  const click = part(src, "ui.addEventListener('click'")
  assert.equal(count(click, /\bcue\(/), 1)
  // 본편이 창을 곧바로 치우는 단추는 누른 소리가 들릴 틈을 둔다
  assert.match(click, /later\(\(\) => \{ send\('skip'\); showIntro\(\) \}\)/)
  assert.match(click, /case 'back': later\(/)
  assert.ok(P.realm.frameLeaveMs >= 60 && P.realm.frameLeaveMs <= 200)
})

test('밤 임무: 다음 지붕으로 넘어가면 판이 한 번 알리고, 화면은 그 한 번에 발걸음 소리를 낸다', () => {
  const n = createNight({ seed: 7 })
  n.phase = 'move'
  n.phaseAt = n.tick
  const idle = { aimX: 10, aimY: 0, drawing: false, steady: false, parry: false }
  let told = 0
  for (let i = 0; i < Math.ceil((P.night.moveTime + 1) * P.sim.hz); i++) {
    stepNight(n, idle)
    told += n.events.filter((e) => e.t === 'stage').length
    n.events.length = 0 // 화면이 읽고 비운다 (night-main frame)
  }
  assert.equal(n.stage, 1)
  assert.equal(told, 1)
  const src = read('night-main.ts')
  const sound = part(src, 'function nightSound')
  assert.match(sound, /if \(kind === 'stage'\) \{ realmCue\(snd\('tap_move'\), P\.night\.stageVol\); return \}/)
  // 적장이 달아난 순간의 소리는 끝 카드가 낸다 — 여기서 또 내면 두 번 울린다
  assert.doesNotMatch(sound, /kind === 'flee'|case 'flee'/)
  assert.match(part(src, 'function endSound'), /good \? 'realm\/sfx\/plot\/night_h\.mp3' : snd\('bad_big'\)/)
  assert.equal(count(part(src, "ui.addEventListener('click'"), /\brealmCue\(/), 1)
})

test('해적 막기: 물결 · 목책 깨짐 · 막음과 짐의 신호가 해적 판과 산적 판에 다 이어져 있다', () => {
  // 첫 물결은 두 판 다 사건으로 알린다
  for (const mode of ['pirate', 'bandit'] as const) {
    const run = createPirate({ seed: 3, sev: 2, mu: 5, watch: 0, ...(mode === 'bandit' ? { mode } : {}) })
    let waves = 0
    for (let i = 0; i < P.sim.hz * 4 && waves === 0; i++) {
      run.events.length = 0
      stepPirate(run, { aimX: 10, aimY: 0, drawing: false, steady: false, parry: false })
      waves += run.events.filter((e) => e.t === 'wave').length
    }
    assert.equal(waves, 1, mode)
  }
  const src = read('pirate-main.ts')
  assert.doesNotMatch(src, /bandit \? new Audio|bandit \? \{\s*wave|bandit && battleMuted|!bandit \|\| !battleMuted/) // 한 판에만 걸린 조건이 없다
  for (const [cue, times] of [["'wave'", 1], ["'wall'", 1], ["won \\? 'held' : 'lost'", 1]] as const) assert.equal(count(src, new RegExp(`raidCue\\(${cue}, `)), times, cue)
  assert.match(part(src, 'function raidCue'), /if \(document\.hidden \|\| battleMuted\(\)\) return/)
  assert.match(part(src, 'function syncRaidMusic'), /!live \|\| document\.hidden \|\| muted/)
})

test('열전 결과 칸: 칸마다 들어오는 그 순간에 엽전 한 닢 — 한 칸씩, 다시 그려도 한 번', () => {
  const src = read('raid-main.ts'), css = read('raid/combat.css')
  const loot = part(src, 'function showLoot')
  assert.match(loot, /addEventListener\('animationstart', \(\) => sound\.market\.tap\(\), \{ once: true \}\)/)
  assert.match(loot, /tiles\.slice\(lootShown\)/)
  assert.match(loot, /lootShown = Math\.max\(lootShown, tiles\.length\)/)
  assert.ok(HAEBI_END.lootGapMs >= 200 && HAEBI_END.lootGapMs <= 500) // 한 번에 하나씩 보일 만큼
  assert.match(css, /\.result-loot \.loot\.loot-new\{animation:loot-in [^}]*var\(--loot-wait,0ms\) both\}/)
  // 소리가 움직임의 시작에 걸려 있다 — 움직임 줄이기에서도 흐려지며 나타나는 움직임은 남아야 한다
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.result-loot \.loot\.loot-new\{animation-name:loot-fade\}\}/)
})

test('열전 채비 화면: 안 되는 손길은 거절 소리, 되는 손길은 엽전 소리', () => {
  const src = read('raid-main.ts')
  const shop = part(src, 'function renderShop'), market = part(src, 'function renderMarket'), menu = part(src, 'function renderStageMenu')
  assert.match(menu, /if \(want && !hardOk\) \{ sound\.market\.no\(\);/) // 잠긴 난이도
  assert.match(menu, /\[data-stage\]'\)\.forEach\(b => b\.onclick = \(\) => \{ sound\.market\.tap\(\);/) // 판 고르기
  assert.match(shop, /if \(!buy\(meta, key\)\) \{ sound\.market\.no\(\);/) // 못 사는 강화
  assert.match(shop, /if \(refundPoor\) \{ sound\.market\.no\(\);/) // 모자란 되돌리기
  assert.match(market, /if \(returnGood\(meta, Number\(b\.dataset\.back\)\)\) \{ sound\.market\.tap\(\);/) // 보따리 물리기
  assert.match(src, /if \(reroll\(run\)\) \{ sound\.market\.tap\(\);/) // 레벨업 다시 뽑기
  // 강화 칸의 흐린 가게에서 장터로 넘어와도 막 들어선 것(문 풍경 · 장터 음악) · 폰의 뒤로 단추는 닫기 단추와 같은 길(음악이 멎는다)
  assert.match(market, /querySelector\('\.stall:not\(\.dim\)'\) === null/)
  assert.match(part(src, 'function backPressed'), /if \(!\$\('shop'\)\.hidden\) \{ \$\('close-shop'\)\.click\(\); return \}/)
})
