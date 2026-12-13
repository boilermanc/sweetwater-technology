import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeServer } from '../server/http.ts'
import { provision, provisionStaffPilot } from '../server/pilot.ts'
import { fileStore, trellisStore } from '../server/store.ts'

const portal = 'https://sweetwater.technology'
const trace = 'https://trace.sweetwater.technology'
const customer = { companyName: 'North Street Painting', ownerEmail: 'owner@example.test', credits: 1 }

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), 'trace-staff-test-'))
  const store = fileStore(directory)
  const prohibited = () => assert.fail('Staff provisioning must not use customer authentication or request email.')
  const { server } = makeServer(
    store,
    directory,
    { sendCode: prohibited, verify: prohibited, identify: prohibited },
    undefined,
    {
      allowedOrigin: portal,
      workspaceOrigin: trace,
      workspaceKey: 'staff-test-workspace-key',
      verifyStaff: async (token) => token === 'staff-token',
    },
  )
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    await rm(directory, { recursive: true, force: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/staff/pilots'
  const staffPost = (suffix, input, token = 'staff-token', origin = portal) =>
    fetch(endpoint + suffix, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(input),
    })
  return { endpoint, store, staffPost, submit: (...args) => staffPost('', ...args) }
}

test('staff pilot creation enforces the portal origin, access token, and required fields', async (t) => {
  const { endpoint, store, submit } = await setup(t)
  const preflight = await fetch(endpoint, {
    method: 'OPTIONS',
    headers: {
      Origin: portal,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), portal)
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Authorization, Content-Type')
  const foreign = await submit(customer, 'staff-token', 'https://other.example.test')
  assert.equal(foreign.status, 403)
  assert.equal(foreign.headers.get('Access-Control-Allow-Origin'), null)
  assert.equal((await submit(customer, '')).status, 401)
  assert.equal((await submit(customer, 'customer-token')).status, 403)
  assert.equal((await submit({ ...customer, credits: 2 })).status, 400)
  assert.equal((await submit({ ...customer, ownerEmail: 'missing-domain' })).status, 400)
  assert.equal((await submit({ ...customer, companyName: '' })).status, 400)
  assert.deepEqual(await store.findPilotsByOwner(customer.ownerEmail), [])
})

test('concurrent submissions and retries produce one private workspace and one initial grant', async (t) => {
  const { store, submit } = await setup(t)
  const alternatives = [customer, { companyName: 'north  street painting ', ownerEmail: 'OWNER@example.test', credits: 5 }]
  const responses = await Promise.all(alternatives.map((form) => submit(form)))
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 201])
  const results = await Promise.all(responses.map((response) => response.json()))
  const [{ workspaceUrl }] = results
  assert.match(workspaceUrl, /^https:\/\/trace\.sweetwater\.technology\/pilot\/[a-f0-9-]{36}$/)
  assert.ok(results.every((result) => result.workspaceUrl === workspaceUrl))
  const id = new URL(workspaceUrl).pathname.split('/').pop()
  const credits = alternatives[results.findIndex(({ created }) => created)].credits
  const record = await store.read(id)
  assert.equal(record.pilot.owner.email, customer.ownerEmail)
  assert.equal(record.pilot.credits, credits)
  assert.equal(record.pilot.grants.length, 1)
  assert.equal(record.pilot.grants[0].amount, credits)
  assert.deepEqual(record.pilot.studies, [])

  const retry = await submit({ ...customer, credits: credits === 1 ? 5 : 1 })
  assert.equal(retry.status, 200)
  assert.deepEqual(await retry.json(), { workspaceUrl, created: false })
  assert.deepEqual(await store.read(id), record)
})

