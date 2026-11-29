import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { makeServer } from '../server/http.ts'
import { provision } from '../server/pilot.ts'
import { fileStore } from '../server/store.ts'

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright')
const folder = await mkdtemp(join(tmpdir(), 'trace-pilot-browser-'))
const clientId = randomUUID()
const ownerEmail = 'owner@example.test'
const contributorEmail = 'estimator@example.test'
const readerEmail = 'crew@example.test'
const requested = new Set()
const tokens = new Map()
const store = fileStore(folder)
const { server } = makeServer(store, fileURLToPath(new URL('../dist/', import.meta.url)), {
  async sendCode(email) { requested.add(email) },
  async verify(email, code) {
    assert.ok(requested.delete(email))
    assert.equal(code, '123456')
    const token = randomUUID()
    tokens.set(token, { uid: email, email })
    return token
  },
  async identify(token) { assert.ok(tokens.has(token)); return tokens.get(token) },
})
let browser
try {
  await provision(store, clientId, 'Painting team', ownerEmail, 1, randomUUID())
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port
  const workspace = origin + '/pilot/' + clientId
  browser = await chromium.launch({ headless: true, executablePath: process.env.TRACE_BROWSER_EXECUTABLE })
  const errors = []
  async function signIn(email, url, width) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(url)
    await page.getByLabel('Email address').fill(email)
    await page.getByRole('button', { name: 'Email me a code' }).click()
    await page.getByLabel('Sign-in code').fill('123456')
    await page.getByRole('button', { name: 'Open workspace' }).click()
    return page
  }
  const owner = await signIn(ownerEmail, workspace, 1280)
  await owner.getByRole('button', { name: 'Start a workflow' }).click()
  await owner.getByLabel('Workflow name').fill('Book the site visit')
  await owner.getByLabel('What starts').fill('A homeowner asks for a quote.')
  await owner.getByLabel('How do you know').fill('The visit is on the calendar.')
  await owner.getByRole('button', { name: 'Use 1 credit and start' }).click()
  await owner.getByRole('heading', { name: 'Book the site visit' }).waitFor()
  const study = owner.url()
  const main = 'Check the address.\nRequest photos.\nSchedule the visit.'
  await owner.getByLabel('Walk me through').fill(main)
  await owner.getByRole('button', { name: 'Save and continue' }).click()
  await owner.getByLabel('When does the job go differently').fill('Get photos before booking.')
  await owner.getByRole('button', { name: 'Submit walkthrough' }).click()
  await owner.getByRole('heading', { name: 'Your submitted account' }).waitFor()
  await owner.getByRole('button', { name: 'Team', exact: true }).click()
  async function invite(email, role) {
    await owner.getByLabel('Email address').fill(email)
    await owner.getByRole('combobox', { name: 'Access' }).selectOption(role)
    await owner.getByRole('button', { name: 'Grant access' }).click()
    await owner.getByText(email, { exact: true }).waitFor()
  }
  await invite(contributorEmail, 'contributor')
  const contributor = await signIn(contributorEmail, study, 390)
  await contributor.getByLabel('Walk me through').fill('Look up the customer and choose a time.')
  await contributor.getByRole('button', { name: 'Save draft' }).click()
  await contributor.getByText('Draft saved.', { exact: false }).waitFor()
  await contributor.reload()
  await contributor.getByLabel('When does the job go differently').fill('A returning customer can book first.')
  await contributor.getByRole('button', { name: 'Submit walkthrough' }).click()
  await contributor.getByRole('heading', { name: 'Your submitted account' }).waitFor()
  assert.equal(await contributor.getByRole('button', { name: 'Team', exact: true }).count(), 0)
  await owner.reload()
  await owner.getByRole('button', { name: 'Compare', exact: true }).click()
  await owner.getByRole('button', { name: 'When the job goes differently' }).click()
  await owner.getByText('A returning customer can book first.', { exact: true }).waitFor()
  await owner.getByLabel('When does this exception apply').fill('Returning customer')
  await owner.getByLabel('What should the teammate do').fill('Book first and collect photos later.')
  await owner.getByRole('button', { name: 'Save decision' }).click()
  await owner.getByText('Decision draft saved.').waitFor()
  await owner.getByRole('button', { name: 'Playbook', exact: true }).click()
  await owner.getByRole('button', { name: 'Publish version 1' }).click()
  await owner.getByText('Playbook published.', { exact: false }).waitFor()
  await owner.getByRole('button', { name: 'Team', exact: true }).click()
  await invite(readerEmail, 'reader')
  const reader = await signIn(readerEmail, study, 375)
  await reader.getByRole('heading', { name: 'Team playbook' }).waitFor()
  await reader.getByText('Book first and collect photos later.', { exact: true }).waitFor()
  assert.equal(await reader.getByText(contributorEmail).count(), 0)
  assert.ok(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await owner.goto(workspace)
  await owner.getByText('0 workflow credits').waitFor()
  assert.equal(await owner.getByRole('button', { name: 'Start a workflow' }).count(), 0)
  await owner.getByRole('link', { name: /Book the site visit/ }).click()
  await owner.getByRole('button', { name: 'Compare', exact: true }).click()
  await owner.setViewportSize({ width: 375, height: 800 })
  assert.ok(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Passed customer pilot: one credit, mobile draft/resume, two accounts, publication and private reader access.')
} finally {
  await browser?.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(resolve => server.close(resolve))
  await rm(folder, { recursive: true, force: true })
}
