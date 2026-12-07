# 열전 상점이 판을 쉽게 만든다: 다른 뱀서류는 어떻게 하나 (2026-12-07)

형 말: 「열전은 모은 돈으로 강화 다하니까 너무쉽긴하다. 다른 뱀서류는 이걸 어떻게 가져가고있는지 모르겠네. 상승곡선과 밸런스」

표시: **[열어 봄]** 글을 직접 열어 읽음 · **[검색 요약]** 검색 결과 요약으로만 봄 · **[기억 · 확인 못 함]** 내 기억, 이번에 출처로 못 박지 못함 · **[우리 코드]** 저장소에서 직접 읽음.
앞선 조사 `docs/realm/journey-study/11-cases-difficulty-ladders.md`(11-25, 난이도 사다리와 보상)와 결정 `33-decisions.md`(「험」 한 칸)를 이어 받는다. 이 글은 그때 덜 본 쪽, **판 사이 상점(영구 강화)의 값과 상한**을 본다.

## 다섯 줄 요약

1. 잘된 뱀서류도 영구 강화를 다 사면 쉬워진다. Vampire Survivors(이하 VS)가 대표다. 그들은 상점을 어렵게 만들지 않고, **다 산 사람이 스스로 고르는 어려운 칸**(저주 · Hyper · Inverse · Endless · Heat · Danger · Darkness · Agony)으로 위를 연다.
2. 다만 그 게임들의 상점은 **다 사도 힘이 작다.** VS 상점을 끝까지 사도 피해 +25% · 체력 +33% · 부활 1번이다. 우리 상점은 피해 +60% · 체력 +83%(180에 +150) · 부활 2번이다. 다 산 힘이 VS 의 두세 배다 [우리 코드].
3. 값도 다르다. VS 는 무엇을 사든 「총 구매 수」마다 모든 칸 값에 붙는 수수료가 1.1배씩 불어나 끝으로 갈수록 폭발한다. 우리는 칸마다 따로 오르고(1.45제곱) 다 사면 37,335금, 여울을 열 판 남짓 이기면 다 찬다 [우리 코드].
4. 장르가 쓰는 장치는 여섯이다: 끝이 비싸지는 값 · 판 안에서 같이 크는 적 · 스스로 거는 어려움과 더 큰 보상 · 산 힘을 끄게 해 주기 · 힘의 칸 수 제한 · 장수(캐릭터)마다 남는 깸 기록.
5. 권하는 것: **이미 정한 「험」을 지금 짓되, 장수마다 깸 기록을 붙이고 상점 칸 끄기를 곁들인다(선택지 A).** 상점 값 깎기(B)는 봇으로 잰 뒤에만. 자세한 까닭은 맨 끝.

---

## 0. 우리 열전은 지금 어떤가 [우리 코드]

읽은 곳: `src/raid/meta.ts`, `src/tune/params.ts` 의 `HAEBI_SHOP` · `HAEBI_REFUND` · `HAEBI_RUN`.

- 상점 열두 칸. 단계 값 = 처음 값 × (단계+1)^1.45. 칸마다 따로 오른다(다른 칸을 사도 이 칸 값은 그대로).
- 다 사면 37,335금. 판마다 받는 금(params 주석의 11-19 봇 값): 숲 이김 약 1,312 · 여울 이김 약 3,380~4,100. 여울을 열 판 남짓 이기면 상점이 다 찬다.
- 되돌리기: 쓴 금 전부를 돌려받되 수수료(쓴 금의 15%, 적어도 600)를 낸다. 칸 하나만 끄는 길은 없다.
- 다 산 힘을 VS 상점과 나란히 놓으면:

| 칸 | 우리 끝까지 | VS 끝까지 | 견줌 |
|---|---|---|---|
| 피해(힘 / Might) | +60% (10단 × 6%) | +25% (5단 × 5%) | 2.4배 |
| 최대 체력 | +150 (기본 180 위에, 약 +83%) | +33% | 2.5배 |
| 받는 피해 줄임(갑옷 / Armor) | −7.5 (5단 × 1.5) | −3 | 2.5배 |
| 공격 속도(손놀림 / Cooldown) | +20% | 쿨타임 −5% | 약 4배 |
| 이동 속도 | +20% | +10% | 2배 |
| 부활 | 2번 (600금부터) | 1번 (10,000금) | 2배, 값은 훨씬 쌈 |
| 경험치(깨달음 / Growth) | +30% | +15% | 2배 |
| 끌어오기(자석) | 10단이면 화면 전체 | +56% | 비교 불가 |
| 판을 어렵게 하는 칸 | 없음 | 저주 +50% (5단) | 우리에게 없음 |

