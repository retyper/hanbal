# 지키는 판을 여는 화면(openWar)이 카드 무대를 보이는 갈래

Status: Research (input to the Spec that bead 「재현 조사 결과로 이번 Spec 이 고칠 갈래와 굳힐 시험을 정한다」 writes, ag-ypb)
Date: 2026-12-01
Bead: ag-ypb.3

## Purpose

플레이어가 지키는 싸움에서 화면 쪽(`openWar` · 침공 알림)이 실시간 전장 **대신**, 또는 전장 **앞뒤로** 옛 카드 무대(합마다 깃발 고르기 · `paintNow`)를 보일 수 있는 갈래를 모두 찾는다. 갈래마다 조건 · 코드 줄 · 형이 「카드」로 느낄 확률을 적는다. 이 환경은 화면을 못 보므로 코드 읽기로 재고, 눈으로 볼 것은 끝의 확인 목록으로 윈도우 검수자에게 넘긴다.

Chart notes 의 윈도우 검수자 결과(12-01 22:25)를 먼저 읽었다: 형이 본 카드 무대는 바다·갯벌 길로 온 싸움에서 `fieldMission` 이 빠져 생긴다(sim 쪽 원인). 이 문서는 그 밖에 **화면 쪽** 에서 생길 수 있는 갈래가 있는지를 본다.

## 1. 카드 무대로 가는 문은 `draw()` 하나의 조건뿐이다

- `openWar` 는 첫 판을 `rehearse(prev, orders, done, null, host.me)` 로 잡고(`src/ui/realm/battlefield.ts:3709`), 없으면 `false` 를 돌려준다(`:3710`). 마지막에 `draw(false)` 를 한 번 부른다(`:5203`). `ov`(`.wr`)를 붙이는 것(`:3754`)과 `draw(false)` 사이는 동기 코드라 그 사이에 카드가 그려지는 틀은 없다.
- `draw()` 첫머리: `if (l.fieldMission && !host.px)` 면 VS 들머리 `band(...)` + `commandField(...)` 로 가고 **곧바로 `return`** 한다(`:4077-4085`). 카드 그림 `paintNow` 는 그 뒤(`:4094`)에서만 불린다. 카드 쪽의 VS 들머리 `band(l)`(`:4186`)도 그 뒤다.
- `paintNow` 를 `draw` 밖에서 부르는 곳은 `autoPlay` 하나(`:4364`)다.
- 따라서 화면이 카드 무대를 그리는 조건은 정확히 「지금 판 `t.line` 에 `fieldMission` 이 없다」 또는 「`host.px === true`」 둘, 그리고 `autoPlay` 다.

## 2. `host.px` 갈래 — 본편에서는 닫혀 있다

- `openWar` 를 부르는 곳은 둘뿐이다(`grep -rn "openWar(" src`):
  - 본편 계절 넘김 `startWar` — `px` 를 넘기지 않는다(`src/ui/realm/app.ts:9071`).
  - 연습 싸움 — `px: true`(`src/ui/realm/app.ts:4435`). Chart Out-of-scope 가 이미 범위 밖으로 둔 갈래다.
- 결론: 본편 지키는 판에서 `host.px` 로 카드가 열리는 일은 없다. 확률 0.

## 3. 침공 알림(invasionSplash) — 카드도 「지휘/맡김」 고름도 없다

- `startWar` 앞에서 `rehearse` 의 첫 판이 우리가 지키는 판이면 `invasionSplash(prev, inv, startWar)` 를 띄운다(`src/ui/realm/app.ts:9078-9087`).
- `invasionSplash` 는 그림·제목·소리와 단추 **하나**(`.cok`)뿐이고, 누르면 `el.remove(); go()` → `startWar` → `openWar` 이다(`src/ui/realm/app.ts:7431-7465`). 그 사이에 카드 무대도, 「지휘/맡김」 고름 화면도 없다. Chart 단서 3(「침공 알림 뒤 지휘/맡김 고름 화면」)이 가리키는 화면은 코드에 없다.
- 알림은 `fieldMission` 과 무관하게 같은 꼴로 뜬다 — 그래서 바다·갯벌 판에서도 「성벽 위에서 막는다」 알림이 똑같이 뜨고, 그 뒤 `draw` 가 카드로 간다(Chart notes 윈도우 검수자 결과와 맞는다).
- 덤: 알림은 `rehearse` 의 **첫** 판만 본다(`:9080-9081`). 한 계절에 우리가 치는 판이 먼저 오고 지키는 판이 둘째면 알림 없이 들머리로 간다. 카드는 아니다.

