export interface EndingVideoInput {
 host:HTMLElement;run:object|null;portraitKey:string;kind:'victory'|'defeat'|'retreat'|null;visible:boolean;lowGraphics?:boolean;awakened?:boolean
}
type Entry={host:HTMLElement;run:object;kind:string;low:boolean;visible:boolean;marks:string[];poster:HTMLImageElement|null;video:HTMLVideoElement|null;posterReady:boolean;posterFailed:boolean;frame:boolean;played:boolean;held:boolean;pending:boolean;attempt:number;off:(()=>void)[]}
/** Only approved clips. Identity is the actual portrait key, not the campaign ID. */
const clips:Record<string,Partial<Record<'victory'|'defeat',string>>>={
 'w-102-garak-dana':{victory:'victory_w-102-garak-dana',defeat:'defeat_w-102-garak-dana'},
 // 11-21 Claude Flow(Omni 1.1 · 4초) · tools/veo/ending-install.py 로 넣음 · 쇠비는 덩이쇠를 지킨 v2 판
 'w-30-guya-soebi':{victory:'victory_w-30-guya-soebi',defeat:'defeat_w-30-guya-soebi'},
 // 11-24 아라 승·패 · 호진 패배는 다시 구운 판(스킬바디 전신에서 시작 · 형 「일단 만든 건 넣어 · 나중에 후순위로 다시」 — 원래대로 원화에서 다시 굽기가 남음)
 'w-04-gaya-swordswoman':{victory:'victory_w-04-gaya-swordswoman',defeat:'defeat_w-04-gaya-swordswoman'},
 'l-L2-soseono':{victory:'victory_l-L2-soseono',defeat:'defeat_l-L2-soseono'},
 'w-27-mokji-jinha':{victory:'victory_w-27-mokji-jinha',defeat:'defeat_w-27-mokji-jinha'},
 'w-02-goguryeo-lady':{victory:'victory_w-02-goguryeo-lady',defeat:'defeat_w-02-goguryeo-lady'},
 'w-13-young-archer':{victory:'victory_w-13-young-archer',defeat:'defeat_w-13-young-archer'},
 'w-91-saro-mulsae':{victory:'victory_w-91-saro-mulsae',defeat:'defeat_w-91-saro-mulsae'},
 'w-10-pirate-captain':{victory:'victory_w-10-pirate-captain',defeat:'defeat_w-10-pirate-captain'},
 'g-64-jumong':{victory:'victory_g-64-jumong',defeat:'defeat_g-64-jumong'},
 'g-71-baekje-onjo':{victory:'victory_g-71-baekje-onjo',defeat:'defeat_g-71-baekje-onjo'},
 'g-94-golpo-maenun':{victory:'victory_g-94-golpo-maenun',defeat:'defeat_g-94-golpo-maenun'},
 'g-11-gaya-iron-general':{victory:'victory_g-11-gaya-iron-general',defeat:'defeat_g-11-gaya-iron-general'},
// 11-22 Claude Flow(Omni 1.1 · 4초) · 호진 승리는 11-24 v3(전신 그림에서 시작 · 도끼 하나 끝까지 손에)
'g-82-saro-hojin':{victory:'victory_g-82-saro-hojin',defeat:'defeat_g-82-saro-hojin'},
'g-75-saro-hogong':{victory:'victory_g-75-saro-hogong',defeat:'defeat_g-75-saro-hogong'},
}
/**
 * 승패 전용 그림만 있는 장수 (영상 없음 · realm/raid/ending/<victory|defeat>_<그림 id>.jpg).
 * 11-29 형: 「승패는 영상 대신 전용 그림 — 승리는 성격대로 정말 이긴 모습 · 패배는 옷이 찢기고 정말 진 모습」. 그림이 오면 여기에 그림 id 를 더한다.
 */
const BOTH=['victory','defeat'] as const
/**
 * 각성 차림 승리 그림이 따로 있는 장수 (realm/raid/ending/victory_aw_<그림 id>.jpg) — 각성한 모습으로 이겼을 때만 쓴다.
 * 12-24 형 「돌개 승리 초상 왜 각성 승리 초상같냐」: 이 열둘은 승리 그림이 각성 차림 한 장뿐이라 평소 차림 장수가 이기면 옷이 바뀌었다.
 * 그 그림은 버리지 않고 각성 승리로 돌리고, 평소 차림 그림을 victory_<그림 id>.jpg 에 새로 둔다.
 */
