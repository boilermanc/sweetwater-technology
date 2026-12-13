import { createHash } from 'node:crypto'
import { createHmac, randomUUID } from 'node:crypto'
import type { ClientData } from '../model.ts'
import { matchesWorkflow, omittedExceptions } from '../pilot-model.ts'
import type {
  Decision,
  PilotRole,
  PilotStudyView,
  PilotView,
  Publication,
  Walkthrough,
} from '../pilot-model.ts'
import { bad, missing, RequestError } from './actions.ts'
import { conflict, type Store } from './store.ts'
import { isCompanyProfileComplete, isInterviewSourceLabel, type Interview, type InterviewParticipant, type Profile } from '../interview-model.ts'
import { changeInterview, generateInterview, publicTreeNode, readProfile, startInterview, type GenerateInterview } from './interview.ts'
import { normalizeCompanyWebsite } from '../company-website-model.ts'
import { containsEmoji, emojiMessage } from '../text-policy.ts'
import { researchCompanyWebsite } from './company-website.ts'

type Identity = { uid: string; email: string }
type Member = { email: string; uid?: string; expires: number }
type Assignment = Member & { role: 'contributor' | 'reader' }
type Input = Record<string, unknown>
interface PilotStudy {
  interview?: Interview
  assessment?: { labels: string[]; digest: string }
  participants?: InterviewParticipant[]
  creationSelectionHash?: string
  originalWorkflowHash?: string
  lastMutationHash?: string
  needsReview?: boolean
  id: string
  name: string
  start: string
  end: string
  members: Assignment[]
  drafts: (Walkthrough & { uid?: string | null })[]
  submissions: Walkthrough[]
  decision: Decision
  publications: Publication[]
}
export interface Pilot {
  companyProfile?: Profile
  companyWebsite?: string
  interviewParticipants?: InterviewParticipant[]
  owner: Member
  credits: number
  grants: { id: string; amount: number }[]
  studies: PilotStudy[]
}
export interface PilotAuth {
  sendCode(email: string): Promise<void>
  verify(email: string, code: string): Promise<string>
  identify(token: string): Promise<Identity>
}

function field(value: unknown, label: string, max: number, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    bad('Check the ' + label + ' field.')
  return value.trim()
}

// Check only editable business fields. A prior value may predate the text policy.
function checkEdits<T extends object>(fields: T, previous?: Partial<T>) {
  for (const key in fields) {
    const text = fields[key]
    if (typeof text === 'string' && text !== previous?.[key] && containsEmoji(text)) bad(emojiMessage)
  }
}

function checkParticipants(people: InterviewParticipant[], previous: InterviewParticipant[] = []) {
  // Roster rows can move when a participant is removed. Match each existing value once.
  for (const key of ['name', 'role'] as const) {
    const saved = previous.map(person => person[key])
    for (const person of people) {
      const value = person[key]
      if (!containsEmoji(value)) continue
      const index = saved.indexOf(value)
      if (index < 0) bad(emojiMessage)
      saved.splice(index, 1)
    }
  }
}

function readParticipants(value: unknown): InterviewParticipant[] {
  if (!Array.isArray(value) || value.length > 30) bad('Choose up to 30 interview participants.')
  return value.map(person => ({
    name: field(person?.name, 'participant name', 120),
    role: field(person?.role, 'participant role', 120),
  }))
}

function readWebsite(value: unknown, required: boolean): string {
  const website = field(value, 'company website', 2048, required)
  if (!website) return ''
  try {
    return normalizeCompanyWebsite(website)
  } catch {
    bad('Enter a valid public company website.')
  }
}

