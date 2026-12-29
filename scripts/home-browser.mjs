import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  // Reproduce the extra height of the AI Lab countdown, even after the workshop ends.
  await page.clock.setFixedTime(new Date('2026-12-29T17:00:00Z'));
  await page.goto(origin);
  await page.getByRole('timer').waitFor();
  const booking = page.getByRole('link', { name: 'Let’s talk · Free 20-minute call' });
  const guide = page.getByRole('complementary', { name: 'Free AI guide' });
  const unobstructed = await booking.evaluate(link => {
    const rect = link.getBoundingClientRect();
    return scrollY === 0 && rect.top >= 0 && rect.bottom <= innerHeight &&
      [0.1, 0.5, 0.9].every(x => link.contains(document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height / 2)));
  });
  assert.ok(unobstructed, 'The entire hero booking link must be tappable without scrolling or dismissing the guide');
  await page.locator('#week-section li').first().evaluate(card => card.scrollIntoView());
  await guide.waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Back to top' }).tap();
  await guide.waitFor({ state: 'hidden' });
  await booking.tap();
  await page.waitForURL(origin + '/book/');
  console.log('Mobile homepage booking works before scrolling and after returning to the top.');
} finally {
  await browser?.close();
  await server.close();
}