export const AWAKE_VICTORY:ReadonlySet<string>=new Set(['g-09-farmer-conscript','g-74-saro-hyeokgeose','g-78-saro-alpyeong','g-96-garak-suro','l-L1-yuhwa','l-L3-heo-hwangok','l-L4-bari-gongju','l-L5-seonyeo','l-L6-jeonggyeon-moju','w-103-tahae-neoul','w-21-baekje-court-dancer','w-55-guga-nuri'])
const stills:Readonly<Record<string,readonly('victory'|'defeat')[]>>={
 // 11-29 Codex ES 묶음 · 체험판 남장수 여섯 (패배는 사람마다 다른 자세 · 옷이 뜯겨 웃통이 드러남)
 'g-13-baekje-general':BOTH,'g-89-baekje-maryeo':BOTH,'g-28-goguryeo-damul':BOTH,'g-86-mokji-geumbawi':BOTH,'g-73-baekje-eureum':BOTH,'g-83-mokji-keundol':BOTH,
 // 해비: 승리 v2 · 패배 v9 (형 11-29 「해비나 소서노 정도는 합격」)
 'w-95-michuhol-haebi':BOTH,
 // 달래: 승리 v4 · 패배 v5 (배꼽 하나 확인) · 말갈기: 승리만 — 패배는 노출이 모자라 다시 그리는 중(형 11-29)
 'w-94-mokji-dallae':BOTH,'w-77-sabeol-malgalgi':BOTH,
 // 둘째 줄 본보기 (11-29 밤): 쇠돌 · 마루 승패 · 소리 · 진왕 진하는 승리만 (패배는 다시 그리는 중)
 'g-08-veteran':BOTH,'g-04-jinhan-giant':BOTH,'w-11-assassin':BOTH,'g-76-mokji-jinha':BOTH,
 // 영상이 있던 장수 가운데 그림이 온 셋 — 이제 그림을 쓴다 (옛 영상 끝 장면 jpg 는 D:/에셋창고/ending-video-posters-20261129)
 'l-L2-soseono':BOTH,'g-71-baekje-onjo':BOTH,'w-27-mokji-jinha':BOTH,
 // 11-30 둘째·셋째 줄 (Claude 가 원본 확대표로 손·배꼽·이어짐을 보고 넣음) — 남장수 열: 승패 · 협보: 승리만
 'g-01-master-smith':BOTH,'g-03-sea-trader':BOTH,'g-05-mahan-chieftain':BOTH,'g-07-drunk-warrior':BOTH,'g-15-shaman-man':BOTH,
 'g-64-jumong':BOTH,'g-94-golpo-maenun':BOTH,'g-11-gaya-iron-general':BOTH,'g-82-saro-hojin':BOTH,'g-75-saro-hogong':BOTH,'g-06-strategist':BOTH,
 // 여장수 승리 일곱 (패배는 문안을 써서 받는 중 · 그때까지 패배는 영상이 있으면 영상, 없으면 초상)
 'w-01-silla-princess':BOTH,'w-08-mahan-warrior':BOTH,'w-12-court-dancer':BOTH,'w-18-jinhan-salt-widow':BOTH,'w-20-gaya-smith-daughter':BOTH,'w-04-gaya-swordswoman':BOTH,
 // 넷째 줄 (11-30 · 형 통과) — 압독 여왕 · 감실 · 마루는 패배가 생성 도구에서 거절돼 승리만
 'w-09-byeonhan-smith':BOTH,'w-22-dongye-tiger-huntress':BOTH,'w-23-usisan-whale-queen':BOTH,'w-28-michuhol-bira':BOTH,'w-38-sangdang-bulmae':BOTH,
 'w-24-apdok-queen':BOTH,'w-33-gammun-gamsil':BOTH,'w-46-geonma-maru':BOTH,
 // 다섯째 줄 (11-30 · 형 통과) — 오디는 패배가 거절돼 승리만 · 달빛은 다시 그리는 중
 'w-32-golbeol-budeul':BOTH,'w-34-chopal-deulme':BOTH,'w-36-baekje-maena':BOTH,'w-37-michuhol-gaennae':BOTH,'w-41-hwanna-beodeul':BOTH,'w-42-gwanna-soenun':BOTH,'w-35-jomun-odi':BOTH,
 // 여섯째·일곱째 줄 (11-30) — 소금(다리 셋)·활미(활이 홀로 섬) 패배는 다시 그리는 중 · 박달 승리 거절
 'w-31-dabeol-dalbit':BOTH,'w-45-tamna-oreumbi':BOTH,'w-47-gosaburi-baram':BOTH,'w-51-haseulla-dangung':BOTH,'w-54-maga-dalli':BOTH,'w-58-tamna-halla':BOTH,'w-59-jomun-irang':BOTH,'w-60-golbeol-beom':BOTH,'w-62-byeokjin-byeol':BOTH,'w-64-miri-dallae':BOTH,
 'w-43-uga-nuri':BOTH,'w-44-okjeo-sogeumbi':BOTH,'w-49-goryong-gureum':BOTH,'w-53-hwanna-gabi':BOTH,'w-56-dongokjeo-sogeum':BOTH,'w-65-goguryeo-hwalmi':BOTH,'w-57-bullae-bakdal':BOTH,
 // 여덟째 줄 (11-30) — 노을 패배 보류(활이 홀로 섬) · 범발·너울·벌 패배 거절 · 소금 패배는 19세 판에만(assets_r19)
 'w-67-buyeo-haedal':BOTH,'w-69-jeoga-eomni':BOTH,'w-70-bukokjeo-mulbeom':BOTH,'w-73-samul-sagong':BOTH,'w-66-saro-noeul':BOTH,'w-68-maek-beombal':BOTH,'w-71-yeonna-neoul':BOTH,'w-72-eumjeup-beol':BOTH,
 // 아홉째 줄 (11-30) — 궁수·해녀·털옷 공주·독무덤 승리는 다시(뒤에 지도 탁자·투구가 끼었다) · 잔치 첩자 패배 거절
 'w-25-bihwa-priestess':BOTH,'w-63-us-haesol':BOTH,'w-75-daegaya-soemoe':BOTH,'w-03-goguryeo-archer':BOTH,'w-17-mahan-pearl-diver':BOTH,'w-19-buyeo-fur-princess':BOTH,'w-74-balla-dokmudeom':BOTH,
 // 열째 줄 (11-30) — 잔물·시내 패배는 19세 원본을 assets_r19 에 · 게임은 덮기 편집 15세 판
 'w-26-iseo-tomboy-general':BOTH,'w-39-gosaburi-galmae':BOTH,'w-52-biryuna-songbi':BOTH,'w-29-golpo-janmul':BOTH,'w-40-mujin-munui':BOTH,'w-48-mujin-mudeung':BOTH,'w-14-feast-spy':BOTH,'w-50-siljik-mulga':BOTH,'w-61-iseo-sinae':BOTH,
 // 남장수 열셋째 줄 (11-30)
 'g-02-goguryeo-archer-prince':BOTH,'g-10-buyeo-horse-lord':BOTH,'g-12-silla-youth':BOTH,'g-16-goguryeo-gaema-commander':BOTH,'g-17-saro-isageum':BOTH,'g-18-daegaya-king':BOTH,'g-19-sabeol-veteran':BOTH,'g-20-samul-sea-lord':BOTH,
 // 남장수 열넷째·열다섯째 줄 (11-30)
 'g-21-baekje-onnuri':BOTH,'g-22-ungcheon-gomnae':BOTH,'g-23-sangdang-soedal':BOTH,'g-24-wansan-onsan':BOTH,'g-25-balla-keunmoe':BOTH,'g-26-gampyeong-gaetbeol':BOTH,'g-27-maek-maekdol':BOTH,'g-29-yeonna-myeongsol':BOTH,'g-30-gwanna-soemoe':BOTH,'g-31-buyeo-geumha':BOTH,'g-32-uga-sodu':BOTH,'g-33-jeoga-metdol':BOTH,'g-34-bukokjeo-duman':BOTH,'g-35-dabeol-dalgu':BOTH,'g-36-gammun-gamdol':BOTH,'g-37-eumjeup-jeup':BOTH,
 // 남장수 열여섯째 줄 (11-30) — 압록 패배는 다시 그린 판(v2)
 'g-38-chopal-palmae':BOTH,'g-40-anya-adan':BOTH,'g-41-goja-bau':BOTH,'g-42-dokro-garam':BOTH,'g-44-maga-malgup':BOTH,'g-45-dabeol-deulgae':BOTH,'g-46-uga-nureongso':BOTH,'g-43-hwanna-amnok':BOTH,
 // 남장수 열일곱째·열여덟째 줄 (11-30)
 'g-47-guga-sanyanggae':BOTH,'g-48-gwanna-musoe':BOTH,'g-49-goguryeo-sona':BOTH,'g-50-bullae-gwaha':BOTH,'g-51-biryuna-mulgyeol':BOTH,'g-52-tamna-oreum':BOTH,'g-53-baekje-haeru':BOTH,'g-54-mokji-mahan':BOTH,'g-55-saro-bakdal':BOTH,'g-56-haseulla-gwahama':BOTH,'g-57-bihwa-neup':BOTH,'g-58-usan-uhae':BOTH,'g-59-yangmaek-maekson':BOTH,'g-60-eupcha-hangyeol':BOTH,'g-60-golbeol-golgae':BOTH,'g-61-apdok-ap':BOTH,
 // 남장수 열아홉째~스물한째 줄 (11-30)
 'g-61-heomcheuk-bawi':BOTH,'g-62-beonye-hanul':BOTH,'g-62-gammun-gamnamu':BOTH,'g-63-chopal-yeoul':BOTH,'g-63-heomcheuk-beogeum':BOTH,'g-64-michuhol-sogeumkkun':BOTH,'g-65-goguryeo-damul':BOTH,'g-65-sangdang-soemangchi':BOTH,'g-66-buyeo-geumha':BOTH,'g-66-geonma-malbalgup':BOTH,'g-67-buyeo-daeso':BOTH,'g-67-gosaburi-buri':BOTH,'g-68-baekje-onnuri':BOTH,'g-68-mujin-bitgoeul':BOTH,'g-69-goryong-yong':BOTH,'g-69-guya-soebo':BOTH,'g-70-siljik-pado':BOTH,'g-77-saro-sobeol':BOTH,'g-78-saro-alpyeong':BOTH,'g-79-saro-jibaekho':BOTH,'g-80-saro-guryema':BOTH,'g-81-saro-jita':BOTH,'g-84-wander-seoneul':BOTH,'g-85-wander-ure':BOTH,
 // 남장수 스물두째 줄 (11-30)
 'g-87-wae-chief':BOTH,'g-88-wander-soeul':BOTH,'g-90-haengin-gomok':BOTH,'g-91-biryu-songyang':BOTH,'g-92-goguryeo-mari':BOTH,'g-93-jomun-solgae':BOTH,'g-95-goguryeo-daemusin':BOTH,'g-97-tahae':BOTH,
 // 남장수 스물셋째 줄 (11-30 · 남장수 마지막)
 // 스물넷째 줄 전설 (11-30) — 승리 뒤 북은 받아 둔다 · 선녀 패배는 거절돼 승리만 · 허황옥(16)은 그리지 않는다
 'l-L1-yuhwa':BOTH,'l-L4-bari-gongju':BOTH,'l-L5-seonyeo':BOTH,'l-L6-jeonggyeon-moju':BOTH,'l-L7-aryeong':BOTH,'l-L8-nangnang-princess':BOTH,'l-L9-ungnyeo':BOTH,'l-L10-pyeonggang':BOTH,
 // 스물넷째 줄 여장수 다섯 (11-30) — 연이·단비(18)는 그리지 않는다
 'w-06-buyeo-huntress':BOTH,'w-55-guga-nuri':BOTH,'w-97-goguryeo-mir':BOTH,'w-103-tahae-neoul':BOTH,'w-104-buyeo-darae':BOTH,
 // 스물다섯째 줄 (11-30 · 형 「최소나이 전부 20살」 뒤 빼 뒀던 여섯) — 허황옥 승리 v2(팔 길이 고침) · 연이·단비 패배는 민무늬 바탕 v2
 'l-L3-heo-hwangok':BOTH,'w-21-baekje-court-dancer':BOTH,'w-90-saro-danbi':BOTH,'g-74-saro-hyeokgeose':BOTH,'g-96-garak-suro':BOTH,'g-09-farmer-conscript':BOTH,
 'g-98-goguryeo-gwaeyu':BOTH,'g-99-goguryeo-maro':BOTH,'g-100-buyeo-old-daeso':BOTH,'g-101-garak-adogan':BOTH,'g-102-garak-yeodogan':BOTH,'g-103-garak-pidogan':BOTH,'g-104-garak-odogan':BOTH,'g-105-garak-yusugan':BOTH,'g-106-garak-ocheongan':BOTH,'g-107-garak-musoe':BOTH,
 // 열한째·열두째 줄 (11-30) — 신천간 패배 19세 원본은 assets_r19 · 단비(변한) 패배는 12-03 전용 그림
 'w-76-gampyeong-baetsagong':BOTH,'w-78-wansan-wan':BOTH,'w-79-yangmaek-solmae':BOTH,'w-80-usan-gangchi':BOTH,'w-81-byeokjin-byeolbit':BOTH,'w-82-ungcheon-gom':BOTH,'w-84-salhae-dallae':BOTH,'w-92-saro-dallae':BOTH,'w-93-saro-beomi':BOTH,'w-96-haengin-neoul':BOTH,'w-99-garak-yucheongan':BOTH,'w-101-garak-singwigan':BOTH,
 'w-83-gyeonji-beodeul':BOTH,'w-85-sinji-neoul':BOTH,'w-98-byeonhan-danbi':BOTH,'w-100-garak-sincheongan':BOTH,'w-102-garak-dana':BOTH,'w-30-guya-soebi':BOTH,'w-05-baekje-queen':BOTH,'w-10-pirate-captain':['victory'],
}
/** 그림 id 로 쓸 수 있는 글자만 (주소 조각으로 들어간다) */
const safeKey=(key:string)=>/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(key)
export function createEndingVideo(base:string,makeVideo=(host:HTMLElement)=>host.ownerDocument.createElement('video'),makeImage=(host:HTMLElement)=>host.ownerDocument.createElement('img')){
 let current:Entry|null=null
 const alive=(e:Entry)=>current===e
 const present=(e:Entry)=>{
  e.host.classList.toggle('ending-media-ready',e.posterReady||e.frame&&e.played)
  e.host.classList.toggle('ending-video-ready',e.visible&&e.frame&&e.played)
 }
 const removeVideo=(e:Entry)=>{e.attempt++;e.pending=false;const v=e.video;e.video=null;if(v){v.pause();v.removeAttribute('src');v.load();v.remove()}e.frame=e.played=false;present(e)}
 const detach=(e:Entry)=>{e.off.forEach(off=>off());e.off=[];removeVideo(e);e.poster?.removeAttribute('src');e.poster?.remove();e.poster=null;e.host.classList.remove('ending-video-host','ending-media-ready','ending-video-ready',...e.marks)}
 const clear=()=>{const old=current;current=null;if(old)detach(old)}
 const play=(e:Entry)=>{
  const v=e.video;if(!alive(e)||!v||!e.visible||e.held||e.pending||e.played&&!v.paused)return
  const ticket=++e.attempt;e.pending=true
  try{Promise.resolve(v.play()).then(()=>{if(!alive(e)||e.video!==v||ticket!==e.attempt||!e.visible)return;e.pending=false;e.played=true;e.held=v.ended;present(e)},()=>{if(alive(e)&&e.video===v&&ticket===e.attempt&&e.visible)removeVideo(e)})}catch{removeVideo(e)}
 }
 const sync=(input:EndingVideoInput)=>{
  const{host,run,portraitKey,kind,visible}=input,low=!!input.lowGraphics
  const result=kind==='victory'||kind==='defeat'?kind:null
  // 승패 전용 그림이 먼저다 (형 11-29: 「승리 패배는 영상 쓰지 말고 지금처럼 만든 이미지로 가자」).
  // 영상은 아직 그림이 없는 장수에게만 남는다(그림이 오면 stills 에 올리고 영상은 걷는다). 둘 다 없으면 초상 — 얼굴이 비는 장수가 없게.
  // 19세 개발 서버(npm run dev:r19)에서는 19세 판에만 있는 그림도 쓴다 — 빌드에서는 늘 빈 목록 (vite.config.ts)
  const r19=typeof __R19_STILLS__!=='undefined'?__R19_STILLS__:[]
  const plain=result&&(stills[portraitKey]?.includes(result)||r19.includes(result+'_'+portraitKey))?result+'_'+portraitKey:undefined
  const still=result==='victory'&&input.awakened&&AWAKE_VICTORY.has(portraitKey)?'victory_aw_'+portraitKey:plain
  const clip=result&&!still?clips[portraitKey]?.[result]:undefined
  const portrait=!!result&&!clip&&!still&&safeKey(portraitKey)
  if(!run||!result||!(clip||still||portrait)){clear();return}
  if(current&&(current.run!==run||current.kind!==result||current.low!==low))clear()
  if(!current){
   if(!visible)return
   const poster=makeImage(host),video=low||!clip?null:makeVideo(host)
   const marks=['ending-'+result,...(portrait?['ending-portrait']:still?['ending-still']:[])]
   const e:Entry={host,run,kind:result,low,visible,marks,poster,video,posterReady:false,posterFailed:false,frame:false,played:false,held:false,pending:false,attempt:0,off:[]};current=e;host.classList.add('ending-video-host',...marks)
   const listen=(target:EventTarget,type:string,fn:()=>void)=>{target.addEventListener(type,fn);e.off.push(()=>target.removeEventListener(type,fn))}
   poster.className='ending-poster';poster.alt='';poster.setAttribute('aria-hidden','true')
   listen(poster,'load',()=>{if(alive(e)&&poster.naturalWidth>0){e.posterReady=true;present(e)}})
   const home=base.endsWith('/')?base:base+'/',root=home+'realm/raid/ending/'
   // 초상은 큰 그림(bust-hd)이 없는 장수가 있다 → 한 번만 작은 그림(bust)으로 물러난다
   let small=!portrait
   listen(poster,'error',()=>{if(!alive(e))return;if(!small){small=true;poster.src=home+'realm/bust/'+portraitKey+'.jpg';return}e.posterFailed=true;e.posterReady=false;poster.remove();present(e)})
   poster.src=portrait?home+'realm/bust-hd/'+portraitKey+'.jpg':root+(clip??still)+'.jpg';host.appendChild(poster)
   if(video){
    const frame=()=>{if(alive(e)&&e.video===video&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0){e.frame=true;present(e)}}
    listen(video,'loadeddata',frame);listen(video,'error',()=>{if(alive(e)&&e.video===video)removeVideo(e)})
    listen(video,'ended',()=>{if(!alive(e)||e.video!==video)return;e.held=e.played=true;e.pending=false;e.attempt++;frame();video.pause();present(e)})
    video.className='ending-video';video.setAttribute('aria-hidden','true');video.tabIndex=-1
    video.muted=video.defaultMuted=true;video.volume=0;video.autoplay=true;video.playsInline=true;video.controls=false;video.loop=false;video.preload='auto'
    for(const name of ['muted','autoplay','playsinline'])video.setAttribute(name,'')
    video.src=root+clip+'.mp4';host.appendChild(video);play(e)
   }
   return
  }
  const e=current
  if(e.host!==host){e.host.classList.remove('ending-video-host','ending-media-ready','ending-video-ready',...e.marks);e.host=host;host.classList.add('ending-video-host',...e.marks);if(e.poster)host.appendChild(e.poster);if(e.video)host.appendChild(e.video)}
  if(e.visible&&!visible){e.attempt++;e.pending=false;e.video?.pause()}
  e.visible=visible;present(e);play(e)
 }
 return{sync,clear}
}
