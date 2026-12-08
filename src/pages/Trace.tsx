import { ArrowRight } from 'lucide-react';
import { TraceExplainer } from '../components/TraceExplainer';

export function Trace() {
  return <main className="relative z-10 mx-auto max-w-6xl px-5 pt-32 pb-20 sm:px-8 sm:pt-36">
    <header className="mb-8 grid items-end gap-6 sm:mb-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
      <div>
        <p className="mb-4 font-bold text-blue-700">Sweetwater Trace</p>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-black tracking-tight text-slate-950 sm:text-6xl">Find what to automate across your business.</h1>
      </div>
      <div>
        <p className="max-w-lg text-lg leading-8 text-slate-700">Trace maps how your teams work, from customer requests and scheduling to purchasing, invoicing, and onboarding. Use those maps to find steps or whole workflows worth automating and decide where a person should stay involved.</p>
        <a href="/book/?demo=trace" className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Book a demo <ArrowRight size={17} aria-hidden="true" /></a>
      </div>
    </header>
    <TraceExplainer />
    <section aria-labelledby="trace-steps-title" className="mt-10 max-w-3xl">
      <h2 id="trace-steps-title" className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Get the steps out of someone’s head</h2>
      <p className="mt-3 leading-7 text-slate-700">Ask two people how they schedule a job and you might get two answers. Trace puts both sets of steps side by side so your team can agree on what to do and see where a tool could help.</p>
      <p className="mt-3 leading-7 text-slate-700">You could start with getting jobs on the calendar, sending invoices, or showing a new hire how to get started.</p>
      <a href="/book/?demo=trace" className="mt-3 inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">Book a Trace demo</a>
    </section>
    <section aria-labelledby="trace-demo-title" className="mt-10 grid items-center gap-6 rounded-3xl border border-blue-200 bg-blue-50 px-6 py-8 sm:px-9 lg:grid-cols-[1fr_auto]">
      <div>
        <h2 id="trace-demo-title" className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Bring one workflow.</h2>
        <p className="mt-2 max-w-2xl leading-7 text-slate-700">We’ll map the steps and look for automation opportunities together.</p>
      </div>
      <a href="/book/?demo=trace" className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-blue-700 px-6 py-3 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">Book a 20-minute Trace demo <ArrowRight size={17} aria-hidden="true" /></a>
    </section>
  </main>;
}
