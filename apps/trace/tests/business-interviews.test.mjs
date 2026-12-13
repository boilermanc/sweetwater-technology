import assert from 'node:assert/strict'
import test from 'node:test'
import { changeInterview, generateInterview } from '../server/interview.ts'

// Fictional businesses and scripted provider replies exercise the adapter and interview state.
// The fixtures supply the judgments. They do not measure how a live model makes them.
const company = (business, type, location, employees, roles, services) => ({ business, type, location, employees, roles, services })
const job = (name, start, end) => ({ name, start, end })
const task = (verb, details) => ({ verb, details })

const cases = [
  {
    profile: company('Copper Bend', 'Plumbing', 'Tulsa', '6', 'Dispatcher, plumber', 'Leak repairs'),
    workflow: job('Assign a leak call', 'Repair request arrives', 'Plumber assigned'),
    opening: 'How did you pick the plumber for the last leak call?',
    answer: 'I check the duty roster and confirm the plumber has the right fittings before assigning the call.',
    replace: 'Which fittings are checked before the plumber leaves?',
    followUp: 'How long does assigning a call take on a normal day?', timing: 'About four minutes per call, eight calls a day.',
    action: 'Assign an available plumber with the right fittings.',
    agent: task('look up', 'the on-duty plumber if the roster is accessible.'),
    person: task('confirm', 'the plumber has the required fittings before assignment.'),
    why: 'The roster lists availability, but someone must verify the van stock.',
  },
  {
    profile: company('Ochre & Co', 'Painting', 'Madison', '12', 'Crew lead, painter', 'Exterior painting'),
    workflow: job('Approve surface preparation', 'Sanding ends', 'Surface cleared for primer'),
    opening: 'What did the crew lead inspect after sanding?',
    answer: 'The crew lead feels the trim for rough patches before approving primer.',
    followUp: 'How often is trim checked?', timing: 'Once per window, usually two minutes.',
    action: 'Feel the trim for rough patches before approving primer.',
    person: task('inspect', 'the sanded trim by touch.'), why: 'Surface texture needs a physical check.',
  },
  {
    profile: company('Fringe Studio', 'Hair salon', 'Tacoma', '4', 'Receptionist, stylist', 'Cuts and color'),
    workflow: job('Fill a cancellation', 'A slot opens', 'The next eligible client receives an offer'),
    opening: 'Who got the last cancellation offer?',
    answer: 'We message the first waitlisted client whose requested service fits the free slot.',
    followUp: 'How much time goes into those offers?', timing: 'Usually three minutes, twice a week.',
    action: 'Offer the slot to the first matching client.',
    agent: task('send', 'the offer to the first matching client if the waitlist and messaging tool are available.'),
    why: 'Queue order and service duration determine the recipient.',
  },
  {
    profile: company('Wordbridge', 'Solo translation firm', 'Montréal', 'Just me', 'Translator', 'French localization'),
    workflow: job('Resolve ambiguous terminology', 'Glossary lists two meanings', 'Translation selected'),
    opening: 'How did you choose a meaning when the glossary gave two?',
    answer: 'I read the surrounding paragraph to choose the meaning that matches the writer’s intent.',
    followUp: 'How often does a term require this judgment?', timing: 'About five times per chapter.',
    action: 'Choose the meaning that fits the surrounding paragraph.',
    person: task('evaluate', 'the writer’s intent in context.'), why: 'Both terms are valid until the context disambiguates them.',
  },
  {
    // Back-office work deliberately differs from the company’s customer-facing service.
    profile: company('Spoke Works', 'Bicycle shop', 'Austin', '9', 'Bookkeeper, mechanic', 'Bike repair'),
    workflow: job('Reconcile supplier invoices', 'Weekly invoice export arrives', 'Unmatched order numbers flagged'),
    opening: 'What did the bookkeeper compare in the last invoice export?',
    answer: 'Our bookkeeper reconciles orders in the weekly invoice file.', source: 2,
    followUp: 'How long does the weekly reconciliation take?', timing: 'I spend twenty minutes each Friday flagging invoice rows with order numbers absent from our purchase register.',
    action: 'Flag invoice rows without a matching order number.',
    agent: task('compare', 'invoice order numbers with the register if both files are readable.'),
    why: 'Exact order numbers can be checked across the two files.',
  },
  {
    profile: company('Mill Lane', 'Bakery', 'Leeds', '7', 'Baker, shift lead', 'Wholesale bread'),
    workflow: job('Set tomorrow’s batch size', 'Orders close', 'Loaf count approved'),
    opening: 'How did you decide how many loaves to bake?',
    answer: 'The baker adds confirmed orders and adjusts the count for expected walk-ins.',
    followUp: 'How often do you revise the loaf count?', timing: 'Every evening for ten minutes.',
    action: 'Set the loaf count from confirmed orders and expected walk-ins.',
    agent: task('calculate', 'the confirmed total from the order list if available.'),
    person: task('decide', 'how many extra loaves to allow for walk-ins.'), why: 'Orders can be summed, but walk-in demand varies.',
  },
  {
    profile: company('Harbor Gallery', 'Museum', 'Portland', '18', 'Curator, registrar', 'Traveling exhibitions'),
    workflow: job('Inspect incoming crate', 'A loan arrives', 'Exterior inspection complete'),
    opening: 'What did you check when the loan arrived?',
    answer: 'The curator examines the crate corners for fresh dents before unpacking.',
    followUp: 'How long does the exterior check take?', timing: 'Five minutes for each incoming crate.',
    action: 'Examine the crate corners for fresh dents.',
    person: task('inspect', 'the corners before unpacking.'), why: 'Fresh damage must be checked directly on the crate.',
  },
  {
    profile: company('Pine County Library', 'Public library', 'Boise', '22', 'Librarian, assistant', 'Book loans'),
    workflow: job('Prepare the hold shelf list', 'Pickup window closes', 'Expired holds listed'),
    opening: 'Which items belong on the expired holds list?',
    answer: 'We list holds with pickup dates earlier than today.',
    followUp: 'How often do you prepare this list?', timing: 'At closing every weekday.',
    action: 'List holds whose pickup date has passed.',
    agent: task('flag', 'past pickup dates in a readable holds export.'), why: 'The cutoff is a direct date comparison.',
  },
  {
    profile: company('Boxwood Parts', 'Wholesale distribution', 'Fresno', '35', 'Receiver, buyer', 'Parts supply'),
    workflow: job('Check a shipment', 'Pallet unloaded', 'Shortages verified'),
    opening: 'How do you verify a shortage?',
    answer: 'We compare received quantities with the packing slip and recount short lines by hand.',
    followUp: 'How often is a recount needed?', timing: 'Twice a week, roughly fifteen minutes per recount.',
    action: 'Check packing-slip differences against a physical recount.',
    agent: task('compare', 'the received counts with a readable packing slip.'),
    person: task('verify', 'a shortage by recounting the items.'), why: 'The discrepancy is arithmetic, but the recount is physical.',
  },
  {
    profile: company('Orbit Desk', 'Software publisher', 'Dublin', '50', 'Support lead, developer', 'Scheduling software'),
    workflow: job('Route defect reports', 'Ticket tagged with a component', 'Owning queue selected'),
    opening: 'What determines the destination of a defect report?',
    answer: 'We use the component code to find the owning queue in the routing table.',
    followUp: 'How frequently do you look up component codes?', timing: 'About thirty lookups each morning.',
    action: 'Find the owning queue from the component code.',
    agent: task('match', 'the ticket code to a readable routing table.'), why: 'Each code maps to a defined queue.',
  },
  {
    profile: company('Rain Shadow', 'Photography studio', 'Bend', '2', 'Photographer, editor', 'Portraits'),
    workflow: job('Select a cover image', 'Retouching ends', 'Cover chosen'),
    opening: 'How was the last cover selected?',
    answer: 'The editor chooses the portrait that best conveys the subject’s personality.',
    followUp: 'How long do you spend selecting a cover?', timing: 'Half an hour per album.',
    action: 'Choose a portrait that conveys the subject’s personality.',
    person: task('choose', 'the most expressive portrait.'), why: 'The selection depends on artistic judgment.',
  },
  {
    profile: company('Cedar Chorus', 'Community arts nonprofit', 'Halifax', '3', 'Volunteer coordinator', 'Choir performances'),
    workflow: job('Assign ushers', 'Volunteer replies collected', 'Door coverage confirmed'),
    opening: 'How do you turn volunteer replies into door coverage?',
    answer: 'I group available ushers by time slot and pair new volunteers with experienced ushers.',
    followUp: 'How often do you build an usher schedule?', timing: 'Once per concert, around forty minutes.',
    action: 'Pair available new and experienced ushers by time slot.',
    agent: task('organize', 'available ushers by time slot if replies are accessible.'),
    person: task('choose', 'pairs that give new volunteers an experienced partner.'), why: 'Availability can be grouped before the coordinator chooses pairs.',
  },
]

