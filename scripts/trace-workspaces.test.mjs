import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addTraceCredits, createTraceWorkspace, findTraceWorkspace, renewTraceInvitation, tracePilotOverview } from '../src/portal/trace-workspaces.ts';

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

test('renewing an invitation is restricted to the selected workspace and sends no credit grant', async t => {
  const { companyName, ownerEmail } = input;
  const workspaceId = workspaceUrl.split('/').pop();
  const target = { companyName, workspaceId, credits: 0, status: 'invite-expired' };
  let result = { workspaceUrl, created: false };
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://trace.sweetwater.technology/api/staff/pilots');
    assert.deepEqual(JSON.parse(request.body), { renewWorkspaceId: workspaceId, companyName, ownerEmail });
    return Response.json(result);
  });
  assert.deepEqual(await renewTraceInvitation(target, ownerEmail, 'staff-session'), result);
  result = { workspaceUrl, created: true };
  await assert.rejects(renewTraceInvitation(target, ownerEmail, 'staff-session'), /could not confirm the invitation/);
  result = { workspaceUrl: workspaceUrl.replace('2ad01', '2ad02'), created: false };
  await assert.rejects(renewTraceInvitation(target, ownerEmail, 'staff-session'), /could not confirm the invitation/);
});

test('an unrelated owner or another workspace with the same company name cannot receive a selected top-up', async t => {
  const { companyName, ownerEmail } = input;
  const workspaceId = workspaceUrl.split('/').pop();
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    requests.push(JSON.parse(request.body));
    return Response.json({ workspaceId, companyName, ownerEmail, credits: 0 });
  });
  await assert.rejects(findTraceWorkspace({ companyName, ownerEmail }, 'staff-session', workspaceId.replace('2ad01', '2ad02')), /selected workspace/);
  await assert.rejects(findTraceWorkspace({ companyName, ownerEmail: 'other@example.test' }, 'staff-session', workspaceId), /selected workspace/);
  const matched = await findTraceWorkspace({ companyName, ownerEmail: ownerEmail.toUpperCase() }, 'staff-session', workspaceId);
  assert.equal(matched.ownerEmail, ownerEmail);
  assert.deepEqual(requests.at(-1), { companyName, ownerEmail: ownerEmail.toUpperCase(), workspaceId });
});

test('staff can confirm the destination, add credits, and recognise a replay receipt', async t => {
  const { companyName, ownerEmail } = input;
  const workspaceId = workspaceUrl.split('/').pop();
  const grant = { workspaceId, ownerEmail, credits: 10, grantId: '55ed81e2-a239-4441-b12e-e974784959df' };
  const summary = { workspaceId, ownerEmail, companyName, credits: 1 };
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer staff-session');
    if (url.endsWith('/lookup')) {
      assert.deepEqual(JSON.parse(request.body), { companyName, ownerEmail });
      return Response.json(summary);
    }
    assert.ok(url.endsWith('/credits'));
    assert.deepEqual(JSON.parse(request.body), grant);
    return Response.json({ ...summary, credits: 11, added: calls++ === 0 });
  });
  assert.deepEqual(await findTraceWorkspace({ companyName, ownerEmail }, 'staff-session'), summary);
  assert.deepEqual(await addTraceCredits(grant, 'staff-session'), { ...summary, credits: 11, added: true });
  assert.deepEqual(await addTraceCredits(grant, 'staff-session'), { ...summary, credits: 11, added: false });
});

test('the dashboard fetches a read-only Trace overview and rejects invalid statuses', async t => {
  const workspaceId = workspaceUrl.split('/').pop();
  const pilot = { workspaceId, companyName: input.companyName, credits: 0, status: 'workflow-started' };
  let status = pilot.status;
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://trace.sweetwater.technology/api/staff/pilots/overview?page=0');
    assert.equal(request.method, 'GET');
    assert.equal(request.headers.Authorization, 'Bearer staff-session');
    assert.equal(request.body, undefined);
    return Response.json({ pilots: [{ ...pilot, status }], hasMore: false });
  });
  assert.deepEqual(await tracePilotOverview(0, 'staff-session'), { pilots: [pilot], hasMore: false });
  status = 'unsupported';
  await assert.rejects(tracePilotOverview(0, 'staff-session'), /Trace pilots could not be loaded/);
});
