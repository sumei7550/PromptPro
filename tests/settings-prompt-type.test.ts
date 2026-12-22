import test from 'node:test'
import assert from 'node:assert/strict'
import { getSettings } from '../src/shared/storage.ts'

test('new settings default Prompt Type and Style to Auto while preserving a legacy Style', async () => {
  const originalChrome = Reflect.get(globalThis, 'chrome')
  let storedSettings: Record<string, unknown> | undefined
  const chromeStub = {
    storage: {
      local: {
        get: async () => storedSettings ? { settings: storedSettings } : {},
        set: async (values: { settings?: Record<string, unknown> }) => { storedSettings = values.settings },
      },
      sync: { get: async () => ({}) },
    },
  }

  Reflect.set(globalThis, 'chrome', chromeStub)
  try {
    const freshSettings = await getSettings()
    assert.equal(freshSettings.promptType, 'auto')
    assert.equal(freshSettings.optimizeStyle, 'auto')

    storedSettings = { locale: 'zh', optimizeStyle: 'structured', freeAiImproveUsed: 2 }
    const migratedSettings = await getSettings()
    assert.equal(migratedSettings.promptType, 'auto')
    assert.equal(migratedSettings.optimizeStyle, 'structured')
    assert.equal(migratedSettings.freeAiImproveUsed, 2)
  } finally {
    if (originalChrome === undefined) Reflect.deleteProperty(globalThis, 'chrome')
    else Reflect.set(globalThis, 'chrome', originalChrome)
  }
})