test('existing workspaces keep their link and grant and only expired, unclaimed access is refreshed', async (t) => {
  const { store, submit } = await setup(t)
  const id = randomUUID()
  const grantId = randomUUID()
  await provision(store, id, 'North Street Painting', customer.ownerEmail, 1, grantId)
  const legacy = await store.read(id)
  legacy.pilot.owner.expires = 0
  await store.save(legacy, legacy.revision)
  const payload = { ...customer, companyName: ' north STREET painting ', credits: 5 }
  const expected = { workspaceUrl: trace + '/pilot/' + id, created: false }

  const reused = await Promise.all([submit(payload), submit(payload)])
  for (const response of reused) {
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), expected)
  }
  const refreshed = await store.read(id)
  assert.ok(refreshed.pilot.owner.expires > Date.now())
  assert.deepEqual(refreshed.pilot.grants, [{ id: grantId, amount: 1 }])
  assert.equal(refreshed.pilot.credits, 1)
  assert.equal(refreshed.revision, 3)

  refreshed.pilot.owner.uid = randomUUID()
  refreshed.pilot.owner.expires = 0
  await store.save(refreshed, refreshed.revision)
  const claimed = await store.read(id)
  assert.deepEqual(
    await provisionStaffPilot(store, payload, 'rotated-staff-test-key'),
    { id, created: false },
  )
  assert.deepEqual(await store.read(id), claimed)
})

test('explicit staff renewal can only refresh the selected matching workspace without granting credits', async (t) => {
  const { store, submit } = await setup(t)
  const { companyName, ownerEmail } = customer
  const id = randomUUID()
  const grant = randomUUID()
  await provision(store, id, companyName, ownerEmail, 1, grant)
  const expired = await store.read(id)
  expired.pilot.owner.expires = 0
  await store.save(expired, expired.revision)
  const renewal = { renewWorkspaceId: id, companyName, ownerEmail }
  const before = await store.read(id)
  const ids = await store.listIds()
  for (const mismatch of [{ renewWorkspaceId: randomUUID() }, { ownerEmail: 'elsewhere@example.test' }, { companyName: 'Other business' }]) {
    assert.equal((await submit({ ...renewal, ...mismatch })).status, 409)
  }
  assert.equal((await submit({ ...renewal, credits: 5 })).status, 400)
  assert.equal((await submit({ ...renewal, renewWorkspaceId: '' })).status, 400)
  assert.deepEqual(await store.read(id), before)
  assert.deepEqual(await store.listIds(), ids)
  const response = await submit(renewal)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { workspaceUrl: trace + '/pilot/' + id, created: false })
  const reopened = await store.read(id)
  assert.ok(reopened.pilot.owner.expires > Date.now())
  assert.deepEqual(reopened.pilot.grants, [{ id: grant, amount: 1 }])
  assert.equal(reopened.pilot.credits, 1)
  assert.equal((await submit(renewal)).status, 200)
  assert.deepEqual(await store.read(id), reopened)
})

test('Trellis uses an owner-filtered lookup and returns whether an insert won the workspace ID', async () => {
  const id = randomUUID()
  const name = customer.companyName
  const owner = { email: customer.ownerEmail, expires: 0 }
  let hasWorkspace = false
  const store = trellisStore('test-server-key', async (input, init) => {
    const url = new URL(input)
    assert.equal(url.pathname, '/rest/v1/sw_trace_clients')
    if (init.method === 'GET') {
      assert.equal(url.searchParams.get('select'), 'id,name:payload->client->>name')
      assert.equal(url.searchParams.get('payload->pilot->owner->>email'), 'eq.' + owner.email)
      return Response.json(hasWorkspace ? [{ id, name }] : [])
    }
    assert.equal(init.method, 'POST')
    assert.equal(url.searchParams.get('select'), 'id')
    assert.equal(url.searchParams.get('on_conflict'), 'id')
    assert.match(new Headers(init.headers).get('Prefer'), /resolution=ignore-duplicates/)
    const result = hasWorkspace ? [] : [{ id }]
    hasWorkspace = true
    return Response.json(result, { status: 201 })
  })
  const data = {
    client: { id, name, contact: '', reviewer: '' },
    studies: [],
    pilot: { owner, credits: 1, grants: [], studies: [] },
    revision: 1,
  }
  assert.deepEqual(await store.findPilotsByOwner(owner.email), [])
  assert.equal(await store.insert(data), true)
  assert.equal(await store.insert(data), false)
  assert.deepEqual(await store.findPilotsByOwner(owner.email), [{ id, name }])
})

