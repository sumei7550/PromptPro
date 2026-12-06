import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { buildRefineAnswers, type AnswerDraft } from '../src/content/refine-flow.ts'
import {
  generateRefinedPrompt,
  generateRefineQuestions,
  parseRefineQuestionsResponse as parseExtensionQuestions,
  type RefineQuestion,
} from '../src/services/refine-service.ts'
import {
  REFINE_GENERATION_SYSTEM_PROMPT,
  REFINE_QUESTIONS_SYSTEM_PROMPT,
  buildRefineQuestionsRequest,
  buildRefineRequest,
  parseRefineInput,
  parseRefineQuestionsInput,
  parseRefineQuestionsResponse,
  parseRefineResponse,
  RefineServerError,
} from '../website/src/lib/refine.ts'

const question = (
  id: string,
  label: string,
  options: string[],
  type: 'single' | 'multiple' | 'text' = 'single',
): RefineQuestion => ({
  id,
  question: label,
  type,
  options: options.map((option, index) => ({ id: `${id}-${index + 1}`, label: option })),
  allowOther: type !== 'text',
  required: false,
})

const benchmarks = [
  { prompt: 'write a story', locale: 'en' as const, directions: ['genre', 'audience', 'length'], questions: [question('q1', 'What genre should the story use?', ['Fantasy', 'Romance']), question('q2', 'Who is the target audience?', ['Children', 'Young Adult', 'Adult']), question('q3', 'What length should the story be?', ['Flash fiction', 'Short story'])] },
  { prompt: '写一封请假邮件', locale: 'zh' as const, directions: ['日期', '原因', '收件'], questions: [question('q1', '请假日期是什么？', [], 'text'), question('q2', '是否需要说明请假原因？', ['说明具体原因', '保持简要']), question('q3', '收件对象是谁？', ['直属主管', '人事'])] },
  { prompt: '帮我分析支付失败原因', locale: 'zh' as const, directions: ['支付', '错误', '阶段'], questions: [question('q1', '使用了什么支付方式或渠道？', ['银行卡', '电子钱包']), question('q2', '显示了什么错误提示？', [], 'text'), question('q3', '支付在哪个阶段失败？', ['发起支付', '验证', '扣款后'])] },
  { prompt: '写一个react登录组件', locale: 'zh' as const, directions: ['TypeScript', '认证', '样式'], questions: [question('q1', '项目使用 JavaScript 还是 TypeScript？', ['JavaScript', 'TypeScript']), question('q2', '组件需要怎样对接认证？', ['仅 UI', '调用现有认证接口']), question('q3', '是否需要遵循现有样式约定？', ['遵循现有项目', '提供最小默认样式'])] },
  { prompt: '帮我写一份产品介绍', locale: 'zh' as const, directions: ['产品', '用户', '用途'], questions: [question('q1', '要介绍的产品是什么？', [], 'text'), question('q2', '目标用户是谁？', [], 'text'), question('q3', '这份介绍的用途或发布场景是什么？', ['官网', '销售资料', '应用商店'])] },
]

test('question and generation prompts enforce the Dynamic Refine product boundary', () => {
  assert.match(REFINE_QUESTIONS_SYSTEM_PROMPT, /materially improve/i)
  assert.match(REFINE_QUESTIONS_SYSTEM_PROMPT, /already present/i)
  assert.match(REFINE_QUESTIONS_SYSTEM_PROMPT, /Never return more than three/i)
  assert.match(REFINE_QUESTIONS_SYSTEM_PROMPT, /Do not answer or perform/i)
  assert.match(REFINE_GENERATION_SYSTEM_PROMPT, /explicit user requirements/i)
  assert.match(REFINE_GENERATION_SYSTEM_PROMPT, /Do not invent requirements/i)
  assert.match(REFINE_GENERATION_SYSTEM_PROMPT, /Ignore unanswered or skipped/i)
})

test('five benchmark fixtures stay relevant, language-matched, and bounded to three questions', () => {
  for (const benchmark of benchmarks) {
    assert.ok(benchmark.questions.length <= 3)
    const allText = benchmark.questions.map(item => item.question).join(' ')
    for (const direction of benchmark.directions) assert.match(allText, new RegExp(direction, 'i'))
    if (benchmark.locale === 'zh') assert.match(allText, /[\u3400-\u9fff]/)
  }
})

