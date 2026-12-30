import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {normalizeContact,humanVerified,savedResponse} from '../n8n/contact/core.mjs';
const body={requestId:'516363f4-eec4-4e88-9342-6b66d4f78587',event:'intro_contact_request',intent:'website-contact',source:'homepage-contact',contact:{name:'Test Person',email:'test@example.invalid',phone:''},context:{business:'',summary:'Fictional quote follow-up'},consent:{marketing:false},website:''};
const workflow = JSON.parse(readFileSync(new URL('../n8n/contact/website-contact.json', import.meta.url), 'utf8'));
const alerts = JSON.parse(readFileSync(new URL('../n8n/contact/lead-alerts.json', import.meta.url), 'utf8'));
const runCode = (graph, name, input, getNode) => {
  const node = graph.nodes.find(item => item.name === name);
  return Function('$input', '$', node.parameters.jsCode)({ first: () => ({ json: input }) }, getNode)[0].json;
};
const run = (name, input, getNode) => runCode(workflow, name, input, getNode);
const validate = input => run('Validate Inquiry', { headers: { origin: 'https://sweetwater.technology' }, body: input });
test('contact supports optional business and either contact method without marketing enrollment',()=>{
 const p=normalizeContact(body); assert.equal(p.context.business,'');assert.equal(p.contactMethod,'email'); assert.equal(p.intent,'website-contact');assert.equal(p.consent.marketing,false);
 const phone=normalizeContact({...body,contact:{name:'Test',email:'',phone:'2025550101'}});assert.equal(phone.contactMethod,'callback');
 assert.deepEqual(normalizeContact({...body,turnstileToken:'new-token'}),p,'security tokens must not change durable retry payload');
});
test('contact rejects malformed, oversized, bot and altered-purpose requests',()=>{
 for(const change of [{website:'spam'},{requestId:'bad'},{intent:'ai-help'},{consent:{marketing:true}},{context:{summary:''}},{context:{summary:'a'.repeat(1001)}},{contact:{name:'Test',email:'bad'}},{contact:{name:'Test'}},{contact:{name:'a'.repeat(101),email:'test@example.invalid'}}])assert.throws(()=>normalizeContact({...body,...change}));
});
test('contact checks Turnstile action and host and fails closed on uncertain storage',()=>{
 const ok={statusCode:200,body:{success:true,hostname:'sweetwater.technology',action:'sweetwater-contact'}};assert.equal(humanVerified(ok),true);
 for(const b of [{success:false},{hostname:'localhost'},{action:'sweetwater-booking'}])assert.equal(humanVerified({...ok,body:{...ok.body,...b}}),false);
 const p=normalizeContact(body);assert.equal(savedResponse({statusCode:200,body:{accepted:true,requestId:p.requestId}},p).body.accepted,true);
 for(const r of [{},{statusCode:500},{statusCode:200,body:{accepted:true,requestId:'other'}}])assert.equal(savedResponse(r,p).body.accepted,false);
});

test('Lab interest uses the contact workflow and confirms only a verified save', () => {
  const lab = {
    requestId: body.requestId, event: body.event, intent: 'ai-lab-interest',
    contact: { name: 'Fictional', email: 'fictional@example.invalid' },
    context: { business: 'Example Business', businessType: 'Home services', utm: { utm_source: 'review', utm_medium: 'social', utm_campaign: 'january', utm_content: 'founder', extra: 'ignored' } },
    consent: { aiLabUpdates: true }, turnstileToken: 'test-token',
  };
  const validated = validate(lab);
  assert.equal(validated.proceed, true);
  const getValidated = () => ({ first: () => ({ json: validated }) });
  assert.equal(workflow.connections['Contact verified?'].main[1][0].node, 'Confirm Saved Inquiry');
  assert.equal(workflow.connections['Contact verified?'].main[0][0].node, 'Save Inquiry');
  const rejected = run('Check contact security', { statusCode: 200, body: { success: false } }, getValidated);
  assert.deepEqual([rejected.proceed, rejected.statusCode], [false, 400]);
  const verified = run('Check contact security', { statusCode: 200, body: { success: true, hostname: 'sweetwater.technology', action: 'sweetwater-contact' } }, getValidated);
  assert.equal(verified.proceed, true);
  const record = verified.p_payload;
  assert.equal(record.source, 'website:/ai-lab-january-2027');
  assert.deepEqual(record.consent, { marketing: false, aiLabUpdates: true });
  assert.equal(validate({ ...lab, consent: { aiLabUpdates: false } }).payload.consent.aiLabUpdates, false);
  assert.deepEqual(record.context.utm, { utm_source: 'review', utm_medium: 'social', utm_campaign: 'january', utm_content: 'founder' });
  assert.equal(record.contact.phone, null);
  assert.equal('turnstileToken' in record, false);
  assert.equal(validate({ ...lab, context: { utm: { utm_campaign: 'x'.repeat(101) } } }).statusCode, 400);
  assert.equal(validate({ ...lab, context: { businessType: 'Unknown' } }).statusCode, 400);
  assert.equal(run('Check saved inquiry', { statusCode: 503 }, getValidated).body.accepted, false);
  assert.equal(run('Check saved inquiry', { statusCode: 200, body: { accepted: true, requestId: record.requestId } }, getValidated).body.accepted, true);
});

