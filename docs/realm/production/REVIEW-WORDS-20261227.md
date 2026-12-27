# 글 검수 12-27 · 남은 서른하나 (W1~W31)

독립 검수(영어 판 약 14,300달 · 화면 2,800장 · 영어 글 78,148가지)가 찾은 글의 흠이다. 규칙 쪽 흠은 모두 고쳤고, 이것만 남았다.

- 줄 번호는 곧 틀어지므로 **찾을 글**(코드에 그대로 있는 글)로 적었다. 이 문서를 만들 때 모두 있는 것을 확인했다
- 「이번 묶음」이라 적힌 것은 아직 사이트에 안 올라간 묶음에서 생긴 것이고, 나머지는 사이트 판에도 있다
- 글은 한 · 영 두 표에 같이, 자리표시(`{n}`)의 수를 같게. 시스템 말은 존댓말, 이야기 · 판정 · 보고는 평서. 줄표(—) 금지, 조사는 `{이름|을/를}`
- 고친 뒤: `node --experimental-strip-types tools/dash-lint.ts` · `tools/josa-lint.ts` · `tools/sageuk-lint.ts` 0곳, 그리고 `tests/i18n.test.ts` · `tests/i18n-heads.test.ts` · `tests/realm/en-no-hangul.test.ts`. 한글이 새던 줄은 셋째 시험에 그 사례를 더해 다시 못 새게 한다
- 근거와 재현 스크립트: `D:/에셋창고/tmp/agent-1227/final/findings-rules-words.txt` 110줄부터 · `D:/에셋창고/tmp/agent-1227/final/words/`

## W1 · 영어 사건 카드에 온 사람 이름이 한글로 찍힌다 (옛 깃발 · 소도의 보은)

- 크기: 큼 · 이번 묶음에서 생김
- 찾을 글: `src/ui/realm/app.ts` 의 `.replaceAll('{g}', guest?.name ?? '')`
- 고침: `.replaceAll('{g}', rn(guest?.name ?? ''))`

## W2 · 기한이 다해 졌는데 끝 화면 제목이 「도읍이 무너졌다」 (도읍은 멀쩡하다)

- 크기: 큼
- 찾을 글: `src/ui/realm/front.ts` 의 `?? t('end.fall')`
- 고침: 우리 도읍의 임자가 아직 우리면(`r.nodes[r.factions[me]?.capital ?? '']?.owner === me`) 새 열쇠 `end.late` 를 쓴다. 한국어 「기한 안에 뜻을 이루지 못했다」 · 영어 `Time ran out`. 도읍을 빼앗긴 판은 지금 글 그대로

## W3 · 영어 고을 판에 지형 문장 · 땅의 결 · 「새 마을」이 한글로 남는다

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `? SETTLED_NAME : isCap` · `src/ui/realm/app.ts` 의 `n.tags.map((t) => TAG_LINE[t])` · `src/ui/realm/app.ts` 의 `${esc(s.name)} · ${s.good` · `src/ui/realm/app.ts` 의 `'gic')}${esc(s.name)} <u>`
- 고침:
  - 땅의 결 두 곳: `esc(s.name)` → `esc(tnFrom('soil', s.name, s.name))` (영어는 names.ts 에 이미 있다)
  - `src/realm/data/prose.ts` 의 SETTLED_NAME · TAG_LINE 에 영어를 둔다 (names.ts 의 `nameTable` 이나 content.ts 의 `localized` 와 같은 길로)
  - reeds `The reeds stand taller than a person.` · shallows `The water is shallow enough to show the ford.` · pines `Pine woods cover the road. Horses struggle to pass.` · high `It sits on a hill with only one way up.` · palisade `A log palisade surrounds it.` · moat `Water has been led in to form a moat before the palisade.` · fog `Fog fills the valley every dawn.` · iron `Red earth shows on the hills.`
  - sodo `Sacred ground for rites to Heaven. Bells and a drum hang from a great tree, and no one enters with a blade. (Records of the Three Kingdoms, Mahan)` · pasture `Wide grassland. Once people live here, horses can be raised.` · earthwall `A high wall of rammed earth, far stronger than a palisade.` · SETTLED_NAME `New Village`

## W4 · 영어 상단 막대의 자원 풀이에 고을 이름이 한글로 찍힌다 ("This season +10 (가락 도읍 10)")

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `const from = mine.map((n) => [n.name, goodOf(`
- 고침: `[n.name, goodOf(…)]` → `[rn(n.name), goodOf(…)]`. 바로 아래 줄은 풀어 쓰는 이름 `nm` 이 함수 `nm` 을 가리고 있으니 그 줄 안에서 `nm()` 을 부르면 안 된다

