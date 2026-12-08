import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });

async function checkExplainer(explainer) {
  const video = explainer.locator('video');
  assert.equal(await video.evaluate(player => player.controls && player.paused && !player.autoplay), true);
  const playback = await video.evaluate(async player => {
    const listeners = new AbortController();
    const options = { once: true, signal: listeners.signal };
    const waitFor = event => new Promise(resolve => player.addEventListener(event, resolve, options));
    let deadline;
    const failure = new Promise((_, reject) => {
      const mediaError = () => reject(new Error(player.error?.message || 'Trace video playback failed.'));
      deadline = setTimeout(() => reject(new Error('Trace video playback did not finish within 15 seconds.')), 15000);
      player.addEventListener('error', mediaError, options);
      if (player.error) mediaError();
    });
    const playAndSeek = async () => {
      player.muted = true;
      await player.play();
      await waitFor('timeupdate');
      player.pause();
      const startTime = player.currentTime;
      const seeked = waitFor('seeked');
      player.currentTime = player.duration - 0.5;
      await seeked;
      const finished = waitFor('ended');
      await player.play();
      await finished;
      return { duration: player.duration, width: player.videoWidth, startTime, ended: player.ended };
    };
    try {
      return await Promise.race([failure, playAndSeek()]);
    } finally {
      clearTimeout(deadline);
      listeners.abort();
      player.pause();
    }
  });
  assert.equal(playback.duration, 37);
  assert.ok(playback.width > 0 && playback.startTime > 0 && playback.ended);
  await explainer.getByText('Read the video transcript', { exact: true }).click();
  await explainer.getByText(/Examples include logging incoming requests, flagging low stock, and sending routine payment reminders/).waitFor();
}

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
    const start = Date.now() + 86400000;
    const slot = { start: new Date(start).toISOString(), end: new Date(start + 1200000).toISOString() };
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
    const traceLink = page.getByRole('region', { name: 'How we work together' }).getByRole('link', { name: 'Explore Sweetwater Trace', exact: true });
    assert.equal(await traceLink.getAttribute('href'), '/trace/');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    if (!live) await page.getByRole('button', { name: 'Open menu' }).click();
    const ourWork = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Our Work', exact: true });
    await ourWork.press('Enter');
    await page.waitForURL('**/work/');
    await page.getByRole('button', { name: 'Learn more about Sweetwater Trace', exact: true }).press('Enter');
    const traceDialog = page.getByRole('dialog', { name: 'Sweetwater Trace', exact: true });
    const traceProject = traceDialog.getByRole('link', { name: 'Explore Sweetwater Trace', exact: true });
    assert.equal(await traceProject.getAttribute('href'), '/trace/');
    await traceProject.press('Enter');
    await page.getByRole('heading', { name: /Find what to automate across your business/ }).waitFor();
    await checkExplainer(page.getByRole('region', { name: 'Watch how Trace works' }));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const demoLink = page.getByRole('link', { name: 'Book a 20-minute Trace demo', exact: true });
    await demoLink.focus();
    await demoLink.press('Enter');
    await page.getByRole('heading', { name: 'Book your Sweetwater Trace demo' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const workflow = 'Handling a same-day service request';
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
