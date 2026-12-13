import assert from 'node:assert/strict'

export async function checkReturningTabs({ owner, contributor, reader, study, readerEmail, contributorEmail }) {
  // Keep separate sessions open while the owner changes membership.
  await owner.goto(study.split('#')[0] + '#team')
  await owner.getByRole('heading', { name: 'Workflow access' }).waitFor()
  await reader.goto(study)
  await reader.getByRole('heading', { name: 'Team playbook' }).waitFor()
  const returnToTab = page => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const member = email => owner.locator('.pilot-member').filter({ hasText: email })
  async function removeAccess(email) {
    await member(email).getByRole('button', { name: 'Remove access' }).click()
    await member(email).getByRole('button', { name: 'Confirm removal' }).click()
    await member(email).waitFor({ state: 'detached' })
  }
  await contributor.getByRole('button', { name: 'Edit your walkthrough' }).click()
  const exception = contributor.getByLabel('When does the job go differently')
  await exception.fill('Unsaved correction from dispatch')
  const checked = page => page.waitForResponse(response =>
    response.url().includes('/api/pilot/') && response.request().method() === 'GET')
  const returned = checked(contributor)
  await returnToTab(contributor)
  await returned
  assert.equal(await exception.inputValue(), 'Unsaved correction from dispatch')

  // Changing the reader to a contributor takes effect when their tab returns.
  await owner.getByLabel('Email address').fill(readerEmail)
  await owner.getByRole('combobox', { name: 'Access' }).selectOption('contributor')
  await owner.getByRole('button', { name: 'Change to contributor' }).click()
  await member(readerEmail).getByText('Walkthrough contributor').waitFor()
  await returnToTab(reader)
  await reader.getByLabel('Walk me through').waitFor()
  assert.equal(await reader.getByRole('heading', { name: 'Team playbook' }).count(), 0)

  // A returning owner sees submissions on Team without leaving the section.
  await member(readerEmail).getByText(/awaiting walkthrough/).waitFor()
  await reader.getByLabel('Walk me through').fill('Confirm the date with the dispatcher.')
  await reader.getByRole('button', { name: 'Save and continue' }).click()
  await reader.getByRole('button', { name: 'Submit walkthrough' }).click()
  await reader.getByRole('heading', { name: 'Your submitted walkthrough' }).waitFor()
  await returnToTab(owner)
  await member(readerEmail).getByText('Walkthrough submitted').waitFor()

  await removeAccess(readerEmail)
  await returnToTab(reader)
  await reader.getByRole('alert').getByText(/no longer available/).waitFor()
  assert.equal(await reader.getByRole('heading', { name: 'Your submitted walkthrough' }).count(), 0)
  await removeAccess(contributorEmail)
  await contributor.getByRole('button', { name: 'Submit walkthrough' }).click()
  await contributor.getByRole('alert').getByText(/no longer available/).waitFor()
  assert.equal(await exception.count(), 0)
}
