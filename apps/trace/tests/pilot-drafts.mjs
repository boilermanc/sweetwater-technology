import assert from 'node:assert/strict'

export async function checkLongPaste(page, name, action, limit = 2000) {
  const field = page.getByRole('textbox', { name })
  const before = await field.inputValue()
  await field.fill('')
  await page.keyboard.insertText('x'.repeat(limit) + ' KEEP')
  const contents = await field.inputValue()
  assert.equal(contents.length, limit + 5)
  assert.ok(contents.endsWith(' KEEP'))
  await page.getByText(/Remove 5 characters to fit/).waitFor()
  assert.equal(await field.getAttribute('aria-invalid'), 'true')
  assert.ok(await page.getByRole('button', { name: action, exact: true }).isDisabled())
  await field.fill(before)
  assert.equal(await page.getByText(/Remove 5 characters to fit/).count(), 0)
  await field.fill('Contact the owner \u{1F4DE}')
  await page.getByText(/^Remove emoji to continue/).waitFor()
  assert.equal(await field.getAttribute('aria-invalid'), 'true')
  assert.ok(await page.getByRole('button', { name: action, exact: true }).isDisabled())
  await field.fill(before)
  assert.equal(await page.getByText(/^Remove emoji to continue/).count(), 0)
}

export async function checkTaskCorrections(page) {
  const handling = page.getByRole('combobox', { name: 'Task handling' })
  const human = page.getByRole('textbox', { name: /^Human responsibility/ })
  const agent = page.getByRole('textbox', { name: /^Agent responsibility/ })
  const before = [await human.inputValue(), await agent.inputValue()]
  await handling.selectOption('human')
  assert.equal(await agent.count(), 0)
  await handling.selectOption('agent')
  assert.equal(await human.count(), 0)
  await handling.selectOption('shared')
  assert.deepEqual([await human.inputValue(), await agent.inputValue()], before)
  await checkLongPaste(page, /^Human responsibility/, 'Save draft edits', 500)
  await human.fill('')
  await page.getByRole('button', { name: 'Return to map' }).click()
  await page.getByRole('button', { name: 'Go to field' }).click()
  await page.waitForFunction(() => document.activeElement?.matches('textarea[aria-invalid="true"]'))
  assert.ok(await human.evaluate(field => field === document.activeElement))
  await human.fill(before[0])
  assert.equal(await page.getByRole('button', { name: 'Go to field' }).count(), 0)
}
