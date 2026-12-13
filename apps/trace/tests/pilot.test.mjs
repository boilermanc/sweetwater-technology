import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileStore } from '../server/store.ts'
import { pilotRequest, provision } from '../server/pilot.ts'
import { localPilotAuth, trellisPilotAuth } from '../server/pilot-auth.ts'
import { makeServer } from '../server/http.ts'
import { answer, generateInterview, notes, profile, question, tree } from './interview-fixture.mjs'

test('Trellis verifies identities through Auth and sends OTP only to the requested mailbox', async () => {
  const email = 'member@example.test'
  const uid = randomUUID()
  const calls = []
  const auth = trellisPilotAuth('test-server-key', async (input, init) => {
    const url = new URL(input)
    assert.equal(url.origin, 'https://horvjqqifgrzxesuxtfm.supabase.co')
    assert.equal(init.redirect, 'error')
    calls.push(url.pathname)
    const body = init.body ? JSON.parse(init.body) : null
    if (url.pathname === '/auth/v1/admin/users') {
      assert.equal(body.email, email)
      return Response.json({ code: 'email_exists', message: 'Already registered' }, {
        status: 422, headers: {'X-Supabase-Api-Version':'2024-01-01'},
      })
    }
    if (url.pathname === '/auth/v1/otp') {
      assert.equal(body.email, email)
      assert.equal(body.create_user, false)
      assert.equal(url.searchParams.get('redirect_to'), 'https://trace.sweetwater.technology/')
      return Response.json({})
    }
    assert.equal(url.pathname, '/auth/v1/user')
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer test-user-token')
    return Response.json({id: uid,email,email_confirmed_at:'2026-11-01T00:00:00Z',user_metadata:{role:'owner'}})
  })
  await auth.sendCode(email)
  assert.deepEqual(await auth.identify('test-user-token'),{uid,email})
  assert.deepEqual(calls,['/auth/v1/admin/users','/auth/v1/otp','/auth/v1/user'])
})

test('identity verification distinguishes temporary service errors and rate limits from invalid sign-ins', async () => {
  for (const [status, expected] of [[503, 503], [500, 503], [429, 429], [401, 401], [403, 401], [400, 401]]) {
    const auth = trellisPilotAuth('test-server-key', async () => Response.json({ message: 'Internal provider detail' }, { status }))
    const check = error => error.status === expected && !error.message.includes('Internal provider detail')
    await assert.rejects(auth.identify('fixture'), check)
    await assert.rejects(auth.verify('person@example.test', 'fixture'), check)
  }
})

