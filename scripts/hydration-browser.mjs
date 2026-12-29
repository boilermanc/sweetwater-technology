import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');

// Run before the client module. The email decoder restores the original address
// but leaves it in a separate text node between the label and trailing space.
function preparePage(timing) {
  window.initialPage = document.querySelector('#root > :first-child');
  if (!timing) return;
  const link = document.querySelector('a[href^="mailto:team@"]');
  const text = [...link.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.data.includes('@'));
  const [address] = text.data.match(/\S+@\S+/);
  const [prefix, suffix] = text.data.split(address);
  const href = link.getAttribute('href');
  const placeholder = document.createElement('span');
  placeholder.dataset.cfemail = 'test';
  link.setAttribute('href', '/cdn-cgi/l/email-protection');
  text.replaceWith(prefix, placeholder, suffix);
  const restore = () => {
    link.setAttribute('href', href);
    placeholder.replaceWith(address);
  };
  if (timing === 'early') restore();
  else document.addEventListener('DOMContentLoaded', restore, { once: true });
}

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const nextYear = new Date().getFullYear() + 1;
  for (const [route, timing, heading] of [
    ['/', 'early'],
    ['/', 'deferred'],
    ['/services/', 'deferred'],
    ['/about/', 'deferred'],
    ['/index.html', null, 'Your business runs on you. It doesn’t have to.'],
    ['/services/index.html', null, 'Technology that fits your work and life'],
    ['/card/?src=youtube&test=1', null, 'You saw the idea. Now explore what it can do.'],
    ['/card/?src=substack&test=1', null, 'From the post to the products'],
    ['/card/?segment=agtech&test=1', null, 'Software built for growers'],
    ['/portfolio/'],
  ]) {
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date(Date.UTC(nextYear, 2, 1)));
    await page.route('**/*', async interception => {
      const request = interception.request();
      if (new URL(request.url()).origin !== origin || request.method() !== 'GET') return interception.abort();
      if (request.resourceType() !== 'document') return interception.continue();
      const response = await interception.fetch();
      const script = '<script>(' + preparePage.toString() + ')(' + JSON.stringify(timing) + ')</script>';
      const body = (await response.text()).replace('</body>', () => script + '</body>');
      await interception.fulfill({ response, body });
    });
    await page.goto(origin + route);
    // The year changing proves the client ran, even on otherwise static pages.
    await page.locator('footer').getByText(String(nextYear), { exact: true }).waitFor();
    if (heading) assert.equal(await page.locator('h1').textContent(), heading, route);
    assert.deepEqual(errors, [], route);
    assert.ok(await page.evaluate(() => window.initialPage === document.querySelector('#root > :first-child')),
      route + ' replaced its prerendered content');
    await page.close();
  }
  console.log('Hydration checks passed for email decoding, index URLs, card referrals and year rollover.');
} finally {
  await browser?.close();
  await server.close();
}
