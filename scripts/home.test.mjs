import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../src/lib/homeContact.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { validateHomeContact, homeContactPayload, homeContactEmail } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const details = { name: 'Test Visitor', business: '', email: '', phone: '4045550100', message: 'Fictional quote follow-ups', website: '' };
test('contact accepts phone-only or email-only, validates supplied fields, and rejects honeypots', () => {
  assert.equal(validateHomeContact(details), null);
  assert.equal(validateHomeContact({...details, email: 'test@example.invalid', phone: ''}), null);
  for (const invalid of [{name: ' '}, {message: ' '}, {message: 'a'.repeat(1001)}, {phone: ''}, {email: 'bad'}, {phone: '123'}, {phone: 'abcdefghi'}, {website: 'bot'}, {business: 'a'.repeat(121)}]) assert.ok(validateHomeContact({...details, ...invalid}));
});
test('contact maps to the shared inquiry contract without adding marketing consent', () => {
  const payload = homeContactPayload(details, 'retry-id');
  assert.equal(payload.requestId, 'retry-id'); assert.equal(payload.event, 'intro_contact_request');
  assert.equal(payload.intent, 'website-contact'); assert.equal(payload.source, 'homepage-contact');
  assert.equal(payload.contactMethod, 'callback'); assert.equal(payload.contact.email, null);
  assert.equal(payload.contact.phone, details.phone); assert.equal(payload.context.summary, details.message);
  assert.equal(payload.consent.marketing, false);
  const email = new URL(homeContactEmail(details)); assert.equal(email.protocol, 'mailto:');
  assert.ok(email.searchParams.get('body').includes(details.message));
});

