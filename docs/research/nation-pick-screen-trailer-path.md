# 나라 고르기 화면을 예고편 녹화기로 여는 길

Status: Research (input to 스팀 예고편 콘티 v4 — 편집표 · 녹화 장면 정의, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.2

## Purpose

콘티 첫 마디 「78국 중 내 나라 고르기」를 찍을 수 있는지 알아본다. 물음은 셋이다. 본편에 78국 가운데 내 나라를 고르는 화면이 있는가? 영어(`--lang en`)로 나오는가? `tools/trailer-rec.ts` 에 있는 장면으로 열리는가, 아니면 새 장면 정의가 필요한가?
이 문서는 **코드를 읽고 헤드리스 node 로 데이터를 센 것만** 적는다. WSL 에서는 녹화기를 돌리지 못한다(크롬·ffmpeg 경로가 윈도우 경로다 — `tools/trailer-rec.ts:31`, `:34`). 그래서 화면을 눈으로 본 것은 하나도 없다.

## 1. 화면 이름 — 「나라 고르기」는 `front.choose`(nationsHtml)이고, 78국 화면은 아니다

- 나라 고르기 화면은 `nationsHtml` 이다(`src/ui/realm/front.ts:292-307`). 바깥 칸이 `<div class="front choose">`, 머리글이 `fr.whichNation`, 나라마다 `button.ncard.pick[data-act="fr-nation"][data-id]` 카드 하나다. 카드에는 군주 얼굴, 문장, 이름, 자리(place), 어려움 꼬리표, 휘장, 소개(blurb), 막대 넷(군세·곡식·민병·지형 — `barsHtml`, `front.ts:309-316`)이 들어간다.
- 카드를 누르면 「자세히」 화면 `detailHtml` 이 열린다(`front.ts:318-328`). 이 화면의 `[data-act="fr-start"]` 를 누르면 판이 시작된다.
- 화면 상태 흐름(`src/ui/realm/app.ts`):
  - `fr-new` → `{ kind: 'boards' }` (`app.ts:8770`)
  - `fr-board` (`data-v` = 판 id) → `{ kind: 'nations', region }` (`app.ts:8773-8774`)
  - `fr-nation` → `{ kind: 'detail' }` (`app.ts:8780`)
  - `fr-start` → `startWithBring` (`app.ts:8781`)
  - 그리는 곳은 `app.ts:7118-7120`.
- **한 화면에 78국이 다 나오는 곳은 없다.** 나라 목록은 판마다 `nationsOf(region)` 가 준다(`app.ts:673-675`). 가장 큰 판(`world`, 「삼한과 북녘」)의 목록은 `WORLD_NATIONS = [...SOUTH_NATIONS, ...NEW]` 다(`src/realm/data/nations-world.ts:108`). 헤드리스로 세어 보니 판마다 고를 수 있는 나라 수는 이렇다:
  `mini 6 · yeongnam 21 · south 36 · world 52`
  (`node --experimental-strip-types` 로 각 `*_NATIONS.length` 를 찍은 값 · §3 표와 같은 실행).
- 「78」은 오프닝의 빛 개수다. `LIGHTS_TOTAL = 78` 은 「깃발(도읍이 전하는 나라) + 화톳불(도읍이 전하지 않는 나라)」이다(`src/ui/realm/opening-score.ts:467-468`). 바로 아래 주석에 「삼한과 북녘 판의 52국만 도읍이 있다」고 적혀 있다(`opening-score.ts:470`). 근거 사료는 「마한 54 + 진한 12 + 변한 12 = 78」(`docs/realm/WORLD.md:19`)이다.
- 판 위에 실제로 서는 나라 수는 고를 수 있는 수보다 적다. `world` 판은 `keepRivals(startWorld(..), P.realm.worldRivals)` 로 시작하고(`src/realm/data/regions/index.ts:97`), `worldRivals` 는 9 다(`src/tune/params.ts:6380`). 그래서 판에는 우리까지 10국이 선다(`boardNations`, `front.ts:155-158`).
- 결론: 「78국 중 고르기」를 그대로 보여 주는 화면은 없다. 가장 가까운 것은 **`world` 판의 나라 고르기(52장 카드 목록, 세로로 굴림)**다. 「일흔여덟」이라는 그림은 지금 `op-map` 장면(오프닝 깃발)만 준다(`tools/trailer-rec.ts:273-276`, `docs/realm/TRAILER.md:76`).

## 2. 여는 길 — 있는 장면으로는 안 열린다

- `SCENES` 에는 나라 고르기를 여는 장면이 없다(`tools/trailer-rec.ts:271-438`). 비슷한 장면도 다르다:
  - `nation` 은 판을 불러온 뒤 지도에서 고을을 누르는 장면이다(`trailer-rec.ts:403-413`, `save: 'none@2'`, `cont: true`).
  - `op-map` 은 오프닝이다.
- 주소 손잡이도 없다. `realm.html` 이 `location.search` 에서 읽는 것은 `credits`(`src/realm-main.ts:457`), `silent`(`app.ts:299`), `lang`, `start`, `touch`(`startgate.ts:61-86`)뿐이다. 판이나 화면을 고르는 주소는 없다. 개발 손잡이(`__op2`, `__ascend`, `__capScene` 따위)에도 `front` 를 바꾸는 것은 없다(trailer-rec 이 쓰는 손잡이 목록은 `trailer-rec.ts:274`, `:304`, `:385`).
- 그래서 클릭으로 들어가야 한다. 녹화기의 공통 순서가 이미 이 길을 받쳐 준다:
  1. 임시 프로필에서 `realm.html?lang=en` 을 연다. `hanbal.realm.v2` 를 지운다(`trailer-rec.ts:473-475`). 그 뒤 `sc.ls` 의 저장 칸을 넣는다(`:477`). 마지막으로 장면 주소를 연다(`:478`).
  2. 판 저장이 없으면 첫 화면은 `front = { kind: 'title' }` 이다(`app.ts:871`). `titleHtml` 에는 늘 `[data-act="fr-new"]` 가 있다(`front.ts:222-223`).
  3. 시작 화면 「아무 키나」는 헤드리스에서 저절로 건너뛴다(`startgate.ts:55`, `:65`).
  4. `realm.html` 장면이면 스플래시가 걷히기를 기다린다(`trailer-rec.ts:480`, `SPLASH` 는 `:269`).
- **판 잠금이 걸린다.** 판 고르기는 `unlockedBoards(...)` 로 열린 판만 `data-act="fr-board"` 로 그린다. 잠긴 판은 `fr-locked` 가 되고 아무 일도 하지 않는다(`front.ts:278`, `app.ts:8776`). 새 프로필에서는 `unlockedFrom([], false, null)` 이 `tutorial` 하나만 연다(`src/ui/realm/unlock.ts:57-66`). 그래서 `world` 를 열려면 저장 칸 `hanbal.realm.unlock` 에 앞 판들을 이긴 기록을 넣어야 한다. 키는 `unlock.ts:13`, 모양 `{ won: RegionId[], tutorial?: 'done' }` 은 `unlock.ts:15-22, 24-37` 에 있다. 판 차례는 `['tutorial','byeonhan-mini','yeongnam','south','world']` 다(`unlock.ts:12`). 장면의 `ls` 칸이 바로 이런 저장 칸을 넣는 자리다(`trailer-rec.ts:181-182`, `:477`).
- 체험판(`VITE_DEMO=1`)에서는 `tutorial`·`mahan` 만 열린다(`src/realm/edition.ts:7-11`, `unlock.ts:50`). 녹화기는 개발 서버(5174)를 쓰므로 체험판이 아니다(`trailer-rec.ts:13`). 다만 예고편을 체험판 기준으로 맞춰야 한다면 `world` 장면은 체험판에 없는 화면이 된다.

## 3. 영어로 남는 한글

`?lang=en` 일 때 나라 고르기 카드 글을 헤드리스로 세었다(`globalThis.location = { search: '?lang=en' }` 를 두고 각 `*_NATIONS` 를 불러 `place`·`blurb` 에 한글이 있는 나라를 셈):

| 판 | 나라 | place/blurb 에 한글이 남는 나라 |
|---|---|---|
| mini (`byeonhan-mini`) | 6 | 0 |
| yeongnam | 21 | 21 |
| south | 36 | 34 |
| world | 52 | 50 |

- 까닭: 영어 글은 `localized(n, 'nat.<판>.<id>', ['place','blurb','source'])` 로만 붙고, 표에 없으면 한국어가 그대로 나간다(`src/i18n/content.ts:10-24`). 영어 표 `content-en.ts` 에 나라 글이 있는 것은 mini 6국과 south 의 `baekje`·`michuhol` 둘뿐이다(`src/i18n/content-en.ts:63-68`, `:77-`). `grep -c "'nat\.world\."` 와 `grep -c "'nat\.yeongnam\."` 는 둘 다 `0` 이다. `nations-world.ts` 의 `NEW` 16국은 `localized` 를 아예 거치지 않는다(`nations-world.ts:9`, `:108`).
- 나라 **이름**은 로마자로 나온다. `nationsHtml` 은 `k.esc(n.name)` 으로 이름을 넣는다(`front.ts:303`). app 의 `esc` 는 `nm(s)` 로 익힌 이름을 로마자로 바꾼다(`app.ts:561-562`). 모든 판의 나라 이름은 `learnNames` 로 익혀 둔다(`app.ts:678-679`, `src/i18n/roman.ts:92-98`).
- 화면 틀 글은 영어 키가 있다: `fr.whichNation` = `"{title}": Choose a nation`, `fr.backStories`, `fr.barArmy/Grain/Militia/Terrain`, `fr.hardTag`, `fr.crests`, `fr.otherNation`(`src/i18n/en.ts:1207-1216`), `detail.start`(`en.ts:107`), `boards.title`(`en.ts:104`), `board.world.*`(`en.ts:2700-`).
- 결론: 영어로 찍으면 `world`·`south`·`yeongnam` 판의 카드 소개 글은 거의 다 한글로 나온다. 영어 카드로 찍히는 판은 mini(`byeonhan-mini`, 「쇠의 바다」, 6국) 하나다. 「자세히」 화면의 `customsHtml`(`front.ts:323`)과 `source` 줄도 같은 길(`localized`)을 거치므로 같은 판에서 한글이 남는다(`source` 는 같은 `localized` 칸 목록에 들어 있다 — `nations-south.ts:102`, `nations.ts:80`). `customsHtml` 의 영어 여부는 열어 보지 않았다(§Open questions).

## 4. 새 장면 정의 초안 (요지)

있는 장면으로는 안 되므로 `SCENES` 에 새 항목이 필요하다. **개발 손잡이는 새로 만들지 않아도 된다** — 저장 칸 넣기와 클릭만으로 연다. 아래는 이 문서의 결과를 옮긴 초안이며, 돌려 본 적은 없다.

```ts
{
  name: 'choose', note: 'v4 첫 마디 — 나라 고르기(front.choose) · 판 잠금은 hanbal.realm.unlock 으로 풀고 첫 화면 → 새 판 → 판 → 나라 카드',
  url: '/realm.html',
  ls: { 'hanbal.realm.unlock': JSON.stringify({ won: ['tutorial', 'byeonhan-mini', 'yeongnam', 'south'], tutorial: 'done' }) },
  setup: `await clk('[data-act="fr-new"]', 900); await clk('[data-act="fr-board"][data-v="' + (window.__board ?? 'world') + '"]', 900); await until(() => q('.front.choose .ncard'))`,
  // perFrame 로 .ncards 를 천천히 굴리거나(scrollTop), 커서(CURSOR)를 한 카드로 옮겨 누르면 fr-nation → 자세히 화면
  sec: 6,
}
```

- 판을 `--board` 같은 선택지로 바꾸려면 `trailer-rec.ts:485` 의 `window.__*` 넘김 목록에 `board` 를 더해야 한다(지금은 `seek, who, seed, zoomAt, sparDuelOn` 뿐).
- 영어 화면을 깨끗하게 찍으려면 판을 `byeonhan-mini` 로 둔다(§3). 이 경우 카드는 6장이고 「78국」 느낌은 나지 않는다. 「일흔여덟」은 앞 컷 `op-map` 이 맡게 된다(`TRAILER.md:76`, `:128`, `:162`).
- 판 저장을 넣지 않으므로 `cont` 는 필요 없다. `firstTime` 이면 첫 화면에 `fr-tutorial` 도 함께 뜨지만(`front.ts:222`), 선택자는 `fr-new` 를 직접 집는다.
- 커서 연출은 `nation` 장면의 `perFrame` 꼴을 그대로 빌릴 수 있다. 요소 가운데로 커서를 옮기고 `click()` 하는 방식이다(`trailer-rec.ts:408-411`).

## Open questions / gaps

- **눈으로 본 적 없음.** WSL 에서는 녹화기·크롬을 돌리지 못해 위 장면 초안을 한 번도 돌리지 않았다. 다음은 화면을 봐야 안다: 52장 카드 목록이 1920×1080 에서 어떻게 보이는지, 카드 그림(군주 얼굴 `nationFace`, `app.ts:694-698`)이 52국 모두에 있는지, 굴림 막대가 숨는지.
- `customsHtml`(자세히 화면의 풍습 줄, `front.ts:323`)이 영어로 나오는지는 열어 보지 않았다.
- 콘티의 「78국 중 고르기」를 어떻게 풀지는 사람이 정할 일이다. 셋 중 하나다: (a) `world` 52장을 한글이 섞인 채로, (b) `byeonhan-mini` 6장을 영어로, (c) `op-map` 깃발 컷 뒤에 (b)를 잇기. 코드는 「78국 가운데 고르는」 화면을 주지 않는다.
- `world`·`south`·`yeongnam` 나라 글의 영어(`nat.world.*` 따위)를 채울지는 이 조사의 범위 밖이다.
