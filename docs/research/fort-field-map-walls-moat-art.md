# 수성 판의 요새 지도 — 성벽·목책·해자가 그림으로 보이는가

Status: Research (input to 재현 조사 결과로 이번 Spec 이 고칠 갈래와 굳힐 시험을 정한다, ag-ypb)
Date: 2026-12-01
Bead: ag-ypb.4

## Purpose

목책·해자·토성·궁성 꼬리표가 붙은 고을을 지키는 판(`mapFor` → `fortMap`)이 실시간 전장 땅에
성벽·목책·해자를 **그림으로** 보이는지, 어떤 그림 파일(`public/realm/field-riverfort` ·
`public/realm/field-props`)이 실제로 불리는지, 빠진 꼬리표는 무엇인지, 그리고 우리 쪽이 지킬 때
(defender = 0) 성·목책 **뒤에서** 시작하는지를 코드와 헤드리스 프로브로 잰다.
눈으로만 판정할 수 있는 것은 §7 윈도우 검수자 확인 목록으로 넘긴다.

프로브 두 개는 저장소 밖(`/tmp/probe-ypb4/`)에 두고 돌렸다 — 커밋하지 않는다. 내용과 출력은 아래에 그대로 옮긴다.

## 1. 꼬리표가 요새 판으로 가는 길

- 본편 실시간 전장: `campaignMission(...)` 이 고을 꼬리표를 그대로 넘긴다 —
  `tags:{highland, palisade:node.tags.includes('palisade'), earthwall:..., moat:..., palace:!!node.walled}`
  (`src/realm/season.ts:1668-1671`). 그 임무를 `missionSetup` 이 `mapFor(m.ground, m.defender)` 로 판을 만든다
  (`src/realm/field-command.ts:56`).
- `defender` 는 `a.player ? 1 : 0` (`src/realm/field-command.ts:29`) — **적이 우리 고을을 치면 defender = 0(우리)**.
- 단독 전장 페이지(`field.html?site=…&role=defend`)도 같은 길: `def = role==='defend' ? 0 : 1` →
  `fieldMapForSite(node, edge, def)` → `mapFor` (`src/field-main.ts:113`, `src/field-main.ts:119-123`, `src/field/map.ts:269-276`).
- `mapFor` 는 `moat || earthwall || palisade || palace` 중 하나라도 있으면 `fortMap` 으로 간다
  (`src/field/map.ts:224-226`). 궁성(`palace`)은 `earthwall` 인자로 함께 넘어가고 세기만 `palaceFort` 배가 붙는다
  (`src/field/map.ts:225-226`). 여울·갈대 길이면 `river=true` 로 강 판 위에 요새를 얹는다 (`src/field/map.ts:226`, `src/field/map.ts:80`).
- 짓기 규칙상 해자·토성은 목책이 먼저다 (`src/realm/economy.ts:438`) — 그래서 「해자만」·「토성만」 고을은 정상 놀이에서는 생기지 않는다(궁성 `walled` 는 꼬리표와 따로라 예외일 수 있다).

## 2. `fortMap` 이 만드는 조각 (헤드리스 프로브 1)

`fortMap` 은 지키는 편 진영 앞 `mvpStakeFromCampCells` 칸에 벽 줄(`wall`)을 긋고, 가운데 문 하나와 양옆 샛길(`sidePasses`) 둘을 빼고
`fortSegmentCells` 마디로 `stake`(목책·토성 모두) / `gate` / `moat` 조각을 놓는다 (`src/field/map.ts:79-105`).
`stake`·`gate` 는 `palisade || earthwall` 일 때만 놓인다 (`src/field/map.ts:102`). 토성·궁성·고지대는 벽 안쪽 칸을 `G_HIGH` 로 올린다
(`src/field/map.ts:106-115`).

프로브 1 (`/tmp/probe-ypb4/probe.ts`, `mapFor({edgeKind, nodeKind:'town', tags, approach:'march', ambush:'none', ...}, def)`) 출력 요약
— 길(road)·여울(ford) 양쪽, def 0·1 모두 같은 조각 수가 나왔다:

```
mapLen 160 mvpStartMargin 35 mvpStakeFromCamp 10 moatW 3 earthCrest 4 fortEarth 1.35 palaceFort 1.2
palisade                 kinds {stake:26, gate:1}          hp stake:240 gate:160
palisade+moat            kinds {stake:26, moat:26, gate:1} hp stake:240 moat:120 gate:160
palisade+earthwall       kinds {stake:26, gate:1}          hp stake:324 gate:216   fort.earth=true
palisade+moat+earthwall  kinds {stake:26, moat:26, gate:1} hp stake:324 moat:120 gate:216 fort.earth=true
palace                   kinds {stake:26, gate:1}          hp stake:288 gate:192   fort.earth=true
moat-only                kinds {moat:26}                   hp moat:120
earthwall-only           kinds {stake:26, gate:1}          hp stake:324 gate:216   fort.earth=true
palisade+highland        kinds {stake:26, gate:1}          hp stake:240 gate:160   fort.hill=true
(모든 경우) sidePasses [[54,58],[102,106]] · v0 0 · v1 160
```

