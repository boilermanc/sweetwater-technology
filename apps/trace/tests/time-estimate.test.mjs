import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateTimeSaved } from '../web/time-estimate.ts'

test('monthly staff time uses only the supplied case count and all-in trial minutes', () => {
  assert.deepEqual(estimateTimeSaved('120', '8', '5'), { minutes: 360, summary: '6 hours saved per month' })
  assert.deepEqual(estimateTimeSaved('120', '8', '10'), { minutes: -240, summary: '4 extra hours per month' })
  assert.equal(estimateTimeSaved('2', '1.25', '0.75').summary, '1 minute saved per month')
  assert.equal(estimateTimeSaved('12', '5', '0').summary, '1 hour saved per month')
  assert.equal(estimateTimeSaved('120', '8', '8').summary, '0 minutes saved per month')
  assert.equal(estimateTimeSaved('0', '2', '5').summary, '0 minutes saved per month')
  assert.equal(estimateTimeSaved('1', '0', '0.001').summary, 'Less than 0.01 extra minutes per month')
})

test('incomplete or invalid estimates never invent time savings', () => {
  for (const values of [['', '2', '0'], ['1', '', '0'], ['1', '2', ' ']])
    assert.equal(estimateTimeSaved(...values), undefined)
  for (const values of [['-1', '2', '1'], ['1.5', '2', '1'], ['2', '2', '-1'], ['2', 'NaN', '3'], ['10', '1e308', '1']]) {
    const result = estimateTimeSaved(...values)
    assert.ok(result.error)
    assert.equal(result.minutes, undefined)
  }
})
