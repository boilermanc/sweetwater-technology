import { matchesWorkflow, type PilotStudyView } from '../pilot-model.ts'
import { writtenIssue } from './written-review.ts'
import { activeInterviewTree, matchesPublication } from './workflow-map.ts'
import type { PilotMutation } from './pilot-client.ts'

export type Tab = 'Interview' | 'Walkthrough' | 'Compare' | 'Playbook' | 'Team' | 'Assess'

export type AssessmentSource = boolean | 'walkthroughs'

function hasWrittenDraft(study: PilotStudyView) {
  return !!study.decision && Object.values(study.decision).some(value => value.trim())
}

export function canAssessDraft(study: PilotStudyView) {
  return !study.needsReview && !!study.decision && !writtenIssue(study.decision)
}

// An explicit draft link must never silently select a different source.
export function assessmentTab(study: PilotStudyView, source: AssessmentSource): 'Assess' | 'Compare' {
  if (source !== 'walkthroughs') {
    if (!source && study.publications.at(-1)?.standard) return 'Assess'
    if (source || study.needsReview || hasWrittenDraft(study)) return canAssessDraft(study) ? 'Assess' : 'Compare'
  }
  return study.submittedWalkthroughs.length ? 'Assess' : 'Compare'
}

export function reassess(study: PilotStudyView): { tab: Tab; source?: AssessmentSource; label: string } {
  const compare = { tab: 'Compare' as const, label: 'Review in Compare' }
  if (study.needsReview || (hasWrittenDraft(study) && !canAssessDraft(study))) return compare
  const labels = study.assessmentSources
  const onlyWalkthroughs = labels?.length && labels.every(label => label === 'Your walkthrough' || label.startsWith('Teammate '))
  if (!onlyWalkthroughs && canAssessDraft(study)) return { tab: 'Assess', source: true, label: 'Assess updated instructions' }
  if (study.submittedWalkthroughs.length) return { tab: 'Assess', source: 'walkthroughs', label: 'Assess current walkthroughs' }
  return compare
}

export function manualStatus(study: PilotStudyView, email: string) {
  const latest = study.publications.at(-1)
  const decision = study.decision
  const hasDraft = hasWrittenDraft(study)
  const changed = hasDraft && decision && (!latest || !matchesWorkflow(latest, study) || !!latest.tree ||
    decision.standard !== latest.standard || decision.condition !== latest.condition || decision.instruction !== latest.instruction ||
    JSON.stringify(latest.sources) !== JSON.stringify(study.submittedWalkthroughs))
  const mine = study.submittedWalkthroughs.some(w => w.email === email)
  const teammate = study.submittedWalkthroughs.some(w => w.email !== email)
  const reason = study.needsReview ? 'A walkthrough changed. Review the latest answers in Compare and save your decision.' :
    !mine ? 'Submit your own walkthrough first.' :
    !teammate ? 'Ask one teammate to submit a walkthrough.' :
    decision ? writtenIssue(decision) : 'Add the usual steps in Compare.'
  return { hasDraft, changed, mine, teammate, reason }
}

export function nextStep(study: PilotStudyView, email: string): { tab: Tab; label: string; fragment?: 'draft' | 'published' } {
  if (study.role === 'reader') return { tab: 'Playbook', label: 'Read playbook', fragment: 'published' }
  const mine = study.walkthroughs.find(w => w.email === email)
  const walkthrough = { tab: 'Walkthrough' as const, label: mine?.done ? 'Review your walkthrough' : 'Continue walkthrough' }
  if (study.role === 'contributor') return study.decision?.question
    ? { tab: 'Walkthrough', label: 'Review owner’s question' } : walkthrough
  if (study.needsReview || study.decision?.question) return { tab: 'Compare', label: 'Review team answers' }
  if (study.assessmentNeedsReview) return { tab: 'Interview', label: 'Review assessment sources' }
  if (study.interview?.question && study.interview.tree.length) return { tab: 'Interview', label: 'Continue interview' }
  const manual = manualStatus(study, email)
  const latest = study.publications.at(-1)
  const tree = activeInterviewTree(study)
  if (tree && !matchesPublication(study, tree, latest)) return { tab: 'Interview', label: 'Review decision tree' }
  if (manual.changed && study.decision && writtenIssue(study.decision))
    return { tab: 'Compare', label: 'Finish written instructions' }
  // A complete written procedure may be the one the latest tree replaced.
  if (manual.changed && !latest?.tree && !manual.reason)
    return { tab: 'Playbook', label: 'Review and publish', fragment: 'draft' }
  if (study.interview && !study.interview.tree.length && (!latest || study.interview.question || study.interview.notes || study.interview.history.length))
    return { tab: 'Interview', label: 'Continue interview' }
  if (latest) return { tab: 'Playbook', label: 'Read playbook', fragment: 'published' }
  if (!mine?.done) return walkthrough
  if (manual.teammate) return { tab: 'Compare', label: 'Compare answers' }
  return { tab: 'Team', label: 'Check team invitations' }
}

// Let an owner select excerpts explicitly. Never include member identifiers or the private roster.
export function evidenceOptions(study: PilotStudyView, email: string, useDraft: AssessmentSource = false) {
  const options: { label: string; text: string }[] = []
  const latest = study.publications.at(-1)
  const published = !useDraft && latest?.standard ? latest : undefined
  const decision = published ?? (useDraft !== 'walkthroughs' && canAssessDraft(study) ? study.decision : null)
  if (decision?.standard) {
    const exception = decision.condition && decision.instruction ? '\nIf ' + decision.condition + '\n' + decision.instruction : ''
    options.push({ label: published ? 'Published instructions · v' + published.version : 'Draft instructions', text: decision.standard + exception })
  }
  let other = 0
  for (const source of study.submittedWalkthroughs) {
    options.push({
      label: source.email === email ? 'Your walkthrough' : 'Teammate ' + ++other,
      text: source.steps + (source.exception ? '\nException — ' + source.exception : ''),
    })
  }
  return options
}

// Keep only user-authored content in memory while retrieving a newer version.
export function recoverableText(change: PilotMutation): string {
  const people = (participants?: { name: string; role: string }[]) => participants?.map(p => p.name + ' — ' + p.role).join('\n')
  switch (change.action) {
    case 'interviewGenerate': return change.redraftAnswer ?? change.topic ?? ''
    case 'interviewAnswer': return change.answer
    case 'walkthrough': return [change.steps, change.exception].filter(Boolean).join('\n\n')
    case 'decision': return [change.standard, change.condition, change.instruction, change.question].filter(Boolean).join('\n\n')
    case 'interviewReview':
    case 'interviewPublish': return change.tree.map(t => [t.text, t.agentWork, t.humanWork, t.rationale].filter(Boolean).join('\n')).join('\n\n')
    case 'interviewSetup': return [...Object.values(change.profile), change.notes].join('\n')
    case 'interviewParticipants': return people(change.participants) ?? ''
    case 'companyProfile': return [...Object.values(change.profile), change.website, people(change.participants)].filter(Boolean).join('\n')
    case 'updateWorkflow':
    case 'create': return [change.name, change.start, change.end, change.action === 'create' && people(change.participants)].filter(Boolean).join('\n')
    case 'invite': return change.email
    default: return ''
  }
}
