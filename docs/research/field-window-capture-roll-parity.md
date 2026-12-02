# 전장 창이 본편 사로잡기 굴림과 같은 값을 미리 낼 수 있는가

Status: Research (input to grilling 「사로잡기 굴림을 어디서 하는가」 and the Spec of Chart 「전장 위 사로잡기 연출과 같은 결과」, ag-dhj)
Date: 2026-12-01
Bead: ag-dhj.2

## Purpose

전장 창(`field-main` · `campaignBattle`)이 판이 끝난 그 자리에서 사로잡기 결과(잡음/빠져나감)를 보여 주려면, 그 값이
계절 넘김 때 `season.ts` 가 `resolveField(mission, tactic, r.season)` 로 내는 `taken` — 그리고 그 뒤 계절 보고 장면이
생포 연출을 트는 조건(`x.status === 'captive'`) — 과 **언제나** 같아야 한다. 이 문서는 어긋나는 길을 모두 코드에서 찾고,
각 길의 고칠 방향(막기 / 계절 값 넘기기 / 굴림 옮기기)을 적는다. 굴림 위치 grilling 의 근거다.

결론 먼저:
- **굴림 값 `u = roll(seed, season, key:fieldcap)` 과 가망 `p` 는 전장 창이 계절 하나만 더 받으면 똑같이 낼 수 있다.** 계절·mission·판 기록이 시험 돌림과 진짜 넘김에서 같다(§1–§3).
- **그러나 「taken」 과 「본편이 생포 연출을 트는가」 는 다르다.** `battleFates` 의 오리모양 토기(`slip`)와 같은 계절 뒤의 풀려남(도읍 함락 · 화친)이 그 사이에 끼어, 전장이 「잡았다」고 보여 줘도 본편 끝에서 잡혀 있지 않을 수 있다(§5). 이 두 길은 계절 값만 넘겨서는 못 막는다.

## 1. 전장을 둔 때와 굴림 때의 계절 (`r.season`)

- 굴림: `resolveField` 의 `roll(m.seed, season, \`${m.key}:fieldcap\`)` (`src/realm/field-command.ts:127`). `season` 인자는 `season.ts` 가 `r.season` 으로 넘긴다(`src/realm/season.ts:1397` 들판 · `:1672` 고을).
- 시험 돌림과 진짜 넘김은 같은 `prev` 에서 `advance` 를 돈다: 전장 창의 판은 `rehearse` → `advance(prev, orders, {}, tactics)` (`src/realm/warroom.ts:39`), 진짜는 `endSeason(prev, …)` → `advance(prev, all)` (`src/ui/realm/app.ts:8307-8311`). 둘 다 `prev = realm` 같은 값(`src/ui/realm/app.ts:9060`, `openWar(root, prev, …)` `:9070`, `endSeason(prev, …)` `:9067`).
- `advance` 안에서 `r.season` 은 싸움(`resolveMarches`, `src/realm/season.ts:2049`)이 끝난 뒤 맨 끝에서만 오른다: `r.season += 1` (`src/realm/season.ts:2121`). 그 앞의 `migrate` 는 `r.season` 을 읽기만 한다(`src/realm/migrate.ts` 의 `h.caughtAt ??= r.season`). `src/realm/*.ts` 에서 `r.season` 을 쓰는 다른 곳은 기한 셈(`r.season + …`)뿐이다(`grep -n "r.season\s*[+=-]\|\.season = \|season++\|season +=" src/realm/*.ts`).
- 전장 창은 같은 계절 안에서만 열리고 닫힌다 — `openWar` 의 `finish` 가 `endSeason(prev, [...orders, ...cmds], ai)` 를 부른다(`src/ui/realm/app.ts:9063-9067`). 불러오기 뒤에도 저장된 판은 넘기기 전의 `realm` 이라 계절이 같다.

**판정: 어긋나지 않는다.** 굴림 계절 = `prev.season`. 전장 창은 지금 그 값을 받지 않을 뿐이다 — `CampaignFrame.campaignBattle` 은 `{mission, nations, finish}` 뿐이다(`src/realm/field-command.ts:24-26`, 놓는 곳 `src/ui/realm/battlefield.ts:4475`). `FieldMission` 에도 계절 칸이 없다(`src/realm/field-command.ts:14-23` — `seed`·`key` 는 있다).
**고칠 방향: 계절 값 넘기기** — `FieldMission` 에 `season`(또는 굴림 값 하나)을 싣거나 `campaignBattle` 에 더한다.

