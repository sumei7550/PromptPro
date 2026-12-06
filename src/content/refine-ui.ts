import type { OptimizationResult } from '@/services/optimization-engine'
import type { RefineAnswer, RefineQuestion } from '@/services/refine-service'
import type { Locale } from '@/shared/types'
import { translate } from '@/shared/i18n'
import { formatFreeImproveResetDate } from '@/shared/storage'
import type { PromptPanelMount } from './prompt-panel'
import { buildRefineAnswers, hasRefineAnswer, type AnswerDraft } from './refine-flow'

export type RefineWizardResult =
  | { decision: 'success'; result: OptimizationResult; answers: readonly RefineAnswer[] }
  | { decision: 'cancel'; destination: 'close' | 'improve' }

interface RefineWizardOptions {
  sourcePrompt: string
  locale: Locale
  remaining: number
  resetAt: number
  loadQuestions: () => Promise<readonly RefineQuestion[]>
  submitAnswers: (answers: readonly RefineAnswer[]) => Promise<OptimizationResult>
  mount?: PromptPanelMount | null
}

const REFINE_STYLES = `
  :host { all: initial; position: fixed; inset: 0; z-index: 2147483646; color-scheme: light; }
  * { box-sizing: border-box; }
  .backdrop { position: fixed; inset: 0; display: grid; place-items: center; padding: 16px; background: rgba(15,23,42,.18); font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
  .panel { width: 748.667px; height: 398.667px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px); min-height: 360px; position: relative; display: flex; flex-direction: column; overflow: hidden; border: 1px solid #dfe3ea; border-radius: 14px; background: #fff; color: #344054; box-shadow: 0 24px 70px rgba(15,23,42,.22); }
  .header { min-height: 58px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid #e5e7eb; }
  .modes { display: flex; gap: 6px; }
  .mode { min-height: 36px; padding: 8px 14px; border: 1px solid #e5e7eb; border-radius: 9px; background: #fff; color: #7b8494; font: 500 15px/1 inherit; }
  .mode.active { background: #f3f4f6; color: #1f2937; font-weight: 650; }
  .utilities { display: flex; align-items: center; gap: 8px; }
  .usage { display: inline-flex; align-items: baseline; gap: 5px; color: #667085; font-size: 13px; }
  .usage strong { color: #1f2937; font-size: 21px; }
  .icon { width: 34px; height: 34px; border: 0; border-radius: 8px; background: transparent; color: #667085; font-size: 22px; cursor: pointer; }
  .icon:hover, .icon:focus-visible { background: #f1f5f9; color: #111827; }
  .body { flex: 1; min-height: 0; overflow-y: auto; padding: 24px 28px; }
  .eyebrow { margin: 0 0 18px; color: #667085; font-size: 14px; }
  .card { padding: 22px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; }
  .count { margin: 0 0 8px; color: #667085; font-size: 13px; font-weight: 650; }
  h2 { margin: 0; color: #172033; font-size: 22px; line-height: 1.35; }
  .description { margin: 7px 0 18px; color: #667085; font-size: 14px; line-height: 1.45; }
  .chips { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 18px; }
  .chip { min-height: 38px; padding: 8px 14px; border: 1px solid #d8dee8; border-radius: 999px; background: #f8fafc; color: #475467; font: 500 14px/1.25 inherit; cursor: pointer; }
  .chip:hover { border-color: #a5b4fc; background: #f5f7ff; }
  .chip.selected { border-color: #4f46e5; background: #4f46e5; color: #fff; }
  .other, .text-answer { margin-top: 18px; }
  label { display: block; margin-bottom: 7px; color: #475467; font-size: 13px; font-weight: 650; }
  input { width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #cfd7e3; border-radius: 9px; color: #1f2937; font: 14px/1.4 inherit; }
  input:focus { border-color: #6366f1; outline: 3px solid rgba(99,102,241,.16); }
  .state { min-height: 290px; display: grid; place-items: center; text-align: center; }
  .state-inner { width: min(430px, 100%); }
  .spinner { width: 34px; height: 34px; margin: 0 auto 16px; border: 3px solid #e0e7ff; border-top-color: #4f46e5; border-radius: 50%; animation: spin .8s linear infinite; }
  .state h2 { font-size: 20px; }
  .state p { margin: 8px 0 20px; color: #667085; font-size: 14px; line-height: 1.5; }
  .error { color: #b42318; }
  .footer { min-height: 72px; padding: 12px 18px; display: flex; align-items: center; gap: 14px; border-top: 1px solid #e5e7eb; background: #fff; }
  .progress-wrap { flex: 1; min-width: 120px; }
  .progress-label { margin-bottom: 7px; color: #475467; font-size: 13px; }
  .progress { height: 7px; overflow: hidden; border-radius: 999px; background: #e5e7eb; }
  .progress span { display: block; height: 100%; border-radius: inherit; background: #4f46e5; transition: width .18s ease; }
  .actions { display: flex; align-items: center; gap: 8px; }
  .button { min-height: 42px; padding: 9px 16px; border: 1px solid #d8dee8; border-radius: 9px; background: #fff; color: #344054; font: 650 14px/1 inherit; cursor: pointer; }
  .button:hover:not(:disabled), .button:focus-visible { border-color: #a5b4fc; background: #f8faff; }
  .button.primary { border-color: #4f46e5; background: #4f46e5; color: #fff; }
  .button.primary:hover:not(:disabled) { background: #4338ca; }
  .button:disabled { opacity: .45; cursor: not-allowed; }
  button:focus-visible { outline: 3px solid rgba(99,102,241,.25); outline-offset: 2px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (max-width: 640px) {
    .backdrop { padding: 8px; place-items: end center; }
    .panel { width: 100%; height: min(620px, calc(100vh - 16px)); max-width: none; min-height: 0; border-radius: 16px; }
    .header { min-height: 64px; padding: 8px; }
    .mode { min-height: 44px; padding: 8px 11px; }
    .body { padding: 18px 14px; }
    .card { padding: 18px 15px; }
    h2 { font-size: 19px; }
    .footer { align-items: stretch; flex-direction: column; }
    .actions { width: 100%; }
    .button { flex: 1; }
    .usage span { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
`

