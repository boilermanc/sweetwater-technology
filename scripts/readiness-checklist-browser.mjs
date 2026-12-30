import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');
const screenshots = process.env.READINESS_SCREENSHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const endpoint = 'https://contact.example.invalid/checklist';
const mobile = { width: 360, height: 740 };
const desktop = { width: 1280, height: 900 };
const route = '/resources/2027-readiness-checklist/';

async function checkChecklist(enabled, siteKey = 'local-only') {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: {
      noDiscovery: true,
      include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'lucide-react', 'framer-motion', '@supabase/supabase-js'],
    },
    envFile: false,
    define: {
      'import.meta.env.VITE_READINESS_CHECKLIST_ENABLED': JSON.stringify(String(enabled)),
      'import.meta.env.VITE_HOME_CONTACT_URL': JSON.stringify(endpoint),
      'import.meta.env.VITE_BOOKING_TURNSTILE_SITE_KEY': JSON.stringify(siteKey),
      'import.meta.env.VITE_BOOKING_MOCK': JSON.stringify('false'),
    },
  });
  const pending = Promise.withResolvers();
  try {
    await server.listen();
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    const page = await browser.newPage({ viewport: mobile, serviceWorkers: 'block' });
    const requests = [];
    const errors = [];
    let widgetLoads = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async interception => {
      const request = interception.request();
      if (new URL(request.url()).origin === origin) return interception.continue();
      if (request.url() === 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit') {
        widgetLoads++;
        return interception.fulfill({ contentType: 'application/javascript', body: '(' + installWidget.toString() + ')()' });
      }
      if (request.url() !== endpoint) return interception.abort();
      const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' };
      if (request.method() === 'OPTIONS') return interception.fulfill({ status: 204, headers });
      const body = request.postDataJSON();
      requests.push(body);
      if (requests.length === 1) return interception.fulfill({ headers, json: { accepted: true, requestId: 'wrong' } });
      if (requests.length <= 4) return interception.fulfill({ headers, status: 503, json: { accepted: false } });
      await pending.promise;
      return interception.fulfill({ headers, json: { accepted: true, requestId: body.requestId } });
    });
    function installWidget() {
      let count = 0;
      window.turnstile = {
        render(host, options) {
          if (options.sitekey !== 'local-only') throw new Error('Wrong site key');
          window.expireChallenge = options['expired-callback'];
          window.failChallenge = options['error-callback'];
          const check = document.createElement('button');
          check.type = 'button';
          check.id = 'security-' + ++count;
          check.textContent = 'Test ' + options.action;
          check.style.cssText = 'width:300px;height:65px;background:white;border:1px solid silver';
          check.onclick = () => options.callback(check.id);
          host.append(check);
          return check.id;
        },
        remove(id) { document.getElementById(id)?.remove(); },
      };
    }
    const screenshot = async name => {
      if (screenshots) await page.screenshot({ path: join(screenshots, name + '.png'), animations: 'disabled' });
    };
    const cta = page.getByRole('link', { name: 'Get the free PDF', exact: true });
    const checklist = page.locator('#checklist');
    const signup = page.locator('#get-checklist');
    const form = signup.getByRole('form');
    const boxes = checklist.getByRole('checkbox');
    const visibleWidth = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'horizontal overflow');
    const checkScore = async (score, range) => {
      assert.equal(await checklist.getByRole('status').textContent(), `Your score: ${score} out of 24`);
      assert.ok((await checklist.locator('[aria-current=true]').innerText()).startsWith(range));
    };
    const params = new URLSearchParams({
      utm_source: ' social ', utm_medium: 'post', utm_campaign: '2027', utm_content: 'x'.repeat(110),
      src: '  ' + 'y'.repeat(110) + '  ', extra: 'ignore',
    });
    await page.goto(origin + route + '?' + params, { waitUntil: 'commit', timeout: 90000 });
    await cta.waitFor({ timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await visibleWidth();
    const rect = await cta.boundingBox();
    assert.ok(rect.y >= 0 && rect.y + rect.height <= mobile.height, 'PDF CTA must be above the fold');
    assert.equal(await page.evaluate(() => scrollY), 0);
    await screenshot(enabled && siteKey ? 'mobile' : 'mobile-off');
    await cta.click();
    assert.ok(page.url().endsWith('#get-checklist'));
    assert.ok((await signup.boundingBox()).y >= 68, 'signup heading clears the fixed navigation');
    assert.ok((await page.getByRole('group', { name: 'Page controls' }).boundingBox()).y >= mobile.height, 'controls must not cover form fields on mobile');
    await screenshot(enabled && siteKey ? 'mobile-form' : 'mobile-fallback');
    assert.equal(await boxes.count(), 24);
    await checkScore(0, '0 to 9');
    if (!enabled || !siteKey) {
      assert.equal(widgetLoads, 0);
      assert.equal(await form.count(), 0);
      assert.equal(await signup.locator('a[href^="mailto:team@sweetwater.technology"]').count(), 1);
      await boxes.first().press('Space');
      await checkScore(1, '0 to 9');
      assert.equal(requests.length, 0);
    } else {
      const choices = form.getByRole('group', { name: 'Optional emails' });
      const followups = choices.getByRole('checkbox', { name: /Send me tips on putting this checklist into action/ });
      const newsletter = choices.getByRole('checkbox', { name: /Subscribe to the Sweetwater Technology newsletter/ });
      assert.equal(await followups.isChecked(), false);
      assert.equal(await newsletter.isChecked(), false);
      await choices.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await visibleWidth();
      await screenshot('mobile-email-choices');
      await newsletter.press('Space');
      assert.equal(await newsletter.isChecked(), true);
      assert.equal(await followups.isChecked(), false);
      await newsletter.press('Space');
      await page.getByRole('link', { name: 'Fill it out here' }).click();
      assert.ok(page.url().endsWith('#checklist'));
      await boxes.first().press('Space');
      await checkScore(1, '0 to 9');
      for (const [score, range] of [[9, '0 to 9'], [10, '10 to 17'], [17, '10 to 17'], [18, '18 to 24'], [24, '18 to 24']]) {
        await boxes.evaluateAll((items, count) => items.slice(0, count).forEach(box => { if (!box.checked) box.click(); }), score);
        await checkScore(score, range);
      }
      await checklist.getByRole('heading', { name: 'Score ranges' }).evaluate(el => el.scrollIntoView({ block: 'center' }));
      await screenshot('mobile-ranges');
      await page.setViewportSize(desktop);
      await page.evaluate(() => window.scrollTo(0, 0));
      await visibleWidth();
      await screenshot('desktop');
      await cta.click();
      const name = form.getByLabel('First name');
      const email = form.getByLabel('Email', { exact: true });
      const business = form.getByLabel('Business name');
      const security = form.getByRole('button', { name: 'Test sweetwater-contact' });
      const send = form.getByRole('button', { name: 'Email me the checklist' });
      const thanks = signup.getByText(/Thanks\. Your checklist is on its way\./);
      await security.waitFor();
      assert.equal(widgetLoads, 1);
      await screenshot('desktop-form');
      assert.equal(await followups.isChecked(), false);
      assert.equal(await newsletter.isChecked(), false);
      assert.equal(await send.isDisabled(), true);
      await security.click();
      assert.equal(await send.isEnabled(), true);
      await page.evaluate(() => window.expireChallenge());
      await form.locator('button[type=submit]:disabled').waitFor();
      await security.click();
      await page.evaluate(() => window.failChallenge());
      await form.getByRole('alert').waitFor();
      assert.equal(await send.isDisabled(), true);
      await security.click();
      await form.locator('button[type=submit]:enabled').waitFor();
      assert.equal(await form.getByRole('alert').count(), 0, 'a fresh token should clear the previous security error');
      await name.fill('  ');
      await email.fill('Reader@example.invalid');
      await send.click();
      await form.getByText(/Please enter your first name/).waitFor();
      assert.equal(requests.length, 0);
      await name.fill(' Test ');
      await business.fill('Example Co');
      for (const attempt of [1, 2, 3, 4]) {
        if (attempt === 3) await newsletter.check();
        if (attempt === 4) await followups.check();
        if (attempt > 1) await security.click();
        await send.click();
        await form.locator('#security-' + (attempt + 1)).waitFor();
        assert.match(await form.getByRole('alert').innerText(), /team@sweetwater\.technology/);
        assert.equal(await thanks.count(), 0);
        assert.equal(await name.inputValue(), ' Test ');
        assert.equal(await email.inputValue(), 'Reader@example.invalid');
        assert.equal(await business.inputValue(), 'Example Co');
        assert.equal(requests.length, attempt);
        const request = requests[attempt - 1];
        if (attempt === 2) assert.equal(request.requestId, requests[0].requestId);
        if (attempt > 2) assert.notEqual(request.requestId, requests[attempt - 2].requestId);
        assert.deepEqual(request, {
          event: 'intro_contact_request', intent: 'readiness-checklist', requestId: request.requestId,
          contact: { name: 'Test', email: 'reader@example.invalid' },
          context: { business: 'Example Co', src: 'y'.repeat(100), utm: { utm_source: 'social', utm_medium: 'post', utm_campaign: '2027', utm_content: 'x'.repeat(100) } },
          consent: { checklistUpdates: attempt === 4, newsletter: attempt >= 3 }, turnstileToken: 'security-' + attempt,
        });
      }
      await newsletter.uncheck();
      await security.click();
      await send.evaluate(element => { element.click(); element.click(); });
      await form.getByRole('button', { name: 'Sending…' }).waitFor();
      assert.equal(await name.isDisabled(), true);
      assert.equal(await followups.isDisabled(), true);
      assert.equal(await newsletter.isDisabled(), true);
      assert.equal(await form.locator('[type=submit]').isDisabled(), true);
      assert.equal(await thanks.count(), 0);
      pending.resolve();
      await thanks.waitFor();
      assert.equal(await form.count(), 0);
      assert.equal(requests.length, 5);
      assert.equal(new Set(requests.map(request => request.requestId)).size, 4);
      assert.deepEqual(requests[4].consent, { checklistUpdates: true, newsletter: false });
      await screenshot('desktop-success');
      await page.reload({ waitUntil: 'commit' });
      await cta.waitFor();
      await checkScore(0, '0 to 9');
      assert.equal(await checklist.locator('input:checked').count(), 0);
    }
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    pending.resolve();
    await server.close();
  }
}

try {
  await checkChecklist(true);
  await checkChecklist(false);
  await checkChecklist(true, '');
  console.log('Readiness checklist checks passed on mobile and desktop with mocked delivery.');
} finally {
  await browser.close();
}
