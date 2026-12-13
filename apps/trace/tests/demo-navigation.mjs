import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { preview } from 'vite'

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright')
// Run after npm run build:trace so this exercises the production bundle.
const server = await preview({
  configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
  preview: { host: '127.0.0.1', port: 0 },
})
let browser
try {
  const origin = new URL(server.resolvedUrls.local[0]).origin
  browser = await chromium.launch({ executablePath: process.env.TRACE_BROWSER_EXECUTABLE })
  const context = await browser.newContext()
  context.setDefaultTimeout(60_000)
  await context.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  const page = await context.newPage()
  const link = name => page.getByRole('link', { name, exact: true })
  const button = name => page.getByRole('button', { name, exact: true })
  const heading = name => page.getByRole('heading', { name, exact: true })

  // With unavailable storage the example can only retain edits within the document.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Storage blocked', 'SecurityError') } })
  })
  await page.goto(origin + '/demo/walkthrough/', { waitUntil: 'domcontentloaded' })
  const badQuote = 'Check the photos \u{1F4F7}'
  const ownerAnswer = page.getByRole('textbox')
  const sample = await ownerAnswer.inputValue()
  await ownerAnswer.fill(badQuote)
  await page.getByRole('alert').filter({ hasText: /Remove emoji/ }).waitFor()
  assert.equal(await ownerAnswer.inputValue(), badQuote)
  assert.ok(await button('Continue as estimator').isDisabled())
  await ownerAnswer.fill(sample)
  await button('Continue as estimator').click()
  const quote = 'I offer a visit to returning customers before collecting photos.'
  await page.getByRole('textbox').fill(quote)
  await button('Compare accounts').click()
  await link('Automation map').click()
  await link('Open workflow').click()
  await heading('Where the accounts differ').waitFor()
  const retained = await page.getByText(quote, { exact: true }).count()
  await page.goBack()
  await heading('Automation map').waitFor()
  await page.goBack()
  assert.deepEqual({ retained, back: new URL(page.url()).pathname }, { retained: 1, back: '/demo/compare/' })
  await heading('Where the accounts differ').waitFor()
  await page.goForward()
  await heading('Automation map').waitFor()
  await link('Quote request to site visit').click()
  await page.getByText(quote, { exact: true }).waitFor()
  await button('Restart demo').click()
  await link('Compare accounts').click()
  assert.equal(await page.getByText(quote, { exact: true }).count(), 0)

  await link('Resolve exception').click()
  await page.getByRole('textbox').fill('a repeat customer \u{1F4F7}')
  await page.getByRole('alert').filter({ hasText: /Remove emoji/ }).waitFor()
  assert.ok(await button('Confirm rule').isDisabled())
  await page.getByRole('textbox').fill('a repeat customer with account #12')
  assert.ok(await button('Confirm rule').isEnabled())

  const fresh = await context.newPage()
  await fresh.goto(origin + '/demo/map/', { waitUntil: 'domcontentloaded' })
  await fresh.getByRole('button', { name: 'Book the site visit', exact: true }).click()
  const open = fresh.getByRole('link', { name: 'Open workflow' })
  const [popup] = await Promise.all([context.waitForEvent('page'), open.click({ modifiers: ['ControlOrMeta'] })])
  await popup.getByRole('heading', { name: 'Book the site visit' }).waitFor()
  assert.equal(new URL(fresh.url()).pathname, '/demo/map/')
  await popup.close()
  await open.click()
  await fresh.getByRole('heading', { name: 'Book the site visit' }).waitFor()
  await fresh.getByRole('button', { name: 'Receive quote request' }).click()
  await fresh.reload()
  await fresh.getByRole('heading', { name: 'Receive quote request' }).waitFor()
  console.log('Presenter demo passed history, storage fallback, restart, new-tab and refresh checks.')
} finally {
  await browser?.close()
  await server.close()
}
