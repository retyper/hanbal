# 예고편 v4 마디별 초 배분과 영어 자막

Status: Decided (grilling · input to 게임 흐름 순서의 스팀 예고편 콘티 v4 Spec · docs/realm/TRAILER-V4.md, ag-1ky)
Date: 2026-12-01
Bead: ag-1ky.7 · 답한 사람: 윈도우 쪽 검수자(Claude 세션 · Chart Notes 대로 형 대신)

합격선(형 12-01): 이 영상 하나로 크라우드 펀딩 1억 원. 그래서 **화면 · 숫자 · 말은 모두 사실이어야 한다.**

## 1. 편집표 (합계 73초 · 목표 75±3)

| # | 마디 | 초 | 길이 | 화면 | 영어 자막 | 뒤에 찍기 |
|---|---|---|---|---|---|---|
| 0 | 콜드 오픈 생포 | 0~2.5 | 2.5 | 마디 5 와 **같은 판을 당겨 잡은 다른 구도**(적장과 밧줄이 화면을 채움). 같은 그림을 두 번 붙이지 않는다 | — | ag-dhj (전장 위 밧줄) |
| 1 | 나라 고르기 | 2.5~6.5 | 4 | **world 판(52장)** · 커서가 카드 위를 지나 한 장을 집고 깃발이 섬. 정지 화면 금지 · mini 6장 판은 안 씀 | Choose your kingdom. | 카드 소개 글 영어판(검수자가 Signal 올림) |
| 2 | 땅 넓히기 | 6.5~14.5 | 8 | 행군 한 번으로 이웃 고을 땅빛이 바뀜 3 → 나라 안에서 짓기나 병사 뽑기 손 한 번 2 → 여러 달 빨리감기 3 | Grow your realm. | — |
| 3 | 실시간 전장 | 14.5~35 | 20.5 | 넓은 화면에 양 진영(높낮이가 읽히는 맵) → 부대 고름(고름 띠·그림 깃발) · 진격 화살 → 활 사거리·화살비 → 맞붙음·흔들림·손실 숫자 → 위기 → 「To the King!」 기병 원군 → 적 무너짐. 수성 컷 1.5~2초는 **이 20.5초 안에서**(못 찍으면 다른 전장 숏으로 채움) | Command the field.(고름·진격 숏에만) | ag-4uy 1단계 · 전장 표지 부품(public/realm/field/marks) · 수성 컷은 ag-ypb |
| 4 | 일기토 | 35~39.5 | 4.5 | duel.html 겨루기 · 상대 = 그 한 사람 | — | 겨루기 이름 글 Signal |
| 5 | 사로잡기 | 39.5~43.5 | 4 | 넓게 시작해 당기는 온 장면(전장 위 밧줄 → Captured) | Defeat them. Capture them. | ag-dhj |
| 6 | 담판 → 등용 → 명단 | 43.5~49.5 | 6 | 담판 1.5초 이하 → 등용 카드의 움직임(글 판이 멈춰 보이면 안 됨) → **초상이 가득 찬 실제 화면 1.5초**(영웅전 도감이나 우리 장수 명단 · 초상이 많이 보이는 쪽) | Yesterday's enemy. Today's general. → 180+ heroes to recruit.(명단 숏) | 담판·등용 글 Signal · 도감/명단 영어 화면 |
| 7 | 각성 도전 | 49.5~67.5 | 18 | 열전 비기 컷인 4 → 대두목 한 박 1.5 → 구미호 등장 4(가장 큰 소리) → 게임 속 구미호 3.5 → 그 사람의 각성 컷인 5(절정 · 영어 붓글씨 AWAKEN) | Then they awaken.(비기 컷인 4초 안에만) | word-en.png(지금 master 쪽 커밋 전) |
| 8 | 끝 카드 | 67.5~73 | 5.5 | 로고 1 → Capture. Awaken. Unite. + Wishlist on Steam | —(카드 글만) | — |

## 2. 자막 규칙

