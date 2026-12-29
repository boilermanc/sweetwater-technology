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

test('AI Lab countdown uses the first workshop in Eastern time and never goes negative', async () => {
  const content = readFileSync(new URL('../src/aiLabContent.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(content, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  const { AI_LAB_START, AI_LAB_END, getAiLabCountdown } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
  assert.equal(AI_LAB_START, Date.parse('2027-01-14T17:00:00Z'));
  assert.equal(AI_LAB_END, Date.parse('2027-02-04T18:30:00Z'));
  assert.deepEqual(getAiLabCountdown(Date.parse('2027-01-12T14:30:00Z')), { days: 2, hours: 2, minutes: 30 });
  assert.deepEqual(getAiLabCountdown(AI_LAB_START - 1), { days: 0, hours: 0, minutes: 1 });
  assert.deepEqual(getAiLabCountdown(AI_LAB_START), { days: 0, hours: 0, minutes: 0 });
  assert.deepEqual(getAiLabCountdown(AI_LAB_END), { days: 0, hours: 0, minutes: 0 });
});

const textContent = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('prerendered homepage, services, guide and catalog preserve the agreed journeys', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const home = html('index.html');
  const homeTitle = 'Technology Consulting &amp; Development | Sweetwater Technology';
  const homeDescription = 'Technology consulting and coaching for work and home, website and system assessments, and custom website and app development in North Atlanta and remotely.';
  assert.ok(home.includes(`<title>${homeTitle}</title>`));
  assert.ok(home.includes(`<meta name="description" content="${homeDescription}"`));
  assert.ok(home.includes(`<meta property="og:title" content="${homeTitle}"`));
  assert.ok(home.includes(`<meta property="og:description" content="${homeDescription}"`));
  const hero = home.match(/<section id="top"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal(textContent(hero.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/)?.[0] ?? ''), 'Your business runs on you. It doesn’t have to.');
  assert.deepEqual([...hero.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(([, copy]) => textContent(copy)), [
    'AI takes on the work behind the scenes. You stay in charge.',
    'We’re Clint and Sheree. We help small businesses use AI for quotes, email, and paperwork, so you have more time for your customers. We also build the websites and apps you need.',
  ]);
  assert.match(hero, /href="\/book\/"[^>]*>Let’s talk · Free 20-minute call/);
  assert.match(hero, /href="#how-we-work"[^>]*>See how we work/);
  assert.equal([...hero.matchAll(/<a\b/g)].length, 2);
  assert.match(home, /href="\/resources\/try-ai-this-week\/"[^>]*>Read the free guide/);
  assert.match(home, /href="\/about\/"[^>]*>About us/);
  const main = home.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? '';
  assert.deepEqual([...main.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map(([, heading]) => textContent(heading)), [
    '2027 Small Business Readiness Checklist',
    'What can AI do for a business like yours?',
    'What our clients say',
    'Three ways we can help',
    'Real problems. Real solutions.',
    'How we work together',
    'Business owners helping business owners',
    'Try one thing on your own this week',
    'A few common questions',
    'What’s slowing you down?',
  ]);
  const help = home.match(/<section\b[^>]*aria-labelledby="paths-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...help.matchAll(/<article\b/g)].length, 3);
  assert.match(help, />Learn<[\s\S]*?href="\/services\/#learn"[\s\S]*?>Improve<[\s\S]*?href="\/services\/#improve"[\s\S]*?>Build<[\s\S]*?href="\/services\/#build"/);
  const services = html('services/index.html');
  const mainNavigation = page => page.match(/<nav\b[^>]*aria-label="Main navigation"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.match(mainNavigation(home), /href="\/" aria-current="page"[^>]*>Home<\/a>/);
  assert.match(mainNavigation(services), /href="\/services\/" aria-current="page"[^>]*>How We Help<\/a>/);
  assert.match(mainNavigation(html('services/custom-web-applications/index.html')), /href="\/services\/" aria-current="location"[^>]*>How We Help<\/a>/);
  assert.match(mainNavigation(html('resources/continuum/index.html')), /href="\/resources\/" aria-current="location"[^>]*>Free Resources<\/a>/);
  assert.doesNotMatch(html('sitemap.xml'), /\/headwaters(?:\/|<)/);
  assert.match(html('sitemap.xml'), /\/resources\/continuum\/<\/loc>/);
  assert.doesNotMatch(mainNavigation(home), /<details|Programs|Headwaters/);
  const serviceNavigation = services.match(/<nav aria-label="Ways we can help"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.deepEqual([...serviceNavigation.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id), ['learn', 'improve', 'build']);
  for (const [id, content, destination] of [
    ['learn', 'Keep work and home in view', '/ai-lab/#executive-coaching'],
    ['improve', 'Google Search and Maps (SEO)', '/ai-visibility-checker/'],
    ['build', 'Launch a full-featured website', '/services/custom-web-applications/'],
  ]) {
    const section = services.match(new RegExp(`<section id="${id}"[\\s\\S]*?<\\/section>`))?.[0] ?? '';
    assert.ok(section.includes(content), `${id} example missing`);
    assert.ok(section.includes(`href="${destination}"`), `${id} next step missing`);
  }
  assert.match(services, /href="\/book\/"[^>]*>Book a free 20-minute call/);
  assert.match(services, /survey and a free 20-minute conversation/);
  const stories = home.match(/<section\b[^>]*aria-labelledby="stories-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...stories.matchAll(/<article\b/g)].length, 3);
  assert.match(stories, /Choosing where to start with AI Assistants[\s\S]*?A solopreneur consultant[\s\S]*?intake survey about her workload/);
  assert.match(stories, /Decrease in website reach[\s\S]*?A local landscaping business[\s\S]*?improved the site’s answers for AI search \(AEO\)[\s\S]*?Improvements underway/);
  assert.match(stories, /A home inspection company[\s\S]*?Missed calls = lost business\.[\s\S]*?In development/);
  assert.doesNotMatch(stories, /workflow-walkthrough\.mp4/);
  const processSection = home.match(/id="how-we-work"[^>]*aria-labelledby="process-title"[\s\S]*?<\/ol>/)?.[0] ?? '';
  assert.deepEqual([...processSection.matchAll(/<h3[^>]*>(We [^<]+)<\/h3>/g)].map(([, label]) => label), ['We listen', 'We assess', 'We implement', 'We empower']);
  assert.match(home, /href="\/trace\/"[^>]*>Explore Sweetwater Trace/);
  assert.doesNotMatch(home, /Get the steps out of someone’s head|\/media\/trace-explainer\.mp4/);
  const tracePage = html('trace/index.html');
  assert.match(tracePage, /<title>Sweetwater Trace \| Workflow Discovery for Teams<\/title>/);
  assert.match(mainNavigation(tracePage), /href="\/resources\/" aria-current="location"[^>]*>Free Resources<\/a>/);
  assert.match(tracePage, /<h1[^>]*>Turn a recurring job into a team playbook/);
  assert.equal([...tracePage.matchAll(/href="\/book\/\?demo=trace"/g)].length, 1);
  assert.match(tracePage, /<video controls=""[^>]*preload="none"[^>]*poster="\/media\/trace-explainer\.webp"/);
  assert.match(tracePage, /<source src="\/media\/trace-explainer\.mp4" type="video\/mp4"/);
  assert.match(tracePage, /Read the video transcript/);
  assert.match(tracePage, /Workspaces are by invitation/);
  assert.match(tracePage, /Example playbook[\s\S]*?Service needed today[\s\S]*?field lead[\s\S]*?office texts available times/);
  assert.equal(readFileSync(new URL('../dist/media/trace-explainer.mp4', import.meta.url)).toString('ascii', 4, 8), 'ftyp');
  assert.equal(readFileSync(new URL('../dist/media/trace-explainer.webp', import.meta.url)).toString('ascii', 8, 12), 'WEBP');
  assert.match(tracePage, /Connecting your tools is a separate step/);
  assert.match(tracePage, /sending routine payment reminders/);
  assert.match(tracePage, /href="\/book\/\?demo=trace"[^>]*>Book a 20-minute Trace demo/);
  for (const legacyPath of ['', 'walkthrough/', 'compare/', 'decision/', 'playbook/']) {
    assert.match(html('trace/demo/' + legacyPath + 'index.html'), /content="0; url=\/trace\/#trace-explainer"/);
  }
  assert.doesNotMatch(tracePage, /aria-label="January founding cohort"|\$49|\$199/);
  assert.ok(html('sitemap.xml').includes('/trace/</loc>'));
  assert.match(services, /href="\/ai-lab\/"[^>]*>Explore the Free January AI Lab/);
  const lab = html('ai-lab/index.html');
  for (const [page, href, label] of [[home, '/ai-lab/', 'See cohort details'], [lab, '#interest', 'Join the interest list']]) {
    const banner = page.match(/<section aria-label="January founding cohort"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(banner, /Free January AI Lab/);
    assert.match(banner, /six small businesses, with up to two people per business/);
    assert.ok(banner.includes(`href="${href}"`));
    assert.ok(banner.includes(label));
    assert.doesNotMatch(banner, /role="timer"/, 'Prerendered banner should not show a stale countdown');
    assert.match(page, /<header\b[^>]*class="sticky\b/);
    assert.ok(page.indexOf('</header>') < page.indexOf(banner));
    assert.ok(page.indexOf(banner) < page.indexOf('<h1'), 'Banner should appear before the hero heading');
  }
  assert.match(lab, /<section id="executive-coaching"[\s\S]*?href="\/book\/"[^>]*>Book a coaching call/);
  assert.match(lab, /href="\/services\/#build"[^>]*>build the software or integration with you/);
  assert.match(lab, /id="interest-title"[^>]*>Join the interest list/);
  assert.doesNotMatch(lab.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? '', /Sweetwater Trace/);
  assert.ok(lab.indexOf('id="interest"') < lab.indexOf('id="executive-coaching"'));
  const floatingGuide = home.match(/<aside aria-label="Free AI guide"[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.match(floatingGuide, /href="\/downloads\/try-ai-this-week\.pdf" download=""/);
  assert.ok(!home.includes('contact-subject'));
  assert.ok(!home.includes('Online sending is not connected yet'));
  assert.equal(home.includes('aria-label="Contact Sweetwater"'), process.env.VITE_HOME_CONTACT_ENABLED === 'true' && Boolean(process.env.VITE_BOOKING_TURNSTILE_SITE_KEY?.trim()));
  const guide = html('resources/try-ai-this-week/index.html');
  assert.match(guide, /Five things to try this week/); assert.match(guide, /fictional/); assert.match(guide, /"@type":"Article"/);
  assert.ok(html('sitemap.xml').includes('/resources/try-ai-this-week'));
});

test('the homepage replaces featured work with three illustrated testimonials', () => {
  const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const section = home.match(/<section id="testimonials"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(section, />What our clients say</);
  assert.doesNotMatch(home, /More of our work/);
  const cards = [...section.matchAll(/<article\b[\s\S]*?<\/article>/g)].map(([card]) => card);
  assert.equal(cards.length, 3);
  for (const [index, [name, slug, closingWords]] of [
    ['Adrienne Turner', 'adrienne-turner-blue', 'live, work, learn and innovate.'],
    ['Rand Carpenter', 'rand-carpenter-blue', 'It is a life changer!'],
    ['Lynne Whitley', 'lynne-whitley-family-blue', 'day to day work more efficient and effective.'],
  ].entries()) {
    const image = '/images/testimonials/' + slug + '.jpg';
    assert.ok(cards[index].includes(name) && cards[index].includes('src="' + image + '"'), name);
    assert.ok(cards[index].split('<details')[1]?.includes(closingWords), name + ' is missing the full quote');
    assert.equal(readFileSync(new URL('../dist' + image, import.meta.url)).readUInt16BE(0), 0xffd8);
  }
  assert.match(cards[0], /Farm Entrepreneur, Mater Man Produce/);
});

test('the public work gallery opens project details before offering onward links', () => {
  const work = readFileSync(new URL('../dist/work/index.html', import.meta.url), 'utf8');
  assert.match(work, /<h1[^>]*>Real problems\. Real solutions\.<\/h1>/);
  assert.doesNotMatch(work, /client-work-heading|Handling calls while inspectors are in the field|Choosing where to start with AI Assistants|Decrease in website reach/);
  assert.match(work, /id="work-projects-heading"/);
  const groups = [...work.matchAll(/<section\b[^>]*aria-labelledby="(work-(?:websites|ecommerce|apps)-heading)"[\s\S]*?<\/section>/g)];
  assert.deepEqual(groups.map(([, headingId]) => headingId), ['work-apps-heading', 'work-ecommerce-heading', 'work-websites-heading']);
  const expectedGroups = [
    { heading: 'Apps', category: 'App', projects: [
      'LaneWise', 'SpectIQ', 'Rejoice', 'Pera', 'Pera Home', 'Rekkrd', 'Once Upon a Drawing',
      'Sproutify Farm', 'Sproutify Home', 'Sproutify School', 'Sproutify Micro',
    ] },
    { heading: 'Ecommerce', category: 'Ecommerce', projects: ['ATL Urban Farms', 'Mater Man Produce'] },
    { heading: 'Websites', category: 'Website', projects: ['Morning Glory Cottage', 'Alison.', 'Still Jane’s Daughter', 'Sproutify Website'] },
  ];
  const fullFrameScreenshots = new Map([
    ['Pera', '/images/optimized/pera-website.webp'],
    ['Pera Home', '/images/optimized/pera-home-website.webp'],
    ['Mater Man Produce', '/images/optimized/mater-man-produce-website.webp'],
    ['Morning Glory Cottage', '/images/optimized/morning-glory-cottage-website.webp'],
    ['Alison.', '/images/optimized/alison-website.webp'],
    ['Sproutify Website', '/images/optimized/sproutify-website.webp'],
  ]);
  const earlyAccess = new Set(['LaneWise', 'SpectIQ', 'Pera Home', 'Sproutify School']);
  const inProcess = new Set(['Pera', 'Morning Glory Cottage', 'Mater Man Produce', 'Still Jane’s Daughter']);
  const cards = new Map();
  for (const [index, { heading, category, projects }] of expectedGroups.entries()) {
    const [section, headingId] = groups[index];
    assert.doesNotMatch(section, /Filter work by type|Showing \d+ projects|AI helper|AI app/);
    assert.match(section, new RegExp(`<h2 id="${headingId}"[^>]*>${heading}</h2>`));
    const groupCards = [...section.matchAll(/<article\b[\s\S]*?<\/article>/g)].map(([card]) => card);
    assert.deepEqual(groupCards.map(card => card.match(/<h3[^>]*>([^<]+)<\/h3>/)?.[1]), projects);

    for (const [projectIndex, card] of groupCards.entries()) {
      const title = projects[projectIndex];
      cards.set(title, card);
      const status = earlyAccess.has(title) ? 'Early Access' : inProcess.has(title) ? 'In Process' : 'Launched';
      const labels = `>${category}</span> <span aria-hidden="true">·</span> ${status}</p>`;
      const image = card.match(/<img\b[^>]*>/)?.[0] ?? '';
      const screenshot = fullFrameScreenshots.get(title);
      if (screenshot) {
        assert.ok(image.includes(`src="${screenshot}"`));
        assert.equal(card.match(/<img\b/g)?.length, 1, title + ' screenshot should have no logo overlay');
        assert.match(image, /alt="[^"]+"/);
        assert.equal(readFileSync(new URL('../dist' + screenshot, import.meta.url)).toString('ascii', 8, 12), 'WEBP');
        assert.doesNotMatch(image, /aspect-\[1601\/983\]|object-cover/);
      } else {
        assert.match(image, title === 'SpectIQ' ? /\bobject-contain\b/ : /\bobject-cover\b/);
      }
      const [preview, details] = card.split('<dialog');
      assert.ok(preview.includes('aria-haspopup="dialog" aria-label="Learn more about ' + title + '"'));
      assert.ok(preview.includes(labels) && details.includes(labels), title + ' category and status');
      assert.doesNotMatch(preview, /<a\b/);
      assert.match(details, />The problem<\/dt><dd[^>]*>[^<]+<\/dd>[\s\S]*?>What we(?: built|’re building)</);
    }
  }
  assert.match(cards.get('ATL Urban Farms'), /src="\/images\/project-logos\/atl-urban-farms\.png"/);
  assert.match(cards.get('Still Jane’s Daughter'), /src="\/images\/project-logos\/still-janes-daughter\.png"/);
  for (const [title, logo] of [
    ['Sproutify Farm', '/images/project-logos/sproutify-farm.png'],
    ['Sproutify Home', '/images/project-logos/sproutify-home.png'],
    ['Sproutify School', '/images/project-logos/sproutify-school.png'],
    ['Sproutify Micro', '/images/project-logos/sproutify-micro.png'],
    ['LaneWise', '/images/lanewise-icon.png'],
    ['Rekkrd', '/images/project-logos/rekkrd.svg'],
    ['Once Upon a Drawing', '/images/project-logos/once-upon-a-drawing.webp'],
  ]) {
    assert.ok(cards.get(title).includes(`src="${logo}"`), title + ' logo');
  }
  for (const [title, photo] of [
    ['Sproutify Farm', 'sproutify-farm-greenhouse.webp'],
    ['Sproutify Home', 'sproutify-home-sunroom.webp'],
    ['Sproutify School', 'sproutify-school-classroom.webp'],
  ]) {
    assert.ok(cards.get(title).includes(`src="/images/optimized/${photo}"`), title + ' photo');
  }
  for (const title of ['Sproutify Farm', 'Sproutify School', 'Sproutify Micro']) {
    assert.match(cards.get(title), /<img\b[^>]*\babsolute\b[^>]*\bleft-3\b/, title + ' logo placement');
  }
  assert.match(cards.get('Morning Glory Cottage'), /In Process[\s\S]*?short-term rental managers[\s\S]*?href="https:\/\/morningglorycottage\.info\/"[^>]*>Visit Morning Glory Cottage/);
  assert.match(cards.get('LaneWise'), /<dialog\b[\s\S]*?href="https:\/\/lanewise\.io"[\s\S]*?href="\/work\/lanewise\/"/);
  assert.match(cards.get('SpectIQ'), /src="\/images\/project-logos\/spectiq\.svg"/);
  assert.match(cards.get('SpectIQ'), /We’re developing an AI answering service[\s\S]*?check availability, and book inspections/);
  for (const [title, website] of [
    ['Mater Man Produce', 'https://matermanproduce.com/'],
    ['Pera', 'https://hellopera.com/'],
    ['Pera Home', 'https://perahome.app/'],
    ['Sproutify Home', 'https://home.sproutify.app/'],
    ['Sproutify School', 'https://school.sproutify.app/'],
    ['Alison.', 'https://alisonsonger.life'],
    ['Still Jane’s Daughter', 'https://stilljanesdaughter.com/'],
    ['Sproutify Website', 'https://www.sproutify.app/'],
  ]) {
    const details = cards.get(title).split('<dialog')[1];
    assert.ok(details.includes('href="' + website + '"'), title + ' is missing its website link');
  }
  assert.doesNotMatch(work.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? '', /Sweetwater Trace/);
  assert.ok(!/>7<|>21<|>33<|>44<|>9</.test(work), 'Stray lottery numbers remain');
});

test('January AI Lab publishes its schedule, free participation and interest list', () => {
  const lab = readFileSync(new URL('../dist/ai-lab/index.html', import.meta.url), 'utf8');
  assert.match(lab, /<title>Free January AI Lab \| Sweetwater Technology<\/title>/);
  assert.match(lab, /<h1[^>]*>Free January AI Lab<\/h1>/);
  assert.match(lab, /"name":"Free January AI Lab"/);
  assert.doesNotMatch(lab, /\$995|founding price/i);
  const schedule = lab.match(/<section id="workshop-schedule"[\s\S]*?<\/section>/)?.[0] ?? '';
  const dates = [...schedule.matchAll(/<time\b[^>]*\bdatetime="([^"]+)"/gi)].map(([, date]) => date);
  assert.deepEqual(dates, ['2027-01-14', '2027-01-21', '2027-01-28', '2027-02-04']);
  assert.match(lab, /<meta name="description" content="[^"]*January 14 through February 4, 2027/);
  assert.match(schedule, /noon to 1:30 p\.m\. ET/);

  const included = lab.match(/<section aria-labelledby="included-title"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(included, /six small businesses, with up to two people per business/);
  assert.match(included, /solo owner/);
  assert.match(included, /private 30-minute setup call before the first workshop/);
  assert.match(included, /office hours on Tuesdays, January 19, January 26, and February 2/);
  assert.match(included, /Optional paid AI software is separate/);

  const interest = lab.match(/<section id="interest"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(interest, /Free to participate, with no obligation to hire us/);
  assert.match(interest, /email you when registration opens/);
  assert.match(interest, /Joining the interest list doesn’t reserve a seat/);
});

test('homepage prerenders all six problems and answers without requiring interaction', () => {
  const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const section = home.match(/<section\b[^>]*id="week-section"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.doesNotMatch(section, /<button\b|role="button"|<details\b|aria-pressed|Click a problem|Sound familiar\?|Who we help/i);
  assert.equal(textContent(section.match(/<p\b[^>]*>[\s\S]*?<\/p>/)?.[0] ?? ''),
    'If you run a business on your own or lead a small team, some of these will sound familiar. We set it up with you and show you how it works. We work with small businesses in North Atlanta and remotely.');
  const cards = [...section.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)];
  const expected = [
    ['Sorting email takes over your morning.', 'AI sorts it before you sit down, puts what needs you on top, and drafts replies.', 'You read them and hit send.'],
    ['You enter the same job in three places.', 'AI takes the details from an email or form and fills in the rest.', 'You check it once.'],
    ['You chase forgotten quotes, invoices, or approvals.', 'AI spots the ones that have gone quiet and writes the follow-up.', 'You read it and hit send.'],
    ['You rebuild the same report from several spreadsheets.', 'AI pulls the numbers into one page every week.', 'You decide what to do about them.'],
    ['Everyone asks the same person how to do it.', 'AI answers your team’s questions using your own instructions.', 'You decide what goes in.'],
    ['Your website brings in spam instead of customer inquiries.', 'We fix the form, block the spam, and help customers find you on Google and in AI tools like ChatGPT.'],
  ];
  assert.equal(cards.length, expected.length);
  for (const [index, [title, answer, yourRole]] of expected.entries()) {
    const card = cards[index][1];
    assert.match(card, /<svg\b/);
    assert.equal(textContent(card.match(/<h3\b[^>]*>[\s\S]*?<\/h3>/)?.[0] ?? ''), title);
    const paragraph = card.match(/<p\b[^>]*>[\s\S]*?<\/p>/)?.[0] ?? '';
    assert.equal(textContent(paragraph), yourRole ? answer + ' ' + yourRole : answer);
    assert.equal(paragraph.match(/<strong\b[^>]*>([^<]+)<\/strong>/)?.[1], yourRole);
  }
  assert.equal([...section.matchAll(/<a\b/g)].length, 1);
  assert.match(section, /<\/ul>\s*<a\b[^>]*href="\/book\/"[^>]*>Let’s talk about yours<\/a>/);
});

test('homepage explains the three approaches and when to reach out', () => {
  const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const approaches = home.match(/<section id="workflow-explainer"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(approaches, /simplest approach that fits[\s\S]*?sort email, manage calendars[\s\S]*?assess the websites and systems you already use[\s\S]*?Google Search, Maps, and AI-powered search[\s\S]*?full-featured websites and apps from the ground up/);
  assert.match(home, /Reach out when a task keeps taking too much time, a website or system is falling short, or you’re ready to build something new/);
  assert.doesNotMatch(home, /workflow-walkthrough\.mp4/);
});

test('website pages have floating Back and Top buttons without breadcrumbs', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  for (const file of [
    'index.html',
    'about/index.html',
    'services/index.html',
    'services/custom-web-applications/index.html',
    'work/lanewise/index.html',
    'trace/index.html',
    'resources/continuum/index.html',
    'resources/about-page-codex-skill/download/index.html',
    'book/manage/index.html',
    'portfolio/index.html',
    'card/index.html',
    'card/test/index.html',
    'card/email-preview/index.html',
    'ai-help/index.html',
    'app-idea/index.html',
    'portal/index.html',
    '404/index.html',
  ]) {
    const page = html(file);
    const header = page.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.doesNotMatch(page, /data-breadcrumb-bar|aria-label="Breadcrumb"/, file);
    assert.doesNotMatch(header, /aria-label="Back to (?:previous page|top)"/, file);
    assert.equal([...page.matchAll(/<button\b[^>]*aria-label="Back to previous page"/g)].length, 1, file);
    assert.equal([...page.matchAll(/<button\b[^>]*\bhidden=""[^>]*aria-label="Back to top"/g)].length, 1, file);
  }
});

test('footer navigation mirrors the main pages and links to sections within them', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const home = html('index.html');
  const headerNav = home.match(/<nav\b[^>]*aria-label="Main navigation"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const footer = home.match(/<footer\b[^>]*id="site-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  const links = markup => [...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]*)/g)]
    .map(([, href, label]) => [href, label.trim()]);
  const footerLinks = links(footer);
  for (const page of links(headerNav)) {
    assert.ok(footerLinks.some(link => link[0] === page[0] && link[1] === page[1]), page[1]);
  }
  for (const href of ['/services/#learn', '/services/#improve', '/services/#build', '/ai-lab/#executive-coaching',
    '/ai-lab/', '/work/#work-projects-heading', '/trace/', '/resources/continuum/', '/about/#founders-about-title', '/news/']) {
    assert.ok(footerLinks.some(([link]) => link === href), href);
  }
  const workLinks = footer.match(/<nav\b[^>]*aria-label="Footer Our Work"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const resourceLinks = footer.match(/<nav\b[^>]*aria-label="Footer Free Resources"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.doesNotMatch(workLinks, /Sweetwater Trace/);
  assert.match(resourceLinks, /href="\/trace\/"[^>]*>Sweetwater Trace<\/a>/);
  for (const [href] of footerLinks) {
    if (!href.startsWith('/') || href.endsWith('.pdf')) continue;
    const [path, fragment] = href.split('#');
    const page = html(path.replace(/^\/|\/$/g, '').split('/').filter(Boolean).concat('index.html').join('/'));
    if (fragment) assert.ok(page.includes('id="' + fragment + '"'), href);
  }
});

test('Free Resources describes each resource and links to a specific next step', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const resources = html('resources/index.html');
  const guide = resources.match(/<section\b[^>]*aria-labelledby="resource-guide-heading"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(guide, /Try AI This Week[\s\S]*?Open an AI chat[\s\S]*?five exercises/);
  assert.match(guide, /href="\/resources\/try-ai-this-week\/"[^>]*>Read the free guide/);
  assert.match(guide, /href="\/downloads\/try-ai-this-week\.pdf" download=""/);

  const website = resources.match(/<section\b[^>]*aria-labelledby="resource-website-heading"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(website, /AI Visibility Checker[\s\S]*?name your business or link to your website[\s\S]*?href="\/ai-visibility-checker\/"[^>]*>Open the AI Visibility Checker/);
  assert.match(website, /About Page Codex Skill[\s\S]*?gather the facts about your business[\s\S]*?href="\/resources\/about-page-codex-skill\/"[^>]*>Get the About Page skill/);

  const projects = resources.match(/<section\b[^>]*aria-labelledby="resource-projects-heading"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(projects, /Crowe’s Nest[\s\S]*?which Codex chats are working[\s\S]*?href="\/resources\/codex-cyd-dashboard\/"[^>]*>See the demo and setup/);
  assert.match(html('resources/codex-cyd-dashboard/index.html'), /<video\b[^>]*[\s\S]*?src="\/resources\/media\/codex-cyd-dashboard\.mp4"/);
  assert.match(projects, /href="https:\/\/github\.com\/boilermanc\/codex-cyd-dashboard"/);
  assert.match(projects, /Automate a Goal with Grok Bot[\s\S]*?when it should ask for your help[\s\S]*?href="\/downloads\/automate-a-goal-with-grok-bot\.pdf" download=""[^>]*>Download the Grok Bot guide \(PDF\)/);
  assert.equal(readFileSync(new URL('../dist/downloads/automate-a-goal-with-grok-bot.pdf', import.meta.url)).subarray(0, 5).toString(), '%PDF-');
  assert.match(projects, /Sweetwater Continuum[\s\S]*?from one AI tool to another[\s\S]*?href="\/resources\/continuum\/"[^>]*>Read the Continuum thesis/);
  assert.match(projects, /Sweetwater Trace[\s\S]*?Compare two ways of doing the same job side by side[\s\S]*?href="\/trace\/"[^>]*>Explore Sweetwater Trace/);
  assert.doesNotMatch(resources, /href="\/headwaters\//);
  assert.match(html('resources/continuum/index.html'), /Continuum in plain English/);
  for (const [from, to] of [
    ['headwaters/index.html', '/resources/'],
    ['headwaters/continuum/index.html', '/resources/continuum/'],
    ['continuum/index.html', '/resources/continuum/'],
  ]) {
    const redirect = html(from);
    assert.ok(redirect.includes(`<meta http-equiv="refresh" content="0;url=${to}">`), from);
    assert.ok(redirect.includes(`<a href="${to}">`), from);
    assert.doesNotMatch(redirect, /<h1[^>]*>Headwaters|Continuum in plain English/);
  }
});

test('footer destinations, published legal pages and the printable guide are available', () => {
  const html = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const home = html('index.html');
  for (const link of ['/terms', '/privacy', '/#contact-form', '/portal', '/downloads/try-ai-this-week.pdf']) assert.ok(home.includes('href="' + link + '"'), link);
  assert.ok(home.includes('Try one thing on your own this week'));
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