## W5 · 영어 출정 판의 상성 귀띔이 모두 한글이다 ("N matchup notes")

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `const hints = matchupHints(` · `src/realm/estimate.ts` 의 `export function matchupHints`
- 고침:
  - `src/i18n/seat-why.ts` 처럼 한국어 문장을 열쇠로 한 영어 표를 새로 두고, 화면에서 바꾼다. 규칙(`src/realm`)의 문장은 그대로 둔다
  - 숲길 궁수 `Forest path: our archers lose much of their power` · 들길 창병(코드의 글은 「들길이라 창병이 세다」 · `estimate.ts` 의 `matchupHints`) `Open road: spearmen are strong` · 고갯길 창병 `Narrow mountain pass: spearmen have no room to use their spears` · 도끼병 `Axemen hack through palisades and gates` · 불화살 `Fire archers burn palisades and gates`
  - 성 위 궁수 `Many archers on the walls. Shieldmen stop their arrows` · 적 궁수 `The enemy has many archers. Shieldmen stop their arrows` · 적 창병 `The enemy has many spearmen. Archers hit them well from afar` · 적 방패병 `The enemy has many shieldmen. Spearmen and axemen break a shield wall` · 정찰 `Archers on the walls are strong in defense. Scouting shows the enemy makeup`

## W6 · 영어 「나의 역사」 책: 지금 연 판과 다른 판의 기록은 이름이 한글이다

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `const titleOfG = (g: PastGame)` · `src/ui/realm/app.ts` 의 `try { r0 = startRegion(`
- 고침:
  - `try { r0 = startRegion(…) }` 바로 뒤에 `if (r0 !== null) learnRealmNames(r0)`
  - `titleOfG` 는 `rn(g.name !== '' ? g.name : (FACTION_NAME_OF[g.nation] ?? g.nation))`

## W7 · 영어 장수 도감과 「데려갈 장수」 상자에 다른 판 장수의 이름이 한글로 남는다

- 크기: 큼
- 찾을 글: `src/ui/realm/heroview.ts` 의 `export function nameHtml`
- 고침: `nameHtml` 의 `esc(title)` · `esc(given)` 을 `esc(rn(title))` · `esc(rn(given))` 으로 (한국어 화면에서 rn 은 그대로 돌려준다)

## W8 · 영어 상단 주문 창의 제목이 "Caravan's 작은 주문" 이다

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `tr('wish.head', { g: WISH_GRADE_NAME[grade] })` · `src/realm/merchant.ts` 의 `WISH_GRADE_NAME`
- 고침: names.ts 에 영어를 두고 바꿔 쓴다: 작은 주문 `Small Order` · 큰 주문 `Large Order` · 왕의 주문 `Royal Order`