test('January countdown uses the New Year in Eastern time and never goes negative', async () => {
  const content = readFileSync(new URL('../src/aiLabContent.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(content, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const { AI_LAB_JANUARY_START, AI_LAB_JANUARY_END, getJanuaryCountdown } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
  assert.equal(AI_LAB_JANUARY_START, Date.parse('2027-01-01T05:00:00Z'));
  assert.equal(AI_LAB_JANUARY_END, Date.parse('2027-02-01T05:00:00Z'));
  assert.deepEqual(getJanuaryCountdown(Date.parse('2026-12-30T02:30:00Z')), { days: 2, hours: 2, minutes: 30 });
  assert.deepEqual(getJanuaryCountdown(AI_LAB_JANUARY_START - 1), { days: 0, hours: 0, minutes: 1 });
  assert.deepEqual(getJanuaryCountdown(AI_LAB_JANUARY_START), { days: 0, hours: 0, minutes: 0 });
  assert.deepEqual(getJanuaryCountdown(AI_LAB_JANUARY_END), { days: 0, hours: 0, minutes: 0 });
});

test('prerendered homepage, guide and catalog preserve the agreed journeys', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const home = html('index.html');
  assert.match(home, /Practical AI for Your Business/);
  const hero = home.match(/<section id="top"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(hero, /<h1[^>]*>Make everyday work easier<\/h1>/);
  assert.match(hero, /You’re entering the same job in three places\./);
  assert.match(hero, /We’re Clint and Sheree\. We help small-business owners and the people who keep things running/);
  assert.match(hero, /href="\/book\/"[^>]*>Book a free 20-minute call/);
  assert.match(hero, /href="#workflow-explainer"[^>]*>Watch the 34-second example/);
  assert.equal([...hero.matchAll(/<a\b/g)].length, 2);
  assert.match(home, /href="\/resources\/try-ai-this-week\/"[^>]*>Read the free guide/);
  assert.match(home, /href="\/about\/"[^>]*>About us/);
  assert.match(home, /href="#contact-form"[^>]*>Tell us what you need/);
  const headings = ['What takes longer than it should?', 'See what this looks like', 'Two ways we can help', 'We’ll show your team how', 'We’ll build a tool that fits', 'What we’ve built', 'Meet Clint and Sheree', 'Try one thing this week', 'A few common questions', 'What keeps slowing your team down?'];
  let cursor = -1;
  for (const heading of headings) {
    const position = home.indexOf(heading, cursor + 1);
    assert.ok(position > cursor, heading + ' missing or out of order');
    cursor = position;
  }
  const help = home.match(/<section\b[^>]*aria-labelledby="paths-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...help.matchAll(/<article\b/g)].length, 2);
  assert.match(help, /January AI training for small teams[\s\S]*?href="\/ai-lab\/#interest"[^>]*>Get January updates/);
  assert.match(help, /href="\/book\/"[^>]*>Ask about training/);
  assert.match(help, /Rather start on your own\? <a href="\/trace\/"[^>]*>Sweetwater Trace<\/a> lets your team map a process side by side\./);
  assert.doesNotMatch(home, /Get the steps out of someone’s head|\/media\/trace-explainer\.mp4/);
  const tracePage = html('trace/index.html');
  assert.match(tracePage, /<title>Sweetwater Trace \| Workflow Discovery for Teams<\/title>/);
  assert.match(tracePage, /<h1[^>]*>Find what to automate across your business/);
  assert.match(tracePage, /href="\/book\/\?demo=trace"/);
  assert.match(tracePage, /<video controls=""[^>]*preload="none"[^>]*poster="\/media\/trace-explainer\.webp"/);
  assert.match(tracePage, /<source src="\/media\/trace-explainer\.mp4" type="video\/mp4"/);
  assert.match(tracePage, /Read the video transcript/);
  assert.match(tracePage, /Get the steps out of someone’s head/);
  assert.equal(readFileSync(new URL('../dist/media/trace-explainer.mp4', import.meta.url)).toString('ascii', 4, 8), 'ftyp');
  assert.equal(readFileSync(new URL('../dist/media/trace-explainer.webp', import.meta.url)).toString('ascii', 8, 12), 'WEBP');
  assert.match(tracePage, /whole workflows worth automating/);
  assert.match(tracePage, /sending routine payment reminders/);
  assert.match(tracePage, /href="\/book\/\?demo=trace"[^>]*>Book a 20-minute Trace demo/);
  for (const legacyPath of ['', 'walkthrough/', 'compare/', 'decision/', 'playbook/']) {
    assert.match(html('trace/demo/' + legacyPath + 'index.html'), /content="0; url=\/trace\/#trace-explainer"/);
  }
  assert.doesNotMatch(tracePage, /aria-label="January founding cohort"|\$49|\$199/);
  assert.ok(html('sitemap.xml').includes('/trace/</loc>'));
  assert.match(home, /href="\/ai-lab\/#executive-coaching"[^>]*>Executive Coaching/);
  const lab = html('ai-lab/index.html');
  for (const [page, interestHref] of [[home, '/ai-lab/#interest'], [lab, '#interest']]) {
    const banner = page.match(/<section aria-label="January founding cohort"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(banner, /January 2027 AI Cohort/);
    assert.ok(banner.includes(`href="${interestHref}"`));
    assert.match(banner, /Join the January list/);
    assert.doesNotMatch(banner, /role="timer"/, 'Prerendered banner should not show a stale countdown');
    assert.match(page, /<header\b[^>]*class="sticky\b/);
    assert.ok(page.indexOf('</header>') < page.indexOf(banner));
    assert.ok(page.indexOf(banner) < page.indexOf('<h1'), 'Banner should appear before the hero heading');
  }
  assert.match(lab, /<section id="executive-coaching"[\s\S]*?href="\/book\/"[^>]*>Book a coaching call/);
  assert.match(lab, /href="\/services\/"[^>]*>build the software or integration with you/);
  assert.match(lab, /id="interest-title"[^>]*>Join the January list/);
  assert.doesNotMatch(lab.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? '', /Sweetwater Trace/);
  assert.ok(lab.indexOf('id="interest"') < lab.indexOf('id="executive-coaching"'));
  const floatingGuide = home.match(/<aside aria-label="Free AI guide"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.match(floatingGuide, /href="\/downloads\/try-ai-this-week\.pdf" download=""/);
  const featuredWork = home.match(/<section id="portfolio"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.deepEqual([...featuredWork.matchAll(/aria-label="Learn more about ([^"]+)"/g)].map(([, title]) => title), ['LaneWise', 'SpectIQ']);
  assert.doesNotMatch(featuredWork, /Early access|Payment and booking connections are in progress/);
  assert.match(featuredWork, /href="\/work\/"[^>]*>See all our work/);
  assert.ok(!home.includes('contact-subject'));
  assert.ok(!home.includes('Online sending is not connected yet'));
  assert.equal(home.includes('aria-label="Contact Sweetwater"'), process.env.VITE_HOME_CONTACT_ENABLED === 'true' && Boolean(process.env.VITE_BOOKING_TURNSTILE_SITE_KEY?.trim()));
  const guide = html('resources/try-ai-this-week/index.html');
  assert.match(guide, /Five things to try this week/); assert.match(guide, /fictional/); assert.match(guide, /"@type":"Article"/);
  assert.ok(html('sitemap.xml').includes('/resources/try-ai-this-week'));
  const work = html('work/index.html');
  for (const name of ['Rekkrd', 'Once Upon a Drawing', 'Rejoice', 'Sproutify Home', 'Sproutify School', 'Sproutify Farm', 'Sproutify Micro', 'ATL Urban Farms', 'LaneWise', 'SpectIQ']) assert.ok(work.includes(name), name + ' missing from /work');
  assert.ok(!/>7<|>21<|>33<|>44<|>9</.test(work), 'Stray lottery numbers remain');
});

test('January AI Lab publishes workshop dates, support and the founding business price', () => {
  const lab = readFileSync(new URL('../dist/ai-lab/index.html', import.meta.url), 'utf8');
  const schedule = lab.match(/<section id="workshop-schedule"[\s\S]*?<\/section>/)?.[0] ?? '';
  const dates = [...schedule.matchAll(/<time\b[^>]*\bdatetime="([^"]+)"/gi)].map(([, date]) => date);
  assert.deepEqual(dates, ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28']);
  assert.match(schedule, /noon to 1:30 p\.m\. ET/);

  const included = lab.match(/<section aria-labelledby="included-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(included, /up to two people from the same business/);
  assert.match(included, /private 30-minute setup call/);
  assert.match(included, /office hours on Tuesdays, January 12, 19, and 26/);

  const interest = lab.match(/<section id="interest"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(interest, /\$995 per business/);
  assert.match(interest, /email you when registration opens/);
});

test('homepage shows the narrated workflow walkthrough inline with English captions', () => {
  const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const workflow = home.match(/<section id="workflow-explainer" aria-labelledby="workflow-preview-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  const player = workflow.match(/<video\b[\s\S]*?<\/video>/)?.[0] ?? '';
  assert.doesNotMatch(workflow, /<(?:details|button)\b/);
  assert.match(workflow, /See what this looks like[\s\S]*?<video\b/);
  assert.match(player, /<video\b[^>]*\bcontrols=""[^>]*\bpreload="none"/);
  assert.doesNotMatch(player, /\bautoplay\b/i);
  assert.match(player, /poster="\/media\/workflow-walkthrough\.webp"/);
  assert.match(player, /<source src="\/media\/workflow-walkthrough\.mp4" type="video\/mp4"/);
  assert.match(player, /<track kind="captions" src="\/media\/workflow-walkthrough\.vtt" srcLang="en"/i);
  assert.match(workflow, /href="#week-section"/);
  const media = name => readFileSync(new URL('../dist/media/workflow-walkthrough.' + name, import.meta.url));
  assert.equal(media('mp4').toString('ascii', 4, 8), 'ftyp');
  assert.equal(media('webp').toString('ascii', 8, 12), 'WEBP');
  const captions = media('vtt').toString('utf8');
  assert.match(captions, /^WEBVTT\b/);
  assert.match(captions, /Find a task to start with\./);
});

test('footer destinations, published legal pages and the printable guide are available', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const home = html('index.html');
  for (const link of ['/terms', '/privacy', '/#contact-form', '/portal', '/headwaters/', '/downloads/try-ai-this-week.pdf']) assert.ok(home.includes('href="' + link + '"'), link);
  assert.ok(home.includes('Try one thing this week'));
  assert.ok(!html('work/index.html').includes('Alison.'));
  assert.ok(!html('work/index.html').includes('Shane'));
  assert.equal(readFileSync(new URL('../dist/downloads/try-ai-this-week.pdf', import.meta.url)).subarray(0,5).toString(), '%PDF-');
  for (const route of ['terms', 'privacy']) {
    const draft = html(route + '/index.html');
    assert.ok(!draft.includes('Draft for review')); assert.ok(!draft.includes('noindex, follow'));
    assert.ok(draft.includes('2026-10-18'));
    assert.ok(draft.includes('1295 Smithdale Heights Drive'));
    assert.ok(html('sitemap.xml').includes('/' + route + '/</loc>'));
  }
});

test('booking page is discoverable and renders the configured booking experience', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const book = html('book/index.html');
  assert.match(book, /Free 20-Minute Introductory Call/);
  assert.ok(book.includes('https://sweetwater.technology/book'));
  const enabled = process.env.VITE_BOOKING_ENABLED === 'true';
  if (enabled) {
    assert.ok(book.includes('Choose your free call'));
    assert.ok(book.includes('Checking available times'));
    assert.ok(!book.includes('Your call is booked.'));
  } else {
    assert.ok(book.includes('only booked once we confirm'));
    assert.ok(book.includes('Email team@sweetwater.technology'));
  }
  assert.ok(html('sitemap.xml').includes('/book/</loc>'));
  assert.ok(html('index.html').includes('href="/book/"'));
  const href = book.match(/href="(mailto:[^"]+)"/)[1].replaceAll('&amp;', '&');
  if (!enabled) assert.ok(new URL(href).searchParams.get('body').includes('free 20-minute introductory call'));
  for (const route of ['index.html','about/index.html','services/index.html','services/ai-workflow-automation/index.html','resources/try-ai-this-week/index.html','card/index.html','ai-help/index.html','app-idea/index.html']) {
    assert.match(html(route), /href="\/book\/?"/, route + ' links to internal booking');
    assert.ok(!/href="https:\/\/(calendar\.google|calendly\.com)/.test(html(route)),route + ' does not redirect booking externally');
  }
});
