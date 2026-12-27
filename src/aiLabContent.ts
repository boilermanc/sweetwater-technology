export const AI_LAB_NAME = 'Free January AI Lab';
export const AI_LAB_TITLE = `${AI_LAB_NAME} | Sweetwater Technology`;
export const AI_LAB_INTEREST_LABEL = 'Join the interest list';
export const AI_LAB_CAPACITY = 'six small businesses, with up to two people per business';
export const AI_LAB_FIRST_WORKSHOP = '2027-01-14';
export const AI_LAB_LAST_WORKSHOP = '2027-02-04';
export const aiLabDateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const firstWorkshopLabel = aiLabDateFormat.format(new Date(AI_LAB_FIRST_WORKSHOP));
const lastWorkshopLabel = aiLabDateFormat.format(new Date(AI_LAB_LAST_WORKSHOP));
export const AI_LAB_DATE_RANGE = `${firstWorkshopLabel} through ${lastWorkshopLabel}, 2027`;
export const AI_LAB_DESCRIPTION = `Four free workshops for small businesses, ${AI_LAB_DATE_RANGE}. Build a reusable business knowledge kit. Join the interest list.`;

export const AI_LAB_START = Date.parse(`${AI_LAB_FIRST_WORKSHOP}T12:00:00-05:00`);
export const AI_LAB_END = Date.parse(`${AI_LAB_LAST_WORKSHOP}T13:30:00-05:00`);

export function getAiLabCountdown(now: number) {
  const remainingMinutes = Math.max(0, Math.ceil((AI_LAB_START - now) / 60_000));
  return {
    days: Math.floor(remainingMinutes / (24 * 60)),
    hours: Math.floor(remainingMinutes / 60) % 24,
    minutes: remainingMinutes % 60,
  };
}
