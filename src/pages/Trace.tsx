import { ArrowRight } from 'lucide-react';
import { TraceProductTour } from '../components/TraceProductTour';

export function Trace() {
  return <main className="relative z-10 mx-auto max-w-6xl px-5 pt-28 pb-20 sm:px-8 sm:pt-36">
    <header className="mb-8 grid items-end gap-6 sm:mb-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
      <div>
        <p className="mb-4 font-bold text-blue-700">Sweetwater Trace</p>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-black tracking-tight text-slate-950 sm:text-6xl">Give your team a playbook for the jobs you keep explaining.</h1>
      </div>
      <div>
        <p className="max-w-lg text-lg leading-8 text-slate-700">Walk through one job with the people who do it. See where their steps differ, decide when an exception applies, and give the next person clear instructions.</p>
        <a href="/book/?demo=trace" className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Book a demo <ArrowRight size={17} aria-hidden="true" /></a>
      </div>
    </header>
    <TraceProductTour />
    <a href="/trace/demo/" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-blue-800 underline underline-offset-4">Try the fictional walkthrough <ArrowRight size={16} aria-hidden="true" /></a>
    <section aria-labelledby="trace-demo-title" className="mt-10 grid items-center gap-6 rounded-3xl border border-blue-200 bg-blue-50 px-6 py-8 sm:px-9 lg:grid-cols-[1fr_auto]">
      <div>
        <h2 id="trace-demo-title" className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Which job would you start with?</h2>
        <p className="mt-2 max-w-2xl leading-7 text-slate-700">Bring one recurring task to a 20-minute demo. Try the decision yourself and see the playbook your team would use.</p>
      </div>
      <a href="/book/?demo=trace" className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full border border-blue-700 bg-white px-6 py-3 font-bold text-blue-800 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-4">Book a demo <ArrowRight size={17} aria-hidden="true" /></a>
    </section>
  </main>;
}
