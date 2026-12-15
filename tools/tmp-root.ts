/**
 * 도구의 임시 폴더 — C 드라이브 SSD 가 고장 중이라(11-30 · CLAUDE.md 맨 위) 크롬 임시 프로필·찍은 장면을 D 에 둔다.
 * D:/에셋창고/tmp 가 있으면 거기, 없으면(다른 PC·CI) 운영체제 임시 폴더.
 */
import { existsSync } from 'node:fs'
import { tmpdir as osTmp } from 'node:os'

// 12-16: 자료 하드가 F: 로 바뀜 · 50MB 부트 파티션 D: 에는 쓰지 않는다
const D_TMP = ['D:/에셋창고/asset-loop/state.json', 'F:/에셋창고/asset-loop/state.json'].filter(existsSync).map((f) => f.slice(0, 2) + '/에셋창고/tmp')[0] ?? ''
export const tmpdir = (): string => (D_TMP && existsSync(D_TMP) ? D_TMP : osTmp())
