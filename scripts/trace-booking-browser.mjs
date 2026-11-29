import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });

async function checkBooking(live) {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { entries: ['index.html'] },
    define: {
      'import.meta.env.VITE_BOOKING_ENABLED': '"false"',
      'import.meta.env.VITE_BOOKING_MOCK': JSON.stringify(String(live)),
      'import.meta.env.VITE_HOME_CONTACT_MOCK': '"true"',
      'import.meta.env.VITE_HOME_CONTACT_URL': '"/__home_contact_mock"',
    },
  });
  const page = await browser.newPage({ viewport: { width: live ? 1280 : 375, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(120000);
  try {
    await server.listen();
    const origin = server.resolvedUrls.local[0];
    const slot = { start: new Date(Date.now() + 86400000).toISOString(), end: new Date(Date.now() + 87600000).toISOString() };
    let submitted;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(origin).origin) return route.abort();
      if (url.pathname === '/__booking/availability') return route.fulfill({ json: { durationMinutes: 20, timeZone: 'America/New_York', slots: [slot] } });
      if (['/__booking/create', '/__home_contact_mock'].includes(url.pathname)) {
        submitted = route.request().postDataJSON();
        const acknowledgement = live ? { confirmed: true, bookingId: 'test', ...slot } : { accepted: true };
        return route.fulfill({ json: { ...acknowledgement, requestId: submitted.requestId } });
      }
      return route.continue();
    });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'See how Trace works' }).click();
    await page.getByRole('heading', { name: /Give your team a playbook/ }).waitFor();
    const tour = page.getByRole('region', { name: 'Sweetwater Trace product walkthrough' });
    await tour.getByRole('button', { name: 'Play walkthrough' }).waitFor();
    await tour.getByRole('button', { name: 'Compare', exact: true }).click();
    await tour.getByRole('heading', { name: 'When are photos required?' }).waitFor();
    await tour.getByRole('button', { name: 'Playbook', exact: true }).click();
    await tour.getByRole('heading', { name: 'Give the team a playbook' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.goBack({ waitUntil: 'domcontentloaded' });
    const demoLink = page.getByRole('link', { name: 'Book a demo', exact: true });
    await demoLink.focus();
    await demoLink.press('Enter');
    await page.getByRole('heading', { name: 'Book your Sweetwater Trace demo' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const workflow = 'Booking a painting estimate';
    if (live) {
      await page.getByRole('group', { name: 'Available appointments' }).getByRole('button').first().click();
      await page.getByLabel('Your name').fill('Demo Guest');
      await page.getByLabel('Email', { exact: true }).fill('guest@example.invalid');
      await page.getByLabel(/What’s one job/).fill(workflow);
      await page.getByRole('button', { name: 'Complete local test security check' }).click();
      await page.getByRole('button', { name: 'Confirm my demo' }).click();
      await page.getByRole('heading', { name: 'Your Sweetwater Trace demo is booked.' }).waitFor();
      assert.equal(submitted.topic, 'Sweetwater Trace demo\n\n' + workflow);
    } else {
      await page.getByLabel('Your name').fill('Demo Guest');
      await page.getByLabel('Email', { exact: true }).fill('guest@example.invalid');
      const email = new URL(await page.getByRole('link', { name: 'Email team@sweetwater.technology' }).first().getAttribute('href'));
      assert.equal(email.searchParams.get('subject'), 'Sweetwater Trace demo');
      // The workflow answer is optional, but the fallback must always retain the purpose.
      await page.getByRole('button', { name: 'Request my demo' }).click();
      await page.getByRole('heading', { name: 'We received your Trace demo request.' }).waitFor();
      assert.equal(submitted.context.summary, 'Sweetwater Trace demo');
    }
    await page.goto(new URL('/book/', origin).href, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /Let’s talk/ }).waitFor();
  } finally {
    await page.close();
    await server.close();
  }
}

try {
  await checkBooking(true);
  await checkBooking(false);
  console.log('Trace booking passed on desktop and mobile with local scheduling and inquiry mocks.');
} finally {
  await browser.close();
}
