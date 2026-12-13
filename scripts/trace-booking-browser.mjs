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
  const page = await browser.newPage({ viewport: { width: live ? 1280 : 375, height: 900 }, reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles' });
  page.setDefaultTimeout(60000);
  page.setDefaultNavigationTimeout(120000);
  try {
    await server.listen();
    const origin = server.resolvedUrls.local[0];
    const slots = [1, 3].map(offset => {
      const start = Date.now() + offset * 86400000;
      return { start: new Date(start).toISOString(), end: new Date(start + 1200000).toISOString() };
    });
    const attempts = [];
    let availability = 'open';
    let failure = 503;
    let submitted;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(origin).origin) return route.abort();
      if (url.pathname === '/__booking/availability') {
        if (availability === 'offline') return route.abort();
        return route.fulfill({ json: { durationMinutes: 20, timeZone: 'America/New_York', slots: availability === 'open' ? slots : [] } });
      }
      if (['/__booking/create', '/__home_contact_mock'].includes(url.pathname)) {
        submitted = route.request().postDataJSON();
        attempts.push(submitted);
        if (failure) {
          const status = failure;
          failure = 0;
          return route.fulfill({ status, json: {} });
        }
        const acknowledgement = url.pathname === '/__booking/create'
          ? { confirmed: true, bookingId: 'test', ...slots.find(slot => slot.start === submitted.start) }
          : { accepted: true };
        return route.fulfill({ json: { ...acknowledgement, requestId: submitted.requestId } });
      }
      return route.continue();
    });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    const traceLink = page.getByRole('region', { name: 'How we work together' }).getByRole('link', { name: 'Explore Sweetwater Trace', exact: true });
    assert.equal(await traceLink.getAttribute('href'), '/trace/');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    if (!live) await page.getByRole('button', { name: 'Open menu' }).click();
    const resources = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Free Resources', exact: true });
    await resources.press('Enter');
    await page.waitForURL('**/resources/');
    const traceProject = page.getByRole('main').getByRole('link', { name: 'Explore Sweetwater Trace', exact: true });
    assert.equal(await traceProject.getAttribute('href'), '/trace/');
    await traceProject.press('Enter');
    await page.getByRole('heading', { name: /Turn a recurring job into a team playbook/ }).waitFor();
    await page.getByRole('region', { name: 'Example playbook' }).getByText('Service needed today?').waitFor();
    await page.getByText(/Workspaces are by invitation/).waitFor();
    if (!live) {
      const video = await page.locator('#trace-explainer video').boundingBox();
      const controls = await page.getByRole('group', { name: 'Page controls' }).boundingBox();
      assert.ok(controls.y >= video.y + video.height, 'Page controls must not cover the video on mobile.');
    }
    await checkExplainer(page.getByRole('region', { name: 'Watch how Trace works' }));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const demoLink = page.getByRole('link', { name: 'Book a 20-minute Trace demo', exact: true });
    await demoLink.focus();
    await demoLink.press('Enter');
    await page.getByRole('heading', { name: live ? 'Book your Sweetwater Trace demo' : 'Request a Sweetwater Trace demo' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const workflow = 'Handling a same-day service request';
    const description = page.getByLabel(/What’s one job/);
    const longName = 'A'.repeat(101);
    const longDescription = 'a'.repeat(977);
    async function checkLength(field, value, submit, message) {
      await field.fill('');
      await field.focus();
      await page.keyboard.insertText(value);
      assert.equal(await field.inputValue(), value);
      await page.getByRole('alert').filter({ hasText: message }).waitFor();
      assert.ok(await submit.isDisabled());
      await field.fill('');
    }
    if (live) {
      const slot = page.getByRole('group', { name: 'Available appointments' }).getByRole('button').first();
      const check = page.getByRole('button', { name: 'Complete local test security check' });
      const confirm = page.getByRole('button', { name: 'Confirm my demo' });
      const name = page.getByLabel('Your name');
      const email = page.getByLabel('Email', { exact: true });
      await slot.press('Enter');
      await page.getByText(/Times shown in America\/Los_Angeles/).waitFor();
      await name.fill('   ');
      await email.fill('guest@local');
      await check.press('Enter');
      await confirm.press('Enter');
      assert.ok(await name.evaluate(el => el.validity.patternMismatch && document.activeElement === el));
      await name.fill('Demo Guest');
      await confirm.press('Enter');
      assert.ok(await email.evaluate(el => el.validity.patternMismatch && document.activeElement === el));
      assert.equal(attempts.length, 0);
      await email.fill('guest@example.invalid');
      await checkLength(name, longName, confirm, /Your name.*100 characters/);
      await checkLength(description, longDescription + 'a', confirm, /Workflow description.*977 characters/);
      await description.fill(workflow);
      const invalidName = 'Demo Guest \u{1F4BC}';
      await name.fill(invalidName);
      await page.getByRole('alert').filter({ hasText: /Remove emoji/ }).waitFor();
      assert.equal(await name.inputValue(), invalidName);
      assert.ok(await confirm.isDisabled());
      assert.equal(await page.getByRole('link', { name: 'Prefer to email us?' }).count(), 0);
      await name.fill('Demo Guest');
      assert.ok(await confirm.isEnabled());
      await page.getByLabel('Choose a day').selectOption({ index: 1 });
      await slot.press('Enter');
      assert.ok(await confirm.isDisabled());
      await check.press('Enter');
      await confirm.press('Enter');
      await page.getByRole('alert').filter({ hasText: /could not confirm your booking/ }).waitFor();
      assert.ok(await confirm.isDisabled());
      assert.equal(await name.inputValue(), 'Demo Guest');
      await check.press('Enter');
      await confirm.press('Enter');
      await page.getByRole('heading', { name: 'Your Sweetwater Trace demo is booked.' }).waitFor();
      assert.equal(attempts.length, 2);
      assert.equal(attempts[0].requestId, submitted.requestId);
      assert.equal(submitted.start, slots[1].start);
      assert.equal(submitted.topic, 'Sweetwater Trace demo\n\n' + workflow);
      // An unavailable calendar can recover, or hand the same details to a manual request.
      await page.setViewportSize({ width: 375, height: 740 });
      availability = 'offline';
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText(/couldn’t load available times/).waitFor();
      availability = 'open';
      await page.getByRole('button', { name: 'Try again' }).press('Enter');
      await slot.press('Enter');
      await name.fill('Demo Guest');
      await email.fill('guest@example.invalid');
      await description.fill(longDescription);
      failure = 409;
      availability = 'empty';
      await check.click();
      await confirm.click();
      await page.getByText(/No open times/).waitFor();
      const manualEmail = new URL(await page.getByRole('link', { name: 'Prefer to email us?' }).getAttribute('href'));
      assert.ok(manualEmail.searchParams.get('body').includes(longDescription));
      await page.getByRole('button', { name: 'Request a demo time' }).press('Enter');
      assert.equal(await name.inputValue(), 'Demo Guest');
      assert.equal(await email.inputValue(), 'guest@example.invalid');
      assert.equal(await description.inputValue(), longDescription);
      const send = page.getByRole('button', { name: 'Request my demo' });
      assert.ok(await send.isEnabled());
      await checkLength(page.getByLabel(/Preferred days and times/), 'Monday', send, /Shorten your workflow/);
      assert.equal(await description.inputValue(), longDescription);
      assert.ok(await send.isEnabled());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await page.getByRole('button', { name: 'Request my demo' }).press('Enter');
      await page.getByRole('heading', { name: 'We received your Trace demo request.' }).waitFor();
      assert.equal(submitted.context.summary, 'Sweetwater Trace demo\n\n' + longDescription);
      assert.notEqual(submitted.requestId, attempts[2].requestId);
      availability = 'open';
    } else {
      const send = page.getByRole('button', { name: 'Request my demo' });
      await checkLength(page.getByLabel('Your name'), longName, send, /Your name.*100 characters/);
      await checkLength(description, longDescription + 'a', send, /Workflow description.*977 characters/);
      await checkLength(page.getByLabel(/Preferred days and times/), 't'.repeat(181), send, /180 characters/);
      assert.doesNotMatch(await description.getAttribute('placeholder'), /photo/i);
      const times = 'Tuesday morning or Thursday afternoon';
      await page.getByLabel(/Preferred days and times/).fill(times);
      const zone = page.getByLabel('Time zone', { exact: true });
      assert.equal(await zone.inputValue(), await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
      await zone.fill('Pacific time \u{1F551}');
      await page.getByRole('alert').filter({ hasText: /Remove emoji/ }).waitFor();
      assert.ok(await page.getByRole('button', { name: 'Request my demo' }).isDisabled());
      assert.equal(attempts.length, 0);
      await zone.fill('Pacific time');
      await page.getByLabel('Your name').fill('Demo Guest');
      await page.getByLabel('Email', { exact: true }).fill('guest@example.invalid');
      const email = new URL(await page.getByRole('link', { name: 'Email team@sweetwater.technology' }).first().getAttribute('href'));
      assert.equal(email.searchParams.get('subject'), 'Sweetwater Trace demo');
      const summary = 'Sweetwater Trace demo\n\nPreferred times: ' + times + '\n\nTime zone: Pacific time';
      assert.ok(email.searchParams.get('body').startsWith(summary));
      // The workflow answer is optional, but the fallback must always retain the purpose.
      await page.getByRole('button', { name: 'Request my demo' }).click();
      await page.getByRole('alert').filter({ hasText: /couldn’t confirm receipt/ }).waitFor();
      assert.equal(await zone.inputValue(), 'Pacific time');
      await page.getByRole('button', { name: 'Request my demo' }).press('Enter');
      await page.getByRole('heading', { name: 'We received your Trace demo request.' }).waitFor();
      assert.equal(attempts.length, 2);
      assert.equal(attempts[0].requestId, submitted.requestId);
      assert.equal(submitted.context.summary, summary);
      await page.getByRole('button', { name: 'Send another message' }).click();
      assert.equal(await page.getByLabel(/Preferred days and times/).inputValue(), '');
      await page.getByLabel('Your name').fill('Another guest');
      await page.getByLabel('Email', { exact: true }).fill('another@example.invalid');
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