## 2. 전장 창에 넘기는 mission 과 굴림 때 만드는 mission

- 전장 창의 mission 은 시험 돌림 보고 줄의 `l.fieldMission` 이다(`src/ui/realm/battlefield.ts:4461`). 그 줄에 mission 이 붙는 조건은 `mission && tactic?.open` (`src/realm/season.ts:1440`, `:1759`).
- 시험 돌림에서 아직 안 둔 우리 판의 tactic 은 `'*'` = `{cmds:[], open:true}` (`src/realm/warroom.ts:36`, `tacticFor` `src/realm/season.ts:1338-1340`). 진짜 넘김에서는 `{cmds:[], fieldOrders}` (`src/ui/realm/battlefield.ts:4477` → 명령 줄 `src/ui/realm/app.ts:9066` → `led` `src/realm/season.ts:2047`). 두 길 모두 `tactic.open || tactic.fieldOrders !== undefined` 를 만족해 같은 `campaignMission(...)` 을 부른다(`src/realm/season.ts:1395`, `:1668`).
- `campaignMission` 의 인자는 `r, key, sa, sd`, 땅 정보, 장정 수뿐이고 tactic 을 받지 않는다(`src/realm/field-command.ts:27`). 땅 인자는 두 곳 모두 그 판의 `ed.kind`/`node`/`legs`/`ambush` 로 짜인다(들판 `src/realm/season.ts:1395-1396` — `approach:'march', ambush:'none', field:true`, 장정 0 · 고을 `:1668-1671` — `approach:legs[0]!.ap`, `ambush`, `militiaN`).
- 그러므로 mission 이 갈리려면 `sa`/`sd`(그 판 앞까지의 판 상태)가 갈려야 한다. 그 앞 싸움들은:
  - 이미 둔 우리 판: 시험 돌림은 `done` 을 `tactics` 로 넘기고(`src/realm/warroom.ts:36`), 진짜는 같은 내용을 명령 줄로 넘긴다(`src/ui/realm/app.ts:9066`, `src/realm/season.ts:2047`). 같은 tactic.
  - 우리가 안 낀 판: 시험 돌림에선 `'*'` 가 걸리지만 `fightRounds` 는 `!me.player || tactic === undefined` 이면 tactic 을 안 쓴다(`src/realm/tactics.ts:820`, `:891`). `campaignMission` 도 둘 다 플레이어가 아니면 `undefined` (`src/realm/field-command.ts:28`).
  - 명령 목록 차례: 시험 돌림 `[...orders, ...ai]`, 진짜 `[...orders, ...cmds, ...ai]`. 끼어드는 `command` 줄은 `heroJobOf` 가 `null` 이라 `oneJobPerHero` 를 바꾸지 않고(`src/realm/heroes.ts:526-548`), `advance` 에서 읽는 곳은 `led` 한 곳뿐이다(`grep -n "'command'" src/realm/*.ts` → `src/realm/season.ts:2047`).
  - 저격 칸: 둘 다 `snipes = {}` (`src/realm/warroom.ts:39`, `src/ui/realm/app.ts:8311`).
- 사로잡힐 적장은 `setup.sides[1].hero` (`src/realm/field-command.ts:125`), 그 판의 `sd`/`sa` 에서 온다 — 위와 같은 이유로 같다.

**판정: 코드 위에서는 어긋나는 길을 못 찾았다.** 다만 「같다」를 지키는 시험은 없다(§Open questions).
**고칠 방향: 막기(시험)** — 시험 돌림의 `l.fieldMission` 과 진짜 넘김에서 만든 mission 이 깊게 같다는 시험을 둔다.

## 3. 명령을 다시 두기 · 되감기 · 불러오기와 판 기록