for (const sample of cases) test('No transcript · ' + sample.profile.type + ' · ' + sample.workflow.name, async () => {
  const { profile, workflow, opening, answer, followUp, timing, agent, person, source = 1 } = sample
  const roles = profile.employees === 'Just me' ? [] : profile.roles.split(', ')
  const study = {
    id: workflow.name, ...workflow, publications: [],
    participants: roles.map(role => ({ name: 'Private participant', role })),
  }
  const change = (input, provider = () => assert.fail('Unexpected generation')) =>
    changeInterview('local', study, input, provider)

  async function generate(result, options = {}) {
    let request
    const transport = async (_url, init) => {
      request = JSON.parse(init.body)
      return Response.json({ status: 'completed', output: [
        { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ result }) }] },
      ] })
    }
    await change({ action: 'interviewGenerate', finish: false, ...options },
      context => generateInterview(context, transport, 'fixture'))
    const evidence = JSON.parse(request.input)
    assert.deepEqual(evidence.profile, profile)
    assert.deepEqual(evidence.workflow, workflow)
    assert.deepEqual(evidence.participantRoles, roles)
    assert.ok(!request.input.includes('Private participant'))
    return { evidence, schema: request.text.format.schema.properties.result }
  }

  await change({ action: 'interviewSetup', profile, notes: '' })
  const start = await generate({ question: opening })
  assert.deepEqual(start.evidence.sources, [])
  assert.deepEqual(start.evidence.history, [])
  await change({ action: 'interviewAnswer', answer })

  if (sample.replace) await generate({ question: sample.replace })
  const topic = 'Time and frequency'
  const focused = await generate({ question: followUp }, { topic })
  assert.equal(focused.evidence.exploreTopic, topic)
  assert.equal(focused.evidence.replacedQuestion, sample.replace)
  assert.deepEqual(focused.schema.required, ['question'])
  assert.equal(study.interview.question, followUp)
  const firstSource = { id: 1, origin: 'answer 1', text: answer }
  assert.deepEqual(focused.evidence.sources, [firstSource])
  await change({ action: 'interviewAnswer', answer: timing })

  const assignment = agent && person ? { shared: { agentWork: agent, humanWork: person } }
    : agent ? { agentWork: agent } : { humanWork: person }
  const { evidence } = await generate({ root: { action: sample.action, source, assignment, rationale: sample.why } })
  assert.equal(evidence.exploreTopic, undefined)
  assert.equal(evidence.replacedQuestion, undefined)
  assert.deepEqual(evidence.sources, [firstSource, { id: 2, origin: 'answer 2', text: timing }])
  assert.deepEqual(study.interview.history, [{ question: opening, answer }, { question: followUp, answer: timing }])
  assert.equal(study.interview.question, '')
  assert.equal(study.interview.tree.length, 1)
  const [draft] = study.interview.tree
  assert.equal(draft.quote, evidence.sources[source - 1].text)
  assert.equal(draft.text, sample.action)
  assert.equal(draft.handling, agent && person ? 'shared' : agent ? 'agent' : 'human')
  assert.ok(agent ? draft.agentWork.endsWith(agent.details) : !draft.agentWork)
  assert.ok(person ? draft.humanWork.endsWith(person.details) : !draft.humanWork)
  assert.equal(study.publications.length, 0)
})
