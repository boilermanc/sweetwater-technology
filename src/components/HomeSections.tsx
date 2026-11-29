import { ArrowRight, BookOpen, Bot, FileText, Globe, ListChecks, MessageSquareReply, Smartphone, Sparkles, Wrench } from 'lucide-react';
import { useState } from 'react';
import { PROJECTS } from '../constants';
import type { AppProject } from '../types';
import { WORK_GALLERY, WORK_VISUALS } from '../workGallery';
import { WorkflowPreview } from './WorkflowPreview';

const issues = [
  { title: 'The same questions, every week.', icon: MessageSquareReply, copy: 'Customers ask what you’ve answered a hundred times, and someone types it out again.', next: 'Pick one question customers ask often. Give your team a reviewed answer they can adapt before sending.' },
  { title: 'Proposals rebuilt from scratch.', icon: FileText, copy: 'Getting a quote ready means hunting through old documents.', next: 'Choose one kind of proposal and collect the approved information your team needs to prepare a first draft.' },
  { title: 'Follow-up that lives in one person’s head.', icon: ListChecks, copy: 'If they’re out, it doesn’t happen.', next: 'Pick one handoff and agree on who owns the next step, where they’ll find it, and when they’ll check it.' },
];
const services = [
  { slug: 'ai-workflow-automation', title: 'AI consulting and workflow automation', icon: Bot },
  { slug: 'custom-web-applications', title: 'Custom web applications', icon: Globe },
  { slug: 'mobile-app-development', title: 'Mobile app development', icon: Smartphone },
];
const featuredProducts = ['lanewise', 'spectiq'];
const sectionClass = 'mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20';
const button = 'inline-flex min-h-12 items-center justify-center rounded-full bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4';

