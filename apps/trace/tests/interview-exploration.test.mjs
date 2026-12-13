import assert from 'node:assert/strict'
import test from 'node:test'
import { changeInterview, generateInterview, startInterview } from '../server/interview.ts'
import { nextStep, recoverableText } from '../web/pilot-flow.ts'
import { reviewPrompts } from '../web/interview-guide.ts'
import { trialMeasure } from '../web/workflow-map.ts'
import { answer, notes, profile, question, tree } from './interview-fixture.mjs'

const makeStudy = () => ({
  id: 'team', name: 'Book a visit', start: 'Request received', end: 'Visit confirmed',
  publications: [], interview: startInterview(profile, notes),
})
const run = (study, input, generate = () => assert.fail('Unexpected generation')) =>
  changeInterview('example', study, input, generate)
const finish = { action: 'interviewGenerate', finish: true }
const explore = { action: 'interviewGenerate', finish: false, topic: 'Time and frequency' }

test('early finish keeps unanswered questions visible for owner review but outside the source list', async () => {
  const study = makeStudy()
  study.interview.question = question
  await run(study, finish, async input => {
    assert.deepEqual(input.history, [{ question, answer: '' }])
    return { question: '', tree }
  })
  assert.deepEqual(study.interview.history, [{ question, answer: '' }])
  assert.equal(study.interview.tree.length, tree.length)
})

test('a topic can redirect one question without becoming evidence or deleting the current draft', async () => {
  const study = makeStudy()
  study.interview.tree = tree
  const before = structuredClone(study)
  await run(study, explore, async input => {
    assert.equal(input.exploreTopic, explore.topic)
    return { question, tree: [] }
  })
  assert.equal(study.interview.question, question)
  assert.equal(nextStep({ ...study, role: 'owner', walkthroughs: [] }, 'owner').tab, 'Interview')
  assert.deepEqual(study.interview.tree, tree)
  await assert.rejects(run(study, explore, () => ({ question, tree: [] })), { status: 502 })
  await assert.rejects(run(study, explore, () => ({ question: '', tree })), { status: 502 })
  await assert.rejects(run(study, { action: 'interviewPublish', tree }), { status: 400 })
  await assert.rejects(run(study, { ...explore, topic: ' ' }), { status: 400 })
  await assert.rejects(run(study, { ...explore, topic: 'x'.repeat(181) }), { status: 400 })
  await run(study, { action: 'interviewCancelQuestion' })
  assert.deepEqual(study, before)
})

test('an unsuccessful redraft preserves previous edits, an explicit success uses the answer and leaves the publication intact', async () => {
  const study = makeStudy()
  study.interview.tree = tree
  await run(study, { action: 'interviewPublish', tree })
  await run(study, explore, async () => ({ question, tree: [] }))
  const before = structuredClone(study)
  const retry = { ...finish, redraftAnswer: answer }
  assert.equal(recoverableText(retry), answer)
  await assert.rejects(run(study, retry, async () => ({ question: '', tree: [{ ...tree[0], quote: explore.topic }] })), { status: 502 })
  assert.deepEqual(study, before)
  const changed = { ...tree[0], quote: answer, text: 'Verify the address.' }
  await run(study, retry, async input => {
    assert.equal(input.history.at(-1).answer, answer)
    return { question: '', tree: [changed] }
  })
  assert.deepEqual(study.interview.tree, [changed])
  assert.deepEqual(study.interview.history, [{ question, answer }])
  assert.deepEqual(study.publications, before.publications)
  await assert.rejects(run(study, retry), { status: 400 })
})

test('an owner can recover manual edits after redrafting without losing answers or contacting the provider', async () => {
  const study = makeStudy()
  const restore = { action: 'interviewRestoreDraft' }
  study.interview.tree = tree
  await assert.rejects(run(study, restore), { status: 400 })
  const corrected = structuredClone(tree)
  corrected[2].text = 'Confirm the appointment with the homeowner by phone.'
  await run(study, { action: 'interviewReview', tree: corrected })
  await run(study, explore, () => ({ question, tree: [] }))
  const updated = [{ ...tree[0], text: 'Verify the address.', quote: answer }]
  await run(study, { ...finish, redraftAnswer: answer }, () => ({ question: '', tree: updated }))
  assert.deepEqual(study.interview.tree, updated)
  await run(study, { ...restore, tree: [] })
  assert.deepEqual(study.interview.tree, corrected)
  assert.deepEqual(study.interview.history, [{ question, answer }])
  await run(study, restore)
  assert.deepEqual(study.interview.tree, updated)
  await run(study, explore, () => ({ question: 'What happens next?', tree: [] }))
  await assert.rejects(run(study, restore), { status: 400 })
  await run(study, { action: 'interviewCancelQuestion' })
  await run(study, restore)
  await run(study, { action: 'interviewPublish', tree: corrected })
  assert.equal(study.publications.at(-1).tree[2].text, corrected[2].text)
  assert.equal(study.interview.previousTree, undefined)
  await assert.rejects(run(study, restore), { status: 400 })
})

test('a changed excerpt can be restored even after an identical redraft', async () => {
  const study = makeStudy()
  study.interview.tree = [tree[0]]
  const changed = [{ ...tree[0], quote: answer }]
  for (const prompt of [question, 'What check does the dispatcher make?']) {
    await run(study, explore, () => ({ question: prompt, tree: [] }))
    await run(study, { ...finish, redraftAnswer: answer }, () => ({ question: '', tree: changed }))
  }
  assert.deepEqual(study.interview.tree, changed)
  await run(study, { action: 'interviewRestoreDraft' })
  assert.deepEqual(study.interview.tree, [tree[0]])
})

test('the same work with provider-generated role prefixes is flagged before a trial', async () => {
  const check = { verb: 'check', details: 'the address.' }
  const result = { root: { action: 'Check address', source: 1,
    assignment: { shared: { agentWork: check, humanWork: check } }, rationale: 'The address must match.' } }
  const task = await generateInterview({ ...makeStudy().interview, workflow: {}, finish: true, participantRoles: [] },
    async () => Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ result }) }] },
    ] }), 'fixture')
  assert.deepEqual(reviewPrompts(task.tree), [{ kind: 'assignment', path: '' }])
  assert.equal(trialMeasure(task.tree[0]), undefined)
})
