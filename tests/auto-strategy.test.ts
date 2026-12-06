import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { DEFAULT_SETTINGS } from '../src/shared/constants.ts'
import { runLocalOptimization } from '../src/content/optimizer.ts'

const cases = JSON.parse(await readFile(resolve('benchmarks/auto-cases.json'), 'utf8')) as Array<{
  original: string
  locale: 'zh' | 'en'
  autoReference: string
  structuredReference: string
}>

test('uses Auto for new settings and preserves the fixed benchmark inputs', () => {
  assert.equal(DEFAULT_SETTINGS.optimizeStyle, 'auto')
  assert.deepEqual(cases.map(item => item.original), [
    'write a story', '写一封请假邮件', '帮我分析支付失败原因', '写一个react登录组件', '帮我写一份产品介绍',
  ])
})

test('Auto fallback stays language-matched, avoids arbitrary numeric specifications, and differs from Structured', () => {
  for (const item of cases) {
    const auto = runLocalOptimization(item.original, 'auto').improvedText
    const structured = runLocalOptimization(item.original, 'structured').improvedText
    assert.ok(auto.length > item.original.length)
    assert.notEqual(auto, structured)
    assert.doesNotMatch(auto, /\b\d+\s*[-–]\s*\d+\s*(words?|字|个|项)\b/i)
    if (item.locale === 'zh') assert.match(auto, /[\u3400-\u9fff]/u)
    else assert.doesNotMatch(auto, /[\u3400-\u9fff]/u)
  }
})

test('benchmark references document the intended product difference', () => {
  assert.match(cases[0]?.autoReference ?? '', /Leave genre, setting, length, and point of view open/i)
  assert.match(cases[0]?.structuredReference ?? '', /organized sections/i)
  assert.match(cases[3]?.autoReference ?? '', /认证接口/)
  assert.match(cases[4]?.structuredReference ?? '', /组织/)
})
