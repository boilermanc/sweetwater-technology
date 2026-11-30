import { ArrowRight, BookOpen, ClipboardList, Package, Users } from 'lucide-react';
import { useState } from 'react';
import { PROJECTS } from '../constants';
import type { AppProject } from '../types';
import { WORK_VISUALS } from '../workGallery';
import { WorkflowPreview } from './WorkflowPreview';

const issues = [
  { title: 'You enter the same job in three places.', icon: ClipboardList, next: 'Pick one job and write down where you enter the same details. Start with the two places that need the same information.' },
  { title: 'You find out supplies are low when you run out.', icon: Package, next: 'Pick one supply you run out of often. Decide when to reorder it and who should get the reminder.' },
  { title: 'Everyone asks the same person how to do it.', icon: Users, next: 'Pick one question that keeps coming up. Write down the answer and put it somewhere the whole team can find.' },
];
const featuredProducts = [
  { id: 'lanewise', copy: 'It turns a freight request email into a quote draft you can check before you send it.' },
  { id: 'spectiq', copy: 'It keeps inspection requests, estimates, and follow-ups in one place.' },
];
const founders = [
  { name: 'Clint Crowe', image: '/images/clint-crowe-portrait.png' },
  { name: 'Sheree Crowe', image: '/images/sheree-crowe-portrait.png' },
];
const sectionClass = 'mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16';
const button = 'inline-flex min-h-12 items-center justify-center rounded-full bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4';
const textLink = 'font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4';

