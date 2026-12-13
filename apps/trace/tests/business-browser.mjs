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
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import('playwright')
const folder = await mkdtemp(join(tmpdir(), 'trace-business-'))
const store = fileStore(folder)
const email = 'owner@example.test'
const identity = { uid: email, email }
const scenarios = [
  { type: 'Plumber', service: 'Drain cleaning', label: 'Plumbing', width: 1280,
    job: 'Prepare the next day’s route', start: 'The day’s bookings close', end: 'The crew has a route',
    opening: 'How did you plan the route after the last booking came in?',
    followup: 'What did you check before giving the crew its route?',
    fact: 'I compare the booking addresses and confirm the route with the crew.',
    idea: 'Group the booked addresses by area for review.', human: 'Check each stop and approve the route.' },
  { type: 'Painting contractor', service: 'Interior painting', label: 'Painting', width: 390,
    job: 'Order materials', start: 'A job is approved', end: 'The order is confirmed',
    opening: 'What did you do to order materials for the last approved job?',
    followup: 'What information did you use to check the order?',
    fact: 'I check the materials list against stock and approve the order.',
    idea: 'Compare the materials list with the stock record.', human: 'Confirm quantities and approve the order.' },
  { type: 'Hair salon', service: 'Haircuts', label: 'Salon', width: 320,
    job: 'Fill a cancellation', start: 'A client cancels', end: 'The opening is filled',
    opening: 'What happened the last time a client cancelled?',
    followup: 'How did you decide who to contact about the opening?',
    fact: 'I review the waiting list and call a client to confirm the appointment.',
    idea: 'Draft a shortlist from the waiting list for this opening.', human: 'Check the list and confirm the appointment with the client.' },
]

// The adapter tests exercise provider requests. These replies exercise the product around them.
async function suggest(input) {
  const sample = scenarios.find(s => s.type === input.profile.type)
  assert.equal(input.workflow.name, sample.job)
  if (input.exploreTopic) {
    assert.ok(['Tools and information', 'What needs my approval?'].includes(input.exploreTopic))
    return { question: input.history.length ? 'Where do you need to make the final decision yourself?' : sample.followup, tree: [] }
  }
  if (!input.history.length) return { question: sample.opening, tree: [] }
  assert.deepEqual(input.history[0], { question: sample.followup, answer: sample.fact })
  const revised = input.history.length === 2
  return { question: '', tree: [{
    path: '', text: sample.job, quote: sample.fact, handling: revised ? 'human' : 'shared',
    humanWork: sample.human, agentWork: revised ? '' : sample.idea,
    rationale: revised ? 'The owner handles this task directly.' : 'The owner makes the final decision after checking the prepared information.',
  }] }
}
const { server } = makeServer(store, fileURLToPath(new URL('../dist/', import.meta.url)), {
  async sendCode() {},
  async verify() { return randomUUID() },
  async identify() { return identity },
}, suggest)
const errors = []
let browser

async function checkPage(page, name) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  if (process.env.TRACE_REVIEW_SHOTS) await page.screenshot({
    path: join(process.env.TRACE_REVIEW_SHOTS, name + '.png'), fullPage: true, animations: 'disabled',
  })
}

async function checkBlockedStorage(origin, client) {
  for (const failure of ['read', 'write']) {
    const page = await browser.newPage({ viewport: { width: 320, height: 810 } })
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    await page.addInitScript(failure => {
      if (failure === 'read') Object.defineProperty(window, 'sessionStorage', {
        get() { throw new DOMException('Blocked', 'SecurityError') },
      })
      else Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
    }, failure)
    await page.goto(origin + '/pilot/' + client)
    if (failure === 'write') {
      await page.getByLabel('Email address').fill(email)
      await page.getByRole('button', { name: 'Email me a code' }).click()
      await page.getByLabel('Sign-in code').fill('123456')
      await page.getByRole('button', { name: 'Open workspace' }).click()
    } else {
      await page.getByRole('button', { name: 'Try again' }).waitFor()
    }
    await page.getByText(/Trace needs tab storage/).waitFor()
    assert.equal(await page.locator('.pilot-workspace').count(), 0)
    await checkPage(page, 'Storage-' + failure)
    await page.close()
  }
}

