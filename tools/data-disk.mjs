/**
 * 자료 하드의 에셋창고 — 12-16 새 윈도우 뒤 옛 D: 가 F: 가 됐다(지금 D: 는 50MB 부트 파티션).
 * 그림 고리 기록(asset-loop/state.json)이 있는 쪽을 고른다 · 둘 다 없으면 옛 이름 D:.
 */
import { existsSync } from 'node:fs'

export const ASSET_ROOT = ['D:/에셋창고', 'F:/에셋창고'].find((r) => existsSync(r + '/asset-loop/state.json')) ?? 'D:/에셋창고'
/** 옛 'D:/에셋창고/…' 경로를 지금 자료 하드로 */
export const assetPath = (p) => p.replace(/^D:[\\/]에셋창고/, ASSET_ROOT)
