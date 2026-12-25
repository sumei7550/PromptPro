import { useEffect, useMemo, useRef, useState } from 'react'
import { Locale, PersonalTemplate, OptimizationHistoryEntry, OptimizeStyle } from '@/shared/types'
import { deleteOptimizationHistoryEntry, getCustomTemplates, getOptimizationHistory, recordTemplateUse, saveCustomTemplates, upsertCustomTemplate } from '@/shared/storage'
import { MAX_PERSONAL_TEMPLATES } from '@/shared/constants'
import { trackExtensionEvent } from '@/shared/analytics'
import { translate } from '@/shared/i18n'
import { FileJson, FileText, Upload, X } from 'lucide-react'

interface Props { locale: Locale; onBack: () => void; draft?: string; embedded?: boolean; view?: 'prompts' | 'history' }
type Filter = 'all' | 'favorites' | 'recent'

const blank = (prompt = ''): PersonalTemplate => ({
  id: crypto.randomUUID(), title: '', description: '', prompt, category: 'writing', tags: [],
  isFavorite: false, createdAt: Date.now(), updatedAt: Date.now(), useCount: 0, versions: [],
})

function summarizePromptTitle(prompt: string, locale: Locale): string {
  const firstSentence = prompt.replace(/\s+/g, ' ').trim().match(/^.*?(?:[。！？!?]|\.(?=\s|$)|$)/)?.[0] ?? ''
  const concise = firstSentence
    .replace(/[。！？!?\.]+$/, '')
    .replace(/^\s*(?:请(?:你)?(?:协助我|帮助我|帮我|为我)|(?:协助我|帮助我|帮我|为我)|please\s+(?:help\s+me\s+to|help\s+me|write|create|make|generate)\s+)/i, '')
    .trim()
  const fallback = locale === 'zh' ? '历史提示词' : 'Saved prompt'
  if (!concise) return fallback
  const limit = locale === 'zh' ? 28 : 48
  return concise.length > limit ? `${concise.slice(0, limit).trimEnd()}…` : concise
}

