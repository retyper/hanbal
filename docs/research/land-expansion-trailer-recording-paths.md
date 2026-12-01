# 「땅 넓히기」 마디를 헤드리스로 찍는 길 — 행군 한 번 · 여러 달 타임랩스

Status: Research (input to 게임 흐름 순서의 스팀 예고편 콘티 v4 — 녹화 장면 정의, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.3

## Purpose

예고편 v4 의 「땅 넓히기」 마디(행군 화살로 이웃 고을 땅빛이 바뀌는 한 번 → 여러 달 타임랩스 3초)를
`tools/trailer-rec.ts` 로 찍을 수 있는지 코드로 확인한다. 물음 셋:
(1) 행군 → 고을을 얻어 땅빛이 바뀌는 순간을 **확정해서** 내는 판(판 저장 · 씨앗 · 개발 손잡이)이 있는가,
(2) 여러 달을 자동으로 넘기며 땅빛이 번지는 것을 녹화기 시계(`__rec`)로 찍을 수 있는가 — 달 넘기기가 진짜 시간·비동기 저장에 묶였나,
(3) 새 장면 정의에 무엇이 필요하고, 개발 손잡이가 게임 규칙을 건드리는가.

**답 요지:** (1) 지금 그대로 확정되는 판은 **없다** — 시작 판의 이웃 적 고을은 모두 장정이 서서 싸움(→ 전장 화면)이 난다.
판 저장을 녹화기 쪽에서 고쳐(매수 상태 + 지키는 군대 치움 · `captiveIs` 와 같은 길) **싸움 없이 쥐는 한 번**은 확정된다(헤드리스 검증 · §3).
(2) 달 넘기기는 **동기**다(진짜 시간·비동기 저장에 묶이지 않음 · §4). 다만 우리 땅은 우리가 명령하지 않으면 안 번지고,
UI 로 여러 달을 넘기면 싸움마다 전장 화면이 끼며, 한 판을 지도에 다시 칠하는 손잡이가 없다 → **타임랩스는 노드에서 달들을 미리 셈하고 개발판 칠하기 손잡이 한 줄**이 필요하다(§5–§6).
(3) 그 손잡이는 `import.meta.env.DEV` 안에서 앱의 `realm` 을 바꾸고 `paint()` 만 부르는 것 — `src/realm/`(규칙)을 건드리지 않는다(§6).

## 1. 땅빛은 어떻게 칠해지나 — 바뀌는 순간은 「칠할 때 한 번에」

- 고을 점의 색: `src/ui/realm/mapview.ts:1028-1030` — `owner === me ? MY_LAND : FACTION_ART[owner].color`.
- 나라 땅(구역 칠): `provincesSvg` `src/ui/realm/mapview.ts:1674-1700` — 고을마다 `ownerOf(id)` 로 나라별 구역을 모아 칠한다. 캐시 열쇠에 모든 고을의 주인이 들어간다(`:1688`) → 주인이 바뀌면 다음 `paint()` 에서 새 색으로 **곧바로** 다시 칠한다. 색이 번지는 트윈(보간)은 없다.
- 「다음 달」 지도 연출(turnplay)은 땅빛을 움직이지 않는다: `src/ui/realm/turnplay.ts:11-12` 「판은 이미 넘어갔다 … 지도는 이미 새 판으로 그려져 있고, 연출이 끝날 때까지 걷는 군대의 말 · 싸움 결과 표 · 거둔 표를 잠깐 감춰 두었다가 그 박자에 드러낸다」.
  → **땅빛은 「다음 달」 누름 직후 첫 칠에서 바뀌고, 그 뒤에 군대가 길을 걸어 들어간다.** 싸움으로 쥔 고을은 `taken` 결과 표(우리 깃발 꽂힘)가 그 박자에 선다(`turnplay.ts:172-176`); 싸움 없이 쥔 고을은 결과 표가 없다(clash 는 battle 줄에서만 만든다).
- 뒤따르는 「획득!」 판: `queueGain` `src/ui/realm/app.ts:8390-8394` — 보고 줄 `take` 가 우리 것이면 지도가 비었을 때 `gainPop`(고을 그림 · 이름 · 「차지」 · 엽전 소리, `:8412-8449`).

## 2. 고을을 쥐는 두 길 (규칙 쪽)

- **싸워서 쥠:** `fight` 에서 공격 쪽이 이기면 `node.owner = a.faction` · `take` 줄 (`src/realm/season.ts:1725-1740`).
- **싸움 없이 쥠(walkIn):** `src/realm/season.ts:1795-1822` — 남의 땅이면 `node.owner = lead.faction` · `take` 줄(`:1812-1815`). 단 빈땅(`wild`·주인 없음)은 밟아도 안 쥔다(`:1804`), 주인 없는 철광·포구(`freeSite`, `src/realm/economy.ts:1280`)는 거두기만 한다(`:1806`).
- walkIn 으로 가는 조건: 그 고을이 `contested` 가 아니어야 한다(`season.ts:1872-1880`). `contested` = 남의 고을에 장정이 서거나 적 군대가 있으면 참(`season.ts:340-345`). 장정 수는 `militiaMen` (`src/realm/economy.ts:279-291`) — 주인 있는 고을이면 `hh × militiaPerHH × …` 로 거의 늘 1 이상이고, **매수된 고을(`watch[node].bribedUntil >= season`)만 0**(`economy.ts:283-285`). 매수는 실제 계략이 만드는 상태다(`src/realm/plots.ts:531`).
  또 싸움 안에서도 지킬 사람이 0 이면 walkIn 으로 빠진다(`season.ts:1582-1587`).
- 앱 쪽: 「다음 달」(`case 'next'`, `src/ui/realm/app.ts:9023-9089`)은 `rehearse` 로 우리가 낄 싸움이 있으면 `openWar` 로 **전장 화면을 먼저 연다**(`:9069-9077`); `openWar` 는 싸움 줄이 없으면 `false` 를 돌려(`src/ui/realm/battlefield.ts:3709-3710`) 곧장 `endSeason` 으로 간다(`app.ts:9076`).
  → **싸움 없는 walkIn 한 번이면 전장 화면 없이 「다음 달」 → 지도 연출 → 획득 판**으로 끝난다. 싸움이 나면 전장(실시간·맡김) 한 판이 끼어 「땅빛 한 번」 마디가 길어진다.

## 3. (1) 확정해서 내는 판 — 지금은 없고, 판 저장 고침 한 가지로 된다

헤드리스 탐침(아래 명령 · 지금은 지움 · 소스 요지는 §8)으로 시작 판을 본 결과 (씨앗 7 · `phone-save none@2` 와 같은 꼴 = `startRegion` 뒤 `advance(r, [])` 세 번 → 시즌 3):

```
jumong season 3 my nodes 3
 a-jm-us@jm-jolbon-cap -> jm-biryu-cap(capital,owner=biryuna,hh=937,militia=738,armies=1) edge=ford | plain: arrive1mo=true battle=true take=false | bribed+empty: battle=false take=true
 a-jm-us2@jm-heulgol -> jm-gungnae(wild,owner=null,hh=0,militia=0,armies=0) edge=field | plain: arrive1mo=true battle=false take=false | bribed+empty: battle=false take=false
byeonhan-mini season 3 my nodes 1
 a-guya-1@guya-cap -> guya-vil(wild,…) …take=false   a-guya-1@guya-cap -> dokro-cap(port,owner=null,hh=2400,…) …take=false
```

- 변한 작은 판(구야): 이웃이 빈땅·주인 없는 포구뿐 → 군대로는 **땅빛이 안 바뀐다**(§2 의 `:1804` · `:1806`).
- 주몽 판(고구려 · v3 의 `nation` 장면과 같은 판 저장 `none@2` · `REGION=jumong NATION=goguryeo`, `tools/trailer-rec.ts:403-404`): 졸본 → 비류 도읍(`jm-biryu-cap`) 은 한 달 길(ford)이지만 장정 738 + 군대 1 → 싸움 → 전장 화면.
- **판 저장을 고치면 확정:** `watch['jm-biryu-cap'].bribedUntil = season + 2` 와 그 고을의 비류나 군대를 지운 판에서 `march a-jm-us → jm-biryu-cap` 를 넣으면 `battle=false take=true`. 같은 탐침의 다음 줄:
  ```
  outcome null kinds card,scout,arrive,relation,take,heroMoved,discover
  biryuna alive capital owner goguryeo biryuna nodes 1
  ```
  판이 끝나지 않고(`outcome null`) 비류나는 고을 하나로 살아 있다. 결정론이라(규칙 1 · `src/realm/` 은 rng 만) 같은 판 저장이면 늘 같다.
- 다른 이웃(헤드리스 출력): `jm-eomri -> jm-biryu-v`(마을 · 비류나) · `jm-eomri -> jm-buyeo-camp`(부여 도읍). 시작 군대는 졸본·흘골에만 있어 엄리 쪽은 군대를 옮겨야 한다.
- 녹화기에는 이미 이 꼴의 고침 손잡이가 있다: `Scene.patch` (`tools/trailer-rec.ts:179-180` · 판 json 을 헤드리스 임시 프로필에만 넣음 `:476`) — `captiveIs` 가 그 예(`:232-242`). 게임 코드는 안 건드린다.

### 한 번 장면 정의 요지 (`land-take`)

- `url: '/realm.html'`, `save: 'none@2'`, `saveEnv: { REGION: 'jumong', NATION: 'goguryeo' }`, `cont: true`,
  `patch: (j) => { const r = j.realm; r.watch['jm-biryu-cap'] = { ...r.watch['jm-biryu-cap'], bribedUntil: r.season + 2 }; for (const a of Object.values<any>(r.armies)) if (a.at === 'jm-biryu-cap' && a.faction !== r.player) delete r.armies[a.id] }`.
- `setup`: `nation` 장면의 첫 화면 넘기기(`tools/trailer-rec.ts:405-407`)를 그대로 쓰고 `CURSOR` 를 얹는다.
- `perFrame`(커서는 `nation` 장면처럼 누른 요소 가운데로): ① 말 `button.tok[data-army="a-jm-us"]` 누름(`data-act="tok"` · `mapview.ts:1158` · `app.ts:9095-9115`) → ② 대상 `.nd[data-act="go"][data-node="jm-biryu-cap"]`(`data-edge` 달림 · `mapview.ts:1060-1062` · `app.ts:9361-`) — 이때 행군 화살이 그려진다 → ③ `[data-act="next"]`.
  - 첫 「다음 달」은 **출정 전 군막**(`councilDue` → `openSortie`, `app.ts:9042-9055`)이나 쉬는 장수·정찰 안내(`:9030-9040`)로 한 번 붙잡힐 수 있다. `joined` 장면처럼 안 넘어갔으면 다시 누른다(`tools/trailer-rec.ts:335`) — 또는 군막의 `data-v="keep"` 단추가 곧바로 「다음 달」을 누른다(`app.ts:9019`).
  - 두 「다음 달」 누름 사이는 **얼린 시계로 1.2초(36칸) 이상** 띄운다: 잠금 `nxlock` 은 `setTimeout(…, P.realm.nextLockMs)`(`app.ts:8366-8368` · `nextLockMs` 1200, `src/tune/params.ts:5498`) 로 풀리는데 그 타이머는 `__rec` 이 얼린다(`tools/trailer-rec.ts:48`).
- 찍는 길이: 지도 연출은 `tpLeadMs` 150 ~ `tpMaxMs` 6000ms(`params.ts:5477,5491`), 계절 첫 달이면 계절 띠를 `tpSeasonLeadMs` 1700ms 기다림(`:5478` · `app.ts:8290`). 그 뒤 보고판 · 획득 판. 6~8초면 넉넉하다(초 배분은 Errand 에서).
- 남는 흠: 땅빛이 군대가 닿기 **전**(누름 직후)에 바뀐다(§1). 「화살 → 걸어 들어감 → 색이 바뀜」 순서를 원하면 편집에서 누름 앞 칸(옛 색)과 걸어 들어간 뒤 칸을 잇거나, 아래 §6 손잡이로 옛 판을 걷는 동안 붙잡아 두는 수밖에 없다.

## 4. (2) 달 넘기기는 진짜 시간·비동기 저장에 묶여 있나 — 아니다

- `endSeason` (`src/ui/realm/app.ts:8307-8369`) 은 `advance(prev, all)` 를 **동기로** 부르고(`:8311`) 곧바로 `realm = res.next` · `paint()`(`:8325`, `:8361`).
- 저장 `host.onAdvance` (`:8332`) → `src/realm-main.ts:470-484`: `save()` 는 `localStorage.setItem` 동기(`realm-main.ts:143-151`), `saveGames` 도 동기(`:284-`). `sync.dirty(...)` (`:483` · `makeSync` `:363`)는 구름 묶음 표시일 뿐 달 넘기기를 기다리게 하지 않는다.
- 연출·잠금·획득 판·각성 대기는 모두 `setTimeout` · Web Animations (`app.ts:8366-8368` · `:8382-8388` · `:8403-8410` · `turnplay.ts:449,487,490`) — 녹화기 시계가 다 갈아 끼우는 것들이다(`tools/trailer-rec.ts:44-51` · CSS/웹 애니메이션 `:64-72`).
- 한 군데 진짜 시간: 누름 잠금 비교 `ev.timeStamp < nextDoneAt + P.realm.nextLockMs` (`app.ts:9026`) — `ev.timeStamp` 는 녹화기가 안 갈아 끼운 진짜 시각이고 `nextDoneAt` 은 얼린 `performance.now()`(`:8366`). 찍는 동안 진짜 시간이 영상 시간보다 빨리 흐르므로 이 비교는 오히려 일찍 풀린다; 실제 막는 것은 얼린 타이머가 지우는 `nxlock` 클래스(같은 줄 뒷부분)다 → §3 의 36칸 간격이면 된다.
- 그러니 `joined` 장면이 달 넘기기를 진짜 시간으로 한 것(`tools/trailer-rec.ts:330-336` · TRAILER.md 139줄 「이 길은 진짜 시간으로 돌고 달 넘긴 뒤부터 얼려 찍는다」)은 **찍지 않을 구간을 setup 에 둔 선택**이지, 달 넘기기가 얼린 시계에서 안 돌아서가 아니다.

## 5. (2) 여러 달 타임랩스 — UI 로 넘기면 무엇이 막나

- **우리 땅은 저절로 안 번진다.** 앱의 달 넘기기 명령은 `[...ordersNow(), ...chancellorOrders()]` + `aiOrders`(`app.ts:9058-9059`). 재상은 장수 맡기기·이끌기만 낸다(`chancellorOrders` `app.ts:1433-1444` → `assign`/`lead`). `aiOrders` 는 `mind === 'player'` 인 나라를 건너뛴다(`src/realm/ai.ts:1001-1007`).
- 판 저장에서 우리 나라 `mind` 를 `'greedy'`(`Mind = 'player' | 'greedy' | 'cautious'`, `src/realm/types.ts:90`)로 고치면 `aiOrders` 가 우리 명령도 낸다 — 그러나 우리가 낄 싸움마다 「다음 달」이 전장 화면을 연다(§2 · `app.ts:9069-9087`, 쳐들어오면 `invasionSplash` 도). 3초 안에 여러 달을 넘기는 데 맞지 않다.
- 한 달마다 보고판(`showReport = true`, `app.ts:8322`) · 지도 연출(최대 6초) · 획득 판 · 계절 띠가 뜬다 — 「다음 달」만 연달아 누르면 화면이 덮인다.
- **번지는 빠르기(헤드리스 · 우리 나라 `mind='greedy'` 로 고치고 `advance(r, aiOrders(r))` 만 되풀이 · 씨앗 7):**
  ```
  jumong goguryeo nodes 13 … 12:mine3/chg3 24:mine4/chg2 … 120:mine6/chg5
  byeonhan-mini guya nodes 22 … 9:mine2/chg2 12:mine2/chg2 15:mine3/chg4 outcome win@15
  mahan baekje nodes 10 … 12:mine6/chg4 24:mine8/chg5 outcome win@31
  world goguryeo nodes 129 … 12:mine3/chg4 36:mine4/chg11 72:mine6/chg18 120:mine9/chg31
  south guya nodes 80 … 36:mine3/chg6 … 
  ```
  (`mine` = 우리 고을 수 · `chg` = 처음과 주인이 다른 고을 수.) 같은 꼴을 플레이어 자리에 봇 `decide(r, me, 'greedy')` 로 돌려도 비슷했다(jumong 12달 3→4, 변한 1→2). 기존 도구가 이 길을 쓴다: `tools/realm-late.ts:104-105` · `tools/first-hour.ts:80-81`.
  → **시작 판에서 1년(12달)은 우리 고을이 0~2 개 늘 뿐** — 3초 타임랩스로는 거의 멈춘 그림이다. 눈에 띄게 번지는 후보는 **마한 판(백제 · 10고을)** — 12달에 4→6, 24달에 4→8(판 끝 31달). 세계 판(129고을)은 남의 나라 색까지 합쳐 120달에 31고을이 바뀐다(우리 4→9).

## 6. (3) 타임랩스 여는 길 — 노드로 달을 미리 셈 + 개발판 칠하기 손잡이 한 줄

- 판을 지도에 다시 칠하는 길이 지금 없다: 개발판 손잡이는 `__ascendAgain` · `__capScene` · `__ascend` 뿐(`app.ts:1627-1640` · `grep -rn "Record<string, unknown>)\['__" src` 결과 이 셋 + `__sparWake`·`__sparDuel` 읽기 `:4419,4426`). 바깥 입구 `show(r, b, rep, fresh)`(`app.ts:10047-10073`)는 `fresh=false` 면 첫 화면(`front = { kind: 'title' }`, `:10054`)을, `fresh=true` 면 서막·지도 가림(`:10056,10067`)을 띄워 달 칠하기에 못 쓴다.
- **제안 손잡이(한 줄 · DEV 만):** `__capScene` 옆에
  `if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)['__paintRealm'] = (r: Realm): void => { realm = r; before = null; report = null; showReport = false; paint() }`.
  `src/realm/` 의 어떤 함수도 부르지 않고(advance·규칙 없음), 개발판에서만 있고(`import.meta.env.DEV` · 배포판에서 빠짐), `host.onAdvance`(저장)를 안 부르니 헤드리스 임시 프로필의 저장도 안 바뀐다 → 게임 규칙을 건드리지 않는다. `__capScene` 이 「판·규칙 손대지 않음」으로 들어간 선례와 같다(TRAILER.md 174줄).
- **달들은 녹화기 쪽 노드에서 미리 셈한다** (결정론 · `phone-save.ts` 가 이미 `startRegion` + `advance` 를 노드에서 부른다, `tools/phone-save.ts:8-21`): 시작 판 → 우리 나라 `mind='greedy'`(또는 플레이어 자리에 `decide`) → `advance(r, aiOrders(r))` 를 N 달 → 달마다 `realm` json 을 모은다. 싸움은 `advance` 안에서 맡김으로 풀리므로 전장 화면이 안 낀다.
  - 장면 정의 요지(`land-lapse`): `url: '/realm.html'` · `save` = 그 시작 판(지금 `phone-save` 갈래에 없으니 `ensureSave` 대신 녹화기에서 json 을 직접 짓거나 `phone-save` 에 갈래 하나) · `cont: true` · setup 에서 달 json 배열을 `window.__months` 로 넣음 · `perFrame: if (window.__f % K === 0) __paintRealm(__months[window.__f / K])` (3초 = 90칸 → 달 24개면 K≈4).
  - 칠하기는 순간 바뀜이다(§1 · 트윈 없음) — 칸마다 몇 고을씩 「툭툭」 바뀌는 그림. 부드러운 번짐을 원하면 편집(trailer-cut)에서 칸 사이를 섞는 수밖에 없다.
  - 안개: 본 적 없는 땅은 칠하지 않는다(`mapview.ts:1698` `!seen(id)`) — 탐침의 `world` 판은 먼 나라가 안 보여 번짐이 덜 보일 수 있다. 마한 판(10고을)은 작아서 안개 영향이 적을 것이나 **화면으로는 확인 안 함**.
- **대안(손잡이 없이):** 미리 셈한 달 판 저장을 달마다 따로 찍어(같은 장면을 `--q` 만 바꿔 여러 번, 또는 판 저장 여럿) 한 장씩 스틸로 받아 편집에서 잇는다. 녹화기는 한 장면에 한 번만 판 저장을 넣으므로(`tools/trailer-rec.ts:473-478`) 달 수만큼 크롬을 띄운다(장면당 「연 데 걸린 초」 수십 초) — 24달이면 느리지만 게임 코드는 0줄.

## 7. 정리 — 여는 길 둘

| 마디 | 길 | 필요한 것 | 게임 코드 |
|---|---|---|---|
| 한 번 | 주몽 판 `none@2` + `patch`(비류 도읍 매수 상태 · 지키는 군대 치움) → 말 → 비류 도읍 → 「다음 달」(군막이면 한 번 더) | 장면 정의 하나(`land-take`) | 0줄 |
| 타임랩스 | 노드로 N 달 미리 셈(우리 나라 `mind='greedy'` · 마한 백제 추천) → `__paintRealm` 으로 K 칸마다 칠함 | 장면 정의 하나(`land-lapse`) + 달 셈 도우미 | DEV 손잡이 한 줄(`app.ts`) |
| 타임랩스 대안 | 달마다 따로 스틸 → 편집에서 이음 | 판 저장 N 개 | 0줄 |

## 8. 탐침 명령 (이 조사에서 돌린 것 · 파일은 지움)

- `node --experimental-strip-types tools/out/_probe-land.ts` — `startRegion(reg, 7, nat)` → `advance(r, [])` ×3 → 우리 군대마다 이웃 고을로 `march` 를 넣고 `advance(…, [march, ...aiOrders])`; 같은 판에서 `watch[to].bribedUntil = season + 2` 와 적 군대 지움을 한 판과 비교 (§3 출력).
- `node --experimental-strip-types tools/out/_probe-one.ts` — 위 주몽 판에서 비류 도읍 한 번 쥠의 `outcome`·줄 갈래·남은 비류나 고을, 우리 땅과 맞닿은 적 고을 목록 (§3 출력).
- `node --experimental-strip-types tools/out/_probe-lapse.ts <region> <nation> <months>` — 우리 나라 `mind='greedy'` 로 고치고 `advance(r, aiOrders(r))` 되풀이 · 12달(처음엔 3달)마다 `mine`/`chg` (§5 출력 · `mahan mokji` 는 없는 나라라 백제로 열림).

## Open questions / gaps

- **화면으로 확인 안 함:** §3·§6 의 장면은 코드와 노드 탐침으로만 확인했다. 실제 녹화(5174 개발 서버 · 헤드리스)에서 군막·쉬는 장수 안내가 몇 번 붙잡는지, 지도 연출이 비류 도읍 쪽을 화면 안에 두는지(turnplay 는 화면 밖 걸음을 빼다 `turnplay.ts:426`), 획득 판이 언제 뜨는지는 찍어 봐야 안다.
- 땅빛이 군대가 닿기 전에 바뀌는 순서(§1)를 예고편에서 받아들일지 — 형/콘티 판단.
- 비류 **도읍**을 쥐는 그림이 이야기(송비 = 비류나 장수)에 맞는지, 아니면 엄리 → 비류 마을(`jm-biryu-v`)로 군대를 먼저 옮긴 판이 나은지.
- 매수 상태를 판 저장 고침으로 넣는 것이 「실제 화면만」(TRAILER.md 193줄) 선에 드는지 — 실제 계략(`plots.ts:531`)이 만드는 상태이긴 하다. 고침 없이 하려면 한 달 앞서 실제 매수 계략을 UI 로 넣는 길이 있으나 그 계략 UI 경로는 이 조사에서 보지 않았다.
- 타임랩스 판(마한 백제 24달)의 실제 화면 번짐 정도 · 안개 영향 — 탐침 숫자뿐.
- `__paintRealm` 이 `paint()` 만으로 지도 위 다른 판(시트·띠·할 일)과 어긋나지 않는지(예: `resetTurn()` 없이 `pick` 이 남음) — 넣을 때 확인할 것.
