import assert from 'node:assert/strict'
import test from 'node:test'
import { changeInterview, generateInterview } from '../server/interview.ts'
import { profile } from './interview-fixture.mjs'

const input = {
  profile, workflow: { name: 'Schedule a visit', start: 'Inquiry', end: 'Calendar updated' },
  notes: 'Check the address. Returning customers can reserve a slot.',
  history: [{ question: 'What happens on a first visit?', answer: 'Ask new customers to send photos first.' }],
  finish: true,
}

function respond(result, inspect = () => {}) {
  return async (_url, init) => {
    const request = JSON.parse(init.body)
    inspect(request)
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ result }) }] },
    ] })
  }
}

test('a guided interview opens from company context, then uses the answer as its first evidence', async () => {
  const opening = 'Estimator, what happened when the last customer requested a residential estimate?'
  const answer = 'We scheduled a site visit after the customer confirmed the address.'
  const study = {
    ...input.workflow, id: 'company-first', participants: [{ name: 'Private name', role: 'Estimator' }],
    publications: [], interview: { profile, notes: '', history: [], question: '', tree: [] },
  }
  const turn = (finish, generate) => changeInterview('client', study, { action: 'interviewGenerate', finish }, generate)
  await assert.rejects(turn(true, () => assert.fail('Provider should not be called')), { status: 400 })
  await turn(false, context => generateInterview(context, respond({ question: opening }, request => {
    const evidence = JSON.parse(request.input)
    assert.deepEqual(evidence.profile, profile)
    assert.deepEqual(evidence.participantRoles, ['Estimator'])
    assert.deepEqual(evidence.sources, [])
    assert.ok(!request.input.includes('Private name'))
    assert.deepEqual(request.text.format.schema.properties.result.required, ['question'])
  }), 'fixture'))
  assert.equal(study.interview.question, opening)
  await changeInterview('client', study, { action: 'interviewAnswer', answer }, () => assert.fail())
  await turn(false, context => generateInterview(context, respond({ question: 'What happens if the address cannot be confirmed?' }, request => {
    const evidence = JSON.parse(request.input)
    assert.deepEqual(evidence.sources, [{ id: 1, origin: 'answer 1', text: answer }])
    assert.equal(evidence.history[0].question, opening)
    // A complete spoken account is as useful as pasted notes. Both permit a draft or a follow-up.
    assert.deepEqual(request.text.format.schema.properties.result.anyOf.map(option => option.required), [['question'], ['root']])
  }), 'fixture'))
  assert.match(study.interview.question, /address cannot be confirmed/)
})