const busyWebsiteLookups = new Set<string>()
async function lookupWebsite(id: string, website: string, research: typeof researchCompanyWebsite) {
  if (busyWebsiteLookups.has(id))
    throw new RequestError(429, 'A website lookup is in progress or was just requested. Try again in 30 seconds.')
  busyWebsiteLookups.add(id)
  try {
    return await research(website)
  } finally {
    setTimeout(() => busyWebsiteLookups.delete(id), 30000).unref()
  }
}
function emailField(value: unknown) {
  const email = field(value, 'email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('Enter a valid email address.')
  return email
}
function identifier(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value))
    bad('Invalid identifier.')
  return value.toLowerCase()
}
function invited(email: string): Member {
  return { email, expires: Date.now() + 7 * 86400000 }
}
function available(member: Member) {
  return !!member.uid || member.expires > Date.now()
}
function owns(member: Member, who: Identity) {
  return member.uid === who.uid && member.email === who.email
}
function allMembers(pilot: Pilot) {
  return [pilot.owner, ...pilot.studies.flatMap((s) => s.members)]
}
function role(pilot: Pilot, study: PilotStudy, who: Identity): PilotRole | undefined {
  if (owns(pilot.owner, who)) return 'owner'
  return study.members.find((m) => owns(m, who))?.role
}
function latestSubmitted(study: PilotStudy) {
  return [...new Map(study.submissions.map((w) => [w.email, w])).values()]
}

function myDraft(study: PilotStudy, who: Identity): Walkthrough | undefined {
  const draft = study.drafts.find(w => w.email === who.email && (w.uid === undefined || w.uid === who.uid))
  if (!draft) return
  const { email, steps, exception, done } = draft
  return { email, steps, exception, done }
}

// Legacy drafts used email alone. Record the known author before revoking a
// membership. A draft with no remaining author stays private and unassigned.
function bindLegacyDraft(study: PilotStudy, email: string, uid?: string) {
  for (const draft of study.drafts) {
    if (draft.email === email && draft.uid === undefined) draft.uid = uid ?? null
  }
}

const oldReviewReminder = 'Review the updated walkthrough before publishing again.'
function reviewRequired(study: PilotStudy) {
  // Workflows saved before the review flag used the contributor question for a reminder.
  return study.needsReview ?? (study.decision.question === oldReviewReminder)
}
function contributorQuestion(study: PilotStudy) {
  return study.needsReview === undefined && study.decision.question === oldReviewReminder ? '' : study.decision.question
}
function fingerprint(value: unknown) {
  // JSON storage can reorder object keys. The same draft must survive a round trip.
  const serialized = JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  })
  return createHash('sha256').update(serialized).digest('hex')
}
// Bind an imported interview to the version of the material the owner actually chose.
// A published version is immutable. Working instructions and submitted accounts can change.
function assessmentDigest(study: PilotStudy, owner: string, labels: string[]) {
  const sources = new Map<string, unknown>()
  const { standard, condition, instruction } = study.decision
  if (standard && !reviewRequired(study) && !contributorQuestion(study) && !!condition === !!instruction)
    sources.set('Draft instructions', [standard, condition, instruction])
  let other = 0
  for (const item of latestSubmitted(study)) {
    const label = item.email === owner ? 'Your walkthrough' : 'Teammate ' + ++other
    sources.set(label, item)
  }
  for (const publication of study.publications) {
    if (publication.standard) sources.set('Published instructions · v' + publication.version, publication.version)
  }
  if (!labels.every(label => sources.has(label))) return
  return fingerprint(labels.map(label => [label, sources.get(label)]))
}

function importedLabels(notes: string) {
  return notes.split(/\r?\n/).map(line => line.trim()).filter(isInterviewSourceLabel)
}

function assessmentNeedsReview(study: PilotStudy, owner: string) {
  if (!study.interview) return false
  if (study.assessment)
    return study.assessment.digest !== assessmentDigest(study, owner, study.assessment.labels)
  // Older interviews only recorded the source headings. Do not let an open
  // correction to those written steps pass through an older assessment.
  return reviewRequired(study) && importedLabels(study.interview.notes).includes('Draft instructions')
}