function WorkCards({ onSelectApp }: { onSelectApp: (app: AppProject) => void }) {
  return <div className="mt-6 grid gap-4 sm:grid-cols-2">
    {featuredProducts.map(({ id, copy }) => {
      const project = PROJECTS.find(app => app.id === id)!;
      const visual = WORK_VISUALS[id];
      return <article key={id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-slate-900 p-4 sm:p-5">
          <img src={visual?.image ?? project.image} alt={visual?.alt ?? project.title + ' promotional artwork'} width={visual?.width ?? project.imageWidth} height={visual?.height ?? project.imageHeight} loading="lazy" className="aspect-[16/9] w-full rounded-lg bg-white object-contain" />
        </div>
        <div className="p-6">
          <h3 className="text-2xl font-black">{project.title}</h3>
          <p className="mt-2 leading-7 text-slate-700">{copy}</p>
          <button type="button" onClick={() => onSelectApp(project)} className={`mt-2 inline-flex min-h-11 items-center rounded ${textLink}`} aria-label={'Learn more about ' + project.title}>Learn more</button>
        </div>
      </article>;
    })}
  </div>;
}

function WeeklyWork() {
  const [selected, setSelected] = useState<number | null>(null);
  return <section id="week-section" className="scroll-mt-24 bg-white" aria-labelledby="week-title"><div className={sectionClass}>
    <h2 id="week-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">What takes longer than it should?</h2>
    <ul className="mt-6 grid gap-3 md:grid-cols-3">
      {issues.map((issue, index) => <li key={issue.title}>
        <button type="button" aria-pressed={selected === index} onClick={() => setSelected(selected === index ? null : index)} className={'flex h-full min-h-12 w-full items-center gap-3 rounded-2xl border p-4 text-left font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ' + (selected === index ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:border-blue-300')}>
          <issue.icon size={20} className="shrink-0 text-blue-700" aria-hidden="true" />
          {issue.title}
        </button>
      </li>)}
    </ul>
    <p className="mt-4 leading-7 text-slate-700">Pick one job your team does often. That’s a good place to start.</p>
    <div aria-live="polite">
      {selected !== null && <p className="mt-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 leading-7 text-slate-800">{issues[selected].next}</p>}
    </div>
    <div className="mt-6"><WorkflowPreview /></div>
  </div></section>;
}

export function HomeSections({ onSelectApp }: { onSelectApp: (app: AppProject) => void }) {
  return <>
    <WeeklyWork />

    <section className="border-y border-blue-100 bg-blue-50" aria-labelledby="paths-title"><div className={sectionClass}>
      <h2 id="paths-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Two ways we can help</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <article className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-950 p-5 text-white sm:p-6">
          <div>
            <h3 className="text-2xl font-black">We’ll show your team how</h3>
            <p className="mt-2 leading-7 text-slate-200">Bring one task you already do. Sheree can work with you one-on-one or with your team. She’ll help you try AI on it and show you what to check before you use the result.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1">
            <p className="text-sm font-semibold text-blue-200">January AI training for small teams</p>
            <a href="/ai-lab/#interest" className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-blue-200 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4">Get January updates</a>
          </div>
          <a href="/book/" className={button + ' mt-auto w-fit focus-visible:outline-blue-300'}>Ask about training</a>
        </article>
        <article className="flex flex-col gap-4 rounded-3xl border border-blue-200 bg-white p-5 sm:p-6">
          <div>
            <h3 className="text-2xl font-black text-slate-900">We’ll build a tool that fits</h3>
            <p className="mt-2 leading-7 text-slate-700">Clint builds websites and apps for the office or the field. He can also connect the tools you already use so your team spends less time copying the same details.</p>
          </div>
          <a href="#contact-form" className={button + ' mt-auto w-fit focus-visible:outline-blue-700'}>Tell us what you need</a>
        </article>
      </div>
      <p className="mt-4 text-center text-sm leading-6 text-slate-700">Rather start on your own? <a href="/trace/" className={textLink}>Sweetwater Trace</a> lets your team map a process side by side.</p>
    </div></section>

    <section id="portfolio" className="scroll-mt-24 bg-slate-50 text-slate-900" aria-labelledby="work-title"><div className={sectionClass}>
      <h2 id="work-title" className="text-3xl font-black tracking-tight sm:text-4xl">What we’ve built</h2>
      <WorkCards onSelectApp={onSelectApp} />
      <a href="/work/" className={`mt-4 inline-flex min-h-11 items-center rounded ${textLink}`}>See all our work</a>
    </div></section>

    <section className="bg-white" aria-labelledby="founders-title"><div className={`${sectionClass} grid gap-6 md:grid-cols-[1fr_auto] md:items-center`}>
      <div>
        <h2 id="founders-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Meet Clint and Sheree</h2>
        <p className="mt-3 leading-7 text-slate-700">We’ve each worked in tech for more than 25 years and built more than ten apps together.</p>
        <p className="mt-3 leading-7 text-slate-700">Sheree works with you to figure out what’s worth trying. Clint does the hands-on building.</p>
        <a href="/about/" className={`mt-2 inline-flex min-h-11 items-center rounded ${textLink}`}>About us</a>
      </div>
      <div className="flex gap-4">
        {founders.map(founder => <figure key={founder.name} className="text-center">
          <img src={founder.image} alt="" width="176" height="176" loading="lazy" className="aspect-square w-28 rounded-2xl object-cover sm:w-36 lg:w-44" />
          <figcaption className="mt-2 text-sm font-semibold text-slate-700">{founder.name}</figcaption>
        </figure>)}
      </div>
    </div></section>

    <section className="bg-slate-50" aria-labelledby="guide-title"><div className={sectionClass}>
      <div className="rounded-3xl border border-blue-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <BookOpen size={30} className="shrink-0 text-blue-700" aria-hidden="true" />
          <div className="flex-1 basis-56">
            <h2 id="guide-title" className="text-2xl font-black text-slate-900">Try one thing this week</h2>
            <p className="mt-2 leading-7 text-slate-700">Got 15 minutes? Pick a job you already do and try it with a sample from our free guide.</p>
          </div>
          <a href="/resources/try-ai-this-week/" className={button + ' gap-2'}>Read the free guide <ArrowRight size={18} aria-hidden="true" /></a>
        </div>
        <details className="mt-4 border-t border-slate-200 pt-4">
          <summary className="cursor-pointer rounded font-semibold text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Try a sample prompt</summary>
          <p className="mt-3 leading-7 text-slate-700">Use fictional questions and approved answers for this example.</p>
          <blockquote className="mt-3 border-l-2 border-blue-500 pl-3 leading-7 text-slate-900">Group these fictional customer questions by topic. Using the approved answers, draft a short reply for each group. Flag anything that needs a team member’s judgment.</blockquote>
        </details>
      </div>
    </div></section>
  </>;
}
