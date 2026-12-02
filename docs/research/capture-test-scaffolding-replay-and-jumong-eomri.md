# 옛 기록 재생과 잡히는 판 시험의 발판

Status: Research (input to the Spec of Chart 「전장 위 사로잡기 연출과 같은 결과」, ag-dhj)
Date: 2026-12-02
Bead: ag-dhj.7

## Purpose

Spec 에는 시험이 두 가지 걸린다.
(1) **옛 기록 재생 보존**: 지금 `npm test` 에 굳어 있는 명령 기록·결정론 시험(재생·골든)은 무엇인가? 굴림 위치 결정(docs/adr/0001-field-capture-roll-stays-in-resolve-field.md)이 그 가운데 무엇을 건드리는가?
(2) **「잡히는 판」을 헤드리스로 세우는 길**: 주몽 판 엄리 나루, 적장 해달. 씨앗·계절·명령 기록을 고정할 수 있는가? 전장 창이 낼 값과 본편 `taken`/captive 를 어디서 견주는가?

이 문서가 끝에 내는 것은 시험 파일 자리와 고정값 목록이다.

결론 먼저:
- **(1) 굳은 시험 가운데 `resolveField` 를 지나는 것은 `tests/realm/field-capture.test.ts` 와 `tests/field/relief-outcome.test.ts` 둘뿐이다.** 본편 골든(`battle-golden`)과 옛 판(`oldsave`)은 전장 길(`campaignMission` → `resolveField`)에 닿지 않는다(§1). 게임은 저장된 명령 기록을 다시 돌려 판을 만들지 않는다(§1-4). 그러므로 ADR 0001 (field-capture-roll-stays-in-resolve-field)로 바뀌는 것은 `field-capture.test.ts` 의 호출 꼴과 붙박이 임무뿐이다. 깨질 골든 해시는 없다.
- **(2) 엄리 나루·해달 판은 `startRegion('jumong', 11, 'goguryeo')` 에 군대 둘의 자리를 고정하면 세워진다.** 결정론적인 「적장 쫓기」 명령 기록을 쓰면 끝까지 간다. 산 고리 해시 = 재생 해시이고, p = 0.40, u = 0.310 으로 잡힌다. 진짜 `advance` 뒤 해달은 `captive` 다. 씨앗 7 은 같은 판에서 p = 0.40, u = 0.436 으로 빠져나가는 짝이다(§3). 고정값 표는 §4 에 있다.
- 커밋 `f95aea45e` 가 가리키는 `tools/out/field-capture/E2E-RECIPE.md` 는 어느 체크아웃에도 없다(`tools/out/` 은 `.gitignore:6`). 그래서 그 순서는 읽지 못했다. 위 판은 이 문서가 코드에서 새로 세운 것이다(§2).

## 1. 지금 굳은 명령 기록·결정론 시험과 굴림 위치 결정

`npm test` 가 도는 범위는 `tests/*.test.ts tests/realm/*.test.ts tests/net/*.test.ts tests/field/*.test.ts` 다(`package.json:12`). `fieldOrders|fieldcap|resolveField|campaignMission|fieldMission` 이 나오는 시험 파일은 `tests/field/relief-outcome.test.ts`, `tests/realm/ambush.test.ts`, `tests/realm/field-capture.test.ts` 셋뿐이다(`grep -rln … tests`).

### 1-1. 전장 sim 재생 (`tests/field/determinism.test.ts`)
- 200 씨앗을 돈다. 같은 씨앗 두 번 = 같은 해시, `runField(setup, parse(serialize(a.log.accepted)))` = 같은 해시다(`tests/field/determinism.test.ts:29-48`). 틱 하나씩 `stepField` = `runField` 도 본다(`:51-60`).
- 이 시험은 `plainSetup` 판만 돌리고 `resolveField`·`roll(...fieldcap)` 을 부르지 않는다(`:1-10` import 목록). **굴림 위치 결정이 건드리지 않는다.**

