import {test} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {normalizeContact,humanVerified,savedResponse} from '../n8n/contact/core.mjs';
const body={requestId:'516363f4-eec4-4e88-9342-6b66d4f78587',event:'intro_contact_request',intent:'website-contact',source:'homepage-contact',contact:{name:'Test Person',email:'test@example.invalid',phone:''},context:{business:'',summary:'Fictional quote follow-up'},consent:{marketing:false},website:''};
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
  const workflow = JSON.parse(readFileSync(new URL('../n8n/contact/website-contact.json', import.meta.url), 'utf8'));
  const run = (name, input, getNode) => {
    const node = workflow.nodes.find(item => item.name === name);
    return Function('$input', '$', node.parameters.jsCode)({ first: () => ({ json: input }) }, getNode)[0].json;
  };
  const lab = {
    requestId: body.requestId, event: body.event, intent: 'ai-lab-interest',
    contact: { name: 'Fictional', email: 'fictional@example.invalid' },
    context: { business: 'Example Business', businessType: 'Home services', utm: { utm_source: 'review', utm_medium: 'social', utm_campaign: 'january', utm_content: 'founder', extra: 'ignored' } },
    consent: { aiLabUpdates: true }, turnstileToken: 'test-token',
  };
  const validate = input => run('Validate Inquiry', { headers: { origin: 'https://sweetwater.technology' }, body: input });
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
