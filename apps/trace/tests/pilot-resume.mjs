import assert from 'node:assert/strict'

export async function checkQuestionClear(owner) {
  const button = name => owner.getByRole('button', { name, exact: true })
  const standard = owner.getByLabel('Standard instructions')
  const question = owner.getByLabel('Question for contributors')
  await standard.clear()
  assert.ok(await button('Save decision').isDisabled())
  await question.fill('Who checks the estimate?')
  await button('Save decision').click()
  await button('Contact contributors').click()
  await button('Return to Compare').click()
  assert.equal(await standard.inputValue(), '')
  await question.clear()
  await button('Save decision').click()
  await owner.getByText('Question cleared.', { exact: true }).waitFor()
  await button('Team').click()
  await owner.getByRole('heading', { name: 'Workflow access' }).waitFor()
  assert.equal(await owner.getByText('Waiting on a question').count(), 0)
  await button('Compare').click()
  assert.equal(await question.inputValue(), '')
}

export async function checkReaderRecovery(owner, pilotUrl, readerEmail) {
  const access = owner.getByRole('combobox', { name: 'Access' })
  await owner.reload()
  assert.equal(await access.inputValue(), 'reader')
  await owner.getByLabel('Email address').fill(readerEmail)
  await owner.route(pilotUrl, route => route.fulfill({
    status: 409, json: { error: 'The saved copy changed.' },
  }), { times: 1 })
  await owner.getByRole('button', { name: 'Grant access' }).click()
  await owner.getByRole('button', { name: 'Reload the saved version' }).click()
  assert.equal(await owner.getByLabel('Your unsaved text').inputValue(), readerEmail)
  assert.equal(await access.inputValue(), 'reader')
  await owner.getByRole('button', { name: 'Dismiss copy' }).click()
}
