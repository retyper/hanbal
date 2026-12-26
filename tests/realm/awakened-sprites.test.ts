import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { GEN_OWN, genArtOf, generalSprite } from '../../src/realm/data/art.ts'
import { AWAKENED_BY_BASE, AWAKENED_ANIM } from '../../src/realm/data/awakenedSpritesGenerated.ts'
import { DUEL_ATLASES, fighterMotion } from '../../src/duel/fighter-motion.ts'
import { idlePlan, usesCompanion } from '../../src/raid/hero-idle.ts'

// 12-24 형 「서기와 공격 그림이 안 맞는다」: 서기와 다른 옷·몸으로 그려진 덧 띠 칸을 계획에서 뺀 띠들(아로 + tools/out/hero44/table.md 의 59) — 각성·비각성 가운데 한쪽만 뺀 짝은 계획이 달라도 된다
const REROUTED_1224=new Set(['base-g-17-saro-isageum','aw1-areum','aw1-bakdal','aw1-base-g-57-bihwa-neup','aw1-base-w-06-buyeo-huntress','aw1-base-w-08-mahan-warrior','aw1-base-w-102-garak-dana','aw1-base-w-29-golpo-janmul','aw1-base-w-48-mujin-mudeung','aw1-base-w-61-iseo-sinae','aw1-base-w-71-yeonna-neoul','aw1-beomi','aw1-dokmudeom','aw1-goeun','aw1-yucheongan','base-g-08-veteran','base-g-22-ungcheon-gomnae','base-g-27-maek-maekdol','base-g-30-gwanna-soemoe','base-g-32-uga-sodu','base-g-51-biryuna-mulgyeol','base-g-54-mokji-mahan','base-g-55-saro-bakdal','base-g-57-bihwa-neup','base-g-61-heomcheuk-bawi','base-g-62-gammun-gamnamu','base-g-63-heomcheuk-beogeum','base-g-67-gosaburi-buri','base-g-68-baekje-onnuri','base-g-68-mujin-bitgoeul','base-g-84-wander-seoneul','base-w-08-mahan-warrior','base-w-10-pirate-captain','base-w-102-garak-dana','base-w-12-court-dancer','base-w-13-young-archer','base-w-14-feast-spy','base-w-17-mahan-pearl-diver','base-w-18-jinhan-salt-widow','base-w-22-dongye-tiger-huntress','base-w-24-apdok-queen','base-w-26-iseo-tomboy-general','base-w-27-mokji-jinha','base-w-29-golpo-janmul','base-w-39-gosaburi-galmae','base-w-40-mujin-munui','base-w-41-hwanna-beodeul','base-w-43-uga-nuri','base-w-46-geonma-maru','base-w-48-mujin-mudeung','base-w-53-hwanna-gabi','base-w-61-iseo-sinae','base-w-64-miri-dallae','base-w-71-yeonna-neoul','base-w-72-eumjeup-beol','base-w-75-daegaya-soemoe','base-w-76-gampyeong-baetsagong','base-w-79-yangmaek-solmae','base-w-80-usan-gangchi','base-w-81-byeokjin-byeolbit'])
// 12-25 눈 검수: 덧 띠가 아예 딴사람(얼굴·옷·무기)이라 본 띠만 쓰는 장수들
const OWN_STRIP_1225=['base-g-04-jinhan-giant','aw1-base-w-48-mujin-mudeung','base-g-32-uga-sodu','base-g-05-mahan-chieftain','aw1-baram','aw1-mdallae','aw1-base-g-58-usan-uhae','base-g-24-wansan-onsan','aw1-sori','base-g-44-maga-malgup','base-g-35-dabeol-dalgu','base-g-37-eumjeup-jeup','base-g-84-wander-seoneul','base-w-05-baekje-queen','base-w-06-buyeo-huntress','base-w-48-mujin-mudeung','base-g-61-apdok-ap','base-w-10-pirate-captain','base-w-22-dongye-tiger-huntress','base-w-34-chopal-deulme','base-w-53-hwanna-gabi','base-g-60-eupcha-hangyeol','base-g-63-chopal-yeoul','base-g-68-baekje-onnuri','base-w-81-byeokjin-byeolbit','base-g-53-baekje-haeru','base-g-49-goguryeo-sona','base-g-54-mokji-mahan','base-g-52-tamna-oreum']
for(const k of [...OWN_STRIP_1225,'aw1-base-w-71-yeonna-neoul',
  // 공격 여섯 칸을 새로 그려 덧 띠 대신 본 띠로 (Codex h1225g)
  'aw1-halla','aw1-sincheongan','aw1-base-g-55-saro-bakdal','base-g-03-sea-trader','aw1-base-g-03-sea-trader','aw1-base-w-34-chopal-deulme'])REROUTED_1224.add(k)
