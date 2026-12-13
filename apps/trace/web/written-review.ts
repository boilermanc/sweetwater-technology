import type { Decision, PilotStudyView } from '../pilot-model.ts'

export function writtenSteps(standard: string) {
  return standard.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
}

export function writtenIssue(draft: Decision) {
  if (draft.question?.trim()) return 'Resolve the contributor question in Compare before publishing.'
  if (!draft.standard?.trim()) return 'Add the usual steps in Compare.'
  if (draft.condition?.trim() && !draft.instruction?.trim()) return 'Describe what to do when the exception applies.'
  if (!draft.condition?.trim() && draft.instruction?.trim()) return 'Explain when to use the exception.'
  return ''
}

// Compare the text people actually supplied. Never infer a missing responsibility from a job title.
export function comparableText(line: string) {
  return line.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim()
}

export function stepFeedback(standard: string, scope: Pick<PilotStudyView, 'start' | 'end'>) {
  const steps = writtenSteps(standard)
  const seen = new Map<string, number>()
  for (const [i, line] of steps.entries()) {
    const action = comparableText(line.replace(/^(?:\d+[.)]|[-*•])(?:\s+|$)/, ''))
    if (!action || /^(?:tbd|todo|to do|tbc|…|-+)$/i.test(action))
      return 'Step ' + (i + 1) + ' looks unfinished. Add the action and who does it, or remove the line.'
    const first = seen.get(action)
    if (first) return 'Steps ' + first + ' and ' + (i + 1) + ' repeat. If both are needed, say what changes the second time.'
    seen.set(action, i + 1)
  }
  if (steps.length === 1) {
    if (seen.has(comparableText(scope.start)) || seen.has(comparableText(scope.end)))
      return 'This repeats the start or finish. What does someone actually do in between?'
    return 'This will read as one step. If the work changes hands, start a new line with the next person’s role.'
  }
  return ''
}
