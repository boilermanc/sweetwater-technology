import type { InterviewParticipant, Profile, TreeNode } from '../interview-model.ts'

export type PilotMutation =
  | { action: 'interviewSetup'; studyId: string; profile: Profile; notes: string }
  | { action: 'interviewGenerate'; studyId: string; finish: boolean }
  | { action: 'interviewAnswer'; studyId: string; answer: string }
  | { action: 'interviewReview' | 'interviewPublish'; studyId: string; tree: TreeNode[] }
  | { action: 'companyProfile'; profile: Profile; website?: string; participants?: InterviewParticipant[] }
  | { action: 'interviewParticipants'; studyId: string; participants: InterviewParticipant[] }
  | { action: 'create'; id: string; name: string; start: string; end: string; entry?: string; participants?: InterviewParticipant[] }
  | { action: 'walkthrough'; studyId: string; steps: string; exception: string; done: boolean }
  | { action: 'invite'; studyId: string; role: 'contributor' | 'reader'; email: string }
  | { action: 'revoke'; studyId: string; email: string }
  | { action: 'decision'; studyId: string; condition: string; standard: string; instruction: string; question: string }
  | { action: 'publish'; studyId: string }

export type SavePilot = (change: PilotMutation, notice: string) => Promise<boolean>

export class PilotRequestError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function pilotRequest<T>(client: string, token: string, body?: object, suffix = ''): Promise<T> {
  const response = await fetch('/api/pilot/' + encodeURIComponent(client) + suffix, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(suffix === '/website' || (body && 'action' in body && body.action === 'interviewGenerate') ? 65000 : 30000),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new PilotRequestError(response.status, error.error || 'The request could not be completed. Please try again.')
  }
  return response.json() as Promise<T>
}

export function studyLink(clientId: string, studyId: string) {
  const url = new URL('/pilot/' + encodeURIComponent(clientId), location.origin)
  url.searchParams.set('study', studyId)
  return url.toString()
}
