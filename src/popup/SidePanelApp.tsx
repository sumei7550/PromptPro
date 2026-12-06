import { useEffect, useMemo, useState } from 'react'
import Fuse from 'fuse.js'
import { CategoryNav } from './components/CategoryNav'
import { SearchBar } from './components/SearchBar'
import { TemplateLibrary } from './components/TemplateLibrary'
import { SettingsPanel } from './components/SettingsPanel'
import { PersonalAssets } from './components/PersonalAssets'
import { allTemplates } from '@/shared/templates'
import { getRemainingUsage, getSettings, initializeLocale, saveSettings } from '@/shared/storage'
import { Locale, OptimizeStyle } from '@/shared/types'
import logoSvg from '@/assets/icons/icon.svg'

const styleLabels: Record<OptimizeStyle, { zh: string; en: string }> = {
  auto: { zh: '自动', en: 'Auto' }, concise: { zh: '简洁', en: 'Concise' },
  professional: { zh: '专业', en: 'Professional' }, structured: { zh: '结构化', en: 'Structured' },
  'deep-analysis': { zh: '深度分析', en: 'Deep analysis' }, 'content-creation': { zh: '内容创作', en: 'Content creation' }, code: { zh: '代码', en: 'Code' },
}

function Icon({ name }: { name: 'sparkle' | 'library' | 'home' | 'more' | 'help' | 'feedback' | 'globe' }) {
  const paths = {
    sparkle: <><path d="M9.94 15.5A2 2 0 0 0 8.5 14.06L2.36 12.48a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0Z" /><path d="M20 3v4M22 5h-4M4 17v2M5 18H3" /></>,
    library: <><rect x="3" y="3" width="8" height="18" rx="1" /><path d="M7 3v18M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z" /></>,
    home: <><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
    more: <><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></>,
    help: <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>,
    feedback: <><path d="m3 11 18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6" /></>,
    globe: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" /></>,
  }[name]
  return <svg className="pp-icon" viewBox="0 0 24 24" aria-hidden="true">{paths}</svg>
}

