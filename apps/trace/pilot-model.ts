import type { Interview, InterviewParticipant, Profile, PublishedTreeNode } from './interview-model.ts'

export type PilotRole = 'owner' | 'contributor' | 'reader'
export interface Walkthrough {
  email: string
  steps: string
  exception: string
  done: boolean
}
export interface Decision {
  standard: string
  condition: string
  instruction: string
  question: string
}
export function omittedExceptions(decision: Pick<Decision, 'condition' | 'instruction'>, sources: Walkthrough[]) {
  return !decision.condition.trim() && !decision.instruction.trim() && sources.some(w => w.exception.trim())
}

export interface Publication {
  // Earlier publications used the workflow details directly until the first edit.
  name?: string
  start?: string
  end?: string
  tree?: PublishedTreeNode[]
  version: number
  date: string
  standard: string
  condition: string
  instruction: string
  sources?: Walkthrough[]
}

export function matchesWorkflow(publication: Publication, study: Pick<PilotStudyView, 'name' | 'start' | 'end'>) {
  return (publication.name ?? study.name) === study.name &&
    (publication.start ?? study.start) === study.start &&
    (publication.end ?? study.end) === study.end
}

export interface PilotStudyView {
  draftKey?: string
  needsReview?: boolean
  assessmentNeedsReview?: boolean
  assessmentSources?: string[]
  interview?: Interview
  participants?: InterviewParticipant[]
  id: string
  name: string
  start: string
  end: string
  role: PilotRole
  walkthroughs: Walkthrough[]
  submittedWalkthroughs: Walkthrough[]
  decision: Decision | null
  publications: Publication[]
  members: {
    email: string
    role: 'contributor' | 'reader'
    status: 'active' | 'pending' | 'expired'
    expires?: number
  }[]
}
export interface PilotView {
  resumeKey: string
  pendingStudyIds?: string[]
  companyProfile?: Profile
  companyWebsite?: string
  interviewParticipants?: InterviewParticipant[]
  clientId: string
  name: string
  email: string
  isOwner: boolean
  credits: number
  revision: number
  studies: PilotStudyView[]
}

export type StaffPilotStatus = 'invited' | 'invite-expired' | 'signed-in' | 'workflow-started'

export interface StaffPilotOverview {
  workspaceId: string
  companyName: string
  credits: number
  status: StaffPilotStatus
}
