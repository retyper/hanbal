# 지키는 판 가운데 sim 쪽에서 fieldMission 이 빠지는 갈래

Status: Research (input to 재현 조사 결과로 이번 Spec 이 고칠 갈래와 굳힐 시험을 정한다, ag-ypb)
Date: 2026-12-01
Bead: ag-ypb.2

## Purpose

플레이어가 지키는 본편 싸움(침공·공성=수성·기습·야습)과 들판 싸움 가운데, 시험 돌림(`rehearse`)의 보고 줄에
`fieldMission` 이 안 붙거나 붙어도 `missionSetup`/`mapFor` 가 null 이라 실시간 전장을 못 여는 갈래를 찾는다.
Chart notes 의 단서 1·2·4·5·6·8 과 들판 싸움(field:true)을 본다. 윈도우 검수자가 Chart notes 에 적은 원인
(바다·갯벌 길)을 코드와 헤드리스 훑기로 다시 확인한다. 모든 것은 이 브랜치의 `361fbb3e4` 에서 쟀다.

## 1. fieldMission 이 붙는 조건 (코드)

- 보고 줄에 붙는 조건은 고을 싸움·들판 싸움 모두 `mission && tactic?.open` 이다 — `src/realm/season.ts:1759`(고을), `src/realm/season.ts:1440`(들판).
- `mission` 은 `tactic.open || tactic.fieldOrders !== undefined` 일 때 `campaignMission(...)` 의 값이다 — `src/realm/season.ts:1668-1671`(고을), `src/realm/season.ts:1395-1396`(들판).
- `tacticFor` 는 그 판의 열쇠가 없으면 `ANY_BATTLE`('*') 명령을 쓴다 — `src/realm/season.ts:1337-1340`.
- `rehearse` 는 늘 `[ANY_BATTLE]: { cmds: [], open: true }` 를 싣고, 지금 고르는 판도 `open: true` 로 싣는다 — `src/realm/warroom.ts:36-38`. 다 고른 판(`done`)은 `tacOf` 가 `open` 없이 만든다(`src/ui/realm/battlefield.ts:3689`) — 그래서 끝난 판 줄에는 `fieldMission` 이 없지만, 그 판은 `open` 목록에서 빠진다(`src/realm/warroom.ts:40` — `done[l.key] === undefined`). 아직 안 본 판(둘째·셋째)은 `ANY_BATTLE` 의 `open: true` 를 받는다.
- `campaignMission` 이 undefined 를 돌려주는 길은 둘뿐이다: 어느 쪽도 플레이어가 아니거나, `ground.water` — `src/realm/field-command.ts:28`.
- `missionSetup` 이 null 인 길은 `mapFor` 가 null 일 때뿐이다 — `src/realm/field-command.ts:55-65`. `mapFor` 는 `meta.water` 면 null, 그 밖의 모든 갈래(성곽 꼬리표 → `fortMap` · 야습 `nightRaidMap` · 기습 `landAmbush` · 여울/고개/숲 · `ambushMap` · 맨 들판)는 지도를 돌려준다 — `src/field/map.ts:221-266`.
- 두 곳에 넘기는 `water` 는 `navalApproach(edgeKind)` = `k === 'sea' || k === 'mudflat'` 이다 — `src/realm/season.ts:1000`, 넘기는 자리 `src/realm/season.ts:1669`(고을), `src/realm/season.ts:1396`(들판). 카드 전투 쪽 `water`(`isWater(edgeKind) || node.kind === 'port'`, `src/realm/season.ts:1620`)와 다르다 — 여울·갈대·뭍길로 온 포구 싸움은 전장으로 간다.
- 화면은 `l.fieldMission && !host.px` 일 때만 들머리 → `commandField` 로 가고, 아니면 카드 무대로 간다 — `src/ui/realm/battlefield.ts:4077`.

따라서 코드로는, 플레이어가 낀 판에서 `fieldMission` 이 빠지는 길은 **길의 종류가 sea·mudflat 인 판 하나뿐**이다(고을 싸움·들판 싸움 둘 다, 지키는 판·치는 판 둘 다).

## 2. mapFor 전수 시험 (헤드리스)

`tools/out/defend-scan/mapfor.ts`(커밋하지 않은 훑기 도구)로 꼬리표 6가지(none·palisade·palisade+moat·earthwall·palace·highland) × 길 7가지(field·forest·pass·ford·reeds·sea·mudflat) × 기습 3가지(none·success·fail) × 진군 2가지(road·night) × defender 0/1 = 504 판을 `mapFor` 에 넣었다. `water` 는 길이 sea·mudflat 일 때만 true(season.ts:1000 과 같게).