### 1-2. 본편 전투 골든 (`tests/realm/battle-golden.test.ts`)
- A 는 `fightRounds` 직접 호출이고, B/C 는 `advance` 16턴(`tests/realm/battle-golden.test.ts:9-19`, `:29-45`)이다.
- B/C 가 우리 싸움에 주는 tactic 은 `{cmds, open:false, dusk}` 이고 `fieldOrders` 가 없다(`tests/realm/battle-golden-kit.ts:80-84`, `:103`). 해시는 `advance(r, o, {}, done)` 의 보고·판에서만 뜬다(`:105-109`). 그 안에서 `rehearse` 를 부르지만 해시에 들어가지 않는다(`:101`).
- `advance` 가 mission 을 만드는 조건은 `tactic && (tactic.open || tactic.fieldOrders !== undefined)` 다(`src/realm/season.ts:1395`, `:1668`). `open:false`, `fieldOrders` 없음이면 mission 은 `undefined` 이고, `resolveField` 는 `null` 을 내 `fightRounds` 로 간다(`src/realm/field-command.ts:98`, `src/realm/season.ts:1397`, `:1672`). tactic 이 없는 판은 `tacticFor` 가 `undefined` 를 낸다(`src/realm/season.ts:1338-1340`). 보고 줄의 `fieldMission` 도 `tactic?.open` 일 때만 붙는다(`src/realm/season.ts:1440`, `:1759`).
- **판정:** 골든 B/C 는 전장 길에 닿지 않는다. `FieldMission` 에 칸(계절·보물)을 더하거나 `resolveField` 꼴을 바꿔도 이 해시는 그대로다. 조건이 하나 있다. 고친 뒤에도 `campaignMission` 이 `open`/`fieldOrders` 없는 판에서 불리지 않아야 한다.

### 1-3. 옛 판 이어 하기 (`tests/realm/oldsave.test.ts`)
- 붙박이 `fixtures/realm-80eb366.json` 을 `migrate` 하고 `advance` 로 20계절 넘긴다(`tests/realm/oldsave.test.ts:1-16`). tactic 을 넘기지 않으므로 §1-2 와 같은 까닭으로 전장 길에 닿지 않는다.
- 붙박이 두 장에 `fieldOrders`/`fieldMission` 글자가 없다(`grep -c "fieldOrders\|fieldMission" tests/realm/fixtures/*.json` → `field-capture-mission.json:0`, `realm-80eb366.json:0`).

### 1-4. 저장된 명령 기록은 다시 돌려지지 않는다
- 저장 꼴에 `log: Order[][]` 가 있고(`src/ui/realm/saves.ts:21`), 계절을 넘길 때마다 그 계절 명령을 덧붙인다(`src/realm-main.ts:472`). 그러나 불러오기는 `realm` 사본에서 이어 하고, `src/` 에서 `log` 를 `advance` 로 다시 돌리는 곳은 없다. `log` 를 읽는 곳은 옛 배우는 판 이름 고치기 하나뿐이다(`src/realm-main.ts:132`; `grep -rn "\.log\b" src/ui/realm/*.ts` 는 `saves.ts:119` 만 나온다).
- 「기록 재생」 도구 `tools/realm-replay.ts` 도 `save.realm` 과 그 계절 `draft` 만 읽고 한 계절만 넘긴다(`tools/realm-replay.ts:21-45`). `log` 를 쓰지 않는다.
- **판정:** 「옛 `fieldOrders` 를 지금 코드로 다시 돌리면 `taken` 이 달라진다」(앞 연구 §3 의 G, docs/research/field-window-capture-roll-parity.md)는 플레이어 판에서 일어나지 않는다. 이미 넘긴 계절의 `taken` 은 `realm` 사본에 굳어 있다. 이 위험을 지키는 시험을 새로 둘 까닭이 없다.

