/**
 * 사극 말투 (형 12-08 「스토리 대사들은 대하드라마 · KBS 사극 말투로 · 검수 린트도」) — 규칙서 docs/realm/SAGEUK-STYLE.md
 *  - 녹음 안 된 글 대사(회의 진언 · 서막 대화 · 사건 카드 · 회유 대사)는 tools/sageuk-lint.ts 가 0 곳
 *  - 군주에게 하는 말은 문장마다 하옵소서체 · 해요체 · 요즘 입말 · 외래어 · 조선 칭호(전하·마마) 없음
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

test('사극 말투 린트 0 곳', () => {
  const r = spawnSync(process.execPath, ['--experimental-strip-types', 'tools/sageuk-lint.ts', '--list'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout.split('\n').filter((l) => /:\d+ /.test(l)).slice(0, 20).join('\n'))
})
