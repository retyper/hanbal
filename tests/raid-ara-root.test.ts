import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createRequire} from 'node:module'
const {decodePng}=createRequire(import.meta.url)('../tools/png.mjs') as {
  decodePng(file:URL):{w:number,px:Uint8Array}
}
import {idlePlan} from '../src/raid/hero-idle.ts'
import {companionPlace} from '../src/raid/strip-geom.ts'
import {SPRITE_PX} from '../src/realm/data/spritePx.ts'
import {walkRegistration} from '../src/raid/hero-registration.ts'

// Measure the head band on the actual standing / walking art. The sword and
// trailing fabric cannot pull the registration toward an extreme of the alpha bounds.
for(const hd of [false,true]){
  const path='anim-px/gen-ara'+(hd?'_hd':'')+'.png'
  test(path+' keeps the head over the same pivot while walking in either direction',()=>{
    const {w,px}=decodePng(new URL('../public/realm/'+path,import.meta.url))
    const cw=hd?464:208, ch=hd?320:160, columns=hd?8:20
    function head(frame:number) {
      const x=(frame%columns)*cw,y=Math.floor(frame/columns)*ch
      const count=new Uint32Array(cw)
      let total=0
      for(let j=Math.round(ch*.20);j<Math.round(ch*.29);j++)
        for(let i=0;i<cw;i++)if(px[((y+j)*w+x+i)*4+3]!>=160){count[i]=count[i]!+1;total++}
      let sum=0
      for(let i=0;i<cw;i++){sum+=count[i]!;if(sum>=total/2)return (i-cw/2)*160/ch}
      throw new Error('empty head band')
    }
    for(const face of [-1,1]){
      const xs=Array.from({length:8},(_,k)=>face*(head(k+4)+walkRegistration(path,k+4,160)))
      assert.ok(Math.max(...xs)-Math.min(...xs)<=2,'walk head excursion '+JSON.stringify(xs))
      assert.ok(xs.every(x=>Math.abs(x-face*head(0))<=2),'standing to walk '+JSON.stringify(xs))
    }
  })
}

// The first secondary idle cell is the same whole neutral drawing. Its pixels
// must land on the same world coordinates when switching textures.
for (const actor of ['ara', 'haesol']) {
  test(actor+' keeps the same rooted silhouette when the idle flourish starts',()=>{
    const path='anim-px/gen-'+actor+'.png', meta=SPRITE_PX['gen-'+actor]!;
    const plan=idlePlan(path)!, index=plan.quirk![0]!-20;
    const main=decodePng(new URL('../public/realm/'+path,import.meta.url));
    const extra=decodePng(new URL('../public/realm/'+path.replace('.png','-x.png'),import.meta.url));
    const width=extra.w/(plan.cells-20), size=plan.xGeom!.h;
    const offset=companionPlace(width,size,1,meta.feet,plan.xGeom);
    let count=0, separated=0;
    for(let y=0;y<meta.cell[1];y++) for(let x=0;x<meta.cell[0];x++){
      const alpha=main.px[(y*main.w+x)*4+3]!;
      const sx=x-meta.cell[0]/2-offset.left, sy=y-meta.feet-offset.top;
      const other=sx<0||sy<0||sx>=width||sy>=size ? 0 : extra.px[(sy*extra.w+width*index+sx)*4+3]!;
      if(alpha>=128||other>=128)count++;
      if((alpha>=128)!==(other>=128))separated++;
    }
    assert.ok(count>1000 && separated/count<.02,'changed neutral silhouette '+separated+'/'+count);
  });
}

