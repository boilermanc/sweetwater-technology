import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });

async function checkCallback(configured) {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: {
      noDiscovery: true,
      include: ['react', 'react/jsx-dev-runtime', 'react-dom/client', 'lucide-react', 'framer-motion', '@supabase/supabase-js'],
    },
    envFile: false,
    define: { 'import.meta.env.VITE_SAGE_DISCOVERY_CONTACT_URL': JSON.stringify(configured ? '/__callback' : '') },
  });
  try {
    await server.listen();
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    const page = await browser.newPage({ viewport: configured ? { width: 390, height: 844 } : { width: 1280, height: 900 }, serviceWorkers: 'block' });
    const cards = [];
    const callbacks = [];
    const errors = [];
    const pending = Promise.withResolvers();
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.endsWith('/sage-card-chat')) {
        if (request.method() === 'POST') cards.push(request.postDataJSON());
        return route.fulfill({ json: { reply: 'Message received.' }, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
      if (url.origin !== origin) return route.abort();
      if (url.pathname !== '/__callback') return route.continue();
      const body = request.postDataJSON();
      callbacks.push(body);
      if (callbacks.length === 1) return route.fulfill({ json: { accepted: true, requestId: 'wrong' } });
      if (callbacks.length === 2) return route.fulfill({ status: 503, json: {} });
      await pending.promise;
      return route.fulfill({ json: { accepted: true, requestId: body.requestId } });
    });
    await page.goto(origin + '/card/?src=youtube&test=1', { waitUntil: 'commit', timeout: 90000 });
    const chat = page.getByRole('dialog', { name: 'Chat with Sage' });
    await chat.waitFor({ timeout: 120000 });
    const button = name => chat.getByRole('button', { name, exact: true });
    await button('Connect with Clint').click();
    for (const value of ['Test Visitor', 'test@example.invalid']) {
      await chat.getByRole('textbox').fill(value);
      await button('Send message').click();
    }
    await button('Request a call').click();
    const phone = chat.getByLabel('Callback number');
    if (!configured) {
      await chat.getByText(/Callback requests are unavailable/).waitFor();
      assert.equal(await phone.count(), 0);
      assert.equal(callbacks.length, 0);
    } else {
      const send = button('Send callback request');
      await phone.fill('123');
      await send.click();
      await chat.getByText(/7 to 15 digits/).waitFor();
      assert.equal(callbacks.length, 0);
      await phone.fill('202-555-0100');
      for (let attempt = 1; attempt <= 2; attempt++) {
        await send.click();
        await chat.getByText(/couldn’t confirm the callback/).waitFor();
        assert.equal(await phone.inputValue(), '202-555-0100');
        assert.equal(callbacks.length, attempt);
      }
      assert.deepEqual(callbacks[0], callbacks[1]);
      await phone.fill('202-555-0101');
      await send.evaluate(button => { button.click(); button.click(); });
      await button('Sending…').waitFor();
      const success = chat.getByText(/Callback request received/);
      assert.equal(await success.count(), 0);
      pending.resolve();
      await success.waitFor();
      assert.equal(await send.count(), 0);
      assert.equal(callbacks.length, 3);
      const body = callbacks[2];
      assert.notEqual(body.requestId, callbacks[0].requestId);
      assert.notEqual(body.requestId, cards[0]?.sessionId);
      assert.deepEqual(body, {
        requestId: body.requestId, event: 'intro_contact_request', intent: 'legacy-card',
        source: 'card-callback', contactMethod: 'callback', testMode: true,
        contact: { name: 'Test Visitor', email: 'test@example.invalid', phone: '202-555-0101' },
        context: { summary: 'Please ask Clint to call me.' }, messages: [], consent: { marketing: false },
      });
    }
    assert.equal(cards.length, 1);
    assert.equal(cards[0].event, 'lead_captured');
    assert.equal(await chat.evaluate(el => el.scrollWidth > el.clientWidth), false);
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    await server.close();
  }
}

try {
  await checkCallback(true);
  await checkCallback(false);
  console.log('Card callback checks passed on mobile and desktop.');
} finally {
  await browser.close();
}
