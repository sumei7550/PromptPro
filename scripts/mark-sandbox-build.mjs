import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const output = resolve('dist-dev')
const locales = [
  ['en', 'PromptPro [SANDBOX]: Local Prompt Optimizer'],
  ['zh_CN', 'PromptPro [SANDBOX]：本地 AI 提示词优化器'],
]

for (const [locale, name] of locales) {
  const file = resolve(output, '_locales', locale, 'messages.json')
  const messages = JSON.parse(await readFile(file, 'utf8'))
  messages.extName.message = name
  await writeFile(file, `${JSON.stringify(messages, null, 2)}\n`)
}

console.log('Sandbox extension name marked in dist-dev locales.')
