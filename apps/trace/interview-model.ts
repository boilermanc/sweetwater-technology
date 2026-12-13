export const maxInterviewTurns = 16
// Imports store headings on separate lines. Split on those boundaries so every
// excerpt stays a literal span of the original note, including older imports.
const sourceLabel = /^[ \t]*(?:Draft instructions|Published instructions · v\d+|Your walkthrough|Teammate \d+)[ \t]*$/
const sourceLine = new RegExp(sourceLabel.source, 'm')

export function isInterviewSourceLabel(text: string) {
  return sourceLabel.test(text.trim())
}

export function interviewNoteSections(text: string) {
  return text.split(sourceLine).map(section => section.trim()).filter(Boolean)
}

export function hasInterviewEvidence(text: string) {
  return interviewNoteSections(text).length > 0
}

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
  previousTree?: TreeNode[]
}
export type InterviewSource = { id: number; origin: string; text: string }
export function interviewSources(input: Pick<Interview, 'notes' | 'history'>): InterviewSource[] {
  const sources: InterviewSource[] = []
  const records = [
    ...interviewNoteSections(input.notes).map(text => ({ origin: 'notes', text })),
    ...input.history.flatMap((turn, i) => interviewNoteSections(turn.answer).map(text => ({ origin: 'answer ' + (i + 1), text }))),
  ]
  for (const { origin, text } of records) {
    const sentences = text.split(/(?<=[.!?])\s+|\n+/u)
    // Keep unusually fragmented input compact while retaining literal source spans.
    for (const sentence of sentences.length <= 80 ? sentences : [text]) {
      let remaining = sentence.trim()
      while (remaining) {
        let end = Math.min(500, remaining.length)
        if (end < remaining.length) {
          const space = remaining.lastIndexOf(' ', end)
          if (space > 0) end = space
          else if ((remaining.codePointAt(end - 1) ?? 0) > 0xffff) end-- // Keep both UTF-16 units in the next excerpt.
        }
        const excerpt = remaining.slice(0, end).trim()
        if (excerpt && !isInterviewSourceLabel(excerpt)) sources.push({ id: sources.length + 1, origin, text: excerpt })
        remaining = remaining.slice(end).trimStart()
      }
    }
  }
  return sources
}

export const emptyProfile: Profile = { business: '', location: '', type: '', services: '', employees: '', roles: '' }

export function isCompanyProfileComplete(profile?: Profile): profile is Profile {
  return !!profile && profileFields.every(key => profile[key].trim().length > 0)
}