// 12-26: 쓰러짐·버릇·일어남을 새로 그린 장수는 덧 띠 칸 번호가 비각성과 다르다 — 같아야 하는 것은 공격의 박자·맞히는 칸뿐
const beat=(p:unknown)=>{const a=(p as {attack?:{times:readonly number[];hit:number}}|null)?.attack;return a===undefined?null:{times:a.times,hit:a.hit}}
const samePlan=(key:string,base:string,plan:unknown,basePlan:unknown)=>{if(!REROUTED_1224.has(key)&&!REROUTED_1224.has(base))assert.deepEqual(beat(plan),beat(basePlan),`${key}: 박자·맞히는 칸이 비각성과 같다`)}

test('12-24 에 덧 띠 칸을 뺀 띠는 지금도 덧 띠 묶음 하나 이상을 안 쓴다 (짝과 계획이 달라도 되는 까닭이 그대로다)',()=>{
  // 목록에 있다는 것만으로 면제하지 않는다 — 공격·버릇·맞음·일어남·쓰러짐을 다시 모두 덧 띠 칸(20 이상)으로 그리는 띠는 이 목록에서 빼고 짝과 같은 계획으로 돌아가야 한다.
  // 「공격을 본 띠 칸으로만」은 60 가운데 48 만 맞다 — 열둘(해적 두목 · 무등 · 가비 …)은 공격은 덧 띠 그대로 두고 버릇·맞음·일어남 쪽을 뺐다
  const onCompanion=(cells:readonly number[]|undefined)=>!!cells&&cells.some(c=>c>=20)
  for(const key of REROUTED_1224){
    const plan=idlePlan(`anim-px/gen-${key}.png`)
    assert.ok(plan!==null,`${key}: 계획 줄`)
    const groups=[plan.attack?.cells,plan.quirk,plan.hurt,plan.rise,plan.fall]
    assert.ok(groups.some(g=>!onCompanion(g)),`${key}: 다섯 묶음을 모두 덧 띠로 그린다 — 목록에서 빼라`)
  }
})

const hero=(id:string,ascended?:boolean)=>({id,...(ascended===undefined?{}:{ascended}),look:'w' as const,traits:[],mu:5,tong:5,ryak:5,chi:5,deok:5})

test('awakening switches only installed variants and preserves every base/alias fallback',()=>{
  for(const [id,base] of Object.entries(GEN_OWN)){
    assert.equal(generalSprite(hero(id)),base)
    assert.equal(generalSprite(hero(id,false)),base)
    assert.equal(generalSprite(hero(id,true)),AWAKENED_BY_BASE[base]??base)
  }
  assert.equal(generalSprite(hero('unknown',true)),'w-spear')
})

test('awakened variants use complete private battle and duel sheets with interruptible hit/guard/stagger',()=>{
  // 11-18: 열 명에서 늘어난다 (tools/sprite-kit/aw1-intake.py 가 한 명씩 넣는다)
  assert.ok(Object.keys(AWAKENED_BY_BASE).length>=10)
  for(const key of Object.values(AWAKENED_BY_BASE)){
    const art=genArtOf(key), atlas=DUEL_ATLASES[key]!
    assert.equal(art.kind,key);assert.ok(existsSync('public/realm/'+art.file))
    // 새 방식 띠(본 띠 20 + 덧 띠 · 서기 계획 있음 · 11-30 AWL)는 겨루기도 도트 띠(anim-px · duel/view.ts PX_DUEL)를 쓴다 → 그 띠를 잰다
    const plan=idlePlan(`anim-px/gen-${key}.png`)
    if(usesCompanion(plan))assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
    const png=readFileSync(plan?`public/realm/anim-px/gen-${key}.png`:`public/realm/duel/sprites/gen-${key}.png`)
    assert.equal(png.readUInt32BE(16),Math.round(art.ar*160)*20)
    assert.equal(png.readUInt32BE(20),160)
    // 서기 그림: 옛 열 명은 셋(0·1·2·1) · 띠 차례로 받은 판(aw1-intake)은 넷
    assert.equal(atlas.cells,20);assert.ok(new Set(atlas.idle).size>=3)
    for(const frame of [...atlas.idle,...atlas.attack,...atlas.windup,...atlas.guard,...atlas.stagger,atlas.hit,atlas.dead])assert.ok(Number.isInteger(frame)&&frame>=0&&frame<20,`${key}/${frame}`)
    for(const kind of ['idle','windup','attack','guard','stagger','hit'] as const){
      for(const t of [0,120,650,1300,1950]){
        const motion=fighterMotion(atlas,{kind,t0:0},t,false)
        assert.ok(motion.frame>=0&&motion.frame<20,`${key}/${kind}/${t}`)
      }
    }
    assert.equal(fighterMotion(atlas,{kind:'hit',t0:0},10,false).frame,atlas.hit)
    assert.equal(fighterMotion(atlas,{kind:'guard',t0:0},10,false).frame,atlas.guard[0])
  }
})

