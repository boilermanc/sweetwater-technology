import assert from 'node:assert/strict'

export async function checkWorkflowBoundaries(page) {
  const start = page.getByLabel('What starts the job?')
  const finish = page.getByLabel('How do you know it is finished?')
  const action = page.getByRole('button', { name: 'Use 1 credit and start' })
  const hint = page.getByText(/The start and finish match/)
  const originalStart = await start.inputValue()
  const originalEnd = await finish.inputValue()

  await finish.fill('  ' + originalStart.toUpperCase().replaceAll(' ', '   ') + '  ')
  await hint.waitFor()
  assert.ok(await action.isEnabled())
  assert.ok(await finish.evaluate(field => field.validity.valid))
  await start.fill('A different request arrives.')
  assert.equal(await hint.count(), 0)
  await finish.fill(originalEnd)
  await start.fill(originalStart)
  assert.equal(await hint.count(), 0)
}