function WorkCards({ onSelectApp }: { onSelectApp: (app: AppProject) => void }) {
  return <div className="mt-6 grid gap-4 sm:grid-cols-2">
    {featuredProducts.map(id => {
      const project = PROJECTS.find(app => app.id === id)!;
      const item = WORK_GALLERY.find(work => work.id === id)!;
      const visual = WORK_VISUALS[id];
      const copy = id === 'spectiq' ? item.copy.replace(' Payment and booking connections are in progress.', '') : item.copy;
      return <article key={id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-slate-900 p-4 sm:p-5">
          <img src={visual?.image ?? project.image} alt={visual?.alt ?? project.title + ' promotional artwork'} width={visual?.width ?? project.imageWidth} height={visual?.height ?? project.imageHeight} loading="lazy" className="aspect-[16/9] w-full rounded-lg bg-white object-contain" />
        </div>
        <div className="p-6">
          <h3 className="text-2xl font-black">{project.title}</h3>
          <p className="mt-2 leading-7 text-slate-700">{copy}</p>
          <button type="button" onClick={() => onSelectApp(project)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4" aria-label={'Learn more about ' + project.title}>Learn more</button>
        </div>
      </article>;
    })}
  </div>;
}

function WeeklyWork() {
  const [selected, setSelected] = useState(0);
  return <section id="week-section" className="scroll-mt-24 bg-white" aria-labelledby="week-title"><div className={sectionClass}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h2 id="week-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Where the week goes</h2>
      <p className="max-w-sm text-sm leading-6 text-slate-700">Choose the task that sounds familiar for a practical first step.</p>
    </div>
    <div role="group" aria-label="Recurring work" className="mt-7 grid gap-4 md:grid-cols-3">
      {issues.map((issue, index) => <button type="button" key={issue.title} aria-pressed={selected === index} onClick={() => setSelected(index)} className={'rounded-2xl border-2 p-5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ' + (selected === index ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:border-blue-300')}>
        <span className={'inline-flex size-10 items-center justify-center rounded-xl ' + (selected === index ? 'bg-blue-700 text-white' : 'bg-blue-100 text-blue-800')}><issue.icon size={20} aria-hidden="true" /></span>
        <span className="mt-4 block text-lg font-bold text-slate-900">{issue.title}</span>
        <span className="mt-2 block leading-7 text-slate-700">{issue.copy}</span>
      </button>)}
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5">
      <div aria-live="polite" className="max-w-2xl">
        <p className="text-sm font-bold text-blue-800">Try this first</p>
        <p className="mt-1 leading-7 text-slate-800">{issues[selected].next}</p>
      </div>
      <a href="/ai-lab/" className="inline-flex min-h-11 items-center gap-2 font-semibold text-blue-800 underline underline-offset-4">Explore the January AI Cohort <ArrowRight size={16} aria-hidden="true" /></a>
    </div>
    <div className="mt-8 max-w-3xl"><WorkflowPreview /></div>
  </div></section>;
}

export function HomeSections({ onSelectApp }: { onSelectApp: (app: AppProject) => void }) {
  return <>
    <WeeklyWork />

    <section className="border-y border-blue-100 bg-blue-50" aria-labelledby="paths-title"><div className={sectionClass}>
      <h2 id="paths-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">How we work with you</h2>
      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <article className="flex flex-col rounded-3xl border border-slate-800 bg-slate-950 p-6 text-white sm:p-8">
          <p className="inline-flex items-center gap-2 self-start rounded-full bg-blue-950 px-3 py-1.5 text-sm font-bold text-blue-200"><Sparkles size={16} className="shrink-0" aria-hidden="true" /> Start here</p>
          <h3 className="mt-3 text-2xl font-black">Executive Coaching &amp; Team Training</h3>
          <p className="mt-3 leading-7 text-slate-200">In one-on-one coaching, owners and executives work with Sheree to find where AI fits, try it on a real task, and decide how to bring it into their team’s day-to-day work.</p>
          <p className="mt-3 grow leading-7 text-slate-200">We’re putting together a January AI Cohort for owners and small teams who want to try AI on a task they do every week. Join the January list to hear when the format, schedule, and pricing are ready.</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="/ai-lab/#interest" className={button + ' focus-visible:outline-blue-300'}>Join the January list</a>
            <a href="/book/" className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-200 px-6 py-3 font-bold text-blue-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">Book a coaching call</a>
          </div>
        </article>
        <article className="flex flex-col rounded-3xl border border-blue-200 bg-white p-6 sm:p-8">
          <p className="inline-flex items-center gap-2 self-start rounded-full bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-800"><Wrench size={16} aria-hidden="true" /> Next step</p>
          <h3 className="mt-3 text-2xl font-black text-slate-900">Custom Software &amp; Automation</h3>
          <p className="mt-3 leading-7 text-slate-700">When a workflow needs more than off-the-shelf tools, we design, build, and roll out custom AI helpers, web apps, mobile apps, and integrations. We work with your team to fit the software into the way they already work.</p>
          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            {services.map(service => <li key={service.slug}><a className="flex h-full min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 font-semibold text-blue-800 underline underline-offset-4 hover:border-blue-300 sm:flex-col sm:items-start" href={'/services/' + service.slug + '/'}><service.icon size={17} className="shrink-0" aria-hidden="true" />{service.title}</a></li>)}
          </ul>
          <a className="inline-flex min-h-11 items-center self-start font-semibold text-blue-800 underline underline-offset-4" href="/app-idea?src=homepage">Have an app idea?</a>
          <a href="/book/" className="mt-3 inline-flex min-h-12 items-center justify-center self-start rounded-full border border-blue-700 px-5 py-3 font-bold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-4">Book a free 20-minute call</a>
        </article>
      </div>
      <article id="sweetwater-trace" aria-labelledby="trace-title" className="mt-5 grid scroll-mt-24 gap-8 rounded-3xl border border-blue-200 bg-white p-6 sm:p-8 lg:grid-cols-2 lg:items-center">
        <div>
          <h3 id="trace-title" className="font-bold text-blue-700">Sweetwater Trace</h3>
          <p className="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl">Turn the jobs you keep explaining into a playbook your team can use.</p>
          <p className="mt-4 leading-7 text-slate-700">Two people can handle the same job a little differently. Sometimes there’s a good reason. In a 20-minute demo, we’ll show you how Trace brings their walkthroughs together, helps you decide when each approach applies, and turns that decision into instructions your team can follow.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="/book/?demo=trace" className={button + ' gap-2'}>Book a demo <ArrowRight size={16} aria-hidden="true" /></a>
            <a href="/trace/" className="inline-flex min-h-11 items-center font-bold text-blue-800 underline underline-offset-4">See how Trace works</a>
          </div>
        </div>
        <figure className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
          <figcaption className="mb-4 text-sm font-semibold text-slate-600">Fictional example · Booking a painting estimate</figcaption>
          <div className="grid gap-2 sm:grid-cols-2">
            <blockquote className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs font-bold text-blue-800">Owner</p><p className="mt-1 text-sm text-slate-800">“I ask for photos before booking.”</p></blockquote>
            <blockquote className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs font-bold text-blue-800">Estimator</p><p className="mt-1 text-sm text-slate-800">“For returning customers, I book first.”</p></blockquote>
          </div>
          <div aria-hidden="true" className="mx-auto h-4 w-px bg-blue-300" />
          <p className="mx-auto w-fit rounded-lg border border-blue-300 bg-blue-100 px-4 py-2 text-center text-sm font-bold text-blue-950">Returning customer?</p>
          <dl className="mt-3 grid gap-2 border-l-2 border-blue-200 pl-3 text-sm sm:mx-4 sm:grid-cols-2 sm:border-t-2 sm:border-l-0 sm:pt-3 sm:pl-0">
            <div><dt className="font-bold text-blue-900">First-time customer</dt><dd className="mt-1 text-slate-700">Collect photos before booking the estimate.</dd></div>
            <div><dt className="font-bold text-blue-900">Returning customer</dt><dd className="mt-1 text-slate-700">Book the estimate and collect photos afterward.</dd></div>
          </dl>
        </figure>
      </article>
    </div></section>

    <section id="portfolio" className="scroll-mt-24 bg-slate-50 text-slate-900" aria-labelledby="work-title"><div className={sectionClass}>
      <h2 id="work-title" className="text-3xl font-black tracking-tight sm:text-4xl">What we’ve built</h2>
      <WorkCards onSelectApp={onSelectApp} />
      <a href="/work/" className="mt-5 inline-flex min-h-11 items-center font-bold text-blue-700 underline">See all our work</a>
    </div></section>

    <section className="bg-white" aria-labelledby="founders-title"><div className={sectionClass}>
      <h2 id="founders-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Meet Clint and Sheree</h2>
      <p className="mt-4 leading-7 text-slate-700">We each have more than 25 years in technology and have built more than 10 applications together.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {[
          { name: 'Clint', copy: 'Clint builds AI tools, websites, and apps around the way your business works.' },
          { name: 'Sheree', copy: 'Sheree leads executive coaching, implementation, and team training. She helps leaders and their teams decide when to use AI, what to check, and who takes the next step.' },
        ].map(founder => <article key={founder.name} className="flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 p-5 sm:flex-nowrap">
          <img src={'/images/' + founder.name.toLowerCase() + '-crowe-portrait.png'} alt={'Portrait of ' + founder.name + ' Crowe'} width="88" height="88" loading="lazy" className="shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 basis-36"><h3 className="text-xl font-bold text-slate-900">{founder.name} Crowe</h3><p className="mt-2 leading-7 text-slate-700">{founder.copy}</p></div>
        </article>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5">
        <a href="/about/" className="inline-flex min-h-11 items-center font-bold text-blue-700 underline">Meet the founders</a>
        <a href="/news/clint-crowe-featured-in-chatgpt-for-pros/" className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline">Read about our ChatGPT for Pros feature</a>
      </div>
    </div></section>

    <section className="bg-slate-50" aria-labelledby="guide-title"><div className={sectionClass}>
      <div className="rounded-3xl border border-blue-200 bg-white p-6 shadow-sm sm:p-9">
        <div className="flex flex-wrap items-center gap-5">
          <BookOpen size={34} className="shrink-0 text-blue-700" aria-hidden="true" />
          <div className="flex-1 basis-56">
          <h2 id="guide-title" className="text-2xl font-black text-slate-900">Not ready to talk yet? Start here.</h2>
          <p className="mt-3 leading-7 text-slate-700">Set aside 15 minutes today. Pick one exercise from our free guide, Try AI This Week, and test it on a task you already do.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href="/resources/try-ai-this-week/" className={button + ' gap-2'}>Read the free AI guide <ArrowRight size={18} aria-hidden="true" /></a>
            <a className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline underline-offset-4" href="/ai-help?src=homepage">Explore practical AI</a>
          </div>
        </div>
        <details className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <summary className="cursor-pointer font-semibold text-blue-800">Try a sample prompt</summary>
          <p className="mt-3 leading-7 text-slate-700">Use fictional questions and approved answers for this example.</p>
          <blockquote className="mt-3 border-l-2 border-blue-500 pl-3 leading-7 text-slate-900">Group these fictional customer questions by topic. Using the approved answers, draft a short reply for each group. Flag anything that needs a team member’s judgment.</blockquote>
        </details>
      </div>
    </div></section>
  </>;
}

export function HomeClosing() {
  return <section className="bg-slate-950 text-white" aria-labelledby="closing-title"><div className={sectionClass}>
    <h2 id="closing-title" className="text-3xl font-black tracking-tight sm:text-5xl">Less busywork. Better follow-through.</h2>
    <div className="mt-6 flex flex-wrap gap-4">
      <a href="/ai-lab/#interest" className={button + ' focus-visible:outline-blue-300'}>Join the January list</a>
      <a href="/book/" className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-200 px-5 py-3 font-bold text-blue-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4">Book a coaching or project call</a>
    </div>
  </div></section>;
}
