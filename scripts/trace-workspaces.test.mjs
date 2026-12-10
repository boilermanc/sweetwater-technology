import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTraceWorkspace } from '../src/portal/trace-workspaces.ts';

const input = { companyName: 'Example Company', ownerEmail: 'owner@example.test', credits: 1 };
const workspaceUrl = 'https://trace.sweetwater.technology/pilot/2ad01f28-3ebd-4202-a97a-135874de1888';

test('staff uses a portal bearer token and gets a private link for both create and repeat', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://trace.sweetwater.technology/api/staff/pilots');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers.Authorization, 'Bearer staff-session');
    assert.equal(request.credentials, 'omit');
    assert.equal(request.redirect, 'error');
    assert.deepEqual(JSON.parse(request.body), input);
    return Response.json({ workspaceUrl, created: calls++ === 0 });
  });
  assert.deepEqual(await createTraceWorkspace(input, 'staff-session'), { workspaceUrl, created: true });
  assert.deepEqual(await createTraceWorkspace(input, 'staff-session'), { workspaceUrl, created: false });
});

test('authorization failures explain what staff must do', async t => {
  let status = 401;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Denied' }, { status }));
  await assert.rejects(createTraceWorkspace(input, 'expired-session'), /Sign in to the Sweetwater portal again/);
  status = 403;
  await assert.rejects(createTraceWorkspace(input, 'nonstaff-session'), /does not have permission/);
});

test('a response outside the canonical Trace pilot route is rejected', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ workspaceUrl: workspaceUrl + '?extra=value', created: true }));
  await assert.rejects(createTraceWorkspace(input, 'staff-session'), /Try again with the same details/);
});