## W9 · 영어 사신 창의 「보낼 사람」 칸과 「군대 이끌기」 줄에 나라와 군대 이름이 한글이다

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `    const fn = (f: string): string => r.factions[f]?.name ?? ''` · `src/ui/realm/app.ts` 의 ``armyName(r, r.armies[o.army]!) : ''}`, undo('unhero', o.hero)``
- 고침:
  - `const fn = (f: string): string => rn(r.factions[f]?.name ?? '')`
  - `rn(armyName(r, r.armies[o.army]!))`

## W10 · 카드 결과의 「장수와의 정 최대 +31」이 실제(+6)와 다르다

- 크기: 큼 · 한국어도
- 찾을 글: `src/realm/events.ts` 의 `map(h => ({ hero: h, bond: h.bond ?? 0 }))`
- 고침: 앞 값: `bond: bondOf(r, h) ?? 0`. 뒤에서 빼는 자리도 `(bondOf(r, x.hero) ?? 0) - x.bond` (heroes.ts 의 bondOf). 정이 한 번도 안 바뀐 장수는 `h.bond` 가 비어 있고 참값은 처음 값(`P.realm.bondStart`)이다

## W11 · 영어 장수 판의 「사서에 남은 사람」 글이 통째로 한글이다

- 크기: 큼 · 글이 많다
- 찾을 글: `src/ui/realm/app.ts` 의 `const annal = annalOf(x.id)` · `src/realm/data/annals.ts` 의 `annalOf`
- 고침: 먼저 영어 화면에서 그 단추(📜)를 내지 않는다. 그다음 annals.ts 스물여덟 사람 남짓을 영어로 옮겨 `localized` 로 갈라 쓰고 단추를 다시 낸다. 옮길 때 이름은 삼국사기 · 삼국유사를 먼저 따른다

## W12 · 영어 고르기 화면 · 저장 칸 · 책등에 「서라벌」이 한글로 남는다

- 크기: 큼
- 찾을 글: `src/ui/realm/app.ts` 의 `learnNames(Object.values(FACTION_NAME_OF))`
- 고침: 나라 id 로 묶은 표에서는 같은 id(saro)의 이름이 하나만 남는다. 판마다의 나라 이름을 모두 배우게: 바로 위 줄의 판 목록을 꺼내 `learnNames(판목록.flatMap((rg) => nationsOf(rg).map((n) => n.name)))`

## W13 · 영어 나라 고르기의 풍습 칸에 출처 갈래가 한글이다 ("Clan custom · 문헌")

- 크기: 큼
- 찾을 글: `src/ui/realm/front.ts` 의 `${tierLabel(c.tier)} · ${c.sure}</small>`
- 고침: names.ts 에 `sure` 표: 문헌 `Written records` · 고고학 `Archaeology` · 전승 `Legend` · 땅 `The land` → `${tnFrom('sure', c.sure, c.sure)}`. 새 이름칸은 `NameNs` 와 `EN` 에 같이 넣는다

## W14 · 영어 글에 고을 · 장수 · 나라 이름이 한글로 새는 자리 다섯 (모두 rn 을 안 거친다)

- 크기: 큼
- 찾을 글: `src/i18n/report-en.ts` 의 `after.nodes[line.node]?.name ?? 'that town'` · `src/i18n/report-en.ts` 의 `line.name ?? H(line.hero)` · `src/ui/realm/app.ts` 의 `kind=rescue&who=${encodeURIComponent(realm.heroes[o.hero ?? '']?.name ?? '')}` · `src/ui/realm/front.ts` 의 `k.esc(names.join(' · '))` · `src/i18n/en.ts` 의 `came along from the Hall of Heroes`
- 고침:
  - 보 잃은 소식: `N(line.node)`
  - 짐 싼 장수: `line.name !== undefined ? rn(line.name) : H(line.hero)`
  - 구출 밤 화면: `encodeURIComponent(rn(realm.heroes[o.hero ?? '']?.name ?? ''))`
  - 여는 이야기: `names.map((n) => rn(n)).join(' · ')` · `the Hall of Heroes` 는 다른 자리처럼 `the Heroes book`
  - 염탐 결과 화면(app.ts 에서 `fn` 과 `nn` 을 붙이는 줄): `${rn(fn)} ${rn(nn)}`

## W15 · 각성 장수를 보러 온 사람들 카드: 「아는 나라마다 호감이 오른다」가 실제와 다르다 (싸우는 나라는 빠진다)

- 크기: 작음 · 이번 묶음
- 찾을 글: `src/realm/data/cards.ts` 의 `눌러앉는 이가 있어 {n}의 집이 는다 · 아는 나라마다 호감이 오른다` · `src/i18n/cards-en.ts` 의 `every nation we know thinks better of us`
- 고침:
  - 「눌러앉는 이가 있어 {n}의 집이 는다 · 우리와 싸우지 않는 나라마다 우리를 좋게 본다」
  - `Some settle down and {n} gains homes · every known nation we are not at war with thinks better of us`

## W16 · 영어: 포로의 버티는 마음을 자리마다 다르게 부른다 (resistance · Resolve)

- 크기: 작음 · 이번 묶음
- 찾을 글: `src/i18n/cards-en.ts` 의 `{a}'s resistance drops greatly, making persuasion easier` · `src/i18n/en.ts` 의 `'{name}: resistance −{n}'` · `src/i18n/report-en.ts` 의 `Resistance −`
- 고침:
  - `Costs grain for a house and food · {a}'s Resolve drops greatly, so they are easier to win over`
  - `'{name}: Resolve −{n}'` · report-en 은 `Resolve −`

## W17 · 영어 정 칩: 칩은 "Friendship +3", 풀이는 "A & B bond +3"

- 크기: 작음 · 이번 묶음
- 찾을 글: `src/i18n/en.ts` 의 `'fx.tie': '{a} & {b} bond {d}'`
- 고침: `'{a} & {b} friendship {d}'`

## W18 · 영어 화해 카드의 꾸밈말이 한 사람에게 걸린다 (두 줄)

