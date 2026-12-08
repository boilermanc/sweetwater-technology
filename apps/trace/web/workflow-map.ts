import type { PilotStudyView } from '../pilot-model.ts'
import type { PublishedTreeNode } from '../interview-model.ts'
import { studyLink } from './pilot-client.ts'

export type MapTask = PublishedTreeNode & { quote?: string }
export interface MappedWorkflow {
  id: string
  name: string
  status: string
  tasks: MapTask[]
  href: string
  tree: boolean
}

export function mapWorkflow(clientId: string, study: PilotStudyView): MappedWorkflow {
  const publication = study.publications.at(-1)
  const draft = study.interview?.tree
  const preferredTree = draft?.length ? draft : publication?.tree
  const latest = publication ? 'Published · v' + publication.version : ''
  const same = !!publication?.tree && !!draft?.length && draft.length === publication.tree.length &&
    draft.every(node => publication.tree!.some(s => s.path === node.path && s.text === node.text &&
      s.handling === node.handling && s.agentWork === node.agentWork && s.humanWork === node.humanWork && s.rationale === node.rationale))
  const base = studyLink(clientId, study.id)
  if (preferredTree?.length) return {
    id: study.id, name: study.name, status: draft?.length && !same ? 'Working draft' : latest,
    tree: true, tasks: preferredTree, href: base + (draft?.length ? '#interview' : '#playbook'),
  }
  const manual = publication || study.decision
  const steps = (manual?.standard || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (manual?.condition && manual.instruction) steps.push(manual.condition + ' — ' + manual.instruction)
  return { id: study.id, name: study.name, status: latest || (steps.length ? 'Working draft' : 'Awaiting map'),
    tree: false, tasks: steps.map((text,i) => ({ path: String(i), text })),
    href: base + (publication ? '#playbook' : steps.length ? '#compare' : '#interview') }
}