test('AI adapter derives paths from nested outcomes and copies source text from supplied evidence', async () => {
  const shared = {
    agentWork: { verb: 'match', details: 'the address to prior bookings if records are available.' },
    humanWork: { verb: 'resolve', details: 'ambiguous matches before offering a slot.' },
  }
  const agentWork = { verb: 'prepare', details: 'the reservation using the confirmed address and selected slot.' }
  const humanWork = { verb: 'review', details: 'the incoming site photos before confirming the first visit.' }
  const whyShared = 'Booking eligibility depends on recognizing a returning customer.'
  const whyAgent = 'The returning customer already qualifies to reserve a slot.'
  const whyHuman = 'The first visit requires a decision based on the customer’s photos.'
  const tree = { condition: 'Is this a returning customer?', source: 2,
    assignment: { shared }, rationale: whyShared,
    yes: { action: 'Reserve a slot.', source: 2, assignment: { agentWork }, rationale: whyAgent },
    no: { action: 'Request photos before booking.', source: 3, assignment: { humanWork }, rationale: whyHuman } }
  const result = await generateInterview(input, respond({ root: tree }, request => {
    const evidence = JSON.parse(request.input)
    assert.deepEqual(evidence.sources, [
      { id: 1, origin: 'notes', text: 'Check the address.' },
      { id: 2, origin: 'notes', text: 'Returning customers can reserve a slot.' },
      { id: 3, origin: 'answer 1', text: input.history[0].answer },
    ])
    assert.equal(request.text.format.strict, true)
    assert.equal(request.text.format.schema.properties.result.properties.root.$ref, '#/$defs/node')
    const [, sequential, branch] = request.text.format.schema.$defs.node.anyOf
    assert.deepEqual(sequential.required, ['step', 'source', 'assignment', 'rationale', 'next'])
    assert.deepEqual(branch.required, ['condition', 'source', 'assignment', 'rationale', 'yes', 'no'])
  }), 'fixture')
  assert.deepEqual(result, { question: '', tree: [
    { path: '', text: tree.condition, quote: 'Returning customers can reserve a slot.', handling: 'shared',
      agentWork: 'The agent could match the address to prior bookings if records are available.',
      humanWork: 'The person would resolve ambiguous matches before offering a slot.', rationale: whyShared },
    { path: 'Y', text: tree.yes.action, quote: 'Returning customers can reserve a slot.', handling: 'agent',
      agentWork: 'The agent could prepare the reservation using the confirmed address and selected slot.', humanWork: '', rationale: whyAgent },
    { path: 'N', text: tree.no.action, quote: input.history[0].answer, handling: 'human', agentWork: '',
      humanWork: 'The person would review the incoming site photos before confirming the first visit.', rationale: whyHuman },
  ] })
})

test('standalone import labels are never evidence, while the original source text is preserved', async () => {
  const headings = ['Draft instructions', 'Published instructions · v12', 'Your walkthrough', 'Teammate 3']
  const sentence = 'Teammate 3 checks the request.'
  const imported = headings.join('\r\n \r\n') + '\r\n' + sentence + '\r\nYour walkthrough\nCheck the address.'
  const root = { action: 'Check the request.', source: 1, rationale: 'This requires a manual check.',
    assignment: { humanWork: { verb: 'check', details: 'the request.' } } }
  let sources
  const result = await generateInterview({ ...input, notes: imported }, respond({ root }, request => {
    sources = JSON.parse(request.input).sources
  }), 'fixture')
  assert.deepEqual(sources, [
    { id: 1, origin: 'notes', text: sentence },
    { id: 2, origin: 'notes', text: 'Check the address.' },
    { id: 3, origin: 'answer 1', text: input.history[0].answer },
  ])
  assert.equal(result.tree[0].quote, sentence)
  const study = { ...input.workflow, id: 'labels', publications: [], interview: {
    profile, notes: imported, question: '', history: [], tree: [],
  } }
  const draft = generate => changeInterview('client', study, { action: 'interviewGenerate', finish: true }, generate)
  for (const quote of headings)
    await assert.rejects(draft(() => ({ question: '', tree: [{ ...result.tree[0], quote }] })), { status: 502 })
  assert.equal(study.interview.notes, imported)
  study.interview.notes = headings.join('\n\n')
  await assert.rejects(draft(() => assert.fail('No provider call without evidence')), { status: 400 })
  await assert.rejects(generateInterview({ ...input, notes: study.interview.notes, history: [] },
    () => assert.fail('No provider call without evidence'), 'fixture'), { status: 400 })
})

test('legacy source headings allow owner corrections but cannot support a new publication', async () => {
  const label = 'Teammate 3'
  const sentence = 'Teammate 3 checks the request.'
  const old = { path: '', text: 'Check the request.', quote: label, handling: 'agent',
    agentWork: 'Check the request.', humanWork: '', rationale: 'The request follows a checklist.' }
  const study = { ...input.workflow, id: 'legacy', publications: [], interview: {
    profile, notes: label + '\n' + sentence, history: [], question: '', tree: [old],
  } }
  const save = (action, task) => changeInterview('client', study, { action, tree: [task] }, () => assert.fail())
  await assert.rejects(save('interviewPublish', old), { status: 400 })
  const correction = { ...old, text: 'Check the request with the customer.' }
  await save('interviewReview', correction)
  assert.deepEqual(study.interview.tree, [correction])
  await assert.rejects(save('interviewPublish', { ...correction, quote: '' }), { status: 400 })
  assert.equal(study.publications.length, 0)
  await save('interviewPublish', { ...correction, quote: sentence })
  assert.equal(study.publications[0].tree[0].text, correction.text)
  assert.equal(study.publications[0].tree[0].quote, undefined)
})

