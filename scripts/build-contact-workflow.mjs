import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import { checklistLookup, checklistDelivery, checklistResult } from '../n8n/contact/checklist.mjs';

const capturePath = 'n8n/contact/website-contact.json';
const alertsPath = 'n8n/contact/lead-alerts.json';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, workflow) => writeFileSync(path, JSON.stringify(workflow, null, 2) + '\n');
// Keep node identities stable when regenerating the exports for an in-place import.
const previous = existsSync(capturePath) ? read(capturePath).nodes : [];
const prior = name => previous.find(node => node.name === name);
const core=readFileSync('n8n/contact/core.mjs','utf8').replaceAll('\r\n', '\n').replaceAll('export function','function');
const nodes=[],connections={};
function add(name,type,parameters,version=2,extra={}) {nodes.push({id:prior(name)?.id ?? randomUUID(),name,type:'n8n-nodes-base.'+type,typeVersion:version,position:[nodes.length*230,240],parameters,...extra});}
const code=(name,js)=>add(name,'code',{jsCode:core+'\n'+js});
const link=(from,to,index=0)=>{const c=connections[from]??={main:[]};c.main[index]??=[];c.main[index].push({node:to,type:'main',index:0});};
const proceedIf = node => ({
  conditions: {
    options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
    conditions: [{
      id: node?.parameters.conditions.conditions[0].id ?? randomUUID(),
      leftValue: '={{ $json.proceed === true }}', rightValue: '',
      operator: { type: 'boolean', operation: 'true', singleValue: true },
    }],
    combinator: 'and',
  },
  options: {},
});
const condition = name => add(name, 'if', proceedIf(prior(name)), 2.2);
const fail="const fail=(statusCode,message)=>[{json:{proceed:false,statusCode,body:{accepted:false,message}}}];\n";
add('Sweetwater Inquiry Webhook','webhook',{httpMethod:'POST',path:'4a7ce38b-f497-424f-9936-f636f5b68514',responseMode:'responseNode',options:{allowedOrigins:'https://sweetwater.technology'}},2.1);
code('Validate Inquiry',fail+`const req=$input.first().json;
if(req.headers?.origin!=='https://sweetwater.technology')return fail(403,'Request not allowed.');
try {const payload=normalizeContact(req.body); const token=req.body.turnstileToken;if(typeof token!=='string'||!token||token.length>2048)return fail(400,'Please complete the security check.');return [{json:{proceed:true,payload,token}}];}catch{return fail(400,'Please check your message and contact details.');}`);
condition('Valid inquiry?');
add('Verify contact security','httpRequest',{method:'POST',url:'https://challenges.cloudflare.com/turnstile/v0/siteverify',authentication:'genericCredentialType',genericAuthType:'httpCustomAuth',sendBody:true,contentType:'form-urlencoded',bodyParameters:{parameters:[{name:'response',value:'={{ $json.token }}'}]},options:{timeout:10000,response:{response:{fullResponse:true,neverError:true,responseFormat:'json'}}}},4.2,{credentials:{httpCustomAuth:{id:'jXKnf5PVhxWp9AwE',name:'Sweetwater Booking Turnstile'}},onError:'continueRegularOutput'});
code('Check contact security',fail+`if(!humanVerified($input.first().json))return fail(400,'Please retry the security check.');return [{json:{proceed:true,p_payload:$('Validate Inquiry').first().json.payload}}];`);
condition('Contact verified?');
add('Save Inquiry','httpRequest',{method:'POST',url:'https://horvjqqifgrzxesuxtfm.supabase.co/rest/v1/rpc/capture_sweetwater_inquiry',authentication:'predefinedCredentialType',nodeCredentialType:'supabaseApi',sendBody:true,specifyBody:'json',jsonBody:'={{ {p_payload:$json.p_payload} }}',options:{timeout:10000,response:{response:{fullResponse:true,neverError:true,responseFormat:'json'}}}},4.2,{credentials:{supabaseApi:{id:'IkIpi5m4OmJ9DvBS',name:'Sproutify Trellis'}},onError:'continueRegularOutput'});
code('Check saved inquiry',`return [{json:savedResponse($input.first().json,$('Validate Inquiry').first().json.payload)}];`);
add('Confirm Saved Inquiry','respondToWebhook',{respondWith:'json',responseBody:'={{ $json.body }}',options:{responseCode:'={{ $json.statusCode }}',responseHeaders:{entries:[{name:'Cache-Control',value:'no-store'},{name:'Access-Control-Allow-Origin',value:'https://sweetwater.technology'}]}}},1.4);
const chain=['Sweetwater Inquiry Webhook','Validate Inquiry','Valid inquiry?','Verify contact security','Check contact security','Contact verified?','Save Inquiry','Check saved inquiry','Confirm Saved Inquiry'];
chain.slice(0,-1).forEach((name,i)=>link(name,chain[i+1]));
link('Valid inquiry?','Confirm Saved Inquiry',1);link('Contact verified?','Confirm Saved Inquiry',1);
write(capturePath, {name:'Sweetwater Website Contact Capture',active:false,nodes,connections,settings:{executionOrder:'v1',saveDataSuccessExecution:'none',saveDataErrorExecution:'none',saveManualExecutions:false,executionTimeout:45}});