test('row lookup disambiguates identical owners and companies without bypassing verification', async (t) => {
  const { staffPost, store } = await setup(t)
  const { companyName, ownerEmail } = customer
  const first = randomUUID()
  const second = randomUUID()
  await provision(store, first, companyName, ownerEmail, 1, randomUUID())
  await provision(store, second, companyName, ownerEmail, 5, randomUUID())
  const lookup = (fields) => staffPost('/lookup', { companyName, ownerEmail, ...fields })

  assert.equal((await lookup({})).status, 409)
  assert.equal((await lookup({ workspaceId: '' })).status, 400)
  assert.equal((await lookup({ workspaceId: randomUUID() })).status, 404)
  assert.equal((await lookup({ workspaceId: first, ownerEmail: 'other@example.test' })).status, 409)
  assert.equal((await lookup({ workspaceId: first, companyName: 'Different company' })).status, 409)
  for (const [workspaceId, credits] of [[first, 1], [second, 5]]) {
    const response = await lookup({ workspaceId, ownerEmail: ownerEmail.toUpperCase() })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { workspaceId, companyName, ownerEmail, credits })
  }
})

test('staff can look up and grant ten credits to an existing workspace exactly once', async (t) => {
  const { staffPost, store, submit } = await setup(t)
  const creation = await (await submit(customer)).json()
  const workspaceId = new URL(creation.workspaceUrl).pathname.split('/').pop()
  const before = await store.read(workspaceId)
  const lookup = { companyName: ' NORTH  street painting ', ownerEmail: 'OWNER@example.test' }
  assert.equal((await staffPost('/lookup', lookup, 'customer-token')).status, 403)
  assert.equal((await staffPost('/lookup', { ...lookup, companyName: 'Another company' })).status, 404)
  const matched = await staffPost('/lookup', lookup)
  assert.equal(matched.status, 200)
  const summary = { workspaceId, companyName: customer.companyName, ownerEmail: customer.ownerEmail, credits: 1 }
  assert.deepEqual(await matched.json(), summary)
  assert.deepEqual(await store.read(workspaceId), before)

  const grant = { workspaceId, ownerEmail: customer.ownerEmail, credits: 10, grantId: randomUUID() }
  assert.equal((await staffPost('/credits', grant, 'staff-token', 'https://other.example.test')).status, 403)
  assert.equal((await staffPost('/credits', grant, 'customer-token')).status, 403)
  assert.equal((await staffPost('/credits', { ...grant, ownerEmail: 'other@example.test' })).status, 409)
  assert.equal((await staffPost('/credits', { ...grant, credits: 11 })).status, 400)
  assert.equal((await staffPost('/credits', { ...grant, workspaceId: randomUUID() })).status, 404)
  assert.deepEqual(await store.read(workspaceId), before)

  const responses = await Promise.all([staffPost('/credits', grant), staffPost('/credits', grant)])
  assert.ok(responses.every(response => response.status === 200))
  const receipts = await Promise.all(responses.map(response => response.json()))
  assert.deepEqual(receipts.map(receipt => receipt.added).sort(), [false, true])
  assert.deepEqual(receipts[0], { ...summary, credits: 11, added: receipts[0].added })
  assert.deepEqual(receipts[1], { ...summary, credits: 11, added: receipts[1].added })
  assert.equal((await staffPost('/credits', { ...grant, credits: 5 })).status, 400)
  const after = await store.read(workspaceId)
  assert.equal(after.revision, before.revision + 1)
  assert.deepEqual(after.pilot.grants, [...before.pilot.grants, { id: grant.grantId, amount: 10 }])
  assert.deepEqual(after.pilot.owner, before.pilot.owner)
  assert.deepEqual(after.pilot.studies, before.pilot.studies)
  assert.equal(after.pilot.credits, 11)
  assert.deepEqual(await store.findPilotsByOwner(customer.ownerEmail), [{ id: workspaceId, name: customer.companyName }])
})