const checklist = {
  requestId: body.requestId, event: body.event, intent: 'readiness-checklist', turnstileToken: 'test-token',
  contact: { name: ' Fictional ', email: 'Reader@Example.invalid' },
  context: { business: 'Company', utm: { utm_medium: ' social ', extra: 'ignore' }, src: ' campaign ', score: 18 },
  consent: { checklistUpdates: false },
};
const source = 'website:/resources/2027-readiness-checklist';

test('the checklist reaches storage only through the shared Turnstile verification path', () => {
  const next = (node, branch = 0) => workflow.connections[node].main[branch].map(link => link.node);
  const verify = workflow.nodes.find(node => node.name === 'Verify contact security');
  assert.deepEqual(next('Valid inquiry?'), [verify.name]);
  assert.equal(verify.parameters.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.equal(verify.parameters.method, 'POST');
  assert.ok(verify.credentials.httpCustomAuth);
  assert.deepEqual(verify.parameters.bodyParameters.parameters, [{ name: 'response', value: '={{ $json.token }}' }]);
  assert.deepEqual(next(verify.name), ['Check contact security']);
  assert.deepEqual(next('Check contact security'), ['Contact verified?']);
  assert.deepEqual(next('Contact verified?'), ['Save Inquiry']);
  assert.deepEqual(next('Contact verified?', 1), ['Confirm Saved Inquiry']);
  const validated = validate(checklist);
  assert.equal(validated.token, checklist.turnstileToken);
  const check = response => run('Check contact security', response, () => ({ first: () => ({ json: validated }) }));
  const verified = { success: true, hostname: 'sweetwater.technology', action: 'sweetwater-contact' };
  for (const response of [
    {}, { statusCode: 503, body: verified },
    { statusCode: 200, body: { ...verified, success: false, 'error-codes': ['timeout-or-duplicate'] } },
    { statusCode: 200, body: { ...verified, hostname: 'example.invalid' } },
    { statusCode: 200, body: { ...verified, action: 'sweetwater-booking' } },
  ]) {
    const rejected = check(response);
    assert.equal(rejected.proceed, false);
    assert.equal('p_payload' in rejected, false);
  }
  const accepted = check({ statusCode: 200, body: verified });
  assert.equal(accepted.proceed, true);
  assert.equal(accepted.p_payload.source, source);
  assert.equal('turnstileToken' in accepted.p_payload, false);
});

test('checklist requests save campaign attribution and independent consent without answers or tokens', () => {
  const { payload } = validate(checklist);
  assert.deepEqual(payload, normalizeContact({ ...checklist, turnstileToken: 'replacement' }));
  assert.equal(payload.intent, 'website-contact');
  assert.equal(payload.source, source);
  assert.deepEqual(payload.contact, { name: 'Fictional', email: 'reader@example.invalid', phone: null });
  assert.deepEqual(payload.context, {
    summary: '2027 Small Business Readiness Checklist', business: 'Company', src: 'campaign', utm: { utm_medium: 'social' },
  });
  assert.deepEqual(payload.consent, { marketing: false, checklistUpdates: false });
  const optedIn = validate({ ...checklist, context: {}, consent: { marketing: true, checklistUpdates: true } }).payload;
  assert.deepEqual(optedIn.consent, { marketing: false, checklistUpdates: true });
  assert.equal('src' in optedIn.context, false);
  assert.equal(optedIn.context.business, '');
  for (const change of [
    { contact: { name: ' ' } }, { contact: { name: 'Visitor', email: 'a,b@example.invalid' } },
    { consent: { checklistUpdates: 'false' } }, { consent: {} }, { turnstileToken: '' },
    { context: { src: 's'.repeat(101) } }, { context: { utm: { utm_source: 5 } } },
  ]) assert.equal(validate({ ...checklist, ...change }).statusCode, 400);
  assert.equal(run('Check saved inquiry', { statusCode: 200, body: { accepted: true, requestId: 'wrong' } },
    () => ({ first: () => ({ json: { payload } }) })).body.accepted, false);
});

const claimed = {
  ...normalizeContact(checklist), request_id: body.requestId, id: 'inquiry', email: 'reader@example.invalid',
  name: 'Fictional', is_test: false, profile_id: 'profile', created_at: '2026-12-29T14:30:00.000Z',
};
const ok = { statusCode: 200, body: { id: 'provider-id' } };
const accepted = { p_id: claimed.id, p_message_id: ok.body.id, p_error: null };
const recent = { statusCode: 200, body: [{ id: claimed.id }] };
const alertNode = name => alerts.nodes.find(node => node.name === name);

test('checklist follow-ups and newsletter choices stay independent of PDF delivery and general marketing', () => {
  for (const checklistUpdates of [false, true]) {
    for (const newsletter of [false, true]) {
      const input = { ...checklist, consent: { marketing: true, checklistUpdates, newsletter, version: 'spoof' } };
      const validated = validate(input);
      assert.equal(validated.proceed, true);
      const expected = { marketing: false, checklistUpdates, newsletter, version: 'checklist-v2' };
      assert.deepEqual(validated.payload.consent, expected);
      assert.deepEqual(normalizeContact(input).consent, expected);
      const verified = run('Check contact security', {
        statusCode: 200, body: { success: true, hostname: 'sweetwater.technology', action: 'sweetwater-contact' },
      }, () => ({ first: () => ({ json: validated }) }));
      assert.deepEqual(verified.p_payload.consent, expected);
      const delivery = deliver({ row: { ...claimed, consent: verified.p_payload.consent } });
      assert.equal(delivery.calls.length, 2);
      assert.equal(delivery.calls[1].key, 'sweetwater-checklist/' + body.requestId);
    }
  }
});

test('only explicit checklist choices get the new consent version', () => {
  for (const newsletter of [null, 0, 1, 'true', 'false', [], {}]) {
    assert.equal(validate({ ...checklist, consent: { checklistUpdates: false, newsletter } }).statusCode, 400);
  }
  assert.equal(validate({ ...checklist, consent: { newsletter: true } }).statusCode, 400);
  const spoof = { checklistUpdates: true, version: 'checklist-v2' };
  assert.deepEqual(validate({ ...checklist, consent: spoof }).payload.consent, { marketing: false, checklistUpdates: true });
  const consent = { ...spoof, marketing: false, aiLabUpdates: true, newsletter: true };
  assert.deepEqual(normalizeContact({ ...body, consent }).consent, { marketing: false });
  assert.deepEqual(validate({ ...checklist, intent: 'ai-lab-interest', consent }).payload.consent,
    { marketing: false, aiLabUpdates: true });
});

// Walk the generated worker graph with recorded HTTP responses. No provider,
// database or n8n service is contacted.
function deliver({ row = claimed, lookup = recent, internal = ok, visitor = ok } = {}) {
  const outputs = { 'Claim Notification': row };
  const get = name => ({ first: () => ({ json: outputs[name] }) });
  const next = (name, index = 0) => alerts.connections[name].main[index][0].node;
  let input = row;
  let name = next('Claim Notification');
  const calls = [];
  for (let step = 0; step < alerts.nodes.length; step++) {
    const { type, parameters } = alertNode(name);
    if (name === 'Save Notification Result') return { result: input, calls };
    if (type === 'n8n-nodes-base.if') {
      assert.equal(parameters.conditions.conditions[0].leftValue, '={{ $json.proceed === true }}');
      name = next(name, input.proceed === true ? 0 : 1);
      continue;
    }
    if (type === 'n8n-nodes-base.code') input = runCode(alerts, name, input, get);
    else if (name === 'Recent checklist requests') {
      assert.equal(input.profileId, claimed.profile_id);
      assert.equal(input.since, '2026-12-28T14:30:00.000Z');
      input = lookup;
    } else {
      assert.equal(parameters.url, 'https://api.resend.com/emails');
      assert.equal(parameters.jsonBody, '={{ $json.email }}');
      const header = parameters.headerParameters.parameters.find(h => h.name === 'Idempotency-Key');
      const key = Function('$json', 'return ' + header.value.slice(3, -2))(input);
      calls.push({ key, email: input.email });
      input = name === 'Email Clint' ? internal : visitor;
    }
    outputs[name] = input;
    name = next(name);
  }
  assert.fail('Worker did not finish');
}

test('saved checklists send a fixed two-format visitor email independently of the normal alert', () => {
  const { result, calls } = deliver();
  assert.deepEqual(result, accepted);
  assert.equal(calls.length, 2);
  const [clint, { email, key }] = calls;
  assert.deepEqual(clint.email.to, ['boilermanc@gmail.com']);
  assert.equal(clint.key, 'sweetwater-inquiry/' + body.requestId);
  assert.equal(key, 'sweetwater-checklist/' + body.requestId);
  assert.deepEqual(email.to, [claimed.email]);
  assert.equal(email.from, 'Sweetwater Technology <team@sweetwater.technology>');
  assert.equal(email.subject, 'Your 2027 Small Business Readiness Checklist');
  for (const content of [email.text, email.html]) {
    assert.ok(content.includes('https://sweetwater.technology/downloads/2027-readiness-checklist.pdf'));
    assert.ok(content.includes('https://sweetwater.technology/resources/2027-readiness-checklist/#checklist'));
    assert.ok(content.includes('https://sweetwater.technology/book/'));
    assert.ok(content.includes('1295 Smithdale Heights Drive, Cumming, GA 30040'));
    assert.doesNotMatch(content, /Fictional|reader@example|Company|campaign|social/);
  }
  assert.match(email.html, /<a href="https:\/\/sweetwater\.technology\/downloads\/2027-readiness-checklist\.pdf"[^>]*>Download the checklist<\/a>/);
  assert.match(email.html, /<a href="https:\/\/sweetwater\.technology\/resources\/2027-readiness-checklist\/#checklist"[^>]*>Fill it out online<\/a>/);
  assert.match(email.text, /Fill it out online\n[^\n]+\nhttps:\/\/sweetwater\.technology\/resources\/2027-readiness-checklist\/#checklist/);
  assert.doesNotMatch(email.html, /<table\b(?![^>]*role="presentation")/i);
  assert.equal([...email.html.matchAll(/<h1\b/g)].length, 1);
  assert.deepEqual(alertNode('Email checklist').credentials, alertNode('Email Clint').credentials);
});

test('the worker uses stable provider keys on partial failures and keeps the queue retryable', () => {
  for (const failure of [{ statusCode: 429 }, { statusCode: 503 }, { error: 'timeout' }, { statusCode: 200, body: {} }]) {
    for (const failed of [deliver({ internal: failure }), deliver({ visitor: failure })]) {
      assert.equal(failed.result.p_id, claimed.id);
      assert.equal(failed.result.p_message_id, null);
      assert.ok(failed.result.p_error);
      assert.deepEqual(failed.calls, deliver().calls, 'retry must use the same keys and bodies');
    }
  }
});

test('only the first two checklist requests for a profile in 24 hours can send, with lookup errors failing closed', () => {
  const { parameters, credentials } = alertNode('Recent checklist requests');
  assert.deepEqual(credentials, alertNode('Claim Notification').credentials);
  assert.equal(parameters.method, 'GET');
  assert.ok(parameters.url.endsWith('/rest/v1/sweetwater_inquiries'));
  const query = Object.fromEntries(parameters.queryParameters.parameters.map(({ name, value }) => [name, value]));
  assert.equal(query.limit, '2');
  assert.equal(query.order, 'created_at.asc,id.asc');
  assert.match(query.profile_id, /profileId/);
  assert.match(query.created_at, /since/);
  assert.equal(deliver({ lookup: { statusCode: 200, body: [{ id: 'first' }, { id: claimed.id }] } }).calls.length, 2);
  const limited = deliver({ lookup: { statusCode: 206, body: [{ id: 'first' }, { id: 'second' }] } });
  assert.deepEqual(limited.result, accepted);
  assert.equal(limited.calls.length, 1);
  for (const lookup of [{}, { statusCode: 503 }, { statusCode: 200, body: [] }, { statusCode: 200, body: [{ id: 'a' }, { id: 'a' }] }]) {
    const failed = deliver({ lookup });
    assert.equal(failed.calls.length, 1);
    assert.equal(failed.result.p_message_id, null);
  }
});

test('other leads, spoofed contact sources and test records never trigger visitor mail', () => {
  for (const change of [
    { ...normalizeContact(body) }, { ...normalizeContact({ ...body, source }) }, { is_test: true },
    { source: 'website:/ai-lab-january-2027', consent: { aiLabUpdates: true, marketing: false } },
    { intent: 'legacy-card', source: 'card-callback', email: null, contact_method: 'callback' },
  ]) {
    const { calls, result } = deliver({ row: { ...claimed, ...change } });
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].email.to, ['boilermanc@gmail.com']);
    assert.deepEqual(result, accepted);
  }
  for (const intent of ['legacy-card', 'booking']) assert.equal(validate({ ...checklist, intent }).statusCode, 400);
});