async function setup(t, generate, research) {
  const dir = await mkdtemp(join(tmpdir(), 'trace-pilot-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const id = randomUUID(),
    grant = randomUUID(),
    owner = 'owner@example.test'
  const store = fileStore(dir),
    auth = localPilotAuth(dir)
  const path = '/api/pilot/' + id
  const request = (action, method, token, payload) =>
    pilotRequest(store, auth, path + action, method, token, payload, generate, research)
  async function signIn(email) {
    await request('/code', 'POST', '', { email })
    const [, code] = (await readFile(join(dir, 'Latest pilot code.txt'), 'utf8')).split('\n')
    const { token } = await request('/verify', 'POST', '', { email, code })
    await assert.rejects(request('/verify', 'POST', '', { email, code }), { status: 401 })
    return token
  }
  await provision(store, id, 'Fictional team', owner, 1, grant)
  await provision(store, id, 'Fictional team', owner, 1, grant)
  const token = await signIn(owner)
  const load = (key = token) => request('', 'GET', key, {})
  async function save(input, key = token) {
    return request('', 'POST', key, { revision: (await load(key)).revision, ...input })
  }
  return { store, auth, id, owner, grant, token, dir, signIn, load, save, request }
}
test('a revised approval rule blocks a draft-based trial and publication until the owner imports the correction', async t => {
  const studyId = randomUUID()
  const colleague = 'reviewer@example.test'
  const original = 'Send the quote.'
  const corrected = 'Get approval before sending.'
  let generations = 0
  const { save, load, signIn } = await setup(t, async input => {
    generations++
    const text = input.notes.split('\n').at(-1)
    return { question: '', tree: [{ path: '', quote: text, text, handling: 'human', humanWork: text,
      agentWork: '', rationale: 'The owner checks each quote.' }] }
  })
  const post = (action, fields, key) => save({ studyId, action, ...fields }, key)
  const decide = standard => post('decision', { standard, condition: '', instruction: '', question: '' })
  const submit = (steps, key) => post('walkthrough', { done: true, steps, exception: '' }, key)
  await save({ action: 'create', id: studyId, name: 'Send a quote', start: 'Request', end: 'Quote sent' })
  await submit(original)
  await post('invite', { email: colleague, role: 'contributor' })
  const member = await signIn(colleague)
  await submit(original, member)
  await decide(original)
  // The owner can remove the entire label while redacting the imported notes.
  await post('interviewSetup', { profile, notes: original, assessmentSources: ['Draft instructions'] })
  const proposal = (await post('interviewGenerate', { finish: true })).studies[0].interview.tree
  await submit(corrected, member)
  assert.equal((await load()).studies[0].assessmentNeedsReview, true)
  assert.equal((await load(member)).studies[0].assessmentSources, undefined)
  await assert.rejects(post('interviewSetup', {
    profile, notes: 'Draft instructions\n' + original, assessmentSources: ['Draft instructions'],
  }), /Compare/)
  await assert.rejects(post('interviewSetup', { profile, notes: original, assessmentSources: [] }), /Choose the material/)
  await assert.rejects(post('interviewGenerate', { finish: false, topic: 'Timing' }), /latest sources/)
  await assert.rejects(post('interviewPublish', { tree: proposal }), /latest sources/)
  assert.equal(generations, 1)
  await decide(corrected)
  await assert.rejects(post('interviewPublish', { tree: proposal }), /latest sources/)
  assert.equal((await load()).studies[0].publications.length, 0)
  await post('interviewSetup', { profile, notes: 'Draft instructions\n' + corrected, assessmentSources: ['Draft instructions'] })
  const reviewed = (await post('interviewGenerate', { finish: true })).studies[0]
  assert.ok(!reviewed.assessmentNeedsReview)
  const publication = (await post('interviewPublish', { tree: reviewed.interview.tree })).studies[0].publications[0]
  assert.equal(publication.tree[0].text, corrected)
  assert.ok(!JSON.stringify(publication).includes('Draft instructions'))
})

test('only a change to selected sources invalidates an assessment, and independent owner notes remain usable', async t => {
  const studyId = randomUUID()
  const { save, load, signIn } = await setup(t, async () => ({ question: 'What happens next?', tree: [] }))
  const post = (action, fields, key) => save({ studyId, action, ...fields }, key)
  const submit = (steps, key) => post('walkthrough', { done: true, steps, exception: '' }, key)
  const teammate = 'reception@example.test'
  await save({ action: 'create', id: studyId, name: 'Book a visit', start: 'Call', end: 'Confirmed' })
  await submit('Check the calendar.')
  await post('invite', { email: teammate, role: 'contributor' })
  const staff = await signIn(teammate)
  await submit('Ask for a date.', staff)
  await post('decision', { standard: 'Ask for a date.', condition: '', instruction: '', question: '' })
  await post('publish', {})
  await post('interviewSetup', { profile, notes: 'Teammate 1\nAsk for a date.', assessmentSources: ['Teammate 1'] })
  await submit('Look at open slots.')
  assert.ok(!(await load()).studies[0].assessmentNeedsReview)
  await submit('Ask for two dates.', staff)
  assert.equal((await load()).studies[0].assessmentNeedsReview, true)
  await post('interviewSetup', { profile, notes: 'Ask for a date. Remove the client name.' })
  assert.equal((await load()).studies[0].assessmentNeedsReview, true)
  await assert.rejects(post('interviewGenerate', { finish: false }), /latest sources/)
  await post('interviewSetup', { profile, notes: 'Published instructions · v1\nAsk for a date.',
    assessmentSources: ['Published instructions · v1'] })
  assert.ok(!(await load()).studies[0].assessmentNeedsReview)
  await post('interviewSetup', { profile, notes: '' })
  await post('interviewSetup', { profile, notes: 'I call back personally.' })
  assert.equal((await post('interviewGenerate', { finish: false })).studies[0].interview.question, 'What happens next?')
})

test('new emoji are rejected before saving business text or spending a workflow credit', async t => {
  const { store, owner, save, load } = await setup(t, generateInterview)
  const invalid = { status: 400, message: /remove emoji/i }
  const person = { name: 'J. García', role: 'Estimator' }
  const studyId = randomUUID()
  const create = { action: 'create', id: studyId, name: 'Quote #42', start: 'Job request', end: '€50 deposit', entry: 'interview' }
  await assert.rejects(provision(store, randomUUID(), 'Painting 🪣', owner, 1, randomUUID()), invalid)
  const company = { action: 'companyProfile', profile, participants: [person] }
  await assert.rejects(save({ ...company, profile: { ...profile, business: 'Painting 🪣' } }), invalid)
  await assert.rejects(save({ ...company, participants: [{ ...person, role: 'Estimator 🎨' }] }), invalid)
  const before = await save(company)
  await assert.rejects(save({ ...create, name: 'Quote ✅' }), invalid)
  await assert.rejects(save({ ...create, participants: [{ ...person, name: 'J. García 😀' }] }), invalid)
  assert.deepEqual(await load(), before)

  const opened = await save(create)
  for (const change of [
    { ...create, action: 'updateWorkflow', end: 'Paid 💶' },
    { action: 'interviewParticipants', participants: [{ ...person, role: 'Estimator 🎨' }] },
    { action: 'walkthrough', steps: 'Check the address', exception: 'Call ☎️', done: true },
    { action: 'decision', standard: 'Reserve a slot', condition: '', instruction: '', question: 'When? 🤔' },
    { action: 'interviewSetup', profile, notes: 'Check the address 📌' },
  ]) await assert.rejects(save({ ...change, studyId }), invalid)
  assert.deepEqual(await load(), opened)
  await save({ action: 'interviewSetup', studyId, profile, notes })
  const asked = await save({ action: 'interviewGenerate', studyId, finish: false })
  await assert.rejects(save({ action: 'interviewAnswer', studyId, answer: 'Confirmed 👍' }), invalid)
  assert.deepEqual(await load(), asked)
})

test('unchanged legacy text survives unrelated profile, roster and workflow edits', async t => {
  const { id, store, save } = await setup(t)
  const studyId = randomUUID()
  const create = { action: 'create', id: studyId, name: 'Quote', start: 'Inquiry', end: 'Booked' }
  await save(create)
  const row = await store.read(id)
  const legacy = { name: 'Pat 🎨', role: 'Estimator' }
  row.pilot.companyProfile = { ...profile, business: 'Painting 🎨' }
  row.pilot.interviewParticipants = [{ name: 'Alex', role: 'Owner' }, legacy]
  row.pilot.studies[0].name = 'Quote 📝'
  await store.save(row, row.revision)
  const updated = await save({ action: 'companyProfile', profile: { ...row.pilot.companyProfile, employees: '9' },
    participants: [{ ...legacy, role: 'Manager' }] })
  assert.equal(updated.companyProfile.business, row.pilot.companyProfile.business)
  assert.equal(updated.interviewParticipants[0].name, legacy.name)
  const changed = await save({ ...create, studyId, action: 'updateWorkflow', name: 'Quote 📝', end: 'Visit scheduled' })
  assert.equal(changed.studies[0].name, 'Quote 📝')
  assert.equal(changed.studies[0].end, 'Visit scheduled')
})

test('the owner saves company context once and each interview uses its own snapshot', async t => {
  const generated = []
  const { save, load, signIn, id, store, owner } = await setup(t, async state => {
    generated.push(structuredClone(state))
    return generateInterview(state)
  })
  const first = randomUUID()
  const contact = { name: 'Private roster participant', role: 'Estimator' }
  const sponsor = { name: 'Private operations participant', role: 'Operations lead' }
  const partial = await save({ action: 'companyProfile', profile: { business: '  Fictional painting team ' } })
  assert.equal(partial.companyProfile.business, profile.business)
  assert.equal(partial.companyProfile.services, '')
  assert.equal(partial.credits, 1)
  const complete = await save({ action: 'companyProfile', profile, website: 'https://example.org/',
    participants: [contact] })
  assert.deepEqual(complete.companyProfile, profile)
  assert.equal(complete.credits, 1)
  assert.equal(complete.studies.length, 0)
  await assert.rejects(save({ action: 'companyProfile', profile, revision: partial.revision }), { status: 409 })
  await assert.rejects(save({ action: 'companyProfile', profile, participants: [{ name: '', role: 'Staff' }] }), { status: 400 })
  await assert.rejects(save({ action: 'companyProfile', profile, participants: Array(31).fill(contact) }), { status: 400 })
  assert.deepEqual(await load(), complete)
  const create = { action: 'create', id: first, name: 'Route estimates', start: 'Inquiry', end: 'Assigned', entry: 'interview' }
  const opened = await save(create)
  assert.equal(opened.credits, 0)
  assert.deepEqual(opened.studies[0].interview, { profile, notes: '', history: [], question: '', tree: [] })
  assert.deepEqual(opened.studies[0].participants, [contact])
  const newerProfile = { ...profile, roles: 'Service manager and dispatcher' }
  const newer = await save({ action: 'companyProfile', profile: newerProfile })
  assert.equal(newer.companyWebsite, complete.companyWebsite)
  assert.deepEqual(newer.interviewParticipants, [contact])
  await provision(store, id, 'Fictional team', owner, 5, randomUUID())
  const newerStudy = (await save({ ...create, id: randomUUID(), participants: [sponsor] })).studies[1]
  assert.deepEqual(newerStudy.interview.profile, newerProfile)
  assert.deepEqual(newerStudy.participants, [sponsor])
  const replay = await save(create)
  assert.deepEqual(replay.studies[0].interview.profile, profile)
  await save({ action: 'interviewSetup', studyId: first, profile: replay.studies[0].interview.profile, notes })
  const discovery = await save({ action: 'interviewGenerate', studyId: first, finish: false })
  assert.deepEqual(generated[0].profile, profile)
  assert.deepEqual(generated[0].participantRoles, [contact.role])
  assert.ok(!JSON.stringify(generated[0]).includes(contact.name))
  const edited = await save({ action: 'interviewParticipants', studyId: first, participants: [sponsor] })
  assert.deepEqual(edited.studies[0].interview, discovery.studies[0].interview)
  await save({ action: 'interviewAnswer', studyId: first, answer })
  await save({ action: 'interviewGenerate', studyId: first, finish: true })
  assert.deepEqual(generated[1].participantRoles, [sponsor.role])
  assert.ok(!JSON.stringify(generated[1]).includes(sponsor.name))
  for (const role of ['contributor', 'reader']) {
    const email = role + '@example.test'
    await save({ action: 'invite', studyId: first, email, role })
    const member = await signIn(email)
    const read = await load(member)
    assert.equal(read.companyProfile, undefined)
    assert.equal(read.companyWebsite, undefined)
    assert.equal(read.interviewParticipants, undefined)
    assert.ok(read.studies.every(study => study.participants === undefined))
    await assert.rejects(save({ action: 'companyProfile', profile }, member), { status: 404 })
    await assert.rejects(save({ action: 'interviewParticipants', studyId: first, participants: [contact] }, member), { status: 404 })
  }
})

test('guided creation requires a complete company profile before it spends a credit', async t => {
  const { load, save } = await setup(t)
  const create = { action: 'create', id: randomUUID(), name: 'Schedule visits', start: 'Inquiry', end: 'Booked', entry: 'interview' }
  const partial = await save({ action: 'companyProfile', profile: { business: 'Fictional painting team' } })
  await assert.rejects(save(create), { status: 400, message: /complete the company profile/i })
  assert.deepEqual(await load(), partial)
  await save({ action: 'companyProfile', profile })
  const opened = await save(create)
  assert.equal(opened.credits, 0)
  assert.deepEqual(opened.studies[0].interview.profile, profile)
})

test('workflow creation compares replayed entry and roster to the original selection after edits', async t => {
  const { save, load } = await setup(t)
  const estimator = { name: 'Ada', role: 'Estimator' }
  const manager = { name: 'Morgan', role: 'Manager' }
  const context = await save({ action: 'companyProfile', profile })
  const create = { action: 'create', id: randomUUID(), name: 'Schedule visits', start: 'Inquiry', end: 'Booked',
    revision: context.revision, entry: 'interview', participants: [estimator] }
  await save(create)
  await save({ action: 'interviewParticipants', studyId: create.id, participants: [manager] })
  const edited = await save({ action: 'companyProfile', profile: { business: 'Company in transition' }, participants: [manager] })
  assert.deepEqual(await save(create), edited)
  for (const change of [{ participants: [manager] }, { participants: undefined }, { entry: 'walkthrough' }]) {
    await assert.rejects(save({ ...create, ...change }), { status: 400, message: /request has already been used/i })
  }
  assert.deepEqual(await load(), edited)
})

test('legacy workflows accept the original create shape and reject unrecorded selections', async t => {
  const { store, id, save, load } = await setup(t)
  const create = { action: 'create', id: randomUUID(), name: 'Schedule visits', start: 'Inquiry', end: 'Booked' }
  const originalRevision = (await load()).revision
  await save(create)
  const stored = await store.read(id)
  delete stored.pilot.studies[0].creationSelectionHash
  await store.save(stored, stored.revision)
  const before = await load()
  assert.deepEqual(await save({ ...create, revision: originalRevision }), before)
  for (const change of [{ entry: 'interview' }, { participants: [] }]) {
    await assert.rejects(save({ ...create, ...change }), { status: 400 })
  }
  assert.deepEqual(await load(), before)
})

test('website research is owner-only, read-only, and limited per workspace', async t => {
  const started = Promise.withResolvers()
  const finished = Promise.withResolvers()
  const submitted = []
  const example = { website: 'https://example.org/' }
  const { request, token, load, save, signIn } = await setup(t, undefined, async website => {
    submitted.push(website)
    started.resolve()
    return finished.promise
  })
  const studyId = randomUUID()
  await save({ action: 'create', id: studyId, name: 'Earlier workflow', start: 'Input', end: 'Output' })
  const email = 'person@example.test'
  await save({ action: 'invite', studyId, email, role: 'contributor' })
  const staff = await signIn(email)
  const before = await load()
  await assert.rejects(request('/website', 'POST', '', example), { status: 401 })
  await assert.rejects(request('/website', 'POST', staff, example), { status: 404 })
  await assert.rejects(request('/website', 'GET', token, example), { status: 404 })
  await assert.rejects(request('/website', 'POST', token, { website: 'javascript:test' }), { status: 400 })
  assert.deepEqual(submitted, [])
  const pending = request('/website', 'POST', token, example)
  try {
    await started.promise
    await assert.rejects(request('/website', 'POST', token, example), { status: 429 })
  } finally {
    finished.resolve({ suggestions: [] })
  }
  assert.deepEqual(await pending, { suggestions: [] })
  await assert.rejects(request('/website', 'POST', token, example), { status: 429 })
  assert.equal(submitted.length, 1)
  assert.deepEqual(await load(), before)
})

test('one credit buys one study under retries and concurrent requests, and grants survive reopening', async (t) => {
  const { store, id, grant, owner, load, save, dir } = await setup(t)
  const revision = (await load()).revision
  const input = {
    action: 'create',
    id: randomUUID(),
    name: 'Book estimate',
    start: 'Quote received',
    end: 'Visit booked',
    revision,
  }
  const results = await Promise.allSettled([save(input), save({ ...input, id: randomUUID() })])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const view = await load()
  assert.equal(view.credits, 0)
  assert.equal(view.studies.length, 1)
  assert.equal((await save({ ...input, id: view.studies[0].id })).credits, 0)
  await assert.rejects(save({ ...input, id: randomUUID(), revision: view.revision }), { status: 400 })
  await assert.rejects(provision(store, id, 'Fictional team', owner, 5, grant), { status: 400 })
  const add = randomUUID()
  await provision(store, id, 'Fictional team', owner, 5, add)
  await provision(store, id, 'Fictional team', owner, 5, add)
  assert.equal((await fileStore(dir).read(id)).pilot.credits, 5)
})
test('overlapping retries of the same workflow creation return one workflow and charge once', async t => {
  const { store, load, request, token } = await setup(t)
  const before = await load()
  const create = { action: 'create', id: randomUUID(), name: 'Book visits', start: 'Quote', end: 'Booked', revision: before.revision }
  const persist = store.save
  const bothReady = Promise.withResolvers()
  let writers = 0
  store.save = async (data, expected) => {
    if (++writers === 2) bothReady.resolve()
    await bothReady.promise
    return persist(data, expected)
  }
  const retry = () => request('', 'POST', token, create)
  const [first, duplicate] = await Promise.all([retry(), retry()])
  assert.deepEqual(duplicate, first)
  assert.equal(first.studies.length, 1)
  assert.equal(first.credits, before.credits - 1)
  assert.equal(first.revision, before.revision + 1)
  assert.deepEqual(await load(), first)
})

test('an exact retry of a lost save response is safe while a competing edit still conflicts', async t => {
  const { save, load, signIn, request, token } = await setup(t)
  const studyId = randomUUID()
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  await save({ action: 'walkthrough', studyId, steps: 'Ask for a date', exception: '', done: true })
  for (const person of ['first', 'second']) {
    const email = person + '@example.test'
    await save({ action: 'invite', studyId, email, role: 'contributor' })
    const staff = await signIn(email)
    const view = await load(staff)
    const change = { action: 'walkthrough', studyId, steps: person, exception: '', done: true,
      revision: view.revision, draftKey: view.studies[0].draftKey }
    const saved = await request('', 'POST', staff, change)
    assert.deepEqual(await request('', 'POST', staff, change), saved)
    await assert.rejects(request('', 'POST', staff, { ...change, steps: 'Stale version' }), { status: 409 })
  }
  const compared = await save({ action: 'decision', studyId, standard: 'Agree on a date', condition: '', instruction: '', question: '' })
  const publish = { action: 'publish', studyId, revision: compared.revision, draftKey: compared.studies[0].draftKey }
  const published = await request('', 'POST', token, publish)
  assert.deepEqual(await request('', 'POST', token, publish), published)
  assert.equal(published.studies[0].publications.length, 1)
  assert.equal(published.studies[0].publications[0].sources.length, 3)
  await save({ action: 'decision', studyId, standard: 'Revised', condition: '', instruction: '', question: '' })
  await assert.rejects(request('', 'POST', token, publish), { status: 409 })
})

test('a replacement account with a recycled email cannot inherit an earlier private draft', async t => {
  const { save, load, store, id, signIn } = await setup(t)
  const studyId = randomUUID()
  const email = 'dispatch@example.test'
  const grant = { action: 'invite', studyId, email, role: 'contributor' }
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  await save(grant)
  const previous = await signIn(email)
  const walkthrough = { action: 'walkthrough', studyId, steps: 'Private first draft', exception: '', done: false }
  await save(walkthrough, previous)
  const previousView = await load(previous)
  const previousStudy = previousView.studies[0]
  assert.equal(previousStudy.walkthroughs[0].uid, undefined)
  const row = await store.read(id)
  delete row.pilot.studies[0].drafts[0].uid // Simulate a draft from an older workspace.
  await store.save(row, row.revision)
  assert.equal((await load(previous)).studies[0].walkthroughs[0].steps, walkthrough.steps)
  await save({ action: 'revoke', studyId, email })
  await save(grant)
  const auth = { identify: async () => ({ uid: 'replacement-account', email }) }
  const replacement = (change) => pilotRequest(store, auth, '/api/pilot/' + id, change ? 'POST' : 'GET', 'fixture', change ?? {})
  const next = await replacement()
  assert.deepEqual(next.studies[0].walkthroughs, [])
  assert.notEqual(next.studies[0].draftKey, previousStudy.draftKey)
  assert.notEqual(next.resumeKey, previousView.resumeKey)
  assert.equal((await replacement()).resumeKey, next.resumeKey)
  const updated = await replacement({ ...walkthrough, revision: next.revision, steps: 'New private draft' })
  assert.deepEqual(updated.studies[0].walkthroughs.map(w => w.steps), ['New private draft'])
  await assert.rejects(load(previous), { status: 404 })
  await save({ action: 'revoke', studyId, email })
  await save(grant)
  assert.deepEqual((await load(previous)).studies[0].walkthroughs.map(w => w.steps), [walkthrough.steps])
})

test('a previously reissued invitation cannot claim orphaned drafts from another account', async t => {
  const { save, load, store, id, signIn } = await setup(t)
  const studyId = randomUUID()
  const email = 'dispatch@example.test'
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  await save({ action: 'invite', studyId, email, role: 'contributor' })
  const row = await store.read(id)
  row.pilot.studies[0].drafts.push({ email, steps: 'Earlier private work', exception: '', done: false })
  await store.save(row, row.revision)
  const contributor = await signIn(email)
  assert.deepEqual((await load(contributor)).studies[0].walkthroughs, [])
  const orphan = (await store.read(id)).pilot.studies[0].drafts[0]
  assert.equal(orphan.uid, null)
  assert.equal(orphan.steps, 'Earlier private work')
})

test('customer roles support independent accounts, clarification, immutable publications and revocation', async (t) => {
  const { store, id, owner, token, signIn, load, save, request } = await setup(t)
  const studyId = randomUUID(),
    employee = 'employee@example.test',
    reader = 'reader@example.test'
  await save({ action: 'create', id: studyId, name: 'Book a visit', start: 'Inquiry', end: 'Confirmed date' })
  await save({ action: 'walkthrough', studyId, steps: 'Collect photos first', exception: '', done: true })
  await save({ action: 'invite', studyId, email: employee, role: 'contributor' })
  await save({ action: 'invite', studyId, email: reader, role: 'reader' })
  const staff = await signIn(employee),
    guest = await signIn(reader)
  const pending = await load(guest)
  assert.equal(pending.studies.length, 0)
  assert.deepEqual(pending.pendingStudyIds, [studyId])
  assert.equal(JSON.stringify(pending).includes('Book a visit'), false)
  assert.equal(JSON.stringify(pending).includes('Collect photos first'), false)
  assert.equal((await load()).pendingStudyIds, undefined)
  const post = (action, fields, key = token) => save({ studyId, action, ...fields }, key)
  await post('walkthrough', { steps: 'Private draft', exception: '', done: false }, staff)
  assert.equal(JSON.stringify(await load()).includes('Private draft'), false)
  await post('walkthrough', { steps: 'Offer date', exception: 'Returning client', done: true }, staff)
  assert.deepEqual(
    (await load()).studies[0].walkthroughs.map((w) => w.email).sort(),
    [owner, employee].sort(),
  )
  assert.deepEqual(
    (await load(staff)).studies[0].walkthroughs.map((w) => w.email),
    [employee],
  )
  await assert.rejects(post('publish', {}, staff), { status: 404 })
  await assert.rejects(post('walkthrough', { steps: 'x', exception: '', done: true }, guest), { status: 404 })
  const decision = {
    standard: 'Ask for photos',
    condition: 'Returning customer',
    instruction: 'Book first',
    question: 'Who follows up?',
  }
  await post('decision', decision)
  await assert.rejects(post('publish', {}), { status: 400 })
  assert.equal((await load(staff)).studies[0].decision.question, decision.question)
  await post('decision', { ...decision, standard: 'Ask for photos', condition: '', instruction: '', question: '' })
  await assert.rejects(post('publish', {}), { status: 400, message: /reported exceptions/ })
  await assert.rejects(post('publish', { reviewedExceptions: 'false' }), { status: 400 })
  assert.equal((await load(guest)).studies.length, 0)
  await post('decision', { ...decision, question: '' })
  await post('publish', {})
  const publication = (await load(guest)).studies[0]
  assert.equal((await load(guest)).pendingStudyIds, undefined)
  assert.equal(publication.needsReview, undefined)
  assert.equal(publication.draftKey, undefined)
  assert.equal(publication.publications[0].version, 1)
  assert.equal(publication.publications[0].sources, undefined)
  assert.equal(publication.decision, null)
  assert.equal(publication.members.length, 0)
  assert.equal(publication.walkthroughs.length, 0)
  await post('walkthrough', { steps: 'Offer a date', exception: 'Returning client only', done: true }, staff)
  assert.equal((await load()).studies[0].needsReview, true)
  assert.equal((await load()).studies[0].decision.question, '')
  assert.equal((await load(staff)).studies[0].decision, null)
  assert.equal((await load(staff)).studies[0].needsReview, undefined)
  await assert.rejects(post('publish', {}), { status: 400, message: /review the updated walkthroughs/i })
  await post('walkthrough', { steps: 'Unfinished private edit', exception: '', done: false })
  assert.equal(
    (await load()).studies[0].submittedWalkthroughs.find((w) => w.email === owner).steps,
    'Collect photos first',
  )
  await post('decision', { ...decision, question: '' })
  assert.equal((await load()).studies[0].needsReview, false)
  await post('publish', {})
  const versions = (await load()).studies[0].publications
  assert.equal(versions.length, 2)
  assert.equal(versions[0].sources.find((w) => w.email === employee).steps, 'Offer date')
  assert.equal(versions[1].sources.find((w) => w.email === employee).steps, 'Offer a date')
  assert.equal(versions[1].sources.find((w) => w.email === owner).steps, 'Collect photos first')
  await post('decision', { ...decision, instruction: 'Confirm their address, then book', question: '' })
  assert.deepEqual((await load(guest)).studies[0].publications[0], publication.publications[0])
  assert.equal((await load(guest)).studies[0].publications[1].instruction, decision.instruction)
  await post('publish', {})
  assert.equal((await load(guest)).studies[0].publications.length, 3)
  await post('decision', { standard: 'Collect photos for every visit.', condition: '', instruction: '', question: '' })
  await post('publish', { reviewedExceptions: true })
  const confirmed = (await load(guest)).studies[0].publications.at(-1)
  assert.equal(confirmed.version, 4)
  assert.equal(confirmed.condition, '')
  assert.equal(confirmed.sources, undefined)
  assert.equal(confirmed.reviewedExceptions, undefined)
  await post('revoke', { email: reader })
  await assert.rejects(load(guest), { status: 404 })
  const other = await store.listIds()
  await assert.rejects(
    pilotRequest(
      store,
      { identify: async () => ({ uid: 'other', email: owner }) },
      '/api/pilot/' + id,
      'GET',
      token,
      {},
    ),
    { status: 404 },
  )
  assert.ok(other.length >= 3)
  await assert.rejects(request('/verify', 'POST', '', { email: reader, code: '000000' }), { status: 401 })
})
test('a legacy review reminder stays private and a real question survives a new walkthrough', async t => {
  const { save, signIn, load, store, id } = await setup(t)
  const studyId = randomUUID()
  const email = 'employee@example.test'
  const run = (action, fields = {}, key) => save({ studyId, action, ...fields }, key)
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  await run('invite', { email, role: 'contributor' })
  const staff = await signIn(email)
  await run('walkthrough', { steps: 'Ask for a date', exception: '', done: true })
  await run('walkthrough', { steps: 'Ask for photos', exception: '', done: true }, staff)
  const decision = { standard: 'Ask for photos', condition: '', instruction: '', question: '' }
  const row = await store.read(id)
  const study = row.pilot.studies[0]
  delete study.needsReview
  study.decision = { ...decision, question: 'Review the updated walkthrough before publishing again.' }
  await store.save(row, row.revision)
  assert.equal((await load()).studies[0].needsReview, true)
  assert.deepEqual((await load()).studies[0].decision, decision)
  assert.equal((await load(staff)).studies[0].decision, null)
  await assert.rejects(run('publish'), { status: 400, message: /review/i })
  await run('decision', decision)
  await run('publish')
  const question = 'When do we request photos?'
  await run('decision', { ...decision, question })
  await run('walkthrough', { steps: 'After confirming a date', exception: '', done: true }, staff)
  assert.equal((await load()).studies[0].needsReview, true)
  assert.equal((await load(staff)).studies[0].decision.question, question)
})

test('a draft survives invitation claims and independent updates but cannot overwrite a more recent answer', async t => {
  const { save, load, signIn, request, token } = await setup(t)
  const studyId = randomUUID()
  const employee = 'employee@example.test'
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  const opened = await save({ action: 'invite', studyId, email: employee, role: 'contributor' })
  const staff = await signIn(employee)
  const staffView = await load(staff)
  assert.notEqual(opened.revision, staffView.revision)
  assert.equal(opened.studies[0].draftKey, (await load()).studies[0].draftKey)
  function submit(view, key, steps) {
    return request('', 'POST', key, {
      action: 'walkthrough', studyId, steps, exception: '', done: true,
      draftKey: view.studies[0].draftKey, revision: view.revision,
    })
  }
  await Promise.all([submit(opened, token, 'Owner version'), submit(staffView, staff, 'Contributor version')])
  const updated = await load()
  assert.deepEqual(updated.studies[0].submittedWalkthroughs.map(w => w.steps).sort(), ['Contributor version', 'Owner version'])
  await assert.rejects(submit(staffView, staff, 'Stale draft'), { status: 409 })
  await assert.rejects(submit(opened, token, 'Stale owner draft'), { status: 409 })
  await assert.rejects(save({
    action: 'decision', studyId, standard: 'Stale comparison', condition: '', instruction: '', question: '',
    draftKey: opened.studies[0].draftKey, revision: opened.revision,
  }), { status: 409 })
  assert.deepEqual(await load(), updated)
  const seen = await load(staff)
  await save({ action: 'updateWorkflow', studyId, name: 'Book visits', start: 'New quote', end: 'Assigned' })
  await assert.rejects(submit(seen, staff, 'Wrong workflow scope'), { status: 409 })
  await save({ action: 'revoke', studyId, email: employee })
  await assert.rejects(submit(seen, staff, 'No longer permitted'), { status: 404 })
})

test('restoring a private draft does not let a stale tab replace a later submission', async t => {
  const { save, load, signIn } = await setup(t)
  const studyId = randomUUID()
  const email = 'employee@example.test'
  await save({ action: 'create', id: studyId, name: 'Book visits', start: 'Quote', end: 'Booked' })
  await save({ action: 'invite', studyId, email, role: 'contributor' })
  const staff = await signIn(email)
  const draft = { action: 'walkthrough', studyId, steps: 'Check schedule', exception: '', done: false }
  const opened = await save(draft, staff)
  await save({ ...draft, steps: 'Confirm a date', done: true }, staff)
  await save(draft, staff)
  await assert.rejects(save({
    ...draft, done: true, revision: opened.revision, draftKey: opened.studies[0].draftKey,
  }, staff), { status: 409 })
  assert.equal((await load()).studies[0].submittedWalkthroughs[0].steps, 'Confirm a date')
  assert.equal((await load(staff)).studies[0].walkthroughs[0].steps, draft.steps)
})

test('scope edits keep legacy instructions private and preserve each approved version until republished', async t => {
  const { save, load, signIn, store, id } = await setup(t)
  const studyId = randomUUID()
  const original = { name: 'Book visits', start: 'Quote', end: 'Booked' }
  const revised = { name: 'Assign visits', start: 'Signed quote', end: 'Assigned' }
  const create = { action: 'create', id: studyId, ...original }
  const run = (action, fields = {}, key) => save({ studyId, action, ...fields }, key)
  await save(create)
  await run('invite', { email: 'reader@example.test', role: 'reader' })
  await run('invite', { email: 'employee@example.test', role: 'contributor' })
  const reader = await signIn('reader@example.test')
  const staff = await signIn('employee@example.test')
  for (const key of [reader, staff]) await assert.rejects(run('updateWorkflow', revised, key), { status: 404 })
  for (const invalid of [{ name: ' ' }, { start: '' }, { end: 'x'.repeat(501) }])
    await assert.rejects(run('updateWorkflow', { ...revised, ...invalid }), { status: 400 })
  await run('walkthrough', { steps: 'A', done: true, exception: '' })
  await run('walkthrough', { steps: 'B', done: true, exception: '' }, staff)
  await run('decision', { standard: 'A then B', condition: '', instruction: '', question: '' })
  await run('publish')
  const row = await store.read(id)
  for (const field of ['name', 'start', 'end']) delete row.pilot.studies[0].publications[0][field]
  await store.save(row, row.revision)
  const before = (await load(reader)).studies[0]
  const edited = await run('updateWorkflow', revised)
  assert.equal(edited.credits, 0)
  assert.deepEqual(await save(create), edited)
  await assert.rejects(save({ ...create, ...revised }), { status: 400 })
  assert.equal((await load(staff)).studies[0].name, revised.name)
  assert.deepEqual((await load(reader)).studies[0], before)
  await run('publish')
  await run('publish')
  const current = (await load(reader)).studies[0]
  assert.equal(current.publications.length, 2)
  assert.deepEqual(current.publications[0], before.publications[0])
  for (const field of ['name', 'start', 'end']) {
    assert.equal(current[field], revised[field])
    assert.equal(current.publications[0][field], original[field])
    assert.equal(current.publications[1][field], revised[field])
  }
})

test('claiming an invitation during generation preserves the result and a scope-only tree edit can be republished', async t => {
  const started = Promise.withResolvers()
  const release = Promise.withResolvers()
  let calls = 0
  const { save, signIn, load } = await setup(t, async input => {
    calls++
    started.resolve()
    await release.promise
    return generateInterview(input)
  })
  const studyId = randomUUID()
  const run = (action, fields) => save({ studyId, action, ...fields })
  await save({ action: 'create', id: studyId, name: 'Original', start: 'Inquiry', end: 'Assigned' })
  await run('invite', { email: 'reader@example.test', role: 'reader' })
  const opened = await run('interviewSetup', { profile, notes })
  const result = run('interviewGenerate', { finish: true, draftKey: opened.studies[0].draftKey, revision: opened.revision })
  await started.promise
  const reader = await signIn('reader@example.test').finally(() => release.resolve())
  assert.equal((await result).studies[0].interview.tree.length, tree.length)
  assert.equal(calls, 1)
  await run('interviewPublish', { tree })
  const before = (await load(reader)).studies[0]
  await run('updateWorkflow', { name: 'Updated', start: 'Online inquiry', end: 'Assigned' })
  assert.deepEqual((await load(reader)).studies[0], before)
  await run('interviewPublish', { tree })
  await run('interviewPublish', { tree })
  const after = (await load(reader)).studies[0]
  assert.equal(after.name, 'Updated')
  assert.equal(after.publications.length, 2)
  assert.equal(after.publications[0].name, 'Original')
  assert.equal(after.publications[1].start, 'Online inquiry')
})

test('an owner resumes the interview and reviews each decision before sharing a reader-safe tree', async (t) => {
  const calls = []
  const { save, load, signIn } = await setup(t, async state => {
    calls.push(structuredClone(state))
    return generateInterview(state)
  })
  const studyId = randomUUID()
  const run = (action, fields = {}, key) => save({ studyId, action, ...fields }, key)
  await save({ action: 'create', id: studyId, name: 'Route estimates', start: 'Inquiry', end: 'Assigned' })
  await run('invite', { role: 'reader', email: 'reader@example.test' })
  await run('invite', { role: 'contributor', email: 'staff@example.test' })
  const reader = await signIn('reader@example.test')
  const staff = await signIn('staff@example.test')
  const partial = await run('interviewSetup', { profile: { ...profile, services: '' }, notes: '' })
  assert.equal(partial.studies[0].interview.profile.location, profile.location)
  await assert.rejects(run('interviewGenerate', { finish: false }), { status: 400 })
  await run('interviewSetup', { profile, notes })
  for (const token of [staff, reader]) {
    for (const [action, fields] of [
      ['interviewSetup', { profile, notes }], ['interviewGenerate', { finish: true }],
      ['interviewAnswer', { answer }], ['interviewPublish', { tree }],
    ]) {
      await assert.rejects(run(action, fields, token), { status: 404 })
    }
  }
  assert.equal(calls.length, 0)
  await run('interviewGenerate', { finish: false })
  assert.equal((await load()).studies[0].interview.question, question)
  assert.deepEqual(calls[0].profile, profile)
  assert.equal(calls[0].notes, notes)
  await run('interviewAnswer', { answer })
  const draft = await run('interviewGenerate', { finish: false })
  assert.deepEqual(calls.at(-1).history, [{ question, answer }])
  assert.equal(draft.studies[0].interview.tree.length, tree.length)
  assert.equal(draft.studies[0].publications.length, 0)
  assert.equal((await load(reader)).studies.length, 0)
  assert.equal((await load(staff)).studies[0].interview, undefined)
  const reviewed = tree.map(item => item.path === 'Y' ? { ...item, text: 'Send to the on-call estimator.' } : item)
  await run('interviewReview', { tree: reviewed })
  assert.equal((await load(reader)).studies.length, 0)
  await run('interviewPublish', { tree: reviewed })
  const shared = (await load(reader)).studies[0]
  assert.equal(shared.interview, undefined)
  assert.equal(JSON.stringify(shared).includes(notes), false)
  assert.equal(JSON.stringify(shared).includes(answer), false)
  const clean = reviewed.map(({ path, text, handling, agentWork, humanWork, rationale }) =>
    ({ path, text, handling, agentWork, humanWork, rationale }))
  assert.deepEqual([...shared.publications[0].tree].sort(byPath), [...clean].sort(byPath))
  await run('interviewPublish', { tree: reviewed })
  assert.equal((await load()).studies[0].publications.length, 1)
  await run('interviewSetup', { profile, notes: notes + ' Winter bookings need a second check.' })
  assert.deepEqual((await load()).studies[0].interview.history, [])
  assert.deepEqual((await load()).studies[0].interview.tree, [])
  assert.deepEqual((await load(reader)).studies[0].publications, shared.publications)
  await run('walkthrough', { steps: 'Receive estimate request.', exception: '', done: true })
  await run('walkthrough', { steps: 'Check estimate request.', exception: '', done: true }, staff)
  await run('decision', { standard: 'Check the estimate request.', condition: '', instruction: '', question: '' })
  await run('publish')
  const mixed = (await load(reader)).studies[0].publications
  assert.deepEqual(mixed[0], shared.publications[0])
  assert.equal(mixed[1].version, 2)
  assert.equal(mixed[1].standard, 'Check the estimate request.')
  assert.equal(mixed[1].tree, undefined)
})

function byPath(a, b) {
  return a.path.localeCompare(b.path)
}

test('stale edits and invalid generated branches leave the saved interview intact', async (t) => {
  let response = { question, tree: [] }
  const { save, load } = await setup(t, async () => response)
  const studyId = randomUUID()
  const run = (action, fields) => save({ studyId, action, ...fields })
  await save({ action: 'create', id: studyId, name: 'Route estimates', start: 'Inquiry', end: 'Assigned' })
  const baseline = await run('interviewSetup', { profile, notes })
  await run('interviewGenerate', { finish: false })
  await assert.rejects(run('interviewAnswer', { answer, revision: baseline.revision }), { status: 409 })
  await run('interviewAnswer', { answer: '' })
  const saved = await load()
  assert.deepEqual(saved.studies[0].interview.history, [{ question, answer: '' }])
  for (const invalid of [
    tree.filter(node => node.path !== 'Y'),
    tree.map(node => ({ ...node, quote: 'The interview never said this.' })),
    [...tree, { ...tree[0] }],
  ]) {
    response = { question: '', tree: invalid }
    await assert.rejects(run('interviewGenerate', { finish: true }), { status: 502 })
    assert.deepEqual(await load(), saved)
  }
  response = { question: '', tree }
  await run('interviewGenerate', { finish: true })
  await assert.rejects(run('interviewPublish', { tree: tree.filter(node => node.path !== 'Y') }), { status: 400 })
  assert.equal((await load()).studies[0].publications.length, 0)
})

test('an outdated AI result cannot replace newer notes, and repeated follow-ups lead to review', async (t) => {
  const started = Promise.withResolvers()
  const release = Promise.withResolvers()
  let wait = true
  const { save, load } = await setup(t, async ({ finish }) => {
    if (wait) {
      started.resolve()
      await release.promise
    }
    return finish ? { question: '', tree } : { question, tree: [] }
  })
  const studyId = randomUUID()
  const run = (action, fields) => save({ studyId, action, ...fields })
  await save({ action: 'create', id: studyId, name: 'Estimates', start: 'Inquiry', end: 'Assigned' })
  const original = await run('interviewSetup', { profile, notes })
  const delayed = run('interviewGenerate', { finish: false, draftKey: original.studies[0].draftKey })
  await started.promise
  try {
    await assert.rejects(run('interviewGenerate', { finish: false }), { status: 429 })
    await run('interviewSetup', { profile, notes: notes + ' A second office handles weekends.' })
  } finally {
    wait = false
    release.resolve()
  }
  await assert.rejects(delayed, { status: 409 })
  assert.equal((await load()).studies[0].interview.question, '')
  await run('interviewGenerate', { finish: false })
  await run('interviewAnswer', { answer: '' })
  const next = (await run('interviewGenerate', { finish: false })).studies[0]
  assert.equal(next.interview.question, '')
  assert.equal(next.interview.tree.length, tree.length)
  assert.equal(next.publications.length, 0)
})

test('expired invitations and legacy launchers cannot open customer workspaces', async (t) => {
  const { store, id, token, auth, dir, save, signIn, request, load } = await setup(t)
  const studyId = randomUUID(),
    email = 'waited@example.test'
  await save({ action: 'create', id: studyId, name: 'Test workflow', start: 'Input', end: 'Output' })
  const invitation = { action: 'invite', studyId, role: 'reader', email }
  const pending = (await save(invitation)).studies[0].members[0]
  assert.equal(pending.status, 'pending')
  assert.ok(pending.expires > Date.now())
  const row = await store.read(id)
  row.pilot.studies[0].members[0].expires = 0
  await store.save(row, row.revision)
  await assert.rejects(signIn(email), { status: 401 })
  await assert.rejects(request('/verify', 'POST', '', { email, code: '123456' }), { status: 401 })
  assert.deepEqual((await load()).studies[0].members, [{ email, role: 'reader', status: 'expired', expires: 0 }])
  const renewed = (await save(invitation)).studies[0]
  assert.equal(renewed.members.length, 1)
  assert.equal(renewed.members[0].status, 'pending')
  assert.ok(renewed.members[0].expires > Date.now())
  const reader = await signIn(email)
  assert.deepEqual((await load(reader)).pendingStudyIds, [studyId])
  assert.deepEqual((await load()).studies[0].members, [{ email, role: 'reader', status: 'active' }])
  const { server, facilitators } = makeServer(store, dir, auth)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const endpoint = 'http://127.0.0.1:' + server.address().port
  const get = (path, token) => fetch(endpoint + path, { headers: { authorization: 'Bearer ' + token } })
  const workspace = await (await get('/api/workspace', facilitators.Clint)).json()
  assert.ok(workspace.clients.every((c) => c.id !== id))
  assert.equal((await get('/api/clients/' + id + '/studies', facilitators.Clint)).status, 404)
  assert.equal((await get('/api/pilot/' + id, facilitators.Clint)).status, 401)
  assert.equal((await get('/api/workspace', token)).status, 401)
  assert.equal((await get('/api/pilot/' + id, token)).status, 200)
})