function recordAssessment(study: PilotStudy, owner: string, input: Input, previousNotes?: string) {
  const notes = study.interview?.notes ?? ''
  const selected = input.assessmentSources
  if (selected !== undefined && (!Array.isArray(selected) || !selected.length || selected.some(label => typeof label !== 'string')))
    bad('Choose the material for this interview again.')
  // Editing redacted text does not mean the owner imported the latest sources.
  // Only an explicit selection may refresh their digest. Empty notes start afresh.
  if (selected === undefined && (previousNotes === notes || (notes && study.assessment))) return
  const labels = [...new Set(selected ?? importedLabels(notes))]
  if (!notes || !labels.length) {
    delete study.assessment
    return
  }
  const digest = assessmentDigest(study, owner, labels)
  if (!digest) bad('Review the latest instructions and walkthroughs in Compare before assessing these steps.')
  study.assessment = { labels, digest }
}

function draftKey(study: PilotStudy, access: PilotRole, who: Identity) {
  // Restoring an earlier private draft should not hide a newer submission from a stale tab.
  // Other people's submissions still allow a walkthrough to rebase.
  const personal = fingerprint([
    study.id, study.name, study.start, study.end, access, who.uid, who.email,
    myDraft(study, who), study.submissions.findLast(item => item.email === who.email), contributorQuestion(study),
  ])
  if (access !== 'owner') return personal
  const shared = fingerprint([
    study.interview, study.assessment, study.participants, study.decision, reviewRequired(study),
    latestSubmitted(study), study.publications.length,
    study.members.map(({ email, role, expires }) => [email, role, expires]),
  ])
  return personal + '.' + shared
}
function canRebase(input: Input, revision: number, study: PilotStudy, access: PilotRole, who: Identity) {
  if (typeof input.draftKey !== 'string' || typeof input.revision !== 'number' ||
      !Number.isSafeInteger(input.revision) || input.revision < 1 || input.revision >= revision) return false
  const current = draftKey(study, access, who)
  if (input.action === 'walkthrough') return input.draftKey.split('.')[0] === current.split('.')[0]
  return input.draftKey === current
}