- 각 자막은 마디 시작 0.3초 뒤에 떠서 약 2.5초 머문다. 「Yesterday's enemy. Today's general.」은 길어서 3초.
- 자막 없이 가는 곳: 0 콜드 오픈 · 3 전장 후반(맞붙음 ~ 무너짐) · 4 일기토 · 7 대두목·구미호·절정 각성 · 8 끝 카드(카드 글만 둠).
- v3 문구에서 바뀐 것: 「Win them over.」 → 「Yesterday's enemy. Today's general.」(잡은 적이 내 장수가 된다는 이 게임의 한 줄). 「Seventy-eight kingdoms.」는 뺀다. 고르기 판은 최대 52장이고 78은 오프닝 빛 수라 화면과 어긋난다(docs/research/nation-pick-screen-trailer-path.md).
- 가챠를 떠올리게 하는 말(pulled · gacha)은 쓰지 않는다. 형이 「No gacha」를 뺀 결정과 같은 결이다.

## 3. 「180+ heroes to recruit.」의 근거

- `src/realm/dex.ts` `dexCatalog()`를 2026-12-01 effort/ag-1ky.7 트리에서 노드로 셌다. 전체 210명 = 판별 장수 184명 + 떠돌이 26명.
- 판별: byeonhan-mini 20 · yeongnam 36 · south 35 · world 38 · mahan 8 · jumong 12 · seorabeol 14 · gujibong 14 · daemusin 7.
- 184명 가운데 **군주가 80명**이다. 군주는 사로잡는 것이 아니라, 그 나라가 무너진 뒤에야 달래어 등용한다(`wooable`). 그래서 동사는 capture가 아니라 **recruit**다.
- 떠돌이 26명은 사로잡지 않고 바로 데려오는 사람들이라 이 셈에서 뺐다.
- DLC 스위치(`src/realm/dlc.ts`)는 장수 수를 가르지 않는다.
- 184를 10 단위로 내려 180+. 녹화 전에 다시 세어서 180 아래로 떨어지면 문구를 고친다.

## 4. 땅 넓히기 빨리감기 — 실제 게임 화면만

- 첫째 길: 헤드리스로 **진짜 명령을 내리며 돌린 판**에서 달마다 저장한다. 그 저장들을 차례로 불러 게임의 평소 지도 그리기로 그린다.
- 개발용 칠하기 손잡이(`__paintRealm`)로 없는 땅빛을 지어내는 것은 안 된다. 쓰더라도 넣는 값은 그 진짜 판의 달별 값 그대로여야 하고, 콘티에 그렇게 적는다(docs/research/land-expansion-trailer-recording-paths.md 의 「노드로 달을 미리 셈」 길을 이 조건으로 좁힘).

## 5. 음악

- 두 곡으로 간다. 지도 국악 곡(마디 1~2)에서 보스 곡(마디 3~7)으로, 마디 3 시작에 북소리 한 박으로 잇는다.
- 지도 곡 후보는 bgm_map_k1 · k12 · k13 · k18이고 **기본값은 k1**이다. 어느 곡을 쓰고 어디서부터 틀지는 **형이 귀로 듣고 확정한다.**
- `tools/trailer-cut.ts`에 음악 둘째 칸(music2)과 이음(페이드 + 북소리 한 박)을 더하는 일은 Spec 범위에 넣는다(docs/research/trailer-v4-music-and-sfx-inventory.md §3).
- 마디별 음량 높낮이(초·dB)와 효과음 시각은 이 표 위에서 Chart 의 Not-yet-specified 로 남는다.

## 6. 윈도우 쪽에서 알려 온 사실 (12-01)

- 영어 각성 붓글씨 「AWAKEN」 그림이 생겼다: `public/realm/fx/awaken/word-en.png`. app.ts 도 영어일 때 이 그림을 쓰게 고쳤지만 아직 master 쪽에서 커밋 전이다. 이것으로 각성 컷인의 한글 흠은 풀린다.
- 전장 표지 그림 부품이 생겼다: `public/realm/field/marks/` + `marks.json`(색을 입히는 부대 깃발 · 목표 깃 · 붓 고리 · 화살 띠 · 병종 표식). 전장 숏은 이 부품이 들어간 뒤에 찍는다.
- 형이 오늘 밤 더 말한 것: 수성전도 실시간 전장으로(Chart ag-ypb) · 밧줄 연출은 전투 도중 전장 위에서(Chart ag-dhj) · 전투 맵을 2.5D처럼(Initiative ag-4uy). 위 표의 「뒤에 찍기」 칸에 적었다.