async function checkLegacyEdits(page, client) {
  // Seed text from before the emoji restriction. All edits still use the application.
  const row = await store.read(client)
  const study = row.pilot.studies[0]
  study.name += ' \u{1f4cb}'
  study.interview.profile.business += ' \u{1f527}'
  study.interview.notes = 'Check addresses before grouping them into routes. \u{1f4cb}'
  study.participants = [{ name: 'Pat', role: 'Owner' }, { name: 'Jo \u{1f527}', role: 'Plumber' }]
  study.drafts.push({ email, uid: identity.uid, steps: 'Call the crew. \u{1f4de}', done: false, exception: '' })
  await store.save(row, row.revision)
  await page.reload()
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  await click('Edit business profile and notes')
  await click('Continue')
  await click('Continue')
  const notes = page.getByRole('textbox', { name: /Interview notes/ })
  assert.equal(await notes.getAttribute('aria-invalid'), null)
  await notes.fill(study.interview.notes + ' More.')
  assert.ok(await button('Save interview notes').isDisabled())
  await notes.fill(study.interview.notes)
  await click('Resume interview')

  await page.getByText('Interview participants (2)', { exact: true }).click()
  await click('Edit participants')
  await click('Remove Pat')
  await click('Add participant')
  const duplicate = page.locator('.participant-row').last().getByLabel('Name')
  await duplicate.fill(study.participants[1].name)
  assert.ok(await duplicate.evaluate(field => field.validity.customError))
  await page.locator('.participant-row').last().getByRole('button').click()
  await page.getByLabel('Role in the work').fill('Lead plumber')
  await click('Save participants')
  await click('Edit workflow details')
  await page.getByLabel('What starts').fill('Dispatch closes the schedule')
  await click('Save workflow details')
  await click('Walkthrough')
  await page.getByLabel('When does the job go differently?').fill('If the crew is unavailable, call dispatch.')
  await click('Submit walkthrough')
  await button('Edit your walkthrough').waitFor()
  const result = (await store.read(client)).pilot.studies[0]
  assert.equal(result.interview.notes, study.interview.notes)
  assert.deepEqual(result.participants, [{ name: study.participants[1].name, role: 'Lead plumber' }])
  assert.equal(result.name, study.name)
  assert.equal(result.start, 'Dispatch closes the schedule')
  assert.equal(result.submissions[0].steps, study.drafts[0].steps)
  assert.equal(result.submissions[0].exception, 'If the crew is unavailable, call dispatch.')
}

