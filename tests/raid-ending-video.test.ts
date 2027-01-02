import {test} from 'node:test'
import assert from 'node:assert/strict'
const {createEndingVideo}=await import(process.env['ENDING_VIDEO_MODULE']??'../src/raid/ending-video.ts')
const flush=async()=>{await Promise.resolve();await Promise.resolve()}
class Classes{names=new Set<string>();add(...keys:string[]){keys.forEach(k=>this.names.add(k))}remove(...keys:string[]){keys.forEach(k=>this.names.delete(k))}contains(k:string){return this.names.has(k)}toggle(k:string,on:boolean){on?this.add(k):this.remove(k);return on}}
class Host{classList=new Classes();children:Media[]=[];appendChild(m:Media){m.remove();m.parent=this;this.children.push(m);return m}}
class Media extends EventTarget{parent:Host|null=null;attrs=new Map<string,string>();className='';src='';setAttribute(k:string,v:string){this.attrs.set(k,v)}removeAttribute(k:string){this.attrs.delete(k);if(k==='src')this.src=''}remove(){if(this.parent){this.parent.children=this.parent.children.filter(m=>m!==this);this.parent=null}}}
class Picture extends Media{alt='';naturalWidth=0;frame(){this.naturalWidth=720;this.dispatchEvent(new Event('load'))}}
class Movie extends Media{
 paused=true;ended=false;currentTime=0;readyState=0;videoWidth=0;videoHeight=0;plays:{resolve:()=>void;reject:(e:Error)=>void}[]=[];pauseCount=0;loadCount=0
 play(){this.paused=false;return new Promise<void>((resolve,reject)=>this.plays.push({resolve,reject}))}pause(){this.paused=true;this.pauseCount++}load(){this.loadCount++}
 frame(){this.readyState=2;this.videoWidth=720;this.videoHeight=1280;this.dispatchEvent(new Event('loadeddata'))}
}
function setup(){const host=new Host(),run={},videos:Movie[]=[],pictures:Picture[]=[];const controller=createEndingVideo('/hanbal/',()=>{const v=new Movie();videos.push(v);return v as unknown as HTMLVideoElement},()=>{const p=new Picture();pictures.push(p);return p as unknown as HTMLImageElement});const sync=(changes:Record<string,unknown>={})=>controller.sync({host:host as unknown as HTMLElement,run,portraitKey:'w-13-young-archer',kind:'victory',visible:true,...changes});return{host,run,videos,pictures,controller,sync}}
test('retreat, no run, unsafe key and initially hidden create no media requests',()=>{const a=setup();for(const x of[{portraitKey:'../x'},{portraitKey:''},{kind:'retreat'},{kind:null},{run:null},{visible:false}])a.sync(x);assert.equal(a.videos.length,0);assert.equal(a.pictures.length,0)})
test('a hero without a clip shows the portrait: one picture, zero video, result marks on the host',()=>{for(const kind of['victory','defeat']){const a=setup();a.sync({portraitKey:'g-13-ogan',kind});assert.equal(a.videos.length,0);assert.equal(a.pictures.length,1);assert.equal(a.pictures[0]!.src,'/hanbal/realm/bust-hd/g-13-ogan.jpg');assert.ok(a.host.classList.contains('ending-portrait'));assert.ok(a.host.classList.contains('ending-'+kind));assert.ok(!a.host.classList.contains('ending-media-ready'));a.pictures[0]!.frame();assert.ok(a.host.classList.contains('ending-media-ready'));a.controller.clear();assert.ok(!a.host.classList.contains('ending-portrait'));assert.ok(!a.host.classList.contains('ending-'+kind));assert.equal(a.host.children.length,0)}})
test('a missing large portrait falls back to the small one once, then gives up quietly',()=>{const a=setup();a.sync({portraitKey:'g-60-none'});const p=a.pictures[0]!;p.dispatchEvent(new Event('error'));assert.equal(p.src,'/hanbal/realm/bust/g-60-none.jpg');assert.equal(a.host.children.length,1);p.dispatchEvent(new Event('error'));assert.equal(a.host.children.length,0);assert.ok(!a.host.classList.contains('ending-media-ready'))})
test('a hero with result stills shows that still and requests no video',()=>{const a=setup();a.sync({portraitKey:'g-13-baekje-general',kind:'defeat'});assert.equal(a.videos.length,0);assert.equal(a.pictures[0]!.src,'/hanbal/realm/raid/ending/defeat_g-13-baekje-general.jpg');assert.ok(a.host.classList.contains('ending-still'));assert.ok(a.host.classList.contains('ending-defeat'));const b=setup();b.sync({portraitKey:'w-95-michuhol-haebi',kind:'victory'});assert.equal(b.pictures[0]!.src,'/hanbal/realm/raid/ending/victory_w-95-michuhol-haebi.jpg');const c=setup();c.sync({portraitKey:'w-95-michuhol-haebi',kind:'defeat'});assert.equal(c.pictures[0]!.src,'/hanbal/realm/raid/ending/defeat_w-95-michuhol-haebi.jpg');assert.ok(c.host.classList.contains('ending-still'))})
test('every still listed in the module exists on disk',async()=>{const fs=await import('node:fs');const src=fs.readFileSync('src/raid/ending-video.ts','utf8');const body=src.slice(src.indexOf('const stills'),src.indexOf('/** 그림 id 로'));const both=[...body.matchAll(/'([A-Za-z0-9-]+)':BOTH/g)].flatMap(m=>['victory','defeat'].map(k=>k+'_'+m[1]));const one=[...body.matchAll(/'([A-Za-z0-9-]+)':\['(victory|defeat)'\]/g)].map(m=>m[2]+'_'+m[1]);assert.ok(both.length+one.length>=14);for(const f of[...both,...one])assert.ok(fs.statSync('public/realm/raid/ending/'+f+'.jpg').size>50000,f)})
test('a still wins over a clip: a hero with both shows the picture and requests no video',()=>{for(const kind of['victory','defeat']){const a=setup();a.sync({portraitKey:'l-L2-soseono',kind});assert.equal(a.videos.length,0);assert.equal(a.pictures[0]!.src,'/hanbal/realm/raid/ending/'+kind+'_l-L2-soseono.jpg');assert.ok(a.host.classList.contains('ending-still'))}})
test('clip heroes carry the result mark but not the portrait mark',()=>{const a=setup();a.sync();assert.ok(a.host.classList.contains('ending-victory'));assert.ok(!a.host.classList.contains('ending-portrait'));assert.equal(a.videos.length,1)})
test('approved victory clips use the exact singular ending paths and silent non-looping playback',()=>{for(const key of ['w-13-young-archer','w-02-goguryeo-lady','w-91-saro-mulsae']){const a=setup();a.sync({portraitKey:key});const v=a.videos[0]!;assert.equal(v.src,`/hanbal/realm/raid/ending/victory_${key}.mp4`);assert.equal(a.pictures[0]!.src,`/hanbal/realm/raid/ending/victory_${key}.jpg`);assert.equal((v as unknown as HTMLVideoElement).muted,true);assert.equal((v as unknown as HTMLVideoElement).loop,false);assert.equal(v.attrs.get('playsinline'),'')}})
test('low graphics loads only the last-frame poster and requests zero video',()=>{const a=setup();a.sync({lowGraphics:true});assert.equal(a.videos.length,0);a.pictures[0]!.frame();assert.ok(a.host.classList.contains('ending-media-ready'));assert.equal(a.host.classList.contains('ending-video-ready'),false)})
test('poster remains until actual decoded dimensions and successful play, in either order',async()=>{for(const first of['frame','play']){const a=setup();a.sync();a.pictures[0]!.frame();const v=a.videos[0]!;assert.ok(a.host.classList.contains('ending-media-ready'));assert.equal(a.host.classList.contains('ending-video-ready'),false);if(first==='frame')v.frame();else{v.plays[0]!.resolve();await flush()}assert.equal(a.host.classList.contains('ending-video-ready'),false);if(first==='frame')v.plays[0]!.resolve();else v.frame();await flush();assert.ok(a.host.classList.contains('ending-video-ready'))}})
test('hidden pauses at the same frame and stale play rejection cannot poison resume',async()=>{const a=setup();a.sync();const v=a.videos[0]!;v.frame();v.currentTime=1.25;a.sync({visible:false});assert.ok(v.paused);a.sync();assert.equal(v.plays.length,2);v.plays[0]!.reject(Error('AbortError'));v.plays[1]!.resolve();await flush();assert.equal(v.currentTime,1.25);assert.ok(a.host.classList.contains('ending-video-ready'))})
test('victory clips hold the ended final frame without replay or seek',async()=>{const kind='victory';const a=setup();a.sync({kind});const v=a.videos[0]!;v.frame();v.plays[0]!.resolve();await flush();v.currentTime=4.03;v.ended=true;v.dispatchEvent(new Event('ended'));a.sync({kind,visible:false});a.sync({kind});a.sync({kind});assert.equal(v.plays.length,1);assert.equal(v.currentTime,4.03);assert.ok(v.paused);assert.ok(a.host.classList.contains('ending-video-ready'))})
test('failed decode or rejected playback keeps the static poster without retrying the clip',async()=>{for(const reason of['decode','play']){const a=setup();a.sync();a.pictures[0]!.frame();const v=a.videos[0]!;if(reason==='decode')v.dispatchEvent(new Event('error'));else v.plays[0]!.reject(Error('NotAllowedError'));await flush();a.sync();assert.equal(a.videos.length,1);assert.equal(v.src,'');assert.ok(a.host.classList.contains('ending-media-ready'));assert.equal(a.host.classList.contains('ending-video-ready'),false)}})
test('new result kind and run release old media and ignore old events',()=>{const a=setup();a.sync();const old=a.videos[0]!;a.sync({kind:'defeat'});assert.equal(old.src,'');assert.ok(old.paused);old.dispatchEvent(new Event('error'));assert.equal(a.videos.length,1);assert.equal(a.pictures[1]!.src,'/hanbal/realm/raid/ending/defeat_w-13-young-archer.jpg');a.sync({run:{},kind:'victory'});assert.equal(a.videos.length,2)})
test('result host replacement preserves the movie element and playback position',()=>{const a=setup();a.sync();const v=a.videos[0]!;v.currentTime=2;const b=new Host();a.sync({host:b as unknown as HTMLElement});assert.ok(b.children.includes(v));assert.equal(a.host.children.length,0);assert.equal(a.videos.length,1);assert.equal(v.currentTime,2)})
test('clear is idempotent and removes media, sources and result layout classes',()=>{const a=setup();a.sync();a.controller.clear();a.controller.clear();assert.equal(a.host.children.length,0);assert.equal(a.host.classList.names.size,0);assert.equal(a.videos[0]!.src,'');assert.equal(a.pictures[0]!.src,'')})

