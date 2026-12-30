import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = file => readFileSync(join(dist, file), 'utf8');
const route = '/resources/2027-readiness-checklist/';
const canonical = 'https://sweetwater.technology' + route;
const title = '2027 Small Business Readiness Checklist';
const description = 'Check 24 boxes in about 15 minutes to see where your business is ready for 2027 and what to fix first. Each section has a quick win you can do right away.';

test('the checklist prerenders all six groups and an initial score independently of signup', () => {
  const html = read(route + 'index.html');
  assert.match(html, /<h1\b[^>]*>The 2027 Small Business Readiness Checklist<\/h1>/);
  assert.doesNotMatch(html, /aria-label="Free AI guide"/);
  assert.match(html, /href="#get-checklist"[^>]*>Get the free PDF/);
  assert.match(html, /href="#checklist"[^>]*>Fill it out here/);
  const checklist = html.match(/<section\b[^>]*id="checklist"[\s\S]*?<\/section>/)?.[0] ?? '';
  const groups = [...checklist.matchAll(/<fieldset\b[\s\S]*?<\/fieldset>/g)];
  assert.equal(groups.length, 6);
  for (const [group] of groups) {
    assert.match(group, /<legend\b/);
    assert.equal([...group.matchAll(/<input\b[^>]*type="checkbox"/g)].length, 4);
  }
  assert.equal([...checklist.matchAll(/Quick win:/g)].length, 6);
  assert.match(checklist, /aria-live="polite"[^>]*>Your score: 0 out of 24/);
  assert.match(checklist, /href="\/ai-visibility-checker\/"[^>]*>Try our free AI Visibility Checker/);
  assert.doesNotMatch(checklist, /<form\b/);
});

test('the prerendered signup offers a working email alternative when the form is off', () => {
  const html = read(route + 'index.html');
  const signup = html.match(/<section\b[^>]*id="get-checklist"[\s\S]*?<\/section>/)?.[0] ?? '';
  const endpoint = process.env.VITE_HOME_CONTACT_URL?.trim();
  const enabled = process.env.VITE_READINESS_CHECKLIST_ENABLED === 'true'
    && process.env.VITE_BOOKING_TURNSTILE_SITE_KEY?.trim()
    && (!endpoint || endpoint.startsWith('https://'));
  if (enabled) {
    assert.match(signup, /<form\b[\s\S]*?Email me the checklist[\s\S]*?href="\/privacy\/"/);
    assert.match(signup, /Optional emails/);
    assert.match(signup, /Send me tips on putting this checklist into action\./);
    assert.match(signup, /Get two helpful emails over the next five days, including an invitation to a free consultation\./);
    assert.match(signup, /Subscribe to the Sweetwater Technology newsletter\./);
    assert.match(signup, /Get practical AI tips, technology advice and ideas for saving time in your business\./);
    const choices = signup.match(/<input\b[^>]*type="checkbox"[^>]*>/g) ?? [];
    assert.equal(choices.length, 2);
    for (const choice of choices) assert.doesNotMatch(choice, /\b(?:checked|required)\b/);
  } else {
    assert.doesNotMatch(signup, /<form\b/);
    assert.match(signup, /href="mailto:team@sweetwater\.technology\b/);
  }
});

test('the homepage promotes both checklist options between the introduction and the AI examples', () => {
  const home = read('index.html');
  const promo = home.match(/<section\b[^>]*aria-labelledby="home-checklist-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.ok(promo.includes(title));
  assert.ok(home.indexOf(promo) > home.indexOf('</section>', home.indexOf('id="top"')));
  assert.ok(home.indexOf(promo) < home.indexOf('id="week-section"'));
  const links = [...promo.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)/g)].map(([, href, label]) => [href, label.trim()]);
  assert.deepEqual(links, [
    [route + '?src=homepage#checklist', 'Fill it out online'],
    [route + '?src=homepage#get-checklist', 'Get the free PDF'],
  ]);
  assert.doesNotMatch(promo, /<form\b|\.pdf\b/i);
});

test('Free Resources features the checklist after Try AI and links to the page and signup', () => {
  const resources = read('resources/index.html');
  const sections = [...resources.matchAll(/<section\b[^>]*aria-labelledby="resource-[\s\S]*?<\/section>/g)].map(([section]) => section);
  assert.match(sections[0], /id="resource-guide-heading"/);
  assert.match(sections[1], /id="resource-checklist-heading"/);
  assert.ok(sections[1].includes(title));
  assert.ok(sections[1].includes(description));
  assert.match(sections[1], /href="\/resources\/2027-readiness-checklist\/"[^>]*>Fill it out online/);
  assert.match(sections[1], /href="\/resources\/2027-readiness-checklist\/#get-checklist"[^>]*>[\s\S]*?Get the free PDF/);
});

test('the checklist has its own page metadata and one footer and sitemap entry', () => {
  const html = read(route + 'index.html');
  const pageTitle = title + ' | Sweetwater Technology';
  assert.ok(html.includes('<title>' + pageTitle + '</title>'));
  assert.ok(html.includes('<meta name="description" content="' + description + '"'));
  assert.ok(html.includes('<link rel="canonical" href="' + canonical + '"'));
  assert.ok(html.includes('<meta property="og:title" content="' + pageTitle + '"'));
  assert.ok(html.includes('<meta name="twitter:title" content="' + pageTitle + '"'));
  assert.match(html, /"@type":"BreadcrumbList"/);
  const footer = read('index.html').match(/<footer\b[^>]*id="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  assert.equal(footer.split('href="' + route + '"').length - 1, 1);
  assert.equal(read('sitemap.xml').split('<loc>' + canonical + '</loc>').length - 1, 1);
  assert.ok(read('llms.txt').includes('[' + title + '](' + canonical + ')'));
});

test('the PDF is copied intact but never linked from the site or given a download page', () => {
  const file = 'downloads/2027-readiness-checklist.pdf';
  const pdf = readFileSync(join(dist, file));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.equals(readFileSync(new URL('../public/' + file, import.meta.url))));
  assert.equal(existsSync(join(dist, route, 'download/index.html')), false);
  const pages = readdirSync(dist, { recursive: true }).filter(path => path.endsWith('.html'));
  for (const path of [...pages, 'llms.txt', 'sitemap.xml']) {
    assert.doesNotMatch(read(path), /2027-readiness-checklist\.pdf/i, path);
  }
});
