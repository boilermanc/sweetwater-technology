import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { makeServer } from '../server/http.ts'
import { generateInterview } from '../server/interview.ts'
import { pilotRequest, provision } from '../server/pilot.ts'
import { fileStore } from '../server/store.ts'
import { profile } from './interview-fixture.mjs'

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import('playwright')
const folder = await mkdtemp(join(tmpdir(), 'trace-review-'))
const store = fileStore(folder)
const client = randomUUID()
const studyId = randomUUID()
const owner = 'owner@example.test'
const teammate = 'colleague@example.test'
const reader = 'reader@example.test'
const original = 'Send the quote to the customer.'
const revised = 'Get manager approval before sending the quote.'
const sessions = new Map()
const auth = {
  async sendCode() {},
  async verify(email) {
    const session = randomUUID()
    sessions.set(session, { uid: email, email })
    return session
  },
  async identify(session) {
    assert.ok(sessions.has(session))
    return sessions.get(session)
  },
}
const api = '/api/pilot/' + client
async function save(fields, email = owner) {
  const session = await auth.verify(email)
  const { revision } = await pilotRequest(store, auth, api, 'GET', session, {})
  return pilotRequest(store, auth, api, 'POST', session, { revision, studyId, ...fields })
}
const submit = (steps, email) => save({ action: 'walkthrough', done: true, steps, exception: '' }, email)

// Use the real source extraction and verification. Only the external reply is scripted.
const requests = []
async function suggest(input) {
  return generateInterview(input, async (_url, init) => {
    const sources = JSON.parse(JSON.parse(init.body).input).sources
    requests.push(sources.map(s => s.text))
    const needsApproval = sources[0].text === revised
    const result = { root: { action: sources[0].text, source: 1,
      rationale: needsApproval ? 'A manager must approve the quote.' : 'The owner sends the quote.',
      assignment: { humanWork: { verb: 'review', details: needsApproval ? 'the quote with the manager.' : 'the quote before sending it.' } } } }
    return Response.json({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ result }) }] },
    ] })
  }, 'offline-fixture')
}
const { server } = makeServer(store, fileURLToPath(new URL('../dist/', import.meta.url)), auth, suggest)
const errors = []
let browser
async function open(email, width) {
  const page = await browser.newPage({ viewport: { width, height: 860 } })
  const origin = 'http://127.0.0.1:' + server.address().port
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.goto(origin + '/pilot/' + client + '?study=' + studyId + '#playbook')
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await page.getByLabel('Sign-in code').fill('123456')
  await page.getByRole('button', { name: 'Open workspace' }).click()
  await page.getByRole('heading', { name: 'Team playbook' }).waitFor()
  return page
}
async function capture(page, name) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (process.env.TRACE_REVIEW_SHOTS) await page.screenshot({
    path: join(process.env.TRACE_REVIEW_SHOTS, 'review-' + name + '.png'), fullPage: true, animations: 'disabled',
  })
}