test('AI adapter keeps Unicode characters intact at the source excerpt limit', async () => {
  const prefix = 'x'.repeat(499)
  const tail = '📷 Request site photos.'
  const context = { ...input, notes: prefix + tail, history: [] }
  const root = { action: 'Request site photos.', source: 2, rationale: 'The team needs photos before booking.',
    assignment: { humanWork: { verb: 'request', details: 'site photos before booking.' } } }
  let sources
  const result = await generateInterview(context, respond({ root }, request => {
    sources = JSON.parse(request.input).sources
  }), 'fixture')
  assert.deepEqual(sources.map(source => source.text), [prefix, tail])
  assert.equal(result.tree[0].quote, tail)
})

test('AI questions and proposed assignments cannot introduce emoji', async () => {
  const context = { ...input, finish: false }
  const root = { action: 'Reserve a slot.', source: 2, rationale: 'Returning customers qualify.',
    assignment: { agentWork: { verb: 'prepare', details: 'the reservation.' } } }
  for (const result of [
    { question: 'Which day? 📅' },
    { root: { ...root, action: 'Reserve a slot 📅' } },
    { root: { ...root, rationale: 'Returning customers qualify 👍' } },
    { root: { ...root, assignment: { agentWork: { verb: 'prepare', details: 'the reservation ✅' } } } },
  ]) await assert.rejects(generateInterview(context, respond(result), 'fixture'), { status: 502 })
})

test('owner review preserves old evidence and checks only edited fields for emoji', async () => {
  const node = { path: '', text: 'Reserve a slot 📅', quote: 'Returning customers ✅', handling: 'agent',
    agentWork: 'Prepare the reservation.', humanWork: '', rationale: 'The customer qualifies.' }
  const study = { ...input.workflow, id: 'older', publications: [], interview: {
    profile, notes: node.quote, history: [], question: '', tree: [node],
  } }
  const review = edits => changeInterview('client', study,
    { action: 'interviewReview', tree: [{ ...node, ...edits }] }, () => assert.fail())
  for (const field of ['text', 'agentWork', 'rationale']) {
    await assert.rejects(review({ [field]: 'New text ✅' }), { status: 400, message: /remove emoji/i })
  }
  await review({ agentWork: 'Prepare the reservation for job #42.' })
  assert.equal(study.interview.tree[0].text, node.text)
  assert.equal(study.interview.tree[0].quote, node.quote)
})

test('AI adapter rejects a missing branch, missing evidence, and a question after the owner finishes', async () => {
  for (const result of [
    { root: { condition: 'Is this local?', source: 1, yes: { action: 'Visit.', source: 1 } } },
    { root: { action: input.workflow.end, source: 4 } },
    { root: { action: 'Reserve a slot.', source: 2, assignment: { shared: { agentWork: { verb: 'prepare', details: 'the request.' }, humanWork: '' } }, rationale: 'Existing customers may book.' } },
    { root: { action: 'Reserve a slot.', source: 2, assignment: { agentWork: { verb: 'prepare', details: 'the request.' } } } },
    { root: { action: 'Queue a request.', source: 2, assignment: { agentWork: 'Dispatcher inputs request details.' }, rationale: 'A dispatcher owns this queue.' } },
    { question: 'What happens after that?' },
  ]) {
    await assert.rejects(generateInterview(input, respond(result), 'fixture'), { status: 502 })
  }
  const result = await generateInterview({ ...input, finish: false }, respond({ question: 'Who requests the photos?' }), 'fixture')
  assert.deepEqual(result, { question: 'Who requests the photos?', tree: [] })
})