test('staff overview pages expose status and credits while leaving private pilot data in Trace', async (t) => {
  const { endpoint, store } = await setup(t)
  const expected = ['workflow-started', 'signed-in', 'invited', 'invited', 'invited', 'invite-expired']
  const now = Date.now()
  for (const [index, status] of expected.entries()) {
    const workspaceId = randomUUID()
    await provision(store, workspaceId, 'Overview fixture ' + index, 'owner' + index + '@example.test', 5, randomUUID())
    const row = await store.read(workspaceId)
    row.pilot.owner.expires = status === 'invite-expired' ? now - 1 : now + 60000 - index
    if (status === 'signed-in' || status === 'workflow-started') row.pilot.owner.uid = randomUUID()
    if (status === 'workflow-started') {
      row.pilot.studies.push({ id: randomUUID(), name: 'Private workflow', start: 'Private details' })
      row.pilot.credits = 4
    }
    await store.save(row, row.revision)
  }

  const url = endpoint + '/overview'
  const headers = { Origin: portal, Authorization: 'Bearer staff-token' }
  assert.equal((await fetch(url, { headers: { Origin: portal } })).status, 401)
  assert.equal((await fetch(url, { headers: { ...headers, Authorization: 'Bearer customer-token' } })).status, 403)
  assert.equal((await fetch(url, { headers: { ...headers, Origin: 'https://other.example.test' } })).status, 403)
  assert.equal((await fetch(url + '?page=-1', { headers })).status, 400)
  const preflight = await fetch(url, { method: 'OPTIONS', headers: { Origin: portal } })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'GET')

  const first = await fetch(url, { headers })
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('Cache-Control'), 'no-store')
  const page = await first.json()
  assert.equal(page.hasMore, true)
  assert.deepEqual(page.pilots.map(row => row.status), expected.slice(0, 5))
  assert.deepEqual(page.pilots.map(row => row.credits), [4, 5, 5, 5, 5])
  assert.deepEqual(Object.keys(page.pilots[0]).sort(), ['companyName', 'credits', 'status', 'workspaceId'])
  const last = await (await fetch(url + '?page=1', { headers })).json()
  assert.equal(last.hasMore, false)
  assert.deepEqual(last.pilots.map(row => row.status), ['invite-expired'])
  assert.equal((await store.read(page.pilots[0].workspaceId)).revision, 2)
})

test('Trellis overview selects and pages only the required pilot metadata', async () => {
  const id = randomUUID()
  const store = trellisStore('test-server-key', async (input) => {
    const url = new URL(input)
    assert.equal(url.pathname, '/rest/v1/sw_trace_clients')
    assert.equal(url.searchParams.get('select'), 'id,name:payload->client->>name,credits:payload->pilot->credits,ownerId:payload->pilot->owner->>uid,expires:payload->pilot->owner->expires,firstStudy:payload->pilot->studies->0->>id')
    assert.equal(url.searchParams.get('payload->pilot->owner->>email'), 'not.is.null')
    assert.equal(url.searchParams.get('order'), 'payload->pilot->owner->expires.desc,id.asc')
    assert.equal(url.searchParams.get('offset'), '5')
    assert.equal(url.searchParams.get('limit'), '6')
    return Response.json([{ id, name: 'Fixture', credits: 0, ownerId: randomUUID(), expires: 1, firstStudy: randomUUID() }])
  })
  assert.deepEqual(await store.listPilotOverview(5, 6), [{ workspaceId: id, companyName: 'Fixture', credits: 0, status: 'workflow-started' }])
})
