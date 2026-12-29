import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { it } from 'node:test'
import assert from 'node:assert/strict'

const filter = fileURLToPath(new URL('../tools/pages-shrink.mjs', import.meta.url))
const references: string[] = JSON.parse(readFileSync(new URL('../tools/release-reference-images.json', import.meta.url), 'utf8'))
const icon = 'realm/logo/title.png'

function fixture(t: { after(callback: () => void): void }, html = '<!doctype html>') {
  const parent = realpathSync(tmpdir())
  const root = mkdtempSync(join(parent, 'first-realms-release-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(root)), parent)
    rmSync(root, { recursive: true, force: true })
  })
  mkdirSync(join(root, 'assets'))
  writeFileSync(join(root, 'index.html'), html)
  for (const path of [icon, ...references]) {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, path)
  }
  return root
}

function run(root: string) {
  return spawnSync(process.execPath, ['--experimental-strip-types', filter, root, '--drop-only'],
    { encoding: 'utf8', windowsHide: true })
}

it('배포 필터는 제작 원본 두 장을 빼고 게임 로고는 그대로 둔다', (t) => {
  const root = fixture(t)
  const result = run(root)
  assert.equal(result.status, 0, result.stderr)
  assert.ok(references.every((path) => !existsSync(join(root, path))))
  assert.equal(readFileSync(join(root, icon), 'utf8'), icon)
})

it('배포 파일이 제작 원본을 직접 부르면 빌드를 실패시킨다', (t) => {
  const root = fixture(t, '<!doctype html><img src="' + references[0] + '">')
  const result = run(root)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /배포용 파일이 작업 참고 사진을 참조함: index.html/)
})