### 1-5. ADR 0001 로 실제로 바뀌는 시험
- `resolveField` 를 계절 인자로 부르는 시험 줄: `tests/realm/field-capture.test.ts:97`, `:98`, `:104`, `:112`, `:123`, `:125`, `:130`. 계절을 바꿔 가며 굴림 결과를 고르는 `seasonWhere`(`:41-42`)도 계절 인자에 기댄다. ADR 0001 대로 계절이 `FieldMission.season` 으로 옮겨지면 이 줄들은 `{ ...MISSION, season: k }` 꼴로 바뀌어야 한다.
- `tests/field/relief-outcome.test.ts:89` 는 계절 없이 부른다(기본값 0). mission 에 `season` 칸이 필수가 되면 이 mission 에도 칸이 있어야 한다.
- 붙박이 `fixtures/field-capture-mission.json` 에는 맨 위 `season` 칸이 없다. 있는 것은 `weather.season = 'autumn'` 뿐이다(`python3 -c "…d.get('weather'), 'season' in d"` → `{'season': 'autumn'} False`). 이 `weather.season` 은 `siteSeasons` 가 내는 `FieldSeason` 글자다(`src/realm/field-command.ts:22`, `src/field/scenario.ts:135-140`). ADR 의 「계절 번호 `r.season`」 과 이름이 겹친다(Open questions).
- 같은 파일의 토기 시험(`tests/realm/field-capture.test.ts:128-150`)은 `battleFates` 에 `res` 를 넘긴다. ADR 의 「굴림+확률+토기 한 순수 함수」 가 생기면 이 시험이 그 함수의 세 결과(잡음·빠져나감·토기로 빠져나감)를 보는 자리다.

## 2. `E2E-RECIPE.md` 를 찾은 곳

- 커밋 `f95aea45e` 의 글은 「본편 → 전장 → 생포 연출까지 헤드리스로 끝까지 확인(tools/out/field-capture/E2E-RECIPE.md)」이다(`git show f95aea45e --stat`). 이 커밋이 바꾼 파일은 `docs/realm/BATTLE-LIVE.md`, `src/field-main.ts`, `src/field/mainFlagMarks.ts`, `src/field/mainHud.ts`, `src/i18n/{en,ko}.ts`, `src/tune/params.ts` 뿐이다. 조리법은 저장소에 실리지 않았다.
- `tools/out/` 은 `.gitignore:6` 에 걸려 있다. 아래 세 곳 모두 `ls: cannot access` 가 나왔다: `/tmp/mugicrew-wt-2392307205/wt/tools/out/field-capture/`, `/home/my/arrow_game_one/tools/out/field-capture/`, `/tmp/mugicrew-wt-2350944253/wt/tools/out/field-capture/`. D: 바로 밑에도 저장소 사본이 없다(`ls /mnt/d | grep -i "arrow|hanbal|game|신궁"`). C: 는 CLAUDE.md 의 SSD 금지 때문에 훑지 않았다.
- 같은 폴더의 `harvest.ts`(붙박이 임무를 거둔 도구, `tests/realm/field-capture.test.ts:10`, `docs/BALANCE.md:2991`)도 같은 까닭으로 없다.
- **판정:** 조리법의 순서를 그대로 옮길 수는 없다. 아래 §3 은 같은 목표(본편 → 전장 → 사로잡음)를 저장소 코드만으로 다시 세운 것이다.

## 3. 엄리 나루·해달 판을 헤드리스로 세우기

### 3-1. 판의 재료 (`src/realm/data/regions/jumong.ts`)
- 엄리 나루: `node('jm-eomri', '엄리 나루', 'village', ['reeds'], 'goguryeo', 90)` (`:42`). 부여 진영과 들길로 이어진다: `e('j09', 'jm-eomri', 'jm-buyeo-camp', 'field')` (`:68`).
- 해달: `h('jm-haedal', '해달', 'buyeo', 'w', …)` (`:110`). 부여 추격대를 이끈다: `a('a-jm-buyeo', 'buyeo', 'jm-haedal', 'jm-buyeo-camp', { spear: 60, bow: 40, horse: 25 }, 'ironTip')` (`:127`).
- 우리 쪽: `a('a-jm-us', 'goguryeo', 'jm-oi', 'jm-jolbon-cap', …)` (`:123`).

### 3-2. 저절로는 이 판이 안 선다
`startRegion('jumong', seed, 'goguryeo')` 에 `aiOrders` 만 주고 6계절 동안 `rehearse` 를 봤다(씨앗 1~3, 탐침 `tools/out/dhj7/probe.ts`, 저장소에 안 실림). 엄리 싸움은 5계절째에야 나왔고, 새로 선 무장 없는 부여 군대였다(`jm-eomri:a-buyeo-3-1`, 두 편 장수 `undefined`). 해달 판을 시험으로 쓰려면 자리를 고정해야 한다.

