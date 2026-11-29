export const AI_LAB_TITLE = 'January AI Cohort | Sweetwater Technology';
export const AI_LAB_DESCRIPTION = 'Join the January list for Sweetwater Technology’s January AI Cohort for owners and small teams. Get the program details when they’re ready.';

export const AI_LAB_JANUARY_START = Date.parse('2027-01-01T00:00:00-05:00');
export const AI_LAB_JANUARY_END = Date.parse('2027-02-01T00:00:00-05:00');

export function getJanuaryCountdown(now: number) {
  const remainingMinutes = Math.max(0, Math.ceil((AI_LAB_JANUARY_START - now) / 60_000));
  return {
    days: Math.floor(remainingMinutes / (24 * 60)),
    hours: Math.floor(remainingMinutes / 60) % 24,
    minutes: remainingMinutes % 60,
  };
}