test('Byeonhan Danbi shows her own result illustration after victory and defeat', () => {
  for (const kind of ['victory', 'defeat']) {
    const a = setup()
    a.sync({ portraitKey: 'w-98-byeonhan-danbi', kind })
    const result = a.pictures[0]!
    assert.equal(result.src, '/hanbal/realm/raid/ending/' + kind + '_w-98-byeonhan-danbi.jpg')
    result.frame()
    assert.ok(a.host.classList.contains('ending-still'))
    assert.ok(a.host.classList.contains('ending-media-ready'))
  }
})

test('each shipped result JPG is reachable through the hero result controller', async () => {
  const { readdirSync } = await import('node:fs')
  for (const file of readdirSync('public/realm/raid/ending')) {
    const match = /^(victory|defeat)_([a-zA-Z0-9-]+)\.jpg$/.exec(file)
    if (!match) continue
    const a = setup()
    a.sync({ kind: match[1], portraitKey: match[2] })
    assert.equal(a.pictures[0]?.src, '/hanbal/realm/raid/ending/' + file, file)
  }
})
test('an awakened hero with an awakened victory still shows it; the same hero unawakened, or in defeat, shows the plain one',async()=>{const fs=await import('node:fs');const{AWAKE_VICTORY}=await import('../src/raid/ending-video.ts');assert.ok(AWAKE_VICTORY.size>=12);for(const k of AWAKE_VICTORY){assert.ok(fs.statSync('public/realm/raid/ending/victory_aw_'+k+'.jpg').size>50000,k);assert.ok(fs.statSync('public/realm/raid/ending/victory_'+k+'.jpg').size>50000,k)}const k='g-09-farmer-conscript';const a=setup();a.sync({portraitKey:k,kind:'victory',awakened:true});assert.equal(a.pictures[0]!.src,'/hanbal/realm/raid/ending/victory_aw_'+k+'.jpg');const b=setup();b.sync({portraitKey:k,kind:'victory'});assert.equal(b.pictures[0]!.src,'/hanbal/realm/raid/ending/victory_'+k+'.jpg');const c=setup();c.sync({portraitKey:k,kind:'defeat',awakened:true});assert.equal(c.pictures[0]!.src,'/hanbal/realm/raid/ending/defeat_'+k+'.jpg');const plainOnly=fs.readdirSync('public/realm/raid/ending').map(f=>/^victory_([gwl]-.+)\.jpg$/.exec(f)?.[1]).filter((x):x is string=>x!==undefined&&!AWAKE_VICTORY.has(x));for(const p of plainOnly){const d=setup();d.sync({portraitKey:p,kind:'victory',awakened:true});assert.equal(d.pictures[0]?.src,'/hanbal/realm/raid/ending/victory_'+p+'.jpg',p+' 는 각성 그림이 없으니 평소 승리 그림')}})

test('여성 장수의 패배 그림은 각성·저사양 여부와 관계없이 예전 영상을 대신한다', async () => {
  const { readdirSync } = await import('node:fs')
  const keys = readdirSync('public/realm/raid/ending')
    .filter(name => /^defeat_(w-|l-L).*\.jpg$/.test(name))
    .map(name => name.slice('defeat_'.length, -4))
  assert.ok(keys.length >= 107)
  for (const portraitKey of keys) {
    for (const lowGraphics of [true, false]) for (const awakened of [true, false]) {
      const a = setup()
      a.sync({ portraitKey, kind:'defeat', lowGraphics, awakened })
      assert.equal(a.videos.length, 0, portraitKey)
      assert.equal(a.pictures[0]!.src, '/hanbal/realm/raid/ending/defeat_' + portraitKey + '.jpg')
      assert.ok(a.host.classList.contains('ending-still'), portraitKey)
      a.pictures[0]!.frame()
      assert.ok(a.host.classList.contains('ending-media-ready'), portraitKey)
    }
  }
})