### 3-3. 자리 고정. 앞선 예는 `ambush.test.ts`
- 앞선 예: `tests/realm/ambush.test.ts:45-56` 이 `startRegion` 판의 군대 `at`/`march` 를 손으로 놓고, `rehearse(r, aiOrders(r), {}, null, r.player)` 로 `line.fieldMission` 을 받는다. `rehearse` 는 안 둔 판에 `'*' = {cmds:[], open:true}` 를 걸어 mission 을 보고 줄에 붙인다(`src/realm/warroom.ts:36-44`, `src/realm/season.ts:1440`).
- 엄리 판은 이렇게 고정했다(탐침 `probe2.ts`·`probe3.ts`):
  ```ts
  const r = startRegion('jumong', SEED, 'goguryeo')
  r.armies['a-jm-us']!.at = 'jm-eomri'
  r.armies['a-jm-buyeo']!.march = { from:'jm-buyeo-camp', to:'jm-eomri', edge:'j09', left:1, ambush:false, approach:'field', aim:'goguryeo' }
  const ai = aiOrders(r)
  const { line } = rehearse(r, ai, {}, null, r.player)
  ```
  출력(씨앗 1): `line jm-eomri:a-jm-buyeo jm-eomri caught heroes [ 'jm-oi', 'jm-haedal' ] def 0 village field`. 씨앗 1~12 모두 같은 열쇠와 장수였다. 우리가 지키는 쪽(`defender 0`)이고 적장은 해달이다. 보고 줄의 `ambush` 는 `march.ambush:false` 를 줬는데도 `'caught'` 로 나왔다. 까닭은 따라가지 않았다(Open questions).

### 3-4. 명령 기록: 「적장 쫓기」
- 명령 없이(`fieldOrders:''`) 두면 씨앗 1~12 의 우리 편 끝 확률은 모두 p = 0 이었다(`probe3.ts`, `idle:morale/rout/p=0.000`). 다만 우리 편이 플레이어 자리라 AI 가 쥐지 않는다(`tests/realm/field-capture.test.ts:11`, `:30-31` 이 붙박이 판에서 우리 자리를 `player:false` 로 바꾸는 까닭). 판 AI 에 맡겨도 p > 0 은 씨앗 3 하나뿐이었다(`bot:…p=0.400`).
- 그래서 결정론적인 쫓기 입력을 만들었다(`probe4.ts`). 산 고리와 같이 `createField(missionSetup(m))` 를 만들고, 15틱마다 무리 0·2·4(앞줄·위 날개·아래 날개, `src/field/types.ts:19-21`, `missionSetup` 은 `mvp:true` `src/realm/field-command.ts:65`)를 적장 `(u, v)` 로 `OP_MOVE` 보낸다. 그리고 `stepField(s, queue)` 로 끝까지 간다. 전장 창도 같은 `stepField(state, queue)` 고리를 쓴다(`src/field-main.ts:1529`, 앞 연구 §3).
- 끝 상태에서 `serialize(s.log.accepted)` 를 명령 기록으로 쓴다(전장 창 `finish` 와 같은 꼴, `src/field-main.ts:432-434`). 진짜 넘김은 `advance(r, [...ai, {kind:'command', key, cmds:[], fieldOrders}])` 다(`src/realm/season.ts:2047`).