try {
  await provision(store, client, profile.business, owner, 1, randomUUID())
  await save({ action: 'companyProfile', profile })
  await save({ action: 'create', id: studyId, name: 'Send a customer quote', start: 'Estimate ready', end: 'Quote sent' })
  await save({ action: 'invite', email: teammate, role: 'contributor' })
  await save({ action: 'invite', email: reader, role: 'reader' })
  await submit(original, owner)
  await submit(original, teammate)
  await save({ action: 'decision', standard: original, question: '', condition: '', instruction: '' })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ headless: true, executablePath: process.env.TRACE_BROWSER_EXECUTABLE })
  const page = await open(owner, 1280)
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const assess = 'Assess these steps for automation'
  const createTree = async (text, replace = false) => {
    await click('Review interview notes')
    const notes = page.getByRole('textbox', { name: /Interview notes/ })
    assert.equal(await notes.inputValue(), 'Draft instructions\n' + text)
    if (replace) page.once('dialog', dialog => dialog.accept())
    await click('Save interview notes')
    await click('Draft decision tree')
    await button('Publish decision tree').waitFor()
    assert.deepEqual(requests.at(-1), [text])
  }
  await click(assess)
  await createTree(original)
  await click('Playbook')
  await button(assess).waitFor()
  // The owner still has the prior review screen open when a contributor revises a step.
  await submit(revised, teammate)
  await click(assess)
  await page.getByRole('heading', { name: 'Compare walkthroughs' }).waitFor()
  assert.equal(await button(assess).count(), 0)
  await capture(page, 'changed')
  await click('Assess current walkthroughs')
  assert.ok(await button('Review interview notes').isDisabled())
  assert.equal(await page.getByText('Draft instructions', { exact: true }).count(), 0)
  await click('Playbook')
  await page.getByRole('heading', { name: 'Team playbook' }).waitFor()
  assert.equal(await button(assess).count(), 0)
  await click('Interview')
  await button('Review in Compare').waitFor()
  assert.equal(await page.locator('.work-signoff button:enabled').filter({ hasText: 'Publish decision tree' }).count(), 0)
  assert.equal(await page.getByText('Estimate time saved').count(), 0)
  assert.equal(await page.getByRole('textbox', { name: 'Why this assignment' }).inputValue(), 'The owner sends the quote.')
  await capture(page, 'paused')
  await click('Review in Compare')
  await page.getByLabel('Standard instructions').fill(revised)
  await click('Save decision')
  await click(assess)
  await createTree(revised, true)
  await page.getByText('Check the source and reasoning', { exact: true }).click()
  assert.equal(await page.locator('.trial-source blockquote').innerText(), revised)
  await capture(page, 'corrected')
  await page.getByRole('checkbox', { name: /checked the steps/ }).check()
  await click('Publish decision tree')
  await button('Open published playbook').waitFor()
  const recipient = await open(reader, 390)
  await recipient.getByRole('button', { name: 'Inspect ' + revised, exact: true }).waitFor()
  assert.ok(!(await recipient.locator('main').innerText()).includes(original))
  assert.equal(await recipient.getByText('A manager must approve the quote.', { exact: true }).count(), 1)
  assert.equal(await recipient.getByText('Interview evidence').count(), 0)
  await capture(recipient, 'reader')
  // An existing task can keep older text, but edits to that field follow today's policy.
  const legacy = await store.read(client)
  const oldTitle = revised + ' \u{1F4CB}'
  legacy.pilot.studies[0].interview.tree[0].text = oldTitle
  await store.save(legacy, legacy.revision)
  await page.reload()
  await click('Interview')
  const taskName = page.getByRole('textbox', { name: /^Action at start/ })
  assert.equal(await taskName.inputValue(), oldTitle)
  assert.equal(await taskName.getAttribute('aria-invalid'), null)
  await page.getByRole('textbox', { name: 'Why this assignment' }).fill('Manager approval is required before sending.')
  assert.ok(await button('Save draft edits').isEnabled())
  await taskName.fill('Updated ' + oldTitle)
  assert.ok(await button('Save draft edits').isDisabled())
  assert.equal(await taskName.getAttribute('aria-invalid'), 'true')
  await taskName.fill(oldTitle)
  await click('Save draft edits')
  await page.getByText('Draft edits saved.', { exact: true }).waitFor()
  await page.getByRole('checkbox', { name: /checked the steps/ }).check()
  await click('Publish decision tree')
  await button('Open published playbook').waitFor()
  const updated = (await store.read(client)).pilot.studies[0].publications.at(-1).tree[0]
  assert.equal(updated.text, oldTitle)
  assert.equal(updated.rationale, 'Manager approval is required before sending.')
  assert.deepEqual(requests, [[original], [revised]])
  assert.deepEqual(errors, [])
  console.log('Verified changed walkthrough, review, corrected source and reader publication.')
} finally {
  await browser?.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(resolve => server.close(resolve))
  await rm(folder, { recursive: true, force: true })
}