→ 조각 종류는 `stake` · `gate` · `moat` 셋뿐이다 (`src/field/map.ts:88-104`). **토성·궁성 전용 조각 종류는 없다** —
토성·궁성도 `stake`(이름은 목책) 조각에 hp 만 크고, `fort.earth` 표지가 붙을 뿐이다.

## 3. 어떤 그림이 불리는가

그리는 길은 계절에 따라 둘로 갈린다 (`src/field/viewRead.ts:135-137`):
- 계절 없음 · 가을 → `paintedFort` → `drawRiverFort` 가 그린 땅 전체를 그린다 (`src/field/view.ts:715`, `src/field/viewRiverFort.ts:292-318`).
- 봄·여름·겨울 → `seasonalFort` → 계절 바닥 위에 `drawSeasonGateRoad` · `drawSeasonFort` (`src/field/view.ts:718-730`, `src/field/viewRiverFort.ts:172-186`).

조각 자체(벽 마디·문)는 두 길 모두 `addProps` 가 병사와 y 차례로 세운다 (`src/field/view.ts:241-279`, `src/field/view.ts:759`):
- `painted || m.seasonalFort` 이면 `stake` → `field-riverfort/wall.webp`, `gate` → `field-riverfort/gate.webp`
  (열리면 `openGate='roof'`) (`src/field/view.ts:245-256`).
- 그 그림이 아직 안 왔으면 옛 소품: `fx/field/stake-01..17.png` · `fx/field/gate-oblique(-broken).png`
  (`src/field/view.ts:258-277`, `src/field/viewArt.ts:247-251`).
- `moat` 조각은 `addProps` 가 건너뛴다 (`src/field/view.ts:244`) — 해자는 땅 그림 쪽에서 그린다.

땅 그림 쪽 (헤드리스 프로브 2 — `/tmp/probe-ypb4/render.ts`: `Image`·`document`·캔버스를 가짜로 바꿔 `drawRiverFort` /
`drawSeasonFort` 를 부르고 `drawImage` 에 실제로 넘어간 그림 경로를 모았다. def = 0, hp 가득):

```
계절    길    꼬리표                    ret     실제로 그려진 그림
none    road  palisade                  true    meadow side-trail wall
none    road  palisade+moat             true    flow meadow moat-bank side-trail wall
none    road  palisade+earthwall        true    earth meadow side-trail wall
none    road  palisade+moat+earthwall   true    earth flow meadow moat-bank side-trail wall
none    road  palace                    true    earth meadow side-trail wall
none    road  moat-only                 true    flow meadow moat-bank side-trail
none    road  palisade+highland         true    hill meadow side-trail wall
none    ford  palisade                  true    flow ford-gravel ford-pool river side-trail wall
none    ford  palisade+moat             true    flow ford-gravel ford-pool moat-bank river side-trail wall
none    ford  palace                    true    earth flow ford-gravel ford-pool river side-trail wall
autumn  (none 과 같음)
winter  road  palisade                  season  side-trail wall
winter  road  palisade+moat             season  moat-bank side-trail wall
winter  road  palisade+moat+earthwall   season  earth moat-bank side-trail wall
winter  road  palace                    season  earth side-trail wall
winter  road  palisade+highland         season  side-trail wall          ← hill.webp 안 불림
spring/summer (winter 와 같음)
(모든 경로는 field-riverfort/*.webp)
```

(여기 `wall` 은 판 위아래 바깥으로 벽을 잇는 `drawApron` 의 그림이다 — `src/field/viewRiverFort.ts:150-169`. 판 안 벽 마디는 위 `addProps` 가 같은 `wall.webp` 로 세운다.)

부서진 뒤: `stake`/`gate` hp ≤ 0 → `breach.webp` 잔해 (`src/field/viewRiverFort.ts:323-328`), `moat` hp ≤ 0 → `filled.webp`
(`src/field/viewRiverFort.ts:330-331`). 그린 요새 판은 이 그림들이 다 와야 그린다 — 하나라도 안 왔으면 `false` 를 돌려 옛 바닥으로 넘어간다
(`src/field/viewRiverFort.ts:307-308`).

