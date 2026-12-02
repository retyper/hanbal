# 찍기 전에 게임에서 고칠 것 — 콘티 화면마다 영어 UI 에 남은 한글과 흠

Status: Research (input to 게임 흐름 순서의 스팀 예고편 콘티 v4 편집표 · 녹화 장면 정의, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.6

## Purpose

Spec 콘티가 숏마다 「고친 뒤 찍음」 표시를 달 수 있게, 콘티에 쓸 화면마다 **영어 UI 에서 남는 한글과 흠**을 적는다. 각 흠마다 고칠 곳(파일)과, 이미 있는 Signal·Chart 가 맡는지 새 Signal 이 필요한지를 적는다. 게임 수정 자체는 이 Chart 밖이다.

근거는 이 저장소의 코드(effort/ag-1ky.6 = 370bc8251) · `git show` 출력 · `docs/realm/TRAILER.md` · `docs/realm/I18N.md` · 채점 노트 `/home/my/ag-notes/TRAILER-BENCHMARK-20261201.md` · 같은 Chart 의 다른 조사 둘(`docs/research/nation-pick-screen-trailer-path.md` · `docs/research/trailer-one-hero-capture-path.md`) · `bd show`/`bd search` 출력이다. **화면은 띄워 보지 않았고 헤드리스 프로브도 다시 돌리지 않았다**(§9).

## 1. 먼저: 「알려진 흠」 대부분은 12-01 저녁 커밋에서 이미 고쳐졌다

- 커밋 `45d8be72f`(2026-12-01 18:07) 제목: 「… 예고편에 찍히는 화면 영어(열전 HUD·비기·보스·겨루기·사로잡음/등용 · 한글 138 → 9) · 전장 사기 숫자 겹침 고침」(`git show --stat 45d8be72f`).
- 그 커밋이 더한 `docs/realm/I18N.md` 「12-01 예고편 화면」 절의 결과 표: 영어 화면의 한글 DOM 마디 **134 → 9**(남은 9는 「회유 담판의 장수 대사 · woo-talk 은 이번 카드 밖」) · 캔버스로 그린 한글 **4 → 0**. 열전 105 → 0 · 겨루기 이름 2 → 0 · 싸움 끝 한 줄 1 → 0 · 등용 보고 18 → 0 · 목표 띠 1 → 0.
- 따라서 `docs/realm/TRAILER.md:16` · `:177` · `:195` · `:198` 과 채점 노트 ②-8(`TRAILER-BENCHMARK-20261201.md:26`)에 적힌 「Persuade him」 · 열전 HUD 「회피 Shift」·「구미호」·「알영/해비」 · 「Enemy morale -3」 겹침 · 싸움 결과 줄 「신지 큰돌이 사로잡히자 …」 는 **이 커밋 앞의 녹화(v2.1)에서 본 것**이다. 코드로 확인:
  - 「Persuade him」: 영어 표에서 대명사를 뺐다 — `src/i18n/en.ts:2027` `'cw.capHow': 'Persuade this captive to join our heroes. …'`. 카드는 `captureSceneHtml` 이 `tr('cw.capHow')` 로 그린다(`src/ui/realm/app.ts:7416` · `:7421`). `grep -rn "becomes our hero\|he becomes" src` → 출력 없음.
  - 사로잡음 카드 배경의 묶인 남자: 싸움터 그림을 넘기면 그걸 쓴다 — `src/ui/realm/app.ts:7412-7413`(주석 「사건 그림(event-capture)엔 묶인 남자가 … (12-01)」). 녹화 손잡이 `__capScene` 도 `battle/battle-<g>.jpg` 를 넘긴다(`:1636-1638`).
  - 싸움 끝 한 줄: 한국어 원문은 `src/realm/data/prose.ts:1393` 그대로이고, 영어 화면은 `src/i18n/story-en.ts` `endStoryL` 로 바꾼다(`docs/realm/I18N.md` 「길」 · 커밋 파일 목록에 `src/i18n/story-en.ts` +111).
  - 열전 HUD: `src/i18n/ko-raid.ts` · `en-raid.ts` · `raid-en.ts` · `raid.ts`(`rk` · `rmsg` · `pn`) 로 옮김(같은 절).
- **콘티에 주는 뜻:** 위 흠들은 「고친 뒤 찍음」이 아니라 **「이미 고침 — 다시 찍기만」**이다. 다만 v3 판(`TRAILER.md:41` 흠 검사)이 이 커밋 뒤에 찍혔는지는 확인 못 했다(§9).

## 2. 나라 고르기 (78국 중 내 나라)

- **흠:** 영어로 찍으면 `world`·`south`·`yeongnam` 판의 카드 소개 글(`place`·`blurb`)이 거의 다 한글. 영어로 다 나오는 판은 `byeonhan-mini` 6국뿐(`docs/research/nation-pick-screen-trailer-path.md` §3 · `:57`).
- **고칠 곳:** 각 `*_NATIONS` 의 영어 `place`·`blurb`(같은 문서 §3).
- **Signal:** 없음. 같은 문서 `:83` 이 (a) 한글 섞인 52장 / (b) mini 6장 / (c) 깃발 컷 + (b) 를 사람 결정으로 남겼다 — 콘티가 (b)·(c) 를 고르면 고칠 것 없이 찍는다. (a) 를 고르면 **새 Signal 필요**.

## 3. 지도 · 땅 넓히기

- `docs/realm/TRAILER.md:195` 「싸움 판·겨루기·지도는 영어로 나온다」. 이번에 지도 화면 글을 따로 세지 않았다.
- 목표 띠의 고을·나라 이름이 한글로 남던 것(「Hold 행인 도읍 · 북옥저 도읍」)은 `goalband.ts` 에서 이어 붙이기 전에 `rn()` 으로 고침(`docs/realm/I18N.md` 「길」 · 커밋 `45d8be72f` 의 `src/ui/realm/goalband.ts`).
- **판정:** 알려진 흠 없음 — 「그대로 찍음」. 확인은 §9.

## 4. 실시간 전장 · 「To the King!」 띠

- **기병 띠 글:** 영어 있음 — `src/i18n/en.ts:2324` `"war.cavalry.chargeCry": "To the King!"`. 띠 크기·잘림은 v2.1 에서 고침(`TRAILER.md:183`).
- **사기 숫자 겹침(「Enemy morale -3」 두 줄):** `src/field/viewHit.ts` 에서 고침(`docs/realm/I18N.md` 「겹친 사기 숫자」 절 · 커밋 `45d8be72f` 파일 목록).
- **남은 흠 A — 선택 상자·부대 깃발·명령 표지가 「캔버스로 대충 그린」 결:** Signal 「실시간 전장의 선택 표시·부대 깃발·명령 표지를 완성품 결로」(`bd show ag-kzq` → closed · 「specced: ag-9e7」 → `bd show ag-9e7` closed 「sliced: ag-p02」)가 맡는다. 지금 열린 일은 Epic 「실시간 전장의 고름 띠 · 부대 깃발 · 화살 띠 명령 표지」(`bd list` 의 `ag-p02` · open). **새 Signal 불필요 — 「고친 뒤 찍음」(그 Epic 이 닫힌 뒤).**
- **남은 흠 B — 본편 틀 길에서 장수 그림이 기본 띠(아라)로 그려질 것:** 본편 틀은 판 id(`jm-songbi` 등)로 띠를 찾고, `gen-jm-…` 띠가 없어 `DEFAULT_HERO = 'gen-ara'` 로 떨어진다(코드 읽기 · `docs/research/trailer-one-hero-capture-path.md` §1-b · `src/field/viewArt.ts:20` · `:210-214`). 혼자 연 `field.html?mvp&foehero=songbi` 길은 송비 띠로 나온다(`TRAILER.md:185`). **Signal 없음 — 본편 길로 찍을 거면 새 Signal 필요**(판 id → 띠 열쇠 바꿈 · 고칠 곳 `src/field/view.ts:1021` 근처 또는 `src/realm/field-command.ts:39`).
- **흠 C — 병사가 작음 · 편집 줌이 무름:** 그림 크기 문제(`TRAILER.md:177` · 채점 노트 ⑥ `:110`). 녹화 해상도로 푸는 것(`TRAILER.md:205` `--size 3840x2160`)이라 게임 고칠 것 아님.

## 5. 겨루기 (일기토)

- 판정 글은 `duel.*` 키, 이름은 영어 화면이면 `pn()` 로 로마자(`src/duel/view.ts:66` · `src/i18n/raid.ts:31-33`).
- **남은 흠:** `duel.html?foe=songbi`/`haedal` 이면 `NAMES` 표(`src/duel-main.ts:13-16`)에 그 열쇠가 없어 `NAMES[key] ?? key`(`:23`) → 이름이 **소문자 「songbi」/「haedal」**. `pn()` 는 한글일 때만 바꾸므로(`src/i18n/raid.ts:32`) 그대로 소문자로 나온다(`docs/research/trailer-one-hero-capture-path.md:38` 과 같은 결론).
- **고칠 곳:** `src/duel-main.ts:13-16` `NAMES` 에 `songbi: '송비'` · `haedal: '해달'` 두 줄. **Signal 없음 — 콘티가 일기토에 송비/해달을 쓰면 새 Signal(아주 작음).** 기존 열쇠(aryeong · haebi 등)로 찍으면 흠 없음.

## 6. 생포 연출 · 옥중 담판 · 등용

- **생포 연출(밧줄 세 번):** `src/ui/realm/capturefx.ts`(커밋 `45d8be72f` 에서 새로 · +519). 전장 위 표지·확률 글은 `f95aea45e`. 전장 화면 「안에서」 잡히는 연출은 Epic 「전장 위 사로잡기 연출과 같은 결과」(`bd show ag-dhj` · open)가 맡는다 — **새 Signal 불필요.**
- **사로잡음 카드:** §1 대로 him · 배경 고침. 남은 흠 없음.
- **남은 흠 D — 옥중 담판 대사 전부 한글:** 담판 대사는 `src/ui/realm/woo-lines.ts`(`wooOpenLine` `:829` · `wooKneelLine` `:853` …) 와 `src/realm/data/woo-talk/*.ts` 에서 온다(`app.ts:5116` `WOO_LINES`). `woo-lines.ts` 는 `tr`/`lang` 을 import 하지 않는다(`:18-25` import 목록) · 한글 줄 456(`LC_ALL=C.UTF-8 grep -cP "[\x{AC00}-\x{D7A3}]" src/ui/realm/woo-lines.ts` → `456`). `docs/realm/I18N.md` 결과 표의 남은 9 가 이것이다. **Signal 없음 → 새 Signal 필요**(담판 대사 영어판 — 양이 크다. 콘티가 담판을 2초 「벽이 무너지는 순간」만 쓰면(`TRAILER.md:206`) 글이 안 보이게 자르는 길도 있다).
- **남은 흠 E — 등용 카드의 장수 말 한 줄 한글:** 카드가 `HIRE_LINE[x.id] ?? HIRE_BY_TRAIT[…] ?? HIRE_PLAIN` 를 그대로 넣는다(`src/ui/realm/app.ts:7364` · 담판 끝 `hire` 도 같은 표 `:5116`). 표는 한국어만(`src/realm/data/hire-lines.ts:10` 부터 · 송비 `:25` 「제 화살은 빗나가지 않사옵니다…」) · `src/i18n` 에 `HIRE_LINE`/`hire-lines` 를 부르는 곳 없음(`grep -rn "HIRE_LINE\|hire-lines" src/i18n` → 출력 없음). 머리 글 「Recruited」 는 영어(`src/i18n/en.ts:2022`). v3 는 그 칸을 1.1초로 줄여 피했다(`TRAILER.md:41`). **새 Signal 필요**(최소: 콘티에 쓸 장수 한둘 · 송비 · 해달의 영어 한 줄 + 영어 화면에서 그 표를 고르는 길. 목소리 녹음과 맞물림 — `hire-lines.ts:4-5`).

## 7. 열전 (비기 · 대두목 · 구미호) · 각성 컷인

- **열전 HUD · 비기 이름 · 두목 이름 · 레벨업/상자 카드:** §1 대로 고침(105 → 0).
- **남은 흠 F(작음) — 열전 페이지 머리·첫 메뉴는 한글 그대로:** `src/raid-main.ts:142` 머리 「장수 열전 · 독립 모드」 · `:144` 메뉴(「능력을 고르고 …」 · 「이동 WASD·방향키 … 회피 Shift …」). I18N 프로브는 예고편 장면에서 열전 한글 0 을 쟀으므로(`docs/realm/I18N.md` 결과 표) 녹화 화면에는 안 잡히는 것으로 보인다 — 녹화 틀이 머리·메뉴를 찍지 않는 한 콘티에는 무관. **Signal 불필요(콘티 쪽에서 메뉴 화면을 쓰지 않으면).**
- **남은 흠 G — 각성 붓글씨 그림 「각성」:** 각성 연출이 `fx/awaken/word.png` 를 언어와 무관하게 넣는다(`src/ui/realm/app.ts:1690` · alt 만 `tr('wake.asc')` = 「Awaken」 `src/i18n/en.ts:1456`). 불꽃 칸도 같다(`app.ts:1616`). `public/realm/fx/awaken/` 의 word 그림은 `word.png` · `word-grit.png` 둘뿐(`ls public/realm/fx/awaken/ | grep -i word`) — 영어판 그림 없음. v3 는 그 앞에서 끊었다(`TRAILER.md:41`). **새 Signal 필요**(영어 붓글씨 그림 「Awaken」 한 장 + 영어 화면이면 그걸 고르는 한 줄 · 고칠 곳 `app.ts:1690` · `:1616`).
- **흠 H — 구미호 등장 영상 → 게임 화면 색 차이:** 등장 영상(어두운 남색 숲)과 게임 화면(밝은 베이지 들판)의 컷 차이(`TRAILER.md:11`). 게임 화면이 허연 까닭은 거대 두목 판의 안개 연출(`TRAILER.md:141` · `src/raid/wide-view.ts` drawWideFog). **편집 쪽(`tools/trailer-cut.ts` 색 맞춤·전환) 일 — 게임 고칠 것 아님 · Signal 불필요.** 분신 첫 0.2초 반투명도 편집으로 자르는 일(`TRAILER.md:11`).

## 8. 끝 카드

- 끝 카드는 게임 화면이 아니라 편집 도구가 그린다(「Capture. Awaken. Unite.」 + 「Wishlist on Steam」 · `TRAILER.md:188`). 채점 노트의 흠은 「Wishlist on Steam」 글씨가 아주 작음(`TRAILER-BENCHMARK-20261201.md:28`) — v3 에서 「큰 끝 카드」 로 손봄(커밋 `95fb10681` 제목). **게임 고칠 것 없음.**

## 9. 화면 → 흠 → 고칠 곳 → Signal 한눈 표

| 화면 | 흠 | 고칠 곳 | Signal | 콘티 표시 |
|---|---|---|---|---|
| 나라 고르기 | world·south·yeongnam 카드 글 한글 | `*_NATIONS` place·blurb | 없음 · (a) 를 고르면 새로 | mini 판이면 그대로 찍음 |
| 지도 · 땅 넓히기 | 알려진 것 없음 | — | — | 그대로 찍음 |
| 실시간 전장 | 선택 상자·깃발·명령 표지 결 | `src/field/view*.ts` · `main*.ts` | Epic 「실시간 전장의 고름 띠 · 부대 깃발 · 화살 띠 명령 표지」 | 고친 뒤 찍음 |
| 실시간 전장(본편 길) | 장수 띠가 아라로 | `src/field/view.ts:1021` · `viewArt.ts:210-214` | 없음 → 본편 길로 찍으면 새로 | 시험판 길(`foehero`)이면 그대로 |
| To the King 띠 | 없음(영어 · 크기 고침) | — | — | 그대로 찍음 |
| 겨루기 | 송비·해달 이름이 소문자 열쇠 | `src/duel-main.ts:13-16` | 없음 → 새로(작음) | 송비/해달이면 고친 뒤 |
| 생포 연출 | 전장 안 연출은 아직 | `capturefx.ts` · 전장 | Epic 「전장 위 사로잡기 연출과 같은 결과」 | 전장 안이면 고친 뒤 |
| 사로잡음 카드 | (him · 배경 — 고침) | — | — | 다시 찍기만 |
| 옥중 담판 | 대사 전부 한글 | `woo-lines.ts` · `realm/data/woo-talk/` | 없음 → 새로(큼) | 고친 뒤, 또는 글 안 보이게 자름 |
| 등용 Recruited | 장수 말 한 줄 한글 | `hire-lines.ts` · `app.ts:7364` | 없음 → 새로 | 고친 뒤, 또는 짧게 |
| 열전 비기·대두목·구미호 | (HUD 한글 — 고침) · 머리·메뉴 한글(녹화 밖) | `raid-main.ts:142-144` | — | 다시 찍기만 |
| 구미호 등장 영상 → 게임 | 색 차이 · 분신 반투명 | `tools/trailer-cut.ts`(편집) | — | 편집으로 |
| 각성 컷인 | 붓글씨 「각성」 그림 | `app.ts:1690` · `:1616` · 새 그림 | 없음 → 새로 | 고친 뒤, 또는 그 앞에서 끊음 |
| 끝 카드 | (편집 도구 · 키움) | — | — | 그대로 |

## Open questions / gaps

- **다시 재지 않았다:** `docs/realm/I18N.md` 가 말하는 프로브(`tools/out/i18n/trailer-probe.ts`)는 이 worktree 에 없다(`ls tools/out/i18n/` → 「No such file or directory」 · 저장소 밖 산출물). 그래서 「134 → 9」 는 그 문서와 커밋 메시지를 인용한 것이지 이번에 잰 값이 아니다. 콘티 전에 그 프로브를 `--lang en` 으로 한 번 돌리면 §9 표를 숫자로 굳힐 수 있다.
- **v3 판이 `45d8be72f` 뒤에 찍혔는가:** `TRAILER.md:41` 의 v3 흠 검사는 등용 말 · 붓글씨만 한글로 남았다고 적어 고친 뒤로 보이지만, 녹화 시각과 커밋 시각을 맞춰 보지 않았다.
- **지도 · 땅 넓히기 화면의 영어:** `TRAILER.md:195` 한 줄 말고는 근거가 없다(이번에 세지 않음).
- **실시간 전장 본편 길의 장수 띠(흠 B):** 코드 읽기로만 낸 결론이고 화면은 안 봤다(같은 Chart 의 `trailer-one-hero-capture-path.md` §1-b 도 화면 미확인).
- **새 Signal 넷(담판 대사 · 등용 한 줄 · 각성 붓글씨 · 겨루기 이름)과 조건부 둘(나라 카드 글 · 본편 길 장수 띠)** 을 실제로 낼지는 콘티가 어느 숏을 쓰는지에 달렸다 — Spec 이 정한다. 이 조사는 Signal 을 내지 않았다.
- 소리 · 움직임 · 색은 판단하지 않았다(화면을 띄우지 않음).
