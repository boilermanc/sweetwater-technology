import { ArrowRight, BarChart3, BookOpen, ClipboardList, Clock, Globe, Mail, Users } from 'lucide-react';
import { useState } from 'react';
import { READINESS_CHECKLIST } from '../resources';
import { SERVICE_AREA_COPY, SERVICE_PROCESS } from '../servicesContent';
import { resourcePath } from '../siteNavigation';
import { ClientWorkStories } from './ClientWorkStories';
import { Testimonials } from './Testimonials';

const issues = [
  { title: 'Sorting email takes over your morning.', icon: Mail, next: 'Filter out spam and separate messages that need your attention from routine updates you can review later.' },
  { title: 'You enter the same job in three places.', icon: ClipboardList, next: 'Pick one job and write down where you enter the same details. Start with two places that need the same information, then create a routine to enter it once and reuse it.' },
  { title: 'You chase forgotten quotes, invoices, or approvals.', icon: Clock, next: 'See what’s waiting in the tool you already use. Schedule reminders so the right person knows when to follow up.' },
  { title: 'You rebuild the same report from several spreadsheets.', icon: BarChart3, next: 'Find the numbers you gather every time. See if you can pull them into one reusable report.' },
  { title: 'Everyone asks the same person how to do it.', icon: Users, next: 'Write down the answer to a question that keeps coming up. Share it where your team can find it, and put answers to public questions on your website for visitors and customers.' },
  { title: 'Your website brings in spam instead of customer inquiries.', icon: Globe, next: 'Audit what happens when someone sends an inquiry. Check where it goes, who receives it, and how spam gets through. Then make your site easier to find in search results (SEO) and write clear answers AI search tools can use (AEO).' },
];
const servicePaths = [
  {
    label: 'Learn', title: 'Consulting and Coaching',
    copy: 'Get hands-on coaching for the everyday work that takes up your time. Set up simple ways to sort email, manage calendars, and keep work deadlines and family commitments in view. We’ll help you choose tools and show you how to use them yourself.',
    href: '/services/#learn', link: 'Explore consulting and coaching',
  },
  {
    label: 'Improve', title: 'Technology audits & improvements',
    copy: 'We assess the websites and systems you already use. We can fix broken inquiry forms, simplify how information moves between your tools, and help customers find you in Google Search, Maps, and AI-powered search.',
    href: '/services/#improve', link: 'Explore assessments & improvements',
  },
  {
    label: 'Build', title: 'Custom development & automation',
    copy: 'We design and build full-featured websites and apps from the ground up, from online stores and client portals to tools your team uses to run the business. We can connect them to your existing systems and automate steps that take too much time.',
    href: '/services/#build', link: 'Explore custom development',
  },
];
const founders = [
  { name: 'Clint Crowe', image: '/images/clint-crowe-portrait.png' },
  { name: 'Sheree Crowe', image: '/images/sheree-crowe-portrait.png' },
];
const samplePrompts = [
  { title: 'Sort your inbox', prompt: 'Sort these sample email subject lines into three groups. Which need a reply today, which can wait, and which need no action? Flag anything you can’t tell from the subject line.' },
  { title: 'Plan a busy week', prompt: 'Turn this list of work deadlines, appointments, and errands into a simple plan. Keep fixed appointments in place and flag any scheduling conflicts.' },
  { title: 'Turn notes into a checklist', prompt: 'Turn these rough notes into a checklist. Group related tasks, put time-sensitive items first, and flag anything that needs a decision from me.' },
];
const sectionClass = 'mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16';
const button = 'inline-flex min-h-12 items-center justify-center rounded-full bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4';
const textLink = 'font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4';