## 4. 맡김(autoPlay · settle)과 결과 화면 — 전장 판에서는 닿을 수 없다

- `autoPlay`·`settle`·`fight`·`duskPick`·`next` 는 모두 `ov` 의 click 처리기 안 `data-war` 단추로만 불린다(`:5173-5199` · `fightNow :4928` · `duskPick :4951`). 그 단추들(아래 띠의 「맡긴다」 `:4453`, 이름 띠의 `data-war="auto"` `:2088`, 깃발·해시계)은 `paintNow`/`warHtml` 이 그린 카드 판 안에만 있다.
- 전장 판(`fieldMission` 있음)에서는 `paintNow` 가 한 번도 안 불리므로 이 단추들이 `ov` 에 없다. 전장 틀 iframe 은 `position:fixed;inset:0;z-index:100` 으로 `ov` 를 덮는다(`:4471`). 미리 여는('early') 동안 iframe 은 `opacity:0;pointer-events:none`(`:4472`)이지만 그때는 들머리 `.wopen` 이 `root` 에 붙어 누름을 받고 `stopPropagation` 한다(`:3943`).
- 그래서 「`done` 에 `open` 없는 `tacOf` 가 들어가 결과 줄에 `fieldMission` 이 빠지고 카드로 풀림」(질문의 (나))은 전장 판에서 일어날 길이 없다. `tacOf` 는 `cur` 이 그 판일 때만 명령을 담는데(`:3689`), `cur` 을 세우는 곳(`:4931` `fightNow` · `:4953` `duskPick`)도 카드 단추 길이다.
- 전장 안(field-main)에도 맡김이 없다: 캠페인 틀의 끝은 `campaign.finish(serialize(state.log.accepted))` 하나다(`src/field-main.ts:431-434`). 즉 지키는 전장 판에는 「맡김」 단추 자체가 없고, 전장이 유일한 길이다. (Chart notes 의 「맡김 길은 그대로」 는 지금 카드 판에만 있는 길을 뜻하게 된다 — §7 열린 물음.)

## 5. 전장이 끝난 뒤(앞뒤 끼임) — 카드 결과 화면을 건너뛴다

- 전장 틀의 `finish` 는 `done[key] = {cmds:[], fieldOrders}` 를 적고 틀을 떼고 `advanceTo()` 를 부른다(`:4475-4482`).
- `advanceTo` 는 `want` 없이 `rehearse` 를 부른다(`:4400-4408`). `rehearse` 는 `done` 에 든 판을 뺀 첫 판을 돌려준다(`src/realm/warroom.ts:40-43`). 그러니 방금 끝난 전장 판의 결과 카드는 그려지지 않고 곧장 다음 우리 판(또는 `finish()` `:4318-4326`)으로 간다.
- 다음 판이 다시 전장 판이면 `band` 가 새 열쇠로 다시 돈다(`named === l.key` 검사 `:3893`). 다음 판이 `fieldMission` 없는 판이면 **그 판은 카드 무대로 열린다** — 한 계절에 들 판과 바다 판이 섞이면 「전장 뒤에 카드」 로 보인다(§6 갈래 A 의 한 꼴).
- 소식판: `endSeason` 앞에서 `warWatched = new Set(Object.keys(tactics))`(`src/ui/realm/app.ts:9064`) — 전장에서 본 판은 소식판 장면(`:6499`)·싸움 카드(`:6611` `battleCard`)에서 빠진다. 전장 판이 끝난 뒤 소식판에 카드로 다시 펼쳐지는 길은 없다.
- sim 쪽: 둘째 `rehearse`·진짜 `advance` 에서 끝난 판의 tactic 은 `open` 이 없어 줄에 `fieldMission` 이 안 붙지만(`src/realm/season.ts:1440`, `:1759` — `mission && tactic?.open`), 그 줄은 위 두 까닭으로 화면에 다시 안 나온다.

