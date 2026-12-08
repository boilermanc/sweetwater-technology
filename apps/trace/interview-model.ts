export const profileFields = ['business', 'location', 'type', 'services', 'employees', 'roles'] as const
export type Profile = Record<typeof profileFields[number], string>
export type InterviewParticipant = { name: string; role: string }
export type Handling = 'agent' | 'shared' | 'human'
export type PublishedTreeNode = {
  path: string
  text: string
  handling?: Handling
  agentWork?: string
  humanWork?: string
  rationale?: string
}
export type TreeNode = PublishedTreeNode & { quote: string }
export type Interview = {
  profile: Profile
  notes: string
  history: { question: string; answer: string }[]
  question: string
  tree: TreeNode[]
}
export const emptyProfile: Profile = { business: '', location: '', type: '', services: '', employees: '', roles: '' }

export function isCompanyProfileComplete(profile?: Profile): profile is Profile {
  return !!profile && profileFields.every(key => profile[key].trim().length > 0)
}
