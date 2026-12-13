import { hasInterviewEvidence, maxInterviewTurns, type Interview, type PublishedTreeNode } from '../interview-model.ts'
import { assignmentOverlap } from './workflow-map.ts'
import { comparableText } from './written-review.ts'

export function interviewProgress(saved?: Pick<Interview, 'history' | 'notes'>) {
  const turns = saved?.history ?? []
  const skipped = turns.filter(turn => !turn.answer.trim())
  const answered = turns.length - skipped.length
  const hasEvidence = turns.some(turn => hasInterviewEvidence(turn.answer)) || hasInterviewEvidence(saved?.notes ?? '')
  const atLimit = turns.length >= maxInterviewTurns
  const lastQuestion = turns.length + 1 === maxInterviewTurns
  return { answered, skipped, hasEvidence, atLimit, lastQuestion, needsNotes: atLimit && !hasEvidence }
}

type ReviewPrompt = { path: string; kind: 'assignment' | 'outcomes' }

// Identical instructions can be intentional. Surface them for review without blocking publication.
export function reviewPrompts(tree: PublishedTreeNode[]) {
  const prompts: ReviewPrompt[] = []
  const instructions = new Map(tree.map(task => [task.path, comparableText(task.text)]))
  for (const task of tree) {
    if (assignmentOverlap(task)) prompts.push({ path: task.path, kind: 'assignment' })
    const yes = instructions.get(task.path + 'Y')
    if (yes && yes === instructions.get(task.path + 'N'))
      prompts.push({ path: task.path + 'N', kind: 'outcomes' })
  }
  return prompts
}
