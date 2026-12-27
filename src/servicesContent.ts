import { AI_LAB_NAME } from './aiLabContent';

export const SERVICE_AREA_COPY = 'We work with small businesses in North Atlanta and remotely.';

export const SERVICE_ENGAGEMENT_STEPS = [
  { title: 'Fit call', description: 'Start with a free 20-minute fit call.' },
  { title: 'Paid assessment', description: 'If there’s a fit, we scope and price a paid assessment.' },
  { title: 'Implementation', description: 'Implementation is scoped and priced separately after the assessment.' },
];

export const SERVICE_PRICING = SERVICE_ENGAGEMENT_STEPS.map((step) => step.description).join(' ');

export const SERVICES_COPY = {
  title: 'Technology that fits your work and life',
  description: 'Get practical technology consulting and coaching, improve a website or system, or build a custom website or app in North Atlanta or remotely.',
  intro: 'Tell us what’s taking too much time, what isn’t working, or what you want to build. We’ll help you choose an approach that fits the way you work and what you can spend.',
};

export const SERVICE_PATHS = [
  {
    id: 'learn',
    label: 'Learn',
    title: 'Technology consulting & coaching',
    intro: 'Bring a task that takes up too much time at work or at home. We’ll work through it together, using tools you already have or bringing in AI when it helps. You’ll learn how to do it on your own.',
    examples: [
      { title: 'Get your inbox under control', copy: 'Set up filters, try an inbox summary, or draft a reply you can check before sending.' },
      { title: 'Keep work and home in view', copy: 'See deadlines, appointments, and family commitments together. Set reminders and build routines you can keep up with.' },
      { title: 'Find a tool that fits your day', copy: 'Try a tool on a task you already do, like turning notes into a checklist or drafting a reply. If we use AI, we’ll show you how to check its work.' },
    ],
    links: [
      { label: 'Explore one-on-one AI coaching', href: '/ai-lab/#executive-coaching' },
      { label: `Explore the ${AI_LAB_NAME}`, href: '/ai-lab/' },
      { label: 'Try the free AI guide', href: '/resources/try-ai-this-week/' },
    ],
  },
  {
    id: 'improve',
    label: 'Improve',
    title: 'Website & systems assessments',
    intro: 'When a site or system is falling short, we assess what you use now and recommend fixes in order of what matters most. Then we agree together on what to change and what fits your budget.',
    examples: [
      { title: 'Find what’s going wrong on your website', copy: 'Follow the path a visitor takes to find information or ask for a quote. Check that forms work, inquiries reach the right person, and spam filters are doing their job.' },
      { title: 'Make your site easier to find', copy: 'Review how customers find you in Google Search and Maps (SEO), and improve the answers AI search tools can draw from (AEO).' },
      { title: 'Make your systems work better together', copy: 'Map where details get entered twice or follow-ups get missed. Look for changes to settings, reminders, or connections between existing tools.' },
    ],
    links: [
      { label: 'Explore the AI Visibility Checker', href: '/ai-visibility-checker/' },
      { label: 'Talk through an assessment', href: '#service-contact' },
    ],
  },
  {
    id: 'build',
    label: 'Build',
    title: 'Custom websites, apps & automation',
    intro: 'When you need a new site or the tools you have can’t handle the job, we design and build around how you, your team, and your customers actually work.',
    examples: [
      { title: 'Launch a full-featured website', copy: 'Build the site your business needs, from service pages and quote requests to an online store with ordering, shipping, and pickup.' },
      { title: 'Create a web or mobile app', copy: 'Give customers a portal or give your team a tool for managing jobs, records, or approvals together.' },
      { title: 'Connect tools and automate repeated steps', copy: 'Carry details from an inquiry to an estimate and a scheduled job. Keep decisions like pricing and approval with the people responsible for them.' },
    ],
    links: [
      { label: 'Custom web applications', href: '/services/custom-web-applications/' },
      { label: 'Mobile app development', href: '/services/mobile-app-development/' },
      { label: 'Workflow automation', href: '/services/ai-workflow-automation/' },
    ],
  },
];

export const SERVICE_PROCESS = [
  { title: 'We listen', copy: 'Show us where work gets stuck. We’ll ask how you handle it today and what matters most to you.' },
  { title: 'We assess', copy: 'We look at your tools, your budget, and what feels comfortable for you or your team to use. Together, we decide what fits.' },
  { title: 'We implement', copy: 'We agree on what to tackle, then coach, improve, or build alongside you. You try it on the work that needs support, and we make adjustments together.' },
  { title: 'We empower', copy: 'We work alongside you as you take the lead. Together, we make sure you can use what we put in place and adapt it as your work changes.' },
];

export const AI_SERVICES_COPY = {
  title: 'AI consulting and workflow automation for small businesses',
  description: `Get help with AI consulting and workflow automation. ${SERVICE_AREA_COPY}`,
  faqs: [
    { question: 'Will it replace my staff?', answer: "We focus on helping your team with repetitive work. You decide what changes." },
    { question: 'Does it work with my current software?', answer: "Often, yes. We'll tell you honestly if not." },
    { question: 'What about sensitive information?', answer: 'We use only what the job needs and talk through data handling first.' },
    { question: 'What does it cost?', answer: SERVICE_PRICING },
  ],
};
