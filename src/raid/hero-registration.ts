// Corrections in a 160px source cell, measured on the head and chest of the
// eight walking cels relative to neutral. Apply in sprite-local coordinates
// so mirroring preserves the same ground pivot.
const walkOffsets:Readonly<Record<string,readonly number[]>> = Object.fromEntries(
  // Registration is baked into these walking strips, in both densities.
  ['ara', 'haebi', 'sori', 'haesol', 'jumong', 'base-g-38-chopal-palmae', 'gaon', 'malgalgi', 'aw1-soseono']
    .flatMap(actor => [`anim-px/gen-${actor}.png`, `anim-px/gen-${actor}_hd.png`])
    .map(path => [path, []]),
)

export function hasRegisteredWalk(path:string):boolean {
  return Object.hasOwn(walkOffsets,path)
}

export function walkRegistration(path:string, frame:number, height:number):number {
  const offset=walkOffsets[path]?.[frame-4] ?? 0
  return offset*height/160
}

/** These plates retain the main 160px strip's pixel density. */
export function nativeCombatPlate(sprite:string):boolean {
  return sprite==='sori' || sprite==='jumong' || sprite==='base-g-38-chopal-palmae' || sprite==='gaon' || sprite==='malgalgi'
}

export function combatPlateScale(sprite:string, nativeScale:number, displayedBodyHeight:number):number {
  return nativeCombatPlate(sprite) ? nativeScale : displayedBodyHeight / 100
}

export function basicRootX(sprite:string):number {
  return sprite==='ara' ? 83 : 104
}

// Match the atlas origin to a backing-store pixel after the camera, DPR and facing
// transforms. Rotated poses keep their continuous pivot through hit and evade.
export function snapCelOrigin(ctx: Pick<CanvasRenderingContext2D, 'getTransform' | 'translate'>, x: number, y: number): void {
  const m = ctx.getTransform()
  if (m.b !== 0 || m.c !== 0 || !m.a || !m.d) return
  const left = m.e + m.a * x, top = m.f + m.d * y
  ctx.translate((Math.round(left) - left) / m.a, (Math.round(top) - top) / m.d)
}
