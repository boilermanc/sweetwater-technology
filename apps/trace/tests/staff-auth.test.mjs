import assert from 'node:assert/strict'
import test from 'node:test'
import { trellisStaffVerifier } from '../server/staff-auth.ts'

const staffToken = 'test-portal-token'
const serviceKey = 'test-service-key'
const staffUser = {
  id: '594d5019-6b7e-4f18-b3de-88a9f75ede93',
  role: 'authenticated',
  email: 'staff@example.test',
  email_confirmed_at: '2026-10-15T00:00:00Z',
}

function fakeTrellis({ authStatus = 200, user = staffUser, access = true, accessStatus = 200 } = {}) {
  const calls = []
  const verifyStaff = trellisStaffVerifier(serviceKey, async (url, init) => {
    const path = new URL(url).pathname
    const headers = new Headers(init.headers)
    calls.push(path)
    assert.equal(headers.get('apikey'), serviceKey)
    assert.equal(headers.get('authorization'), 'Bearer ' + staffToken)
    assert.equal(init.redirect, 'error')

    if (path === '/auth/v1/user') {
      return Response.json(authStatus === 200 ? user : { code: 'bad_jwt', msg: 'Invalid token' }, { status: authStatus })
    }
    assert.equal(path, '/rest/v1/rpc/sw_signalscout_can_access')
    assert.equal(init.method, 'POST')
    return Response.json(access, { status: accessStatus })
  })
  return { verify: () => verifyStaff(staffToken), calls }
}

test('verifies the Portal identity and applies staff policy under its user token', async () => {
  const { verify, calls } = fakeTrellis()
  assert.equal(await verify(), true)
  assert.deepEqual(calls, ['/auth/v1/user', '/rest/v1/rpc/sw_signalscout_can_access'])
})

test('rejects invalid tokens, unconfirmed identities, and client accounts before reading staff access', async () => {
  for (const options of [
    { authStatus: 401 },
    { user: { ...staffUser, email_confirmed_at: undefined } },
    { user: { ...staffUser, role: 'sw_portal_client' } },
  ]) {
    const { verify, calls } = fakeTrellis(options)
    assert.equal(await verify(), false)
    assert.deepEqual(calls, ['/auth/v1/user'])
  }
})

test('rejects revoked membership or unmet assurance and fails closed on a Trellis outage', async () => {
  const denied = fakeTrellis({ access: false })
  assert.equal(await denied.verify(), false)
  const outage = fakeTrellis({ access: { code: 'XX000', message: 'Test outage' }, accessStatus: 500 })
  await assert.rejects(outage.verify, { status: 503 })
})