- 판을 어렵게 하는 쪽: 스테이지 셋(숲 · 여울 · 목책, DLC 둘 더) 뿐. 11-25 에 「험」 한 칸을 출시 전에 넣기로 정했는데(`journey-study/33-decisions.md`), `src/raid` 와 `params.ts` 에서 찾아보니 **아직 코드에 없다.**
- 이미 잰 숫자: 숲 5분 최저 체력이 상점 0 이면 68%, 상점이 절반 찬 계정은 94% (`33-decisions.md` 1번). 형이 느낀 「쉽다」가 숫자로도 보인다.
- 덧붙임: 판 안의 힘(스킬 트리 43점 · 각성)도 판을 쉽게 만드는 몫이 있다. 상점만의 몫은 아직 따로 재지 않았다.

---

## 1. Vampire Survivors

### 1-1. 상점(PowerUps) 값 [열어 봄]
- 값 공식: 값 = 처음 값 × (산 단계+1) + 수수료. **수수료 = floor(20 × 1.1^총구매수)**. 총구매수는 모든 칸에서 산 단계를 다 더한 수라서, 하나를 살 때마다 **다른 모든 칸의 다음 값이 같이 오른다.** v0.7.2 부터 수수료가 더하기라 사는 차례는 상관없다.
- 수수료가 불어나는 모습(공식으로 내가 계산): 총 10번째 약 52 · 30번째 약 349 · 50번째 약 2,348 · 73번째(봉인 칸 빼고 다 산 즈음) 약 21,000 · 100번째 약 275,600.
- 칸과 끝 값(처음 값): 힘 5단 +25%(200) · 갑옷 3단 −3(600) · 최대 체력 3단 +33%(200) · 회복 5단 초당 +0.5(200) · 쿨타임 2단 −5%(900) · 범위 2단 +10% · 투사체 수 1단 +1(5,000) · 행운 3단 +30% · 성장 5단 +15%(900) · 탐욕 5단 +50%(200) · **저주 5단 +50%(1,666)** · 부활 1단(10,000) · 다시 고르기 · 넘기기 · 금지 각 5단 · 매혹(적 +20씩) 5단 · 봉인 I~IV 각 10단(10,000).
- 다 사는 값: 42,965,380금, 그중 수수료가 39,745,740. 몸 힘 칸은 일찍 사고, 끝은 봉인 같은 편의 칸이 수수료 폭발을 떠안는 꼴이다.
- 되돌리기: 「Refund PowerUps」 단추로 전부 돌려받는다(반올림 탓에 조금 덜). 값은 없다.
- **끄기:** 끝까지 산 칸은 하나씩 끌 수 있다. 저주를 빼거나 조합을 시험할 때 쓴다. 다시 고르기 · 넘기기 · 금지 · 봉인은 못 끈다.
- 출처: https://vampire.survivors.wiki/w/PowerUps

### 1-2. 저주(Curse): 돈 주고 사는 어려움 [열어 봄]
- 적의 속도 · 체력 · 수 · 나오는 빈도를 함께 올린다. 상점 5단 +50% 외에 아이템(Skull O'Maniac 단계마다 +10% · Torrona's Box 9단 +100%), 캐릭터 성장, 아르카나로도 붙는다. **상한이 없다.** 화면 위 적은 500 마리가 끝.
- 왜 사나: 적이 많아지고 자주 나와 경험치 보석이 더 쏟아진다(위키의 주된 설명). 몇몇 캐릭터는 저주 1%마다 힘 +1%. 저주 10%로 20분 버티기가 캐릭터 해금 조건이기도 하다.
- 출처: https://vampire.survivors.wiki/w/Curse

### 1-3. 판 안에서 같이 크는 적 [열어 봄, 공식은 못 찾음]
- 두목과 일부 적은 「HP x Level」 속성이 있어 **나올 때 플레이어 레벨에 따라 체력이 곱해진다.** 정확한 공식은 위키에 없다. 저주는 나오는 간격을 저주 값으로 나눈다.
- 출처: https://vampire.survivors.wiki/w/Enemies

