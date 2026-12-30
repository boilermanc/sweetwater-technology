import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkedFollowup, followupOutcome } from '../n8n/contact/checklist-followup.mjs';
import { checklistFollowupEmail } from '../n8n/contact/checklist-followup-email.mjs';

const workflow = JSON.parse(readFileSync(new URL('../n8n/contact/checklist-followups.json', import.meta.url), 'utf8'));
const node = name => workflow.nodes.find(item => item.name === name);
const next = (name, branch = 0) => {
  const links = workflow.connections[name].main[branch];
  assert.equal(links.length, 1, name + ' should have one destination on this branch');
  return links[0].node;
};
const now = Date.parse('2027-01-10T12:00:00Z');
const due = offset => new Date(now + offset).toISOString();
const job = {
  job_id: '87baf1f7-8e8e-46a0-9e41-ce36a4244232', claim_id: '976375ab-b350-43c0-87b1-f83ffc2b1dbf',
  opted_in: true, consent_version: 'checklist-v2', day: 2, due_at: due(0),
  first_name: 'María', email: "o'neill+test@example.invalid",
};
const otherId = 'f7995a3c-19f7-404d-ba83-836ee0f6ed87';

// Exercise the exported Code nodes and expressions with a fixed clock. HTTP nodes
// are inspected as configuration only. All responses come from test cases.
function run(name, input, mode = 'production', results = {}) {
  const items = json => ({ first: () => ({ json }) });
  const code = Function('$execution', '$input', '$', 'Date', node(name).parameters.jsCode);
  return code({ mode }, items(input), key => items(results[key]), class extends Date { static now() { return now; } });
}
function evaluate(expression, input, mode = 'production') {
  assert.ok(expression.startsWith('={{') && expression.endsWith('}}'));
  return Function('$json', '$execution', 'return (' + expression.slice(3, -2) + ')')(input, { mode });
}
const verify = 'Verify opt-in and time';
const build = day => next('Day 2?', day === 2 ? 0 : 1);

test('the export imports inactive, retains no execution data and matches the source modules', () => {
  assert.equal(workflow.active, false);
  const { settings } = workflow;
  assert.equal(settings.saveManualExecutions, false);
  assert.equal(settings.saveExecutionProgress, false);
  assert.equal(settings.saveDataSuccessExecution, 'none');
  assert.equal(settings.saveDataErrorExecution, 'none');
  assert.ok(!workflow.pinData);
  for (const [name, fn] of [[verify, checkedFollowup], ['Read Resend result', followupOutcome],
    [build(2), checklistFollowupEmail], [build(5), checklistFollowupEmail]]) {
    const normalized = source => String(source).replaceAll('\r\n', '\n');
    assert.ok(normalized(node(name).parameters.jsCode).startsWith(normalized(fn)), 'Regenerate ' + name);
  }
});

test('manual runs stop before queue access and cannot render or submit an email', () => {
  const triggers = workflow.nodes.filter(item => item.type.endsWith('Trigger'));
  assert.equal(triggers.length, 1);
  const gate = next(triggers[0].name);
  const claim = next(gate);
  assert.deepEqual(run(gate, {}), [{ json: {} }]);
  assert.equal(new URL(node(claim).parameters.url).pathname, '/rest/v1/rpc/claim_sweetwater_checklist_followup');
  assert.equal(next(claim), verify);
  for (const mode of ['manual', 'test', 'preview', '']) {
    assert.deepEqual(run(gate, {}, mode), []);
    assert.deepEqual(run(verify, job, mode), []);
    for (const day of [2, 5]) {
      assert.deepEqual(run(build(day), { day }, mode), []);
      const send = node(next(build(day)));
      assert.deepEqual(evaluate(send.parameters.jsonBody, { email: { to: [job.email] } }, mode), {});
    }
  }
});

