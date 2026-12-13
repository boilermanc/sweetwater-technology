import test from 'node:test'
import assert from 'node:assert/strict'
import { maxInterviewTurns } from '../interview-model.ts'
import { interviewProgress, reviewPrompts } from '../web/interview-guide.ts'

test('a skipped interview needs notes at the limit, but a single answer or saved note supports a draft', () => {
  const history = Array.from({ length: maxInterviewTurns }, (_, i) => ({ question: 'Question ' + i, answer: '' }))
  const last = interviewProgress({ history: history.slice(1), notes: '' })
  assert.equal(last.lastQuestion, true)
  assert.equal(last.needsNotes, false)
  const empty = interviewProgress({ history, notes: '  ' })
  assert.equal(empty.needsNotes, true)
  assert.equal(empty.skipped.length, maxInterviewTurns)
  assert.equal(interviewProgress({ history, notes: 'Record the visit.' }).needsNotes, false)
  history[0].answer = 'The estimator records the visit.'
  const ready = interviewProgress({ history, notes: '' })
  assert.equal(ready.answered, 1)
  assert.equal(ready.atLimit, true)
  assert.equal(ready.needsNotes, false)
})

test('review points to the shared task and the matching No outcome inside a nested decision', () => {
  const tree = [
    { path: '', text: 'Visit booked?' },
    { path: 'Y', text: 'Confirm the time', handling: 'shared', agentWork: 'Check the calendar.', humanWork: 'Check the calendar.' },
    { path: 'N', text: 'Is the address complete?' },
    { path: 'NY', text: 'Call the customer.' },
    { path: 'NN', text: ' call  THE customer ' },
  ]
  assert.deepEqual(reviewPrompts(tree), [{ path: 'Y', kind: 'assignment' }, { path: 'NN', kind: 'outcomes' }])
  tree[1].humanWork = 'Confirm the proposed slot.'
  tree[4].text = 'Confirm the time'
  assert.deepEqual(reviewPrompts(tree), [])
})
