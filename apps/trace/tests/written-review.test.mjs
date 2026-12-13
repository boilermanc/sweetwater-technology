import assert from 'node:assert/strict'
import test from 'node:test'
import { comparableText, stepFeedback, writtenIssue } from '../web/written-review.ts'
import { evidenceOptions } from '../web/pilot-flow.ts'
import { assignmentOverlap, firstTest, mapWorkflow, trialHeading, trialMeasure } from '../web/workflow-map.ts'

const job = { start: 'Call arrives.', end: 'Appointment booked.' }
const steps = 'Office checks the address.\nDispatcher books the visit.'
const decision = { standard: steps, condition: '', instruction: '', question: '' }
test('guidance points out repeated steps, placeholders and job boundaries without rejecting short jobs', () => {
  assert.match(stepFeedback('1. Check price\n\n2. CHECK   PRICE.', job), /Steps 1 and 2/)
  assert.match(stepFeedback('Check price\nTBD', job), /Step 2/)
  assert.match(stepFeedback('appointment booked', job), /start or finish/)
  assert.match(stepFeedback('Book visit', job), /one step/)
  assert.equal(stepFeedback(steps, job), '')
  assert.equal(stepFeedback('Envoyer le devis\nConfirmer le rendez-vous', job), '')
  assert.notEqual(comparableText('Job 1'), comparableText('Job 2'))
  assert.equal(writtenIssue({ ...decision, standard: 'Book visit' }), '')
})

test('half-entered rules and open questions cannot masquerade as complete procedure evidence', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location')
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin: 'https://example.test' } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'location', original)
    else delete globalThis.location
  })
  for (const change of [
    { condition: 'Repeat customer' }, { instruction: 'Book first' }, { question: 'When?' },
    { standard: '', condition: 'Repeat customer', instruction: 'Book first' },
  ]) {
    const study = { ...job, id: 'job', role: 'owner', publications: [], decision: { ...decision, ...change }, submittedWalkthroughs: [] }
    const map = mapWorkflow('team', study)
    assert.ok(map.reviewIssue)
    assert.equal(map.tasks.length, 0)
    assert.equal(map.assessmentHref, undefined)
    assert.equal(new URL(map.href).hash, '#compare')
    assert.deepEqual(evidenceOptions(study, 'owner'), [])
  }
})

test('duplicated shared duties require clarification before recommending a test', () => {
  const overlap = { path: '', text: 'Check order', handling: 'shared', humanWork: 'Check price.', agentWork: ' CHECK   price ', rationale: 'Price must match.' }
  const ready = { ...overlap, path: 'S', humanWork: 'Approve the proposed discount.' }
  assert.ok(assignmentOverlap(overlap))
  assert.equal(trialMeasure(overlap), undefined)
  assert.notEqual(trialHeading(overlap), 'Suggested first test')
  assert.equal(firstTest([overlap, ready]), ready)
})