- 크기: 작음 · 이번 묶음
- 찾을 글: `src/i18n/cards-en.ts` 의 `After winning a battle together, {b} went to {a} with a jar of wine.`
- 고침: 두 줄 모두 `After the two won a battle together, {b} went to {a} with a jar of wine.`

## W19 · 영어 염탐 소식: "We learned the troops of 1 town of Biryu"

- 크기: 작음 · 이번 묶음
- 찾을 글: `src/i18n/report-en.ts` 의 `We learned the troops of ${line.spied.n}`
- 고침: `We learned the troop numbers in ${line.spied.n} ${line.spied.n === 1 ? 'town' : 'towns'} of ${F(line.spied.faction)}`

## W20 · 영어 보고의 무장 인원이 한국어의 5분의 1이다 (200명 / 40 troops)

- 크기: 작음
- 찾을 글: `src/i18n/report-en.ts` 의 `${line.men ?? 0} troops were armed one tier better`
- 고침: `${menN(line.men ?? 0)} troops …` (보이는 사람 수는 늘 heads.ts 를 거친다)

## W21 · 숫자 뒤 조사를 손으로 붙인 줄 셋 (「쇠 2을 얻었다」)

- 크기: 작음 · 한국어
- 찾을 글: `src/i18n/ko.ts` 의 `쇠 {iron}을 얻었다` · `src/i18n/ko.ts` 의 `쇠 {iron}을 들고 돌아옵니다` · `src/i18n/ko.ts` 의 `쌓은 공 {n}은 단련터에서`
- 고침: 「쇠 {iron|을/를} 얻었다」 · 「쇠 {iron|을/를} 들고 돌아옵니다」 · 「쌓은 공 {n|은/는} 단련터에서」. 고친 뒤 `josa-lint` 가 왜 못 잡았는지도 보고 검사에 넣는다

## W22 · 영어 큰 잔치 카드: 이웃 여러 나라가 좋게 본다고 적혔지만 한 나라만 오른다

- 크기: 작음
- 찾을 글: `src/i18n/cards-en.ts` 의 `and neighboring nations think better of us`
- 고침: `You shoot. Hit the mark, and a famed warrior comes to the capital and a neighboring nation thinks better of us`

## W23 · 카드 답 풀이에서 두 문장이 부호 없이 붙는다

- 크기: 작음 · 한국어도
- 찾을 글: `src/ui/realm/app.ts` 의 ``later === null ? '' : ` ${tr(later === 'feud' ? 'cd.laterFeud' : 'cd.later')}```
- 고침: 사이의 빈칸을 가운뎃점으로: `` ` · ${tr(…)}` ``

## W24 · 영어 끝 화면 숫자 이름이 1일 때도 복수다 ("1 capitals")

- 크기: 작음
- 찾을 글: `src/i18n/en.ts` 의 `'end.capsU': 'capitals'`
- 고침: 수에 매이지 않는 이름표로: yearsU `Years` · capsU `Capitals held` · wonU `Battles won` · lostU `Battles lost` · foundU `Nations discovered` · heroesU `Heroes gained`

## W25 · 영어 알림 "1 armies gather at Wirye Capital"

- 크기: 작음
- 찾을 글: `src/i18n/en.ts` 의 `'<b>{n}</b> armies gather at <b>{to}</b>`
- 고침: `<b>{n|army gathers|armies gather}</b> at <b>{to}</b> · Leaderless armies merge on arrival · At the latest in <b>{when}</b>`

## W26 · 영어 a / an 이 채워지는 말에 따라 틀린다 ("a earthen Wall" · "a 80% chance" · "A Adogan army")

- 크기: 작음
- 찾을 글: `src/i18n/report-en.ts` 의 `Work began on a ${low(what)} in` · `src/i18n/en.ts` 의 `'sn.build': 'A {what} stands at {node}'` · `src/i18n/en.ts` 의 `'bt.lossOdds': 'We had a {p}% chance to win'` · `src/i18n/en.ts` 의 `'party.occupied': 'A {foe} army is staying at {to}`
- 고침: `Work began on the ${low(what)} in …` · `The {what} at {node} is finished` · `Our chance to win was {p}%` · `An army of {foe} is staying at {to}, so they cannot go · they leave as soon as it moves`

## W27 · 영어 무덤 상자 머리글: "One of Three burial goods"

- 크기: 작음
- 찾을 글: `src/ui/realm/relics.ts` 의 `tr('rl.chestsOf', { n: countWord(t.ids.length) })`
- 고침: `n: countWord(t.ids.length).toLowerCase()` (한국어에는 영향이 없다)