## 6. `fieldMission` 이 빠지는 판(sim) — 화면이 카드로 가는 유일한 실제 갈래

`fieldMission` 은 `campaignMission(...)` 이 무엇을 돌려줄 때만 붙는다(`src/realm/season.ts:1395-1396`, `:1668-1671`). `campaignMission` 이 `undefined` 를 내는 조건은 하나다: `(!a.player && !d.player) || ground.water`(`src/realm/field-command.ts:28`). 우리가 지키는 판은 `d.player` 라 앞 조건은 걸리지 않는다. 남는 것은 `ground.water`:

- 고을 싸움: `water: navalApproach(edgeKind)`(`src/realm/season.ts:1669`, 정의 `:1000`).
- 들판 싸움: `water: navalApproach(ed.kind)`(`src/realm/season.ts:1396`).

| 갈래 | 조건 | 코드 | 형이 「카드」로 느낄 확률 |
|---|---|---|---|
| A. 바다·갯벌 길 판 | 적(또는 우리)이 `sea`·`mudflat` 길로 닿은 싸움 | `season.ts:1396`/`:1669` → `field-command.ts:28` → `battlefield.ts:4077` 지나 `:4094` `paintNow` · `:4186` 카드 들머리 | 높음 — Chart notes 윈도우 검수자가 실제 화면에서 재현(지킨 싸움 130 가운데 20, 약 15%). 침공 알림 → VS 들머리 → 합마다 깃발 고르기 → 맡김 단추가 다 뜬다 |
| A'. 한 계절의 섞인 판 | 첫 판이 전장, 다음 판이 A | `battlefield.ts:4481` `advanceTo` → `:4407` `draw(false)` | A 와 같은 원인 · 「전장 뒤에 카드」 로 보임 |
| B. 연습 싸움 | `px:true` | `app.ts:4435` | 본편 아님(범위 밖) |

`missionSetup` 이 `null` 을 내는 길(`src/realm/field-command.ts:55-65`)은 `mapFor` 가 `null` 일 때뿐이고, `mapFor` 의 `null` 은 `meta.water` 하나다(`src/field/map.ts:223-225`). 즉 `campaignMission` 이 이미 걸러낸 조건과 같아 화면에 닿는 판에서는 생기지 않는다.

## 7. 전장 틀이 실패할 때 — 카드로 떨어지지 않고 멈춘다

- 카드로 되돌아가는(fallback) 코드는 없다. `commandField` 는 iframe 을 붙이고 `finish` 만 기다린다(`:4460-4486`).
- field-main 에서 `missionSetup` 이 `null` 이면 `throw new Error('Unsupported campaign battlefield')`(`src/field-main.ts:159-160`) — 모듈 맨 위(`let state = createField(newSetup())` `:182`)에서 던지므로 틀은 첫 그림을 못 그리고 `fieldready` 도 안 낸다(`:1583`). 'hold' 는 `fieldHoldMaxMs` 뒤 그대로 보인다(`battlefield.ts:4493-4496`) → 틀 바탕색 `#10140d` 만 남고 `finish` 가 불리지 않아 **빠져나갈 길 없이 멈춘다**. iframe 로드 실패(네트워크·404)도 같다.
- 위 §6 대로 지금 `missionSetup` `null` 은 닿지 않는 길이다. 그러나 Spec 이 바다 판(갈래 A)을 전장으로 열려고 `campaignMission` 의 `water` 거름만 풀고 `mapFor` 를 그대로 두면 **바로 이 멈춤으로 바뀐다** — 카드보다 나쁜 꼴. Spec 은 둘을 함께 고쳐야 한다.
- `finish` 안의 `t.line?.key !== key` 거름(`:4476`)이 걸리면 결과를 버리고 틀이 남는다. 전장이 보이는 동안 `t` 를 바꾸는 처리기는 카드 단추뿐이라(§4) 지금은 닿지 않는다.