test('archer awakening keeps ranged animation; a hero without an installed awakened strip stays on the base strip',()=>{
  for(const base of ['mir','dangung','jumong'])assert.equal(AWAKENED_ANIM[AWAKENED_BY_BASE[base]!]!.bow,true)
  for(const base of ['haebi','soseono','ara'])assert.ok(!AWAKENED_ANIM[AWAKENED_BY_BASE[base]!]!.bow)
  // 각성 띠는 비각성 띠와 같은 무기 갈래다 (활이면 활 · 아니면 아님)
  for(const [base,key] of Object.entries(AWAKENED_BY_BASE))assert.equal(!!AWAKENED_ANIM[key]!.bow,!!genArtOf(base).bow,`${base} → ${key}`)
  // 알영: 11-14 판은 보류였다 · 새 판이 통과해 들어오기 전에는 비각성 띠 그대로
  if(AWAKENED_BY_BASE.aryeong===undefined)assert.equal(generalSprite(hero('sr-aryeong',true)),'aryeong')
})

test('AWR 3rd batch: heroes without an awakened strip now switch to the new strip; the two Neoul stay on the base strip',()=>{
  // 12-01 tools/out/aw1-line/install/awr3-install.py · 산지기 너울(hneoul)·뱃사람 너울(tneoul)은 활·공격 칸이 비각성 옷 임시라 넣지 않았다
  for(const base of ['beom','aryeong','danbi','mulsae','beomi','songbi','mulbeom','base-w-102-garak-dana','yucheongan','darae','haesol','base-w-64-miri-dallae','base-w-17-mahan-pearl-diver','base-w-10-pirate-captain','soebi','base-w-23-usisan-whale-queen','base-w-24-apdok-queen','areum']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    assert.ok(idlePlan(`anim-px/gen-${key}.png`)!==null,`${key}: 계획 줄`)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
  for(const base of ['hneoul','tneoul'])assert.equal(AWAKENED_BY_BASE[base],undefined)
})

test('AWR 5th batch: twelve heroes switch to the new strip with the base plan; Galmae and Hyemi stay on the base strip',()=>{
  // 12-01 tools/out/aw1-line/install/awr5-install.py · 갈매·혜미는 활 칸이 비각성 옷 임시라 넣지 않았다
  for(const base of ['base-w-40-mujin-munui','nuri','bakdal','halla','base-w-71-yeonna-neoul','eomni','base-w-41-hwanna-beodeul','soenun','base-w-43-uga-nuri','sogeumbi','base-w-79-yangmaek-solmae','base-w-80-usan-gangchi']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    const plan=idlePlan(`anim-px/gen-${key}.png`), basePlan=idlePlan(`anim-px/gen-${base}.png`)
    assert.ok(plan!==null&&basePlan!==null,`${key}: 계획 줄`)
    samePlan(key,base,plan,basePlan)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
  for(const base of ['base-w-39-gosaburi-galmae','hwalmi'])assert.equal(AWAKENED_BY_BASE[base],undefined)
})

test('AWM 1st batch: nine male heroes switch to the new strip with the base plan',()=>{
  // 12-01 tools/out/aw1-line/install/awm1-install.py · 마려는 공격 칸이 비각성 옷 임시라 넣지 않았다
  for(const base of ['ogan','base-g-63-heomcheuk-beogeum','base-g-88-wander-soeul','alpyeong','daeso','odogan','adogan','musoe','ocheongan']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    const plan=idlePlan(`anim-px/gen-${key}.png`), basePlan=idlePlan(`anim-px/gen-${base}.png`)
    assert.ok(plan!==null&&basePlan!==null,`${key}: 계획 줄`)
    samePlan(key,base,plan,basePlan)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
  assert.equal(AWAKENED_BY_BASE['maryeo'],'aw1-maryeo') // 12-14 동작 전부를 새로 그렸다
})

test('AWM 2nd batch: male heroes switch to the new strip with the base plan; Gamnamu and Dalgu stay on the base strip',()=>{
  // 12-01 tools/out/aw1-line/install/awm2-install.py · 감나무는 활 판·개성 판이 비각성 임시 · 달구는 서기 ↔ 공격 첫·끝 칸이 튐(+14 · -15)
  for(const base of ['yeodogan','base-g-55-saro-bakdal','base-g-19-sabeol-veteran','base-g-27-maek-maekdol','yusugan','maro','base-g-63-chopal-yeoul','base-g-26-gampyeong-gaetbeol']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    const plan=idlePlan(`anim-px/gen-${key}.png`), basePlan=idlePlan(`anim-px/gen-${base}.png`)
    assert.ok(plan!==null&&basePlan!==null,`${key}: 계획 줄`)
    samePlan(key,base,plan,basePlan)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
  for(const base of ['base-g-62-gammun-gamnamu','base-g-35-dabeol-dalgu'])assert.equal(AWAKENED_BY_BASE[base],undefined)
})

test('AWM 3rd batch: eight male heroes switch to the new strip with the base plan; Gwahama and Onsan stay on the base strip',()=>{
  // 12-01 tools/out/aw1-line/install/awm3-install.py · 과하마는 활 판 거절 · 온산은 단검 앞 판 거절(둘 다 비각성 임시 칸)
  for(const base of ['base-g-70-siljik-pado','base-g-67-gosaburi-buri','base-g-65-sangdang-soemangchi','base-g-54-mokji-mahan','base-g-49-goguryeo-sona','base-g-58-usan-uhae','base-g-51-biryuna-mulgyeol','base-g-48-gwanna-musoe']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    const plan=idlePlan(`anim-px/gen-${key}.png`), basePlan=idlePlan(`anim-px/gen-${base}.png`)
    assert.ok(plan!==null&&basePlan!==null,`${key}: 계획 줄`)
    samePlan(key,base,plan,basePlan)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
  for(const base of ['base-g-56-haseulla-gwahama','base-g-24-wansan-onsan'])assert.equal(AWAKENED_BY_BASE[base],undefined)
})

test('덧 띠가 딴사람이던 장수들은 공격을 제 본 띠 칸으로 한다 (12-25 눈 검수)',()=>{
  // 덧 띠(-x)의 얼굴·옷·무기가 서기와 달랐다(멍에 → 도끼, 그물 → 삼지창, 피리 → 단검 …). 덧 띠를 새로 그리기 전에는 되돌리지 않는다
  for(const key of OWN_STRIP_1225){
    const plan=idlePlan(`anim-px/gen-${key}.png`)
    assert.ok(plan!==null,`${key}: 계획 줄`)
    // 12-26 에 쓰러짐·버릇·일어남 여덟 칸만 새 덧 띠로 받았다 — 공격과 맞음은 여전히 제 본 띠 칸
    assert.ok(plan.cells===20||plan.cells===28,`${key}: 덧 띠는 새로 그린 여덟 칸뿐 (${plan.cells})`)
    assert.ok([...(plan.attack?.cells??[]),...(plan.hurt??[])].every(c=>c<20),`${key}: 공격·맞음은 본 띠`)
  }
  assert.equal(idlePlan('anim-px/gen-aw1-base-w-71-yeonna-neoul.png')?.attack,undefined)
})

test('AWM 4th batch: ten male heroes switch to the new strip with the base plan',()=>{
  // 12-01 tools/out/aw1-line/install/awm4-install.py · 거절 0 · 쇠뫼 좁은 칸 망치머리 다시 놓음 · 아로 덧 띠 자홍 1화소 · 곰내 본 17칸 +9px
  for(const base of ['base-g-30-gwanna-soemoe','mari','hyeopbo','tahae','base-g-57-bihwa-neup','base-g-41-goja-bau','base-g-17-saro-isageum','base-g-03-sea-trader','base-g-22-ungcheon-gomnae','base-g-23-sangdang-soedal']){
    const key=AWAKENED_BY_BASE[base]
    assert.equal(key,`aw1-${base}`)
    const plan=idlePlan(`anim-px/gen-${key}.png`), basePlan=idlePlan(`anim-px/gen-${base}.png`)
    assert.ok(plan!==null&&basePlan!==null,`${key}: 계획 줄`)
    // 12-24 형 「아로 서기와 공격 그림이 안 맞는다」: 비각성 아로는 덧 띠(다른 옷)를 안 쓰고 본 띠 칸으로 돌렸다 · 각성 띠는 제 덧 띠 그대로
    samePlan(key,base,plan,basePlan)
    assert.ok(existsSync(`public/realm/anim-px/gen-${key}-x.png`),`${key}: 덧 띠`)
  }
})
