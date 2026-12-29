export interface Resource {
  slug: string;
  title: string;
  description: string;
  kind: string;
  article?: boolean;
  file?: string;
  repository?: string;
  video?: string;
  poster?: string;
  highlights?: string[];
}

export const RESOURCES_DESCRIPTION = 'Try AI on an everyday task, check how your business appears in AI answers, or explore a project you can build on.';

export const GROK_GOAL_GUIDE = {
  title: 'Automate a Goal with Grok Bot',
  description: 'Pick a goal, like following up on customer inquiries or planning your week. Teach Grok Bot your steps and checks, then decide when it should run and when it should ask for your help.',
  file: '/downloads/automate-a-goal-with-grok-bot.pdf',
};

export const CONTINUUM_PAPER = {
  path: '/resources/continuum',
  title: 'Sweetwater Continuum',
  summary: 'Explore how your goals and past decisions could follow you from one AI tool to another while you decide what each tool can do on your behalf.',
  datePublished: '2026-08-28',
};

export const TRY_AI_GUIDE: Resource = {
  slug: 'try-ai-this-week',
  title: 'Try AI This Week',
  description: 'Open an AI chat and try one task you already do, like drafting an email reply or cleaning up rough notes. The guide gives you five exercises to try with made-up examples or public information.',
  kind: 'Guide',
  article: true,
};

export const READINESS_CHECKLIST: Resource = {
  slug: '2027-readiness-checklist',
  title: '2027 Small Business Readiness Checklist',
  description: 'Check 24 boxes in about 15 minutes to see where your business is ready for 2027 and what to fix first. Each section has a quick win you can do right away.',
  kind: 'Checklist',
};

export const CROWES_NEST: Resource = {
  slug: 'codex-cyd-dashboard',
  title: 'Crowe’s Nest',
  description: 'Build a touchscreen dashboard that shows which Codex chats are working, finished, or waiting for you. Tap a chat to open it on your computer.',
  kind: 'Open-source hardware project',
  repository: 'https://github.com/boilermanc/codex-cyd-dashboard',
  video: '/resources/media/codex-cyd-dashboard.mp4',
  poster: '/resources/media/codex-cyd-dashboard.png',
  highlights: [
    'A separate card for every chat, including multiple chats in the same project.',
    'Color-coded Working, Needs you, Done, Idle and Error states.',
    'Tap a card to open the exact chat; page through six chats at a time.',
    'Firmware, Windows USB helper, setup instructions and recovery guidance on GitHub.',
  ],
};

export const ABOUT_PAGE_SKILL: Resource = {
  slug: 'about-page-codex-skill',
  title: 'About Page Codex Skill',
  description: 'Use Codex to gather the facts about your business, write a clear About page, and check the page before you publish.',
  kind: 'Codex skill · ZIP',
  file: '/downloads/about-page-codex-skill.zip',
};

export const RESOURCES = [
  TRY_AI_GUIDE,
  READINESS_CHECKLIST,
  CROWES_NEST,
  ABOUT_PAGE_SKILL,
];

export function findResource(slug: string) {
  return RESOURCES.find(resource => {
    if (resource.slug === slug) return true;
    // Preserve the legacy article and repository aliases alongside file download pages.
    return (resource.file || resource.article || resource.repository) && slug === `${resource.slug}/download`;
  });
}
