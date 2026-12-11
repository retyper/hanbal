type Portrait = HTMLImageElement | HTMLVideoElement | null
interface Contestant {
  name: string
  cut: HTMLImageElement | null
  art: Portrait
  facesLeft: boolean
  fallback: (x: number, feet: number, height: number) => void
}
const feathered = new WeakMap<HTMLImageElement, HTMLCanvasElement>()

// Some campaign guests have only a painted portrait. Feather its rectangular background once.
function portraitOnField(art: HTMLImageElement): HTMLCanvasElement {
  const cached = feathered.get(art)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 720 / Math.max(art.naturalWidth, art.naturalHeight))
  canvas.width = Math.max(1, Math.round(art.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(art.naturalHeight * scale))
  const g = canvas.getContext('2d')!
  g.drawImage(art, 0, 0, canvas.width, canvas.height)
  g.globalCompositeOperation = 'destination-in'
  const edge = g.createLinearGradient(0, 0, canvas.width, 0)
  edge.addColorStop(0,'transparent'); edge.addColorStop(.18,'black')
  edge.addColorStop(.82,'black'); edge.addColorStop(1,'transparent')
  g.fillStyle = edge; g.fillRect(0, 0, canvas.width, canvas.height)
  const base = g.createLinearGradient(0, 0, 0, canvas.height)
  base.addColorStop(0,'transparent'); base.addColorStop(.07,'black')
  base.addColorStop(.74,'black'); base.addColorStop(1,'transparent')
  g.fillStyle = base; g.fillRect(0, 0, canvas.width, canvas.height)
  feathered.set(art, canvas)
  return canvas
}
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const settle = (n:number) => 1 - (1-clamp01(n)) ** 3

// A close shot of the faces cuts to the fighters on the same ground.
function openingPortraits(ctx: CanvasRenderingContext2D, w:number,h:number, actors: readonly Contestant[], age:number) {
  for (const [i,person] of actors.entries()) {
    const art=person.art
    const sw=art instanceof HTMLVideoElement ? art.videoWidth : art?.naturalWidth ?? 0
    const sh=art instanceof HTMLVideoElement ? art.videoHeight : art?.naturalHeight ?? 0
    if (!art || !sw || !sh) continue
    const left=i===0, x=left ? 0 : w*.5, width=w*.5
    const pan=clamp01(age/800)
    const scale=Math.max((width+w*.045)/sw,h*.94/sh)*1.48
    const iw=sw*scale,ih=sh*scale
    ctx.save()
    ctx.beginPath()
    const split=w*.5, slant=w*.038
    ctx.moveTo(left?0:split+slant,0);ctx.lineTo(left?split+slant:w,0)
    ctx.lineTo(left?split-slant:w,h);ctx.lineTo(left?0:split-slant,h);ctx.closePath();ctx.clip()
    ctx.fillStyle='#101316';ctx.fillRect(0,0,w,h)
    ctx.drawImage(art,x+(width-iw)/2+(left?1:-1)*pan*w*.012,(h-ih)*.18,iw,ih)
    ctx.fillStyle='rgba(11,14,16,.17)';ctx.fillRect(0,0,w,h)
    ctx.restore()
  }
}

export function drawVersus(ctx: CanvasRenderingContext2D, w: number, h: number, field: HTMLImageElement,
  left: Contestant, right: Contestant, age: number, calm: boolean): void {
  // One field and one horizon. Both silhouettes stay on screen until the cut to play.
  const compact = w < h
  const cx = w*.5, cy = h*(compact ? .44 : .50)
  const hold = calm ? 1 : clamp01((age-650)/2200)
  const opacity = ctx.globalAlpha
  ctx.save()
  ctx.fillStyle='#10151a'; ctx.fillRect(0,0,w,h)
  if(field.naturalWidth && field.naturalHeight) {
    const scale=Math.max(w/field.naturalWidth,h/field.naturalHeight)*(1.055-hold*.025)
    const iw=field.naturalWidth*scale, ih=field.naturalHeight*scale
    ctx.drawImage(field,(w-iw)*.5,(h-ih)*.50,iw,ih)
  }
  const shade=ctx.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'rgba(8,15,18,.78)');shade.addColorStop(.42,'rgba(12,18,21,.38)')
  shade.addColorStop(1,'rgba(9,13,17,.86)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
  for(const [i,person] of [left,right].entries()) {
    const side=i===0?-1:1
    const arrival=calm?1:settle((age-(i===0?35:215))/570)
    if(!arrival)continue
    const x=w * (i === 0 ? .24 : .76)+side*(1-arrival)*w*.29
    const cut=person.cut?.naturalWidth ? person.cut : null
    const source=cut ?? person.art
    const sw=source instanceof HTMLVideoElement?source.videoWidth:source?.naturalWidth??0
    const sh=source instanceof HTMLVideoElement?source.videoHeight:source?.naturalHeight??0
    ctx.save();ctx.globalAlpha=opacity*arrival
    if(source && sw && sh){
      const isCut=source===cut
      const sceneHeight=h * (compact ? .62 : 1.01)
      const scale=Math.min(sceneHeight/sh,w * (compact ? .71 : .595)/sw)*(1.09-.075*arrival-.015*hold)
      const width=sw*scale,height=sh*scale
      const middleY=cy+(compact?side*h*.12:0)
      ctx.translate(x,middleY)
      if(isCut && person.facesLeft!==(i===1)) ctx.scale(-1,1)
      const image = !isCut && source instanceof HTMLImageElement ? portraitOnField(source) : source
      ctx.drawImage(image,-width/2,-height/2,width,height)
    } else person.fallback(x,cy+h*.35,h*.65)
    ctx.restore()
  }
  const ink=ctx.createLinearGradient(0,h*.58,0,h)
  ink.addColorStop(0,'rgba(7,10,13,0)');ink.addColorStop(.67,'rgba(7,10,13,.59)');ink.addColorStop(1,'rgba(7,10,13,.96)')
  ctx.fillStyle=ink;ctx.fillRect(0,h*.58,w,h*.42)
  if (!calm && age<720) {
    if (age<600) openingPortraits(ctx,w,h,[left,right],age)
    const shutter=age<600 ? clamp01((age-550)/50) : 1-clamp01((age-600)/120)
    if (shutter>0) {
      ctx.fillStyle='rgba(11,14,16,'+(.78*shutter)+')'
      ctx.fillRect(0,0,w,h)
    }
  }
  const reveal=calm?1:settle((age-760)/260)
  const nameSize=Math.min(w*.15,h*.224,115)
  ctx.globalAlpha=opacity*reveal
  ctx.textBaseline='alphabetic';ctx.font='400 '+Math.round(nameSize)+'px "East Sea Dokdo","Song Myung",serif'
  ctx.shadowColor='#131314';ctx.shadowBlur=4;ctx.fillStyle='#f7e9d5'
  const inset=Math.max(15,w*.057), y=h*(compact?.84:.90)+(1-reveal)*h*.06
  ctx.textAlign='left';ctx.fillText(left.name,inset,y,w*.38)
  ctx.textAlign='right';ctx.fillText(right.name,w-inset,y,w*.38)
  ctx.shadowBlur=0
  const mark=calm?1:settle((age-890)/200)
  ctx.globalAlpha=opacity*mark
  ctx.font='italic 600 '+Math.round(Math.min(w*.067,h*.115))+'px Georgia,serif'
  ctx.textAlign='center';ctx.fillStyle='#e5d0ab';ctx.textBaseline='middle'
  ctx.fillText('VS',cx,y-nameSize*.26)
  ctx.restore()
}
