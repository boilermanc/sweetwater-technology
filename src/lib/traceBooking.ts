import { containsEmoji, emojiMessage } from '../../apps/trace/text-policy.ts';
import { homeContactLimits, type HomeContactDetails } from './homeContact.ts';

export const traceDemoTitle = 'Sweetwater Trace demo';
export const traceDemoPrompt = 'What’s one job your team handles in different ways?';
export const traceDemoAnswerLimit = homeContactLimits.message - traceDemoTitle.length - 2;
export const traceAvailabilityLimit = 180;
export const traceTimeZoneLimit = 64;
const availabilityLabel = 'Preferred times: ';
const zoneLabel = 'Time zone: ';

type TraceBooking = Pick<HomeContactDetails, 'name' | 'email' | 'message'> & Partial<Pick<HomeContactDetails, 'business' | 'phone'>>;

export function traceBookingTextError(details: TraceBooking, times = '', zone = '') {
  const fields: [string, string, number][] = [
    ['Your name', details.name, homeContactLimits.name],
    ['Email', details.email, homeContactLimits.email],
    ['Business name', details.business ?? '', homeContactLimits.business],
    ['Phone', details.phone ?? '', homeContactLimits.phone],
    ['Preferred days and times', times, traceAvailabilityLimit],
    ['Time zone', times.trim() ? zone : '', traceTimeZoneLimit],
    ['Workflow description', details.message.trim(), traceDemoAnswerLimit],
  ];
  const invalid = fields.filter(([, value]) => containsEmoji(value)).map(([label]) => label);
  if (invalid.length) return invalid.join(', ') + ' · ' + emojiMessage;
  for (const [label, value, limit] of fields) {
    if (value.length > limit) return label + ' · Use up to ' + limit + ' characters.';
  }
  // Count only the scheduling details that will actually be sent with this request.
  const excess = traceDemoTopic(details.message, times, zone).length - homeContactLimits.message;
  return excess > 0 ? 'Shorten your workflow description or preferred times by ' + excess + (excess === 1 ? ' character.' : ' characters.') : '';
}

// Both the calendar and the fallback inquiry accept a maximum of 1,000 characters.
export function traceDemoTopic(answer: string, times = '', zone = '') {
  return [
    traceDemoTitle,
    answer.trim(),
    times.trim() && availabilityLabel + times.trim(),
    times.trim() && zone.trim() && zoneLabel + zone.trim(),
  ].filter(Boolean).join('\n\n');
}
