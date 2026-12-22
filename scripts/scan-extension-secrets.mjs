import { readdir, readFile } from 'node:fs/promises'
import { extname, join, relative, resolve } from 'node:path'

const requestedOutput = process.argv[2] ?? 'dist-release'
const allowedOutputs = new Set(['dist-release', 'dist-dev'])
if (!allowedOutputs.has(requestedOutput)) {
  throw new Error(`Unsupported extension output directory: ${requestedOutput}`)
}
const outputDirectory = resolve(process.cwd(), requestedOutput)
const textExtensions = new Set(['.js', '.json', '.html', '.css', '.map', '.txt'])
const forbiddenPatterns = [
  { label: 'DeepSeek provider endpoint', pattern: /api\.deepseek\.com/i },
  { label: 'OpenAI provider endpoint', pattern: /api\.openai\.com/i },
  { label: 'DeepSeek server-only API key variable', pattern: /DEEPSEEK_API_KEY/ },
  { label: 'legacy server-only API key variable', pattern: /(?:OPENAI_|\bAI_)API_KEY/ },
  { label: 'Supabase service-role variable', pattern: /SUPABASE_SERVICE_ROLE_KEY/ },
  { label: 'provider authorization header', pattern: /Authorization["']?\s*:/i },
  { label: 'provider-style secret', pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}/ },
]

const configuredSecrets = [
  ['DEEPSEEK_API_KEY', process.env.DEEPSEEK_API_KEY],
  ['AI_API_KEY', process.env.AI_API_KEY],
  ['OPENAI_API_KEY', process.env.OPENAI_API_KEY],
  ['SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY],
]

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  return (await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? listFiles(path) : [path]
  }))).flat()
}

const findings = []
for (const path of await listFiles(outputDirectory)) {
  if (!textExtensions.has(extname(path))) continue
  const content = await readFile(path, 'utf8')
  for (const { label, pattern } of forbiddenPatterns) {
    if (pattern.test(content)) findings.push(`${relative(outputDirectory, path)}: ${label}`)
  }
  for (const [name, configuredSecret] of configuredSecrets) {
    if (configuredSecret && configuredSecret.length >= 8 && content.includes(configuredSecret)) {
      findings.push(`${relative(outputDirectory, path)}: configured ${name} value`)
    }
  }
}

if (findings.length > 0) {
  console.error('Extension bundle secret scan: FAIL')
  for (const finding of findings) console.error(`- ${finding}`)
  process.exitCode = 1
} else {
  console.log(`Extension bundle secret scan (${requestedOutput}): PASS`)
  console.log('- No DeepSeek or OpenAI provider endpoint')
  console.log('- No server-only environment variable')
  console.log('- No Supabase service-role credential')
  console.log('- No provider authorization header')
  console.log('- No provider-style or configured API key')
}
