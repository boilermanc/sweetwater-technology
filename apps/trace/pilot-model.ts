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
export interface Publication {
  version: number
  date: string
  standard: string
  condition: string
  instruction: string
  sources?: Walkthrough[]
}
export interface PilotStudyView {
  id: string
  name: string
  start: string
  end: string
  role: PilotRole
  walkthroughs: Walkthrough[]
  submittedWalkthroughs: Walkthrough[]
  decision: Decision | null
  publications: Publication[]
  members: { email: string; role: 'contributor' | 'reader' }[]
}
export interface PilotView {
  clientId: string
  name: string
  email: string
  isOwner: boolean
  credits: number
  revision: number
  studies: PilotStudyView[]
}
