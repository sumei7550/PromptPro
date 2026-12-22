import { FEEDBACK_API_ENDPOINT } from '@/shared/constants'
import type { Locale, Platform } from '@/shared/types'

const FEEDBACK_TIMEOUT_MS = 8_000

type FeedbackInput = {
  message: string
  locale: Locale
  extensionVersion: string
  platform?: Platform | null
}

export async function submitPromptProFeedback(input: FeedbackInput): Promise<void> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), FEEDBACK_TIMEOUT_MS)

  try {
    const response = await fetch(FEEDBACK_API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message,
        locale: input.locale,
        extensionVersion: input.extensionVersion,
        source: 'extension',
        ...(input.platform ? { platform: input.platform } : {}),
      }),
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!response.ok) throw new Error(`Feedback submission failed with status ${response.status}`)
  } finally {
    window.clearTimeout(timeoutId)
  }
}