- 전장 창이 내는 판 기록은 `serialize(state.log.accepted)` 이고 판이 `invalid` 아닌 끝일 때만 낸다(`src/field-main.ts:432-434`). 진짜 굴림은 그 기록을 `parse` 해 `runField(setup, inputs)` 로 다시 돌린 끝 상태에서 한다(`src/realm/field-command.ts:99-101`). 끝 상자의 확률은 전장 창이 **산 판** `state` 에 대고 같은 `fieldCaptureOdds`·`fieldGrade` 로 읽는다(`src/field-main.ts:1342-1356`).
- 기록 재생이 같은 판을 낸다는 시험: `hashField(runField(setup, parse(serialize(a.log.accepted))))` = `hashField(a)` (`tests/field/determinism.test.ts:39-41`, `:97`). 이 시험의 `a` 는 `runField` 가 돈 판이다 — 전장 창의 산 고리(`stepField(state, queue)` `src/field-main.ts:1529`)가 낸 판과 같은지는 따로 시험하지 않는다.
- `done[key]` 는 `finish` 에서 한 번 놓이고(`src/ui/realm/battlefield.ts:4477`), `battlefield.ts` 안에 `done` 을 지우는 곳은 없다(`grep -n "delete done\|done\[" src/ui/realm/battlefield.ts` → `:4332`, `:4351`, `:4477`, `:4942`, `:5192` 모두 쓰기). 전장을 다 끝내지 않고 나가면 `done` 은 버려지고 다음엔 `rehearse(prev, …, {}, …)` 부터 다시 짠다(`src/ui/realm/app.ts:9081`, `src/ui/realm/battlefield.ts:3709`). 진짜 굴림은 마지막으로 낸 기록으로만 하므로, 다시 두면 끝 상자도 새 판을 읽는다 — 어긋남은 아니다.
- 단 굴림 값 `u` 는 `seed`·`season`·`key` 만으로 정해지고 판 기록과 무관하다(`src/realm/field-command.ts:127`). 전장 창이 결과를 먼저 보이면, 같은 계절에 판을 다시 두는 사람은 `u` 를 좁혀 갈 수 있다(「빠져나갔다 · 30%」 → `u ≥ 0.30`). 어긋남이 아니라 공정함 문제다.
- 옛 기록 재생: `fieldcap` 굴림은 커밋 `45d8be72f`(「실시간 전장에서 사로잡기를 다시 이음」)에서 들어왔다(`git log --oneline` 맨 위 다섯 줄). 그 앞에 저장된 `fieldOrders` 를 지금 코드로 다시 돌리면 `taken` 이 달라질 수 있다 — 형제 bead 「옛 기록 재생과 잡히는 판 시험의 발판」 몫.

**판정: 다시 두기·불러오기로는 어긋나지 않는다**(같은 `prev` · 마지막 기록으로 굴림). 산 판 = 재생 판은 `runField` 끼리만 시험돼 있다.
**고칠 방향: 막기(시험)** — 전장 창 고리와 같은 입력 흐름으로 돈 판과 `runField` 재생의 해시가 같다는 시험. 다시 두기로 `u` 를 캐는 일은 grilling 에서 정할 일(결과를 판 끝에 보일지, 확률만 보일지).

## 4. 전장을 뒀는데 `resolveField` 가 null 이라 `fightRounds` 로 가는 길

- `resolveField` 는 `!m || typeof tactic?.fieldOrders !== 'string'` 일 때만 null (`src/realm/field-command.ts:98`). 판 기록이 깨졌거나 판을 못 짜면 null 이 아니라 throw 다(`:100-102`).
- 전장 창의 `finish` 는 언제나 문자열 `fieldOrders` 를 넣는다(`src/ui/realm/battlefield.ts:4477`, `src/field-main.ts:433`). `m` 이 없는 길은 `campaignMission` 이 `undefined` 를 내는 때(둘 다 플레이어 아님 · `ground.water` — `src/realm/field-command.ts:28`)인데, 그때는 시험 돌림에서도 mission 이 없어 `l.fieldMission` 이 안 붙고 전장 창이 안 열린다(`src/ui/realm/battlefield.ts:4077`, `:4461-4462`).
- 전장 창 없이 라운드 화면으로 가는 길은 `host.px` 뿐이다(`src/ui/realm/battlefield.ts:4077`, `:654`). 그때 `done[key] = tacOf(key)` 는 `{cmds}` 만이라(`:3689`, `:4332`) 진짜 넘김은 `fightRounds` 로 간다 — 전장 창이 결과를 보이지 않으므로 어긋남이 아니다.

**판정: 어긋나는 길 없음.** 전장 창을 연 판은 언제나 `resolveField` 로 굴린다.

## 5. 굴림 뒤 장수가 captive 가 아닌 채 끝나는 길

`resolveField` 의 `taken` 은 `battleFates` 를 지나서야 `status = 'captive'` 가 된다(`src/realm/season.ts:1288-1297`). 본편의 생포 연출은 넘긴 **뒤** 판 `r` 에서 `l.captured !== null && x.status === 'captive' && x.captor === me()` 일 때만 튼다(`src/ui/realm/app.ts:7286-7291`). 그 사이에서 갈리는 길:

1. **오리모양 토기(`slip`)** — 적장이 `relicLeft(h, 'escape') > 0` 이면 다친 채 빠져나오고 잡히지 않는다(`src/realm/season.ts:1273-1279`, `:1292`; 효과 글 `src/realm/relics.ts:405`). `FieldMission` 의 `hero` 에는 `id, mu, tong, art` 만 있고 보물이 없다(`src/realm/field-command.ts:37`). 전장 창은 「잡았다」고 보여 주고 본편 줄은 `captured: null` + `relicSave` 가 된다. **고칠 방향: 계절 값 넘기기만으로는 안 된다** — mission 에 「빠져나갈 보물이 있다」를 싣거나(전장이 밧줄을 끊고 빠져나가는 그림을 보일 수 있다), 굴림을 옮겨 `slip` 까지 한 곳에서 정한다.
2. **`h.status !== 'free'`** — 이미 잡혔거나 죽은 장수는 건너뛴다(`src/realm/season.ts:1290`). 판에 선 적장은 그 판 앞까지 `free` 다(잡히면 `out(h.id)` 로 군대에서 빠진다 `:1296`, `:1269-1271`). 실제로 갈리는 길은 못 찾았다.
3. **`self(h)`(플레이어의 군주)** — 사로잡힐 쪽은 늘 편 1(적)이고 `campaignMission` 은 플레이어 쪽을 편 0 에 둔다(`src/realm/field-command.ts:29`, `:52`). 우리 군주가 적장일 수 없다. 갈리지 않는다.
4. **같은 계절 뒤의 풀려남** — `battleFates` 뒤 같은 `advance` 안에서 잡은 장수가 다시 `free` 가 되는 길:
   - 우리 도읍이 같은 계절 뒤 싸움에서 떨어지면 우리가 잡아 둔 그 나라 장수가 풀린다: `freeAtCapital` → `releaseCaptives(r, prevOwner, taker, 'take')` (`src/realm/season.ts:773-777`, `src/realm/heroes.ts:458-469`).
   - 화친·동맹이 맺어지면 서로 풀어 준다: `setRelation` 의 `truce`/`ally` 전환 → `releaseCaptives(…, 'peace')` (`src/realm/diplomacy.ts:66-71`). `advance` 에서 싸움 뒤에 관계를 바꾸는 걸음(`expireRelations`, `stepCoalition`, `stepSuzerain` 등 `src/realm/season.ts:2078-2104`)이 이 길을 탈 수 있다 — 어느 걸음이 실제로 `truce`/`ally` 로 바꾸는지는 끝까지 따라가지 않았다.
   - 회유(`turnCaptive`)는 `h.persuade` 가 있어야 하고(`src/realm/heroes.ts:478`) 막 잡힌 장수는 없다 — 갈리지 않는다고 본다.
   전장 창은 그 판 **뒤** 싸움을 모른다(시험 돌림은 뒤 판을 `'*'` 로 처음에서 멈춘다 `src/realm/warroom.ts:4-7`). **고칠 방향: 막기는 못 한다(뒤 일이므로)** — 전장은 「잡았다」를 보이고, 본편은 「풀려났다」 줄로 이어 말하게 한다. 「본편이 생포 연출을 건너뛰는 조건」 bead 가 이 경우 카드를 어떻게 할지 정해야 한다.

## 6. `tutorialCaptive`

- mission 에 붙는 조건: `r.region === 'tutorial'` 이고 적장 id 가 `'tut-haebi'` (`src/realm/field-command.ts:52`).
- 굴림: 굴리지 않고 `s.winner === 0` 이면 잡는다(`src/realm/field-command.ts:126`). 끝 상자: `state.winner !== 0` 이면 줄이 없고, 이기면 `{kind:'sure', pct:100}` (`src/field-main.ts:1343-1346`). 둘이 같은 조건이다 — `fieldCaptureOdds` 의 「붙어 있음」·등급 조건을 안 거치는 것도 같다.
- 그 뒤는 §5 와 같다: 해비에게 `escape` 보물이 있거나 같은 계절에 풀려나면 갈린다. 배우는 판의 해비가 보물을 갖는지는 확인하지 않았다(§Open questions).

**판정: 전장 쪽과 굴림 쪽은 같다.** 계절 값도 필요 없다(굴리지 않는다).

## 7. 한 계절 여러 싸움