function view(data: ClientData, who: Identity): PilotView {
  const pilot = data.pilot!
  const isOwner = owns(pilot.owner, who)
  if (!allMembers(pilot).some((m) => owns(m, who))) missing()
  const studies: PilotStudyView[] = []
  const pendingStudyIds: string[] = []
  for (const study of pilot.studies) {
    const access = role(pilot, study, who)
    if (!access) continue
    const published = access === 'reader' ? study.publications.at(-1) : undefined
    if (access === 'reader' && !published) {
      pendingStudyIds.push(study.id)
      continue
    }
    const owner = access === 'owner'
    const question = contributorQuestion(study)
    const mine = myDraft(study, who)
    const walkthroughs = owner ? latestSubmitted(study).filter((w) => w.email !== who.email) : []
    if (mine && access !== 'reader') walkthroughs.push(mine)
    studies.push({
      id: study.id,
      name: published?.name ?? study.name,
      start: published?.start ?? study.start,
      end: published?.end ?? study.end,
      role: access,
      ...(access !== 'reader' ? { draftKey: draftKey(study, access, who) } : {}),
      ...(owner ? { needsReview: reviewRequired(study) } : {}),
      ...(owner && study.interview ? { interview: study.interview } : {}),
      ...(owner && study.assessment ? { assessmentSources: study.assessment.labels } : {}),
      ...(owner && assessmentNeedsReview(study, pilot.owner.email) ? { assessmentNeedsReview: true } : {}),
      ...(owner && study.participants ? { participants: study.participants } : {}),
      walkthroughs,
      submittedWalkthroughs: owner ? latestSubmitted(study) : [],
      decision: owner
        ? { ...study.decision, question }
        : access === 'contributor' && question
          ? { standard: '', condition: '', instruction: '', question }
          : null,
      publications:
        access === 'contributor'
          ? []
          : owner
            ? study.publications
            : study.publications.map(({ version, date, standard, condition, instruction, tree, name, start, end }) => ({
                name: name ?? study.name,
                start: start ?? study.start,
                end: end ?? study.end,
                version,
                date,
                standard,
                condition,
                instruction,
                ...(tree ? { tree: tree.map(publicTreeNode) } : {}),
              })),
      members: owner ? study.members.map(member => ({
        email: member.email,
        role: member.role,
        status: member.uid ? 'active' : available(member) ? 'pending' : 'expired',
        ...(!member.uid ? { expires: member.expires } : {}),
      })) : [],
    })
  }
  return {
    // Match a paused form to its verified account without sharing the raw identity ID.
    resumeKey: fingerprint([data.client.id, who.uid]),
    clientId: data.client.id,
    name: data.client.name,
    email: who.email,
    isOwner,
    ...(isOwner && pilot.companyProfile ? { companyProfile: pilot.companyProfile } : {}),
    ...(isOwner && pilot.companyWebsite ? { companyWebsite: pilot.companyWebsite } : {}),
    ...(isOwner && pilot.interviewParticipants ? { interviewParticipants: pilot.interviewParticipants } : {}),
    credits: isOwner ? pilot.credits : 0,
    revision: data.revision,
    ...(pendingStudyIds.length ? { pendingStudyIds } : {}),
    studies,
  }
}
async function getPilot(store: Store, id: string) {
  const data = await store.read(id)
  if (!data?.pilot) missing()
  return data
}
async function insertPilot(store: Store, id: string, name: string, owner: Member, amount: number, grantId: string) {
  if (containsEmoji(name)) {
    // Existing workspaces still support renewals and grant retries.
    if (await store.read(id)) return false
    bad(emojiMessage)
  }
  return store.insert({
    client: { id, name, contact: '', reviewer: '' },
    studies: [],
    revision: 1,
    pilot: { owner, credits: amount, grants: [{ id: grantId, amount }], studies: [] },
  })
}
function companyKey(name: string) {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
}
function staffWorkspaceId(key: string, email: string, company: string) {
  // A stable, opaque UUID lets all Trace workers converge on one insert for this customer.
  const bytes = createHmac('sha256', key).update(JSON.stringify(['trace-staff-pilot', email, company])).digest()
  bytes[6] = (bytes[6] & 0x0f) | 0x80
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.subarray(0, 16).toString('hex')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
async function reuseStaffPilot(store: Store, id: string, company: string, email: string) {
  for (let retry = 0; ; retry++) {
    const data = await store.read(id)
    if (!data?.pilot || data.pilot.owner.email !== email || companyKey(data.client.name) !== company)
      throw new RequestError(409, 'A matching Trace workspace could not be confirmed.')
    const { owner } = data.pilot
    if (available(owner)) return { id, created: false }

    // Refresh an expired unclaimed invitation without touching the original credit grant.
    owner.expires = invited(email).expires
    try {
      await store.save(data, data.revision)
      return { id, created: false }
    } catch (error) {
      if (retry || !(error instanceof RequestError) || error.status !== 409) throw error
    }
  }
}
async function findStaffPilotId(store: Store, company: string, email: string) {
  const matches = (await store.findPilotsByOwner(email)).filter((pilot) => companyKey(pilot.name) === company)
  if (matches.length > 1) throw new RequestError(409, 'Multiple Trace workspaces match this company and owner.')
  return matches[0]?.id
}
function staffPilotSummary(data: ClientData) {
  return {
    workspaceId: data.client.id,
    companyName: data.client.name,
    ownerEmail: data.pilot!.owner.email,
    credits: data.pilot!.credits,
  }
}
export async function lookupStaffPilot(store: Store, input: Input) {
  const company = companyKey(field(input.companyName, 'company name', 160))
  const email = emailField(input.ownerEmail)
  const id = input.workspaceId === undefined
    ? await findStaffPilotId(store, company, email)
    : identifier(input.workspaceId)
  if (!id) throw new RequestError(404, 'No Trace workspace matched this company and owner.')
  const data = await getPilot(store, id)
  if (data.pilot!.owner.email !== email || companyKey(data.client.name) !== company)
    throw new RequestError(409, 'The company or owner email does not match this workspace. Check the details and try again.')
  return staffPilotSummary(data)
}
function applyGrant(pilot: Pilot, id: string, amount: number) {
  const grant = pilot.grants.find((item) => item.id === id)
  if (grant) {
    if (grant.amount !== amount) bad('This grant was already used for a different number of credits.')
    return false
  }
  pilot.grants.push({ id, amount })
  pilot.credits += amount
  return true
}
export async function addStaffPilotCredits(store: Store, input: Input) {
  const id = identifier(input.workspaceId)
  const grantId = identifier(input.grantId)
  const email = emailField(input.ownerEmail)
  const amount = input.credits
  if (amount !== 1 && amount !== 5 && amount !== 10) bad('Choose 1, 5, or 10 credits.')

  for (let retry = 0; ; retry++) {
    const data = await getPilot(store, id)
    const pilot = data.pilot!
    if (pilot.owner.email !== email)
      throw new RequestError(409, 'The Trace workspace owner changed. Find it again before continuing.')
    const added = applyGrant(pilot, grantId, amount)
    if (!added) return { ...staffPilotSummary(data), added }
    try {
      await store.save(data, data.revision)
      return { ...staffPilotSummary(data), added }
    } catch (error) {
      if (retry >= 2 || !(error instanceof RequestError) || error.status !== 409) throw error
    }
  }
}
export async function provisionStaffPilot(store: Store, input: Input, workspaceKey: string) {
  const name = field(input.companyName, 'company name', 160)
  const email = emailField(input.ownerEmail)
  const company = companyKey(name)
  if (input.renewWorkspaceId !== undefined) {
    if (input.credits !== undefined) bad('Renew an invitation without adding credits.')
    return reuseStaffPilot(store, identifier(input.renewWorkspaceId), company, email)
  }
  const amount = input.credits
  if (amount !== 1 && amount !== 5) bad('Choose one or five workflows.')

  const existingId = await findStaffPilotId(store, company, email)
  if (existingId) return reuseStaffPilot(store, existingId, company, email)

  const id = staffWorkspaceId(workspaceKey, email, company)
  const created = await insertPilot(store, id, name, invited(email), amount, randomUUID())
  return created ? { id, created } : reuseStaffPilot(store, id, company, email)
}
export async function provision(
  store: Store,
  id: string,
  name: string,
  email: string,
  amount: number,
  requestId: string,
) {
  id = identifier(id)
  name = field(name, 'business name', 160)
  email = emailField(email)
  requestId = identifier(requestId)
  if (amount !== 1 && amount !== 5) bad('Choose one or five workflows.')
  const owner = invited(email)
  await insertPilot(store, id, name, owner, amount, requestId)
  const data = await getPilot(store, id)
  const pilot = data.pilot!
  if (data.client.name !== name || pilot.owner.email !== email)
    bad('This workspace has different owner or business details.')
  const added = applyGrant(pilot, requestId, amount)
  // Resending an expired owner invitation with the original grant does not allocate more credits.
  if (!available(pilot.owner)) pilot.owner.expires = owner.expires
  else if (!added) return
  await store.save(data, data.revision)
}
function workflowFields(input: Input) {
  return {
    name: field(input.name, 'workflow name', 120),
    start: field(input.start, 'start', 500),
    end: field(input.end, 'end', 500),
  }
}
function changeStudy(study: PilotStudy, access: PilotRole, who: Identity, input: Input) {
  const { email, uid } = who
  if (input.action === 'walkthrough' && access !== 'reader') {
    if (typeof input.done !== 'boolean') bad('Choose whether to submit this walkthrough.')
    const w: Walkthrough = {
      email,
      done: input.done,
      steps: field(input.steps, 'steps', 2000, input.done),
      exception: field(input.exception, 'exception', 2000, false),
    }
    checkEdits({ steps: w.steps, exception: w.exception }, myDraft(study, who))
    study.drafts = study.drafts.filter(item => item.email !== email || (item.uid !== undefined && item.uid !== uid))
    study.drafts.push({ ...w, uid })
    if (w.done) {
      const previous = study.submissions.findLast((item) => item.email === email)
      if (previous?.steps !== w.steps || previous.exception !== w.exception) {
        study.submissions.push(w)
        if (study.decision.standard) {
          study.decision.question = contributorQuestion(study)
          study.needsReview = true
        }
      }
    }
    return
  }
  if (access !== 'owner') missing()
  if (input.action === 'updateWorkflow') {
    const next = workflowFields(input)
    checkEdits(next, study)
    const { name, start, end } = study
    // Capture legacy publications before the first change to their original job.
    for (const publication of study.publications) {
      publication.name ??= name
      publication.start ??= start
      publication.end ??= end
    }
    study.originalWorkflowHash ??= fingerprint([name, start, end])
    Object.assign(study, next)
    return
  }
  if (input.action === 'invite' || input.action === 'revoke') {
    const address = emailField(input.email)
    if (address === email) bad('The owner already has access.')
    const member = study.members.find((m) => m.email === address)
    if (input.action === 'revoke') {
      bindLegacyDraft(study, address, member?.uid)
      study.members = study.members.filter((m) => m.email !== address)
    } else {
      if (input.role !== 'reader' && input.role !== 'contributor') bad('Choose a study role.')
      if (member) {
        member.role = input.role
        member.expires = invited(address).expires
      } else study.members.push({ ...invited(address), role: input.role })
    }
    return
  }
  if (input.action === 'decision') {
    const decision = {
      standard: field(input.standard, 'standard instructions', 2000, false),
      condition: field(input.condition, 'condition', 2000, false),
      instruction: field(input.instruction, 'exception instruction', 2000, false),
      question: field(input.question, 'question', 2000, false),
    }
    checkEdits(decision, study.decision)
    study.decision = decision
    study.needsReview = false
    return
  }
  if (input.action !== 'publish') missing()
  if (reviewRequired(study)) bad('Review the updated walkthroughs in Compare and save the decision before publishing.')
  const { standard, condition, instruction, question } = study.decision
  if (question || !standard || Boolean(condition) !== Boolean(instruction))
    bad('Finish the standard instructions, exception and open questions before publishing.')
  const sources = latestSubmitted(study)
  if (!sources.some((w) => w.email === email) || !sources.some((w) => w.email !== email))
    bad('Submit the owner and one employee walkthrough before publishing.')
  if (omittedExceptions(study.decision, sources) && input.reviewedExceptions !== true)
    bad('Review the reported exceptions. Add a rule in Compare or confirm that the usual steps cover these cases.')
  const last = study.publications.at(-1)
  if (
    last?.standard !== standard ||
    !matchesWorkflow(last, study) ||
    last.condition !== condition ||
    last.instruction !== instruction ||
    JSON.stringify(last.sources) !== JSON.stringify(sources)
  )
    study.publications.push({
      name: study.name, start: study.start, end: study.end,
      version: study.publications.length + 1,
      date: new Date().toISOString(),
      standard,
      condition,
      instruction,
      sources: structuredClone(sources),
    })
}

export async function pilotRequest(
  store: Store,
  auth: PilotAuth,
  path: string,
  method: string,
  bearer: string,
  input: Input,
  generate: GenerateInterview = generateInterview,
  research: typeof researchCompanyWebsite = researchCompanyWebsite,
) {
  const match = /^\/api\/pilot\/([\w-]+)(?:\/(code|verify|website))?$/.exec(path)
  if (!match) missing()
  const [, id, operation] = match
  if (operation === 'code' || operation === 'verify') {
    if (method !== 'POST') missing()
    const email = emailField(input.email)
    const data = await store.read(id)
    const members = data?.pilot ? allMembers(data.pilot).filter((m) => m.email === email && available(m)) : []
    if (operation === 'code') {
      if (members.length) await auth.sendCode(email)
      return { ok: true }
    }
    if (!members.length) throw new RequestError(401, 'Check the email and sign-in code.')
    const code = field(input.code, 'code', 16)
    const token = await auth.verify(email, code)
    const who = await auth.identify(token)
    if (who.email !== email || !data?.pilot) missing()
    // Use the latest grant state after the external identity check (revocation wins).
    await claim(store, id, who)
    return { token }
  }
  if (!bearer) throw new RequestError(401, 'Sign in to your invited workspace.')
  const who = await auth.identify(bearer)
  const data = await claim(store, id, who)
  const pilot = data.pilot!
  if (operation === 'website') {
    if (method !== 'POST' || !owns(pilot.owner, who)) missing()
    return lookupWebsite(data.client.id, readWebsite(input.website, true), research)
  }
  if (method === 'GET') return view(data, who)
  if (method !== 'POST') missing()
  if (input.action === 'companyProfile') {
    if (!owns(pilot.owner, who)) missing()
    if (input.revision !== data.revision) conflict()
    pilot.companyProfile = readProfile(input.profile, pilot.companyProfile)
    if (input.website !== undefined) pilot.companyWebsite = readWebsite(input.website, false)
    if (input.participants !== undefined) {
      const participants = readParticipants(input.participants)
      checkParticipants(participants, pilot.interviewParticipants)
      pilot.interviewParticipants = participants
    }
    return saveView(store, data, who)
  }
  if (input.action === 'create') {
    if (!owns(pilot.owner, who)) missing()
    const studyId = identifier(input.id)
    const { name, start, end } = workflowFields(input)
    const entry = input.entry === undefined ? 'walkthrough' : input.entry
    if (entry !== 'interview' && entry !== 'walkthrough') bad('Choose how to start the workflow.')
    const selected = input.participants === undefined ? undefined : readParticipants(input.participants)
    // Hash the original choices so a replay still matches after roster edits, without retaining removed names.
    // An omitted roster means use workspace defaults; those defaults can change between requests.
    const creationSelectionHash = createHash('sha256').update(JSON.stringify({ entry, participants: selected })).digest('hex')
    function alreadyCreated(current: Pilot) {
      const exists = current.studies.find(s => s.id === studyId)
      if (!exists) return false
      const sameSelection = exists.creationSelectionHash === undefined
        ? input.entry === undefined && selected === undefined
        : exists.creationSelectionHash === creationSelectionHash
      const sameWorkflow = exists.originalWorkflowHash
        ? exists.originalWorkflowHash === fingerprint([name, start, end])
        : exists.name === name && exists.start === start && exists.end === end
      if (!sameWorkflow || !sameSelection)
        bad('This workflow request has already been used.')
      return true
    }
    if (alreadyCreated(pilot)) return view(data, who)
    if (input.revision !== data.revision) conflict()
    checkEdits({ name, start, end })
    if (selected) checkParticipants(selected, pilot.interviewParticipants)
    if (pilot.credits < 1) bad('This workspace has used all its workflow credits.')
    let interview: Interview | undefined
    if (entry === 'interview') {
      if (!isCompanyProfileComplete(pilot.companyProfile)) bad('Complete the company profile before starting an interview.')
      interview = startInterview(pilot.companyProfile)
    }
    pilot.credits--
    pilot.studies.push({
      id: studyId,
      name,
      start,
      end,
      creationSelectionHash,
      participants: selected ?? structuredClone(pilot.interviewParticipants ?? []),
      ...(interview ? { interview } : {}),
      members: [],
      drafts: [],
      submissions: [],
      decision: { standard: '', condition: '', instruction: '', question: '' },
      publications: [],
    })
    try {
      return await saveView(store, data, who)
    } catch (error) {
      if (!(error instanceof RequestError && error.status === 409)) throw error
      // Two identical requests may both have read the original balance. Confirm
      // the winner without repeating a charge against the new balance.
      const latest = await getPilot(store, id)
      if (!owns(latest.pilot!.owner, who)) missing()
      if (!alreadyCreated(latest.pilot!)) throw error
      return view(latest, who)
    }
  }
  return saveStudy(store, data, who, input, generate)
}

async function saveView(store: Store, data: ClientData, who: Identity) {
  await store.save(data, data.revision)
  data.revision++
  return view(data, who)
}

async function saveStudy(store: Store, data: ClientData, who: Identity, input: Input, generate: GenerateInterview) {
  const id = data.client.id
  // A response may be lost after the write. Only acknowledge an exact replay of the
  // latest request for this study, including its original revision and author.
  const receipt = typeof input.draftKey === 'string' ? fingerprint([who.uid, who.email, input]) : undefined
  let generated: Interview | undefined
  for (let attempt = 0; ; attempt++) {
    const pilot = data.pilot!
    const study = pilot.studies.find((s) => s.id === input.studyId)
    if (!study) missing()
    const access = role(pilot, study, who)
    if (!access || access === 'reader' || (access === 'contributor' && input.action !== 'walkthrough')) missing()
    if (receipt && receipt === study.lastMutationHash) return view(data, who)
    if (input.revision !== data.revision && !canRebase(input, data.revision, study, access, who)) conflict()
    if (typeof input.action === 'string' && input.action.startsWith('interview')) {
      if ((input.action === 'interviewPublish' || input.action === 'interviewGenerate') &&
          assessmentNeedsReview(study, pilot.owner.email))
        bad('The material used for this interview changed. Review the latest sources before drafting or publishing.')
      if (input.action === 'interviewParticipants') {
        const participants = readParticipants(input.participants)
        checkParticipants(participants, study.participants)
        study.participants = participants
      } else if (generated) study.interview = generated
      else {
        // Bind an in-flight result to the exact state that supplied the generation inputs.
        if (input.action === 'interviewGenerate' && input.draftKey)
          input = { ...input, draftKey: draftKey(study, access, who) }
        const previousNotes = study.interview?.notes
        await changeInterview(id, study, input, generate, pilot.companyProfile)
        if (input.action === 'interviewSetup') recordAssessment(study, pilot.owner.email, input, previousNotes)
        if (input.action === 'interviewGenerate') generated = study.interview
      }
    } else {
      // Remember the prior inputs before changing a legacy imported draft.
      // An already unreviewed source must still require an explicit reassessment.
      if (!study.assessment && study.interview && (input.action === 'walkthrough' || input.action === 'decision')) {
        const labels = importedLabels(study.interview.notes)
        if (labels.length) study.assessment = {
          labels, digest: assessmentDigest(study, pilot.owner.email, labels) ?? '',
        }
      }
      changeStudy(study, access, who, input)
    }
    study.lastMutationHash = receipt
    try {
      return await saveView(store, data, who)
    } catch (error) {
      // Recheck access and the original draft against the winning revision. An unchanged
      // interview can reuse its generated result without another provider request.
      if (!input.draftKey || attempt >= 2 || !(error instanceof RequestError && error.status === 409)) throw error
      data = await getPilot(store, id)
    }
  }
}
async function claim(store: Store, id: string, who: Identity) {
  for (let attempt = 0; ; attempt++) {
    const data = await getPilot(store, id)
    const matching = allMembers(data.pilot!).filter(
      (m) => m.email === who.email && available(m) && (!m.uid || m.uid === who.uid),
    )
    if (!matching.length) missing()
    if (matching.every((m) => m.uid)) return data
    for (const study of data.pilot!.studies) {
      if (study.members.some(member => !member.uid && matching.includes(member)))
        bindLegacyDraft(study, who.email)
    }
    for (const m of matching) m.uid = who.uid
    try {
      await store.save(data, data.revision)
      data.revision++
      return data
    } catch (e) {
      if (!(e instanceof RequestError && e.status === 409) || attempt === 2) throw e
    }
  }
}