### 1-4. 스테이지 바꿈 칸 [열어 봄]
- 모든 바꿈은 더해진 뒤 플레이어 쪽 배수에 곱해진다.
- **Hyper:** 그 스테이지 25분 두목을 잡으면 열림. 플레이어와 적 이동 +65~75% · 투사체 속도 +15~25% · **금 +50%** · 스테이지에 따라 행운 · 적 체력 · 적 최소 수.
- **Hurry:** 시계가 두 배로 흘러 같은 판이 절반 시간 · 경험치 +25%.
- **Endless:** 시간이 다 돼도 사신이 안 나오고 0분부터 다시 돈다. 바퀴마다 적 체력 +100%(기본 체력 기준) · 나오는 수와 빈도 +50% · 적 피해 +25% · 플레이어가 받는 피해 상한 −1.
- **Inverse:** **금 +200%** · 행운 +20% · 적 체력 +200%에서 시작해 1분마다 +5% · 적 이동도 시간 따라 오름. 상인에게서 아르카나 하나를 더 산다.
- **Arcanas:** 판마다 셋(Inverse 넷). 끌 수 있고, 끄면 11분 · 21분 중간 두목도 빠진다.
- **Limit Break:** 무기와 패시브가 다 차면 레벨업마다 무기 능력치 하나를 계속 올린다.
- Hurry · Arcanas · Endless · Inverse · Limit Break 는 **유물을 찾아야 열린다.** 처음부터 고를 수 없다.
- 출처: https://vampire.survivors.wiki/w/Stage
- [기억 · 확인 못 함] 상점 칸 일부(성장 · 탐욕 · 저주 · 부활 등)는 그 짝 패시브 아이템을 판 안에서 해금해야 상점에 나온다.

### 1-5. VS 에서 배울 것
- VS 는 상점이 판을 쉽게 만드는 것을 **막지 않는다.** 대신 다 산 사람이 할 일이 금이 더 나오는 어려운 칸(Hyper +50% · Inverse +200%)과 저주다. 어려움을 사는 쪽이 이득이 되게 짰다.
- 상점 한 칸 한 칸의 힘이 작다. 「투사체 +1」 같은 판을 바꾸는 칸은 5,000금으로 비싸게, 한 단만.

## 2. Brotato

- **판 사이에 사는 영구 능력치가 없다.** 판 사이에 남는 것은 캐릭터 · 무기 · 아이템 해금과 Danger 깸 기록이다. 예: Danger 0 이김 → One Armed 와 Danger 1 해금 · Apprentice 로 이김 → Quarterstaff 해금 · 적 300 처치 → Old 해금 [열어 봄]. 출처: https://brotato.wiki.spellsandguns.com/Progress
- **Danger 0~5** [열어 봄]: 앞 단계를 이겨야 다음이 열리고 앞 단계 효과를 이어받는다.
  - 1: 새 적 · 2: 새 적 + 11~12 웨이브에 엘리트나 무리 · 3: 적 피해와 체력 +12% · 4: 11~18 웨이브 엘리트·무리 + 26% · 5: +40%, 20 웨이브에 두목 둘(각 체력 25% 덜).
  - 단계마다 캐릭터 하나(One Armed · Bull · Soldier · Masochist · Knight · Demon).
  - Danger 2 부터 엘리트가 전설 상자(4등급 아이템)를 늘 떨군다. 어려운 칸이 더 좋은 판 안 보상을 준다.
  - 출처: https://brotato.wiki.spellsandguns.com/Dangers
- [검색 요약] 체력·피해 퍼센트는 단계마다 총량(쌓이는 더하기가 아님)이고, 1.1.0.0 패치 전에는 접근성 슬라이더(적 체력·피해 %)와 더해졌다. 출처는 같은 위키와 검색 결과.
- 배울 것: 힘은 전부 판 안에서만 쌓인다. 그래서 「상점이 쉽게 만든다」는 문제가 생길 수 없다. 대신 **캐릭터 수(지금 수십 명) × Danger 여섯 단계**가 오래 붙잡는 끈이다.

## 3. 20 Minutes Till Dawn