**`field-props` 는 요새 조각에 하나도 쓰이지 않는다.** `field-props` 는 `propImg` 로만 불리고 (`src/field/viewArt.ts:217-229`),
`propImg` 를 부르는 것은 `deco` 소품(풀·나무·갈대·망루…)을 그리는 `drawFlatProps` · `addTallProps` 뿐이다
(`src/field/view.ts:481-507`). 게다가 그린 요새 판(`painted`)에서는 둘 다 꺼진다 (`src/field/view.ts:747`, `src/field/view.ts:760`).
`field-props/` 목록에도 벽·목책·해자 그림은 없다 (`ls public/realm/field-props` — wall/stake/moat 이름 없음).
계절 판의 덤 소품은 벽 7칸 · 샛길 근처를 일부러 비운다 (`src/field/viewSeasonGround.ts:27-28`).

`field-riverfort` 안에서 `src/` 가 이름으로 부르지 않는 그림: `ditch.webp` · `gravel.webp` · `shoals.webp` · `ridge-pasture.webp`
(파일별 `grep -rn` 0건 — 병사 그림 `bow/spear/horse-0/1` 은 `` `${kind}-0` `` 로 불린다 `src/field/viewArt.ts:261`,
`season-*` 은 `'season-' + season` 으로 불린다 `src/field/viewSeasonGround.ts:8`).

## 4. 꼬리표별 판정

| 꼬리표 | 보임 / 안 보임 | 쓰는 그림 | 빠진 것 |
|---|---|---|---|
| 목책 `palisade` | **보임** (모든 계절) | 마디 `wall.webp` · 문 `gate.webp`(지붕 문루) · 판 밖 이음 `wall.webp` · 샛길 `side-trail.webp` · 깨지면 `breach.webp` | 없음. 그림이 안 왔을 때만 옛 `fx/field/stake-NN` · `gate-oblique` |
| 해자 `moat` | **보임** (모든 계절) | `moat-bank.webp`(물 도는 `flow.webp` 는 계절 없음·가을만) · 메우면 `filled.webp` | 계절 판에서는 물 흐름 덧그림이 없다 (`drawSeasonFort` 가 `flow` 대신 `null` 을 넘김 `src/field/viewRiverFort.ts:184-185`). 겨울 얼음 해자 그림 따로 없음 — 본편은 겨울 해자를 약하게 치지만 (`src/realm/season.ts:234`) 전장 조각은 같다 |
| 토성 `earthwall` | **반쯤 보임** | 벽 안쪽 흙둑 `earth.webp` + 그 앞에 **나무 목책** `wall.webp` | 흙·다진 흙 성벽 그림이 없다 — 마디는 목책과 똑같은 나무 말뚝으로 선다 (`src/field/view.ts:250`). 토성만 있고 목책 꼬리표가 없어도 나무 목책이 선다 (`src/field/map.ts:102`) |
| 궁성 `palace`(walled) | **토성과 구별 안 됨** | 토성과 같음: `earth.webp` + `wall.webp` + `gate.webp` | 궁성 전용 그림(돌·큰 성벽·성문루) 없음. 다른 점은 hp(×`palaceFort` 1.2)뿐 — 눈으로는 같은 판 |
| 고지 `highland`(요새와 함께) | 계절 없음·가을 **보임** · 봄여름겨울 **흐림** | `hill.webp` (그린 판) | 계절 판에서는 `drawRelief(...,earth,null)` 로 `hill` 을 넘기지 않는다 (`src/field/viewRiverFort.ts:182`) — 남는 것은 `drawTerrain` 의 높은 터 음영뿐 (`src/field/viewTerrain.ts:53`) |

## 5. 지키는 자리에서 시작하는가

프로브 1 출력 (모든 꼬리표 · road/ford 같음):

```
def=0: defCamp {u:35, face:+1, hold:true}  wall 44  → wallAheadOfDef 9   atkCamp u 125 → wallAheadOfAtk 81
       moat (있으면) u 46..48 — 벽 바깥(적 쪽)
def=1: defCamp {u:125, face:-1, hold:true} wall 115 → wallAheadOfDef 10  atkCamp u 35  → wallAheadOfAtk 80
       moat (있으면) u 111..113 — 벽 바깥(적 쪽)
```

- **예, 시작한다.** 지키는 편 진영 점은 벽 줄 9~10칸 뒤(안쪽)에 서고 `hold:true` 로 제자리를 지킨다
  (`src/field/map.ts:81`, `src/field/map.ts:116`). 치는 편은 벽에서 80~81칸 밖에서 시작한다.
- 우리(0)가 지킬 때 벽은 우리 진영 앞(+u 쪽)이고 해자는 그 바깥(`wall+2`)이다 (`src/field/map.ts:87`) — 거울로 맞게 뒤집힌다.
  def 0 이 9칸, def 1 이 10칸인 1칸 차이는 `-(defender===0?1:0)` 로 일부러 둔 칸 경계 규약이다 (`src/field/map.ts:81`, `src/field/map.ts:288-295`).