test('server contracts map only current prompt, answers, locale, and platform', () => {
  const questionsInput = parseRefineQuestionsInput({ prompt: ' write a story ', locale: 'en', platform: 'chatgpt', conversation: ['private'] })
  assert.deepEqual(questionsInput, { prompt: 'write a story', locale: 'en', platform: 'chatgpt' })
  const refineInput = parseRefineInput({
    sourcePrompt: 'write a story', locale: 'en', platform: 'chatgpt', conversation: ['private'],
    answers: [{ questionId: 'q1', question: 'Genre?', answer: 'Romance' }],
  })
  assert.equal('conversation' in refineInput, false)
  assert.deepEqual(refineInput.answers[0]?.answer, 'Romance')

  const questionRequest = buildRefineQuestionsRequest(questionsInput)
  const generationRequest = buildRefineRequest(refineInput)
  assert.deepEqual(questionRequest.response_format, { type: 'json_object' })
  assert.deepEqual(generationRequest.response_format, { type: 'json_object' })
  assert.doesNotMatch(JSON.stringify(questionRequest), /private/)
  assert.doesNotMatch(JSON.stringify(generationRequest), /private/)
})

test('server and extension reject more than three or malformed questions', () => {
  const providerResponse = (questions: unknown[]) => ({ choices: [{ message: { content: JSON.stringify({ questions }) } }] })
  assert.throws(
    () => parseRefineQuestionsResponse(providerResponse([1, 2, 3, 4])),
    (error: unknown) => error instanceof RefineServerError && error.code === 'malformed-response',
  )
  assert.throws(() => parseExtensionQuestions({ ok: true, result: { questions: [1] } }), /malformed/i)
})

test('single, multiple, text, Other, and Skip serialize without inventing answers', () => {
  const questions: RefineQuestion[] = [
    question('single', 'Audience?', ['Adult', 'Young Adult']),
    question('multiple', 'Themes?', ['Trust', 'Growth'], 'multiple'),
    question('text', 'Product?', [], 'text'),
  ]
  const drafts = new Map<string, AnswerDraft>([
    ['single', { selected: new Set(['single-2']), text: '', other: '', useOther: false }],
    ['multiple', { selected: new Set(['multiple-1']), text: '', other: 'First love', useOther: true }],
    // The text question is intentionally skipped.
  ])
  assert.deepEqual(buildRefineAnswers(questions, drafts), [
    { questionId: 'single', question: 'Audience?', answer: 'Young Adult' },
    { questionId: 'multiple', question: 'Themes?', answer: ['Trust', 'First love'] },
  ])
})

test('write a story refinement carries explicit answers and no conversation history', async () => {
  const questions = benchmarks[0]!.questions
  let capturedQuestions: Readonly<Record<string, unknown>> | undefined
  const loaded = await generateRefineQuestions(
    { prompt: 'write a story', locale: 'en', platform: 'chatgpt' },
    async payload => { capturedQuestions = payload; return { ok: true, result: { questions } } },
  )
  assert.equal(loaded.length, 3)
  assert.deepEqual(capturedQuestions, { prompt: 'write a story', locale: 'en', platform: 'chatgpt' })

  const answers = [
    { questionId: 'q1', question: questions[0]!.question, answer: 'Romance' },
    { questionId: 'q2', question: questions[1]!.question, answer: 'Young Adult' },
    { questionId: 'q3', question: questions[2]!.question, answer: 'Short Story (1,000–5,000 words)' },
  ]
  let capturedRefine: Readonly<Record<string, unknown>> | undefined
  const result = await generateRefinedPrompt(
    { sourcePrompt: 'write a story', answers, locale: 'en', platform: 'chatgpt' },
    async payload => {
      capturedRefine = payload
      return { ok: true, result: { improvedText: 'Write a Romance short story of 1,000–5,000 words for a Young Adult audience.', detectedLanguage: 'en', detectedType: 'writing', warnings: [], metadata: { requestId: 'refine-1' } } }
    },
  )
  assert.match(result.improvedText, /Romance/)
  assert.match(result.improvedText, /Young Adult/)
  assert.match(result.improvedText, /1,000–5,000/)
  assert.deepEqual(capturedRefine, { sourcePrompt: 'write a story', answers, locale: 'en', platform: 'chatgpt' })
})

test('provider refinement output must use the existing OptimizationResult-shaped fields', () => {
  const parsed = parseRefineResponse({ choices: [{ message: { content: JSON.stringify({ improvedPrompt: 'Write a Romance story.', detectedLanguage: 'en', detectedType: 'writing', warnings: [] }) } }] })
  assert.equal(parsed.improvedText, 'Write a Romance story.')
  assert.throws(
    () => parseRefineResponse({ choices: [{ message: { content: JSON.stringify({ improvedPrompt: '', detectedLanguage: 'en', detectedType: 'writing', warnings: [] }) } }] }),
    (error: unknown) => error instanceof RefineServerError && error.code === 'malformed-response',
  )
})

test('Refine wizard uses the same desktop and compact panel sizing as Improve', async () => {
  const source = await readFile('src/content/refine-ui.ts', 'utf8')
  assert.match(source, /\.panel \{ width: 748\.667px; height: 398\.667px;/)
  assert.match(source, /\.panel \{ width: 100%; height: min\(620px, calc\(100vh - 16px\)\);/)
})