function ReadinessPromotion() {
  const href = `${resourcePath(READINESS_CHECKLIST)}?src=homepage`;
  return <section id="home-checklist" aria-labelledby="home-checklist-title" className="scroll-mt-24 border-b border-blue-200 bg-blue-50">
    <div className="mx-auto grid max-w-6xl items-center gap-x-5 gap-y-4 px-5 py-6 sm:grid-cols-[auto_1fr] sm:px-8 lg:grid-cols-[auto_1fr_auto] lg:max-xl:pr-28">
      <svg aria-hidden="true" viewBox="0 0 88 96" className="hidden w-20 sm:block sm:row-span-2 lg:row-span-1">
        <rect x="14" y="10" width="61" height="78" rx="7" fill="#93c5fd" transform="rotate(9 44 48)" />
        <g transform="rotate(-6 44 48)">
          <rect x="10" y="7" width="62" height="78" rx="7" fill="white" stroke="#2563eb" strokeWidth="2" />
          <path d="M22 22h36" stroke="#1e3a8a" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 38h22M38 53h17M38 68h21" stroke="#93c5fd" strokeWidth="4" strokeLinecap="round" />
          <path d="m20 38 3 3 7-8m-10 20 3 3 7-8" stroke="#1d4ed8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x="20" y="64" width="9" height="9" rx="2" fill="none" stroke="#2563eb" strokeWidth="2" />
        </g>
      </svg>
      <div>
        <h2 id="home-checklist-title" className="text-2xl font-black tracking-tight text-balance text-slate-900">{READINESS_CHECKLIST.title}</h2>
        <p className="mt-1 max-w-xl leading-6 text-slate-700">Check 24 items in about 15 minutes. See your score and choose one thing to improve this week.</p>
      </div>
      <div className="flex flex-col items-start gap-x-5 sm:flex-row sm:items-center lg:flex-col">
        <a href={`${href}#checklist`} className={button + ' gap-2 focus-visible:outline-blue-700'}>
          Take the checklist <ArrowRight size={18} aria-hidden="true" />
        </a>
        <a href={`${href}#get-checklist`} className={`inline-flex min-h-11 items-center rounded ${textLink}`}>Get the free PDF</a>
      </div>
    </div>
  </section>;
}

