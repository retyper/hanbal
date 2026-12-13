import { LAND as YEONGNAM_LAND } from './yeongnam-land.ts'
import { LAND as BYEONHAN_LAND } from './byeonhan-mini-land.ts'
/** Geographic presentation for the two free-play maps in the south-east. */
import { makeWorldGeo, type LL } from './geoframe.ts'
import { LAND, ISLES, RIVERS } from './yeongnam-geo.ts'
import { YEONGNAM_PROJ } from './yeongnam.ts'

const ground = {tiles:[], lands:[LAND], isles:ISLES, rivers:RIVERS}

export const YEONGNAM_WORLD = makeWorldGeo({
  ...ground, proj:YEONGNAM_PROJ, scale:1, base:'map-han/yeongnam.webp', reliefLand: YEONGNAM_LAND,
})

export const BYEONHAN_WORLD = makeWorldGeo({
  ...ground, proj:{lon0:128.02,lon1:129.28,lat0:34.73,lat1:35.67}, scale:2,
  base:'map-han/byeonhan-mini.webp', reliefLand: BYEONHAN_LAND,
})

/** Settled places follow the existing Yeongnam anchors. Fictional villages and islands are gameplay placements. */
export const BYEONHAN_PLACES: Readonly<Record<string, LL>> = {
  'our-cap':[128.56,35.224], 'our-north':[128.585,35.332], 'our-east':[128.69,35.275],
  'guya-cap':[128.88,35.23], 'guya-iron':[128.98,35.33], 'guya-vil':[128.76,35.28],
  'anya-cap':[128.41,35.27], 'anya-fort':[128.26,35.34], 'anya-vil':[128.285,35.185],
  'miri-cap':[128.7507,35.4956], 'miri-vil':[128.82,35.41],
  'goja-cap':[128.322,34.975], 'goja-vil':[128.414,34.951], 'dokro-cap':[129.08,35.21],
  sodo:[128.658,35.435], 'wild-galmae':[128.195,35.26], 'wild-beodeul':[128.505,35.483],
  'wild-gomgol':[129.05,35.45], 'wild-neoreun':[128.985,35.265], 'wild-seobu':[128.16,35.06],
  'wild-keunseom':[128.511,34.88], 'wild-dolseom':[128.874,35.04],
}
