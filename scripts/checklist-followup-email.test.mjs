import assert from 'node:assert/strict';
import test from 'node:test';
import { checklistFollowupEmail } from '../n8n/contact/checklist-followup-email.mjs';

const recipient = 'alex+signup@example.invalid';
const unsubscribe = 'https://example.invalid/unsubscribe?email=alex%2Bsignup%40example.invalid&scope=sweetwater-technology';
const render = (day, first = 'Alex', email = recipient, link = unsubscribe) =>
  checklistFollowupEmail(day, first, email, link);

test('each opted-in follow-up has one distinct action, clear attribution and matching unsubscribe links', () => {
  const messages = [
    [2, '1 of 2', 'https://sweetwater.technology/resources/2027-readiness-checklist/?src=checklist-day-2#checklist', 'three quotes'],
    [5, '2 of 2', 'https://sweetwater.technology/book/?src=checklist-day-5', 'free 20-minute call'],
  ];
  for (const [day, order, cta, copy] of messages) {
    const mail = render(day);
    assert.deepEqual(mail.to, [recipient]);
    assert.equal(mail.from, 'Sweetwater Technology <team@sweetwater.technology>');
    assert.equal(mail.headers['List-Unsubscribe'], '<' + unsubscribe + '>');
    assert.equal(mail.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
    assert.deepEqual([...mail.html.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [cta, unsubscribe.replace('&', '&amp;')]);
    assert.deepEqual(mail.text.split('\n').filter(line => line.startsWith('https://')), [cta, unsubscribe]);
    for (const body of [mail.text, mail.html]) {
      for (const required of ['Hi Alex,', order, copy, 'two follow-up emails', 'Clint and Sheree', '1295 Smithdale Heights Drive', 'Unsubscribe from Sweetwater Technology emails']) {
        assert.ok(body.includes(required), 'Missing ' + required);
      }
      assert.doesNotMatch(body, /newsletter|undefined|null|NaN/);
    }
    assert.ok(mail.html.includes('<title>' + mail.subject + '</title>'));
    assert.equal(mail.html.match(/<h1\b/g).length, 1);
  }
  assert.notEqual(render(2).subject, render(5).subject);
});

test('greeting preserves ordinary names and discards markup, long strings and control characters', () => {
  assert.ok(render(5, "Zoë D'Angelo").html.includes('Hi Zoë D&#39;Angelo,'));
  assert.ok(render(5, "Zoë D'Angelo").text.includes("Hi Zoë D'Angelo,"));
  for (const first of [null, '', ' ', '<img src=x>', 'Alex\r\nBCC: anyone', 'a'.repeat(900), {}]) {
    const { text, html } = render(2, first);
    assert.ok(text.includes('Hi there,') && html.includes('Hi there,'));
    assert.doesNotMatch(html, /<img src=x>|BCC: anyone/);
  }
});

test('rejects unknown stages, ambiguous recipients and unsafe unsubscribe headers', () => {
  for (const day of [1, 3, '5', null]) assert.throws(() => render(day), /Unknown checklist/);
  for (const email of [null, 'missing-domain', 'a@example.invalid,b@example.invalid', 'x@example.invalid\r\nCC:y@x.invalid', '<x@y.invalid>']) {
    assert.throws(() => render(2, 'Alex', email), /one checklist recipient/);
  }
  for (const url of [null, '', 'http://example.invalid/optout', 'javascript:alert(1)', unsubscribe + '\r\nHeader: bad', unsubscribe + '"><script>']) {
    assert.throws(() => render(5, 'Alex', recipient, url), /unsubscribe URL/);
  }
});

test('serialized template runs independently of module scope in a workflow Code node', () => {
  const inlined = new Function('return (' + checklistFollowupEmail.toString() + ')')();
  assert.deepEqual(inlined(2, 'Alex', recipient, unsubscribe), render(2));
});
