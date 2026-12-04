import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { makeServer } from '../server/http.ts'
import { provision } from '../server/pilot.ts'
import { fileStore } from '../server/store.ts'
import { answer, generateInterview, notes, profile, question, tree } from './interview-fixture.mjs'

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
}, generateInterview)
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
  await owner.getByRole('heading', { name: 'Tell us about your company' }).waitFor()
  await owner.route('**/api/pilot/*/website', route => route.fulfill({ json: {
    website: 'https://painting.example.com', suggestions: [
      { field: 'business', value: profile.business, source: 'https://painting.example.com/about' },
      { field: 'services', value: profile.services, source: 'https://painting.example.com/services' },
    ],
  } }))
  await owner.getByLabel('Company website').fill('painting.example.com')
  await owner.getByRole('button', { name: 'Search website' }).click()
  await owner.getByRole('button', { name: 'Use Business name' }).waitFor()
  assert.notEqual(await owner.getByLabel('Business name', { exact: true }).inputValue(), profile.business)
  assert.equal(await owner.getByRole('link', { name: 'Source for Business name' }).getAttribute('href'), 'https://painting.example.com/about')
  await owner.getByRole('button', { name: 'Use Business name' }).click()
  await owner.getByRole('button', { name: 'Use Service lines' }).click()
  await owner.getByLabel('Business type', { exact: true }).fill(profile.type)
  await owner.getByLabel('Location', { exact: true }).fill(profile.location)
  await owner.getByRole('button', { name: 'Save and continue' }).click()
  await owner.getByLabel('Service lines', { exact: true }).waitFor()
  await owner.reload()
  assert.equal(await owner.getByLabel('Service lines', { exact: true }).inputValue(), profile.services)
  await owner.getByLabel('Team size', { exact: true }).fill(profile.employees)
  await owner.getByLabel('Roles', { exact: true }).fill(profile.roles)
  await owner.getByRole('button', { name: 'Add participant' }).click()
  await owner.getByLabel('Name', { exact: true }).fill('Alex')
  await owner.getByLabel('Role in the work').fill('Estimator')
  await owner.getByRole('button', { name: 'Save company profile' }).click()
  await owner.getByLabel('Workflow name').fill('Book the site visit')
  await owner.getByLabel('What starts').fill('A homeowner asks for a quote.')
  await owner.getByLabel('How do you know').fill('The visit is on the calendar.')
  await owner.getByRole('button', { name: 'Use 1 credit and start' }).click()
  await owner.getByRole('heading', { name: 'Book the site visit' }).waitFor()
  const study = owner.url()
  await owner.getByRole('button', { name: 'Start guided interview' }).click()
  await owner.getByRole('heading', { name: question }).waitFor()
  await owner.reload()
  await owner.getByRole('heading', { name: question }).waitFor()
  assert.equal(await owner.getByRole('button', { name: 'Finish with the answers so far' }).count(), 0)
  await owner.getByText('Interview participants (1)', { exact: true }).click()
  await owner.getByText('Alex', { exact: true }).waitFor()
  await owner.getByRole('button', { name: 'Walkthrough', exact: true }).click()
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
  await owner.getByRole('button', { name: 'Interview', exact: true }).click()
  await owner.getByRole('button', { name: 'Edit business profile and notes' }).click()
  await owner.getByLabel('Business name').fill(profile.business)
  const businessType = owner.getByLabel('Business type', { exact: true })
  await owner.getByRole('button', { name: 'Field service', exact: true }).click()
  assert.equal(await businessType.inputValue(), 'Field service')
  await businessType.fill(profile.type)
  assert.equal(await owner.getByRole('button', { name: 'Field service', exact: true }).getAttribute('aria-pressed'), 'false')
  await owner.getByLabel('Location').fill(profile.location)
  await owner.getByRole('button', { name: 'Save and continue' }).click()
  const services = owner.getByLabel('Service lines', { exact: true })
  await services.fill(profile.services)
  const maintenance = owner.getByRole('button', { name: 'Maintenance', exact: true })
  await maintenance.click()
  assert.equal(await services.inputValue(), profile.services + ', Maintenance')
  await maintenance.click()
  assert.equal(await services.inputValue(), profile.services)
  await maintenance.click()
  await owner.getByRole('button', { name: '2–10', exact: true }).click()
  assert.equal(await owner.getByLabel('Team size', { exact: true }).inputValue(), '2–10')
  await owner.getByLabel('Roles', { exact: true }).fill(profile.roles)
  await owner.getByRole('button', { name: 'Owner', exact: true }).click()
  assert.equal(await owner.getByLabel('Roles', { exact: true }).inputValue(), profile.roles + ', Owner')
  await owner.getByRole('button', { name: 'Save and continue' }).click()
  await owner.getByLabel('Interview notes').fill(notes)
  await owner.getByRole('button', { name: 'Save interview notes' }).click()
  await owner.getByRole('button', { name: 'Suggest a follow-up' }).click()
  await owner.getByText(question, { exact: true }).waitFor()
  await owner.reload()
  await owner.getByText(question, { exact: true }).waitFor()
  await owner.getByLabel('Your answer').fill(answer)
  await owner.getByRole('button', { name: 'Save answer' }).click()
  const edited = 'Assign to the estimator on call.'
  const handoff = 'Confirm the proposed estimator has capacity.'
  const rationale = 'The schedule can change during the day.'
  await owner.getByRole('button', { name: 'Inspect ' + tree[1].text, exact: true }).click()
  await owner.getByRole('combobox', { name: 'Task handling' }).selectOption('shared')
  await owner.getByLabel('Human responsibility', { exact: true }).fill(handoff)
  await owner.getByRole('textbox', { name: /^Why this assignment/ }).fill(rationale)
  await owner.getByRole('textbox', { name: 'Action at Y', exact: true }).fill(edited)
  assert.equal(await owner.getByRole('textbox', { name: /^Agent responsibility/ }).inputValue(), tree[1].agentWork)
  assert.ok(await owner.getByRole('button', { name: 'Publish decision tree' }).isDisabled())
  assert.ok(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await reader.reload()
  await reader.getByText('Book first and collect photos later.', { exact: true }).waitFor()
  assert.equal(await reader.getByText(edited).count(), 0)
  await owner.getByRole('checkbox', { name: /reviewed each branch/i }).check()
  await owner.getByRole('button', { name: 'Publish decision tree' }).click()
  await owner.getByText('Published as version 2', { exact: true }).waitFor()
  await reader.reload()
  await reader.getByRole('button', { name: 'Inspect ' + edited, exact: true }).click()
  const taskDetails = reader.getByRole('region', { name: 'Task details' })
  await taskDetails.getByText(handoff, { exact: true }).waitFor()
  await taskDetails.getByText(tree[1].agentWork, { exact: true }).waitFor()
  await taskDetails.getByText(rationale, { exact: true }).waitFor()
  const nextTask = tree.find(node => node.path === 'YS')
  const workflowMap = reader.getByRole('region', { name: 'Workflow map' })
  await workflowMap.getByText('Next', { exact: true }).waitFor()
  await workflowMap.getByRole('button', { name: 'Inspect ' + nextTask.text }).click()
  await taskDetails.getByText(nextTask.humanWork).waitFor()
  await taskDetails.getByText(/Yes › Next/).waitFor()
  const noTask = tree.find(node => node.path === 'N')
  await workflowMap.getByRole('button', { name: 'Inspect ' + noTask.text }).click()
  await taskDetails.getByText(noTask.humanWork).waitFor()
  assert.equal(await reader.getByRole('combobox', { name: 'Task handling' }).count(), 0)
  assert.equal(await reader.getByText(notes).count(), 0)
  assert.ok(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Simulate a workspace containing a playbook saved before handling assignments existed.
  const data = await store.read(clientId)
  const original = data.pilot.studies[0]
  const oldTree = [{ path: '', text: 'Call the delivery contact.' }]
  const oldStudy = {
    ...original, id: randomUUID(), name: 'Dispatch the delivery', interview: undefined,
    start: 'Dispatch is requested', end: 'Contact reached', members: [], drafts: [], submissions: [],
    publications: [{
      version: 1, date: '2026-01-08T12:00:00Z', tree: oldTree, standard: '', condition: '', instruction: '',
    }],
  }
  data.pilot.studies.push(oldStudy)
  await store.save(data, data.revision)
  await owner.setViewportSize({ width: 1280, height: 900 })
  await owner.goto(workspace)
  await owner.getByRole('button', { name: 'Automation map', exact: true }).click()
  await owner.getByRole('heading', { name: 'Automation map', exact: true }).waitFor()
  for (const [category, count] of Object.entries({ Agent: 1, 'Agent + human': 1, Human: 2, Unassessed: 1 })) {
    const filter = owner.getByRole('button', { name: category, exact: true })
    assert.match(await filter.innerText(), new RegExp('\\b' + count + '\\b'))
  }
  await owner.getByRole('button', { name: edited, exact: true }).click()
  await owner.getByText(handoff, { exact: true }).waitFor()
  await owner.getByText(tree[1].agentWork, { exact: true }).waitFor()
  await owner.getByRole('link', { name: 'Open workflow' }).click()
  assert.equal(await owner.getByRole('textbox', { name: 'Action at Y', exact: true }).inputValue(), edited)
  assert.equal(await owner.getByRole('textbox', { name: /^Human responsibility/ }).inputValue(), handoff)
  await owner.goto(workspace)
  await owner.getByRole('button', { name: 'Automation map', exact: true }).click()
  await owner.getByRole('button', { name: 'Unassessed', exact: true }).click()
  await owner.getByRole('button', { name: oldTree[0].text, exact: true }).click()
  await owner.getByText('This task is awaiting an assignment.', { exact: true }).waitFor()
  assert.equal(await owner.getByRole('button', { name: edited, exact: true }).count(), 0)
  await owner.setViewportSize({ width: 375, height: 800 })
  assert.ok(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await owner.getByRole('button', { name: 'Agent + human', exact: true }).click()
  const returnToCoverage = owner.getByRole('button', { name: 'Return to coverage' })
  await returnToCoverage.click()
  assert.ok(await owner.getByRole('button', { name: edited, exact: true }).evaluate(el => el === document.activeElement))
  await owner.getByRole('button', { name: 'Clear filter' }).click()
  await returnToCoverage.click()
  assert.ok(await owner.getByRole('button', { name: oldTree[0].text, exact: true }).evaluate(el => el === document.activeElement))
  await owner.getByRole('link', { name: oldStudy.name, exact: true }).click()
  await owner.getByRole('heading', { name: 'Team playbook' }).waitFor()
  await reader.goto(workspace)
  await reader.getByRole('heading', { name: 'Your workflows', exact: true }).waitFor()
  assert.equal(await reader.getByRole('button', { name: 'Automation map', exact: true }).count(), 0)
  assert.deepEqual(errors, [])
  console.log('Passed mobile interview, owner-reviewed assignments, reader publication, portfolio filters and task drill-down.')
} finally {
  await browser?.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(resolve => server.close(resolve))
  await rm(folder, { recursive: true, force: true })
}