- **룬(Runes)** [열어 봄]: 영혼으로 사는 영구 강화. 검(공격)과 방패(지킴) 두 갈래, 갈래마다 네 줄(1+ · 5+ · 10+ · 15+). 아래 줄에 단계를 5 · 10 · 15 찍어야 윗줄이 열린다. **줄마다 검 하나 · 방패 하나만 켤 수 있어 한 번에 켜지는 룬은 많아야 여덟.** 룬마다 5단. 예: Power 단계마다 피해 +2%, 끝 +10% · Vigilance 시야와 줍기 범위 +3%, 끝 +15%. 줄의 값은 1350 · 3150 · 6300 · 12800 이라고 적혔으나 단계 값인지 룬 값인지 위키가 분명히 말하지 않는다. 되돌리기는 위키에 없다. 출처: https://20minutestilldawn.wiki.gg/wiki/Runes
- **Darkness 1~15** [열어 봄]: 앞 단계를 Standard 에서 깨야 열리고 효과가 쌓인다.
  - 1 작은 적 25% 더 자주 · 2 작은 적 체력 +25% · 3 엘리트 체력 +50% · 4 두목 체력 +50% · 5 엘리트 피해 2배 · 6 두목 피해 2배 · 7 작은 적 15% 빠름 · 8 엘리트 25% 빠름 · **9 레벨업 고름 하나 줄어듦** · 10 마지막 5분 작은 적 피해 2배 · **11 경험치 −15%** · 12 작은 적 체력 +50% 더(합 75%) · 13 엘리트 +75% 더(합 125%) · 14 두목 +100% 더(합 150%) · 15 두목 공격 80% 더 자주.
  - 보상: 위키에 따로 없다. **캐릭터와 무기 밑에 깬 가장 높은 Darkness 숫자가 붙고, 15 면 빨갛게 바뀐다.**
  - 출처: https://20minutestilldawn.wiki.gg/wiki/Darkness
- 배울 것: 영구 강화의 **한 칸 힘이 작고(끝 +10%), 켜는 칸 수가 묶여 있다.** 다 사도 다 켜지 않는다. 어려움은 적만 세지는 게 아니라 9 · 11 처럼 **플레이어 쪽 고름과 성장도 깎는다.**

## 4. Halls of Torment

- **축복(Blessings)** [검색 요약]: 야영지 축복의 사당에서 금으로 사는 영구 강화. 축복마다 다섯 단계이고 **단계마다 따로 해금 조건이 있다.** 많은 축복이 캐릭터 퀘스트로 열린다. 예: Multistrike 는 검사(Swordsman)가 한 판에 Strength 4 특성을 얻는 퀘스트, Duration 은 흑마법사 퀘스트, 금 얻기 축복은 엘리트 50 처치 뒤. 처음엔 축복 6개, 나아가며 16개. 단계별 금 값은 이번에 못 찾았다. 출처: https://primagames.com/tips/best-blessings-in-halls-of-torment-ranked (본문은 403 으로 막혀 검색 요약만 봄), https://commonsensegamer.com/halls-of-torment-how-the-level-up-faster-lvl-100-guide/
- **Agony 모드** [검색 요약]: 맵마다 그 맵 주인(Lord)을 잡으면 열리고 출전 화면에서 켜고 끈다. 켜면 판 안에서 **Agony 단계가 시간 따라 오른다**(가장 빠르면 4분마다, 20분에 5단계). 단계마다 적 방어 +1, 낮은 단계 맵은 체력과 피해 배율을 더 세게 줘 Agony 5 의 어려움을 맵끼리 맞췄다. **Agony 에서만 나오는 챔피언 적**이 능력 두루마리 · 빈 병 · 큰 금 · 우물 양동이 · Uncommon 아이템을 떨군다. 2026-10-26 시험 판에서 Kill 모드는 처치 수로 단계가 오르게 바꿨다(적을 안 잡고 기다리는 꼼수 때문에 주간 도전 점수 계산도 고침). 출처: https://primagames.com/gaming/halls-of-torment-what-is-agony-mode · https://patchbot.io/games/halls-of-torment/articles/1854-hot-experimental-update-2026-10-26 · https://dotesports.com/indies/news/all-halls-of-torment-achievements-and-how-to-get-them
- 배울 것: 영구 강화가 **금만으로 안 열린다.** 퀘스트(그 캐릭터로 이런 것을 해 봐)가 문이라서, 「금을 모아 다 산다」가 그 자체로 놀 거리가 된다. 어려운 칸은 **그 칸에서만 나오는 적과 보물**로 끈다.
- [기억 · 확인 못 함] 형이 물은 「특성 한도」는 이번에 출처를 못 찾았다.

