import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventBody } from '../n8n/booking/core.mjs';
import {
  traceAvailabilityLimit, traceBookingTextError, traceDemoAnswerLimit, traceDemoTitle, traceDemoTopic, traceTimeZoneLimit,
} from '../src/lib/traceBooking.ts';

const guest = { name: 'José & Partners™', email: 'guest@example.test', message: 'Quote #17 — $150.00' };

test('Trace text validation names the affected fields and accepts normal business symbols', () => {
  assert.equal(traceBookingTextError(guest), '');
  const error = traceBookingTextError({ ...guest, message: 'Request \u{1f4bc}' }, 'Monday \u{1f4c5}');
  assert.match(error, /Preferred days and times, Workflow description.*Remove emoji/);
  assert.doesNotMatch(error, /Your name/);
});

test('Trace booking and fallback inquiries respect the shared message length limit', () => {
  assert.equal(traceDemoTopic('a'.repeat(traceDemoAnswerLimit)).length, 1000);
  const max = { ...guest, name: 'a'.repeat(100), message: 'a'.repeat(traceDemoAnswerLimit) };
  assert.equal(traceBookingTextError(max), '');
  assert.match(traceBookingTextError({ ...max, name: max.name + 'a' }), /Your name.*100 characters/);
  assert.match(traceBookingTextError({ ...max, message: max.message + 'a' }), /Workflow description.*977 characters/);
  const times = 'b'.repeat(traceAvailabilityLimit);
  const zone = 'c'.repeat(traceTimeZoneLimit);
  const message = 'a'.repeat(1000 - traceDemoTopic('', times, zone).length - 2);
  assert.equal(traceBookingTextError({ ...guest, message }, times, zone), '');
  assert.match(traceBookingTextError({ ...guest, message: message + 'a' }, times, zone), /by 1 character\./);
  assert.match(traceBookingTextError(guest, times + 'b', zone), /Preferred days and times/);
  assert.match(traceBookingTextError(guest, times, zone + 'c'), /Time zone/);
  assert.equal(traceBookingTextError(guest, '', zone + 'c'), '');
});

test('a demo request keeps its purpose and only shares a time zone with scheduling preferences', () => {
  assert.equal(traceDemoTopic('', '  ', 'Pacific'), traceDemoTitle);
  assert.equal(traceDemoTopic(' Service request ', ' Mon afternoon ', ' Pacific '),
    traceDemoTitle + '\n\nService request\n\nPreferred times: Mon afternoon\n\nTime zone: Pacific');
});

test('the calendar identifies the Trace demo for staff even without a workflow description', () => {
  for (const answer of ['', 'Schedule a same-day service request']) {
    const topic = traceDemoTopic(answer);
    const event = eventBody({ topic, name: 'Example Owner' }, { timeZone: 'America/New_York' });
    assert.equal(event.summary, 'Sweetwater Trace demo — Example Owner');
    assert.equal(event.extendedProperties.private.sweetwaterTopic, topic);
    assert.equal(event.visibility, 'private');
  }
});
