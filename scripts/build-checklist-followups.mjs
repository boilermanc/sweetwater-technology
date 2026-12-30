import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { checkedFollowup, followupOutcome } from '../n8n/contact/checklist-followup.mjs';
import { checklistFollowupEmail } from '../n8n/contact/checklist-followup-email.mjs';

// Reuse only n8n's existing account references and request configuration.
const path = 'n8n/contact/checklist-followups.json';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const alerts = read('n8n/contact/lead-alerts.json');
const prior = existsSync(path) ? read(path).nodes : [];
const original = name => alerts.nodes.find(n => n.name === name);
const previous = name => prior.find(n => n.name === name);
const nodes = [], connections = {};
function add(name, type, typeVersion, position, parameters, extra = {}) {
  nodes.push({ id: previous(name)?.id ?? randomUUID(), name,
    type: 'n8n-nodes-base.' + type, typeVersion, position, parameters, ...extra });
  return name;
}
function code(name, position, jsCode) {
  return add(name, 'code', 2, position, { jsCode: jsCode.replaceAll('\r\n', '\n') });
}
function link(from, ...targets) {
  connections[from] = { main: targets.map(node => [{ node, type: 'main', index: 0 }]) };
}

const claimSource = original('Claim Notification');
const provider = original('Email checklist');
const hub = new URL(claimSource.parameters.url).origin;
const unsubscribe = hub + '/functions/v1/unsubscribe?scope=sweetwater-technology&email=';
function rpc(name, x, action, jsonBody) {
  return add(name, 'httpRequest', claimSource.typeVersion, [x, 0], {
    ...claimSource.parameters, url: hub + '/rest/v1/rpc/' + action, jsonBody,
  }, { credentials: claimSource.credentials });
}

const timer = add('Check every minute', 'scheduleTrigger', 1.2, [0, 0], original('Check Pending Alerts').parameters);
// Block editor executions before queue access even when the workflow is published.
const gate = code('Scheduled runs only', [225, 0], "return $execution.mode === 'production' ? [{ json: {} }] : [];");
const claim = rpc('Claim due opt-in', 450, 'claim_sweetwater_checklist_followup', '{}');
const verify = code('Verify opt-in and time', [675, 0],
  checkedFollowup + "\nif ($execution.mode !== 'production') return [];\nreturn checkedFollowup($input.first().json, Date.now());");
const split = 'Day 2?';
const ifParams = structuredClone(original('Send checklist?').parameters);
const condition = ifParams.conditions.conditions[0];
condition.id = previous(split)?.parameters.conditions.conditions[0].id ?? randomUUID();
condition.leftValue = '={{ $json.day === 2 }}';
add(split, 'if', 2.2, [900, 0], ifParams);
function branch(day, y, name) {
  const build = code('Day ' + day + ' - ' + name, [1130, y], [
    String(checklistFollowupEmail),
    "if ($execution.mode !== 'production') return [];",
    'const job = $input.first().json;',
    'if (job.day !== ' + day + ') throw new Error("Unexpected checklist follow-up");',
    "const stop = '" + unsubscribe + "' + encodeURIComponent(job.email).replaceAll(\"'\", '%27');",
    'const email = checklistFollowupEmail(' + day + ', job.firstName, job.email, stop);',
    'return [{ json: { jobId: job.jobId, email } }];',
  ].join('\n'));
  const send = add('Send day ' + day, 'httpRequest', provider.typeVersion, [1370, y], {
    ...provider.parameters,
    jsonBody: '={{ $execution.mode === "production" ? $json.email : {} }}',
    headerParameters: { parameters: [
      { name: 'Idempotency-Key', value: '={{ "sweetwater-checklist-followup/" + $json.jobId }}' },
    ] },
  }, { credentials: provider.credentials, onError: 'continueRegularOutput' });
  link(build, send);
  return { build, send };
}
const two = branch(2, -160, 'Pick one fix');
const five = branch(5, 160, 'Free call invitation');
const outcome = code('Read Resend result', [1600, 0],
  followupOutcome + "\nreturn [{ json: followupOutcome($input.first().json, $('Verify opt-in and time').first().json) }];");
const finish = rpc('Record result', 1825, 'finish_sweetwater_checklist_followup', '={{ $json }}');
const confirm = code('Confirm recorded', [2050, 0],
  "if ($input.first().json.ok !== true) throw new Error('Checklist follow-up result was not recorded');\nreturn [{json: {ok:true}}];");
link(timer, gate);
link(gate, claim);
link(claim, verify);
link(verify, split);
link(split, two.build, five.build);
link(two.send, outcome);
link(five.send, outcome);
link(outcome, finish);
link(finish, confirm);
add('Review before publishing', 'stickyNote', 1, [-40, -320], {
  color: 5, width: 920, height: 250,
  content: '## 2027 readiness checklist · two optional follow-ups\n**Day 2 and day 5.** Only people who explicitly select checklist tips qualify. Newsletter signup alone never qualifies.\n\nTrellis checks the original consent, recipient, timing and opt-outs before each send. Day 5 requires a successful day 2 send. Manual runs stop before Trellis.\n\nKeep execution data retention off. To pause both emails, unpublish this workflow.',
});
const workflow = {
  name: 'Sweetwater Checklist Follow-ups', active: false, nodes, connections,
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none',
    saveManualExecutions: false, saveExecutionProgress: false, executionTimeout: 90, availableInMCP: false },
};
writeFileSync(path, JSON.stringify(workflow, null, 2) + '\n');