## 5. Hades

- **밤의 거울(Mirror of Night)** [열어 봄]: 어둠(Darkness)으로 산다. 칸마다 짝 재능(빨강 / 초록)이 있어 **둘 중 하나만 켜진다.** 단계는 따로 기록된다. 값 예: Death Defiance 3단 30 · 500 · 1,000(합 1,530) · Thick Skin 10단 체력 +5씩(합 635) · Olympian Favor 40단 각 50(합 2,000) · Fated Authority 8단 500~2,250(합 11,000) · Fated Persuasion 4단 1,000~4,000(합 10,000). 처음 네 칸 뒤의 칸은 크토닉 열쇠 5 · 10 · 20 · 30 으로 묶음째 연다. 출처: https://hades.wiki.fextralife.com/Mirror+of+the+Night
- **되돌리기** [검색 요약]: 크토닉 열쇠 1개로 거울 전부를 되돌리고 쓴 어둠을 다 돌려받는다. 열쇠는 다른 해금에도 쓰여 아껴야 한다. 출처: https://www.gameskinny.com/tips/how-to-reset-the-mirror-of-night-in-hades/
- **징벌의 서약(Pact of Punishment) · 열기(Heat)** [열어 봄]: 처음 탈출한 뒤 열린다. 조건을 골라 열기를 쌓는다. 예: Hard Labor 단계마다 적 피해 +20%(5단, 열기 1씩) · Lasting Consequences 회복 −25%(4단) · Jury Summons 적 수 +20%(3단) · Calisthenics 적 체력 +15%(2단) · Forced Overtime 적 이동·공격 +20%(2단, 열기 3씩) · Approval Process 은총 고름 하나 줄임 · Tight Deadline 구역마다 시간 제한 · **Routine Inspection 단계마다 거울 재능 3개를 아래부터 끈다(4단, 최대 12개, 열기 2씩).** 출처: https://rpgsite.net/feature/10287-hades-pact-of-punishment-heat-modifiers-and-how-to-maximize-your-rewards
- **열기 보상** [열어 봄 + 검색 요약]: 열기는 **무기마다 따로** 센다(무기마다 0부터). 그 무기로 새 열기 단계를 처음 깨면 세 두목이 다시 귀한 재료(티탄의 피 · 다이아몬드 · 암브로시아)를 준다. 이미 깬 단계에서는 어둠 조금으로 바뀐다. 그래서 한 단계씩 올리라고들 한다. 최대 열기는 63 이라는 글과 보상이 20 근처에서 끝난다는 글이 있는데 정확한 끝 단계는 못 박지 못했다. 서약이 게임 시간을 대략 두 배로 늘린다는 평. 출처: https://kotaku.com/everything-you-need-to-know-about-hades-endgame-1845239105 · https://www.thegamer.com/hades-heat-pact-punishment-trivia/
- 배울 것: 거울을 다 채운 사람에게 **「거울을 끄는 것」 자체가 열기(점수)가 된다**(Routine Inspection). 영구 힘을 버리는 것이 보상받는 고름이다. 보상은 **무기마다 새 단계 처음 한 번**이라 같은 단계를 갈아 대는 판이 안 생긴다.

## 6. HoloCure · Death Must Die (짧게)

- **HoloCure** [검색 요약]: 상점 강화는 칸마다 따로 오른다(예: 강화 성공률 5단 300 · 750 · 1,800 · 4,100 · 9,100, 합 16,050). **칸 하나든 전부든 값 없이 전액 되돌린다.** Fandom 은 되돌리면 꺼질 뿐 쌓은 진행은 남는다. Hard 스테이지 깸 보상이 크다(0.7 패치 20: 1스테이지 Hard 5,000 · 2는 15,000 · 3은 30,000 · 4는 50,000 코인). 출처: https://www.siliconera.com/how-to-turn-off-fandom-in-holocure/ · https://samurai-gamers.com/holocure/upgrade-list-2/ · https://holocure.wiki.gg/wiki/HoloCoin
- **Death Must Die** [검색 요약, 약함]: 한 번 깨면 난이도 고르기가 열리고, 올릴수록 적 능력치와 **아이템 희귀도가 같이 오른다**는 스팀 토론 글. 최고 난이도는 회복이 꺼진다는 공략 글. 공식 출처는 못 찾았다. 출처: https://steamcommunity.com/app/2334730/discussions/0/4036976070302761757 · https://gamesfuze.com/guides/death-must-die-most-broken-build-for-maximum-difficulty/