- 지키는 자리는 `defense:{side, u:c.u, v:c.v}` 로 판에 실린다 (`src/field/map.ts:117`). 토성·궁성·고지는 `highOwner = defender` (`src/field/map.ts:117`).
- 여울 길(`ford`)이면 강 가운데가 지키는 진영에서 `riverBankCells`(22)칸 앞이라 (`src/field/map.ts:58`) 벽(9~10칸)·해자 바깥에 강이 놓인다.
- 기습(`ambush`)이 붙은 수성 판은 다르다: 먹힌 기습이면 치는 편이 샛길 쪽 지키는 진영 옆에 선다 (`src/field/map.ts:207-217`),
  밤 기습은 `nightRaidMap` 이 치는 편을 문 안팎에 놓는다 (`src/field/map.ts:176-193`). 이 갈래의 그림은 이 조사의 범위 밖이다.

## 6. 결론

- 목책·해자는 실시간 전장 땅에 **그림으로 보인다** — 다만 그 그림은 `field-props` 가 아니라 `field-riverfort`(`wall` · `gate` · `moat-bank` · `filled` · `breach` · `side-trail` · `earth` · `hill`) 이다.
- **빠진 것**: (1) 토성·궁성 전용 성벽 그림 — 둘 다 나무 목책 + 흙둑으로 그려져 목책+토성과 구별되지 않는다, (2) 궁성 전용 성문/성벽 그림,
  (3) 계절 판(봄·여름·겨울)에서 고지 `hill.webp` 와 해자 물 흐름, (4) 겨울 얼음 해자 그림.
- 우리가 지킬 때 우리 편은 성·목책 **안쪽**에서 제자리를 지키며 시작한다.
- 그림 보강(토성·궁성 성벽 그림 새로 굽기)은 새 그림 제작이 필요해 크다 → 이번 Spec 이 아니라 후속 Signal 감으로 둔다.

## 7. 윈도우 검수자 확인 목록 (눈으로)

캔버스는 탭이 보일 때만 그린다(CLAUDE.md 화면 확인 2) — 창을 앞으로 꺼내 확인한다.

1. 본편에서 적이 우리 목책 고을을 치게 해 전장을 연다 (또는 `field.html?site=<목책 고을>&role=defend`). 우리 대가 목책 안쪽에 서 있는가, 문루 지붕 문이 가운데 보이는가.
2. 해자 고을: 목책 바깥에 물 도랑(`moat-bank`)이 보이고, 가을·계절 없음에서는 물결이 움직이는가. 메운 뒤 `filled` 로 바뀌는가.
3. 토성 고을(달벌 도읍 등): 흙둑이 벽 안쪽에 보이는가 — 그리고 그 벽 마디가 나무 말뚝으로만 보여 「토성」으로 읽히지 않는지 판정.
4. 궁성(`walled`) 도읍: 토성 판과 눈으로 구별되는가 (코드상 구별 안 됨 — 확인만).
5. 봄·여름·겨울 수성 판: 벽·문·해자·샛길이 계절 바닥 위에 그대로 서는가, 고지 요새에서 언덕 그림이 빠져 평지처럼 보이지 않는가.
6. 그림을 받는 중(느린 망)일 때 옛 `stake-NN` 말뚝이 잠깐 섰다가 `wall.webp` 로 바뀌는 깜빡임이 거슬리는가.

## Open questions / gaps

- 실제 화면에서 토성·궁성이 목책과 다르게 「읽히는지」는 프로브로 잴 수 없다 — §7-3·4 검수자 판정이 필요하다.
- `field-riverfort/ditch.webp` · `gravel.webp` · `shoals.webp` · `ridge-pasture.webp` 는 `src/` 가 이름으로 부르지 않는다 — 다른 도구·옛 경로용인지, 버려진 그림인지 이 조사로는 모른다.
- 프로브 2 는 가짜 캔버스라 그림이 **불리는지**만 잰다 — 위치·크기·겹침이 맞는지는 재지 않았다.
- 궁성 `walled` 가 `palisade` 꼬리표 없이 생기는 도읍이 실제 지도 자료에 몇 곳인지는 세지 않았다 (지역 자료의 꼬리표 grep 은 0 건 — 꼬리표가 다른 형식으로 실린 듯).
- 기습·밤 기습이 붙은 수성 판(`landAmbush` · `nightRaidMap`)의 시작 자리와 그림은 범위 밖으로 남겼다.
- 그림 보강(토성·궁성 성벽 그림)은 후속 Signal 감 — Chart Notes 에 올릴지는 이 Chart 의 Spec 단계가 정한다.
