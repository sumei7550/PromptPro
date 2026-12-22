import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openPromptLibrary } from '../src/background/open-prompt-library.ts'

test('opens the side panel before waiting for Library selection storage', async () => {
  const calls: string[] = []
  let resolveOpen!: () => void
  let resolveSelection!: () => void

  const result = openPromptLibrary(42, {
    openSidePanel: windowId => {
      calls.push(`open:${windowId}`)
      return new Promise<void>(resolve => { resolveOpen = resolve })
    },
    selectLibrary: () => {
      calls.push('select:library')
      return new Promise<void>(resolve => { resolveSelection = resolve })
    },
  })

  assert.deepEqual(calls, ['open:42', 'select:library'])
  resolveSelection()
  resolveOpen()
  await result
})

test('reports side panel or storage failures to the caller', async () => {
  await assert.rejects(openPromptLibrary(7, {
    openSidePanel: async () => { throw new Error('user gesture lost') },
    selectLibrary: async () => undefined,
  }), /user gesture lost/)
})
