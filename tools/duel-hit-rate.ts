// 평범한 유저 — 다가가서 계속 때린다(0.25초 간격으로 누름). 적이 치려 들면 30% 만 막는다. 내 휘두름 가운데 몇이 들어가나
import { createArena, stepArena } from '../src/duel/arena.ts'
import { makeRng } from '../src/core/rng.ts'
const kits = ['sword','axe','spear','bow'] as const
for (const [tier, mu, foeMu] of [[0,5,4],[1,5,5],[3,6,7],[4,7,8],[6,8,9],[6,8,10]] as const) for (const kit of kits) {
  const c = { swings: 0, hit: 0, block: 0, parry: 0, whiff: 0, win: 0, n: 0, len: 0, hurt: 0 }
  for (let seed = 1; seed <= 60; seed++) {
    const s = createArena({ seed, tier, muMe: mu, muFoe: foeMu, weapons: { me: kit, foe: 'sword' }, opening: { gap: 66, holdSec: 1.4 } } as never), rng = makeRng(seed * 7)
    let next = 0, since = -1, plan = -1
    while (s.over === null) {
      const dx = s.foe.x - s.me.x, dy = s.foe.y - s.me.y, d = Math.hypot(dx, dy), far = d > s.reach.me - 1
      if (s.foe.action === 'attack' && s.foe.since !== plan) { plan = s.foe.since; if (rng.next() < .3) since = s.t + 5 }
      const guard = s.t === since, press = !guard && !far && s.t >= next
      if (press) next = s.t + 15
      const before = s.me.since, act = s.me.action
      const ev = stepArena(s, { x: far ? Math.sign(dx) : 0, y: Math.abs(dy) > 2 ? Math.sign(dy) : 0, attack: press, guard, attackPressed: press, guardPressed: guard })
      if (s.me.action === 'attack' && (s.me.since !== before || act !== 'attack')) c.swings++
      for (const e of ev) if (e.target === 'foe') { if (e.contact === 'hit') c.hit++; else if (e.contact === 'block') c.block++; else if (e.contact === 'parry') c.parry++ } else if (e.contact === 'hit') c.hurt++
    }
    c.n++; c.len += s.t / 60; if (s.over === 'ko' || s.over === 'win') c.win++
  }
  const p = (x: number): string => (100 * x / c.swings).toFixed(0).padStart(3) + '%'
  console.log(`단${tier} 무예${mu}:${foeMu} ${kit.padEnd(6)} 휘두름 ${(c.swings / c.n).toFixed(0)} 들어감 ${p(c.hit)} 막힘 ${p(c.block)} 튕김 ${p(c.parry)} 헛침 ${p(c.swings - c.hit - c.block - c.parry)} · 맞은 수 ${(c.hurt / c.n).toFixed(1)} · 이김 ${(100 * c.win / c.n).toFixed(0)}% · ${(c.len / c.n).toFixed(0)}초`)
}
