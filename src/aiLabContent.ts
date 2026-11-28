export const AI_LAB_TITLE = 'Sweetwater AI Lab | Practical AI for Business Owners';
export const AI_LAB_DESCRIPTION = 'Explore one-on-one executive AI coaching and hands-on team training with Sweetwater AI Lab. Get details for the January 2027 founding cohort.';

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
