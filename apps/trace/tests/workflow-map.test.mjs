import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chooseMapTask, decisionPath, firstTest, mapWorkflow, matchesPublication, trialHeading, trialInstructions, trialMeasure } from '../web/workflow-map.ts'

const check = { path: '', text: 'Is the address within the service area?', handling: 'agent', agentWork: 'Compare the address with the list.', rationale: 'Service areas are predefined.' }
const verify = { path: 'Y', text: 'Confirm availability', handling: 'shared', agentWork: 'Look up dates.', humanWork: 'Confirm by phone.', rationale: 'The caller picks the time.' }
const call = { path: 'N', text: 'Call the customer', handling: 'human', humanWork: 'Ask for a new address.', rationale: 'A customer must confirm the address.' }
const scope = { name: 'Site visits', start: 'Request received', end: 'Visit booked' }
const study = { ...scope, id: 'visits', role: 'owner', submittedWalkthroughs: [], publications: [], decision: null }

test('suggests an existing handoff before a solo agent task and avoids proposing automation for human work', () => {
  const unknown = { text: 'Collect photos', path: '1' }
  assert.equal(firstTest([call, check, verify]), verify)
  assert.equal(firstTest([unknown, check]), check)
  assert.equal(trialHeading(firstTest([call])), 'Check the instructions')
  assert.equal(trialHeading(firstTest([unknown])), 'Before assigning this step')
  assert.equal(firstTest([]), undefined)
})

test('the recommended task is specific to its workflow and stays the same when filtering', () => {
  const mixed = { id: 'visits', tasks: [check, verify, call] }
  const other = { id: 'quotes', tasks: [check] }
  const flows = [mixed, other]
  const selected = { id: 'quotes', path: '' }
  const second = chooseMapTask(flows, null, selected)
  assert.equal(second.active, other)
  assert.equal(second.suggested, true)
  const filtered = chooseMapTask(flows, 'agent', { id: 'visits', path: '' })
  assert.equal(filtered.active, mixed)
  assert.equal(filtered.task, check)
  assert.equal(filtered.suggested, false)
  const fallback = chooseMapTask(flows, 'shared', selected)
  assert.equal(fallback.active, mixed)
  assert.equal(fallback.task, verify)
  assert.equal(fallback.suggested, true)
  assert.equal(chooseMapTask(flows, 'unassessed', selected).task, undefined)
})

test('a trial needs a documented assignment, both sides of a handoff, and a reason', () => {
  const missingPerson = { ...verify, humanWork: ' ' }
  const missingReason = { ...check, rationale: undefined }
  assert.equal(firstTest([missingPerson, check]), check)
  assert.match(trialInstructions(missingPerson), /human work/)
  assert.match(trialInstructions(missingReason), /reason/)
  for (const task of [missingPerson, missingReason, call, { text: 'Call' }]) {
    assert.notEqual(trialHeading(task), 'Suggested first test')
    assert.equal(trialMeasure(task), undefined)
  }
  for (const task of [check, verify]) {
    assert.match(trialMeasure(task), /minutes per case/)
    assert.match(trialMeasure(task), /retest/)
  }
})

test('decision context includes only the choices that lead to a task, in order', () => {
  const tasks = [check, verify, call, { path: 'YS', text: 'Did the caller accept?' }]
  assert.deepEqual(decisionPath(tasks, 'YSN'), [
    { question: check.text, answer: 'Yes' },
    { question: 'Did the caller accept?', answer: 'No' },
  ])
  assert.deepEqual(decisionPath(tasks, ''), [])
  assert.deepEqual(decisionPath(tasks, '0'), [])
})

test('review checks the published scope and responsibilities while ignoring private excerpts', () => {
  const publication = { ...scope, version: 1, tree: [check, verify, call] }
  const draft = [{ ...check, quote: 'Private example' }, verify, call]
  assert.ok(matchesPublication(study, draft, publication))
  assert.ok(!matchesPublication({ ...study, end: 'Visit complete' }, draft, publication))
  assert.ok(!matchesPublication(study, [check, { ...verify, humanWork: 'Wait for a reply.' }, call], publication))
  assert.ok(matchesPublication(study, draft, { tree: publication.tree }))
})

test('the selected manual steps and links match the source offered for assessment', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location')
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin: 'https://example.test' } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'location', original)
    else delete globalThis.location
  })
  const submitted = { ...study, submittedWalkthroughs: [{ steps: 'Book a visit.' }] }
  assert.equal(new URL(mapWorkflow('team', submitted).assessmentHref).hash, '#assess')
  const previous = { ...scope, version: 1, standard: 'Book a visit.', condition: '', instruction: '' }
  const manual = { ...submitted, publications: [previous], decision: { ...previous, standard: 'Check the address.\nBook a visit.' } }
  const result = mapWorkflow('team', { ...manual, publications: [] })
  assert.equal(result.status, 'Working draft')
  assert.equal(new URL(result.assessmentHref).hash, '#assess')
  assert.equal(new URL(result.href).hash, '#compare')
  assert.deepEqual(result.tasks.map(task => task.text), ['Check the address.', 'Book a visit.'])
  const stale = mapWorkflow('team', { ...manual, publications: [], needsReview: true })
  assert.equal(new URL(stale.href).hash, '#compare')
  assert.equal(stale.assessmentHref, undefined)
  assert.equal(stale.tasks.length, 0)
  const staleTree = mapWorkflow('team', { ...manual, assessmentNeedsReview: true, interview: { tree: [check, verify, call] } })
  assert.equal(staleTree.tasks.length, 0)
  assert.equal(new URL(staleTree.href).hash, '#interview')
  assert.equal(trialMeasure({ ...verify, quote: 'Draft instructions' }), undefined)
  assert.equal(firstTest([{ ...verify, quote: 'Teammate 1' }, check]), check)
  const published = mapWorkflow('team', manual)
  assert.equal(published.status, 'Published · v1')
  assert.deepEqual(published.tasks.map(task => task.text), [previous.standard])
  assert.equal(new URL(published.assessmentHref).hash, '#assess')
  assert.equal(new URL(published.href).hash, '#published')
  const guided = mapWorkflow('team', { ...manual, publications: [{ ...previous, tree: [check, verify, call] }] })
  assert.equal(new URL(guided.href).hash, '#published')
  const older = { ...previous, tree: [check, verify, call], name: 'Original site visits' }
  const newer = { ...manual, publications: [older, { ...previous, version: 2 }],
    interview: { tree: [{ ...check, quote: 'Original interview evidence.' }, verify, call] } }
  const archived = mapWorkflow('team', newer)
  assert.equal(archived.status, 'Published · v2')
  assert.equal(archived.tree, false)
  assert.deepEqual(archived.tasks, published.tasks)
  assert.equal(new URL(archived.href).hash, '#published')
  const edited = { ...verify, humanWork: 'Confirm in person.' }
  const revised = mapWorkflow('team', { ...newer, interview: { tree: [check, edited, call] } })
  assert.equal(revised.status, 'Working draft')
  assert.equal(new URL(revised.href).hash, '#interview')
  assert.equal(revised.tasks[1].humanWork, edited.humanWork)
  assert.equal(mapWorkflow('team', { ...submitted, role: 'reader' }).assessmentHref, undefined)
})