### 3-5. 결과 (씨앗 1~12, `probe4.ts` 출력 그대로)
```
1 morale lose p 0.000 null u 0.989 live=replay true taken [] adv captured null haedal free len 887
…
7 morale win p 0.400 front u 0.436 live=replay true taken [] adv captured null haedal free len 1112
…
11 morale win p 0.400 front u 0.310 live=replay true taken [{"side":"a","hero":"jm-haedal"}] adv captured jm-haedal haedal captive len 1067
12 morale lose p 0.000 null u 0.763 live=replay true taken [] adv captured null haedal free len 1022
```
- 12 씨앗 모두 **산 고리 해시 = `runField(setup, parse(orders))` 해시**였다(`live=replay true`). 앞 연구의 빈자리 D(산 판 ≠ 재생 판)를 이 판이 시험으로 메운다.
- **씨앗 11 = 잡히는 판.** p = 0.40(`front` 가 붙음), u = `roll(11, 0, 'jm-eomri:a-jm-buyeo:fieldcap')` = 0.310 < p 이다. `resolveField` 의 `taken` 이 해달이고, 진짜 `advance` 보고의 `captured` 도 해달이며, 넘긴 판의 `heroes['jm-haedal'].status === 'captive'` 다.
- **씨앗 7 = 빠져나가는 짝.** 같은 p = 0.40 이지만 u = 0.436 ≥ p 라 `taken []`, 해달은 `free` 다.
- 씨앗 11·7 모두 해달의 `relics` 가 `[]` 다(`probe3.ts`). 토기 경우는 시험이 `r.heroes['jm-haedal'].relics = ['duck']` 로 덧놓아야 한다. 앞선 예는 `tests/realm/field-capture.test.ts:142-144`.
- 한 판(rehearse + 쫓기 + advance)에 1.61 s(씨앗 11), 1.74 s(씨앗 7)가 걸렸다(`/usr/bin/time -f "%e s"`). `npm test` 에 넣기에 무리가 없다.

### 3-6. 견줄 자리
- **전장 창이 낼 값:** 지금은 `fieldCaptureOdds(state, fieldGrade(...))` 의 p 뿐이다(`src/field-main.ts:1342-1356`). ADR 0001 뒤에는 같은 끝 상태와 mission 으로 「굴림 + 확률 + 토기」 판정 함수를 부른 결과가 된다.
- **본편 값:** 같은 `r`·같은 명령 기록으로 돈 `advance` 의 (a) battle 줄 `captured` 와 (b) `next.heroes[foe].status === 'captive' && captor === r.player`. (b) 는 본편 생포 연출이 트는 조건이다(`src/ui/realm/app.ts:7286-7291`, 앞 연구 §5).
- 시험이 볼 것은 셋이다. 셋째는 같은 `prev` 에서 넘김이 하나 더 도는 비용을 진다(1-2 s).
  1. 전장 쪽 결과 = `resolveField(m, {cmds:[], fieldOrders}).taken` (순수 함수끼리)
  2. `hashField(산 고리)` = `hashField(runField(missionSetup(m), parse(fieldOrders)))`
  3. 전장 쪽 결과 = `advance` 뒤의 (a)·(b)

## 4. 시험 파일 자리와 고정값 목록

### 4-1. 파일 자리
- **새 시험:** `tests/realm/field-capture-e2e.test.ts`. `npm test` 의 `tests/realm/*.test.ts` 에 걸린다(`package.json:12`). 본편 판을 세우고 `advance` 를 부르므로 `tests/field/`(전장 sim 만) 보다 `tests/realm/` 이 맞다. 같은 성격의 앞선 예는 `tests/realm/ambush.test.ts:45-56` 이다.
- **쫓기 입력 만들기:** 시험 안 작은 함수로 둔다. 결정론적이라(§3-5, 12 씨앗 재생 일치) 기록 글자를 붙박이로 굽지 않아도 같은 판이 나온다. 다만 전장 sim 이 바뀌면 씨앗 11 이 더는 안 잡힐 수 있다. 그래서 시험 첫 줄에서 「p > u」(잡힘)와 「p ≤ u」(빠져나감) 전제를 단언해, 깨질 때 까닭이 sim 표류임을 바로 보이게 한다. 앞선 예는 `tests/realm/field-capture.test.ts:48` 의 `assert.equal(BASE.grade, 'rout')` 전제 단언이다.
- **ADR 0001 로 고칠 기존 시험:** `tests/realm/field-capture.test.ts:41-42`, `:97-130` (계절 인자 → `FieldMission.season`) · `tests/field/relief-outcome.test.ts:89` · 붙박이 `tests/realm/fixtures/field-capture-mission.json` (맨 위 `season` 칸 더하기, §1-5).
- **건드리지 않아도 되는 것:** `tests/realm/battle-golden.test.ts`(해시 굽기 `BAKE=1` 불필요, §1-2) · `tests/realm/oldsave.test.ts` · `tests/field/determinism.test.ts`.