## W28 · 영어 5장: 같은 장수를 Gwaeyu 와 Goeyu 로 적는다

- 크기: 작음
- 찾을 글: `src/realm/data/campaign-intros.ts` 의 `Gwaeyu’s`
- 고침: 두 줄 모두 `Goeyu’s`

## W29 · 영어 5장 이야기의 땅 이름이 지도의 이름과 다르다

- 크기: 작음
- 찾을 글: `src/i18n/places-en.ts` 의 `'부여 남쪽 수렁': 'South Buyeo Bog'` · `src/realm/data/campaign-intros.ts` 의 `Take the Western Pastures first`
- 고침: 지도 표(places-en.ts)에 맞춘다: `… from Gungnae to Biryu Riverside. Take the West Buyeo Pastures first, then …` · 여는 이야기의 mire 와 표의 `South Buyeo Bog` 는 `South Buyeo Mire` 로 하나로. content-en.ts · nations-en.ts 의 5장 글도 같이 본다

## W30 · 영어에 한글로만 있는 안내: 새 판 띠 · 저장과 불러오기가 안 된 까닭 · 브라우저 탭 제목. 한국어도 시스템 말인데 평서다

- 크기: 작음 · 한국어도
- 찾을 글: `src/ui/realm/update.ts` 의 `새 판이 올라왔습니다 · 누르면 새로 고칩니다` · `src/realm-main.ts` 의 `판이 깨져 있다: 불러오지 않았다` · `src/realm-main.ts` 의 `저장할 판이 없다` · `src/realm-main.ts` 의 `고른 판을 쓸 자리가 모자라다`
- 고침:
  - 모두 i18n 열쇠로 (`save.*` 곁에)
  - 새 판 띠 `A new version is out · Tap to refresh`
  - 「저장한 판이 깨져 있어 불러오지 못했습니다」 / `This save is damaged and could not be loaded`
  - 「저장할 판이 없습니다」 / `There is no game to save`
  - 「저장할 자리가 모자라 아무것도 바꾸지 않았습니다. 「파일로 내려받기」로 이 판을 남겨 두세요.」 / `There is not enough space, so nothing was changed. Use "Download as a file" to keep this game.` · 「없는 칸입니다」 / `That slot does not exist`
  - 「칸을 비우지 못했습니다」 / `Could not clear the slot` · 「내려받을 판이 없습니다」 / `There is no game to download` · 「파일을 만들지 못했습니다」 / `Could not create the file`
  - 파일이 너무 클 때는 이미 있는 `save.tooBig`
  - 「지금 판을 남길 자리가 모자라 판을 바꾸지 않았습니다. 「파일로 내려받기」로 지금 판을 남겨 두세요.」 / `There is no room to keep the current game, so nothing was changed. Use "Download as a file" to keep it.`
  - 「고른 판을 쓸 자리가 모자라 판을 바꾸지 않았습니다」 / `There is not enough space to open that game. Your current game is unchanged.`
  - realm.html: 영어일 때 `document.title = 'First Realms'`

## W31 · 작은 글 손질 모음 (낱말 맞추기 · 관사 · 단위)

- 크기: 작음
- 찾을 글: `src/i18n/cards-en.ts` 의 `can be hired again` · `src/i18n/cards-en.ts` 의 `(up to twice)` · `src/i18n/report-en.ts` 의 `when they reach open land` · `src/i18n/report-en.ts` 의 `The palace is now ${` · `src/i18n/woo-talk-en/kinds.ts` 의 `You have my name on it.` · `src/i18n/seat-why.ts` 의 `Already an earthen palace` · `src/i18n/en.ts` 의 `reaches full affection` · `src/i18n/en.ts` 의 `Affection filled up` · `src/i18n/en.ts` 의 `2nd century AD.` · `src/i18n/en.ts` 의 `at the training yard`
- 고침:
  - `can be recruited again` · `(up to twice as much)` · `when they reach the Wilds` · `The palace is now the ${p}!` · `You have my word on it.` · `Already an Earthwork Palace`
  - `reaches full bond` · `Bond filled up` · `2nd century CE.` · `at the training ground`
  - report-en 의 원정 줄에서 섬이면 `an expedition to the Isle of Juho`
  - 한국어 `src/realm/data/prose.ts`: 상단 다섯 줄의 `곡식 ${line.price}에` → `곡식 ${line.price}섬에` (용병 · 큰 북 · 약초 · 씨앗 · 비단. 바로 아래 줄은 섬이 있다)
