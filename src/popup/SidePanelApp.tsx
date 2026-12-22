import { useEffect, useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import { allTemplates } from '@/shared/templates'
import { consumeFreeAiImproves, getFreeUsageState, getRemainingUsage, getSettings, initializeLocale, recordOptimization } from '@/shared/storage'
import type { Locale, Platform, PromptType } from '@/shared/types'
import { translate } from '@/shared/i18n'
import { HELP_URL } from '@/shared/constants'
import { submitPromptProFeedback } from '@/services/feedback-api-client'
import { optimizePrompt } from '@/services/optimization-service'
import { AI_ENGINE_ID } from '@/services/ai-optimization-engine'
import { CategoryNav } from './components/CategoryNav'
import { PersonalAssets } from './components/PersonalAssets'
import { SearchBar } from './components/SearchBar'
import { SettingsPanel } from './components/SettingsPanel'
import { TemplateLibrary } from './components/TemplateLibrary'
import { saveSettings } from '@/shared/storage'
import logoSvg from '@/assets/icons/icon.svg'
import chatgptIcon from '../../chatgpt.jpeg'
import geminiIcon from '../../gemini.jpeg'
import claudeIcon from '../../claude.jpeg'

type IconName = 'sparkle' | 'library' | 'home' | 'more' | 'help' | 'feedback' | 'globe' | 'general' | 'image' | 'video' | 'code' | 'research' | 'chevron' | 'check' | 'send'

const sendTargets: ReadonlyArray<{ platform: Platform; label: string; url: string; icon: string }> = [
  { platform: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/', icon: 'chatgpt' },
  { platform: 'claude', label: 'Claude', url: 'https://claude.ai/new', icon: 'claude' },
  { platform: 'perplexity', label: 'Perplexity', url: 'https://www.perplexity.ai/', icon: 'perplexity' },
  { platform: 'lovable', label: 'Lovable', url: 'https://lovable.dev/', icon: 'lovable' },
  { platform: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app', icon: 'gemini' },
]

const footerSites: ReadonlyArray<{ platform: Platform; label: string; url: string }> = [
  { platform: 'deepseek', label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
  { platform: 'doubao', label: 'Doubao', url: 'https://www.doubao.com/chat/' },
  { platform: 'perplexity', label: 'Perplexity', url: 'https://www.perplexity.ai/' },
  { platform: 'copilot', label: 'Microsoft Copilot', url: 'https://copilot.microsoft.com/' },
  { platform: 'grok', label: 'Grok', url: 'https://grok.com/' },
  { platform: 'google-ai-studio', label: 'Google AI Studio', url: 'https://aistudio.google.com/' },
  { platform: 'cursor', label: 'Cursor', url: 'https://cursor.com/' },
  { platform: 'v0', label: 'v0', url: 'https://v0.dev/' },
  { platform: 'lovable', label: 'Lovable', url: 'https://lovable.dev/' },
]

const improvementProgressKeys = [
  'sidePanel.improve.progress.reading',
  'sidePanel.improve.progress.ambiguities',
  'sidePanel.improve.progress.clarity',
] as const

function detectPlatformFromUrl(url?: string): Platform | null {
  if (!url) return null
  try {
    const { hostname, pathname } = new URL(url)
    if (hostname === 'chatgpt.com' || hostname.endsWith('.chatgpt.com')) return 'chatgpt'
    if (hostname === 'claude.ai' || hostname.endsWith('.claude.ai')) return 'claude'
    if (hostname === 'gemini.google.com') return 'gemini'
    if (hostname === 'chat.deepseek.com') return 'deepseek'
    if (hostname.endsWith('doubao.com')) return 'doubao'
    if (hostname.endsWith('perplexity.ai')) return 'perplexity'
    if (hostname.endsWith('copilot.com') || hostname.endsWith('copilot.microsoft.com')) return 'copilot'
    if (hostname === 'grok.com' || (hostname === 'x.com' && pathname.startsWith('/i/grok'))) return 'grok'
    if (hostname === 'aistudio.google.com') return 'google-ai-studio'
    if (hostname === 'cursor.com') return 'cursor'
    if (hostname === 'v0.dev') return 'v0'
    if (hostname === 'lovable.dev') return 'lovable'
  } catch {
    return null
  }
  return null
}

const promptTypeOptions: ReadonlyArray<{ value: PromptType; labelKey: string; descriptionKey?: string; icon: IconName }> = [
  { value: 'auto', labelKey: 'promptType.auto', descriptionKey: 'promptType.autoDescription', icon: 'sparkle' },
  { value: 'general', labelKey: 'promptType.general', icon: 'general' },
  { value: 'image', labelKey: 'promptType.image', icon: 'image' },
  { value: 'video', labelKey: 'promptType.video', icon: 'video' },
  { value: 'vibe-coding', labelKey: 'promptType.vibeCoding', icon: 'code' },
  { value: 'research', labelKey: 'promptType.research', icon: 'research' },
]

const placeholderExamples: Record<Locale, readonly string[]> = {
  en: [
    'turn this into something more professional',
    'make this shorter and clearer',
    'write a stronger opening',
    'explain this in simple terms',
  ],
  zh: [
    '把这段内容改得更专业',
    '帮我把这段话写得更简洁',
    '为这段内容写一个更有吸引力的开头',
    '用简单的语言解释这个主题',
  ],
}

function Icon({ name }: { name: IconName }) {
  const paths = {
    sparkle: <><path d="M9.94 15.5A2 2 0 0 0 8.5 14.06L2.36 12.48a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0Z" /><path d="M20 3v4M22 5h-4M4 17v2M5 18H3" /></>,
    library: <><rect x="3" y="3" width="8" height="18" rx="1" /><path d="M7 3v18M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z" /></>,
    home: <><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
    more: <><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></>,
    help: <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>,
    feedback: <><path d="m3 11 18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6" /></>,
    globe: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" /></>,
    general: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
    code: <><path d="m8 17-5-5 5-5M16 7l5 5-5 5" /></>,
    research: <><path d="M12 7v14M3 18V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v13H5a2 2 0 0 0-2 2" /><path d="M3 18a3 3 0 0 1 3-3h15M8 7h2M8 11h2" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
  }[name]
  return <svg className="pp-icon" viewBox="0 0 24 24" aria-hidden="true">{paths}</svg>
}

type Section = 'improve' | 'library'
type LibraryView = 'templates' | 'prompts' | 'history'

export default function SidePanelApp() {
  const [locale, setLocale] = useState<Locale>('en')
  const [section, setSection] = useState<Section>('improve')
  const [draft, setDraft] = useState('')
  const [resultText, setResultText] = useState<string | null>(null)
  const [isImproving, setIsImproving] = useState(false)
  const [progressStep, setProgressStep] = useState(0)
  const [sendMenuOpen, setSendMenuOpen] = useState(false)
  const [showQuotaPaywall, setShowQuotaPaywall] = useState(false)
  const [isPricingLoading, setIsPricingLoading] = useState(false)
  const [activePlatform, setActivePlatform] = useState<Platform | null>(null)
  const [showEnableInstructions, setShowEnableInstructions] = useState(false)
  const [promptType, setPromptType] = useState<PromptType>('auto')
  const [promptTypeMenuOpen, setPromptTypeMenuOpen] = useState(false)
  const promptTypePickerRef = useRef<HTMLDivElement>(null)
  const [typedPlaceholder, setTypedPlaceholder] = useState('')
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [placeholderDeleting, setPlaceholderDeleting] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [category, setCategory] = useState('writing')
  const [search, setSearch] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [libraryView, setLibraryView] = useState<LibraryView>('templates')
  const [assetDraft, setAssetDraft] = useState('')
  const [notice, setNotice] = useState('')
  const [feedbackNoticeUntil, setFeedbackNoticeUntil] = useState<number | null>(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [feedbackDraft, setFeedbackDraft] = useState('')
  const [feedbackError, setFeedbackError] = useState('')
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false)
  const [footerSitesOpen, setFooterSitesOpen] = useState(false)
  const feedbackButtonRef = useRef<HTMLButtonElement>(null)
  const feedbackTextareaRef = useRef<HTMLTextAreaElement>(null)
  const footerSitesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (feedbackNoticeUntil === null) return
    const timer = window.setTimeout(() => setFeedbackNoticeUntil(null), feedbackNoticeUntil - Date.now())
    return () => window.clearTimeout(timer)
  }, [feedbackNoticeUntil])

  useEffect(() => {
    void initializeLocale().then(setLocale)
    void getSettings().then(settings => {
      setPromptType(settings.promptType)
    })
    void getRemainingUsage().then(setRemaining)
    const refreshActivePlatform = () => {
      void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setActivePlatform(detectPlatformFromUrl(tab?.url)))
    }
    const refreshPlatformAfterNavigation = (_tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => {
      if (tab.active && (changeInfo.url || changeInfo.status === 'complete')) setActivePlatform(detectPlatformFromUrl(tab.url))
    }
    refreshActivePlatform()
    chrome.tabs.onActivated.addListener(refreshActivePlatform)
    chrome.tabs.onUpdated.addListener(refreshPlatformAfterNavigation)
    void chrome.storage.local.get('pendingTemplateDraft').then(result => {
      if (typeof result.pendingTemplateDraft === 'string' && result.pendingTemplateDraft.trim()) {
        setAssetDraft(result.pendingTemplateDraft)
        setSection('library')
        setLibraryView('prompts')
        void chrome.storage.local.remove('pendingTemplateDraft')
      }
    })
    void chrome.storage.local.get('pendingSidePanelSection').then(result => {
      if (result.pendingSidePanelSection === 'library') {
        setSection('library')
        setLibraryView('templates')
        void chrome.storage.local.remove('pendingSidePanelSection')
      }
    })
    const handleStorageChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes.settings) void getRemainingUsage().then(setRemaining)
      if (area === 'local' && changes.pendingSidePanelSection?.newValue === 'library') {
        setSection('library')
        setLibraryView('templates')
        void chrome.storage.local.remove('pendingSidePanelSection')
      }
    }
    chrome.storage.onChanged.addListener(handleStorageChange)
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange)
      chrome.tabs.onActivated.removeListener(refreshActivePlatform)
      chrome.tabs.onUpdated.removeListener(refreshPlatformAfterNavigation)
    }
  }, [])

  const fuse = useMemo(() => new Fuse(allTemplates, {
    keys: ['title.zh', 'title.en', 'keywords', 'description.zh', 'description.en', 'tags.zh', 'tags.en'],
    threshold: 0.3,
    ignoreLocation: true,
  }), [])
  const filtered = useMemo(() => search.trim()
    ? fuse.search(search.trim()).map(result => result.item)
    : allTemplates.filter(template => template.category === category), [category, fuse, search])
  const selectedPromptType = promptTypeOptions.find(option => option.value === promptType) ?? promptTypeOptions[0]!
  const animatePlaceholder = section === 'improve' && !draft.trim() && (remaining === null || remaining > 0)

  useEffect(() => {
    if (!animatePlaceholder) {
      if (typedPlaceholder) setTypedPlaceholder('')
      if (placeholderIndex !== 0) setPlaceholderIndex(0)
      if (placeholderDeleting) setPlaceholderDeleting(false)
      return
    }

    const examples = placeholderExamples[locale]
    const example = examples[placeholderIndex % examples.length]
    if (!example) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (typedPlaceholder !== example) setTypedPlaceholder(example)
      return
    }

    const isComplete = typedPlaceholder === example
    const timer = window.setTimeout(() => {
      if (placeholderDeleting) {
        if (typedPlaceholder.length > 0) {
          setTypedPlaceholder(typedPlaceholder.slice(0, -1))
        } else {
          setPlaceholderDeleting(false)
          setPlaceholderIndex(index => (index + 1) % examples.length)
        }
      } else if (isComplete) {
        setPlaceholderDeleting(true)
      } else {
        setTypedPlaceholder(example.slice(0, typedPlaceholder.length + 1))
      }
    }, placeholderDeleting ? 30 : isComplete ? 2000 : 80)

    return () => window.clearTimeout(timer)
  }, [animatePlaceholder, locale, placeholderDeleting, placeholderIndex, typedPlaceholder])

  useEffect(() => {
    if (!promptTypeMenuOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!promptTypePickerRef.current?.contains(event.target as Node)) setPromptTypeMenuOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPromptTypeMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [promptTypeMenuOpen])

  useEffect(() => {
    if (!isImproving) {
      setProgressStep(0)
      return
    }
    const timer = window.setInterval(() => setProgressStep(step => Math.min(step + 1, improvementProgressKeys.length - 1)), 950)
    return () => window.clearInterval(timer)
  }, [isImproving])

  useEffect(() => {
    if (!showFeedback) return
    feedbackTextareaRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmittingFeedback) closeFeedback()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [isSubmittingFeedback, showFeedback])

  useEffect(() => {
    if (!footerSitesOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!footerSitesRef.current?.contains(event.target as Node)) setFooterSitesOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFooterSitesOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [footerSitesOpen])

  const visiblePrompt = resultText ?? draft

  const openTarget = async (target: typeof sendTargets[number], text?: string) => {
    setSendMenuOpen(false)
    try {
      const tab = await chrome.tabs.create({ url: target.url, active: true })
      if (typeof tab.id !== 'number' || !text?.trim()) return
      for (let attempt = 0; attempt < 30; attempt += 1) {
        try {
          const response = await chrome.tabs.sendMessage(tab.id, {
            type: 'PROMPTPRO_INSERT_PROMPT',
            payload: { text },
          })
          if (response?.success) {
            setNotice('')
            return
          }
        } catch {
          // Wait for the destination page and its content script to finish loading.
        }
        await new Promise(resolve => window.setTimeout(resolve, 500))
      }
      setNotice(`${target.label} ${translate(locale, 'sidePanel.sendTo.notReady')}`)
    } catch {
      setNotice(`${translate(locale, 'sidePanel.sendTo.openFailed')} ${target.label}`)
    }
    window.setTimeout(() => setNotice(''), 3200)
  }

  const handleImprove = async () => {
    const originalText = visiblePrompt.trim()
    if (!originalText || isImproving) return
    setIsImproving(true)
    setNotice('')
    try {
      const usage = await getFreeUsageState()
      setRemaining(usage.remaining)
      if (usage.quotaExhausted) {
        setShowQuotaPaywall(true)
        return
      }
      await saveSettings({ promptType })
      const result = await optimizePrompt({
        originalText,
        locale,
        platform: activePlatform ?? 'chatgpt',
        promptType,
        style: 'auto',
      })
      const usedAiEngine = result.engineId === AI_ENGINE_ID && !result.metadata?.fallbackFrom
      if (usedAiEngine) {
        const nextRemaining = await consumeFreeAiImproves(1)
        setRemaining(nextRemaining)
      }
      setResultText(result.improvedText)
      await recordOptimization({ originalText, optimizedText: result.improvedText, style: 'auto' })
      if (!usedAiEngine) setRemaining(await getRemainingUsage())
      setNotice(result.metadata?.fallbackFrom ? translate(locale, 'sidePanel.improve.localFallback') : '')
    } catch (error) {
      const errorCode = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
      if (errorCode === 'quota-exhausted') {
        setRemaining(0)
        setShowQuotaPaywall(true)
      } else {
        setNotice(translate(locale, 'sidePanel.improve.failed'))
      }
    } finally {
      setIsImproving(false)
    }
    window.setTimeout(() => setNotice(''), 2200)
  }

  const openPricing = () => { void chrome.runtime.sendMessage({ type: 'OPEN_PRICING' }) }

  const openHelp = () => {
    const url = locale === 'zh' ? HELP_URL.replace('/help', '/zh-CN/help') : HELP_URL
    void chrome.tabs.create({ url, active: true })
  }

  const openSite = (url: string) => {
    setFooterSitesOpen(false)
    void chrome.tabs.create({ url, active: true })
  }

  const closeFeedback = () => {
    setShowFeedback(false)
    setFeedbackError('')
    window.setTimeout(() => feedbackButtonRef.current?.focus(), 0)
  }

  const submitFeedback = async () => {
    const feedback = feedbackDraft.trim()
    if (isSubmittingFeedback) return
    if (!feedback) {
      setFeedbackError(translate(locale, 'sidePanel.feedback.required'))
      feedbackTextareaRef.current?.focus()
      return
    }

    setIsSubmittingFeedback(true)
    setFeedbackError('')
    try {
      await submitPromptProFeedback({
        message: feedback,
        locale,
        extensionVersion: chrome.runtime.getManifest().version,
        platform: activePlatform,
      })
      setFeedbackDraft('')
      setShowFeedback(false)
      window.setTimeout(() => feedbackButtonRef.current?.focus(), 0)
      setFeedbackNoticeUntil(Date.now() + 3200)
    } catch {
      setFeedbackError(translate(locale, 'sidePanel.feedback.submitFailed'))
      feedbackTextareaRef.current?.focus()
    } finally {
      setIsSubmittingFeedback(false)
    }
  }

  const handleQuotaUpgrade = async () => {
    if (isPricingLoading) return
    setIsPricingLoading(true)
    await new Promise(resolve => window.setTimeout(resolve, 350))
    try {
      await chrome.runtime.sendMessage({ type: 'OPEN_PRICING' })
    } finally {
      setIsPricingLoading(false)
    }
  }

  const handleResetPrompt = async () => {
    setDraft('')
    setResultText(null)
    setNotice('')
    setSendMenuOpen(false)
    const usage = await getFreeUsageState()
    setRemaining(usage.remaining)
    setShowQuotaPaywall(usage.quotaExhausted)
  }

  if (showSettings) {
    return <SettingsPanel
      locale={locale}
      onLocaleChange={next => { setLocale(next); void saveSettings({ locale: next, localeSetByUser: true }) }}
      onBack={() => setShowSettings(false)}
    />
  }
  return <div className="pp-side-shell">
    <header className="pp-side-header">
      <button className="pp-brand" type="button" aria-label="PromptPro"><img src={logoSvg} alt="" /></button>
      <nav className="pp-tabs" aria-label={locale === 'zh' ? '主导航' : 'Main navigation'}>
        <button className={section === 'improve' ? 'pp-tab active' : 'pp-tab'} onClick={() => setSection('improve')}><Icon name="sparkle" />{locale === 'zh' ? '优化' : 'Improve'}</button>
        <button className={section === 'library' ? 'pp-tab active' : 'pp-tab'} onClick={() => setSection('library')}><Icon name="library" />{locale === 'zh' ? '模板库' : 'Library'}</button>
      </nav>
    </header>

    <main className="pp-side-main">
      {section === 'improve' && <div className="pp-side-top">
        <button className="pp-upgrade" onClick={openPricing}>{locale === 'zh' ? '升级到 Pro' : 'Upgrade to Pro'}</button>
        <div className="pp-top-actions"><button aria-label={locale === 'zh' ? '主页' : 'Home'} className="pp-quiet" onClick={() => setSection('improve')}><Icon name="home" /></button><button aria-label={locale === 'zh' ? '更多与设置' : 'More and settings'} className="pp-quiet" onClick={() => setShowSettings(true)}><Icon name="more" /></button></div>
      </div>}
      {section === 'improve' && !activePlatform && <div className="pp-site-banner">
        <span className="pp-site-banner-mark"><Icon name="sparkle" /></span>
        <div className="pp-site-banner-copy"><strong>{translate(locale, 'sidePanel.siteBanner.title')}</strong><span>{translate(locale, showEnableInstructions ? 'sidePanel.siteBanner.enableAgain' : 'sidePanel.siteBanner.description')}</span></div>
        <button type="button" onClick={() => setShowEnableInstructions(true)}>{translate(locale, 'sidePanel.siteBanner.enableSite')}</button>
      </div>}
      {section === 'improve' ? <section className="pp-improve-screen">
        <div className="pp-compose">
          <textarea value={visiblePrompt} onChange={event => resultText === null ? setDraft(event.target.value) : setResultText(event.target.value)} onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); void handleImprove() } }} placeholder={animatePlaceholder && resultText === null ? typedPlaceholder : locale === 'zh' ? '输入你想优化的提示词' : 'Write a prompt to improve'} aria-label={resultText === null ? (locale === 'zh' ? '待优化提示词' : 'Prompt to improve') : (locale === 'zh' ? '优化结果' : 'Improved prompt')} disabled={isImproving || showQuotaPaywall} />
          {isImproving && <div className="pp-improve-progress" role="status" aria-live="polite">{improvementProgressKeys.map((key, index) => <div key={key} className={`pp-progress-step${index === progressStep ? ' active' : ''}${index < progressStep ? ' complete' : ''}`}><span className="pp-progress-indicator">{index < progressStep ? '✓' : ''}</span><span className="pp-progress-icon" aria-hidden="true">{['✨', '🧠', '🪄'][index]}</span><span>{translate(locale, key)}</span></div>)}</div>}
        </div>
        {showQuotaPaywall && <div className="pp-paywall-backdrop" role="presentation" onClick={() => { if (!isPricingLoading) setShowQuotaPaywall(false) }}>
          <section className="pp-paywall-card" role="dialog" aria-modal="true" aria-labelledby="pp-paywall-title" onClick={event => event.stopPropagation()}>
            <div className="pp-paywall-title"><Icon name="sparkle" /><span id="pp-paywall-title">{translate(locale, 'sidePanel.paywall.title')}</span></div>
            <p>{translate(locale, 'sidePanel.paywall.description')}</p>
            <button className="pp-paywall-upgrade" type="button" onClick={() => void handleQuotaUpgrade()} disabled={isPricingLoading}>
              {isPricingLoading ? <span className="pp-paywall-spinner" aria-label={locale === 'zh' ? '正在打开价格页' : 'Opening pricing'} /> : <>{translate(locale, 'sidePanel.paywall.upgrade')} <b>Pro</b></>}
            </button>
          </section>
        </div>}
        <div className="pp-controls">
          <div className="pp-prompt-type-picker" ref={promptTypePickerRef}>
            <button className="pp-prompt-type-trigger" type="button" aria-haspopup="listbox" aria-expanded={promptTypeMenuOpen} onClick={() => setPromptTypeMenuOpen(open => !open)}>
              <Icon name={selectedPromptType.icon} />
              <span>{translate(locale, 'promptType.label')}: {translate(locale, selectedPromptType.labelKey)}</span>
              <Icon name="chevron" />
            </button>
            {promptTypeMenuOpen && <div className="pp-prompt-type-menu" role="listbox" aria-label={locale === 'zh' ? '提示词类型' : 'Prompt Type'}>
              {promptTypeOptions.map(option => {
                const selected = option.value === promptType
                return <button key={option.value} className={selected ? 'pp-prompt-type-option selected' : 'pp-prompt-type-option'} type="button" role="option" aria-selected={selected} onClick={() => { setPromptType(option.value); void saveSettings({ promptType: option.value }); setPromptTypeMenuOpen(false) }}>
                  <span className="pp-prompt-type-check">{selected && <Icon name="check" />}</span>
                  <Icon name={option.icon} />
                  <span className="pp-prompt-type-copy"><span>{translate(locale, option.labelKey)}</span>{option.descriptionKey && <span className="pp-prompt-type-description">{translate(locale, option.descriptionKey)}</span>}</span>
                </button>
              })}
            </div>}
          </div>
          <div className="pp-remaining"><b>{remaining ?? '—'}</b><span>{locale === 'zh' ? '剩余' : 'Remaining'}</span></div>
        </div>
        <div className="pp-improve-actions"><button className="pp-primary" onClick={() => void handleImprove()} disabled={!visiblePrompt.trim() || isImproving}><Icon name="sparkle" /><strong>{isImproving ? (locale === 'zh' ? '优化中…' : 'Improving…') : (locale === 'zh' ? '优化' : 'Improve')}</strong>{!isImproving && <span>Ctrl+Enter</span>}</button>{resultText !== null && <div className="pp-send-wrap"><button className="pp-send" type="button" aria-label={translate(locale, 'sidePanel.sendTo.menuLabel')} aria-describedby="pp-send-tooltip" aria-expanded={sendMenuOpen} onClick={() => setSendMenuOpen(open => !open)}><Icon name="send" /><span className="pp-send-tooltip" id="pp-send-tooltip" role="tooltip">{translate(locale, 'sidePanel.sendTo.label')}</span></button>{sendMenuOpen && <div className="pp-send-menu" role="menu" aria-label={translate(locale, 'sidePanel.sendTo.menuLabel')}>{sendTargets.map(target => <button type="button" role="menuitem" key={target.platform} onClick={() => void openTarget(target, resultText)}>{target.icon === 'chatgpt' ? <img src={chatgptIcon} alt="" /> : target.icon === 'claude' ? <img src={claudeIcon} alt="" /> : target.icon === 'gemini' ? <img src={geminiIcon} alt="" /> : <span className={`pp-target-mark ${target.icon}`}>{target.icon === 'perplexity' ? '✳' : '♥'}</span>}{target.label}</button>)}</div>}</div>}{(draft.trim() || resultText !== null) && <button className="pp-reset" onClick={handleResetPrompt} aria-label={locale === 'zh' ? '清空输入' : 'Clear prompt'} title={locale === 'zh' ? '清空输入' : 'Clear prompt'}>↺</button>}</div>
      </section> : <section className="pp-library-screen">
      <nav className="pp-library-tabs" aria-label={locale === 'zh' ? '提示词库导航' : 'Library navigation'}>
        <button className={libraryView === 'templates' ? 'active' : ''} type="button" onClick={() => setLibraryView('templates')}>{locale === 'zh' ? '模板' : 'Templates'}</button>
        <button className={libraryView === 'prompts' ? 'active' : ''} type="button" onClick={() => setLibraryView('prompts')}>{locale === 'zh' ? '我的提示词' : 'My prompts'}</button>
        <button className={libraryView === 'history' ? 'active' : ''} type="button" onClick={() => setLibraryView('history')}>{locale === 'zh' ? '历史' : 'History'}</button>
      </nav>
      {libraryView === 'prompts'
        ? <PersonalAssets locale={locale} draft={assetDraft} embedded view="prompts" onBack={() => setLibraryView('templates')} />
        : libraryView === 'history'
          ? <PersonalAssets locale={locale} embedded view="history" onBack={() => setLibraryView('templates')} />
          : <>
          <div className="pp-library-search"><SearchBar value={search} onChange={setSearch} locale={locale} /></div>
          {!search.trim() && <CategoryNav current={category} onChange={setCategory} locale={locale} />}
          <div className="pp-library-list">
            <TemplateLibrary templates={filtered} locale={locale} isSearching={Boolean(search.trim())} isGlobalSearch query={search.trim()} onCategoryClick={setCategory} />
          </div>
        </>}
      </section>}
    </main>

    {section === 'improve' && <footer className="pp-side-footer"><div className="pp-footer-group"><button className="pp-tool pp-tooltip" type="button" aria-label={translate(locale, 'sidePanel.help')} data-tooltip={translate(locale, 'sidePanel.help')} onClick={openHelp}><Icon name="help" /></button><button ref={feedbackButtonRef} className="pp-tool pp-tooltip" type="button" aria-label={translate(locale, 'sidePanel.feedback.label')} data-tooltip={translate(locale, 'sidePanel.feedback.label')} aria-haspopup="dialog" aria-expanded={showFeedback} onClick={() => setShowFeedback(true)}><Icon name="feedback" /></button></div><div className="pp-footer-group"><button className="pp-tool pp-provider pp-tooltip active" type="button" aria-label={translate(locale, 'sidePanel.sites.openChatGPT')} data-tooltip={translate(locale, 'sidePanel.sites.openChatGPT')} onClick={() => openSite('https://chatgpt.com/')}><img src={chatgptIcon} alt="" /></button><button className="pp-tool pp-provider pp-tooltip" type="button" aria-label={translate(locale, 'sidePanel.sites.openGemini')} data-tooltip={translate(locale, 'sidePanel.sites.openGemini')} onClick={() => openSite('https://gemini.google.com/app')}><img src={geminiIcon} alt="" /></button><button className="pp-tool pp-provider pp-tooltip" type="button" aria-label={translate(locale, 'sidePanel.sites.openClaude')} data-tooltip={translate(locale, 'sidePanel.sites.openClaude')} onClick={() => openSite('https://claude.ai/new')}><img src={claudeIcon} alt="" /></button><div className="pp-footer-sites" ref={footerSitesRef}><button className="pp-tool pp-provider pp-tooltip" type="button" aria-label={translate(locale, 'sidePanel.sites.seeAll')} data-tooltip={translate(locale, 'sidePanel.sites.seeAll')} aria-haspopup="menu" aria-expanded={footerSitesOpen} onClick={() => setFooterSitesOpen(open => !open)}><Icon name="globe" /></button>{footerSitesOpen && <div className="pp-footer-sites-menu" role="menu" aria-label={translate(locale, 'sidePanel.sites.moreLabel')}>{footerSites.map(site => <button type="button" role="menuitem" key={site.platform} onClick={() => openSite(site.url)}><span className="pp-footer-site-mark" aria-hidden="true">{site.label.slice(0, 1)}</span><span>{site.label}</span></button>)}</div>}</div></div></footer>}

    {showFeedback && <div className="pp-feedback-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !isSubmittingFeedback) closeFeedback() }}>
      <section className="pp-feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="pp-feedback-title" aria-describedby="pp-feedback-description">
        <h2 id="pp-feedback-title">{translate(locale, 'sidePanel.feedback.title')}</h2>
        <p id="pp-feedback-description">{translate(locale, 'sidePanel.feedback.description')}</p>
        <textarea ref={feedbackTextareaRef} value={feedbackDraft} maxLength={2000} disabled={isSubmittingFeedback} placeholder={translate(locale, 'sidePanel.feedback.placeholder')} aria-label={translate(locale, 'sidePanel.feedback.placeholder')} aria-invalid={Boolean(feedbackError)} aria-describedby={feedbackError ? 'pp-feedback-error' : undefined} onChange={event => { setFeedbackDraft(event.target.value); if (feedbackError) setFeedbackError('') }} />
        {feedbackError && <p className="pp-feedback-error" id="pp-feedback-error" role="alert">{feedbackError}</p>}
        <div className="pp-feedback-actions">
          <button className="pp-feedback-submit" type="button" disabled={!feedbackDraft.trim() || isSubmittingFeedback} aria-busy={isSubmittingFeedback} onClick={() => void submitFeedback()}>{translate(locale, isSubmittingFeedback ? 'sidePanel.feedback.submitting' : 'sidePanel.feedback.submit')}</button>
          <button className="pp-feedback-close" type="button" disabled={isSubmittingFeedback} onClick={closeFeedback}>{translate(locale, 'sidePanel.feedback.close')}</button>
        </div>
      </section>
    </div>}

    {notice && <div className="pp-side-notice" role="status">{notice}</div>}
    {feedbackNoticeUntil !== null && <div className="pp-side-notice pp-feedback-notice" role="status">{translate(locale, 'sidePanel.feedback.thanks')}</div>}
  </div>
}
