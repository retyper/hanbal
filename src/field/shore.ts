import { G_DEEP, G_MUD, G_PLAIN, G_SHALLOW, type Deco, type FieldMap, type Shore } from './types.ts'

/** Shoreline traced from field-riverfort/shore.webp, north to south. */
const WATERLINE = [.729,.711,.709,.726,.737,.734,.721,.736,.750,.748,.725,.736,.745,.740,.733,.737,.769]
export const SHORE_WIDTH = 1.12

export function waterline(v: number, width: number, length: number): number {
  const sample = Math.min(WATERLINE.length-1,Math.max(0,v/width*(WATERLINE.length-1)))
  const a = Math.floor(sample)
  const west = WATERLINE[a]!, east = WATERLINE[a+1] ?? west
  return (west+(east-west)*(sample-a))*length*SHORE_WIDTH
}

/** The landing is on the attacker's edge, with an unobstructed dry route toward the village. */
export function layShore(map: FieldMap, kind: Shore['kind'], defender: 0|1): void {
  const side = defender === 1 ? 0 : 1
  map.shore = {kind,side}
  const coastU = (fromWest: number): number => side === 1 ? fromWest : map.u-fromWest-1
  for (let v=0; v<map.w; v++) {
    const limit = Math.round(waterline(v+.5,map.w,map.u))
    for (let x=limit-(kind==='mudflat'?6:0); x<map.u; x++) {
      const i = coastU(x)*map.w+v
      if (map.cells[i] !== G_PLAIN) continue
      map.cells[i] = x<limit ? G_MUD : x<limit+(kind==='mudflat'?9:4) ? G_SHALLOW : G_DEEP
    }
  }
  const props: Deco[] = []
  for (const rel of [.27,.62,.76]) {
    const v = Math.round(map.w*rel)
    const u = coastU(Math.round(waterline(v,map.w,map.u))-5)
    props.push({k:kind==='sea'?'boat-beached':'reeds-big',u:u+.5,v:v+.55,heightCells:kind==='sea'?4.5:3})
  }
  map.deco = [...(map.deco ?? []), ...props]
}
