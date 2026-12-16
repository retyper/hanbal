#!/usr/bin/env node
/**
 * 눈 검수를 Claude Code 창에서 직접 본 띠를 합격으로 적는다 (API 없음 · 비용 0).
 * 12-16 형 「검수랑 린트는 llm 안 쓴 자동인 줄 알았는데 또 크레딧 써버렸네」 — Opus API 눈 검수 대신,
 * 고리가 숫자 검사만 붙은 띠를 「눈 검수 대기」로 두면 Claude 가 비교판·원화판·20칸을 직접 보고 여기로 적는다.
 * 그다음 npm run assets:repair -- <gate> --review=claude 없이 --apply 로 넣는다 (형 승인 sha1 은 따로 tools/asset-owner-approvals.json).
 *
 *   node tools/asset-eye-approve.mjs <gate 폴더> <띠 열쇠> "<본 것 한 줄>" [--downed]
 *   --downed: 여장수 19칸(쓰러짐 뒷모습·머리 왼쪽·허리→골반 선)도 직접 봤다
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { REVIEW_SCHEMA } from './asset-vision.mjs'

const [gate, key, note] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const downed = process.argv.includes('--downed')
if (!gate || !key || !note) throw new Error('쓰는 법: node tools/asset-eye-approve.mjs <gate 폴더> <띠 열쇠> "<본 것 한 줄>" [--downed]')
const sha1 = (f) => createHash('sha1').update(readFileSync(f)).digest('hex')
const cacheFile = join(gate, 'asset-vision-cache.json')
const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {}
const at = new Date().toISOString().slice(0, 10)
for (const k of [key, key + '_hd']) {
  const f = join(gate, k + '.png')
  if (!existsSync(f)) continue
  cache[k] = {
    schema: REVIEW_SCHEMA, sha1: sha1(f), same: true, confidence: null, problems: [],
    model: 'claude-code-eye', votes: 1, note, ...(downed ? { fallRule: true, fall: { pass: true, by: 'claude-code-eye' } } : {}), at,
  }
  console.log('눈 검수 합격', k, cache[k].sha1)
}
writeFileSync(cacheFile, JSON.stringify(cache, null, 2) + '\n')
