# I18N 용어집 — 한 낱말에 한 영어 (2026-12-01 · 첫 30분 카드)

영어 화면 글은 이 표대로만 쓴다. 새 낱말을 옮길 때 여기서 먼저 찾고, 없으면 여기에 먼저 더한 뒤 쓴다.
기준: 짧게(단추 폭) · 게임 영어(문명·토탈 워·크루세이더 킹즈 결) · 번역투 금지 · 긴 줄표 금지 · thee/thou 금지.
고유명사는 국어의 로마자 표기법(Revised Romanization) — `src/i18n/roman.ts` 가 화면에서 자동으로 바꾼다(아래 §4).

## 1. 땅 · 나라

| 한국어 | 영어 | 메모 |
|---|---|---|
| 나라 | Nation | 「Kingdom」은 왕을 칭한 뒤만 |
| 고을 | Town | 우리 땅 한 칸 |
| 도읍 | Capital | 이름 꼬리 「위례 도읍」 → Wirye Capital |
| 마을 | Village | 이름 꼬리 「아차 마을」 → Acha Village |
| 빈땅 | Wilds | 주인 없는 땅 |
| 소도 | Sodo | 신성한 숲(싸움 없는 땅) · 풀이는 툴팁 |
| 포구 | Harbor / 나루 Ferry / 여울 Ford | |
| 목책 · 해자 · 흙성 | Palisade · Moat · Earthen wall | |
| 궁전 | Palace | 탭 이름 |
| 삼한 · 마한 · 진한 · 변한 | Samhan · Mahan · Jinhan · Byeonhan | 한반도 남부의 연맹. 중국의 속국처럼 쓰지 않는다 |
| 속국 / 섬김 | Vassal / Overlord | 우리가 바치는 쪽이 Overlord |
| 동맹 · 화친 · 전쟁 · 중립 | Alliance(칩은 Ally) · Truce · War · Neutral | |

## 2. 사람 · 군대

| 한국어 | 영어 | 메모 |
|---|---|---|
| 장수 | Hero | 탭 Heroes. 「General」은 쓰지 않는다(대장군 자리만 Grand General) |
| 옥에 가둔 적장 · 적장 | Captives · Enemy hero | 장수 탭의 칸 이름 |
| 군주 | Ruler | |
| 군장 | Chieftain | 플레이어를 부르는 말(작은 나라) · 칭호 꼬리도 같다 |
| 군대 | Army | 탭 Army · 「{나라} army」 |
| 군사 · 병사 | Troops · soldiers | 수를 셀 때 troops |
| 징병 | Draft | 탭 Draft |
| 장정 | Militia | |
| 백성 | People | 탭 People |
| 개척단 | Settlers | 「개척단 필요」 Needs settlers |
| 척후 · 정찰 | Scouts · Scout | |
| 사신 | Envoy | |
| 공작 | Scheme | 첩보 일 |
| 사기 | Morale | |
| 군량 | Rations | |
| 경계 | Alert | |
| 무장 단계 | Arms (Stone & wood · Bronze · Iron-tipped · Full iron · Ring sword) | names.ts equip/tier |
| 창병 · 궁수 · 방패병 · 장창병 · 기병 · 쇠뇌병 · 수군 | Spearmen · Archers · Shieldmen · Pikemen · Cavalry · Crossbowmen · Navy | names.ts unit |

## 3. 장수의 일

| 한국어 | 영어 | 메모 |
|---|---|---|
| 무예 · 통솔 · 지략 · 내정 · 매력 · 의리 | Might · Command · Wits · Rule · Charm · Loyalty | names.ts stat |
| 특성 등급 보통 · 좋음 · 드묾 · 귀함 · 전설 | Common · Good · Rare · Precious · Legend | |
| 생포 · 사로잡다 | Capture | 「Held captive by …」 |
| 회유 · 설득 | Persuade | 옥중 담판 = Prison Parley |
| 마음의 벽 | Heart Wall | 담판 막대 |
| 달래기 · 명분 · 이익 · 겁주기 · 인연 | Soothe · Cause · Gain · Threaten · Bond | 말할 거리 |
| 원한 | Grudge | |
| 정 | Bond | 「정이 오른다」 Bond rises |
| 각성 · 진각성 | Awakening · True Awakening | |
| 열전 | Hero Raid (줄여 Raid) | 장수 혼자 싸우는 판 |
| 겨루기 | Duel | 장수 겨루기 Hero Duel |
| 투지 | Grit | |
| 혼인 | Marriage | |
| 칭왕 | Claim Kingship | 칭호가 King 이 된다 |

## 4. 칭호 · 벼슬 · 이름

- 옛 벼슬 이름은 **로마자 그대로 + 뜻은 툴팁**: 읍차 Eupcha · 신지 Sinji · 험측 Heomcheuk · 번예 Beonye · 살해 Salhae · 견지 Gyeonji · 거수 Geosu · 패자 Paeja · 조의 Joui · 우태 Utae · 대가 Daega · 마가 Maga …(뜻은 `titleMean.*`).
- 뜻이 곧 이름인 것만 영어: 왕 King · 대왕 Great King · 왕자 Prince · 공주 Princess · 장수 General(이름 앞에 붙은 칭호일 때만 · roman.ts WORDS) · 군장 Chieftain.
- 난이도 칭호: 촌장 Village Elder · 군장 Chieftain · 대가 Great Clan Lord · 왕 King · 대왕 Great King · 태왕 Supreme King · 천손 Child of Heaven.
- 궁전 단: 군장의 큰 집 Chieftain’s Hall · 큰 마루 집 Great Hall · 목책 궁 Palisade Palace · 토성 궁성 Earthwork Palace. 자리: 재상 Chancellor · 대장군 Grand General · 천군 High Priest.
- 나라·고을·장수 이름은 판 상태가 한글로 쥔다 → 영어 화면에서 `rn()`/`nm()` 가 로마자로(백제 Baekje · 신라 Silla · 가락국 Garak · 미추홀 Michuhol · 온조 Onjo · 말갈기 Malgalgi). 「국」 꼬리는 뗀다.
- 관례 표기가 따로 있으면 `roman.ts` OVERRIDE 에(고조선 Gojoseon · 삼한 Samhan).

