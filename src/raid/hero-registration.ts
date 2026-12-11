// Corrections in a 160px source cell, measured on the head and chest of the
// eight walking cels relative to neutral. Apply in sprite-local coordinates
// so mirroring preserves the same ground pivot.
const walkOffsets:Readonly<Record<string,readonly number[]>> = {
  'anim-px/gen-ara.png':[8,7,2,1,8,7,3,2],
  'anim-px/gen-ara_hd.png':[7,6,1,0,7,6,2,1],
}

export function hasRegisteredWalk(path:string):boolean {
  return Object.hasOwn(walkOffsets,path)
}

export function walkRegistration(path:string, frame:number, height:number):number {
  const offset=walkOffsets[path]?.[frame-4] ?? 0
  return offset*height/160
}

export function basicRootX(sprite:string):number {
  return sprite==='ara' ? 83 : 104
}
