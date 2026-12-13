import { matchesWorkflow, type PilotStudyView, type Publication } from '../pilot-model.ts'
import { hasInterviewEvidence, type PublishedTreeNode } from '../interview-model.ts'
import { comparableText, writtenIssue, writtenSteps } from './written-review.ts'
import { studyLink } from './pilot-client.ts'

export type MapTask = PublishedTreeNode & { quote?: string }
export interface MappedWorkflow {
  id: string
  name: string
  status: string
  tasks: MapTask[]
  href: string
  tree: boolean
  assessmentHref?: string
  reviewIssue?: string
}

function matchesTasks(tree: MapTask[], published?: PublishedTreeNode[]) {
  if (!published || tree.length !== published.length) return false
  return tree.every(node => published.some(s => s.path === node.path && s.text === node.text &&
    s.handling === node.handling && s.agentWork === node.agentWork && s.humanWork === node.humanWork && s.rationale === node.rationale))
}

export function matchesPublication(study: PilotStudyView, tree: MapTask[], publication?: Publication) {
  return !!publication && matchesWorkflow(publication, study) && matchesTasks(tree, publication.tree)
}

export function activeInterviewTree(study: PilotStudyView) {
  const tree = study.interview?.tree
  if (!tree?.length) return
  const latest = study.publications.at(-1)
  if (latest && !latest.tree) {
    // Publishing written steps leaves the interview intact. An unchanged older tree is history.
    const prior = study.publications.findLast(version => version.tree)
    if (matchesTasks(tree, prior?.tree)) return
  }
  return tree
}

export function assignmentOverlap(task: MapTask) {
  if (task.handling !== 'shared' || !task.agentWork?.trim() || !task.humanWork?.trim()) return false
  // Generated sentences include the proposed actor. Compare the actual work.
  const agent = comparableText(task.agentWork).replace(/^the agent could /, '')
  const person = comparableText(task.humanWork).replace(/^the person would /, '')
  return agent === person
}

function missingAssignment(task: MapTask) {
  if (!task.handling) return []
  const missing = []
  if (task.quote && !hasInterviewEvidence(task.quote)) missing.push('supporting interview excerpt')
  if (task.handling !== 'human' && !task.agentWork?.trim()) missing.push('agent work')
  if (task.handling !== 'agent' && !task.humanWork?.trim()) missing.push('human work')
  if (assignmentOverlap(task)) missing.push('distinct responsibilities for the person and agent')
  if (!task.rationale?.trim()) missing.push('reason for the assignment')
  return missing
}

// Prefer a proposed human checkpoint. Preserve workflow order within each group.
export function firstTest(tasks: MapTask[]): MapTask | undefined {
  return tasks.find(task => task.handling === 'shared' && !missingAssignment(task).length)
    ?? tasks.find(task => task.handling === 'agent' && !missingAssignment(task).length)
    ?? tasks.find(task => !task.handling) ?? tasks[0]
}

export function chooseMapTask(workflows: MappedWorkflow[], filter: MapTask['handling'] | 'unassessed' | null,
  selection: { id: string; path: string } | null) {
  const groups = workflows.map(flow => ({ flow, tasks: flow.tasks.filter(t => !filter || (t.handling ?? 'unassessed') === filter) }))
  const chosen = groups.find(g => g.flow.id === selection?.id && g.tasks.some(t => t.path === selection?.path))
  const task = chosen ? chosen.tasks.find(t => t.path === selection?.path) : firstTest(groups.flatMap(g => g.tasks))
  const active = chosen?.flow ?? (task && groups.find(g => g.tasks.includes(task))?.flow)
  // Filters change which task is visible, never which task leads a workflow's trial.
  const suggested = !!active && task === firstTest(active.tasks)
  return { groups, active, task, suggested }
}

export function decisionPath(tasks: MapTask[], path: string) {
  return [...path].flatMap((edge, i) => {
    if (edge !== 'Y' && edge !== 'N') return []
    const parent = tasks.find(t => t.path === path.slice(0, i))
    return parent ? [{ question: parent.text, answer: edge === 'Y' ? 'Yes' : 'No' }] : []
  })
}

