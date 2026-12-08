import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { ServiceContactForm } from './ServiceContactForm';
import { LANEWISE_DESCRIPTION } from '../marketing';
import { AI_SERVICES_COPY, SERVICE_ENGAGEMENT_STEPS, SERVICE_PATHS, SERVICE_PROCESS, SERVICES_COPY } from '../servicesContent';
import { SITE_PAGES } from '../siteNavigation';

const card = 'rounded-3xl border border-slate-200 bg-white/85 p-7 shadow-sm';
const heading = 'text-3xl font-black tracking-tight text-slate-900 sm:text-4xl';
const textLink = 'inline-flex min-h-11 items-center gap-2 rounded font-bold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4';

function Page({ children }: { children: ReactNode }) {
  return <main className="relative z-10 min-h-screen px-4 pb-24 pt-32 sm:px-6"><div className="mx-auto max-w-6xl">{children}<ServiceContactForm /></div></main>;
}

function Intro({ title, description, action = { href: '#service-contact', label: "Tell us what's slowing you down" } }: {
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return <header className="max-w-4xl">
    <p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600">{SITE_PAGES.services.label}</p>
    <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">{title}</h1>
    <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-600 sm:text-xl">{description}</p>
    <a href={action.href} className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">{action.label} <ArrowRight aria-hidden="true" size={18} /></a>
  </header>;
}

export function ServicesPage() {
  return <Page>
    <Intro title={SERVICES_COPY.title} description={SERVICES_COPY.intro} action={{ href: '/book/', label: 'Book a free 20-minute call' }} />
    <p className="mt-8 max-w-3xl leading-7 text-slate-700">We help small business owners, solo professionals, and family managers who want help managing work and home. We work in North Atlanta and remotely.</p>
    <nav aria-label="Ways we can help" className="mt-6 flex flex-wrap gap-3">
      {SERVICE_PATHS.map(path => <a key={path.id} href={`#${path.id}`} className="inline-flex min-h-11 items-center rounded-full border border-blue-200 bg-blue-50 px-5 font-bold text-blue-800 hover:border-blue-500 focus-visible:outline-2 focus-visible:outline-offset-4">
        {path.label}
      </a>)}
    </nav>

    <div className="mt-10 space-y-6">
      {SERVICE_PATHS.map(path => <section key={path.id} id={path.id} aria-labelledby={`${path.id}-title`} className="scroll-mt-24 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <div>
            <p className="font-bold text-blue-700">{path.label}</p>
            <h2 id={`${path.id}-title`} className={`mt-2 ${heading}`}>{path.title}</h2>
            <p className="mt-4 leading-7 text-slate-700">{path.intro}</p>
          </div>
          <ul role="list" className="space-y-4 divide-y divide-slate-200">
            {path.examples.map(({ title, copy }) => <li key={title} className="pt-4 first:pt-0">
              <h3 className="font-bold text-slate-900">{title}</h3>
              <p className="mt-1 leading-7 text-slate-700">{copy}</p>
            </li>)}
          </ul>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-200 pt-3">
          {path.links.map(({ label, href }) => <a key={href} href={href} className={textLink}>{label}<ArrowRight aria-hidden="true" size={17} /></a>)}
        </div>
      </section>)}
    </div>

    <section className="mt-16" aria-labelledby="working-together-title">
      <h2 id="working-together-title" className={heading}>How we work together</h2>
      <p className="mt-3 max-w-3xl leading-7 text-slate-700">We start with a survey and a free 20-minute conversation. If we recommend paid work, we’ll explain the scope and price so you can decide what works in your budget.</p>
      <ol role="list" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SERVICE_PROCESS.map(step => <li key={step.title} className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <h3 className="text-xl font-black text-slate-900">{step.title}</h3>
          <p className="mt-2 leading-7 text-slate-700">{step.copy}</p>
        </li>)}
      </ol>
    </section>
  </Page>;
}

export function AiServicesPage() {
  return <Page>
    <Intro title={AI_SERVICES_COPY.title} description={AI_SERVICES_COPY.description} />
    <section className="mt-20" aria-labelledby="sound-familiar">
      <h2 id="sound-familiar" className={heading}>Sound familiar?</h2>
      <ul className="mt-8 grid gap-5 md:grid-cols-3">{[
        'Hours spent retyping info from emails and forms.',
        'Quotes and paperwork that take too long — or never go out.',
        'The same details entered in three places.',
      ].map(text => <li key={text} className={`${card} text-lg leading-8 text-slate-600`}>{text}</li>)}</ul>
    </section>
    <section className="mt-20" aria-labelledby="what-you-get">
      <h2 id="what-you-get" className={heading}>What you get</h2>
      <div className="mt-8 grid gap-5 md:grid-cols-3">{[
        ['Less starting from scratch', 'Useful drafts give your team something to review and improve.'],
        ['Fewer mistakes', 'Less retyping. Fewer chances to miss a detail.'],
        ['You stay in control', "We agree which steps need your approval and build in those checks."],
      ].map(([title, detail]) => <article key={title} className={card}><h3 className="text-xl font-black text-slate-900">{title}</h3><p className="mt-3 leading-7 text-slate-600">{detail}</p></article>)}</div>
    </section>
    <section className="mt-20" aria-labelledby="how-it-works">
      <h2 id="how-it-works" className={heading}>How it works</h2>
      <ol className="mt-8 grid gap-5 md:grid-cols-3">
        {SERVICE_ENGAGEMENT_STEPS.map((step, index) => (
          <li key={step.title} className="rounded-3xl bg-slate-900 p-7 text-white">
            <span aria-hidden="true" className="text-sm font-black text-blue-300">0{index + 1}</span>
            <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
            <p className="mt-3 leading-7 text-slate-300">{step.description}</p>
          </li>
        ))}
      </ol>
    </section>
    <section className="mt-20" aria-labelledby="see-example">
      <h2 id="see-example" className={heading}>See it in practice</h2>
      <article className={`${card} mt-8 max-w-2xl`}><h3 className="text-2xl font-black text-slate-900">LaneWise</h3><p className="mt-3 leading-7 text-slate-600">{LANEWISE_DESCRIPTION}</p><a href="/work/lanewise" className="mt-6 inline-flex items-center gap-2 font-bold text-blue-600 hover:text-blue-700">See how LaneWise works <ArrowRight aria-hidden="true" size={18} /></a></article>
    </section>
    <section className="mt-20 max-w-4xl" aria-labelledby="common-questions">
      <h2 id="common-questions" className={heading}>A few common questions</h2>
      <div className="mt-8 space-y-5">{AI_SERVICES_COPY.faqs.map(faq => <article key={faq.question} className={card}><h3 className="text-xl font-bold text-slate-900">{faq.question}</h3><p className="mt-3 leading-7 text-slate-600">{faq.answer}</p></article>)}</div>
    </section>
  </Page>;
}