export default function SidePanelApp() {
  const [locale, setLocale] = useState<Locale>('en')
  const [tab, setTab] = useState<'improve' | 'library'>('improve')
  const [draft, setDraft] = useState('')
  const [style, setStyle] = useState<OptimizeStyle>('auto')
  const [remaining, setRemaining] = useState<number | null>(null)
  const [category, setCategory] = useState('writing')
  const [search, setSearch] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [showAssets, setShowAssets] = useState(false)
  const [assetDraft, setAssetDraft] = useState('')

  useEffect(() => {
    void initializeLocale().then(setLocale)
    void getSettings().then(settings => { setStyle(settings.optimizeStyle) })
    void getRemainingUsage().then(setRemaining)
    void chrome.storage.local.get('pendingTemplateDraft').then(result => {
      if (typeof result.pendingTemplateDraft === 'string' && result.pendingTemplateDraft.trim()) {
        setAssetDraft(result.pendingTemplateDraft); setShowAssets(true); void chrome.storage.local.remove('pendingTemplateDraft')
      }
    })
  }, [])

  const fuse = useMemo(() => new Fuse(allTemplates, { keys: ['title.zh', 'title.en', 'keywords', 'description.zh', 'description.en', 'tags.zh', 'tags.en'], threshold: 0.3, ignoreLocation: true }), [])
  const filtered = useMemo(() => {
    if (!search.trim()) return allTemplates.filter(item => item.category === category)
    return fuse.search(search.trim()).map(result => result.item)
  }, [category, fuse, search])

  const openPricing = () => { void chrome.runtime.sendMessage({ type: 'OPEN_PRICING' }) }
  const openImprove = async () => {
    if (!draft.trim()) return
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!active?.id) return
    try {
      await chrome.tabs.sendMessage(active.id, { type: 'PROMPTPRO_OPEN_IMPROVE', payload: { text: draft.trim() } })
    } catch {
      // The current tab may not be a supported AI site.
    }
  }

  if (showSettings) return <SettingsPanel locale={locale} onLocaleChange={next => { setLocale(next); void saveSettings({ locale: next, localeSetByUser: true }) }} onBack={() => setShowSettings(false)} />
  if (showAssets) return <PersonalAssets locale={locale} draft={assetDraft} onBack={() => { setShowAssets(false); setAssetDraft('') }} />

  return <div className="pp-side-shell">
    <header className="pp-side-header">
      <button className="pp-brand" type="button" aria-label="PromptPro"><img src={logoSvg} alt="" /></button>
      <nav className="pp-tabs" aria-label="PromptPro sections">
        <button className={tab === 'improve' ? 'pp-tab active' : 'pp-tab'} onClick={() => setTab('improve')}><Icon name="sparkle" />{locale === 'zh' ? '优化' : 'Improve'}</button>
        <button className={tab === 'library' ? 'pp-tab active' : 'pp-tab'} onClick={() => setTab('library')}><Icon name="library" />{locale === 'zh' ? '模板库' : 'Library'}</button>
      </nav>
    </header>

    <main className="pp-side-main">
      <div className="pp-side-top"><button className="pp-upgrade" onClick={openPricing}>{locale === 'zh' ? '升级到 Pro' : 'Upgrade to Pro'}</button><div className="pp-top-actions"><button aria-label="Home" className="pp-quiet"><Icon name="home" /></button><button aria-label="Settings" className="pp-quiet" onClick={() => setShowSettings(true)}><Icon name="more" /></button></div></div>
      {tab === 'improve' ? <section className="pp-improve-screen">
        <div className="pp-compose"><textarea value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.ctrlKey && event.key === 'Enter') { event.preventDefault(); void openImprove() } }} placeholder={locale === 'zh' ? '输入你想优化的提示词' : 'Write a prompt to improve'} aria-label={locale === 'zh' ? '待优化提示词' : 'Prompt to improve'} /></div>
        <div className="pp-controls"><select value={style} onChange={event => { const next = event.target.value as OptimizeStyle; setStyle(next); void saveSettings({ optimizeStyle: next }) }} aria-label="Prompt type">{(Object.keys(styleLabels) as OptimizeStyle[]).map(value => <option key={value} value={value}>{locale === 'zh' ? `提示词类型：${styleLabels[value].zh}` : `Prompt Type: ${styleLabels[value].en}`}</option>)}</select><div className="pp-remaining"><b>{remaining ?? '—'}</b><span>{locale === 'zh' ? '剩余' : 'Remaining'}</span></div></div>
        <button className="pp-primary" onClick={() => void openImprove()} disabled={!draft.trim()}><Icon name="sparkle" /><strong>{locale === 'zh' ? '优化' : 'Improve'}</strong><span>Ctrl+Enter</span></button>
        <p className="pp-review-note">{locale === 'zh' ? '先查看结果，再决定是否替换当前草稿。' : 'Review the result before replacing your draft.'}</p>
      </section> : <section className="pp-library-screen">
        <div className="pp-library-heading"><h1>{locale === 'zh' ? '模板库' : 'Library'}</h1><button className="pp-assets-link" onClick={() => setShowAssets(true)}>{locale === 'zh' ? '我的资产' : 'My assets'}</button></div>
        <div className="pp-library-search"><SearchBar value={search} onChange={setSearch} locale={locale} /></div>
        {!search && <CategoryNav current={category} onChange={setCategory} locale={locale} />}
        <div className="pp-library-list"><TemplateLibrary templates={filtered} locale={locale} isSearching={Boolean(search)} isGlobalSearch={Boolean(search)} query={search} onCategoryClick={setCategory} /></div>
      </section>}
    </main>

    <footer className="pp-side-footer"><div className="pp-footer-group"><button className="pp-tool" aria-label="Help"><Icon name="help" /></button><button className="pp-tool" aria-label="Feedback"><Icon name="feedback" /></button></div><div className="pp-footer-group"><button className="pp-tool pp-provider active" aria-label="ChatGPT">◎</button><button className="pp-tool pp-provider" aria-label="Gemini">✦</button><button className="pp-tool pp-provider" aria-label="Claude">✧</button><button className="pp-tool pp-provider" aria-label="All supported sites"><Icon name="globe" /></button></div></footer>
  </div>
}
