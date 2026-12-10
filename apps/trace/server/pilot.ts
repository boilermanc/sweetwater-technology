import { createHash } from 'node:crypto'
import { createHmac, randomUUID } from 'node:crypto'
import type { ClientData } from '../model.ts'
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
import { isCompanyProfileComplete, type Interview, type InterviewParticipant, type Profile } from '../interview-model.ts'
import { changeInterview, generateInterview, publicTreeNode, readProfile, startInterview, type GenerateInterview } from './interview.ts'
import { normalizeCompanyWebsite } from '../company-website-model.ts'
import { researchCompanyWebsite } from './company-website.ts'

type Identity = { uid: string; email: string }
type Member = { email: string; uid?: string; expires: number }
type Assignment = Member & { role: 'contributor' | 'reader' }
type Input = Record<string, unknown>
interface PilotStudy {
  interview?: Interview
  participants?: InterviewParticipant[]
  creationSelectionHash?: string
  id: string
  name: string
  start: string
  end: string
  members: Assignment[]
  drafts: Walkthrough[]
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
function view(data: ClientData, who: Identity): PilotView {
  const pilot = data.pilot!
  const isOwner = owns(pilot.owner, who)
  if (!allMembers(pilot).some((m) => owns(m, who))) missing()
  const studies: PilotStudyView[] = []
  for (const study of pilot.studies) {
    const access = role(pilot, study, who)
    if (!access || (access === 'reader' && !study.publications.length)) continue
    const owner = access === 'owner'
    const mine = study.drafts.find((w) => w.email === who.email)
    const walkthroughs = owner ? latestSubmitted(study).filter((w) => w.email !== who.email) : []
    if (mine && access !== 'reader') walkthroughs.push(mine)
    studies.push({
      id: study.id,
      name: study.name,
      start: study.start,
      end: study.end,
      role: access,
      ...(owner && study.interview ? { interview: study.interview } : {}),
      ...(owner && study.participants ? { participants: study.participants } : {}),
      walkthroughs,
      submittedWalkthroughs: owner ? latestSubmitted(study) : [],
      decision: owner
        ? study.decision
        : access === 'contributor' && study.decision.question
          ? { standard: '', condition: '', instruction: '', question: study.decision.question }
          : null,
      publications:
        access === 'contributor'
          ? []
          : owner
            ? study.publications
            : study.publications.map(({ version, date, standard, condition, instruction, tree }) => ({
                version,
                date,
                standard,
                condition,
                instruction,
                ...(tree ? { tree: tree.map(publicTreeNode) } : {}),
              })),
      members: owner ? study.members.map(({ email, role }) => ({ email, role })) : [],
    })
  }
  return {
    clientId: data.client.id,
    name: data.client.name,
    email: who.email,
    isOwner,
    ...(isOwner && pilot.companyProfile ? { companyProfile: pilot.companyProfile } : {}),
    ...(isOwner && pilot.companyWebsite ? { companyWebsite: pilot.companyWebsite } : {}),
    ...(isOwner && pilot.interviewParticipants ? { interviewParticipants: pilot.interviewParticipants } : {}),
    credits: isOwner ? pilot.credits : 0,
    revision: data.revision,
    studies,
  }
}
async function getPilot(store: Store, id: string) {
  const data = await store.read(id)
  if (!data?.pilot) missing()
  return data
}
function insertPilot(store: Store, id: string, name: string, owner: Member, amount: number, grantId: string) {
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
  const id = await findStaffPilotId(store, company, email)
  if (!id) throw new RequestError(404, 'No Trace workspace matched this company and owner.')
  const data = await getPilot(store, id)
  if (data.pilot!.owner.email !== email || companyKey(data.client.name) !== company)
    throw new RequestError(409, 'The Trace workspace changed. Find it again before continuing.')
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
  const amount = input.credits
  if (amount !== 1 && amount !== 5) bad('Choose one or five workflows.')

  const company = companyKey(name)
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
function changeStudy(study: PilotStudy, access: PilotRole, email: string, input: Input) {
  if (input.action === 'walkthrough' && access !== 'reader') {
    if (typeof input.done !== 'boolean') bad('Choose whether to submit this walkthrough.')
    const w: Walkthrough = {
      email,
      done: input.done,
      steps: field(input.steps, 'steps', 2000, input.done),
      exception: field(input.exception, 'exception', 2000, false),
    }
    study.drafts = [...study.drafts.filter((item) => item.email !== email), w]
    if (w.done) {
      const previous = study.submissions.findLast((item) => item.email === email)
      if (previous?.steps !== w.steps || previous.exception !== w.exception) {
        study.submissions.push(w)
        if (study.decision.standard && !study.decision.question)
          study.decision.question = 'Review the updated walkthrough before publishing again.'
      }
    }
    return
  }
  if (access !== 'owner') missing()
  if (input.action === 'invite' || input.action === 'revoke') {
    const address = emailField(input.email)
    if (address === email) bad('The owner already has access.')
    const member = study.members.find((m) => m.email === address)
    if (input.action === 'revoke') {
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
    study.decision = {
      standard: field(input.standard, 'standard instructions', 2000, false),
      condition: field(input.condition, 'condition', 2000, false),
      instruction: field(input.instruction, 'exception instruction', 2000, false),
      question: field(input.question, 'question', 2000, false),
    }
    return
  }
  if (input.action !== 'publish') missing()
  const { standard, condition, instruction, question } = study.decision
  if (question || !standard || Boolean(condition) !== Boolean(instruction))
    bad('Finish the standard instructions, exception and open questions before publishing.')
  const sources = latestSubmitted(study)
  if (!sources.some((w) => w.email === email) || !sources.some((w) => w.email !== email))
    bad('Submit the owner and one employee walkthrough before publishing.')
  const last = study.publications.at(-1)
  if (
    last?.standard !== standard ||
    last.condition !== condition ||
    last.instruction !== instruction ||
    JSON.stringify(last.sources) !== JSON.stringify(sources)
  )
    study.publications.push({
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
    pilot.companyProfile = readProfile(input.profile)
    if (input.website !== undefined) pilot.companyWebsite = readWebsite(input.website, false)
    if (input.participants !== undefined) pilot.interviewParticipants = readParticipants(input.participants)
  } else if (input.action === 'create') {
    if (!owns(pilot.owner, who)) missing()
    const studyId = identifier(input.id)
    const name = field(input.name, 'workflow name', 120)
    const start = field(input.start, 'start', 500),
      end = field(input.end, 'end', 500)
    const entry = input.entry === undefined ? 'walkthrough' : input.entry
    if (entry !== 'interview' && entry !== 'walkthrough') bad('Choose how to start the workflow.')
    const selected = input.participants === undefined ? undefined : readParticipants(input.participants)
    // Hash the original choices so a replay still matches after roster edits, without retaining removed names.
    // An omitted roster means use workspace defaults; those defaults can change between requests.
    const creationSelectionHash = createHash('sha256').update(JSON.stringify({ entry, participants: selected })).digest('hex')
    const exists = pilot.studies.find((s) => s.id === studyId)
    if (exists) {
      const sameSelection = exists.creationSelectionHash === undefined
        ? input.entry === undefined && selected === undefined
        : exists.creationSelectionHash === creationSelectionHash
      if (exists.name !== name || exists.start !== start || exists.end !== end || !sameSelection)
        bad('This workflow request has already been used.')
      return view(data, who)
    }
    if (input.revision !== data.revision) conflict()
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
  } else {
    const study = pilot.studies.find((s) => s.id === input.studyId)
    if (!study) missing()
    const access = role(pilot, study, who)
    if (!access) missing()
    if (input.revision !== data.revision) conflict()
    if (typeof input.action === 'string' && input.action.startsWith('interview')) {
      if (access !== 'owner') missing()
      if (input.action === 'interviewParticipants') study.participants = readParticipants(input.participants)
      else await changeInterview(id, study, input, generate)
    } else {
      changeStudy(study, access, who.email, input)
    }
  }
  await store.save(data, data.revision)
  data.revision++
  return view(data, who)
}
async function claim(store: Store, id: string, who: Identity) {
  for (let attempt = 0; ; attempt++) {
    const data = await getPilot(store, id)
    const matching = allMembers(data.pilot!).filter(
      (m) => m.email === who.email && available(m) && (!m.uid || m.uid === who.uid),
    )
    if (!matching.length) missing()
    if (matching.every((m) => m.uid)) return data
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