export function trialHeading(task: MapTask, suggested = true) {
  if (!task.handling) return 'Before assigning this step'
  if (missingAssignment(task).length) return 'Complete the assignment first'
  if (task.handling === 'human') return 'Check the instructions'
  return suggested ? 'Suggested first test' : 'How to test this task'
}

export function trialInstructions(task: MapTask) {
  const missing = missingAssignment(task)
  if (assignmentOverlap(task)) return 'The person and agent have the same instructions. Specify what the agent prepares and what the person must check or approve.'
  if (missing.length) return 'Before testing, ask the workflow owner to confirm the ' + new Intl.ListFormat('en').format(missing) + '.'
  switch (task.handling) {
    case 'shared':
      return 'Choose 10 past cases that reached this task. Include an exception if you have one. Work on copies. Review each draft yourself or with the person responsible and compare it with the expected result.'
    case 'agent':
      return 'Choose 10 past cases that reached this task. Include an exception if you have one. Test on copies and compare each result with the expected outcome before connecting anything to live work.'
    case 'human':
      return 'Keep this step with a person. Try the instructions on three past cases, on your own or with a teammate. If you need information the playbook leaves out, add it and try again.'
    default:
      return 'Walk through three recent examples on your own or with the person who does this work. Note the inputs, the decision and the result. Count how often the same rule worked before proposing an assignment.'
  }
}

export function trialMeasure(task: MapTask) {
  if (!task.handling || task.handling === 'human' || missingAssignment(task).length) return
  return 'Compare minutes per case before and during the trial, including review and corrections. If a result is wrong or an exception is missed, revise the rule and retest. If there’s no time saved, reconsider the handoff.'
}

export function mapWorkflow(clientId: string, study: PilotStudyView): MappedWorkflow {
  const publication = study.publications.at(-1)
  const draft = activeInterviewTree(study)
  const preferredTree = draft ?? publication?.tree
  const latest = publication ? 'Published · v' + publication.version : ''
  const base = studyLink(clientId, study.id)
  if (study.assessmentNeedsReview || (!draft && !publication && study.needsReview)) {
    const compare = study.needsReview || study.decision?.question
    return {
      id: study.id, name: study.name, status: 'Needs review', tree: false, tasks: [],
      href: base + (compare ? '#compare' : '#interview'),
      reviewIssue: compare ? 'A walkthrough changed. Review the team’s answers first.' :
        'The instructions or walkthroughs behind this assessment changed. Review the updated sources.',
    }
  }
  const name = draft ? study.name : publication?.name ?? study.name
  if (preferredTree?.length) return {
    id: study.id, name, status: draft && !matchesPublication(study, draft, publication) ? 'Working draft' : latest,
    tree: true, tasks: preferredTree, href: base + (draft ? '#interview' : '#published'),
  }
  // Keep the map aligned with the source offered by #assess. Compare can assess a later draft.
  const manual = publication ?? study.decision
  if (!publication && study.decision && Object.values(study.decision).some(value => value.trim())) {
    const issue = writtenIssue(study.decision)
    if (issue) return { id: study.id, name, status: 'Needs review', tree: false, tasks: [], href: base + '#compare', reviewIssue: issue }
  }
  const steps = writtenSteps(manual?.standard ?? '')
  if (manual?.condition && manual.instruction) steps.push(manual.condition + ' — ' + manual.instruction)
  return { id: study.id, name, status: latest || (steps.length ? 'Working draft' : 'Awaiting map'),
    tree: false, tasks: steps.map((text,i) => ({ path: String(i), text })),
    ...(study.role === 'owner' && (steps.length || study.submittedWalkthroughs.length) ? { assessmentHref: base + '#assess' } : {}),
    href: base + (publication ? '#published' : steps.length ? '#compare' : study.interview ? '#interview' : '#walkthrough') }
}