```
$ node --experimental-strip-types tools/out/defend-scan/mapfor.ts
ok 360 null 144
null edges: sea,mudflat
sea edge with water:false → map
```

- null 은 sea·mudflat 길의 144판뿐. 성벽 큰 고을(earthwall·palace=궁성)의 공성, 야습(night+gate → `nightRaidMap`), 기습(`landAmbush`) 모두 지도가 나온다(단서 4·5).
- 같은 sea 길이라도 `water:false` 면 `fortMap` 이 나온다 — 상륙전 지도를 따로 만들지 않아도 `water` 거름만 풀면 지도는 서지만, 물가 가장자리는 없다(Spec 이 정할 일).

## 3. 본편 훑기 (헤드리스 · 시험 돌림 그대로)

`tools/out/defend-scan/scan.ts`(커밋하지 않음): 판을 `startRegion(region, seed, me)` · `applyTier(r,1)` 로 열고, 달마다 `decide(r, me, 'planner') + aiOrders(r)` 로 굴린다. 매 달 `rehearse(r, orders, done, null, me)` 를 화면처럼 되풀이하며(판마다 `done[key] = {cmds:[]}` 를 넣어 둘째·셋째 판까지) 각 판의 `fieldMission` 과 `missionSetup(fm)` 을 본다. 덤으로 `advance(..., {[ANY_BATTLE]:{cmds:[],open:true}})` 의 줄 가운데 `ours()` 가 아닌데 우리 군대가 그 고을에 있거나 그리로 가던 판(구원군)을 센다.

명령: `node --experimental-strip-types tools/out/defend-scan/scan.ts <region> 1,2,3,4,5 40`(첫 나라 · 40달) — yeongnam·seorabeol·south 는 첫 나라로 싸움이 0판이라 `… <region> 1,2 40 all`(모든 나라 · 씨앗 2)로 다시 돌렸다.

| 지역 | 지킨 판 (빠짐) | 친 판 (빠짐) | 빠진 판의 길 |
|---|---|---|---|
| byeonhan-mini (us · 씨앗 1~5) | 8 (8) | 0 | 모두 sea |
| gujibong (garak) | 6 (3) | 10 (1) | 모두 sea |
| jumong | 15 (0) | 14 (0) | — |
| mahan | 23 (0) · 들판 10 · 둘째+ 5 | 20 (0) | — |
| daemusin | 9 (0) · 기습 당함 3 · 들킴 1 | 5 (0) | — |
| tutorial | 0 | 10 (0) | — |
| yeongnam (all · 씨앗 1,2) | 1 (0) | 1 (0) | — |
| south (all · 씨앗 1,2) | 3 (0) | 1 (0) | — |
| seorabeol (all · 씨앗 1,2) | 0 | 0 | — |

빠진 12판 모두 `fm=no`(줄에 `fieldMission` 자체가 없음 · `mapFor` null 로 빠진 판은 없다) 이고 모두 `via=sea` 다. 예:

```
byeonhan-mini me=us seed=3 t=10 key=our-cap:a-dokro def · town · via=sea · amb=caught · ap=night · pincer=false · ord=0 tags=capital+palisade fm=no
byeonhan-mini me=us seed=4 t=14 key=goja-vil:a-dokro def · town · via=sea · amb=none · ap=road · pincer=false · ord=0 tags=wild fm=no
gujibong me=garak seed=1 t=39 key=gj-mangsan:a-gj-tahae def · town · via=sea · amb=none · ap=road · pincer=false · ord=0 tags=port fm=no
gujibong me=garak seed=5 t=37 key=gj-tahae-camp:a-gj-us atk · town · via=sea · amb=none · ap=road · pincer=false · ord=0 tags=fort+palisade+moat fm=no
```

첫 줄이 윈도우 검수자의 재현 판(변한 축소판 씨앗 3 · 10번째 턴 · 도읍 골포 capital+목책)과 같다.

## 4. 갈래별 판정

