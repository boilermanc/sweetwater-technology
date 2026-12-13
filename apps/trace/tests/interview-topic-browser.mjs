import assert from 'node:assert/strict'

export async function checkTopicDraft(owner) {
  const topic = 'Where do the estimates wait for my approval?'
  const field = owner.getByLabel('Choose a topic or write your own')
  const answer = owner.getByRole('textbox', { name: /^Your answer/ })
  const summary = owner.getByText('Ask me a different question', { exact: true })
  await summary.click()
  await field.fill(topic)
  await answer.fill('An unfinished answer')
  await field.waitFor({ state: 'hidden' })
  await answer.clear()
  await field.waitFor()
  assert.equal(await field.inputValue(), topic)
  await owner.getByText('Unsaved changes', { exact: true }).waitFor()

  let prompt
  owner.once('dialog', dialog => {
    prompt = dialog.type()
    return dialog.dismiss()
  })
  await owner.getByRole('button', { name: 'Playbook', exact: true }).click()
  assert.equal(prompt, 'confirm')
  assert.equal(await field.inputValue(), topic)

  await owner.route('**/api/pilot/*', route => route.fulfill({
    status: 503, json: { error: 'Topic service unavailable.' },
  }), { times: 1 })
  await owner.getByRole('button', { name: 'Ask about this topic' }).click()
  await owner.getByText('Topic service unavailable.', { exact: true }).waitFor()
  assert.equal(await field.inputValue(), topic)
  assert.equal(await answer.inputValue(), '')
  await field.clear()
  await summary.click()
  await owner.getByText('Unsaved changes', { exact: true }).waitFor({ state: 'hidden' })
}
