/**
 * 회유 대사 영어 — src/realm/data/woo-talk 와 같은 열쇠·같은 모양 (12-07). 영어 화면에서만 woo-lines.ts 가 고른다.
 * 한국어는 데이터 파일 그대로 (docs/realm/I18N.md 길 3).
 */
import type { WooBundle } from '../../realm/data/woo-talk/types.ts'
import { WOO_WORLD_EN } from './world.ts'
import { WOO_SOUTH_EN } from './south.ts'
import { WOO_YEONGNAM_EN } from './yeongnam.ts'
import { WOO_SEORABEOL_EN } from './seorabeol.ts'
import { WOO_JUMONG_EN } from './jumong.ts'
import { WOO_MAHAN_EN } from './mahan.ts'
import { WOO_TUTORIAL_EN } from './tutorial.ts'
import { WOO_BYEONHAN_MINI_EN } from './byeonhan-mini.ts'

export { RULER_GOES_EN, RULER_HELD_EN } from './ruler.ts'
export { KIND_HELD_EN, KIND_SPEAK_EN } from './kinds.ts'

export const WOO_TALK_EN: Readonly<Record<string, WooBundle>> = { ...WOO_BYEONHAN_MINI_EN, ...WOO_TUTORIAL_EN, ...WOO_MAHAN_EN, ...WOO_JUMONG_EN, ...WOO_SEORABEOL_EN, ...WOO_YEONGNAM_EN, ...WOO_SOUTH_EN, ...WOO_WORLD_EN }