| 갈래 (Chart 단서) | 판 | fieldMission | 원인 줄 |
|---|---|---|---|
| 바다·갯벌 길로 온 침공·야습 (새 단서 · 검수자) | byeonhan-mini 8 · gujibong 3 | **없음** | `season.ts:1000` → `:1669` water → `field-command.ts:28` (`mapFor` 도 `map.ts:223`) |
| 바다 길로 우리가 치는 판 | gujibong 1 | **없음** | 위와 같다 |
| 바다·갯벌 길 위 들판 싸움 | 훑기에서 0판 | 코드상 없음 | `season.ts:1396` water → `field-command.ts:28` |
| 1. 한 계절 둘째·셋째 판 | mahan 지킨 5 · 친 4 · gujibong 2 | 있음 | 안 본 판은 `ANY_BATTLE` open (`warroom.ts:36`) |
| 2. 우리 장수 없는 고을 | 지킨 판 중 장수 없음 jumong 8 · mahan 8 · daemusin 5 · gujibong 1(뭍) 등 | 있음 (바다 길만 빠짐) | — |
| 4. 성벽 큰 고을(walled·궁성) 공성 | 본편 훑기 0판 · `mapFor` 시험 earthwall·palace 모두 지도 | 있음 (바다 길만 빠짐) | `map.ts:224-229` |
| 5. 기습·야습 | daemusin 기습 당함 3 · 들킴 1 · byeonhan 야습(바다) 3 | 뭍이면 있음 | `map.ts:228-229`·`:243-249` |
| 6. tutorial · jumong | tutorial 친 10 · jumong 29 | 있음 | 해비 사로잡기 `field-command.ts:53` |
| 8. 구원군 — 동맹 고을을 지키는 판 | 훑기에서 0판 | 화면에 안 나옴 (카드도 전장도 아님) | `ours()` 는 atkFaction/defender 만 본다(`warroom.ts:16-18`) · 지키는 편 `player` 는 그 나라 mind(`season.ts:1190`) 라 `campaignMission` 도 undefined(`field-command.ts:28`) |
| 들판 싸움 (뭍) | mahan 지킨 10 · 친 2 · gujibong 1 | 있음 | — |

결론: sim 쪽에서 플레이어 판의 `fieldMission` 이 빠지는 갈래는 **sea·mudflat 길** 하나다. 다른 단서 갈래는 훑은 범위 안에서 모두 `fieldMission` 과 지도가 나왔다. 구원군은 카드로 열리는 갈래가 아니라 아예 우리 판으로 안 잡히는 갈래다(형이 본 「카드 수성」 과는 다르다).

## 5. 재현 레시피

```ts
let r = startRegion('byeonhan-mini', 3, 'us'); applyTier(r, 1)
for (let t = 0; t < 10; t++) r = advance(r, [...decide(r, 'us', 'planner'), ...aiOrders(r)]).next
const orders = [...decide(r, 'us', 'planner'), ...aiOrders(r)]
const { line } = rehearse(r, orders, {}, null, 'us')
// line.key === 'our-cap:a-dokro' · line.defender === 'us' · line.via === 'sea' · line.fieldMission === undefined
```

같은 판이 씨앗 5 · 11번째 턴(`our-cap:a-dokro`), 씨앗 4 · 11번째 턴(야습 성공)에도 난다. 뭍 대조군: mahan 씨앗 1~5 · 40달의 지킨 판 23개 모두 `fieldMission` 과 지도가 있다.

## Open questions / gaps

- 성벽 큰 고을(walled·궁성)의 본편 공성은 훑기에서 한 판도 안 나왔다 — `mapFor` 직접 시험(§2)으로만 덮었다.
- 구원군(동맹 고을에 우리 군대가 선 판)도 훑기에서 0판 — 코드 읽기로만 판정했다. 이 판을 우리 판으로 열지는 Spec 이 정한다.
- 바다·갯벌 들판 싸움(`season.ts:1396`)은 훑기에서 0판 — 코드로만 빠짐을 확인했다.
- yeongnam·south·seorabeol 은 40달 안 싸움이 거의 없어 표본이 작다(씨앗 2 · 모든 나라).
- 상륙전 지도(물가 가장자리) · 배 병종의 셈 · 카드 바다 보정(ram 등)을 전장으로 옮길 때의 밸런스는 이 조사 밖이다 — `water` 만 풀면 sea 길도 `fortMap`/맨 들판이 나온다(§2)는 것까지만 확인했다.
- 화면 쪽은 이 환경에서 볼 수 없다 — 윈도우 검수자의 실제 화면 재현(Chart notes)과 ag-ypb.3 조사에 기댄다.
