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
  const submit = (input, token = 'staff-token', origin = portal) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(input),
    })
  return { endpoint, store, submit }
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