function CommonProblems() {
  const [selected, setSelected] = useState<number | null>(null);
  return <section id="week-section" className="scroll-mt-24 bg-white" aria-labelledby="audience-title"><div className={sectionClass}>
    <h2 id="audience-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Who we help</h2>
    <p className="mt-3 max-w-3xl leading-7 text-slate-700">If you run a business on your own, lead a small team, or want coaching to make work and home easier to manage, we can help. {SERVICE_AREA_COPY}</p>
    <h3 id="week-title" className="mt-8 text-2xl font-black tracking-tight text-slate-900">Sound familiar?</h3>
    <p className="mt-3 leading-7 text-slate-700">Click a problem to see where we might start.</p>
    <ul className="mt-6 grid gap-3 md:grid-cols-3">
      {issues.map((issue, index) => <li key={issue.title}>
        <button type="button" aria-pressed={selected === index} onClick={() => setSelected(selected === index ? null : index)} className={'flex h-full min-h-12 w-full items-center gap-3 rounded-2xl border p-4 text-left font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ' + (selected === index ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:border-blue-300')}>
          <issue.icon size={20} className="shrink-0 text-blue-700" aria-hidden="true" />
          {issue.title}
        </button>
      </li>)}
    </ul>
    <div aria-live="polite">
      {selected !== null && <p className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 leading-7 text-slate-800">{issues[selected].next}</p>}
    </div>
  </div></section>;
}

export function HomeSections() {
  return <>
    <ReadinessPromotion />
    <CommonProblems />

    <section id="workflow-explainer" className="scroll-mt-24 border-y border-blue-100 bg-blue-50" aria-labelledby="paths-title"><div className={sectionClass}>
      <h2 id="paths-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Three ways we can help</h2>
      <p className="mt-3 leading-7 text-slate-700">We start with the simplest approach that fits how you work.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {servicePaths.map(path => <article key={path.label} className="flex flex-col rounded-3xl border border-blue-200 bg-white p-5 sm:p-6">
          <p className="font-bold text-blue-700">{path.label}</p>
          <h3 className="mt-2 text-2xl font-black text-slate-900">{path.title}</h3>
          <p className="mb-3 mt-2 leading-7 text-slate-700">{path.copy}</p>
          <a href={path.href} className={`mt-auto inline-flex min-h-11 w-fit items-center rounded ${textLink}`}>{path.link}</a>
        </article>)}
      </div>
    </div></section>

    <section className="bg-slate-50" aria-labelledby="stories-title"><div className={sectionClass}>
      <h2 id="stories-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Real problems. Real solutions.</h2>
      <ClientWorkStories />
    </div></section>

    <section id="how-we-work" className="scroll-mt-24 border-y border-blue-100 bg-blue-50" aria-labelledby="process-title"><div className={sectionClass}>
      <h2 id="process-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">How we work together</h2>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_PROCESS.map(step => <li key={step.title} className="rounded-2xl border border-blue-100 bg-white p-5">
          <h3 className="text-xl font-black text-slate-900">{step.title}</h3>
          <p className="mt-2 leading-7 text-slate-700">{step.copy}</p>
        </li>)}
      </ol>
      <p className="mt-4 text-sm leading-6 text-slate-700"><a href="/trace/" className={textLink}>Explore Sweetwater Trace</a> to see how you can compare two ways of doing the same job.</p>
    </div></section>

    <section className="bg-white" aria-labelledby="founders-title"><div className={`${sectionClass} grid gap-6 md:grid-cols-[1fr_auto] md:items-center`}>
      <div>
        <h2 id="founders-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Business owners helping business owners</h2>
        <p className="mt-3 leading-7 text-slate-700">We worked in technology 25+ years before we became aeroponic farmers in 2018. Aeroponics gave us firsthand experience with the frustrations and inefficiencies of work that piles up and business that is lost when your tools don’t fit.</p>
        <p className="mt-3 leading-7 text-slate-700">So we used our expertise to solve the problems in our own businesses. Now we bring that experience, along with our backgrounds in coaching and software development, to help solve a variety of problems other owners bring us.</p>
        <a href="/about/" className={`mt-2 inline-flex min-h-11 items-center rounded ${textLink}`}>About us</a>
      </div>
      <div className="flex gap-4">
        {founders.map(founder => <figure key={founder.name} className="text-center">
          <img src={founder.image} alt="" width="176" height="176" loading="lazy" className="aspect-square w-28 rounded-2xl object-cover sm:w-36 lg:w-44" />
          <figcaption className="mt-2 text-sm font-semibold text-slate-700">{founder.name}</figcaption>
        </figure>)}
      </div>
    </div></section>

    <Testimonials />

    <section className="bg-slate-50" aria-labelledby="guide-title"><div className={sectionClass}>
      <div className="rounded-3xl border border-blue-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <BookOpen size={30} className="shrink-0 text-blue-700" aria-hidden="true" />
          <div className="flex-1 basis-56">
            <h2 id="guide-title" className="text-2xl font-black text-slate-900">Try one thing on your own this week</h2>
            <p className="mt-2 leading-7 text-slate-700">Got 15 minutes? Try asking an AI assistant for help with a task you already do at work or at home.</p>
          </div>
          <a href="/resources/try-ai-this-week/" className={button + ' gap-2'}>Read the free guide <ArrowRight size={18} aria-hidden="true" /></a>
        </div>
        <details id="sample-prompts" className="mt-4 scroll-mt-28 border-t border-slate-200 pt-4">
          <summary className="cursor-pointer rounded font-semibold text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">See sample prompts</summary>
          <p className="mt-3 leading-7 text-slate-700">Open a new chat in ChatGPT, Claude, or Grok. Copy one of the prompts below into the message box. Add a few made-up email subject lines, appointments, or notes to the same message, then hit Send.</p>
          <dl className="mt-4 grid gap-4 md:grid-cols-3">
            {samplePrompts.map(({ title, prompt }) => <div key={title} className="rounded-2xl bg-slate-50 p-4">
              <dt className="font-bold text-slate-900">{title}</dt>
              <dd className="mt-2 leading-7 text-slate-700">{prompt}</dd>
            </div>)}
          </dl>
        </details>
      </div>
    </div></section>
  </>;
}