test('only an explicitly opted-in, versioned, due claim can proceed, with a strict 23-hour cutoff', () => {
  assert.deepEqual(run(verify, {}), []);
  const windowMs = 23 * 60 * 60 * 1000;
  for (const offset of [0, -windowMs + 1]) {
    const output = run(verify, { ...job, due_at: due(offset), newsletter: false });
    assert.deepEqual(output, [{ json: {
      jobId: job.job_id, claimId: job.claim_id, day: 2, email: job.email, firstName: job.first_name,
    } }]);
  }
  for (const invalid of [
    { opted_in: false, newsletter: true }, { opted_in: 'true' }, { opted_in: 1 }, { opted_in: null },
    { consent_version: undefined }, { consent_version: 'checklist-v1' }, { day: '2' }, { day: 3 },
    { due_at: 'unknown' }, { due_at: due(1) }, { due_at: due(-windowMs) }, { due_at: due(-windowMs - 1) },
    { email: ' ' }, { email: 'User@example.invalid' }, { job_id: 'bad' }, { claim_id: null },
  ]) assert.throws(() => run(verify, { ...job, ...invalid }), /authorization/);
});

function prepare(row) {
  const verified = run(verify, row)[0].json;
  const split = next(verify);
  const condition = node(split).parameters.conditions.conditions[0];
  assert.equal(condition.operator.operation, 'true');
  const route = next(split, evaluate(condition.leftValue, verified) ? 0 : 1);
  const payload = run(route, verified)[0].json;
  const sender = node(next(route));
  assert.equal(sender.name, 'Send day ' + row.day);
  assert.equal(sender.parameters.url, 'https://api.resend.com/emails');
  assert.equal(sender.parameters.sendHeaders, true);
  assert.equal(sender.parameters.options.response.response.fullResponse, true);
  assert.equal(next(sender.name), 'Read Resend result');
  const header = sender.parameters.headerParameters.parameters.find(item => item.name === 'Idempotency-Key');
  return { key: evaluate(header.value, payload), email: evaluate(sender.parameters.jsonBody, payload) };
}

test('each branch uses the matching template, one scoped opt-out and a retry-stable key per job', () => {
  const hub = new URL(node('Claim due opt-in').parameters.url).origin;
  const stop = hub + '/functions/v1/unsubscribe?scope=sweetwater-technology&email=o%27neill%2Btest%40example.invalid';
  for (const row of [job, { ...job, day: 5, job_id: otherId }]) {
    const { email, key } = prepare(row);
    assert.deepEqual(email, checklistFollowupEmail(row.day, row.first_name, row.email, stop));
    assert.equal(email.headers['List-Unsubscribe'], '<' + stop + '>');
    assert.equal(key, 'sweetwater-checklist-followup/' + row.job_id);
    assert.equal(prepare({ ...row, claim_id: '22222222-2222-4222-8222-222222222222' }).key, key);
    assert.throws(() => run(build(row.day), { day: row.day === 2 ? 5 : 2 }), /Unexpected/);
  }
  assert.throws(() => prepare({ ...job, email: 'a@example.invalid,b@example.invalid' }), /one checklist recipient/);
});

test('only a confirmed provider response records a message ID, with no raw errors or recipient data', () => {
  const verified = run(verify, job)[0].json;
  const result = response => run('Read Resend result', response, 'production', { [verify]: verified })[0].json;
  const ids = { p_job_id: job.job_id, p_claim_id: job.claim_id };
  const accepted = result({ statusCode: 202, body: { id: 'msg_42' } });
  assert.deepEqual(accepted, { ...ids, p_message_id: 'msg_42', p_error: null });
  for (const response of [
    { statusCode: 500, body: { id: 'msg_42', message: job.email } }, { statusCode: 200, body: {} },
    { statusCode: 201, body: { id: job.email } }, { statusCode: '200', body: { id: 'msg_42' } }, { error: job.email },
  ]) {
    const failed = result(response);
    assert.equal(typeof failed.p_error, 'string');
    assert.match(failed.p_error, /Resend did not confirm/);
    assert.ok(!failed.p_error.includes(job.email));
    assert.deepEqual(failed, { ...ids, p_message_id: null, p_error: failed.p_error });
  }
  const finish = node(next('Read Resend result'));
  assert.equal(new URL(finish.parameters.url).pathname, '/rest/v1/rpc/finish_sweetwater_checklist_followup');
  assert.deepEqual(evaluate(finish.parameters.jsonBody, accepted), accepted);
  const confirm = next(finish.name);
  assert.deepEqual(run(confirm, { ok: true }), [{ json: { ok: true } }]);
  for (const response of [{}, { ok: false }, { ok: 'true' }]) assert.throws(() => run(confirm, response), /not recorded/);
});
