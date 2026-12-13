import assert from 'node:assert/strict'
import test from 'node:test'
import { mapWorkflow } from '../web/workflow-map.ts'
import { assessmentTab, evidenceOptions, manualStatus, nextStep, reassess, recoverableText } from '../web/pilot-flow.ts'

const email = 'owner@example.test'
const contributor = 'staff@example.test'
const scope = { name: 'Book visit', start: 'An inquiry arrives', end: 'Visit on calendar' }
const submitted = [
  { email, steps: 'Check address.', exception: '', done: true },
  { email: contributor, steps: 'Ask for photos.', exception: 'Skip for repeat visits.', done: true },
]
const decision = { standard: 'Proposed revision', condition: '', instruction: '', question: '' }
const latest = { ...scope, standard: 'Approved procedure', version: 1, sources: submitted }
const study = {
  ...scope, role: 'owner', decision, publications: [latest], members: [],
  walkthroughs: submitted, submittedWalkthroughs: submitted,
}

test('assessing a published manual version uses its instructions unless the owner chose the draft', () => {
  const published = evidenceOptions(study, email)
  assert.deepEqual(published[0], { label: 'Published instructions · v1', text: 'Approved procedure' })
  assert.equal(published[2].text, 'Ask for photos.\nException — Skip for repeat visits.')
  assert.ok(!JSON.stringify(published).includes('@example.test'))
  assert.equal(evidenceOptions(study, email, true)[0].text, 'Proposed revision')
  assert.equal(evidenceOptions({ ...study, publications: [] }, email)[0].text, 'Proposed revision')
})

test('a guided owner sees the interview, while collaborators only see their assigned screen', () => {
  const guided = { ...study, publications: [], decision: null, interview: { tree: [] } }
  assert.equal(nextStep(guided, email).tab, 'Interview')
  assert.equal(nextStep({ ...guided, role: 'contributor' }, contributor).tab, 'Walkthrough')
  assert.equal(nextStep({ ...study, role: 'reader' }, contributor).tab, 'Playbook')
  assert.equal(nextStep({ ...study, needsReview: true }, email).tab, 'Compare')
  assert.ok(manualStatus({ ...study, needsReview: true }, email).reason)
  assert.equal(manualStatus(study, email).reason, '')
  assert.match(manualStatus({ ...study, submittedWalkthroughs: submitted.slice(0, 1) }, email).reason, /teammate/)
})

test('conflict recovery includes edited text but omits private source excerpts and unrelated data', () => {
  const task = { text: 'Ask for photos', agentWork: 'Prepare request', humanWork: 'Review', quote: 'private quote' }
  assert.equal(recoverableText({ action: 'interviewReview', tree: [task] }), 'Ask for photos\nPrepare request\nReview')
  assert.equal(recoverableText({ action: 'publish' }), '')
  assert.equal(recoverableText({ action: 'walkthrough', steps: 'Call back', exception: 'Email' }), 'Call back\n\nEmail')
})

test('workflow cards distinguish an unfinished revision, a published version and the opening interview question', () => {
  const current = { ...study, decision: { ...decision, standard: latest.standard }, publications: [{ ...latest, condition: '', instruction: '' }] }
  assert.equal(nextStep(current, email).fragment, 'published')
  const paused = { ...current, interview: { tree: [], notes: '', history: [], question: 'Who takes the request?' } }
  assert.equal(nextStep(paused, email).tab, 'Interview')
  const half = { ...study, decision: { ...decision, condition: 'Returning client' } }
  assert.equal(nextStep(half, email).tab, 'Compare')
  assert.equal(nextStep(study, email).fragment, 'draft')
})

test('an unfinished written revision returns to Compare without reviving completed instructions replaced by a tree', () => {
  const tree = [{ path: '', text: 'Verify the address.' }]
  const current = { ...study, publications: [latest, { ...scope, tree, version: 2, standard: '' }], interview: { tree } }
  assert.equal(nextStep(current, email).fragment, 'published')
  for (const partial of [{ condition: 'Repeat visit' }, { instruction: 'Check the last address.' }]) {
    const changed = { ...current, decision: { ...decision, ...partial } }
    assert.equal(nextStep(changed, email).tab, 'Compare')
    assert.equal(nextStep({ ...changed, role: 'reader' }, contributor).fragment, 'published')
  }
})

test('stale drafts route to Compare and cannot become evidence, even through old assessment links', () => {
  const stale = { ...study, needsReview: true, assessmentNeedsReview: true }
  const unpublished = { ...stale, publications: [] }
  assert.equal(nextStep(stale, email).tab, 'Compare')
  assert.equal(assessmentTab(unpublished, false), 'Compare')
  assert.equal(assessmentTab(stale, true), 'Compare')
  assert.equal(assessmentTab(stale, false), 'Assess')
  assert.equal(evidenceOptions(stale, email)[0].text, latest.standard)
  const current = evidenceOptions(stale, email, 'walkthroughs')
  assert.deepEqual(current.map(option => option.label), ['Your walkthrough', 'Teammate 1'])
  assert.deepEqual(evidenceOptions(stale, email, true), current)
  assert.deepEqual(evidenceOptions(unpublished, email), current)
  assert.equal(assessmentTab(stale, 'walkthroughs'), 'Assess')
  assert.equal(assessmentTab({ ...stale, submittedWalkthroughs: [] }, 'walkthroughs'), 'Compare')
})

test('outdated assessments offer the correct source or ask for a fresh written review', () => {
  const outdated = { ...study, assessmentNeedsReview: true }
  assert.equal(nextStep(outdated, email).tab, 'Interview')
  assert.equal(reassess(outdated).source, true)
  const teammateOnly = { ...outdated, needsReview: false, assessmentSources: ['Teammate 1'] }
  assert.equal(nextStep(teammateOnly, email).tab, 'Interview')
  assert.equal(reassess(teammateOnly).source, 'walkthroughs')
  assert.equal(reassess({ ...teammateOnly, needsReview: true }).tab, 'Compare')
  assert.equal(reassess({ ...outdated, needsReview: true }).tab, 'Compare')
  assert.equal(reassess({ ...outdated, decision: { ...decision, condition: 'Repeat' } }).tab, 'Compare')
  assert.equal(reassess({ ...outdated, decision: { ...decision, question: 'Who checks?' } }).tab, 'Compare')
  const cleared = { ...outdated, decision: { ...decision, standard: '' } }
  assert.equal(reassess(cleared).source, 'walkthroughs')
  assert.equal(assessmentTab(cleared, true), 'Compare')
  assert.equal(assessmentTab({ ...cleared, publications: [] }, false), 'Assess')
  assert.equal(reassess({ ...cleared, submittedWalkthroughs: [] }).tab, 'Compare')
})

test('map labels use the published name for archived instructions and the draft name for edits', () => {
  const original = globalThis.location
  globalThis.location = { origin: 'https://example.test' }
  try {
    const renamed = { ...study, id: '1', name: 'New name' }
    assert.equal(mapWorkflow('workspace', renamed).name, latest.name)
    const tree = [{ path: '', text: 'Confirm the estimate.' }]
    const guided = { ...renamed, publications: [{ ...latest, tree }] }
    assert.equal(mapWorkflow('workspace', guided).name, latest.name)
    assert.equal(mapWorkflow('workspace', { ...guided, interview: { tree } }).name, renamed.name)
  } finally {
    if (original === undefined) delete globalThis.location
    else globalThis.location = original
  }
})
