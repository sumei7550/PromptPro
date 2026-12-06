import type { RefineAnswer, RefineQuestion } from '../services/refine-service.ts'

export interface AnswerDraft {
  selected: Set<string>
  text: string
  other: string
  useOther: boolean
}

export function buildRefineAnswers(
  questions: readonly RefineQuestion[],
  drafts: ReadonlyMap<string, AnswerDraft>,
): readonly RefineAnswer[] {
  return questions.flatMap(question => {
    const draft = drafts.get(question.id)
    if (!draft) return []
    if (question.type === 'text') {
      return draft.text.trim() ? [{ questionId: question.id, question: question.question, answer: draft.text.trim() }] : []
    }
    const labels = question.options.filter(option => draft.selected.has(option.id)).map(option => option.label)
    if (draft.useOther && draft.other.trim()) labels.push(draft.other.trim())
    if (labels.length === 0) return []
    return [{ questionId: question.id, question: question.question, answer: question.type === 'single' ? labels[0] : labels }]
  })
}

export function hasRefineAnswer(question: RefineQuestion, draft: AnswerDraft): boolean {
  if (question.type === 'text') return Boolean(draft.text.trim())
  return draft.selected.size > 0 || (draft.useOther && Boolean(draft.other.trim()))
}