export function PersonalAssets({ locale, onBack, draft = '', embedded = false, view = 'prompts' }: Props) {
  const zh = locale === 'zh'
  const [items, setItems] = useState<PersonalTemplate[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<PersonalTemplate | null>(null)
  const [history, setHistory] = useState<PersonalTemplate | null>(null)
  const [viewing, setViewing] = useState<PersonalTemplate | null>(null)
  const [optimizationHistory, setOptimizationHistory] = useState<OptimizationHistoryEntry[]>([])
  const [showOptimizationHistory, setShowOptimizationHistory] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => { getCustomTemplates().then(setItems); getOptimizationHistory().then(setOptimizationHistory) }, [])
  useEffect(() => { if (draft && !editing) setEditing(blank(draft)) }, [draft])

  const visible = useMemo(() => {
    const now = Date.now()
    const recentCutoff = now - 7 * 24 * 60 * 60 * 1000
    const matching = items
      .filter(item => filter === 'favorites'
        ? item.isFavorite
        : filter === 'recent'
          ? typeof item.lastUsedAt === 'number'
            && Number.isFinite(item.lastUsedAt)
            && item.lastUsedAt >= recentCutoff
            && item.lastUsedAt <= now
          : true)
      .filter(item => `${item.title} ${item.description} ${item.prompt} ${item.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    return filter === 'recent'
      ? matching.sort((left, right) => (right.lastUsedAt ?? 0) - (left.lastUsedAt ?? 0))
      : matching
  }, [items, filter, query])
  const olderRecentCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000
    const now = Date.now()
    return items.filter(item => typeof item.lastUsedAt === 'number'
      && Number.isFinite(item.lastUsedAt)
      && item.lastUsedAt < cutoff
      && item.lastUsedAt <= now).length
  }, [items])

  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(''), 1800) }
  const openPricing = (source: 'my_prompts_limit' | 'recent_history' = 'my_prompts_limit') => {
    trackExtensionEvent('ext_pricing_click', { source })
    void chrome.runtime.sendMessage({ type: 'OPEN_PRICING' })
  }
  const copy = async (item: PersonalTemplate, action: 'copy' | 'copy_fallback' = 'copy') => {
    try {
      await navigator.clipboard.writeText(item.prompt)
      await recordTemplateUse(item.id)
      setItems(await getCustomTemplates())
      trackExtensionEvent('ext_template_action', { action, source: 'personal' })
      flash(action === 'copy_fallback'
        ? (zh ? '已复制，请打开 AI 页面后粘贴' : 'Copied. Open an AI page and paste it.')
        : (zh ? '已复制，可直接粘贴' : 'Copied to clipboard'))
    } catch {
      flash(zh ? '复制失败，请检查浏览器权限' : 'Copy failed. Check browser permissions.')
    }
  }
  const insert = async (item: PersonalTemplate) => {
    const supportedUrls = ['chatgpt.com', 'claude.ai', 'gemini.google.com', 'chat.deepseek.com', 'www.doubao.com', 'perplexity.ai', 'copilot.microsoft.com', 'copilot.com', 'grok.com', 'x.com/i/grok', 'aistudio.google.com', 'cursor.com', 'v0.dev', 'lovable.dev']
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.url || !supportedUrls.some(url => tab.url!.includes(url))) {
        await copy(item, 'copy_fallback')
        return
      }
      chrome.runtime.sendMessage({ type: 'INSERT_TEMPLATE', payload: { text: item.prompt } })
      await recordTemplateUse(item.id)
      setItems(await getCustomTemplates())
      trackExtensionEvent('ext_template_action', { action: 'insert', source: 'personal' })
      flash(zh ? '已插入输入框' : 'Inserted into the prompt box')
    } catch {
      await copy(item, 'copy_fallback')
    }
  }
  const toggleFavorite = async (item: PersonalTemplate) => { const next = { ...item, isFavorite: !item.isFavorite, updatedAt: Date.now() }; await upsertCustomTemplate(next); setItems(await getCustomTemplates()); trackExtensionEvent('ext_personal_template_action', { action: next.isFavorite ? 'favorite' : 'unfavorite' }) }
  const remove = async (id: string) => {
    const confirmed = window.confirm(zh ? '删除这条个人提示词？此操作无法撤销。' : 'Delete this prompt? This action cannot be undone.')
    if (!confirmed) return
    const next = items.filter(item => item.id !== id)
    await saveCustomTemplates(next)
    setItems(next)
    trackExtensionEvent('ext_personal_template_action', { action: 'delete' })
  }

  const exportJson = () => { download('promptpro-templates.json', JSON.stringify({ version: 1, templates: items }, null, 2), 'application/json'); trackExtensionEvent('ext_personal_template_action', { action: 'export_json' }) }
  const exportMarkdown = () => { download('promptpro-templates.md', items.map(item => `# ${item.title}\n\n${item.description}\n\n\`\`\`prompt\n${item.prompt}\n\`\`\`\n`).join('\n'), 'text/markdown'); trackExtensionEvent('ext_personal_template_action', { action: 'export_markdown' }) }
  const importFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const raw = String(reader.result)
        let incoming: unknown
        if (file.name.toLowerCase().endsWith('.md')) {
          incoming = raw.split(/\n(?=# )/).filter(Boolean).map(section => {
            const lines = section.split('\n')
            const title = (lines[0] || '').replace(/^#\s*/, '').trim()
            const promptMatch = section.match(/```prompt\n([\s\S]*?)\n```/)
            const description = lines.slice(2, promptMatch ? lines.findIndex(line => line.startsWith('```prompt')) : lines.length).join('\n').trim()
            return { title, description, prompt: promptMatch?.[1] || '' }
          })
        } else {
          const parsed = JSON.parse(raw)
          incoming = Array.isArray(parsed) ? parsed : parsed.templates
        }
        if (!Array.isArray(incoming)) throw new Error('invalid')
        const valid = incoming.filter(item => item && typeof item.title === 'string' && typeof item.prompt === 'string').map(item => ({ ...blank(), ...item, id: item.id || crypto.randomUUID(), updatedAt: Date.now(), versions: Array.isArray(item.versions) ? item.versions : [] }))
        const merged = [...valid, ...items.filter(item => !valid.some(other => other.id === item.id))]
        const saved = merged.slice(0, MAX_PERSONAL_TEMPLATES)
        await saveCustomTemplates(saved); setItems(saved); trackExtensionEvent('ext_personal_template_action', { action: 'import' }); flash(zh ? `已导入 ${Math.min(valid.length, MAX_PERSONAL_TEMPLATES)} 个模板` : `Imported ${Math.min(valid.length, MAX_PERSONAL_TEMPLATES)} templates`)
      } catch { flash(zh ? '导入失败：文件格式不正确' : 'Import failed: invalid file') }
    }
    reader.readAsText(file)
  }

  return <div className={`flex min-h-0 flex-1 flex-col ${embedded ? 'bg-white' : 'bg-gray-50 h-full'}`}>
    {embedded && view === 'history' ? <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-0 py-4">
        <h1 className="text-base font-semibold text-gray-900">{zh ? '优化历史' : 'History'}</h1>
        <OptimizationHistoryList locale={locale} items={optimizationHistory} onItemsChange={setOptimizationHistory} savedPrompts={items} onSavedPromptsChange={setItems} onUpgrade={openPricing} />
      </div>
    </> : <>
    <header className="shrink-0 border-b bg-white px-4 py-3">
      {embedded ? <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-semibold text-gray-900">{zh ? '我的提示词' : 'My prompts'}</h1>
        <div className="flex shrink-0 items-center gap-2">
          <button onClick={items.length >= MAX_PERSONAL_TEMPLATES ? () => openPricing() : () => setEditing(blank())} className="h-[34px] rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700">{items.length >= MAX_PERSONAL_TEMPLATES ? (zh ? '升级到 Pro' : 'Upgrade to Pro') : `＋ ${zh ? '新建提示词' : 'New prompt'}`}</button>
          <div className="relative">
            <button type="button" aria-label={zh ? '更多操作' : 'More actions'} aria-expanded={showMore} onClick={() => setShowMore(value => !value)} className="h-9 w-9 rounded-lg bg-gray-100 text-lg text-gray-600 hover:bg-gray-200">···</button>
            {showMore && <>
              <button className="fixed inset-0 z-20 cursor-default" aria-label={zh ? '关闭菜单' : 'Close menu'} onClick={() => setShowMore(false)} />
              <div className="absolute right-0 top-11 z-30 min-w-48 rounded-xl border border-gray-200 bg-white p-1 shadow-lg">
                <button onClick={() => { setShowMore(false); importInput.current?.click() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"><Upload aria-hidden="true" size={16} strokeWidth={1.8} />{zh ? '导入提示词' : 'Import prompts'}</button>
                <div className="my-1 border-t border-gray-100" />
                <button onClick={() => { setShowMore(false); exportJson() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"><FileJson aria-hidden="true" size={16} strokeWidth={1.8} />{zh ? '导出为 JSON' : 'Export as JSON'}</button>
                <button onClick={() => { setShowMore(false); exportMarkdown() }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"><FileText aria-hidden="true" size={16} strokeWidth={1.8} />{zh ? '导出为 Markdown' : 'Export as Markdown'}</button>
              </div>
            </>}
          </div>
          <input ref={importInput} type="file" accept=".json,.md" className="hidden" onChange={e => { if (e.target.files?.[0]) importFile(e.target.files[0]); e.currentTarget.value = '' }} />
        </div>
      </div> : <div className="flex min-w-0 items-center gap-2">
        <button onClick={onBack} aria-label={zh ? '返回' : 'Back'} className="shrink-0 rounded-md p-1.5 text-gray-500 hover:bg-gray-100">
        <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        </button>
        <div className="min-w-0 flex-1"><h1 className="whitespace-nowrap text-sm font-semibold text-gray-900">{zh ? '我的 Prompt 资产' : 'My Prompt assets'}</h1><p className="whitespace-nowrap text-[10px] text-gray-400">{zh ? '仅保存在本机，不会上传' : 'Stored locally on this device'}</p></div>
      </div>}
      {!embedded && <div className="mt-2 flex items-center justify-end gap-2">
        <button onClick={() => setShowOptimizationHistory(true)} className="shrink-0 whitespace-nowrap rounded bg-indigo-50 px-2 py-1 text-[11px] text-indigo-600">{zh ? '优化历史' : 'Optimization history'}</button>
        <label className="shrink-0 cursor-pointer whitespace-nowrap rounded bg-gray-100 px-2 py-1 text-[11px] text-gray-600">{zh ? '导入' : 'Import'}<input type="file" accept=".json,.md" className="hidden" onChange={e => e.target.files?.[0] && importFile(e.target.files[0])} /></label>
        <button onClick={exportJson} className="shrink-0 whitespace-nowrap rounded bg-gray-100 px-2 py-1 text-[11px] text-gray-600">JSON</button>
        <button onClick={exportMarkdown} className="shrink-0 whitespace-nowrap rounded bg-gray-100 px-2 py-1 text-[11px] text-gray-600">MD</button>
      </div>}
    </header>
    <div className="shrink-0 border-b border-gray-200 bg-white px-4 py-2">
      <label className="relative block"><svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input value={query} onChange={e => setQuery(e.target.value)} placeholder={zh ? '搜索我的提示词...' : 'Search my prompts...'} className="h-10 w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500" /></label>
      <div className="mt-2 flex gap-1">{(['all','favorites','recent'] as Filter[]).map(value => <button key={value} onClick={() => setFilter(value)} className={`rounded-md px-3 py-1 text-sm ${filter === value ? 'bg-blue-50 font-medium text-blue-600' : 'text-gray-500 hover:bg-gray-50'}`}>{value === 'all' ? (zh ? '全部' : 'All') : value === 'favorites' ? (zh ? '收藏' : 'Favorites') : (zh ? '最近 7 天' : 'Recent · 7 days')}</button>)}</div>
      {filter === 'recent' && olderRecentCount > 0 && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-indigo-50 px-3 py-2"><p className="min-w-0 flex-1 text-xs leading-5 text-indigo-800">{zh ? `还有 ${olderRecentCount} 条 7 天前使用过的提示词。它们仍可在“全部”中查看；升级 Pro 可在 Recent 中查看全部时间的使用记录。` : `${olderRecentCount} prompts were used more than 7 days ago. They remain available in All; upgrade to Pro to see all-time Recent.`}</p><button type="button" onClick={() => openPricing('recent_history')} className="shrink-0 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">{zh ? '升级到 Pro' : 'Upgrade to Pro'}</button></div>}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto bg-white p-4">{visible.length === 0 ? <div className="flex min-h-full flex-col items-center justify-center py-10 text-center"><svg aria-hidden="true" className="mb-4 h-10 w-10 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 3.75h12a1.5 1.5 0 0 1 1.5 1.5v15L12 16.5l-7.5 3.75v-15a1.5 1.5 0 0 1 1.5-1.5Z" /></svg><p className="text-base font-medium text-gray-800">{zh ? (query ? '没有找到匹配的提示词' : filter === 'recent' ? '最近 7 天没有使用过的提示词' : '还没有保存的提示词') : (query ? 'No matching prompts found' : filter === 'recent' ? 'No prompts used in the last 7 days' : 'No saved prompts yet')}</p><p className="mt-2 text-sm text-gray-500">{filter === 'recent' ? (zh ? '插入或复制过的提示词会在 7 天内显示；更早的仍可在“全部”中找到。' : 'Prompts you insert or copy appear here for 7 days. Older prompts remain in All.') : (zh ? '保存并重复使用你常用的提示词。' : 'Save and reuse your favorite prompts.')}</p>{!query && filter !== 'recent' && <button onClick={() => setEditing(blank())} className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700">＋ {zh ? '创建第一个提示词' : 'Create your first prompt'}</button>}</div> : <div className="space-y-2">{visible.map(item => <div key={item.id} className="rounded-lg border border-gray-200 bg-white p-3"><div className="flex items-start gap-2"><div className="flex-1"><h2 className="text-sm font-medium text-gray-800">{item.title || (zh ? '未命名提示词' : 'Untitled prompt')}</h2><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-gray-500">{item.prompt}</p></div><button onClick={() => toggleFavorite(item)} className="text-lg text-amber-400">{item.isFavorite ? '★' : '☆'}</button></div><div className="mt-2 flex flex-wrap items-center gap-1"><button onClick={() => void insert(item)} className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-100">{zh ? '插入' : 'Insert'}</button><button onClick={() => void copy(item)} className="rounded-md bg-gray-50 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100">{zh ? '复制' : 'Copy'}</button><button onClick={() => setViewing(item)} className="rounded-md bg-gray-50 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100">{zh ? '查看' : 'View'}</button><button onClick={() => setEditing(item)} className="rounded-md bg-gray-50 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100">{zh ? '编辑' : 'Edit'}</button><button onClick={() => setHistory(item)} className="rounded-md bg-gray-50 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100">{zh ? '历史' : 'History'}</button><button onClick={() => void remove(item.id)} className="ml-auto px-2 py-1 text-xs text-red-400 hover:text-red-600">{zh ? '删除' : 'Delete'}</button></div></div>)}</div>}</div>
    {!embedded && <div className="shrink-0 border-t bg-white p-3"><button onClick={items.length >= MAX_PERSONAL_TEMPLATES ? () => openPricing() : () => setEditing(blank())} className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700">{items.length >= MAX_PERSONAL_TEMPLATES ? (zh ? '升级到 Pro 以添加更多' : 'Upgrade to Pro for more') : (zh ? '新建提示词' : 'New prompt' )}</button></div>}
    {notice && <div className="fixed bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-gray-900 px-3 py-2 text-xs text-white">{notice}</div>}
    {editing && <Editor locale={locale} item={editing} onCancel={() => setEditing(null)} onSave={async item => { try { const action = items.some(existing => existing.id === item.id) ? 'update' : 'create'; await upsertCustomTemplate(item); setItems(await getCustomTemplates()); trackExtensionEvent('ext_personal_template_action', { action }); setEditing(null); flash(zh ? '模板已保存' : 'Template saved') } catch { flash(zh ? '个人模板最多保存 10 个' : 'You can save up to 10 personal templates') } }} />}
    {viewing && <PromptView locale={locale} item={viewing} onClose={() => setViewing(null)} />}
    {history && <History locale={locale} item={history} onClose={() => setHistory(null)} />}
    {showOptimizationHistory && <OptimizationHistory locale={locale} items={optimizationHistory} onItemsChange={setOptimizationHistory} savedPrompts={items} onSavedPromptsChange={setItems} onUpgrade={openPricing} onClose={() => setShowOptimizationHistory(false)} />}
    </>}
  </div>
}

function Editor({ locale, item, onCancel, onSave }: { locale: Locale; item: PersonalTemplate; onCancel: () => void; onSave: (item: PersonalTemplate) => void }) {
  const zh = locale === 'zh'; const [draft, setDraft] = useState(item)
  const save = () => { if (!draft.title.trim() || !draft.prompt.trim()) return; const changed = item.prompt !== draft.prompt; onSave({ ...draft, title: draft.title.trim(), prompt: draft.prompt.trim(), updatedAt: Date.now(), versions: changed ? [{ id: crypto.randomUUID(), prompt: item.prompt, createdAt: Date.now() }, ...item.versions].slice(0, 20) : item.versions }) }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><div className="w-full rounded-2xl bg-white p-4 shadow-2xl"><h2 className="text-base font-semibold">{zh ? '新建提示词' : 'New prompt'}</h2><input autoFocus value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder={zh ? '提示词标题' : 'Prompt title'} className="mt-4 w-full rounded-lg border px-3 py-2 text-sm" /><textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder={zh ? '用途简介（可选）' : 'Short description (optional)'} className="mt-2 w-full rounded-lg border px-3 py-2 text-xs" rows={2} /><textarea value={draft.prompt} onChange={e => setDraft({ ...draft, prompt: e.target.value })} placeholder={zh ? '提示词内容' : 'Prompt content'} className="mt-2 w-full rounded-lg border px-3 py-2 text-sm" rows={7} /><div className="mt-3 flex justify-end gap-2"><button onClick={onCancel} className="rounded-lg border px-3 py-2 text-xs text-gray-600">{zh ? '取消' : 'Cancel'}</button><button disabled={!draft.title.trim() || !draft.prompt.trim()} onClick={save} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{zh ? '保存提示词' : 'Save prompt'}</button></div></div></div>
}

function History({ locale, item, onClose }: { locale: Locale; item: PersonalTemplate; onClose: () => void }) { const zh = locale === 'zh'; return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><div className="max-h-[80vh] w-full overflow-y-auto rounded-2xl bg-white p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">{zh ? '版本历史与对比' : 'Version history & compare'}</h2><button type="button" onClick={onClose} aria-label={zh ? '关闭' : 'Close'} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"><X aria-hidden="true" size={18} strokeWidth={2} /></button></div><div className="mt-3 rounded-lg bg-indigo-50 p-3"><p className="mb-1 text-[10px] text-indigo-600">{zh ? '当前版本' : 'Current version'}</p><pre className="whitespace-pre-wrap text-xs text-gray-700">{item.prompt}</pre></div>{item.versions.map((version, index) => <div key={version.id} className="mt-2 rounded-lg border p-3"><p className="mb-1 text-[10px] text-gray-400">{zh ? `历史版本 ${item.versions.length - index}` : `Previous version ${item.versions.length - index}`}</p><pre className="whitespace-pre-wrap text-xs text-gray-500">{version.prompt}</pre></div>)}</div></div> }
function PromptView({ locale, item, onClose }: { locale: Locale; item: PersonalTemplate; onClose: () => void }) { const zh = locale === 'zh'; return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="prompt-view-title" className="flex max-h-[80vh] w-full flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"><header className="flex items-center justify-between gap-3"><div className="min-w-0"><h2 id="prompt-view-title" className="truncate text-base font-semibold text-gray-900">{item.title || (zh ? '未命名提示词' : 'Untitled prompt')}</h2>{item.description && <p className="mt-1 text-xs text-gray-500">{item.description}</p>}</div><button type="button" onClick={onClose} aria-label={zh ? '关闭' : 'Close'} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"><X aria-hidden="true" size={18} strokeWidth={2} /></button></header><pre className="mt-3 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm leading-6 text-gray-700">{item.prompt}</pre><footer className="mt-3 flex justify-end"><button type="button" onClick={onClose} className="rounded-lg border px-3 py-2 text-xs text-gray-600 hover:bg-gray-50">{zh ? '关闭' : 'Close'}</button></footer></section></div> }
function OptimizationHistoryList({ locale, items, onItemsChange, savedPrompts, onSavedPromptsChange, onUpgrade }: { locale: Locale; items: OptimizationHistoryEntry[]; onItemsChange: (items: OptimizationHistoryEntry[]) => void; savedPrompts: PersonalTemplate[]; onSavedPromptsChange: (items: PersonalTemplate[]) => void; onUpgrade: () => void }) {
  const zh = locale === 'zh'
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savingDraft, setSavingDraft] = useState<PersonalTemplate | null>(null)
  const [notice, setNotice] = useState('')
  const flash = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 1800) }
  const filtered = items
    .filter(item => `${item.originalText} ${item.optimizedText} ${item.style}`.toLowerCase().includes(query.trim().toLowerCase()))
  const copyOptimized = async (item: OptimizationHistoryEntry) => {
    try { await navigator.clipboard.writeText(item.optimizedText); flash(zh ? '已复制优化结果' : 'Optimized prompt copied') }
    catch { flash(zh ? '复制失败，请检查浏览器权限' : 'Copy failed. Check browser permissions.') }
  }
  const saveToMyPrompts = async (item: OptimizationHistoryEntry) => {
    const promptId = `history-${item.id}`
    if (savedPrompts.some(prompt => prompt.id === promptId) || savingId === item.id) return
    setSavingId(item.id)
    try {
      const currentPrompts = await getCustomTemplates()
      if (currentPrompts.some(prompt => prompt.id === promptId)) {
        onSavedPromptsChange(currentPrompts)
        setSavingId(null)
        return
      }
      const now = Date.now()
      setSavingDraft({
        id: promptId,
        title: summarizePromptTitle(item.optimizedText, locale),
        description: '',
        prompt: item.optimizedText,
        category: 'writing',
        tags: [],
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
        useCount: 0,
        versions: [],
      })
    } catch (error) {
      flash(error instanceof Error && error.message === 'PERSONAL_TEMPLATE_LIMIT' ? translate(locale, 'toast.myPromptsLimit') : (zh ? '保存失败，请重试' : 'Could not save. Please try again.'))
      setSavingId(null)
    }
  }
  const saveDraft = async (template: PersonalTemplate) => {
    try {
      await upsertCustomTemplate(template)
      onSavedPromptsChange(await getCustomTemplates())
      setSavingDraft(null)
      flash(translate(locale, 'toast.savedToMyPrompts'))
    } catch (error) {
      if (error instanceof Error && error.message === 'PERSONAL_TEMPLATE_LIMIT') {
        setSavingDraft(null)
        onUpgrade()
      } else flash(zh ? '保存失败，请重试' : 'Could not save. Please try again.')
    } finally {
      setSavingId(null)
    }
  }
  const remove = async (item: OptimizationHistoryEntry) => {
    const confirmed = window.confirm(zh ? '删除这条优化记录？此操作无法撤销。' : 'Delete this history item? This cannot be undone.')
    if (!confirmed) return
    onItemsChange(await deleteOptimizationHistoryEntry(item.id))
    if (expandedId === item.id) setExpandedId(null)
  }
  const today = new Date()
  const isToday = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate()
  }
  const groups = [
    { label: zh ? '今天' : 'Today', records: filtered.filter(item => isToday(item.createdAt)) },
    { label: zh ? '更早' : 'Earlier', records: filtered.filter(item => !isToday(item.createdAt)) },
  ].filter(group => group.records.length > 0)
  const styleName = (style: OptimizeStyle) => ({
    auto: zh ? '自动' : 'Auto', concise: zh ? '简洁' : 'Concise', professional: zh ? '专业' : 'Professional', structured: zh ? '结构化' : 'Structured',
    'deep-analysis': zh ? '深度分析' : 'Deep analysis', 'content-creation': zh ? '内容创作' : 'Content creation', code: zh ? '代码' : 'Code',
  })[style]
  const summary = (text: string) => {
    const compact = text.replace(/\s+/g, ' ').trim()
    return compact.length > 110 ? `${compact.slice(0, 110).trimEnd()}…` : compact
  }
  const time = (timestamp: number) => new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(timestamp)

  return <div className="mt-3 space-y-4">
    <div className="flex items-center gap-2">
      <label className="relative min-w-0 flex-1"><svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input value={query} onChange={event => setQuery(event.target.value)} placeholder={zh ? '搜索历史...' : 'Search history...'} className="h-10 w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500" /></label>
    </div>
    {groups.length === 0 ? <p className="py-12 text-center text-sm text-gray-400">{items.length === 0 ? (zh ? '暂无优化记录' : 'No optimization history yet') : (zh ? '没有匹配的历史记录' : 'No matching history')}</p> : groups.map(group => <section key={group.label}>
      <h2 className="mb-1 text-xs font-medium text-gray-400">{group.label}</h2>
      <div className="divide-y divide-gray-100">
        {group.records.map(item => {
          const expanded = expandedId === item.id
          return <article key={item.id} className="rounded-lg border border-gray-200 bg-white px-3 py-1">
            <button type="button" aria-expanded={expanded} onClick={() => setExpandedId(expanded ? null : item.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <span className="min-w-0 flex-1 truncate text-sm text-gray-800">{summary(item.originalText) || (zh ? '空提示词' : 'Empty prompt')}</span>
              <span className="shrink-0 text-xs text-gray-400">{time(item.createdAt)} · {styleName(item.style)}</span>
              <svg aria-hidden="true" className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m5 7.5 5 5 5-5" /></svg>
            </button>
            {expanded && <div className="space-y-3 px-2 pb-3 pt-2">
              <div><h3 className="mb-1 text-xs font-medium text-gray-500">{zh ? '原文' : 'Original'}</h3><div className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">{item.originalText}</div></div>
              <div><h3 className="mb-1 text-xs font-medium text-blue-600">{zh ? '优化结果' : 'Optimized'}</h3><div className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">{item.optimizedText}</div></div>
            </div>}
            <div className="flex items-center justify-end gap-1 pb-1">
              <button type="button" onClick={() => void copyOptimized(item)} aria-label={translate(locale, 'history.copy')} title={translate(locale, 'history.copy')} className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-600"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>
              {(() => { const isSaved = savedPrompts.some(prompt => prompt.id === `history-${item.id}`); return <button type="button" onClick={() => void saveToMyPrompts(item)} disabled={isSaved || savingId === item.id} aria-label={translate(locale, 'history.save')} title={translate(locale, 'history.save')} aria-pressed={isSaved} className={`grid h-8 w-8 place-items-center rounded-md disabled:cursor-default ${isSaved ? 'text-blue-600' : 'text-slate-500 hover:bg-blue-50 hover:text-blue-600'}`}><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.5L6 21V4.75Z"/></svg></button> })()}
              <button type="button" onClick={() => void remove(item)} aria-label={translate(locale, 'history.delete')} title={translate(locale, 'history.delete')} className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600"><svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></svg></button>
            </div>
          </article>
        })}
      </div>
    </section>)}
    {notice && <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-3 py-2 text-xs text-white" role="status">{notice}</div>}
    {savingDraft && <Editor locale={locale} item={savingDraft} onCancel={() => { setSavingDraft(null); setSavingId(null) }} onSave={saveDraft} />}
  </div>
}
function OptimizationHistory({ locale, items, onItemsChange, savedPrompts, onSavedPromptsChange, onUpgrade, onClose }: { locale: Locale; items: OptimizationHistoryEntry[]; onItemsChange: (items: OptimizationHistoryEntry[]) => void; savedPrompts: PersonalTemplate[]; onSavedPromptsChange: (items: PersonalTemplate[]) => void; onUpgrade: () => void; onClose: () => void }) { const zh = locale === 'zh'; return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><div className="max-h-[80vh] w-full overflow-y-auto rounded-2xl bg-white p-4"><div className="flex justify-between"><h2 className="text-sm font-semibold">{zh ? '优化历史' : 'Optimization history'}</h2><button onClick={onClose}>×</button></div><OptimizationHistoryList locale={locale} items={items} onItemsChange={onItemsChange} savedPrompts={savedPrompts} onSavedPromptsChange={onSavedPromptsChange} onUpgrade={onUpgrade} /></div></div> }
function download(name: string, content: string, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url) }
