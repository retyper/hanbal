# 영어 글 검수 (2026-12-25 · pitch-lens · 읽기만 한 검수의 보고)

영어 글 검수 보고 (읽기만 함 · 파일 고친 것 없음 · 화면은 띄우지 않고 글 파일만 봄)

가장 큰 문제는 번역투가 아니라 같은 것을 여러 이름으로 부르는 것이다. 문장 하나하나는 대체로 자연스럽다. 값어치 큰 것 넷:

1. **Raid 가 네 가지 뜻이다.** 열전(Hero Raid) · 말갈 침입(Malgal raid) · 기습(Secret raid route, The raid on {node}) · 적 습격(Enemy raid)이 모두 raid 다. en.ts 에 65번 나온다.
2. **장수가 네 낱말이다.** hero 322 · commander 46 · general 43 · officer 8. 용어집(`docs/realm/I18N-GLOSSARY.md` §2)은 "General 은 쓰지 않는다"인데, 오프닝·튜토리얼·장수 탭에 general 이 남아 있다.
3. **스팀 PC 판인데 조작 말이 Tap 이다.** en.ts 에 Tap/tap 84줄, click 14줄. Tap 을 Click 으로 바꿔 주는 코드는 못 찾았다(`src` 전체 grep 0건).
4. **Sortie 가 처음 10분의 핵심 단추다.** 전략 게임 유저에게는 공군 출격 말이고, 고대 배경에 안 붙는다.

## (a) 고칠 영어 글 (값어치 순 · 같은 종류는 묶음)

파일 표시가 없으면 `src/i18n/en.ts`.

