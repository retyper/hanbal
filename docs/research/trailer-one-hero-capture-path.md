# 한 사람 길 — 전장 적장 · 일기토 · 사로잡음 · 담판 · 등용 · 각성을 같은 장수(송비 · 해달)로 여는 길

Status: Research (input to 게임 흐름 순서의 스팀 예고편 콘티 v4 편집표 · 녹화 장면 정의, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.4

## Purpose

예고편 v4 의 척추 「한 사람」(송비 우선 · 해달 대안)을 마디마다 **어떤 녹화기 장면 · 어떤 개발 손잡이 · 어떤 판 저장**으로 열 수 있는지, 코드에서 확인한다. 물음 넷: (1) 실시간 전장 생포 길(본편 → 전장 틀 → 생포 연출)에서 적장을 송비로 바꿀 수 있나 · `foehero` 가 본편 틀 길에서도 먹나 (2) `duel.html` 이 `foe=songbi` · `foe=haedal` 을 받나 (3) 담판 → 등용(`joined-f`)과 각성(`awaken-b`)이 같은 장수로 이어지나 (4) 콜드 오픈 생포 숏을 진짜 판으로 여나, `__capScene` 으로 여나.

근거는 이 저장소의 코드(effort/ag-1ky.4 = f95aea45e 위) · `tools/trailer-rec.ts` · `docs/realm/TRAILER.md` · 노트 `/home/my/ag-notes/E2E-RECIPE.md` 와, 이 조사에서 직접 돌린 명령 출력뿐이다. 화면은 띄워 보지 않았다(§7).

## 1. 전장 틀에서 `foehero` 는 먹지 않는다 — 본편 틀 길은 적장 id 를 판에서 받는다

- `foehero` 는 `src/field-main.ts:145` `HERO_KEY_FOE = query.get('foehero') ?? 'bakdal'` 한 곳뿐이다. 이 값은 `newSetup()` 의 **MVP 갈래**(`src/field-main.ts:171-172`)와 평판 갈래(`:178-179`)에서만 적장 `hero.id` 에 들어간다.
- 본편 틀이면 `newSetup()` 은 맨 앞 `if (campaign) { … return missionSetup(campaign.mission) }`(`src/field-main.ts:158-162`)로 먼저 돌아간다 — `HERO_KEY_FOE` 를 쓰는 줄에 닿지 않는다.
- 게다가 틀 주소는 본편이 고정해서 만든다: `frame.src = new URL('field.html?mvp&campaign&lang='+lang(), …)`(`src/ui/realm/battlefield.ts:4483`). 녹화기가 인자를 덧붙일 자리가 없다.
- 본편 틀의 적장 id 는 판의 장수 id 그대로다: `campaignMission` 의 `hero:h ? {id:h.id, …}`(`src/realm/field-command.ts:39`) → 해달 판이면 `jm-haedal`, 송비 판이면 `jm-songbi`.

**결론 (1-a):** 「본편 → 전장 → 생포」 길에서 적장을 송비로 바꾸는 손잡이는 없다. 송비로 하려면 **송비가 실제로 적장으로 서는 판**을 찾아야 한다(§5).

### 1-b. 본편 틀 속 장수 띠 그림은 판 id 로 고른다 — 해달·송비 띠가 아니라 기본 띠로 그려질 것 (코드 읽기 · 화면 미확인)

- 전장 그림은 장수 띠를 `heroStrip(art, e.id, heroPick)` 로 고른다(`src/field/view.ts:1021`). 고름: `?hero=` 가 있으면 그것 → 없으면 `gen-<장수 id>` → 그것도 없으면 `DEFAULT_HERO`(`src/field/viewArt.ts:210-214` · `DEFAULT_HERO = 'gen-ara'` `:20`).
- 띠 목록에는 `gen-haedal` · `gen-songbi` 는 있고 `gen-jm-…` · `gen-mh-…` 는 없다:
  - `grep -o '"gen-jm-[a-z]*"\|"gen-haedal"\|"gen-songbi"' public/realm/anim-px/manifest.json | sort -u` → `"gen-haedal"` `"gen-songbi"`
  - `grep -c '"gen-jm-\|"gen-mh-' public/realm/anim-px/manifest.json` → `0`
- 전장 쪽(`src/field/` · `src/field-main.ts` · `src/realm/field-command.ts`)에는 판 id → 띠 열쇠 바꿈(`GEN_OWN` · `generalSprite`)을 부르는 곳이 없다(`grep -rn "GEN_OWN\|generalSprite" src/field src/field-main.ts src/realm/field-command.ts` → 출력 없음).
- 따라서 코드대로라면 본편 틀에서는 `jm-haedal` → `gen-jm-haedal` 없음 → **`gen-ara`(아라)** 로 그려진다. 우리 장수(`jm-oi` 등)도 같다. `?hero=` 는 양쪽 장수 모두에 같이 먹는 인자라(`src/field/view.ts:1021` · `src/field-main.ts:108`) 적장만 바꿀 수 없다.
- E2E 노트가 확인한 것은 끝 상자 글과 복귀 뒤 카드(「Captured · Haedal」 · `/home/my/ag-notes/E2E-RECIPE.md:19`)이고, 전장 속 띠 그림이 해달이었다는 말은 없다. `docs/realm/TRAILER.md:177` 도 「실시간 전장 속 적 대장은 송비가 아니다(전장 시험판의 정해진 장수)」를 남은 흠으로 적었다(그건 시험판 이야기 · v2.1 에서 `foehero=songbi` 로 고침 `:185`).
- **뜻:** 진짜 판 생포 컷을 쓰면, 전장 마디의 적장은 화면에서 송비·해달로 안 보일 수 있다. 고치려면 전장 그림이 판 id 를 띠 열쇠로 바꾸는 한 줄이 필요하다(`GEN_OWN[id]` — `src/realm/data/art.ts:513-515` 에 `'jm-haedal': 'haedal'` · `'jm-songbi': 'songbi'` 가 있다). 이것은 게임 화면 고침이라 이 조사 범위 밖이다.

## 2. `duel.html` 은 `foe=songbi` · `foe=haedal` 을 받는다 (이름 글은 빠진다)

- `src/duel-main.ts:27` `const foeKey = params.get('foe') ?? 'haebi'` → `side(foeKey, …)` (`:28`). 값 검사 없이 띠 열쇠로 쓴다.
- 띠 그림: `strip(cfg.foe.sprite)` 가 `realm/anim-px/gen-<열쇠>.png` 또는 `realm/duel/sprites/gen-<열쇠>.png` 를 부른다(`src/duel/view.ts:118-121`). 파일은 모두 있다: `ls public/realm/anim-px/gen-{songbi,haedal}.png public/realm/anim2/gen-{songbi,haedal}.png public/realm/duel/sprites/gen-{songbi,haedal}.png` → 여섯 다 있음. `songbi` 는 `PX_DUEL` 에 들어 있어 도트 띠(anim-px)를 쓰고, `haedal` 은 들어 있지 않다(`grep -o "'haedal'\|'songbi'…" src/duel/view.ts` → `'songbi'` · `'aw1-songbi'` 만).
- 초상: `portraitOf(key)` 가 `GEN_OWN` → `HERO_BUST` 로 찾는다(`src/duel-main.ts:19-22`). 직접 돌린 값: `songbi [ 'jm-songbi', 'biryuna-ruler' ] → w-52-biryuna-songbi` · `haedal [ 'jm-haedal', 'buyeo-1' ] → w-67-buyeo-haedal` (node 로 `GEN_OWN`·`HERO_BUST` 를 읽어 찍음).
- **흠:** 이름 표 `NAMES`(`src/duel-main.ts:14-17`)에 `songbi` · `haedal` 이 없어 `NAMES[key] ?? key`(`:22`) → 화면 이름이 **소문자 열쇠 「songbi」/「haedal」** 로 나온다. 예고편에 쓰려면 `NAMES` 에 영어 이름 한 칸(또는 `--name` 같은 인자)이 필요하다. 녹화기 `duel` 장면은 지금 `foe=haebi` 로 고정(`tools/trailer-rec.ts:308`) — 새 장면(예: `duel-f`)은 url 만 `foe=songbi` 로 바꾸면 같은 봇 setup 을 그대로 쓴다.

## 3. 담판 → 등용 · 각성이 같은 장수로 이어지는가

### 3-a. 송비
- `joined-f`: `save: 'woo0'` · `REGION=jumong NATION=goguryeo` · `patch: captiveIs('jm-songbi', 'biryuna')` (`tools/trailer-rec.ts:368-375`). `captiveIs` 는 woo0 판의 옥 자리를 송비에게 넘기고 송비 나라를 `biryuna` 로 되돌린다(`tools/trailer-rec.ts:232-241`). 담판 세 마디 → 손 → 확인 → 다음 달 → 등용 연출. **송비로 이어진다.**
- `awaken-b`: `save: 'none@2'` 주몽 판 고구려 → `__ascend('jm-songbi')`(`tools/trailer-rec.ts:357-360`). `ascendShow` 는 **우리 나라 장수만** 연출한다(`r.heroes[x.hero]?.faction === me()` · `src/ui/realm/app.ts:1653`). 이 조사에서 같은 판을 만들어 본 결과 송비는 이미 우리 장수다:
  `ADV=2 REGION=jumong NATION=goguryeo node --experimental-strip-types tools/phone-save.ts /tmp/none2.json none` →
  `jm-songbi {"f":"goguryeo","s":"free","at":"jm-jolbon-cap"}` · `jm-haedal {"f":"buyeo","s":"free","at":null}` · `player goguryeo`.
  그래서 `awaken-b` 는 송비로 돈다(TRAILER.md v2.1 에서 실제로 다시 찍음 `docs/realm/TRAILER.md:9`).
- 단, 세 장면은 **서로 다른 판 저장**이다(woo0 고친 판 · none@2). 「같은 판에서 이어진 한 사람」이 아니라 같은 장수를 세 판에서 따로 연 것이다. 편집으로 잇는 것은 문제없다(화면에 판 날짜·나라가 크게 안 나오는 한).

### 3-b. 해달
- 담판·등용: `captiveIs('jm-haedal', 'buyeo')` 로 `joined-f` 를 복제하면 된다(같은 함수가 아무 id 나 받는다 `tools/trailer-rec.ts:232`). 또는 E2E 여장수 판(`e2e-save-w0.json`)에서 해달을 진짜로 잡은 뒤 그 판을 이어서 담판 — 이 경우 사로잡음 → 담판 → 등용이 **한 판**으로 이어진다(노트 `/home/my/ag-notes/E2E-RECIPE.md:16-24`).
- 각성: `none@2` 판에서 해달은 `buyeo` 장수라(위 출력) `__ascend('jm-haedal')` 은 `ascendShow` 의 우리 장수 거름에 걸려 **아무것도 안 띄운다**. 해달 각성을 찍으려면 판을 고쳐 해달을 `goguryeo` 로 옮기는 patch 가 필요하다. 그러나 TRAILER.md 는 「15세 선: 해달 각성 컷은 가슴 노출이 커서 뺐다(찍어만 둠: `v3clips/haedal`)」(`docs/realm/TRAILER.md:42`) — 해달 길은 각성 마디를 다른 장수(`awaken` 쇠비 또는 `awaken-b` 송비)로 대신하거나 뺀다(bead 의 정해진 것과 같음).

## 4. 콜드 오픈 생포 숏 — 두 길

### 4-a. `__capScene` 개발 손잡이 (지금 바로 된다)
- `src/ui/realm/app.ts:1628-1639` (`import.meta.env.DEV` 안): `__capScene('사로잡힌 장수 id', '사로잡은 우리 장수 id', '고을 id')`. 둘째 칸이 장수가 아니면 예전 꼴(우리 군주가 잡음 · 둘째 칸을 고을로). 12-01 부터 카드 앞에 `capturePre(capCast(…))` → `playCaptureFx`(오랏줄 세 번 → 「탁」)를 먼저 튼다(`:1638` · `capturePre` `:7399-7407`).
- 장수 그림은 판 id → `generalSprite` → 띠(`capCast` `:7393-7397`)라 **송비·해달의 실제 띠**로 그려진다(§1-b 와 달리).
- 지금 `capture-f` 장면은 `__capScene(window.__who ?? 'jm-songbi', 'jm-biryu-cap')`(`tools/trailer-rec.ts:385`) — 둘째 칸이 고을이라 잡는 쪽이 **우리 군주**(주몽 판 고구려 → 군주)다. 「우리 장수 손의 밧줄」(TRAILER.md v3 `:26`)로 하려면 둘째 칸에 우리 장수 id(예: `jm-oi`)를 넣고 셋째 칸에 `jm-biryu-cap` 을 준다. 판 none@2 에서 송비는 우리 장수지만(§3-a 출력) `__capScene` 은 나라를 보지 않으므로 그림은 그대로 나온다.
- 해달: `window.__who = 'jm-haedal'` (녹화기 `--who jm-haedal` · `tools/trailer-rec.ts:485`) 만으로 같은 장면이 해달로 돈다.
- 조건: `playCaptureFx` 는 탭이 `visible` 이 아니거나 움직임 줄이기면 건너뛰고 카드만 띄운다(`capturePre` `src/ui/realm/app.ts:7401`). 헤드리스 녹화는 그동안 연출이 찍혔으니(TRAILER.md v2.1) 통과하는 것으로 보이나, 윈도우 창 녹화에서는 창이 앞에 있어야 한다.

### 4-b. 진짜 판 (E2E 차림표)
- 노트의 해달 판: 주몽 판 씨앗 1 · 29계절째 · 동부여가 엄리 나루를 침 · 적장 해달 · 굴림 0.046 · 헤드리스 영어판에서 실제로 잡힘(`/home/my/ag-notes/E2E-RECIPE.md:16-24`). 굴림은 `roll(m.seed, season, \`${m.key}:fieldcap\`) < fieldCaptureOdds(…).p`(`src/realm/field-command.ts:127`)라 같은 판·같은 기록이면 같은 결과다.
- 복귀 뒤 순서: 사신 요청 카드(비류 · 「Become vassal」)가 먼저 뜨고, 넘기면 생포 연출 → Captured 카드(`/home/my/ag-notes/E2E-RECIPE.md:24`). 녹화기 장면은 `ls: { 'hanbal.realm.v2': … }` + `cont: true` + `perFrame` 누름으로 넣으라는 지시가 노트에 있다(`:56-61`). 지금 `trailer-rec.ts` 에는 이 장면이 없다(`grep -n "e2e\|fieldcap" tools/trailer-rec.ts` → 출력 없음).
- 단점: (i) 생포 연출에 닿기까지 전장 약 78초 판 시간 + 달 보고 · 사신 카드가 앞에 끼어든다 (ii) 판 저장·도구(`tools/out/field-capture/*`)는 gitignore 밖이라 이 저장소에 없다(`git check-ignore -v tools/out/field-capture/e2e-find.ts` → `.gitignore:6:tools/out/`) — 윈도우 쪽에만 있다 (iii) §1-b 대로 전장 속 띠는 아라일 수 있다.
- **권고:** 콜드 오픈 2~3초(오랏줄이 감겨 조이는 숏)는 **`__capScene` 으로 연다.** 같은 `playCaptureFx` 를 부르므로 그림은 진짜 판과 같고(`capturePre` 하나를 두 길이 같이 씀 · `src/ui/realm/app.ts:1638` · `:7402`), 첫 칸부터 바로 시작한다. 진짜 판 길은 「전장 → 끝 상자 확률 60% → 복귀 → 생포」를 증명 컷(긴 판 · 60~90초판)으로 쓸 때 쓴다.

## 5. 송비가 실제로 사로잡히는 판을 찾는 법 (윈도우 Errand 가 시도할 것)

판 데이터: 송비는 비류국 장수 · 비류국 군 `a-jm-biryu` 의 장수 · 진영은 비류 도읍(`src/realm/data/regions/jumong.ts:108` · `:125`). 비류 도읍은 `capital` · `['palisade','high']`(`:46`) · 졸본과 `ford` 로 잇는다(`:65`). 비류국 성향 `cautious`(`:81`) — 동부여(`greedy` `:82`)보다 먼저 치러 올 가능성이 낮다(성향 효과의 크기는 확인 안 함).

시도 차례:
1. **E2E 찾기 도구를 적장 id 로 거른다.** 노트의 `e2e-find.ts --regions jumong --games 1 --seasons 30 --maxroll 0.35 --look w --tag w`(`/home/my/ag-notes/E2E-RECIPE.md:17`)에서 `--look w`(여장수)를 송비로 좁히는 거름(적장 id = `jm-songbi`)을 더하고, `--games` · `--seasons` 를 늘린다. 도구 소스는 윈도우 `tools/out/field-capture/` 에만 있어 이 조사에서는 인자를 읽지 못했다.
2. **우리가 쳐들어가는 판도 본다.** `campaignMission` 은 우리가 치는 쪽이어도 전장을 연다(`if ((!a.player && !d.player) || ground.water) return` · `src/realm/field-command.ts:29`). 비류 도읍을 고구려가 치면 송비가 지키는 장수로 설 수 있다. 도읍 땅(`palisade`)은 `mapFor` 의 성 갈래로 전장이 선다(`src/field/map.ts:224-230`). 굴림은 우리가 쳐도 같은 `fieldcap` 굴림이다(`src/realm/field-command.ts:125-127`) — 잡히는 것은 늘 편 1 적장(`fieldCaptureOdds` 머리말).
3. **굴림이 낮은 계절을 고른다.** 붙음 + 쓰러짐이면 확률은 `fate(grade, 0.2 + …).capture`(상한 `captureMax 0.9` · `src/tune/params.ts:6464-6467`). E2E 해달 판은 60% 에서 굴림 0.046 이었다. `--maxroll 0.35` 같은 문턱을 그대로 쓴다.
4. **송비가 이미 우리 장수인 판은 피한다.** phone-save 의 none@2 주몽 판에서는 송비가 처음부터 고구려 장수다(§3-a 출력) — 그런 판에서는 송비가 적장으로 설 수 없다. 찾기 판은 비류국에 송비가 남은 씨앗이어야 한다.
5. 못 찾으면 해달 판(이미 확인된 `e2e-save-w0.json`)으로 간다.

## 6. 마디별 여는 길 (요지)

| 마디 | 송비 길 | 해달 길 |
|---|---|---|
| 콜드 오픈 생포(capturefx) | `capture-f` 고침: `__capScene('jm-songbi', 'jm-oi', 'jm-biryu-cap')` (우리 장수가 잡는 꼴) · §4-a | 같은 장면 `--who jm-haedal` (+ 둘째·셋째 칸 같은 식) |
| 전장 적장 | 시험판: `field-cav2`/`field-cmd`(`field.html?mvp…&foehero=songbi` · `tools/trailer-rec.ts:389-399`) — 판은 시험판 판 · 띠는 송비. 본편 틀: §5 로 판을 찾아야 하고, 띠는 §1-b 대로 아라일 수 있음 | 시험판: 새 장면 = `field-cav2` 의 url 만 `foehero=haedal`. 본편 틀: 새 장면(E2E w0 판 · `ls` + `cont` · 손놀림 기록 · `/home/my/ag-notes/E2E-RECIPE.md:20-22,56-61`) — 띠 문제 같음 |
| 일기토 | 새 장면 `duel-f` = `duel` 의 url `foe=songbi` · 이름 글 「songbi」 흠(§2) | `foe=haedal` · 같은 흠 |
| 사로잡음 카드(쇠창살) | `capture-f` 의 카드 꼬리(같은 장면) / `jail-f` | 같은 장면 `--who` / `captiveIs('jm-haedal','buyeo')` 판 |
| 담판 → 등용 | `joined-f` 그대로 | 새 장면 = `joined-f` 의 patch 만 `captiveIs('jm-haedal','buyeo')`, 또는 E2E w0 판에서 잡은 뒤 이어서 |
| 각성 | `awaken-b` 그대로 | 15세 선으로 뺌 → `awaken`(쇠비) 또는 `awaken-b`(송비)로 대신 · 찍으려면 none@2 판에서 해달을 고구려로 옮기는 patch 필요(§3-b) |

## 7. 이 조사가 하지 않은 것

- 화면을 띄우거나 녹화하지 않았다. §1-b(본편 틀 속 적장 띠가 아라로 그려짐)는 코드 읽기에서 나온 결론이다.
- `tools/out/field-capture/*` (e2e-find · e2e-run · 판 저장 · 기록)는 이 저장소에 없어 읽지 못했다.
- `phone-save.ts` 가 왜 none 판에서 송비를 고구려 장수로 두는지는 따라가지 않았다(출력만 확인).

## Open questions / gaps

- 본편 전장 틀에서 적장 띠가 정말 `gen-ara` 로 그려지는가 — 헤드리스 시트 한 장(E2E w0 판 · 적장 곁 줌)으로 확인할 것. 그렇다면 전장 그림이 판 id 를 `GEN_OWN` 으로 띠 열쇠로 바꾸는 고침이 먼저다(게임 화면 고침 · 별도 bead).
- `e2e-find.ts` 가 적장 id 로 거르는 인자를 이미 갖고 있는가(윈도우 쪽 소스) — 없으면 Errand 전에 더해야 한다.
- 주몽 판 씨앗들 가운데 송비가 비류국에 남아 적장으로 서는 씨앗이 있는가 · 비류국(`cautious`)이 고구려를 치는 계절이 30계절 안에 오는가 · 우리가 비류 도읍을 치는 길이 Errand 손놀림으로 되는가 — 찾기 도구를 돌려 봐야 안다.
- `duel.html` 이름 글(`NAMES`)에 송비·해달 영어 이름을 더할지, 인자로 받을지 — 편집표 결정.
- `__capScene` 을 「우리 장수 + 고을」 셋 칸으로 부를 때 우리 장수 띠가 오이(`jm-oi`)여도 되는가 — 편집표(누가 잡는 손인가) 결정.
- 윈도우 창 녹화에서 `capturePre` 의 `visibilityState` 조건이 늘 visible 로 잡히는가.