### 4-2. 고정값

| 칸 | 값 | 출처 |
|---|---|---|
| 지역 · 씨앗 · 나라 | `'jumong'` · `11`(잡힘) / `7`(빠져나감) · `'goguryeo'` | §3-5 `probe4.ts` |
| 계절 `r.season` | `0` (`startRegion` 처음) | `probe5.ts` 출력 `"season":0` |
| 우리 군대 자리 | `a-jm-us.at = 'jm-eomri'` | §3-3 |
| 적 행군 | `a-jm-buyeo.march = {from:'jm-buyeo-camp', to:'jm-eomri', edge:'j09', left:1, ambush:false, approach:'field', aim:'goguryeo'}` | §3-3, `jumong.ts:68` |
| 다른 명령 | `aiOrders(r)` 그대로 (두 번 부르지 않고 한 값을 `rehearse`·`advance` 에 같이) | 앞 연구 §2 |
| 판 열쇠 · 지키는 쪽 | `'jm-eomri:a-jm-buyeo'` · `defender 0` | `probe2.ts` |
| 장수 | 우리 `jm-oi` · 적 `jm-haedal` | `probe2.ts` |
| 쫓기 입력 | 15틱마다 무리 `0,2,4` 를 `OP_MOVE` 로 적장 `(u,v)` 에 | §3-4 |
| 씨앗 11 기대값 | 끝 `morale` · 우리 등급 `win` · p `0.400` (`front`) · u `0.310` · 입력 72줄 · 기록 1067자 · 끝 틱 355 · `hashField` `ad8d7966` · `taken [{side:'a', hero:'jm-haedal'}]` · 해달 `captive` | `probe5.ts` |
| 씨앗 7 기대값 | 끝 `morale` · `win` · p `0.400` · u `0.436` · 입력 75줄 · 1112자 · 틱 370 · `hashField` `4236638d` · `taken []` · 해달 `free` | `probe5.ts` |
| 토기 경우 | 씨앗 11 판에 `heroes['jm-haedal'].relics = ['duck']` | `field-capture.test.ts:142-144` |

해시값(`ad8d7966`·`4236638d`)은 전장 sim 이 바뀌면 바뀐다. 시험에는 굽지 말고 「산 고리 = 재생」 같음만 단언하기를 권한다.

## Open questions / gaps

- `tools/out/field-capture/E2E-RECIPE.md` 와 `harvest.ts` 를 못 찾았다(§2). 조리법이 브라우저 길(`field-main` 틀)을 탔는지, 이 문서의 쫓기 입력과 다른 순서였는지는 형의 기기(C: 는 SSD 금지로 안 봄)에만 있을 수 있다.
- ADR 0001 의 `FieldMission.season`(계절 번호)과 이미 있는 `FieldMission.weather.season`(`'autumn'` 같은 `FieldSeason`)이 이름으로 겹친다(§1-5). 칸 이름은 Spec 에서 정할 일이다.
- 자리를 고정한 엄리 판의 보고 줄이 `march.ambush:false` 인데도 `ambush:'caught'` 로 나오는 까닭을 따라가지 않았다(§3-3). 시험 기대값에는 영향이 없지만, mission 의 `ground.ambush` 가 밤 싸움(`night`)을 켠다(`src/realm/field-command.ts:65`).
- 쫓기 입력은 사람이 전장 창에서 둘 법한 입력의 한 꼴일 뿐이다. 전장 창의 산 고리 그대로(DOM·rAF 포함)는 헤드리스로 돌리지 않았다. 순수 `stepField` 고리만 같다고 봤다.
- 씨앗 11 이 앞으로 sim 조율 뒤에도 잡히는 판으로 남는다는 보장은 없다. 깨질 때 씨앗을 다시 고를지, 쫓기를 조일지는 Spec 에서 정할 일이다.
- 같은 계절 뒤 풀려남(앞 연구 §5-4)을 이 판에서 일으키는 길(같은 계절에 졸본 함락·화친)은 세워 보지 않았다.
