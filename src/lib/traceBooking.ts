export const traceDemoTitle = 'Sweetwater Trace demo';
export const traceDemoPrompt = 'What’s one job your team handles in different ways?';
export const traceDemoAnswerLimit = 1000 - traceDemoTitle.length - 2;

// Both the calendar and the fallback inquiry accept a maximum of 1,000 characters.
export function traceDemoTopic(answer: string) {
  return [traceDemoTitle, answer.trim()].filter(Boolean).join('\n\n');
}