| # | 키 | 지금 | 제안 | 까닭 |
|---|---|---|---|---|
| 1 | `cn.sortie` · `tut.council.text` · `tut.win.text` · `cn.allGo` · `cn.partGo` · `cn.sorties` · `cn.hold` · `learn.council` | Sortie / All {total} sortie / Call off the sortie | **March** (단추) · All {total} march · Call off the march · "then give the order to march" | Sortie 는 현대 군사 말. `tut.march.name` 이 이미 March 라 한 낱말로 묶인다 |
| 2 | `tut.*.text` 전부 · `opening.skip` · `title.dropConfirm` · `cn.next` · `town.undo` · `call.undo` · `node.*` 의 "Tap to recall" 등 84줄 | Tap … | PC 는 **Click**, 터치는 Tap | 스팀 유저 첫 화면에 Tap 이 뜨면 모바일 이식작으로 읽힌다. `field.*` 는 `.pc`/`.touch` 로 이미 갈라 놓았다. 가르지 못하면 "Select" 로 중립화 |
| 3 | `first.raid.title` · `rb.go` · `first.raidgo.title` · `mapv.raidTag` · `mapv.raidOpen` · `rb.solo` · `rb.near` · `rb.won` | Hero Raid / Prepare for Raid / Raid / Solo Hunt / Hunt near … | 열전은 **Hunt** 로 통일(긴 이름 Hero Hunt). Prepare the Hunt · Hunt target · Hunt done this month | 한 모드에 Raid 와 Hunt 가 섞여 있고 Raid 는 뜻이 넷. 아래 "이름" 절 참고 |
| 4 | `malgal.*` · `cw.rTitle` · `road.raid` · `sn.raidOk` · `sn.raidCaught` · `node.guardTip` | Malgal raid / Enemy raid / Secret raid route | 3번을 Hunt 로 옮기면 그대로 둬도 된다. 기습 쪽만 **Ambush / Night attack** 으로 | `mapv.ourAmbush` · `as.ambush` 가 이미 Ambush |
| 5 | `detail.companions` | Choose generals | Choose heroes | 나라 고르기 화면. 용어집 위반 |
| 6 | `opening.6` | The victors did not slay the enemy's generals. They took them alive. | The victors did not kill enemy heroes. They took them alive. | 서막부터 hero 로. slay 는 고풍체 |
| 7 | `rec.jail` · `tut.persuade.what` · `tut.talk.what` · `tab.heroes.more` · `hero.noJail` · `hero.noFoe` · `hero.seenAsIs` · `hero.restH` · `hero.allSeated` · `guide.jail.1` | captive general / enemy general / Resting generals | captive hero / enemy hero / Resting heroes | 같은 탭 안에서 "Enemy heroes" 칸 이름과 "No enemy general…" 이 같이 뜬다 |
| 8 | `tut.council.what` · `learn.council` · `cn.none` · `cn.plans` · `tut.march.text` | Hear your generals out / The generals agree / Generals' plans / (the general's face) | Hear your heroes out / Your heroes agree / Battle plans · Route / (the hero's portrait) | 같음. face 는 portrait 가 게임 말 |
| 9 | `duel.howTitle` · `duel.flag` | Duel of Generals / ⚔ Hero Duel | 둘 다 Hero Duel | 한 화면에 두 이름 |
| 10 | `duel.howMaster` · `duel.guideMaster` | press Guard or Evade | press **Block or Dodge** | 단추는 `duel.guard`='Block' · `duel.evade`='Dodge' 다. 안내가 없는 단추 이름을 부른다(실제 오류) |
| 11 | `field.duel.*` · `field.cap.*` · `learn.heroMove` · `learn.fieldControls` · `field.officer.*` · `field.guide.terrain` | commander / officer | hero (적은 enemy hero) | 전장 안에서만 hero 가 commander·officer 로 바뀐다. `field.cap.caught` "Enemy commander captured" 가 사로잡기의 결정적 순간인데 다른 낱말이다 |
| 12 | `field.herowhy.5` · `field.step.3` · `field.step.3.touch` · `field.help.*` · `field.res.art` · `learn.raidControls` | art / hero art button / special skill | **Ultimate** | 용어집 §8 이 비기=Ultimate. en.ts 에 Ultimate 는 0번, art 23번, special skill 1번. "Tap the hero art button" 은 그림 단추로 읽힌다 |
| 13 | `tut.win.text` · `first.exp.text` · `exp.blurb` · `nation.newTip` · `rep.tierOpened` · `help.goal` · `acct.resetBody` | win this board / not on the board / board picker / unlocked boards | win this scenario / away from play / scenario select / unlocked scenarios / the map | 「판」 직역. 영어에서 board 는 보드게임 판만 뜻한다. `boards.title` 은 이미 scenario |
| 14 | `sel.foe` · `sel.army` · `sel.multi` · `gear.men` · `dc.draftN` · `dr.autoN` · `sp.min` · `sp.keep` · `nt.split` · `hero.menHere` · `foe.known` · `cn.decideGo` · `top.men` | {n} men | {n} troops | 용어집: 수를 셀 때 troops. men 47번. 여장수 수집 게임에서 men 은 어색하다 |
| 15 | `tab.draft.more` · `tut.draft.what` · `dc.stat` · `lw.season` · `uw.none` | village men / Men {men} / share of men | townsfolk / Manpower {men} / manpower for the season | 징병 가능한 수는 전략 게임 관례로 Manpower |
| 16 | `node.levy` · `node.status` · `hero.fxMilitia` · `node.militia` · `names.ts` traitLine.hundred · `content-en.ts` `nat.mini.miri.blurb` · `cus.byeonon.cost` | Levy / Peasant levy / Militia | **Militia** 하나로 | 용어집은 장정=Militia. 한 고을 화면에 Levy 와 Militia 가 같이 뜬다 |
| 17 | `malgal.reinforce` | recruit here | draft here | 징병은 Draft, Recruit 는 장수 등용(`hero.hire`)에만 |
| 18 | `tab.draft` · `dr.title` · `dc.*` · `todo.draft` | Draft / Drafting | 그대로 두되 판단 필요 | 관례는 Recruit 지만 이 게임은 Recruit 를 장수에 쓴다. 바꾸려면 장수 쪽을 Hire 로 옮겨야 해 범위가 크다. 지금 구분을 지키는 쪽을 권한다 |
| 19 | `rec.idleBuild` · `node.handsNote` · `dc.noWood`(이건 timber) · `content-en.ts` `work.lumber.does` | {wood} wood / iron, wood, salt | timber | 자원 이름은 Timber. wood 5번이 섞였다 |
| 20 | `content-en.ts` `work.lumber.does` | Marines need wood | Navy needs timber | Marines 는 여기 한 번뿐. 병종 이름은 Navy |
| 21 | `content-en.ts` `work.lumber.name` · `uw.boat` | Carpenters' village / carpenter village | **Lumber Camp** | 건물 이름이 두 꼴. village 는 땅 종류(Village)와 겹친다 |
| 22 | `content-en.ts` `work.yard.name` | Recruits' village | **Muster Ground** | 뜻이 안 잡힌다. Barracks 는 시대에 안 맞는다 |
| 23 | `content-en.ts` `work.housing.name` · `mapv.crowdTip` · `node.houseGo` | Pit-house village / hut village / pit houses | **Pit Houses** 하나로 | 한 건물이 세 이름 |
| 24 | `content-en.ts` `work.office.name` | Magistrate hall | Town Hall (또는 Elders' Hall) | magistrate 는 중국·조선 관리 느낌이라 원삼국에 안 맞는다 |
| 25 | `content-en.ts` `work.jeotgal.name` | Salted-fish store | Fish Cellar | store 가 가게로 읽힌다 |
| 26 | `content-en.ts` `work.ranch.name` · `uw.horse` · `dc.horseNone` | Horse ranch / pastures (farm the broad fields) | **Horse Pasture** 하나로 | ranch 는 서부 말. `dc.horseNone` 은 다른 건물처럼 읽힌다 |
| 27 | `content-en.ts` `work.*.name` 전부 · `names.ts` build · `defName.*` | Rice paddies · Earthen wall · Pit traps (sentence case) | Rice Paddies · Earthen Wall · Pit Traps (Title Case) | 건물·시설 이름은 고유 이름처럼. `wonder.*` 는 이미 Title Case 다 |
| 28 | `content-en.ts` `work.market.does` · `work.housing.does` · `work.office.does` · `town.tier` | (per level) / Tier {n} | per tier | 건물 단계가 level 과 tier 로 갈렸다. 장수는 Lv, 건물은 Tier 로 |
| 29 | `content-en.ts` `work.market.does` · `todo.market` · `mapv.caravanTip` | Traveling merchants / Wandering caravan | caravan 하나로 | 같은 것 |
| 30 | `call.plus` · `call.plusPeople` · `dc.stat` · `dc.hh` · `town.tipHouses` · `malgal.damage` · `gn.hh` · `mapv.crowdTip` · `content-en.ts` `card.flood.*` | houses / households / homes / families | **households** (좁은 칸은 "homes") | 인구 단위가 넷이다. houses 72 · households 29 · homes 25 |
| 31 | `sel.lowRations` · `tf.left` · `tf.out` · `sel.rations` · `mc.ration` | Food for {n} / Out of food / Rations for {left} | Rations for … / Out of rations | 군대가 먹는 것은 Rations, 창고에 있는 것은 Grain. Food 는 빼기 |
| 32 | `mc.treasury` · `bt.bank` · `next.grainIn` · `rec.wonder` · `call.silo` · `sline.autumn` | Treasury / To the Treasury / storehouse / Granary / granaries | **Granary** 하나로 (To the Granary) | 곡식 창고가 세 이름. Treasury 는 돈 창고라 이 게임에 없다 |
| 33 | `lw.cap` · `party.other` · `pal.later` · `content-en.ts` `work.smithy.does` · `titleMean.*` | realm | 플레이어 나라는 nation, 78국을 묶어 부를 때만 realms | realm 71 · nation 99 · kingdom 11. 용어집은 나라=Nation |
| 34 | `opening.2` · `opening.3` · `opening.8` 대 `opening2.M6.2` | seventy-eight kingdoms / seventy-eight realms | 둘 다 **seventy-eight realms** | 두 서막이 다른 낱말. 제목이 First Realms 다. 상점 초안(`STEAM-STORE.md`)도 kingdoms 라 같이 맞출 것 |
| 35 | `mc.isolated` · `era.yeongnam` | This settlement / neighboring settlements | This town / neighboring towns | settlement 3번뿐. Settlers(개척단)와 헷갈린다 |
| 36 | `first.chief.title` · `node.chiefComes` · `hero.heldTowns` · `mapv.govHere` | Town Warden / town warden / keeper / Governs this town | **Governor** (governs) | 한 자리가 warden·keeper·governs. 전략 게임 말은 Governor |
| 37 | `first.chief.text` | improve its harvest and house growth | raise its harvest and population growth | house growth 직역 |
| 38 | `content-en.ts` `lvl.line.1` | Normal: as designed | Normal: the intended challenge | 직역투 |
| 39 | `content-en.ts` `lvl.line.2` | A bit hard: … | Challenging: … | 난이도 말투 |
| 40 | `content-en.ts` `lvl.name.2` | Great Clan Lord | Clan Lord | 다음 칸이 King, Great King 이라 Great 가 겹친다 |
| 41 | `tp.tutorial` 대 `content-en.ts` `lvl.name.0` | village chief / Village Elder | 한쪽으로 (Village Elder) | 같은 칭호 두 이름 |
| 42 | `tp.locked` 대 `rep.tierOpened` | previous age / era | era 하나로 | |
| 43 | `title.annals` · `top.logAria` · `more.export` | My History / Past records / Export records | Chronicle / Chronicle / Export chronicle | My History 는 브라우저 방문 기록 같다. `hero.annal` 이 이미 chronicles |
| 44 | `more.omake` | Martial Arts Gallery | Gallery | 무술 게임으로 읽힌다 |
| 45 | `title.learnFirst` | Onjo's First Campaign | Tutorial: Onjo's First Campaign | 처음 온 사람은 Onjo 를 모른다. 튜토리얼인지 한눈에 |
| 46 | `boards.modeFreeDesc` | Choose a nation and contend for the land. | Choose a nation and fight for the peninsula. | contend for the land 는 문어투 |
| 47 | `title.new` · `next.month` · `fmn.go` · `town.seeInside` 대 `detail.start` · `boards.title` · `boards.freeTitle` · `field.go` · `node.guard` · `node.sendScout` · `call.open` | New Game · Next Month · Start Battle 대 Start game · Free play · Start battle · Raise alert | 단추·탭·제목은 **Title Case**, 설명 줄은 sentence case | 섞였다. `field.go` 'Start battle' 과 `fmn.go` 'Start Battle' 은 같은 단추가 두 꼴 |
| 48 | `bt.kills` 대 `field.res.killed` | Enemies Routed / Enemies defeated: {n} | Enemies Defeated | 같은 숫자의 이름이 둘. routed 는 도망친 수로 읽힌다 |
| 49 | `bt.take` · `bt.underdog` · `bt.underdogWon` · `bt.robbed` | Town Taken / Against the Odds / Turned the tide / Supplies Lost | Town Captured / Against the Odds / Tide Turned / Grain Lost | 판 안에서 대소문자가 섞였고 `bt.robbedIron` 'Iron Lost' 와 짝이 안 맞는다 |
| 50 | `bt.go` 대 `woo.ok` · `rep.ok` · `pl.confirm` | Continue / OK | 결과 창은 Continue, 알림은 OK 로 규칙만 정하기 | |
| 51 | `rb.news.rise` · `rb.news.fall` | morale {amount} pp | Morale {amount} | pp 는 통계 용어 |
| 52 | `rb.rest` | {n} {turn}(s) | {n\|month\|months} 꼴로 | (s) 는 미완성으로 보인다 |
| 53 | `spirit.send` | Send Instead | Send a Hero | 무엇 대신인지 안 보인다 |
| 54 | `todo.wish` | Order ✦ | 원문 확인 필요 | 뜻을 못 짐작했다 |
| 55 | `field.g.0` · `names.ts` grp.front 대 `field.guide.gateMouse` · `field.guide.gateTouch` | Front line / Frontline | Front Line | 두 꼴 |
| 56 | `field.big.volley` · `field.card.volley` 대 `field.help.pc.stance` | Volley / arrow rain | Volley | 한 명령 두 이름 |
| 57 | `field.i.open` · `field.tipGood.charge` · `field.tipBad.hold` · `field.big.direct` · `hw.l.flag` | Open path / Open lines / Open line / open ranks / Open Ranks | **Open Ranks** | 한 대형이 다섯 꼴. 상성 설명에서 치명적 |
| 58 | `field.i.hold` · `field.tipBad.charge` · `field.mvp.stand` · `hw.l.flag` | Hold / Hold line / Stand / Phalanx | 대형은 **Hold**, 한 번 버티기는 Last Stand | 가위바위보(Hold · Charge · Open Ranks)가 화면마다 이름이 다르다 |
| 59 | `field.card.big` · `field.help.pc.stance` | Big moves | Tactics | 유치하게 들린다 |
| 60 | `field.res.head.win.blades` · `field.res.regroup` · `field.mvp.box` | blade squads / Squads / block / unit | melee units / Units | blade squads 는 없는 말. unit 하나로 |
| 61 | `fmn.kind.*` · `fmn.val.*` 대 `names.ts` unit | Shields · Spears · Bows / Shieldmen · Spearmen · Archers | 병종 이름으로 (Shieldmen 등) · `fmn.val.bow` 는 Archer attack +{n}% | 편성 화면만 다른 이름 |
| 62 | `fmn.go.part` · `fmn.go.none` | Start Battle as Is / Start without Formation | Start Anyway / Skip Formation | 단추가 길다 |
| 63 | `ud.pike` | Strong: cavalry (stops a charge just by standing), holding ground · Weak: archers, cannot break shieldmen | Strong vs: cavalry, holding ground · Weak vs: archers, shieldmen | 길고 꼴이 안 맞는다. `ud.catapult` 도 "Strong vs / Weak vs" 로 |
| 64 | `names.ts` grade 대 `content-en.ts` relic.tier | Precious · Legend / Legendary | Common · Uncommon · Rare · Epic · Legendary | 수집 게임 유저가 아는 등급 사다리. Good · Precious 는 등급으로 안 읽힌다. Legend 와 Legendary 가 갈렸다 |
| 65 | `lore.*` 15줄 · report-en.ts 2 · round-en.ts 2 등 | 『Samguk Sagi』 · 『Records of the Three Kingdoms』, Dongijeon | *Samguk Sagi* 또는 줄 끝에 ", Samguk Sagi" · "Account of the Eastern Peoples" | 영어 글에 한중일 낫표가 남았다. 영어 글꼴에서 깨질 수 있다. Dongijeon 은 풀이 없음 |
| 66 | `lore.5` 대 cards-en.ts · content-en.ts | the Wae / Wa | Wa | 두 표기 |
| 67 | `node.militia` | {lo}~{hi} | {lo}–{hi} | 물결표 범위는 한국식 |
| 68 | `content-en.ts` `ch.samseonghyeol.name` | Samseonghyeol | Cave of the Three Clans | 읽지도 뜻을 짐작하지도 못한다. 다른 장 이름은 다 뜻이 있다 |
| 69 | `content-en.ts` `ch.namusaja.goal` | Usan surrenders without a fight | Make Usan surrender without a fight | 다른 목표는 다 명령형 |
| 70 | `content-en.ts` `ch.mahan.hook` · `nat.mahan.mokji.blurb` | a small realm inside its fence | a small nation within its borders | 직역 |
| 71 | `first.rite.text` · `names.ts` nodeKind.sodo · `sign.sotdae` | the sodo / Sodo · shrine / the Sodo | 늘 대문자 **Sodo**, 첫 등장에 "Sodo (sacred grove)" | 풀이가 한 곳에만 있다. `spirit.*` 는 sacred grove 라고만 해서 같은 곳인지 모른다 |
| 72 | `sign.jangseung` · `sign.cairn` | totem poles / shrine cairn | guardian posts (jangseung) | 열전 쪽은 Jangseung Post. totem 은 북미 말 |
| 73 | `tut.talk.text` · `woo.*` | Heart Wall | **Resolve** (The Resolve bar) | Heart Wall 은 직역이다. `tut.talk.what` 이 이미 "break down the general's resolve" 라고 쓴다 |
| 74 | `hero.persuade` · `tut.persuade.name` · `tut.persuade.text` · `woo.title` | Win over / Persuade / Prison Parley | 동작은 **Win Over**, 장면은 Parley | 단추 이름과 튜토리얼 단계 이름이 다르다. 튜토리얼이 "Win over" 를 누르라는데 단계 이름은 Persuade |
| 75 | `date.month` | Yr {y}, Mo {m} | Y{y} M{m} | Mo 는 낯설다 |

## 이름: 열전의 영어 이름

후보
① 열전 / **Hunt** (긴 이름 Hero Hunt) — 4자. 이미 `rb.solo` 'Solo Hunt' · `rb.won` 'Hunt near {place} complete' · `first.raid.text` "hunts the boss" 로 게임이 스스로 쓰고 있다. 설화 괴물 사냥과 맞는다. 소리 내면 한 음절이라 단추에 선다. / 약점: 한 낱말만으로는 검색에 안 걸리지만 모드 이름이라 상관없다.
② 열전 / Hero Raid — 지금 이름. MMO 유저에게 "보스전"으로 바로 읽힌다. / Raid 가 말갈 침입·기습·적 습격과 겹친다. 지도에 "Raid" 꼬리표(`mapv.raidTag`)와 "Malgal raid warning" 이 같이 뜨면 내가 치는 것인지 맞는 것인지 모른다.
③ 열전 / Hero Chronicles — 상점 초안의 이름. 한국어 뜻에 가깝다. / 도감·기록으로 읽혀 액션 모드인지 모른다. `hero.annal` 'Tales in the chronicles' 와 겹친다. 15자라 단추에 안 들어간다.
④ 열전 / Solo Hunt — "한 명이 싸운다"가 이름에 들어 있다. / 두 낱말이고 Solo 가 싱글플레이로도 읽힌다.
⑤ 열전 / Trial — 5자. / `raid.palisade.awakeNote` 의 닫힌 "Awakening Trial" 과 겹친다.

충돌검사
- `src/i18n/en.ts:300-301` Solo Hunt · `:353-354` Hunt near {place} complete · `:358` hunts the boss · `src/i18n/en-f30.ts:27` Hunt completed near this town. 모두 열전 자신이다.
- `src/i18n/content-en.ts:17` 온조가 "saying he goes to hunt" 는 본문 글이라 충돌 아님.
- Raid 쪽: `en.ts:305-325` malgal.* · `:1801` road.raid · `:2137-2139` sn.raid* · `:2289` cw.rTitle · `:823` node.guardTip.

1등 **Hunt** — 게임이 이미 그렇게 부르고, 겹치는 말이 없다. Raid 를 침입 뜻 하나로 돌려줄 수 있다.
반려 Hero Chronicles — 상점 글과 게임 글이 다른 이름이 되고, 읽는 모드로 오해시킨다.

## (b) 낱말 통일안

| 가리키는 것 | 늘 이 말 | 쓰지 않을 말 |
|---|---|---|
| 장수 | Hero (적은 enemy hero) | general · commander · officer |
| 군사 수 | troops | men · soldiers(산문에서만) |
| 징병 가능한 수 | Manpower | men · share of men |
| 장정 | Militia | Levy · Peasant levy |
| 군사 뽑기 | Draft | recruit |
| 장수 등용 | Recruit | hire |
| 사로잡은 장수 설득 | Win Over (장면은 Parley) | Persuade · talk into |
| 마음의 벽 | Resolve | Heart Wall |
| 출진 단추 | March | Sortie |
| 열전 | Hunt | Raid · Chronicles |
| 침입 | Raid | (열전에 쓰지 않기) |
| 기습 | Ambush | secret raid |
| 비기 | Ultimate | art · special skill |
| 78국을 묶어 | realms | kingdoms |
| 내 나라 · 남의 나라 | nation | realm · kingdom(칭왕 뒤만) |
| 고을 | town | settlement |
| 마을 | village | (건물 이름에 쓰지 않기) |
| 빈땅 | 용어집은 Wilds 인데 글은 empty land 15번 · Wilds 0번. 하나로 정할 것 (Wilds 권함) | |
| 인구 단위 | households | houses · homes · families |
| 곡식(창고) | Grain | food |
| 군량 | Rations | food |
| 곡식 창고 | Granary | storehouse · Treasury |
| 나무 | Timber | wood |
| 고을 맡은 장수 | Governor | warden · keeper |
| 건물 단계 | Tier | level |
| 장수 단계 | Lv | |
| 상단 | Caravan | traveling merchants |
| 판 | scenario (지도는 map) | board |
| 기록 | Chronicle | My History · records · annals |
| 전장 단위 | unit | squad · block |
| 대형 셋 | Hold · Charge · Open Ranks | Hold line · Phalanx · Open path · Open line |
| 화살 비 | Volley | arrow rain |
| 앞줄 | Front Line | Frontline |
| 고르기 | Select (PC) | pick 64번과 섞임 |
| 누르기 | Click (PC) · Tap (터치) | |
| 소도 | Sodo (첫 등장에 sacred grove) | sodo |
| 왜 | Wa | Wae |
| 등급 | Common · Uncommon · Rare · Epic · Legendary | Good · Precious · Legend |

## (c) 소개문 · 훅

지금 초안(`docs/realm/STEAM-STORE.md` §0)의 "Gacha-quality heroes. No gacha." 는 반려를 권한다. 스팀 유저에게 gacha-quality 는 칭찬이 아니고, 한 줄에 gacha 가 두 번이라 게임이 아닌 것으로 자기를 말한다. 초안의 "Two hundred heroes" 는 숫자를 확인하지 못해 아래 안에는 넣지 않았다.

### 한 문장 (훅)

① **In ancient Korea, you don't roll for heroes. You capture them.** — 뽑기 없음과 사로잡기를 동사 둘로 말한다. 장르 낱말이 없다.
② **The hero you want is leading the other army. Go take her alive.** — 수집 대상이 적이라는 것, 여장수가 있다는 것, 할 일이 한 문장에 있다.
③ **Beat her in a duel, capture her, win her over, and she fights for you.** — 게임의 차례 그대로다. 예고편 자막으로 쪼개 쓸 수 있다.

1등은 ②. 듣는 사람이 "어떻게 잡는데"를 되묻게 되고, 그 답이 게임이다. ①은 gacha 를 아는 사람에게만 통한다.

### 짧은 소개 (300자 안)

A. 사로잡기 먼저 (257자)
> Ancient Korea, seventy-eight rival realms. Command real-time battles, duel enemy heroes, and take them alive. Win your captives over and they fight for you. Awaken them by hunting the beasts of Korean legend. No gacha: every hero is earned on the battlefield.

B. 시대 먼저 (약 270자)
> Before Korea's Three Kingdoms, there were seventy-eight small realms. Pick one and make it a kingdom. Lead your army in real-time battles, beat rival heroes in duels, capture them and win them over. Then send them alone against the Nine-Tailed Fox.

C. 수집 먼저 (약 250자)
> A strategy game about collecting heroes the hard way. In the seventy-eight realms of ancient Korea, the heroes you want are leading the other army. Beat them in real-time battle or a one-on-one duel, capture them, win them over, and awaken them.

권하는 것은 A. 일곱 가지(78국 · 실시간 전장 · 일기토 · 사로잡기 · 내 편 · 각성 · 열전 보스)가 다 들어가고 문장마다 동사가 있다. B 는 "Three Kingdoms" 가 중국 삼국지로 읽힐 위험이 있어 Korea's 를 꼭 붙여야 한다. C 는 장르 낱말로 시작해 목록에서 덜 걸린다.

세 안 모두 여장수를 글로 말하지 않았다. `STEAM-STORE.md` §3 의 판단(스크린샷으로 보인다)을 따랐다.

## 말할 수 있는 순간

있다. "지난 계절 나를 이긴 적장이 지금 내 기병을 이끈다"가 친구에게 할 말이다. 화면 이름도 있다(`field.cap.caught` · `woo.title`).

문제는 그 순간의 이름이 화면마다 다르다는 것이다. 전장에서는 "Enemy commander captured", 장수 탭에서는 "Captives" 와 "enemy general", 단추는 "Win over", 튜토리얼 단계는 "Persuade", 장면은 "Prison Parley", 막대는 "Heart Wall" 이다. 한 사건에 낱말이 여섯이면 남에게 옮길 말이 안 생긴다. **Capture → Win Over → Awaken** 세 동사로 잠그고, 훅·예고편 자막·단추가 같은 말을 쓰게 하면 된다.

## (d) 못 본 범위

- **화면을 띄우지 않았다.** 글이 단추·탭에서 실제로 넘치는지는 재지 않았다. 길이 지적은 글자 수로만 한 것이다.
- **한글 원문(`ko.ts`)과 줄마다 대조하지 않았다.** 뜻이 틀리게 옮겨졌는지는 못 봤다. 54번(`todo.wish`)이 그 예다.
- en.ts 4,365줄 가운데 읽은 것은 1~410줄, 1806~1990줄, 그리고 키 묶음 grep(boards · detail · tut · learn · first · tab · cn · sel · dr · dc · node · town · hero · duel · pal · field · fmn · bt · tp · era). **안 읽은 것:** `war.*`(합 전투 약 500줄) · `scheme.*` · `dip.*` · `night.*` · `guide.*` · `agenda.*` · `feel.*` · `lab.*`.
- 통째로 읽은 파일: `en-f30.ts` · `content-en.ts` · `names.ts`. **안 연 파일:** `en-raid.ts` · `raid-en.ts` · `report-en.ts` · `round-en.ts` · `cards-en.ts` · `chief-en.ts` · `customs-en.ts` · `hire-en.ts` · `relics-en.ts` · `woo-talk-en/` · `roman.ts`. `story-en.ts` 는 앞 40줄만.
- **로마자 이름**은 `roman.ts` 를 안 열어서 장수·고을 이름 전체가 읽히는지 못 봤다. 본 것 가운데 걸리는 것은 Samseonghyeol · Jamyeonggo · Dongijeon 셋.
- 문서: `VISION.md` 는 앞 60줄, `LAUNCH-PLAN.md` 는 앞 70줄(줄마다 260자까지), `STEAM-STORE.md` 는 앞 80줄. **`STEAM-RELEASE.md` 는 출력이 잘려 앞 2KB(상태 · 등급 방향 · 요건 표)만 봤다.**
- 낱말 수는 `en.ts` 만 센 것이고 대소문자 무시 부분 일치라 어림값이다(예: nation 은 neighboring nation 포함).

관련 파일
- D:/에셋창고/tmp/wt-1221/src/i18n/en.ts
- D:/에셋창고/tmp/wt-1221/src/i18n/en-f30.ts
- D:/에셋창고/tmp/wt-1221/src/i18n/content-en.ts
- D:/에셋창고/tmp/wt-1221/src/i18n/names.ts
- D:/에셋창고/tmp/wt-1221/docs/realm/I18N-GLOSSARY.md
- D:/에셋창고/tmp/wt-1221/docs/realm/STEAM-STORE.md
- D:/에셋창고/tmp/wt-1221/docs/realm/LAUNCH-PLAN.md
