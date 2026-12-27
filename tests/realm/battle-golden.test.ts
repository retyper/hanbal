// 본편 전투 골든 해시 (battle-study 카드 P1 · 11-25) — 앞으로 전투를 고쳐도 옛 길이 글자 하나 달라지지 않았는지 잡는다.
// A: fightRounds 직접 (병종 3종 x 비 6칸 x 정책 3종) · B: advance 가 command 명령 줄(Tactic.cmds/dusk)을 지나는 16턴.
// 판(규칙)을 정말 바꿀 때만 새로 굽는다: BAKE=1 node --test --experimental-strip-types tests/realm/battle-golden.test.ts  (이유는 커밋 글에)
// 큰 판(정책당 N판)은 tools/realm-golden.ts --n 10000. 앞 GOLDEN_N 판의 값은 이 시험과 같다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GOLDEN_N, POLICIES, goldenA, goldenB, RUNS, RUNS_MONTH } from './battle-golden-kit.ts'

// 12-23 B·C 의 mahan 2 · jumong 1 은 장수 경험치를 한 통(레벨)으로 합친 것(heroes.ts gainXp) 때문에 다시 구웠다. A 는 그대로
// 12-19 B·C: 군량·징병·월말 보고 개편의 결과를 기록했다. A의 독립 전투 결과와 B·C의 전투 수는 유지된다.
// 12-15 B·C 의 mahan 2 · jumong 1 은 첫 일터 한 달(P.realm.workFirstTurns 3→1) 때문에 다시 구웠다 — 그 값을 3 으로 돌리면 옛 값과 같다
// 12-24 B·C 전부: 전리품(고을을 차지하면 곳간 몫 · 이긴 싸움의 적 군량 — economy.takeSpoils · baggageSpoils)과 싸움 줄의 앞뒤 사람 수(men) 때문에 다시 구웠다. A 와 B·C 의 싸움 수는 그대로
// 12-25 B·C 의 mahan 2 · jumong 1: AI 가 쇠부리터 → 대장간을 큰 고을 차례보다 먼저 짓고(ai.builds · aiSmithyNodes) 쇠땅부터 개척하고 대장간 쇠를 남기는 것 때문에 다시 구웠다
//   (C mahan 2 의 보고 해시는 들판 싸움 줄의 끝 사람 수를 물러나기 앞에서 재는 것만으로도 바뀐다 · 판 해시는 그대로였다). A · tutorial · 싸움 수는 그대로
// 12-25 오후 B 의 mahan 2 · jumong 1, C 의 mahan 2: 속국의 계절 공물(jumong 1)과 카드로 들어오는 곡식의 바닥·몫(cardGainMin·cardGoodGrain · mahan 2) 때문에 다시 구웠다 — 그 넷을 0·0·0·0.08 로 돌리면 옛 값과 같다
// 12-25 저녁 B·C 모두: 사건 카드를 갈아엎었다(뽑는 카드 · 뒷일 · events.ts · echoes.ts). tutorial 은 판에 lastHarvest 칸이 는 것뿐(보고 해시 그대로) ·
//   cardChance 를 0 으로 하고 lastHarvest · cardSeen 과 점괘 줄(잘못 볼 갈래 목록이 바뀜)을 빼면 여섯 모두 앞의 코드와 같다. A 와 싸움 수는 그대로
// 12-25 밤 B 셋 · C 의 tutorial 1 · jumong 1 의 보고 해시만: 전장에 넘기는 편에 무장(arms · iron — field-command.armsOf)이 실려서 다시 구웠다. 그 넘기기를 끄면 아홉 다 옛 값과 같다. 판 해시와 싸움 수는 그대로
// 12-26 B·C 모두: 무장 올리기 값(쇠 0.03·0.06·0.12 · 단계마다 채비 곡식 0.05·0.1·0.2 — AI 도 같은 값을 낸다)과 도적을 장수에게 맡기는 확률(무예 으뜸 · cardPirateOk 0.45) 때문에 다시 구웠다. A 와 싸움 수는 그대로인지 아래 값으로 본다
// 12-27 B 의 mahan 2 · jumong 1, C 의 jumong 1: 내 판이 부르는 사건 카드 열둘(boardcards.ts)이 뽑는 통에 들어와 그 판에서 뜨는 카드가 달라졌다 (B mahan 2 는 우리 싸움도 24 → 23).
//   cardBoardW 를 0 으로 돌리면 여섯 다 옛 값과 같다. A · tutorial · C mahan 2 는 그대로
// 12-27 아침 B·C 의 mahan 2: 망한 나라와 지금 싸우는 나라가 선물·꾸러 옴·망명자 카드의 주인공이 되던 것을 막아(events.pickKnown · FROM_PEACE) 그 판에서 뜨는 카드가 달라졌다 — 전쟁 거르기를 끄면 둘 다 옛 값과 같다
// 12-27 아침 B 의 mahan 2 · jumong 1, C 의 mahan 2: 미리 보기(planned — 화면과 AI 가 달마다 여러 번)가 답 안 한 사건 카드를 기본 답으로 치르며 진짜 판의 이웃 호감을 바꾸던 것을 막았다.
//   PLAN_SHARED 에 relations 를 되돌리고 카드 비우기를 빼면 아홉 다 옛 값과 같다. A · tutorial · C jumong 1 은 그대로 (차지한 뒤 고르기의 차례 바꿈은 이 판들에 없어 값에 안 걸린다)
// 12-27 B 의 jumong 1: 새로 뽑은 군사가 그 고을에 머무는 가장 큰 군대에 드는 것(season.draftInto · 전에는 이름 차례로 첫 군대) 때문에 다시 구웠다 — 그 고르기를 옛것으로 돌리면 아홉 다 옛 값과 같다. 싸움 수와 나머지 여덟은 그대로
// 12-27 낮 B·C 의 mahan 2 · jumong 1: 사건 카드가 판의 실제와 맞는 이·고을·나라에게만 오게 고쳤다(events.cardFits · 연정 값 두 번 치르던 것 · 마한과 싸우는 사이의 글 · 북과 뿔나팔을 가지러 갈 이).
//   달마다 카드를 펴는 줄(season 의 stepCards)을 끄면 고치기 전후 아홉 다 같다. 싸움 수는 그대로
// 12-27 B 의 mahan 2 만: 도읍과 끊긴 고을을 차지하면 그 고을에 곡식이 남는 것(takenGrain · economy.leaveTownGrain) 때문에 다시 구웠다 — 0 으로 돌리면 아홉 다 옛 값과 같다. 싸움 수는 그대로
const GOLDEN: Record<string, string> = {
  'A auto': '459e7134 oc[draw:31,lose:56,rout:109,routed:38,win:66] ew[captured:69,draw:31,morale:69,retreat:3,share:116,withdraw:12]',
  'A good': '2b74986 oc[draw:23,lose:28,rout:179,routed:27,win:43] ew[captured:89,draw:23,morale:122,share:50,withdraw:16]',
  'A still': 'c6eeb3a1 oc[draw:41,lose:57,rout:97,routed:28,win:77] ew[captured:13,draw:41,morale:108,share:128,withdraw:10]',
  'B tutorial 1': '9e8a63b9 dfb1ee6 ours:2',
  'B mahan 2': 'f542c7b3 8eabcb80 ours:19',
  'B jumong 1': '3c6d5f4b 7793aa9c ours:7',
  'C tutorial 1': '925b975d f9876372 ours:2',
  'C mahan 2': 'ceb62078 586f1085 ours:3',
  'C jumong 1': 'a8667b15 ddf3d1d3 ours:4',
}