## 8. 가로 폰·터치 갈래

- `openWar` 안의 가로 폰 갈래 `WAR_LAND_MQ`(`:4421`)는 카드 판의 깃발 판 자리(`placePop`)만 바꾼다 — 카드 판 안의 일이다.
- 전장 틀 쪽은 세로면 「폰을 가로로 돌려 주세요」 막(`#fd-rotate`, `src/field-main.ts:64-65`)을 띄운다. 카드 무대가 아니다.
- 터치/기기로 `draw` 의 갈래가 바뀌는 조건은 없다(`:4077` 조건은 `fieldMission`·`host.px` 뿐).

## 9. 결론

- 화면 쪽에는 `fieldMission` 이 있는 지키는 판을 카드 무대로 여는 갈래가 **없다**: `draw` 의 갈래 조건은 `fieldMission && !host.px` 하나, 본편은 `px` 를 안 주고, 침공 알림은 단추 하나로 곧장 `openWar` 로 가며, 맡김·결과 카드 단추는 전장 판에 그려지지 않고, 전장이 끝나면 결과 카드 없이 다음 판으로 간다.
- 카드다운 것이 보이는 실제 갈래는 §6 A/A' — sim 쪽에서 `fieldMission` 이 빠지는 바다·갯벌 길 판뿐이다(Chart notes 의 윈도우 검수자 재현과 같다).
- 고칠 때의 덫: `campaignMission` 의 `ground.water` 거름과 `mapFor` 의 `meta.water` 거름을 함께 풀어야 한다. 하나만 풀면 카드 대신 검은 틀에서 멈춘다(§7). 전장 틀 실패에 대비한 빠져나갈 길(카드 fallback 이든 오류 안내든)은 지금 없다.

## Open questions / gaps

- 헤드리스 DOM 프로브는 돌리지 못했다: 저장소에 jsdom/happy-dom 이 없고(`package.json` 에 없음) `openWar` 를 직접 부르는 시험도 없다(`grep -rln openWar` → `app.ts`·`battlefield.ts`·`tools/haebi-vanguard-review.ts` 뿐). 위 결론은 코드 읽기다. `tools/out/field-capture/E2E-RECIPE.md` 의 헤드리스 크롬 길로 「전장 판에서 `.wr` 안에 `.wfield` 가 한 번도 안 생긴다」를 재는 시험을 Spec 이 정할 수 있다.
- 윈도우 검수자 확인 목록(눈으로):
  1. 들 판 지키기: 침공 알림 → VS 들머리(10 9 8 …) → 전장 틀. 들머리가 걷히는 순간 카드 판(깃발·무리 칩)이 한 틀이라도 비치는가(코드상 `ov` 는 빈 `.wbg` 뿐이어야 한다).
  2. 한 계절에 우리 판이 둘 이상일 때: 첫 전장이 끝난 뒤 결과 카드 없이 둘째 판 들머리로 가는가.
  3. 바다·갯벌 판이 섞인 계절: 전장 뒤에 카드 판이 열리는가(갈래 A').
  4. 가로 폰 1000×428 에서 같은 1·2.
- 바다 판을 전장으로 열면 그 판의 「맡김」 길이 사라진다(§4 — 전장에는 맡김이 없다). Chart notes 의 「맡김(자동 풀이) 길은 그대로」 가 전장 판에도 맡김을 요구하는지는 사람이 정할 일이다.
- 전장 틀 로드 실패(네트워크 끊김 · 404) 때 무엇을 보일지(카드로 되돌아가기 · 다시 시도 · 오류 안내) 는 정해지지 않았다.