---

## 7. 장르가 쓰는 장치 여섯, 그리고 우리

| 장치 | 누가 | 우리 지금 |
|---|---|---|
| ① 끝으로 갈수록 값이 폭발 | VS 수수료 1.1^총구매수 · Hades 마지막 칸 1만 어둠 | 칸마다 1.45제곱. 다른 칸을 사도 안 오름. 다 사면 여울 열 판 남짓 |
| ② 한 칸 힘을 작게, 켜는 칸 수를 묶음 | VS 힘 +25% · 20MTD 룬 끝 +10%, 줄마다 하나 · Hades 짝 재능 중 하나 · Brotato 영구 힘 없음 | 힘 +60% · 체력 +83% · 부활 2. 다 켜짐 |
| ③ 판 안에서 같이 크는 적 | VS HP x Level · Inverse 분마다 +5% · HoT Agony 시간 따라 | 스테이지 시간 곡선만. 플레이어 레벨이나 상점을 보지 않음 [의견: 확인은 haebi.ts 스폰 쪽을 더 봐야 함] |
| ④ 스스로 거는 어려움 + 더 큰 보상 | VS 저주 · Hyper 금 +50% · Inverse 금 +200% · Hades 열기 · Brotato Danger 2 전설 상자 · HoT Agony 챔피언 · HoloCure Hard | 없음. 「험」은 정했으나 미구현 |
| ⑤ 산 힘을 끄게 해 줌 | VS 다 산 칸 끄기 · HoloCure 무료 전액 되돌림 · Hades 열쇠 1개 되돌림, Routine Inspection 으로 끄면 열기 | 전부 되돌리기만, 수수료 15% (형이 11-19 일부러 정함) |
| ⑥ 캐릭터·무기마다 깸 기록 | 20MTD 캐릭터·무기 밑 Darkness 숫자 · Hades 무기마다 열기 · Brotato Danger 별 캐릭터 | 장수마다 깬 스테이지만 기록(`heroes`). 어려움 단계 기록은 없음 |

정리하면 우리 열전은 ①②가 약하고(상점이 세고 싸다) ③④⑤⑥이 비어 있다. 잘된 게임은 대개 ②를 작게 잡고 ④⑥으로 위를 연다. 「상점 때문에 쉽다」를 VS 도 그대로 갖고 있다는 점은 기억해 둘 일이다. 장르의 답은 상점을 막는 것보다 **다 산 사람에게 갈 곳을 주는 것**이다.

---

## 우리에게 맞는 선택지

### A. 「험」을 지금 짓고, 장수마다 깸 표시 + 상점 칸 끄기를 곁들인다 (권함)
- **무엇이 바뀌나:**
  - 11-25 에 정한 「험」 한 칸을 짓는다: 그 스테이지를 한 번 깬 뒤 출전 화면에서 켜고 끈다(VS Hyper · HoT Agony 처럼). 적 체력·피해·수를 함께 올리고, 20MTD Darkness 9 처럼 **레벨업 고름 하나를 줄이는 것**도 후보로 잰다.
  - 보상은 33 결정대로 힘이 아니다. **그 장수 얼굴(출전 목록)에 「험」 깸 표시**를 단다(20MTD 의 캐릭터 밑 숫자 · Hades 무기마다 열기). 우리는 장수를 모으는 게임이라 「이 장수로도 험을 깼다」가 곧 수집 목표가 된다.
  - 금은 VS Hyper 처럼 +50% 정도를 붙일 수 있다. 다만 상점이 다 찬 사람에게 금은 쓸 데가 없다. 그래서 금은 「아직 덜 산 사람도 험을 해 볼 까닭」 정도로만 본다.
  - 상점 칸마다 **끄기**(VS 의 다 산 칸 끄기). 되돌리기 수수료는 그대로 두고, 끄기는 값 없이 켰다 껐다. 형이 정한 「되돌리기는 돈 내고」와 부딪히지 않는다: 끄기는 금을 돌려주지 않는다.