for (const p of POLICIES) {
  test(`골든 A ${p} ${GOLDEN_N}판`, () => {
    const h = goldenA(p, GOLDEN_N)
    if (process.env['BAKE']) console.log(`  'A ${p}': '${h}',`)
    assert.equal(h, GOLDEN[`A ${p}`])
    assert.equal(goldenA(p, GOLDEN_N), h, '같은 판 두 번')
  })
}
for (const [reg, nat, seed] of RUNS) {
  test(`골든 B command 길 16턴 ${reg} ${seed}`, () => {
    const { hash, ours } = goldenB(reg, nat, seed)
    if (process.env['BAKE']) console.log(`  'B ${reg} ${seed}': '${hash}',`)
    assert.ok(ours > 0 || process.env['BAKE'], 'command 길을 지난 우리 싸움이 있어야 한다')
    assert.equal(hash, GOLDEN[`B ${reg} ${seed}`])
  })
}
// C: 지금 새 판이 쓰는 달 시계(monthClock 1 · 한 턴 한 달)에서도 command 길을 지나는 16턴
for (const [reg, nat, seed] of RUNS_MONTH) {
  test(`골든 C 달 시계 command 길 16턴 ${reg} ${seed}`, () => {
    const { hash, ours } = goldenB(reg, nat, seed, 16, 1)
    if (process.env['BAKE']) console.log(`  'C ${reg} ${seed}': '${hash}',`)
    assert.ok(ours > 0 || process.env['BAKE'], '달 시계에서도 command 길을 지난 우리 싸움이 있어야 한다')
    assert.equal(hash, GOLDEN[`C ${reg} ${seed}`])
  })
}