- 굴림 열쇠는 판 열쇠 `m.key` 다(`src/realm/field-command.ts:127`). 들판은 `field:${edge}:${army}` (`src/realm/season.ts:1343-1345`), 판마다 다르다.
- 판 k 의 전장 창 mission 은 앞 판들이 `done` 으로 굳은 시험 돌림에서 나온다(`src/ui/realm/battlefield.ts:4398-4406` `advanceTo` → `rehearse`). 진짜 넘김도 같은 차례로 앞 판을 같은 tactic 으로 돈다(§2). 앞 판에서 잡힌 장수는 `out` 으로 군대에서 빠져 뒤 판의 `sd` 에 안 선다(`src/realm/season.ts:1296`).
- 뒤 판은 판 k 의 전장 창이 모른다 — §5-4 의 풀려남만 여기서 생긴다.
- 「우리 판의 보고 줄 차례 = 처리 차례」 는 `open[0]` 이 보고 줄 순서로 판을 고르므로(`src/realm/warroom.ts:40-44`) 전제다. 들판 싸움(`fieldBattles`)이 고을 싸움보다 먼저 돈다는 것만 확인했다(`resolveMarches` 안 `fieldBattles(r, tactics, lines)` 가 먼저 — `src/realm/season.ts:1828`).

**판정: 굴림 값은 갈리지 않는다.** 결과(captive)는 §5-4 로만 갈린다.

## 8. 어긋나는 길 목록과 고칠 방향

| # | 길 | 굴림 값(`u`,`p`) | 본편 captive | 고칠 방향 |
|---|----|---|---|---|
| A | 전장 창이 계절을 모른다 (§1) | 지금은 못 냄 | — | **계절 값 넘기기** (`FieldMission.season` 등) |
| B | 적장의 오리모양 토기 `slip` (§5-1) | 같음 | 안 잡힘 | mission 에 보물 싣기 **또는** 굴림 옮기기 |
| C | 같은 계절 뒤 도읍 함락·화친으로 풀려남 (§5-4) | 같음 | 풀려남 | 막지 못함 — 본편이 「풀려났다」로 잇기 |
| D | 산 판 ≠ 재생 판 (§3) | 시험 없음 | — | **막기(시험)**: 산 고리 = `runField` 재생 |
| E | 시험 돌림 mission ≠ 진짜 mission (§2) | 코드상 같음 · 시험 없음 | — | **막기(시험)**: 깊은 같음 |
| F | 같은 계절에 판을 다시 두어 `u` 캐기 (§3) | 같음 | 같음 | 어긋남 아님 — 보일 것을 grilling 에서 |
| G | 옛 기록(`45d8be72f` 앞) 재생 (§3) | 달라질 수 있음 | — | 형제 bead 몫 |

굴림 위치 grilling 에 넘길 것: A 만 보면 「계절 값 넘기기」로 충분하다. B 까지 같게 하려면 전장 창이 `slip` 도 알아야 하므로, 굴림과 보물 판정을 한 순수 함수로 묶어 전장 창과 `battleFates` 가 함께 부르는 쪽(굴림은 그대로 두고 판정 함수를 옮김)이 가장 작다. C 는 어느 방향으로도 막히지 않는다.

## Open questions / gaps

- 전장 창의 산 고리(`src/field-main.ts:1529` `stepField(state, queue)`)가 낸 끝 상태가 `runField(setup, parse(serialize(state.log.accepted)))` 와 같다는 시험은 없다 — `runField` 끼리의 재생 시험만 있다(`tests/field/determinism.test.ts:39-41`).
- 시험 돌림의 `l.fieldMission` 과 진짜 넘김의 mission 이 깊게 같다는 시험은 없다. 코드 읽기로만 같다고 판정했다.
- `advance` 에서 싸움 뒤 어느 걸음이 실제로 관계를 `truce`/`ally` 로 바꿔 `releaseCaptives(…, 'peace')` 를 부르는지 끝까지 따라가지 않았다(§5-4).
- 배우는 판의 `tut-haebi` 나 다른 적장에게 `escape` 보물이 붙을 수 있는지(판 짜기·AI 보물 나눔) 확인하지 않았다.
- 「우리 판 보고 줄 차례 = 처리 차례」 를 들판·고을 싸움이 섞인 계절에서 확인하지 않았다(§7).
- 같은 계절 판 다시 두기로 굴림 값을 캐는 것을 막을지(결과를 늦게 보이기 · 열쇠에 판 기록 해시 섞기)는 사람이 정할 일이다.