## 5. 때

| 한국어 | 영어 |
|---|---|
| 봄 · 여름 · 가을 · 겨울 | Spring · Summer · Autumn · Winter |
| 달 · 계절 · 해 | month · season · year |
| 「1년 봄」 | Year 1, Spring |
| 기원전 · 기원후 | BCE · CE |

## 6. 자원 넷(+말)

| 한국어 | 영어 |
|---|---|
| 곡식 | Grain |
| 쇠(철) | Iron |
| 소금 | Salt |
| 나무 | Timber |
| 말 | Horses |
| 덩이쇠 | Iron ingots |

## 7. 사서

『삼국사기』 Samguk Sagi · 『삼국유사』 Samguk Yusa · 『고려사』 Goryeosa · 위서 Book of Wei · 본기 Annals(백제본기 Annals of Baekje).

## 8. 열전 · 겨루기 · 전장 (12-01 예고편 화면 카드)

표의 글은 `src/i18n/raid-en.ts`(한국어 글이 키 · 판 규칙 파일은 그대로) · 화면 글은 `ko-raid.ts`/`en-raid.ts`. 한국 설화 이름은 로마자를 살린다.

| 한국어 | 영어 | 메모 |
|---|---|---|
| 비기 | Ultimate | 「비기 강화」 Ultimate up |
| 투지 | Grit | 각성 단추 · 「투지 · 해비」 Grit · Haebi |
| 각성 | Awakened (HUD) · Awakening | |
| 회피 | Dodge | 단추 「Dodge · Shift」 |
| 기세 | Momentum | 경험 구슬 |
| 조합 | Combo | |
| 갈래 · 갈래 끝 | Branch · Peak | 버팀 Guard · 설치 Build |
| 레벨업 · 리롤 · 자동 선택 | Level Up! · Reroll · Auto pick | |
| 획득 | New | 카드 딱지 |
| 연속 격파 · 격파 | kill streak · Kills | 「15 kill streak」 |
| 보물 상자 · 보스 전리품 | Treasure Chest · Boss loot | |
| 부위 파괴! | Part Broken! | |

**비기 여덟 (형 볼 것)** — 천지개벽 Heaven Splitter · 파천일섬 Skybreak Flash · 용오름 창 Rising Dragon Spear · 섬광참 Flash Cut · 환영난무 Phantom Frenzy · 천벌 Heaven's Wrath · 돌벼락 Stone Storm · 휘몰이 Whirlwind Lash. 「진 ○○」 True ○○.

**무기 묶음 이름** — 폭풍을 가르는 도끼 Axe That Splits the Storm · 하늘을 덮는 화살 Arrows That Hide the Sky · 대열을 꿰는 창 Spear Through the Ranks · 바람을 가르는 칼 Blade That Cuts the Wind · 그림자를 걷는 단검 Daggers That Walk in Shadow · 혼을 부르는 방울 Bell That Calls the Spirits · 하늘을 가르는 돌팔매 Sling That Splits the Sky · 휘감아 당기는 채찍 Whip That Coils and Drags.

**거대 보스 (설화)** — 구미호 Gumiho(긴 이름 Gumiho, the Nine-Tailed Fox) · 이무기 Imugi · 불가사리 Bulgasari · 백두 대호 Great Tiger of Baekdu · 불의 무녀 장군 Fire Shaman General.

**스테이지 · 두목 · 정예** — 숲 산길 Forest Trail · 산적 대두목 Bandit Warlord · 정예 산적 Elite Bandit / 물안개 여울 Misty Ford · 여울 물두령 Ford River Chief · 정예 여울 도적 Elite Ford Raider / 목책 돌파 Palisade Breach · 배신한 성주 Traitor Lord · 정예 수비병 Elite Guard / 설원 고개 Snowfield Pass · 설산 우두머리 Snow Peak Chief · 정예 설산 도적 Elite Snow Bandit / 불타는 산성 Burning Fortress · 불의 반란 장군 Rebel Fire General · 정예 반란군 Elite Rebel / 각성 시련 Awakening Trial.

**판의 때** — 첫 불씨 First Spark · 힘의 결합 Powers Combine · 폭풍의 진격 Storm Advance · 압도 Overwhelm · 마지막 두목 Final Boss.

**설치물** — 장승 Jangseung Post · 솟대 Sotdae Pole(설명에서 guardian post · bird pole) · 봉수대 Beacon Tower · 포차 Catapult · 화살 망루 Arrow Tower · 목책 바리케이드 Palisade Barricade.

**사람을 가리키는 영어** — 바뀌는 장수(누가 잡혔는지 모르는 글)에는 he/him/his 를 쓰지 않는다. 이름을 넣거나 주어 없는 꼴 · 「the captive」 · 「they」. 특정 인물(온조 · 주몽 · 사서 인용)은 그 사람 그대로.

**전투 들머리 (영어 줄임 · 12-01 가로 점검)** — 맡긴다 Auto(단추 · 「Leave it」 대신) · 우리에게/적에게 유리 Our edge / Enemy edge · 때 Morning · Midday · Afternoon · Dusk · 해 지기까지 네 합 To sunset: 4 rounds.
