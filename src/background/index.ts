import { getFreeUsageState } from '@/shared/storage'
import { ANALYTICS_API_ENDPOINT, PRICING_URL } from '@/shared/constants'
import { requestPromptProOptimization } from '@/services/promptpro-api-client'
import { openPromptLibrary } from './open-prompt-library'

const analyticsSessionId = crypto.randomUUID()
const mixpanelOs: Record<chrome.runtime.PlatformOs, string> = {
  win: 'Windows',
  mac: 'Mac OS X',
  linux: 'Linux',
  cros: 'Chrome OS',
  android: 'Android',
  openbsd: 'OpenBSD',
  fuchsia: 'Fuchsia',
}
let operatingSystemPromise: Promise<string | undefined> | null = null

function getOperatingSystem(): Promise<string | undefined> {
  operatingSystemPromise ??= chrome.runtime.getPlatformInfo()
    .then(info => mixpanelOs[info.os])
    .catch(() => undefined)
  return operatingSystemPromise
}

async function sendAnalyticsEvent(event: unknown, properties: unknown): Promise<void> {
  if (typeof event !== 'string' || !event.startsWith('ext_') || !properties || typeof properties !== 'object' || Array.isArray(properties)) return
  try {
    const os = await getOperatingSystem()
    await fetch(ANALYTICS_API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, properties, sessionId: analyticsSessionId, ...(os ? { os } : {}) }),
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    })
  } catch {
    // Analytics is best-effort and does not affect user actions.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'save-selection-as-template', title: 'Save selection as PromptPro template', contexts: ['selection'] })
})

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.windowId === undefined) return
  await chrome.sidePanel.open({ windowId: tab.windowId })
})

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === 'save-selection-as-template' && info.selectionText?.trim()) {
    chrome.storage.local.set({ pendingTemplateDraft: info.selectionText.trim() })
  }
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_PROMPT_LIBRARY') {
    const windowId = sender.tab?.windowId
    if (windowId === undefined) {
      sendResponse({ success: false, error: 'window-unavailable' })
      return false
    }
    void openPromptLibrary(windowId, {
      openSidePanel: targetWindowId => chrome.sidePanel.open({ windowId: targetWindowId }),
      selectLibrary: () => chrome.storage.local.set({ pendingSidePanelSection: 'library' }),
    })
      .then(() => sendResponse({ success: true }))
      .catch(error => {
        console.error('Could not open Prompt Library side panel.', error)
        sendResponse({ success: false, error: 'side-panel-open-failed' })
      })
    return true
  }

  if (message.type === 'PROMPTPRO_TRACK_EVENT') {
    void sendAnalyticsEvent(message.event, message.properties).then(() => sendResponse({ ok: true }))
    return true
  }
  if (message.type === 'PROMPTPRO_AI_OPTIMIZE') {
    handleAiOptimize(message.payload).then(sendResponse)
    return true
  }

  if (message.type === 'OPTIMIZE_PROMPT') {
    handleOptimize()
      .then(sendResponse)
      .catch(() => sendResponse({ success: false, error: 'Optimization failed' }))
    return true
  }

  if (message.type === 'INSERT_TEMPLATE') {
    handleInsertTemplate(message.payload)
    return false
  }

  if (message.type === 'OPEN_PRICING') {
    void chrome.tabs.create({ url: PRICING_URL })
    return false
  }
})

async function handleAiOptimize(payload: Readonly<Record<string, unknown>>) {
  const usage = await getFreeUsageState()
  if (usage.quotaExhausted) {
    return { ok: false, error: { code: 'quota-exhausted', message: 'Free AI Improve quota exhausted.' } }
  }
  return requestPromptProOptimization(payload).catch(() => ({
    ok: false,
    error: { code: 'network-error', message: 'Could not reach the PromptPro API.' },
  }))
}

/**
 * Legacy quota-only message retained for compatibility with older callers.
 * The P0-03 AI path uses PROMPTPRO_AI_OPTIMIZE above.
 */
async function handleOptimize(): Promise<{ success: boolean; error?: string }> {
  const usage = await getFreeUsageState()
  if (usage.quotaExhausted) return { success: false, error: 'quota-exhausted' }

  // 让 content script 走本地 fallback 优化路径
  return { success: false, error: 'local-only' }
}

async function handleInsertTemplate(payload: { text: string }) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return

  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: 'INSERT_TEMPLATE',
      payload,
    })
  } catch {
    // Content script 尚未注入 — 动态注入一次性插入函数
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: insertTextToInput,
        args: [payload.text],
      })
    } catch {
      // 当前页不在支持的平台域内，或无权限
    }
  }
}

function insertTextToInput(text: string) {
  const selectors = [
    '#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    'div[contenteditable="true"][data-placeholder]',
    'div[contenteditable="true"][translate="no"]',
    'rich-textarea div[contenteditable="true"]',
    'textarea#chat-input',
    'textarea[placeholder]',
    'textarea',
    'div[contenteditable="true"]',
  ]

  let el: HTMLElement | null = null
  for (const s of selectors) {
    el = document.querySelector<HTMLElement>(s)
    if (el) break
  }
  if (!el) return

  el.focus()

  if (el instanceof HTMLTextAreaElement) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    setter?.call(el, text)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  } else {
    document.execCommand('selectAll', false)
    document.execCommand('delete', false)
    document.execCommand('insertText', false, text)
    if (!el.textContent?.trim()) {
      const paragraph = document.createElement('p')
      paragraph.textContent = text
      el.replaceChildren(paragraph)
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }))
    }
  }
}
