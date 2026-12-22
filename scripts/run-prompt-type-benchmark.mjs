import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const cases = JSON.parse(await readFile(resolve('benchmarks/prompt-type-cases.json'), 'utf8'))
const endpoint = process.env.BENCHMARK_API_URL
const origin = process.env.PROMPTPRO_EXTENSION_ORIGIN

async function runCase(testCase) {
  if (!endpoint || !origin) {
    return { status: 'NOT_RUN', reason: 'BENCHMARK_API_URL and PROMPTPRO_EXTENSION_ORIGIN are required for live DeepSeek results.' }
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({
        originalText: testCase.original,
        promptType: testCase.promptType,
        style: 'auto',
        locale: testCase.locale,
        platform: 'chatgpt',
      }),
    })
    const body = await response.json()
    return response.ok
      ? { status: 'COMPLETED', result: body.result?.improvedText ?? '', detectedType: body.result?.detectedType ?? '' }
      : { status: 'FAILED', errorCode: body.error?.code ?? `HTTP ${response.status}` }
  } catch {
    return { status: 'FAILED', errorCode: 'network-error' }
  }
}

const results = []
for (const testCase of cases) {
  const result = await runCase(testCase)
  results.push({
    id: testCase.id,
    promptType: testCase.promptType,
    compatibilityStyle: 'auto',
    locale: testCase.locale,
    original: testCase.original,
    ...result,
    manualReview: {
      preservesIntent: null,
      followsPromptType: null,
      avoidsInventedFacts: null,
      languageMatches: null,
    },
  })
}

console.log(JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2))