test('sequential actions before and after a choice retain order and evidence through publication', async () => {
  const context = { ...input, notes: input.notes + ' Send a confirmation after reserving.' }
  const role = (source, verb, details, rationale) => ({ source, assignment: { agentWork: { verb, details } }, rationale })
  const end = { action: 'Send a confirmation.', ...role(3, 'draft', 'a confirmation from the reservation details.', 'The reservation supplies the confirmation details.') }
  const step = { step: 'Check the address.', ...role(1, 'check', 'the address against the request if records are readable.', 'The request includes the address to check.') }
  const decision = { condition: 'Is this a returning customer?', ...role(2, 'match', 'the customer to existing bookings if available.', 'The rule depends on a customer match.'),
    yes: { step: 'Reserve the selected slot.', ...role(2, 'schedule', 'the slot if booking access is available.', 'The rule permits a returning customer to reserve.'), next: end },
    no: { action: 'Request site photos.', ...role(4, 'request', 'photos from the customer using an approved channel.', 'A first visit requires photos.') },
  }
  const sequence = await generateInterview(context, respond({ root: { ...decision.yes } }), 'fixture')
  assert.deepEqual(sequence.tree.map(node => node.path), ['', 'S'])
  const mixed = await generateInterview(context, respond({ root: { ...step, next: decision } }), 'fixture')
  assert.deepEqual(mixed.tree.map(node => node.path), ['', 'S', 'SY', 'SYS', 'SN'])
  const study = { ...input.workflow, id: 'mixed', publications: [], interview: {
    profile, notes: context.notes, history: context.history, question: '', tree: mixed.tree,
  } }
  const publish = tree => changeInterview('client', study, { action: 'interviewPublish', tree }, () => assert.fail())
  const illegalChild = path => ({ ...mixed.tree[0], path })
  await assert.rejects(publish([...mixed.tree, illegalChild('SS')]), { status: 400 })
  await assert.rejects(publish(mixed.tree.filter(node => node.path !== 'SN')), { status: 400 })
  await assert.rejects(publish(mixed.tree.filter(node => node.path !== 'S')), { status: 400 })
  assert.equal(study.publications.length, 0)
  await publish(mixed.tree)
  assert.deepEqual(study.publications[0].tree.map(node => node.path), ['', 'S', 'SY', 'SYS', 'SN'])
})

test('legacy interview nodes remain publishable and owners can review, change, and publish assignments', async () => {
  const legacy = { path: '', text: 'Check the address.', quote: 'Check the address.' }
  const study = { id: 'study', ...input.workflow, publications: [], interview: {
    profile, notes: input.notes, history: [], question: '', tree: [legacy],
  } }
  const save = (action, node) => changeInterview('client', study, { action, tree: [node] }, () => assert.fail('unexpected generation'))
  await save('interviewPublish', legacy)
  assert.deepEqual(study.publications[0].tree, [{ path: '', text: legacy.text }])
  const human = { ...legacy, handling: 'human', agentWork: '', humanWork: 'Confirm the street address with the caller.', rationale: 'The caller can clarify an ambiguous address.' }
  await save('interviewReview', human)
  assert.equal(study.publications.length, 1)
  for (const invalid of [legacy, { ...human, handling: 'both' }, { ...human, agentWork: 'Confirm address.' },
    { ...human, humanWork: ' ' }, { ...human, rationale: '' }, { ...human, rationale: 'a'.repeat(501) }])
    await assert.rejects(save('interviewPublish', invalid), { status: 400 })
  await save('interviewPublish', human)
  const published = study.publications[1].tree[0]
  assert.equal(published.handling, 'human')
  assert.equal(published.rationale, human.rationale)
  assert.equal(published.humanWork, human.humanWork)
  assert.equal(published.quote, undefined)
  assert.equal(study.publications[0].tree[0].handling, undefined)
})
