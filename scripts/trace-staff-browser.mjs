import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  optimizeDeps: { entries: ['index.html'] },
});

// Replace the portal client in this browser only. No sign-in, email or data service is contacted.
const clientStub = `
  export const portalSignInReady = true;
  export const portalClient = {
    auth: {
      getUser: () => ({ data: { user: { id: 'test-staff' } } }),
      getSession: () => ({ data: { session: { access_token: 'local-test-only' } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select() { return this },
      eq() { return this },
      maybeSingle: () => ({ data: { display_name: 'Test staff', mfa_required: false } }),
      order: () => ({ data: [], abortSignal: () => ({ data: [] }) }),
    }),
  };
`;

const companyName = 'Example Company \u{1F3E2}';
const ownerEmail = 'owner@example.test';
const workspaceId = '2ad01f28-3ebd-4202-a97a-135874de1888';
const otherId = '2ad01f28-3ebd-4202-b97a-135874de1888';
const target = companyName + ', workspace ' + workspaceId;
const workspaceUrl = 'https://trace.sweetwater.technology/pilot/' + workspaceId;
const portal = await browser.newPage({ viewport: { width: 375, height: 850 }, reducedMotion: 'reduce' });
const button = name => portal.getByRole('button', { name, exact: true });
const checkTarget = async action => {
  await portal.getByText('Workspace ID ' + workspaceId, { exact: true }).waitFor();
  assert.equal(await portal.getByText('Workspace ID ' + otherId, { exact: true }).count(), 0);
  if (action) assert.equal(await button(action).getAttribute('aria-describedby'), 'trace-target');
};
const lookups = [];
const grants = [];
let renewal;
try {
  await server.listen();
  const origin = new URL(server.resolvedUrls.local[0]);
  await portal.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin.origin) {
      if (url.pathname === '/src/portal/client.ts') return route.fulfill({ contentType: 'text/javascript', body: clientStub });
      return route.continue();
    }
    if (url.origin !== 'https://trace.sweetwater.technology') return route.abort();
    const summary = { workspaceId, companyName, ownerEmail, credits: 0 };
    if (url.pathname.endsWith('/overview')) {
      const pilot = { workspaceId, companyName, credits: 0, status: 'invite-expired' };
      return route.fulfill({ json: { pilots: [{ ...pilot, workspaceId: otherId }, pilot], hasMore: false } });
    }
    const input = request.postDataJSON();
    if (url.pathname.endsWith('/lookup')) {
      lookups.push(input);
      if (input.ownerEmail !== ownerEmail) return route.fulfill({ status: 409, json: { error: 'The company or owner email does not match this workspace.' } });
      return route.fulfill({ json: summary });
    }
    if (url.pathname.endsWith('/credits')) {
      grants.push(input);
      if (grants.length === 1) return route.abort();
      return route.fulfill({ json: { ...summary, credits: input.credits, added: false } });
    }
    if (url.pathname.endsWith('/pilots')) {
      renewal = input;
      if (input.ownerEmail !== ownerEmail) return route.fulfill({ status: 409, json: { error: 'Check the company name and owner email.' } });
      return route.fulfill({ json: { workspaceUrl, created: false } });
    }
    return route.abort();
  });
  portal.setDefaultTimeout(60000);
  await portal.goto(new URL('/portal', origin).href, { waitUntil: 'domcontentloaded' });
  // Creation rejects a name with emoji. Staff can still find a company saved before the policy changed.
  await button('Create workspace').click();
  await portal.getByLabel('Company name').fill(companyName);
  await portal.getByLabel('Owner email').fill(ownerEmail);
  await button('Create workspace').click();
  await portal.getByRole('alert').filter({ hasText: /Remove emoji/ }).waitFor();
  assert.equal(await portal.getByLabel('Company name').inputValue(), companyName);
  assert.equal(renewal, undefined);
  assert.equal(lookups.length, 0);
  await button('Back to dashboard').click();
  await button('Add credits by email').click();
  await portal.getByLabel('Company name').fill(companyName);
  await portal.getByLabel('Owner email').fill(ownerEmail);
  await button('Find workspace').click();
  await portal.getByRole('heading', { name: companyName, exact: true }).waitFor();
  await checkTarget('Add credits');
  assert.equal(grants.length, 0);
  await button('Back to dashboard').click();
  // Both rows are identical apart from their workspace IDs. Select the second by its accessible name.
  for (const id of [otherId, workspaceId]) {
    const row = portal.getByRole('row').filter({ hasText: 'Workspace ID ' + id });
    for (const action of ['Renew invitation', 'Add credits']) {
      await row.getByRole('button', { name: action + ' for ' + companyName + ', workspace ' + id, exact: true }).waitFor();
    }
  }
  await button('Renew invitation for ' + target).press('Enter');
  await checkTarget('Renew invitation');
  const timing = portal.getByText(/Expired invitations renew for seven days\. Active invitations keep their original expiration date\./);
  await timing.waitFor();
  assert.equal(await portal.getByLabel('Company name').inputValue(), companyName);
  assert.equal(await portal.getByLabel('Company name').isEditable(), false);
  assert.equal(await portal.getByRole('combobox').count(), 0);
  await portal.getByLabel('Owner email').fill('owner@local');
  await button('Renew invitation').press('Enter');
  assert.ok(await portal.getByLabel('Owner email').evaluate(el => el.validity.patternMismatch && document.activeElement === el));
  assert.equal(renewal, undefined);
  await portal.getByLabel('Owner email').fill('wrong@example.test');
  await button('Renew invitation').press('Enter');
  await portal.getByRole('alert').filter({ hasText: /Check the company/ }).waitFor();
  await portal.locator('[role="alert"]:focus').waitFor();
  assert.equal(await portal.getByLabel('Private workspace link').count(), 0);
  await portal.getByLabel('Owner email').fill(ownerEmail);
  await button('Renew invitation').click();
  assert.equal(await portal.getByLabel('Private workspace link').inputValue(), workspaceUrl);
  await checkTarget();
  assert.deepEqual(renewal, { renewWorkspaceId: workspaceId, ownerEmail, companyName });
  await portal.getByText('Owner · ' + ownerEmail, { exact: false }).waitFor();
  await portal.getByRole('heading', { name: 'Invitation link ready' }).waitFor();
  await timing.waitFor();
  assert.ok(await portal.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button('Back to dashboard').click();
  await button('Add credits for ' + target).waitFor();
  assert.ok(await portal.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await portal.setViewportSize({ width: 1280, height: 900 });
  await button('Add credits for ' + target).click();
  await checkTarget('Verify owner');
  await portal.getByLabel('Owner email').fill('wrong@example.test');
  await button('Verify owner').click();
  await portal.getByRole('alert').filter({ hasText: /does not match/ }).waitFor();
  assert.equal(grants.length, 0);
  await portal.getByLabel('Owner email').fill(ownerEmail);
  await button('Verify owner').click();
  await checkTarget('Add credits');
  const choice = portal.getByLabel('Credits to add');
  assert.equal(await choice.inputValue(), '');
  assert.ok(await button('Add credits').isDisabled());
  await choice.selectOption('5');
  await button('Add 5 credits').click();
  await button('Confirm the same grant').waitFor();
  assert.ok(await choice.isDisabled());
  // Leave the form after a lost response. Reopening in this tab must restore the original grant.
  await button('Back to dashboard').click();
  await button('Add credits for ' + target).click();
  await checkTarget('Verify owner');
  await portal.getByLabel('Owner email').fill(ownerEmail);
  await button('Verify owner').click();
  await checkTarget('Confirm the same grant');
  assert.equal(await choice.inputValue(), '5');
  assert.ok(await choice.isDisabled());
  await button('Confirm the same grant').click();
  await portal.getByRole('heading', { name: 'Credit grant confirmed' }).waitFor();
  await portal.getByText(/retry added no extra credits/).waitFor();
  await checkTarget();
  assert.deepEqual(lookups, [
    { companyName, ownerEmail },
    { workspaceId, companyName, ownerEmail: 'wrong@example.test' },
    { workspaceId, companyName, ownerEmail },
    { workspaceId, companyName, ownerEmail },
  ]);
  assert.equal(grants.length, 2);
  assert.equal(grants[0].credits, 5);
  assert.equal(grants[0].workspaceId, workspaceId);
  assert.deepEqual(grants[1], grants[0]);
  console.log('Trace staff invitation renewal, owner verification and safe credit retry passed with local mocks.');
} finally {
  await browser.close();
  await server.close();
}