// The exported alert worker owns the schedule, claim, internal email and finish
// nodes. Generate just the checklist branch between the provider result and finish.
const alerts = read(alertsPath);
const find = name => alerts.nodes.find(node => node.name === name);
const claim = find('Claim Notification');
const resend = find('Email Clint');
const finish = find('Save Notification Result');
finish.position = [2880, 0];

function workerNode(name, type, version, position, parameters, extra = {}) {
  const node = find(name) ?? { id: randomUUID(), name };
  if (!node.type) alerts.nodes.push(node);
  Object.assign(node, { type: 'n8n-nodes-base.' + type, typeVersion: version, position, parameters, ...extra });
}
function workerCode(name, position, fn, args) {
  const jsCode = `${fn}\nreturn [{ json: ${fn.name}(${args}) }];`.replaceAll('\r\n', '\n');
  workerNode(name, 'code', 2, position, { jsCode });
}
function route(from, ...destinations) {
  alerts.connections[from] = { main: destinations.map(node => [{ node, type: 'main', index: 0 }]) };
}

const inquiry = "$('Claim Notification').first().json";
const result = "$('Record Provider Result').first().json";
workerCode('Route checklist delivery', [1200, 0], checklistLookup, `${inquiry}, $input.first().json`);
workerNode('Checklist request?', 'if', 2.2, [1440, 0], proceedIf(find('Checklist request?')));
// Email is the profile identity. Only query opaque IDs, never an address in a URL.
workerNode('Recent checklist requests', 'httpRequest', claim.typeVersion, [1680, -240], {
  method: 'GET', url: new URL('../sweetwater_inquiries', claim.parameters.url).href,
  authentication: claim.parameters.authentication, nodeCredentialType: claim.parameters.nodeCredentialType,
  sendQuery: true,
  queryParameters: { parameters: [
    { name: 'select', value: 'id' },
    { name: 'profile_id', value: '={{ "eq." + $json.profileId }}' },
    { name: 'source', value: '={{ "eq." + $json.source }}' },
    { name: 'intent', value: 'eq.website-contact' },
    { name: 'is_test', value: 'eq.false' },
    { name: 'consent->>checklistUpdates', value: 'not.is.null' },
    { name: 'created_at', value: '={{ "gt." + $json.since }}' },
    { name: 'order', value: 'created_at.asc,id.asc' },
    { name: 'limit', value: '2' },
  ] },
  options: { timeout: 10000, response: { response: { fullResponse: true, neverError: true, responseFormat: 'json' } } },
}, { credentials: claim.credentials, onError: 'continueRegularOutput' });
workerCode('Prepare checklist email', [1920, -240], checklistDelivery, `$input.first().json, ${inquiry}, ${result}`);
workerNode('Send checklist?', 'if', 2.2, [2160, -240], proceedIf(find('Send checklist?')));
workerNode('Email checklist', 'httpRequest', resend.typeVersion, [2400, -480], {
  ...resend.parameters,
  headerParameters: { parameters: [{ name: 'Idempotency-Key', value: '={{ "sweetwater-checklist/" + $json.requestId }}' }] },
}, { credentials: resend.credentials, onError: 'continueRegularOutput' });
workerCode('Check checklist delivery', [2640, -480], checklistResult, `$input.first().json, ${result}`);

route('Record Provider Result', 'Route checklist delivery');
route('Route checklist delivery', 'Checklist request?');
route('Checklist request?', 'Recent checklist requests', finish.name);
route('Recent checklist requests', 'Prepare checklist email');
route('Prepare checklist email', 'Send checklist?');
route('Send checklist?', 'Email checklist', finish.name);
route('Email checklist', 'Check checklist delivery');
route('Check checklist delivery', finish.name);
write(alertsPath, alerts);