function makeDraft(): AnswerDraft {
  return { selected: new Set(), text: '', other: '', useOther: false }
}

export function runRefineWizard(options: RefineWizardOptions): Promise<RefineWizardResult> {
  const tx = (key: string) => translate(options.locale, key)
  return new Promise(resolve => {
    const host = options.mount?.host ?? document.createElement('div')
    host.id = 'promptpro-refine-overlay'
    const shadow = options.mount?.shadow ?? host.attachShadow({ mode: 'closed' })
    shadow.replaceChildren()
    const style = document.createElement('style')
    style.textContent = REFINE_STYLES
    const backdrop = document.createElement('div')
    backdrop.className = 'backdrop'
    const panel = document.createElement('section')
    panel.className = 'panel'
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-modal', 'true')

    const header = document.createElement('header')
    header.className = 'header'
    const modes = document.createElement('div')
    modes.className = 'modes'
    const improve = document.createElement('button')
    improve.type = 'button'; improve.className = 'mode'; improve.textContent = `✨ ${tx('panel.improve')}`
    const refine = document.createElement('button')
    refine.type = 'button'; refine.className = 'mode active'; refine.textContent = `🚀 ${tx('panel.refine')}`; refine.setAttribute('aria-pressed', 'true')
    modes.append(improve, refine)
    const utilities = document.createElement('div')
    utilities.className = 'utilities'
    const usage = document.createElement('span')
    usage.className = 'usage'; usage.title = formatFreeImproveResetDate(options.locale, options.resetAt)
    usage.innerHTML = `<strong>${options.remaining}</strong><span>${tx('improve.remainingLabel')}</span>`
    const close = document.createElement('button')
    close.type = 'button'; close.className = 'icon'; close.textContent = '×'; close.setAttribute('aria-label', tx('panel.close'))
    utilities.append(usage, close); header.append(modes, utilities)

    const body = document.createElement('main'); body.className = 'body'
    const footer = document.createElement('footer'); footer.className = 'footer'
    panel.append(header, body, footer); backdrop.appendChild(panel); shadow.append(style, backdrop)
    if (!options.mount) document.body.appendChild(host)

    let questions: readonly RefineQuestion[] = []
    let current = 0
    let settled = false
    let loading: 'questions' | 'refine' | null = null
    let error: 'questions' | 'refine' | null = null
    const drafts = new Map<string, AnswerDraft>()

    const finish = (result: RefineWizardResult) => {
      if (settled) return
      settled = true
      host.remove()
      resolve(result)
    }
    const renderState = (title: string, message: string, retry?: () => void) => {
      body.replaceChildren(); footer.replaceChildren()
      const state = document.createElement('div'); state.className = 'state'
      const inner = document.createElement('div'); inner.className = 'state-inner'
      if (loading) { const spinner = document.createElement('div'); spinner.className = 'spinner'; spinner.setAttribute('aria-hidden', 'true'); inner.appendChild(spinner) }
      const heading = document.createElement('h2'); heading.textContent = title
      const copy = document.createElement('p'); copy.textContent = message; if (error) copy.className = 'error'
      inner.append(heading, copy)
      if (retry) { const button = document.createElement('button'); button.type = 'button'; button.className = 'button primary'; button.textContent = tx('refine.retry'); button.addEventListener('click', retry); inner.appendChild(button); button.focus() }
      state.appendChild(inner); body.appendChild(state)
    }

    const load = async () => {
      loading = 'questions'; error = null
      renderState(tx('refine.generatingQuestions'), tx('refine.generatingQuestionsHint'))
      try {
        questions = await options.loadQuestions()
        questions.forEach(question => drafts.set(question.id, makeDraft()))
        loading = null
        if (questions.length === 0) {
          renderState(tx('refine.noQuestionsTitle'), tx('refine.noQuestionsDescription'))
          const back = document.createElement('button'); back.type = 'button'; back.className = 'button'; back.textContent = tx('refine.backToImprove'); back.addEventListener('click', () => finish({ decision: 'cancel', destination: 'improve' })); footer.appendChild(back); back.focus()
        } else renderQuestion()
      } catch {
        loading = null; error = 'questions'
        renderState(tx('refine.unableQuestions'), tx('refine.unableQuestionsHint'), () => { void load() })
      }
    }

    const submit = async () => {
      loading = 'refine'; error = null
      renderState(tx('refine.refining'), tx('refine.refiningHint'))
      try {
        const answers = buildRefineAnswers(questions, drafts)
        const result = await options.submitAnswers(answers)
        finish({ decision: 'success', result, answers })
      } catch {
        loading = null; error = 'refine'
        renderState(tx('refine.unableRefine'), tx('refine.unableRefineHint'), () => { void submit() })
      }
    }

    const renderQuestion = () => {
      const question = questions[current]
      const draft = drafts.get(question.id) ?? makeDraft()
      drafts.set(question.id, draft)
      body.replaceChildren(); footer.replaceChildren()
      const eyebrow = document.createElement('p'); eyebrow.className = 'eyebrow'; eyebrow.textContent = tx('refine.answerQuestions')
      const card = document.createElement('section'); card.className = 'card'
      const syncRequired = () => {
        const primary = footer.querySelector<HTMLButtonElement>('.button.primary')
        if (primary) primary.disabled = question.required && !hasRefineAnswer(question, draft)
      }
      const count = document.createElement('p'); count.className = 'count'; count.textContent = tx('refine.questionProgress').replace('{current}', String(current + 1)).replace('{total}', String(questions.length))
      const title = document.createElement('h2'); title.textContent = question.question
      card.append(count, title)
      const guidance = question.description || (question.type === 'multiple' ? tx('refine.selectMultiple') : '')
      if (guidance) { const description = document.createElement('p'); description.className = 'description'; description.textContent = guidance; card.appendChild(description) }
      if (question.type !== 'text') {
        const chips = document.createElement('div'); chips.className = 'chips'; chips.setAttribute('role', question.type === 'single' ? 'radiogroup' : 'group')
        question.options.forEach(option => {
          const chip = document.createElement('button'); chip.type = 'button'; chip.className = `chip ${draft.selected.has(option.id) ? 'selected' : ''}`; chip.textContent = option.label
          chip.dataset.optionId = option.id
          chip.setAttribute('aria-pressed', String(draft.selected.has(option.id)))
          chip.addEventListener('click', () => {
            if (question.type === 'single') { draft.selected.clear(); draft.useOther = false }
            if (draft.selected.has(option.id)) draft.selected.delete(option.id); else draft.selected.add(option.id)
            renderQuestion()
            queueMicrotask(() => shadow.querySelector<HTMLButtonElement>(`[data-option-id="${CSS.escape(option.id)}"]`)?.focus())
          })
          chips.appendChild(chip)
        })
        if (question.allowOther) {
          const other = document.createElement('button'); other.type = 'button'; other.className = `chip ${draft.useOther ? 'selected' : ''}`; other.textContent = tx('refine.other'); other.setAttribute('aria-pressed', String(draft.useOther))
          other.addEventListener('click', () => { if (question.type === 'single') draft.selected.clear(); draft.useOther = !draft.useOther; renderQuestion() })
          chips.appendChild(other)
        }
        card.appendChild(chips)
        if (draft.useOther) {
          const wrap = document.createElement('div'); wrap.className = 'other'
          const label = document.createElement('label'); label.htmlFor = `pp-other-${question.id}`; label.textContent = tx('refine.otherSpecify')
          const input = document.createElement('input'); input.id = `pp-other-${question.id}`; input.value = draft.other; input.placeholder = tx('refine.typeAnswer')
          input.addEventListener('input', () => { draft.other = input.value; syncRequired() })
          wrap.append(label, input); card.appendChild(wrap); queueMicrotask(() => input.focus())
        }
      } else {
        const wrap = document.createElement('div'); wrap.className = 'text-answer'
        const label = document.createElement('label'); label.htmlFor = `pp-text-${question.id}`; label.textContent = tx('refine.yourAnswer')
        const input = document.createElement('input'); input.id = `pp-text-${question.id}`; input.value = draft.text; input.placeholder = tx('refine.typeAnswer'); input.addEventListener('input', () => { draft.text = input.value; syncRequired() })
        wrap.append(label, input); card.appendChild(wrap)
      }
      body.append(eyebrow, card)
      const progressWrap = document.createElement('div'); progressWrap.className = 'progress-wrap'
      const progressLabel = document.createElement('div'); progressLabel.className = 'progress-label'; progressLabel.textContent = count.textContent
      const progress = document.createElement('div'); progress.className = 'progress'; const fill = document.createElement('span'); fill.style.width = `${((current + 1) / questions.length) * 100}%`; progress.appendChild(fill); progressWrap.append(progressLabel, progress)
      const actions = document.createElement('div'); actions.className = 'actions'
      const back = document.createElement('button'); back.type = 'button'; back.className = 'button'; back.textContent = tx('refine.back'); back.disabled = current === 0; back.addEventListener('click', () => { current -= 1; renderQuestion() })
      const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'button'; skip.textContent = tx('refine.skip'); skip.addEventListener('click', () => { if (current === questions.length - 1) void submit(); else { current += 1; renderQuestion() } })
      const next = document.createElement('button'); next.type = 'button'; next.className = 'button primary'; next.textContent = current === questions.length - 1 ? tx('refine.submit') : tx('refine.next'); next.disabled = question.required && !hasRefineAnswer(question, draft)
      next.addEventListener('click', () => { if (current === questions.length - 1) void submit(); else { current += 1; renderQuestion() } })
      actions.append(back, skip, next); footer.append(progressWrap, actions)
      next.focus()
    }

    close.addEventListener('click', () => finish({ decision: 'cancel', destination: 'close' }))
    improve.addEventListener('click', () => finish({ decision: 'cancel', destination: 'improve' }))
    backdrop.addEventListener('click', event => { if (event.target === backdrop && !loading) finish({ decision: 'cancel', destination: 'close' }) })
    shadow.addEventListener('keydown', event => {
      const keyboardEvent = event as KeyboardEvent
      if (keyboardEvent.key === 'Escape' && !loading) {
        keyboardEvent.preventDefault()
        finish({ decision: 'cancel', destination: 'close' })
      }
    })
    void load()
  })
}