- **짓는 품:** 중간. 스테이지 배수 받는 자리(`HAEBI_STAGES` 에 배수 한 벌) · 출전 화면 토글 · 장수 기록 한 칸(`RaidMeta.heroes` 옆) · 상점 칸 끄기 표시 · ko+en 글 · 가로 화면 검사 · 봇으로 험 값 맞추기.
- **위험:** 험을 안 켜는 사람은 계속 쉽다(VS 도 같다). 표시만으로는 안 켤 수 있다. 그래서 첫 각성을 받은 뒤 「이 장수로 험」이 출전 화면에서 바로 보여야 한다. 험 값을 봇으로 맞추되 사람 손이 봇보다 잘 피한다는 점(REACT 값)을 감안해야 한다.
- **베낀 곳:** VS Hyper(스테이지마다 두목 잡으면 열림 · 금 +50%) + 20 Minutes Till Dawn Darkness(캐릭터 밑 기록 · 고름 줄이기) + VS PowerUp 끄기.

### B. 상점 값과 상한을 장르 수준으로 줄인다
- **무엇이 바뀌나:** 다 산 힘을 VS 의 1.5배 안쪽으로 내린다. 예: 힘 +60% → +30%, 체력 +150 → +75, 부활 2 → 1 이고 값은 크게. 값 공식에 VS 식 「총 구매 수 수수료」를 더해 마지막 몇 단이 비싸지게 한다(지금 37,335 → 예컨대 6만~8만).
- **짓는 품:** 코드는 작다(`params.ts` 숫자와 `shopCost` 한 줄). **재는 품은 크다.** 목책 벽 문턱(`HAEBI_WALL.shop` 의 12% · 32% · 50% · 64%)이 전부 상점 값에 맞춰 잰 숫자라 다 다시 재야 하고, 첫 각성 시간(봇 2.8~3.2시간, 목표 2~4시간)도 다시 재야 한다.
- **위험:** 크다. 형의 지금 판(이미 산 단계)이 깎인다. 되돌림과 보상 처리가 필요하다(`loadMeta` 는 상한으로 자르기만 한다). 처음 하는 사람의 목책 벽이 더 높아진다. 33 결정의 「구조는 안 움직이고 값만」에는 맞지만 「쉽다가 힘 쌓인 계정에서 나오면 험」이라는 갈림과는 어긋난다.
- **베낀 곳:** VS PowerUps 수수료 공식 · 20MTD 룬의 작은 끝 값.

### C. 「저주」 칸을 상점에 넣는다
- **무엇이 바뀌나:** 상점에 저주 칸 하나. 단계마다 적 체력·속도·수 +10%(5단 +50%), 대신 기세(경험치)와 금이 더 나온다. 다 산 칸 끄기도 같이 넣는다.
- **짓는 품:** 작음~중간. 칸 하나와 적 배수 받는 자리. 험과 같은 배수 자리를 쓴다.
- **위험:** VS 에서도 저주는 아는 사람만 사는 칸이다. 처음 하는 사람이 「상점 칸이니 사면 좋겠지」 하고 사 버리면 목책 벽이 갑자기 높아진다. 「사는 것은 다 이롭다」는 상점의 약속을 깨므로 그림과 글로 확실히 달리 보여야 한다. 단계가 다섯이라 험 한 칸보다 세밀하지만, 장수마다 기록 같은 수집 끈은 없다.
- **베낀 곳:** VS Curse PowerUp(1,666금부터, +10%씩 5단) + Hades Routine Inspection(힘을 끄는 것이 어려움이 됨).