async function checkScenario(sample, origin) {
  const client = randomUUID()
  await provision(store, client, sample.label + ' team', email, 1, randomUUID())
  if (sample === scenarios[0]) await checkBlockedStorage(origin, client)
  const page = await browser.newPage({ viewport: { width: sample.width, height: 900 } })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value)
  const heading = name => page.getByRole('heading', { name, exact: true }).waitFor()
  const snapshot = suffix => checkPage(page, sample.label + '-' + suffix)
  const saved = async () => (await store.read(client)).pilot.studies[0].interview
  await page.goto(origin + '/pilot/' + client)
  await page.getByLabel('Email address').fill(email)
  await click('Email me a code')
  await page.getByLabel('Sign-in code').fill('123456')
  await click('Open workspace')
  await fill('Business type', sample.type)
  await fill('Location', 'Athens')
  await click('Save and continue')
  const services = page.getByLabel('Service lines', { exact: true })
  assert.equal(await services.inputValue(), '')
  await fill('Service lines', 'Custom work')
  await click(sample.service)
  assert.equal(await services.inputValue(), 'Custom work, ' + sample.service)
  await click(sample.service)
  assert.equal(await services.inputValue(), 'Custom work')
  await services.fill('')
  await click(sample.service)
  assert.equal(await services.inputValue(), sample.service)
  await snapshot('team')
  await fill('Team size', 'Just me')
  await fill('Roles', 'Owner')
  await click('Save company profile')
  await page.getByText(sample.label + ' example', { exact: true }).click()
  assert.equal(await page.getByLabel('Workflow name').inputValue(), '')
  await fill('Workflow name', sample.job)
  await page.getByLabel('What starts').fill(sample.start)
  await page.getByLabel('How do you know').fill(sample.end)
  await snapshot('setup')
  await click('Use 1 credit and start')
  await click('Start guided interview')
  await heading(sample.opening)
  const answer = page.getByRole('textbox', { name: /^Your answer/ })
  assert.equal(await answer.inputValue(), '')
  await snapshot('opening')
  await page.getByText('Ask me a different question', { exact: true }).click()
  await click('Tools and information')
  assert.equal(await answer.inputValue(), '')
  await snapshot('topic')
  await click('Ask about this topic')
  await heading(sample.followup)
  assert.equal(await page.locator('.explore-topic').getAttribute('open'), null)
  assert.equal(await answer.inputValue(), '')
  assert.deepEqual((await saved()).history, [])
  await answer.fill(sample.fact)
  await click('Save answer')
  await heading('Suggested first test')
  const draft = await saved()
  assert.deepEqual(draft.history, [{ question: sample.followup, answer: sample.fact }])
  await page.getByText('Check the source and reasoning', { exact: true }).click()
  await page.getByText('Estimate time saved', { exact: true }).click()
  await fill('Cases per month', '120')
  await fill('Usual minutes per case', '8')
  const estimate = page.locator('.trial-estimate output')
  for (const [time, expected] of [['10', '4 extra hours'], ['8', '0 minutes saved'], ['5', '6 hours saved']]) {
    await fill('AI trial minutes per case', time)
    assert.ok((await estimate.innerText()).includes(expected + ' per month'))
  }
  await snapshot('impact')
  const revisit = async () => {
    await page.getByText('Explore a gap in this draft', { exact: true }).click()
    await page.getByLabel('Choose a topic or write your own').fill('What needs my approval?')
    await click('Ask about this topic')
    await heading('Where do you need to make the final decision yourself?')
  }
  await revisit()
  await page.reload()
  await button('Keep current draft').waitFor()
  await snapshot('review')
  await click('Keep current draft')
  await heading('Suggested first test')
  assert.deepEqual(await saved(), draft)
  await revisit()
  await answer.fill('I handle this task directly.')
  page.once('dialog', dialog => dialog.dismiss())
  await click('Use answer and redraft')
  assert.deepEqual((await saved()).tree, draft.tree)
  page.once('dialog', dialog => dialog.accept())
  await click('Use answer and redraft')
  await heading('Check the instructions')
  await page.getByText(/on your own or with a teammate/).waitFor()
  await page.getByRole('checkbox', { name: /checked the steps/ }).waitFor()
  assert.equal(await page.getByText('Estimate time saved', { exact: true }).count(), 0)
  const row = (await store.read(client)).pilot
  assert.equal(row.credits, 0)
  assert.equal(row.studies[0].interview.history.length, 2)
  assert.equal(row.studies[0].publications.length, 0)
  await snapshot('human')
  await click('Restore previous draft')
  await heading('Suggested first test')
  assert.deepEqual((await saved()).tree, draft.tree)
  assert.equal((await saved()).history.length, 2)
  if (sample === scenarios[0]) await checkLegacyEdits(page, client)
  await page.close()
  console.log('Verified ' + sample.label + ' at ' + sample.width + 'px')
}

try {
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ headless: true, executablePath: process.env.TRACE_BROWSER_EXECUTABLE })
  for (const sample of scenarios) await checkScenario(sample, 'http://127.0.0.1:' + server.address().port)
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(resolve => server.close(resolve))
  await rm(folder, { recursive: true, force: true })
}