### 무엇을 권하나, 왜
**A 를 권한다.** 까닭 넷.
1. 장르의 잘된 게임 여섯 가운데 상점 자체를 어렵게 만든 곳은 없다. 다섯이 「스스로 거는 어려운 칸」으로 위를 연다(VS · Brotato · 20MTD · HoT · Hades). A 가 그 길이다.
2. 이미 형과 정한 일이다(11-25 `33-decisions.md` 1번, 「동결의 예외는 이 한 칸뿐」). 새 구조를 더하지 않는다. 지금 빠진 것은 짓는 일뿐이다.
3. 우리는 장수 수집 게임이다. 「장수마다 험 깸 표시」는 20MTD · Hades 의 캐릭터별 기록과 같은 끈인데, 우리 쪽이 더 잘 맞는다. 각성 뒤에 같은 세 스테이지를 다시 돌 까닭이 생긴다.
4. B 는 숫자로 보면 맞는 말이다(우리 상점이 VS 보다 두세 배 세고 싸다). 그러나 재야 할 곳이 많고 형의 판을 깎는다. **B 는 버리지 말고 순서를 뒤로 둔다:** A 를 넣은 뒤 봇으로 「상점 0 / 절반 / 가득」 × 숲·여울·목책을 재어, 험을 켜도 가득 찬 계정이 5분 최저 체력 90% 넘게 남으면 그때 B 의 맨 위 몇 단(체력 · 부활 · 힘의 끝 단)만 깎는다. C 는 A 와 같은 일을 더 위험하게 하므로 지금은 하지 않는다. A 의 칸 끄기만 C 에서 가져온다.

비판 하나 더: 형의 「쉽다」에는 판 안 힘(스킬 트리 43점 · 각성)의 몫도 섞여 있을 수 있다. 상점 0 으로 숲 5분 최저 체력이 68% 라는 숫자가 있으니, 험 값을 정하기 전에 「상점 가득 + 각성 없음」과 「상점 가득 + 각성」을 따로 재서 어느 쪽이 더 쉽게 만드는지 먼저 본다. 가설로 상점만 탓하지 않는다.

---

## 출처 모음
- Vampire Survivors PowerUps: https://vampire.survivors.wiki/w/PowerUps
- Vampire Survivors Curse: https://vampire.survivors.wiki/w/Curse
- Vampire Survivors Enemies (HP x Level): https://vampire.survivors.wiki/w/Enemies
- Vampire Survivors Stage (Hyper · Hurry · Arcanas · Endless · Inverse · Limit Break): https://vampire.survivors.wiki/w/Stage
- Brotato Dangers: https://brotato.wiki.spellsandguns.com/Dangers
- Brotato Progress: https://brotato.wiki.spellsandguns.com/Progress
- 20 Minutes Till Dawn Darkness: https://20minutestilldawn.wiki.gg/wiki/Darkness
- 20 Minutes Till Dawn Runes: https://20minutestilldawn.wiki.gg/wiki/Runes
- Halls of Torment 축복: https://primagames.com/tips/best-blessings-in-halls-of-torment-ranked · https://commonsensegamer.com/halls-of-torment-how-the-level-up-faster-lvl-100-guide/
- Halls of Torment Agony: https://primagames.com/gaming/halls-of-torment-what-is-agony-mode · https://patchbot.io/games/halls-of-torment/articles/1854-hot-experimental-update-2026-10-26 · https://dotesports.com/indies/news/all-halls-of-torment-achievements-and-how-to-get-them
- Hades Mirror of Night: https://hades.wiki.fextralife.com/Mirror+of+the+Night · 되돌리기 https://www.gameskinny.com/tips/how-to-reset-the-mirror-of-night-in-hades/
- Hades Pact of Punishment: https://rpgsite.net/feature/10287-hades-pact-of-punishment-heat-modifiers-and-how-to-maximize-your-rewards · https://kotaku.com/everything-you-need-to-know-about-hades-endgame-1845239105 · https://www.thegamer.com/hades-heat-pact-punishment-trivia/
- HoloCure: https://www.siliconera.com/how-to-turn-off-fandom-in-holocure/ · https://samurai-gamers.com/holocure/upgrade-list-2/ · https://holocure.wiki.gg/wiki/HoloCoin
- Death Must Die: https://steamcommunity.com/app/2334730/discussions/0/4036976070302761757 · https://gamesfuze.com/guides/death-must-die-most-broken-build-for-maximum-difficulty/
- 못 연 곳: Hades fandom 위키(402) · Halls of Torment wiki.gg(401) · Death Must Die wiki.gg(401) · steamdb 패치 노트(403). GDC 강연이나 개발자 글은 이번에 찾지 못했다.
